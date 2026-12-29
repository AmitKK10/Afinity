import React from 'react';
import {
  TrendingUp,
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
    <section
      id="expense-changes-card"
      className={cn(
        'af-card rounded-2xl p-5 sm:p-6 border border-[var(--color-border-default)] space-y-6',
        className
      )}
    >
      {/* Significant Category Changes */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-3 border-b border-[var(--color-border-subtle)]">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-info)] mb-0.5">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Category Change Detection</span>
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-[var(--color-text-primary)] font-heading">
              Spending Shifts (≥20% &amp; meaningful delta)
            </h2>
          </div>
          <span className="text-xs text-[var(--color-text-muted)] tabular-nums">
            {changes.length} flagged
          </span>
        </div>

        {!hasEnoughData ? (
          <div className="af-card-subtle p-4 rounded-xl border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-secondary)] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[var(--color-info)] shrink-0" />
            <span>Not enough historical data from the previous month for change detection.</span>
          </div>
        ) : changes.length === 0 ? (
          <div className="af-card-subtle p-4 rounded-xl border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-secondary)]">
            No category shifted by more than ±20% and ₹500 compared with the previous month.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {changes.map((item) => {
              const isIncrease = item.direction === 'INCREASE';
              return (
                <div
                  key={item.categoryId}
                  className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--color-text-primary)] font-heading truncate">
                      {item.categoryName}
                    </span>
                    <span
                      className={cn(
                        'text-xs font-semibold tabular-nums flex items-center gap-0.5 shrink-0',
                        isIncrease ? 'text-[var(--color-warning)]' : 'text-[var(--color-positive)]'
                      )}
                    >
                      {isIncrease ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                      <span>{isIncrease ? '+' : '−'}{item.pctChange}%</span>
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
                    <span className="text-[var(--color-text-muted)]">
                      {formatRupee(item.previousAmount)} →{' '}
                      <strong className="text-[var(--color-text-primary)]">{formatRupee(item.currentAmount)}</strong>
                    </span>
                    <span className="text-[11px] text-[var(--color-text-secondary)]">
                      Δ {formatRupee(item.diffAmount)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Spending Concentration */}
      <div className="space-y-4 pt-1">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-3 border-b border-[var(--color-border-subtle)]">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-info)] mb-0.5">
              <PieChart className="w-3.5 h-3.5" />
              <span>Spending Concentration</span>
            </div>
            <h3 className="text-base font-semibold text-[var(--color-text-primary)] font-heading">
              Current Period Expense Share
            </h3>
          </div>
        </div>

        {concentration.length === 0 ? (
          <div className="af-card-subtle p-4 rounded-xl border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-secondary)]">
            No expenses recorded for the current month.
          </div>
        ) : (
          <div className="space-y-3">
            {concentration.slice(0, 6).map((item) => (
              <div key={item.categoryId} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[var(--color-text-primary)] truncate">{item.categoryName}</span>
                  <div className="flex items-center gap-3 tabular-nums shrink-0">
                    <span className="text-[var(--color-text-primary)] font-semibold">{formatRupee(item.amount)}</span>
                    <span className="text-[var(--color-info)] w-12 text-right font-semibold">{item.percentage}%</span>
                  </div>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[var(--color-bg-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--color-info)]"
                    style={{ width: `${Math.min(100, Math.max(2, item.percentage))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
