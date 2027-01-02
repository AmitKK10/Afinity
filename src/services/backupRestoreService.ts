/**
 * Afinity Backup, Restore & Disaster Recovery Hardening Engine (Task 19 / Task 20.2)
 *
 * Provides:
 * - Versioned, cryptographically-hashed backup generation (v2.1) with explicit algorithm tracking
 * - Complete data coverage across all 20 Dexie persistent stores
 * - Explicit device-local security boundary: strips all passcode/biometric settings on export and
 *   strictly preserves the destination device's existing security settings on restore
 * - Strict nested `.data` extraction (prevents top-level checksum-bypass tampering)
 * - Prototype-pollution key detection and sanitization
 * - Deep validation across all 20 stores (IDs, finite numbers recursively, dates, enums, foreign keys)
 * - Backward compatibility with legacy backups & forward compatibility rejection
 * - Single-transaction atomic restore across all 20 tables with concurrency mutex and no unsafe secondary writes
 * - True pre-commit vs post-commit Net Worth reconciliation and Data Integrity scan
 */

import { db } from './db';
import { generateId } from './repository';
import {
  isVaultMutationInProgress,
  getVaultMutationLockCapabilities,
  runWithVaultMutationLock,
  broadcastVaultSyncEvent,
} from '../utils/appSafety';

export {
  isVaultMutationInProgress,
  getVaultMutationLockCapabilities,
  runWithVaultMutationLock,
};
import {
  UserSettings,
  ExportedBackupData,
  BackupMetadata,
  BackupValidationReport,
  RestoreExecutionResult,
  CashflowTransactionType,
} from '../types';
import { runDataIntegrityReconciliation } from './dataIntegrityService';
import {
  calculateTotalAssets,
  calculateTotalLiabilities,
  calculateNetWorth,
} from './calculations';
import {
  extractPortableAppearance,
  sanitizeAppearancePreferences,
} from './themeEngine';

export const CURRENT_BACKUP_VERSION = '2.1';
export const CURRENT_DATABASE_VERSION = 11;
export const APP_VERSION = '3.0.0';
export const MAX_BACKUP_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB safety guard

export const ALL_PERSISTENT_STORE_KEYS = [
  'banks',
  'bankAccounts',
  'fixedDeposits',
  'cashHoldings',
  'wallets',
  'walletTransactions',
  'creditCards',
  'creditLimitGroups',
  'creditCardPayments',
  'investmentHoldings',
  'ipoApplications',
  'khatabookEntries',
  'sips',
  'transfers',
  'snapshots',
  'balanceHistory',
  'auditEvents',
  'settings',
  'transactionCategories',
  'cashflowTransactions',
] as const;

/**
 * Explicit allowlist of device-local security settings that must NEVER be exported
 * into backup files and must NEVER be overwritten or injected from imported files.
 */
export const DEVICE_LOCAL_SECURITY_SETTING_KEYS = [
  'passcodeEnabled',
  'passcodeHash',
  'passcodeSalt',
  'passcodeLength',
  'lockOnBackground',
  'lockTimeoutSeconds',
  'biometricLock',
  'biometricEnabled',
  'biometricCredentialId',
  'passcodeHint',
] as const;

export type DeviceLocalSecuritySettingKey = (typeof DEVICE_LOCAL_SECURITY_SETTING_KEYS)[number];

const DANGEROUS_KEYS = new Set<string>(['__proto__', 'constructor', 'prototype']);
const VALID_CASHFLOW_TYPES = new Set<string>([
  'EXPENSE',
  'INCOME',
  'TRANSFER',
  'CARD_PAYMENT',
  'INVESTMENT',
] satisfies CashflowTransactionType[]);

const DATE_FIELDS_TO_VALIDATE = [
  'date',
  'dateString',
  'createdAt',
  'updatedAt',
  'lastUpdated',
  'timestamp',
  'openingDate',
  'startDate',
  'maturityDate',
  'applicationDate',
  'allotmentDate',
  'dueDate',
  'paymentDate',
  'occurrenceDate',
  'settledDate',
  'closureDate',
];

const DEFAULT_PORTABLE_SETTINGS: UserSettings = {
  id: 'user_settings',
  currency: 'INR',
  theme: 'midnight',
  numberingSystem: 'indian',
  biometricLock: false,
  dataVersion: 2,
};

// Shared vault mutation lock primitives are defined in src/utils/appSafety.ts
// and re-exported above so ordinary repository mutations coordinate with restore/import.

/**
 * Recursively detects prototype-pollution keys anywhere in an untrusted parsed JSON object.
 */
export function hasDangerousObjectKeys(value: unknown, maxDepth = 40): boolean {
  const visited = new WeakSet<object>();

  const walk = (node: unknown, depth: number): boolean => {
    if (depth > maxDepth) return true;
    if (!node || typeof node !== 'object') return false;
    if (visited.has(node as object)) return false;
    visited.add(node as object);

    if (Array.isArray(node)) {
      for (const item of node) {
        if (walk(item, depth + 1)) return true;
      }
      return false;
    }

    const keys = Object.getOwnPropertyNames(node);
    for (const key of keys) {
      if (DANGEROUS_KEYS.has(key)) return true;
      if (walk((node as Record<string, unknown>)[key], depth + 1)) return true;
    }
    return false;
  };

  return walk(value, 0);
}

/**
 * Recursively clones an object while omitting any dangerous prototype-pollution keys.
 */
export function stripDangerousKeys<T>(value: T): T {
  const seen = new WeakMap<object, unknown>();

  const clone = (node: unknown): unknown => {
    if (node === null || typeof node !== 'object') return node;
    if (seen.has(node as object)) return seen.get(node as object);

    if (Array.isArray(node)) {
      const arr: unknown[] = [];
      seen.set(node, arr);
      for (const item of node) {
        arr.push(clone(item));
      }
      return arr;
    }

    const out: Record<string, unknown> = {};
    seen.set(node as object, out);
    for (const key of Object.getOwnPropertyNames(node)) {
      if (DANGEROUS_KEYS.has(key)) continue;
      const desc = Object.getOwnPropertyDescriptor(node, key);
      if (!desc || !desc.enumerable) continue;
      out[key] = clone((node as Record<string, unknown>)[key]);
    }
    return out;
  };

  return clone(value) as T;
}

/**
 * Returns which device-local security setting keys are present (even if false/null) in a settings object.
 */
export function detectSecurityFieldsInSettings(rawSettings: unknown): string[] {
  if (!rawSettings || typeof rawSettings !== 'object' || Array.isArray(rawSettings)) {
    return [];
  }
  const found: string[] = [];
  for (const key of DEVICE_LOCAL_SECURITY_SETTING_KEYS) {
    if (Object.prototype.hasOwnProperty.call(rawSettings, key) && (rawSettings as Record<string, unknown>)[key] !== undefined) {
      found.push(key);
    }
  }
  return found;
}

/**
 * Strips all device-local security keys from a settings object before export.
 * Never mutates the input object.
 */
export function stripDeviceSecuritySettings(rawSettings: UserSettings | null | undefined): UserSettings {
  const base = rawSettings && typeof rawSettings === 'object'
    ? stripDangerousKeys({ ...rawSettings })
    : { ...DEFAULT_PORTABLE_SETTINGS };

  const clean = { ...base } as Record<string, unknown>;
  for (const key of DEVICE_LOCAL_SECURITY_SETTING_KEYS) {
    delete clean[key];
  }

  if (Object.prototype.hasOwnProperty.call(clean, 'appearance')) {
    if (clean.appearance && typeof clean.appearance === 'object' && !Array.isArray(clean.appearance)) {
      clean.appearance = extractPortableAppearance(
        sanitizeAppearancePreferences(clean.appearance, {
          fallbackTheme: clean.theme,
          fallbackNumberingSystem: clean.numberingSystem,
          preservePrivacy: false,
        })
      );
    } else {
      delete clean.appearance;
    }
  }

  clean.id = 'user_settings';
  return clean as unknown as UserSettings;
}

function mergeRecordArrayById<T extends { id?: string; updatedAt?: string; timestamp?: string }>(
  existingArr: T[] | undefined,
  incomingArr: T[] | undefined
): T[] {
  const map = new Map<string, T>();
  const noId: T[] = [];
  for (const item of Array.isArray(existingArr) ? existingArr : []) {
    if (!item || typeof item !== 'object') continue;
    if (item.id && typeof item.id === 'string') {
      map.set(item.id, item);
    } else {
      noId.push(item);
    }
  }
  for (const item of Array.isArray(incomingArr) ? incomingArr : []) {
    if (!item || typeof item !== 'object') continue;
    if (item.id && typeof item.id === 'string') {
      const prev = map.get(item.id);
      if (!prev) {
        map.set(item.id, item);
      } else {
        const prevTs = prev.updatedAt || prev.timestamp || '';
        const nextTs = item.updatedAt || item.timestamp || '';
        map.set(item.id, nextTs >= prevTs ? item : prev);
      }
    } else {
      noId.push(item);
    }
  }
  return [...map.values(), ...noId];
}

export function mergeTask22_1SettingsArrays(
  existingSettings: Partial<UserSettings> | null | undefined,
  importedSettings: Partial<UserSettings> | null | undefined
): Pick<UserSettings, 'khatabookContacts' | 'khatabookReminderLogs' | 'customCardDesigns' | 'khatabookReminderPrefs'> {
  return {
    khatabookContacts: mergeRecordArrayById(
      existingSettings?.khatabookContacts,
      importedSettings?.khatabookContacts
    ),
    khatabookReminderLogs: mergeRecordArrayById(
      existingSettings?.khatabookReminderLogs,
      importedSettings?.khatabookReminderLogs
    ),
    customCardDesigns: mergeRecordArrayById(
      existingSettings?.customCardDesigns,
      importedSettings?.customCardDesigns
    ),
    khatabookReminderPrefs: importedSettings?.khatabookReminderPrefs
      ? {
          ...(existingSettings?.khatabookReminderPrefs || {}),
          ...importedSettings.khatabookReminderPrefs,
        }
      : existingSettings?.khatabookReminderPrefs,
  };
}

/**
 * Merges portable settings from a backup/import with the destination device's existing security settings.
 * Imported security fields are ALWAYS discarded. Existing device credentials are preserved verbatim.
 * Pass `{ mergeCollections: true }` to deduplicate Task 22.1 arrays by `id` instead of replacing them.
 */
export function mergePortableWithDeviceSecuritySettings(
  importedSettings: UserSettings | null | undefined,
  existingDeviceSettings: UserSettings | null | undefined,
  options: { mergeCollections?: boolean } = {}
): UserSettings {
  const portableBase = existingDeviceSettings
    ? stripDeviceSecuritySettings(existingDeviceSettings)
    : { ...DEFAULT_PORTABLE_SETTINGS };

  const portableImported = importedSettings
    ? stripDeviceSecuritySettings(importedSettings)
    : {};

  const merged: Record<string, unknown> = {
    ...portableBase,
    ...portableImported,
    id: 'user_settings',
  };

  if (options.mergeCollections) {
    const deduped = mergeTask22_1SettingsArrays(portableBase, portableImported);
    merged.khatabookContacts = deduped.khatabookContacts;
    merged.khatabookReminderLogs = deduped.khatabookReminderLogs;
    merged.customCardDesigns = deduped.customCardDesigns;
    if (deduped.khatabookReminderPrefs !== undefined) {
      merged.khatabookReminderPrefs = deduped.khatabookReminderPrefs;
    }
  }

  // Ensure no imported security key survived
  for (const key of DEVICE_LOCAL_SECURITY_SETTING_KEYS) {
    delete merged[key];
  }

  // Re-attach destination device's security settings verbatim if present
  if (existingDeviceSettings && typeof existingDeviceSettings === 'object') {
    for (const key of DEVICE_LOCAL_SECURITY_SETTING_KEYS) {
      if (Object.prototype.hasOwnProperty.call(existingDeviceSettings, key)) {
        const val = (existingDeviceSettings as unknown as Record<string, unknown>)[key];
        if (val !== undefined) {
          merged[key] = val;
        }
      }
    }
  }

  return merged as unknown as UserSettings;
}

/**
 * Calculates a checksum with explicit algorithm reporting.
 * Uses Web Crypto SHA-256 when available; otherwise explicitly labels fallback as `fnv-fallback`.
 */
export async function calculateBackupChecksumWithAlgorithm(
  dataString: string
): Promise<{ checksum: string; algorithm: 'sha256' | 'fnv-fallback' }> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
      const encoder = new TextEncoder();
      const data = encoder.encode(dataString);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return {
        checksum: hashArray.map((b) => b.toString(16).padStart(2, '0')).join(''),
        algorithm: 'sha256',
      };
    }
  } catch (err) {
    console.warn('SubtleCrypto unavailable, falling back to non-cryptographic checksum:', err);
  }

  // Lightweight non-cryptographic fallback checksum (explicitly prefixed & labeled)
  let hash = 0x811c9dc5;
  for (let i = 0; i < dataString.length; i++) {
    hash ^= dataString.charCodeAt(i);
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return {
    checksum: `fnv-${(hash >>> 0).toString(16).padStart(8, '0')}`,
    algorithm: 'fnv-fallback',
  };
}

/**
 * Calculates SHA-256 checksum string (kept for backward compatibility with existing callers).
 */
export async function calculateBackupChecksum(dataString: string): Promise<string> {
  const { checksum } = await calculateBackupChecksumWithAlgorithm(dataString);
  return checksum;
}

/**
 * Extracts backup stores strictly from `rawBackup.data` when present as a plain object
 * (never allowing top-level fields to override nested `.data`, preventing checksum bypass).
 */
export function extractBackupStores(rawBackup: any) {
  const hasNestedData = Boolean(
    rawBackup?.data && typeof rawBackup.data === 'object' && !Array.isArray(rawBackup.data)
  );
  const source = hasNestedData ? rawBackup.data : rawBackup;

  const findKey = (keys: string[]): string | undefined => {
    if (!source || typeof source !== 'object') return undefined;
    for (const k of keys) {
      if (Object.prototype.hasOwnProperty.call(source, k) && Array.isArray(source[k])) {
        return k;
      }
      const match = Object.keys(source).find(
        (x) => x.toLowerCase() === k.toLowerCase() && Array.isArray(source[x])
      );
      if (match) return match;
    }
    return undefined;
  };

  const getArray = (keys: string[]): any[] => {
    const matchedKey = findKey(keys);
    return matchedKey ? source[matchedKey] : [];
  };

  const rawSettings =
    source && typeof source === 'object' && Object.prototype.hasOwnProperty.call(source, 'settings')
      ? source.settings
      : !hasNestedData && rawBackup?.settings
      ? rawBackup.settings
      : null;

  return {
    banks: getArray(['banks', 'DEMO_BANKS', 'bankList']),
    bankAccounts: getArray(['bankAccounts', 'DEMO_BANK_ACCOUNTS', 'accounts']),
    fixedDeposits: getArray(['fixedDeposits', 'DEMO_FIXED_DEPOSITS', 'fds']),
    cashHoldings: getArray(['cashHoldings', 'DEMO_CASH_HOLDINGS', 'cash', 'cashVaults']),
    wallets: getArray(['wallets', 'DEMO_WALLETS', 'digitalWallets']),
    walletTransactions: getArray(['walletTransactions', 'wallet_transactions', 'walletTxns']),
    creditCards: getArray(['creditCards', 'DEMO_CREDIT_CARDS', 'cards']),
    creditLimitGroups: getArray(['creditLimitGroups', 'DEMO_CREDIT_LIMIT_GROUPS', 'limitGroups']),
    creditCardPayments: getArray(['creditCardPayments', 'DEMO_CREDIT_CARD_PAYMENTS', 'cardPayments']),
    investmentHoldings: getArray(['investmentHoldings', 'DEMO_INVESTMENTS', 'investments', 'holdings']),
    ipoApplications: getArray(['ipoApplications', 'DEMO_IPO_APPLICATIONS', 'ipos']),
    khatabookEntries: getArray(['khatabookEntries', 'DEMO_KHATABOOK_ENTRIES', 'khatabook', 'dues']),
    sips: getArray(['sips', 'DEMO_SIPS', 'sipRecords']),
    transfers: getArray(['transfers', 'DEMO_TRANSFERS', 'internalTransfers']),
    snapshots: getArray(['snapshots', 'DEMO_HISTORICAL_SNAPSHOTS', 'financialSnapshots']),
    balanceHistory: getArray(['balanceHistory', 'balance_history']),
    auditEvents: getArray(['auditEvents', 'audit_events']),
    settings: rawSettings && typeof rawSettings === 'object' && !Array.isArray(rawSettings) ? rawSettings : null,
    transactionCategories: getArray(['transactionCategories', 'DEMO_CATEGORIES', 'categories']),
    cashflowTransactions: getArray(['cashflowTransactions', 'DEMO_CASHFLOW_TRANSACTIONS', 'transactions']),
  };
}

function getMissingStoreKeys(rawBackup: any): string[] {
  const hasNestedData = Boolean(
    rawBackup?.data && typeof rawBackup.data === 'object' && !Array.isArray(rawBackup.data)
  );
  const source = hasNestedData ? rawBackup.data : rawBackup;
  if (!source || typeof source !== 'object') return [...ALL_PERSISTENT_STORE_KEYS];

  const sourceKeysLower = new Set(Object.keys(source).map((k) => k.toLowerCase()));
  const aliasMap: Record<string, string[]> = {
    banks: ['banks', 'demo_banks', 'banklist'],
    bankAccounts: ['bankaccounts', 'demo_bank_accounts', 'accounts'],
    fixedDeposits: ['fixeddeposits', 'demo_fixed_deposits', 'fds'],
    cashHoldings: ['cashholdings', 'demo_cash_holdings', 'cash', 'cashvaults'],
    wallets: ['wallets', 'demo_wallets', 'digitalwallets'],
    walletTransactions: ['wallettransactions', 'wallet_transactions', 'wallettxns'],
    creditCards: ['creditcards', 'demo_credit_cards', 'cards'],
    creditLimitGroups: ['creditlimitgroups', 'demo_credit_limit_groups', 'limitgroups'],
    creditCardPayments: ['creditcardpayments', 'demo_credit_card_payments', 'cardpayments'],
    investmentHoldings: ['investmentholdings', 'demo_investments', 'investments', 'holdings'],
    ipoApplications: ['ipoapplications', 'demo_ipo_applications', 'ipos'],
    khatabookEntries: ['khatabookentries', 'demo_khatabook_entries', 'khatabook', 'dues'],
    sips: ['sips', 'demo_sips', 'siprecords'],
    transfers: ['transfers', 'demo_transfers', 'internaltransfers'],
    snapshots: ['snapshots', 'demo_historical_snapshots', 'financialsnapshots'],
    balanceHistory: ['balancehistory', 'balance_history'],
    auditEvents: ['auditevents', 'audit_events'],
    settings: ['settings'],
    transactionCategories: ['transactioncategories', 'demo_categories', 'categories'],
    cashflowTransactions: ['cashflowtransactions', 'demo_cashflow_transactions', 'transactions'],
  };

  const missing: string[] = [];
  for (const storeKey of ALL_PERSISTENT_STORE_KEYS) {
    const aliases = aliasMap[storeKey] || [storeKey.toLowerCase()];
    if (!aliases.some((alias) => sourceKeysLower.has(alias))) {
      missing.push(storeKey);
    }
  }
  return missing;
}

function isValidDateString(value: string): boolean {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  // Accept YYYY-MM-DD or ISO-8601 parseable timestamps
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }
  const parsed = Date.parse(trimmed);
  return Number.isFinite(parsed);
}

function getCanonicalCalculationInput(stores: ReturnType<typeof extractBackupStores>) {
  return {
    bankAccounts: stores.bankAccounts,
    fixedDeposits: stores.fixedDeposits,
    cashHoldings: stores.cashHoldings,
    wallets: stores.wallets,
    investments: stores.investmentHoldings,
    creditCards: stores.creditCards,
    creditLimitGroups: stores.creditLimitGroups,
    khatabookEntries: stores.khatabookEntries,
    ipoApplications: stores.ipoApplications,
  };
}

/**
 * Creates a complete, hardened, versioned backup payload of all 20 Dexie persistent stores.
 * Strips ALL device-local security settings (passcode, salt, hash, lock preferences, biometrics).
 * Never mutates financial records. Pass `{ recordAudit: false }` for read-only modal previews.
 */
export async function createHardenedBackup(options: { recordAudit?: boolean } = {}): Promise<{
  backup: ExportedBackupData;
  jsonString: string;
  checksum: string;
  checksumAlgorithm: 'sha256' | 'fnv-fallback';
  sizeBytes: number;
  summary: BackupValidationReport;
}> {
  const { recordAudit = true } = options;

  const [
    banks,
    bankAccounts,
    fixedDeposits,
    cashHoldings,
    wallets,
    walletTransactions,
    creditCards,
    creditLimitGroups,
    creditCardPayments,
    investmentHoldings,
    ipoApplications,
    khatabookEntries,
    sips,
    transfers,
    snapshots,
    balanceHistory,
    auditEvents,
    rawSettings,
    transactionCategories,
    cashflowTransactions,
  ] = await Promise.all([
    db.banks.toArray(),
    db.bankAccounts.toArray(),
    db.fixedDeposits.toArray(),
    db.cashHoldings.toArray(),
    db.wallets.toArray(),
    db.walletTransactions.toArray(),
    db.creditCards.toArray(),
    db.creditLimitGroups.toArray(),
    db.creditCardPayments.toArray(),
    db.investmentHoldings.toArray(),
    db.ipoApplications.toArray(),
    db.khatabookEntries.toArray(),
    db.sips.toArray(),
    db.transfers.toArray(),
    db.snapshots.toArray(),
    db.balanceHistory.toArray(),
    db.auditEvents.toArray(),
    db.settings.get('user_settings'),
    db.transactionCategories.toArray(),
    db.cashflowTransactions.toArray(),
  ]);

  // Strip ALL device-local security fields before serialization
  const safeSettings: UserSettings = stripDeviceSecuritySettings(rawSettings);
  const createdAt = new Date().toISOString();

  const storeCounts: Record<string, number> = {
    banks: banks.length,
    bankAccounts: bankAccounts.length,
    fixedDeposits: fixedDeposits.length,
    cashHoldings: cashHoldings.length,
    wallets: wallets.length,
    walletTransactions: walletTransactions.length,
    creditCards: creditCards.length,
    creditLimitGroups: creditLimitGroups.length,
    creditCardPayments: creditCardPayments.length,
    investmentHoldings: investmentHoldings.length,
    ipoApplications: ipoApplications.length,
    khatabookEntries: khatabookEntries.length,
    sips: sips.length,
    transfers: transfers.length,
    snapshots: snapshots.length,
    balanceHistory: balanceHistory.length,
    auditEvents: auditEvents.length,
    transactionCategories: transactionCategories.length,
    cashflowTransactions: cashflowTransactions.length,
    settings: safeSettings ? 1 : 0,
  };

  const totalRecords = Object.values(storeCounts).reduce((sum, n) => sum + n, 0);

  const dataPayload = {
    banks,
    bankAccounts,
    fixedDeposits,
    cashHoldings,
    wallets,
    walletTransactions,
    creditCards,
    creditLimitGroups,
    creditCardPayments,
    investmentHoldings,
    ipoApplications,
    khatabookEntries,
    sips,
    transfers,
    snapshots,
    balanceHistory,
    auditEvents,
    settings: safeSettings,
    transactionCategories,
    cashflowTransactions,
  };

  // Canonical checksum over the persistent data payload
  const canonicalDataString = JSON.stringify(dataPayload);
  const { checksum, algorithm: checksumAlgorithm } = await calculateBackupChecksumWithAlgorithm(canonicalDataString);

  const metadata: BackupMetadata = {
    backupVersion: CURRENT_BACKUP_VERSION,
    appVersion: APP_VERSION,
    databaseVersion: CURRENT_DATABASE_VERSION,
    createdAt,
    totalRecords,
    recordCounts: storeCounts,
    checksum,
    checksumAlgorithm,
    schemaVersion: 2,
    excludedSecurityKeys: [...DEVICE_LOCAL_SECURITY_SETTING_KEYS],
  };

  const backup: ExportedBackupData = {
    backupVersion: CURRENT_BACKUP_VERSION,
    appVersion: APP_VERSION,
    createdAt,
    databaseVersion: CURRENT_DATABASE_VERSION,
    metadata,
    checksum,
    version: 2,
    exportedAt: createdAt,
    dataVersion: 2,
    data: dataPayload,
    // Top-level aliases retained strictly for older reader compatibility;
    // extractBackupStores() reads exclusively from `.data` when present.
    ...dataPayload,
  };

  const jsonString = JSON.stringify(backup, null, 2);
  const sizeBytes = new TextEncoder().encode(jsonString).byteLength;

  if (recordAudit) {
    try {
      await db.auditEvents.add({
        id: generateId('audit'),
        type: 'BACKUP_CREATED',
        entityType: 'system',
        entityId: 'vault',
        entityName: 'Afinity Data Backup Export',
        timestamp: createdAt,
        metadata: {
          backupVersion: CURRENT_BACKUP_VERSION,
          databaseVersion: CURRENT_DATABASE_VERSION,
          totalRecords,
          checksumAlgorithm,
          checksum: checksum.slice(0, 16) + '...',
          sizeBytes,
        },
      });
    } catch (err) {
      console.warn('Failed to record BACKUP_CREATED audit event:', err);
    }
  }

  const warnings: string[] = [];
  if (checksumAlgorithm === 'fnv-fallback') {
    warnings.push('Cryptographic SHA-256 is unavailable in this environment; fallback checksum was used.');
  }

  const summary: BackupValidationReport = {
    isValid: true,
    backupVersion: CURRENT_BACKUP_VERSION,
    databaseVersion: CURRENT_DATABASE_VERSION,
    createdAt,
    totalRecords,
    storeCounts,
    errors: [],
    warnings,
    conflicts: [],
    checksum,
    checksumValid: true,
    checksumAlgorithm,
    isPartialBackup: false,
    missingStores: [],
  };

  return { backup, jsonString, checksum, checksumAlgorithm, sizeBytes, summary };
}

export interface BackupValidationOptions {
  fileSizeBytes?: number;
  requireCompleteBackup?: boolean;
  isPartialImport?: boolean;
}

/**
 * Deep, non-destructive validation of a backup payload (Dry-run).
 * Validates all 20 stores, checksum integrity, version compatibility, prototype-pollution safety,
 * finite numbers recursively, valid date fields, enums, and cross-table references.
 * NEVER mutates IndexedDB.
 */
export async function validateBackupPayload(
  rawBackup: any,
  options: BackupValidationOptions = {}
): Promise<BackupValidationReport> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const conflicts: string[] = [];

  if (options.fileSizeBytes !== undefined && options.fileSizeBytes > MAX_BACKUP_FILE_SIZE_BYTES) {
    return {
      isValid: false,
      backupVersion: 'unknown',
      databaseVersion: 0,
      totalRecords: 0,
      storeCounts: {},
      errors: [
        `Backup file exceeds maximum allowed size (${Math.round(MAX_BACKUP_FILE_SIZE_BYTES / (1024 * 1024))} MB).`,
      ],
      warnings: [],
      conflicts: [],
      checksum: '',
      checksumAlgorithm: 'none',
    };
  }

  if (!rawBackup || typeof rawBackup !== 'object' || Array.isArray(rawBackup)) {
    return {
      isValid: false,
      backupVersion: 'unknown',
      databaseVersion: 0,
      totalRecords: 0,
      storeCounts: {},
      errors: ['Malformed backup payload: Root is not a valid JSON object.'],
      warnings: [],
      conflicts: [],
      checksum: '',
      checksumAlgorithm: 'none',
    };
  }

  // Prototype-pollution check before traversing/restoring anything
  if (hasDangerousObjectKeys(rawBackup)) {
    return {
      isValid: false,
      backupVersion: 'unknown',
      databaseVersion: 0,
      totalRecords: 0,
      storeCounts: {},
      errors: ['Security validation failed: Backup contains prohibited object keys.'],
      warnings: [],
      conflicts: [],
      checksum: '',
      checksumAlgorithm: 'none',
    };
  }

  // Reject Cashflow-only backups and analytical report JSON exports from full vault restore
  if (rawBackup.format === 'AFINITY_CASHFLOW_BACKUP') {
    return {
      isValid: false,
      backupVersion: String(rawBackup.schemaVersion || '1.0'),
      databaseVersion: 0,
      totalRecords: 0,
      storeCounts: {},
      errors: [
        'This file is an independent Cashflow-only backup (AFINITY_CASHFLOW_BACKUP), not a complete Afinity vault backup. Restore it from Cashflow → Data Management.',
      ],
      warnings: [],
      conflicts: [],
      checksum: '',
      checksumAlgorithm: 'none',
    };
  }
  if (rawBackup.exportKind === 'REPORT_EXPORT_NOT_RESTORABLE_BACKUP') {
    return {
      isValid: false,
      backupVersion: 'report',
      databaseVersion: 0,
      totalRecords: 0,
      storeCounts: {},
      errors: [
        'This file is a read-only analytical report export, not a restorable Afinity vault backup.',
      ],
      warnings: [],
      conflicts: [],
      checksum: '',
      checksumAlgorithm: 'none',
    };
  }

  // Version and compatibility analysis
  const backupVersion = String(rawBackup.backupVersion || rawBackup.version || '1.0');
  const rawDbVersion = rawBackup.databaseVersion ?? rawBackup.metadata?.databaseVersion;
  const databaseVersion =
    rawDbVersion !== undefined && rawDbVersion !== null
      ? Number(rawDbVersion)
      : rawBackup.dataVersion === 2
      ? CURRENT_DATABASE_VERSION
      : 1;

  if (!Number.isFinite(databaseVersion) || databaseVersion < 0) {
    errors.push('Invalid databaseVersion metadata in backup file.');
  }

  const isForwardIncompatible = Number.isFinite(databaseVersion) && databaseVersion > CURRENT_DATABASE_VERSION;
  if (isForwardIncompatible) {
    errors.push(
      `This backup was created by a newer Afinity version (Database v${databaseVersion}, current is v${CURRENT_DATABASE_VERSION}) and contains unsupported data.`
    );
  }

  const isLegacyFormat =
    !rawBackup.backupVersion && (Boolean(rawBackup.version) || Boolean(rawBackup.dataVersion));
  if (isLegacyFormat) {
    warnings.push('Legacy backup format detected. Older valid fields will be safely converted and restored.');
  }

  const stores = extractBackupStores(rawBackup);
  const missingStores = getMissingStoreKeys(rawBackup);
  const parsedBackupVersionNum = parseFloat(backupVersion);
  const isModernVersion = !isLegacyFormat && Number.isFinite(parsedBackupVersionNum) && parsedBackupVersionNum >= 2;
  const isPartialBackup =
    Boolean(options.isPartialImport) ||
    (isModernVersion && missingStores.length > 0);

  if (options.requireCompleteBackup && isPartialBackup) {
    if (options.isPartialImport) {
      errors.push('Full Vault Replace is blocked for partial or CSV imports. Use Merge or Add New Only instead.');
    } else if (missingStores.length > 0) {
      errors.push(
        `Backup is incomplete for full replacement. Missing required stores: ${missingStores.join(', ')}.`
      );
    }
  } else if (missingStores.length > 0 && isLegacyFormat) {
    warnings.push(`Legacy backup omits newer stores (${missingStores.join(', ')}); they will initialize empty.`);
  }

  const storeCounts: Record<string, number> = {
    banks: stores.banks.length,
    bankAccounts: stores.bankAccounts.length,
    fixedDeposits: stores.fixedDeposits.length,
    cashHoldings: stores.cashHoldings.length,
    wallets: stores.wallets.length,
    walletTransactions: stores.walletTransactions.length,
    creditCards: stores.creditCards.length,
    creditLimitGroups: stores.creditLimitGroups.length,
    creditCardPayments: stores.creditCardPayments.length,
    investmentHoldings: stores.investmentHoldings.length,
    ipoApplications: stores.ipoApplications.length,
    khatabookEntries: stores.khatabookEntries.length,
    sips: stores.sips.length,
    transfers: stores.transfers.length,
    snapshots: stores.snapshots.length,
    balanceHistory: stores.balanceHistory.length,
    auditEvents: stores.auditEvents.length,
    transactionCategories: stores.transactionCategories.length,
    cashflowTransactions: stores.cashflowTransactions.length,
    settings: stores.settings ? 1 : 0,
  };

  const totalRecords = Object.values(storeCounts).reduce((sum, n) => sum + n, 0);
  if (totalRecords === 0) {
    errors.push('Backup payload contains 0 records across all stores.');
  }

  // Detect any device-local security fields inside imported settings
  const securityFieldsInFile = detectSecurityFieldsInSettings(stores.settings);
  const hasSecurityFieldsInFile = securityFieldsInFile.length > 0;
  if (hasSecurityFieldsInFile) {
    warnings.push(
      'Backup contains device security preferences or credentials. They will be ignored; this device’s existing security settings will be preserved.'
    );
  }

  // Helper: recursively check finite numbers & date fields
  const validateFiniteNumbersRecursive = (value: unknown, pathLabel: string, depth = 0) => {
    if (depth > 25 || value === null || value === undefined) return;
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) {
        errors.push(`${pathLabel} has non-finite numeric value.`);
      }
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((entry, idx) => validateFiniteNumbersRecursive(entry, `${pathLabel}[${idx}]`, depth + 1));
      return;
    }
    if (typeof value === 'object') {
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        validateFiniteNumbersRecursive(v, `${pathLabel}.${k}`, depth + 1);
      }
    }
  };

  // 1. Validate ALL 19 array stores
  const validateStoreEntities = (items: any[], storeName: string, idField = 'id') => {
    const seenIds = new Set<string>();
    items.forEach((item, idx) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        errors.push(`${storeName}[${idx}] is not a valid object.`);
        return;
      }
      const id = item[idField];
      if (!id || typeof id !== 'string' || id.trim() === '') {
        errors.push(`${storeName}[${idx}] missing required string ID.`);
        return;
      }
      if (seenIds.has(id)) {
        errors.push(`Duplicate ID "${id}" detected within ${storeName}.`);
      }
      seenIds.add(id);

      // Finite numbers (recursive so nested splits/denominations/etc. are covered)
      validateFiniteNumbersRecursive(item, `${storeName}["${id}"]`);

      // Date field checks
      for (const dateKey of DATE_FIELDS_TO_VALIDATE) {
        const dateVal = item[dateKey];
        if (dateVal !== undefined && dateVal !== null && dateVal !== '') {
          if (typeof dateVal !== 'string' || !isValidDateString(dateVal)) {
            errors.push(`${storeName} record "${id}" has invalid date value in "${dateKey}".`);
          }
        }
      }
    });
    return seenIds;
  };

  validateStoreEntities(stores.banks, 'banks');
  const accountIds = validateStoreEntities(stores.bankAccounts, 'bankAccounts');
  validateStoreEntities(stores.fixedDeposits, 'fixedDeposits');
  const cashIds = validateStoreEntities(stores.cashHoldings, 'cashHoldings');
  const walletIds = validateStoreEntities(stores.wallets, 'wallets');
  validateStoreEntities(stores.walletTransactions, 'walletTransactions');
  const cardIds = validateStoreEntities(stores.creditCards, 'creditCards');
  const limitGroupIds = validateStoreEntities(stores.creditLimitGroups, 'creditLimitGroups');
  validateStoreEntities(stores.creditCardPayments, 'creditCardPayments');
  const holdingIds = validateStoreEntities(stores.investmentHoldings, 'investmentHoldings');
  validateStoreEntities(stores.ipoApplications, 'ipoApplications');
  const khatabookIds = validateStoreEntities(stores.khatabookEntries, 'khatabookEntries');
  const sipIds = validateStoreEntities(stores.sips, 'sips');
  validateStoreEntities(stores.transfers, 'transfers');
  validateStoreEntities(stores.snapshots, 'snapshots');
  validateStoreEntities(stores.balanceHistory, 'balanceHistory');
  validateStoreEntities(stores.auditEvents, 'auditEvents');
  const categoryIds = validateStoreEntities(stores.transactionCategories, 'transactionCategories');
  validateStoreEntities(stores.cashflowTransactions, 'cashflowTransactions');

  // Validate settings store (including settings-based budgets, goals, recurring commitments)
  if (stores.settings) {
    const portableSettings = stripDeviceSecuritySettings(stores.settings);
    validateFiniteNumbersRecursive(portableSettings, 'settings');

    if (portableSettings.categoryBudgets !== undefined) {
      if (!Array.isArray(portableSettings.categoryBudgets)) {
        errors.push('settings.categoryBudgets must be an array.');
      } else {
        portableSettings.categoryBudgets.forEach((b: any, idx: number) => {
          if (!b || typeof b !== 'object' || typeof b.categoryId !== 'string') {
            errors.push(`settings.categoryBudgets[${idx}] is malformed.`);
          } else if (typeof b.monthlyLimit === 'number' && (!Number.isFinite(b.monthlyLimit) || b.monthlyLimit < 0)) {
            errors.push(`settings.categoryBudgets[${idx}] has invalid monthlyLimit.`);
          }
        });
      }
    }

    if (portableSettings.financialGoals !== undefined) {
      if (!Array.isArray(portableSettings.financialGoals)) {
        errors.push('settings.financialGoals must be an array.');
      } else {
        const goalIds = new Set<string>();
        portableSettings.financialGoals.forEach((g: any, idx: number) => {
          if (!g || typeof g !== 'object' || typeof g.id !== 'string' || !g.id.trim()) {
            errors.push(`settings.financialGoals[${idx}] missing valid string ID.`);
          } else if (goalIds.has(g.id)) {
            errors.push(`Duplicate goal ID "${g.id}" in settings.financialGoals.`);
          } else {
            goalIds.add(g.id);
          }
          if (g?.targetDate && !isValidDateString(String(g.targetDate))) {
            errors.push(`settings.financialGoals[${idx}] has invalid targetDate.`);
          }
        });
      }
    }

    if (portableSettings.recurringCommitments !== undefined) {
      if (!Array.isArray(portableSettings.recurringCommitments)) {
        errors.push('settings.recurringCommitments must be an array.');
      } else {
        const rcIds = new Set<string>();
        portableSettings.recurringCommitments.forEach((rc: any, idx: number) => {
          if (!rc || typeof rc !== 'object' || typeof rc.id !== 'string' || !rc.id.trim()) {
            errors.push(`settings.recurringCommitments[${idx}] missing valid string ID.`);
          } else if (rcIds.has(rc.id)) {
            errors.push(`Duplicate recurring commitment ID "${rc.id}" in settings.recurringCommitments.`);
          } else {
            rcIds.add(rc.id);
          }
          if (rc?.nextDueDate && !isValidDateString(String(rc.nextDueDate))) {
            errors.push(`settings.recurringCommitments[${idx}] has invalid nextDueDate.`);
          }
        });
      }
    }
  }

  // Non-blocking conflict probe against existing DB
  try {
    const existingTxCount = await db.cashflowTransactions.count();
    if (existingTxCount > 0 && stores.cashflowTransactions.length > 0) {
      const sampleIds = stores.cashflowTransactions.slice(0, 100).map((t) => t.id).filter(Boolean);
      if (sampleIds.length > 0) {
        const existingMatches = await db.cashflowTransactions.where('id').anyOf(sampleIds).toArray();
        if (existingMatches.length > 0) {
          conflicts.push(
            `${existingMatches.length} Cashflow transaction IDs already exist in current database.`
          );
        }
      }
    }
  } catch {
    // Non-blocking conflict probe
  }

  // 2. Foreign-Key & Enum Integrity Validation
  stores.cashflowTransactions.forEach((tx) => {
    if (!tx || typeof tx !== 'object') return;

    if (tx.type && !VALID_CASHFLOW_TYPES.has(String(tx.type))) {
      errors.push(`Cashflow transaction "${tx.id}" has unsupported transaction type "${String(tx.type)}".`);
    }

    const isTrackingOnly = tx.balanceImpactMode === 'TRACKING_ONLY';
    const sourceType = tx.paymentSourceType;
    const sourceId = tx.paymentSourceId;

    if (!isTrackingOnly) {
      if (sourceType === 'bank' && sourceId && !accountIds.has(sourceId)) {
        errors.push(`Cashflow transaction "${tx.id}" references non-existent bank account ID "${sourceId}".`);
      } else if (sourceType === 'cash' && sourceId && !cashIds.has(sourceId)) {
        errors.push(`Cashflow transaction "${tx.id}" references non-existent cash holding ID "${sourceId}".`);
      } else if (sourceType === 'wallet' && sourceId && !walletIds.has(sourceId)) {
        errors.push(`Cashflow transaction "${tx.id}" references non-existent wallet ID "${sourceId}".`);
      } else if (sourceType === 'credit_card' && sourceId && !cardIds.has(sourceId)) {
        errors.push(`Cashflow transaction "${tx.id}" references non-existent credit card ID "${sourceId}".`);
      }
    }

    if (tx.investmentDetails?.investmentId && !holdingIds.has(tx.investmentDetails.investmentId)) {
      warnings.push(
        `Cashflow transaction "${tx.id}" investment reference "${tx.investmentDetails.investmentId}" not found in holdings.`
      );
    }
    if (tx.investmentDetails?.sipId && !sipIds.has(tx.investmentDetails.sipId)) {
      warnings.push(
        `Cashflow transaction "${tx.id}" SIP reference "${tx.investmentDetails.sipId}" not found in SIP mandates.`
      );
    }

    if (tx.isSplit && Array.isArray(tx.splitDetails?.participants)) {
      tx.splitDetails.participants.forEach((p: any) => {
        if (p?.khatabookEntryId && !khatabookIds.has(p.khatabookEntryId)) {
          warnings.push(
            `Cashflow split participant "${p.personName || 'Unknown'}" references missing Khatabook entry ID "${p.khatabookEntryId}".`
          );
        }
      });
    }

    if (tx.categoryId && !categoryIds.has(tx.categoryId) && categoryIds.size > 0) {
      warnings.push(`Cashflow transaction "${tx.id}" references unlisted category ID "${tx.categoryId}".`);
    }
  });

  stores.walletTransactions.forEach((wtx) => {
    if (wtx?.walletId && !walletIds.has(wtx.walletId)) {
      warnings.push(`Wallet transaction "${wtx.id}" references non-existent wallet ID "${wtx.walletId}".`);
    }
  });

  stores.creditCardPayments.forEach((pay) => {
    if (pay?.cardId && !cardIds.has(pay.cardId)) {
      warnings.push(`Credit card payment "${pay.id}" references non-existent credit card ID "${pay.cardId}".`);
    }
  });

  stores.sips.forEach((sip) => {
    if (sip?.bankAccountId && !accountIds.has(sip.bankAccountId)) {
      warnings.push(`SIP "${sip.fundName || sip.id}" references non-existent bank account ID "${sip.bankAccountId}".`);
    }
    if (sip?.holdingId && !holdingIds.has(sip.holdingId)) {
      warnings.push(`SIP "${sip.fundName || sip.id}" references non-existent holding ID "${sip.holdingId}".`);
    }
  });

  stores.creditCards.forEach((card) => {
    const groupId = card?.creditLimitGroupId || card?.sharedLimitGroupId;
    if (groupId && !limitGroupIds.has(groupId)) {
      warnings.push(`Credit Card "${card.cardName || card.id}" references non-existent shared limit pool ID "${groupId}".`);
    }
  });

  // 3. Checksum Integrity Verification (strict — never downgrade, mismatch is FATAL)
  let checksumValid: boolean | undefined = undefined;
  const embeddedChecksum: string | undefined =
    typeof rawBackup.metadata?.checksum === 'string' && rawBackup.metadata.checksum.trim()
      ? rawBackup.metadata.checksum.trim()
      : typeof rawBackup.checksum === 'string' && rawBackup.checksum.trim()
      ? rawBackup.checksum.trim()
      : undefined;

  const hasNestedData = Boolean(
    rawBackup.data && typeof rawBackup.data === 'object' && !Array.isArray(rawBackup.data)
  );
  const canonicalPayload = hasNestedData
    ? JSON.stringify(rawBackup.data)
    : JSON.stringify({
        banks: stores.banks,
        bankAccounts: stores.bankAccounts,
        fixedDeposits: stores.fixedDeposits,
        cashHoldings: stores.cashHoldings,
        wallets: stores.wallets,
        walletTransactions: stores.walletTransactions,
        creditCards: stores.creditCards,
        creditLimitGroups: stores.creditLimitGroups,
        creditCardPayments: stores.creditCardPayments,
        investmentHoldings: stores.investmentHoldings,
        ipoApplications: stores.ipoApplications,
        khatabookEntries: stores.khatabookEntries,
        sips: stores.sips,
        transfers: stores.transfers,
        snapshots: stores.snapshots,
        balanceHistory: stores.balanceHistory,
        auditEvents: stores.auditEvents,
        settings: stores.settings,
        transactionCategories: stores.transactionCategories,
        cashflowTransactions: stores.cashflowTransactions,
      });

  const { checksum: computedChecksum, algorithm: computedAlgorithm } =
    await calculateBackupChecksumWithAlgorithm(canonicalPayload);

  let reportedAlgorithm: 'sha256' | 'fnv-fallback' | 'none' = embeddedChecksum
    ? computedAlgorithm
    : 'none';

  if (embeddedChecksum) {
    const embeddedIsFnv =
      rawBackup.metadata?.checksumAlgorithm === 'fnv-fallback' || embeddedChecksum.startsWith('fnv-');
    const embeddedIsSha256 =
      rawBackup.metadata?.checksumAlgorithm === 'sha256' || /^[0-9a-f]{64}$/i.test(embeddedChecksum);

    if (embeddedIsSha256 && computedAlgorithm !== 'sha256') {
      // Never silently downgrade cryptographic SHA-256 verification to FNV fallback
      checksumValid = false;
      reportedAlgorithm = 'sha256';
      errors.push(
        'Cannot verify SHA-256 backup checksum because cryptographic hashing is unavailable in this browser context.'
      );
    } else if (embeddedIsFnv && computedAlgorithm === 'sha256') {
      // Legacy fallback checksum file opened in modern browser — compute matching FNV explicitly for check
      let hash = 0x811c9dc5;
      for (let i = 0; i < canonicalPayload.length; i++) {
        hash ^= canonicalPayload.charCodeAt(i);
        hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
      }
      const computedFnv = `fnv-${(hash >>> 0).toString(16).padStart(8, '0')}`;
      reportedAlgorithm = 'fnv-fallback';
      checksumValid = embeddedChecksum === computedFnv;
      if (!checksumValid) {
        errors.push('Checksum mismatch: Backup payload appears corrupted or modified outside Afinity.');
      } else {
        warnings.push('Backup uses a non-cryptographic fallback checksum (fnv-fallback).');
      }
    } else {
      reportedAlgorithm = embeddedIsFnv ? 'fnv-fallback' : 'sha256';
      checksumValid = embeddedChecksum === computedChecksum;
      if (!checksumValid) {
        errors.push('Checksum mismatch: Backup payload appears corrupted or modified outside Afinity.');
      } else if (reportedAlgorithm === 'fnv-fallback') {
        warnings.push('Backup uses a non-cryptographic fallback checksum (fnv-fallback).');
      }
    }
  } else {
    warnings.push('Legacy backup — unverified integrity (no embedded checksum).');
  }

  const isValid = errors.length === 0 && !isForwardIncompatible;

  return {
    isValid,
    backupVersion,
    databaseVersion,
    createdAt: rawBackup.metadata?.createdAt || rawBackup.createdAt || rawBackup.exportedAt,
    totalRecords,
    storeCounts,
    errors,
    warnings,
    conflicts,
    checksum: embeddedChecksum ? computedChecksum : '',
    checksumValid,
    checksumAlgorithm: reportedAlgorithm,
    isForwardIncompatible,
    isLegacyFormat,
    isPartialBackup,
    missingStores,
    hasSecurityFieldsInFile,
  };
}

export interface ExecuteRestoreOptions {
  fileSizeBytes?: number;
  isPartialImport?: boolean;
}

/**
 * Atomically restores a complete backup into IndexedDB across all 20 stores
 * using a SINGLE Dexie `rw` transaction (so IndexedDB rolls back all writes automatically
 * on any pre-commit failure). Preserves the destination device's security settings verbatim.
 */
export async function executeAtomicRestore(
  rawBackup: any,
  options: ExecuteRestoreOptions = {}
): Promise<RestoreExecutionResult> {
  return await runWithVaultMutationLock('full database restore', async () => {
    const restoredAt = new Date().toISOString();

    // 1. Re-validate exact payload before any write
    const validation = await validateBackupPayload(rawBackup, {
      fileSizeBytes: options.fileSizeBytes,
      requireCompleteBackup: true,
      isPartialImport: options.isPartialImport,
    });

    if (!validation.isValid) {
      const errorMsg = `Restore blocked by validation errors:\n${validation.errors.join('\n')}`;
      try {
        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'IMPORT_REJECTED',
          entityType: 'system',
          entityId: 'vault',
          entityName: 'Restore Rejected by Validation',
          timestamp: restoredAt,
          metadata: {
            errors: validation.errors,
            checksumValid: validation.checksumValid,
            checksumAlgorithm: validation.checksumAlgorithm,
          },
        });
      } catch {
        // Non-blocking audit record
      }
      throw new Error(errorMsg);
    }

    // Extract strictly from validated source and sanitize away any dangerous keys
    const rawStores = extractBackupStores(rawBackup);
    const stores = {
      banks: stripDangerousKeys(rawStores.banks),
      bankAccounts: stripDangerousKeys(rawStores.bankAccounts),
      fixedDeposits: stripDangerousKeys(rawStores.fixedDeposits),
      cashHoldings: stripDangerousKeys(rawStores.cashHoldings),
      wallets: stripDangerousKeys(rawStores.wallets),
      walletTransactions: stripDangerousKeys(rawStores.walletTransactions),
      creditCards: stripDangerousKeys(rawStores.creditCards),
      creditLimitGroups: stripDangerousKeys(rawStores.creditLimitGroups),
      creditCardPayments: stripDangerousKeys(rawStores.creditCardPayments),
      investmentHoldings: stripDangerousKeys(rawStores.investmentHoldings),
      ipoApplications: stripDangerousKeys(rawStores.ipoApplications),
      khatabookEntries: stripDangerousKeys(rawStores.khatabookEntries),
      sips: stripDangerousKeys(rawStores.sips),
      transfers: stripDangerousKeys(rawStores.transfers),
      snapshots: stripDangerousKeys(rawStores.snapshots),
      balanceHistory: stripDangerousKeys(rawStores.balanceHistory),
      auditEvents: stripDangerousKeys(rawStores.auditEvents),
      settings: rawStores.settings ? stripDangerousKeys(rawStores.settings) : null,
      transactionCategories: stripDangerousKeys(rawStores.transactionCategories),
      cashflowTransactions: stripDangerousKeys(rawStores.cashflowTransactions),
    };

    // Compute pre-commit expected Net Worth from the normalized payload about to be restored
    const preCalcInput = getCanonicalCalculationInput(stores);
    const preAssets = calculateTotalAssets(preCalcInput);
    const preLiabilities = calculateTotalLiabilities(preCalcInput);
    const preCommitNetWorth = calculateNetWorth(preAssets, preLiabilities);

    const allTables = [
      db.banks,
      db.bankAccounts,
      db.fixedDeposits,
      db.cashHoldings,
      db.wallets,
      db.walletTransactions,
      db.creditCards,
      db.creditLimitGroups,
      db.creditCardPayments,
      db.investmentHoldings,
      db.ipoApplications,
      db.khatabookEntries,
      db.sips,
      db.transfers,
      db.snapshots,
      db.balanceHistory,
      db.auditEvents,
      db.settings,
      db.transactionCategories,
      db.cashflowTransactions,
    ];

    // 2. Single atomic Dexie `rw` transaction over all 20 tables.
    //    No secondary bulkPut rollback is executed on failure: IndexedDB guarantees full rollback on abort.
    try {
      await db.transaction('rw', allTables, async () => {
        // Read existing device settings INSIDE the transaction to prevent race overwrites
        const existingDeviceSettings = await db.settings.get('user_settings');
        const safeMergedSettings = mergePortableWithDeviceSecuritySettings(
          stores.settings,
          existingDeviceSettings
        );

        await Promise.all(allTables.map((t) => t.clear()));

        if (stores.banks.length) await db.banks.bulkPut(stores.banks);
        if (stores.bankAccounts.length) await db.bankAccounts.bulkPut(stores.bankAccounts);
        if (stores.fixedDeposits.length) await db.fixedDeposits.bulkPut(stores.fixedDeposits);
        if (stores.cashHoldings.length) await db.cashHoldings.bulkPut(stores.cashHoldings);
        if (stores.wallets.length) await db.wallets.bulkPut(stores.wallets);
        if (stores.walletTransactions.length) await db.walletTransactions.bulkPut(stores.walletTransactions);
        if (stores.creditCards.length) await db.creditCards.bulkPut(stores.creditCards);
        if (stores.creditLimitGroups.length) await db.creditLimitGroups.bulkPut(stores.creditLimitGroups);
        if (stores.creditCardPayments.length) await db.creditCardPayments.bulkPut(stores.creditCardPayments);
        if (stores.investmentHoldings.length) await db.investmentHoldings.bulkPut(stores.investmentHoldings);
        if (stores.ipoApplications.length) await db.ipoApplications.bulkPut(stores.ipoApplications);
        if (stores.khatabookEntries.length) await db.khatabookEntries.bulkPut(stores.khatabookEntries);
        if (stores.sips.length) await db.sips.bulkPut(stores.sips);
        if (stores.transfers.length) await db.transfers.bulkPut(stores.transfers);
        if (stores.snapshots.length) await db.snapshots.bulkPut(stores.snapshots);
        if (stores.balanceHistory.length) await db.balanceHistory.bulkPut(stores.balanceHistory);
        if (stores.auditEvents.length) await db.auditEvents.bulkPut(stores.auditEvents);
        if (stores.transactionCategories.length) await db.transactionCategories.bulkPut(stores.transactionCategories);
        if (stores.cashflowTransactions.length) await db.cashflowTransactions.bulkPut(stores.cashflowTransactions);

        // Preserve destination device security settings while restoring portable preferences
        await db.settings.put(safeMergedSettings);

        // Record BACKUP_RESTORED atomically inside the same transaction so aborted restores never record it
        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'BACKUP_RESTORED',
          entityType: 'system',
          entityId: 'vault',
          entityName: 'Afinity Data Backup Restored',
          timestamp: restoredAt,
          metadata: {
            backupVersion: validation.backupVersion,
            totalRestored: validation.totalRecords,
            databaseVersion: validation.databaseVersion,
            checksumAlgorithm: validation.checksumAlgorithm,
            checksumValid: validation.checksumValid,
            deviceSecurityPreserved: true,
          },
        });
      });
    } catch (txErr: any) {
      console.error('Atomic restore transaction aborted before commit:', txErr);
      throw new Error(
        `Restore failed before commit and was rolled back atomically. Existing database remains unchanged. (${txErr?.message || 'Transaction aborted'})`
      );
    }

    // 3. Post-commit verification: read back from IndexedDB and reconcile against pre-commit Net Worth
    const postWarnings: string[] = [...validation.warnings];
    let integrityReport: any = null;
    let postCommitNetWorth = preCommitNetWorth;
    let netWorthReconciled = false;

    try {
      const [
        bAccounts,
        fDeposits,
        cHoldings,
        wWallets,
        cCards,
        cLimitGroups,
        iHoldings,
        iIpos,
        kEntries,
        sSips,
        tTransfers,
        sSnapshots,
        cTransactions,
        tCategories,
        rAuditEvents,
        rSettings,
      ] = await Promise.all([
        db.bankAccounts.toArray(),
        db.fixedDeposits.toArray(),
        db.cashHoldings.toArray(),
        db.wallets.toArray(),
        db.creditCards.toArray(),
        db.creditLimitGroups.toArray(),
        db.investmentHoldings.toArray(),
        db.ipoApplications.toArray(),
        db.khatabookEntries.toArray(),
        db.sips.toArray(),
        db.transfers.toArray(),
        db.snapshots.toArray(),
        db.cashflowTransactions.toArray(),
        db.transactionCategories.toArray(),
        db.auditEvents.toArray(),
        db.settings.get('user_settings'),
      ]);

      const postCalcInput = {
        bankAccounts: bAccounts,
        fixedDeposits: fDeposits,
        cashHoldings: cHoldings,
        wallets: wWallets,
        investments: iHoldings,
        creditCards: cCards,
        creditLimitGroups: cLimitGroups,
        khatabookEntries: kEntries,
        ipoApplications: iIpos,
      };
      const totalAssets = calculateTotalAssets(postCalcInput);
      const totalLiabilities = calculateTotalLiabilities(postCalcInput);
      postCommitNetWorth = calculateNetWorth(totalAssets, totalLiabilities);
      netWorthReconciled = Math.abs(postCommitNetWorth - preCommitNetWorth) <= 0.01;

      if (!netWorthReconciled) {
        postWarnings.push(
          `Post-restore Net Worth discrepancy detected (expected ${preCommitNetWorth}, read back ${postCommitNetWorth}).`
        );
      }

      integrityReport = runDataIntegrityReconciliation({
        bankAccounts: bAccounts,
        cashHoldings: cHoldings,
        wallets: wWallets,
        creditCards: cCards,
        creditLimitGroups: cLimitGroups,
        investments: iHoldings,
        khatabookEntries: kEntries,
        sips: sSips,
        transfers: tTransfers,
        snapshots: sSnapshots,
        cashflowTransactions: cTransactions,
        transactionCategories: tCategories,
        recurringCommitments: rSettings?.recurringCommitments || [],
        skippedOccurrences: rSettings?.skippedOccurrences || {},
        categoryBudgets: rSettings?.categoryBudgets || [],
        financialGoals: rSettings?.financialGoals || [],
        auditEvents: rAuditEvents,
        netWorth: postCommitNetWorth,
        totalAssets,
        totalLiabilities,
        liquidAssets: totalAssets,
      });
    } catch (scanErr) {
      console.warn('Post-restore verification scan failed:', scanErr);
      postWarnings.push('Restore committed, but post-restore Data Integrity verification could not complete.');
    }

    const latestSnapshot =
      stores.snapshots.length > 0
        ? [...stores.snapshots].sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''))[0]
        : null;
    const restoredNetWorth = latestSnapshot?.netWorth ?? postCommitNetWorth;

    broadcastVaultSyncEvent({ type: 'VAULT_RESTORED' });

    return {
      success: true,
      totalRestored: validation.totalRecords,
      storeCounts: validation.storeCounts,
      restoredAt,
      errors: [],
      warnings: postWarnings,
      integrityReport,
      netWorthReconciled,
      restoredNetWorth,
      calculatedNetWorth: postCommitNetWorth,
      preCommitNetWorth,
      postCommitNetWorth,
    };
  });
}
