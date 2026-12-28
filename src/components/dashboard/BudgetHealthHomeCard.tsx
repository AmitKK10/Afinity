import React, { useMemo } from 'react';
import {
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Plus,
} from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import { calculateBudgetVsActual, getBudgetPeriodDates } from '../../services/budgetService';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface BudgetHealthHomeCardProps {
  onOpenBudgetCommandCenter: () => void;
  onOpenAddBudget?: () => void;
  className?: string;
}

export const BudgetHealthHomeCard: React.FC<BudgetHealthHomeCardProps> = ({
  onOpenBudgetCommandCenter,
  onOpenAddBudget,
  className,
}) => {
  const { categoryBudgets, cashflowTransactions, transactionCategories } = useFinancialData();

  const activeBudgets = useMemo(
    () => (categoryBudgets || []).filter((b) => b.status === 'ACTIVE'),
    [categoryBudgets]
  );

  const { startDate, endDate, periodLabel } = useMemo(
    () => getBudgetPeriodDates('MONTHLY'),
    []
  );

  const results = useMemo(
    () =>
      calculateBudgetVsActual({
        budgets: activeBudgets,
        cashflowTransactions,
        categories: transactionCategories,
        startDate,
        endDate,
        periodLabel,
      }),
    [activeBudgets, cashflowTransactions, transactionCategories, startDate, endDate, periodLabel]
  );

  const healthStats = useMemo(() => {
    const active = results.length;
    let under = 0;
    let nearLimit = 0;
    let over = 0;
    let totalBudget = 0;
    let totalSpent = 0;

    for (const r of results) {
      totalBudget += Number(r.limitAmount || 0);
      totalSpent += Number(r.netActual || 0);
      if (r.status === 'OVER_BUDGET') over += 1;
      else if (r.status === 'NEAR_LIMIT') nearLimit += 1;
      else under += 1;
    }

    const overallUtilization = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;
    return { active, under, nearLimit, over, totalBudget, totalSpent, overallUtilization };
  }, [results]);

  return (
    <section
      id="budget-health-home-card"
      data-ui-v2=""
      onClick={onOpenBudgetCommandCenter}
      className={cn(
        'rounded-3xl p-5 sm:p-6 bg-[var(--color-bg-card)] border border-[var(--color-border-default)] hover:border-[var(--color-border-strong)] shadow-sm space-y-5 cursor-pointer transition-colors group',
        className
      )}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 pb-4 border-b border-[var(--color-divider)]">
        <div>
          <span className="af-editorial-eyebrow text-[var(--color-accent-primary)] block mb-1">
            {periodLabel} · Planning Only
          </span>
          <h3 className="font-heading text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] tracking-tight">
            Budget Health
          </h3>
        </div>

        <div className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-accent-primary)] mt-1">
          <span>Budget Center</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
        </div>
      </div>

      {/* 4-Column Hairline Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--color-divider)] border-b border-[var(--color-divider)] pb-4">
        <div className="py-2 pr-3 sm:pr-4">
          <span className="text-[11px] font-medium text-[var(--color-text-muted)] block">
            Active
          </span>
          <div className="font-heading text-xl font-semibold text-[var(--color-text-primary)] mt-0.5 af-tabular-num">
            {healthStats.active}
          </div>
          <span className="text-[10px] text-[var(--color-text-dim)]">Tracked</span>
        </div>

        <div className="py-2 pl-3 sm:px-4 border-l border-[var(--color-divider)] sm:border-l-0">
          <span className="text-[11px] font-medium text-[var(--color-positive)] flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" />
            Under
          </span>
          <div className="font-heading text-xl font-semibold text-[var(--color-positive)] mt-0.5 af-tabular-num">
            {healthStats.under}
          </div>
          <span className="text-[10px] text-[var(--color-text-dim)]">Within limit</span>
        </div>

        <div className="py-2 pr-3 sm:px-4">
          <span className="text-[11px] font-medium text-[var(--color-warning)] flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" />
            Near Limit
          </span>
          <div className="font-heading text-xl font-semibold text-[var(--color-warning)] mt-0.5 af-tabular-num">
            {healthStats.nearLimit}
          </div>
          <span className="text-[10px] text-[var(--color-text-dim)]">Approaching</span>
        </div>

        <div className="py-2 pl-3 sm:pl-4 border-l border-[var(--color-divider)] sm:border-l-0">
          <span className="text-[11px] font-medium text-[var(--color-negative)] flex items-center gap-1">
            <AlertCircle className="w-3 h-3" />
            Over
          </span>
          <div className="font-heading text-xl font-semibold text-[var(--color-negative)] mt-0.5 af-tabular-num">
            {healthStats.over}
          </div>
          <span className="text-[10px] text-[var(--color-text-dim)]">Exceeded</span>
        </div>
      </div>

      {healthStats.active === 0 ? (
        <div className="py-6 px-4 rounded-2xl bg-[var(--color-bg-subtle)] border border-dashed border-[var(--color-border-subtle)] text-center space-y-2.5">
          <p className="text-xs text-[var(--color-text-muted)]">
            No category budgets active for this month.
          </p>
          {onOpenAddBudget && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenAddBudget();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-text-inverse)] text-xs font-semibold cursor-pointer hover:opacity-90 transition-opacity"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Category Budget</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[var(--color-text-secondary)]">
              Overall Utilization:{' '}
              <strong className="font-semibold text-[var(--color-text-primary)] af-tabular-num">
                {healthStats.overallUtilization}%
              </strong>
            </span>
            <span className="text-[var(--color-text-muted)] af-tabular-num">
              {formatRupee(healthStats.totalSpent)} / {formatRupee(healthStats.totalBudget)}
            </span>
          </div>

          <div className="w-full h-1.5 rounded-full bg-[var(--color-bg-subtle)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${Math.min(100, healthStats.overallUtilization)}%`,
                backgroundColor:
                  healthStats.overallUtilization >= 100
                    ? 'var(--color-negative)'
                    : healthStats.overallUtilization >= 80
                    ? 'var(--color-warning)'
                    : 'var(--color-positive)',
              }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
            {results.slice(0, 3).map((r) => (
              <div
                key={r.budgetId}
                className="px-3 py-2 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-2 text-xs"
              >
                <span className="text-[var(--color-text-primary)] truncate font-medium">
                  {r.categoryName}
                </span>
                <span
                  className="font-semibold af-tabular-num shrink-0"
                  style={{
                    color:
                      r.status === 'OVER_BUDGET'
                        ? 'var(--color-negative)'
                        : r.status === 'NEAR_LIMIT'
                        ? 'var(--color-warning)'
                        : 'var(--color-positive)',
                  }}
                >
                  {r.utilizationPercentage}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
