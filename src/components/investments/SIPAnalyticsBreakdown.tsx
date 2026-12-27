import React, { useState, useMemo } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { PieChart as PieChartIcon, ChevronDown, ChevronUp, Info } from 'lucide-react';
import { SIPRecord } from '../../types';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface SIPAnalyticsBreakdownProps {
  sips: SIPRecord[];
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  className?: string;
}

interface FrequencyDataPoint {
  id: string;
  name: string;
  count: number;
  activeCount: number;
  totalOutflow: number;
  monthlyEquivalent: number;
  annualizedOutflow: number;
  color: string;
}

const FREQUENCY_TOKEN_COLORS: Record<string, string> = {
  monthly: 'var(--chart-1)',
  quarterly: 'var(--chart-2)',
  annually: 'var(--chart-3)',
  weekly: 'var(--chart-4)',
  other: 'var(--chart-5)',
};

const SIPAnalyticsTooltip: React.FC<any> = ({ active, payload, calculationMode }) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload as FrequencyDataPoint & { percentage: string; value: number };
    return (
      <div
        className="border p-3 rounded-xl shadow-xl text-xs space-y-1"
        style={{
          backgroundColor: 'var(--chart-tooltip-bg)',
          borderColor: 'var(--chart-tooltip-border)',
          color: 'var(--chart-tooltip-text)',
        }}
      >
        <div className="flex items-center gap-2">
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: data.color }}
          />
          <span className="font-semibold">{data.name} Outflow</span>
        </div>
        <div
          className="font-semibold text-sm tabular-nums"
          style={{ color: 'var(--color-accent-primary-hover)' }}
        >
          {formatRupee(data.value)}
          <span className="text-[11px] font-normal ml-1 text-[var(--color-text-muted)]">
            ({data.percentage}%)
          </span>
        </div>
        <div className="text-[11px] text-[var(--color-text-muted)]">
          {data.count} plan{data.count > 1 ? 's' : ''} ({data.activeCount} active)
        </div>
        {calculationMode !== 'monthly' && (
          <div className="text-[10px] text-[var(--color-text-dim)] tabular-nums pt-1 border-t border-[var(--color-divider)]">
            Monthly Eq: {formatRupee(data.monthlyEquivalent)}/mo
          </div>
        )}
      </div>
    );
  }
  return null;
};

export const SIPAnalyticsBreakdown: React.FC<SIPAnalyticsBreakdownProps> = ({
  sips,
  isExpanded: controlledExpanded,
  onToggleExpand,
  className,
}) => {
  const [internalExpanded, setInternalExpanded] = useState(true);
  const [includePaused, setIncludePaused] = useState(false);
  const [calculationMode, setCalculationMode] = useState<'monthly' | 'cycle' | 'annual'>('monthly');

  const isExpanded = controlledExpanded !== undefined ? controlledExpanded : internalExpanded;
  const toggleExpand = () => {
    if (onToggleExpand) onToggleExpand();
    else setInternalExpanded((prev) => !prev);
  };

  const filteredSIPs = useMemo(() => {
    if (includePaused) return sips;
    return sips.filter((s) => s.sipStatus === 'active');
  }, [sips, includePaused]);

  const frequencyStats = useMemo(() => {
    const map = new Map<string, { count: number; activeCount: number; rawOutflow: number }>();
    filteredSIPs.forEach((sip) => {
      const rawFreq = (sip.frequency || 'monthly').toLowerCase().trim();
      let key = 'other';
      if (rawFreq === 'monthly' || rawFreq === 'month') key = 'monthly';
      else if (rawFreq === 'quarterly' || rawFreq === 'quarter') key = 'quarterly';
      else if (rawFreq === 'annually' || rawFreq === 'yearly' || rawFreq === 'annual') key = 'annually';
      else if (rawFreq === 'weekly' || rawFreq === 'week') key = 'weekly';

      const existing = map.get(key) || { count: 0, activeCount: 0, rawOutflow: 0 };
      existing.count += 1;
      if (sip.sipStatus === 'active') existing.activeCount += 1;
      existing.rawOutflow += Number(sip.amount || 0);
      map.set(key, existing);
    });

    const list: FrequencyDataPoint[] = [];
    ['monthly', 'quarterly', 'annually', 'weekly', 'other'].forEach((key) => {
      const item = map.get(key);
      if (!item || item.count === 0) return;

      let name = 'Monthly';
      let monthlyMultiplier = 1;
      let annualMultiplier = 12;

      if (key === 'quarterly') {
        name = 'Quarterly';
        monthlyMultiplier = 1 / 3;
        annualMultiplier = 4;
      } else if (key === 'annually') {
        name = 'Annually';
        monthlyMultiplier = 1 / 12;
        annualMultiplier = 1;
      } else if (key === 'weekly') {
        name = 'Weekly';
        monthlyMultiplier = 4.333;
        annualMultiplier = 52;
      } else if (key === 'other') {
        name = 'Custom';
        monthlyMultiplier = 1;
        annualMultiplier = 12;
      }

      list.push({
        id: key,
        name,
        count: item.count,
        activeCount: item.activeCount,
        totalOutflow: item.rawOutflow,
        monthlyEquivalent: Math.round(item.rawOutflow * monthlyMultiplier),
        annualizedOutflow: Math.round(item.rawOutflow * annualMultiplier),
        color: FREQUENCY_TOKEN_COLORS[key] || FREQUENCY_TOKEN_COLORS.other,
      });
    });

    return list;
  }, [filteredSIPs]);

  const totalOutflowSum = useMemo(() => {
    if (calculationMode === 'monthly') {
      return frequencyStats.reduce((acc, curr) => acc + curr.monthlyEquivalent, 0);
    }
    if (calculationMode === 'annual') {
      return frequencyStats.reduce((acc, curr) => acc + curr.annualizedOutflow, 0);
    }
    return frequencyStats.reduce((acc, curr) => acc + curr.totalOutflow, 0);
  }, [frequencyStats, calculationMode]);

  const chartData = useMemo(() => {
    return frequencyStats.map((item) => {
      const val =
        calculationMode === 'monthly'
          ? item.monthlyEquivalent
          : calculationMode === 'annual'
          ? item.annualizedOutflow
          : item.totalOutflow;
      const pct = totalOutflowSum > 0 ? (val / totalOutflowSum) * 100 : 0;
      return {
        ...item,
        value: val,
        percentage: pct.toFixed(1),
      };
    });
  }, [frequencyStats, calculationMode, totalOutflowSum]);

  if (sips.length === 0) return null;

  return (
    <section
      id="sip-analytics-breakdown"
      className={cn('af-card rounded-2xl overflow-hidden', className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-4 border-b border-[var(--color-divider)] bg-[var(--color-bg-subtle)]">
        <button
          type="button"
          id="btn-toggle-sip-analytics"
          onClick={toggleExpand}
          className="flex items-center gap-3 text-left cursor-pointer"
          aria-expanded={isExpanded}
          aria-controls="sip-analytics-content"
        >
          <div className="w-9 h-9 rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-strong)] text-[var(--color-accent-primary-hover)] flex items-center justify-center shrink-0">
            <PieChartIcon className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-display font-medium text-[var(--color-text-primary)]">
              Scheduled Cadence Distribution
            </h3>
            <p className="text-[11px] text-[var(--color-text-muted)]">
              Actual commitment amounts only (no projected corpus or assumed returns)
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2 flex-wrap">
          {isExpanded && (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)]">
              {[
                { key: 'monthly' as const, label: 'Monthly Eq' },
                { key: 'cycle' as const, label: 'Per Cycle' },
                { key: 'annual' as const, label: 'Annual' },
              ].map((m) => (
                <button
                  key={m.key}
                  type="button"
                  id={`btn-mode-${m.key}`}
                  onClick={() => setCalculationMode(m.key)}
                  className={cn(
                    'min-h-[34px] px-2.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer',
                    calculationMode === m.key
                      ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] font-semibold'
                      : 'text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)]'
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            id="btn-collapse-sip-analytics"
            onClick={toggleExpand}
            aria-label={isExpanded ? 'Collapse cadence breakdown' : 'Expand cadence breakdown'}
            className="min-h-[38px] min-w-[38px] rounded-xl text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] flex items-center justify-center cursor-pointer"
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div id="sip-analytics-content" className="p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-baseline gap-2 tabular-nums">
              <span className="text-[var(--color-text-muted)]">Scheduled Outflow:</span>
              <span className="text-base font-display font-medium text-[var(--color-text-primary)]">
                {formatRupee(totalOutflowSum)}
              </span>
              <span className="text-[11px] text-[var(--color-text-dim)]">
                {calculationMode === 'monthly'
                  ? '/ month'
                  : calculationMode === 'annual'
                  ? '/ year'
                  : 'per installment'}
              </span>
            </div>

            <label className="flex items-center gap-2 cursor-pointer select-none text-[var(--color-text-secondary)]">
              <input
                type="checkbox"
                id="checkbox-include-paused-sip"
                checked={includePaused}
                onChange={(e) => setIncludePaused(e.target.checked)}
                className="w-4 h-4 rounded accent-[var(--color-accent-primary)] cursor-pointer"
              />
              <span className="text-xs">Include paused plans</span>
            </label>
          </div>

          {chartData.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--color-text-dim)]">
              No SIP plans match this selection.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5 flex items-center justify-center">
                <div className="w-full h-56 relative flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={56}
                        outerRadius={80}
                        paddingAngle={3}
                        dataKey="value"
                        stroke="none"
                        cornerRadius={4}
                      >
                        {chartData.map((entry) => (
                          <Cell key={`cell-${entry.id}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<SIPAnalyticsTooltip calculationMode={calculationMode} />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                    <span className="text-[10px] uppercase tracking-[0.14em] text-[var(--color-text-dim)]">
                      Plans
                    </span>
                    <span className="text-2xl font-display font-medium text-[var(--color-text-primary)] tabular-nums mt-0.5">
                      {filteredSIPs.length}
                    </span>
                    <span className="text-[10px] text-[var(--color-text-muted)]">
                      {frequencyStats.length} cadence{frequencyStats.length > 1 ? 's' : ''}
                    </span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 divide-y divide-[var(--color-divider)]">
                {chartData.map((item) => (
                  <div key={item.id} className="py-3 space-y-2">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="font-semibold text-[var(--color-text-primary)]">
                          {item.name}
                        </span>
                        <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                          {item.count} plan{item.count > 1 ? 's' : ''}
                          {item.count !== item.activeCount ? ` (${item.activeCount} active)` : ''}
                        </span>
                      </div>

                      <div className="text-right tabular-nums shrink-0">
                        <span className="font-semibold text-[var(--color-text-primary)]">
                          {formatRupee(item.value)}
                        </span>
                        <span className="text-[11px] text-[var(--color-text-dim)] ml-2">
                          {item.percentage}%
                        </span>
                      </div>
                    </div>

                    <div className="w-full h-1.5 bg-[var(--color-bg-subtle)] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.max(3, parseFloat(item.percentage))}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                  </div>
                ))}

                <div className="flex items-start gap-2 pt-3 text-[11px] text-[var(--color-text-dim)]">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    Normalized basis: Monthly = 1× · Quarterly = 1/3× · Weekly = 4.33× · Annually =
                    1/12×. Actual realized returns belong in Portfolio Holdings.
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
