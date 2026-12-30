/**
 * Afinity CF 03 — Independent Cashflow Data Management Engine
 *
 * Non-negotiable safety invariants:
 * - Preserves AfinityDB v11 and all 20 persistent stores (zero schema migrations)
 * - Reuses existing SHA-256 checksum, prototype-pollution guards, vault mutation lock,
 *   Dexie atomic transactions, FinancialStateSnapshot verifier, and Money Manager parser/import engines
 * - Independent AFINITY_CASHFLOW_BACKUP excludes all vault balances, holdings, credit limits,
 *   credentials, passcode hashes, CVVs, card numbers, API keys, and unrelated settings
 * - Linked Accounting records are strictly protected from direct deletion & partial replay
 * - Never calls cashflowTransactions.clear()
 */

import { db } from './db';
import { generateId } from './repository';
import {
  APP_VERSION,
  calculateBackupChecksumWithAlgorithm,
  hasDangerousObjectKeys,
  MAX_BACKUP_FILE_SIZE_BYTES,
  runWithVaultMutationLock,
  stripDangerousKeys,
} from './backupRestoreService';
import { assertVaultWritable } from '../utils/appSafety';
import {
  csvSafeCell,
  captureFinancialStateSnapshot,
  compareFinancialStateSnapshots,
  type FinancialStateComparison,
} from './moneyManagerImportService';
import {
  buildSourceFingerprintBase,
  detectHeaderAndMapping,
  MM_MAX_FILE_SIZE_BYTES,
  parseCsvMatrix,
  parseMoneyManagerAmount,
  parseMoneyManagerDate,
  roundMoney,
  type MoneyManagerParsedRow,
  type MoneyManagerParseResult,
} from './moneyManagerParser';
import { PRIVACY_MASK } from '../utils/formatters';
import { getMonthBounds, getIndianFinancialYearStartYear, isUnresolvedClassification } from './cashflowIntelligenceService';
import type {
  AuditEvent,
  CashflowPaymentSourceType,
  CashflowTransaction,
  CashflowTransactionType,
  MoneyManagerImportBatch,
  TransactionCategory,
  TransactionSubcategory,
} from '../types';

export const CASHFLOW_BACKUP_FORMAT_ID = 'AFINITY_CASHFLOW_BACKUP';
export const CASHFLOW_BACKUP_SCHEMA_VERSION = '1.0';
export const ERASE_CASHFLOW_CONFIRM_PHRASE = 'ERASE CASHFLOW';

/** Forbidden top-level or nested keys that must never appear inside a Cashflow-only backup. */
const FORBIDDEN_BACKUP_KEYS = new Set([
  'bankAccounts',
  'banks',
  'cashHoldings',
  'wallets',
  'walletTransactions',
  'creditCards',
  'creditLimitGroups',
  'creditCardPayments',
  'fixedDeposits',
  'investmentHoldings',
  'ipoApplications',
  'khatabookEntries',
  'sips',
  'transfers',
  'snapshots',
  'balanceHistory',
  'passcodeHash',
  'passcodeSalt',
  'passwordHash',
  'cvv',
  'cardNumber',
  'fullCardNumber',
  'apiKey',
  'authToken',
]);

// ==========================================
// 1. LIVE DATA INVENTORY (Zero hardcoded counts)
// ==========================================

export interface CashflowDataInventory {
  totalTransactions: number;
  incomeCount: number;
  expenseCount: number;
  transferCount: number;
  cardPaymentCount: number;
  investmentCount: number;
  trackingOnlyCount: number;
  linkedAccountingCount: number;
  moneyManagerCount: number;
  nativeAfinityCount: number;
  importBatchesCount: number;
  earliestDate: string | null;
  latestDate: string | null;
  recordedIncome: number;
  recordedExpenses: number;
  netOperatingCashflow: number;
  transferTotal: number;
  cardPaymentTotal: number;
  investmentTotal: number;
  unresolvedCount: number;
  uniqueCategoriesCount: number;
  uniqueAccountsCount: number;
}

export function computeCashflowDataInventory(
  transactions: CashflowTransaction[],
  importBatches: MoneyManagerImportBatch[] = []
): CashflowDataInventory {
  let incomeCount = 0;
  let expenseCount = 0;
  let transferCount = 0;
  let cardPaymentCount = 0;
  let investmentCount = 0;
  let trackingOnlyCount = 0;
  let linkedAccountingCount = 0;
  let moneyManagerCount = 0;
  let nativeAfinityCount = 0;
  let recordedIncome = 0;
  let recordedExpenses = 0;
  let transferTotal = 0;
  let cardPaymentTotal = 0;
  let investmentTotal = 0;
  let unresolvedCount = 0;
  let earliestDate: string | null = null;
  let latestDate: string | null = null;
  const catSet = new Set<string>();
  const acctSet = new Set<string>();
  const batchIds = new Set<string>(importBatches.map((b) => b.batchId));

  for (const tx of transactions) {
    const amt = Number(tx.amount || 0);
    if (tx.date) {
      if (!earliestDate || tx.date < earliestDate) earliestDate = tx.date;
      if (!latestDate || tx.date > latestDate) latestDate = tx.date;
    }
    if (tx.categoryName) catSet.add(tx.categoryName.trim().toLowerCase());
    if (tx.paymentSourceName) acctSet.add(tx.paymentSourceName.trim().toLowerCase());
    if (tx.importBatchId) batchIds.add(tx.importBatchId);

    if (tx.balanceImpactMode === 'TRACKING_ONLY') trackingOnlyCount += 1;
    else linkedAccountingCount += 1;

    if (tx.source === 'MONEY_MANAGER') moneyManagerCount += 1;
    else nativeAfinityCount += 1;

    if (isUnresolvedClassification(tx)) unresolvedCount += 1;

    if (tx.type === 'INCOME') {
      incomeCount += 1;
      recordedIncome += amt;
    } else if (tx.type === 'EXPENSE') {
      expenseCount += 1;
      recordedExpenses += amt;
    } else if (tx.type === 'TRANSFER') {
      transferCount += 1;
      transferTotal += amt;
    } else if (tx.type === 'CARD_PAYMENT') {
      cardPaymentCount += 1;
      cardPaymentTotal += amt;
    } else if (tx.type === 'INVESTMENT') {
      investmentCount += 1;
      investmentTotal += amt;
    }
  }

  return {
    totalTransactions: transactions.length,
    incomeCount,
    expenseCount,
    transferCount,
    cardPaymentCount,
    investmentCount,
    trackingOnlyCount,
    linkedAccountingCount,
    moneyManagerCount,
    nativeAfinityCount,
    importBatchesCount: batchIds.size,
    earliestDate,
    latestDate,
    recordedIncome: roundMoney(recordedIncome),
    recordedExpenses: roundMoney(recordedExpenses),
    netOperatingCashflow: roundMoney(recordedIncome - recordedExpenses),
    transferTotal: roundMoney(transferTotal),
    cardPaymentTotal: roundMoney(cardPaymentTotal),
    investmentTotal: roundMoney(investmentTotal),
    unresolvedCount,
    uniqueCategoriesCount: catSet.size,
    uniqueAccountsCount: acctSet.size,
  };
}

// ==========================================
// 2. INDEPENDENT CASHFLOW-ONLY BACKUP FORMAT
// ==========================================

export interface CashflowBackupAccountRef {
  name: string;
  sourceType: CashflowPaymentSourceType | string;
  origin: 'linked' | 'mapped' | 'external';
}

export interface CashflowBackupDataPayload {
  transactions: CashflowTransaction[];
  categories: TransactionCategory[];
  subcategories: TransactionSubcategory[];
  importBatches: MoneyManagerImportBatch[];
  accountReferences: CashflowBackupAccountRef[];
  sourceSummary: {
    totalRecords: number;
    moneyManagerRecords: number;
    nativeRecords: number;
    trackingOnlyRecords: number;
    linkedAccountingRecords: number;
    dateRange: { start: string; end: string } | null;
  };
  reconciliationSummary: {
    recordedIncome: number;
    recordedExpenses: number;
    transferTotal: number;
    cardPaymentTotal: number;
    investmentTotal: number;
    unresolvedCount: number;
  };
}

export interface CashflowBackupEnvelope {
  format: typeof CASHFLOW_BACKUP_FORMAT_ID;
  schemaVersion: string;
  appVersion: string;
  createdAt: string;
  encrypted: false;
  currency: 'INR';
  transactionCount: number;
  checksumAlgorithm: 'sha256' | 'fnv-fallback';
  checksum: string;
  data: CashflowBackupDataPayload;
}

export async function createCashflowBackup(options: {
  transactions?: CashflowTransaction[];
  categories?: TransactionCategory[];
  importBatches?: MoneyManagerImportBatch[];
  knownAccountNames?: string[];
  recordAudit?: boolean;
  customCreatedAt?: string;
} = {}): Promise<{ backup: CashflowBackupEnvelope; json: string; sizeBytes: number }> {
  const cfTable = db.cashflowTransactions || db.table('cashflowTransactions');
  const [txs, allCats, settings] = await Promise.all([
    options.transactions ? Promise.resolve(options.transactions) : (cfTable.toArray() as Promise<CashflowTransaction[]>),
    options.categories ? Promise.resolve(options.categories) : (db.transactionCategories.toArray() as Promise<TransactionCategory[]>),
    options.importBatches ? Promise.resolve(null) : db.settings.get('user_settings'),
  ]);

  const batches = options.importBatches ?? (settings?.moneyManagerImportBatches || []);
  const knownSet = new Set((options.knownAccountNames || []).map((n) => n.trim().toLowerCase()));

  // Include ONLY categories & subcategories referenced by the exported Cashflow transactions
  const referencedCatIds = new Set<string>();
  const referencedCatNames = new Set<string>();
  const accountMap = new Map<string, CashflowBackupAccountRef>();

  for (const tx of txs) {
    if (tx.categoryId) referencedCatIds.add(tx.categoryId);
    if (tx.categoryName) referencedCatNames.add(tx.categoryName.trim().toLowerCase());

    const accName = (tx.paymentSourceName || tx.sourceAccountName || '').trim();
    if (accName) {
      const k = accName.toLowerCase();
      const isLinked = tx.balanceImpactMode !== 'TRACKING_ONLY';
      const origin: CashflowBackupAccountRef['origin'] = isLinked
        ? 'linked'
        : knownSet.has(k)
        ? 'mapped'
        : 'external';
      if (!accountMap.has(k)) {
        accountMap.set(k, {
          name: accName,
          sourceType: tx.paymentSourceType || 'bank',
          origin,
        });
      } else if (isLinked) {
        accountMap.get(k)!.origin = 'linked';
      }
    }
  }

  const minimalCategories = allCats
    .filter((c) => referencedCatIds.has(c.id) || referencedCatNames.has(c.name.trim().toLowerCase()))
    .map((c) => stripDangerousKeys({ ...c }));

  const subcategories: TransactionSubcategory[] = [];
  for (const c of minimalCategories) {
    if (Array.isArray(c.subcategories)) {
      for (const s of c.subcategories) {
        subcategories.push(stripDangerousKeys({ ...s }));
      }
    }
  }

  // Strictly clone only Cashflow transaction fields (never carry extra secrets)
  const cleanTransactions = txs.map((tx) => stripDangerousKeys({ ...tx }));
  const inventory = computeCashflowDataInventory(cleanTransactions, batches);

  const dataPayload: CashflowBackupDataPayload = {
    transactions: cleanTransactions,
    categories: minimalCategories,
    subcategories,
    importBatches: batches.map((b) => stripDangerousKeys({ ...b })),
    accountReferences: Array.from(accountMap.values()),
    sourceSummary: {
      totalRecords: inventory.totalTransactions,
      moneyManagerRecords: inventory.moneyManagerCount,
      nativeRecords: inventory.nativeAfinityCount,
      trackingOnlyRecords: inventory.trackingOnlyCount,
      linkedAccountingRecords: inventory.linkedAccountingCount,
      dateRange:
        inventory.earliestDate && inventory.latestDate
          ? { start: inventory.earliestDate, end: inventory.latestDate }
          : null,
    },
    reconciliationSummary: {
      recordedIncome: inventory.recordedIncome,
      recordedExpenses: inventory.recordedExpenses,
      transferTotal: inventory.transferTotal,
      cardPaymentTotal: inventory.cardPaymentTotal,
      investmentTotal: inventory.investmentTotal,
      unresolvedCount: inventory.unresolvedCount,
    },
  };

  const canonicalDataString = JSON.stringify(dataPayload);
  const { checksum, algorithm } = await calculateBackupChecksumWithAlgorithm(canonicalDataString);

  const backup: CashflowBackupEnvelope = {
    format: CASHFLOW_BACKUP_FORMAT_ID,
    schemaVersion: CASHFLOW_BACKUP_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    createdAt: options.customCreatedAt || new Date().toISOString(),
    encrypted: false,
    currency: 'INR',
    transactionCount: cleanTransactions.length,
    checksumAlgorithm: algorithm,
    checksum,
    data: dataPayload,
  };

  const json = JSON.stringify(backup, null, 2);

  if (options.recordAudit !== false) {
    try {
      await db.auditEvents.add({
        id: generateId('audit'),
        type: 'CASHFLOW_BACKUP_CREATED',
        entityType: 'cashflow_backup',
        entityId: checksum.slice(0, 16),
        timestamp: backup.createdAt,
        metadata: {
          format: CASHFLOW_BACKUP_FORMAT_ID,
          transactionCount: cleanTransactions.length,
          trackingOnlyCount: inventory.trackingOnlyCount,
          linkedAccountingCount: inventory.linkedAccountingCount,
          checksumAlgorithm: algorithm,
          sizeBytes: json.length,
        },
      });
    } catch {
      // Non-fatal in read-only or mock environments
    }
  }

  return { backup, json, sizeBytes: json.length };
}

function detectForbiddenBackupKeys(obj: unknown, path = '', found: string[] = [], depth = 0): string[] {
  if (depth > 16 || !obj || typeof obj !== 'object') return found;
  if (Array.isArray(obj)) {
    for (let i = 0; i < Math.min(obj.length, 25); i++) {
      detectForbiddenBackupKeys(obj[i], `${path}[${i}]`, found, depth + 1);
    }
    return found;
  }
  for (const key of Object.keys(obj as Record<string, unknown>)) {
    if (FORBIDDEN_BACKUP_KEYS.has(key)) {
      found.push(path ? `${path}.${key}` : key);
    } else if (depth < 2 && key === 'data') {
      detectForbiddenBackupKeys((obj as Record<string, unknown>)[key], key, found, depth + 1);
    }
  }
  return found;
}

export interface CashflowBackupValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  checksumVerified: boolean;
  checksumAlgorithm: string;
  format: string;
  schemaVersion: string;
  createdAt: string | null;
  currency: string;
  inventory: CashflowDataInventory | null;
  newCount: number;
  existingMatchCount: number;
  linkedInBackupCount: number;
  trackingOnlyInBackupCount: number;
  invalidRowsCount: number;
  accountReferences: CashflowBackupAccountRef[];
  missingCategoryRefs: string[];
  forbiddenFieldsDetected: string[];
  backup: CashflowBackupEnvelope | null;
}

function isValidIsoDate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

const VALID_TX_TYPES = new Set<CashflowTransactionType>(['EXPENSE', 'INCOME', 'TRANSFER', 'CARD_PAYMENT', 'INVESTMENT']);

export async function validateCashflowBackupPayload(
  rawInput: unknown,
  existingTransactions: CashflowTransaction[],
  options: { fileSizeBytes?: number } = {}
): Promise<CashflowBackupValidationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];

  const fail = (msg: string, extra?: Partial<CashflowBackupValidationResult>): CashflowBackupValidationResult => ({
    isValid: false,
    errors: [msg, ...errors],
    warnings,
    checksumVerified: false,
    checksumAlgorithm: 'none',
    format: 'unknown',
    schemaVersion: 'unknown',
    createdAt: null,
    currency: 'INR',
    inventory: null,
    newCount: 0,
    existingMatchCount: 0,
    linkedInBackupCount: 0,
    trackingOnlyInBackupCount: 0,
    invalidRowsCount: 0,
    accountReferences: [],
    missingCategoryRefs: [],
    forbiddenFieldsDetected: [],
    backup: null,
    ...extra,
  });

  if (options.fileSizeBytes !== undefined && options.fileSizeBytes > MAX_BACKUP_FILE_SIZE_BYTES) {
    return fail(`Backup file exceeds maximum allowed size (${Math.round(MAX_BACKUP_FILE_SIZE_BYTES / (1024 * 1024))} MB).`);
  }

  let parsed: any = rawInput;
  if (typeof rawInput === 'string') {
    try {
      parsed = JSON.parse(rawInput);
    } catch {
      return fail('Malformed JSON: File could not be parsed as valid JSON.');
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return fail('Invalid backup structure: Root must be a JSON object.');
  }

  if (hasDangerousObjectKeys(parsed)) {
    return fail('Security check failed: Backup contains prohibited prototype-pollution object keys.');
  }

  if (parsed.exportKind === 'REPORT_EXPORT_NOT_RESTORABLE_BACKUP') {
    return fail('This is a read-only CF 02 analytical report JSON export and cannot be restored as a backup.');
  }

  if (parsed.backupVersion && parsed.data && (parsed.data.bankAccounts || parsed.data.creditCards)) {
    return fail('This is a complete Afinity vault backup, not an independent Cashflow backup. Use Settings → Backup & Restore instead.');
  }

  if (parsed.format !== CASHFLOW_BACKUP_FORMAT_ID) {
    return fail(`Unsupported format identifier "${String(parsed.format || 'missing')}". Expected "${CASHFLOW_BACKUP_FORMAT_ID}".`);
  }

  const forbidden = detectForbiddenBackupKeys(parsed);
  if (forbidden.length > 0) {
    return fail(`Backup rejected: Contains excluded vault or sensitive fields (${forbidden.join(', ')}).`, {
      forbiddenFieldsDetected: forbidden,
    });
  }

  if (!parsed.data || typeof parsed.data !== 'object' || !Array.isArray(parsed.data.transactions)) {
    return fail('Corrupted backup: Missing data.transactions array.');
  }

  if (typeof parsed.checksum !== 'string' || !parsed.checksum.trim()) {
    return fail('Integrity check failed: Missing SHA-256 checksum in backup envelope.');
  }

  const canonical = JSON.stringify(parsed.data);
  const { checksum: computed, algorithm } = await calculateBackupChecksumWithAlgorithm(canonical);
  const checksumVerified = computed === parsed.checksum;
  if (!checksumVerified) {
    return fail('Integrity checksum mismatch: This backup file appears tampered with or corrupted.', {
      checksumVerified: false,
      checksumAlgorithm: algorithm,
      format: parsed.format,
      schemaVersion: String(parsed.schemaVersion || 'unknown'),
    });
  }

  const txs = parsed.data.transactions as CashflowTransaction[];
  if (typeof parsed.transactionCount === 'number' && parsed.transactionCount !== txs.length) {
    warnings.push(`Header transactionCount (${parsed.transactionCount}) differs from payload count (${txs.length}).`);
  }

  const existingIds = new Set(existingTransactions.map((t) => t.id));
  const existingSourceKeys = new Set<string>();
  for (const t of existingTransactions) {
    if (t.sourceTransactionId) existingSourceKeys.add(`src:${t.sourceTransactionId}`);
    if (t.sourceFingerprint) existingSourceKeys.add(`fp:${t.sourceFingerprint}`);
  }

  const catNames = new Set(
    ((parsed.data.categories || []) as TransactionCategory[]).map((c) => (c?.name || '').trim().toLowerCase())
  );
  const missingCategoryRefsSet = new Set<string>();
  let invalidRowsCount = 0;
  let newCount = 0;
  let existingMatchCount = 0;
  let linkedInBackupCount = 0;
  let trackingOnlyInBackupCount = 0;

  for (const tx of txs) {
    const validRow =
      tx &&
      typeof tx.id === 'string' &&
      tx.id.trim().length > 0 &&
      VALID_TX_TYPES.has(tx.type) &&
      isValidIsoDate(tx.date) &&
      typeof tx.amount === 'number' &&
      Number.isFinite(tx.amount) &&
      tx.amount >= 0;

    if (!validRow) {
      invalidRowsCount += 1;
      continue;
    }

    if (tx.balanceImpactMode === 'TRACKING_ONLY') trackingOnlyInBackupCount += 1;
    else linkedInBackupCount += 1;

    if (
      (tx.type === 'INCOME' || tx.type === 'EXPENSE') &&
      tx.categoryName &&
      !catNames.has(tx.categoryName.trim().toLowerCase())
    ) {
      missingCategoryRefsSet.add(tx.categoryName.trim());
    }

    const isMatch =
      existingIds.has(tx.id) ||
      (tx.sourceTransactionId && existingSourceKeys.has(`src:${tx.sourceTransactionId}`)) ||
      (tx.sourceFingerprint && existingSourceKeys.has(`fp:${tx.sourceFingerprint}`));

    if (isMatch) existingMatchCount += 1;
    else newCount += 1;
  }

  if (invalidRowsCount > 0) {
    return fail(`Validation failed: ${invalidRowsCount} malformed transaction record(s) found inside backup.`, {
      checksumVerified: true,
      checksumAlgorithm: algorithm,
      invalidRowsCount,
    });
  }

  if (linkedInBackupCount > 0) {
    warnings.push(
      `${linkedInBackupCount} record(s) originated as Linked Accounting. Partial Cashflow restore never replays authoritative bank/card/investment movements — use "Restore as Reporting History" or restore a complete vault backup.`
    );
  }

  const inventory = computeCashflowDataInventory(txs, parsed.data.importBatches || []);

  return {
    isValid: true,
    errors: [],
    warnings,
    checksumVerified: true,
    checksumAlgorithm: parsed.checksumAlgorithm || algorithm,
    format: parsed.format,
    schemaVersion: String(parsed.schemaVersion || '1.0'),
    createdAt: parsed.createdAt || null,
    currency: String(parsed.currency || 'INR'),
    inventory,
    newCount,
    existingMatchCount,
    linkedInBackupCount,
    trackingOnlyInBackupCount,
    invalidRowsCount: 0,
    accountReferences: Array.isArray(parsed.data.accountReferences) ? parsed.data.accountReferences : [],
    missingCategoryRefs: Array.from(missingCategoryRefsSet),
    forbiddenFieldsDetected: [],
    backup: parsed as CashflowBackupEnvelope,
  };
}

// ==========================================
// 3. SAFE CASHFLOW RESTORE MODES (Atomic)
// ==========================================

export type CashflowRestoreMode =
  | 'merge'
  | 'replace_tracking_only'
  | 'restore_as_reporting_history';

export interface CashflowRestoreOptions {
  mode: CashflowRestoreMode;
  scopeStartDate?: string;
  scopeEndDate?: string;
  scopeBatchId?: string;
  /** Internal test hook for failure-injection rollback verification. */
  __injectFailAfterCount?: number;
}

export interface CashflowRestoreResult {
  success: boolean;
  mode: CashflowRestoreMode;
  addedCount: number;
  skippedExistingCount: number;
  replacedCount: number;
  protectedLinkedSkippedCount: number;
  createdCategoriesCount: number;
  balanceComparison: FinancialStateComparison;
}

export async function executeCashflowRestore(
  backup: CashflowBackupEnvelope,
  options: CashflowRestoreOptions
): Promise<CashflowRestoreResult> {
  assertVaultWritable('restore Cashflow backup');

  return await runWithVaultMutationLock('restore Cashflow backup', async () => {
    const cfTable = db.cashflowTransactions || db.table('cashflowTransactions');
    const before = await captureFinancialStateSnapshot();

    const [existingTxs, existingCats, settings] = await Promise.all([
      cfTable.toArray() as Promise<CashflowTransaction[]>,
      db.transactionCategories.toArray() as Promise<TransactionCategory[]>,
      db.settings.get('user_settings'),
    ]);

    const validation = await validateCashflowBackupPayload(backup, existingTxs);
    if (!validation.isValid || !validation.backup) {
      throw new Error(validation.errors[0] || 'Backup failed integrity validation before restore.');
    }

    const existingIds = new Set(existingTxs.map((t) => t.id));
    const existingSourceIds = new Set(existingTxs.map((t) => t.sourceTransactionId).filter(Boolean));
    const existingFingerprints = new Set(existingTxs.map((t) => t.sourceFingerprint).filter(Boolean));

    const inScope = (tx: CashflowTransaction) => {
      if (options.scopeBatchId && tx.importBatchId !== options.scopeBatchId) return false;
      if (options.scopeStartDate && tx.date < options.scopeStartDate) return false;
      if (options.scopeEndDate && tx.date > options.scopeEndDate) return false;
      return true;
    };

    const toDeleteIds: string[] = [];
    if (options.mode === 'replace_tracking_only') {
      for (const tx of existingTxs) {
        if (tx.balanceImpactMode === 'TRACKING_ONLY' && inScope(tx)) {
          toDeleteIds.push(tx.id);
        }
      }
    }
    const deletedIdSet = new Set(toDeleteIds);

    const toPut: CashflowTransaction[] = [];
    let skippedExistingCount = 0;
    let protectedLinkedSkippedCount = 0;

    for (const rawTx of validation.backup.data.transactions) {
      const tx = stripDangerousKeys({ ...rawTx });
      if (!inScope(tx)) continue;

      const isOrigLinked = tx.balanceImpactMode !== 'TRACKING_ONLY';

      if (options.mode === 'merge') {
        if (isOrigLinked) {
          // Partial backup must NEVER silently inject authoritative Linked Accounting rows
          protectedLinkedSkippedCount += 1;
          continue;
        }
        const dup =
          existingIds.has(tx.id) ||
          (tx.sourceTransactionId && existingSourceIds.has(tx.sourceTransactionId)) ||
          (tx.sourceFingerprint && existingFingerprints.has(tx.sourceFingerprint));
        if (dup) {
          skippedExistingCount += 1;
          continue;
        }
        toPut.push({ ...tx, balanceImpactMode: 'TRACKING_ONLY' });
      } else if (options.mode === 'replace_tracking_only') {
        if (isOrigLinked) {
          protectedLinkedSkippedCount += 1;
          continue;
        }
        if (existingIds.has(tx.id) && !deletedIdSet.has(tx.id)) {
          skippedExistingCount += 1;
          continue;
        }
        toPut.push({ ...tx, balanceImpactMode: 'TRACKING_ONLY' });
      } else {
        // restore_as_reporting_history — coerce to TRACKING_ONLY preserving original provenance
        const dup =
          existingIds.has(tx.id) ||
          (tx.sourceTransactionId && existingSourceIds.has(tx.sourceTransactionId)) ||
          (tx.sourceFingerprint && existingFingerprints.has(tx.sourceFingerprint));
        if (dup) {
          skippedExistingCount += 1;
          continue;
        }
        const origModeNote = isOrigLinked
          ? '[Restored as Tracking Only; original mode: Linked Accounting]'
          : '';
        toPut.push({
          ...tx,
          balanceImpactMode: 'TRACKING_ONLY',
          notes: origModeNote ? [tx.notes, origModeNote].filter(Boolean).join(' ') : tx.notes,
        });
      }
    }

    // Preserve existing category definitions; only add missing ones referenced by backup
    const existingCatKey = new Set(existingCats.map((c) => `${c.type}:${c.name.trim().toLowerCase()}`));
    const catsToAdd: TransactionCategory[] = [];
    for (const c of validation.backup.data.categories || []) {
      const k = `${c.type}:${(c.name || '').trim().toLowerCase()}`;
      if (!existingCatKey.has(k) && c.id && c.name) {
        catsToAdd.push(stripDangerousKeys({ ...c }));
        existingCatKey.add(k);
      }
    }

    const now = new Date().toISOString();
    try {
      await db.transaction('rw', [cfTable, db.transactionCategories, db.settings, db.auditEvents], async () => {
        if (toDeleteIds.length > 0) {
          await cfTable.bulkDelete(toDeleteIds);
        }
        if (catsToAdd.length > 0) {
          await db.transactionCategories.bulkPut(catsToAdd);
        }
        if (options.__injectFailAfterCount !== undefined && toPut.length > options.__injectFailAfterCount) {
          const partial = toPut.slice(0, options.__injectFailAfterCount);
          if (partial.length > 0) await cfTable.bulkPut(partial);
          throw new Error('INJECTED_RESTORE_FAILURE: Simulated mid-transaction failure.');
        }
        if (toPut.length > 0) {
          await cfTable.bulkPut(toPut);
        }
        if (settings && validation.backup?.data.importBatches?.length) {
          const existingBatchIds = new Set((settings.moneyManagerImportBatches || []).map((b) => b.batchId));
          const mergedBatches = [...(settings.moneyManagerImportBatches || [])];
          for (const b of validation.backup.data.importBatches) {
            if (!existingBatchIds.has(b.batchId)) mergedBatches.push(b);
          }
          await db.settings.put({ ...settings, moneyManagerImportBatches: mergedBatches });
        }
        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'CASHFLOW_BACKUP_RESTORED',
          entityType: 'cashflow_backup',
          entityId: validation.backup!.checksum.slice(0, 16),
          timestamp: now,
          metadata: {
            mode: options.mode,
            addedCount: toPut.length,
            replacedCount: toDeleteIds.length,
            skippedExistingCount,
            protectedLinkedSkippedCount,
            createdCategoriesCount: catsToAdd.length,
          },
        });
      });
    } catch (err) {
      try {
        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'CASHFLOW_OPERATION_FAILED',
          entityType: 'cashflow_restore',
          entityId: options.mode,
          timestamp: new Date().toISOString(),
          metadata: { error: err instanceof Error ? err.message : String(err) },
        });
      } catch {
        // Ignore audit write failure
      }
      throw err;
    }

    const after = await captureFinancialStateSnapshot();
    const balanceComparison = compareFinancialStateSnapshots(before, after);

    return {
      success: true,
      mode: options.mode,
      addedCount: toPut.length,
      skippedExistingCount,
      replacedCount: toDeleteIds.length,
      protectedLinkedSkippedCount,
      createdCategoriesCount: catsToAdd.length,
      balanceComparison,
    };
  });
}

// ==========================================
// 4. SCOPED EXPORT (CSV / JSON / Backup)
// ==========================================

export type CashflowExportScope =
  | 'all'
  | 'month'
  | 'year'
  | 'indian_fy'
  | 'custom'
  | 'batch';

export interface CashflowExportCriteria {
  scope: CashflowExportScope;
  monthKey?: string; // YYYY-MM
  year?: number;
  customStart?: string;
  customEnd?: string;
  batchId?: string;
  category?: string;
  account?: string;
  type?: CashflowTransactionType | 'ALL';
  balanceMode?: 'ALL' | 'TRACKING_ONLY' | 'LINKED_ACCOUNTING';
  source?: 'ALL' | 'MONEY_MANAGER' | 'AFINITY_NATIVE';
}

export function filterCashflowForExport(
  transactions: CashflowTransaction[],
  criteria: CashflowExportCriteria
): CashflowTransaction[] {
  let start = '';
  let end = '';
  if (criteria.scope === 'month' && criteria.monthKey) {
    const b = getMonthBounds(criteria.monthKey);
    start = b.startDate;
    end = b.endDate;
  } else if (criteria.scope === 'year' && criteria.year) {
    start = `${criteria.year}-01-01`;
    end = `${criteria.year}-12-31`;
  } else if (criteria.scope === 'indian_fy') {
    const fyStart = criteria.year ?? getIndianFinancialYearStartYear(new Date());
    start = `${fyStart}-04-01`;
    end = `${fyStart + 1}-03-31`;
  } else if (criteria.scope === 'custom') {
    start = criteria.customStart || '';
    end = criteria.customEnd || '';
  }

  return transactions.filter((tx) => {
    if (start && tx.date < start) return false;
    if (end && tx.date > end) return false;
    if (criteria.scope === 'batch' && criteria.batchId && tx.importBatchId !== criteria.batchId) return false;
    if (criteria.batchId && criteria.scope !== 'batch' && tx.importBatchId !== criteria.batchId) return false;
    if (criteria.category && criteria.category !== 'ALL' && (tx.categoryName || '') !== criteria.category) return false;
    if (criteria.account && criteria.account !== 'ALL' && (tx.paymentSourceName || '') !== criteria.account) return false;
    if (criteria.type && criteria.type !== 'ALL' && tx.type !== criteria.type) return false;
    if (criteria.balanceMode && criteria.balanceMode !== 'ALL') {
      const m = tx.balanceImpactMode === 'TRACKING_ONLY' ? 'TRACKING_ONLY' : 'LINKED_ACCOUNTING';
      if (m !== criteria.balanceMode) return false;
    }
    if (criteria.source && criteria.source !== 'ALL') {
      const s = tx.source === 'MONEY_MANAGER' ? 'MONEY_MANAGER' : 'AFINITY_NATIVE';
      if (s !== criteria.source) return false;
    }
    return true;
  });
}

export function buildCashflowExportCsv(
  transactions: CashflowTransaction[],
  options: { maskValues?: boolean } = {}
): string {
  const mask = Boolean(options.maskValues);
  const headers = [
    'ID',
    'Date',
    'Time',
    'Type',
    'Amount (INR)',
    'Currency',
    'Category',
    'Subcategory',
    'Account',
    'Destination',
    'Merchant',
    'Description',
    'Notes',
    'Accounting Mode',
    'Source',
    'Source Transaction ID',
    'Import Batch ID',
  ];

  const rows = transactions.map((tx) =>
    [
      tx.id,
      tx.date,
      tx.sourceTime || '',
      tx.type,
      mask ? PRIVACY_MASK : Number(tx.amount || 0).toFixed(2),
      'INR',
      tx.categoryName || '',
      tx.subcategoryName || '',
      mask ? '[Masked Account]' : tx.paymentSourceName || '',
      mask ? '' : tx.destinationName || '',
      mask ? '[Masked]' : tx.merchant || '',
      mask ? '[Masked]' : tx.description || '',
      mask ? '' : tx.notes || '',
      tx.balanceImpactMode === 'TRACKING_ONLY' ? 'TRACKING_ONLY' : 'LINKED_ACCOUNTING',
      tx.source === 'MONEY_MANAGER' ? 'MONEY_MANAGER' : 'AFINITY_NATIVE',
      tx.sourceTransactionId || '',
      tx.importBatchId || '',
    ]
      .map(csvSafeCell)
      .join(',')
  );

  return [headers.map(csvSafeCell).join(','), ...rows].join('\n');
}

export function buildCashflowExportJson(
  transactions: CashflowTransaction[],
  scopeLabel: string,
  options: { maskValues?: boolean } = {}
): string {
  const mask = Boolean(options.maskValues);
  const inventory = computeCashflowDataInventory(transactions);
  return JSON.stringify(
    {
      schema: 'afinity-cashflow-export-v1',
      exportKind: 'REPORT_EXPORT_NOT_RESTORABLE_BACKUP',
      scopeLabel,
      generatedAt: new Date().toISOString(),
      privacyMasked: mask,
      summary: mask
        ? {
            totalTransactions: inventory.totalTransactions,
            recordedIncome: PRIVACY_MASK,
            recordedExpenses: PRIVACY_MASK,
            netOperatingCashflow: PRIVACY_MASK,
          }
        : inventory,
      transactions: transactions.map((tx) => ({
        id: tx.id,
        date: tx.date,
        type: tx.type,
        amount: mask ? PRIVACY_MASK : tx.amount,
        categoryName: tx.categoryName,
        subcategoryName: tx.subcategoryName,
        accountName: mask ? '[Masked Account]' : tx.paymentSourceName,
        description: mask ? '[Masked]' : tx.merchant || tx.description,
        balanceImpactMode: tx.balanceImpactMode || 'LINKED_ACCOUNTING',
        source: tx.source || 'AFINITY_NATIVE',
        sourceTransactionId: tx.sourceTransactionId,
        importBatchId: tx.importBatchId,
      })),
    },
    null,
    2
  );
}

// ==========================================
// 5. PROTECTED SCOPED DELETION (Zero clear())
// ==========================================

export type CashflowEraseScope =
  | 'all_tracking_only'
  | 'money_manager'
  | 'native_tracking_only'
  | 'import_batch'
  | 'month'
  | 'year'
  | 'custom'
  | 'account'
  | 'category'
  | 'complete_inspect';

export interface CashflowEraseCriteria {
  scope: CashflowEraseScope;
  batchId?: string;
  monthKey?: string;
  year?: number;
  customStart?: string;
  customEnd?: string;
  accountName?: string;
  categoryName?: string;
}

export interface CashflowDeletionPreview {
  criteria: CashflowEraseCriteria;
  matchedTotal: number;
  eligibleTrackingOnlyIds: string[];
  protectedLinkedIds: string[];
  eligibleCount: number;
  protectedCount: number;
  eligibleIncome: number;
  eligibleExpenses: number;
  protectedIncome: number;
  protectedExpenses: number;
  affectedBatchIds: string[];
  canDeleteAny: boolean;
  completeResetBlocked: boolean;
  blockedReason: string | null;
}

export function previewCashflowDeletion(
  transactions: CashflowTransaction[],
  criteria: CashflowEraseCriteria
): CashflowDeletionPreview {
  const matched = transactions.filter((tx) => {
    switch (criteria.scope) {
      case 'all_tracking_only':
        return tx.balanceImpactMode === 'TRACKING_ONLY';
      case 'money_manager':
        return tx.source === 'MONEY_MANAGER';
      case 'native_tracking_only':
        return tx.source !== 'MONEY_MANAGER' && tx.balanceImpactMode === 'TRACKING_ONLY';
      case 'import_batch':
        return Boolean(criteria.batchId) && tx.importBatchId === criteria.batchId;
      case 'month': {
        if (!criteria.monthKey) return false;
        const b = getMonthBounds(criteria.monthKey);
        return tx.date >= b.startDate && tx.date <= b.endDate;
      }
      case 'year':
        return Boolean(criteria.year) && tx.date.startsWith(`${criteria.year}-`);
      case 'custom':
        if (criteria.customStart && tx.date < criteria.customStart) return false;
        if (criteria.customEnd && tx.date > criteria.customEnd) return false;
        return Boolean(criteria.customStart || criteria.customEnd);
      case 'account':
        return Boolean(criteria.accountName) && (tx.paymentSourceName || '') === criteria.accountName;
      case 'category':
        return Boolean(criteria.categoryName) && (tx.categoryName || '') === criteria.categoryName;
      case 'complete_inspect':
        return true;
      default:
        return false;
    }
  });

  const eligibleTrackingOnlyIds: string[] = [];
  const protectedLinkedIds: string[] = [];
  let eligibleIncome = 0;
  let eligibleExpenses = 0;
  let protectedIncome = 0;
  let protectedExpenses = 0;
  const affectedBatchIds = new Set<string>();

  for (const tx of matched) {
    const amt = Number(tx.amount || 0);
    if (tx.balanceImpactMode === 'TRACKING_ONLY') {
      eligibleTrackingOnlyIds.push(tx.id);
      if (tx.type === 'INCOME') eligibleIncome += amt;
      else if (tx.type === 'EXPENSE') eligibleExpenses += amt;
      if (tx.importBatchId) affectedBatchIds.add(tx.importBatchId);
    } else {
      protectedLinkedIds.push(tx.id);
      if (tx.type === 'INCOME') protectedIncome += amt;
      else if (tx.type === 'EXPENSE') protectedExpenses += amt;
    }
  }

  const completeResetBlocked = criteria.scope === 'complete_inspect' && protectedLinkedIds.length > 0;
  const blockedReason = completeResetBlocked
    ? `${protectedLinkedIds.length} Linked Accounting record(s) are protected and cannot be directly deleted because they represent authoritative bank, cash, wallet, credit card, or investment movements. Only Tracking Only records are eligible for safe deletion.`
    : protectedLinkedIds.length > 0 && eligibleTrackingOnlyIds.length === 0
    ? `All ${protectedLinkedIds.length} matching record(s) are protected Linked Accounting records. Reverse them individually through their originating workflows.`
    : null;

  return {
    criteria,
    matchedTotal: matched.length,
    eligibleTrackingOnlyIds,
    protectedLinkedIds,
    eligibleCount: eligibleTrackingOnlyIds.length,
    protectedCount: protectedLinkedIds.length,
    eligibleIncome: roundMoney(eligibleIncome),
    eligibleExpenses: roundMoney(eligibleExpenses),
    protectedIncome: roundMoney(protectedIncome),
    protectedExpenses: roundMoney(protectedExpenses),
    affectedBatchIds: Array.from(affectedBatchIds),
    canDeleteAny: eligibleTrackingOnlyIds.length > 0,
    completeResetBlocked,
    blockedReason,
  };
}

export interface ProtectedEraseExecutionResult {
  removedCount: number;
  protectedSkippedCount: number;
  balanceComparison: FinancialStateComparison;
  auditEventId: string;
}

export async function executeProtectedCashflowDeletion(
  criteria: CashflowEraseCriteria,
  options: {
    confirmationPhrase: string;
    backupPreparedConfirmed: boolean;
    /** Internal test hook for atomic rollback failure-injection verification. */
    __injectFailAfterCount?: number;
  }
): Promise<ProtectedEraseExecutionResult> {
  assertVaultWritable('erase Cashflow history');

  if (!options.backupPreparedConfirmed) {
    throw new Error('Please confirm that you have prepared a pre-deletion Cashflow backup before erasing history.');
  }
  if (options.confirmationPhrase.trim() !== ERASE_CASHFLOW_CONFIRM_PHRASE) {
    throw new Error(`Invalid confirmation phrase. Type "${ERASE_CASHFLOW_CONFIRM_PHRASE}" exactly to proceed.`);
  }

  return await runWithVaultMutationLock('erase Cashflow history', async () => {
    const cfTable = db.cashflowTransactions || db.table('cashflowTransactions');
    const before = await captureFinancialStateSnapshot();
    const allTx = (await cfTable.toArray()) as CashflowTransaction[];
    const preview = previewCashflowDeletion(allTx, criteria);

    if (preview.eligibleCount === 0) {
      throw new Error(preview.blockedReason || 'No eligible Tracking Only Cashflow records match the selected scope.');
    }

    const auditEventId = generateId('audit');
    const now = new Date().toISOString();

    try {
      await db.transaction('rw', [cfTable, db.auditEvents], async () => {
        if (options.__injectFailAfterCount !== undefined && preview.eligibleTrackingOnlyIds.length > options.__injectFailAfterCount) {
          const partial = preview.eligibleTrackingOnlyIds.slice(0, options.__injectFailAfterCount);
          if (partial.length > 0) await cfTable.bulkDelete(partial);
          throw new Error('INJECTED_DELETE_FAILURE: Simulated mid-transaction deletion failure.');
        }

        // STRICT: NEVER call cfTable.clear() — delete strictly verified eligible TRACKING_ONLY IDs!
        await cfTable.bulkDelete(preview.eligibleTrackingOnlyIds);

        await db.auditEvents.add({
          id: auditEventId,
          type: 'CASHFLOW_HISTORY_ERASED',
          entityType: 'cashflow_history',
          entityId: criteria.scope,
          timestamp: now,
          metadata: {
            scope: criteria.scope,
            removedCount: preview.eligibleCount,
            protectedSkippedCount: preview.protectedCount,
            removedIncome: preview.eligibleIncome,
            removedExpenses: preview.eligibleExpenses,
            affectedBatchIds: preview.affectedBatchIds,
          },
        });
      });
    } catch (err) {
      try {
        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'CASHFLOW_OPERATION_FAILED',
          entityType: 'cashflow_erase',
          entityId: criteria.scope,
          timestamp: new Date().toISOString(),
          metadata: { error: err instanceof Error ? err.message : String(err) },
        });
      } catch {
        // Non-fatal
      }
      throw err;
    }

    const after = await captureFinancialStateSnapshot();
    const balanceComparison = compareFinancialStateSnapshots(before, after);

    return {
      removedCount: preview.eligibleCount,
      protectedSkippedCount: preview.protectedCount,
      balanceComparison,
      auditEventId,
    };
  });
}

// ==========================================
// 6. IMPORT BATCH SUMMARIES
// ==========================================

export interface EnrichedImportBatchSummary {
  batchId: string;
  fileName: string;
  importedAt: string;
  sourceType: 'MONEY_MANAGER' | 'GENERIC_CSV' | 'BACKUP_RESTORE';
  originalCount: number;
  importedCount: number;
  duplicateCount: number;
  rejectedCount: number;
  unresolvedCount: number;
  currentRemainingCount: number;
  recordedIncome: number;
  recordedExpenses: number;
  dateRange: { start: string; end: string } | null;
  canUndo: boolean;
}

export function computeImportBatchSummaries(
  transactions: CashflowTransaction[],
  storedBatches: MoneyManagerImportBatch[]
): EnrichedImportBatchSummary[] {
  const byBatch = new Map<string, CashflowTransaction[]>();
  for (const tx of transactions) {
    if (!tx.importBatchId) continue;
    if (!byBatch.has(tx.importBatchId)) byBatch.set(tx.importBatchId, []);
    byBatch.get(tx.importBatchId)!.push(tx);
  }

  const seenIds = new Set<string>();
  const out: EnrichedImportBatchSummary[] = [];

  for (const b of storedBatches) {
    seenIds.add(b.batchId);
    const live = byBatch.get(b.batchId) || [];
    const inv = computeCashflowDataInventory(live);
    out.push({
      batchId: b.batchId,
      fileName: b.fileName || 'Unknown source',
      importedAt: b.importedAt,
      sourceType: 'MONEY_MANAGER',
      originalCount: b.recordCount + (b.skippedCount || 0) + (b.duplicateCount || 0),
      importedCount: b.recordCount,
      duplicateCount: b.duplicateCount || 0,
      rejectedCount: b.skippedCount || 0,
      unresolvedCount: inv.unresolvedCount,
      currentRemainingCount: live.length,
      recordedIncome: inv.recordedIncome,
      recordedExpenses: inv.recordedExpenses,
      dateRange: inv.earliestDate && inv.latestDate ? { start: inv.earliestDate, end: inv.latestDate } : b.dateRange,
      canUndo: live.length > 0 && live.every((t) => t.balanceImpactMode === 'TRACKING_ONLY'),
    });
  }

  // Also show any orphan batch IDs present on live transactions
  byBatch.forEach((live, batchId) => {
    if (seenIds.has(batchId)) return;
    const inv = computeCashflowDataInventory(live);
    out.push({
      batchId,
      fileName: 'Imported Batch',
      importedAt: live[0]?.createdAt || new Date().toISOString(),
      sourceType: live.some((t) => t.source === 'MONEY_MANAGER') ? 'MONEY_MANAGER' : 'GENERIC_CSV',
      originalCount: live.length,
      importedCount: live.length,
      duplicateCount: 0,
      rejectedCount: 0,
      unresolvedCount: inv.unresolvedCount,
      currentRemainingCount: live.length,
      recordedIncome: inv.recordedIncome,
      recordedExpenses: inv.recordedExpenses,
      dateRange: inv.earliestDate && inv.latestDate ? { start: inv.earliestDate, end: inv.latestDate } : null,
      canUndo: live.every((t) => t.balanceImpactMode === 'TRACKING_ONLY'),
    });
  });

  return out.sort((a, b) => (b.importedAt || '').localeCompare(a.importedAt || ''));
}

// ==========================================
// 7. ROW-LEVEL SOURCE RECONCILIATION & RECOVERY
// ==========================================

export type ReconciliationRowStatus =
  | 'exact_match'
  | 'missing'
  | 'deleted_with_audit_evidence'
  | 'duplicate_excluded'
  | 'possible_duplicate'
  | 'modified_value'
  | 'unresolved_classification'
  | 'invalid';

export interface ReconciliationDiscrepancyRow {
  sourceKey: string;
  rowIndex: number;
  sourceTransactionId: string;
  date: string;
  description: string;
  amount: number;
  type: string;
  category: string;
  account: string;
  status: ReconciliationRowStatus;
  reason: string;
  matchedStoredId?: string;
  recoverable: boolean;
  parsedRow?: MoneyManagerParsedRow;
}

export interface SourceReconciliationReport {
  analyzedAt: string;
  sourceCount: number;
  storedMoneyManagerCount: number;
  storedTotalCount: number;
  exactMatchedCount: number;
  missingCount: number;
  deletedWithAuditCount: number;
  duplicateExcludedCount: number;
  possibleDuplicateCount: number;
  modifiedValueCount: number;
  unresolvedCount: number;
  invalidCount: number;
  sourceIncome: number;
  sourceExpenses: number;
  storedIncome: number;
  storedExpenses: number;
  rows: ReconciliationDiscrepancyRow[];
}

export function reconcileSourceAgainstStored(
  sourceRows: MoneyManagerParsedRow[],
  storedTransactions: CashflowTransaction[],
  auditEvents: AuditEvent[] = []
): SourceReconciliationReport {
  const bySourceId = new Map<string, CashflowTransaction>();
  const byFingerprint = new Map<string, CashflowTransaction[]>();
  const byDateAmount = new Map<string, CashflowTransaction[]>();

  let storedIncome = 0;
  let storedExpenses = 0;
  let storedMM = 0;

  for (const tx of storedTransactions) {
    if (tx.source === 'MONEY_MANAGER') {
      storedMM += 1;
      if (tx.type === 'INCOME') storedIncome += Number(tx.amount || 0);
      else if (tx.type === 'EXPENSE') storedExpenses += Number(tx.amount || 0);
    }
    if (tx.sourceTransactionId) bySourceId.set(tx.sourceTransactionId, tx);
    if (tx.sourceFingerprint) {
      if (!byFingerprint.has(tx.sourceFingerprint)) byFingerprint.set(tx.sourceFingerprint, []);
      byFingerprint.get(tx.sourceFingerprint)!.push(tx);
    }
    const daKey = `${tx.date}|${roundMoney(tx.amount)}`;
    if (!byDateAmount.has(daKey)) byDateAmount.set(daKey, []);
    byDateAmount.get(daKey)!.push(tx);
  }

  const deletedBatchCount = auditEvents.filter(
    (e) => e.type === 'MM_IMPORT_BATCH_UNDONE' || e.type === 'CASHFLOW_HISTORY_ERASED'
  ).length;

  const seenSourceFingerprints = new Set<string>();
  const rows: ReconciliationDiscrepancyRow[] = [];

  let exactMatchedCount = 0;
  let missingCount = 0;
  let deletedWithAuditCount = 0;
  let duplicateExcludedCount = 0;
  let possibleDuplicateCount = 0;
  let modifiedValueCount = 0;
  let unresolvedCount = 0;
  let invalidCount = 0;
  let sourceIncome = 0;
  let sourceExpenses = 0;

  for (const row of sourceRows) {
    const srcId = (row.sourceTransactionId || row.sourceFingerprint || '').slice(0, 24);
    const amount = roundMoney(row.amount || 0);
    const type = row.resolvedType || 'EXPENSE';

    if (!row.isValid || row.validationErrors.length > 0) {
      invalidCount += 1;
      rows.push({
        sourceKey: `row_${row.rowNumber}`,
        rowIndex: row.rowNumber,
        sourceTransactionId: srcId,
        date: row.date || '',
        description: row.description || row.notes || '',
        amount,
        type,
        category: row.categoryName || '',
        account: row.accountName || '',
        status: 'invalid',
        reason: row.validationErrors.join('; ') || 'Invalid source row',
        recoverable: false,
      });
      continue;
    }

    if (type === 'INCOME') sourceIncome += amount;
    else if (type === 'EXPENSE') sourceExpenses += amount;

    // Duplicate inside the source file itself
    if (row.sourceFingerprint && seenSourceFingerprints.has(row.sourceFingerprint)) {
      duplicateExcludedCount += 1;
      rows.push({
        sourceKey: `row_${row.rowNumber}`,
        rowIndex: row.rowNumber,
        sourceTransactionId: srcId,
        date: row.date,
        description: row.description || row.notes || '',
        amount,
        type,
        category: row.categoryName || '',
        account: row.accountName || '',
        status: 'duplicate_excluded',
        reason: 'Duplicate source fingerprint within the uploaded file',
        recoverable: false,
      });
      continue;
    }
    if (row.sourceFingerprint) seenSourceFingerprints.add(row.sourceFingerprint);

    const exact =
      (row.sourceFingerprint && byFingerprint.get(row.sourceFingerprint)?.[0]) ||
      (srcId && bySourceId.get(srcId));

    if (exact) {
      const valueChanged =
        roundMoney(exact.amount) !== amount ||
        exact.date !== row.date ||
        (exact.type !== type && type !== 'AMBIGUOUS' && type !== 'INVALID');

      if (valueChanged) {
        modifiedValueCount += 1;
        rows.push({
          sourceKey: `row_${row.rowNumber}`,
          rowIndex: row.rowNumber,
          sourceTransactionId: srcId,
          date: row.date,
          description: row.description || row.notes || '',
          amount,
          type,
          category: row.categoryName || '',
          account: row.accountName || '',
          status: 'modified_value',
          reason: `Stored record differs (amount ${exact.amount} vs ${amount}, date ${exact.date} vs ${row.date})`,
          matchedStoredId: exact.id,
          recoverable: false,
        });
      } else if (isUnresolvedClassification(exact)) {
        unresolvedCount += 1;
        rows.push({
          sourceKey: `row_${row.rowNumber}`,
          rowIndex: row.rowNumber,
          sourceTransactionId: srcId,
          date: row.date,
          description: row.description || row.notes || '',
          amount,
          type,
          category: row.categoryName || '',
          account: row.accountName || '',
          status: 'unresolved_classification',
          reason: 'Matched record exists but has unresolved/missing category classification',
          matchedStoredId: exact.id,
          recoverable: false,
        });
      } else {
        exactMatchedCount += 1;
        rows.push({
          sourceKey: `row_${row.rowNumber}`,
          rowIndex: row.rowNumber,
          sourceTransactionId: srcId,
          date: row.date,
          description: row.description || row.notes || '',
          amount,
          type,
          category: row.categoryName || '',
          account: row.accountName || '',
          status: 'exact_match',
          reason: 'Exact source fingerprint match',
          matchedStoredId: exact.id,
          recoverable: false,
        });
      }
      continue;
    }

    // Check possible duplicate (same date & amount, different fingerprint)
    const possible = byDateAmount.get(`${row.date}|${amount}`);
    if (possible && possible.length > 0) {
      possibleDuplicateCount += 1;
      rows.push({
        sourceKey: `row_${row.rowNumber}`,
        rowIndex: row.rowNumber,
        sourceTransactionId: srcId,
        date: row.date,
        description: row.description || row.notes || '',
        amount,
        type,
        category: row.categoryName || '',
        account: row.accountName || '',
        status: 'possible_duplicate',
        reason: `Possible match by date/amount with stored entry (${possible[0].categoryName || 'Entry'}) — review before recovering`,
        matchedStoredId: possible[0].id,
        recoverable: true,
        parsedRow: row,
      });
      continue;
    }

    // Truly missing record — never fabricate a reason if no audit evidence exists
    if (deletedBatchCount > 0) {
      deletedWithAuditCount += 1;
      rows.push({
        sourceKey: `row_${row.rowNumber}`,
        rowIndex: row.rowNumber,
        sourceTransactionId: srcId,
        date: row.date,
        description: row.description || row.notes || '',
        amount,
        type,
        category: row.categoryName || '',
        account: row.accountName || '',
        status: 'deleted_with_audit_evidence',
        reason: 'Missing from current store; prior batch undo / history erase event exists in audit log (exact row correlation unverified)',
        recoverable: true,
        parsedRow: row,
      });
    } else {
      missingCount += 1;
      rows.push({
        sourceKey: `row_${row.rowNumber}`,
        rowIndex: row.rowNumber,
        sourceTransactionId: srcId,
        date: row.date,
        description: row.description || row.notes || '',
        amount,
        type,
        category: row.categoryName || '',
        account: row.accountName || '',
        status: 'missing',
        reason: 'Unknown — no matching record or prior deletion evidence found',
        recoverable: true,
        parsedRow: row,
      });
    }
  }

  return {
    analyzedAt: new Date().toISOString(),
    sourceCount: sourceRows.length,
    storedMoneyManagerCount: storedMM,
    storedTotalCount: storedTransactions.length,
    exactMatchedCount,
    missingCount,
    deletedWithAuditCount,
    duplicateExcludedCount,
    possibleDuplicateCount,
    modifiedValueCount,
    unresolvedCount,
    invalidCount,
    sourceIncome: roundMoney(sourceIncome),
    sourceExpenses: roundMoney(sourceExpenses),
    storedIncome: roundMoney(storedIncome),
    storedExpenses: roundMoney(storedExpenses),
    rows,
  };
}

export function exportDiscrepancyDiagnosticsCsv(
  rows: ReconciliationDiscrepancyRow[],
  options: { maskValues?: boolean } = {}
): string {
  const mask = Boolean(options.maskValues);
  const headers = ['Row', 'Source ID', 'Date', 'Type', 'Amount (INR)', 'Category', 'Account', 'Description', 'Status', 'Reason'];
  const lines = rows.map((r) =>
    [
      r.rowIndex,
      r.sourceTransactionId,
      r.date,
      r.type,
      mask ? PRIVACY_MASK : r.amount.toFixed(2),
      r.category,
      mask ? '[Masked]' : r.account,
      mask ? '[Masked]' : r.description,
      r.status,
      r.reason,
    ]
      .map(csvSafeCell)
      .join(',')
  );
  return [headers.map(csvSafeCell).join(','), ...lines].join('\n');
}

export async function recoverMissingSourceRecords(
  selectedRows: ReconciliationDiscrepancyRow[],
  sourceFileName = 'reconciliation_recovery'
): Promise<{
  recoveredCount: number;
  skippedDuplicateCount: number;
  batchId: string;
  balanceComparison: FinancialStateComparison;
}> {
  assertVaultWritable('recover missing Cashflow records');

  const eligible = selectedRows.filter((r) => r.recoverable && r.parsedRow && r.parsedRow.isValid);
  if (eligible.length === 0) {
    throw new Error('No eligible missing source records selected for recovery.');
  }

  return await runWithVaultMutationLock('recover missing Cashflow records', async () => {
    const cfTable = db.cashflowTransactions || db.table('cashflowTransactions');
    const before = await captureFinancialStateSnapshot();
    const existing = (await cfTable.toArray()) as CashflowTransaction[];
    const existingFps = new Set(existing.map((t) => t.sourceFingerprint).filter(Boolean));

    const batchId = generateId('mm_rec');
    const now = new Date().toISOString();
    const toInsert: CashflowTransaction[] = [];
    let skippedDuplicateCount = 0;

    for (const item of eligible) {
      const p = item.parsedRow!;
      if (p.sourceFingerprint && existingFps.has(p.sourceFingerprint)) {
        skippedDuplicateCount += 1;
        continue;
      }
      if (p.sourceFingerprint) existingFps.add(p.sourceFingerprint);

      const safeType: CashflowTransactionType =
        p.resolvedType === 'INCOME' || p.resolvedType === 'EXPENSE' || p.resolvedType === 'TRANSFER'
          ? p.resolvedType
          : 'EXPENSE';

      const catId = (p.categoryName || 'uncategorized').toLowerCase().replace(/[^a-z0-9]+/g, '_');
      const subId = p.subcategoryName
        ? `${catId}_${p.subcategoryName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`
        : '';

      toInsert.push({
        id: generateId('cf'),
        date: p.date,
        type: safeType,
        amount: roundMoney(p.amount),
        categoryId: catId,
        categoryName: p.categoryName || 'Uncategorized',
        subcategoryId: subId,
        subcategoryName: p.subcategoryName || undefined,
        merchant: p.description || p.notes || p.categoryName || 'Recovered Entry',
        description: p.description || p.notes || p.categoryName || 'Recovered Entry',
        notes: p.notes || undefined,
        paymentSourceType: 'external',
        paymentSourceId: 'external_recovered',
        paymentSourceName: p.accountName || 'External Account',
        sourceAccountName: p.accountName || 'External Account',
        sourceTime: p.sourceTime || undefined,
        balanceImpactMode: 'TRACKING_ONLY', // STRICT: Never alter balances during recovery
        source: 'MONEY_MANAGER',
        sourceTransactionId: (p.sourceTransactionId || p.sourceFingerprint || '').slice(0, 24),
        sourceFingerprint: p.sourceFingerprint,
        importBatchId: batchId,
        createdAt: now,
        updatedAt: now,
      });
    }

    await db.transaction('rw', [cfTable, db.auditEvents], async () => {
      if (toInsert.length > 0) await cfTable.bulkPut(toInsert);
      await db.auditEvents.add({
        id: generateId('audit'),
        type: 'CASHFLOW_MISSING_RECOVERED',
        entityType: 'cashflow_reconciliation',
        entityId: batchId,
        timestamp: now,
        metadata: {
          sourceFileName,
          recoveredCount: toInsert.length,
          skippedDuplicateCount,
          balanceImpactMode: 'TRACKING_ONLY',
        },
      });
    });

    const after = await captureFinancialStateSnapshot();
    return {
      recoveredCount: toInsert.length,
      skippedDuplicateCount,
      batchId,
      balanceComparison: compareFinancialStateSnapshots(before, after),
    };
  });
}

// ==========================================
// 8. GENERIC STRUCTURED CSV ADAPTER (Reusing MM Parser)
// ==========================================

export function parseStructuredCashflowCsvText(
  csvText: string,
  fileName = 'cashflow_import.csv'
): { parseResult: MoneyManagerParseResult; rejectedRows: Array<{ rowNumber: number; reason: string; raw: string }> } {
  if (csvText.length > MM_MAX_FILE_SIZE_BYTES) {
    throw new Error(`CSV file exceeds maximum size (${Math.round(MM_MAX_FILE_SIZE_BYTES / (1024 * 1024))} MB).`);
  }

  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) {
    throw new Error('CSV file must include a header row and at least one transaction row.');
  }

  const { headerRowIndex, mapping } = detectHeaderAndMapping(matrix);
  const headers = matrix[headerRowIndex] || [];
  const dataRows = matrix.slice(headerRowIndex + 1);
  const rejectedRows: Array<{ rowNumber: number; reason: string; raw: string }> = [];
  const validRows: MoneyManagerParsedRow[] = [];
  const invalidRows: MoneyManagerParsedRow[] = [];
  const uniqueAccounts = new Set<string>();
  const uniqueCatMap = new Map<string, { type: 'INCOME' | 'EXPENSE'; category: string; subcategory: string; count: number }>();

  let incomeCount = 0;
  let expenseCount = 0;
  let transferCount = 0;
  let incomeTotal = 0;
  let expenseTotal = 0;
  let transferTotal = 0;
  let minDate = '';
  let maxDate = '';

  const findHeader = (re: RegExp) => headers.findIndex((h) => re.test(h));
  const dateIdx = mapping.date ?? findHeader(/date/i);
  const amtIdx = mapping.amount ?? findHeader(/amount|inr|value/i);
  const typeIdx = mapping.type ?? findHeader(/type|income|expense/i);
  const catIdx = mapping.category ?? findHeader(/category/i);
  const subIdx = mapping.subcategory ?? findHeader(/sub/i);
  const accIdx = mapping.account ?? findHeader(/account|source|wallet|card/i);
  const descIdx = mapping.description ?? mapping.notes ?? findHeader(/merchant|desc|note|payee/i);

  for (let i = 0; i < dataRows.length; i++) {
    const rawCells = dataRows[i];
    if (!rawCells || rawCells.every((c) => !String(c || '').trim())) continue;
    const rowNumber = headerRowIndex + i + 2;

    const get = (idx: number | undefined) => (idx !== undefined && idx >= 0 ? String(rawCells[idx] ?? '').trim() : '');
    const rawDate = get(dateIdx);
    const rawAmount = get(amtIdx);
    const rawType = get(typeIdx);
    const rawCat = get(catIdx);
    const rawSub = get(subIdx);
    const rawAcc = get(accIdx) || 'External Account';
    const rawDesc = get(descIdx);

    const parsedDate = parseMoneyManagerDate(rawDate);
    const parsedAmount = parseMoneyManagerAmount(rawAmount);

    if (!parsedDate || parsedAmount === null || !Number.isFinite(parsedAmount) || parsedAmount < 0) {
      const reason = !parsedDate ? `Invalid date: "${rawDate}"` : `Invalid amount: "${rawAmount}"`;
      rejectedRows.push({ rowNumber, reason, raw: rawCells.join(' | ') });
      invalidRows.push({
        rowNumber,
        rawDate,
        date: '',
        rawType,
        resolvedType: 'INVALID',
        reportingCategory: 'excluded',
        classificationFlag: 'ambiguous',
        amount: 0,
        rawAmount,
        signedAmount: 0,
        currency: 'INR',
        accountName: rawAcc,
        categoryName: rawCat || 'Uncategorized',
        subcategoryName: rawSub || '',
        description: rawDesc || undefined,
        sourceFingerprint: `invalid_${rowNumber}`,
        occurrenceIndex: 0,
        validationErrors: [reason],
        warnings: [],
        isValid: false,
      });
      continue;
    }

    const typeUpper = rawType.toUpperCase();
    const resolvedType: MoneyManagerParsedRow['resolvedType'] = typeUpper.includes('INC')
      ? 'INCOME'
      : typeUpper.includes('TRANS')
      ? 'TRANSFER'
      : 'EXPENSE';

    const reportingCategory: MoneyManagerParsedRow['reportingCategory'] =
      resolvedType === 'INCOME' ? 'income' : resolvedType === 'TRANSFER' ? 'transfer' : 'expense';

    const amount = roundMoney(parsedAmount);
    const signedAmount = resolvedType === 'EXPENSE' ? -amount : amount;
    const categoryName = rawCat || 'Uncategorized';
    const subcategoryName = rawSub || '';

    const fp = buildSourceFingerprintBase({
      date: parsedDate.date,
      sourceTime: parsedDate.time,
      type: resolvedType,
      amount,
      accountName: rawAcc,
      categoryName,
      subcategoryName,
      description: rawDesc || undefined,
      notes: rawDesc || undefined,
    });

    uniqueAccounts.add(rawAcc);
    if (!minDate || parsedDate.date < minDate) minDate = parsedDate.date;
    if (!maxDate || parsedDate.date > maxDate) maxDate = parsedDate.date;

    if (resolvedType === 'INCOME') {
      incomeCount += 1;
      incomeTotal += amount;
    } else if (resolvedType === 'TRANSFER') {
      transferCount += 1;
      transferTotal += amount;
    } else {
      expenseCount += 1;
      expenseTotal += amount;
    }

    if (resolvedType === 'INCOME' || resolvedType === 'EXPENSE') {
      const ck = `${resolvedType}:${categoryName.toLowerCase()}:${subcategoryName.toLowerCase()}`;
      const existingCat = uniqueCatMap.get(ck);
      if (existingCat) existingCat.count += 1;
      else uniqueCatMap.set(ck, { type: resolvedType, category: categoryName, subcategory: subcategoryName, count: 1 });
    }

    validRows.push({
      rowNumber,
      rawDate,
      date: parsedDate.date,
      sourceTime: parsedDate.time,
      rawType: rawType || resolvedType,
      resolvedType,
      reportingCategory,
      classificationFlag: resolvedType === 'TRANSFER' ? 'transfer_excluded' : 'confirmed',
      amount,
      rawAmount,
      signedAmount,
      currency: 'INR',
      accountName: rawAcc,
      categoryName,
      subcategoryName,
      description: rawDesc || categoryName,
      notes: rawDesc || undefined,
      sourceFingerprint: fp,
      occurrenceIndex: 0,
      validationErrors: [],
      warnings: [],
      isValid: true,
    });
  }

  const parseResult: MoneyManagerParseResult = {
    fileName,
    sheetName: 'CSV',
    headerRowIndex,
    headers,
    mapping,
    totalDataRows: validRows.length + invalidRows.length,
    validRows,
    invalidRows,
    ambiguousRows: [],
    incomeCount,
    expenseCount,
    transferCount,
    incomeTotal: roundMoney(incomeTotal),
    expenseTotal: roundMoney(expenseTotal),
    transferTotal: roundMoney(transferTotal),
    netCashflow: roundMoney(incomeTotal - expenseTotal),
    dateRange: minDate && maxDate ? { start: minDate, end: maxDate } : null,
    uniqueAccounts: Array.from(uniqueAccounts),
    uniqueCategories: Array.from(uniqueCatMap.values()),
    warnings: rejectedRows.length > 0 ? [`${rejectedRows.length} row(s) rejected during validation.`] : [],
  };

  return { parseResult, rejectedRows };
}
