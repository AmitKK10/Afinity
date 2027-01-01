/**
 * Afinity CF 05 — Comprehensive Monthly & Annual Income Intelligence Engine
 *
 * Strictly read-only, deterministic calculations over existing CashflowTransaction records.
 * Zero mutations, zero DB schema migrations, zero fabricated forecasts or Infinity/NaN deltas.
 * Keeps Operating Income strictly separated from internal transfers, refunds, cashback,
 * investment redemptions, receivable settlements, and loan proceeds without mutating provenance.
 */

import type { CashflowTransaction } from '../types';
import { PRIVACY_MASK } from '../utils/formatters';
import {
  computeSafeDelta,
  filterTransactionsByDateRange,
  getAvailableMonthKeys,
  getMonthBounds,
  getStableCategoryColor,
  MONTH_NAMES_FULL,
  MONTH_NAMES_SHORT,
  pad2,
  roundMoney,
  sanitizeSpreadsheetCell,
  shiftMonthKey,
  type AnnualYearMode,
  type MetricDelta,
} from './cashflowIntelligenceService';

export type IncomeClassification =
  | 'operating_income'
  | 'investment_redemption'
  | 'internal_transfer'
  | 'refund'
  | 'cashback'
  | 'receivable_settlement'
  | 'loan_proceeds'
  | 'other_non_operating';

export const INCOME_CLASSIFICATION_LABELS: Record<IncomeClassification, string> = {
  operating_income: 'Operating Income',
  investment_redemption: 'Investment Redemption',
  internal_transfer: 'Internal Transfer',
  refund: 'Refund',
  cashback: 'Cashback',
  receivable_settlement: 'Receivable Settlement',
  loan_proceeds: 'Loan Proceeds',
  other_non_operating: 'Other Non-Operating',
};

export interface ClassifiedIncomeRecord {
  transaction: CashflowTransaction;
  classification: IncomeClassification;
  isOperatingIncome: boolean;
  isRecurringLike: boolean;
  originKind: 'linked' | 'tracking_only' | 'imported_tracking';
}

const KEYWORD_RULES: ReadonlyArray<{
  classification: IncomeClassification;
  patterns: RegExp[];
}> = [
  {
    classification: 'refund',
    patterns: [/\brefund\b/i, /\breversal\b/i, /\bchargeback\b/i, /\breturn credit\b/i],
  },
  {
    classification: 'cashback',
    patterns: [/\bcashback\b/i, /\breward credit\b/i, /\bcash back\b/i],
  },
  {
    classification: 'investment_redemption',
    patterns: [
      /\bredemption\b/i,
      /\bredeem\b/i,
      /\bmutual fund sale\b/i,
      /\bstock sale\b/i,
      /\bfd maturity\b/i,
      /\bfd closure\b/i,
      /\bprincipal maturity\b/i,
    ],
  },
  {
    classification: 'receivable_settlement',
    patterns: [
      /\bkhata\b/i,
      /\bsettlement\b/i,
      /\breimbursement\b/i,
      /\bdebt repaid\b/i,
      /\blent repaid\b/i,
      /\bfriend returned\b/i,
    ],
  },
  {
    classification: 'loan_proceeds',
    patterns: [/\bloan disburs/i, /\bloan proceed/i, /\bborrowed\b/i, /\bpersonal loan credit\b/i],
  },
];

const SALARY_RECURRING_PATTERNS = [
  /\bsalary\b/i,
  /\bpayroll\b/i,
  /\bmonthly pay\b/i,
  /\brent\b/i,
  /\bpension\b/i,
  /\bretainer\b/i,
  /\bstipend\b/i,
];

function getSearchableText(tx: CashflowTransaction): string {
  return [tx.categoryName, tx.subcategoryName, tx.merchant, tx.description, tx.notes]
    .filter(Boolean)
    .join(' ');
}

export function getOriginKind(tx: CashflowTransaction): 'linked' | 'tracking_only' | 'imported_tracking' {
  if (tx.balanceImpactMode === 'TRACKING_ONLY') {
    return tx.source === 'MONEY_MANAGER' ? 'imported_tracking' : 'tracking_only';
  }
  return 'linked';
}

/**
 * Classifies an inflow candidate without mutating the underlying transaction or provenance.
 * Only considers `INCOME` transactions (plus `TRANSFER` explicitly tagged as `internal_transfer` for exclusion transparency).
 * Expense/card-payment/investment outflows return `null`.
 */
export function classifyIncomeTransaction(tx: CashflowTransaction): ClassifiedIncomeRecord | null {
  const amt = Number(tx.amount || 0);
  if (!Number.isFinite(amt) || amt <= 0) return null;

  if (tx.type === 'TRANSFER') {
    return {
      transaction: tx,
      classification: 'internal_transfer',
      isOperatingIncome: false,
      isRecurringLike: false,
      originKind: getOriginKind(tx),
    };
  }

  if (tx.type !== 'INCOME') return null;

  const text = getSearchableText(tx);
  const catLower = (tx.categoryName || '').trim().toLowerCase();

  let classification: IncomeClassification = 'operating_income';
  for (const rule of KEYWORD_RULES) {
    if (rule.patterns.some((rx) => rx.test(text))) {
      classification = rule.classification;
      break;
    }
  }

  if (classification === 'operating_income') {
    if (catLower.includes('self transfer') || catLower.includes('internal transfer')) {
      classification = 'internal_transfer';
    } else if (catLower.includes('non-operating') || catLower.includes('contra')) {
      classification = 'other_non_operating';
    }
  }

  const isOperatingIncome = classification === 'operating_income';
  const isRecurringLike =
    isOperatingIncome && SALARY_RECURRING_PATTERNS.some((rx) => rx.test(text));

  return {
    transaction: tx,
    classification,
    isOperatingIncome,
    isRecurringLike,
    originKind: getOriginKind(tx),
  };
}

export interface IncomeClassificationSummary {
  classification: IncomeClassification;
  label: string;
  amount: number;
  count: number;
  isOperatingIncome: boolean;
}

export interface IncomeCategoryItem {
  categoryId: string;
  categoryName: string;
  amount: number;
  count: number;
  percentage: number;
  avgAmount: number;
  color: string;
  subcategories: {
    subcategoryId: string;
    subcategoryName: string;
    amount: number;
    count: number;
    percentageOfCategory: number;
    percentageOfTotal: number;
  }[];
}

export interface IncomeAccountRow {
  accountKey: string;
  accountName: string;
  operatingIncome: number;
  nonOperatingInflows: number;
  totalInflows: number;
  txCount: number;
  linkedCount: number;
  trackingOnlyCount: number;
  importedCount: number;
  dominantOrigin: 'linked' | 'tracking_only' | 'imported_tracking' | 'mixed';
}

export interface IncomeMonthlyPoint {
  monthKey: string;
  label: string;
  shortLabel: string;
  operatingIncome: number;
  nonOperatingInflows: number;
  excludedTransfers: number;
  totalExpenses: number;
  netCashflow: number;
  savingsRate: number | null;
  salaryReceived: number;
  incomeTxCount: number;
  hasData: boolean;
  startDate: string;
  endDate: string;
}

export interface RecurringIncomeEntry {
  sourceKey: string;
  sourceLabel: string;
  categoryName: string;
  expectedMonthlyAmount: number; // median of prior recorded months (NEVER guessed)
  receivedInPeriod: number;
  monthsObserved: number;
  variance: number;
  status: 'received' | 'partial' | 'pending' | 'above_expected';
}

export interface IncomePeriodKpis {
  totalOperatingIncome: number;
  nonOperatingInflows: number; // excluding internal transfers
  excludedInternalTransfers: number;
  totalRecordedInflows: number; // operating + nonOperating (excludes internal transfers to prevent double counting)
  totalOperatingExpenses: number;
  netSurplus: number;
  savingsRate: number | null; // null if operatingIncome <= 0
  expenseCoverageRatio: number | null; // operatingIncome / expenses, null if expenses <= 0
  avgMonthlyIncome: number;
  medianMonthlyIncome: number;
  avgIncomeTransaction: number;
  salaryReceived: number;
  activeIncomeSourceCount: number;
  operatingTxCount: number;
  nonOperatingTxCount: number;
  linkedCount: number;
  trackingOnlyCount: number;
  importedCount: number;
  peakMonth: IncomeMonthlyPoint | null;
  lowestActiveMonth: IncomeMonthlyPoint | null;
}

export interface IncomeIntelligenceReport {
  periodLabel: string;
  startDate: string;
  endDate: string;
  mode: 'monthly' | AnnualYearMode | 'custom';
  kpis: IncomePeriodKpis;
  classificationBreakdown: IncomeClassificationSummary[];
  monthlySeries: IncomeMonthlyPoint[];
  categories: IncomeCategoryItem[];
  accounts: IncomeAccountRow[];
  recurringTracker: RecurringIncomeEntry[];
  operatingRecords: ClassifiedIncomeRecord[];
  allClassifiedRecords: ClassifiedIncomeRecord[];
  comparisonMetrics: MetricDelta[];
  comparisonLabel: string;
  hasComparisonBaseline: boolean;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return roundMoney(sorted[mid]);
  return roundMoney((sorted[mid - 1] + sorted[mid]) / 2);
}

export function buildYearMonthKeys(year: number, mode: AnnualYearMode): string[] {
  const keys: string[] = [];
  if (mode === 'indian_fy') {
    for (let m = 4; m <= 12; m++) keys.push(`${year}-${pad2(m)}`);
    for (let m = 1; m <= 3; m++) keys.push(`${year + 1}-${pad2(m)}`);
  } else {
    for (let m = 1; m <= 12; m++) keys.push(`${year}-${pad2(m)}`);
  }
  return keys;
}

export function buildIncomeMonthlySeries(
  transactions: CashflowTransaction[],
  monthKeys: string[]
): IncomeMonthlyPoint[] {
  const buckets = new Map<
    string,
    {
      operatingIncome: number;
      nonOperatingInflows: number;
      excludedTransfers: number;
      totalExpenses: number;
      salaryReceived: number;
      incomeTxCount: number;
      anyTxCount: number;
    }
  >();

  for (const tx of transactions) {
    if (!tx.date || tx.date.length < 7) continue;
    const mk = tx.date.slice(0, 7);
    if (!buckets.has(mk)) {
      buckets.set(mk, {
        operatingIncome: 0,
        nonOperatingInflows: 0,
        excludedTransfers: 0,
        totalExpenses: 0,
        salaryReceived: 0,
        incomeTxCount: 0,
        anyTxCount: 0,
      });
    }
    const b = buckets.get(mk)!;
    b.anyTxCount += 1;
    const amt = Number(tx.amount || 0);
    if (!Number.isFinite(amt) || amt <= 0) continue;

    if (tx.type === 'EXPENSE') {
      b.totalExpenses += amt;
      continue;
    }

    const classified = classifyIncomeTransaction(tx);
    if (!classified) continue;

    if (classified.classification === 'internal_transfer') {
      b.excludedTransfers += amt;
    } else if (classified.isOperatingIncome) {
      b.operatingIncome += amt;
      b.incomeTxCount += 1;
      if (classified.isRecurringLike) b.salaryReceived += amt;
    } else {
      b.nonOperatingInflows += amt;
      b.incomeTxCount += 1;
    }
  }

  return monthKeys.map((mk) => {
    const bounds = getMonthBounds(mk);
    const b = buckets.get(mk);
    const operatingIncome = roundMoney(b?.operatingIncome || 0);
    const nonOperatingInflows = roundMoney(b?.nonOperatingInflows || 0);
    const excludedTransfers = roundMoney(b?.excludedTransfers || 0);
    const totalExpenses = roundMoney(b?.totalExpenses || 0);
    const salaryReceived = roundMoney(b?.salaryReceived || 0);
    const netCashflow = roundMoney(operatingIncome - totalExpenses);
    const savingsRate =
      operatingIncome > 0
        ? Math.round(((operatingIncome - totalExpenses) / operatingIncome) * 1000) / 10
        : null;

    return {
      monthKey: mk,
      label: bounds.label,
      shortLabel: bounds.shortLabel,
      operatingIncome,
      nonOperatingInflows,
      excludedTransfers,
      totalExpenses,
      netCashflow,
      savingsRate,
      salaryReceived,
      incomeTxCount: b?.incomeTxCount || 0,
      hasData: Boolean(b && b.incomeTxCount > 0),
      startDate: bounds.startDate,
      endDate: bounds.endDate,
    };
  });
}

export function computeIncomeCategoryDistribution(
  operatingRecords: ClassifiedIncomeRecord[]
): IncomeCategoryItem[] {
  const map = new Map<
    string,
    {
      name: string;
      amount: number;
      count: number;
      subs: Map<string, { name: string; amount: number; count: number }>;
    }
  >();

  let total = 0;
  for (const rec of operatingRecords) {
    const tx = rec.transaction;
    const amt = Number(tx.amount || 0);
    total += amt;
    const catName = (tx.categoryName || '').trim() || 'Uncategorized Income';
    const catId = tx.categoryId || catName.toLowerCase().replace(/\s+/g, '_');
    const subName = (tx.subcategoryName || '').trim() || 'General';
    const subId = tx.subcategoryId || subName.toLowerCase().replace(/\s+/g, '_');

    if (!map.has(catId)) {
      map.set(catId, { name: catName, amount: 0, count: 0, subs: new Map() });
    }
    const entry = map.get(catId)!;
    entry.amount += amt;
    entry.count += 1;
    if (!entry.subs.has(subId)) {
      entry.subs.set(subId, { name: subName, amount: 0, count: 0 });
    }
    const se = entry.subs.get(subId)!;
    se.amount += amt;
    se.count += 1;
  }

  return Array.from(map.entries())
    .map(([id, v]) => {
      const subcategories = Array.from(v.subs.entries())
        .map(([subId, sv]) => ({
          subcategoryId: subId,
          subcategoryName: sv.name,
          amount: roundMoney(sv.amount),
          count: sv.count,
          percentageOfCategory: v.amount > 0 ? Math.round((sv.amount / v.amount) * 1000) / 10 : 0,
          percentageOfTotal: total > 0 ? Math.round((sv.amount / total) * 1000) / 10 : 0,
        }))
        .sort((a, b) => b.amount - a.amount);

      return {
        categoryId: id,
        categoryName: v.name,
        amount: roundMoney(v.amount),
        count: v.count,
        percentage: total > 0 ? Math.round((v.amount / total) * 1000) / 10 : 0,
        avgAmount: v.count > 0 ? roundMoney(v.amount / v.count) : 0,
        color: getStableCategoryColor(v.name),
        subcategories,
      };
    })
    .sort((a, b) => b.amount - a.amount);
}

export function computeIncomeAccountBreakdown(
  records: ClassifiedIncomeRecord[]
): IncomeAccountRow[] {
  const map = new Map<string, IncomeAccountRow>();

  for (const rec of records) {
    if (rec.classification === 'internal_transfer') continue;
    const tx = rec.transaction;
    const accountName = (tx.paymentSourceName || tx.sourceAccountName || 'Unassigned Account').trim();
    const accountKey = accountName.toLowerCase();
    const amt = Number(tx.amount || 0);

    if (!map.has(accountKey)) {
      map.set(accountKey, {
        accountKey,
        accountName,
        operatingIncome: 0,
        nonOperatingInflows: 0,
        totalInflows: 0,
        txCount: 0,
        linkedCount: 0,
        trackingOnlyCount: 0,
        importedCount: 0,
        dominantOrigin: 'linked',
      });
    }

    const row = map.get(accountKey)!;
    if (rec.isOperatingIncome) row.operatingIncome += amt;
    else row.nonOperatingInflows += amt;
    row.totalInflows += amt;
    row.txCount += 1;

    if (rec.originKind === 'linked') row.linkedCount += 1;
    else if (rec.originKind === 'imported_tracking') row.importedCount += 1;
    else row.trackingOnlyCount += 1;
  }

  return Array.from(map.values())
    .map((r) => {
      const kindsPresent = [
        r.linkedCount > 0 ? 'linked' : null,
        r.trackingOnlyCount > 0 ? 'tracking_only' : null,
        r.importedCount > 0 ? 'imported_tracking' : null,
      ].filter(Boolean) as Array<'linked' | 'tracking_only' | 'imported_tracking'>;

      const dominantOrigin: IncomeAccountRow['dominantOrigin'] =
        kindsPresent.length === 1 ? kindsPresent[0] : 'mixed';
      return {
        ...r,
        operatingIncome: roundMoney(r.operatingIncome),
        nonOperatingInflows: roundMoney(r.nonOperatingInflows),
        totalInflows: roundMoney(r.totalInflows),
        dominantOrigin,
      };
    })
    .sort((a, b) => b.totalInflows - a.totalInflows);
}

/**
 * Derives recurring/salary received vs expected strictly from recorded historical months.
 * Never invents expected amounts when no prior recorded history exists.
 */
export function computeRecurringIncomeTracker(
  allTransactions: CashflowTransaction[],
  periodStart: string,
  periodEnd: string,
  expectedMonthCount: number
): RecurringIncomeEntry[] {
  const historyBySource = new Map<
    string,
    { label: string; categoryName: string; monthlyTotals: Map<string, number> }
  >();
  const periodTotals = new Map<string, number>();

  for (const tx of allTransactions) {
    const rec = classifyIncomeTransaction(tx);
    if (!rec || !rec.isOperatingIncome || !rec.isRecurringLike) continue;
    const mk = (tx.date || '').slice(0, 7);
    if (mk.length !== 7) continue;

    const label = (tx.merchant || tx.categoryName || 'Recurring Income').trim();
    const key = label.toLowerCase();
    const amt = Number(tx.amount || 0);

    if (!historyBySource.has(key)) {
      historyBySource.set(key, {
        label,
        categoryName: tx.categoryName || 'Salary',
        monthlyTotals: new Map(),
      });
    }
    const src = historyBySource.get(key)!;
    src.monthlyTotals.set(mk, (src.monthlyTotals.get(mk) || 0) + amt);

    if (tx.date >= periodStart && tx.date <= periodEnd) {
      periodTotals.set(key, (periodTotals.get(key) || 0) + amt);
    }
  }

  return Array.from(historyBySource.entries())
    .map(([sourceKey, src]) => {
      const monthVals = Array.from(src.monthlyTotals.values());
      const monthlyExpected = median(monthVals);
      const expectedTotal = roundMoney(monthlyExpected * Math.max(1, expectedMonthCount));
      const receivedInPeriod = roundMoney(periodTotals.get(sourceKey) || 0);
      const variance = roundMoney(receivedInPeriod - expectedTotal);

      let status: RecurringIncomeEntry['status'] = 'pending';
      if (receivedInPeriod === 0) status = 'pending';
      else if (expectedTotal > 0 && receivedInPeriod > expectedTotal * 1.02) status = 'above_expected';
      else if (expectedTotal > 0 && receivedInPeriod >= expectedTotal * 0.98) status = 'received';
      else status = 'partial';

      return {
        sourceKey,
        sourceLabel: src.label,
        categoryName: src.categoryName,
        expectedMonthlyAmount: monthlyExpected,
        receivedInPeriod,
        monthsObserved: monthVals.length,
        variance,
        status,
      };
    })
    .sort((a, b) => b.receivedInPeriod - a.receivedInPeriod || b.expectedMonthlyAmount - a.expectedMonthlyAmount);
}

export function computeIncomeIntelligenceReport(
  allTransactions: CashflowTransaction[],
  options: {
    mode: 'monthly' | AnnualYearMode | 'custom';
    anchorYear: number;
    anchorMonthIdx?: number; // 0-11, for monthly mode
    customStart?: string;
    customEnd?: string;
  }
): IncomeIntelligenceReport {
  let startDate: string;
  let endDate: string;
  let periodLabel: string;
  let monthKeys: string[];
  let prevStart: string;
  let prevEnd: string;
  let comparisonLabel: string;

  if (options.mode === 'monthly') {
    const mIdx = options.anchorMonthIdx ?? new Date().getMonth();
    const mk = `${options.anchorYear}-${pad2(mIdx + 1)}`;
    const bounds = getMonthBounds(mk);
    startDate = bounds.startDate;
    endDate = bounds.endDate;
    periodLabel = `${MONTH_NAMES_FULL[mIdx]} ${options.anchorYear}`;
    // Show 6-month trend ending at anchor month for visual context
    monthKeys = [];
    for (let i = 5; i >= 0; i--) monthKeys.push(shiftMonthKey(mk, -i));
    const prevKey = shiftMonthKey(mk, -1);
    const pBounds = getMonthBounds(prevKey);
    prevStart = pBounds.startDate;
    prevEnd = pBounds.endDate;
    comparisonLabel = `vs ${MONTH_NAMES_SHORT[Number(prevKey.slice(5, 7)) - 1]} ${prevKey.slice(0, 4)}`;
  } else if (options.mode === 'indian_fy' || options.mode === 'calendar') {
    monthKeys = buildYearMonthKeys(options.anchorYear, options.mode);
    startDate = getMonthBounds(monthKeys[0]).startDate;
    endDate = getMonthBounds(monthKeys[11]).endDate;
    periodLabel =
      options.mode === 'indian_fy'
        ? `FY ${options.anchorYear}-${String(options.anchorYear + 1).slice(-2)} (Apr ${options.anchorYear} – Mar ${options.anchorYear + 1})`
        : `Calendar Year ${options.anchorYear}`;
    const prevKeys = buildYearMonthKeys(options.anchorYear - 1, options.mode);
    prevStart = getMonthBounds(prevKeys[0]).startDate;
    prevEnd = getMonthBounds(prevKeys[11]).endDate;
    comparisonLabel =
      options.mode === 'indian_fy'
        ? `vs FY ${options.anchorYear - 1}-${String(options.anchorYear).slice(-2)}`
        : `vs ${options.anchorYear - 1}`;
  } else {
    const s = options.customStart || `${options.anchorYear}-01-01`;
    const e = options.customEnd || `${options.anchorYear}-12-31`;
    startDate = s <= e ? s : e;
    endDate = s <= e ? e : s;
    periodLabel = `${startDate} to ${endDate}`;
    const sKey = startDate.slice(0, 7);
    const eKey = endDate.slice(0, 7);
    monthKeys = [];
    let cur = sKey;
    let guard = 0;
    while (cur <= eKey && guard < 36) {
      monthKeys.push(cur);
      cur = shiftMonthKey(cur, 1);
      guard += 1;
    }
    const avail = getAvailableMonthKeys(allTransactions);
    prevStart = '';
    prevEnd = '';
    comparisonLabel = avail.length > 0 ? 'Custom Range' : 'No baseline';
  }

  const periodTxs = filterTransactionsByDateRange(allTransactions, startDate, endDate);
  const allClassifiedRecords: ClassifiedIncomeRecord[] = [];
  const operatingRecords: ClassifiedIncomeRecord[] = [];
  const classBuckets = new Map<IncomeClassification, { amount: number; count: number; isOperating: boolean }>();

  let totalOperatingIncome = 0;
  let nonOperatingInflows = 0;
  let excludedInternalTransfers = 0;
  let totalOperatingExpenses = 0;
  let salaryReceived = 0;
  let linkedCount = 0;
  let trackingOnlyCount = 0;
  let importedCount = 0;
  const activeSourceSet = new Set<string>();

  for (const tx of periodTxs) {
    const amt = Number(tx.amount || 0);
    if (!Number.isFinite(amt) || amt <= 0) continue;
    if (tx.type === 'EXPENSE') {
      totalOperatingExpenses += amt;
      continue;
    }
    const rec = classifyIncomeTransaction(tx);
    if (!rec) continue;

    allClassifiedRecords.push(rec);
    const prev = classBuckets.get(rec.classification) || {
      amount: 0,
      count: 0,
      isOperating: rec.isOperatingIncome,
    };
    prev.amount += amt;
    prev.count += 1;
    classBuckets.set(rec.classification, prev);

    if (rec.classification === 'internal_transfer') {
      excludedInternalTransfers += amt;
      continue;
    }

    if (rec.originKind === 'linked') linkedCount += 1;
    else if (rec.originKind === 'imported_tracking') importedCount += 1;
    else trackingOnlyCount += 1;

    if (rec.isOperatingIncome) {
      operatingRecords.push(rec);
      totalOperatingIncome += amt;
      if (rec.isRecurringLike) salaryReceived += amt;
      const src = (tx.categoryName || 'Uncategorized').trim().toLowerCase();
      activeSourceSet.add(src);
    } else {
      nonOperatingInflows += amt;
    }
  }

  totalOperatingIncome = roundMoney(totalOperatingIncome);
  nonOperatingInflows = roundMoney(nonOperatingInflows);
  excludedInternalTransfers = roundMoney(excludedInternalTransfers);
  totalOperatingExpenses = roundMoney(totalOperatingExpenses);
  salaryReceived = roundMoney(salaryReceived);

  const seriesTxs = filterTransactionsByDateRange(
    allTransactions,
    getMonthBounds(monthKeys[0]).startDate,
    getMonthBounds(monthKeys[monthKeys.length - 1]).endDate
  );
  const monthlySeries = buildIncomeMonthlySeries(seriesTxs, monthKeys);

  // Use period-scoped months for avg/median/peak/lowest
  const periodSeries = options.mode === 'monthly'
    ? monthlySeries.filter((m) => m.monthKey === startDate.slice(0, 7))
    : monthlySeries;
  const activeMonths = periodSeries.filter((m) => m.operatingIncome > 0);
  const monthOperatingValues = activeMonths.map((m) => m.operatingIncome);

  const avgMonthlyIncome =
    activeMonths.length > 0 ? roundMoney(totalOperatingIncome / activeMonths.length) : 0;
  const medianMonthlyIncome = median(monthOperatingValues);
  const avgIncomeTransaction =
    operatingRecords.length > 0 ? roundMoney(totalOperatingIncome / operatingRecords.length) : 0;
  const netSurplus = roundMoney(totalOperatingIncome - totalOperatingExpenses);
  const savingsRate =
    totalOperatingIncome > 0
      ? Math.round(((totalOperatingIncome - totalOperatingExpenses) / totalOperatingIncome) * 1000) / 10
      : null;
  const expenseCoverageRatio =
    totalOperatingExpenses > 0
      ? Math.round((totalOperatingIncome / totalOperatingExpenses) * 100) / 100
      : null;

  const peakMonth =
    activeMonths.length > 0
      ? activeMonths.reduce((best, c) => (c.operatingIncome > best.operatingIncome ? c : best), activeMonths[0])
      : null;
  const lowestActiveMonth =
    activeMonths.length > 1
      ? activeMonths.reduce((lo, c) => (c.operatingIncome < lo.operatingIncome ? c : lo), activeMonths[0])
      : null;

  const classificationBreakdown: IncomeClassificationSummary[] = Array.from(classBuckets.entries())
    .map(([classification, v]) => ({
      classification,
      label: INCOME_CLASSIFICATION_LABELS[classification],
      amount: roundMoney(v.amount),
      count: v.count,
      isOperatingIncome: v.isOperating,
    }))
    .sort((a, b) => Number(b.isOperatingIncome) - Number(a.isOperatingIncome) || b.amount - a.amount);

  const categories = computeIncomeCategoryDistribution(operatingRecords);
  const accounts = computeIncomeAccountBreakdown(allClassifiedRecords);
  const expectedMonths = options.mode === 'monthly' ? 1 : Math.max(1, activeMonths.length || 1);
  const recurringTracker = computeRecurringIncomeTracker(
    allTransactions,
    startDate,
    endDate,
    expectedMonths
  );

  // Baseline comparison (zero/negative safe, never Infinity)
  let hasComparisonBaseline = false;
  let comparisonMetrics: MetricDelta[] = [];
  if (prevStart && prevEnd) {
    const prevTxs = filterTransactionsByDateRange(allTransactions, prevStart, prevEnd);
    let prevOp = 0;
    let prevNonOp = 0;
    let prevExp = 0;
    let prevCount = 0;
    for (const tx of prevTxs) {
      const amt = Number(tx.amount || 0);
      if (!Number.isFinite(amt) || amt <= 0) continue;
      if (tx.type === 'EXPENSE') {
        prevExp += amt;
        continue;
      }
      const rec = classifyIncomeTransaction(tx);
      if (!rec || rec.classification === 'internal_transfer') continue;
      if (rec.isOperatingIncome) {
        prevOp += amt;
        prevCount += 1;
      } else {
        prevNonOp += amt;
      }
    }
    prevOp = roundMoney(prevOp);
    prevNonOp = roundMoney(prevNonOp);
    prevExp = roundMoney(prevExp);
    hasComparisonBaseline = prevTxs.length > 0;
    const prevSurplus = roundMoney(prevOp - prevExp);
    comparisonMetrics = [
      computeSafeDelta('operating_income', 'Operating Income', totalOperatingIncome, prevOp, {
        isCurrency: true,
        higherIsBetter: true,
        hasBaselineData: hasComparisonBaseline,
      }),
      computeSafeDelta('non_operating', 'Non-Operating Inflows', nonOperatingInflows, prevNonOp, {
        isCurrency: true,
        higherIsBetter: true,
        hasBaselineData: hasComparisonBaseline,
      }),
      computeSafeDelta('net_surplus', 'Net Surplus', netSurplus, prevSurplus, {
        isCurrency: true,
        higherIsBetter: true,
        hasBaselineData: hasComparisonBaseline,
      }),
      computeSafeDelta('income_tx_count', 'Operating Credits', operatingRecords.length, prevCount, {
        higherIsBetter: true,
        hasBaselineData: hasComparisonBaseline,
      }),
    ];
  }

  return {
    periodLabel,
    startDate,
    endDate,
    mode: options.mode,
    kpis: {
      totalOperatingIncome,
      nonOperatingInflows,
      excludedInternalTransfers,
      totalRecordedInflows: roundMoney(totalOperatingIncome + nonOperatingInflows),
      totalOperatingExpenses,
      netSurplus,
      savingsRate,
      expenseCoverageRatio,
      avgMonthlyIncome,
      medianMonthlyIncome,
      avgIncomeTransaction,
      salaryReceived,
      activeIncomeSourceCount: activeSourceSet.size,
      operatingTxCount: operatingRecords.length,
      nonOperatingTxCount: allClassifiedRecords.filter(
        (r) => !r.isOperatingIncome && r.classification !== 'internal_transfer'
      ).length,
      linkedCount,
      trackingOnlyCount,
      importedCount,
      peakMonth,
      lowestActiveMonth,
    },
    classificationBreakdown,
    monthlySeries,
    categories,
    accounts,
    recurringTracker,
    operatingRecords,
    allClassifiedRecords,
    comparisonMetrics,
    comparisonLabel,
    hasComparisonBaseline,
  };
}

/** Formula-safe CSV export for Income Intelligence records respecting Privacy Mode. */
export function buildIncomeIntelligenceCsv(
  records: ClassifiedIncomeRecord[],
  options: { maskValues?: boolean; includeNonOperating?: boolean } = {}
): string {
  const mask = Boolean(options.maskValues);
  const filtered = options.includeNonOperating
    ? records.filter((r) => r.classification !== 'internal_transfer')
    : records.filter((r) => r.isOperatingIncome);

  const headers = [
    'Date',
    'Classification',
    'Category',
    'Subcategory',
    'Source / Description',
    'Amount (INR)',
    'Account',
    'Origin Mode',
  ];

  const rows = filtered.map((rec) => {
    const tx = rec.transaction;
    return [
      sanitizeSpreadsheetCell(tx.date),
      sanitizeSpreadsheetCell(INCOME_CLASSIFICATION_LABELS[rec.classification]),
      sanitizeSpreadsheetCell(tx.categoryName || ''),
      sanitizeSpreadsheetCell(tx.subcategoryName || ''),
      sanitizeSpreadsheetCell(mask ? '[Masked]' : tx.merchant || tx.description || ''),
      sanitizeSpreadsheetCell(mask ? PRIVACY_MASK : Number(tx.amount || 0).toFixed(2)),
      sanitizeSpreadsheetCell(mask ? '[Masked Account]' : tx.paymentSourceName || tx.sourceAccountName || ''),
      sanitizeSpreadsheetCell(
        rec.originKind === 'linked'
          ? 'Linked Accounting'
          : rec.originKind === 'imported_tracking'
          ? 'Money Manager (Tracking Only)'
          : 'Tracking Only'
      ),
    ].join(',');
  });

  return [headers.map((h) => sanitizeSpreadsheetCell(h)).join(','), ...rows].join('\n');
}
