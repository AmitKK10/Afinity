import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';
import { Calendar, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { FinancialSnapshot } from '../../types';
import { generate30DayNetWorthTrajectory, TrajectoryPoint } from '../../utils/trajectoryUtils';
import { formatRupee, formatPercentage } from '../../utils/formatters';
import { useChartTheme } from '../ui/ChartTheme';
import { cn } from '../../utils/cn';

interface NetWorthMiniTrendSparklineProps {
  netWorth: number;
  snapshots?: FinancialSnapshot[];
  totalAssets?: number;
  totalLiabilities?: number;
  variant?: 'hero-inline' | 'card' | 'compact';
  showStats?: boolean;
  height?: number;
  className?: string;
}

const SparklineTooltip: React.FC<any> = ({ active, payload }) => {
  if (active && payload && payload.length) {
    const data: TrajectoryPoint = payload[0].payload;
    const isUp = data.changeFromStart >= 0;
    return (
      <div
        className="rounded-xl p-2.5 border shadow-lg text-xs min-w-[160px] pointer-events-none z-50"
        style={{
          backgroundColor: 'var(--chart-tooltip-bg)',
          borderColor: 'var(--chart-tooltip-border)',
          color: 'var(--chart-tooltip-text)',
        }}
      >
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--color-divider)] text-[10px] text-[var(--color-text-muted)] font-medium">
          <span className="flex items-center gap-1">
            <Calendar className="w-3 h-3 text-[var(--color-accent-primary)]" />
            {data.displayDate}
          </span>
          <span className="af-tabular-num">Day {data.dayIndex + 1}/30</span>
        </div>
        <div className="pt-1.5 space-y-1">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] text-[var(--color-text-secondary)]">Net Worth</span>
            <span className="text-xs font-semibold af-tabular-num text-[var(--chart-tooltip-text)]">
              {formatRupee(data.netWorth)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 text-[10px]">
            <span className="text-[var(--color-text-muted)]">30D Shift</span>
            <span
              className="font-semibold af-tabular-num"
              style={{ color: isUp ? 'var(--color-positive)' : 'var(--color-negative)' }}
            >
              {isUp ? '+' : ''}
              {formatRupee(data.changeFromStart)} ({formatPercentage(data.changePctFromStart, true)})
            </span>
          </div>
        </div>
      </div>
    );
  }
  return null;
};

export const NetWorthMiniTrendSparkline: React.FC<NetWorthMiniTrendSparklineProps> = ({
  netWorth,
  snapshots = [],
  totalAssets = 0,
  totalLiabilities = 0,
  variant = 'hero-inline',
  showStats = true,
  height,
  className,
}) => {
  const [hoveredPoint, setHoveredPoint] = useState<TrajectoryPoint | null>(null);
  const chartTheme = useChartTheme();

  const trajectory = useMemo(() => {
    return generate30DayNetWorthTrajectory(snapshots, netWorth, totalAssets, totalLiabilities);
  }, [snapshots, netWorth, totalAssets, totalLiabilities]);

  const { points, startNetWorth, change30D, changePct30D, minNetWorth, maxNetWorth, isPositive } =
    trajectory;

  const chartHeight =
    height || (variant === 'compact' ? 44 : variant === 'hero-inline' ? 76 : 112);

  const gradientId = useMemo(
    () => `nwSparklineGrad_${Math.random().toString(36).substring(2, 9)}`,
    []
  );

  const strokeColor = isPositive ? chartTheme.positive : chartTheme.negative;

  if (variant === 'compact') {
    return (
      <div
        id="net-worth-sparkline-compact"
        data-ui-v2=""
        className={cn('relative w-full overflow-hidden', className)}
      >
        <div style={{ height: chartHeight }} className="w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={points}
              margin={{ top: 2, right: 2, left: 2, bottom: 2 }}
              onMouseMove={(e: any) => {
                if (e?.activePayload?.[0]?.payload) {
                  setHoveredPoint(e.activePayload[0].payload);
                }
              }}
              onMouseLeave={() => setHoveredPoint(null)}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={strokeColor} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={strokeColor} stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <YAxis domain={['dataMin - 1000', 'dataMax + 1000']} hide />
              <Tooltip content={<SparklineTooltip />} isAnimationActive={false} />
              <Area
                type="monotone"
                dataKey="netWorth"
                stroke={strokeColor}
                strokeWidth={2}
                fill={`url(#${gradientId})`}
                dot={false}
                activeDot={{
                  r: 4,
                  fill: strokeColor,
                  stroke: 'var(--color-bg-card)',
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }

  return (
    <div
      id="net-worth-sparkline-container"
      data-ui-v2=""
      className={cn(
        'relative overflow-hidden transition-colors',
        variant === 'hero-inline'
          ? 'pt-3 pb-1 border-t border-[var(--color-divider)]'
          : 'rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] p-4 sm:p-5 shadow-sm',
        className
      )}
    >
      {/* Sparkline Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="min-w-0">
          <span className="af-editorial-eyebrow text-[var(--color-text-muted)] block">
            30-Day Trajectory
          </span>
          <span className="text-[11px] text-[var(--color-text-dim)] block mt-0.5 truncate">
            {hoveredPoint
              ? `${hoveredPoint.displayDate} · ${formatRupee(hoveredPoint.netWorth)}`
              : `${points[0]?.displayDate ?? '30D ago'} → Today`}
          </span>
        </div>

        <span
          className={cn(
            'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold af-tabular-num border',
            isPositive
              ? 'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]'
              : 'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]'
          )}
        >
          {isPositive ? (
            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>
            {isPositive ? '+' : ''}
            {formatRupee(change30D)} ({formatPercentage(changePct30D, true)})
          </span>
        </span>
      </div>

      {/* Chart Canvas */}
      <div style={{ height: chartHeight }} className="w-full relative">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={points}
            margin={{ top: 4, right: 2, left: 2, bottom: 2 }}
            onMouseMove={(e: any) => {
              if (e?.activePayload?.[0]?.payload) {
                setHoveredPoint(e.activePayload[0].payload);
              }
            }}
            onMouseLeave={() => setHoveredPoint(null)}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeColor} stopOpacity={0.28} />
                <stop offset="100%" stopColor={strokeColor} stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <YAxis domain={['dataMin - 1500', 'dataMax + 1500']} hide />
            <XAxis dataKey="shortDay" hide />
            <Tooltip content={<SparklineTooltip />} isAnimationActive={false} />
            <Area
              type="monotone"
              dataKey="netWorth"
              stroke={strokeColor}
              strokeWidth={1.85}
              fill={`url(#${gradientId})`}
              dot={false}
              activeDot={{
                r: 4,
                fill: strokeColor,
                stroke: 'var(--color-bg-card)',
                strokeWidth: 2,
              }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Subtle Baseline / Range Context */}
      {showStats && (
        <div className="mt-2 pt-2.5 border-t border-[var(--color-divider)] grid grid-cols-3 gap-2 text-[11px]">
          <div className="min-w-0">
            <span className="text-[10px] text-[var(--color-text-dim)] block">30D Baseline</span>
            <span className="font-medium text-[var(--color-text-secondary)] af-tabular-num truncate block">
              {formatRupee(startNetWorth)}
            </span>
          </div>
          <div className="text-center min-w-0">
            <span className="text-[10px] text-[var(--color-text-dim)] block">30D Range</span>
            <span className="font-medium text-[var(--color-text-secondary)] af-tabular-num truncate block">
              {formatRupee(minNetWorth)} – {formatRupee(maxNetWorth)}
            </span>
          </div>
          <div className="text-right min-w-0">
            <span className="text-[10px] text-[var(--color-text-dim)] block">Current</span>
            <span className="font-semibold text-[var(--color-text-primary)] af-tabular-num truncate block">
              {formatRupee(netWorth)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
