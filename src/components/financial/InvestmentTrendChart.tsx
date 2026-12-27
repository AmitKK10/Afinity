import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { TrendingUp, ArrowUpRight, ArrowDownRight, CalendarClock } from 'lucide-react';
import { FinancialSnapshot, TimePeriod } from '../../types';
import { formatRupee, formatPercentage } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface InvestmentTrendChartProps {
  snapshots: FinancialSnapshot[];
  currentPortfolioValue?: number;
  className?: string;
}

const InvestmentTrendTooltip: React.FC<{ active?: boolean; payload?: Array<{ payload: any }> }> = ({
  active,
  payload,
}) => {
  if (!active || !payload || !payload.length) return null;
  const data = payload[0].payload;
  return (
    <div
      className="rounded-xl px-3.5 py-2.5 border shadow-lg text-xs min-w-[185px]"
      style={{
        backgroundColor: 'var(--chart-tooltip-bg)',
        borderColor: 'var(--chart-tooltip-border)',
        color: 'var(--chart-tooltip-text)',
      }}
    >
      <p
        className="font-semibold pb-1.5 mb-1.5 border-b border-[var(--color-divider)] flex items-center justify-between gap-3"
        style={{ color: 'var(--chart-tooltip-text)' }}
      >
        <span>{data.fullName}</span>
        <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-dim)]">
          Snapshot
        </span>
      </p>
      <div className="space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-4 font-semibold">
          <span className="text-[var(--color-text-muted)]">Portfolio</span>
          <span style={{ color: 'var(--chart-1)' }}>
            {formatRupee(data.investmentValue)}
          </span>
        </div>
        {data.netWorth !== undefined && (
          <div className="flex items-center justify-between gap-4 text-[11px] text-[var(--color-text-dim)]">
            <span>Net Worth</span>
            <span>{formatRupee(data.netWorth)}</span>
          </div>
        )}
      </div>
    </div>
  );
};

export const InvestmentTrendChart: React.FC<InvestmentTrendChartProps> = ({
  snapshots,
  currentPortfolioValue,
  className,
}) => {
  const [selectedPeriod, setSelectedPeriod] = useState<TimePeriod>('ALL');

  const filteredSnapshots = useMemo(() => {
    if (!snapshots || snapshots.length === 0) return [];

    const sorted = [...snapshots].sort(
      (a, b) =>
        new Date(a.timestamp || a.dateString).getTime() -
        new Date(b.timestamp || b.dateString).getTime()
    );

    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;

    let cutoffDays = Infinity;
    if (selectedPeriod === '1M') cutoffDays = 30;
    else if (selectedPeriod === '3M') cutoffDays = 90;
    else if (selectedPeriod === '6M') cutoffDays = 180;
    else if (selectedPeriod === '1Y') cutoffDays = 365;

    if (cutoffDays === Infinity) return sorted;

    const cutoffTime = now - cutoffDays * dayMs;
    const filtered = sorted.filter(
      (s) => new Date(s.timestamp || s.dateString).getTime() >= cutoffTime
    );

    return filtered;
  }, [snapshots, selectedPeriod]);

  const chartData = useMemo(() => {
    return filteredSnapshots.map((s) => {
      const parts = s.dateString.split(' ');
      const shortName = parts.length >= 2 ? `${parts[1]} ${parts[0]}` : s.dateString;
      return {
        name: shortName,
        fullName: s.dateString,
        investmentValue: Number(s.investmentTotal || 0),
        netWorth: Number(s.totalNetWorth || 0),
      };
    });
  }, [filteredSnapshots]);

  const hasEnoughHistory = chartData.length >= 2;

  const periodGrowth = useMemo(() => {
    if (!hasEnoughHistory) return { amount: 0, percentage: 0, isPositive: true };
    const first = chartData[0].investmentValue;
    const last = chartData[chartData.length - 1].investmentValue;
    const diff = last - first;
    const pct = first > 0 ? (diff / first) * 100 : 0;
    return {
      amount: diff,
      percentage: pct,
      isPositive: diff >= 0,
    };
  }, [chartData, hasEnoughHistory]);

  const periods: TimePeriod[] = ['1M', '3M', '6M', '1Y', 'ALL'];

  return (
    <section
      id="investment-portfolio-trend-card"
      className={cn('af-card rounded-2xl p-5 sm:p-6 space-y-4', className)}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--color-divider)]">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[var(--color-accent-primary-hover)]" />
            <h3 className="text-[15px] font-display font-medium text-[var(--color-text-primary)] tracking-tight">
              Portfolio Valuation History
            </h3>
          </div>
          <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
            Derived strictly from recorded financial snapshots
          </p>
        </div>

        {/* Underline Period Tabs */}
        <div className="flex items-center gap-1 self-start sm:self-center border-b border-[var(--color-divider)] sm:border-none">
          {periods.map((period) => {
            const active = selectedPeriod === period;
            return (
              <button
                key={period}
                type="button"
                id={`trend-period-${period}`}
                onClick={() => setSelectedPeriod(period)}
                className={cn(
                  'px-2.5 min-h-[34px] text-xs font-semibold rounded-lg transition-colors cursor-pointer',
                  active
                    ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)]'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)]'
                )}
              >
                {period}
              </button>
            );
          })}
        </div>
      </div>

      {/* Period Change Strip */}
      {hasEnoughHistory && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums">
          <span className="text-[var(--color-text-dim)]">
            {selectedPeriod === 'ALL' ? 'Recorded change:' : `${selectedPeriod} change:`}
          </span>
          <span
            className={cn(
              'inline-flex items-center gap-1 font-semibold',
              periodGrowth.isPositive
                ? 'text-[var(--color-positive)]'
                : 'text-[var(--color-negative)]'
            )}
          >
            {periodGrowth.isPositive ? (
              <ArrowUpRight className="w-3.5 h-3.5" />
            ) : (
              <ArrowDownRight className="w-3.5 h-3.5" />
            )}
            <span>{formatRupee(periodGrowth.amount, { showSign: true })}</span>
            <span className="font-medium opacity-90">
              ({formatPercentage(periodGrowth.percentage, true)})
            </span>
          </span>
          <span className="text-[11px] text-[var(--color-text-dim)]">
            across {chartData.length} snapshots
          </span>
        </div>
      )}

      {/* Chart or Honest Unavailable State */}
      {hasEnoughHistory ? (
        <div className="h-56 sm:h-64 w-full pt-1">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{ top: 10, right: 10, left: -12, bottom: 0 }}
            >
              <defs>
                <linearGradient id="afInvestmentTrendGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.0} />
                </linearGradient>
              </defs>

              <CartesianGrid
                strokeDasharray="3 4"
                stroke="var(--chart-grid)"
                vertical={false}
              />

              <XAxis
                dataKey="name"
                stroke="var(--chart-axis)"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: 'var(--chart-grid)' }}
              />

              <YAxis
                stroke="var(--chart-axis)"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={(value) => formatRupee(Number(value), { compact: true })}
              />

              <Tooltip content={<InvestmentTrendTooltip />} />

              <Area
                type="monotone"
                dataKey="investmentValue"
                stroke="var(--chart-1)"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#afInvestmentTrendGrad)"
                activeDot={{ r: 4, fill: 'var(--chart-1)', stroke: 'var(--color-bg-card)', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="py-10 px-4 text-center rounded-xl border border-dashed border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] space-y-2">
          <CalendarClock className="w-5 h-5 text-[var(--color-text-dim)] mx-auto" />
          <p className="text-sm font-medium text-[var(--color-text-primary)]">
            {snapshots.length === 0
              ? 'Historical trend not yet captured'
              : selectedPeriod !== 'ALL'
              ? `Insufficient snapshots in ${selectedPeriod}`
              : 'At least two snapshots are required to plot a trend'}
          </p>
          <p className="text-xs text-[var(--color-text-muted)] max-w-md mx-auto">
            Afinity never fabricates historical curves. Capture snapshots over time to compare valuation progression.
            {currentPortfolioValue !== undefined && currentPortfolioValue > 0 && (
              <span className="block mt-1.5 text-[var(--color-text-secondary)] tabular-nums">
                Current valuation: <strong>{formatRupee(currentPortfolioValue)}</strong>
              </span>
            )}
          </p>
        </div>
      )}
    </section>
  );
};
