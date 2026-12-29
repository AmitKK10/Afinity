/**
 * Pure Financial Intelligence & Comprehensive Analytics Engine (UI 14 + TASK 22)
 *
 * Strictly read-only: derives authoritative metrics directly from existing
 * Afinity records and calculation services without mutating balances, creating
 * a second accounting engine, or introducing separate persistent stores.
 *
 * All date operations use local calendar semantics (never UTC string slicing)
 * so month-end clamping, leap years, and period boundaries stay exact.
 */

import type {
  BankAccount,
  CashHoldingAccount,
  CashflowTransaction,
  CreditCard,
  CreditCardPayment,
  CreditLimitGroup,
  DigitalWallet,
  FinancialGoal,
  FinancialSnapshot,
  FixedDepositAccount,
  InternalTransferRecord,
  InvestmentHolding,
  IPOApplication,
  KhatabookEntry,
  RecurringCommitment,
  SIPRecord,
  WalletTransaction,
  KhatabookSummary,
} from '../types';
import {
  calculateCreditPositionSummary,
  calculateHistoricalExtremes,
  calculateInvestmentAllocation,
  calculateKhatabookSummary,
  calculateLiquidAssets,
  calculateNetWorth,
  calculateTotalAssets,
  calculateTotalIPOBlockedFunds,
  calculateTotalLiabilities,
  type CreditPositionSummary,
  type HistoricalExtremes,
  type InvestmentAllocationSummary,
} from '../services/calculations';
import {
  addLocalDays,
  diffLocalDays,
  parseLocalDateKey,
  toLocalDateKey,
} from './financialHorizon';
import {
  calculateSafeGrowthPct,
  formatRupee,
  formatSignedPercentage,
  formatSignedRupee,
  getGlobalDisplayPreferences,
  PRIVACY_MASK,
} from './formatters';

// ---------------------------------------------------------------------------
// 1. Types & Constants
// ---------------------------------------------------------------------------

export type IntelligencePeriodPreset =
  | 'today'
  | 'this_week'
  | 'this_month'
  | 'prev_month'
  | 'this_quarter'
  | 'this_year'
  | 'prev_year'
  | 'custom'
  | 'all_time';

export type ReportingScope = 'all' | 'linked' | 'tracking';

export type IntelligenceSectionId =
  | 'overview'
  | 'net_worth'
  | 'income'
  | 'spending'
  | 'cashflow'
  | 'wealth'
  | 'investments'
  | 'credit'
  | 'relationships'
  | 'smart_split'
  | 'adjustments'
  | 'timeline';

export const INTELLIGENCE_SECTION_ORDER: ReadonlyArray<{
  id: IntelligenceSectionId;
  code: string;
  label: string;
  shortLabel: string;
}> = [
  { id: 'overview', code: '01', label: 'Financial Overview', shortLabel: 'Overview' },
  { id: 'net_worth', code: '02', label: 'Net Worth Intelligence', shortLabel: 'Net Worth' },
  { id: 'income', code: '03', label: 'Income Intelligence', shortLabel: 'Income' },
  { id: 'spending', code: '04', label: 'Spending Intelligence', shortLabel: 'Spending' },
  { id: 'cashflow', code: '05', label: 'Cashflow Intelligence', shortLabel: 'Cashflow' },
  { id: 'wealth', code: '06', label: 'Wealth & ASBA', shortLabel: 'Wealth' },
  { id: 'investments', code: '07', label: 'Investment Intelligence', shortLabel: 'Investments' },
  { id: 'credit', code: '08', label: 'Credit Intelligence', shortLabel: 'Credit' },
  { id: 'relationships', code: '09', label: 'Receivables & Payables', shortLabel: 'Dues' },
  { id: 'smart_split', code: '10', label: 'Smart Split Intelligence', shortLabel: 'Splits' },
  { id: 'adjustments', code: '11', label: 'Refunds & Cashback', shortLabel: 'Adjustments' },
  { id: 'timeline', code: '12', label: 'Financial Timeline', shortLabel: 'Timeline' },
];

export const INTELLIGENCE_PREFS_KEY = 'afinity_intelligence_prefs_v1';

export interface IntelligencePrefs {
  periodPreset: IntelligencePeriodPreset;
  reportingScope: ReportingScope;
  customStart: string;
  customEnd: string;
}

const VALID_PERIOD_PRESETS: ReadonlySet<IntelligencePeriodPreset> = new Set([
  'today',
  'this_week',
  'this_month',
  'prev_month',
  'this_quarter',
  'this_year',
  'prev_year',
  'custom',
  'all_time',
]);

const VALID_SCOPES: ReadonlySet<ReportingScope> = new Set(['all', 'linked', 'tracking']);

export function sanitizeIntelligencePrefs(raw: unknown): IntelligencePrefs {
  const todayKey = toLocalDateKey(new Date());
  const monthStart = `${todayKey.slice(0, 7)}-01`;
  const defaults: IntelligencePrefs = {
    periodPreset: 'this_month',
    reportingScope: 'all',
    customStart: monthStart,
    customEnd: todayKey,
  };
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;
  const preset =
    typeof obj.periodPreset === 'string' && VALID_PERIOD_PRESETS.has(obj.periodPreset as IntelligencePeriodPreset)
      ? (obj.periodPreset as IntelligencePeriodPreset)
      : defaults.periodPreset;
  const scope =
    typeof obj.reportingScope === 'string' && VALID_SCOPES.has(obj.reportingScope as ReportingScope)
      ? (obj.reportingScope as ReportingScope)
      : defaults.reportingScope;
  const customStart =
    typeof obj.customStart === 'string' && parseLocalDateKey(obj.customStart) ? obj.customStart : defaults.customStart;
  const customEnd =
    typeof obj.customEnd === 'string' && parseLocalDateKey(obj.customEnd) ? obj.customEnd : defaults.customEnd;
  return { periodPreset: preset, reportingScope: scope, customStart, customEnd };
}

export function loadIntelligencePrefs(): IntelligencePrefs {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return sanitizeIntelligencePrefs(null);
    const raw = window.localStorage.getItem(INTELLIGENCE_PREFS_KEY);
    if (!raw) return sanitizeIntelligencePrefs(null);
    return sanitizeIntelligencePrefs(JSON.parse(raw));
  } catch {
    return sanitizeIntelligencePrefs(null);
  }
}

export function saveIntelligencePrefs(prefs: IntelligencePrefs): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(INTELLIGENCE_PREFS_KEY, JSON.stringify(sanitizeIntelligencePrefs(prefs)));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export interface ReportingPeriodRange {
  preset: IntelligencePeriodPreset;
  startDate: string | null; // YYYY-MM-DD local calendar (null = unbounded all_time)
  endDate: string | null;
  label: string;
  isInvalidRange: boolean;
  isIncompleteCurrentPeriod: boolean;
  dayCount: number | null;
  previousStartDate: string | null;
  previousEndDate: string | null;
  previousLabel: string | null;
}

export interface IntelligenceDataInput {
  bankAccounts: BankAccount[];
  fixedDeposits: FixedDepositAccount[];
  cashHoldings: CashHoldingAccount[];
  wallets: DigitalWallet[];
  investments: InvestmentHolding[];
  ipoApplications: IPOApplication[];
  creditCards: CreditCard[];
  creditLimitGroups: CreditLimitGroup[];
  creditCardPayments: CreditCardPayment[];
  khatabookEntries: KhatabookEntry[];
  sips: SIPRecord[];
  transfers: InternalTransferRecord[];
  snapshots: FinancialSnapshot[];
  walletTransactions: WalletTransaction[];
  cashflowTransactions: CashflowTransaction[];
  recurringCommitments?: RecurringCommitment[];
  financialGoals?: FinancialGoal[];
  period: ReportingPeriodRange;
  reportingScope: ReportingScope;
  todayKey?: string;
}

export interface FinancialInsightItem {
  id: string;
  tone: 'positive' | 'warning' | 'negative' | 'info';
  title: string;
  summary: string;
  sectionId: IntelligenceSectionId;
}

export interface HistoricalNetWorthRow {
  id: string;
  date: string;
  label: string;
  snapshotType: string;
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  deltaFromPrev: number | null;
  deltaPctFromPrev: number | null;
  liquidAssets: number;
  investments: number;
  receivables: number;
}

export interface CategoryDrillNode {
  categoryId: string;
  categoryName: string;
  grossAmount: number;
  refundAmount: number;
  netAmount: number;
  transactionCount: number;
  sharePct: number;
  subcategories: Array<{
    subcategoryId: string;
    subcategoryName: string;
    grossAmount: number;
    refundAmount: number;
    netAmount: number;
    transactionCount: number;
    shareOfCategoryPct: number;
  }>;
}

export interface MonthlyFlowBucket {
  monthKey: string; // YYYY-MM
  label: string;
  income: number;
  grossExpense: number;
  netExpense: number;
  refunds: number;
  cashback: number;
  investments: number;
  cardPayments: number;
  transfers: number;
  operatingSurplus: number;
}

export interface ASBAReconciliationRow {
  id: string;
  companyName: string;
  bankName: string;
  ipoStatus: string;
  blockedAmount: number;
  applicationAmount: number;
  refundAmount: number;
  allottedAmount: number;
  isDeductedFromBank: boolean;
  countedInAsbaAssets: boolean;
}

export interface TimelineEntry {
  id: string;
  dedupeKey: string;
  date: string;
  sortKey: string;
  kind:
    | 'income'
    | 'expense'
    | 'transfer'
    | 'card_payment'
    | 'investment'
    | 'refund'
    | 'cashback'
    | 'settlement'
    | 'ipo';
  title: string;
  subtitle: string;
  amount: number;
  direction: 'in' | 'out' | 'neutral';
  accountLabel: string;
  categoryLabel: string;
  isTrackingOnly: boolean;
  netWorthNeutral: boolean;
}

export interface SmartSplitSummaryItem {
  id: string;
  date: string;
  title: string;
  categoryName: string;
  totalBillPaid: number;
  myShare: number;
  recoverableAmount: number;
  participantsCount: number;
  settledRecoverable: number;
  pendingRecoverable: number;
  isTrackingOnly: boolean;
}

export interface ComprehensiveFinancialIntelligence {
  period: ReportingPeriodRange;
  reportingScope: ReportingScope;
  scopeCounts: {
    all: number;
    linked: number;
    tracking: number;
  };
  insights: FinancialInsightItem[];
  overview: {
    netWorth: number;
    totalAssets: number;
    totalLiabilities: number;
    liquidAssets: number;
    investmentsValue: number;
    periodIncome: number;
    periodGrossExpense: number;
    periodNetExpense: number;
    periodRefunds: number;
    periodCashback: number;
    periodSurplus: number;
    periodInvestments: number;
    periodCardPayments: number;
    periodTransfers: number;
    savingsRatePct: number | null;
    debtToAssetPct: number | null;
    netWorthDeltaVsPrev: number | null;
    netWorthDeltaPctVsPrev: number | null;
    incomeDeltaPctVsPrev: number | null;
    expenseDeltaPctVsPrev: number | null;
    surplusDeltaVsPrev: number | null;
    prevIncome: number;
    prevNetExpense: number;
    prevSurplus: number;
  };
  netWorthSection: {
    currentNetWorth: number;
    totalAssets: number;
    totalLiabilities: number;
    extremes: HistoricalExtremes;
    historyRows: HistoricalNetWorthRow[];
    startNetWorth: number | null;
    periodNetWorthChange: number | null;
    periodNetWorthChangePct: number | null;
    cagrPct: number | null;
  };
  incomeSection: {
    totalActualIncome: number;
    previousPeriodIncome: number;
    growthPct: number | null;
    monthlyAverageIncome: number;
    expectedScheduledIncome: number; // Strictly separate from actual recorded income!
    transactionCount: number;
    categories: CategoryDrillNode[];
    topEntries: Array<{ id: string; date: string; title: string; categoryName: string; amount: number; source: string; isTrackingOnly: boolean }>;
  };
  spendingSection: {
    grossExpense: number;
    linkedRefunds: number;
    netExpense: number;
    cashbackEarned: number;
    previousNetExpense: number;
    growthPct: number | null;
    dailyAverageSpend: number;
    transactionCount: number;
    categories: CategoryDrillNode[];
    monthlyTrend: MonthlyFlowBucket[];
  };
  cashflowSection: {
    consumptionIncome: number;
    consumptionNetExpense: number;
    operatingSurplus: number; // Income - Net Expense
    internalTransfers: number; // Balance-neutral
    creditCardRepayments: number; // Liability settlement (NW-neutral)
    investmentContributions: number; // Capital allocation (not consumption)
    relationshipSettlementsIn: number; // Receivable collections (NW-neutral)
    relationshipSettlementsOut: number; // Payable payments (NW-neutral)
    refundsIn: number;
    cashbackIn: number;
    netExternalCashMovement: number; // Income - Net Expense - Investment Contributions
    monthlyBuckets: MonthlyFlowBucket[];
    counts: {
      income: number;
      expense: number;
      transfers: number;
      cardPayments: number;
      investments: number;
      settlements: number;
    };
  };
  wealthSection: {
    totalAssets: number;
    totalLiabilities: number;
    netWorth: number;
    bankAvailableBalance: number;
    ipoBlockedFunds: number;
    bankTotalIncludingAsba: number;
    fixedDepositsTotal: number;
    cashVaultTotal: number;
    walletTotal: number;
    creditCardOverpaymentCredits: number;
    investmentsTotal: number;
    receivablesTotal: number;
    creditCardDues: number;
    payablesTotal: number;
    overdraftsTotal: number;
    liquidSharePct: number | null;
    investedSharePct: number | null;
    asbaRows: ASBAReconciliationRow[];
    asbaReconciled: boolean;
    asbaReconciliationDiff: number;
  };
  investmentSection: {
    totalInvested: number;
    currentValue: number;
    unrealizedPnl: number;
    unrealizedPnlPct: number | null;
    activeHoldingsCount: number;
    allocation: InvestmentAllocationSummary;
    activeSipMonthlyTotal: number;
    activeSipCount: number;
    periodContributionsTotal: number;
    contributionHistory: Array<{
      id: string;
      date: string;
      investmentName: string;
      investmentType: string;
      amount: number;
      sourceName: string;
      unitsPurchased?: number;
      purchaseNav?: number;
      isSip: boolean;
      isTrackingOnly: boolean;
    }>;
  };
  creditSection: {
    position: CreditPositionSummary;
    groupSummaries: Array<{
      groupId: string;
      groupName: string;
      issuer: string;
      cardCount: number;
      sharedLimit: number;
      combinedOutstanding: number;
      utilizationPct: number;
    }>;
    activeCardsCount: number;
    periodCreditSpends: number;
    periodCardRepayments: number;
    periodCardRefunds: number;
    historicalUtilizationNote: string;
  };
  relationshipsSection: {
    summary: KhatabookSummary;
    netPositionInformationalOnly: number;
    periodSettlementsReceived: number;
    periodSettlementsPaid: number;
    personBreakdown: Array<{
      personName: string;
      receivable: number;
      payable: number;
      entryCount: number;
      overdueCount: number;
    }>;
  };
  smartSplitSection: {
    splitCount: number;
    totalBillPaidUpfront: number;
    totalPersonalShare: number;
    totalRecoverableAllocated: number;
    totalRecoverableSettled: number;
    totalRecoverablePending: number;
    items: SmartSplitSummaryItem[];
  };
  adjustmentsSection: {
    grossExpenseBeforeAdjustments: number;
    totalRefunds: number;
    totalCashbackFromTransactions: number;
    totalCashbackFromWalletsUnique: number;
    totalCashbackCombined: number;
    netEffectiveSpending: number;
    refundEntries: Array<{ id: string; date: string; title: string; amount: number; destination: string }>;
    cashbackEntries: Array<{ id: string; date: string; title: string; amount: number; destination: string; source: 'transaction' | 'wallet' }>;
  };
  timeline: TimelineEntry[];
}

// ---------------------------------------------------------------------------
// 2. Local Calendar Reporting Period Engine
// ---------------------------------------------------------------------------

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatShortDate(dateKey: string): string {
  const d = parseLocalDateKey(dateKey);
  if (!d) return dateKey;
  return `${d.getDate()} ${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
}

function getMonthBounds(year: number, monthIndex: number): { start: string; end: string } {
  const startDate = new Date(year, monthIndex, 1);
  const endDate = new Date(year, monthIndex + 1, 0); // local calendar last day (handles leap years!)
  return {
    start: toLocalDateKey(startDate),
    end: toLocalDateKey(endDate),
  };
}

function getQuarterBounds(year: number, quarterIndex: number): { start: string; end: string } {
  const startMonth = quarterIndex * 3;
  const startDate = new Date(year, startMonth, 1);
  const endDate = new Date(year, startMonth + 3, 0);
  return {
    start: toLocalDateKey(startDate),
    end: toLocalDateKey(endDate),
  };
}

function formatMonthLabel(monthKey: string): string {
  const parts = monthKey.split('-');
  if (parts.length !== 2) return monthKey;
  const year = parts[0].slice(-2);
  const m = Number(parts[1]) - 1;
  return `${MONTH_NAMES[m] || parts[1]} '${year}`;
}

export function resolveReportingPeriodRange(params: {
  preset: IntelligencePeriodPreset;
  anchorDateKey?: string;
  customStart?: string;
  customEnd?: string;
  todayKey?: string;
}): ReportingPeriodRange {
  const todayKey = params.todayKey || toLocalDateKey(new Date());
  const anchorKey = params.anchorDateKey && parseLocalDateKey(params.anchorDateKey) ? params.anchorDateKey : todayKey;
  const anchor = parseLocalDateKey(anchorKey) || new Date();
  const year = anchor.getFullYear();
  const month = anchor.getMonth();

  const makeRange = (
    startDate: string,
    endDate: string,
    label: string,
    previousStartDate: string | null,
    previousEndDate: string | null,
    previousLabel: string | null
  ): ReportingPeriodRange => {
    const dayCount = Math.max(1, diffLocalDays(endDate, startDate) + 1);
    const isIncomplete = endDate > todayKey;
    return {
      preset: params.preset,
      startDate,
      endDate,
      label,
      isInvalidRange: false,
      isIncompleteCurrentPeriod: isIncomplete,
      dayCount,
      previousStartDate,
      previousEndDate,
      previousLabel,
    };
  };

  switch (params.preset) {
    case 'today': {
      const prev = addLocalDays(anchorKey, -1);
      return makeRange(anchorKey, anchorKey, formatShortDate(anchorKey), prev, prev, formatShortDate(prev));
    }
    case 'this_week': {
      // Monday-start local week
      const dayOfWeek = anchor.getDay(); // 0=Sun .. 6=Sat
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const start = addLocalDays(anchorKey, diffToMonday);
      const end = addLocalDays(start, 6);
      const prevStart = addLocalDays(start, -7);
      const prevEnd = addLocalDays(start, -1);
      return makeRange(
        start,
        end,
        `${formatShortDate(start)} – ${formatShortDate(end)}`,
        prevStart,
        prevEnd,
        `Prev week`
      );
    }
    case 'this_month': {
      const cur = getMonthBounds(year, month);
      const prev = getMonthBounds(year, month - 1);
      return makeRange(
        cur.start,
        cur.end,
        `${MONTH_NAMES[month]} ${year}`,
        prev.start,
        prev.end,
        `${MONTH_NAMES[(month + 11) % 12]} ${month === 0 ? year - 1 : year}`
      );
    }
    case 'prev_month': {
      const prev = getMonthBounds(year, month - 1);
      const before = getMonthBounds(year, month - 2);
      const pDate = parseLocalDateKey(prev.start)!;
      const bDate = parseLocalDateKey(before.start)!;
      return makeRange(
        prev.start,
        prev.end,
        `${MONTH_NAMES[pDate.getMonth()]} ${pDate.getFullYear()}`,
        before.start,
        before.end,
        `${MONTH_NAMES[bDate.getMonth()]} ${bDate.getFullYear()}`
      );
    }
    case 'this_quarter': {
      const q = Math.floor(month / 3);
      const cur = getQuarterBounds(year, q);
      const prevYear = q === 0 ? year - 1 : year;
      const prevQ = q === 0 ? 3 : q - 1;
      const prev = getQuarterBounds(prevYear, prevQ);
      return makeRange(
        cur.start,
        cur.end,
        `Q${q + 1} ${year}`,
        prev.start,
        prev.end,
        `Q${prevQ + 1} ${prevYear}`
      );
    }
    case 'this_year': {
      const start = `${year}-01-01`;
      const end = `${year}-12-31`;
      return makeRange(start, end, `Year ${year}`, `${year - 1}-01-01`, `${year - 1}-12-31`, `Year ${year - 1}`);
    }
    case 'prev_year': {
      const py = year - 1;
      return makeRange(`${py}-01-01`, `${py}-12-31`, `Year ${py}`, `${py - 1}-01-01`, `${py - 1}-12-31`, `Year ${py - 1}`);
    }
    case 'custom': {
      const s = params.customStart || '';
      const e = params.customEnd || '';
      const parsedS = parseLocalDateKey(s);
      const parsedE = parseLocalDateKey(e);
      if (!parsedS || !parsedE || s > e) {
        return {
          preset: 'custom',
          startDate: null,
          endDate: null,
          label: 'Invalid custom range',
          isInvalidRange: true,
          isIncompleteCurrentPeriod: false,
          dayCount: null,
          previousStartDate: null,
          previousEndDate: null,
          previousLabel: null,
        };
      }
      const span = Math.max(1, diffLocalDays(e, s) + 1);
      const prevEnd = addLocalDays(s, -1);
      const prevStart = addLocalDays(prevEnd, -(span - 1));
      return makeRange(
        s,
        e,
        `${formatShortDate(s)} – ${formatShortDate(e)}`,
        prevStart,
        prevEnd,
        `Prior ${span}d`
      );
    }
    case 'all_time':
    default:
      return {
        preset: 'all_time',
        startDate: null,
        endDate: null,
        label: 'All Recorded History',
        isInvalidRange: false,
        isIncompleteCurrentPeriod: false,
        dayCount: null,
        previousStartDate: null,
        previousEndDate: null,
        previousLabel: null,
      };
  }
}

export function stepReportingAnchor(
  preset: IntelligencePeriodPreset,
  anchorDateKey: string,
  direction: -1 | 1
): string {
  const d = parseLocalDateKey(anchorDateKey) || new Date();
  switch (preset) {
    case 'today':
      return addLocalDays(anchorDateKey, direction);
    case 'this_week':
      return addLocalDays(anchorDateKey, direction * 7);
    case 'this_month':
    case 'prev_month': {
      // Anchor on day 1 when stepping months to prevent Jan 31 -> Mar 3 overflow
      const next = new Date(d.getFullYear(), d.getMonth() + direction, 1);
      return toLocalDateKey(next);
    }
    case 'this_quarter': {
      const next = new Date(d.getFullYear(), d.getMonth() + direction * 3, 1);
      return toLocalDateKey(next);
    }
    case 'this_year':
    case 'prev_year': {
      const next = new Date(d.getFullYear() + direction, 0, 1);
      return toLocalDateKey(next);
    }
    default:
      return anchorDateKey;
  }
}

// ---------------------------------------------------------------------------
// 3. Single-Pass Transaction Classification Helpers
// ---------------------------------------------------------------------------

function normalizeDateKey(raw?: string): string {
  if (!raw) return '';
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(raw.trim());
  if (match) return match[1];
  const parsed = parseLocalDateKey(raw);
  return parsed ? toLocalDateKey(parsed) : '';
}

function isInRange(dateKey: string, start: string | null, end: string | null): boolean {
  if (!dateKey) return false;
  if (start && dateKey < start) return false;
  if (end && dateKey > end) return false;
  return true;
}

function isTrackingOnlyTx(tx: CashflowTransaction): boolean {
  return String(tx.balanceImpactMode || '').toUpperCase() === 'TRACKING_ONLY';
}

function isInvestmentTx(tx: CashflowTransaction): boolean {
  if (tx.investmentDetails && Number(tx.investmentDetails.amount) > 0) return true;
  const cat = `${tx.categoryId || ''} ${tx.categoryName || ''} ${tx.subcategoryName || ''}`.toLowerCase();
  if (tx.type === 'TRANSFER' && /\b(sip|invest|mutual fund|equity|stock|etf|gold|sgb|ppf|nps)\b/.test(cat)) {
    return true;
  }
  return false;
}

function isSettlementTx(tx: CashflowTransaction): boolean {
  const cat = `${tx.categoryId || ''} ${tx.categoryName || ''} ${tx.subcategoryName || ''} ${tx.notes || ''}`.toLowerCase();
  if (tx.type === 'TRANSFER' && /\b(khatabook|receivable|payable|settlement|repay)\b/.test(cat)) {
    return true;
  }
  if (/\bkhatabook settlement\b/.test(cat)) return true;
  return false;
}

function getPersonalExpenseAmount(tx: CashflowTransaction): number {
  if (tx.isSplit && tx.splitDetails && Number.isFinite(tx.splitDetails.myShare)) {
    return Math.max(0, Number(tx.splitDetails.myShare));
  }
  return Math.max(0, Number(tx.amount || 0));
}

function getMyRefundAmount(tx: CashflowTransaction): number {
  if (!tx.refundDetails) return 0;
  const raw =
    tx.refundDetails.myTotalRefundShare !== undefined
      ? Number(tx.refundDetails.myTotalRefundShare)
      : Number(tx.refundDetails.totalRefunded || 0);
  return Math.max(0, Number.isFinite(raw) ? raw : 0);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// ---------------------------------------------------------------------------
// 4. Core Pure Engine
// ---------------------------------------------------------------------------

export function computeComprehensiveFinancialIntelligence(
  input: IntelligenceDataInput
): ComprehensiveFinancialIntelligence {
  const todayKey = input.todayKey || toLocalDateKey(new Date());
  const { period, reportingScope } = input;

  // Authoritative balance-sheet aggregates (NEVER recomputed divergently)
  const calcInput = {
    bankAccounts: input.bankAccounts || [],
    fixedDeposits: input.fixedDeposits || [],
    cashHoldings: input.cashHoldings || [],
    wallets: input.wallets || [],
    investments: input.investments || [],
    creditCards: input.creditCards || [],
    creditLimitGroups: input.creditLimitGroups || [],
    khatabookEntries: input.khatabookEntries || [],
    ipoApplications: input.ipoApplications || [],
  };

  const totalAssets = calculateTotalAssets(calcInput);
  const totalLiabilities = calculateTotalLiabilities(calcInput);
  const netWorth = calculateNetWorth(totalAssets, totalLiabilities);
  const liquidAssets = calculateLiquidAssets(calcInput);
  const activeInvestmentsList = (input.investments || []).filter((i) => i.status === 'active');
  const investmentAllocation = calculateInvestmentAllocation(activeInvestmentsList);
  const creditPosition = calculateCreditPositionSummary(input.creditCards || [], input.creditLimitGroups || []);
  const khatabookSummary = calculateKhatabookSummary(input.khatabookEntries || []);
  const ipoBlockedFunds = calculateTotalIPOBlockedFunds(input.ipoApplications || []);
  const extremes = calculateHistoricalExtremes(input.snapshots || []);

  // Detailed Wealth Composition & ASBA Reconciliation
  const activeBanks = (input.bankAccounts || []).filter((b) => b.status === 'active');
  const activeFds = (input.fixedDeposits || []).filter((f) => f.status === 'active');
  const activeCash = (input.cashHoldings || []).filter((c) => c.status === 'active');
  const activeWallets = (input.wallets || []).filter((w) => w.status === 'active' && w.includeInNetWorth !== false);
  const activeCards = (input.creditCards || []).filter((c) => c.status === 'active');

  const bankAvailableBalance = round2(activeBanks.reduce((s, b) => s + Math.max(0, Number(b.balance || 0)), 0));
  const overdraftsTotal = round2(
    activeBanks.reduce((s, b) => {
      const bal = Number(b.balance || 0);
      return s + (bal < 0 ? Math.abs(bal) : 0);
    }, 0) +
      activeWallets.reduce((s, w) => {
        const bal = Number(w.balance || 0);
        return s + (bal < 0 ? Math.abs(bal) : 0);
      }, 0)
  );
  const fixedDepositsTotal = round2(
    activeFds.reduce(
      (s, f) =>
        s +
        Math.max(
          0,
          f.estimatedCurrentValue !== undefined ? Number(f.estimatedCurrentValue) : Number(f.principal || f.balance || 0)
        ),
      0
    )
  );
  const cashVaultTotal = round2(activeCash.reduce((s, c) => s + Math.max(0, Number(c.balance || 0)), 0));
  const walletTotal = round2(activeWallets.reduce((s, w) => s + Math.max(0, Number(w.balance || 0)), 0));
  const creditCardOverpaymentCredits = round2(
    activeCards.reduce((s, c) => {
      if (c.includeInNetWorth === false) return s;
      const out = Number(c.outstanding !== undefined ? c.outstanding : c.outstandingBalance || 0);
      return s + (out < 0 ? Math.abs(out) : 0);
    }, 0)
  );
  const creditCardDues = round2(
    activeCards.reduce((s, c) => {
      if (c.includeInNetWorth === false) return s;
      const out = Number(c.outstanding !== undefined ? c.outstanding : c.outstandingBalance || 0);
      return s + (out > 0 ? out : 0);
    }, 0)
  );

  const asbaRows: ASBAReconciliationRow[] = (input.ipoApplications || [])
    .filter((i) => i.status === 'active' || !i.status)
    .map((ipo) => {
      const statusLower = (ipo.ipoStatus || 'applied').toLowerCase();
      const counted = statusLower === 'applied' || statusLower === 'blocked';
      const lots = Number(ipo.lotsApplied || 1);
      const perLot = Number(ipo.sharesPerLot || 1);
      const price = Number(ipo.bidPrice || 0);
      const amt =
        ipo.blockedAmount !== undefined && ipo.blockedAmount > 0
          ? Number(ipo.blockedAmount)
          : ipo.applicationAmount !== undefined && ipo.applicationAmount > 0
          ? Number(ipo.applicationAmount)
          : lots * perLot * price;
      return {
        id: ipo.id,
        companyName: ipo.companyName || ipo.name || 'IPO Application',
        bankName: ipo.bankUsed || 'Linked Bank',
        ipoStatus: ipo.ipoStatus || 'applied',
        blockedAmount: counted ? round2(amt) : 0,
        applicationAmount: round2(Number(ipo.applicationAmount || amt)),
        refundAmount: round2(Number(ipo.refundAmount || 0)),
        allottedAmount: round2(Number(ipo.allottedAmount || 0)),
        isDeductedFromBank: Boolean(ipo.isDeductedFromBank),
        countedInAsbaAssets: counted,
      };
    });

  const asbaSumFromRows = round2(asbaRows.reduce((s, r) => s + r.blockedAmount, 0));
  const asbaReconciliationDiff = round2(asbaSumFromRows - ipoBlockedFunds);
  const recomposedAssets = round2(
    bankAvailableBalance +
      ipoBlockedFunds +
      fixedDepositsTotal +
      cashVaultTotal +
      walletTotal +
      creditCardOverpaymentCredits +
      investmentAllocation.totalValue +
      khatabookSummary.totalReceivables
  );
  const asbaReconciled = Math.abs(asbaReconciliationDiff) < 0.01 && Math.abs(recomposedAssets - totalAssets) < 0.05;

  // Historical Net Worth Table (chronologically ascending for delta calculations, returned newest-first)
  const sortedSnapshotsAsc = [...(input.snapshots || [])].sort(
    (a, b) => new Date(a.timestamp || a.date || '').getTime() - new Date(b.timestamp || b.date || '').getTime()
  );

  const historyAsc: HistoricalNetWorthRow[] = sortedSnapshotsAsc.map((snap, idx, arr) => {
    const nw = Number(snap.netWorth !== undefined ? snap.netWorth : snap.totalNetWorth || 0);
    const prevNw =
      idx > 0 ? Number(arr[idx - 1].netWorth !== undefined ? arr[idx - 1].netWorth : arr[idx - 1].totalNetWorth || 0) : null;
    const delta = prevNw !== null ? round2(nw - prevNw) : null;
    const deltaPct = prevNw !== null ? calculateSafeGrowthPct(nw, prevNw) : null;
    const liquid = round2(
      Number(snap.categoryBreakdown?.assets?.cash ?? snap.totalCash ?? 0) +
        Number(snap.categoryBreakdown?.assets?.banks ?? snap.totalBankBalance ?? 0) +
        Number(snap.categoryBreakdown?.assets?.wallets ?? snap.totalWalletBalance ?? 0)
    );
    return {
      id: snap.id,
      date: normalizeDateKey(snap.date || snap.timestamp) || snap.dateString || '—',
      label: snap.label || snap.snapshotType || 'Checkpoint',
      snapshotType: snap.snapshotType || 'manual',
      totalAssets: round2(Number(snap.totalAssets || 0)),
      totalLiabilities: round2(Number(snap.totalLiabilities || 0)),
      netWorth: round2(nw),
      deltaFromPrev: delta,
      deltaPctFromPrev: deltaPct,
      liquidAssets: liquid,
      investments: round2(Number(snap.categoryBreakdown?.assets?.investments ?? snap.totalInvestments ?? 0)),
      receivables: round2(Number(snap.categoryBreakdown?.assets?.receivables ?? snap.totalReceivables ?? 0)),
    };
  });

  // Snapshot delta matching reporting period
  let startNetWorth: number | null = null;
  let periodNetWorthChange: number | null = null;
  let periodNetWorthChangePct: number | null = null;
  let cagrPct: number | null = null;

  if (historyAsc.length > 0) {
    const baselineSnap = period.startDate
      ? [...historyAsc].reverse().find((r) => r.date <= period.startDate!) || historyAsc.find((r) => r.date >= period.startDate!)
      : historyAsc[0];
    if (baselineSnap) {
      startNetWorth = baselineSnap.netWorth;
      periodNetWorthChange = round2(netWorth - baselineSnap.netWorth);
      periodNetWorthChangePct = calculateSafeGrowthPct(netWorth, baselineSnap.netWorth);
      if (baselineSnap.netWorth > 0 && netWorth >= 0) {
        const days = Math.max(0, diffLocalDays(todayKey, baselineSnap.date));
        if (days >= 180) {
          const years = days / 365.25;
          const computed = (Math.pow(netWorth / baselineSnap.netWorth, 1 / years) - 1) * 100;
          cagrPct = Number.isFinite(computed) ? round2(computed) : null;
        }
      }
    }
  }

  // Scope counts across all cashflow transactions in current period
  const allTxs = input.cashflowTransactions || [];
  let scopeAll = 0;
  let scopeLinked = 0;
  let scopeTracking = 0;

  // Single-pass accumulators for current and previous periods
  let periodIncome = 0;
  let periodGrossExpense = 0;
  let periodRefunds = 0;
  let periodCashbackTx = 0;
  let periodInvestments = 0;
  let periodCardPayments = 0;
  let periodTransfers = 0;
  let periodSettlementsIn = 0;
  let periodSettlementsOut = 0;
  let periodCreditSpends = 0;
  let periodCardRefunds = 0;

  let prevIncome = 0;
  let prevGrossExpense = 0;
  let prevRefunds = 0;

  let countIncome = 0;
  let countExpense = 0;
  let countTransfers = 0;
  let countCardPayments = 0;
  let countInvestments = 0;
  let countSettlements = 0;

  const incomeCatMap = new Map<
    string,
    {
      name: string;
      gross: number;
      refund: number;
      count: number;
      subs: Map<string, { name: string; gross: number; refund: number; count: number }>;
    }
  >();
  const expenseCatMap = new Map<
    string,
    {
      name: string;
      gross: number;
      refund: number;
      count: number;
      subs: Map<string, { name: string; gross: number; refund: number; count: number }>;
    }
  >();
  const monthlyMap = new Map<string, MonthlyFlowBucket>();

  const topIncomeEntries: Array<{
    id: string;
    date: string;
    title: string;
    categoryName: string;
    amount: number;
    source: string;
    isTrackingOnly: boolean;
  }> = [];
  const contributionHistory: ComprehensiveFinancialIntelligence['investmentSection']['contributionHistory'] = [];
  const splitItems: SmartSplitSummaryItem[] = [];
  const refundEntries: Array<{ id: string; date: string; title: string; amount: number; destination: string }> = [];
  const cashbackEntries: Array<{
    id: string;
    date: string;
    title: string;
    amount: number;
    destination: string;
    source: 'transaction' | 'wallet';
  }> = [];

  const linkedTransferIdsInCashflow = new Set<string>();
  const linkedPaymentIdsInCashflow = new Set<string>();
  const linkedCashbackTxIds = new Set<string>();
  const timeline: TimelineEntry[] = [];
  const seenTimelineKeys = new Set<string>();

  const pushTimeline = (entry: TimelineEntry) => {
    if (seenTimelineKeys.has(entry.dedupeKey)) return;
    seenTimelineKeys.add(entry.dedupeKey);
    timeline.push(entry);
  };

  const getMonthBucket = (monthKey: string): MonthlyFlowBucket => {
    let b = monthlyMap.get(monthKey);
    if (!b) {
      b = {
        monthKey,
        label: formatMonthLabel(monthKey),
        income: 0,
        grossExpense: 0,
        netExpense: 0,
        refunds: 0,
        cashback: 0,
        investments: 0,
        cardPayments: 0,
        transfers: 0,
        operatingSurplus: 0,
      };
      monthlyMap.set(monthKey, b);
    }
    return b;
  };

  const addCatBucket = (
    map: typeof expenseCatMap,
    catId: string,
    catName: string,
    subId: string,
    subName: string,
    gross: number,
    refund: number
  ) => {
    const key = (catName || catId || 'uncategorized').trim().toLowerCase();
    let cat = map.get(key);
    if (!cat) {
      cat = { name: catName || 'Uncategorized', gross: 0, refund: 0, count: 0, subs: new Map() };
      map.set(key, cat);
    }
    cat.gross += gross;
    cat.refund += refund;
    cat.count += 1;

    const subKey = (subName || subId || 'general').trim().toLowerCase();
    let sub = cat.subs.get(subKey);
    if (!sub) {
      sub = { name: subName || 'General', gross: 0, refund: 0, count: 0 };
      cat.subs.set(subKey, sub);
    }
    sub.gross += gross;
    sub.refund += refund;
    sub.count += 1;
  };

  // Build lookup map for Khatabook settlements to track Smart Split recovery accurately
  const khatabookById = new Map<string, KhatabookEntry>();
  for (const e of input.khatabookEntries || []) {
    khatabookById.set(e.id, e);
  }

  // Track which transactions fall inside period even if filtered by invalid range
  const hasValidRange = !period.isInvalidRange;

  for (let i = 0; i < allTxs.length; i++) {
    const tx = allTxs[i];
    const dateKey = normalizeDateKey(tx.date || tx.createdAt);
    if (!dateKey) continue;

    const trackingOnly = isTrackingOnlyTx(tx);
    const inCurrent = hasValidRange && isInRange(dateKey, period.startDate, period.endDate);
    const inPrevious =
      hasValidRange &&
      Boolean(period.previousStartDate && period.previousEndDate) &&
      isInRange(dateKey, period.previousStartDate, period.previousEndDate);

    if (inCurrent) {
      scopeAll += 1;
      if (trackingOnly) scopeTracking += 1;
      else scopeLinked += 1;
    }

    if (reportingScope === 'linked' && trackingOnly) continue;
    if (reportingScope === 'tracking' && !trackingOnly) continue;

    if (inCurrent) {
      if (tx.linkedTransferId) linkedTransferIdsInCashflow.add(tx.linkedTransferId);
      if (tx.linkedPaymentId) linkedPaymentIdsInCashflow.add(tx.linkedPaymentId);
    }

    const monthKey = dateKey.slice(0, 7);
    const isInv = isInvestmentTx(tx);
    const isSettle = isSettlementTx(tx);
    const amount = Math.max(0, Number(tx.amount || 0));

    if (tx.type === 'INCOME') {
      if (isSettle) {
        if (inCurrent) {
          periodSettlementsIn += amount;
          countSettlements += 1;
          pushTimeline({
            id: tx.id,
            dedupeKey: `cf:${tx.id}`,
            date: dateKey,
            sortKey: `${dateKey}T${tx.sourceTime || tx.createdAt?.slice(11, 19) || '12:00:00'}`,
            kind: 'settlement',
            title: tx.description || tx.merchant || tx.categoryName || 'Receivable Settlement',
            subtitle: 'Balance-sheet settlement (not counted as income)',
            amount,
            direction: 'in',
            accountLabel: tx.paymentSourceName || 'Account',
            categoryLabel: tx.categoryName || 'Settlement',
            isTrackingOnly: trackingOnly,
            netWorthNeutral: true,
          });
        }
        continue;
      }

      if (inCurrent) {
        periodIncome += amount;
        countIncome += 1;
        const bucket = getMonthBucket(monthKey);
        bucket.income += amount;
        addCatBucket(
          incomeCatMap,
          tx.categoryId,
          tx.categoryName || tx.sourceCategoryName || 'Income',
          tx.subcategoryId,
          tx.subcategoryName || tx.sourceSubcategoryName || 'General',
          amount,
          0
        );
        topIncomeEntries.push({
          id: tx.id,
          date: dateKey,
          title: tx.description || tx.merchant || tx.subcategoryName || tx.categoryName || 'Income',
          categoryName: tx.categoryName || tx.sourceCategoryName || 'Income',
          amount,
          source: tx.paymentSourceName || tx.sourceAccountName || 'Account',
          isTrackingOnly: trackingOnly,
        });
        pushTimeline({
          id: tx.id,
          dedupeKey: `cf:${tx.id}`,
          date: dateKey,
          sortKey: `${dateKey}T${tx.sourceTime || tx.createdAt?.slice(11, 19) || '12:00:00'}`,
          kind: 'income',
          title: tx.description || tx.merchant || tx.categoryName || 'Income',
          subtitle: tx.subcategoryName || tx.notes || 'Recorded income',
          amount,
          direction: 'in',
          accountLabel: tx.paymentSourceName || tx.sourceAccountName || 'Account',
          categoryLabel: tx.categoryName || 'Income',
          isTrackingOnly: trackingOnly,
          netWorthNeutral: false,
        });
      } else if (inPrevious) {
        prevIncome += amount;
      }
      continue;
    }

    if (tx.type === 'EXPENSE') {
      const personalGross = getPersonalExpenseAmount(tx);
      const myRefund = getMyRefundAmount(tx);
      const effectiveRefund = Math.min(myRefund, personalGross);
      const cbAmt = tx.cashbackDetails?.enabled ? Math.max(0, Number(tx.cashbackDetails.amount || 0)) : 0;

      if (isInv) {
        if (inCurrent) {
          periodInvestments += amount;
          countInvestments += 1;
          getMonthBucket(monthKey).investments += amount;
          contributionHistory.push({
            id: tx.id,
            date: dateKey,
            investmentName: tx.investmentDetails?.investmentName || tx.merchant || tx.description || 'Investment',
            investmentType: String(tx.investmentDetails?.investmentType || 'MUTUAL_FUND'),
            amount,
            sourceName: tx.paymentSourceName || tx.sourceAccountName || 'Account',
            unitsPurchased: tx.investmentDetails?.unitsPurchased,
            purchaseNav: tx.investmentDetails?.purchaseNav,
            isSip: Boolean(tx.investmentDetails?.sipId),
            isTrackingOnly: trackingOnly,
          });
          pushTimeline({
            id: tx.id,
            dedupeKey: `cf:${tx.id}`,
            date: dateKey,
            sortKey: `${dateKey}T${tx.sourceTime || tx.createdAt?.slice(11, 19) || '12:00:00'}`,
            kind: 'investment',
            title: tx.investmentDetails?.investmentName || tx.merchant || 'Investment Contribution',
            subtitle: 'Capital allocation (excluded from expenses)',
            amount,
            direction: 'neutral',
            accountLabel: tx.paymentSourceName || 'Account',
            categoryLabel: 'Investment',
            isTrackingOnly: trackingOnly,
            netWorthNeutral: true,
          });
        }
        continue;
      }

      if (isSettle) {
        if (inCurrent) {
          periodSettlementsOut += amount;
          countSettlements += 1;
          pushTimeline({
            id: tx.id,
            dedupeKey: `cf:${tx.id}`,
            date: dateKey,
            sortKey: `${dateKey}T${tx.sourceTime || tx.createdAt?.slice(11, 19) || '12:00:00'}`,
            kind: 'settlement',
            title: tx.description || tx.merchant || 'Payable Settlement',
            subtitle: 'Balance-sheet settlement (not counted as expense)',
            amount,
            direction: 'out',
            accountLabel: tx.paymentSourceName || 'Account',
            categoryLabel: 'Settlement',
            isTrackingOnly: trackingOnly,
            netWorthNeutral: true,
          });
        }
        continue;
      }

      if (inCurrent) {
        periodGrossExpense += personalGross;
        periodRefunds += effectiveRefund;
        countExpense += 1;
        if (tx.paymentSourceType === 'credit_card') {
          periodCreditSpends += Number(tx.totalAmount ?? tx.splitDetails?.totalAmount ?? tx.amount ?? 0);
          periodCardRefunds += myRefund;
        }
        const bucket = getMonthBucket(monthKey);
        bucket.grossExpense += personalGross;
        bucket.refunds += effectiveRefund;
        bucket.cashback += cbAmt;
        addCatBucket(
          expenseCatMap,
          tx.categoryId,
          tx.categoryName || tx.sourceCategoryName || 'Expense',
          tx.subcategoryId,
          tx.subcategoryName || tx.sourceSubcategoryName || 'General',
          personalGross,
          effectiveRefund
        );

        // Smart Split capture
        if (tx.isSplit && tx.splitDetails) {
          const totalPaid = Math.max(
            personalGross,
            Number(tx.totalAmount ?? tx.splitDetails.totalAmount ?? tx.amount ?? personalGross)
          );
          const recoverable = round2(Math.max(0, totalPaid - personalGross));
          const participants = tx.splitDetails.participants || [];
          let settledRec = 0;
          if (participants.length > 0) {
            for (const p of participants) {
              const linked = p.khatabookEntryId ? khatabookById.get(p.khatabookEntryId) : undefined;
              if (linked) {
                settledRec += Math.max(0, Number(linked.paidAmount || (linked.isSettled ? linked.originalAmount || p.share : 0)));
              } else if (p.isSettled) {
                settledRec += Math.max(0, Number(p.settledAmount ?? p.share));
              } else {
                settledRec += Math.max(0, Number(p.settledAmount || 0));
              }
            }
          } else if (tx.splitDetails.khatabookEntryId) {
            const linked = khatabookById.get(tx.splitDetails.khatabookEntryId);
            if (linked) {
              settledRec += Math.max(0, Number(linked.paidAmount || (linked.isSettled ? linked.originalAmount || recoverable : 0)));
            }
          }
          settledRec = Math.min(recoverable, round2(settledRec));
          splitItems.push({
            id: tx.id,
            date: dateKey,
            title: tx.merchant || tx.description || tx.categoryName || 'Split Expense',
            categoryName: tx.categoryName || 'Expense',
            totalBillPaid: round2(totalPaid),
            myShare: round2(personalGross),
            recoverableAmount: recoverable,
            participantsCount: participants.length > 0 ? participants.length : tx.splitDetails.personName ? 1 : 0,
            settledRecoverable: settledRec,
            pendingRecoverable: round2(Math.max(0, recoverable - settledRec)),
            isTrackingOnly: trackingOnly,
          });
        }

        // Refunds linked on transaction
        if (tx.refundDetails?.refunds?.length) {
          for (const rf of tx.refundDetails.refunds) {
            const rAmt = Math.max(0, Number(rf.myRefundShare ?? rf.amount ?? 0));
            if (rAmt <= 0) continue;
            refundEntries.push({
              id: rf.id,
              date: normalizeDateKey(rf.date) || dateKey,
              title: tx.merchant || tx.description || 'Expense Refund',
              amount: round2(rAmt),
              destination: rf.destinationName || rf.destinationType || 'Account',
            });
            pushTimeline({
              id: rf.id,
              dedupeKey: `rf:${rf.id}`,
              date: normalizeDateKey(rf.date) || dateKey,
              sortKey: `${normalizeDateKey(rf.date) || dateKey}T12:00:01`,
              kind: 'refund',
              title: `Refund · ${tx.merchant || tx.categoryName || 'Expense'}`,
              subtitle: rf.notes || 'Reduces net spending',
              amount: round2(rAmt),
              direction: 'in',
              accountLabel: rf.destinationName || rf.destinationType || 'Account',
              categoryLabel: tx.categoryName || 'Refund',
              isTrackingOnly: trackingOnly,
              netWorthNeutral: false,
            });
          }
        } else if (myRefund > 0) {
          refundEntries.push({
            id: `${tx.id}-rf`,
            date: dateKey,
            title: tx.merchant || tx.description || 'Expense Refund',
            amount: round2(myRefund),
            destination: tx.paymentSourceName || 'Account',
          });
        }

        // Cashback linked on transaction
        if (cbAmt > 0) {
          periodCashbackTx += cbAmt;
          if (tx.cashbackDetails?.linkedTransactionId) {
            linkedCashbackTxIds.add(tx.cashbackDetails.linkedTransactionId);
          }
          cashbackEntries.push({
            id: `${tx.id}-cb`,
            date: dateKey,
            title: tx.merchant || tx.description || 'Transaction Cashback',
            amount: round2(cbAmt),
            destination: tx.cashbackDetails?.destinationName || tx.cashbackDetails?.destinationType || 'Wallet',
            source: 'transaction',
          });
          pushTimeline({
            id: `${tx.id}-cb`,
            dedupeKey: `cb:${tx.cashbackDetails?.linkedTransactionId || tx.id}`,
            date: dateKey,
            sortKey: `${dateKey}T12:00:02`,
            kind: 'cashback',
            title: `Cashback · ${tx.merchant || tx.categoryName || 'Reward'}`,
            subtitle: tx.cashbackDetails?.notes || 'Tracked separately from income',
            amount: round2(cbAmt),
            direction: 'in',
            accountLabel: tx.cashbackDetails?.destinationName || 'Wallet',
            categoryLabel: 'Cashback',
            isTrackingOnly: trackingOnly,
            netWorthNeutral: false,
          });
        }

        pushTimeline({
          id: tx.id,
          dedupeKey: `cf:${tx.id}`,
          date: dateKey,
          sortKey: `${dateKey}T${tx.sourceTime || tx.createdAt?.slice(11, 19) || '12:00:00'}`,
          kind: 'expense',
          title: tx.merchant || tx.description || tx.subcategoryName || tx.categoryName || 'Expense',
          subtitle: tx.isSplit ? `Personal share (bill ${formatRupee(tx.totalAmount ?? tx.splitDetails?.totalAmount ?? amount)})` : tx.subcategoryName || tx.notes || 'Recorded expense',
          amount: personalGross,
          direction: 'out',
          accountLabel: tx.paymentSourceName || tx.sourceAccountName || 'Account',
          categoryLabel: tx.categoryName || 'Expense',
          isTrackingOnly: trackingOnly,
          netWorthNeutral: false,
        });
      } else if (inPrevious) {
        prevGrossExpense += personalGross;
        prevRefunds += effectiveRefund;
      }
      continue;
    }

    if (tx.type === 'CARD_PAYMENT') {
      if (inCurrent) {
        periodCardPayments += amount;
        countCardPayments += 1;
        getMonthBucket(monthKey).cardPayments += amount;
        pushTimeline({
          id: tx.id,
          dedupeKey: tx.linkedPaymentId ? `ccpay:${tx.linkedPaymentId}` : `cf:${tx.id}`,
          date: dateKey,
          sortKey: `${dateKey}T${tx.sourceTime || tx.createdAt?.slice(11, 19) || '12:00:00'}`,
          kind: 'card_payment',
          title: tx.description || tx.merchant || `Card Payment · ${tx.destinationName || 'Credit Card'}`,
          subtitle: 'Debt settlement (NW-neutral, excluded from expenses)',
          amount,
          direction: 'neutral',
          accountLabel: `${tx.paymentSourceName || 'Bank'} → ${tx.destinationName || 'Card'}`,
          categoryLabel: 'Card Payment',
          isTrackingOnly: trackingOnly,
          netWorthNeutral: true,
        });
      }
      continue;
    }

    if (tx.type === 'TRANSFER') {
      if (inCurrent) {
        if (isInv) {
          periodInvestments += amount;
          countInvestments += 1;
          getMonthBucket(monthKey).investments += amount;
          contributionHistory.push({
            id: tx.id,
            date: dateKey,
            investmentName: tx.investmentDetails?.investmentName || tx.destinationName || tx.description || 'Investment',
            investmentType: String(tx.investmentDetails?.investmentType || 'MUTUAL_FUND'),
            amount,
            sourceName: tx.paymentSourceName || tx.sourceAccountName || 'Account',
            unitsPurchased: tx.investmentDetails?.unitsPurchased,
            purchaseNav: tx.investmentDetails?.purchaseNav,
            isSip: Boolean(tx.investmentDetails?.sipId),
            isTrackingOnly: trackingOnly,
          });
          pushTimeline({
            id: tx.id,
            dedupeKey: tx.linkedTransferId ? `tr:${tx.linkedTransferId}` : `cf:${tx.id}`,
            date: dateKey,
            sortKey: `${dateKey}T${tx.sourceTime || tx.createdAt?.slice(11, 19) || '12:00:00'}`,
            kind: 'investment',
            title: tx.investmentDetails?.investmentName || tx.description || 'Investment Contribution',
            subtitle: 'Capital allocation (excluded from expenses)',
            amount,
            direction: 'neutral',
            accountLabel: `${tx.paymentSourceName || 'Account'} → ${tx.destinationName || 'Portfolio'}`,
            categoryLabel: 'Investment',
            isTrackingOnly: trackingOnly,
            netWorthNeutral: true,
          });
        } else if (isSettle) {
          periodSettlementsOut += amount;
          countSettlements += 1;
          pushTimeline({
            id: tx.id,
            dedupeKey: tx.linkedTransferId ? `tr:${tx.linkedTransferId}` : `cf:${tx.id}`,
            date: dateKey,
            sortKey: `${dateKey}T${tx.sourceTime || tx.createdAt?.slice(11, 19) || '12:00:00'}`,
            kind: 'settlement',
            title: tx.description || 'Khatabook Settlement',
            subtitle: 'Balance-sheet settlement (NW-neutral)',
            amount,
            direction: 'neutral',
            accountLabel: `${tx.paymentSourceName || 'Account'} → ${tx.destinationName || 'Party'}`,
            categoryLabel: 'Settlement',
            isTrackingOnly: trackingOnly,
            netWorthNeutral: true,
          });
        } else {
          periodTransfers += amount;
          countTransfers += 1;
          getMonthBucket(monthKey).transfers += amount;
          pushTimeline({
            id: tx.id,
            dedupeKey: tx.linkedTransferId ? `tr:${tx.linkedTransferId}` : `cf:${tx.id}`,
            date: dateKey,
            sortKey: `${dateKey}T${tx.sourceTime || tx.createdAt?.slice(11, 19) || '12:00:00'}`,
            kind: 'transfer',
            title: tx.description || tx.notes || 'Internal Transfer',
            subtitle: 'Self transfer (balance-neutral)',
            amount,
            direction: 'neutral',
            accountLabel: `${tx.paymentSourceName || tx.sourceAccountName || 'Account'} → ${tx.destinationName || tx.sourceToAccountName || 'Account'}`,
            categoryLabel: 'Transfer',
            isTrackingOnly: trackingOnly,
            netWorthNeutral: true,
          });
        }
      }
    }
  }

  // Merge standalone Credit Card Payments not already mirrored in cashflowTransactions
  if (hasValidRange && reportingScope !== 'tracking') {
    for (const p of input.creditCardPayments || []) {
      const dateKey = normalizeDateKey(p.paymentDate || p.createdAt);
      if (!isInRange(dateKey, period.startDate, period.endDate)) continue;
      if (linkedPaymentIdsInCashflow.has(p.id)) continue;
      const amt = Math.max(0, Number(p.amount || 0));
      periodCardPayments += amt;
      countCardPayments += 1;
      getMonthBucket(dateKey.slice(0, 7)).cardPayments += amt;
      pushTimeline({
        id: p.id,
        dedupeKey: `ccpay:${p.id}`,
        date: dateKey,
        sortKey: `${dateKey}T${p.createdAt?.slice(11, 19) || '12:00:00'}`,
        kind: 'card_payment',
        title: `Card Payment · ${p.cardName || 'Credit Card'}`,
        subtitle: p.notes || 'Direct credit card repayment',
        amount: amt,
        direction: 'neutral',
        accountLabel: `${p.sourceAccountName || p.paymentMethod || 'Source'} → ${p.cardName || 'Card'}`,
        categoryLabel: 'Card Payment',
        isTrackingOnly: false,
        netWorthNeutral: true,
      });
    }

    // Merge standalone Internal Transfers not already mirrored in cashflowTransactions
    for (const tr of input.transfers || []) {
      const dateKey = normalizeDateKey(tr.timestamp);
      if (!isInRange(dateKey, period.startDate, period.endDate)) continue;
      if (linkedTransferIdsInCashflow.has(tr.id)) continue;
      const amt = Math.max(0, Number(tr.amount || 0));
      if (amt <= 0) continue;
      periodTransfers += amt;
      countTransfers += 1;
      getMonthBucket(dateKey.slice(0, 7)).transfers += amt;
      pushTimeline({
        id: tr.id,
        dedupeKey: `tr:${tr.id}`,
        date: dateKey,
        sortKey: `${dateKey}T${tr.timestamp?.slice(11, 19) || '12:00:00'}`,
        kind: 'transfer',
        title: tr.notes || 'Internal Account Transfer',
        subtitle: 'Self transfer (balance-neutral)',
        amount: amt,
        direction: 'neutral',
        accountLabel: `${tr.fromEntityName || tr.fromEntityType || 'Source'} → ${tr.toEntityName || tr.toEntityType || 'Target'}`,
        categoryLabel: 'Transfer',
        isTrackingOnly: false,
        netWorthNeutral: true,
      });
    }

    // Wallet cashback transactions not already counted from cashflow cashbackDetails
    let walletCashbackUnique = 0;
    for (const wtx of input.walletTransactions || []) {
      if (wtx.type !== 'cashback_earned') continue;
      const dateKey = normalizeDateKey(wtx.date || wtx.createdAt);
      if (!isInRange(dateKey, period.startDate, period.endDate)) continue;
      if (linkedCashbackTxIds.has(wtx.id)) continue;
      const amt = Math.max(0, Number(wtx.amount || 0));
      if (amt <= 0) continue;
      walletCashbackUnique += amt;
      cashbackEntries.push({
        id: wtx.id,
        date: dateKey,
        title: wtx.reason || String(wtx.source || 'Wallet Cashback'),
        amount: round2(amt),
        destination: 'Digital Wallet',
        source: 'wallet',
      });
      pushTimeline({
        id: wtx.id,
        dedupeKey: `cb:${wtx.id}`,
        date: dateKey,
        sortKey: `${dateKey}T${wtx.createdAt?.slice(11, 19) || '12:00:02'}`,
        kind: 'cashback',
        title: wtx.reason || 'Wallet Cashback Earned',
        subtitle: 'Direct wallet reward (tracked separately)',
        amount: round2(amt),
        direction: 'in',
        accountLabel: 'Digital Wallet',
        categoryLabel: 'Cashback',
        isTrackingOnly: false,
        netWorthNeutral: false,
      });
    }

    // IPO applications created in period (informational timeline entries)
    for (const ipo of input.ipoApplications || []) {
      const dateKey = normalizeDateKey(ipo.applicationDate || ipo.createdAt);
      if (!isInRange(dateKey, period.startDate, period.endDate)) continue;
      pushTimeline({
        id: ipo.id,
        dedupeKey: `ipo:${ipo.id}`,
        date: dateKey,
        sortKey: `${dateKey}T12:00:03`,
        kind: 'ipo',
        title: `IPO · ${ipo.companyName || ipo.name}`,
        subtitle: `Status: ${(ipo.ipoStatus || 'applied').toUpperCase()} · ASBA ${formatRupee(ipo.blockedAmount || ipo.applicationAmount || 0)}`,
        amount: round2(Number(ipo.blockedAmount || ipo.applicationAmount || 0)),
        direction: 'neutral',
        accountLabel: ipo.bankUsed || 'Linked Bank',
        categoryLabel: 'IPO / ASBA',
        isTrackingOnly: false,
        netWorthNeutral: true,
      });
    }

    // Persist unique wallet cashback
    (cashbackEntries as unknown as { __walletUnique?: number }).__walletUnique = walletCashbackUnique;
  }

  const walletCashbackUnique = round2(
    (cashbackEntries as unknown as { __walletUnique?: number }).__walletUnique || 0
  );

  // Finalize aggregates
  periodIncome = round2(periodIncome);
  periodGrossExpense = round2(periodGrossExpense);
  periodRefunds = round2(periodRefunds);
  const periodNetExpense = round2(Math.max(0, periodGrossExpense - periodRefunds));
  const periodCashbackCombined = round2(periodCashbackTx + walletCashbackUnique);
  const periodSurplus = round2(periodIncome - periodNetExpense);
  periodInvestments = round2(periodInvestments);
  periodCardPayments = round2(periodCardPayments);
  periodTransfers = round2(periodTransfers);
  const netExternalCashMovement = round2(periodIncome - periodNetExpense - periodInvestments);

  const prevNetExpense = round2(Math.max(0, prevGrossExpense - prevRefunds));
  const prevSurplus = round2(prevIncome - prevNetExpense);

  // Monthly buckets sorted ascending
  const monthlyBuckets = Array.from(monthlyMap.values())
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
    .map((b) => ({
      ...b,
      income: round2(b.income),
      grossExpense: round2(b.grossExpense),
      refunds: round2(b.refunds),
      netExpense: round2(Math.max(0, b.grossExpense - b.refunds)),
      cashback: round2(b.cashback),
      investments: round2(b.investments),
      cardPayments: round2(b.cardPayments),
      transfers: round2(b.transfers),
      operatingSurplus: round2(b.income - Math.max(0, b.grossExpense - b.refunds)),
    }));

  // Build category drill-down trees
  const finalizeCategories = (map: typeof expenseCatMap, totalNetRef: number): CategoryDrillNode[] => {
    return Array.from(map.entries())
      .map(([catId, c]) => {
        const net = round2(Math.max(0, c.gross - c.refund));
        const subs = Array.from(c.subs.entries())
          .map(([subId, s]) => {
            const subNet = round2(Math.max(0, s.gross - s.refund));
            return {
              subcategoryId: subId,
              subcategoryName: s.name,
              grossAmount: round2(s.gross),
              refundAmount: round2(s.refund),
              netAmount: subNet,
              transactionCount: s.count,
              shareOfCategoryPct: net > 0 ? round2((subNet / net) * 100) : 0,
            };
          })
          .sort((a, b) => b.netAmount - a.netAmount);
        return {
          categoryId: catId,
          categoryName: c.name,
          grossAmount: round2(c.gross),
          refundAmount: round2(c.refund),
          netAmount: net,
          transactionCount: c.count,
          sharePct: totalNetRef > 0 ? round2((net / totalNetRef) * 100) : 0,
          subcategories: subs,
        };
      })
      .sort((a, b) => b.netAmount - a.netAmount);
  };

  const incomeCategories = finalizeCategories(incomeCatMap, periodIncome);
  const expenseCategories = finalizeCategories(expenseCatMap, periodNetExpense);

  // Expected scheduled income (STRICTLY separate from actual income)
  const expectedScheduledIncome = round2(
    (input.recurringCommitments || [])
      .filter((r) => r.status === 'ACTIVE' && r.type === 'INCOME')
      .reduce((s, r) => s + Math.max(0, Number(r.amount || 0)), 0)
  );

  // Active SIP monthly total
  const activeSips = (input.sips || []).filter((s) => s.status === 'active');
  const activeSipMonthlyTotal = round2(
    activeSips.reduce((s, sip) => {
      const amt = Math.max(0, Number(sip.amount || 0));
      const freq = (sip.frequency || 'monthly').toLowerCase();
      if (freq === 'quarterly') return s + amt / 3;
      if (freq === 'yearly' || freq === 'annual') return s + amt / 12;
      if (freq === 'weekly') return s + amt * 4.33;
      return s + amt;
    }, 0)
  );

  // Shared credit limit pool breakdown (deduplicated)
  const creditGroupSummaries = (input.creditLimitGroups || [])
    .filter((g) => (g.status || 'active').toString().toLowerCase() === 'active')
    .map((g) => {
      const groupCards = activeCards.filter(
        (c) => c.creditLimitGroupId === g.id || c.sharedLimitGroupId === g.id || (g.cardIds && g.cardIds.includes(c.id))
      );
      const sharedLimit = round2(Number(g.totalLimit ?? g.sharedLimit ?? 0));
      const combinedOutstanding = round2(
        groupCards.reduce(
          (sum, c) =>
            sum + Math.max(0, Number(c.outstanding !== undefined ? c.outstanding : c.outstandingBalance || 0)),
          0
        )
      );
      return {
        groupId: g.id,
        groupName: g.name,
        issuer: g.issuer || g.bankName || '',
        cardCount: groupCards.length,
        sharedLimit,
        combinedOutstanding,
        utilizationPct: sharedLimit > 0 ? round2((combinedOutstanding / sharedLimit) * 100) : 0,
      };
    });

  // Person-wise Khatabook breakdown (NO auto-offset between receivables and payables!)
  const personMap = new Map<string, { receivable: number; payable: number; entryCount: number; overdueCount: number }>();
  for (const e of input.khatabookEntries || []) {
    if (e.archivedAt || String(e.status || '').toUpperCase() === 'ARCHIVED') continue;
    const rem = Math.max(0, Number(e.remainingAmount ?? e.amount ?? 0));
    if (rem <= 0) continue;
    const name = (e.personName || 'Unknown').trim() || 'Unknown';
    const cur = personMap.get(name) || { receivable: 0, payable: 0, entryCount: 0, overdueCount: 0 };
    const isPayable = String(e.entryType || e.type || '').toUpperCase() === 'PAYABLE';
    if (isPayable) cur.payable += rem;
    else cur.receivable += rem;
    cur.entryCount += 1;
    if (e.dueDate && normalizeDateKey(e.dueDate) < todayKey) cur.overdueCount += 1;
    personMap.set(name, cur);
  }
  const personBreakdown = Array.from(personMap.entries())
    .map(([personName, d]) => ({
      personName,
      receivable: round2(d.receivable),
      payable: round2(d.payable),
      entryCount: d.entryCount,
      overdueCount: d.overdueCount,
    }))
    .sort((a, b) => b.receivable + b.payable - (a.receivable + a.payable));

  // Ratios with honest null when denominator <= 0
  const savingsRatePct = periodIncome > 0 ? round2((periodSurplus / periodIncome) * 100) : null;
  const debtToAssetPct = totalAssets > 0 ? round2((totalLiabilities / totalAssets) * 100) : null;
  const liquidSharePct = totalAssets > 0 ? round2((liquidAssets / totalAssets) * 100) : null;
  const investedSharePct = totalAssets > 0 ? round2((investmentAllocation.totalValue / totalAssets) * 100) : null;
  const unrealizedPnlPct =
    investmentAllocation.totalInvested > 0
      ? round2((investmentAllocation.totalProfitLoss / investmentAllocation.totalInvested) * 100)
      : null;

  const activeMonths = Math.max(1, monthlyBuckets.length);
  const effectiveDays = Math.max(1, period.dayCount || activeMonths * 30);

  // Deterministic Local Financial Insight Summaries (ZERO AI calls!)
  const insights: FinancialInsightItem[] = [];
  if (periodIncome > 0 && savingsRatePct !== null) {
    insights.push({
      id: 'insight-savings-rate',
      tone: savingsRatePct >= 25 ? 'positive' : savingsRatePct >= 0 ? 'info' : 'negative',
      title: `Savings Rate ${formatSignedPercentage(savingsRatePct, { showPlus: false, decimals: 1 })}`,
      summary:
        periodSurplus >= 0
          ? `Retained ${formatRupee(periodSurplus)} of ${formatRupee(periodIncome)} actual income after ${formatRupee(periodNetExpense)} net spending.`
          : `Net spending exceeded actual income by ${formatRupee(Math.abs(periodSurplus))} during ${period.label}.`,
      sectionId: 'cashflow',
    });
  }
  if (expenseCategories.length > 0 && periodNetExpense > 0) {
    const top = expenseCategories[0];
    insights.push({
      id: 'insight-top-expense',
      tone: top.sharePct >= 45 ? 'warning' : 'info',
      title: `Top Spend: ${top.categoryName}`,
      summary: `${formatRupee(top.netAmount)} (${top.sharePct.toFixed(1)}% of net period spending across ${top.transactionCount} entries).`,
      sectionId: 'spending',
    });
  }
  if (creditPosition.totalCreditLimit > 0) {
    const util = creditPosition.totalUtilization;
    insights.push({
      id: 'insight-credit-util',
      tone: util >= 50 ? 'negative' : util >= 30 ? 'warning' : 'positive',
      title: `Credit Utilization ${util.toFixed(1)}%`,
      summary: `${formatRupee(creditPosition.totalOutstanding)} utilized of ${formatRupee(creditPosition.totalCreditLimit)} deduplicated limit.`,
      sectionId: 'credit',
    });
  }
  if (ipoBlockedFunds > 0) {
    insights.push({
      id: 'insight-asba',
      tone: asbaReconciled ? 'info' : 'warning',
      title: `ASBA Blocked ${formatRupee(ipoBlockedFunds)}`,
      summary: asbaReconciled
        ? 'Reconciled inside bank assets without double-counting or lowering net worth.'
        : 'Review ASBA blocked capital reconciliation in Wealth Intelligence.',
      sectionId: 'wealth',
    });
  }
  if (periodCardPayments > 0 || periodTransfers > 0) {
    insights.push({
      id: 'insight-neutral-excluded',
      tone: 'info',
      title: 'Balance-Neutral Movements Excluded',
      summary: `${formatRupee(periodCardPayments)} card payments & ${formatRupee(periodTransfers)} transfers kept out of spending totals.`,
      sectionId: 'cashflow',
    });
  }
  if (khatabookSummary.totalReceivables > 0) {
    insights.push({
      id: 'insight-receivables',
      tone: 'info',
      title: `${formatRupee(khatabookSummary.totalReceivables)} Pending Receivables`,
      summary: `Tracked separately from spendable cash; ${formatRupee(khatabookSummary.totalPayables)} payable dues shown without auto-offset.`,
      sectionId: 'relationships',
    });
  }

  // Sort timeline newest-first
  timeline.sort((a, b) => b.sortKey.localeCompare(a.sortKey));
  topIncomeEntries.sort((a, b) => b.amount - a.amount);
  contributionHistory.sort((a, b) => b.date.localeCompare(a.date));
  splitItems.sort((a, b) => b.date.localeCompare(a.date));
  refundEntries.sort((a, b) => b.date.localeCompare(a.date));
  cashbackEntries.sort((a, b) => b.date.localeCompare(a.date));

  return {
    period,
    reportingScope,
    scopeCounts: {
      all: scopeAll,
      linked: scopeLinked,
      tracking: scopeTracking,
    },
    insights: insights.slice(0, 6),
    overview: {
      netWorth,
      totalAssets,
      totalLiabilities,
      liquidAssets,
      investmentsValue: investmentAllocation.totalValue,
      periodIncome,
      periodGrossExpense,
      periodNetExpense,
      periodRefunds,
      periodCashback: periodCashbackCombined,
      periodSurplus,
      periodInvestments,
      periodCardPayments,
      periodTransfers,
      savingsRatePct,
      debtToAssetPct,
      netWorthDeltaVsPrev: periodNetWorthChange,
      netWorthDeltaPctVsPrev: periodNetWorthChangePct,
      incomeDeltaPctVsPrev: calculateSafeGrowthPct(periodIncome, prevIncome),
      expenseDeltaPctVsPrev: calculateSafeGrowthPct(periodNetExpense, prevNetExpense),
      surplusDeltaVsPrev: prevIncome > 0 || prevNetExpense > 0 ? round2(periodSurplus - prevSurplus) : null,
      prevIncome: round2(prevIncome),
      prevNetExpense,
      prevSurplus,
    },
    netWorthSection: {
      currentNetWorth: netWorth,
      totalAssets,
      totalLiabilities,
      extremes,
      historyRows: [...historyAsc].reverse(),
      startNetWorth,
      periodNetWorthChange,
      periodNetWorthChangePct,
      cagrPct,
    },
    incomeSection: {
      totalActualIncome: periodIncome,
      previousPeriodIncome: round2(prevIncome),
      growthPct: calculateSafeGrowthPct(periodIncome, prevIncome),
      monthlyAverageIncome: round2(periodIncome / activeMonths),
      expectedScheduledIncome,
      transactionCount: countIncome,
      categories: incomeCategories,
      topEntries: topIncomeEntries.slice(0, 12),
    },
    spendingSection: {
      grossExpense: periodGrossExpense,
      linkedRefunds: periodRefunds,
      netExpense: periodNetExpense,
      cashbackEarned: periodCashbackCombined,
      previousNetExpense: prevNetExpense,
      growthPct: calculateSafeGrowthPct(periodNetExpense, prevNetExpense),
      dailyAverageSpend: round2(periodNetExpense / effectiveDays),
      transactionCount: countExpense,
      categories: expenseCategories,
      monthlyTrend: monthlyBuckets,
    },
    cashflowSection: {
      consumptionIncome: periodIncome,
      consumptionNetExpense: periodNetExpense,
      operatingSurplus: periodSurplus,
      internalTransfers: periodTransfers,
      creditCardRepayments: periodCardPayments,
      investmentContributions: periodInvestments,
      relationshipSettlementsIn: round2(periodSettlementsIn),
      relationshipSettlementsOut: round2(periodSettlementsOut),
      refundsIn: periodRefunds,
      cashbackIn: periodCashbackCombined,
      netExternalCashMovement,
      monthlyBuckets,
      counts: {
        income: countIncome,
        expense: countExpense,
        transfers: countTransfers,
        cardPayments: countCardPayments,
        investments: countInvestments,
        settlements: countSettlements,
      },
    },
    wealthSection: {
      totalAssets,
      totalLiabilities,
      netWorth,
      bankAvailableBalance,
      ipoBlockedFunds,
      bankTotalIncludingAsba: round2(bankAvailableBalance + ipoBlockedFunds),
      fixedDepositsTotal,
      cashVaultTotal,
      walletTotal,
      creditCardOverpaymentCredits,
      investmentsTotal: investmentAllocation.totalValue,
      receivablesTotal: khatabookSummary.totalReceivables,
      creditCardDues,
      payablesTotal: khatabookSummary.totalPayables,
      overdraftsTotal,
      liquidSharePct,
      investedSharePct,
      asbaRows,
      asbaReconciled,
      asbaReconciliationDiff,
    },
    investmentSection: {
      totalInvested: investmentAllocation.totalInvested,
      currentValue: investmentAllocation.totalValue,
      unrealizedPnl: investmentAllocation.totalProfitLoss,
      unrealizedPnlPct,
      activeHoldingsCount: activeInvestmentsList.length,
      allocation: investmentAllocation,
      activeSipMonthlyTotal,
      activeSipCount: activeSips.length,
      periodContributionsTotal: periodInvestments,
      contributionHistory,
    },
    creditSection: {
      position: creditPosition,
      groupSummaries: creditGroupSummaries,
      activeCardsCount: activeCards.length,
      periodCreditSpends: round2(periodCreditSpends),
      periodCardRepayments: periodCardPayments,
      periodCardRefunds: round2(periodCardRefunds),
      historicalUtilizationNote:
        'Historical utilization trend lines require archived statement-cycle snapshots and are never synthesized from current card limits.',
    },
    relationshipsSection: {
      summary: khatabookSummary,
      netPositionInformationalOnly: round2(khatabookSummary.totalReceivables - khatabookSummary.totalPayables),
      periodSettlementsReceived: round2(periodSettlementsIn),
      periodSettlementsPaid: round2(periodSettlementsOut),
      personBreakdown,
    },
    smartSplitSection: {
      splitCount: splitItems.length,
      totalBillPaidUpfront: round2(splitItems.reduce((s, x) => s + x.totalBillPaid, 0)),
      totalPersonalShare: round2(splitItems.reduce((s, x) => s + x.myShare, 0)),
      totalRecoverableAllocated: round2(splitItems.reduce((s, x) => s + x.recoverableAmount, 0)),
      totalRecoverableSettled: round2(splitItems.reduce((s, x) => s + x.settledRecoverable, 0)),
      totalRecoverablePending: round2(splitItems.reduce((s, x) => s + x.pendingRecoverable, 0)),
      items: splitItems,
    },
    adjustmentsSection: {
      grossExpenseBeforeAdjustments: periodGrossExpense,
      totalRefunds: periodRefunds,
      totalCashbackFromTransactions: round2(periodCashbackTx),
      totalCashbackFromWalletsUnique: walletCashbackUnique,
      totalCashbackCombined: periodCashbackCombined,
      netEffectiveSpending: periodNetExpense,
      refundEntries,
      cashbackEntries,
    },
    timeline,
  };
}

// ---------------------------------------------------------------------------
// 5. Formula-Injection-Safe & Privacy-Mode-Safe CSV Export
// ---------------------------------------------------------------------------

export function sanitizeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  let str = String(value);
  // Neutralize spreadsheet formula execution vectors (CWE-1236)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportIntelligenceSummaryCsv(
  data: ComprehensiveFinancialIntelligence,
  options?: { respectPrivacyMode?: boolean }
): string {
  const respectPrivacy = options?.respectPrivacyMode !== false;
  const masked = respectPrivacy && getGlobalDisplayPreferences().privacyMode;
  const amt = (v: number | null | undefined): string => {
    if (masked) return PRIVACY_MASK;
    if (v === null || v === undefined || !Number.isFinite(v)) return 'N/A';
    return String(round2(v));
  };
  const signed = (v: number | null | undefined): string => {
    if (masked) return PRIVACY_MASK;
    if (v === null || v === undefined || !Number.isFinite(v)) return 'N/A';
    return formatSignedRupee(v, { exact: true, maskIfPrivate: false });
  };

  const rows: Array<Array<string | number>> = [
    ['Section', 'Metric', 'Value', 'Notes'],
    ['Overview', 'Reporting Period', data.period.label, `Scope: ${data.reportingScope}`],
    ['Overview', 'Live Net Worth', amt(data.overview.netWorth), 'Authoritative assets minus liabilities'],
    ['Overview', 'Total Assets', amt(data.overview.totalAssets), 'Includes ASBA blocked capital once'],
    ['Overview', 'Total Liabilities', amt(data.overview.totalLiabilities), 'Cards, payables, overdrafts'],
    ['Overview', 'Period Actual Income', amt(data.overview.periodIncome), 'Excludes expected scheduled income & settlements'],
    ['Overview', 'Period Gross Expense', amt(data.overview.periodGrossExpense), 'Personal share before refunds'],
    ['Overview', 'Period Refunds', amt(data.overview.periodRefunds), 'Reduces net spending'],
    ['Overview', 'Period Net Expense', amt(data.overview.periodNetExpense), 'Gross expense minus refunds'],
    ['Overview', 'Period Cashback', amt(data.overview.periodCashback), 'Tracked separately from income'],
    ['Overview', 'Operating Surplus', signed(data.overview.periodSurplus), 'Actual income minus net expense'],
    ['Cashflow', 'Internal Transfers', amt(data.cashflowSection.internalTransfers), 'Balance-neutral'],
    ['Cashflow', 'Credit Card Repayments', amt(data.cashflowSection.creditCardRepayments), 'Liability settlement'],
    ['Cashflow', 'Investment Contributions', amt(data.cashflowSection.investmentContributions), 'Capital allocation'],
    ['Cashflow', 'Net External Cash Movement', signed(data.cashflowSection.netExternalCashMovement), 'Income - Net Expense - Investments'],
    ['Wealth', 'Bank Available Balance', amt(data.wealthSection.bankAvailableBalance), 'Spendable liquid balance'],
    ['Wealth', 'ASBA Blocked Capital', amt(data.wealthSection.ipoBlockedFunds), data.wealthSection.asbaReconciled ? 'Reconciled' : 'Check reconciliation'],
    ['Investments', 'Total Invested', amt(data.investmentSection.totalInvested), `${data.investmentSection.activeHoldingsCount} active holdings`],
    ['Investments', 'Current Portfolio Value', amt(data.investmentSection.currentValue), 'Live/cached valuations'],
    ['Credit', 'Total Effective Credit Limit', amt(data.creditSection.position.totalCreditLimit), 'Deduplicated shared limit pools'],
    ['Credit', 'Total Credit Outstanding', amt(data.creditSection.position.totalOutstanding), `${data.creditSection.position.totalUtilization.toFixed(1)}% utilization`],
    ['Dues', 'Pending Receivables', amt(data.relationshipsSection.summary.totalReceivables), 'Not spendable cash'],
    ['Dues', 'Pending Payables', amt(data.relationshipsSection.summary.totalPayables), 'No auto-offset applied'],
    ['Smart Split', 'Total Bill Paid Upfront', amt(data.smartSplitSection.totalBillPaidUpfront), `${data.smartSplitSection.splitCount} split transactions`],
    ['Smart Split', 'Personal Expense Share', amt(data.smartSplitSection.totalPersonalShare), 'Counted in spending'],
    ['Smart Split', 'Recoverable Pending', amt(data.smartSplitSection.totalRecoverablePending), 'Allocated to friends/participants'],
  ];

  // Append top spending categories
  for (const cat of data.spendingSection.categories) {
    rows.push(['Spending Category', cat.categoryName, amt(cat.netAmount), `${cat.transactionCount} tx (${cat.sharePct.toFixed(1)}%)`]);
  }

  return rows.map((r) => r.map((cell) => sanitizeCsvCell(cell)).join(',')).join('\n');
}
