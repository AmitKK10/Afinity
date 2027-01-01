import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Info,
  Landmark,
  Layers,
  Search,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFinancialData } from '../../../context/FinancialDataContext';
import { formatRupee, getGlobalDisplayPreferences, PRIVACY_MASK } from '../../../utils/formatters';
import { cn } from '../../../utils/cn';
import {
  getAvailableYears,
  getIndianFinancialYearStartYear,
  MONTH_NAMES_SHORT,
  type AnnualYearMode,
} from '../../../services/cashflowIntelligenceService';
import {
  buildIncomeIntelligenceCsv,
  computeIncomeIntelligenceReport,
  INCOME_CLASSIFICATION_LABELS,
  type IncomeClassification,
} from '../../../services/incomeIntelligenceService';

interface IncomeIntelligencePanelProps {
  onOpenReports?: () => void;
  onDrillDown?: (params: Record<string, string | undefined>) => void;
  onToast?: (msg: string) => void;
}

type IncomeViewPeriod = 'monthly' | AnnualYearMode | 'custom';
type SortField = 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc';

export const IncomeIntelligencePanel: React.FC<IncomeIntelligencePanelProps> = ({
  onOpenReports,
  onDrillDown,
  onToast,
}) => {
  const { cashflowTransactions = [] } = useFinancialData();
  const privacyMode = Boolean(getGlobalDisplayPreferences().privacyMode);

  const now = new Date();
  const [periodMode, setPeriodMode] = useState<IncomeViewPeriod>('indian_fy');
  const [anchorYear, setAnchorYear] = useState<number>(() => getIndianFinancialYearStartYear(now));
  const [anchorMonthIdx, setAnchorMonthIdx] = useState<number>(() => now.getMonth());
  const [customStart, setCustomStart] = useState(`${now.getFullYear()}-01-01`);
  const [customEnd, setCustomEnd] = useState(`${now.getFullYear()}-12-31`);

  const [expandedCat, setExpandedCat] = useState<string | null>(null);
  const [includeNonOperatingInExplorer, setIncludeNonOperatingInExplorer] = useState(false);
  const [explorerQuery, setExplorerQuery] = useState('');
  const [explorerClassFilter, setExplorerClassFilter] = useState<'ALL' | IncomeClassification>('ALL');
  const [sortBy, setSortBy] = useState<SortField>('date_desc');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const availableYears = useMemo(
    () => getAvailableYears(cashflowTransactions, now.getFullYear()),
    [cashflowTransactions]
  );

  const report = useMemo(
    () =>
      computeIncomeIntelligenceReport(cashflowTransactions, {
        mode: periodMode,
        anchorYear,
        anchorMonthIdx,
        customStart,
        customEnd,
      }),
    [cashflowTransactions, periodMode, anchorYear, anchorMonthIdx, customStart, customEnd]
  );

  const fmt = (v: number, signed = false) => {
    if (privacyMode) return `₹${PRIVACY_MASK}`;
    if (signed) return `${v < 0 ? '−' : v > 0 ? '+' : ''}${formatRupee(Math.abs(v))}`;
    return formatRupee(v);
  };

  const explorerRecords = useMemo(() => {
    const q = explorerQuery.trim().toLowerCase();
    const base = report.allClassifiedRecords.filter((rec) => {
      if (rec.classification === 'internal_transfer') return false;
      if (!includeNonOperatingInExplorer && !rec.isOperatingIncome) return false;
      if (explorerClassFilter !== 'ALL' && rec.classification !== explorerClassFilter) return false;
      if (q) {
        const tx = rec.transaction;
        const hay = [
          tx.merchant,
          tx.description,
          tx.categoryName,
          tx.subcategoryName,
          tx.paymentSourceName,
          tx.sourceAccountName,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...base].sort((a, b) => {
      if (sortBy === 'date_asc') return (a.transaction.date || '').localeCompare(b.transaction.date || '');
      if (sortBy === 'amount_desc') return Number(b.transaction.amount || 0) - Number(a.transaction.amount || 0);
      if (sortBy === 'amount_asc') return Number(a.transaction.amount || 0) - Number(b.transaction.amount || 0);
      return (b.transaction.date || '').localeCompare(a.transaction.date || '');
    });
  }, [report.allClassifiedRecords, includeNonOperatingInExplorer, explorerClassFilter, explorerQuery, sortBy]);

  const totalPages = Math.max(1, Math.ceil(explorerRecords.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRecords = explorerRecords.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleExportCsv = () => {
    const csv = buildIncomeIntelligenceCsv(report.allClassifiedRecords, {
      maskValues: privacyMode,
      includeNonOperating: includeNonOperatingInExplorer,
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Afinity_Income_${report.startDate}_to_${report.endDate}${privacyMode ? '_masked' : ''}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onToast?.(privacyMode ? 'Exported masked Income CSV.' : 'Exported formula-safe Income CSV.');
  };

  const shiftMonth = (delta: number) => {
    const dt = new Date(anchorYear, anchorMonthIdx + delta, 1);
    setAnchorYear(dt.getFullYear());
    setAnchorMonthIdx(dt.getMonth());
  };

  const cardCls =
    'rounded-[var(--radius-card-lg)] bg-[var(--color-bg-card)] border border-[var(--color-border-card)] shadow-[var(--card-shadow)] p-4 sm:p-5';

  return (
    <div className="space-y-4 sm:space-y-5" data-testid="cf05-income-intelligence">
      {/* Period Selector Banner */}
      <section className={cn(cardCls, 'space-y-3')}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--color-positive)] flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Income Intelligence</span>
            </div>
            <h2 className="text-lg sm:text-xl font-semibold font-heading text-[var(--color-text-primary)]">
              {report.periodLabel}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              id="cf05-export-income-csv-btn"
              onClick={handleExportCsv}
              className="af-btn-secondary px-3 min-h-[34px] rounded-[var(--radius-control)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[var(--color-positive)]" />
              <span>Export CSV</span>
            </button>
            {onOpenReports && (
              <button
                type="button"
                id="cf05-open-income-reports-btn"
                onClick={onOpenReports}
                className="af-btn-secondary px-3 min-h-[34px] rounded-[var(--radius-control)] text-xs font-semibold cursor-pointer"
              >
                PDF Statement
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'monthly', label: 'Monthly' },
                { id: 'indian_fy', label: 'Indian FY (Apr–Mar)' },
                { id: 'calendar', label: 'Calendar Year' },
                { id: 'custom', label: 'Custom' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                id={`cf05-period-${opt.id}`}
                onClick={() => {
                  setPeriodMode(opt.id);
                  if (opt.id === 'indian_fy') setAnchorYear(getIndianFinancialYearStartYear(now));
                  setPage(1);
                }}
                className={cn(
                  'px-2.5 py-1.5 min-h-[32px] rounded-[var(--radius-control)] text-[11px] font-semibold border cursor-pointer whitespace-nowrap',
                  periodMode === opt.id
                    ? 'bg-[var(--color-accent-primary)] border-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                    : 'bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {periodMode === 'monthly' && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="w-8 h-8 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold px-2 whitespace-nowrap">
                {MONTH_NAMES_SHORT[anchorMonthIdx]} {anchorYear}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="w-8 h-8 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {(periodMode === 'indian_fy' || periodMode === 'calendar') && (
            <select
              value={anchorYear}
              aria-label="Select income year"
              onChange={(e) => {
                setAnchorYear(Number(e.target.value));
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)]"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {periodMode === 'indian_fy' ? `FY ${y}-${String(y + 1).slice(-2)}` : String(y)}
                </option>
              ))}
            </select>
          )}
        </div>

        {periodMode === 'custom' && (
          <div className="flex flex-wrap gap-2 text-xs">
            <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)]">
              <span className="text-[var(--color-text-muted)]">From</span>
              <input
                type="date"
                value={customStart}
                onChange={(e) => {
                  setCustomStart(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent text-[var(--color-text-primary)]"
              />
            </label>
            <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)]">
              <span className="text-[var(--color-text-muted)]">To</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => {
                  setCustomEnd(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent text-[var(--color-text-primary)]"
              />
            </label>
          </div>
        )}
      </section>

      {/* Primary KPI Grid */}
      <section className={cn(cardCls, 'space-y-3')}>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 af-tabular-num">
          <div className="p-3 rounded-[var(--radius-control)] bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)]">
            <div className="text-[10px] uppercase tracking-wider text-[var(--color-text-muted)] font-semibold">
              Operating Income
            </div>
            <div className="text-base sm:text-lg font-semibold text-[var(--color-positive)] mt-0.5">
              {fmt(report.kpis.totalOperatingIncome)}
            </div>
            <div className="text-[10px] text-[var(--color-text-muted)] mt-0.5">
              {report.kpis.operatingTxCount} credit{report.kpis.operatingTxCount === 1 ? '' : 's'}
            </div>
          </div>

          <div className="p-3 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
            <div className="text-[10px] uppercase tracking-wider text-[var(--color-text-muted)] font-semibold">
              Non-Op Inflows
            </div>
            <div className="text-base sm:text-lg font-semibold text-[var(--color-text-primary)] mt-0.5">
              {fmt(report.kpis.nonOperatingInflows)}
            </div>
            <div className="text-[10px] text-[var(--color-text-muted)] mt-0.5">
              Refunds, cashback, settlements
            </div>
          </div>

          <div className="p-3 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
            <div className="text-[10px] uppercase tracking-wider text-[var(--color-text-muted)] font-semibold">
              Avg / Active Month
            </div>
            <div className="text-base sm:text-lg font-semibold text-[var(--color-text-primary)] mt-0.5">
              {fmt(report.kpis.avgMonthlyIncome)}
            </div>
            <div className="text-[10px] text-[var(--color-text-muted)] mt-0.5">
              Median {fmt(report.kpis.medianMonthlyIncome)}
            </div>
          </div>

          <div className="p-3 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
            <div className="text-[10px] uppercase tracking-wider text-[var(--color-text-muted)] font-semibold">
              Expense Coverage
            </div>
            <div className="text-base sm:text-lg font-semibold text-[var(--color-accent-primary)] mt-0.5">
              {privacyMode
                ? PRIVACY_MASK
                : report.kpis.expenseCoverageRatio !== null
                ? `${report.kpis.expenseCoverageRatio.toFixed(2)}×`
                : 'N/A'}
            </div>
            <div className="text-[10px] text-[var(--color-text-muted)] mt-0.5">
              Savings {privacyMode ? PRIVACY_MASK : report.kpis.savingsRate !== null ? `${report.kpis.savingsRate}%` : 'N/A'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10.5px] text-[var(--color-text-dim)] af-tabular-num">
          <span>Salary / Recurring: <strong className="text-[var(--color-text-secondary)]">{fmt(report.kpis.salaryReceived)}</strong></span>
          <span>Linked: {report.kpis.linkedCount}</span>
          <span>Tracking Only: {report.kpis.trackingOnlyCount}</span>
          <span>Imported: {report.kpis.importedCount}</span>
          <span>Internal Transfers Excluded: {fmt(report.kpis.excludedInternalTransfers)}</span>
        </div>

        {report.comparisonMetrics.length > 0 && (
          <div className="pt-2.5 border-t border-[var(--color-divider)] grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] af-tabular-num">
            {report.comparisonMetrics.map((m) => (
              <div key={m.key} className="space-y-0.5">
                <div className="text-[10px] text-[var(--color-text-muted)]">{m.label} ({report.comparisonLabel})</div>
                <div className="font-semibold text-[var(--color-text-primary)]">
                  {privacyMode
                    ? PRIVACY_MASK
                    : m.absDelta === null
                    ? m.baselineNote || 'No baseline'
                    : `${m.isCurrency ? fmt(m.absDelta, true) : (m.absDelta > 0 ? '+' : '') + m.absDelta}${
                        m.pctDelta !== null ? ` (${m.pctDelta > 0 ? '+' : ''}${m.pctDelta}%)` : m.baselineNote ? ` · ${m.baselineNote}` : ''
                      }`}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Monthly Trend Chart */}
      <section className={cn(cardCls, 'space-y-3')}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-wider font-heading flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[var(--color-positive)]" />
              <span>Monthly Income Trend</span>
            </h3>
            <p className="text-[11px] text-[var(--color-text-muted)]">
              Operating income vs non-operating inflows (internal transfers excluded)
            </p>
          </div>
          <div className="flex items-center gap-3 text-[10.5px] af-tabular-num text-[var(--color-text-muted)]">
            {report.kpis.peakMonth && (
              <span>Peak: <strong className="text-[var(--color-positive)]">{report.kpis.peakMonth.shortLabel} ({fmt(report.kpis.peakMonth.operatingIncome)})</strong></span>
            )}
          </div>
        </div>

        <div className="h-[230px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={report.monthlySeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-divider)" vertical={false} />
              <XAxis
                dataKey="shortLabel"
                tick={{ fontSize: 10, fill: 'var(--color-text-muted)' }}
                axisLine={{ stroke: 'var(--color-divider)' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 10, fill: 'var(--color-text-muted)' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => (privacyMode ? '•' : v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
              />
              <Tooltip
                cursor={{ fill: 'var(--color-bg-subtle)', opacity: 0.5 }}
                contentStyle={{
                  backgroundColor: 'var(--color-bg-elevated)',
                  borderColor: 'var(--color-border-strong)',
                  borderRadius: '10px',
                  fontSize: '11px',
                }}
                formatter={(value: unknown, name: unknown) => [
                  fmt(Number(value || 0)),
                  String(name) === 'operatingIncome' ? 'Operating Income' : 'Non-Op Inflows',
                ]}
              />
              <Bar dataKey="operatingIncome" stackId="inc" fill="var(--color-positive)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="nonOperatingInflows" stackId="inc" fill="var(--color-accent-primary)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Classification Transparency + Category Drill-Down */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Category Drill-Down */}
        <section className={cn(cardCls, 'space-y-3')} data-testid="cf05-income-categories">
          <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-wider font-heading flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-[var(--color-accent-primary)]" />
            <span>Income Categories ({report.categories.length})</span>
          </h3>
          {report.categories.length === 0 ? (
            <p className="text-xs text-[var(--color-text-muted)] py-6 text-center">
              No operating income recorded in this period.
            </p>
          ) : (
            <div className="space-y-2">
              {report.categories.map((cat) => {
                const open = expandedCat === cat.categoryId;
                return (
                  <div
                    key={cat.categoryId}
                    className="rounded-[var(--radius-control)] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedCat(open ? null : cat.categoryId)}
                      className="w-full p-2.5 text-left space-y-1.5 cursor-pointer hover:bg-[var(--color-bg-hover)] transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[var(--color-text-primary)] flex items-center gap-2 truncate">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                          <span className="truncate">{cat.categoryName}</span>
                          <span className="text-[10px] text-[var(--color-text-dim)] font-normal">({cat.count})</span>
                        </span>
                        <span className="af-tabular-num font-semibold text-[var(--color-positive)] shrink-0 flex items-center gap-1">
                          <span>{fmt(cat.amount)}</span>
                          <span className="text-[10px] text-[var(--color-text-muted)]">
                            {privacyMode ? '' : `${cat.percentage}%`}
                          </span>
                          {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--color-bg-subtle)] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${Math.min(100, cat.percentage)}%`, backgroundColor: cat.color }}
                        />
                      </div>
                    </button>
                    {open && (
                      <div className="px-3 pb-2.5 pt-1 border-t border-[var(--color-divider)] space-y-1 text-[11px]">
                        {cat.subcategories.map((sub) => (
                          <div key={sub.subcategoryId} className="flex items-center justify-between gap-2 af-tabular-num">
                            <span className="text-[var(--color-text-secondary)] truncate">
                              {sub.subcategoryName} ({sub.count})
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onDrillDown?.({
                                  type: 'INCOME',
                                  category: cat.categoryName,
                                  subcategory: sub.subcategoryName === 'General' ? undefined : sub.subcategoryName,
                                  start: report.startDate,
                                  end: report.endDate,
                                })
                              }
                              className="font-semibold text-[var(--color-text-primary)] hover:underline cursor-pointer"
                            >
                              {fmt(sub.amount)}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Classification & Account Breakdown */}
        <div className="space-y-4">
          <section className={cn(cardCls, 'space-y-2.5')}>
            <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-wider font-heading flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[var(--color-accent-primary)]" />
              <span>Inflow Classification</span>
            </h3>
            {report.classificationBreakdown.length === 0 ? (
              <p className="text-xs text-[var(--color-text-muted)] py-3">No inflows recorded.</p>
            ) : (
              <div className="divide-y divide-[var(--color-divider)] text-xs af-tabular-num">
                {report.classificationBreakdown.map((item) => (
                  <div key={item.classification} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-medium text-[var(--color-text-primary)]">{item.label}</span>
                      <span className="ml-1.5 text-[10px] text-[var(--color-text-dim)]">
                        {item.count} tx · {item.isOperatingIncome ? 'Counted' : 'Separated'}
                      </span>
                    </div>
                    <span className={cn('font-semibold shrink-0', item.isOperatingIncome ? 'text-[var(--color-positive)]' : 'text-[var(--color-text-secondary)]')}>
                      {fmt(item.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className={cn(cardCls, 'space-y-2.5')}>
            <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-wider font-heading flex items-center gap-1.5">
              <Landmark className="w-4 h-4 text-[var(--color-accent-primary)]" />
              <span>Account-Wise Income</span>
            </h3>
            <p className="text-[10.5px] text-[var(--color-text-dim)] flex items-center gap-1">
              <Info className="w-3 h-3 shrink-0" /> Recorded inflows only — never represents live bank balance.
            </p>
            {report.accounts.length === 0 ? (
              <p className="text-xs text-[var(--color-text-muted)] py-2">No account inflows in this period.</p>
            ) : (
              <div className="divide-y divide-[var(--color-divider)] text-xs af-tabular-num">
                {report.accounts.map((acc) => (
                  <div key={acc.accountKey} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium text-[var(--color-text-primary)] truncate">
                        {privacyMode ? 'Masked Account' : acc.accountName}
                      </div>
                      <div className="text-[10px] text-[var(--color-text-dim)]">
                        {acc.linkedCount > 0 && `${acc.linkedCount} linked `}
                        {acc.trackingOnlyCount > 0 && `${acc.trackingOnlyCount} tracking `}
                        {acc.importedCount > 0 && `${acc.importedCount} imported`}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-semibold text-[var(--color-positive)]">{fmt(acc.operatingIncome)}</div>
                      {acc.nonOperatingInflows > 0 && (
                        <div className="text-[10px] text-[var(--color-text-dim)]">+{fmt(acc.nonOperatingInflows)} non-op</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Salary & Recurring Received vs Expected */}
      {report.recurringTracker.length > 0 && (
        <section className={cn(cardCls, 'space-y-3')}>
          <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-wider font-heading">
            Salary &amp; Recurring Income (Received vs. Historical Median)
          </h3>
          <div className="overflow-x-auto rounded-[var(--radius-control)] border border-[var(--color-border-subtle)]">
            <table className="w-full text-[11px] sm:text-xs af-tabular-num border-collapse">
              <thead className="bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)] uppercase text-[10px]">
                <tr>
                  <th className="text-left px-3 py-2">Source</th>
                  <th className="text-right px-2 py-2">Median / Mo</th>
                  <th className="text-right px-2 py-2">Received</th>
                  <th className="text-right px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-divider)]">
                {report.recurringTracker.map((entry) => (
                  <tr key={entry.sourceKey}>
                    <td className="px-3 py-2 font-medium text-[var(--color-text-primary)]">
                      {privacyMode ? 'Masked Source' : entry.sourceLabel}
                      <span className="ml-1.5 text-[10px] text-[var(--color-text-dim)]">({entry.monthsObserved} mo)</span>
                    </td>
                    <td className="px-2 py-2 text-right text-[var(--color-text-muted)]">{fmt(entry.expectedMonthlyAmount)}</td>
                    <td className="px-2 py-2 text-right font-semibold text-[var(--color-positive)]">{fmt(entry.receivedInPeriod)}</td>
                    <td className="px-3 py-2 text-right capitalize font-semibold">
                      <span
                        className={cn(
                          entry.status === 'received' || entry.status === 'above_expected'
                            ? 'text-[var(--color-positive)]'
                            : entry.status === 'partial'
                            ? 'text-[var(--color-warning)]'
                            : 'text-[var(--color-text-muted)]'
                        )}
                      >
                        {entry.status.replace('_', ' ')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Income-Only Transaction Explorer */}
      <section className={cn(cardCls, 'space-y-3')} data-testid="cf05-income-transaction-explorer">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-wider font-heading flex items-center gap-1.5">
            <ArrowDownLeft className="w-4 h-4 text-[var(--color-positive)]" />
            <span>Income Transaction Explorer ({explorerRecords.length})</span>
          </h3>
          <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--color-text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={includeNonOperatingInExplorer}
              onChange={(e) => {
                setIncludeNonOperatingInExplorer(e.target.checked);
                setPage(1);
              }}
              className="accent-[var(--color-accent-primary)]"
            />
            <span>Include non-operating inflows</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--color-text-dim)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={explorerQuery}
              onChange={(e) => {
                setExplorerQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search source, category, account…"
              className="w-full h-9 pl-8 pr-3 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)]"
            />
          </div>
          <select
            value={explorerClassFilter}
            onChange={(e) => {
              setExplorerClassFilter(e.target.value as 'ALL' | IncomeClassification);
              setPage(1);
            }}
            className="h-9 px-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)]"
          >
            <option value="ALL">All Classifications</option>
            {Object.entries(INCOME_CLASSIFICATION_LABELS)
              .filter(([k]) => k !== 'internal_transfer')
              .map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortField)}
            className="h-9 px-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)]"
          >
            <option value="date_desc">Newest First</option>
            <option value="date_asc">Oldest First</option>
            <option value="amount_desc">Highest Amount</option>
            <option value="amount_asc">Lowest Amount</option>
          </select>
        </div>

        {pagedRecords.length === 0 ? (
          <p className="text-xs text-[var(--color-text-muted)] text-center py-6">
            No matching income transactions found.
          </p>
        ) : (
          <div className="divide-y divide-[var(--color-divider)] border-t border-[var(--color-divider)]">
            {pagedRecords.map((rec) => {
              const tx = rec.transaction;
              return (
                <div key={tx.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--color-text-primary)] truncate">
                      {privacyMode ? 'Masked Credit' : tx.merchant || tx.description || tx.categoryName || 'Income'}
                    </div>
                    <div className="text-[10.5px] text-[var(--color-text-muted)] truncate">
                      {tx.date} · {tx.categoryName || 'Uncategorized'} · {INCOME_CLASSIFICATION_LABELS[rec.classification]} ·{' '}
                      {privacyMode ? 'Masked Account' : tx.paymentSourceName || tx.sourceAccountName || '—'}
                    </div>
                  </div>
                  <div className="text-right shrink-0 af-tabular-num">
                    <div className={cn('font-semibold', rec.isOperatingIncome ? 'text-[var(--color-positive)]' : 'text-[var(--color-text-secondary)]')}>
                      +{fmt(Number(tx.amount || 0))}
                    </div>
                    <div className="text-[9.5px] text-[var(--color-text-dim)]">
                      {rec.originKind === 'linked' ? 'Linked' : rec.originKind === 'imported_tracking' ? 'Imported' : 'Tracking'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-2 text-[11px] text-[var(--color-text-muted)]">
            <span>
              Page {safePage} of {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded border border-[var(--color-border-default)] disabled:opacity-40 cursor-pointer"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-2.5 py-1 rounded border border-[var(--color-border-default)] disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
