import React from 'react';
import { Info, Trophy } from 'lucide-react';
import type { FinancialSnapshot } from '../../types';
import {
  calculateHistoricalExtremes,
  calculateMultiPeriodGrowth,
  type HistoricalExtremes,
  type PeriodGrowthStat,
} from '../../services/calculations';
import {
  formatRupee,
  formatSignedPercentage,
  formatSignedRupee,
} from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface HistoricalMilestonesCardProps {
  snapshots: FinancialSnapshot[];
  currentNetWorth: number;
  className?: string;
}

export const HistoricalMilestonesCard: React.FC<HistoricalMilestonesCardProps> = ({
  snapshots,
  currentNetWorth,
  className,
}) => {
  const extremes: HistoricalExtremes = calculateHistoricalExtremes(snapshots);
  const multiPeriodStats: PeriodGrowthStat[] = calculateMultiPeriodGrowth(
    currentNetWorth,
    snapshots
  );
  const incompleteHorizons = multiPeriodStats.filter((s) => !s.hasData).length;

  return (
    <div
      id="afinity-historical-milestones-section"
      data-ui-v2=""
      className={cn('space-y-4', className)}
    >
      {/* Recorded Peaks & Valleys */}
      <section className="rounded-3xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--color-border-subtle)]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl border border-[var(--color-border-highlight)] bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] flex items-center justify-center shrink-0">
              <Trophy className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold font-heading text-[var(--color-text-primary)]">
                Recorded Balance-Sheet Extremes
              </h3>
              <p className="text-xs text-[var(--color-text-muted)]">
                Derived strictly from saved historical snapshots
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold af-tabular-num text-[var(--color-text-dim)]">
            {extremes.totalSnapshotsCount} checkpoint{extremes.totalSnapshotsCount === 1 ? '' : 's'}
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 divide-y sm:divide-y-0 border-t-0">
          <div className="pt-2 lg:pt-0 space-y-1">
            <span className="text-[10px] uppercase tracking-widest font-semibold text-[var(--color-text-dim)] block">
              Peak Net Worth
            </span>
            <p className="text-lg sm:text-xl font-semibold font-heading af-tabular-num text-[var(--color-accent-primary-hover)]">
              {extremes.highestNetWorth ? formatRupee(extremes.highestNetWorth.value) : '—'}
            </p>
            <span className="text-[11px] text-[var(--color-text-muted)] block truncate af-tabular-num">
              {extremes.highestNetWorth ? extremes.highestNetWorth.date : 'No snapshots yet'}
            </span>
          </div>

          <div className="pt-2 lg:pt-0 space-y-1">
            <span className="text-[10px] uppercase tracking-widest font-semibold text-[var(--color-text-dim)] block">
              Lowest Net Worth
            </span>
            <p className="text-lg sm:text-xl font-semibold font-heading af-tabular-num text-[var(--color-text-primary)]">
              {extremes.lowestNetWorth ? formatRupee(extremes.lowestNetWorth.value) : '—'}
            </p>
            <span className="text-[11px] text-[var(--color-text-muted)] block truncate af-tabular-num">
              {extremes.lowestNetWorth ? extremes.lowestNetWorth.date : 'No snapshots yet'}
            </span>
          </div>

          <div className="pt-2 lg:pt-0 space-y-1">
            <span className="text-[10px] uppercase tracking-widest font-semibold text-[var(--color-text-dim)] block">
              Peak Assets
            </span>
            <p className="text-lg sm:text-xl font-semibold font-heading af-tabular-num text-[var(--color-positive)]">
              {extremes.highestAssets ? formatRupee(extremes.highestAssets.value) : '—'}
            </p>
            <span className="text-[11px] text-[var(--color-text-muted)] block truncate af-tabular-num">
              {extremes.highestAssets ? extremes.highestAssets.date : 'No snapshots yet'}
            </span>
          </div>

          <div className="pt-2 lg:pt-0 space-y-1">
            <span className="text-[10px] uppercase tracking-widest font-semibold text-[var(--color-text-dim)] block">
              Peak Liabilities
            </span>
            <p className="text-lg sm:text-xl font-semibold font-heading af-tabular-num text-[var(--color-negative)]">
              {extremes.highestLiabilities ? formatRupee(extremes.highestLiabilities.value) : '—'}
            </p>
            <span className="text-[11px] text-[var(--color-text-muted)] block truncate af-tabular-num">
              {extremes.highestLiabilities ? extremes.highestLiabilities.date : 'No snapshots yet'}
            </span>
          </div>
        </div>
      </section>

      {/* Multi-Horizon Change Ledger */}
      <section className="rounded-3xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] p-5 sm:p-6 space-y-4">
        <div className="pb-3 border-b border-[var(--color-border-subtle)] flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold font-heading text-[var(--color-text-primary)]">
              Horizon Change Summary
            </h3>
            <p className="text-xs text-[var(--color-text-muted)]">
              Change against the closest recorded snapshot for each timeframe
            </p>
          </div>
          {incompleteHorizons > 0 && (
            <p className="text-[11px] text-[var(--color-text-dim)] inline-flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span>
                {incompleteHorizons} horizon{incompleteHorizons === 1 ? '' : 's'} awaiting older checkpoints
              </span>
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {multiPeriodStats.map((stat) => (
            <div
              key={stat.period}
              className="p-3.5 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-base)] space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[var(--color-text-secondary)]">
                  {stat.label}
                </span>
                {stat.hasData && (
                  <span
                    className={cn(
                      'text-[11px] font-semibold af-tabular-num',
                      stat.isPositive ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]'
                    )}
                  >
                    {stat.changePercentage !== null && Number.isFinite(stat.changePercentage)
                      ? formatSignedPercentage(stat.changePercentage)
                      : 'N/A'}
                  </span>
                )}
              </div>

              {stat.hasData && stat.changeAmount !== null ? (
                <>
                  <p
                    className={cn(
                      'text-sm font-semibold font-heading af-tabular-num',
                      stat.isPositive ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]'
                    )}
                  >
                    {formatSignedRupee(stat.changeAmount)}
                  </p>
                  <span className="text-[10px] text-[var(--color-text-dim)] block truncate af-tabular-num">
                    Base {stat.baselineDate}
                  </span>
                </>
              ) : (
                <p className="text-[11px] text-[var(--color-text-dim)] pt-1">
                  Insufficient history
                </p>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
