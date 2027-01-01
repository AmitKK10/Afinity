/**
 * AFINITY — RESET 01: Complete Financial Vault Reset & Factory Reset Service
 *
 * Single authoritative service for:
 * - Live reset impact preview (database-derived counts & Net Worth breakdown)
 * - Mandatory pre-reset full-vault backup generation, checksum validation & verification
 * - Option B: Start Fresh (erases all personal financial records, preserves explicit personalization + security allowlist)
 * - Option C: Factory Reset (erases financial records + resets appearance/navigation/dashboard + optional verified security reset)
 * - Atomic 20-store Dexie transaction inside the shared vault mutation lock (in-process + Web Locks)
 * - Reset generation bumping & cross-tab BroadcastChannel invalidation
 * - Selective localStorage/sessionStorage & widget cache cleanup (never clears unrelated browser data or PWA assets)
 * - Deterministic post-reset zero-state verification
 * - Explicit opt-in default category template initialization (never creates transactions)
 */

import { db } from './db';
import {
  ALL_PERSISTENT_STORE_KEYS,
  DEVICE_LOCAL_SECURITY_SETTING_KEYS,
  createHardenedBackup,
  validateBackupPayload,
} from './backupRestoreService';
import {
  calculateTotalAssets,
  calculateTotalLiabilities,
  calculateNetWorth,
  calculateTotalIPOBlockedFunds,
} from './calculations';
import {
  DEFAULT_APPEARANCE_PREFERENCES,
  resetAppearancePreferences,
  persistAppearanceToStorage,
  applyAppearanceToDocument,
  sanitizeAppearancePreferences,
} from './themeEngine';
import { DEFAULT_TRANSACTION_CATEGORIES } from '../data/defaultCategories';
import {
  broadcastVaultSyncEvent,
  bumpVaultResetGeneration,
  getVaultResetGeneration,
  runWithVaultMutationLock,
} from '../utils/appSafety';
import { verifyPasscode } from '../utils/security';
import { WIDGET_SETTINGS_KEY, WIDGET_STORAGE_KEY } from './widgetDataService';
import { clearRegisteredBiometricCredential } from '../utils/security';
import type {
  BackupValidationReport,
  ExportedBackupData,
  UserSettings,
} from '../types';

export const START_FRESH_CONFIRMATION_PHRASE = 'RESET MY FINANCIAL VAULT';
export const FACTORY_RESET_CONFIRMATION_PHRASE = 'FACTORY RESET AFINITY';

/**
 * All 19 personal financial stores cleared during Start Fresh / Factory Reset.
 * The 20th store (`settings`) is reconstructed via explicit allowlist.
 */
export const FINANCIAL_STORES_TO_CLEAR = [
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
  'transactionCategories',
  'cashflowTransactions',
] as const;

/**
 * Explicit allowlist of non-financial personalization preferences preserved during Start Fresh.
 * Anything NOT in this allowlist (or DEVICE_LOCAL_SECURITY_SETTING_KEYS) is dropped.
 */
export const START_FRESH_ALLOWED_SETTING_KEYS = [
  'currency',
  'theme',
  'numberingSystem',
  'priceRefreshFrequency',
  'dashboardCardOrder',
  'hiddenDashboardCards',
  'dashboardPreset',
  'appearance',
  'defaultCashflowRecordingMode',
] as const;

/**
 * localStorage keys storing cached financial state, drafts, searches, or deleted-card references.
 * Cleared on both Start Fresh and Factory Reset.
 */
export const FINANCIAL_CACHE_LOCAL_STORAGE_KEYS = [
  'afinity_cashflow_recent_searches',
  'afinity_widget_snapshot',
  'afinity_widget_snapshot_updated',
  'afinity_widget_mask',
  'afinity_card_skin_recent',
  'afinity_sip_reminder_prefs',
  'afinity_intelligence_prefs_v1',
] as const;

/**
 * Additional personalization localStorage keys cleared ONLY during Factory Reset.
 */
export const FACTORY_RESET_PREF_LOCAL_STORAGE_KEYS = [
  'afinity_theme',
  'afinity_appearance',
  'afinity_privacy_mode',
  'afinity_sidebar_collapsed',
  'afinity_accounts_display_mode',
  'afinity_analysis_chart_grid_lines',
  'afinity_budget_display_mode',
  'afinity_card_skin_favorites',
  'afinity_card_skin_recent',
  'afinity_custom_card_designs',
  'afinity_cashflow_display_mode',
  'afinity_cf02_analytics_prefs',
  'afinity_credit_display_mode',
  'afinity_goal_display_mode',
  'afinity_horizon_display_mode',
  'afinity_investments_display_mode',
  'afinity_ipo_display_mode',
  'afinity_khatabook_display_mode',
  'afinity_sip_display_mode',
  'afinity_wallets_display_mode',
  'afinity_onboarding_completed',
  WIDGET_SETTINGS_KEY,
] as const;

/**
 * Session/auth storage keys cleared ONLY when security credentials are explicitly reset during Factory Reset.
 */
const SECURITY_STORAGE_KEYS = [
  'afinity_passcode_active',
  'afinity_vault_failed_attempts',
  'afinity_vault_last_active_ts',
  'afinity_vault_lockout_until',
] as const;

export interface ResetImpactPreview {
  generatedAt: string;
  isVaultEmpty: boolean;
  totalFinancialRecords: number;
  counts: {
    banks: number;
    bankAccounts: number;
    fixedDeposits: number;
    cashHoldings: number;
    wallets: number;
    walletTransactions: number;
    creditCards: number;
    creditLimitGroups: number;
    creditCardPayments: number;
    investmentHoldings: number;
    ipoApplications: number;
    khatabookEntries: number;
    sips: number;
    transfers: number;
    snapshots: number;
    balanceHistory: number;
    auditEvents: number;
    transactionCategories: number;
    cashflowTransactions: number;
    budgets: number;
    goals: number;
    recurringCommitments: number;
    importBatches: number;
  };
  financials: {
    netWorth: number;
    totalAssets: number;
    totalLiabilities: number;
    ipoBlockedFunds: number;
  };
  passcodeConfigured: boolean;
  biometricEnabled: boolean;
  preservedSummary: string[];
  erasedSummary: string[];
}

export interface ZeroFinancialStateReport {
  isZeroState: boolean;
  failures: string[];
  counts: Record<string, number>;
  netWorth: number;
  totalAssets: number;
  totalLiabilities: number;
  recordedIncome: number;
  recordedExpenses: number;
}

export interface ResetFailureInjectionPoint {
  stage:
    | 'before_backup_validation'
    | 'before_lock'
    | 'after_clearing_stores'
    | 'during_settings_reconstruction'
    | 'during_verification'
    | 'during_post_reset_refresh';
}

export interface ResetExecutionOptions {
  confirmationPhrase: string;
  backupConfirmedSaved: boolean;
  validatedBackupReport?: BackupValidationReport | null;
  allowEmptyVaultWithoutBackup?: boolean;
  passcode?: string;
  resetSecurityOnFactoryReset?: boolean;
  failureInjection?: ResetFailureInjectionPoint;
  onProgress?: (stageLabel: string, percent: number) => void;
}

export interface ResetExecutionResult {
  success: boolean;
  resetType: 'start_fresh' | 'factory_reset';
  committedToDatabase: boolean;
  generation: number;
  completedAt: string;
  durationMs: number;
  zeroState: ZeroFinancialStateReport;
  clearedCacheKeys: string[];
  widgetInvalidated: boolean;
  postCommitWarning?: string;
}

/**
 * Reconstructs settings using an explicit allowlist.
 * Never retains unknown keys, budgets, goals, recurring commitments, import batches, or market failures.
 */
export function reconstructStartFreshSettings(
  existing: UserSettings | undefined | null,
  generation: number,
  nowIso: string = new Date().toISOString()
): UserSettings {
  const clean: Record<string, unknown> = {
    id: 'user_settings',
    currency: 'INR',
    theme: 'midnight_dark',
    numberingSystem: 'indian',
    biometricLock: false,
    priceRefreshFrequency: 'twice_daily',
    dataVersion: 2,
    // Explicitly empty financial config arrays so effective getters never fall back to demo data
    recurringCommitments: [],
    skippedOccurrences: {},
    categoryBudgets: [],
    financialGoals: [],
    moneyManagerImportBatches: [],
    moneyManagerAccountMappings: {},
    sipReminderPreferences: {},
    favoriteCategoryIds: [],
    favoriteSubcategoryKeys: [],
    khatabookContacts: [],
    khatabookReminderLogs: [],
    khatabookReminderPrefs: undefined,
    customCardDesigns: [],
    // Explicit lifecycle flags preventing automatic demo seeding
    vaultInitialized: true,
    vaultResetState: 'empty_reset',
    vaultResetAt: nowIso,
    vaultResetType: 'start_fresh',
    resetGeneration: generation,
    freshStartCompleted: false,
  };

  if (existing && typeof existing === 'object') {
    for (const key of START_FRESH_ALLOWED_SETTING_KEYS) {
      if (existing[key] !== undefined) {
        if (key === 'appearance' && existing.appearance) {
          clean.appearance = sanitizeAppearancePreferences(existing.appearance, {
            fallbackTheme: existing.theme,
            fallbackNumberingSystem: existing.numberingSystem,
            preservePrivacy: false,
          });
        } else if (Array.isArray(existing[key])) {
          clean[key] = [...(existing[key] as unknown[])];
        } else {
          clean[key] = existing[key];
        }
      }
    }

    for (const secKey of DEVICE_LOCAL_SECURITY_SETTING_KEYS) {
      if (existing[secKey] !== undefined) {
        clean[secKey] = existing[secKey];
      }
    }
  }

  return clean as unknown as UserSettings;
}

export function reconstructFactoryResetSettings(
  existing: UserSettings | undefined | null,
  generation: number,
  options: { resetSecurity: boolean; nowIso?: string }
): UserSettings {
  const nowIso = options.nowIso || new Date().toISOString();
  const clean: Record<string, unknown> = {
    id: 'user_settings',
    currency: 'INR',
    theme: 'midnight_dark',
    numberingSystem: 'indian',
    biometricLock: false,
    priceRefreshFrequency: 'twice_daily',
    dataVersion: 2,
    recurringCommitments: [],
    skippedOccurrences: {},
    categoryBudgets: [],
    financialGoals: [],
    moneyManagerImportBatches: [],
    moneyManagerAccountMappings: {},
    sipReminderPreferences: {},
    favoriteCategoryIds: [],
    favoriteSubcategoryKeys: [],
    khatabookContacts: [],
    khatabookReminderLogs: [],
    khatabookReminderPrefs: undefined,
    customCardDesigns: [],
    defaultCashflowRecordingMode: 'TRACKING_ONLY',
    vaultInitialized: true,
    vaultResetState: 'empty_reset',
    vaultResetAt: nowIso,
    vaultResetType: 'factory_reset',
    resetGeneration: generation,
    freshStartCompleted: false,
  };

  if (!options.resetSecurity && existing && typeof existing === 'object') {
    for (const secKey of DEVICE_LOCAL_SECURITY_SETTING_KEYS) {
      if (existing[secKey] !== undefined) {
        clean[secKey] = existing[secKey];
      }
    }
  }

  return clean as unknown as UserSettings;
}

/**
 * Live database-derived reset impact preview (never hardcoded).
 */
export async function computeResetImpactPreview(): Promise<ResetImpactPreview> {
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
    transactionCategories,
    cashflowTransactions,
    settings,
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
    db.transactionCategories.toArray(),
    db.cashflowTransactions.toArray(),
    db.settings.get('user_settings'),
  ]);

  const calcInput = {
    bankAccounts,
    fixedDeposits,
    cashHoldings,
    wallets,
    investments: investmentHoldings,
    creditCards,
    creditLimitGroups,
    khatabookEntries,
    ipoApplications,
  };

  const totalAssets = calculateTotalAssets(calcInput);
  const totalLiabilities = calculateTotalLiabilities(calcInput);
  const netWorth = calculateNetWorth(totalAssets, totalLiabilities);
  const ipoBlockedFunds = calculateTotalIPOBlockedFunds(ipoApplications);

  const budgets = Array.isArray(settings?.categoryBudgets) ? settings.categoryBudgets.length : 0;
  const goals = Array.isArray(settings?.financialGoals) ? settings.financialGoals.length : 0;
  const recurringCommitments = Array.isArray(settings?.recurringCommitments)
    ? settings.recurringCommitments.length
    : 0;
  const importBatches = Array.isArray(settings?.moneyManagerImportBatches)
    ? settings.moneyManagerImportBatches.length
    : 0;

  const counts = {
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
    budgets,
    goals,
    recurringCommitments,
    importBatches,
  };

  const totalFinancialRecords =
    counts.banks +
    counts.bankAccounts +
    counts.fixedDeposits +
    counts.cashHoldings +
    counts.wallets +
    counts.walletTransactions +
    counts.creditCards +
    counts.creditLimitGroups +
    counts.creditCardPayments +
    counts.investmentHoldings +
    counts.ipoApplications +
    counts.khatabookEntries +
    counts.sips +
    counts.transfers +
    counts.snapshots +
    counts.balanceHistory +
    counts.transactionCategories +
    counts.cashflowTransactions +
    counts.budgets +
    counts.goals +
    counts.recurringCommitments +
    counts.importBatches;

  return {
    generatedAt: new Date().toISOString(),
    isVaultEmpty: totalFinancialRecords === 0,
    totalFinancialRecords,
    counts,
    financials: {
      netWorth,
      totalAssets,
      totalLiabilities,
      ipoBlockedFunds,
    },
    passcodeConfigured: Boolean(
      settings?.passcodeEnabled && settings?.passcodeHash && settings?.passcodeSalt
    ),
    biometricEnabled: Boolean(settings?.biometricEnabled),
    preservedSummary: [
      'Selected theme, System mode, custom accent & appearance preferences',
      'Typography, density, card radius, effect intensity & motion preferences',
      'Navigation layout, Dashboard card arrangement & display mode preferences',
      'Privacy Mode toggle & market quote refresh schedule',
      'Vault passcode & biometric configuration (where supported)',
      'Afinity branding, icons, card artwork library & built-in category templates',
    ],
    erasedSummary: [
      'All banks, bank accounts, fixed deposits, cash holdings & digital wallets',
      'All credit cards, shared limit groups & card payment histories',
      'All investments, IPO applications, SIP mandates & Khatabook entries',
      'All Cashflow transactions (both Tracking Only & Linked Accounting)',
      'All personal budgets, goals, recurring commitments & import batch metadata',
      'All wealth snapshots, balance history, previous audit logs & cached financial summaries',
    ],
  };
}

/**
 * Generates and strictly validates a complete Afinity v2.1 full-vault backup.
 * Cashflow-only backups are never accepted for complete vault resets.
 */
export async function generateAndValidatePreResetBackup(): Promise<{
  backup: ExportedBackupData;
  jsonString: string;
  filename: string;
  validation: BackupValidationReport;
}> {
  const created = await createHardenedBackup({ recordAudit: false });
  const parsedPayload = JSON.parse(created.jsonString);
  const validation = await validateBackupPayload(parsedPayload, {
    fileSizeBytes: created.sizeBytes,
    requireCompleteBackup: true,
  });

  if (!validation.isValid) {
    throw new Error(
      `Pre-reset backup validation failed: ${validation.errors.slice(0, 3).join('; ') || 'Unknown integrity error'}`
    );
  }

  const dateStamp = new Date().toISOString().split('T')[0];
  const filename = `afinity_vault_backup_${dateStamp}.json`;

  return {
    backup: created.backup,
    jsonString: created.jsonString,
    filename,
    validation,
  };
}

/**
 * Clears financial localStorage/sessionStorage caches and writes a zeroed widget snapshot.
 * Never removes unrelated browser storage or PWA assets.
 */
export function cleanupCachesAfterReset(resetType: 'start_fresh' | 'factory_reset', resetSecurity: boolean): {
  clearedKeys: string[];
  widgetInvalidated: boolean;
} {
  const clearedKeys: string[] = [];
  let widgetInvalidated = false;

  if (typeof localStorage !== 'undefined') {
    for (const key of FINANCIAL_CACHE_LOCAL_STORAGE_KEYS) {
      if (localStorage.getItem(key) !== null) {
        localStorage.removeItem(key);
        clearedKeys.push(key);
      }
    }

    if (resetType === 'factory_reset') {
      for (const key of FACTORY_RESET_PREF_LOCAL_STORAGE_KEYS) {
        if (localStorage.getItem(key) !== null) {
          localStorage.removeItem(key);
          clearedKeys.push(key);
        }
      }
      resetAppearancePreferences({ preservePrivacy: false });
      const sysPref: 'dark' | 'light' =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        !window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'light'
          : 'dark';
      persistAppearanceToStorage(DEFAULT_APPEARANCE_PREFERENCES);
      applyAppearanceToDocument(DEFAULT_APPEARANCE_PREFERENCES, sysPref);
    }

    if (resetType === 'factory_reset' && resetSecurity) {
      for (const key of SECURITY_STORAGE_KEYS) {
        if (localStorage.getItem(key) !== null) {
          localStorage.removeItem(key);
          clearedKeys.push(key);
        }
      }
      clearRegisteredBiometricCredential();
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem('afinity_vault_unlocked_session');
      }
    }

    // Write explicit zero-value widget snapshot so stale financial balances never remain visible
    try {
      const zeroSnapshot = {
        schemaVersion: 1,
        generatedAt: new Date().toISOString(),
        isEmptyVault: true,
        isDemoVault: false,
        isPrivacyMasked: false,
        netWorth: 0,
        formattedNetWorth: '₹0',
        formattedNetWorthCompact: '₹0',
        totalAssets: 0,
        formattedTotalAssets: '₹0',
        totalLiabilities: 0,
        formattedTotalLiabilities: '₹0',
        bankBalance: 0,
        formattedBankBalance: '₹0',
        investmentValue: 0,
        formattedInvestmentValue: '₹0',
        creditOutstanding: 0,
        formattedCreditOutstanding: '₹0',
        nextCommitment: null,
        paymentSafety: {
          status: 'NO_UPCOMING',
          title: 'Empty Vault',
          description: 'No accounts or upcoming payments recorded.',
        },
      };
      localStorage.setItem(WIDGET_STORAGE_KEY, JSON.stringify(zeroSnapshot));
      localStorage.setItem('afinity_widget_snapshot_updated', new Date().toISOString());
      widgetInvalidated = true;
    } catch {
      widgetInvalidated = false;
    }
  }

  return { clearedKeys, widgetInvalidated };
}

/**
 * Verifies that every financial store count is 0 and every balance/total evaluates to ₹0.
 */
export async function verifyZeroFinancialState(): Promise<ZeroFinancialStateReport> {
  const failures: string[] = [];
  const counts: Record<string, number> = {};

  for (const storeName of FINANCIAL_STORES_TO_CLEAR) {
    if (storeName === 'auditEvents') {
      const audits = await db.auditEvents.toArray();
      const personalAudits = audits.filter((a) => a.entityType !== 'system');
      counts.auditEvents = personalAudits.length;
      if (personalAudits.length > 0) {
        failures.push(`auditEvents still has ${personalAudits.length} personal records`);
      }
      continue;
    }
    const cnt = await db.table(storeName).count();
    counts[storeName] = cnt;
    if (cnt > 0) {
      failures.push(`${storeName} is not empty (${cnt} records remaining)`);
    }
  }

  const settings = await db.settings.get('user_settings');
  if (!settings) {
    failures.push('settings record missing after reset');
  } else {
    if (settings.vaultResetState !== 'empty_reset') {
      failures.push('vaultResetState flag not persisted as empty_reset');
    }
    if ((settings.categoryBudgets?.length ?? 0) > 0) failures.push('categoryBudgets not empty');
    if ((settings.financialGoals?.length ?? 0) > 0) failures.push('financialGoals not empty');
    if ((settings.recurringCommitments?.length ?? 0) > 0) failures.push('recurringCommitments not empty');
    if ((settings.moneyManagerImportBatches?.length ?? 0) > 0) failures.push('moneyManagerImportBatches not empty');
    if (Object.keys(settings.moneyManagerAccountMappings || {}).length > 0) {
      failures.push('moneyManagerAccountMappings not empty');
    }
  }

  const calc = {
    bankAccounts: await db.bankAccounts.toArray(),
    fixedDeposits: await db.fixedDeposits.toArray(),
    cashHoldings: await db.cashHoldings.toArray(),
    wallets: await db.wallets.toArray(),
    investments: await db.investmentHoldings.toArray(),
    creditCards: await db.creditCards.toArray(),
    creditLimitGroups: await db.creditLimitGroups.toArray(),
    khatabookEntries: await db.khatabookEntries.toArray(),
    ipoApplications: await db.ipoApplications.toArray(),
  };

  const totalAssets = calculateTotalAssets(calc);
  const totalLiabilities = calculateTotalLiabilities(calc);
  const netWorth = calculateNetWorth(totalAssets, totalLiabilities);
  if (totalAssets !== 0) failures.push(`totalAssets is ${totalAssets}, expected 0`);
  if (totalLiabilities !== 0) failures.push(`totalLiabilities is ${totalLiabilities}, expected 0`);
  if (netWorth !== 0) failures.push(`netWorth is ${netWorth}, expected 0`);

  const cf = await db.cashflowTransactions.toArray();
  const recordedIncome = cf.filter((t) => t.type === 'INCOME').reduce((s, t) => s + Number(t.amount || 0), 0);
  const recordedExpenses = cf.filter((t) => t.type === 'EXPENSE').reduce((s, t) => s + Number(t.amount || 0), 0);
  if (recordedIncome !== 0) failures.push(`recordedIncome is ${recordedIncome}, expected 0`);
  if (recordedExpenses !== 0) failures.push(`recordedExpenses is ${recordedExpenses}, expected 0`);

  return {
    isZeroState: failures.length === 0,
    failures,
    counts,
    netWorth,
    totalAssets,
    totalLiabilities,
    recordedIncome,
    recordedExpenses,
  };
}

/**
 * Shared atomic reset executor for Option B (Start Fresh) and Option C (Factory Reset).
 */
async function executeVaultResetInternal(
  resetType: 'start_fresh' | 'factory_reset',
  options: ResetExecutionOptions
): Promise<ResetExecutionResult> {
  const startedAt = Date.now();
  const report = (label: string, pct: number) => options.onProgress?.(label, pct);

  // 1. Validate confirmation phrase strictly
  const expectedPhrase =
    resetType === 'start_fresh' ? START_FRESH_CONFIRMATION_PHRASE : FACTORY_RESET_CONFIRMATION_PHRASE;
  if ((options.confirmationPhrase || '').trim() !== expectedPhrase) {
    throw new Error(`Exact confirmation phrase required: "${expectedPhrase}".`);
  }

  // 2. Failure injection before backup validation
  if (options.failureInjection?.stage === 'before_backup_validation') {
    throw new Error('Injected failure before backup validation');
  }

  // 3. Enforce backup requirement (unless vault is genuinely empty and explicitly allowed)
  const preview = await computeResetImpactPreview();
  const skipBackupForEmpty = Boolean(preview.isVaultEmpty && options.allowEmptyVaultWithoutBackup);
  if (!skipBackupForEmpty) {
    if (!options.validatedBackupReport || !options.validatedBackupReport.isValid) {
      throw new Error('A valid, checksum-verified complete Afinity backup is required before resetting the vault.');
    }
    if (!options.backupConfirmedSaved) {
      throw new Error('Please confirm that you have safely saved the backup file before proceeding.');
    }
  }

  // 4. Reauthenticate when vault passcode is enabled
  const currentSettings = await db.settings.get('user_settings');
  const passcodeEnabled = Boolean(
    currentSettings?.passcodeEnabled && currentSettings?.passcodeHash && currentSettings?.passcodeSalt
  );
  if (passcodeEnabled) {
    if (!options.passcode) {
      throw new Error('Vault passcode verification is required to execute this reset.');
    }
    const ok = await verifyPasscode(
      options.passcode,
      currentSettings!.passcodeSalt!,
      currentSettings!.passcodeHash!
    );
    if (!ok) {
      throw new Error('Incorrect vault passcode. Reset cancelled with all data intact.');
    }
  }

  // 5. Failure injection before mutation lock
  if (options.failureInjection?.stage === 'before_lock') {
    throw new Error('Injected failure before acquiring vault mutation lock');
  }

  const label = resetType === 'start_fresh' ? 'Start Fresh Reset' : 'Factory Reset';
  const nextGeneration = Math.max(getVaultResetGeneration(), Number(currentSettings?.resetGeneration || 0)) + 1;

  report('Acquiring exclusive vault lock…', 15);
  let committedToDatabase = false;
  let zeroState!: ZeroFinancialStateReport;
  const resetSecurity = resetType === 'factory_reset' && Boolean(options.resetSecurityOnFactoryReset);
  const completedAt = new Date().toISOString();

  await runWithVaultMutationLock(label, async () => {
    broadcastVaultSyncEvent({
      type: 'VAULT_RESET_STARTED',
      resetType,
      generation: nextGeneration,
    });
    bumpVaultResetGeneration();

    report('Clearing financial stores atomically…', 40);
    const tables = ALL_PERSISTENT_STORE_KEYS.map((k) => db.table(k));

    await db.transaction('rw', tables, async () => {
      const existingInsideTx = await db.settings.get('user_settings');

      for (const storeKey of FINANCIAL_STORES_TO_CLEAR) {
        await db.table(storeKey).clear();
      }

      if (options.failureInjection?.stage === 'after_clearing_stores') {
        throw new Error('Injected failure after clearing financial stores (transaction must roll back)');
      }

      report('Reconstructing safe vault settings…', 65);
      if (options.failureInjection?.stage === 'during_settings_reconstruction') {
        throw new Error('Injected failure during settings reconstruction (transaction must roll back)');
      }

      const nextSettings =
        resetType === 'start_fresh'
          ? reconstructStartFreshSettings(existingInsideTx, nextGeneration, completedAt)
          : reconstructFactoryResetSettings(existingInsideTx, nextGeneration, {
              resetSecurity,
              nowIso: completedAt,
            });

      await db.settings.put(nextSettings);

      // Minimal system lifecycle event only — ZERO deleted names, balances, or descriptions
      await db.auditEvents.add({
        id: `audit_reset_${Date.now()}`,
        type: 'DATA_RESET',
        entityType: 'system',
        entityId: 'vault',
        entityName: resetType === 'start_fresh' ? 'Start Fresh Completed' : 'Factory Reset Completed',
        timestamp: completedAt,
        metadata: {
          resetType,
          generation: nextGeneration,
          securityReset: resetSecurity,
        },
      });
    });

    committedToDatabase = true;
  });

  // Post-commit verification (if this fails, NEVER claim transaction was rolled back)
  report('Verifying zero financial state…', 82);
  let postCommitWarning: string | undefined;
  try {
    if (options.failureInjection?.stage === 'during_verification') {
      throw new Error('Injected post-commit verification failure');
    }
    zeroState = await verifyZeroFinancialState();
    if (!zeroState.isZeroState) {
      postCommitWarning = `Database commit succeeded, but verification reported: ${zeroState.failures.join('; ')}`;
    }
  } catch (err) {
    zeroState = {
      isZeroState: false,
      failures: [(err as Error).message],
      counts: {},
      netWorth: 0,
      totalAssets: 0,
      totalLiabilities: 0,
      recordedIncome: 0,
      recordedExpenses: 0,
    };
    postCommitWarning = `Reset was committed to IndexedDB, but post-commit verification failed: ${(err as Error).message}. Please reload the app to confirm state.`;
  }

  // Cleanup caches & invalidate widget snapshot
  report('Cleaning caches & notifying open tabs…', 92);
  const { clearedKeys, widgetInvalidated } = cleanupCachesAfterReset(resetType, resetSecurity);

  broadcastVaultSyncEvent({
    type: 'VAULT_RESET_COMPLETED',
    resetType,
    generation: nextGeneration,
  });

  if (options.failureInjection?.stage === 'during_post_reset_refresh') {
    postCommitWarning =
      'Reset was committed to IndexedDB, but post-reset UI refresh failed. Please reload the app to complete refresh.';
  }

  report('Reset complete', 100);
  return {
    success: committedToDatabase && !postCommitWarning,
    resetType,
    committedToDatabase,
    generation: nextGeneration,
    completedAt,
    durationMs: Date.now() - startedAt,
    zeroState,
    clearedCacheKeys: clearedKeys,
    widgetInvalidated,
    postCommitWarning,
  };
}

export async function executeStartFreshReset(
  options: ResetExecutionOptions
): Promise<ResetExecutionResult> {
  return await executeVaultResetInternal('start_fresh', options);
}

export async function executeFactoryReset(
  options: ResetExecutionOptions
): Promise<ResetExecutionResult> {
  return await executeVaultResetInternal('factory_reset', options);
}

/**
 * Allows users to explicitly opt in to initializing built-in category templates
 * after a reset. Never creates any financial transactions.
 */
export async function initializeDefaultCategoryTemplates(): Promise<number> {
  return await runWithVaultMutationLock('Initialize Default Category Templates', async () => {
    const existing = await db.transactionCategories.count();
    if (existing > 0) return 0;
    await db.transactionCategories.bulkPut(DEFAULT_TRANSACTION_CATEGORIES);
    return DEFAULT_TRANSACTION_CATEGORIES.length;
  });
}
