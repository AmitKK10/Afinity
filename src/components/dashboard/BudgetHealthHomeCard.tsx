import React, { useMemo } from 'react';
import {
  PieChart,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Plus,
  ShieldCheck,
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

  // Active budgets
  const activeBudgets = useMemo(() => {
    return (categoryBudgets || []).filter((b) => b.status === 'ACTIVE');
  }, [categoryBudgets]);

  // Current Month Dates
  const { startDate, endDate, periodLabel } = useMemo(() => {
    return getBudgetPeriodDates('MONTHLY');
  }, []);

  // Budget vs Actual Performance
  const results = useMemo(() => {
    return calculateBudgetVsActual({
      budgets: activeBudgets,
      cashflowTransactions,
      categories: transactionCategories,
      startDate,
      endDate,
      periodLabel,
    });
  }, [activeBudgets, cashflowTransactions, transactionCategories, startDate, endDate, periodLabel]);

  // Budget Health Counts (Requirement 7)
  const healthStats = useMemo(() => {
    const active = results.length;
    let under = 0;
    let nearLimit = 0;
    let over = 0;
    let totalBudget = 0;
    let totalSpent = 0;

    for (const r of results) {
      totalBudget += Number(r.limitAmount || 0);
      totalSpent += Number(r.netActualAmount || 0);

      if (r.status === 'OVER_BUDGET') {
        over += 1;
      } else if (r.status === 'NEAR_LIMIT') {
        nearLimit += 1;
      } else {
        under += 1;
      }
    }

    const overallUtilization = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;

    return {
      active,
      under,
      nearLimit,
      over,
      totalBudget,
      totalSpent,
      overallUtilization,
    };
  }, [results]);

  return (
    <div
      id="budget-health-home-card"
      onClick={onOpenBudgetCommandCenter}
      className={cn(
        'rounded-3xl p-4 sm:p-5 bg-gradient-to-br from-[#0e1628] via-[#091222] to-[#070d1a] border border-cyan-500/30 hover:border-cyan-500/50 shadow-xl space-y-4 cursor-pointer transition-all group',
        className
      )}
    >
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 group-hover:scale-105 transition-transform flex-shrink-0">
            <PieChart className="w-4 h-4 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider font-heading">
                Budget Health
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono">
                {periodLabel}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Discipline radar across category spending limits and actual consumption
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 text-xs font-bold text-amber-400 group-hover:text-amber-300 transition-colors font-heading self-start sm:self-auto">
          <span>Command Center</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
        </div>
      </div>

      {/* Health Stats Grid (Requirement 7: Active, Under, Near Limit, Over) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs">
        {/* Active Budgets */}
        <div className="p-3 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between">
          <span className="text-[10px] uppercase font-bold text-slate-400 font-heading">
            Active Budgets
          </span>
          <div className="text-lg font-black text-white mt-1">
            {healthStats.active} Active
          </div>
          <span className="text-[9.5px] text-slate-500 mt-0.5">
            Categories tracked
          </span>
        </div>

        {/* Under Budget */}
        <div className="p-3 rounded-2xl bg-emerald-950/20 border border-emerald-900/40 flex flex-col justify-between">
          <span className="text-[10px] uppercase font-bold text-emerald-400 font-heading flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" />
            <span>Under Budget</span>
          </span>
          <div className="text-lg font-black text-emerald-400 mt-1">
            {healthStats.under} Safe
          </div>
          <span className="text-[9.5px] text-slate-500 mt-0.5">
            Well within limits
          </span>
        </div>

        {/* Near Limit */}
        <div className="p-3 rounded-2xl bg-amber-950/20 border border-amber-900/40 flex flex-col justify-between">
          <span className="text-[10px] uppercase font-bold text-amber-400 font-heading flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" />
            <span>Near Limit</span>
          </span>
          <div className="text-lg font-black text-amber-400 mt-1">
            {healthStats.nearLimit} Warning
          </div>
          <span className="text-[9.5px] text-slate-500 mt-0.5">
            Approaching ceiling
          </span>
        </div>

        {/* Over Budget */}
        <div className="p-3 rounded-2xl bg-rose-950/20 border border-rose-900/40 flex flex-col justify-between">
          <span className="text-[10px] uppercase font-bold text-rose-400 font-heading flex items-center gap-1">
            <AlertCircle className="w-3 h-3" />
            <span>Over Budget</span>
          </span>
          <div className="text-lg font-black text-rose-400 mt-1">
            {healthStats.over} Over
          </div>
          <span className="text-[9.5px] text-slate-500 mt-0.5">
            Limit exceeded
          </span>
        </div>
      </div>

      {/* Overall Utilization Bar & Top Category Snippet */}
      {healthStats.active === 0 ? (
        <div className="p-4 rounded-2xl bg-slate-900/40 border border-dashed border-slate-800 text-center space-y-2">
          <p className="text-xs text-slate-400">
            No category budgets active for this month.
          </p>
          {onOpenAddBudget && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenAddBudget();
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold font-heading cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Category Budget</span>
            </button>
          )}
        </div>
      ) : (
        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800/80 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-slate-400 font-medium">
              Overall Budget Utilization: <strong className="text-white font-bold">{healthStats.overallUtilization}%</strong>
            </span>
            <span className="text-slate-400">
              ₹{formatRupee(healthStats.totalSpent)} / ₹{formatRupee(healthStats.totalBudget)}
            </span>
          </div>

          {/* Progress Meter */}
          <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-500',
                healthStats.overallUtilization >= 100
                  ? 'bg-rose-500'
                  : healthStats.overallUtilization >= 80
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
              )}
              style={{ width: `${Math.min(100, healthStats.overallUtilization)}%` }}
            />
          </div>

          {/* Top 3 categories preview */}
          <div className="pt-2 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-mono">
            {results.slice(0, 3).map((r) => (
              <div key={r.budgetId} className="p-2 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-300 truncate max-w-[120px] font-sans font-semibold">
                  {r.categoryName}
                </span>
                <span
                  className={cn(
                    'font-bold text-[11px]',
                    r.status === 'OVER_BUDGET'
                      ? 'text-rose-400'
                      : r.status === 'NEAR_LIMIT'
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                  )}
                >
                  {r.utilizationPercentage}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
