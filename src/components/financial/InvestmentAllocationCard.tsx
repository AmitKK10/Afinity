import React, { useMemo, useState } from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { PieChart as PieChartIcon } from 'lucide-react';
import { InvestmentHolding } from '../../types';
import { calculateInvestmentAllocation } from '../../services/calculations';
import { formatRupee, formatPercentage } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface InvestmentAllocationCardProps {
  holdings: InvestmentHolding[];
}

const CHART_PALETTE = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-5)',
  'var(--chart-6)',
  'var(--chart-4)',
];

function getColorForType(key: string, index: number): string {
  switch (key.toUpperCase()) {
    case 'STOCK':
    case 'STOCKS':
      return 'var(--chart-3)';
    case 'ETF':
    case 'ETFS':
      return 'var(--chart-6)';
    case 'MUTUAL_FUND':
    case 'MUTUAL_FUNDS':
      return 'var(--chart-2)';
    case 'GOLD':
    case 'PHYSICAL_GOLD':
    case 'SGB':
      return 'var(--chart-1)';
    case 'JEWELLERY':
      return 'var(--chart-5)';
    case 'UNLISTED_EQUITY':
      return 'var(--chart-4)';
    default:
      return CHART_PALETTE[index % CHART_PALETTE.length];
  }
}

const AllocationTooltip: React.FC<{ active?: boolean; payload?: Array<{ payload: any }> }> = ({
  active,
  payload,
}) => {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;
  return (
    <div
      className="rounded-xl px-3.5 py-2.5 border shadow-lg text-xs min-w-[165px]"
      style={{
        backgroundColor: 'var(--chart-tooltip-bg)',
        borderColor: 'var(--chart-tooltip-border)',
        color: 'var(--chart-tooltip-text)',
      }}
    >
      <div className="font-semibold mb-1">{item.label}</div>
      <div className="flex items-center justify-between gap-4 tabular-nums">
        <span style={{ color: 'var(--color-text-muted)' }}>Value</span>
        <span className="font-semibold">{formatRupee(item.currentValue)}</span>
      </div>
      <div className="flex items-center justify-between gap-4 tabular-nums mt-0.5">
        <span style={{ color: 'var(--color-text-muted)' }}>Weight</span>
        <span>{Number(item.percentage || 0).toFixed(1)}%</span>
      </div>
    </div>
  );
};

export const InvestmentAllocationCard: React.FC<InvestmentAllocationCardProps> = ({
  holdings,
}) => {
  const activeHoldings = useMemo(
    () => holdings.filter((h) => h.status === 'active' || !h.status),
    [holdings]
  );
  const allocation = useMemo(
    () => calculateInvestmentAllocation(activeHoldings),
    [activeHoldings]
  );
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const list = allocation.assetTypeList;
  const chartSegments = useMemo(
    () =>
      list
        .map((item, idx) => ({
          ...item,
          color: getColorForType(item.key, idx),
        }))
        .filter((item) => item.currentValue > 0),
    [list]
  );

  const focusedSegment =
    chartSegments.find((s) => s.key === activeKey) || null;

  return (
    <section
      id="investment-allocation-card"
      className="af-card rounded-2xl p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[var(--color-divider)]">
        <div className="flex items-center gap-2">
          <PieChartIcon className="w-4 h-4 text-[var(--color-accent-primary-hover)]" />
          <h3 className="text-[15px] font-display font-medium text-[var(--color-text-primary)] tracking-tight">
            Asset Allocation &amp; Diversification
          </h3>
        </div>
        <span className="text-xs text-[var(--color-text-muted)] tabular-nums">
          Total:{' '}
          <strong className="font-semibold text-[var(--color-text-primary)]">
            {formatRupee(allocation.totalValue)}
          </strong>
        </span>
      </div>

      {chartSegments.length === 0 ? (
        <div className="py-8 text-center text-xs text-[var(--color-text-muted)]">
          Allocation breakdown will appear once active holdings have positive valuations.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          {/* Interactive Donut */}
          <div className="md:col-span-5 flex items-center justify-center relative h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartSegments}
                  dataKey="currentValue"
                  nameKey="label"
                  innerRadius="64%"
                  outerRadius="88%"
                  paddingAngle={chartSegments.length > 1 ? 2 : 0}
                  stroke="none"
                  onMouseEnter={(_, idx) => {
                    const seg = chartSegments[idx];
                    if (seg) setActiveKey(seg.key);
                  }}
                  onMouseLeave={() => setActiveKey(null)}
                >
                  {chartSegments.map((seg) => (
                    <Cell
                      key={seg.key}
                      fill={seg.color}
                      opacity={!activeKey || activeKey === seg.key ? 1 : 0.4}
                      style={{ cursor: 'pointer', transition: 'opacity 160ms ease' }}
                    />
                  ))}
                </Pie>
                <Tooltip content={<AllocationTooltip />} />
              </PieChart>
            </ResponsiveContainer>

            {/* Center Label */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
              <span className="text-[10px] uppercase tracking-[0.12em] text-[var(--color-text-dim)] truncate max-w-[110px]">
                {focusedSegment ? focusedSegment.label : 'Portfolio'}
              </span>
              <span className="mt-0.5 text-lg font-display font-medium tabular-nums text-[var(--color-text-primary)] leading-tight">
                {focusedSegment
                  ? `${focusedSegment.percentage.toFixed(1)}%`
                  : `${chartSegments.length} ${chartSegments.length === 1 ? 'class' : 'classes'}`}
              </span>
              {focusedSegment && (
                <span className="text-[11px] tabular-nums text-[var(--color-text-muted)]">
                  {formatRupee(focusedSegment.currentValue, { compact: true })}
                </span>
              )}
            </div>
          </div>

          {/* Hairline Breakdown Rows */}
          <div className="md:col-span-7 divide-y divide-[var(--color-divider)]">
            {list.map((item, idx) => {
              const color = getColorForType(item.key, idx);
              const isPos = item.profitLoss >= 0;
              const isActive = activeKey === item.key;

              return (
                <div
                  key={item.key}
                  onMouseEnter={() => setActiveKey(item.key)}
                  onMouseLeave={() => setActiveKey(null)}
                  className={cn(
                    'py-2.5 first:pt-0 last:pb-0 transition-opacity',
                    activeKey && !isActive && 'opacity-55'
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <div className="min-w-0">
                        <span className="block text-[13px] font-medium text-[var(--color-text-primary)] truncate">
                          {item.label}
                        </span>
                        <span className="block text-[11px] text-[var(--color-text-dim)] tabular-nums">
                          {item.count} {item.count === 1 ? 'holding' : 'holdings'}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-[13px] font-semibold text-[var(--color-text-primary)]">
                        {formatRupee(item.currentValue)}
                      </div>
                      <div className="text-[11px] flex items-center justify-end gap-2">
                        <span className="text-[var(--color-text-muted)]">
                          {item.percentage.toFixed(1)}%
                        </span>
                        <span
                          className={
                            isPos
                              ? 'text-[var(--color-positive)]'
                              : 'text-[var(--color-negative)]'
                          }
                        >
                          {formatPercentage(item.returnPercentage, true)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Proportional Hairline Track */}
                  <div className="mt-1.5 h-[3px] w-full rounded-full bg-[var(--color-bg-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(0, Math.min(100, item.percentage))}%`,
                        backgroundColor: color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Broker / Platform Distribution */}
      {allocation.brokerList.length > 1 && (
        <div className="pt-3.5 border-t border-[var(--color-divider)] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          <span className="text-[11px] uppercase tracking-[0.1em] text-[var(--color-text-dim)] font-semibold">
            By Platform
          </span>
          {allocation.brokerList.map((b) => (
            <div key={b.key} className="inline-flex items-baseline gap-1.5 tabular-nums">
              <span className="text-[var(--color-text-secondary)] font-medium">
                {b.brokerName}
              </span>
              <span className="text-[var(--color-text-primary)] font-semibold">
                {formatRupee(b.currentValue)}
              </span>
              <span className="text-[11px] text-[var(--color-text-dim)]">
                ({b.percentage.toFixed(0)}%)
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
