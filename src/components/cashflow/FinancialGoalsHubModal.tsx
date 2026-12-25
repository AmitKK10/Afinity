import React, { useState, useMemo } from 'react';
import {
  Target,
  Plus,
  Edit2,
  Trash2,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
  Plane,
  Laptop,
  CheckCircle2,
  Calendar,
  Layers,
  ArrowUpRight,
  Sparkles,
  Info,
  Clock,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import { calculateAllGoalsProgress } from '../../services/goalService';
import { formatRupee, formatFinancialDate } from '../../utils/formatters';
import { cn } from '../../utils/cn';
import { FinancialGoal, GoalWithProgress, CashflowTransaction } from '../../types';

interface FinancialGoalsHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAddGoal: () => void;
  onEditGoal: (goal: FinancialGoal) => void;
  onInspectTransaction: (tx: CashflowTransaction) => void;
  onToast?: (message: string) => void;
}

export const FinancialGoalsHubModal: React.FC<FinancialGoalsHubModalProps> = ({
  isOpen,
  onClose,
  onOpenAddGoal,
  onEditGoal,
  onInspectTransaction,
  onToast,
}) => {
  const { financialGoals, cashflowTransactions, deleteFinancialGoal, resetFinancialGoals } =
    useFinancialData();

  const [filterTab, setFilterTab] = useState<'all' | 'active' | 'achieved'>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const goalsWithProgress = useMemo<GoalWithProgress[]>(() => {
    return calculateAllGoalsProgress(financialGoals || [], cashflowTransactions || []);
  }, [financialGoals, cashflowTransactions]);

  const filteredGoals = useMemo(() => {
    if (filterTab === 'active') {
      return goalsWithProgress.filter((g) => g.status === 'ACTIVE' && !g.isAchieved);
    }
    if (filterTab === 'achieved') {
      return goalsWithProgress.filter((g) => g.isAchieved || g.status === 'ACHIEVED');
    }
    return goalsWithProgress;
  }, [goalsWithProgress, filterTab]);

  const totalTarget = useMemo(
    () => goalsWithProgress.reduce((sum, g) => sum + g.targetAmount, 0),
    [goalsWithProgress]
  );

  const totalProgress = useMemo(
    () => goalsWithProgress.reduce((sum, g) => sum + g.totalProgress, 0),
    [goalsWithProgress]
  );

  const totalCashflow = useMemo(
    () => goalsWithProgress.reduce((sum, g) => sum + g.cashflowContributionsTotal, 0),
    [goalsWithProgress]
  );

  const overallPercentage =
    totalTarget > 0 ? Math.min(100, Math.round((totalProgress / totalTarget) * 100)) : 0;

  const handleDelete = async (goalId: string, goalName: string) => {
    try {
      await deleteFinancialGoal(goalId);
      onToast?.(`Removed goal "${goalName}"`);
      setDeletingId(null);
    } catch (err: any) {
      console.error('Failed to delete goal:', err);
    }
  };

  const handleReset = async () => {
    if (window.confirm('Reset financial goals to default recommended goals?')) {
      await resetFinancialGoals();
      onToast?.('Reset financial goals to defaults');
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'EMERGENCY':
        return <ShieldCheck className="w-4 h-4 text-emerald-400" />;
      case 'TRAVEL':
        return <Plane className="w-4 h-4 text-cyan-400" />;
      case 'PURCHASE':
        return <Laptop className="w-4 h-4 text-purple-400" />;
      case 'INVESTMENT':
        return <TrendingUp className="w-4 h-4 text-amber-400" />;
      default:
        return <Target className="w-4 h-4 text-blue-400" />;
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Financial Goals Hub"
      subtitle="Track your milestones powered by actual Cashflow income allocations"
      maxWidth="max-w-4xl"
      id="cashflow-financial-goals-hub-modal"
    >
      <div className="space-y-5 pt-2">
        {/* KPI Cards Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {/* 1. Total Target */}
          <div className="p-3 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
            <span className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider font-heading">
              Total Target
            </span>
            <div className="text-base sm:text-lg font-black text-white font-mono">
              ₹{formatRupee(totalTarget)}
            </div>
            <span className="text-[10px] text-slate-500 font-mono">
              {goalsWithProgress.length} Defined Goals
            </span>
          </div>

          {/* 2. Total Funded */}
          <div className="p-3 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
            <span className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider font-heading">
              Total Funded
            </span>
            <div className="text-base sm:text-lg font-black text-emerald-400 font-mono">
              ₹{formatRupee(totalProgress)}
            </div>
            <span className="text-[10px] text-emerald-400/80 font-mono">
              {overallPercentage}% Completed
            </span>
          </div>

          {/* 3. Cashflow Linked */}
          <div className="p-3 rounded-2xl bg-emerald-950/20 border border-emerald-800/40 space-y-1">
            <span className="text-[10.5px] font-bold text-emerald-300 uppercase tracking-wider font-heading flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-emerald-400" />
              <span>From Cashflow</span>
            </span>
            <div className="text-base sm:text-lg font-black text-emerald-300 font-mono">
              +₹{formatRupee(totalCashflow)}
            </div>
            <span className="text-[10px] text-emerald-400/80 font-mono">
              Real Inflows Linked
            </span>
          </div>

          {/* 4. Total Remaining */}
          <div className="p-3 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
            <span className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider font-heading">
              Remaining
            </span>
            <div className="text-base sm:text-lg font-black text-slate-200 font-mono">
              ₹{formatRupee(Math.max(0, totalTarget - totalProgress))}
            </div>
            <span className="text-[10px] text-slate-500 font-mono">
              To 100% Achievement
            </span>
          </div>
        </div>

        {/* Filter Bar & Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800">
            <button
              type="button"
              onClick={() => setFilterTab('all')}
              className={cn(
                'py-1 px-3 rounded-lg text-xs font-bold font-heading transition-all cursor-pointer',
                filterTab === 'all'
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              )}
            >
              All ({goalsWithProgress.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('active')}
              className={cn(
                'py-1 px-3 rounded-lg text-xs font-bold font-heading transition-all cursor-pointer',
                filterTab === 'active'
                  ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/60 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              )}
            >
              In Progress ({goalsWithProgress.filter((g) => !g.isAchieved).length})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('achieved')}
              className={cn(
                'py-1 px-3 rounded-lg text-xs font-bold font-heading transition-all cursor-pointer',
                filterTab === 'achieved'
                  ? 'bg-teal-950/80 text-teal-300 border border-teal-800/60 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              )}
            >
              Achieved ({goalsWithProgress.filter((g) => g.isAchieved).length})
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="py-1.5 px-3 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 text-slate-400 hover:text-slate-200 text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer font-heading"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Defaults</span>
            </button>
            <button
              type="button"
              onClick={onOpenAddGoal}
              className="py-1.5 px-3.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer font-heading shadow-md shadow-emerald-900/30"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>New Goal</span>
            </button>
          </div>
        </div>

        {/* Goals List */}
        <div className="space-y-3.5 max-h-[60vh] overflow-y-auto pr-1">
          {filteredGoals.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-900/40 border border-slate-800/80 text-center space-y-2">
              <Target className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-sm font-semibold text-slate-300 font-heading">
                No goals in this category
              </p>
              <p className="text-xs text-slate-500">
                Create a new goal or change the filter above to view all.
              </p>
            </div>
          ) : (
            filteredGoals.map((goal) => {
              return (
                <div
                  key={goal.id}
                  className="p-4 sm:p-5 rounded-2xl bg-[#0b1220] border border-slate-800/90 hover:border-slate-700 transition-all space-y-3"
                >
                  {/* Top line: Name, Category, Actions */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-slate-800/80 flex items-center justify-center shrink-0">
                        {getCategoryIcon(goal.category)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-sm font-bold text-white font-heading truncate">
                            {goal.name}
                          </h4>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300 font-mono">
                            {goal.category}
                          </span>
                          {goal.isAchieved && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-950 border border-emerald-800 text-emerald-300 flex items-center gap-1 font-mono">
                              <CheckCircle2 className="w-3 h-3" />
                              Goal Achieved
                            </span>
                          )}
                        </div>
                        {goal.notes && (
                          <p className="text-xs text-slate-400 truncate max-w-lg mt-0.5">
                            {goal.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Actions: Edit, Delete */}
                    <div className="flex items-center gap-1.5 self-end sm:self-auto shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditGoal(goal)}
                        className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white transition-all cursor-pointer"
                        title="Edit Goal"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(goal.id, goal.name)}
                        className="p-1.5 rounded-lg bg-rose-950/40 hover:bg-rose-900/60 border border-rose-800/40 text-rose-300 transition-all cursor-pointer"
                        title="Delete Goal"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Progress Bar & Amount Row */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <div className="flex items-center gap-2">
                        <span className="text-slate-400">Total Funded:</span>
                        <strong className="text-white">₹{formatRupee(goal.totalProgress)}</strong>
                        <span className="text-slate-500">/ ₹{formatRupee(goal.targetAmount)}</span>
                      </div>
                      <div className="font-bold text-emerald-400">
                        {goal.percentage}%
                      </div>
                    </div>

                    <div className="w-full h-2 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-300',
                          goal.isAchieved
                            ? 'bg-emerald-400'
                            : 'bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500'
                        )}
                        style={{ width: `${Math.min(100, goal.percentage)}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-400 pt-0.5">
                      <div className="flex items-center gap-3">
                        <span>
                          Baseline: <strong className="text-slate-300 font-mono">₹{formatRupee(goal.baselineAmount || 0)}</strong>
                        </span>
                        <span>•</span>
                        <span className="text-emerald-400 font-semibold font-mono">
                          Cashflow Contributions: +₹{formatRupee(goal.cashflowContributionsTotal)}
                        </span>
                      </div>
                      {goal.targetDate && (
                        <div className="flex items-center gap-1 text-slate-400 font-mono">
                          <Calendar className="w-3 h-3 text-cyan-400" />
                          <span>Target: {formatFinancialDate(goal.targetDate)}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Linked Cashflow Transactions Accordion / Trace */}
                  {goal.contributions.length > 0 ? (
                    <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-300 uppercase tracking-wider font-heading">
                        <span className="flex items-center gap-1.5 text-emerald-400">
                          <Sparkles className="w-3 h-3" />
                          <span>Linked Cashflow Transactions ({goal.contributions.length})</span>
                        </span>
                        <span className="text-slate-500 font-normal lowercase font-mono">
                          click to inspect in audit modal
                        </span>
                      </div>

                      <div className="space-y-1">
                        {goal.contributions.map((contrib) => {
                          const originalTx = cashflowTransactions.find(
                            (tx) => tx.id === contrib.transactionId
                          );
                          return (
                            <div
                              key={contrib.transactionId}
                              onClick={() => {
                                if (originalTx) {
                                  onInspectTransaction(originalTx);
                                }
                              }}
                              className="flex items-center justify-between p-2 rounded-lg bg-slate-900/60 hover:bg-slate-900 border border-slate-800/60 hover:border-slate-700 transition-colors text-xs font-mono cursor-pointer group"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-slate-500 text-[10.5px]">
                                  {contrib.transactionDate}
                                </span>
                                <span className="text-slate-300 group-hover:text-emerald-300 transition-colors truncate">
                                  {contrib.transactionDescription}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-emerald-400 font-bold">
                                  +₹{formatRupee(contrib.amount)}
                                </span>
                                <ArrowUpRight className="w-3 h-3 text-slate-500 group-hover:text-emerald-300" />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-xl bg-slate-950/40 border border-slate-800/60 text-[11px] text-slate-500 flex items-center justify-between">
                      <span>No Cashflow income transactions allocated to this goal yet.</span>
                      <span className="text-emerald-400/80">Select when recording income</span>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer info & Close */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-800">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Info className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              Goal contributions represent metadata progress attribution. No duplicate transactions are created.
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="py-2 px-5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all cursor-pointer font-heading"
          >
            Close Hub
          </button>
        </div>
      </div>
    </Modal>
  );
};
