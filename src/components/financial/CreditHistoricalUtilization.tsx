/**
 * CreditHistoricalUtilization.tsx — Premium V3 Historical Utilization & Dues Trend
 * Uses Recharts with semantic --chart-* CSS tokens and REAL snapshot data only.
 * Zero fabricated historical points, zero synthesized baselines, zero CIBIL predictions.
 * Explicitly discloses when historical credit limit snapshots are unavailable.
 */

import React, { useMemo, useState } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  CartesianGrid,
} from 'recharts';
import { TrendingUp, Info } from 'lucide-react';
import { FinancialSnapshot, CreditCard, CreditLimitGroup } from '../../types';
import { calculateTotalCreditLimit, calculateCreditLiabilities } from '../../services/calculations';
import { formatRupee } from '../../utils/formatters';

interface CreditHistoricalUtilizationProps {
  snapshots: FinancialSnapshot[];
  creditCards: CreditCard[];
  creditLimitGroups: CreditLimitGroup[];
  currentUtilization: number;
}

interface TrendPoint {
  shortLabel: string;
  fullLabel: string;
  utilization: number | null;
  dues: number;
  timestamp: number;
}

type RangeKey = '30d' | '90d' | 'all';

function formatShortDate(ts: number): string {
  try {
    return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  } catch {
    return '';
  }
}

function formatFullDate(ts: number): string {
  try {
    return new Date(ts).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export const CreditHistoricalUtilization: React.FC<CreditHistoricalUtilizationProps> = ({
  snapshots,
  creditCards,
  creditLimitGroups,
  currentUtilization,
}) => {
  const [range, setRange] = useState<RangeKey>('90d');
  const [metric, setMetric] = useState<'utilization' | 'dues'>('utilization');

  const currentTotalLimit = useMemo(
    () => calculateTotalCreditLimit(creditCards, creditLimitGroups),
    [creditCards, creditLimitGroups]
  );

  const currentDues = useMemo(
    () => calculateCreditLiabilities(creditCards),
    [creditCards]
  );

  // Build points strictly from real recorded snapshots (never fabricate a past baseline!)
  const realPoints: TrendPoint[] = useMemo(() => {
    const now = Date.now();
    const cutoff =
      range === '30d'
        ? now - 30 * 86400000
        : range === '90d'
        ? now - 90 * 86400000
        : 0;

    const validSnapshots = (snapshots || [])
      .map((snap) => {
        const rawDate = snap.date || snap.createdAt || snap.timestamp;
        const ts = rawDate ? new Date(rawDate).getTime() : NaN;
        if (!Number.isFinite(ts) || ts < cutoff) return null;

        const snapDues = Number(
          snap.totalCreditCardDue !== undefined
            ? snap.totalCreditCardDue
            : snap.creditCardTotal !== undefined
            ? snap.creditCardTotal
            : snap.totalLiabilities || 0
        );
        if (!Number.isFinite(snapDues)) return null;

        const util =
          currentTotalLimit > 0
            ? Math.round((Math.max(0, snapDues) / currentTotalLimit) * 1000) / 10
            : null;

        return {
          shortLabel: formatShortDate(ts),
          fullLabel: formatFullDate(ts),
          utilization: util,
          dues: Math.max(0, snapDues),
          timestamp: ts,
        } as TrendPoint;
      })
      .filter((pt): pt is TrendPoint => pt !== null)
      .sort((a, b) => a.timestamp - b.timestamp);

    return validSnapshots;
  }, [snapshots, range, currentTotalLimit]);

  const hasEnoughHistory = realPoints.length >= 2;

  return (
    <section
      id="credit-historical-utilization"
      className="rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] p-4 sm:p-6 space-y-4"
    >
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />
            <h3 className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)] font-heading">
              Utilization &amp; Balance History
            </h3>
          </div>
          <p className="text-xs text-[var(--color-text-muted)]">
            Plotted strictly from recorded portfolio snapshots — no estimated trends or credit score predictions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Metric Switch */}
          <div className="inline-flex p-0.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
            {(['utilization', 'dues'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMetric(m)}
                className={`px-2.5 min-h-[34px] rounded-lg text-[11px] font-semibold cursor-pointer font-heading transition-colors ${
                  metric === m
                    ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] border border-[var(--color-border-default)]'
                    : 'text-[var(--color-text-muted)] border border-transparent'
                }`}
              >
                {m === 'utilization' ? 'Utilization %' : 'Dues ₹'}
              </button>
            ))}
          </div>

          {/* Range Switch */}
          <div className="inline-flex p-0.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
            {(
              [
                { key: '30d', label: '30D' },
                { key: '90d', label: '90D' },
                { key: 'all', label: 'All' },
              ] as const
            ).map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => setRange(r.key)}
                className={`px-2.5 min-h-[34px] rounded-lg text-[11px] font-semibold cursor-pointer font-heading transition-colors ${
                  range === r.key
                    ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] border border-[var(--color-border-default)]'
                    : 'text-[var(--color-text-muted)] border border-transparent'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Honest Data Notice */}
      <div className="flex items-start gap-2 p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[11px] text-[var(--color-text-muted)]">
        <Info className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0 mt-0.5" />
        <span>
          Historical credit limit snapshots are not stored separately. Past utilization percentages are calculated using today&apos;s deduplicated limit ({currentTotalLimit > 0 ? formatRupee(currentTotalLimit) : 'not set'}).
        </span>
      </div>

      {/* Chart or Honest Empty / Single-Point State */}
      {!hasEnoughHistory ? (
        <div className="p-6 rounded-xl bg-[var(--color-bg-subtle)] border border-dashed border-[var(--color-border-default)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[var(--color-text-primary)] font-heading">
              {realPoints.length === 1
                ? 'One recorded snapshot available'
                : 'Insufficient snapshot history for a trend line'}
            </p>
            <p className="text-xs text-[var(--color-text-muted)] max-w-lg leading-relaxed">
              Afinity never fabricates past utilization baselines. As you continue saving portfolio snapshots, your real utilization and balance history will appear here.
            </p>
          </div>
          <div className="shrink-0 sm:text-right">
            <span className="text-[11px] text-[var(--color-text-dim)] block">Current Position</span>
            <span className="text-lg font-bold text-[var(--color-text-primary)] font-heading tabular-nums block">
              {currentTotalLimit > 0 ? `${currentUtilization}%` : '—'}
            </span>
            <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
              {formatRupee(currentDues)} outstanding
            </span>
          </div>
        </div>
      ) : (
        <div className="h-[220px] sm:h-[250px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={realPoints} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="creditHistGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid
                stroke="var(--chart-grid, var(--color-border-subtle))"
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="shortLabel"
                tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }}
                axisLine={{ stroke: 'var(--color-border-subtle)' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={metric === 'dues' ? 60 : 40}
                tickFormatter={(v) =>
                  metric === 'utilization' ? `${v}%` : formatRupee(Number(v), { compact: true })
                }
              />
              {metric === 'utilization' && currentTotalLimit > 0 && (
                <ReferenceLine
                  y={30}
                  stroke="var(--color-positive)"
                  strokeDasharray="4 4"
                  strokeOpacity={0.65}
                  label={{
                    value: '30% target',
                    position: 'insideTopRight',
                    fill: 'var(--color-positive)',
                    fontSize: 10,
                  }}
                />
              )}
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || !payload.length) return null;
                  const pt = payload[0].payload as TrendPoint;
                  return (
                    <div className="rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-default)] px-3 py-2 text-xs shadow-lg space-y-0.5">
                      <div className="font-semibold text-[var(--color-text-primary)] font-heading">
                        {pt.fullLabel}
                      </div>
                      <div className="text-[var(--color-text-secondary)] tabular-nums">
                        Dues: {formatRupee(pt.dues)}
                      </div>
                      {pt.utilization !== null && (
                        <div className="text-[var(--color-text-secondary)] tabular-nums">
                          Utilization: {pt.utilization}%
                        </div>
                      )}
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey={metric}
                stroke="var(--chart-1)"
                strokeWidth={2}
                fill="url(#creditHistGrad)"
                dot={{ r: 3, fill: 'var(--color-bg-card)', stroke: 'var(--chart-1)', strokeWidth: 2 }}
                activeDot={{ r: 5, fill: 'var(--chart-1)', stroke: 'var(--color-bg-card)', strokeWidth: 2 }}
                connectNulls={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};
