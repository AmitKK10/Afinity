import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Target, ArrowRight } from 'lucide-react';
import { GoalWithProgress } from '../../types';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface GoalRunwayCardProps {
  goalHealth: {
    activeCount: number;
    achievedCount: number;
    totalTarget: number;
    totalAccumulated: number;
    overallProgressPct: number;
    goals: GoalWithProgress[];
  };
  className?: string;
}

export const GoalRunwayCard: React.FC<GoalRunwayCardProps> = ({
  goalHealth,
  className,
}) => {
  const navigate = useNavigate();

  return (
    <section
      id="goal-runway-card"
      className={cn(
        'af-card rounded-2xl p-5 sm:p-6 border border-[var(--color-border-default)] space-y-5',
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[var(--color-border-subtle)]">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-info)] mb-0.5">
            <Target className="w-3.5 h-3.5" />
            <span>Financial Goals &amp; Runway</span>
          </div>
          <h2 className="text-base sm:text-lg font-semibold text-[var(--color-text-primary)] font-heading">
            Goal Accumulation Pacing
          </h2>
        </div>

        <button
          type="button"
          onClick={() => navigate('/goals')}
          className="text-xs font-semibold text-[var(--color-info)] hover:underline flex items-center gap-1 self-start sm:self-auto cursor-pointer whitespace-nowrap"
        >
          <span>Open Goals</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Aggregate Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
          <div className="text-[11px] text-[var(--color-text-muted)]">Active</div>
          <div className="text-lg font-semibold text-[var(--color-text-primary)] font-heading tabular-nums mt-1">
            {goalHealth.activeCount}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] mt-1">{goalHealth.achievedCount} achieved</div>
        </div>

        <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
          <div className="text-[11px] text-[var(--color-text-muted)]">Target Corpus</div>
          <div className="text-base sm:text-lg font-semibold text-[var(--color-text-primary)] font-heading tabular-nums mt-1 truncate">
            {formatRupee(goalHealth.totalTarget)}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] mt-1">Combined sum</div>
        </div>

        <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
          <div className="text-[11px] text-[var(--color-text-muted)]">Accumulated</div>
          <div className="text-base sm:text-lg font-semibold text-[var(--color-positive)] font-heading tabular-nums mt-1 truncate">
            {formatRupee(goalHealth.totalAccumulated)}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] mt-1">Baseline + added</div>
        </div>

        <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
          <div className="text-[11px] text-[var(--color-text-muted)]">Completion</div>
          <div className="text-lg font-semibold text-[var(--color-info)] font-heading tabular-nums mt-1">
            {goalHealth.overallProgressPct}%
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] mt-1">Weighted total</div>
        </div>
      </div>

      {/* Goals List */}
      {goalHealth.goals.length === 0 ? (
        <div className="af-card-subtle p-4 rounded-xl border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-secondary)]">
          No financial goals configured yet.
        </div>
      ) : (
        <div className="space-y-3">
          {goalHealth.goals.map((g) => (
            <div
              key={g.id}
              className="af-card-subtle p-3.5 sm:p-4 rounded-xl border border-[var(--color-border-subtle)] space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: g.color || 'var(--color-info)' }}
                  />
                  <span className="text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] font-heading truncate">
                    {g.name}
                  </span>
                  {g.isAchieved && (
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] text-[var(--color-positive)] font-semibold shrink-0">
                      Achieved
                    </span>
                  )}
                </div>
                <span className="text-xs font-semibold text-[var(--color-info)] tabular-nums shrink-0">
                  {g.percentage}%
                </span>
              </div>

              <div className="w-full h-2 rounded-full bg-[var(--color-bg-card)] overflow-hidden border border-[var(--color-border-subtle)]">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, g.percentage)}%`,
                    backgroundColor: g.color || 'var(--color-info)',
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-text-secondary)] tabular-nums">
                <span>
                  <strong className="text-[var(--color-text-primary)]">{formatRupee(g.totalProgress)}</strong> of {formatRupee(g.targetAmount)}
                </span>
                <span>
                  {g.targetDate ? `Target: ${g.targetDate}` : `Remaining: ${formatRupee(g.remainingAmount)}`}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
