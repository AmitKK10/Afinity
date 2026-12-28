import React, { useMemo } from 'react';
import { ChevronRight, PieChart, Plus } from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import { calculateBudgetVsActual } from '../../services/budgetService';
import { getCategoryIconComponent } from '../categories/CategoryIconPicker';
import { formatRupee } from '../../utils/formatters';
import { computeBudgetStatusMeta } from '../../utils/budgetGoalStudio';

interface BudgetProgressCardProps {
  onOpenBudgetCommandCenter: () => void;
  onOpenAddBudget: () => void;
  selectedMonthStart: string;
  selectedMonthEnd: string;
  selectedMonthLabel: string;
}

export const BudgetProgressCard: React.FC<BudgetProgressCardProps> = ({
  onOpenBudgetCommandCenter,
  onOpenAddBudget,
  selectedMonthStart,
  selectedMonthEnd,
  selectedMonthLabel,
}) => {
  const { categoryBudgets, cashflowTransactions, transactionCategories } = useFinancialData();

  const activeBudgets = useMemo(
    () => categoryBudgets.filter((b) => b.status === 'ACTIVE'),
    [categoryBudgets]
  );

  const results = useMemo(
    () =>
      calculateBudgetVsActual({
        budgets: activeBudgets,
        cashflowTransactions,
        categories: transactionCategories,
        startDate: selectedMonthStart,
        endDate: selectedMonthEnd,
        periodLabel: selectedMonthLabel,
      }),
    [
      activeBudgets,
      cashflowTransactions,
      transactionCategories,
      selectedMonthStart,
      selectedMonthEnd,
      selectedMonthLabel,
    ]
  );

  const sortedResults = useMemo(
    () => [...results].sort((a, b) => b.utilizationPercentage - a.utilizationPercentage),
    [results]
  );

  const totalBudget = useMemo(() => results.reduce((sum, r) => sum + r.limitAmount, 0), [results]);
  const totalSpent = useMemo(() => results.reduce((sum, r) => sum + r.netActual, 0), [results]);
  const overallUtilization = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;

  return (
    <section
      className="af-card rounded-2xl p-5 space-y-4 min-w-0"
      data-ui-v2="true"
      aria-label="Budget progress"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-[var(--color-divider)]">
        <div className="min-w-0 space-y-0.5">
          <span className="af-editorial-eyebrow text-[var(--color-text-muted)] inline-flex items-center gap-1.5">
            <PieChart className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
            <span>Planning Guardrails</span>
          </span>
          <h3 className="font-heading text-lg font-semibold text-[var(--color-text-primary)]">
            Budget Progress
          </h3>
          <p className="text-[11px] text-[var(--color-text-muted)]">
            Category limits for {selectedMonthLabel} · Planning only, no balance impact
          </p>
        </div>

        <button
          type="button"
          id="cashflow-view-all-budgets-btn"
          onClick={onOpenBudgetCommandCenter}
          className="af-btn-secondary min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer self-start sm:self-auto whitespace-nowrap"
        >
          <span>View All ({results.length})</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {results.length === 0 ? (
        <div className="py-5 px-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--color-text-muted)]">
          <span>No budgets configured for your expense categories yet.</span>
          <button
            type="button"
            onClick={onOpenAddBudget}
            className="min-h-[36px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: 'var(--color-accent-primary)',
              color: 'var(--color-text-inverse)',
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Set First Budget</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {sortedResults.slice(0, 4).map((res) => {
              const catDef = transactionCategories.find((c) => c.id === res.categoryId);
              const IconComp = getCategoryIconComponent(catDef?.icon);
              const statusColor = res.isOverBudget
                ? 'var(--color-negative)'
                : res.isNearLimit
                ? 'var(--color-warning)'
                : 'var(--color-positive)';

              const statusMeta = computeBudgetStatusMeta(
                res,
                activeBudgets.find((b) => b.id === res.budgetId)?.warningThresholdPercentage ?? 80
              );

              return (
                <button
                  key={res.budgetId}
                  type="button"
                  onClick={onOpenBudgetCommandCenter}
                  className="text-left p-3.5 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] transition-colors cursor-pointer space-y-2.5 min-w-0"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: catDef?.color || 'var(--color-accent-primary)' }}
                    >
                      <IconComp className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-heading text-sm font-semibold text-[var(--color-text-primary)] truncate">
                        {res.categoryName}
                      </h4>
                      <span
                        className="text-[11px] font-medium block truncate"
                        style={{ color: statusMeta.colorVar }}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-baseline justify-between gap-2 text-[11px] af-tabular-num">
                    <span style={{ color: statusColor }} className="font-medium">
                      {res.remainingAmount >= 0
                        ? `${formatRupee(res.remainingAmount)} left`
                        : `${formatRupee(Math.abs(res.remainingAmount))} over`}
                    </span>
                    <span className="text-[var(--color-text-muted)] whitespace-nowrap">
                      <strong className="text-[var(--color-text-primary)]">{formatRupee(res.netActual)}</strong> / {formatRupee(res.limitAmount)}
                    </span>
                  </div>

                  <div
                    className="w-full h-1.5 rounded-full overflow-hidden"
                    style={{ backgroundColor: 'var(--color-divider)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(2, res.utilizationPercentage))}%`,
                        backgroundColor: statusColor,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-2.5 border-t border-[var(--color-divider)] flex flex-wrap items-center justify-between gap-2 text-xs af-tabular-num text-[var(--color-text-muted)]">
            <span>
              Total: <strong className="text-[var(--color-text-primary)]">{formatRupee(totalSpent)}</strong> of{' '}
              <strong className="text-[var(--color-text-primary)]">{formatRupee(totalBudget)}</strong>
            </span>
            <span
              className="font-semibold"
              style={{
                color:
                  overallUtilization >= 100
                    ? 'var(--color-negative)'
                    : overallUtilization >= 80
                    ? 'var(--color-warning)'
                    : 'var(--color-positive)',
              }}
            >
              {overallUtilization}% utilized
            </span>
          </div>
        </div>
      )}
    </section>
  );
};
