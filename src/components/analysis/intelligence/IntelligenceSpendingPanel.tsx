import React, { useState } from 'react';
import { ChevronDown, ChevronRight, ExternalLink } from 'lucide-react';
import type { ComprehensiveFinancialIntelligence } from '../../../utils/financialIntelligence';
import { formatRupee, formatSignedPercentage } from '../../../utils/formatters';

interface Props {
  data: ComprehensiveFinancialIntelligence;
  onViewTransactions: (categoryName: string, subcategoryName?: string) => void;
}

export const IntelligenceSpendingPanel: React.FC<Props> = ({ data, onViewTransactions }) => {
  const { spendingSection, period } = data;
  const [expandedCatId, setExpandedCatId] = useState<string | null>(
    spendingSection.categories[0]?.categoryId || null
  );

  return (
    <div className="space-y-5" id="intel-panel-spending">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 af-tabular-num">
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Net Spending</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-negative)] block mt-0.5">
            {formatRupee(spendingSection.netExpense)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">
            {formatSignedPercentage(spendingSection.growthPct, { unavailableLabel: 'N/A' })} vs prior
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Gross Before Refunds</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-text-primary)] block mt-0.5">
            {formatRupee(spendingSection.grossExpense)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">Personal share only</span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Refunds Offset</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-positive)] block mt-0.5">
            {formatRupee(spendingSection.linkedRefunds)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">Deducted once</span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Daily Average Spend</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-text-primary)] block mt-0.5">
            {formatRupee(spendingSection.dailyAverageSpend)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">
            {spendingSection.transactionCount} entries
          </span>
        </div>
      </div>

      {/* Interactive Category → Subcategory Drill-Down */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-heading text-sm font-semibold text-[var(--color-text-primary)]">
            Category &amp; Subcategory Drill-Down
          </h3>
          <span className="text-[11px] text-[var(--color-text-muted)]">
            Click a category to inspect subcategories or jump to matching transactions
          </span>
        </div>

        {spendingSection.categories.length === 0 ? (
          <div className="p-5 rounded-xl border border-dashed border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-center text-xs text-[var(--color-text-muted)]">
            No consumption expenses recorded during {period.label}.
          </div>
        ) : (
          <div className="divide-y divide-[var(--color-divider)] rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)]">
            {spendingSection.categories.map((cat) => {
              const expanded = expandedCatId === cat.categoryId;
              return (
                <div key={cat.categoryId} className="min-w-0">
                  <div className="px-3.5 py-3 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setExpandedCatId(expanded ? null : cat.categoryId)}
                      aria-expanded={expanded}
                      className="flex items-center gap-2 text-left min-w-0 flex-1 cursor-pointer"
                    >
                      {expanded ? (
                        <ChevronDown className="w-4 h-4 text-[var(--color-text-muted)] shrink-0" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-[var(--color-text-muted)] shrink-0" aria-hidden="true" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-xs text-[var(--color-text-primary)] truncate">
                            {cat.categoryName}
                          </span>
                          <span className="text-[10px] text-[var(--color-text-dim)] whitespace-nowrap">
                            {cat.transactionCount} tx
                          </span>
                        </div>
                        <div className="h-1.5 w-full max-w-[260px] rounded-full bg-[var(--color-bg-pill)] overflow-hidden mt-1">
                          <div
                            className="h-full rounded-full bg-[var(--color-accent-primary)]"
                            style={{ width: `${Math.min(100, Math.max(2, cat.sharePct))}%` }}
                          />
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-2.5 shrink-0 af-tabular-num">
                      <div className="text-right">
                        <div className="text-xs font-semibold text-[var(--color-text-primary)]">
                          {formatRupee(cat.netAmount)}
                        </div>
                        <div className="text-[10px] text-[var(--color-text-muted)]">
                          {cat.sharePct.toFixed(1)}%
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onViewTransactions(cat.categoryName)}
                        aria-label={`View transactions in ${cat.categoryName}`}
                        className="af-btn-secondary min-h-[32px] px-2.5 rounded-lg text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <span className="hidden sm:inline">View</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {expanded && cat.subcategories.length > 0 && (
                    <div className="bg-[var(--color-bg-card)]/60 border-t border-[var(--color-divider)] px-4 sm:px-9 py-2.5 space-y-2">
                      {cat.subcategories.map((sub) => (
                        <div
                          key={sub.subcategoryId}
                          className="flex items-center justify-between gap-3 text-xs af-tabular-num"
                        >
                          <button
                            type="button"
                            onClick={() => onViewTransactions(cat.categoryName, sub.subcategoryName)}
                            className="text-left min-w-0 flex-1 hover:text-[var(--color-info)] transition-colors cursor-pointer"
                          >
                            <span className="text-[var(--color-text-secondary)] font-medium truncate block">
                              {sub.subcategoryName}{' '}
                              <span className="text-[10px] text-[var(--color-text-dim)]">
                                ({sub.transactionCount} · {sub.shareOfCategoryPct.toFixed(0)}%)
                              </span>
                            </span>
                          </button>
                          <span className="font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                            {formatRupee(sub.netAmount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
