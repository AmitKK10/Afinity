import React, { useMemo } from 'react';
import { ArrowUpRight, Plus, Target } from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import { calculateAllGoalsProgress } from '../../services/goalService';
import {
  computeCombinedGoalProgress,
  computeGoalStatusMeta,
  getGoalCategoryIdentity,
} from '../../utils/budgetGoalStudio';
import { renderGoalCategoryIcon } from '../../utils/goalCategoryIcon';
import { formatRupee } from '../../utils/formatters';
import type { GoalWithProgress } from '../../types';

interface FinancialGoalsCardProps {
  onOpenGoalsHub: () => void;
  onOpenAddGoal: () => void;
}

export const FinancialGoalsCard: React.FC<FinancialGoalsCardProps> = ({
  onOpenGoalsHub,
  onOpenAddGoal,
}) => {
  const { financialGoals, cashflowTransactions } = useFinancialData();

  const goalsWithProgress = useMemo<GoalWithProgress[]>(
    () => calculateAllGoalsProgress(financialGoals || [], cashflowTransactions || []),
    [financialGoals, cashflowTransactions]
  );

  const combined = useMemo(
    () => computeCombinedGoalProgress(goalsWithProgress),
    [goalsWithProgress]
  );

  const showcaseGoals = useMemo(() => {
    const active = goalsWithProgress.filter((g) => !g.isAchieved && g.status === 'ACTIVE');
    return (active.length > 0 ? active : goalsWithProgress).slice(0, 4);
  }, [goalsWithProgress]);

  return (
    <section
      id="cashflow-financial-goals-card"
      className="af-card rounded-2xl p-5 space-y-4 min-w-0"
      data-ui-v2="true"
      aria-label="Financial ambition studio"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-[var(--color-divider)]">
        <div className="min-w-0 space-y-0.5">
          <span className="af-editorial-eyebrow text-[var(--color-text-muted)] inline-flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5" style={{ color: 'var(--color-positive)' }} />
            <span>Financial Ambitions</span>
          </span>
          <h3 className="font-heading text-lg font-semibold text-[var(--color-text-primary)]">
            Financial Goals
          </h3>
          <p className="text-[11px] text-[var(--color-text-muted)]">
            Tracked allocation only · does not add cash or net worth
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={onOpenAddGoal}
            className="af-btn-secondary min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Goal</span>
          </button>
          <button
            type="button"
            onClick={onOpenGoalsHub}
            id="cashflow-goals-hub-btn"
            className="af-btn-secondary min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            style={{ color: 'var(--color-positive)' }}
          >
            <span>Ambition Studio</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Combined Ratio Bar (totalProgress / totalTarget) */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs af-tabular-num">
          <span className="text-[var(--color-text-muted)]">
            Funded:{' '}
            <strong className="text-[var(--color-text-primary)]">
              {formatRupee(combined.totalProgress)}
            </strong>{' '}
            of{' '}
            <strong className="text-[var(--color-text-primary)]">
              {formatRupee(combined.totalTarget)}
            </strong>
          </span>
          <span className="font-semibold" style={{ color: 'var(--color-positive)' }}>
            {combined.overallPercentage}% · {combined.activeCount} active
            {combined.completedCount > 0 ? ` · ${combined.completedCount} done` : ''}
          </span>
        </div>
        <div
          className="w-full h-2 rounded-full overflow-hidden"
          style={{ backgroundColor: 'var(--color-bg-subtle)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${Math.min(100, combined.overallPercentage)}%`,
              backgroundColor: 'var(--color-positive)',
            }}
          />
        </div>
        {combined.totalCashflow > 0 && (
          <p className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
            Includes{' '}
            <span style={{ color: 'var(--color-positive)' }} className="font-semibold">
              +{formatRupee(combined.totalCashflow)}
            </span>{' '}
            from linked Income Studio entries
          </p>
        )}
      </div>

      {showcaseGoals.length === 0 ? (
        <div className="py-5 px-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-center space-y-1.5">
          <p className="text-xs text-[var(--color-text-muted)]">No financial goals yet.</p>
          <button
            type="button"
            onClick={onOpenAddGoal}
            className="text-xs font-semibold text-[var(--color-accent-primary)] hover:underline cursor-pointer"
          >
            Create your first goal
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {showcaseGoals.map((goal) => {
            const iden = getGoalCategoryIdentity(goal.category);
            const statusMeta = computeGoalStatusMeta(goal);
            return (
              <button
                key={goal.id}
                type="button"
                onClick={onOpenGoalsHub}
                className="text-left p-3.5 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] transition-colors cursor-pointer space-y-2 min-w-0"
              >
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: iden.softBgVar,
                        color: iden.accentVar,
                      }}
                    >
                      {renderGoalCategoryIcon(goal.category, 'w-3.5 h-3.5')}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-heading text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] truncate">
                        {goal.name}
                      </h4>
                      <span
                        className="text-[11px] font-medium block truncate"
                        style={{ color: statusMeta.colorVar }}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                  </div>
                  <span
                    className="text-xs font-semibold af-tabular-num shrink-0"
                    style={{ color: statusMeta.colorVar }}
                  >
                    {goal.percentage}%
                  </span>
                </div>

                <div
                  className="w-full h-1.5 rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--color-divider)' }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, goal.percentage)}%`,
                      backgroundColor: statusMeta.colorVar,
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
