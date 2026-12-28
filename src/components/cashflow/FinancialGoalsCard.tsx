import React, { useMemo } from 'react';
import {
  ArrowUpRight,
  Laptop,
  Plane,
  Plus,
  ShieldCheck,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import { calculateAllGoalsProgress } from '../../services/goalService';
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

  const activeGoals = useMemo(
    () => goalsWithProgress.filter((g) => g.status === 'ACTIVE'),
    [goalsWithProgress]
  );

  const totalTarget = useMemo(() => activeGoals.reduce((sum, g) => sum + g.targetAmount, 0), [activeGoals]);
  const totalProgress = useMemo(() => activeGoals.reduce((sum, g) => sum + g.totalProgress, 0), [activeGoals]);
  const totalCashflowContributions = useMemo(
    () => activeGoals.reduce((sum, g) => sum + g.cashflowContributionsTotal, 0),
    [activeGoals]
  );

  const overallPercentage =
    totalTarget > 0 ? Math.min(100, Math.round((totalProgress / totalTarget) * 100)) : 0;

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'EMERGENCY':
        return <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--color-positive)' }} />;
      case 'TRAVEL':
        return <Plane className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />;
      case 'PURCHASE':
        return <Laptop className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />;
      case 'INVESTMENT':
        return <TrendingUp className="w-3.5 h-3.5" style={{ color: 'var(--color-warning)' }} />;
      default:
        return <Target className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />;
    }
  };

  return (
    <section
      id="cashflow-financial-goals-card"
      className="af-card rounded-2xl p-5 space-y-4 min-w-0"
      data-ui-v2="true"
      aria-label="Financial goals"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-[var(--color-divider)]">
        <div className="min-w-0 space-y-0.5">
          <span className="af-editorial-eyebrow text-[var(--color-text-muted)] inline-flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
            <span>Milestones</span>
          </span>
          <h3 className="font-heading text-lg font-semibold text-[var(--color-text-primary)]">
            Financial Goals
          </h3>
          <p className="text-[11px] text-[var(--color-text-muted)]">
            Cashflow-linked funding with zero double counting
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={onOpenAddGoal}
            className="af-btn-secondary min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Goal</span>
          </button>
          <button
            type="button"
            onClick={onOpenGoalsHub}
            id="cashflow-goals-hub-btn"
            className="af-btn-secondary min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap text-[var(--color-accent-primary)]"
          >
            <span>Goals Hub</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Aggregate Bar */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs af-tabular-num">
          <span className="text-[var(--color-text-muted)]">
            Funded: <strong className="text-[var(--color-text-primary)]">{formatRupee(totalProgress)}</strong> of{' '}
            <strong className="text-[var(--color-text-primary)]">{formatRupee(totalTarget)}</strong>
          </span>
          <span className="font-semibold" style={{ color: 'var(--color-positive)' }}>
            {overallPercentage}% ({activeGoals.length} active)
          </span>
        </div>
        <div
          className="w-full h-2 rounded-full overflow-hidden"
          style={{ backgroundColor: 'var(--color-bg-subtle)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${Math.min(100, overallPercentage)}%`,
              backgroundColor: 'var(--color-positive)',
            }}
          />
        </div>
        {totalCashflowContributions > 0 && (
          <p className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
            Includes <span style={{ color: 'var(--color-positive)' }} className="font-semibold">+{formatRupee(totalCashflowContributions)}</span> from Cashflow contributions
          </p>
        )}
      </div>

      {activeGoals.length === 0 ? (
        <div className="py-5 px-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-center space-y-1.5">
          <p className="text-xs text-[var(--color-text-muted)]">No active financial goals yet.</p>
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
          {activeGoals.slice(0, 4).map((goal) => (
            <button
              key={goal.id}
              type="button"
              onClick={onOpenGoalsHub}
              className="text-left p-3.5 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] transition-colors cursor-pointer space-y-2 min-w-0"
            >
              <div className="flex items-start justify-between gap-2 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] flex items-center justify-center shrink-0">
                    {getCategoryIcon(goal.category)}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-heading text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] truncate">
                      {goal.name}
                    </h4>
                    <span className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                      Target {formatRupee(goal.targetAmount)}
                    </span>
                  </div>
                </div>
                <span
                  className="text-xs font-semibold af-tabular-num shrink-0"
                  style={{ color: 'var(--color-positive)' }}
                >
                  {goal.isAchieved ? '100%' : `${goal.percentage}%`}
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
                    backgroundColor: 'var(--color-positive)',
                  }}
                />
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
};
