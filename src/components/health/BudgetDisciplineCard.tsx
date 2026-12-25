import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  PieChart,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface BudgetDisciplineCardProps {
  budgetHealth: {
    activeCount: number;
    underCount: number;
    nearLimitCount: number;
    overCount: number;
    totalBudget: number;
    totalSpent: number;
    overallUtilization: number;
    overBudgetCategories: Array<{ name: string; limit: number; spent: number; overAmount: number }>;
  };
  className?: string;
}

export const BudgetDisciplineCard: React.FC<BudgetDisciplineCardProps> = ({
  budgetHealth,
  className,
}) => {
  const navigate = useNavigate();
  const now = new Date();
  const totalDaysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const currentDay = now.getDate();
  const monthElapsedPct = Math.round((currentDay / totalDaysInMonth) * 100);

  return (
    <div
      id="budget-discipline-card"
      className={cn(
        'rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-[#0e1628] via-[#091222] to-[#070d1a] border border-cyan-500/20 shadow-xl space-y-5',
        className
      )}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 mb-0.5">
            <PieChart className="w-4 h-4 text-cyan-400" />
            <span>BUDGET STATUS & LIMIT DISCIPLINE</span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-white font-heading">
            Category Budget Performance
          </h2>
        </div>

        <button
          type="button"
          onClick={() => navigate('/cashflow')}
          className="text-xs font-mono text-cyan-400 hover:text-cyan-300 flex items-center gap-1 self-start sm:self-auto cursor-pointer"
        >
          <span>Budget Command Center</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 4 Health Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="text-[11px] font-mono text-slate-400">Active Budgets</div>
          <div className="text-lg font-bold text-white font-heading mt-1">
            {budgetHealth.activeCount}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">
            Limit: {formatRupee(budgetHealth.totalBudget)}
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="text-[11px] font-mono text-emerald-400 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" />
            <span>Under Budget</span>
          </div>
          <div className="text-lg font-bold text-emerald-400 font-heading mt-1">
            {budgetHealth.underCount}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">&lt;85% utilized</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="text-[11px] font-mono text-amber-400 flex items-center gap-1">
            <AlertCircle className="w-3 h-3" />
            <span>Near Limit</span>
          </div>
          <div className="text-lg font-bold text-amber-400 font-heading mt-1">
            {budgetHealth.nearLimitCount}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">85% to 100%</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="text-[11px] font-mono text-rose-400 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" />
            <span>Over Budget</span>
          </div>
          <div className="text-lg font-bold text-rose-400 font-heading mt-1">
            {budgetHealth.overCount}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">&gt;100% exceeded</div>
        </div>
      </div>

      {/* Progress Comparison: Month Elapsed vs Budget Spent */}
      <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800/80 space-y-3">
        <div className="flex items-center justify-between text-xs font-mono">
          <span className="text-slate-400">
            Month Elapsed: <strong>Day {currentDay} of {totalDaysInMonth} ({monthElapsedPct}%)</strong>
          </span>
          <span className="text-slate-200">
            Overall Budget Spent: <strong>{formatRupee(budgetHealth.totalSpent)} of {formatRupee(budgetHealth.totalBudget)} ({budgetHealth.overallUtilization}%)</strong>
          </span>
        </div>

        {/* Dual Bar */}
        <div className="space-y-1.5">
          <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className={cn(
                'h-full rounded-full transition-all',
                budgetHealth.overallUtilization > 100
                  ? 'bg-rose-500'
                  : budgetHealth.overallUtilization > 85
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
              )}
              style={{ width: `${Math.min(100, budgetHealth.overallUtilization)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Over-Budget Categories Callout */}
      {budgetHealth.overBudgetCategories.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="text-xs font-mono text-rose-400 font-semibold uppercase tracking-wider flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Categories Exceeding Monthly Limit</span>
          </div>

          <div className="space-y-2">
            {budgetHealth.overBudgetCategories.map((cat) => (
              <div
                key={cat.name}
                className="p-3 rounded-xl bg-rose-950/20 border border-rose-900/40 flex items-center justify-between text-xs font-mono"
              >
                <div>
                  <span className="font-bold text-white">{cat.name}</span>
                  <div className="text-slate-400 text-[11px]">
                    Limit: {formatRupee(cat.limit)} · Spent: {formatRupee(cat.spent)}
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-rose-400 font-bold">+{formatRupee(cat.overAmount)} over</span>
                  <div className="text-[10px] text-slate-500">
                    {Math.round((cat.spent / (cat.limit || 1)) * 100)}% of limit
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
