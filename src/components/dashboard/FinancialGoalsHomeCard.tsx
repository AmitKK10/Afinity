import React, { useMemo } from 'react';
import {
  ArrowRight,
  Calendar,
  Plus,
} from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import { calculateAllGoalsProgress } from '../../services/goalService';
import { formatRupee, formatFinancialDate } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface FinancialGoalsHomeCardProps {
  onOpenGoalsHub: () => void;
  onOpenCreateGoal?: () => void;
  className?: string;
}

export const FinancialGoalsHomeCard: React.FC<FinancialGoalsHomeCardProps> = ({
  onOpenGoalsHub,
  onOpenCreateGoal,
  className,
}) => {
  const { financialGoals, cashflowTransactions } = useFinancialData();

  const goalsWithProgress = useMemo(() => {
    const active = (financialGoals || []).filter((g) => g.status === 'ACTIVE');
    return calculateAllGoalsProgress(active, cashflowTransactions);
  }, [financialGoals, cashflowTransactions]);

  return (
    <section
      id="financial-goals-home-card"
      data-ui-v2=""
      onClick={onOpenGoalsHub}
      className={cn(
        'rounded-3xl p-5 sm:p-6 bg-[var(--color-bg-card)] border border-[var(--color-border-default)] hover:border-[var(--color-border-strong)] shadow-sm space-y-5 cursor-pointer transition-colors group',
        className
      )}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 pb-4 border-b border-[var(--color-divider)]">
        <div>
          <span className="af-editorial-eyebrow text-[var(--color-accent-primary)] block mb-1">
            Milestones
          </span>
          <div className="flex items-baseline gap-2.5">
            <h3 className="font-heading text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] tracking-tight">
              Financial Goals
            </h3>
            <span className="text-xs text-[var(--color-text-muted)] af-tabular-num">
              {goalsWithProgress.length} {goalsWithProgress.length === 1 ? 'target' : 'targets'}
            </span>
          </div>
        </div>

        <div className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-accent-primary)] mt-1">
          <span>Ambition Studio</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
        </div>
      </div>

      {goalsWithProgress.length === 0 ? (
        <div className="py-7 px-4 rounded-2xl bg-[var(--color-bg-subtle)] border border-dashed border-[var(--color-border-subtle)] text-center space-y-2.5">
          <p className="text-xs text-[var(--color-text-muted)]">
            No active financial targets yet. Allocate savings toward your next milestone.
          </p>
          {onOpenCreateGoal && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenCreateGoal();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-text-inverse)] text-xs font-semibold cursor-pointer hover:opacity-90 transition-opacity"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create First Goal</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {goalsWithProgress.slice(0, 4).map((goal) => {
            const isAchieved = goal.isAchieved;
            return (
              <div
                key={goal.id}
                className="p-4 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-[13px] font-semibold text-[var(--color-text-primary)] truncate">
                      {goal.name}
                    </h4>
                    {goal.targetDate && (
                      <span className="text-[11px] text-[var(--color-text-dim)] flex items-center gap-1 mt-0.5">
                        <Calendar className="w-3 h-3" />
                        <span>{formatFinancialDate(goal.targetDate)}</span>
                      </span>
                    )}
                  </div>
                  <span
                    className="text-[11px] font-semibold af-tabular-num shrink-0"
                    style={{
                      color: isAchieved ? 'var(--color-positive)' : 'var(--color-accent-primary)',
                    }}
                  >
                    {isAchieved ? 'Achieved' : `${goal.percentage}%`}
                  </span>
                </div>

                <div className="w-full h-1.5 rounded-full bg-[var(--color-bg-card)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(100, goal.percentage)}%`,
                      backgroundColor: isAchieved
                        ? 'var(--color-positive)'
                        : 'var(--color-accent-primary)',
                    }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs af-tabular-num">
                  <span className="font-heading font-semibold text-[var(--color-text-primary)]">
                    {formatRupee(goal.totalProgress)}
                  </span>
                  <span className="text-[var(--color-text-dim)] text-[11px]">
                    of {formatRupee(goal.targetAmount)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
