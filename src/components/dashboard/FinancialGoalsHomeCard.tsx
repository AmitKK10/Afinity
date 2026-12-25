import React, { useMemo } from 'react';
import {
  Target,
  ArrowRight,
  Sparkles,
  Calendar,
  CheckCircle2,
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

  // Active goals with calculated progress (Requirement 8: uses goalService)
  const goalsWithProgress = useMemo(() => {
    const active = (financialGoals || []).filter((g) => g.status === 'ACTIVE');
    return calculateAllGoalsProgress(active, cashflowTransactions);
  }, [financialGoals, cashflowTransactions]);

  return (
    <div
      id="financial-goals-home-card"
      onClick={onOpenGoalsHub}
      className={cn(
        'rounded-3xl p-4 sm:p-5 bg-gradient-to-br from-[#0c1724] via-[#09131e] to-[#060e17] border border-cyan-500/30 hover:border-cyan-500/50 shadow-xl space-y-4 cursor-pointer transition-all group',
        className
      )}
    >
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-2xl bg-teal-500/20 border border-teal-500/30 flex items-center justify-center text-teal-400 group-hover:scale-105 transition-transform flex-shrink-0">
            <Target className="w-4 h-4 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider font-heading">
                Financial Goals
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono">
                {goalsWithProgress.length} {goalsWithProgress.length === 1 ? 'Target' : 'Targets'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Authoritative milestone progress and linked cashflow income contributions
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 text-xs font-bold text-teal-400 group-hover:text-teal-300 transition-colors font-heading self-start sm:self-auto">
          <span>Goals Hub</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
        </div>
      </div>

      {/* Goals List / Cards (Requirement 8) */}
      {goalsWithProgress.length === 0 ? (
        <div className="p-5 rounded-2xl bg-slate-900/40 border border-dashed border-slate-800 text-center space-y-2">
          <p className="text-xs text-slate-400">
            No active financial targets set. Allocate salary savings toward future goals.
          </p>
          {onOpenCreateGoal && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenCreateGoal();
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold font-heading cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create First Goal</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {goalsWithProgress.slice(0, 4).map((goal) => {
            const isAchieved = goal.isAchieved;

            return (
              <div
                key={goal.id}
                className="p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800/90 hover:border-slate-700 space-y-2.5 transition-all"
              >
                {/* Title & Badge */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-white truncate font-heading">
                      {goal.name}
                    </h4>
                    {goal.targetDate && (
                      <span className="text-[10.5px] text-slate-500 flex items-center gap-1 font-mono mt-0.5">
                        <Calendar className="w-3 h-3 text-slate-500" />
                        <span>Target: {formatFinancialDate(goal.targetDate)}</span>
                      </span>
                    )}
                  </div>

                  <span
                    className={cn(
                      'text-[10px] font-extrabold px-2 py-0.5 rounded-full font-mono shrink-0',
                      isAchieved
                        ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-700/50'
                        : 'bg-teal-950/80 text-teal-300 border border-teal-700/50'
                    )}
                  >
                    {isAchieved ? 'Achieved 🎯' : `${goal.percentage}%`}
                  </span>
                </div>

                {/* Progress bar */}
                <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-500',
                      isAchieved ? 'bg-emerald-400' : 'bg-teal-400'
                    )}
                    style={{ width: `${Math.min(100, goal.percentage)}%` }}
                  />
                </div>

                {/* Amount breakdown: Progress / Target */}
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-white font-bold">
                    ₹{formatRupee(goal.totalProgress)}
                  </span>
                  <span className="text-slate-500 text-[11px]">
                    / ₹{formatRupee(goal.targetAmount)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
