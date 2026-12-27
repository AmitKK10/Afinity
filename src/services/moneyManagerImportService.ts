/**
 * MM-01 Money Manager Historical Import, Balance-Preservation Verifier & Reconciliation Engine
 *
 * Non-negotiable safety invariants:
 * - Zero changes to any existing bank, cash, wallet, FD, credit card, investment, IPO, or Khatabook balance
 * - Zero mutations to snapshots, balanceHistory, financialGoals, or recurringCommitments
 * - All imported rows are strictly tagged `balanceImpactMode: 'TRACKING_ONLY'` and `source: 'MONEY_MANAGER'`
 * - Captures exact per-entity financial state BEFORE and AFTER import (not just net worth!)
 * - Runs inside `runWithVaultMutationLock` + atomic Dexie `rw` transaction with automatic rollback
 * - Supports safe single-batch undo without affecting unrelated records or balances
 * - Produces side-by-side reconciliation reports and formula-safe CSV exports
 */

import { db } from './db';
import { generateId } from './repository';
import { runWithVaultMutationLock } from './backupRestoreService';
import { assertVaultWritable } from '../utils/appSafety';
import { roundMoney, type MoneyManagerParseResult, type MoneyManagerParsedRow } from './moneyManagerParser';
import type {
  CashflowPaymentSourceType,
  CashflowTransaction,
  MoneyManagerAccountMapping,
  MoneyManagerImportBatch,
  TransactionCategory,
  TransactionSubcategory,
  UserSettings,
} from '../types';

export interface FinancialEntityBalanceSnapshot {
  id: string;
  name: string;
  amount: number;
}

export interface FinancialStateSnapshot {
  capturedAt: string;
  banks: FinancialEntityBalanceSnapshot[];
  cashHoldings: FinancialEntityBalanceSnapshot[];
  wallets: FinancialEntityBalanceSnapshot[];
  creditCards: FinancialEntityBalanceSnapshot[];
  fixedDeposits: FinancialEntityBalanceSnapshot[];
  investments: FinancialEntityBalanceSnapshot[];
  ipoApplications: FinancialEntityBalanceSnapshot[];
  receivables: FinancialEntityBalanceSnapshot[];
  payables: FinancialEntityBalanceSnapshot[];
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  snapshotsCount: number;
  snapshotsDigest: string;
  balanceHistoryCount: number;
  balanceHistoryDigest: string;
}

export interface FinancialBalanceDiffItem {
  group: string;
  id: string;
  name: string;
  before: number;
  after: number;
  diff: number;
}

export interface FinancialStateComparison {
  identical: boolean;
  entityDifferences: FinancialBalanceDiffItem[];
  totalAssetsDiff: number;
  totalLiabilitiesDiff: number;
  netWorthDiff: number;
  snapshotsChanged: boolean;
  balanceHistoryChanged: boolean;
}

export interface CategoryPlanItem {
  key: string;
  type: 'INCOME' | 'EXPENSE';
  sourceCategory: string;
  sourceSubcategory: string;
  count: number;
  action: 'reuse' | 'create_subcategory' | 'create_category';
  existingCategoryId?: string;
  existingCategoryName?: string;
  existingSubcategoryId?: string;
  existingSubcategoryName?: string;
  approved: boolean;
}

export interface DuplicateCandidate {
  row: MoneyManagerParsedRow;
  reason: 'exact_imported' | 'native_fuzzy_match';
  matchedTransactionId: string;
  matchedSummary: string;
}

export interface MoneyManagerImportPreview {
  totalRows: number;
  readyRows: MoneyManagerParsedRow[];
  skippedDuplicates: DuplicateCandidate[];
  nativeOverlapWarnings: DuplicateCandidate[];
  invalidRows: MoneyManagerParsedRow[];
  ambiguousRows: MoneyManagerParsedRow[];
  incomeCount: number;
  expenseCount: number;
  transferCount: number;
  incomeTotal: number;
  expenseTotal: number;
  transferTotal: number;
  netCashflow: number;
  dateRange: { start: string; end: string } | null;
  categoryPlan: CategoryPlanItem[];
  unmappedAccounts: string[];
  expectedBalanceImpact: 0;
}

export interface MoneyManagerImportResult {
  success: boolean;
  batch: MoneyManagerImportBatch;
  importedTransactions: CashflowTransaction[];
  createdCategoriesCount: number;
  createdSubcategoriesCount: number;
  skippedDuplicateCount: number;
  skippedInvalidCount: number;
  balanceComparison: FinancialStateComparison;
  error?: string;
}

export interface ReconciliationBucketRow {
  key: string;
  label: string;
  sublabel?: string;
  sourceCount: number;
  importedCount: number;
  countDiff: number;
  sourceIncome: number;
  importedIncome: number;
  incomeDiff: number;
  sourceExpense: number;
  importedExpense: number;
  expenseDiff: number;
  sourceTransfer: number;
  importedTransfer: number;
  transferDiff: number;
  sourceNet: number;
  importedNet: number;
  netDiff: number;
}

export interface ReconciliationDiscrepancy {
  kind:
    | 'missing_in_afinity'
    | 'extra_in_afinity'
    | 'duplicate'
    | 'amount_mismatch'
    | 'date_mismatch'
    | 'category_mismatch'
    | 'classification_mismatch'
    | 'unmapped_account'
    | 'invalid_rejected'
    | 'ambiguous_review';
  severity: 'info' | 'warning' | 'error';
  fingerprint?: string;
  rowNumber?: number;
  summary: string;
  sourceValue?: string;
  importedValue?: string;
}

export interface MoneyManagerReconciliationReport {
  generatedAt: string;
  fileName: string;
  sheetName: string;
  summary: {
    sourceTotal: number;
    importedTotal: number;
    totalDiff: number;
    sourceIncomeCount: number;
    importedIncomeCount: number;
    incomeCountDiff: number;
    sourceExpenseCount: number;
    importedExpenseCount: number;
    expenseCountDiff: number;
    sourceTransferCount: number;
    importedTransferCount: number;
    transferCountDiff: number;
    sourceIncomeTotal: number;
    importedIncomeTotal: number;
    incomeTotalDiff: number;
    sourceExpenseTotal: number;
    importedExpenseTotal: number;
    expenseTotalDiff: number;
    sourceTransferTotal: number;
    importedTransferTotal: number;
    transferTotalDiff: number;
    sourceNetCashflow: number;
    importedNetCashflow: number;
    netCashflowDiff: number;
    matchedRecordsCount: number;
    unmatchedSourceCount: number;
    isFullyReconciled: boolean;
  };
  monthly: ReconciliationBucketRow[];
  byCategory: ReconciliationBucketRow[];
  bySubcategory: ReconciliationBucketRow[];
  byAccount: ReconciliationBucketRow[];
  discrepancies: ReconciliationDiscrepancy[];
  balanceComparison?: FinancialStateComparison;
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function normalizeName(name: string): string {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function digestStrings(items: string[]): string {
  let h = 2166136261;
  const sorted = items.slice().sort();
  for (const s of sorted) {
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function safeSlug(input: string): string {
  return String(input || 'item')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32) || 'item';
}

/**
 * Neutralizes CSV formula injection (=, +, -, @, tab, CR) on reconciliation exports.
 */
export function csvSafeCell(value: unknown): string {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Captures the EXACT individual balance of every financial entity plus snapshots & balanceHistory digests.
 */
export async function captureFinancialStateSnapshot(): Promise<FinancialStateSnapshot> {
  const [
    bankAccounts,
    cashHoldings,
    wallets,
    creditCards,
    fixedDeposits,
    investments,
    ipos,
    khatabook,
    snapshots,
    balanceHistory,
  ] = await Promise.all([
    db.bankAccounts.toArray(),
    db.cashHoldings.toArray(),
    db.wallets.toArray(),
    db.creditCards.toArray(),
    db.fixedDeposits.toArray(),
    db.investmentHoldings.toArray(),
    db.ipoApplications.toArray(),
    db.khatabookEntries.toArray(),
    db.snapshots.toArray(),
    db.balanceHistory.toArray(),
  ]);

  const mapSnap = (rows: Array<{ id: string; name?: string; displayName?: string }>, getter: (r: any) => number) =>
    rows
      .map((r) => ({
        id: r.id,
        name: r.displayName || r.name || r.id,
        amount: roundMoney(Number(getter(r) || 0)),
      }))
      .sort((a, b) => a.id.localeCompare(b.id));

  const banks = mapSnap(bankAccounts, (r) => r.balance);
  const cash = mapSnap(cashHoldings, (r) => r.balance);
  const walletList = mapSnap(wallets, (r) => r.balance);
  const cards = mapSnap(creditCards, (r) => (r.outstanding !== undefined ? r.outstanding : r.outstandingBalance));
  const fds = mapSnap(fixedDeposits, (r) => (r.balance !== undefined ? r.balance : r.principal));
  const invs = mapSnap(investments, (r) => (r.currentValue !== undefined ? r.currentValue : r.investedAmount));
  const ipoList = mapSnap(ipos, (r) => r.blockedAmount);

  const receivables = mapSnap(
    khatabook.filter((k) => String(k.entryType || k.type).toUpperCase() === 'RECEIVABLE'),
    (r) => (r.remainingAmount !== undefined ? r.remainingAmount : r.amount)
  );
  const payables = mapSnap(
    khatabook.filter((k) => String(k.entryType || k.type).toUpperCase() === 'PAYABLE'),
    (r) => (r.remainingAmount !== undefined ? r.remainingAmount : r.amount)
  );

  const sum = (arr: FinancialEntityBalanceSnapshot[]) => roundMoney(arr.reduce((s, x) => s + x.amount, 0));

  const activeBanksSum = roundMoney(
    bankAccounts
      .filter((b) => b.status !== 'archived' && b.status !== 'closed')
      .reduce((s, b) => s + Number(b.balance || 0), 0)
  );
  const activeCashSum = roundMoney(
    cashHoldings
      .filter((c) => c.status !== 'archived' && c.status !== 'closed')
      .reduce((s, c) => s + Number(c.balance || 0), 0)
  );
  const activeWalletsSum = roundMoney(
    wallets
      .filter((w) => w.status !== 'archived' && w.status !== 'closed' && w.includeInNetWorth !== false)
      .reduce((s, w) => s + Number(w.balance || 0), 0)
  );
  const activeFdsSum = roundMoney(
    fixedDeposits
      .filter((f) => f.status !== 'archived' && f.status !== 'closed' && String(f.fdStatus) !== 'withdrawn')
      .reduce((s, f) => s + Number(f.balance ?? f.principal ?? 0), 0)
  );
  const activeInvSum = roundMoney(
    investments
      .filter((i) => i.status !== 'archived' && i.status !== 'closed' && i.includeInNetWorth !== false)
      .reduce((s, i) => s + Number(i.currentValue ?? i.investedAmount ?? 0), 0)
  );
  const activeRecSum = roundMoney(
    khatabook
      .filter((k) => !k.isSettled && String(k.entryType || k.type).toUpperCase() === 'RECEIVABLE' && k.includeInNetWorth !== false)
      .reduce((s, k) => s + Number(k.remainingAmount ?? k.amount ?? 0), 0)
  );
  const activeCardsSum = roundMoney(
    creditCards
      .filter((c) => c.status !== 'archived' && c.status !== 'closed' && c.includeInNetWorth !== false)
      .reduce((s, c) => s + Number(c.outstanding ?? c.outstandingBalance ?? 0), 0)
  );
  const activePaySum = roundMoney(
    khatabook
      .filter((k) => !k.isSettled && String(k.entryType || k.type).toUpperCase() === 'PAYABLE' && k.includeInNetWorth !== false)
      .reduce((s, k) => s + Number(k.remainingAmount ?? k.amount ?? 0), 0)
  );

  const totalAssets = roundMoney(activeBanksSum + activeCashSum + activeWalletsSum + activeFdsSum + activeInvSum + activeRecSum);
  const totalLiabilities = roundMoney(activeCardsSum + activePaySum);
  const netWorth = roundMoney(totalAssets - totalLiabilities);

  return {
    capturedAt: new Date().toISOString(),
    banks,
    cashHoldings: cash,
    wallets: walletList,
    creditCards: cards,
    fixedDeposits: fds,
    investments: invs,
    ipoApplications: ipoList,
    receivables,
    payables,
    totalAssets,
    totalLiabilities,
    netWorth,
    snapshotsCount: snapshots.length,
    snapshotsDigest: digestStrings(snapshots.map((s) => `${s.id}:${s.date}:${s.netWorth}`)),
    balanceHistoryCount: balanceHistory.length,
    balanceHistoryDigest: digestStrings(balanceHistory.map((h) => `${h.id}:${h.entityId}:${h.newBalance}`)),
  };
}

/**
 * Verifies exact per-entity equality between two financial state snapshots.
 */
export function compareFinancialStateSnapshots(
  before: FinancialStateSnapshot,
  after: FinancialStateSnapshot
): FinancialStateComparison {
  const diffs: FinancialBalanceDiffItem[] = [];

  const compareGroup = (
    group: string,
    a: FinancialEntityBalanceSnapshot[],
    b: FinancialEntityBalanceSnapshot[]
  ) => {
    const mapA = new Map(a.map((x) => [x.id, x]));
    const mapB = new Map(b.map((x) => [x.id, x]));
    const allIds = new Set([...mapA.keys(), ...mapB.keys()]);
    for (const id of allIds) {
      const xa = mapA.get(id);
      const xb = mapB.get(id);
      const va = xa?.amount ?? 0;
      const vb = xb?.amount ?? 0;
      if (Math.abs(vb - va) > 0.001 || !xa || !xb) {
        diffs.push({
          group,
          id,
          name: xb?.name || xa?.name || id,
          before: va,
          after: vb,
          diff: roundMoney(vb - va),
        });
      }
    }
  };

  compareGroup('Bank Account', before.banks, after.banks);
  compareGroup('Cash Holding', before.cashHoldings, after.cashHoldings);
  compareGroup('Wallet', before.wallets, after.wallets);
  compareGroup('Credit Card', before.creditCards, after.creditCards);
  compareGroup('Fixed Deposit', before.fixedDeposits, after.fixedDeposits);
  compareGroup('Investment', before.investments, after.investments);
  compareGroup('IPO Application', before.ipoApplications, after.ipoApplications);
  compareGroup('Receivable', before.receivables, after.receivables);
  compareGroup('Payable', before.payables, after.payables);

  const totalAssetsDiff = roundMoney(after.totalAssets - before.totalAssets);
  const totalLiabilitiesDiff = roundMoney(after.totalLiabilities - before.totalLiabilities);
  const netWorthDiff = roundMoney(after.netWorth - before.netWorth);
  const snapshotsChanged =
    before.snapshotsCount !== after.snapshotsCount || before.snapshotsDigest !== after.snapshotsDigest;
  const balanceHistoryChanged =
    before.balanceHistoryCount !== after.balanceHistoryCount ||
    before.balanceHistoryDigest !== after.balanceHistoryDigest;

  return {
    identical:
      diffs.length === 0 &&
      Math.abs(totalAssetsDiff) < 0.001 &&
      Math.abs(totalLiabilitiesDiff) < 0.001 &&
      Math.abs(netWorthDiff) < 0.001 &&
      !snapshotsChanged &&
      !balanceHistoryChanged,
    entityDifferences: diffs,
    totalAssetsDiff,
    totalLiabilitiesDiff,
    netWorthDiff,
    snapshotsChanged,
    balanceHistoryChanged,
  };
}

/**
 * Builds a complete dry-run preview of a Money Manager import before any DB write happens.
 */
export function buildMoneyManagerImportPreview(
  parseResult: MoneyManagerParseResult,
  existingTransactions: CashflowTransaction[],
  existingCategories: TransactionCategory[],
  accountMappings: Record<string, MoneyManagerAccountMapping> = {}
): MoneyManagerImportPreview {
  // Index existing imported Money Manager transactions by sourceFingerprint and sourceTransactionId
  const existingFpMap = new Map<string, CashflowTransaction>();
  const existingSourceIdMap = new Map<string, CashflowTransaction>();
  const existingNativeList: CashflowTransaction[] = [];

  for (const tx of existingTransactions) {
    if (tx.source === 'MONEY_MANAGER' || tx.sourceFingerprint) {
      if (tx.sourceFingerprint) existingFpMap.set(tx.sourceFingerprint, tx);
      if (tx.sourceTransactionId) existingSourceIdMap.set(tx.sourceTransactionId, tx);
    } else {
      existingNativeList.push(tx);
    }
  }

  // Fuzzy native match index: date + type + rounded amount
  const nativeFuzzyMap = new Map<string, CashflowTransaction>();
  for (const tx of existingNativeList) {
    const k = `${tx.date}|${tx.type}|${roundMoney(tx.amount).toFixed(2)}`;
    if (!nativeFuzzyMap.has(k)) nativeFuzzyMap.set(k, tx);
  }

  const readyRows: MoneyManagerParsedRow[] = [];
  const skippedDuplicates: DuplicateCandidate[] = [];
  const nativeOverlapWarnings: DuplicateCandidate[] = [];
  const seenInFile = new Set<string>();

  for (const row of parseResult.validRows) {
    // 1. Exact duplicate against prior imports
    const priorById = row.sourceTransactionId ? existingSourceIdMap.get(row.sourceTransactionId) : undefined;
    const priorByFp = existingFpMap.get(row.sourceFingerprint);
    if (priorById || priorByFp || seenInFile.has(row.sourceFingerprint)) {
      const matched = priorById || priorByFp;
      skippedDuplicates.push({
        row,
        reason: 'exact_imported',
        matchedTransactionId: matched?.id || 'in_file_duplicate',
        matchedSummary: matched
          ? `${matched.date} • ${matched.categoryName} • ₹${matched.amount}`
          : `Duplicate within uploaded file (row ${row.rowNumber})`,
      });
      continue;
    }

    seenInFile.add(row.sourceFingerprint);

    // 2. Fuzzy overlap warning against existing native Afinity records (do NOT skip automatically!)
    const fuzzyKey = `${row.date}|${row.resolvedType}|${roundMoney(row.amount).toFixed(2)}`;
    const nativeMatch = nativeFuzzyMap.get(fuzzyKey);
    if (nativeMatch) {
      nativeOverlapWarnings.push({
        row,
        reason: 'native_fuzzy_match',
        matchedTransactionId: nativeMatch.id,
        matchedSummary: `Native: ${nativeMatch.date} • ${nativeMatch.categoryName || ''} • ₹${nativeMatch.amount}`,
      });
    }

    readyRows.push(row);
  }

  // Build normalized category/subcategory creation plan (separate INCOME vs EXPENSE!)
  const categoryIndex = new Map<string, TransactionCategory>();
  for (const cat of existingCategories) {
    if (cat.status === 'archived') continue;
    categoryIndex.set(`${cat.type}::${normalizeName(cat.name)}`, cat);
  }

  const planMap = new Map<string, CategoryPlanItem>();
  for (const row of readyRows) {
    if (row.resolvedType !== 'INCOME' && row.resolvedType !== 'EXPENSE') continue;
    const catKey = `${row.resolvedType}::${normalizeName(row.categoryName)}`;
    const fullKey = `${catKey}::${normalizeName(row.subcategoryName)}`;

    const existingItem = planMap.get(fullKey);
    if (existingItem) {
      existingItem.count++;
      continue;
    }

    const existingCat = categoryIndex.get(catKey);
    if (!existingCat) {
      planMap.set(fullKey, {
        key: fullKey,
        type: row.resolvedType,
        sourceCategory: row.categoryName,
        sourceSubcategory: row.subcategoryName,
        count: 1,
        action: 'create_category',
        approved: true,
      });
      continue;
    }

    const existingSub = (existingCat.subcategories || []).find(
      (s) => s.status !== 'archived' && normalizeName(s.name) === normalizeName(row.subcategoryName)
    );

    if (existingSub) {
      planMap.set(fullKey, {
        key: fullKey,
        type: row.resolvedType,
        sourceCategory: row.categoryName,
        sourceSubcategory: row.subcategoryName,
        count: 1,
        action: 'reuse',
        existingCategoryId: existingCat.id,
        existingCategoryName: existingCat.name,
        existingSubcategoryId: existingSub.id,
        existingSubcategoryName: existingSub.name,
        approved: true,
      });
    } else {
      planMap.set(fullKey, {
        key: fullKey,
        type: row.resolvedType,
        sourceCategory: row.categoryName,
        sourceSubcategory: row.subcategoryName,
        count: 1,
        action: 'create_subcategory',
        existingCategoryId: existingCat.id,
        existingCategoryName: existingCat.name,
        approved: true,
      });
    }
  }

  // Compute ready totals
  let incomeCount = 0;
  let expenseCount = 0;
  let transferCount = 0;
  let incomeTotal = 0;
  let expenseTotal = 0;
  let transferTotal = 0;
  let minDate = '';
  let maxDate = '';

  for (const r of readyRows) {
    if (!minDate || r.date < minDate) minDate = r.date;
    if (!maxDate || r.date > maxDate) maxDate = r.date;
    if (r.resolvedType === 'INCOME') {
      incomeCount++;
      incomeTotal = roundMoney(incomeTotal + r.amount);
    } else if (r.resolvedType === 'EXPENSE') {
      expenseCount++;
      expenseTotal = roundMoney(expenseTotal + r.amount);
    } else if (r.resolvedType === 'TRANSFER') {
      transferCount++;
      transferTotal = roundMoney(transferTotal + r.amount);
    }
  }

  const unmappedAccounts = parseResult.uniqueAccounts.filter((acc) => {
    const m = accountMappings[acc];
    return !m || m.mode === 'unmapped';
  });

  return {
    totalRows: parseResult.totalDataRows,
    readyRows,
    skippedDuplicates,
    nativeOverlapWarnings,
    invalidRows: parseResult.invalidRows,
    ambiguousRows: parseResult.ambiguousRows,
    incomeCount,
    expenseCount,
    transferCount,
    incomeTotal,
    expenseTotal,
    transferTotal,
    netCashflow: roundMoney(incomeTotal - expenseTotal),
    dateRange: minDate && maxDate ? { start: minDate, end: maxDate } : null,
    categoryPlan: Array.from(planMap.values()).sort((a, b) =>
      a.type === b.type
        ? a.sourceCategory.localeCompare(b.sourceCategory) || a.sourceSubcategory.localeCompare(b.sourceSubcategory)
        : a.type.localeCompare(b.type)
    ),
    unmappedAccounts,
    expectedBalanceImpact: 0,
  };
}

/**
 * Safely sanitizes account mapping records against prototype pollution.
 */
function sanitizeAccountMappings(
  raw: Record<string, MoneyManagerAccountMapping>
): Record<string, MoneyManagerAccountMapping> {
  const clean: Record<string, MoneyManagerAccountMapping> = Object.create(null);
  for (const [k, v] of Object.entries(raw || {})) {
    if (FORBIDDEN_KEYS.has(k) || !v) continue;
    clean[k] = {
      sourceName: k,
      mode: v.mode,
      mappedAccountId: v.mappedAccountId,
      mappedAccountType: v.mappedAccountType,
      mappedAccountName: v.mappedAccountName,
    };
  }
  return { ...clean };
}

/**
 * Executes an atomic, balance-preserving Money Manager historical import.
 *
 * Acquires the vault mutation lock, captures full before-state, writes ONLY
 * `cashflowTransactions`, optional approved `transactionCategories`, `settings` batch metadata,
 * and an `auditEvents` entry inside a single Dexie `rw` transaction, then verifies exact
 * per-entity balance equality. Automatically rolls back batch records if anything unexpectedly changes.
 */
export async function executeMoneyManagerImport(options: {
  parseResult: MoneyManagerParseResult;
  accountMappings?: Record<string, MoneyManagerAccountMapping>;
  approvedCategoryKeys?: Set<string>;
  includeNativeOverlaps?: boolean;
  excludeFingerprints?: Set<string>;
}): Promise<MoneyManagerImportResult> {
  assertVaultWritable('Money Manager historical import');

  return await runWithVaultMutationLock('Money Manager historical import', async () => {
    const beforeSnapshot = await captureFinancialStateSnapshot();
    const cfTable = db.cashflowTransactions || db.table('cashflowTransactions');
    const catTable = db.transactionCategories || db.table('transactionCategories');

    const [existingTransactions, existingCategories, existingSettings] = await Promise.all([
      cfTable.toArray() as Promise<CashflowTransaction[]>,
      catTable.toArray() as Promise<TransactionCategory[]>,
      db.settings.get('user_settings'),
    ]);

    const safeMappings = sanitizeAccountMappings(
      options.accountMappings || existingSettings?.moneyManagerAccountMappings || {}
    );

    const preview = buildMoneyManagerImportPreview(
      options.parseResult,
      existingTransactions,
      existingCategories,
      safeMappings
    );

    const nativeOverlapSet = new Set(
      preview.nativeOverlapWarnings.map((d) => d.row.sourceFingerprint)
    );

    const rowsToImport = preview.readyRows.filter((row) => {
      if (options.excludeFingerprints?.has(row.sourceFingerprint)) return false;
      if (options.includeNativeOverlaps === false && nativeOverlapSet.has(row.sourceFingerprint)) {
        return false;
      }
      return true;
    });

    const batchId = generateId('mm_batch');
    const now = new Date().toISOString();

    // Prepare category updates strictly in-memory first
    const workingCategories = new Map<string, TransactionCategory>();
    for (const c of existingCategories) {
      workingCategories.set(`${c.type}::${normalizeName(c.name)}`, {
        ...c,
        subcategories: [...(c.subcategories || [])],
      });
    }

    const categoriesToPut = new Map<string, TransactionCategory>();
    let createdCategoriesCount = 0;
    let createdSubcategoriesCount = 0;

    const resolveCategoryForRow = (
      row: MoneyManagerParsedRow
    ): {
      categoryId: string;
      categoryName: string;
      subcategoryId: string;
      subcategoryName: string;
    } => {
      if (row.resolvedType === 'TRANSFER') {
        return {
          categoryId: 'cat_transfer',
          categoryName: row.categoryName && row.categoryName !== 'Uncategorized' ? row.categoryName : 'Transfer',
          subcategoryId: 'sub_transfer',
          subcategoryName: row.subcategoryName || 'Internal Transfer',
        };
      }

      const type: 'INCOME' | 'EXPENSE' = row.resolvedType === 'INCOME' ? 'INCOME' : 'EXPENSE';
      const catKey = `${type}::${normalizeName(row.categoryName)}`;
      const fullKey = `${catKey}::${normalizeName(row.subcategoryName)}`;
      const isApproved = options.approvedCategoryKeys ? options.approvedCategoryKeys.has(fullKey) : true;

      let cat = workingCategories.get(catKey);
      if (!cat) {
        if (!isApproved) {
          return {
            categoryId: type === 'INCOME' ? 'cat_mm_unassigned_inc' : 'cat_mm_unassigned_exp',
            categoryName: row.categoryName,
            subcategoryId: `sub_mm_${safeSlug(row.subcategoryName)}`,
            subcategoryName: row.subcategoryName,
          };
        }
        const catId = `cat_mm_${type === 'INCOME' ? 'inc' : 'exp'}_${safeSlug(row.categoryName)}_${generateId('c').slice(-4)}`;
        const subId = `sub_mm_${safeSlug(row.subcategoryName)}_${generateId('s').slice(-4)}`;
        const sub: TransactionSubcategory = {
          id: subId,
          name: row.subcategoryName,
          categoryId: catId,
          categoryType: type,
          status: 'active',
          createdAt: now,
          updatedAt: now,
        };
        cat = {
          id: catId,
          name: row.categoryName,
          displayName: row.categoryName,
          type,
          status: 'active',
          color: type === 'INCOME' ? '#10b981' : '#f43f5e',
          icon: type === 'INCOME' ? 'TrendingUp' : 'Receipt',
          subcategories: [sub],
          createdAt: now,
          updatedAt: now,
        };
        workingCategories.set(catKey, cat);
        categoriesToPut.set(cat.id, cat);
        createdCategoriesCount++;
        createdSubcategoriesCount++;
        return {
          categoryId: cat.id,
          categoryName: cat.name,
          subcategoryId: sub.id,
          subcategoryName: sub.name,
        };
      }

      let sub = (cat.subcategories || []).find(
        (s) => s.status !== 'archived' && normalizeName(s.name) === normalizeName(row.subcategoryName)
      );

      if (!sub) {
        if (!isApproved) {
          return {
            categoryId: cat.id,
            categoryName: cat.name,
            subcategoryId: `sub_mm_${safeSlug(row.subcategoryName)}`,
            subcategoryName: row.subcategoryName,
          };
        }
        sub = {
          id: `sub_mm_${safeSlug(row.subcategoryName)}_${generateId('s').slice(-4)}`,
          name: row.subcategoryName,
          categoryId: cat.id,
          categoryType: type,
          status: 'active',
          createdAt: now,
          updatedAt: now,
        };
        cat.subcategories = [...(cat.subcategories || []), sub];
        cat.updatedAt = now;
        categoriesToPut.set(cat.id, cat);
        createdSubcategoriesCount++;
      }

      return {
        categoryId: cat.id,
        categoryName: cat.name,
        subcategoryId: sub.id,
        subcategoryName: sub.name,
      };
    };

    const resolveAccountRef = (
      sourceAccountName: string
    ): { type: CashflowPaymentSourceType | 'external'; id: string; name: string; details: string } => {
      const mapping = safeMappings[sourceAccountName];
      if (mapping?.mode === 'mapped' && mapping.mappedAccountId && mapping.mappedAccountType) {
        return {
          type: mapping.mappedAccountType,
          id: mapping.mappedAccountId,
          name: mapping.mappedAccountName || sourceAccountName,
          details: `Tracking-Only • Source: ${sourceAccountName}`,
        };
      }
      return {
        type: 'external',
        id: `mm_ext_${safeSlug(sourceAccountName)}`,
        name: sourceAccountName,
        details: 'Historical External Account (Tracking Only)',
      };
    };

    const importedTransactions: CashflowTransaction[] = [];
    let incomeCount = 0;
    let expenseCount = 0;
    let transferCount = 0;
    let incomeTotal = 0;
    let expenseTotal = 0;
    let transferTotal = 0;
    let minDate = '';
    let maxDate = '';
    const accountsSet = new Set<string>();

    for (const row of rowsToImport) {
      const catRef = resolveCategoryForRow(row);
      const srcRef = resolveAccountRef(row.accountName);
      const destRef = row.toAccountName ? resolveAccountRef(row.toAccountName) : undefined;
      const txType =
        row.resolvedType === 'INCOME'
          ? 'INCOME'
          : row.resolvedType === 'TRANSFER'
          ? 'TRANSFER'
          : 'EXPENSE';

      const tx: CashflowTransaction = {
        id: generateId('mm_tx'),
        type: txType,
        categoryId: catRef.categoryId,
        categoryName: catRef.categoryName,
        subcategoryId: catRef.subcategoryId,
        subcategoryName: catRef.subcategoryName,
        amount: roundMoney(row.amount),
        date: row.date,
        paymentSourceType: srcRef.type,
        paymentSourceId: srcRef.id,
        paymentSourceName: srcRef.name,
        paymentSourceDetails: srcRef.details,
        destinationType: txType === 'INCOME' ? srcRef.type : destRef?.type,
        destinationId: txType === 'INCOME' ? srcRef.id : destRef?.id,
        destinationName: txType === 'INCOME' ? srcRef.name : destRef?.name,
        destinationDetails: txType === 'INCOME' ? srcRef.details : destRef?.details,
        merchant: row.description || undefined,
        description: row.description || `${row.categoryName} • ${row.subcategoryName}`,
        notes: row.notes || undefined,
        // STRICT MM-01 TRACKING-ONLY METADATA
        balanceImpactMode: 'TRACKING_ONLY',
        source: 'MONEY_MANAGER',
        importBatchId: batchId,
        sourceTransactionId: row.sourceTransactionId,
        sourceFingerprint: row.sourceFingerprint,
        sourceAccountName: row.accountName,
        sourceToAccountName: row.toAccountName,
        sourceCategoryName: row.categoryName,
        sourceSubcategoryName: row.subcategoryName,
        sourceTransactionType: row.rawType,
        sourceCurrency: row.currency,
        sourceTime: row.sourceTime,
        sourceNote: row.notes,
        classificationFlag: row.classificationFlag,
        reportingCategory: txType === 'INCOME' ? 'income' : txType === 'TRANSFER' ? 'transfer' : 'expense',
        createdAt: now,
        updatedAt: now,
      };

      importedTransactions.push(tx);
      accountsSet.add(row.accountName);
      if (row.toAccountName) accountsSet.add(row.toAccountName);
      if (!minDate || row.date < minDate) minDate = row.date;
      if (!maxDate || row.date > maxDate) maxDate = row.date;

      if (txType === 'INCOME') {
        incomeCount++;
        incomeTotal = roundMoney(incomeTotal + tx.amount);
      } else if (txType === 'TRANSFER') {
        transferCount++;
        transferTotal = roundMoney(transferTotal + tx.amount);
      } else {
        expenseCount++;
        expenseTotal = roundMoney(expenseTotal + tx.amount);
      }
    }

    const batch: MoneyManagerImportBatch = {
      batchId,
      fileName: options.parseResult.fileName,
      sheetName: options.parseResult.sheetName,
      importedAt: now,
      recordCount: importedTransactions.length,
      incomeCount,
      expenseCount,
      transferCount,
      skippedCount: options.parseResult.invalidRows.length + options.parseResult.ambiguousRows.length,
      duplicateCount: preview.skippedDuplicates.length,
      incomeTotal,
      expenseTotal,
      transferTotal,
      netCashflow: roundMoney(incomeTotal - expenseTotal),
      dateRange: minDate && maxDate ? { start: minDate, end: maxDate } : null,
      sourceAccounts: Array.from(accountsSet).sort((a, b) => a.localeCompare(b)),
      createdCategoriesCount,
      createdSubcategoriesCount,
      balanceVerified: false,
      accountMappings: safeMappings,
    };

    const existingBatches = Array.isArray(existingSettings?.moneyManagerImportBatches)
      ? existingSettings!.moneyManagerImportBatches
      : [];

    const nextSettings: UserSettings = {
      ...(existingSettings || {
        id: 'user_settings',
        currency: 'INR',
        theme: 'titanium_dark',
        numberingSystem: 'indian',
        biometricLock: false,
        dataVersion: 2,
      }),
      moneyManagerImportBatches: [batch, ...existingBatches],
      moneyManagerAccountMappings: {
        ...(existingSettings?.moneyManagerAccountMappings || {}),
        ...safeMappings,
      },
    };

    // Single atomic Dexie transaction — touches ONLY cashflowTransactions, transactionCategories, settings, auditEvents
    try {
      await db.transaction('rw', [cfTable, catTable, db.settings, db.auditEvents], async () => {
        if (categoriesToPut.size > 0) {
          await catTable.bulkPut(Array.from(categoriesToPut.values()));
        }
        if (importedTransactions.length > 0) {
          await cfTable.bulkAdd(importedTransactions);
        }
        await db.settings.put(nextSettings);
        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'MM_IMPORT_COMPLETED',
          entityType: 'cashflow_import',
          entityId: batchId,
          entityName: options.parseResult.fileName,
          timestamp: now,
          metadata: {
            batchId,
            fileName: options.parseResult.fileName,
            sheetName: options.parseResult.sheetName,
            recordCount: importedTransactions.length,
            incomeCount,
            expenseCount,
            transferCount,
            incomeTotal,
            expenseTotal,
            transferTotal,
            netCashflow: batch.netCashflow,
            duplicateCount: batch.duplicateCount,
            createdCategoriesCount,
            createdSubcategoriesCount,
            balanceImpactMode: 'TRACKING_ONLY',
          },
        });
      });
    } catch (err: any) {
      const afterFail = await captureFinancialStateSnapshot();
      const cmpFail = compareFinancialStateSnapshots(beforeSnapshot, afterFail);
      return {
        success: false,
        batch,
        importedTransactions: [],
        createdCategoriesCount: 0,
        createdSubcategoriesCount: 0,
        skippedDuplicateCount: preview.skippedDuplicates.length,
        skippedInvalidCount: batch.skippedCount,
        balanceComparison: cmpFail,
        error: err?.message || 'Atomic import failed and was rolled back.',
      };
    }

    // Post-commit balance-preservation verification
    const afterSnapshot = await captureFinancialStateSnapshot();
    const balanceComparison = compareFinancialStateSnapshots(beforeSnapshot, afterSnapshot);

    if (!balanceComparison.identical) {
      // Defensive automatic rollback of the imported batch!
      await undoMoneyManagerImportBatch(batchId, 'Auto-rollback: unexpected balance change detected');
      return {
        success: false,
        batch: { ...batch, balanceVerified: false },
        importedTransactions: [],
        createdCategoriesCount: 0,
        createdSubcategoriesCount: 0,
        skippedDuplicateCount: preview.skippedDuplicates.length,
        skippedInvalidCount: batch.skippedCount,
        balanceComparison,
        error: 'Safety check failed: financial state changed during historical import. Batch was automatically rolled back.',
      };
    }

    // Mark batch verified
    const verifiedBatch: MoneyManagerImportBatch = { ...batch, balanceVerified: true };
    const verifiedSettings: UserSettings = {
      ...nextSettings,
      moneyManagerImportBatches: [verifiedBatch, ...existingBatches],
    };
    await db.settings.put(verifiedSettings);

    return {
      success: true,
      batch: verifiedBatch,
      importedTransactions,
      createdCategoriesCount,
      createdSubcategoriesCount,
      skippedDuplicateCount: preview.skippedDuplicates.length,
      skippedInvalidCount: batch.skippedCount,
      balanceComparison,
    };
  });
}

/**
 * Safely removes ONLY transactions belonging to `batchId` and its batch metadata.
 * Never touches balances, snapshots, balanceHistory, or unrelated transactions.
 */
export async function undoMoneyManagerImportBatch(
  batchId: string,
  reason?: string
): Promise<{ removedCount: number; balanceComparison: FinancialStateComparison }> {
  assertVaultWritable('undo Money Manager import batch');

  return await runWithVaultMutationLock('undo Money Manager import batch', async () => {
    const before = await captureFinancialStateSnapshot();
    const cfTable = db.cashflowTransactions || db.table('cashflowTransactions');

    const [allTx, settings] = await Promise.all([
      cfTable.toArray() as Promise<CashflowTransaction[]>,
      db.settings.get('user_settings'),
    ]);

    const toDeleteIds = allTx
      .filter((tx) => tx.importBatchId === batchId && tx.source === 'MONEY_MANAGER')
      .map((tx) => tx.id);

    const remainingBatches = (settings?.moneyManagerImportBatches || []).filter(
      (b) => b.batchId !== batchId
    );

    const now = new Date().toISOString();
    await db.transaction('rw', [cfTable, db.settings, db.auditEvents], async () => {
      if (toDeleteIds.length > 0) {
        await cfTable.bulkDelete(toDeleteIds);
      }
      if (settings) {
        await db.settings.put({
          ...settings,
          moneyManagerImportBatches: remainingBatches,
        });
      }
      await db.auditEvents.add({
        id: generateId('audit'),
        type: reason?.startsWith('Auto-rollback') ? 'MM_IMPORT_ROLLED_BACK' : 'MM_IMPORT_BATCH_UNDONE',
        entityType: 'cashflow_import',
        entityId: batchId,
        timestamp: now,
        metadata: {
          batchId,
          removedCount: toDeleteIds.length,
          reason: reason || 'User requested batch undo',
        },
      });
    });

    const after = await captureFinancialStateSnapshot();
    return {
      removedCount: toDeleteIds.length,
      balanceComparison: compareFinancialStateSnapshots(before, after),
    };
  });
}

function makeEmptyBucket(key: string, label: string, sublabel?: string): ReconciliationBucketRow {
  return {
    key,
    label,
    sublabel,
    sourceCount: 0,
    importedCount: 0,
    countDiff: 0,
    sourceIncome: 0,
    importedIncome: 0,
    incomeDiff: 0,
    sourceExpense: 0,
    importedExpense: 0,
    expenseDiff: 0,
    sourceTransfer: 0,
    importedTransfer: 0,
    transferDiff: 0,
    sourceNet: 0,
    importedNet: 0,
    netDiff: 0,
  };
}

function finalizeBucket(b: ReconciliationBucketRow): ReconciliationBucketRow {
  b.sourceNet = roundMoney(b.sourceIncome - b.sourceExpense);
  b.importedNet = roundMoney(b.importedIncome - b.importedExpense);
  b.countDiff = b.importedCount - b.sourceCount;
  b.incomeDiff = roundMoney(b.importedIncome - b.sourceIncome);
  b.expenseDiff = roundMoney(b.importedExpense - b.sourceExpense);
  b.transferDiff = roundMoney(b.importedTransfer - b.sourceTransfer);
  b.netDiff = roundMoney(b.importedNet - b.sourceNet);
  return b;
}

/**
 * Generates a side-by-side Money Manager vs Imported Afinity reconciliation report.
 */
export function buildReconciliationReport(
  parseResult: MoneyManagerParseResult,
  allTransactions: CashflowTransaction[],
  options?: {
    balanceComparison?: FinancialStateComparison;
    accountMappings?: Record<string, MoneyManagerAccountMapping>;
  }
): MoneyManagerReconciliationReport {
  const importedMmTx = allTransactions.filter(
    (tx) => tx.source === 'MONEY_MANAGER' && tx.balanceImpactMode === 'TRACKING_ONLY'
  );

  const importedByFp = new Map<string, CashflowTransaction>();
  const importedBySourceId = new Map<string, CashflowTransaction>();
  for (const tx of importedMmTx) {
    if (tx.sourceFingerprint) importedByFp.set(tx.sourceFingerprint, tx);
    if (tx.sourceTransactionId) importedBySourceId.set(tx.sourceTransactionId, tx);
  }

  const discrepancies: ReconciliationDiscrepancy[] = [];
  let matchedRecordsCount = 0;
  let unmatchedSourceCount = 0;
  const matchedTxIds = new Set<string>();

  for (const row of parseResult.invalidRows) {
    discrepancies.push({
      kind: 'invalid_rejected',
      severity: 'error',
      rowNumber: row.rowNumber,
      summary: `Row ${row.rowNumber} rejected: ${row.validationErrors.join('; ')}`,
      sourceValue: `${row.rawDate} • ${row.rawAmount}`,
    });
  }

  for (const row of parseResult.ambiguousRows) {
    discrepancies.push({
      kind: 'ambiguous_review',
      severity: 'warning',
      rowNumber: row.rowNumber,
      summary: `Row ${row.rowNumber} needs type review: "${row.rawType || 'Empty'}"`,
      sourceValue: `${row.date} • ₹${row.amount}`,
    });
  }

  if (options?.accountMappings) {
    for (const acc of parseResult.uniqueAccounts) {
      const m = options.accountMappings[acc];
      if (!m || m.mode === 'unmapped') {
        discrepancies.push({
          kind: 'unmapped_account',
          severity: 'info',
          summary: `Source account "${acc}" is stored as historical external label (unmapped).`,
        });
      }
    }
  }

  const monthlyMap = new Map<string, ReconciliationBucketRow>();
  const categoryMap = new Map<string, ReconciliationBucketRow>();
  const subcategoryMap = new Map<string, ReconciliationBucketRow>();
  const accountMap = new Map<string, ReconciliationBucketRow>();

  const ensure = (map: Map<string, ReconciliationBucketRow>, key: string, label: string, sublabel?: string) => {
    let b = map.get(key);
    if (!b) {
      b = makeEmptyBucket(key, label, sublabel);
      map.set(key, b);
    }
    return b;
  };

  let sourceIncomeCount = 0;
  let sourceExpenseCount = 0;
  let sourceTransferCount = 0;
  let sourceIncomeTotal = 0;
  let sourceExpenseTotal = 0;
  let sourceTransferTotal = 0;

  for (const row of parseResult.validRows) {
    const month = row.date.slice(0, 7);
    const catKey = normalizeName(row.categoryName);
    const subKey = `${catKey}::${normalizeName(row.subcategoryName)}`;
    const accKey = normalizeName(row.accountName);

    const mb = ensure(monthlyMap, month, month);
    const cb = ensure(categoryMap, catKey, row.categoryName);
    const sb = ensure(subcategoryMap, subKey, row.subcategoryName, row.categoryName);
    const ab = ensure(accountMap, accKey, row.accountName);

    mb.sourceCount++;
    cb.sourceCount++;
    sb.sourceCount++;
    ab.sourceCount++;

    if (row.resolvedType === 'INCOME') {
      sourceIncomeCount++;
      sourceIncomeTotal = roundMoney(sourceIncomeTotal + row.amount);
      mb.sourceIncome = roundMoney(mb.sourceIncome + row.amount);
      cb.sourceIncome = roundMoney(cb.sourceIncome + row.amount);
      sb.sourceIncome = roundMoney(sb.sourceIncome + row.amount);
      ab.sourceIncome = roundMoney(ab.sourceIncome + row.amount);
    } else if (row.resolvedType === 'TRANSFER') {
      sourceTransferCount++;
      sourceTransferTotal = roundMoney(sourceTransferTotal + row.amount);
      mb.sourceTransfer = roundMoney(mb.sourceTransfer + row.amount);
      cb.sourceTransfer = roundMoney(cb.sourceTransfer + row.amount);
      sb.sourceTransfer = roundMoney(sb.sourceTransfer + row.amount);
      ab.sourceTransfer = roundMoney(ab.sourceTransfer + row.amount);
    } else {
      sourceExpenseCount++;
      sourceExpenseTotal = roundMoney(sourceExpenseTotal + row.amount);
      mb.sourceExpense = roundMoney(mb.sourceExpense + row.amount);
      cb.sourceExpense = roundMoney(cb.sourceExpense + row.amount);
      sb.sourceExpense = roundMoney(sb.sourceExpense + row.amount);
      ab.sourceExpense = roundMoney(ab.sourceExpense + row.amount);
    }

    const match =
      (row.sourceTransactionId && importedBySourceId.get(row.sourceTransactionId)) ||
      importedByFp.get(row.sourceFingerprint);

    if (!match) {
      unmatchedSourceCount++;
      discrepancies.push({
        kind: 'missing_in_afinity',
        severity: 'warning',
        rowNumber: row.rowNumber,
        fingerprint: row.sourceFingerprint,
        summary: `Missing in Afinity: ${row.date} • ${row.categoryName} • ₹${row.amount}`,
        sourceValue: `${row.resolvedType} ₹${row.amount}`,
      });
      continue;
    }

    matchedRecordsCount++;
    matchedTxIds.add(match.id);

    if (Math.abs(roundMoney(match.amount) - roundMoney(row.amount)) > 0.001) {
      discrepancies.push({
        kind: 'amount_mismatch',
        severity: 'error',
        rowNumber: row.rowNumber,
        fingerprint: row.sourceFingerprint,
        summary: `Amount mismatch on row ${row.rowNumber}`,
        sourceValue: `₹${row.amount.toFixed(2)}`,
        importedValue: `₹${match.amount.toFixed(2)}`,
      });
    }
    if (match.date !== row.date) {
      discrepancies.push({
        kind: 'date_mismatch',
        severity: 'error',
        rowNumber: row.rowNumber,
        fingerprint: row.sourceFingerprint,
        summary: `Date mismatch on row ${row.rowNumber}`,
        sourceValue: row.date,
        importedValue: match.date,
      });
    }
    if (normalizeName(match.categoryName || '') !== normalizeName(row.categoryName)) {
      discrepancies.push({
        kind: 'category_mismatch',
        severity: 'info',
        rowNumber: row.rowNumber,
        fingerprint: row.sourceFingerprint,
        summary: `Category name differs on row ${row.rowNumber}`,
        sourceValue: row.categoryName,
        importedValue: match.categoryName || '',
      });
    }
    if (match.type !== row.resolvedType) {
      discrepancies.push({
        kind: 'classification_mismatch',
        severity: 'error',
        rowNumber: row.rowNumber,
        fingerprint: row.sourceFingerprint,
        summary: `Type mismatch on row ${row.rowNumber}`,
        sourceValue: row.resolvedType,
        importedValue: match.type,
      });
    }
  }

  let importedIncomeCount = 0;
  let importedExpenseCount = 0;
  let importedTransferCount = 0;
  let importedIncomeTotal = 0;
  let importedExpenseTotal = 0;
  let importedTransferTotal = 0;

  for (const tx of importedMmTx) {
    const month = tx.date.slice(0, 7);
    const catLabel = tx.sourceCategoryName || tx.categoryName || 'Uncategorized';
    const subLabel = tx.sourceSubcategoryName || tx.subcategoryName || 'General';
    const accLabel = tx.sourceAccountName || tx.paymentSourceName || 'Unspecified Account';

    const mb = ensure(monthlyMap, month, month);
    const cb = ensure(categoryMap, normalizeName(catLabel), catLabel);
    const sb = ensure(subcategoryMap, `${normalizeName(catLabel)}::${normalizeName(subLabel)}`, subLabel, catLabel);
    const ab = ensure(accountMap, normalizeName(accLabel), accLabel);

    mb.importedCount++;
    cb.importedCount++;
    sb.importedCount++;
    ab.importedCount++;

    const amt = roundMoney(Number(tx.amount || 0));
    if (tx.type === 'INCOME') {
      importedIncomeCount++;
      importedIncomeTotal = roundMoney(importedIncomeTotal + amt);
      mb.importedIncome = roundMoney(mb.importedIncome + amt);
      cb.importedIncome = roundMoney(cb.importedIncome + amt);
      sb.importedIncome = roundMoney(sb.importedIncome + amt);
      ab.importedIncome = roundMoney(ab.importedIncome + amt);
    } else if (tx.type === 'TRANSFER') {
      importedTransferCount++;
      importedTransferTotal = roundMoney(importedTransferTotal + amt);
      mb.importedTransfer = roundMoney(mb.importedTransfer + amt);
      cb.importedTransfer = roundMoney(cb.importedTransfer + amt);
      sb.importedTransfer = roundMoney(sb.importedTransfer + amt);
      ab.importedTransfer = roundMoney(ab.importedTransfer + amt);
    } else {
      importedExpenseCount++;
      importedExpenseTotal = roundMoney(importedExpenseTotal + amt);
      mb.importedExpense = roundMoney(mb.importedExpense + amt);
      cb.importedExpense = roundMoney(cb.importedExpense + amt);
      sb.importedExpense = roundMoney(sb.importedExpense + amt);
      ab.importedExpense = roundMoney(ab.importedExpense + amt);
    }

    if (!matchedTxIds.has(tx.id)) {
      discrepancies.push({
        kind: 'extra_in_afinity',
        severity: 'info',
        fingerprint: tx.sourceFingerprint,
        summary: `Present in Afinity imports but not in this source file: ${tx.date} • ${catLabel} • ₹${amt}`,
        importedValue: `${tx.type} ₹${amt}`,
      });
    }
  }

  const sourceNetCashflow = roundMoney(sourceIncomeTotal - sourceExpenseTotal);
  const importedNetCashflow = roundMoney(importedIncomeTotal - importedExpenseTotal);
  const totalDiff = importedMmTx.length - parseResult.validRows.length;
  const incomeTotalDiff = roundMoney(importedIncomeTotal - sourceIncomeTotal);
  const expenseTotalDiff = roundMoney(importedExpenseTotal - sourceExpenseTotal);
  const transferTotalDiff = roundMoney(importedTransferTotal - sourceTransferTotal);
  const netCashflowDiff = roundMoney(importedNetCashflow - sourceNetCashflow);

  const isFullyReconciled =
    totalDiff === 0 &&
    unmatchedSourceCount === 0 &&
    Math.abs(incomeTotalDiff) < 0.001 &&
    Math.abs(expenseTotalDiff) < 0.001 &&
    Math.abs(transferTotalDiff) < 0.001 &&
    discrepancies.filter((d) => d.severity === 'error').length === 0;

  return {
    generatedAt: new Date().toISOString(),
    fileName: parseResult.fileName,
    sheetName: parseResult.sheetName,
    summary: {
      sourceTotal: parseResult.validRows.length,
      importedTotal: importedMmTx.length,
      totalDiff,
      sourceIncomeCount,
      importedIncomeCount,
      incomeCountDiff: importedIncomeCount - sourceIncomeCount,
      sourceExpenseCount,
      importedExpenseCount,
      expenseCountDiff: importedExpenseCount - sourceExpenseCount,
      sourceTransferCount,
      importedTransferCount,
      transferCountDiff: importedTransferCount - sourceTransferCount,
      sourceIncomeTotal,
      importedIncomeTotal,
      incomeTotalDiff,
      sourceExpenseTotal,
      importedExpenseTotal,
      expenseTotalDiff,
      sourceTransferTotal,
      importedTransferTotal,
      transferTotalDiff,
      sourceNetCashflow,
      importedNetCashflow,
      netCashflowDiff,
      matchedRecordsCount,
      unmatchedSourceCount,
      isFullyReconciled,
    },
    monthly: Array.from(monthlyMap.values()).map(finalizeBucket).sort((a, b) => b.key.localeCompare(a.key)),
    byCategory: Array.from(categoryMap.values()).map(finalizeBucket).sort((a, b) => Math.abs(b.sourceExpense + b.sourceIncome) - Math.abs(a.sourceExpense + a.sourceIncome)),
    bySubcategory: Array.from(subcategoryMap.values()).map(finalizeBucket).sort((a, b) => Math.abs(b.sourceExpense + b.sourceIncome) - Math.abs(a.sourceExpense + a.sourceIncome)),
    byAccount: Array.from(accountMap.values()).map(finalizeBucket).sort((a, b) => b.sourceCount - a.sourceCount),
    discrepancies,
    balanceComparison: options?.balanceComparison,
  };
}

/**
 * Exports a formula-injection-safe CSV reconciliation report.
 */
export function exportReconciliationReportCsv(
  report: MoneyManagerReconciliationReport
): string {
  const lines: string[] = [];
  lines.push(['Section', 'Label', 'Detail', 'Source Count', 'Imported Count', 'Count Diff', 'Source Income', 'Imported Income', 'Income Diff', 'Source Expense', 'Imported Expense', 'Expense Diff', 'Source Transfer', 'Imported Transfer', 'Source Net', 'Imported Net', 'Net Diff'].map(csvSafeCell).join(','));

  const s = report.summary;
  lines.push(['SUMMARY', 'All Valid Transactions', report.fileName, s.sourceTotal, s.importedTotal, s.totalDiff, s.sourceIncomeTotal, s.importedIncomeTotal, s.incomeTotalDiff, s.sourceExpenseTotal, s.importedExpenseTotal, s.expenseTotalDiff, s.sourceTransferTotal, s.importedTransferTotal, s.sourceNetCashflow, s.importedNetCashflow, s.netCashflowDiff].map(csvSafeCell).join(','));

  for (const m of report.monthly) {
    lines.push(['MONTHLY', m.label, '', m.sourceCount, m.importedCount, m.countDiff, m.sourceIncome, m.importedIncome, m.incomeDiff, m.sourceExpense, m.importedExpense, m.expenseDiff, m.sourceTransfer, m.importedTransfer, m.sourceNet, m.importedNet, m.netDiff].map(csvSafeCell).join(','));
  }
  for (const c of report.byCategory) {
    lines.push(['CATEGORY', c.label, '', c.sourceCount, c.importedCount, c.countDiff, c.sourceIncome, c.importedIncome, c.incomeDiff, c.sourceExpense, c.importedExpense, c.expenseDiff, c.sourceTransfer, c.importedTransfer, c.sourceNet, c.importedNet, c.netDiff].map(csvSafeCell).join(','));
  }
  for (const a of report.byAccount) {
    lines.push(['ACCOUNT', a.label, '', a.sourceCount, a.importedCount, a.countDiff, a.sourceIncome, a.importedIncome, a.incomeDiff, a.sourceExpense, a.importedExpense, a.expenseDiff, a.sourceTransfer, a.importedTransfer, a.sourceNet, a.importedNet, a.netDiff].map(csvSafeCell).join(','));
  }
  for (const d of report.discrepancies) {
    lines.push(['DISCREPANCY', d.kind, `${d.severity}: ${d.summary}`, '', '', '', d.sourceValue || '', d.importedValue || '', '', '', '', '', '', '', '', '', ''].map(csvSafeCell).join(','));
  }

  return lines.join('\r\n');
}

/**
 * Helper to determine effective balance impact mode for any Cashflow transaction.
 * Missing/undefined is strictly treated as 'LINKED_ACCOUNTING' for 100% backward compatibility.
 */
export function getEffectiveBalanceImpactMode(
  tx: Pick<CashflowTransaction, 'balanceImpactMode'> | null | undefined
): 'TRACKING_ONLY' | 'LINKED_ACCOUNTING' {
  return tx?.balanceImpactMode === 'TRACKING_ONLY' ? 'TRACKING_ONLY' : 'LINKED_ACCOUNTING';
}
