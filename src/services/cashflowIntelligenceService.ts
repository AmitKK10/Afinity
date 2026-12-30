/**
 * Afinity CF 02 — Cashflow Graphical Intelligence & Aggregation Engine
 *
 * Strictly read-only, deterministic calculations over existing CashflowTransaction records.
 * Zero mutations, zero DB migrations, zero fabricated interpolation or predictions.
 */

import type { CashflowTransaction } from '../types';
import { formatRupee, PRIVACY_MASK } from '../utils/formatters';

export type AnalyticsDisplayMode = 'overview' | 'comparison' | 'explorer' | 'statement';

export type IntelligencePeriodPreset =
  | 'today'
  | 'this_week'
  | 'this_month'
  | 'previous_month'
  | 'last_3_months'
  | 'last_6_months'
  | 'calendar_year'
  | 'indian_fy'
  | 'all_time'
  | 'custom';

export type ComparisonMode =
  | 'previous_month'
  | 'same_month_last_year'
  | 'historical_avg'
  | 'custom_month';

export type AnnualYearMode = 'calendar' | 'indian_fy';

export type AnalyticsSectionId =
  | 'summary'
  | 'insights'
  | 'income_expense_chart'
  | 'net_trend_chart'
  | 'category_donut'
  | 'income_distribution'
  | 'category_comparison'
  | 'daily_dashboard'
  | 'heatmap'
  | 'account_wise'
  | 'monthly_comparison'
  | 'annual_overview'
  | 'budget_vs_actual'
  | 'audit_trail';

export type DashboardPresetId =
  | 'essential_overview'
  | 'detailed_analysis'
  | 'visual_dashboard'
  | 'compact_statement';

export interface Cf02AnalyticsPreferences {
  displayMode: AnalyticsDisplayMode;
  periodPreset: IntelligencePeriodPreset;
  density: 'compact' | 'detailed';
  trendChartType: 'area' | 'line';
  incomeExpenseRange: '3m' | '6m' | '12m' | 'all' | 'custom';
  annualMode: AnnualYearMode;
  heatmapScope: 'month' | 'year';
  sectionOrder: AnalyticsSectionId[];
  hiddenSections: AnalyticsSectionId[];
  collapsedSections: AnalyticsSectionId[];
  activePreset: DashboardPresetId | 'custom';
}

export const CF02_PREFS_STORAGE_KEY = 'afinity_cf02_analytics_prefs';

export const ALL_ANALYTICS_SECTIONS: ReadonlyArray<{
  id: AnalyticsSectionId;
  label: string;
  description: string;
}> = [
  { id: 'summary', label: 'Financial Summary', description: 'Core income, spending, savings rate & averages' },
  { id: 'insights', label: 'Factual Insights', description: 'Concise observations calculated from records' },
  { id: 'income_expense_chart', label: 'Monthly Income & Expense', description: 'Grouped bar chart across months' },
  { id: 'net_trend_chart', label: 'Net Cashflow Trend', description: 'Monthly surplus/deficit with zero line' },
  { id: 'category_donut', label: 'Expense Category Donut', description: 'Interactive category & subcategory breakdown' },
  { id: 'income_distribution', label: 'Income Distribution', description: 'Breakdown by configured income categories' },
  { id: 'category_comparison', label: 'Category Comparison', description: 'Current vs prior period horizontal bars' },
  { id: 'daily_dashboard', label: 'Daily Spending & Table', description: 'Daily trends, peak/lowest, active vs calendar avg' },
  { id: 'heatmap', label: 'Spending Calendar Heatmap', description: 'Daily spending intensity with accessible table' },
  { id: 'account_wise', label: 'Account-Wise Cashflow', description: 'Income, expenses & origin status per account' },
  { id: 'monthly_comparison', label: 'Monthly Comparison', description: 'MoM, YoY, historical avg & MTD elapsed-days' },
  { id: 'annual_overview', label: 'Annual Overview', description: 'Calendar year or Indian FY (Apr–Mar) analysis' },
  { id: 'budget_vs_actual', label: 'Budget vs. Actual', description: 'Read-only category limit tracking' },
  { id: 'audit_trail', label: 'Transaction Audit Trail', description: 'Paginated date-grouped ledger audit log' },
];

export const DEFAULT_SECTION_ORDER: AnalyticsSectionId[] = ALL_ANALYTICS_SECTIONS.map((s) => s.id);

export const DEFAULT_CF02_PREFS: Cf02AnalyticsPreferences = {
  displayMode: 'overview',
  periodPreset: 'this_month',
  density: 'detailed',
  trendChartType: 'area',
  incomeExpenseRange: '6m',
  annualMode: 'indian_fy',
  heatmapScope: 'month',
  sectionOrder: [...DEFAULT_SECTION_ORDER],
  hiddenSections: [],
  collapsedSections: [],
  activePreset: 'detailed_analysis',
};

export const DASHBOARD_PRESETS: ReadonlyArray<{
  id: DashboardPresetId;
  label: string;
  description: string;
  patch: Partial<Cf02AnalyticsPreferences>;
}> = [
  {
    id: 'essential_overview',
    label: 'Essential Overview',
    description: 'Clean summary, insights, monthly bars & category donut',
    patch: {
      density: 'compact',
      trendChartType: 'line',
      hiddenSections: ['category_comparison', 'heatmap', 'annual_overview', 'income_distribution', 'audit_trail'],
      collapsedSections: ['budget_vs_actual'],
      activePreset: 'essential_overview',
    },
  },
  {
    id: 'detailed_analysis',
    label: 'Detailed Financial Analysis',
    description: 'All charts, comparisons, heatmaps & audit trail visible',
    patch: {
      density: 'detailed',
      trendChartType: 'area',
      hiddenSections: [],
      collapsedSections: [],
      activePreset: 'detailed_analysis',
    },
  },
  {
    id: 'visual_dashboard',
    label: 'Visual Dashboard',
    description: 'Prioritize charts, donuts, heatmaps & category bars',
    patch: {
      density: 'detailed',
      trendChartType: 'area',
      sectionOrder: [
        'income_expense_chart',
        'category_donut',
        'net_trend_chart',
        'heatmap',
        'category_comparison',
        'income_distribution',
        'summary',
        'insights',
        'daily_dashboard',
        'account_wise',
        'monthly_comparison',
        'annual_overview',
        'budget_vs_actual',
        'audit_trail',
      ],
      hiddenSections: ['audit_trail'],
      collapsedSections: [],
      activePreset: 'visual_dashboard',
    },
  },
  {
    id: 'compact_statement',
    label: 'Compact Financial Statement',
    description: 'Dense tabular summary, comparison, accounts & audit trail',
    patch: {
      density: 'compact',
      trendChartType: 'line',
      hiddenSections: ['heatmap', 'income_expense_chart', 'net_trend_chart', 'category_donut'],
      collapsedSections: [],
      activePreset: 'compact_statement',
    },
  },
];

export const MONTH_NAMES_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

export const MONTH_NAMES_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

/** Stable semantic category palette across periods (CSS vars for theme adaptability + PDF fallback hex). */
export const STABLE_CATEGORY_COLORS: ReadonlyArray<string> = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
  '#b48349',
  '#4e8a7d',
  '#7d6c99',
  '#9c5b63',
];

export function getStableCategoryColor(categoryName: string): string {
  const key = (categoryName || 'uncategorized').trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return STABLE_CATEGORY_COLORS[hash % STABLE_CATEGORY_COLORS.length];
}

// ==========================================
// LOCAL DATE UTILITIES (Zero UTC shift bugs)
// ==========================================

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toLocalIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseLocalIsoDate(iso: string): Date {
  const [y, m, d] = (iso || '').split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

export function getMonthKey(dateStr: string): string {
  return (dateStr || '').slice(0, 7);
}

export function getMonthBounds(monthKey: string): { startDate: string; endDate: string; daysInMonth: number; label: string; shortLabel: string } {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr) || new Date().getFullYear();
  const m = Number(mStr) || 1;
  const daysInMonth = new Date(y, m, 0).getDate();
  return {
    startDate: `${y}-${pad2(m)}-01`,
    endDate: `${y}-${pad2(m)}-${pad2(daysInMonth)}`,
    daysInMonth,
    label: `${MONTH_NAMES_FULL[m - 1] || 'Month'} ${y}`,
    shortLabel: `${MONTH_NAMES_SHORT[m - 1] || 'M'} ${y}`,
  };
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1 + deltaMonths, 1);
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}`;
}

export function getCalendarDaysBetween(startDate: string, endDate: string): number {
  const s = parseLocalIsoDate(startDate);
  const e = parseLocalIsoDate(endDate);
  const diff = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, diff + 1);
}

export function getIndianFinancialYearStartYear(date: Date): number {
  return date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1;
}

export function formatIndianFyLabel(startYear: number): string {
  return `FY ${startYear}-${String(startYear + 1).slice(-2)}`;
}

export interface ResolvedPeriodRange {
  preset: IntelligencePeriodPreset;
  startDate: string;
  endDate: string;
  label: string;
  isIncompleteMonth: boolean;
  elapsedDays: number;
  calendarDays: number;
}

export function resolveIntelligencePeriod(
  preset: IntelligencePeriodPreset,
  anchorDate: Date = new Date(),
  customStart = '',
  customEnd = '',
  refNow: Date = new Date()
): ResolvedPeriodRange {
  const ay = anchorDate.getFullYear();
  const am = anchorDate.getMonth();
  const todayIso = toLocalIsoDate(refNow);
  const currentMonthKey = `${refNow.getFullYear()}-${pad2(refNow.getMonth() + 1)}`;

  if (preset === 'today') {
    return {
      preset,
      startDate: todayIso,
      endDate: todayIso,
      label: `Today (${refNow.getDate()} ${MONTH_NAMES_SHORT[refNow.getMonth()]} ${refNow.getFullYear()})`,
      isIncompleteMonth: false,
      elapsedDays: 1,
      calendarDays: 1,
    };
  }

  if (preset === 'this_week') {
    const dayOfWeek = refNow.getDay(); // 0 = Sun
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const start = new Date(refNow.getFullYear(), refNow.getMonth(), refNow.getDate() + mondayOffset);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    const startDate = toLocalIsoDate(start);
    const endDate = toLocalIsoDate(end);
    return {
      preset,
      startDate,
      endDate,
      label: `This Week (${start.getDate()} ${MONTH_NAMES_SHORT[start.getMonth()]} – ${end.getDate()} ${MONTH_NAMES_SHORT[end.getMonth()]})`,
      isIncompleteMonth: false,
      elapsedDays: getCalendarDaysBetween(startDate, todayIso < endDate ? todayIso : endDate),
      calendarDays: 7,
    };
  }

  if (preset === 'previous_month') {
    const pm = shiftMonthKey(`${ay}-${pad2(am + 1)}`, -1);
    const bounds = getMonthBounds(pm);
    return {
      preset,
      startDate: bounds.startDate,
      endDate: bounds.endDate,
      label: `${bounds.label} (Previous Month)`,
      isIncompleteMonth: false,
      elapsedDays: bounds.daysInMonth,
      calendarDays: bounds.daysInMonth,
    };
  }

  if (preset === 'last_3_months' || preset === 'last_6_months') {
    const monthsBack = preset === 'last_3_months' ? 2 : 5;
    const startKey = shiftMonthKey(`${ay}-${pad2(am + 1)}`, -monthsBack);
    const endKey = `${ay}-${pad2(am + 1)}`;
    const sBounds = getMonthBounds(startKey);
    const eBounds = getMonthBounds(endKey);
    const cDays = getCalendarDaysBetween(sBounds.startDate, eBounds.endDate);
    const isInc = endKey === currentMonthKey && refNow.getDate() < eBounds.daysInMonth;
    return {
      preset,
      startDate: sBounds.startDate,
      endDate: eBounds.endDate,
      label: `${sBounds.shortLabel} – ${eBounds.shortLabel}`,
      isIncompleteMonth: isInc,
      elapsedDays: isInc ? getCalendarDaysBetween(sBounds.startDate, todayIso) : cDays,
      calendarDays: cDays,
    };
  }

  if (preset === 'calendar_year') {
    const startDate = `${ay}-01-01`;
    const endDate = `${ay}-12-31`;
    const cDays = getCalendarDaysBetween(startDate, endDate);
    const isInc = ay === refNow.getFullYear() && todayIso < endDate;
    return {
      preset,
      startDate,
      endDate,
      label: `Calendar Year ${ay}`,
      isIncompleteMonth: isInc,
      elapsedDays: isInc ? getCalendarDaysBetween(startDate, todayIso) : cDays,
      calendarDays: cDays,
    };
  }

  if (preset === 'indian_fy') {
    const fyStart = getIndianFinancialYearStartYear(anchorDate);
    const startDate = `${fyStart}-04-01`;
    const endDate = `${fyStart + 1}-03-31`;
    const cDays = getCalendarDaysBetween(startDate, endDate);
    const isInc = todayIso >= startDate && todayIso < endDate;
    return {
      preset,
      startDate,
      endDate,
      label: `${formatIndianFyLabel(fyStart)} (Apr ${fyStart} – Mar ${fyStart + 1})`,
      isIncompleteMonth: isInc,
      elapsedDays: isInc ? getCalendarDaysBetween(startDate, todayIso) : cDays,
      calendarDays: cDays,
    };
  }

  if (preset === 'all_time') {
    return {
      preset,
      startDate: '1970-01-01',
      endDate: '2099-12-31',
      label: 'All Recorded History',
      isIncompleteMonth: false,
      elapsedDays: 1,
      calendarDays: 1,
    };
  }

  if (preset === 'custom' && (customStart || customEnd)) {
    const s = customStart || '1970-01-01';
    const e = customEnd || '2099-12-31';
    const safeStart = s <= e ? s : e;
    const safeEnd = s <= e ? e : s;
    const cDays =
      safeStart !== '1970-01-01' && safeEnd !== '2099-12-31'
        ? getCalendarDaysBetween(safeStart, safeEnd)
        : 1;
    return {
      preset: 'custom',
      startDate: safeStart,
      endDate: safeEnd,
      label: `${safeStart} to ${safeEnd}`,
      isIncompleteMonth: false,
      elapsedDays: cDays,
      calendarDays: cDays,
    };
  }

  // Default: this_month (anchorDate's month)
  const key = `${ay}-${pad2(am + 1)}`;
  const bounds = getMonthBounds(key);
  const isInc = key === currentMonthKey && refNow.getDate() < bounds.daysInMonth;
  return {
    preset: 'this_month',
    startDate: bounds.startDate,
    endDate: bounds.endDate,
    label: `${bounds.label}${isInc ? ' (Month-to-Date)' : ''}`,
    isIncompleteMonth: isInc,
    elapsedDays: isInc ? Math.max(1, refNow.getDate()) : bounds.daysInMonth,
    calendarDays: bounds.daysInMonth,
  };
}

export function filterTransactionsByDateRange(
  transactions: CashflowTransaction[],
  startDate: string,
  endDate: string
): CashflowTransaction[] {
  return transactions.filter((tx) => tx.date && tx.date >= startDate && tx.date <= endDate);
}

// ==========================================
// PREFERENCES PERSISTENCE (localStorage)
// ==========================================

const VALID_DISPLAY_MODES = new Set<AnalyticsDisplayMode>(['overview', 'comparison', 'explorer', 'statement']);
const VALID_SECTION_IDS = new Set<AnalyticsSectionId>(DEFAULT_SECTION_ORDER);

export function sanitizeCf02Prefs(raw: unknown): Cf02AnalyticsPreferences {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_CF02_PREFS, sectionOrder: [...DEFAULT_SECTION_ORDER], hiddenSections: [], collapsedSections: [] };
  const obj = raw as Partial<Cf02AnalyticsPreferences>;
  const displayMode = obj.displayMode && VALID_DISPLAY_MODES.has(obj.displayMode) ? obj.displayMode : 'overview';
  const density = obj.density === 'compact' ? 'compact' : 'detailed';
  const trendChartType = obj.trendChartType === 'line' ? 'line' : 'area';
  const annualMode = obj.annualMode === 'calendar' ? 'calendar' : 'indian_fy';
  const heatmapScope = obj.heatmapScope === 'year' ? 'year' : 'month';
  const incomeExpenseRange =
    obj.incomeExpenseRange && ['3m', '6m', '12m', 'all', 'custom'].includes(obj.incomeExpenseRange)
      ? obj.incomeExpenseRange
      : '6m';

  const seenOrder = new Set<AnalyticsSectionId>();
  const sectionOrder: AnalyticsSectionId[] = [];
  if (Array.isArray(obj.sectionOrder)) {
    for (const id of obj.sectionOrder) {
      if (VALID_SECTION_IDS.has(id) && !seenOrder.has(id)) {
        seenOrder.add(id);
        sectionOrder.push(id);
      }
    }
  }
  for (const id of DEFAULT_SECTION_ORDER) {
    if (!seenOrder.has(id)) sectionOrder.push(id);
  }

  const hiddenSections = Array.isArray(obj.hiddenSections)
    ? obj.hiddenSections.filter((id): id is AnalyticsSectionId => VALID_SECTION_IDS.has(id))
    : [];
  const collapsedSections = Array.isArray(obj.collapsedSections)
    ? obj.collapsedSections.filter((id): id is AnalyticsSectionId => VALID_SECTION_IDS.has(id))
    : [];

  return {
    displayMode,
    periodPreset: obj.periodPreset || 'this_month',
    density,
    trendChartType,
    incomeExpenseRange,
    annualMode,
    heatmapScope,
    sectionOrder,
    hiddenSections: Array.from(new Set(hiddenSections)),
    collapsedSections: Array.from(new Set(collapsedSections)),
    activePreset: obj.activePreset || 'detailed_analysis',
  };
}

export function loadCf02Prefs(): Cf02AnalyticsPreferences {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return sanitizeCf02Prefs(null);
    const raw = window.localStorage.getItem(CF02_PREFS_STORAGE_KEY);
    if (!raw) return sanitizeCf02Prefs(null);
    return sanitizeCf02Prefs(JSON.parse(raw));
  } catch {
    return sanitizeCf02Prefs(null);
  }
}

export function saveCf02Prefs(prefs: Cf02AnalyticsPreferences): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(CF02_PREFS_STORAGE_KEY, JSON.stringify(sanitizeCf02Prefs(prefs)));
  } catch {
    // ignore storage quota errors
  }
}

// ==========================================
// CORE FINANCIAL SUMMARY (Authoritative, Read-Only)
// ==========================================

export interface CashflowPeriodSummary {
  totalIncome: number;
  grossExpenses: number;
  totalRefunds: number;
  totalCashback: number;
  netSpending: number;
  netOperatingCashflow: number;
  savingsRate: number | null; // null if totalIncome <= 0
  transactionCount: number;
  incomeCount: number;
  expenseCount: number;
  transferCount: number;
  transferTotal: number;
  cardPaymentCount: number;
  cardPaymentTotal: number;
  investmentCount: number;
  investmentTotal: number;
  unresolvedCount: number;
  trackingOnlyCount: number;
  linkedAccountingCount: number;
  activeSpendDays: number;
  calendarDays: number;
  avgDailySpendingActive: number;
  avgDailySpendingCalendar: number;
  avgExpenseTransaction: number;
}

export function isUnresolvedClassification(tx: CashflowTransaction): boolean {
  const cat = (tx.categoryName || '').trim().toLowerCase();
  return !cat || cat === 'uncategorized' || cat === 'unresolved' || cat === 'unknown';
}

export function computeCashflowSummary(
  transactions: CashflowTransaction[],
  calendarDays = 30
): CashflowPeriodSummary {
  let totalIncome = 0;
  let grossExpenses = 0;
  let totalRefunds = 0;
  let totalCashback = 0;
  let incomeCount = 0;
  let expenseCount = 0;
  let transferCount = 0;
  let transferTotal = 0;
  let cardPaymentCount = 0;
  let cardPaymentTotal = 0;
  let investmentCount = 0;
  let investmentTotal = 0;
  let unresolvedCount = 0;
  let trackingOnlyCount = 0;
  let linkedAccountingCount = 0;
  const activeSpendDaySet = new Set<string>();

  for (const tx of transactions) {
    const amt = Number(tx.amount || 0);
    if (tx.balanceImpactMode === 'TRACKING_ONLY') trackingOnlyCount += 1;
    else linkedAccountingCount += 1;

    if ((tx.type === 'EXPENSE' || tx.type === 'INCOME') && isUnresolvedClassification(tx)) {
      unresolvedCount += 1;
    }

    if (tx.type === 'INCOME') {
      totalIncome += amt;
      incomeCount += 1;
    } else if (tx.type === 'EXPENSE') {
      grossExpenses += amt;
      expenseCount += 1;
      if (tx.date) activeSpendDaySet.add(tx.date);
      if (tx.refundDetails?.totalRefunded) {
        totalRefunds += Number(tx.refundDetails.totalRefunded);
      }
      if (tx.cashbackDetails?.enabled && tx.cashbackDetails.amount > 0) {
        totalCashback += Number(tx.cashbackDetails.amount);
      }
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

  const netSpending = Math.max(0, roundMoney(grossExpenses - totalRefunds - totalCashback));
  const netOperatingCashflow = roundMoney(totalIncome - grossExpenses);
  const savingsRate =
    totalIncome > 0 ? Math.round(((totalIncome - netSpending) / totalIncome) * 1000) / 10 : null;

  const safeCalDays = Math.max(1, calendarDays);
  const activeSpendDays = activeSpendDaySet.size;
  const avgDailySpendingActive =
    activeSpendDays > 0 ? roundMoney(grossExpenses / activeSpendDays) : 0;
  const avgDailySpendingCalendar = roundMoney(grossExpenses / safeCalDays);
  const avgExpenseTransaction =
    expenseCount > 0 ? roundMoney(grossExpenses / expenseCount) : 0;

  return {
    totalIncome: roundMoney(totalIncome),
    grossExpenses: roundMoney(grossExpenses),
    totalRefunds: roundMoney(totalRefunds),
    totalCashback: roundMoney(totalCashback),
    netSpending,
    netOperatingCashflow,
    savingsRate,
    transactionCount: transactions.length,
    incomeCount,
    expenseCount,
    transferCount,
    transferTotal: roundMoney(transferTotal),
    cardPaymentCount,
    cardPaymentTotal: roundMoney(cardPaymentTotal),
    investmentCount,
    investmentTotal: roundMoney(investmentTotal),
    unresolvedCount,
    trackingOnlyCount,
    linkedAccountingCount,
    activeSpendDays,
    calendarDays: safeCalDays,
    avgDailySpendingActive,
    avgDailySpendingCalendar,
    avgExpenseTransaction,
  };
}

export function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

// ==========================================
// MONTHLY SERIES (Zero fake interpolation)
// ==========================================

export interface MonthlyPoint {
  monthKey: string;
  label: string;
  shortLabel: string;
  income: number;
  expenses: number;
  refunds: number;
  cashback: number;
  netSpending: number;
  netCashflow: number;
  savingsRate: number | null;
  txCount: number;
  hasData: boolean;
  startDate: string;
  endDate: string;
}

export function getAvailableMonthKeys(transactions: CashflowTransaction[]): string[] {
  const keys = new Set<string>();
  for (const tx of transactions) {
    if (tx.date && tx.date.length >= 7) {
      keys.add(tx.date.slice(0, 7));
    }
  }
  return Array.from(keys).sort();
}

export function getAvailableYears(transactions: CashflowTransaction[], refYear = new Date().getFullYear()): number[] {
  const years = new Set<number>([refYear]);
  for (const tx of transactions) {
    const y = Number((tx.date || '').slice(0, 4));
    if (y >= 1970 && y <= 2100) years.add(y);
  }
  return Array.from(years).sort((a, b) => b - a);
}

export function computeMonthlySeries(
  transactions: CashflowTransaction[],
  monthKeys: string[]
): MonthlyPoint[] {
  const map = new Map<string, { income: number; expenses: number; refunds: number; cashback: number; count: number }>();
  for (const tx of transactions) {
    if (!tx.date || tx.date.length < 7) continue;
    const mk = tx.date.slice(0, 7);
    if (!map.has(mk)) map.set(mk, { income: 0, expenses: 0, refunds: 0, cashback: 0, count: 0 });
    const e = map.get(mk)!;
    e.count += 1;
    const amt = Number(tx.amount || 0);
    if (tx.type === 'INCOME') e.income += amt;
    else if (tx.type === 'EXPENSE') {
      e.expenses += amt;
      if (tx.refundDetails?.totalRefunded) e.refunds += Number(tx.refundDetails.totalRefunded);
      if (tx.cashbackDetails?.enabled && tx.cashbackDetails.amount > 0) e.cashback += Number(tx.cashbackDetails.amount);
    }
  }

  return monthKeys.map((mk) => {
    const bounds = getMonthBounds(mk);
    const data = map.get(mk);
    const hasData = Boolean(data && data.count > 0);
    const income = roundMoney(data?.income || 0);
    const expenses = roundMoney(data?.expenses || 0);
    const refunds = roundMoney(data?.refunds || 0);
    const cashback = roundMoney(data?.cashback || 0);
    const netSpending = Math.max(0, roundMoney(expenses - refunds - cashback));
    const netCashflow = roundMoney(income - expenses);
    const savingsRate = income > 0 ? Math.round(((income - netSpending) / income) * 1000) / 10 : null;
    return {
      monthKey: mk,
      label: bounds.label,
      shortLabel: bounds.shortLabel,
      income,
      expenses,
      refunds,
      cashback,
      netSpending,
      netCashflow,
      savingsRate,
      txCount: data?.count || 0,
      hasData,
      startDate: bounds.startDate,
      endDate: bounds.endDate,
    };
  });
}

export function buildMonthKeysForRange(
  allTransactions: CashflowTransaction[],
  range: '3m' | '6m' | '12m' | 'all' | 'custom',
  anchorDate: Date = new Date(),
  customStart = '',
  customEnd = ''
): string[] {
  const anchorKey = `${anchorDate.getFullYear()}-${pad2(anchorDate.getMonth() + 1)}`;
  if (range === 'all') {
    const avail = getAvailableMonthKeys(allTransactions);
    if (avail.length === 0) return [anchorKey];
    const startKey = avail[0];
    const endKey = avail[avail.length - 1];
    const out: string[] = [];
    let cur = startKey;
    let guard = 0;
    while (cur <= endKey && guard < 120) {
      out.push(cur);
      cur = shiftMonthKey(cur, 1);
      guard += 1;
    }
    return out;
  }

  if (range === 'custom' && customStart && customEnd && customStart.length >= 7 && customEnd.length >= 7) {
    const s = customStart.slice(0, 7);
    const e = customEnd.slice(0, 7);
    const startKey = s <= e ? s : e;
    const endKey = s <= e ? e : s;
    const out: string[] = [];
    let cur = startKey;
    let guard = 0;
    while (cur <= endKey && guard < 60) {
      out.push(cur);
      cur = shiftMonthKey(cur, 1);
      guard += 1;
    }
    return out;
  }

  const count = range === '3m' ? 3 : range === '12m' ? 12 : 6;
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    out.push(shiftMonthKey(anchorKey, -i));
  }
  return out;
}

// ==========================================
// MONTHLY COMPARISON (Honest zero/negative baselines + MTD elapsed-days)
// ==========================================

export interface MetricDelta {
  key: string;
  label: string;
  current: number | null;
  baseline: number | null;
  absDelta: number | null;
  pctDelta: number | null; // null if baseline <= 0 or missing (NEVER fabricated!)
  baselineNote?: string;
  isCurrency?: boolean;
  isPercent?: boolean;
  higherIsBetter?: boolean;
}

export interface MonthlyComparisonResult {
  mode: ComparisonMode;
  primaryLabel: string;
  baselineLabel: string;
  primaryMonthKey: string;
  baselineMonthKey?: string;
  isElapsedDaysComparison: boolean;
  elapsedDayCutoff?: number;
  hasBaselineData: boolean;
  primarySummary: CashflowPeriodSummary;
  baselineSummary: CashflowPeriodSummary;
  metrics: MetricDelta[];
}

export function computeSafeDelta(
  key: string,
  label: string,
  current: number | null,
  baseline: number | null,
  opts: { isCurrency?: boolean; isPercent?: boolean; higherIsBetter?: boolean; hasBaselineData?: boolean } = {}
): MetricDelta {
  if (current === null || baseline === null || opts.hasBaselineData === false) {
    return {
      key,
      label,
      current,
      baseline: opts.hasBaselineData === false ? null : baseline,
      absDelta: null,
      pctDelta: null,
      baselineNote: opts.hasBaselineData === false ? 'No baseline data' : 'Unavailable',
      ...opts,
    };
  }

  const absDelta = roundMoney(current - baseline);

  if (opts.isPercent) {
    // Percentage-point delta for rates like savings rate
    return {
      key,
      label,
      current,
      baseline,
      absDelta,
      pctDelta: null,
      baselineNote: `${absDelta >= 0 ? '+' : ''}${absDelta.toFixed(1)} pp`,
      ...opts,
    };
  }

  if (baseline === 0) {
    return {
      key,
      label,
      current,
      baseline,
      absDelta,
      pctDelta: null,
      baselineNote: current === 0 ? 'Unchanged (0 baseline)' : 'Zero baseline — % N/A',
      ...opts,
    };
  }

  if (baseline < 0) {
    return {
      key,
      label,
      current,
      baseline,
      absDelta,
      pctDelta: null,
      baselineNote: 'Negative baseline — % N/A',
      ...opts,
    };
  }

  const pctDelta = Math.round(((current - baseline) / baseline) * 1000) / 10;
  return {
    key,
    label,
    current,
    baseline,
    absDelta,
    pctDelta,
    ...opts,
  };
}

export function computeMonthlyComparison(
  allTransactions: CashflowTransaction[],
  primaryMonthKey: string,
  mode: ComparisonMode,
  options: {
    customBaselineMonthKey?: string;
    matchElapsedDays?: boolean;
    refNow?: Date;
  } = {}
): MonthlyComparisonResult {
  const refNow = options.refNow || new Date();
  const currentSystemMonthKey = `${refNow.getFullYear()}-${pad2(refNow.getMonth() + 1)}`;
  const pBounds = getMonthBounds(primaryMonthKey);
  const isPrimaryIncomplete = primaryMonthKey === currentSystemMonthKey && refNow.getDate() < pBounds.daysInMonth;
  const elapsedCutoff = isPrimaryIncomplete && options.matchElapsedDays ? Math.max(1, refNow.getDate()) : undefined;

  const primaryEndDate = elapsedCutoff ? `${primaryMonthKey}-${pad2(elapsedCutoff)}` : pBounds.endDate;
  const primaryDays = elapsedCutoff || pBounds.daysInMonth;
  const primaryTxs = filterTransactionsByDateRange(allTransactions, pBounds.startDate, primaryEndDate);
  const primarySummary = computeCashflowSummary(primaryTxs, primaryDays);

  let baselineMonthKey: string | undefined;
  let baselineLabel = '';
  let baselineSummary: CashflowPeriodSummary;
  let hasBaselineData = false;

  if (mode === 'historical_avg') {
    const otherKeys = getAvailableMonthKeys(allTransactions).filter((k) => k !== primaryMonthKey);
    hasBaselineData = otherKeys.length > 0;
    if (otherKeys.length === 0) {
      baselineSummary = computeCashflowSummary([], primaryDays);
      baselineLabel = 'Historical Monthly Average (No prior months)';
    } else {
      const series = computeMonthlySeries(allTransactions, otherKeys);
      const n = series.length;
      const avgIncome = roundMoney(series.reduce((s, p) => s + p.income, 0) / n);
      const avgGross = roundMoney(series.reduce((s, p) => s + p.expenses, 0) / n);
      const avgRefunds = roundMoney(series.reduce((s, p) => s + p.refunds, 0) / n);
      const avgCashback = roundMoney(series.reduce((s, p) => s + p.cashback, 0) / n);
      const avgNetSpend = roundMoney(series.reduce((s, p) => s + p.netSpending, 0) / n);
      const avgNet = roundMoney(series.reduce((s, p) => s + p.netCashflow, 0) / n);
      const avgTx = roundMoney(series.reduce((s, p) => s + p.txCount, 0) / n);
      const avgDays = roundMoney(
        otherKeys.reduce((s, k) => s + getMonthBounds(k).daysInMonth, 0) / n
      );
      const avgDaily = avgDays > 0 ? roundMoney(avgGross / avgDays) : 0;
      const avgSavRate = avgIncome > 0 ? Math.round(((avgIncome - avgNetSpend) / avgIncome) * 1000) / 10 : null;
      baselineSummary = {
        totalIncome: avgIncome,
        grossExpenses: avgGross,
        totalRefunds: avgRefunds,
        totalCashback: avgCashback,
        netSpending: avgNetSpend,
        netOperatingCashflow: avgNet,
        savingsRate: avgSavRate,
        transactionCount: Math.round(avgTx),
        incomeCount: 0,
        expenseCount: 0,
        transferCount: 0,
        transferTotal: 0,
        cardPaymentCount: 0,
        cardPaymentTotal: 0,
        investmentCount: 0,
        investmentTotal: 0,
        unresolvedCount: 0,
        trackingOnlyCount: 0,
        linkedAccountingCount: 0,
        activeSpendDays: 0,
        calendarDays: Math.round(avgDays),
        avgDailySpendingActive: avgDaily,
        avgDailySpendingCalendar: avgDaily,
        avgExpenseTransaction: 0,
      };
      baselineLabel = `Historical Avg (${n} other month${n === 1 ? '' : 's'})`;
    }
  } else {
    if (mode === 'previous_month') baselineMonthKey = shiftMonthKey(primaryMonthKey, -1);
    else if (mode === 'same_month_last_year') baselineMonthKey = shiftMonthKey(primaryMonthKey, -12);
    else baselineMonthKey = options.customBaselineMonthKey || shiftMonthKey(primaryMonthKey, -1);

    const bBounds = getMonthBounds(baselineMonthKey);
    const bEndDay = elapsedCutoff ? Math.min(elapsedCutoff, bBounds.daysInMonth) : bBounds.daysInMonth;
    const bEndDate = elapsedCutoff ? `${baselineMonthKey}-${pad2(bEndDay)}` : bBounds.endDate;
    const bTxs = filterTransactionsByDateRange(allTransactions, bBounds.startDate, bEndDate);
    hasBaselineData = bTxs.length > 0;
    baselineSummary = computeCashflowSummary(bTxs, bEndDay);
    baselineLabel = elapsedCutoff
      ? `${bBounds.label} (Days 1–${bEndDay})`
      : `${bBounds.label} (Full Month)`;
  }

  const primaryLabel = elapsedCutoff
    ? `${pBounds.label} (Days 1–${elapsedCutoff}, MTD)`
    : `${pBounds.label}${isPrimaryIncomplete ? ' (Month-to-Date)' : ' (Full Month)'}`;

  const metrics: MetricDelta[] = [
    computeSafeDelta('income', 'Income', primarySummary.totalIncome, baselineSummary.totalIncome, {
      isCurrency: true, higherIsBetter: true, hasBaselineData,
    }),
    computeSafeDelta('expenses', 'Gross Expenses', primarySummary.grossExpenses, baselineSummary.grossExpenses, {
      isCurrency: true, higherIsBetter: false, hasBaselineData,
    }),
    computeSafeDelta('net_spending', 'Net Spending', primarySummary.netSpending, baselineSummary.netSpending, {
      isCurrency: true, higherIsBetter: false, hasBaselineData,
    }),
    computeSafeDelta('net_surplus', 'Net Surplus', primarySummary.netOperatingCashflow, baselineSummary.netOperatingCashflow, {
      isCurrency: true, higherIsBetter: true, hasBaselineData,
    }),
    computeSafeDelta('tx_count', 'Transaction Count', primarySummary.transactionCount, baselineSummary.transactionCount, {
      hasBaselineData,
    }),
    computeSafeDelta('avg_daily', 'Avg Daily Spend (Cal.)', primarySummary.avgDailySpendingCalendar, baselineSummary.avgDailySpendingCalendar, {
      isCurrency: true, higherIsBetter: false, hasBaselineData,
    }),
    computeSafeDelta('savings_rate', 'Savings Rate', primarySummary.savingsRate, baselineSummary.savingsRate, {
      isPercent: true, higherIsBetter: true, hasBaselineData: hasBaselineData && baselineSummary.savingsRate !== null,
    }),
  ];

  return {
    mode,
    primaryLabel,
    baselineLabel,
    primaryMonthKey,
    baselineMonthKey,
    isElapsedDaysComparison: Boolean(elapsedCutoff),
    elapsedDayCutoff: elapsedCutoff,
    hasBaselineData,
    primarySummary,
    baselineSummary,
    metrics,
  };
}

// ==========================================
// CATEGORY & INCOME DISTRIBUTION + COMPARISON
// ==========================================

export interface CategoryDistributionItem {
  categoryId: string;
  categoryName: string;
  amount: number;
  count: number;
  percentage: number;
  avgAmount: number;
  color: string;
  isUnresolved: boolean;
  subcategories: {
    subcategoryId: string;
    subcategoryName: string;
    amount: number;
    count: number;
    percentageOfCategory: number;
    percentageOfTotal: number;
  }[];
}

export function computeCategoryDistribution(
  transactions: CashflowTransaction[],
  targetType: 'EXPENSE' | 'INCOME'
): { total: number; items: CategoryDistributionItem[]; unresolvedCount: number; unresolvedAmount: number } {
  const map = new Map<
    string,
    {
      name: string;
      amount: number;
      count: number;
      isUnresolved: boolean;
      subs: Map<string, { name: string; amount: number; count: number }>;
    }
  >();

  let total = 0;
  let unresolvedCount = 0;
  let unresolvedAmount = 0;

  for (const tx of transactions) {
    if (tx.type !== targetType) continue;
    const amt = Number(tx.amount || 0);
    total += amt;
    const unresolved = isUnresolvedClassification(tx);
    if (unresolved) {
      unresolvedCount += 1;
      unresolvedAmount += amt;
    }
    const catName = (tx.categoryName || '').trim() || (targetType === 'INCOME' ? 'Unresolved Income' : 'Uncategorized');
    const catId = tx.categoryId || catName.toLowerCase().replace(/\s+/g, '_');
    const subName = (tx.subcategoryName || '').trim() || 'General';
    const subId = tx.subcategoryId || subName.toLowerCase().replace(/\s+/g, '_');

    if (!map.has(catId)) {
      map.set(catId, { name: catName, amount: 0, count: 0, isUnresolved: unresolved, subs: new Map() });
    }
    const entry = map.get(catId)!;
    entry.amount += amt;
    entry.count += 1;
    if (!entry.subs.has(subId)) entry.subs.set(subId, { name: subName, amount: 0, count: 0 });
    const se = entry.subs.get(subId)!;
    se.amount += amt;
    se.count += 1;
  }

  const items: CategoryDistributionItem[] = [];
  map.forEach((v, id) => {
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

    items.push({
      categoryId: id,
      categoryName: v.name,
      amount: roundMoney(v.amount),
      count: v.count,
      percentage: total > 0 ? Math.round((v.amount / total) * 1000) / 10 : 0,
      avgAmount: v.count > 0 ? roundMoney(v.amount / v.count) : 0,
      color: getStableCategoryColor(v.name),
      isUnresolved: v.isUnresolved,
      subcategories,
    });
  });

  items.sort((a, b) => b.amount - a.amount);
  return {
    total: roundMoney(total),
    items,
    unresolvedCount,
    unresolvedAmount: roundMoney(unresolvedAmount),
  };
}

export interface CategoryComparisonRow {
  categoryName: string;
  currentAmount: number;
  previousAmount: number;
  absDelta: number;
  pctDelta: number | null;
  color: string;
  note: string;
}

export function computeCategoryComparison(
  currentTxs: CashflowTransaction[],
  previousTxs: CashflowTransaction[]
): {
  rows: CategoryComparisonRow[];
  highestIncrease: CategoryComparisonRow | null;
  highestDecrease: CategoryComparisonRow | null;
} {
  const curDist = computeCategoryDistribution(currentTxs, 'EXPENSE');
  const prevDist = computeCategoryDistribution(previousTxs, 'EXPENSE');
  const names = new Set<string>([
    ...curDist.items.map((i) => i.categoryName),
    ...prevDist.items.map((i) => i.categoryName),
  ]);
  const curMap = new Map(curDist.items.map((i) => [i.categoryName, i.amount]));
  const prevMap = new Map(prevDist.items.map((i) => [i.categoryName, i.amount]));

  const rows: CategoryComparisonRow[] = Array.from(names).map((name) => {
    const currentAmount = curMap.get(name) || 0;
    const previousAmount = prevMap.get(name) || 0;
    const absDelta = roundMoney(currentAmount - previousAmount);
    const pctDelta =
      previousAmount > 0 ? Math.round(((currentAmount - previousAmount) / previousAmount) * 1000) / 10 : null;
    let note = 'Unchanged';
    if (previousAmount === 0 && currentAmount > 0) note = 'New spending this period';
    else if (currentAmount === 0 && previousAmount > 0) note = 'No spending this period';
    else if (absDelta > 0) note = `Up ${pctDelta !== null ? `${Math.abs(pctDelta)}%` : ''}`.trim();
    else if (absDelta < 0) note = `Down ${pctDelta !== null ? `${Math.abs(pctDelta)}%` : ''}`.trim();
    return {
      categoryName: name,
      currentAmount,
      previousAmount,
      absDelta,
      pctDelta,
      color: getStableCategoryColor(name),
      note,
    };
  });

  rows.sort((a, b) => Math.max(b.currentAmount, b.previousAmount) - Math.max(a.currentAmount, a.previousAmount));
  const increases = rows.filter((r) => r.absDelta > 0).sort((a, b) => b.absDelta - a.absDelta);
  const decreases = rows.filter((r) => r.absDelta < 0).sort((a, b) => a.absDelta - b.absDelta);

  return {
    rows,
    highestIncrease: increases[0] || null,
    highestDecrease: decreases[0] || null,
  };
}

// ==========================================
// DAILY DASHBOARD & SPENDING HEATMAP
// ==========================================

export interface DailyDashboardRow {
  date: string;
  shortLabel: string;
  income: number;
  expenses: number;
  refunds: number;
  cashback: number;
  net: number;
  txCount: number;
  intensityLevel: 0 | 1 | 2 | 3 | 4; // non-color accessible intensity level
}

export interface DailyDashboardStats {
  rows: DailyDashboardRow[];
  expenseOnlyRows: DailyDashboardRow[];
  peakSpendingDay: DailyDashboardRow | null;
  lowestSpendingDay: DailyDashboardRow | null;
  activeDayAverage: number;
  calendarDayAverage: number;
  activeSpendDayCount: number;
  calendarDays: number;
  maxDailyExpense: number;
}

export function computeDailyDashboard(
  transactions: CashflowTransaction[],
  calendarDays: number
): DailyDashboardStats {
  const map = new Map<string, { income: number; expenses: number; refunds: number; cashback: number; count: number }>();
  let totalExpenses = 0;

  for (const tx of transactions) {
    if (!tx.date) continue;
    if (!map.has(tx.date)) map.set(tx.date, { income: 0, expenses: 0, refunds: 0, cashback: 0, count: 0 });
    const e = map.get(tx.date)!;
    e.count += 1;
    const amt = Number(tx.amount || 0);
    if (tx.type === 'INCOME') e.income += amt;
    else if (tx.type === 'EXPENSE') {
      e.expenses += amt;
      totalExpenses += amt;
      if (tx.refundDetails?.totalRefunded) e.refunds += Number(tx.refundDetails.totalRefunded);
      if (tx.cashbackDetails?.enabled && tx.cashbackDetails.amount > 0) e.cashback += Number(tx.cashbackDetails.amount);
    }
  }

  let maxDailyExpense = 0;
  map.forEach((v) => {
    if (v.expenses > maxDailyExpense) maxDailyExpense = v.expenses;
  });

  const rows: DailyDashboardRow[] = Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, v]) => {
      const parts = date.split('-');
      const shortLabel = parts.length === 3 ? `${Number(parts[2])} ${MONTH_NAMES_SHORT[Number(parts[1]) - 1] || ''}` : date;
      let intensityLevel: 0 | 1 | 2 | 3 | 4 = 0;
      if (v.expenses > 0 && maxDailyExpense > 0) {
        const ratio = v.expenses / maxDailyExpense;
        if (ratio >= 0.75) intensityLevel = 4;
        else if (ratio >= 0.45) intensityLevel = 3;
        else if (ratio >= 0.2) intensityLevel = 2;
        else intensityLevel = 1;
      }
      return {
        date,
        shortLabel,
        income: roundMoney(v.income),
        expenses: roundMoney(v.expenses),
        refunds: roundMoney(v.refunds),
        cashback: roundMoney(v.cashback),
        net: roundMoney(v.income - v.expenses),
        txCount: v.count,
        intensityLevel,
      };
    });

  // Preserve CF 01 fix: strictly exclude income-only ₹0 expense days!
  const expenseOnlyRows = rows.filter((r) => r.expenses > 0);
  const peakSpendingDay = expenseOnlyRows.length > 0
    ? expenseOnlyRows.reduce((max, cur) => (cur.expenses > max.expenses ? cur : max), expenseOnlyRows[0])
    : null;
  const lowestSpendingDay = expenseOnlyRows.length > 1
    ? expenseOnlyRows.reduce((min, cur) => (cur.expenses < min.expenses ? cur : min), expenseOnlyRows[0])
    : null;

  const activeSpendDayCount = expenseOnlyRows.length;
  const safeCalDays = Math.max(1, calendarDays);

  return {
    rows,
    expenseOnlyRows,
    peakSpendingDay,
    lowestSpendingDay,
    activeDayAverage: activeSpendDayCount > 0 ? roundMoney(totalExpenses / activeSpendDayCount) : 0,
    calendarDayAverage: roundMoney(totalExpenses / safeCalDays),
    activeSpendDayCount,
    calendarDays: safeCalDays,
    maxDailyExpense: roundMoney(maxDailyExpense),
  };
}

// ==========================================
// ANNUAL FINANCIAL OVERVIEW (Calendar Year or Indian FY Apr–Mar)
// ==========================================

export interface AnnualOverviewResult {
  mode: AnnualYearMode;
  year: number; // Calendar year OR FY start year (e.g. 2026 for FY 2026-27)
  label: string;
  startDate: string;
  endDate: string;
  totalIncome: number;
  totalExpenses: number;
  totalNetSpending: number;
  totalNetSurplus: number;
  savingsRate: number | null;
  recordedMonthCount: number;
  missingMonthCount: number;
  avgMonthlyIncome: number; // over recorded months only
  avgMonthlySpending: number; // over recorded months only
  bestSurplusMonth: MonthlyPoint | null;
  highestSpendingMonth: MonthlyPoint | null;
  months: MonthlyPoint[];
  categoryDistribution: CategoryDistributionItem[];
}

export function computeAnnualOverview(
  allTransactions: CashflowTransaction[],
  year: number,
  mode: AnnualYearMode
): AnnualOverviewResult {
  const monthKeys: string[] = [];
  if (mode === 'indian_fy') {
    for (let m = 4; m <= 12; m++) monthKeys.push(`${year}-${pad2(m)}`);
    for (let m = 1; m <= 3; m++) monthKeys.push(`${year + 1}-${pad2(m)}`);
  } else {
    for (let m = 1; m <= 12; m++) monthKeys.push(`${year}-${pad2(m)}`);
  }

  const startDate = getMonthBounds(monthKeys[0]).startDate;
  const endDate = getMonthBounds(monthKeys[11]).endDate;
  const yearTxs = filterTransactionsByDateRange(allTransactions, startDate, endDate);
  const months = computeMonthlySeries(yearTxs, monthKeys);
  const recordedMonths = months.filter((m) => m.hasData);

  const totalIncome = roundMoney(months.reduce((s, m) => s + m.income, 0));
  const totalExpenses = roundMoney(months.reduce((s, m) => s + m.expenses, 0));
  const totalNetSpending = roundMoney(months.reduce((s, m) => s + m.netSpending, 0));
  const totalNetSurplus = roundMoney(totalIncome - totalExpenses);
  const savingsRate =
    totalIncome > 0 ? Math.round(((totalIncome - totalNetSpending) / totalIncome) * 1000) / 10 : null;

  const avgMonthlyIncome =
    recordedMonths.length > 0 ? roundMoney(totalIncome / recordedMonths.length) : 0;
  const avgMonthlySpending =
    recordedMonths.length > 0 ? roundMoney(totalExpenses / recordedMonths.length) : 0;

  const bestSurplusMonth =
    recordedMonths.length > 0
      ? recordedMonths.reduce((best, cur) => (cur.netCashflow > best.netCashflow ? cur : best), recordedMonths[0])
      : null;
  const highestSpendingMonth =
    recordedMonths.length > 0
      ? recordedMonths.reduce((hi, cur) => (cur.expenses > hi.expenses ? cur : hi), recordedMonths[0])
      : null;

  const categoryDistribution = computeCategoryDistribution(yearTxs, 'EXPENSE').items;

  return {
    mode,
    year,
    label: mode === 'indian_fy' ? `${formatIndianFyLabel(year)} (Apr ${year} – Mar ${year + 1})` : `Calendar Year ${year}`,
    startDate,
    endDate,
    totalIncome,
    totalExpenses,
    totalNetSpending,
    totalNetSurplus,
    savingsRate,
    recordedMonthCount: recordedMonths.length,
    missingMonthCount: 12 - recordedMonths.length,
    avgMonthlyIncome,
    avgMonthlySpending,
    bestSurplusMonth,
    highestSpendingMonth,
    months,
    categoryDistribution,
  };
}

// ==========================================
// ACCOUNT-WISE CASHFLOW (Never live balance!)
// ==========================================

export interface AccountCashflowRow {
  accountKey: string;
  accountName: string;
  sourceAccountName: string;
  sourceType: string;
  origin: 'linked' | 'mapped' | 'external';
  income: number;
  expenses: number;
  netMovement: number;
  txCount: number;
}

export function computeAccountWiseCashflow(
  transactions: CashflowTransaction[],
  knownAccountNames: string[]
): AccountCashflowRow[] {
  const known = new Set(knownAccountNames.filter(Boolean).map((n) => n.trim().toLowerCase()));
  const map = new Map<string, AccountCashflowRow>();

  for (const tx of transactions) {
    if (tx.type !== 'INCOME' && tx.type !== 'EXPENSE') continue;
    const name = (tx.paymentSourceName || tx.sourceAccountName || 'Unknown Account').trim();
    const sourceAccountName = (tx.sourceAccountName || name).trim();
    const key = name.toLowerCase();
    const isLinked = tx.balanceImpactMode !== 'TRACKING_ONLY';
    const isMapped = known.has(key);

    if (!map.has(key)) {
      map.set(key, {
        accountKey: key,
        accountName: name,
        sourceAccountName,
        sourceType: tx.paymentSourceType || 'bank',
        origin: isLinked ? 'linked' : isMapped ? 'mapped' : 'external',
        income: 0,
        expenses: 0,
        netMovement: 0,
        txCount: 0,
      });
    }
    const row = map.get(key)!;
    if (isLinked) row.origin = 'linked';
    else if (isMapped && row.origin === 'external') row.origin = 'mapped';
    row.txCount += 1;
    const amt = Number(tx.amount || 0);
    if (tx.type === 'INCOME') row.income += amt;
    else row.expenses += amt;
    row.netMovement = roundMoney(row.income - row.expenses);
  }

  return Array.from(map.values())
    .map((r) => ({ ...r, income: roundMoney(r.income), expenses: roundMoney(r.expenses) }))
    .sort((a, b) => b.expenses + b.income - (a.expenses + a.income));
}

// ==========================================
// FACTUAL INSIGHTS (Zero predictions, zero fabrications)
// ==========================================

export interface FactualInsight {
  id: string;
  tone: 'neutral' | 'positive' | 'warning';
  text: string;
}

export function generateFactualInsights(
  summary: CashflowPeriodSummary,
  topCategories: CategoryDistributionItem[],
  comparison: MonthlyComparisonResult | null,
  privacyMode: boolean
): FactualInsight[] {
  const insights: FactualInsight[] = [];
  const money = (v: number) => (privacyMode ? `₹${PRIVACY_MASK}` : formatRupee(Math.abs(v)));

  if (summary.transactionCount === 0) {
    return [{
      id: 'insufficient',
      tone: 'neutral',
      text: 'No recorded transactions in this reporting period yet. Switch period or add entries to generate insights.',
    }];
  }

  if (summary.totalIncome > 0 && summary.netSpending > 0) {
    const diff = roundMoney(summary.totalIncome - summary.netSpending);
    if (diff >= 0) {
      insights.push({
        id: 'income_vs_spend',
        tone: 'positive',
        text: `Recorded income exceeded net spending by ${money(diff)}${summary.savingsRate !== null && !privacyMode ? ` (${summary.savingsRate}% savings rate)` : ''}.`,
      });
    } else {
      insights.push({
        id: 'income_vs_spend',
        tone: 'warning',
        text: `Net spending exceeded recorded income by ${money(diff)} in this period.`,
      });
    }
  }

  if (topCategories.length > 0 && summary.grossExpenses > 0) {
    const top = topCategories[0];
    insights.push({
      id: 'top_category',
      tone: 'neutral',
      text: `Largest spending category is ${top.categoryName}${privacyMode ? '.' : ` at ${money(top.amount)} (${top.percentage}% of recorded expenses).`}`,
    });
  }

  if (comparison && comparison.hasBaselineData) {
    const expMetric = comparison.metrics.find((m) => m.key === 'expenses');
    if (expMetric && expMetric.absDelta !== null && expMetric.absDelta !== 0) {
      const dir = expMetric.absDelta > 0 ? 'increased' : 'decreased';
      insights.push({
        id: 'mom_spend',
        tone: expMetric.absDelta > 0 ? 'warning' : 'positive',
        text: `Spending ${dir} by ${money(expMetric.absDelta)} compared with ${comparison.baselineLabel}.`,
      });
    }
  }

  if (summary.unresolvedCount > 0) {
    insights.push({
      id: 'unresolved',
      tone: 'warning',
      text: `${summary.unresolvedCount} recorded income/expense transaction${summary.unresolvedCount === 1 ? ' has' : 's have'} unresolved or uncategorized classifications.`,
    });
  }

  if (insights.length === 0) {
    insights.push({
      id: 'minimal',
      tone: 'neutral',
      text: `${summary.transactionCount} transaction${summary.transactionCount === 1 ? '' : 's'} recorded in the selected period.`,
    });
  }

  return insights;
}

// ==========================================
// SPREADSHEET FORMULA-SAFE CSV & JSON EXPORTS
// ==========================================

/** Prevents CSV/Excel formula injection (OWASP CWE-1236). */
export function sanitizeSpreadsheetCell(value: unknown): string {
  const str = String(value ?? '');
  const needsPrefix = /^[=+\-@\t\r]/.test(str);
  const safe = needsPrefix ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildCashflowStatementCsv(
  transactions: CashflowTransaction[],
  options: {
    maskValues?: boolean;
    includeNotes?: boolean;
    includeSourceMeta?: boolean;
  } = {}
): string {
  const mask = Boolean(options.maskValues);
  const headers = [
    'Date',
    'Type',
    'Category',
    'Subcategory',
    'Merchant / Description',
    'Amount (INR)',
    'Account / Source',
    'Destination',
    'Accounting Mode',
  ];
  if (options.includeNotes) headers.push('Notes');
  if (options.includeSourceMeta) headers.push('Origin', 'Source Account', 'Source Transaction ID', 'Import Batch ID');

  const rows = transactions.map((tx) => {
    const cells: string[] = [
      sanitizeSpreadsheetCell(tx.date),
      sanitizeSpreadsheetCell(tx.type),
      sanitizeSpreadsheetCell(tx.categoryName || ''),
      sanitizeSpreadsheetCell(tx.subcategoryName || ''),
      sanitizeSpreadsheetCell(mask ? '[Masked]' : tx.merchant || tx.description || ''),
      sanitizeSpreadsheetCell(mask ? PRIVACY_MASK : Number(tx.amount || 0).toFixed(2)),
      sanitizeSpreadsheetCell(mask ? '[Masked Account]' : tx.paymentSourceName || tx.paymentSourceType || ''),
      sanitizeSpreadsheetCell(mask ? '' : tx.destinationName || ''),
      sanitizeSpreadsheetCell(tx.balanceImpactMode === 'TRACKING_ONLY' ? 'Tracking Only' : 'Linked Accounting'),
    ];
    if (options.includeNotes) {
      cells.push(sanitizeSpreadsheetCell(mask ? '' : tx.notes || ''));
    }
    if (options.includeSourceMeta) {
      cells.push(
        sanitizeSpreadsheetCell(tx.source === 'MONEY_MANAGER' ? 'Money Manager' : 'Native Afinity'),
        sanitizeSpreadsheetCell(mask ? '[Masked]' : tx.sourceAccountName || ''),
        sanitizeSpreadsheetCell(tx.sourceTransactionId || ''),
        sanitizeSpreadsheetCell(tx.importBatchId || '')
      );
    }
    return cells.join(',');
  });

  return [headers.map((h) => sanitizeSpreadsheetCell(h)).join(','), ...rows].join('\n');
}

export function buildCashflowReportJson(payload: {
  reportTitle: string;
  reportType: string;
  periodLabel: string;
  generatedAt: string;
  maskValues: boolean;
  summary: CashflowPeriodSummary;
  categories: CategoryDistributionItem[];
  accounts: AccountCashflowRow[];
  transactions?: CashflowTransaction[];
}): string {
  const mask = payload.maskValues;
  const redactedSummary = mask
    ? {
        ...payload.summary,
        totalIncome: PRIVACY_MASK,
        grossExpenses: PRIVACY_MASK,
        totalRefunds: PRIVACY_MASK,
        totalCashback: PRIVACY_MASK,
        netSpending: PRIVACY_MASK,
        netOperatingCashflow: PRIVACY_MASK,
        savingsRate: PRIVACY_MASK,
        transferTotal: PRIVACY_MASK,
        cardPaymentTotal: PRIVACY_MASK,
        investmentTotal: PRIVACY_MASK,
        avgDailySpendingActive: PRIVACY_MASK,
        avgDailySpendingCalendar: PRIVACY_MASK,
        avgExpenseTransaction: PRIVACY_MASK,
      }
    : payload.summary;

  const redactedCategories = payload.categories.map((c) => ({
    categoryName: c.categoryName,
    count: c.count,
    amount: mask ? PRIVACY_MASK : c.amount,
    percentage: mask ? PRIVACY_MASK : c.percentage,
    avgAmount: mask ? PRIVACY_MASK : c.avgAmount,
  }));

  const redactedAccounts = payload.accounts.map((a) => ({
    accountName: mask ? '[Masked Account]' : a.accountName,
    origin: a.origin,
    txCount: a.txCount,
    income: mask ? PRIVACY_MASK : a.income,
    expenses: mask ? PRIVACY_MASK : a.expenses,
    netMovement: mask ? PRIVACY_MASK : a.netMovement,
  }));

  const redactedTxs = payload.transactions?.map((t) => ({
    date: t.date,
    type: t.type,
    categoryName: t.categoryName,
    subcategoryName: t.subcategoryName,
    description: mask ? '[Masked]' : t.merchant || t.description,
    amount: mask ? PRIVACY_MASK : t.amount,
    accountName: mask ? '[Masked Account]' : t.paymentSourceName,
    balanceImpactMode: t.balanceImpactMode || 'LINKED_ACCOUNTING',
  }));

  return JSON.stringify(
    {
      schema: 'afinity-cashflow-report-v1',
      exportKind: 'REPORT_EXPORT_NOT_RESTORABLE_BACKUP',
      reportTitle: payload.reportTitle,
      reportType: payload.reportType,
      periodLabel: payload.periodLabel,
      generatedAt: payload.generatedAt,
      privacyMasked: mask,
      summary: redactedSummary,
      categories: redactedCategories,
      accounts: redactedAccounts,
      transactions: redactedTxs,
    },
    null,
    2
  );
}
