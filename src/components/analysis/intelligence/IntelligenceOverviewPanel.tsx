import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import type {
  ComprehensiveFinancialIntelligence,
  IntelligenceSectionId,
} from '../../../utils/financialIntelligence';
import {
  formatRupee,
  formatSignedPercentage,
  formatSignedRupee,
  getGlobalDisplayPreferences,
  PRIVACY_MASK,
} from '../../../utils/formatters';
import { ChartTooltipCard, useChartTheme } from '../../ui/ChartTheme';

interface Props {
  data: ComprehensiveFinancialIntelligence;
  onJumpToSection: (id: IntelligenceSectionId) => void;
}

export const IntelligenceOverviewPanel: React.FC<Props> = ({ data, onJumpToSection }) => {
  const chart = useChartTheme();
  const isPrivate = getGlobalDisplayPreferences().privacyMode;
  const { overview, cashflowSection, period } = data;

  const monthlyData = cashflowSection.monthlyBuckets.slice(-12);
  const axisFmt = (val: number) =>
    isPrivate ? PRIVACY_MASK : formatRupee(val, { compact: true, maskIfPrivate: false });

  const comparisonRows = [
    {
      label: 'Actual Income',
      current: formatRupee(overview.periodIncome),
      previous: period.previousLabel ? formatRupee(overview.prevIncome) : '—',
      change: formatSignedPercentage(overview.incomeDeltaPctVsPrev, { unavailableLabel: 'N/A' }),
      positive: (overview.incomeDeltaPctVsPrev ?? 0) >= 0,
    },
    {
      label: 'Net Consumption Spending',
      current: formatRupee(overview.periodNetExpense),
      previous: period.previousLabel ? formatRupee(overview.prevNetExpense) : '—',
      change: formatSignedPercentage(overview.expenseDeltaPctVsPrev, { unavailableLabel: 'N/A' }),
      positive: (overview.expenseDeltaPctVsPrev ?? 0) <= 0,
    },
    {
      label: 'Operating Surplus',
      current: formatSignedRupee(overview.periodSurplus),
      previous: period.previousLabel ? formatSignedRupee(overview.prevSurplus) : '—',
      change: overview.surplusDeltaVsPrev !== null ? formatSignedRupee(overview.surplusDeltaVsPrev) : 'N/A',
      positive: (overview.surplusDeltaVsPrev ?? 0) >= 0,
    },
    {
      label: 'Capital Allocated (Investments)',
      current: formatRupee(overview.periodInvestments),
      previous: '—',
      change: 'Not consumption',
      positive: true,
    },
    {
      label: 'Debt Repaid (Card Payments)',
      current: formatRupee(overview.periodCardPayments),
      previous: '—',
      change: 'NW-neutral',
      positive: true,
    },
  ];

  return (
    <div className="space-y-5" id="intel-panel-overview">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Period Statement Comparison */}
        <div className="lg:col-span-6 space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading text-sm font-semibold text-[var(--color-text-primary)]">
              Period Summary Statement
            </h3>
            <span className="text-[11px] text-[var(--color-text-muted)]">
              {period.previousLabel ? `vs ${period.previousLabel}` : 'No baseline'}
            </span>
          </div>

          <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] overflow-hidden">
            {/* Mobile compact stacked ledger (< sm) */}
            <div className="sm:hidden divide-y divide-[var(--color-divider)] af-tabular-num">
              {comparisonRows.map((row) => (
                <div key={row.label} className="px-3 py-2.5 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--color-text-primary)] leading-snug">
                      {row.label}
                    </span>
                    <span className="text-xs font-semibold text-[var(--color-text-primary)] whitespace-nowrap shrink-0">
                      {row.current}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-[var(--color-text-muted)]">Prior: {row.previous}</span>
                    <span
                      className="font-medium whitespace-nowrap"
                      style={{
                        color:
                          row.change === 'N/A' || row.change === 'NW-neutral' || row.change === 'Not consumption'
                            ? 'var(--color-text-muted)'
                            : row.positive
                            ? 'var(--color-positive)'
                            : 'var(--color-negative)',
                      }}
                    >
                      {row.change}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop/Tablet 4-column table (sm+) */}
            <table className="hidden sm:table w-full text-xs text-left">
              <thead className="border-b border-[var(--color-divider)] text-[10px] uppercase tracking-wider text-[var(--color-text-muted)]">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Metric</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Current</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Prior</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Shift</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-divider)] af-tabular-num">
                {comparisonRows.map((row) => (
                  <tr key={row.label}>
                    <td className="px-3 py-2.5 text-[var(--color-text-primary)] font-medium">
                      {row.label}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                      {row.current}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[var(--color-text-muted)] whitespace-nowrap">
                      {row.previous}
                    </td>
                    <td
                      className="px-3 py-2.5 text-right font-medium whitespace-nowrap"
                      style={{
                        color:
                          row.change === 'N/A' || row.change === 'NW-neutral' || row.change === 'Not consumption'
                            ? 'var(--color-text-muted)'
                            : row.positive
                            ? 'var(--color-positive)'
                            : 'var(--color-negative)',
                      }}
                    >
                      {row.change}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {(
              [
                ['net_worth', 'Net Worth Trend'],
                ['spending', 'Spending Drill-Down'],
                ['wealth', 'ASBA Reconciliation'],
                ['credit', 'Credit Pools'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onJumpToSection(id)}
                className="af-btn-secondary min-h-[34px] px-3 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{label}</span>
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>

        {/* Right: Monthly Income vs Net Spending Chart */}
        <div className="lg:col-span-6 space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading text-sm font-semibold text-[var(--color-text-primary)]">
              Income vs Net Spending Trajectory
            </h3>
            <span className="text-[11px] text-[var(--color-text-muted)]">
              {monthlyData.length} {monthlyData.length === 1 ? 'month' : 'months'}
            </span>
          </div>

          {monthlyData.length === 0 ? (
            <div className="h-[220px] rounded-xl border border-dashed border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] flex items-center justify-center p-4 text-center text-xs text-[var(--color-text-muted)]">
              No income or expense transactions recorded in this reporting period.
            </div>
          ) : (
            <div className="h-[220px] w-full rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] p-2.5">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 8, right: 8, left: -6, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: chart.axis, fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={axisFmt} tick={{ fill: chart.axis, fontSize: 10 }} axisLine={false} tickLine={false} width={58} />
                  <Tooltip
                    cursor={{ fill: chart.cursorFill, radius: 6 }}
                    content={(props) => (
                      <ChartTooltipCard
                        active={props.active}
                        label={props.label}
                        payload={props.payload as never}
                        formatValue={(v) => formatRupee(Number(v))}
                      />
                    )}
                  />
                  <Bar dataKey="income" name="Actual Income" fill={chart.positive} radius={[4, 4, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="netExpense" name="Net Spending" fill={chart.negative} radius={[4, 4, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
