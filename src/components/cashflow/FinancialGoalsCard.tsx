import React, { useMemo } from 'react';
import {
  Target,
  ArrowUpRight,
  Plus,
  ShieldCheck,
  TrendingUp,
  Plane,
  Laptop,
  CheckCircle2,
  Calendar,
  Layers,
} from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import { calculateAllGoalsProgress } from '../../services/goalService';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';
import { GoalWithProgress } from '../../types';

interface FinancialGoalsCardProps {
  onOpenGoalsHub: () => void;
  onOpenAddGoal: () => void;
}

export const FinancialGoalsCard: React.FC<FinancialGoalsCardProps> = ({
  onOpenGoalsHub,
  onOpenAddGoal,
}) => {
  const { financialGoals, cashflowTransactions } = useFinancialData();

  const goalsWithProgress = useMemo<GoalWithProgress[]>(() => {
    return calculateAllGoalsProgress(financialGoals || [], cashflowTransactions || []);
  }, [financialGoals, cashflowTransactions]);

  const activeGoals = useMemo(
    () => goalsWithProgress.filter((g) => g.status === 'ACTIVE'),
    [goalsWithProgress]
  );

  const totalTarget = useMemo(
    () => activeGoals.reduce((sum, g) => sum + g.targetAmount, 0),
    [activeGoals]
  );

  const totalProgress = useMemo(
    () => activeGoals.reduce((sum, g) => sum + g.totalProgress, 0),
    [activeGoals]
  );

  const totalCashflowContributions = useMemo(
    () => activeGoals.reduce((sum, g) => sum + g.cashflowContributionsTotal, 0),
    [activeGoals]
  );

  const overallPercentage =
    totalTarget > 0 ? Math.min(100, Math.round((totalProgress / totalTarget) * 100)) : 0;

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'EMERGENCY':
        return <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />;
      case 'TRAVEL':
        return <Plane className="w-3.5 h-3.5 text-cyan-400" />;
      case 'PURCHASE':
        return <Laptop className="w-3.5 h-3.5 text-purple-400" />;
      case 'INVESTMENT':
        return <TrendingUp className="w-3.5 h-3.5 text-amber-400" />;
      default:
        return <Target className="w-3.5 h-3.5 text-blue-400" />;
    }
  };

  return (
    <div
      id="cashflow-financial-goals-card"
      className="p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-[#0c1322] via-[#09101d] to-[#0d1726] border border-cyan-900/40 shadow-xl space-y-4"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 flex items-center justify-center text-emerald-400 border border-emerald-500/30">
              <Target className="w-4 h-4 stroke-[2.5]" />
            </div>
            <h3 className="text-sm sm:text-base font-bold text-white font-heading tracking-tight flex items-center gap-2">
              <span>Financial Goals</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-800/60 text-emerald-300 font-semibold">
                Cashflow Linked
              </span>
            </h3>
          </div>
          <p className="text-xs text-slate-400">
            Real cash inflows directly contributing toward your milestones with zero double counting.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={onOpenAddGoal}
            className="py-1.5 px-3 rounded-xl bg-slate-800/90 hover:bg-slate-700/90 border border-slate-700/80 text-slate-300 hover:text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer font-heading shadow-sm"
          >
            <Plus className="w-3.5 h-3.5 text-emerald-400 stroke-[2.5]" />
            <span>New Goal</span>
          </button>
          <button
            type="button"
            onClick={onOpenGoalsHub}
            id="cashflow-goals-hub-btn"
            className="py-1.5 px-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 hover:border-emerald-500/70 text-emerald-300 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer font-heading shadow-sm"
          >
            <span>Goals Hub</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Aggregate Progress Overview Bar */}
      <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-2">
        <div className="flex items-center justify-between text-xs font-mono">
          <div className="flex items-center gap-2">
            <span className="text-slate-400">Total Funded:</span>
            <span className="text-white font-bold">₹{formatRupee(totalProgress)}</span>
            <span className="text-slate-500">/ ₹{formatRupee(totalTarget)}</span>
          </div>
          <div className="flex items-center gap-1.5 font-bold">
            <span className="text-emerald-400 font-black">{overallPercentage}%</span>
            <span className="text-[10px] text-slate-400 font-normal">
              ({activeGoals.length} Active {activeGoals.length === 1 ? 'Goal' : 'Goals'})
            </span>
          </div>
        </div>

        {/* Multi-step progress bar */}
        <div className="w-full h-2.5 rounded-full bg-slate-950 border border-slate-800 overflow-hidden relative">
          <div
            className="h-full bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 rounded-full transition-all duration-500"
            style={{ width: `${Math.min(100, overallPercentage)}%` }}
          />
        </div>

        {/* Breakdown pill */}
        <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-400 pt-0.5">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>Cashflow Contributions:</span>
              <strong className="text-emerald-300 font-mono">
                +₹{formatRupee(totalCashflowContributions)}
              </strong>
            </span>
            <span className="text-slate-600 hidden sm:inline">•</span>
            <span className="hidden sm:inline">
              Baseline: <strong className="text-slate-300 font-mono">₹{formatRupee(totalProgress - totalCashflowContributions)}</strong>
            </span>
          </div>
          <span className="font-mono text-slate-400">
            Remaining: <strong className="text-slate-200">₹{formatRupee(Math.max(0, totalTarget - totalProgress))}</strong>
          </span>
        </div>
      </div>

      {/* Goal Cards Grid */}
      {activeGoals.length === 0 ? (
        <div className="p-6 rounded-2xl bg-slate-900/40 border border-slate-800/80 text-center space-y-2">
          <Target className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-xs text-slate-400 font-medium">No active financial goals yet.</p>
          <button
            type="button"
            onClick={onOpenAddGoal}
            className="text-xs text-emerald-400 font-bold hover:underline font-heading"
          >
            + Create your first goal
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {activeGoals.slice(0, 4).map((goal) => {
            return (
              <div
                key={goal.id}
                onClick={onOpenGoalsHub}
                className="p-3.5 rounded-2xl bg-slate-900/70 hover:bg-slate-900 border border-slate-800/90 hover:border-slate-700 transition-all cursor-pointer space-y-2.5 group"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-slate-800/90 flex items-center justify-center shrink-0">
                      {getCategoryIcon(goal.category)}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-white group-hover:text-emerald-300 transition-colors truncate font-heading">
                        {goal.name}
                      </h4>
                      <span className="text-[10px] text-slate-400 font-mono">
                        Target: ₹{formatRupee(goal.targetAmount)}
                      </span>
                    </div>
                  </div>

                  {goal.isAchieved ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-950 border border-emerald-800 text-emerald-300 flex items-center gap-1 font-mono">
                      <CheckCircle2 className="w-3 h-3" />
                      100% Achieved
                    </span>
                  ) : (
                    <span className="text-[11px] font-black font-mono text-emerald-400">
                      {goal.percentage}%
                    </span>
                  )}
                </div>

                {/* Progress bar */}
                <div className="w-full h-1.5 rounded-full bg-slate-950 border border-slate-800/80 overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-300',
                      goal.isAchieved
                        ? 'bg-emerald-400'
                        : 'bg-gradient-to-r from-emerald-500 to-teal-400'
                    )}
                    style={{ width: `${Math.min(100, goal.percentage)}%` }}
                  />
                </div>

                {/* Footnote details */}
                <div className="flex items-center justify-between text-[10.5px] font-mono text-slate-400 pt-0.5">
                  <span className="truncate">
                    Funded: <strong className="text-slate-200">₹{formatRupee(goal.totalProgress)}</strong>
                  </span>
                  {goal.cashflowContributionsTotal > 0 ? (
                    <span className="text-emerald-400 font-semibold truncate">
                      +{formatRupee(goal.cashflowContributionsTotal)} from Cashflow
                    </span>
                  ) : (
                    <span className="text-slate-500">Remaining: ₹{formatRupee(goal.remainingAmount)}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
