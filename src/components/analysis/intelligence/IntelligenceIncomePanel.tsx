import React from 'react';
import type { ComprehensiveFinancialIntelligence } from '../../../utils/financialIntelligence';
import { formatRupee, formatSignedPercentage } from '../../../utils/formatters';

interface Props {
  data: ComprehensiveFinancialIntelligence;
}

export const IntelligenceIncomePanel: React.FC<Props> = ({ data }) => {
  const { incomeSection, period } = data;

  return (
    <div className="space-y-5" id="intel-panel-income">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 af-tabular-num">
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Actual Recorded Income</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-positive)] block mt-0.5">
            {formatRupee(incomeSection.totalActualIncome)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">
            {incomeSection.transactionCount} entries
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Prior Period Income</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-text-primary)] block mt-0.5">
            {period.previousLabel ? formatRupee(incomeSection.previousPeriodIncome) : '—'}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">
            {formatSignedPercentage(incomeSection.growthPct, { unavailableLabel: 'N/A' })}
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Monthly Average</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-text-primary)] block mt-0.5">
            {formatRupee(incomeSection.monthlyAverageIncome)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">Active months in range</span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Expected Scheduled</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-info)] block mt-0.5">
            {formatRupee(incomeSection.expectedScheduledIncome)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">Projected only · Excluded above</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="space-y-2.5 min-w-0">
          <h3 className="font-heading text-sm font-semibold text-[var(--color-text-primary)]">
            Income by Source / Category
          </h3>
          {incomeSection.categories.length === 0 ? (
            <p className="text-xs text-[var(--color-text-muted)] py-3">
              No actual income recorded during {period.label}.
            </p>
          ) : (
            <div className="space-y-2.5">
              {incomeSection.categories.map((cat) => (
                <div key={cat.categoryId} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2 af-tabular-num">
                    <span className="font-medium text-[var(--color-text-primary)] truncate">
                      {cat.categoryName}
                    </span>
                    <span className="text-[var(--color-text-secondary)] whitespace-nowrap">
                      <strong className="text-[var(--color-positive)]">{formatRupee(cat.netAmount)}</strong>{' '}
                      <span className="text-[11px] text-[var(--color-text-muted)]">({cat.sharePct.toFixed(1)}%)</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--color-bg-pill)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--color-positive)]"
                      style={{ width: `${Math.min(100, Math.max(2, cat.sharePct))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2.5 min-w-0">
          <h3 className="font-heading text-sm font-semibold text-[var(--color-text-primary)]">
            Largest Inflows
          </h3>
          {incomeSection.topEntries.length === 0 ? (
            <p className="text-xs text-[var(--color-text-muted)] py-3">
              No recorded inflows to rank.
            </p>
          ) : (
            <div className="divide-y divide-[var(--color-divider)] rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)]">
              {incomeSection.topEntries.slice(0, 6).map((entry) => (
                <div key={entry.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--color-text-primary)] truncate">{entry.title}</p>
                    <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                      {entry.date} · {entry.source}{entry.isTrackingOnly ? ' · Tracking Only' : ''}
                    </p>
                  </div>
                  <span className="font-semibold text-[var(--color-positive)] af-tabular-num whitespace-nowrap">
                    {formatRupee(entry.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
