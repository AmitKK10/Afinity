import React, { useMemo } from 'react';
import {
  PieChart,
  ChevronRight,
  Plus,
  AlertTriangle,
  CheckCircle2,
  TrendingDown,
  Layers,
} from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import { calculateBudgetVsActual } from '../../services/budgetService';
import { getCategoryIconComponent } from '../categories/CategoryIconPicker';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface BudgetProgressCardProps {
  onOpenBudgetCommandCenter: () => void;
  onOpenAddBudget: () => void;
  selectedMonthStart: string; // YYYY-MM-DD
  selectedMonthEnd: string;   // YYYY-MM-DD
  selectedMonthLabel: string;
}

export const BudgetProgressCard: React.FC<BudgetProgressCardProps> = ({
  onOpenBudgetCommandCenter,
  onOpenAddBudget,
  selectedMonthStart,
  selectedMonthEnd,
  selectedMonthLabel,
}) => {
  const {
    categoryBudgets,
    cashflowTransactions,
    transactionCategories,
  } = useFinancialData();

  // Active budgets
  const activeBudgets = useMemo(() => {
    return categoryBudgets.filter((b) => b.status === 'ACTIVE');
  }, [categoryBudgets]);

  // Calculate Budget vs Actual for the selected month
  const results = useMemo(() => {
    return calculateBudgetVsActual({
      budgets: activeBudgets,
      cashflowTransactions,
      categories: transactionCategories,
      startDate: selectedMonthStart,
      endDate: selectedMonthEnd,
      periodLabel: selectedMonthLabel,
    });
  }, [
    activeBudgets,
    cashflowTransactions,
    transactionCategories,
    selectedMonthStart,
    selectedMonthEnd,
    selectedMonthLabel,
  ]);

  // Sort by highest utilization or over budget to show most relevant
  const sortedResults = useMemo(() => {
    return [...results].sort((a, b) => b.utilizationPercentage - a.utilizationPercentage);
  }, [results]);

  // Overall totals
  const totalBudget = useMemo(
    () => results.reduce((sum, r) => sum + r.limitAmount, 0),
    [results]
  );
  const totalSpent = useMemo(
    () => results.reduce((sum, r) => sum + r.netActual, 0),
    [results]
  );
  const overallUtilization =
    totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;

  return (
    <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-[#0d162a] via-[#091122] to-[#0a1224] border border-amber-500/30 shadow-lg space-y-3">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2.5 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
            <PieChart className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider font-heading">
                Budget Progress
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono">
                Actual vs Limit
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Category spending caps for {selectedMonthLabel}. Purely planning limits; balances &amp; Net Worth remain unchanged.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            id="cashflow-view-all-budgets-btn"
            onClick={onOpenBudgetCommandCenter}
            className="px-3.5 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-750 text-cyan-400 hover:text-cyan-300 border border-slate-700/80 text-xs font-semibold cursor-pointer transition-colors font-heading flex items-center gap-1 shadow-sm"
          >
            <span>View All Budgets ({results.length})</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Content */}
      {results.length === 0 ? (
        <div className="py-4 px-3 rounded-2xl bg-slate-900/40 border border-slate-800/60 text-center text-xs text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span>No budgets currently configured for your expense categories.</span>
          <button
            type="button"
            onClick={onOpenAddBudget}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 text-white font-bold text-xs cursor-pointer shadow-md flex items-center gap-1"
          >
            <Plus className="w-3 h-3" />
            <span>Set First Budget</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {/* Top 3-4 most relevant budgets */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {sortedResults.slice(0, 4).map((res) => {
              const catDef = transactionCategories.find((c) => c.id === res.categoryId);
              const IconComp = getCategoryIconComponent(catDef?.icon);

              return (
                <div
                  key={res.budgetId}
                  onClick={onOpenBudgetCommandCenter}
                  className={cn(
                    "p-3 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-2 group",
                    res.isOverBudget
                      ? "bg-rose-950/20 border-rose-500/40 hover:border-rose-500"
                      : res.isNearLimit
                      ? "bg-amber-950/20 border-amber-500/40 hover:border-amber-500"
                      : "bg-slate-900/60 border-slate-800 hover:border-slate-700"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0 group-hover:scale-105 transition-transform"
                        style={{ backgroundColor: catDef?.color || '#f97316' }}
                      >
                        <IconComp className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="text-xs sm:text-sm font-bold text-white truncate font-heading">
                            {res.categoryName}
                          </h4>
                          <span
                            className={cn(
                              "text-[9px] font-bold px-1.5 py-0.2 rounded font-mono uppercase",
                              res.isOverBudget
                                ? "bg-rose-950 text-rose-300 border border-rose-800"
                                : res.isNearLimit
                                ? "bg-amber-950 text-amber-300 border border-amber-800"
                                : "bg-emerald-950 text-emerald-300 border border-emerald-800"
                            )}
                          >
                            {res.status.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="text-[10.5px] text-slate-400 font-mono">
                          {res.remainingAmount >= 0 ? (
                            <span className="text-emerald-400">
                              ₹{formatRupee(res.remainingAmount)} remaining
                            </span>
                          ) : (
                            <span className="text-rose-400 font-bold">
                              ₹{formatRupee(Math.abs(res.remainingAmount))} over
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs sm:text-sm font-black font-mono text-white">
                        ₹{formatRupee(res.netActual)}
                        <span className="text-[10px] text-slate-400 font-normal">
                          {' '}/ ₹{formatRupee(res.limitAmount)}
                        </span>
                      </div>
                      <div
                        className={cn(
                          "text-[10.5px] font-mono font-bold",
                          res.isOverBudget
                            ? "text-rose-400"
                            : res.isNearLimit
                            ? "text-amber-400"
                            : "text-emerald-400"
                        )}
                      >
                        {res.utilizationPercentage}%
                      </div>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        res.isOverBudget
                          ? "bg-rose-500"
                          : res.isNearLimit
                          ? "bg-amber-500"
                          : "bg-emerald-500"
                      )}
                      style={{ width: `${Math.min(100, Math.max(2, res.utilizationPercentage))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Summary Strip */}
          <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono">
            <div className="flex items-center gap-3 text-slate-300">
              <span>
                Total Budgeted: <strong className="text-white">₹{formatRupee(totalBudget)}</strong>
              </span>
              <span>•</span>
              <span>
                Total Spent: <strong className="text-rose-400">₹{formatRupee(totalSpent)}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-400">Overall Utilization:</span>
              <span
                className={cn(
                  "font-bold",
                  overallUtilization >= 100
                    ? "text-rose-400"
                    : overallUtilization >= 80
                    ? "text-amber-400"
                    : "text-emerald-400"
                )}
              >
                {overallUtilization}%
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
