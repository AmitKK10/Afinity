import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Activity } from 'lucide-react';
import { FinancialSnapshot } from '../../types';
import { formatRupee, formatPercentage } from '../../utils/formatters';
import { generate30DayNetWorthTrajectory } from '../../utils/trajectoryUtils';
import { useChartTheme } from '../ui/ChartTheme';
import { FinancialCard } from '../ui/FinancialCard';
import { cn } from '../../utils/cn';

interface NetWorthTrendChartProps {
  snapshots: FinancialSnapshot[];
  currentNetWorth?: number;
  totalAssets?: number;
  totalLiabilities?: number;
  className?: string;
}

const NetWorthTrendTooltip: React.FC<any> = ({ active, payload }) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div
        className="rounded-2xl p-3 border shadow-lg text-xs min-w-[175px]"
        style={{
          backgroundColor: 'var(--chart-tooltip-bg)',
          borderColor: 'var(--chart-tooltip-border)',
          color: 'var(--chart-tooltip-text)',
        }}
      >
        <p className="font-heading font-semibold mb-1.5 pb-1.5 border-b border-[var(--color-divider)] text-[var(--chart-tooltip-text)]">
          {data.fullName}
        </p>
        <div className="space-y-1 af-tabular-num">
          <div className="flex items-center justify-between gap-3 font-semibold text-[var(--color-accent-primary)]">
            <span>Net Worth</span>
            <span>{formatRupee(data.netWorth)}</span>
          </div>
          {data.delta !== undefined && (
            <div className="flex items-center justify-between gap-3 text-[11px]">
              <span className="text-[var(--color-text-muted)]">30D Shift</span>
              <span
                className="font-semibold"
                style={{ color: data.delta >= 0 ? 'var(--color-positive)' : 'var(--color-negative)' }}
              >
                {data.delta >= 0 ? '+' : ''}
                {formatRupee(data.delta)} ({formatPercentage(data.deltaPct, true)})
              </span>
            </div>
          )}
          <div className="flex items-center justify-between gap-3 text-[var(--color-positive)] font-medium">
            <span>Assets</span>
            <span>{formatRupee(data.assets)}</span>
          </div>
          <div className="flex items-center justify-between gap-3 text-[var(--color-negative)] font-medium">
            <span>Liabilities</span>
            <span>{formatRupee(data.liabilities)}</span>
          </div>
        </div>
      </div>
    );
  }
  return null;
};

export const NetWorthTrendChart: React.FC<NetWorthTrendChartProps> = ({
  snapshots,
  currentNetWorth,
  totalAssets,
  totalLiabilities,
  className,
}) => {
  const [viewMode, setViewMode] = useState<'30d' | 'all'>('30d');
  const chartTheme = useChartTheme();

  // Zero fabricated fallback — default to 0 when no snapshot exists
  const trajectory30D = useMemo(() => {
    const nw =
      currentNetWorth ??
      (snapshots.length > 0 ? snapshots[snapshots.length - 1].totalNetWorth ?? 0 : 0);
    return generate30DayNetWorthTrajectory(snapshots, nw, totalAssets, totalLiabilities);
  }, [snapshots, currentNetWorth, totalAssets, totalLiabilities]);

  const allTimeData = useMemo(() => {
    return snapshots.map((s) => ({
      name: s.dateString ? s.dateString.split(' ')[0] : s.date?.slice(5) || 'Snap',
      fullName: s.dateString || s.date || 'Snapshot',
      netWorth: s.totalNetWorth ?? s.netWorth ?? 0,
      assets: s.totalAssets ?? 0,
      liabilities: s.totalLiabilities ?? 0,
    }));
  }, [snapshots]);

  const chartData = useMemo(() => {
    if (viewMode === '30d') {
      return trajectory30D.points.map((p) => ({
        name: p.displayDate,
        fullName: p.displayDate,
        netWorth: p.netWorth,
        assets: p.assets,
        liabilities: p.liabilities,
        delta: p.changeFromStart,
        deltaPct: p.changePctFromStart,
      }));
    }
    return allTimeData;
  }, [viewMode, trajectory30D, allTimeData]);

  return (
    <motion.div
      data-ui-v2=""
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className={className}
    >
      <FinancialCard
        title="Net Worth Growth Trajectory"
        subtitle={
          viewMode === '30d'
            ? '30-day continuous trajectory based on recorded movements'
            : 'Historical progression across saved snapshots'
        }
        icon={<Activity className="w-5 h-5 text-[var(--color-accent-primary)]" />}
        action={
          <div className="inline-flex items-center p-1 rounded-full bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[11px]">
            <button
              type="button"
              onClick={() => setViewMode('30d')}
              className={cn(
                'px-3 py-1.5 rounded-full font-semibold transition-colors cursor-pointer',
                viewMode === '30d'
                  ? 'bg-[var(--color-accent-primary)] text-[var(--color-text-inverse)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              )}
            >
              30D Trajectory
            </button>
            <button
              type="button"
              onClick={() => setViewMode('all')}
              className={cn(
                'px-3 py-1.5 rounded-full font-semibold transition-colors cursor-pointer',
                viewMode === 'all'
                  ? 'bg-[var(--color-accent-primary)] text-[var(--color-text-inverse)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              )}
            >
              All Snapshots
            </button>
          </div>
        }
      >
        <div className="w-full h-72 pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="netWorthGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={chartTheme.series[0]} stopOpacity={0.32} />
                  <stop offset="95%" stopColor={chartTheme.series[0]} stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="assetsGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={chartTheme.positive} stopOpacity={0.18} />
                  <stop offset="95%" stopColor={chartTheme.positive} stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.grid} vertical={false} />
              <XAxis
                dataKey="name"
                stroke={chartTheme.axis}
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke={chartTheme.axis}
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={(value) => formatRupee(value, { compact: true })}
              />
              <Tooltip content={<NetWorthTrendTooltip />} />
              <Area
                type="monotone"
                dataKey="assets"
                stroke={chartTheme.positive}
                strokeWidth={1.5}
                strokeDasharray="4 4"
                fillOpacity={1}
                fill="url(#assetsGrad)"
              />
              <Area
                type="monotone"
                dataKey="netWorth"
                stroke={chartTheme.series[0]}
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#netWorthGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </FinancialCard>
    </motion.div>
  );
};
