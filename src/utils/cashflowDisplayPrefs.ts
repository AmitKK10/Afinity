import type { CashflowTransaction, CashflowTransactionType } from '../types';
import { csvSafeCell } from '../services/moneyManagerImportService';

export type CashflowDisplayMode = 'editorial' | 'journal' | 'terminal' | 'category_groups';

export type CashflowPeriodPreset =
  | 'today'
  | 'this_week'
  | 'this_month'
  | 'prev_month'
  | 'custom'
  | 'all_time';

export type CashflowSortOption = 'newest' | 'oldest' | 'highest' | 'lowest' | 'category';

export type CashflowSourceFilter =
  | 'ALL'
  | 'AFINITY_NATIVE'
  | 'MONEY_MANAGER'
  | 'TRACKING_ONLY'
  | 'LINKED_ACCOUNTING';

export const CASHFLOW_DISPLAY_MODE_KEY = 'afinity_cashflow_display_mode';

const VALID_DISPLAY_MODES = new Set<CashflowDisplayMode>([
  'editorial',
  'journal',
  'terminal',
  'category_groups',
]);

export const CASHFLOW_DISPLAY_MODE_LABELS: Record<
  CashflowDisplayMode,
  { label: string; shortLabel: string; description: string }
> = {
  editorial: {
    label: 'Editorial',
    shortLabel: 'Editorial',
    description: 'Airy private-banking receipt stream with clear hierarchy',
  },
  journal: {
    label: 'Journal',
    shortLabel: 'Journal',
    description: 'Date-grouped daily ledger with collapsible day totals',
  },
  terminal: {
    label: 'Terminal',
    shortLabel: 'Terminal',
    description: 'Dense tabular ledger optimized for rapid auditing',
  },
  category_groups: {
    label: 'Groups',
    shortLabel: 'Groups',
    description: 'Transactions grouped cleanly by financial category',
  },
};

export function sanitizeCashflowDisplayMode(value: unknown): CashflowDisplayMode {
  if (typeof value === 'string' && VALID_DISPLAY_MODES.has(value as CashflowDisplayMode)) {
    return value as CashflowDisplayMode;
  }
  return 'editorial';
}

export function loadCashflowDisplayMode(): CashflowDisplayMode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'journal';
    const raw = window.localStorage.getItem(CASHFLOW_DISPLAY_MODE_KEY);
    // CF 01: Offer Daily Journal as recommended default for fresh preferences while preserving saved choices
    if (raw === null) return 'journal';
    return sanitizeCashflowDisplayMode(raw);
  } catch {
    return 'journal';
  }
}

export function saveCashflowDisplayMode(mode: CashflowDisplayMode): void {
  const safe = sanitizeCashflowDisplayMode(mode);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(CASHFLOW_DISPLAY_MODE_KEY, safe);
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

/** Round to exact paise (2 decimal places) safely to avoid floating-point drift. */
export function roundPaise(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Format a local calendar Date as YYYY-MM-DD without UTC timezone shift. */
export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Parse YYYY-MM-DD as a local calendar Date (never UTC midnight). */
export function parseLocalDateKey(dateKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dateKey || ''));
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return dt;
}

export interface CashflowDateRange {
  startDate: string; // YYYY-MM-DD or '' for all_time
  endDate: string;   // YYYY-MM-DD or '' for all_time
  label: string;
  isIncompleteCurrentMonth: boolean;
}

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const SHORT_MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function formatShortLocalDate(dateKey: string): string {
  const dt = parseLocalDateKey(dateKey);
  if (!dt) return dateKey;
  return `${dt.getDate()} ${SHORT_MONTH_NAMES[dt.getMonth()]} ${dt.getFullYear()}`;
}

export function formatDayHeading(
  dateKey: string,
  refDate: Date = new Date()
): { title: string; subtitle: string; relativeTag?: 'Today' | 'Yesterday'; weekday: string } {
  const dt = parseLocalDateKey(dateKey);
  if (!dt) return { title: dateKey, subtitle: '', weekday: '' };
  const todayKey = toLocalDateKey(refDate);
  const yesterday = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday);
  const fullFormatted = `${dt.getDate()} ${MONTH_NAMES[dt.getMonth()]} ${dt.getFullYear()}`;
  const weekday = dt.toLocaleDateString('en-IN', { weekday: 'long' });
  if (dateKey === todayKey) {
    return { title: fullFormatted, subtitle: weekday, relativeTag: 'Today', weekday };
  }
  if (dateKey === yesterdayKey) {
    return { title: fullFormatted, subtitle: weekday, relativeTag: 'Yesterday', weekday };
  }
  return { title: fullFormatted, subtitle: weekday, weekday };
}

/** Collect distinct years present in transactions plus current year for the Month & Year picker. */
export function getAvailableCashflowYears(
  transactions: CashflowTransaction[],
  refYear: number = new Date().getFullYear()
): number[] {
  const years = new Set<number>([refYear - 1, refYear, refYear + 1]);
  for (let i = 0; i < (transactions || []).length; i++) {
    const raw = String(transactions[i]?.date || '').slice(0, 4);
    const y = Number(raw);
    if (Number.isInteger(y) && y >= 2000 && y <= 2100) years.add(y);
  }
  return Array.from(years).sort((a, b) => b - a);
}

export function resolvePeriodDateRange(
  preset: CashflowPeriodPreset,
  selectedMonthDate: Date,
  customStart: string,
  customEnd: string,
  refDate: Date = new Date()
): CashflowDateRange {
  const todayKey = toLocalDateKey(refDate);

  if (preset === 'today') {
    return {
      startDate: todayKey,
      endDate: todayKey,
      label: `Today (${formatShortLocalDate(todayKey)})`,
      isIncompleteCurrentMonth: false,
    };
  }

  if (preset === 'this_week') {
    // Week starts Monday (Indian/ISO convention)
    const day = refDate.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate() + diffToMonday);
    const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
    const startDate = toLocalDateKey(monday);
    const endDate = toLocalDateKey(sunday);
    return {
      startDate,
      endDate,
      label: `${formatShortLocalDate(startDate)} – ${formatShortLocalDate(endDate)}`,
      isIncompleteCurrentMonth: false,
    };
  }

  if (preset === 'prev_month') {
    const prev = new Date(refDate.getFullYear(), refDate.getMonth() - 1, 1);
    const y = prev.getFullYear();
    const m = prev.getMonth();
    const lastDay = new Date(y, m + 1, 0).getDate();
    const mm = String(m + 1).padStart(2, '0');
    return {
      startDate: `${y}-${mm}-01`,
      endDate: `${y}-${mm}-${String(lastDay).padStart(2, '0')}`,
      label: `${MONTH_NAMES[m]} ${y}`,
      isIncompleteCurrentMonth: false,
    };
  }

  if (preset === 'custom') {
    const start = customStart || '';
    const end = customEnd || '';
    const label =
      start && end
        ? `${formatShortLocalDate(start)} – ${formatShortLocalDate(end)}`
        : start
        ? `From ${formatShortLocalDate(start)}`
        : end
        ? `Until ${formatShortLocalDate(end)}`
        : 'Custom Range';
    return {
      startDate: start,
      endDate: end,
      label,
      isIncompleteCurrentMonth: false,
    };
  }

  if (preset === 'all_time') {
    return {
      startDate: '',
      endDate: '',
      label: 'All Time',
      isIncompleteCurrentMonth: false,
    };
  }

  // Default: this_month (uses selectedMonthDate so prev/next arrows step through months cleanly)
  const y = selectedMonthDate.getFullYear();
  const m = selectedMonthDate.getMonth();
  const lastDay = new Date(y, m + 1, 0).getDate();
  const mm = String(m + 1).padStart(2, '0');
  const isCurrent = y === refDate.getFullYear() && m === refDate.getMonth();
  const isIncomplete = isCurrent && refDate.getDate() < lastDay;
  return {
    startDate: `${y}-${mm}-01`,
    endDate: `${y}-${mm}-${String(lastDay).padStart(2, '0')}`,
    label: `${MONTH_NAMES[m]} ${y}`,
    isIncompleteCurrentMonth: isIncomplete,
  };
}

export interface CashflowFacets {
  availableCategories: string[];
  availableSubcategories: string[];
  availableAccounts: string[];
  mmImportedCount: number;
}

/**
 * Single-pass facet extractor for Cashflow Filter Sheet and hero badge.
 * Avoids 4 separate iterations and temporary array allocations across large ledgers.
 */
export function extractCashflowFacets(
  transactions: CashflowTransaction[],
  categoryFilter: string = 'ALL',
  includeDropdownFacets: boolean = true
): CashflowFacets {
  const catSet = includeDropdownFacets ? new Set<string>() : null;
  const subSet = includeDropdownFacets ? new Set<string>() : null;
  const accSet = includeDropdownFacets ? new Set<string>() : null;
  let mmImportedCount = 0;

  for (let i = 0; i < (transactions || []).length; i++) {
    const tx = transactions[i];
    if (tx.source === 'MONEY_MANAGER') mmImportedCount += 1;
    if (!includeDropdownFacets) continue;
    if (tx.categoryName && catSet) catSet.add(tx.categoryName);
    if (
      tx.subcategoryName &&
      subSet &&
      (categoryFilter === 'ALL' || (tx.categoryName || 'Uncategorized') === categoryFilter)
    ) {
      subSet.add(tx.subcategoryName);
    }
    if (accSet) {
      const src = tx.sourceAccountName || tx.paymentSourceName;
      if (src) accSet.add(src);
      const dst = tx.sourceToAccountName || tx.destinationName;
      if (dst) accSet.add(dst);
    }
  }

  if (!includeDropdownFacets) {
    return {
      availableCategories: [],
      availableSubcategories: [],
      availableAccounts: [],
      mmImportedCount,
    };
  }

  return {
    availableCategories: Array.from(catSet!).sort((a, b) => a.localeCompare(b)),
    availableSubcategories: Array.from(subSet!).sort((a, b) => a.localeCompare(b)),
    availableAccounts: Array.from(accSet!).sort((a, b) => a.localeCompare(b)),
    mmImportedCount,
  };
}

export interface CashflowFilterCriteria {
  startDate?: string;
  endDate?: string;
  sourceFilter: CashflowSourceFilter;
  typeFilter: 'ALL' | CashflowTransactionType | 'REFUNDED' | 'CASHBACK' | 'SMART_SPLIT';
  categoryFilter: string;
  subcategoryFilter: string;
  accountFilter: string;
  batchFilter: string;
  minAmount?: string;
  maxAmount?: string;
  searchQuery: string;
}

export function tokenizeSearchQuery(query: string): string[] {
  return String(query || '')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
}

export function filterCashflowTransactions(
  transactions: CashflowTransaction[],
  criteria: CashflowFilterCriteria
): CashflowTransaction[] {
  const tokens = tokenizeSearchQuery(criteria.searchQuery);
  const minVal = criteria.minAmount !== undefined && criteria.minAmount !== '' ? Number(criteria.minAmount) : null;
  const maxVal = criteria.maxAmount !== undefined && criteria.maxAmount !== '' ? Number(criteria.maxAmount) : null;
  const hasMin = minVal !== null && Number.isFinite(minVal);
  const hasMax = maxVal !== null && Number.isFinite(maxVal);

  return (transactions || []).filter((tx) => {
    const txDate = String(tx.date || '').slice(0, 10);
    if (criteria.startDate && txDate < criteria.startDate) return false;
    if (criteria.endDate && txDate > criteria.endDate) return false;

    if (criteria.sourceFilter === 'MONEY_MANAGER' && tx.source !== 'MONEY_MANAGER') return false;
    if (criteria.sourceFilter === 'AFINITY_NATIVE' && tx.source === 'MONEY_MANAGER') return false;
    if (criteria.sourceFilter === 'TRACKING_ONLY' && tx.balanceImpactMode !== 'TRACKING_ONLY') return false;
    if (criteria.sourceFilter === 'LINKED_ACCOUNTING' && tx.balanceImpactMode === 'TRACKING_ONLY') return false;

    if (criteria.typeFilter !== 'ALL') {
      if (criteria.typeFilter === 'REFUNDED') {
        if (!tx.refundDetails || !(tx.refundDetails.totalRefunded > 0)) return false;
      } else if (criteria.typeFilter === 'CASHBACK') {
        if (!tx.cashbackDetails?.enabled || !(tx.cashbackDetails.amount > 0)) return false;
      } else if (criteria.typeFilter === 'SMART_SPLIT') {
        if (!tx.isSplit) return false;
      } else if (tx.type !== criteria.typeFilter) {
        return false;
      }
    }

    if (criteria.categoryFilter !== 'ALL' && (tx.categoryName || 'Uncategorized') !== criteria.categoryFilter) {
      return false;
    }

    if (criteria.subcategoryFilter !== 'ALL' && (tx.subcategoryName || '') !== criteria.subcategoryFilter) {
      return false;
    }

    if (criteria.accountFilter !== 'ALL') {
      const srcAcc = tx.sourceAccountName || tx.paymentSourceName || '';
      const dstAcc = tx.sourceToAccountName || tx.destinationName || '';
      if (srcAcc !== criteria.accountFilter && dstAcc !== criteria.accountFilter) return false;
    }

    if (criteria.batchFilter !== 'ALL' && (tx.importBatchId || '') !== criteria.batchFilter) {
      return false;
    }

    const amt = Number(tx.amount || 0);
    if (hasMin && amt < (minVal as number)) return false;
    if (hasMax && amt > (maxVal as number)) return false;

    if (tokens.length > 0) {
      const monthIdx = txDate.length >= 7 ? Number(txDate.slice(5, 7)) - 1 : -1;
      const monthLabel = monthIdx >= 0 && monthIdx < 12 ? MONTH_NAMES[monthIdx] : '';
      const amtStr = Number.isFinite(amt) ? `${amt} ${roundPaise(amt).toFixed(2)}` : '';
      const haystack = [
        tx.id,
        tx.description,
        tx.merchant,
        tx.notes,
        tx.sourceNote,
        tx.categoryName,
        tx.subcategoryName,
        tx.sourceCategoryName,
        tx.sourceSubcategoryName,
        tx.paymentSourceName,
        tx.destinationName,
        tx.sourceAccountName,
        tx.sourceToAccountName,
        tx.investmentDetails?.investmentName,
        tx.sourceTransactionId,
        tx.importBatchId,
        tx.type,
        tx.type === 'CARD_PAYMENT' ? 'card payment credit bill' : '',
        tx.source === 'MONEY_MANAGER' ? 'money manager import' : 'native afinity',
        tx.balanceImpactMode === 'TRACKING_ONLY' ? 'tracking only' : 'linked accounting',
        txDate,
        monthLabel,
        amtStr,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      for (let t = 0; t < tokens.length; t++) {
        if (!haystack.includes(tokens[t])) return false;
      }
    }

    return true;
  });
}

function getTxSortTimestamp(tx: CashflowTransaction): string {
  const datePart = String(tx.date || '').slice(0, 10);
  const timePart = tx.sourceTime ? String(tx.sourceTime).padStart(8, '0') : '';
  const createdPart = tx.createdAt || '';
  return `${datePart}T${timePart || createdPart.slice(11, 19) || '00:00:00'}`;
}

export function sortCashflowTransactions(
  transactions: CashflowTransaction[],
  sortBy: CashflowSortOption
): CashflowTransaction[] {
  const list = [...transactions];
  list.sort((a, b) => {
    switch (sortBy) {
      case 'oldest': {
        const cmp = getTxSortTimestamp(a).localeCompare(getTxSortTimestamp(b));
        return cmp !== 0 ? cmp : String(a.id).localeCompare(String(b.id));
      }
      case 'highest': {
        const diff = Number(b.amount || 0) - Number(a.amount || 0);
        if (Math.abs(diff) > 0.0001) return diff;
        return getTxSortTimestamp(b).localeCompare(getTxSortTimestamp(a));
      }
      case 'lowest': {
        const diff = Number(a.amount || 0) - Number(b.amount || 0);
        if (Math.abs(diff) > 0.0001) return diff;
        return getTxSortTimestamp(b).localeCompare(getTxSortTimestamp(a));
      }
      case 'category': {
        const catA = (a.categoryName || 'Uncategorized').toLowerCase();
        const catB = (b.categoryName || 'Uncategorized').toLowerCase();
        const cmp = catA.localeCompare(catB);
        if (cmp !== 0) return cmp;
        return getTxSortTimestamp(b).localeCompare(getTxSortTimestamp(a));
      }
      case 'newest':
      default: {
        const cmp = getTxSortTimestamp(b).localeCompare(getTxSortTimestamp(a));
        return cmp !== 0 ? cmp : String(b.id).localeCompare(String(a.id));
      }
    }
  });
  return list;
}

export interface CashflowOverviewStats {
  incomeTotal: number;
  expenseTotal: number;
  refundTotal: number;
  cashbackTotal: number;
  netSpending: number;
  netCashflow: number;
  transferTotal: number;
  cardPaymentTotal: number;
  investmentTotal: number;
  totalCount: number;
  incomeCount: number;
  expenseCount: number;
  transferCount: number;
  cardPaymentCount: number;
  investmentCount: number;
  mmImportedCount: number;
  trackingOnlyCount: number;
  largestExpense: CashflowTransaction | null;
  largestIncome: CashflowTransaction | null;
  leadingCategory: { name: string; amount: number; count: number; percentage: number } | null;
}

/**
 * Pure accounting helper for Cashflow summaries.
 * - Excludes TRANSFER, CARD_PAYMENT, and INVESTMENT from ordinary income/expense totals and net cashflow.
 * - Computes netSpending = max(0, expenseTotal - refundTotal - applicableCashbackTotal)
 *   using myShare-aware refunds when split expenses are refunded.
 */
export function computeCashflowOverview(transactions: CashflowTransaction[]): CashflowOverviewStats {
  let incomeTotal = 0;
  let expenseTotal = 0;
  let refundTotal = 0;
  let cashbackTotal = 0;
  let transferTotal = 0;
  let cardPaymentTotal = 0;
  let investmentTotal = 0;
  let incomeCount = 0;
  let expenseCount = 0;
  let transferCount = 0;
  let cardPaymentCount = 0;
  let investmentCount = 0;
  let mmImportedCount = 0;
  let trackingOnlyCount = 0;
  let largestExpense: CashflowTransaction | null = null;
  let largestIncome: CashflowTransaction | null = null;

  const catTotals = new Map<string, { name: string; amount: number; count: number }>();

  for (const tx of transactions || []) {
    const amt = Number(tx.amount || 0);
    if (!Number.isFinite(amt)) continue;

    if (tx.source === 'MONEY_MANAGER') mmImportedCount += 1;
    if (tx.balanceImpactMode === 'TRACKING_ONLY') trackingOnlyCount += 1;

    if (tx.type === 'INCOME') {
      incomeTotal += amt;
      incomeCount += 1;
      if (!largestIncome || amt > Number(largestIncome.amount || 0)) largestIncome = tx;
    } else if (tx.type === 'TRANSFER') {
      transferTotal += amt;
      transferCount += 1;
    } else if (tx.type === 'CARD_PAYMENT') {
      cardPaymentTotal += amt;
      cardPaymentCount += 1;
    } else if (tx.type === 'INVESTMENT') {
      investmentTotal += amt;
      investmentCount += 1;
    } else {
      // EXPENSE
      expenseTotal += amt;
      expenseCount += 1;

      const myRefund =
        tx.refundDetails?.myTotalRefundShare !== undefined
          ? Number(tx.refundDetails.myTotalRefundShare || 0)
          : Number(tx.refundDetails?.totalRefunded || 0);
      const cb = tx.cashbackDetails?.enabled ? Number(tx.cashbackDetails.amount || 0) : 0;

      refundTotal += myRefund;
      cashbackTotal += cb;

      const effectiveSpend = Math.max(0, amt - myRefund - cb);
      if (!largestExpense || effectiveSpend > Math.max(0, Number(largestExpense.amount || 0))) {
        largestExpense = tx;
      }

      const catKey = tx.categoryName || 'Uncategorized';
      const existing = catTotals.get(catKey);
      if (existing) {
        existing.amount += effectiveSpend;
        existing.count += 1;
      } else {
        catTotals.set(catKey, { name: catKey, amount: effectiveSpend, count: 1 });
      }
    }
  }

  incomeTotal = roundPaise(incomeTotal);
  expenseTotal = roundPaise(expenseTotal);
  refundTotal = roundPaise(refundTotal);
  cashbackTotal = roundPaise(cashbackTotal);
  transferTotal = roundPaise(transferTotal);
  cardPaymentTotal = roundPaise(cardPaymentTotal);
  investmentTotal = roundPaise(investmentTotal);
  const netSpending = roundPaise(Math.max(0, expenseTotal - refundTotal - cashbackTotal));
  const netCashflow = roundPaise(incomeTotal - expenseTotal);

  let leadingCategory: CashflowOverviewStats['leadingCategory'] = null;
  if (catTotals.size > 0 && netSpending > 0) {
    const sorted = Array.from(catTotals.values()).sort((a, b) => b.amount - a.amount);
    const top = sorted[0];
    if (top.amount > 0) {
      leadingCategory = {
        name: top.name,
        amount: roundPaise(top.amount),
        count: top.count,
        percentage: Math.round((top.amount / netSpending) * 100),
      };
    }
  }

  return {
    incomeTotal,
    expenseTotal,
    refundTotal,
    cashbackTotal,
    netSpending,
    netCashflow,
    transferTotal,
    cardPaymentTotal,
    investmentTotal,
    totalCount: (transactions || []).length,
    incomeCount,
    expenseCount,
    transferCount,
    cardPaymentCount,
    investmentCount,
    mmImportedCount,
    trackingOnlyCount,
    largestExpense,
    largestIncome,
    leadingCategory,
  };
}

export interface CategorySpendingBucket {
  categoryId: string;
  name: string;
  grossAmount: number;
  refundAmount: number;
  cashbackAmount: number;
  netAmount: number;
  count: number;
  percentage: number;
  subcategories: Array<{ name: string; netAmount: number; count: number }>;
}

export function computeCategorySpendingDistribution(
  transactions: CashflowTransaction[]
): CategorySpendingBucket[] {
  const map = new Map<
    string,
    {
      categoryId: string;
      name: string;
      grossAmount: number;
      refundAmount: number;
      cashbackAmount: number;
      netAmount: number;
      count: number;
      subMap: Map<string, { name: string; netAmount: number; count: number }>;
    }
  >();

  let totalNet = 0;

  for (const tx of transactions || []) {
    if (tx.type !== 'EXPENSE') continue;
    const gross = Number(tx.amount || 0);
    const ref =
      tx.refundDetails?.myTotalRefundShare !== undefined
        ? Number(tx.refundDetails.myTotalRefundShare || 0)
        : Number(tx.refundDetails?.totalRefunded || 0);
    const cb = tx.cashbackDetails?.enabled ? Number(tx.cashbackDetails.amount || 0) : 0;
    const net = Math.max(0, gross - ref - cb);

    totalNet += net;
    const catName = tx.categoryName || 'Uncategorized';
    const catKey = tx.categoryId || catName;
    const subName = tx.subcategoryName || 'General';

    let bucket = map.get(catKey);
    if (!bucket) {
      bucket = {
        categoryId: catKey,
        name: catName,
        grossAmount: 0,
        refundAmount: 0,
        cashbackAmount: 0,
        netAmount: 0,
        count: 0,
        subMap: new Map(),
      };
      map.set(catKey, bucket);
    }

    bucket.grossAmount += gross;
    bucket.refundAmount += ref;
    bucket.cashbackAmount += cb;
    bucket.netAmount += net;
    bucket.count += 1;

    const sub = bucket.subMap.get(subName);
    if (sub) {
      sub.netAmount += net;
      sub.count += 1;
    } else {
      bucket.subMap.set(subName, { name: subName, netAmount: net, count: 1 });
    }
  }

  return Array.from(map.values())
    .map((b) => ({
      categoryId: b.categoryId,
      name: b.name,
      grossAmount: roundPaise(b.grossAmount),
      refundAmount: roundPaise(b.refundAmount),
      cashbackAmount: roundPaise(b.cashbackAmount),
      netAmount: roundPaise(b.netAmount),
      count: b.count,
      percentage: totalNet > 0 ? Math.round((b.netAmount / totalNet) * 100) : 0,
      subcategories: Array.from(b.subMap.values())
        .map((s) => ({ ...s, netAmount: roundPaise(s.netAmount) }))
        .sort((a, b2) => b2.netAmount - a.netAmount),
    }))
    .sort((a, b) => b.netAmount - a.netAmount);
}

export interface DailyTransactionGroup {
  dateKey: string;
  incomeTotal: number;
  expenseTotal: number;
  netCashflow: number;
  transferTotal: number;
  count: number;
  transactions: CashflowTransaction[];
}

export function groupTransactionsByDay(
  transactions: CashflowTransaction[],
  direction: 'newest' | 'oldest' = 'newest'
): DailyTransactionGroup[] {
  const map = new Map<string, DailyTransactionGroup>();
  for (const tx of transactions) {
    const key = String(tx.date || '').slice(0, 10) || 'Unknown';
    let grp = map.get(key);
    if (!grp) {
      grp = {
        dateKey: key,
        incomeTotal: 0,
        expenseTotal: 0,
        netCashflow: 0,
        transferTotal: 0,
        count: 0,
        transactions: [],
      };
      map.set(key, grp);
    }
    const amt = Number(tx.amount || 0);
    if (tx.type === 'INCOME') {
      grp.incomeTotal = roundPaise(grp.incomeTotal + amt);
    } else if (tx.type === 'EXPENSE') {
      grp.expenseTotal = roundPaise(grp.expenseTotal + amt);
    } else if (tx.type === 'TRANSFER' || tx.type === 'CARD_PAYMENT' || tx.type === 'INVESTMENT') {
      grp.transferTotal = roundPaise(grp.transferTotal + amt);
    }
    grp.netCashflow = roundPaise(grp.incomeTotal - grp.expenseTotal);
    grp.count += 1;
    grp.transactions.push(tx);
  }
  return Array.from(map.values()).sort((a, b) =>
    direction === 'oldest'
      ? a.dateKey.localeCompare(b.dateKey)
      : b.dateKey.localeCompare(a.dateKey)
  );
}

export interface DailyTotalsSummary {
  incomeTotal: number;
  expenseTotal: number;
  netCashflow: number;
  transferTotal: number;
  count: number;
}

/**
 * Computes exact per-day totals across ALL matching transactions so day headings
 * stay mathematically accurate even when pagination slices rows across a date boundary.
 */
export function computeDailyTotalsMap(
  transactions: CashflowTransaction[]
): Map<string, DailyTotalsSummary> {
  const map = new Map<string, DailyTotalsSummary>();
  for (let i = 0; i < (transactions || []).length; i++) {
    const tx = transactions[i];
    const key = String(tx.date || '').slice(0, 10) || 'Unknown';
    let entry = map.get(key);
    if (!entry) {
      entry = { incomeTotal: 0, expenseTotal: 0, netCashflow: 0, transferTotal: 0, count: 0 };
      map.set(key, entry);
    }
    const amt = Number(tx.amount || 0);
    if (tx.type === 'INCOME') {
      entry.incomeTotal = roundPaise(entry.incomeTotal + amt);
    } else if (tx.type === 'EXPENSE') {
      entry.expenseTotal = roundPaise(entry.expenseTotal + amt);
    } else if (tx.type === 'TRANSFER' || tx.type === 'CARD_PAYMENT' || tx.type === 'INVESTMENT') {
      entry.transferTotal = roundPaise(entry.transferTotal + amt);
    }
    entry.netCashflow = roundPaise(entry.incomeTotal - entry.expenseTotal);
    entry.count += 1;
  }
  return map;
}

export interface CategoryTransactionGroup {
  categoryName: string;
  incomeTotal: number;
  expenseTotal: number;
  transferTotal: number;
  count: number;
  transactions: CashflowTransaction[];
}

export function groupTransactionsByCategory(
  transactions: CashflowTransaction[]
): CategoryTransactionGroup[] {
  const map = new Map<string, CategoryTransactionGroup>();
  for (const tx of transactions) {
    const key =
      tx.type === 'TRANSFER'
        ? 'Internal Transfers'
        : tx.type === 'CARD_PAYMENT'
        ? 'Credit Card Payments'
        : tx.type === 'INVESTMENT'
        ? 'Investments & SIPs'
        : tx.categoryName || 'Uncategorized';
    let grp = map.get(key);
    if (!grp) {
      grp = {
        categoryName: key,
        incomeTotal: 0,
        expenseTotal: 0,
        transferTotal: 0,
        count: 0,
        transactions: [],
      };
      map.set(key, grp);
    }
    const amt = Number(tx.amount || 0);
    if (tx.type === 'INCOME') grp.incomeTotal = roundPaise(grp.incomeTotal + amt);
    else if (tx.type === 'EXPENSE') grp.expenseTotal = roundPaise(grp.expenseTotal + amt);
    else grp.transferTotal = roundPaise(grp.transferTotal + amt);
    grp.count += 1;
    grp.transactions.push(tx);
  }
  return Array.from(map.values()).sort(
    (a, b) =>
      b.expenseTotal + b.incomeTotal + b.transferTotal - (a.expenseTotal + a.incomeTotal + a.transferTotal)
  );
}

/**
 * Generates a formula-injection-safe CSV export of Cashflow transactions
 * preserving exact paise amounts and source/accounting metadata.
 */
export function exportCashflowTransactionsCsv(transactions: CashflowTransaction[]): string {
  const headers = [
    'Date',
    'Time',
    'Type',
    'Amount (INR)',
    'Category',
    'Subcategory',
    'Description / Merchant',
    'From / Source Account',
    'To / Destination Account',
    'Accounting Mode',
    'Provenance',
    'Import Batch ID',
    'Refunded (INR)',
    'Cashback (INR)',
    'Split',
    'Notes',
  ];

  const lines = [headers.map(csvSafeCell).join(',')];

  for (const tx of transactions) {
    const title = tx.description || tx.merchant || '';
    const fromAcc = tx.sourceAccountName || tx.paymentSourceName || '';
    const toAcc = tx.sourceToAccountName || tx.destinationName || '';
    const refunded = tx.refundDetails?.totalRefunded ?? 0;
    const cashback = tx.cashbackDetails?.enabled ? tx.cashbackDetails.amount : 0;

    lines.push(
      [
        tx.date || '',
        tx.sourceTime || '',
        tx.type,
        roundPaise(Number(tx.amount || 0)).toFixed(2),
        tx.categoryName || '',
        tx.subcategoryName || '',
        title,
        fromAcc,
        toAcc,
        tx.balanceImpactMode === 'TRACKING_ONLY' ? 'TRACKING_ONLY' : 'LINKED_ACCOUNTING',
        tx.source === 'MONEY_MANAGER' ? 'MONEY_MANAGER' : 'AFINITY_NATIVE',
        tx.importBatchId || '',
        refunded ? roundPaise(refunded).toFixed(2) : '',
        cashback ? roundPaise(cashback).toFixed(2) : '',
        tx.isSplit ? 'YES' : 'NO',
        tx.notes || tx.sourceNote || '',
      ]
        .map(csvSafeCell)
        .join(',')
    );
  }

  return lines.join('\r\n');
}

export interface TransactionVisualMeta {
  label: string;
  colorVar: string;
  softBgVar: string;
  borderVar: string;
  signPrefix: string;
}

export function getTransactionVisualMeta(tx: CashflowTransaction): TransactionVisualMeta {
  switch (tx.type) {
    case 'INCOME':
      return {
        label: 'Income',
        colorVar: 'var(--color-positive)',
        softBgVar: 'var(--color-positive-soft)',
        borderVar: 'var(--color-positive-border)',
        signPrefix: '+',
      };
    case 'TRANSFER':
      return {
        label: 'Transfer',
        colorVar: 'var(--color-info, var(--color-accent-primary))',
        softBgVar: 'var(--color-info-soft, var(--color-accent-primary-soft))',
        borderVar: 'var(--color-border-subtle)',
        signPrefix: '',
      };
    case 'CARD_PAYMENT':
      return {
        label: 'Card Payment',
        colorVar: 'var(--color-accent-primary)',
        softBgVar: 'var(--color-accent-primary-soft)',
        borderVar: 'var(--color-accent-border, var(--color-border-subtle))',
        signPrefix: '',
      };
    case 'INVESTMENT':
      return {
        label: tx.investmentDetails?.sipId ? 'SIP' : 'Investment',
        colorVar: 'var(--chart-2, var(--color-accent-primary))',
        softBgVar: 'var(--color-bg-subtle)',
        borderVar: 'var(--color-border-subtle)',
        signPrefix: '',
      };
    case 'EXPENSE':
    default:
      return {
        label: tx.isSplit ? 'Split Share' : 'Expense',
        colorVar: 'var(--color-negative)',
        softBgVar: 'var(--color-negative-soft)',
        borderVar: 'var(--color-negative-border)',
        signPrefix: '−',
      };
  }
}

/* ============================================================================
 * CF 01 — Recent Search History (Privacy Mode safe), Copy Details, Find Similar
 * ============================================================================ */

export const CASHFLOW_RECENT_SEARCHES_KEY = 'afinity_cashflow_recent_searches';
const MAX_RECENT_SEARCHES = 8;

export function loadRecentCashflowSearches(): string[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(CASHFLOW_RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

export function saveRecentCashflowSearch(query: string, privacyMode: boolean): string[] {
  const cleaned = String(query || '').trim();
  if (!cleaned || cleaned.length < 2 || privacyMode) {
    return loadRecentCashflowSearches();
  }
  const existing = loadRecentCashflowSearches().filter(
    (q) => q.toLowerCase() !== cleaned.toLowerCase()
  );
  const next = [cleaned, ...existing].slice(0, MAX_RECENT_SEARCHES);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(CASHFLOW_RECENT_SEARCHES_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage quota / private browsing errors
  }
  return next;
}

export function clearRecentCashflowSearches(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(CASHFLOW_RECENT_SEARCHES_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Formats a readable plain-text summary for Copy Details without altering financial records.
 * Strictly masks amounts and skips sensitive notes when Privacy Mode is enabled.
 */
export function formatTransactionSummaryText(
  tx: CashflowTransaction,
  options?: { privacyMode?: boolean }
): string {
  const privacyMode = Boolean(options?.privacyMode);
  const meta = getTransactionVisualMeta(tx);
  const title =
    tx.type === 'TRANSFER'
      ? tx.description || `${tx.sourceAccountName || tx.paymentSourceName || 'Account'} → ${tx.sourceToAccountName || tx.destinationName || 'Account'}`
      : tx.type === 'CARD_PAYMENT'
      ? tx.description || `Payment to ${tx.destinationName || 'Credit Card'}`
      : tx.description || tx.merchant || tx.subcategoryName || tx.categoryName || 'Transaction';

  const dt = parseLocalDateKey(tx.date);
  const dateLabel = dt ? `${dt.getDate()} ${MONTH_NAMES[dt.getMonth()]} ${dt.getFullYear()}` : tx.date;
  const amountStr = privacyMode
    ? '₹••••• (Privacy Mode)'
    : `₹${roundPaise(Number(tx.amount || 0)).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
  const accountLabel =
    tx.type === 'TRANSFER' || tx.type === 'CARD_PAYMENT' || tx.type === 'INVESTMENT'
      ? `${tx.sourceAccountName || tx.paymentSourceName || 'Account'} → ${tx.sourceToAccountName || tx.destinationName || 'Account'}`
      : tx.sourceAccountName || tx.paymentSourceName || '—';

  const lines = [
    `Transaction: ${privacyMode ? 'Hidden (Privacy Mode)' : title}`,
    `Type: ${meta.label}`,
    `Amount: ${amountStr}`,
    `Date: ${dateLabel}${tx.sourceTime ? ` · ${tx.sourceTime.slice(0, 5)}` : ''}`,
  ];
  if (tx.categoryName) lines.push(`Category: ${tx.categoryName}`);
  if (tx.subcategoryName) lines.push(`Subcategory: ${tx.subcategoryName}`);
  lines.push(`Account: ${accountLabel}`);
  lines.push(
    `Accounting mode: ${tx.balanceImpactMode === 'TRACKING_ONLY' ? 'Tracking Only' : 'Linked Accounting'}`
  );
  if (tx.source === 'MONEY_MANAGER') lines.push('Source: Money Manager Import');
  const noteText = tx.notes || tx.sourceNote;
  if (noteText && !privacyMode) lines.push(`Notes: ${noteText}`);
  return lines.join('\n');
}

export function formatTransactionAmountText(
  tx: CashflowTransaction,
  options?: { privacyMode?: boolean }
): string {
  if (options?.privacyMode) return '₹•••••';
  return `₹${roundPaise(Number(tx.amount || 0)).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy attempt
  }
  try {
    if (typeof document !== 'undefined') {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', 'true');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    }
  } catch {
    return false;
  }
  return false;
}

export interface SimilarTransactionsResult {
  queryHint: string;
  criteriaLabels: string[];
  matches: CashflowTransaction[];
}

/**
 * Finds related transactions sharing description/merchant, category, subcategory, or account.
 * Strictly read-only — never merges or modifies records.
 */
export function findSimilarTransactions(
  target: CashflowTransaction,
  allTransactions: CashflowTransaction[]
): SimilarTransactionsResult {
  const targetTitle = (target.description || target.merchant || '').trim().toLowerCase();
  const targetCat = (target.categoryName || '').trim().toLowerCase();
  const targetSub = (target.subcategoryName || '').trim().toLowerCase();
  const targetAcc = (target.sourceAccountName || target.paymentSourceName || '').trim().toLowerCase();

  const criteriaLabels: string[] = [];
  if (targetTitle) criteriaLabels.push(`Description "${target.description || target.merchant}"`);
  if (targetCat) criteriaLabels.push(`Category "${target.categoryName}"`);
  if (targetSub) criteriaLabels.push(`Subcategory "${target.subcategoryName}"`);
  if (targetAcc) criteriaLabels.push(`Account "${target.sourceAccountName || target.paymentSourceName}"`);

  const matches = (allTransactions || []).filter((candidate) => {
    if (candidate.id === target.id) return false;
    const candTitle = (candidate.description || candidate.merchant || '').trim().toLowerCase();
    const candCat = (candidate.categoryName || '').trim().toLowerCase();
    const candSub = (candidate.subcategoryName || '').trim().toLowerCase();
    const candAcc = (candidate.sourceAccountName || candidate.paymentSourceName || '').trim().toLowerCase();

    if (targetTitle && candTitle && (candTitle === targetTitle || candTitle.includes(targetTitle) || targetTitle.includes(candTitle))) {
      return true;
    }
    if (targetCat && targetSub && candCat === targetCat && candSub === targetSub) {
      return true;
    }
    if (targetCat && targetAcc && candCat === targetCat && candAcc === targetAcc) {
      return true;
    }
    return false;
  });

  const queryHint = target.description || target.merchant || target.subcategoryName || target.categoryName || '';
  return { queryHint, criteriaLabels, matches };
}
