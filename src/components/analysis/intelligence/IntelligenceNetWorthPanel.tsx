import React, { useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Camera, Scale, Trash2 } from 'lucide-react';
import type { ComprehensiveFinancialIntelligence } from '../../../utils/financialIntelligence';
import type { FinancialSnapshot } from '../../../types';
import {
  formatRupee,
  formatSignedPercentage,
  formatSignedRupee,
  getGlobalDisplayPreferences,
  PRIVACY_MASK,
} from '../../../utils/formatters';
import { ChartTooltipCard, useChartTheme } from '../../ui/ChartTheme';
import { cn } from '../../../utils/cn';

interface Props {
  data: ComprehensiveFinancialIntelligence;
  snapshots: FinancialSnapshot[];
  onTakeSnapshot: () => void;
  onCompareSnapshots: (a: FinancialSnapshot, b: FinancialSnapshot) => void;
  onDeleteSnapshot: (id: string) => Promise<void>;
}

export const IntelligenceNetWorthPanel: React.FC<Props> = ({
  data,
  snapshots,
  onTakeSnapshot,
  onCompareSnapshots,
  onDeleteSnapshot,
}) => {
  const chart = useChartTheme();
  const isPrivate = getGlobalDisplayPreferences().privacyMode;
  const { netWorthSection } = data;
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(12);

  const chartData = [...netWorthSection.historyRows].reverse();
  const axisFmt = (val: number) =>
    isPrivate ? PRIVACY_MASK : formatRupee(val, { compact: true, maskIfPrivate: false });

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[0], id];
      return [...prev, id];
    });
  };

  const handleCompareSelected = () => {
    if (selectedIds.length !== 2) return;
    const snapA = snapshots.find((s) => s.id === selectedIds[0]);
    const snapB = snapshots.find((s) => s.id === selectedIds[1]);
    if (snapA && snapB) onCompareSnapshots(snapA, snapB);
  };

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteSnapshot(id);
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const displayedRows = netWorthSection.historyRows.slice(0, visibleCount);

  return (
    <div className="space-y-5" id="intel-panel-net-worth">
      {/* Extremes & Growth Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 af-tabular-num">
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Peak Net Worth</span>
          <span className="font-heading text-base font-semibold text-[var(--color-text-primary)] block mt-0.5">
            {netWorthSection.extremes.highestNetWorth ? formatRupee(netWorthSection.extremes.highestNetWorth.value) : '—'}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">
            {netWorthSection.extremes.highestNetWorth?.date || 'No snapshots'}
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Lowest Net Worth</span>
          <span className="font-heading text-base font-semibold text-[var(--color-text-primary)] block mt-0.5">
            {netWorthSection.extremes.lowestNetWorth ? formatRupee(netWorthSection.extremes.lowestNetWorth.value) : '—'}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">
            {netWorthSection.extremes.lowestNetWorth?.date || 'No snapshots'}
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Period Change</span>
          <span
            className="font-heading text-base font-semibold block mt-0.5"
            style={{
              color:
                netWorthSection.periodNetWorthChange === null
                  ? 'var(--color-text-muted)'
                  : netWorthSection.periodNetWorthChange > 0
                  ? 'var(--color-positive)'
                  : netWorthSection.periodNetWorthChange < 0
                  ? 'var(--color-negative)'
                  : 'var(--color-text-primary)',
            }}
          >
            {formatSignedRupee(netWorthSection.periodNetWorthChange, { unavailableLabel: 'N/A' })}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">
            {formatSignedPercentage(netWorthSection.periodNetWorthChangePct, { unavailableLabel: 'No positive base' })}
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Annualized CAGR</span>
          <span className="font-heading text-base font-semibold text-[var(--color-info)] block mt-0.5">
            {formatSignedPercentage(netWorthSection.cagrPct, { unavailableLabel: 'N/A' })}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">
            {netWorthSection.cagrPct !== null ? '6+ month history' : 'Needs 180d positive base'}
          </span>
        </div>
      </div>

      {/* Trajectory Chart */}
      {chartData.length >= 2 ? (
        <div className="h-[240px] w-full rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] p-3">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 10, left: -4, bottom: 0 }}>
              <defs>
                <linearGradient id="intelNwGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={chart.primary} stopOpacity={0.28} />
                  <stop offset="95%" stopColor={chart.primary} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} vertical={false} />
              <XAxis dataKey="date" tick={{ fill: chart.axis, fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={axisFmt} tick={{ fill: chart.axis, fontSize: 10 }} axisLine={false} tickLine={false} width={60} />
              <Tooltip
                cursor={{ stroke: chart.cursorStroke, strokeDasharray: '4 4' }}
                content={(props) => (
                  <ChartTooltipCard
                    active={props.active}
                    label={props.label}
                    payload={props.payload as never}
                    formatValue={(v) => formatRupee(Number(v))}
                  />
                )}
              />
              <Area
                type="monotone"
                dataKey="netWorth"
                name="Net Worth"
                stroke={chart.primary}
                strokeWidth={2.2}
                fill="url(#intelNwGrad)"
              />
              <Area
                type="monotone"
                dataKey="totalAssets"
                name="Assets"
                stroke={chart.positive}
                strokeWidth={1.5}
                fill="none"
              />
              <Area
                type="monotone"
                dataKey="totalLiabilities"
                name="Liabilities"
                stroke={chart.negative}
                strokeWidth={1.5}
                fill="none"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="p-5 rounded-xl border border-dashed border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-xs text-[var(--color-text-muted)] text-center">
          Record at least 2 valuation snapshots to plot your historical Net Worth trajectory.
        </div>
      )}

      {/* Historical Net Worth Table + Snapshot Management */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-heading text-sm font-semibold text-[var(--color-text-primary)]">
              Historical Net Worth Ledger
            </h3>
            <p className="text-[11px] text-[var(--color-text-muted)]">
              {netWorthSection.historyRows.length} saved checkpoints · Select any 2 to compare side-by-side
            </p>
          </div>
          <div className="flex items-center gap-2">
            {selectedIds.length === 2 && (
              <button
                type="button"
                onClick={handleCompareSelected}
                className="af-btn-primary min-h-[34px] px-3 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Compare Selected</span>
              </button>
            )}
            <button
              type="button"
              onClick={onTakeSnapshot}
              className="af-btn-secondary min-h-[34px] px-3 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Record Snapshot</span>
            </button>
          </div>
        </div>

        {displayedRows.length === 0 ? (
          <p className="text-xs text-[var(--color-text-muted)] py-3">
            No historical snapshots stored yet.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)]">
            <table className="w-full text-xs text-left min-w-[600px]">
              <thead className="border-b border-[var(--color-divider)] text-[10px] uppercase tracking-wider text-[var(--color-text-muted)]">
                <tr>
                  <th className="px-3 py-2.5 w-8"></th>
                  <th className="px-3 py-2.5 font-semibold">Date</th>
                  <th className="px-3 py-2.5 font-semibold">Checkpoint</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Assets</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Liabilities</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Net Worth</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Delta</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-divider)] af-tabular-num">
                {displayedRows.map((row) => {
                  const selected = selectedIds.includes(row.id);
                  return (
                    <tr key={row.id} className={cn(selected && 'bg-[var(--color-accent-primary-soft)]')}>
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleSelect(row.id)}
                          aria-label={`Select snapshot ${row.date} for comparison`}
                          className="w-3.5 h-3.5 cursor-pointer accent-[var(--color-accent-primary)]"
                        />
                      </td>
                      <td className="px-3 py-2.5 font-medium text-[var(--color-text-primary)] whitespace-nowrap">
                        {row.date}
                      </td>
                      <td className="px-3 py-2.5 text-[var(--color-text-secondary)]">
                        {row.label}
                      </td>
                      <td className="px-3 py-2.5 text-right text-[var(--color-positive)] whitespace-nowrap">
                        {formatRupee(row.totalAssets)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-[var(--color-negative)] whitespace-nowrap">
                        {formatRupee(row.totalLiabilities)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                        {formatRupee(row.netWorth)}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {row.deltaFromPrev !== null ? (
                          <span
                            style={{
                              color:
                                row.deltaFromPrev > 0
                                  ? 'var(--color-positive)'
                                  : row.deltaFromPrev < 0
                                  ? 'var(--color-negative)'
                                  : 'var(--color-text-muted)',
                            }}
                          >
                            {formatSignedRupee(row.deltaFromPrev)} ({formatSignedPercentage(row.deltaPctFromPrev, { unavailableLabel: 'N/A' })})
                          </span>
                        ) : (
                          <span className="text-[var(--color-text-dim)]">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {confirmDeleteId === row.id ? (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deletingId === row.id}
                              onClick={() => handleConfirmDelete(row.id)}
                              className="px-2 py-1 rounded bg-[var(--color-negative)] text-[var(--color-text-inverse)] text-[10px] font-semibold cursor-pointer"
                            >
                              {deletingId === row.id ? '…' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded border border-[var(--color-border-default)] text-[var(--color-text-secondary)] text-[10px] font-semibold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(row.id)}
                            aria-label={`Delete snapshot ${row.date}`}
                            className="p-1.5 rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-negative)] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {netWorthSection.historyRows.length > visibleCount && (
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + 12)}
            className="af-btn-secondary min-h-[36px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer"
          >
            Show More ({netWorthSection.historyRows.length - visibleCount} remaining)
          </button>
        )}
      </div>
    </div>
  );
};
