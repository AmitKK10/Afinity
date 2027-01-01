import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Coins,
  Database,
  FileText,
  Layers,
  PieChart as PieChartIcon,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useFinancialData } from '../../../context/FinancialDataContext';
import { formatRupee, getGlobalDisplayPreferences, PRIVACY_MASK } from '../../../utils/formatters';
import { cn } from '../../../utils/cn';
import type { CashflowTransaction } from '../../../types';
import {
  buildCashflowStatementCsv,
  buildMonthKeysForRange,
  computeAccountWiseCashflow,
  computeAnnualOverview,
  computeCashflowSummary,
  computeCategoryComparison,
  computeCategoryDistribution,
  computeDailyDashboard,
  computeMonthlyComparison,
  computeMonthlySeries,
  filterTransactionsByDateRange,
  generateFactualInsights,
  getAvailableMonthKeys,
  getAvailableYears,
  getIndianFinancialYearStartYear,
  loadCf02Prefs,
  MONTH_NAMES_SHORT,
  resolveIntelligencePeriod,
  saveCf02Prefs,
  shiftMonthKey,
  type AnalyticsDisplayMode,
  type AnalyticsSectionId,
  type AnnualYearMode,
  type Cf02AnalyticsPreferences,
  type ComparisonMode,
  type IntelligencePeriodPreset,
} from '../../../services/cashflowIntelligenceService';
import {
  copyTextSafely,
  formatDayHeading,
  formatTransactionAmountText,
  formatTransactionSummaryText,
} from '../../../utils/cashflowDisplayPrefs';
import { TransactionAuditInspectorModal } from '../TransactionAuditInspectorModal';
import { calculateBudgetVsActual } from '../../../services/budgetService';
import {
  AccountWiseCashflowPanel,
  CategoryComparisonChart,
  CategoryDonutChart,
  MonthlyIncomeExpenseChart,
  MonthlyNetCashflowChart,
  SpendingCalendarHeatmap,
} from './Cf02Charts';

const Cf02CustomizationDrawer = lazy(() =>
  import('./Cf02CustomizationDrawer').then((m) => ({ default: m.Cf02CustomizationDrawer }))
);

const IncomeIntelligencePanel = lazy(() =>
  import('./IncomeIntelligencePanel').then((m) => ({ default: m.IncomeIntelligencePanel }))
);

type AnalyticsFocusTab = 'overview' | 'income' | 'expenses' | 'net';

interface CashflowIntelligenceViewProps {
  initialFocus?: 'overview' | 'comparison' | 'annual';
  onOpenReports?: () => void;
}

const PERIOD_CHIPS: ReadonlyArray<{ id: IntelligencePeriodPreset; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'this_week', label: 'Week' },
  { id: 'this_month', label: 'Month' },
  { id: 'previous_month', label: 'Prev' },
  { id: 'last_3_months', label: '3M' },
  { id: 'last_6_months', label: '6M' },
  { id: 'calendar_year', label: 'Cal. Year' },
  { id: 'indian_fy', label: 'Indian FY' },
  { id: 'all_time', label: 'All Time' },
  { id: 'custom', label: 'Custom' },
];

const DISPLAY_MODES: ReadonlyArray<{ id: AnalyticsDisplayMode; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'comparison', label: 'Comparison' },
  { id: 'explorer', label: 'Explorer' },
  { id: 'statement', label: 'Statement' },
];

export const CashflowIntelligenceView: React.FC<CashflowIntelligenceViewProps> = ({
  initialFocus,
  onOpenReports,
}) => {
  const navigate = useNavigate();
  const {
    cashflowTransactions = [],
    bankAccounts = [],
    wallets = [],
    creditCards = [],
    cashHoldings = [],
    auditEvents = [],
    balanceHistory = [],
    khatabookEntries = [],
    categoryBudgets = [],
  } = useFinancialData();

  const privacyMode = Boolean(getGlobalDisplayPreferences().privacyMode);

  const [prefs, setPrefs] = useState<Cf02AnalyticsPreferences>(() => {
    const loaded = loadCf02Prefs();
    if (initialFocus === 'comparison') return { ...loaded, displayMode: 'comparison' };
    if (initialFocus === 'annual') return { ...loaded, displayMode: 'comparison', periodPreset: 'indian_fy' };
    return loaded;
  });

  const updatePrefs = (next: Cf02AnalyticsPreferences) => {
    setPrefs(next);
    saveCf02Prefs(next);
  };

  useEffect(() => {
    if (initialFocus === 'comparison') {
      setPrefs((p) => {
        const next = { ...p, displayMode: 'comparison' as AnalyticsDisplayMode };
        saveCf02Prefs(next);
        return next;
      });
    } else if (initialFocus === 'annual') {
      setPrefs((p) => {
        const next = { ...p, displayMode: 'comparison' as AnalyticsDisplayMode, periodPreset: 'indian_fy' as IntelligencePeriodPreset };
        saveCf02Prefs(next);
        return next;
      });
    }
  }, [initialFocus]);

  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [comparisonMode, setComparisonMode] = useState<ComparisonMode>('previous_month');
  const [customBaselineMonth, setCustomBaselineMonth] = useState<string>(() => {
    const d = new Date();
    return shiftMonthKey(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, -2);
  });
  const [matchElapsedDays, setMatchElapsedDays] = useState<boolean>(true);
  const [annualYear, setAnnualYear] = useState<number>(() =>
    prefs.annualMode === 'indian_fy' ? getIndianFinancialYearStartYear(new Date()) : new Date().getFullYear()
  );

  const [analyticsFocus, setAnalyticsFocus] = useState<AnalyticsFocusTab>('overview');
  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);
  const [inspectingTx, setInspectingTx] = useState<CashflowTransaction | null>(null);
  const [auditVisibleLimit, setAuditVisibleLimit] = useState(25);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 2600);
    return () => window.clearTimeout(t);
  }, [notice]);

  const fmt = (v: number, signed = false) => {
    if (privacyMode) return `₹${PRIVACY_MASK}`;
    if (signed) return `${v < 0 ? '−' : v > 0 ? '+' : ''}${formatRupee(Math.abs(v))}`;
    return formatRupee(v);
  };

  const period = useMemo(
    () => resolveIntelligencePeriod(prefs.periodPreset, anchorDate, customStart, customEnd),
    [prefs.periodPreset, anchorDate, customStart, customEnd]
  );

  const periodTxs = useMemo(
    () => filterTransactionsByDateRange(cashflowTransactions, period.startDate, period.endDate),
    [cashflowTransactions, period.startDate, period.endDate]
  );

  const summary = useMemo(
    () => computeCashflowSummary(periodTxs, period.calendarDays),
    [periodTxs, period.calendarDays]
  );

  const availableMonths = useMemo(() => getAvailableMonthKeys(cashflowTransactions), [cashflowTransactions]);
  const availableYears = useMemo(() => getAvailableYears(cashflowTransactions), [cashflowTransactions]);
  const knownAccountNames = useMemo(
    () => [...bankAccounts, ...wallets, ...creditCards, ...cashHoldings].map((a) => a.name).filter(Boolean),
    [bankAccounts, wallets, creditCards, cashHoldings]
  );

  const monthlyKeys = useMemo(
    () => buildMonthKeysForRange(cashflowTransactions, prefs.incomeExpenseRange, anchorDate, customStart, customEnd),
    [cashflowTransactions, prefs.incomeExpenseRange, anchorDate, customStart, customEnd]
  );

  const monthlySeries = useMemo(
    () => computeMonthlySeries(cashflowTransactions, monthlyKeys),
    [cashflowTransactions, monthlyKeys]
  );

  const anchorMonthKey = `${anchorDate.getFullYear()}-${String(anchorDate.getMonth() + 1).padStart(2, '0')}`;

  const comparison = useMemo(
    () =>
      computeMonthlyComparison(cashflowTransactions, anchorMonthKey, comparisonMode, {
        customBaselineMonthKey: customBaselineMonth,
        matchElapsedDays,
      }),
    [cashflowTransactions, anchorMonthKey, comparisonMode, customBaselineMonth, matchElapsedDays]
  );

  const expenseDist = useMemo(() => computeCategoryDistribution(periodTxs, 'EXPENSE'), [periodTxs]);
  const incomeDist = useMemo(() => computeCategoryDistribution(periodTxs, 'INCOME'), [periodTxs]);

  const prevMonthKey = shiftMonthKey(anchorMonthKey, -1);
  const categoryComp = useMemo(() => {
    const curTxs = filterTransactionsByDateRange(
      cashflowTransactions,
      `${anchorMonthKey}-01`,
      `${anchorMonthKey}-31`
    );
    const prevTxs = filterTransactionsByDateRange(
      cashflowTransactions,
      `${prevMonthKey}-01`,
      `${prevMonthKey}-31`
    );
    return computeCategoryComparison(curTxs, prevTxs);
  }, [cashflowTransactions, anchorMonthKey, prevMonthKey]);

  const dailyStats = useMemo(
    () => computeDailyDashboard(periodTxs, period.calendarDays),
    [periodTxs, period.calendarDays]
  );

  const heatmapDailyRows = useMemo(() => {
    const rangeTxs =
      prefs.heatmapScope === 'year'
        ? filterTransactionsByDateRange(cashflowTransactions, `${anchorDate.getFullYear()}-01-01`, `${anchorDate.getFullYear()}-12-31`)
        : filterTransactionsByDateRange(cashflowTransactions, `${anchorMonthKey}-01`, `${anchorMonthKey}-31`);
    return computeDailyDashboard(rangeTxs, prefs.heatmapScope === 'year' ? 365 : 30).rows;
  }, [cashflowTransactions, prefs.heatmapScope, anchorDate, anchorMonthKey]);

  const annualOverview = useMemo(
    () => computeAnnualOverview(cashflowTransactions, annualYear, prefs.annualMode),
    [cashflowTransactions, annualYear, prefs.annualMode]
  );

  const accountRows = useMemo(
    () => computeAccountWiseCashflow(periodTxs, knownAccountNames),
    [periodTxs, knownAccountNames]
  );

  const insights = useMemo(
    () => generateFactualInsights(summary, expenseDist.items, comparison, privacyMode),
    [summary, expenseDist.items, comparison, privacyMode]
  );

  const budgetResults = useMemo(() => {
    const active = categoryBudgets.filter((b) => b.status === 'ACTIVE' && b.limitAmount > 0);
    if (active.length === 0) return [];
    return calculateBudgetVsActual({
      budgets: active,
      cashflowTransactions,
      startDate: period.startDate,
      endDate: period.endDate,
      periodLabel: period.label,
    }).sort((a, b) => b.utilizationPercentage - a.utilizationPercentage);
  }, [categoryBudgets, cashflowTransactions, period.startDate, period.endDate, period.label]);

  const openDrilldown = (params: Record<string, string | undefined>) => {
    const qs = new URLSearchParams();
    qs.set('from', 'analytics');
    Object.entries(params).forEach(([k, v]) => {
      if (v && v.trim()) qs.set(k, v);
    });
    navigate(`/cashflow?${qs.toString()}`);
  };

  const handleShiftMonth = (delta: number) => {
    setAnchorDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
    if (prefs.periodPreset === 'all_time' || prefs.periodPreset === 'today' || prefs.periodPreset === 'this_week') {
      updatePrefs({ ...prefs, periodPreset: 'this_month' });
    }
  };

  const handleExportCsv = () => {
    const csv = buildCashflowStatementCsv(periodTxs, { maskValues: privacyMode, includeSourceMeta: true });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Afinity_Cashflow_Statement_${period.startDate}_to_${period.endDate}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setNotice(privacyMode ? 'Exported privacy-masked CSV statement.' : 'Exported formula-safe CSV statement.');
  };

  // Mode-based section filtering (users can still customize order/visibility!)
  const visibleSectionIds = useMemo(() => {
    if (analyticsFocus === 'expenses') {
      const expAllow = new Set<AnalyticsSectionId>([
        'summary',
        'category_donut',
        'category_comparison',
        'daily_dashboard',
        'heatmap',
        'budget_vs_actual',
      ]);
      return prefs.sectionOrder.filter((id) => expAllow.has(id) && !prefs.hiddenSections.includes(id));
    }
    if (analyticsFocus === 'net') {
      const netAllow = new Set<AnalyticsSectionId>([
        'summary',
        'net_trend_chart',
        'income_expense_chart',
        'monthly_comparison',
        'annual_overview',
      ]);
      return prefs.sectionOrder.filter((id) => netAllow.has(id) && !prefs.hiddenSections.includes(id));
    }
    const modeAllow: Record<AnalyticsDisplayMode, Set<AnalyticsSectionId>> = {
      overview: new Set(['summary', 'insights', 'income_expense_chart', 'net_trend_chart', 'category_donut', 'budget_vs_actual', 'daily_dashboard']),
      comparison: new Set(['monthly_comparison', 'category_comparison', 'annual_overview', 'income_expense_chart', 'net_trend_chart', 'budget_vs_actual']),
      explorer: new Set(['category_donut', 'income_distribution', 'account_wise', 'heatmap', 'daily_dashboard']),
      statement: new Set(['summary', 'account_wise', 'daily_dashboard', 'annual_overview', 'audit_trail']),
    };
    const allowed = modeAllow[prefs.displayMode];
    return prefs.sectionOrder.filter((id) => allowed.has(id) && !prefs.hiddenSections.includes(id));
  }, [analyticsFocus, prefs.displayMode, prefs.sectionOrder, prefs.hiddenSections]);

  const cardCls =
    'rounded-[var(--radius-card-lg)] bg-[var(--color-bg-card)] border border-[var(--color-border-card)] shadow-[var(--card-shadow)]';
  const padCls = prefs.density === 'compact' ? 'p-3.5 sm:p-4' : 'p-4 sm:p-5';

  const toggleFold = (id: AnalyticsSectionId) => {
    const collapsed = prefs.collapsedSections.includes(id);
    const next = collapsed
      ? prefs.collapsedSections.filter((s) => s !== id)
      : [...prefs.collapsedSections, id];
    updatePrefs({ ...prefs, collapsedSections: next });
  };

  const renderCard = (
    id: AnalyticsSectionId,
    title: string,
    subtitle: string,
    icon: React.ReactNode,
    body: React.ReactNode
  ) => {
    const isFolded = prefs.collapsedSections.includes(id);
    return (
      <section key={id} className={cn(cardCls, padCls, 'space-y-3')} data-section-id={id}>
        <button
          type="button"
          onClick={() => toggleFold(id)}
          className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-wider font-heading text-[var(--color-text-primary)] flex items-center gap-2">
              {icon}
              <span className="truncate">{title}</span>
            </h2>
            <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5">{subtitle}</p>
          </div>
          <span className="w-8 h-8 rounded-[var(--radius-control)] bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] flex items-center justify-center shrink-0">
            {isFolded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </span>
        </button>
        {!isFolded && <div className="pt-2 border-t border-[var(--color-divider)]">{body}</div>}
      </section>
    );
  };

  const renderSection = (id: AnalyticsSectionId) => {
    switch (id) {
      case 'summary':
        return renderCard(
          id,
          'Financial Summary',
          `${period.label} • Transfers, card payments & investments excluded from operating expenses`,
          <Sparkles className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />,
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 af-tabular-num">
              {[
                { label: 'Income', val: fmt(summary.totalIncome), tone: 'text-[var(--color-positive)]' },
                { label: 'Gross Expenses', val: fmt(summary.grossExpenses), tone: 'text-[var(--color-negative)]' },
                { label: 'Refunds', val: fmt(summary.totalRefunds), tone: 'text-[var(--color-positive)]' },
                { label: 'Cashback', val: fmt(summary.totalCashback), tone: 'text-[var(--color-info)]' },
                { label: 'Net Spending', val: fmt(summary.netSpending), tone: 'text-[var(--color-text-primary)]' },
                { label: 'Net Cashflow', val: fmt(summary.netOperatingCashflow, true), tone: summary.netOperatingCashflow >= 0 ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]' },
                { label: 'Savings Rate', val: privacyMode ? PRIVACY_MASK : summary.savingsRate !== null ? `${summary.savingsRate}%` : 'N/A', tone: 'text-[var(--color-accent-primary)]' },
                { label: 'Transactions', val: String(summary.transactionCount), tone: 'text-[var(--color-text-primary)]' },
                { label: 'Avg / Active Day', val: fmt(summary.avgDailySpendingActive), tone: 'text-[var(--color-text-secondary)]' },
                { label: 'Avg / Expense Tx', val: fmt(summary.avgExpenseTransaction), tone: 'text-[var(--color-text-secondary)]' },
              ].map((kpi) => (
                <div key={kpi.label} className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--color-text-muted)] font-semibold">{kpi.label}</div>
                  <div className={cn('text-sm sm:text-base font-semibold mt-0.5', kpi.tone)}>{kpi.val}</div>
                </div>
              ))}
            </div>
            <div className="text-[10.5px] text-[var(--color-text-dim)] flex flex-wrap items-center gap-x-3 gap-y-1 af-tabular-num">
              <span>Tracking Only: {summary.trackingOnlyCount}</span>
              <span>Linked Accounting: {summary.linkedAccountingCount}</span>
              <span>Transfers excluded: {summary.transferCount} ({fmt(summary.transferTotal)})</span>
              <span>Card payments excluded: {summary.cardPaymentCount}</span>
              <span>Investments excluded: {summary.investmentCount}</span>
              {summary.unresolvedCount > 0 && (
                <span className="text-[var(--color-warning)] font-semibold">Unresolved classifications: {summary.unresolvedCount}</span>
              )}
            </div>
          </div>
        );

      case 'insights':
        return renderCard(
          id,
          'Factual Observations',
          'Calculated strictly from your recorded entries — zero predictions or fabrications',
          <BarChart3 className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />,
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {insights.map((ins) => (
              <div
                key={ins.id}
                className={cn(
                  'p-2.5 rounded-[var(--radius-control)] border text-xs leading-relaxed',
                  ins.tone === 'positive'
                    ? 'bg-[var(--color-positive-soft)] border-[var(--color-positive-border)] text-[var(--color-text-primary)]'
                    : ins.tone === 'warning'
                    ? 'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)] text-[var(--color-text-primary)]'
                    : 'bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
                )}
              >
                {ins.text}
              </div>
            ))}
          </div>
        );

      case 'income_expense_chart':
        return renderCard(
          id,
          'Monthly Income & Expense',
          'Grouped bar comparison across months — tap a bar to inspect transactions',
          <TrendingUp className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />,
          <MonthlyIncomeExpenseChart
            data={monthlySeries}
            range={prefs.incomeExpenseRange}
            onRangeChange={(r) => updatePrefs({ ...prefs, incomeExpenseRange: r })}
            onSelectMonth={(m) => openDrilldown({ start: m.startDate, end: m.endDate })}
            privacyMode={privacyMode}
            compact={prefs.density === 'compact'}
          />
        );

      case 'net_trend_chart':
        return renderCard(
          id,
          'Monthly Net Cashflow Trend',
          'Operating surplus vs. deficit with zero reference line',
          <TrendingDown className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />,
          <MonthlyNetCashflowChart
            data={monthlySeries}
            chartType={prefs.trendChartType}
            onChartTypeChange={(t) => updatePrefs({ ...prefs, trendChartType: t })}
            privacyMode={privacyMode}
            compact={prefs.density === 'compact'}
          />
        );

      case 'category_donut':
        return renderCard(
          id,
          'Expense Category Donut',
          'Interactive spending breakdown with stable colors & expandable Others',
          <PieChartIcon className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />,
          <CategoryDonutChart
            title="Expense Distribution"
            total={expenseDist.total}
            items={expenseDist.items}
            privacyMode={privacyMode}
            onDrillCategory={(cat, sub) =>
              openDrilldown({
                type: 'EXPENSE',
                category: cat,
                subcategory: sub,
                start: prefs.periodPreset === 'all_time' ? undefined : period.startDate,
                end: prefs.periodPreset === 'all_time' ? undefined : period.endDate,
              })
            }
            emptyMessage="No expenses recorded in this period."
          />
        );

      case 'income_distribution':
        return renderCard(
          id,
          'Income Source Distribution',
          'Actual configured income categories only (transfers & redemptions excluded)',
          <Coins className="w-4 h-4 text-[var(--color-positive)] shrink-0" />,
          <CategoryDonutChart
            title="Income Distribution"
            total={incomeDist.total}
            items={incomeDist.items}
            privacyMode={privacyMode}
            onDrillCategory={(cat, sub) =>
              openDrilldown({
                type: 'INCOME',
                category: cat,
                subcategory: sub,
                start: prefs.periodPreset === 'all_time' ? undefined : period.startDate,
                end: prefs.periodPreset === 'all_time' ? undefined : period.endDate,
              })
            }
            emptyMessage="No income transactions recorded in this period."
          />
        );

      case 'category_comparison':
        return renderCard(
          id,
          'Category Comparison',
          `${MONTH_NAMES_SHORT[anchorDate.getMonth()]} ${anchorDate.getFullYear()} vs previous month`,
          <Layers className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />,
          <CategoryComparisonChart
            rows={categoryComp.rows}
            highestIncrease={categoryComp.highestIncrease}
            highestDecrease={categoryComp.highestDecrease}
            currentLabel={anchorMonthKey.slice(5) + '/' + anchorMonthKey.slice(2, 4)}
            previousLabel={prevMonthKey.slice(5) + '/' + prevMonthKey.slice(2, 4)}
            privacyMode={privacyMode}
            onDrillCategory={(cat) => openDrilldown({ type: 'EXPENSE', category: cat })}
          />
        );

      case 'monthly_comparison':
        return renderCard(
          id,
          'Monthly Comparison Dashboard',
          `${comparison.primaryLabel} vs ${comparison.baselineLabel}`,
          <BarChart3 className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />,
          <div className="space-y-3" data-testid="cf02-monthly-comparison">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap gap-1">
                {([
                  { id: 'previous_month', label: 'vs Prev Month' },
                  { id: 'same_month_last_year', label: 'vs Same Month Last Year' },
                  { id: 'historical_avg', label: 'vs Historical Avg' },
                  { id: 'custom_month', label: 'Custom Month' },
                ] as const).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    id={`cf02-comp-mode-${m.id}`}
                    onClick={() => setComparisonMode(m.id)}
                    className={cn(
                      'px-2.5 py-1 min-h-[30px] rounded-[var(--radius-control)] border text-[11px] font-semibold cursor-pointer',
                      comparisonMode === m.id
                        ? 'bg-[var(--color-accent-primary)] border-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                        : 'bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--color-text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={matchElapsedDays}
                  onChange={(e) => setMatchElapsedDays(e.target.checked)}
                  className="accent-[var(--color-accent-primary)]"
                />
                <span>Match elapsed days (MTD)</span>
              </label>
            </div>

            {comparisonMode === 'custom_month' && availableMonths.length > 0 && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[var(--color-text-muted)]">Compare against:</span>
                <select
                  value={customBaselineMonth}
                  onChange={(e) => setCustomBaselineMonth(e.target.value)}
                  className="px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)]"
                >
                  {availableMonths.map((mk) => <option key={mk} value={mk}>{mk}</option>)}
                </select>
              </div>
            )}

            <div className="overflow-x-auto rounded-[var(--radius-control)] border border-[var(--color-border-subtle)]">
              <table className="w-full text-[11px] sm:text-xs af-tabular-num border-collapse">
                <thead className="bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)] uppercase text-[10px]">
                  <tr>
                    <th className="text-left px-2.5 py-2 whitespace-nowrap">Metric</th>
                    <th className="text-right px-2 py-2 whitespace-nowrap">Current</th>
                    <th className="text-right px-2 py-2 whitespace-nowrap">Baseline</th>
                    <th className="text-right px-2.5 py-2 whitespace-nowrap">Change</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-divider)]">
                  {comparison.metrics.map((m) => (
                    <tr key={m.key}>
                      <td className="px-2.5 py-2 font-medium text-[var(--color-text-primary)] whitespace-nowrap">{m.label}</td>
                      <td className="px-2 py-2 text-right font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                        {m.current === null
                          ? 'N/A'
                          : m.isCurrency
                          ? fmt(m.current)
                          : m.isPercent
                          ? privacyMode ? PRIVACY_MASK : `${m.current}%`
                          : String(m.current)}
                      </td>
                      <td className="px-2 py-2 text-right text-[var(--color-text-muted)] whitespace-nowrap">
                        {m.baseline === null
                          ? 'No data'
                          : m.isCurrency
                          ? fmt(m.baseline)
                          : m.isPercent
                          ? privacyMode ? PRIVACY_MASK : `${m.baseline}%`
                          : String(m.baseline)}
                      </td>
                      <td className="px-2.5 py-2 text-right whitespace-nowrap">
                        {privacyMode ? (
                          PRIVACY_MASK
                        ) : m.absDelta === null ? (
                          <span className="text-[var(--color-text-dim)]">{m.baselineNote || 'N/A'}</span>
                        ) : (
                          <span className="font-semibold">
                            {m.isCurrency ? fmt(m.absDelta, true) : m.baselineNote || `${m.absDelta > 0 ? '+' : ''}${m.absDelta}`}
                            {m.pctDelta !== null && (
                              <span className="ml-1 text-[10px] text-[var(--color-text-muted)]">
                                ({m.pctDelta > 0 ? '+' : ''}{m.pctDelta}%)
                              </span>
                            )}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );

      case 'annual_overview':
        return renderCard(
          id,
          'Annual Financial Overview',
          annualOverview.label,
          <Calendar className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />,
          <div className="space-y-3" data-testid="cf02-annual-overview">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="inline-flex items-center gap-1 p-0.5 rounded-[var(--radius-control)] bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
                {(['indian_fy', 'calendar'] as AnnualYearMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    id={`cf02-annual-mode-${m}`}
                    onClick={() => updatePrefs({ ...prefs, annualMode: m })}
                    className={cn(
                      'px-2.5 py-1 rounded-[calc(var(--radius-control)-2px)] text-[10.5px] font-semibold cursor-pointer',
                      prefs.annualMode === m
                        ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                        : 'text-[var(--color-text-secondary)]'
                    )}
                  >
                    {m === 'indian_fy' ? 'Indian FY (Apr–Mar)' : 'Calendar Year'}
                  </button>
                ))}
              </div>
              <select
                value={annualYear}
                onChange={(e) => setAnnualYear(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)]"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {prefs.annualMode === 'indian_fy' ? `FY ${y}-${String(y + 1).slice(-2)}` : String(y)}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 af-tabular-num">
              <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
                <div className="text-[10px] uppercase text-[var(--color-text-muted)] font-semibold">Annual Income</div>
                <div className="text-sm font-semibold text-[var(--color-positive)]">{fmt(annualOverview.totalIncome)}</div>
              </div>
              <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
                <div className="text-[10px] uppercase text-[var(--color-text-muted)] font-semibold">Annual Expenses</div>
                <div className="text-sm font-semibold text-[var(--color-negative)]">{fmt(annualOverview.totalExpenses)}</div>
              </div>
              <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
                <div className="text-[10px] uppercase text-[var(--color-text-muted)] font-semibold">Net Surplus</div>
                <div className="text-sm font-semibold text-[var(--color-accent-primary)]">{fmt(annualOverview.totalNetSurplus, true)}</div>
              </div>
              <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
                <div className="text-[10px] uppercase text-[var(--color-text-muted)] font-semibold">Recorded Months</div>
                <div className="text-sm font-semibold text-[var(--color-text-primary)]">{annualOverview.recordedMonthCount} / 12</div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-[var(--radius-control)] border border-[var(--color-border-subtle)]">
              <table className="w-full text-[11px] af-tabular-num border-collapse">
                <thead className="bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)] uppercase text-[10px]">
                  <tr>
                    <th className="text-left px-2.5 py-2 whitespace-nowrap">Month</th>
                    <th className="text-right px-2 py-2 whitespace-nowrap">Income</th>
                    <th className="text-right px-2 py-2 whitespace-nowrap">Expenses</th>
                    <th className="text-right px-2.5 py-2 whitespace-nowrap">Net</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-divider)]">
                  {annualOverview.months.map((m) => (
                    <tr
                      key={m.monthKey}
                      onClick={() => openDrilldown({ start: m.startDate, end: m.endDate })}
                      className="hover:bg-[var(--color-bg-hover)] cursor-pointer"
                    >
                      <td className="px-2.5 py-1.5 font-medium text-[var(--color-text-primary)] whitespace-nowrap">
                        {m.shortLabel}
                        {!m.hasData && <span className="ml-1.5 text-[9.5px] text-[var(--color-text-dim)]">(No data)</span>}
                      </td>
                      <td className="px-2 py-1.5 text-right text-[var(--color-positive)] whitespace-nowrap">{m.hasData ? fmt(m.income) : '—'}</td>
                      <td className="px-2 py-1.5 text-right text-[var(--color-negative)] whitespace-nowrap">{m.hasData ? fmt(m.expenses) : '—'}</td>
                      <td className={cn('px-2.5 py-1.5 text-right font-semibold whitespace-nowrap', m.netCashflow >= 0 ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]')}>
                        {m.hasData ? fmt(m.netCashflow, true) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );

      case 'daily_dashboard':
        return renderCard(
          id,
          'Daily Spending Dashboard',
          `Active-day avg: ${fmt(dailyStats.activeDayAverage)} (${dailyStats.activeSpendDayCount} spend days) • Calendar-day avg: ${fmt(dailyStats.calendarDayAverage)} (${dailyStats.calendarDays} days)`,
          <Calendar className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />,
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 af-tabular-num text-xs">
              <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
                <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Highest Spend Day</div>
                <div className="font-semibold text-[var(--color-negative)]">
                  {dailyStats.peakSpendingDay ? `${dailyStats.peakSpendingDay.shortLabel} (${fmt(dailyStats.peakSpendingDay.expenses)})` : '—'}
                </div>
              </div>
              <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
                <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Lowest Spend Day</div>
                <div className="font-semibold text-[var(--color-positive)]">
                  {dailyStats.lowestSpendingDay ? `${dailyStats.lowestSpendingDay.shortLabel} (${fmt(dailyStats.lowestSpendingDay.expenses)})` : '—'}
                </div>
              </div>
              <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
                <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Active-Day Avg</div>
                <div className="font-semibold text-[var(--color-text-primary)]">{fmt(dailyStats.activeDayAverage)}</div>
              </div>
              <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
                <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Calendar-Day Avg</div>
                <div className="font-semibold text-[var(--color-text-primary)]">{fmt(dailyStats.calendarDayAverage)}</div>
              </div>
            </div>

            {dailyStats.rows.length > 0 && (
              <div className="overflow-x-auto max-h-64 overflow-y-auto rounded-[var(--radius-control)] border border-[var(--color-border-subtle)]">
                <table className="w-full text-[11px] sm:text-xs af-tabular-num border-collapse">
                  <thead className="bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)] uppercase text-[10px] sticky top-0">
                    <tr>
                      <th className="text-left px-2.5 py-2 whitespace-nowrap">Date</th>
                      <th className="text-right px-2 py-2 whitespace-nowrap">Income</th>
                      <th className="text-right px-2 py-2 whitespace-nowrap">Expenses</th>
                      <th className="text-right px-2.5 py-2 whitespace-nowrap">Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-divider)]">
                    {[...dailyStats.rows].reverse().map((r) => (
                      <tr key={r.date} onClick={() => openDrilldown({ start: r.date, end: r.date })} className="hover:bg-[var(--color-bg-hover)] cursor-pointer">
                        <td className="px-2.5 py-1.5 font-medium text-[var(--color-text-primary)] whitespace-nowrap">{r.shortLabel}</td>
                        <td className="px-2 py-1.5 text-right text-[var(--color-positive)] whitespace-nowrap">{r.income > 0 ? fmt(r.income) : '—'}</td>
                        <td className="px-2 py-1.5 text-right text-[var(--color-negative)] whitespace-nowrap">{r.expenses > 0 ? fmt(r.expenses) : '—'}</td>
                        <td className={cn('px-2.5 py-1.5 text-right font-semibold whitespace-nowrap', r.net >= 0 ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]')}>{fmt(r.net, true)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );

      case 'heatmap':
        return renderCard(
          id,
          'Spending Calendar Heatmap',
          'Non-color intensity scale (L0–L4) with accessible table alternative',
          <Calendar className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />,
          <SpendingCalendarHeatmap
            scope={prefs.heatmapScope}
            onScopeChange={(s) => updatePrefs({ ...prefs, heatmapScope: s })}
            anchorYear={anchorDate.getFullYear()}
            anchorMonthIdx={anchorDate.getMonth()}
            dailyRows={heatmapDailyRows}
            privacyMode={privacyMode}
            onSelectDay={(d) => openDrilldown({ start: d, end: d })}
          />
        );

      case 'account_wise':
        return renderCard(
          id,
          'Account-Wise Cashflow',
          'Recorded cashflow movement per account — does NOT represent live bank balance',
          <Wallet className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />,
          <AccountWiseCashflowPanel
            rows={accountRows}
            privacyMode={privacyMode}
            onDrillAccount={(acc) => openDrilldown({ account: acc })}
          />
        );

      case 'audit_trail':
        return renderCard(
          id,
          'Transaction Statement & Audit Trail',
          `Showing ${Math.min(auditVisibleLimit, periodTxs.length)} of ${periodTxs.length} records`,
          <ShieldCheck className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />,
          <div className="space-y-2">
            <div className="flex justify-end">
              <button
                type="button"
                id="audit-trail-export-csv"
                onClick={handleExportCsv}
                disabled={periodTxs.length === 0}
                className="af-btn-secondary px-3 min-h-[34px] rounded-[var(--radius-control)] text-xs font-semibold cursor-pointer disabled:opacity-45"
              >
                Export CSV Statement
              </button>
            </div>
            {periodTxs.slice(0, auditVisibleLimit).map((tx, idx, slice) => {
              const showDate = idx === 0 || slice[idx - 1].date !== tx.date;
              return (
                <React.Fragment key={tx.id}>
                  {showDate && (
                    <div className="pt-2 first:pt-0 text-[11px] font-semibold text-[var(--color-text-secondary)] border-b border-[var(--color-divider)] flex justify-between">
                      <span>{formatDayHeading(tx.date).title}</span>
                      <span className="text-[10px] font-normal text-[var(--color-text-dim)]">{formatDayHeading(tx.date).weekday}</span>
                    </div>
                  )}
                  <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 flex items-center gap-2">
                      {tx.type === 'INCOME' ? (
                        <ArrowDownLeft className="w-4 h-4 text-[var(--color-positive)] shrink-0" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4 text-[var(--color-negative)] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="font-semibold text-[var(--color-text-primary)] truncate">
                          {privacyMode ? 'Masked Transaction' : tx.merchant || tx.description || tx.categoryName}
                        </div>
                        <div className="text-[10.5px] text-[var(--color-text-muted)] truncate">
                          {tx.categoryName || 'Uncategorized'} · {privacyMode ? 'Masked Account' : tx.paymentSourceName}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 af-tabular-num">
                      <span className={cn('font-semibold', tx.type === 'INCOME' ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]')}>
                        {fmt(tx.type === 'EXPENSE' ? -tx.amount : tx.amount, true)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setInspectingTx(tx)}
                        className="px-2 py-1 rounded border border-[var(--color-border-default)] text-[10.5px] font-semibold hover:bg-[var(--color-bg-hover)] cursor-pointer"
                      >
                        Inspect
                      </button>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
            {periodTxs.length > auditVisibleLimit && (
              <div className="pt-2 text-center">
                <button
                  type="button"
                  id="audit-trail-load-more-btn"
                  onClick={() => setAuditVisibleLimit((l) => l + 25)}
                  className="af-btn-secondary px-4 min-h-[36px] rounded-[var(--radius-control)] text-xs font-semibold cursor-pointer"
                >
                  Show {Math.min(25, periodTxs.length - auditVisibleLimit)} more
                </button>
              </div>
            )}
          </div>
        );

      case 'budget_vs_actual':
        return renderCard(
          id,
          'Budget vs. Actual (Read-Only)',
          `Configured limits compared against net operating expenses for ${period.label}`,
          <Layers className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />,
          budgetResults.length === 0 ? (
            <div className="p-4 text-xs text-[var(--color-text-muted)] text-center rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
              No active category budgets configured. Configure budgets in Budgets & Goals to track variance here.
            </div>
          ) : (
            <div className="space-y-2.5" data-testid="cf02-budget-vs-actual">
              {budgetResults.slice(0, 8).map((b) => {
                const pct = Math.min(100, Math.max(0, Math.round(b.utilizationPercentage)));
                const barTone = b.isOverBudget
                  ? 'var(--color-negative)'
                  : b.isNearLimit
                  ? 'var(--color-warning)'
                  : 'var(--color-positive)';
                return (
                  <button
                    key={b.budgetId}
                    type="button"
                    onClick={() => openDrilldown({ type: 'EXPENSE', category: b.categoryName, start: period.startDate, end: period.endDate })}
                    className="w-full text-left p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-focus)] transition-colors cursor-pointer space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[var(--color-text-primary)] truncate">{b.categoryName}</span>
                      <span className="af-tabular-num text-[var(--color-text-secondary)] shrink-0">
                        {fmt(b.netActual)} / {fmt(b.limitAmount)} ({privacyMode ? PRIVACY_MASK : `${Math.round(b.utilizationPercentage)}%`})
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[var(--color-bg-subtle)] overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: barTone }} />
                    </div>
                    <div className="flex items-center justify-between text-[10.5px] text-[var(--color-text-muted)]">
                      <span>{b.isOverBudget ? 'Over budget' : b.isNearLimit ? 'Near limit' : 'Within budget'}</span>
                      <span className="af-tabular-num">
                        {b.remainingAmount >= 0 ? `${fmt(b.remainingAmount)} left` : `${fmt(Math.abs(b.remainingAmount))} over`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5 max-w-5xl mx-auto pb-28 sm:pb-12" data-testid="cf02-intelligence-dashboard">
      {/* Header Controls */}
      <section
        className="p-4 sm:p-5 rounded-[var(--radius-card-lg)] border border-[var(--color-border-card)] shadow-[var(--card-shadow)] space-y-3.5"
        style={{ background: 'var(--gradient-hero)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--color-accent-primary)]">
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Cashflow Graphical Intelligence</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold font-heading text-[var(--color-text-primary)] tracking-tight">
              Cashflow Analytics
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenReports && (
              <button
                type="button"
                id="cf02-open-reports-btn"
                onClick={onOpenReports}
                className="af-btn-secondary px-3 min-h-[36px] rounded-[var(--radius-control)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                <span>Reports</span>
              </button>
            )}
            <button
              type="button"
              id="cf02-open-data-center-btn"
              onClick={() => navigate('/cashflow/data-management')}
              className="af-btn-secondary px-3 min-h-[36px] rounded-[var(--radius-control)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              <span>Data</span>
            </button>
            <button
              type="button"
              id="cf02-customize-btn"
              onClick={() => setIsCustomizeOpen(true)}
              className="af-btn-secondary px-3 min-h-[36px] rounded-[var(--radius-control)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Customize</span>
            </button>
          </div>
        </div>

        {/* CF 05 Primary Focus Switch: Overview · Income · Expenses · Net Cashflow */}
        <div
          role="tablist"
          aria-label="Analytics focus"
          className="grid grid-cols-4 gap-1 p-1 rounded-[var(--radius-control)] bg-[var(--color-bg-card)] border border-[var(--color-border-strong)]"
        >
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'income', label: 'Income' },
              { id: 'expenses', label: 'Expenses' },
              { id: 'net', label: 'Net Flow' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={analyticsFocus === tab.id}
              id={`cf05-focus-${tab.id}`}
              onClick={() => setAnalyticsFocus(tab.id)}
              className={cn(
                'py-1.5 min-h-[34px] rounded-[calc(var(--radius-control)-2px)] text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap px-1',
                analyticsFocus === tab.id
                  ? tab.id === 'income'
                    ? 'bg-[var(--color-positive)] text-white'
                    : 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* 4 Persisted CF 02 Display Modes (shown when Overview focus is active) */}
        {analyticsFocus === 'overview' && (
          <div
            role="tablist"
            aria-label="Analytics display mode"
            className="grid grid-cols-4 gap-1 p-1 rounded-[var(--radius-control)] bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]"
          >
            {DISPLAY_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={prefs.displayMode === m.id}
                id={`cf02-mode-${m.id}`}
                onClick={() => updatePrefs({ ...prefs, displayMode: m.id })}
                className={cn(
                  'py-1.5 min-h-[34px] rounded-[calc(var(--radius-control)-2px)] text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
                  prefs.displayMode === m.id
                    ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)] border border-[var(--color-border-highlight)]'
                    : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
        )}

        {/* 10 Period Presets + Direct Month Navigation (hidden inside dedicated Income panel which has its own FY/Annual/Monthly controls) */}
        {analyticsFocus !== 'income' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
              {PERIOD_CHIPS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  id={p.id === 'this_month' ? 'analytics-period-current' : `cf02-period-${p.id}`}
                  onClick={() => updatePrefs({ ...prefs, periodPreset: p.id })}
                  className={cn(
                    'px-2.5 py-1 min-h-[30px] rounded-[var(--radius-control)] text-[11px] font-semibold border shrink-0 cursor-pointer',
                    prefs.periodPreset === p.id
                      ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-strong)] text-[var(--color-accent-primary)]'
                      : 'bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handleShiftMonth(-1)}
                aria-label="Previous month"
                className="w-8 h-8 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold text-[var(--color-text-primary)] px-2 whitespace-nowrap">
                {MONTH_NAMES_SHORT[anchorDate.getMonth()]} {anchorDate.getFullYear()}
              </span>
              <button
                type="button"
                onClick={() => handleShiftMonth(1)}
                aria-label="Next month"
                className="w-8 h-8 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {analyticsFocus !== 'income' && prefs.periodPreset === 'custom' && (
          <div className="flex flex-wrap gap-2 text-xs pt-1">
            <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)]" />
            <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)]" />
          </div>
        )}
      </section>

      {/* Active Mode Sections or CF 05 Income Intelligence Panel */}
      {analyticsFocus === 'income' ? (
        <Suspense
          fallback={
            <div className="p-8 text-center text-xs text-[var(--color-text-muted)]">
              Loading Income Intelligence…
            </div>
          }
        >
          <IncomeIntelligencePanel
            onOpenReports={onOpenReports}
            onDrillDown={openDrilldown}
            onToast={(msg) => setNotice(msg)}
          />
        </Suspense>
      ) : (
        <div className="space-y-4">
          {visibleSectionIds.map((id) => renderSection(id))}
        </div>
      )}

      {/* Customize Drawer */}
      {isCustomizeOpen && (
        <Suspense fallback={null}>
          <Cf02CustomizationDrawer
            isOpen={isCustomizeOpen}
            onClose={() => setIsCustomizeOpen(false)}
            prefs={prefs}
            onChange={updatePrefs}
          />
        </Suspense>
      )}

      {/* Toast Feedback */}
      {notice && (
        <div
          role="status"
          className="fixed bottom-24 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[var(--color-bg-elevated)] border border-[var(--color-border-strong)] text-xs font-semibold text-[var(--color-text-primary)] shadow-[var(--card-shadow-elevated)]"
        >
          {notice}
        </div>
      )}

      {/* Transaction Audit Inspector */}
      <TransactionAuditInspectorModal
        isOpen={Boolean(inspectingTx)}
        onClose={() => setInspectingTx(null)}
        transaction={inspectingTx}
        auditEvents={auditEvents}
        balanceHistory={balanceHistory}
        khatabookEntries={khatabookEntries}
        onCopyDetails={async (tx) => {
          const ok = await copyTextSafely(formatTransactionSummaryText(tx, { privacyMode }));
          setNotice(ok ? (privacyMode ? 'Copied privacy-masked summary.' : 'Transaction details copied.') : 'Unable to copy.');
        }}
        onCopyAmount={async (tx) => {
          const ok = await copyTextSafely(formatTransactionAmountText(tx, { privacyMode }));
          setNotice(ok ? (privacyMode ? 'Copied masked amount.' : 'Amount copied.') : 'Unable to copy.');
        }}
        onFindSimilar={(tx) => {
          setInspectingTx(null);
          const q = (tx.merchant || tx.description || tx.subcategoryName || tx.categoryName || '').trim();
          openDrilldown({ search: q || undefined });
        }}
      />
    </div>
  );
};
