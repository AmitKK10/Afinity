import React from 'react';
import {
  TrendingUp,
  TrendingDown,
  PieChart,
  ArrowUpRight,
  ArrowDownRight,
  AlertCircle,
} from 'lucide-react';
import { CategoryExpenseChange, SpendingConcentrationItem } from '../../types';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface ExpenseChangesCardProps {
  changes: CategoryExpenseChange[];
  hasEnoughData: boolean;
  concentration: SpendingConcentrationItem[];
  className?: string;
}

export const ExpenseChangesCard: React.FC<ExpenseChangesCardProps> = ({
  changes,
  hasEnoughData,
  concentration,
  className,
}) => {
  return (
    <div
      id="expense-changes-card"
      className={cn(
        'rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-[#0e1628] via-[#091222] to-[#070d1a] border border-cyan-500/20 shadow-xl space-y-6',
        className
      )}
    >
      {/* Section 1: Significant Category Changes */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-3 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 mb-0.5">
              <TrendingUp className="w-4 h-4 text-cyan-400" />
              <span>CATEGORY CHANGE DETECTION</span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-white font-heading">
              Shifts in Category Spending (≥20% & meaningful delta)
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {changes.length} significant changes flagged
          </span>
        </div>

        {!hasEnoughData ? (
          <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800 text-xs text-slate-400 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-slate-500 shrink-0" />
            <span>Not enough historical data from previous month to perform change detection.</span>
          </div>
        ) : changes.length === 0 ? (
          <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800 text-xs text-slate-400">
            No category experienced a change greater than ±20% and ₹500 compared with the previous month.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {changes.map((item) => {
              const isIncrease = item.direction === 'INCREASE';
              return (
                <div
                  key={item.categoryId}
                  className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800/80 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white font-heading truncate">
                      {item.categoryName}
                    </span>
                    <span
                      className={cn(
                        'text-xs font-mono font-bold flex items-center gap-0.5',
                        isIncrease ? 'text-amber-400' : 'text-emerald-400'
                      )}
                    >
                      {isIncrease ? (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowDownRight className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isIncrease ? '+' : '−'}
                        {item.pctChange}%
                      </span>
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between text-xs font-mono">
                    <span className="text-slate-400">
                      {item.previousAmount > 0 ? formatRupee(item.previousAmount) : '₹0'} →{' '}
                      <strong className="text-white">{formatRupee(item.currentAmount)}</strong>
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Δ {formatRupee(item.diffAmount)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 2: Spending Concentration */}
      <div className="space-y-4 pt-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-3 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 mb-0.5">
              <PieChart className="w-4 h-4 text-cyan-400" />
              <span>SPENDING CONCENTRATION</span>
            </div>
            <h3 className="text-sm sm:text-base font-bold text-white font-heading">
              Current Period Expense Distribution
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-400">Factual breakdown by share</span>
        </div>

        {concentration.length === 0 ? (
          <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800 text-xs text-slate-400">
            No expenses recorded for the current month.
          </div>
        ) : (
          <div className="space-y-3">
            {concentration.slice(0, 6).map((item) => (
              <div key={item.categoryId} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-200">{item.categoryName}</span>
                  <div className="flex items-center gap-3 font-mono">
                    <span className="text-white font-bold">{formatRupee(item.amount)}</span>
                    <span className="text-cyan-400 w-12 text-right">{item.percentage}%</span>
                  </div>
                </div>
                {/* Horizontal Bar */}
                <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-blue-500"
                    style={{ width: `${Math.min(100, Math.max(2, item.percentage))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
