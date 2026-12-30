import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  AreaChart,
  Area,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { ChevronDown, ChevronUp, Table2, TrendingDown, TrendingUp } from 'lucide-react';
import { formatRupee, PRIVACY_MASK } from '../../../utils/formatters';
import { cn } from '../../../utils/cn';
import {
  MONTH_NAMES_SHORT,
  type AccountCashflowRow,
  type CategoryComparisonRow,
  type CategoryDistributionItem,
  type DailyDashboardRow,
  type MonthlyPoint,
} from '../../../services/cashflowIntelligenceService';

const formatMoney = (v: number, privacy: boolean, compact = false, signed = false) => {
  if (privacy) return `₹${PRIVACY_MASK}`;
  const prefix = signed ? (v < 0 ? '−' : v > 0 ? '+' : '') : v < 0 ? '−' : '';
  return `${prefix}${formatRupee(Math.abs(v), { compact })}`;
};

// ==========================================
// 1. MONTHLY INCOME & EXPENSE GROUPED BAR CHART
// ==========================================

interface MonthlyIncomeExpenseChartProps {
  data: MonthlyPoint[];
  range: '3m' | '6m' | '12m' | 'all' | 'custom';
  onRangeChange: (r: '3m' | '6m' | '12m' | 'all' | 'custom') => void;
  onSelectMonth: (month: MonthlyPoint) => void;
  privacyMode: boolean;
  compact?: boolean;
}

export const MonthlyIncomeExpenseChart: React.FC<MonthlyIncomeExpenseChartProps> = ({
  data,
  range,
  onRangeChange,
  onSelectMonth,
  privacyMode,
  compact,
}) => {
  const [showTable, setShowTable] = useState(false);

  return (
    <div className="space-y-3" data-testid="cf02-income-expense-chart">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Monthly chart range">
          {(['3m', '6m', '12m', 'all', 'custom'] as const).map((r) => (
            <button
              key={r}
              type="button"
              id={`cf02-ie-range-${r}`}
              onClick={() => onRangeChange(r)}
              className={cn(
                'px-2.5 py-1 min-h-[30px] rounded-[var(--radius-control)] text-[11px] font-semibold uppercase tracking-wide border transition-colors cursor-pointer',
                range === r
                  ? 'bg-[var(--color-accent-primary)] border-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                  : 'bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-hover)]'
              )}
            >
              {r === 'all' ? 'All' : r.toUpperCase()}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowTable((v) => !v)}
          className="text-[11px] font-semibold text-[var(--color-accent-primary)] inline-flex items-center gap-1 hover:underline cursor-pointer"
        >
          <Table2 className="w-3.5 h-3.5" />
          <span>{showTable ? 'Hide Table' : 'Accessible Table'}</span>
        </button>
      </div>

      <div className={cn('w-full min-w-0', compact ? 'h-48' : 'h-64')}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 10, right: 8, left: -10, bottom: 0 }}
            onClick={(state: unknown) => {
              const idx = (state as { activeTooltipIndex?: number } | null)?.activeTooltipIndex;
              if (typeof idx === 'number' && data[idx]) onSelectMonth(data[idx]);
            }}
          >
            <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="shortLabel"
              stroke="var(--chart-axis)"
              tick={{ fill: 'var(--chart-axis)', fontSize: 10.5 }}
              tickLine={false}
              axisLine={{ stroke: 'var(--chart-grid)' }}
            />
            <YAxis
              stroke="var(--chart-axis)"
              tick={{ fill: 'var(--chart-axis)', fontSize: 10.5 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: number) => (privacyMode ? '•••' : formatRupee(v, { compact: true }))}
            />
            <Tooltip
              cursor={{ fill: 'var(--color-bg-hover)' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload as MonthlyPoint;
                return (
                  <div
                    className="p-2.5 rounded-[var(--radius-control)] border shadow-[var(--card-shadow-elevated)] text-xs af-tabular-num space-y-1"
                    style={{
                      backgroundColor: 'var(--chart-tooltip-bg)',
                      borderColor: 'var(--chart-tooltip-border)',
                      color: 'var(--chart-tooltip-text)',
                    }}
                  >
                    <div className="font-semibold">{d.label} {!d.hasData && '(No data)'}</div>
                    <div className="text-[var(--color-positive)]">Income: {formatMoney(d.income, privacyMode)}</div>
                    <div className="text-[var(--color-negative)]">Expenses: {formatMoney(d.expenses, privacyMode)}</div>
                    <div className={d.netCashflow >= 0 ? 'text-[var(--color-positive)] font-semibold' : 'text-[var(--color-negative)] font-semibold'}>
                      Net: {formatMoney(d.netCashflow, privacyMode, false, true)}
                    </div>
                  </div>
                );
              }}
            />
            <Bar dataKey="income" name="Income" fill="var(--color-positive)" radius={[4, 4, 0, 0]} />
            <Bar dataKey="expenses" name="Expenses" fill="var(--color-negative)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--color-text-muted)]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[var(--color-positive)]" />
            <span>Income</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[var(--color-negative)]" />
            <span>Expenses</span>
          </span>
        </div>
        <span>Tap any month bar to inspect its transactions</span>
      </div>

      {showTable && (
        <div className="overflow-x-auto rounded-[var(--radius-control)] border border-[var(--color-border-subtle)]">
          <table className="w-full text-[11px] af-tabular-num border-collapse">
            <thead className="bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)] uppercase text-[10px]">
              <tr>
                <th className="text-left px-2.5 py-2 font-semibold">Month</th>
                <th className="text-right px-2 py-2 font-semibold">Status</th>
                <th className="text-right px-2 py-2 font-semibold">Income</th>
                <th className="text-right px-2 py-2 font-semibold">Expenses</th>
                <th className="text-right px-2.5 py-2 font-semibold">Net</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-divider)]">
              {data.map((m) => (
                <tr
                  key={m.monthKey}
                  onClick={() => onSelectMonth(m)}
                  className="hover:bg-[var(--color-bg-hover)] cursor-pointer"
                >
                  <td className="px-2.5 py-2 font-medium text-[var(--color-text-primary)] whitespace-nowrap">{m.shortLabel}</td>
                  <td className="px-2 py-2 text-right text-[var(--color-text-muted)] whitespace-nowrap">{m.hasData ? `${m.txCount} tx` : 'No data'}</td>
                  <td className="px-2 py-2 text-right text-[var(--color-positive)] whitespace-nowrap">{m.hasData ? formatMoney(m.income, privacyMode) : '—'}</td>
                  <td className="px-2 py-2 text-right text-[var(--color-negative)] whitespace-nowrap">{m.hasData ? formatMoney(m.expenses, privacyMode) : '—'}</td>
                  <td className={cn('px-2.5 py-2 text-right font-semibold whitespace-nowrap', m.netCashflow >= 0 ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]')}>
                    {m.hasData ? formatMoney(m.netCashflow, privacyMode, false, true) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// ==========================================
// 2. MONTHLY NET CASHFLOW TREND (Zero Reference Line, No Fake Interpolation)
// ==========================================

interface MonthlyNetCashflowChartProps {
  data: MonthlyPoint[];
  chartType: 'area' | 'line';
  onChartTypeChange: (t: 'area' | 'line') => void;
  privacyMode: boolean;
  compact?: boolean;
}

export const MonthlyNetCashflowChart: React.FC<MonthlyNetCashflowChartProps> = ({
  data,
  chartType,
  onChartTypeChange,
  privacyMode,
  compact,
}) => {
  const plotData = useMemo(
    () =>
      data.map((m) => ({
        ...m,
        // Use null for missing months so charts NEVER interpolate fabricated zeros
        plottedNet: m.hasData ? m.netCashflow : null,
      })),
    [data]
  );

  return (
    <div className="space-y-3" data-testid="cf02-net-trend-chart">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-[var(--color-text-muted)]">
          Missing months are left unplotted (never interpolated as ₹0)
        </span>
        <div className="inline-flex items-center gap-1 p-0.5 rounded-[var(--radius-control)] bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          {(['area', 'line'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onChartTypeChange(t)}
              className={cn(
                'px-2.5 py-1 rounded-[calc(var(--radius-control)-2px)] text-[10.5px] font-semibold uppercase cursor-pointer',
                chartType === t
                  ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
              )}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className={cn('w-full min-w-0', compact ? 'h-48' : 'h-60')}>
        <ResponsiveContainer width="100%" height="100%">
          {chartType === 'area' ? (
            <AreaChart data={plotData} margin={{ top: 10, right: 8, left: -10, bottom: 0 }}>
              <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="shortLabel" stroke="var(--chart-axis)" tick={{ fill: 'var(--chart-axis)', fontSize: 10.5 }} tickLine={false} />
              <YAxis
                stroke="var(--chart-axis)"
                tick={{ fill: 'var(--chart-axis)', fontSize: 10.5 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v: number) => (privacyMode ? '•••' : formatRupee(v, { compact: true }))}
              />
              <ReferenceLine y={0} stroke="var(--color-border-strong)" strokeWidth={1.5} strokeDasharray="4 4" />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const d = payload[0].payload as MonthlyPoint;
                  return (
                    <div
                      className="p-2.5 rounded-[var(--radius-control)] border shadow-[var(--card-shadow-elevated)] text-xs af-tabular-num"
                      style={{
                        backgroundColor: 'var(--chart-tooltip-bg)',
                        borderColor: 'var(--chart-tooltip-border)',
                        color: 'var(--chart-tooltip-text)',
                      }}
                    >
                      <div className="font-semibold">{d.label}</div>
                      {d.hasData ? (
                        <div className={d.netCashflow >= 0 ? 'text-[var(--color-positive)] font-semibold' : 'text-[var(--color-negative)] font-semibold'}>
                          Net Cashflow: {formatMoney(d.netCashflow, privacyMode, false, true)}
                        </div>
                      ) : (
                        <div className="text-[var(--color-text-muted)]">No recorded data</div>
                      )}
                    </div>
                  );
                }}
              />
              <Area
                type="linear"
                dataKey="plottedNet"
                connectNulls={false}
                stroke="var(--color-accent-primary)"
                strokeWidth={2}
                fill="var(--color-accent-primary-soft)"
                dot={(props: { cx?: number; cy?: number; payload?: MonthlyPoint; index?: number }) => {
                  const { cx, cy, payload, index } = props;
                  if (cx == null || cy == null || !payload?.hasData) return <g key={`empty-${index}`} />;
                  return (
                    <circle
                      key={`dot-${payload.monthKey}`}
                      cx={cx}
                      cy={cy}
                      r={3.5}
                      fill={payload.netCashflow >= 0 ? 'var(--color-positive)' : 'var(--color-negative)'}
                      stroke="var(--color-bg-card)"
                      strokeWidth={1.5}
                    />
                  );
                }}
              />
            </AreaChart>
          ) : (
            <LineChart data={plotData} margin={{ top: 10, right: 8, left: -10, bottom: 0 }}>
              <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="shortLabel" stroke="var(--chart-axis)" tick={{ fill: 'var(--chart-axis)', fontSize: 10.5 }} tickLine={false} />
              <YAxis
                stroke="var(--chart-axis)"
                tick={{ fill: 'var(--chart-axis)', fontSize: 10.5 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v: number) => (privacyMode ? '•••' : formatRupee(v, { compact: true }))}
              />
              <ReferenceLine y={0} stroke="var(--color-border-strong)" strokeWidth={1.5} strokeDasharray="4 4" />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const d = payload[0].payload as MonthlyPoint;
                  return (
                    <div
                      className="p-2.5 rounded-[var(--radius-control)] border shadow-[var(--card-shadow-elevated)] text-xs af-tabular-num"
                      style={{
                        backgroundColor: 'var(--chart-tooltip-bg)',
                        borderColor: 'var(--chart-tooltip-border)',
                        color: 'var(--chart-tooltip-text)',
                      }}
                    >
                      <div className="font-semibold">{d.label}</div>
                      {d.hasData ? (
                        <div className={d.netCashflow >= 0 ? 'text-[var(--color-positive)] font-semibold' : 'text-[var(--color-negative)] font-semibold'}>
                          Net Cashflow: {formatMoney(d.netCashflow, privacyMode, false, true)}
                        </div>
                      ) : (
                        <div className="text-[var(--color-text-muted)]">No recorded data</div>
                      )}
                    </div>
                  );
                }}
              />
              <Line
                type="linear"
                dataKey="plottedNet"
                connectNulls={false}
                stroke="var(--color-accent-primary)"
                strokeWidth={2}
                dot={(props: { cx?: number; cy?: number; payload?: MonthlyPoint; index?: number }) => {
                  const { cx, cy, payload, index } = props;
                  if (cx == null || cy == null || !payload?.hasData) return <g key={`empty-${index}`} />;
                  return (
                    <circle
                      key={`dot-${payload.monthKey}`}
                      cx={cx}
                      cy={cy}
                      r={4}
                      fill={payload.netCashflow >= 0 ? 'var(--color-positive)' : 'var(--color-negative)'}
                      stroke="var(--color-bg-card)"
                      strokeWidth={1.5}
                    />
                  );
                }}
              />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
};

// ==========================================
// 3. INTERACTIVE CATEGORY DONUT CHART (Expense or Income)
// ==========================================

interface CategoryDonutChartProps {
  title: string;
  total: number;
  items: CategoryDistributionItem[];
  privacyMode: boolean;
  onDrillCategory: (categoryName: string, subcategoryName?: string) => void;
  emptyMessage?: string;
}

export const CategoryDonutChart: React.FC<CategoryDonutChartProps> = ({
  title,
  total,
  items,
  privacyMode,
  onDrillCategory,
  emptyMessage = 'No records in this period.',
}) => {
  const [selectedCat, setSelectedCat] = useState<string | null>(null);
  const [expandOthers, setExpandOthers] = useState(false);

  const { chartSlices, minorItems } = useMemo(() => {
    if (items.length <= 7) {
      return { chartSlices: items, minorItems: [] as CategoryDistributionItem[] };
    }
    const major = items.slice(0, 6);
    const minor = items.slice(6);
    const minorAmount = minor.reduce((s, i) => s + i.amount, 0);
    const minorCount = minor.reduce((s, i) => s + i.count, 0);
    const minorPct = total > 0 ? Math.round((minorAmount / total) * 1000) / 10 : 0;
    return {
      chartSlices: [
        ...major,
        {
          categoryId: '__others__',
          categoryName: 'Others',
          amount: Math.round(minorAmount * 100) / 100,
          count: minorCount,
          percentage: minorPct,
          avgAmount: minorCount > 0 ? Math.round((minorAmount / minorCount) * 100) / 100 : 0,
          color: 'var(--chart-6)',
          isUnresolved: minor.some((m) => m.isUnresolved),
          subcategories: [],
        },
      ],
      minorItems: minor,
    };
  }, [items, total]);

  const activeCategory = useMemo(
    () => items.find((i) => i.categoryName === selectedCat) || null,
    [items, selectedCat]
  );

  if (items.length === 0 || total <= 0) {
    return (
      <div className="p-6 text-center rounded-[var(--radius-card)] bg-[var(--color-bg-subtle)] border border-dashed border-[var(--color-border-default)] text-xs text-[var(--color-text-muted)]">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start" data-testid={`cf02-donut-${title.toLowerCase().replace(/\s+/g, '-')}`}>
      <div className="md:col-span-5 relative h-56 min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartSlices}
              dataKey="amount"
              nameKey="categoryName"
              cx="50%"
              cy="50%"
              innerRadius={58}
              outerRadius={84}
              paddingAngle={1.5}
              onClick={(entry) => {
                const payload = (entry as { payload?: CategoryDistributionItem })?.payload || (entry as unknown as CategoryDistributionItem);
                if (!payload?.categoryId) return;
                if (payload.categoryId === '__others__') setExpandOthers((v) => !v);
                else setSelectedCat((prev) => (prev === payload.categoryName ? null : payload.categoryName));
              }}
            >
              {chartSlices.map((slice) => (
                <Cell
                  key={slice.categoryId}
                  fill={slice.color}
                  stroke="var(--color-bg-card)"
                  strokeWidth={2}
                  opacity={!selectedCat || selectedCat === slice.categoryName ? 1 : 0.4}
                  style={{ cursor: 'pointer' }}
                />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload as CategoryDistributionItem;
                return (
                  <div
                    className="p-2 rounded-[var(--radius-control)] border shadow-[var(--card-shadow-elevated)] text-xs af-tabular-num"
                    style={{
                      backgroundColor: 'var(--chart-tooltip-bg)',
                      borderColor: 'var(--chart-tooltip-border)',
                      color: 'var(--chart-tooltip-text)',
                    }}
                  >
                    <div className="font-semibold">{d.categoryName}</div>
                    <div>{formatMoney(d.amount, privacyMode)} {privacyMode ? '' : `(${d.percentage}%)`}</div>
                    <div className="text-[10.5px] text-[var(--color-text-muted)]">{d.count} tx</div>
                  </div>
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-4">
          <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-muted)] font-semibold">
            {activeCategory ? activeCategory.categoryName.slice(0, 14) : 'Total'}
          </span>
          <span className="text-base font-semibold font-heading af-tabular-num text-[var(--color-text-primary)]">
            {formatMoney(activeCategory ? activeCategory.amount : total, privacyMode, true)}
          </span>
          {activeCategory && !privacyMode && (
            <span className="text-[10px] text-[var(--color-accent-primary)] font-semibold">
              {activeCategory.percentage}%
            </span>
          )}
        </div>
      </div>

      <div className="md:col-span-7 space-y-2">
        <div className="space-y-1.5">
          {chartSlices.map((slice) => {
            const isSelected = selectedCat === slice.categoryName;
            const isOthers = slice.categoryId === '__others__';
            return (
              <button
                key={slice.categoryId}
                type="button"
                onClick={() => {
                  if (isOthers) setExpandOthers((v) => !v);
                  else setSelectedCat((prev) => (prev === slice.categoryName ? null : slice.categoryName));
                }}
                className={cn(
                  'w-full px-3 py-2 rounded-[var(--radius-control)] border text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer',
                  isSelected
                    ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-strong)]'
                    : 'bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-hover)]'
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: slice.color }} />
                  <span className="font-medium text-[var(--color-text-primary)] truncate">
                    {slice.categoryName}
                    {slice.isUnresolved && (
                      <span className="ml-1.5 text-[10px] text-[var(--color-warning)] font-semibold">(Unresolved)</span>
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0 af-tabular-num">
                  <span className="text-[10.5px] text-[var(--color-text-muted)] hidden sm:inline">
                    {slice.count} tx · Avg {formatMoney(slice.avgAmount, privacyMode)}
                  </span>
                  <span className="font-semibold text-[var(--color-text-primary)]">
                    {formatMoney(slice.amount, privacyMode)}
                  </span>
                  <span className="text-[10.5px] text-[var(--color-accent-primary)] font-semibold w-10 text-right">
                    {privacyMode ? '•••' : `${slice.percentage}%`}
                  </span>
                  {isOthers && (expandOthers ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />)}
                </div>
              </button>
            );
          })}
        </div>

        {expandOthers && minorItems.length > 0 && (
          <div className="pl-4 space-y-1 border-l-2 border-[var(--color-border-default)]">
            {minorItems.map((m) => (
              <button
                key={m.categoryId}
                type="button"
                onClick={() => onDrillCategory(m.categoryName)}
                className="w-full px-2.5 py-1.5 rounded text-xs flex items-center justify-between hover:bg-[var(--color-bg-hover)] cursor-pointer af-tabular-num"
              >
                <span className="text-[var(--color-text-secondary)] truncate">{m.categoryName} ({m.count} tx)</span>
                <span className="font-medium text-[var(--color-text-primary)]">
                  {formatMoney(m.amount, privacyMode)} {privacyMode ? '' : `(${m.percentage}%)`} →
                </span>
              </button>
            ))}
          </div>
        )}

        {activeCategory && (
          <div className="p-3 rounded-[var(--radius-control)] bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[var(--color-text-primary)]">
                {activeCategory.categoryName} Subcategories
              </span>
              <button
                type="button"
                onClick={() => onDrillCategory(activeCategory.categoryName)}
                className="text-[11px] font-semibold text-[var(--color-accent-primary)] hover:underline cursor-pointer"
              >
                View matching transactions →
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {activeCategory.subcategories.map((sub) => (
                <button
                  key={sub.subcategoryId}
                  type="button"
                  onClick={() => onDrillCategory(activeCategory.categoryName, sub.subcategoryName)}
                  className="px-2.5 py-1.5 rounded bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] hover:border-[var(--color-accent-primary)] flex items-center justify-between text-[11px] af-tabular-num cursor-pointer"
                >
                  <span className="truncate text-[var(--color-text-secondary)]">{sub.subcategoryName} ({sub.count})</span>
                  <span className="font-semibold text-[var(--color-text-primary)] shrink-0 ml-2">
                    {formatMoney(sub.amount, privacyMode)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ==========================================
// 4. CATEGORY COMPARISON HORIZONTAL BARS
// ==========================================

interface CategoryComparisonChartProps {
  rows: CategoryComparisonRow[];
  highestIncrease: CategoryComparisonRow | null;
  highestDecrease: CategoryComparisonRow | null;
  currentLabel: string;
  previousLabel: string;
  privacyMode: boolean;
  onDrillCategory: (cat: string) => void;
}

export const CategoryComparisonChart: React.FC<CategoryComparisonChartProps> = ({
  rows,
  highestIncrease,
  highestDecrease,
  currentLabel,
  previousLabel,
  privacyMode,
  onDrillCategory,
}) => {
  if (rows.length === 0) {
    return (
      <div className="p-6 text-center rounded-[var(--radius-card)] bg-[var(--color-bg-subtle)] border border-dashed border-[var(--color-border-default)] text-xs text-[var(--color-text-muted)]">
        Insufficient category data for comparison.
      </div>
    );
  }

  const maxVal = Math.max(1, ...rows.flatMap((r) => [r.currentAmount, r.previousAmount]));

  return (
    <div className="space-y-4" data-testid="cf02-category-comparison">
      {(highestIncrease || highestDecrease) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {highestIncrease && (
            <div className="p-3 rounded-[var(--radius-control)] bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-xs flex items-center gap-2.5">
              <TrendingUp className="w-4 h-4 text-[var(--color-negative)] shrink-0" />
              <div className="min-w-0">
                <div className="text-[10.5px] uppercase tracking-wider font-semibold text-[var(--color-negative)]">Highest Increase</div>
                <div className="font-semibold text-[var(--color-text-primary)] truncate">
                  {highestIncrease.categoryName}: {formatMoney(highestIncrease.absDelta, privacyMode, false, true)}
                </div>
              </div>
            </div>
          )}
          {highestDecrease && (
            <div className="p-3 rounded-[var(--radius-control)] bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] text-xs flex items-center gap-2.5">
              <TrendingDown className="w-4 h-4 text-[var(--color-positive)] shrink-0" />
              <div className="min-w-0">
                <div className="text-[10.5px] uppercase tracking-wider font-semibold text-[var(--color-positive)]">Highest Decrease</div>
                <div className="font-semibold text-[var(--color-text-primary)] truncate">
                  {highestDecrease.categoryName}: {formatMoney(highestDecrease.absDelta, privacyMode, false, true)}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="space-y-2.5">
        {rows.slice(0, 12).map((row) => (
          <button
            key={row.categoryName}
            type="button"
            onClick={() => onDrillCategory(row.categoryName)}
            className="w-full text-left p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] hover:border-[var(--color-accent-primary)] space-y-1.5 cursor-pointer transition-colors"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[var(--color-text-primary)]">{row.categoryName}</span>
              <span
                className={cn(
                  'af-tabular-num text-[11px] font-semibold',
                  row.absDelta > 0
                    ? 'text-[var(--color-negative)]'
                    : row.absDelta < 0
                    ? 'text-[var(--color-positive)]'
                    : 'text-[var(--color-text-muted)]'
                )}
              >
                {privacyMode ? PRIVACY_MASK : `${formatMoney(row.absDelta, false, false, true)} · ${row.note}`}
              </span>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[10.5px] af-tabular-num">
                <span className="w-16 text-[var(--color-text-muted)] truncate">{currentLabel}</span>
                <div className="flex-1 h-2 rounded-full bg-[var(--color-bg-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.max(2, (row.currentAmount / maxVal) * 100)}%`, backgroundColor: 'var(--color-accent-primary)' }}
                  />
                </div>
                <span className="w-20 text-right font-semibold text-[var(--color-text-primary)]">{formatMoney(row.currentAmount, privacyMode)}</span>
              </div>
              <div className="flex items-center gap-2 text-[10.5px] af-tabular-num">
                <span className="w-16 text-[var(--color-text-dim)] truncate">{previousLabel}</span>
                <div className="flex-1 h-2 rounded-full bg-[var(--color-bg-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${row.previousAmount > 0 ? Math.max(2, (row.previousAmount / maxVal) * 100) : 0}%`, backgroundColor: 'var(--color-text-dim)' }}
                  />
                </div>
                <span className="w-20 text-right text-[var(--color-text-muted)]">{formatMoney(row.previousAmount, privacyMode)}</span>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

// ==========================================
// 5. SPENDING CALENDAR HEATMAP (Monthly & Annual + Accessible Table)
// ==========================================

interface SpendingCalendarHeatmapProps {
  scope: 'month' | 'year';
  onScopeChange: (s: 'month' | 'year') => void;
  anchorYear: number;
  anchorMonthIdx: number; // 0-based
  dailyRows: DailyDashboardRow[];
  privacyMode: boolean;
  onSelectDay: (dateIso: string) => void;
}

const HEAT_BG: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'var(--color-bg-subtle)',
  1: 'rgba(180, 131, 73, 0.20)',
  2: 'rgba(180, 131, 73, 0.42)',
  3: 'rgba(180, 90, 62, 0.65)',
  4: 'rgba(155, 48, 56, 0.88)',
};

export const SpendingCalendarHeatmap: React.FC<SpendingCalendarHeatmapProps> = ({
  scope,
  onScopeChange,
  anchorYear,
  anchorMonthIdx,
  dailyRows,
  privacyMode,
  onSelectDay,
}) => {
  const [showTable, setShowTable] = useState(false);

  const rowMap = useMemo(() => new Map(dailyRows.map((r) => [r.date, r])), [dailyRows]);

  const monthCells = useMemo(() => {
    const first = new Date(anchorYear, anchorMonthIdx, 1);
    const daysInMonth = new Date(anchorYear, anchorMonthIdx + 1, 0).getDate();
    const startOffset = (first.getDay() + 6) % 7; // Mon=0
    const cells: { empty: boolean; day?: number; date?: string; row?: DailyDashboardRow }[] = [];
    for (let i = 0; i < startOffset; i++) cells.push({ empty: true });
    for (let d = 1; d <= daysInMonth; d++) {
      const date = `${anchorYear}-${String(anchorMonthIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ empty: false, day: d, date, row: rowMap.get(date) });
    }
    return cells;
  }, [anchorYear, anchorMonthIdx, rowMap]);

  const yearMonths = useMemo(() => {
    return Array.from({ length: 12 }, (_, mIdx) => {
      const days = new Date(anchorYear, mIdx + 1, 0).getDate();
      const cells = Array.from({ length: days }, (_, di) => {
        const d = di + 1;
        const date = `${anchorYear}-${String(mIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        return { date, day: d, row: rowMap.get(date) };
      });
      return { mIdx, name: MONTH_NAMES_SHORT[mIdx], cells };
    });
  }, [anchorYear, rowMap]);

  return (
    <div className="space-y-3" data-testid="cf02-spending-heatmap">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 p-0.5 rounded-[var(--radius-control)] bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          {(['month', 'year'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onScopeChange(s)}
              className={cn(
                'px-2.5 py-1 rounded-[calc(var(--radius-control)-2px)] text-[10.5px] font-semibold uppercase cursor-pointer',
                scope === s
                  ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
              )}
            >
              {s === 'month' ? `${MONTH_NAMES_SHORT[anchorMonthIdx]} ${anchorYear}` : `Year ${anchorYear}`}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowTable((v) => !v)}
          className="text-[11px] font-semibold text-[var(--color-accent-primary)] inline-flex items-center gap-1 hover:underline cursor-pointer"
        >
          <Table2 className="w-3.5 h-3.5" />
          <span>{showTable ? 'Hide Table' : 'Accessible Table'}</span>
        </button>
      </div>

      {scope === 'month' ? (
        <div className="space-y-1.5">
          <div className="grid grid-cols-7 gap-1 text-[10px] font-semibold uppercase text-[var(--color-text-muted)] text-center">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {monthCells.map((cell, idx) => {
              if (cell.empty || !cell.date) {
                return <div key={`pad-${idx}`} className="h-11 sm:h-12" />;
              }
              const cellDate = cell.date;
              return (
                <button
                  key={cellDate}
                  type="button"
                  onClick={() => onSelectDay(cellDate)}
                  title={
                    privacyMode
                      ? `${cell.date} — Level ${cell.row?.intensityLevel || 0}`
                      : `${cell.date}: ${formatRupee(cell.row?.expenses || 0)}`
                  }
                  className="h-11 sm:h-12 rounded-[var(--radius-control)] border border-[var(--color-border-subtle)] hover:border-[var(--color-accent-primary)] flex flex-col items-center justify-center p-0.5 text-[10.5px] af-tabular-num cursor-pointer transition-colors"
                  style={{
                    backgroundColor: HEAT_BG[cell.row?.intensityLevel || 0],
                    color: (cell.row?.intensityLevel || 0) >= 3 ? '#ffffff' : 'var(--color-text-primary)',
                  }}
                >
                  <span className="font-semibold leading-none">{cell.day}</span>
                  <span className="text-[9px] leading-tight mt-0.5 opacity-90">
                    {cell.row && cell.row.expenses > 0
                      ? privacyMode
                        ? `L${cell.row.intensityLevel}`
                        : formatRupee(cell.row.expenses, { compact: true })
                      : '·'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          {yearMonths.map((ym) => (
            <div key={ym.name} className="p-2 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] space-y-1.5">
              <div className="text-[10.5px] font-semibold text-[var(--color-text-secondary)]">{ym.name}</div>
              <div className="grid grid-cols-7 gap-0.5">
                {ym.cells.map((c) => (
                  <button
                    key={c.date}
                    type="button"
                    onClick={() => onSelectDay(c.date)}
                    aria-label={privacyMode ? `${c.date} level ${c.row?.intensityLevel || 0}` : `${c.date} ${formatRupee(c.row?.expenses || 0)}`}
                    title={privacyMode ? `${c.date} (L${c.row?.intensityLevel || 0})` : `${c.date}: ${formatRupee(c.row?.expenses || 0)}`}
                    className="w-full aspect-square rounded-[2px] border border-[var(--color-border-subtle)] cursor-pointer hover:border-[var(--color-accent-primary)]"
                    style={{ backgroundColor: HEAT_BG[c.row?.intensityLevel || 0] }}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-[var(--color-text-muted)]">
        <span>Intensity (non-color level):</span>
        {([0, 1, 2, 3, 4] as const).map((lvl) => (
          <span key={lvl} className="inline-flex items-center gap-1">
            <span
              className="w-3 h-3 rounded-sm border border-[var(--color-border-subtle)]"
              style={{ backgroundColor: HEAT_BG[lvl] }}
            />
            <span>L{lvl}{lvl === 0 ? ' None' : lvl === 4 ? ' Peak' : ''}</span>
          </span>
        ))}
      </div>

      {showTable && (
        <div className="overflow-x-auto max-h-56 overflow-y-auto rounded-[var(--radius-control)] border border-[var(--color-border-subtle)]">
          <table className="w-full text-[11px] af-tabular-num border-collapse">
            <thead className="bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)] uppercase text-[10px] sticky top-0">
              <tr>
                <th className="text-left px-2.5 py-2">Date</th>
                <th className="text-center px-2 py-2">Level</th>
                <th className="text-right px-2 py-2">Expenses</th>
                <th className="text-right px-2.5 py-2">Tx</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-divider)]">
              {dailyRows.map((r) => (
                <tr key={r.date} onClick={() => onSelectDay(r.date)} className="hover:bg-[var(--color-bg-hover)] cursor-pointer">
                  <td className="px-2.5 py-1.5 font-medium text-[var(--color-text-primary)]">{r.date}</td>
                  <td className="px-2 py-1.5 text-center text-[var(--color-text-secondary)]">L{r.intensityLevel}</td>
                  <td className="px-2 py-1.5 text-right text-[var(--color-negative)]">{formatMoney(r.expenses, privacyMode)}</td>
                  <td className="px-2.5 py-1.5 text-right text-[var(--color-text-muted)]">{r.txCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// ==========================================
// 6. ACCOUNT-WISE CASHFLOW PANEL
// ==========================================

interface AccountWiseCashflowPanelProps {
  rows: AccountCashflowRow[];
  privacyMode: boolean;
  onDrillAccount: (accountName: string) => void;
}

export const AccountWiseCashflowPanel: React.FC<AccountWiseCashflowPanelProps> = ({
  rows,
  privacyMode,
  onDrillAccount,
}) => {
  if (rows.length === 0) {
    return (
      <div className="p-6 text-center rounded-[var(--radius-card)] bg-[var(--color-bg-subtle)] border border-dashed border-[var(--color-border-default)] text-xs text-[var(--color-text-muted)]">
        No account-level income or expense movements in this period.
      </div>
    );
  }

  return (
    <div className="space-y-3" data-testid="cf02-account-wise">
      <div className="h-56 w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows.slice(0, 8)} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
            <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="accountName"
              stroke="var(--chart-axis)"
              tick={{ fill: 'var(--chart-axis)', fontSize: 10 }}
              tickFormatter={(v: string) => (privacyMode ? 'Acct' : v.length > 10 ? `${v.slice(0, 9)}…` : v)}
            />
            <YAxis
              stroke="var(--chart-axis)"
              tick={{ fill: 'var(--chart-axis)', fontSize: 10 }}
              tickFormatter={(v: number) => (privacyMode ? '•••' : formatRupee(v, { compact: true }))}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload as AccountCashflowRow;
                return (
                  <div
                    className="p-2.5 rounded-[var(--radius-control)] border shadow-[var(--card-shadow-elevated)] text-xs af-tabular-num space-y-0.5"
                    style={{
                      backgroundColor: 'var(--chart-tooltip-bg)',
                      borderColor: 'var(--chart-tooltip-border)',
                      color: 'var(--chart-tooltip-text)',
                    }}
                  >
                    <div className="font-semibold">{privacyMode ? 'Masked Account' : d.accountName}</div>
                    <div className="text-[var(--color-positive)]">In: {formatMoney(d.income, privacyMode)}</div>
                    <div className="text-[var(--color-negative)]">Out: {formatMoney(d.expenses, privacyMode)}</div>
                    <div className="font-semibold">Net: {formatMoney(d.netMovement, privacyMode, false, true)}</div>
                  </div>
                );
              }}
            />
            <Bar dataKey="income" name="Income" fill="var(--color-positive)" radius={[4, 4, 0, 0]} />
            <Bar dataKey="expenses" name="Expenses" fill="var(--color-negative)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="overflow-x-auto rounded-[var(--radius-control)] border border-[var(--color-border-subtle)]">
        <table className="w-full text-[11px] sm:text-xs af-tabular-num border-collapse">
          <thead className="bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)] uppercase text-[10px]">
            <tr>
              <th className="text-left px-2.5 py-2 whitespace-nowrap">Account</th>
              <th className="hidden sm:table-cell text-left px-2 py-2 whitespace-nowrap">Status</th>
              <th className="text-right px-2 py-2 whitespace-nowrap">In</th>
              <th className="text-right px-2 py-2 whitespace-nowrap">Out</th>
              <th className="text-right px-2.5 py-2 whitespace-nowrap">Net</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-divider)]">
            {rows.map((r) => (
              <tr
                key={r.accountKey}
                onClick={() => onDrillAccount(r.accountName)}
                className="hover:bg-[var(--color-bg-hover)] cursor-pointer"
              >
                <td className="px-2.5 py-2 font-medium text-[var(--color-text-primary)] whitespace-nowrap">
                  <div>{privacyMode ? 'Masked Account' : r.accountName}</div>
                  <div className="text-[9.5px] text-[var(--color-text-dim)] sm:hidden uppercase">{r.origin} · {r.txCount} tx</div>
                </td>
                <td className="hidden sm:table-cell px-2 py-2 uppercase text-[10px] text-[var(--color-text-muted)] whitespace-nowrap">
                  {r.origin} · {r.txCount} tx
                </td>
                <td className="px-2 py-2 text-right text-[var(--color-positive)] whitespace-nowrap">
                  {r.income > 0 ? formatMoney(r.income, privacyMode) : '—'}
                </td>
                <td className="px-2 py-2 text-right text-[var(--color-negative)] whitespace-nowrap">
                  {r.expenses > 0 ? formatMoney(r.expenses, privacyMode) : '—'}
                </td>
                <td className={cn('px-2.5 py-2 text-right font-semibold whitespace-nowrap', r.netMovement >= 0 ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]')}>
                  {formatMoney(r.netMovement, privacyMode, false, true)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
