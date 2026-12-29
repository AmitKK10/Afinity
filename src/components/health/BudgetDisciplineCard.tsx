import React from 'react';
import { useNavigate } from 'react-router-dom';
import { PieChart, AlertTriangle, ArrowRight } from 'lucide-react';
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
    <section
      id="budget-discipline-card"
      className={cn(
        'af-card rounded-2xl p-5 sm:p-6 border border-[var(--color-border-default)] space-y-5',
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[var(--color-border-subtle)]">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-info)] mb-0.5">
            <PieChart className="w-3.5 h-3.5" />
            <span>Budget Discipline</span>
          </div>
          <h2 className="text-base sm:text-lg font-semibold text-[var(--color-text-primary)] font-heading">
            Category Budget Performance
          </h2>
        </div>

        <button
          type="button"
          onClick={() => navigate('/budgets')}
          className="text-xs font-semibold text-[var(--color-info)] hover:underline flex items-center gap-1 self-start sm:self-auto cursor-pointer whitespace-nowrap"
        >
          <span>Open Budgets</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 4 Status Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
          <div className="text-[11px] text-[var(--color-text-muted)]">Active</div>
          <div className="text-lg font-semibold text-[var(--color-text-primary)] font-heading tabular-nums mt-1">
            {budgetHealth.activeCount}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] tabular-nums mt-1 truncate">
            {formatRupee(budgetHealth.totalBudget)}
          </div>
        </div>

        <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
          <div className="text-[11px] text-[var(--color-positive)] font-medium">Under</div>
          <div className="text-lg font-semibold text-[var(--color-positive)] font-heading tabular-nums mt-1">
            {budgetHealth.underCount}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] mt-1">&lt;85% used</div>
        </div>

        <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
          <div className="text-[11px] text-[var(--color-warning)] font-medium">Near Limit</div>
          <div className="text-lg font-semibold text-[var(--color-warning)] font-heading tabular-nums mt-1">
            {budgetHealth.nearLimitCount}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] mt-1">85–100%</div>
        </div>

        <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
          <div className="text-[11px] text-[var(--color-negative)] font-medium">Over</div>
          <div className="text-lg font-semibold text-[var(--color-negative)] font-heading tabular-nums mt-1">
            {budgetHealth.overCount}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] mt-1">&gt;100%</div>
        </div>
      </div>

      {/* Pace Bar */}
      <div className="af-card-subtle p-4 rounded-xl border border-[var(--color-border-subtle)] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
          <span className="text-[var(--color-text-secondary)]">
            Month elapsed: <strong className="text-[var(--color-text-primary)]">Day {currentDay}/{totalDaysInMonth} ({monthElapsedPct}%)</strong>
          </span>
          <span className="text-[var(--color-text-secondary)]">
            Spent: <strong className="text-[var(--color-text-primary)]">{formatRupee(budgetHealth.totalSpent)}</strong> / {formatRupee(budgetHealth.totalBudget)} ({budgetHealth.overallUtilization}%)
          </span>
        </div>

        <div className="w-full h-2 rounded-full bg-[var(--color-bg-card)] overflow-hidden border border-[var(--color-border-subtle)]">
          <div
            className={cn(
              'h-full rounded-full transition-all',
              budgetHealth.overallUtilization > 100
                ? 'bg-[var(--color-negative)]'
                : budgetHealth.overallUtilization > 85
                ? 'bg-[var(--color-warning)]'
                : 'bg-[var(--color-positive)]'
            )}
            style={{ width: `${Math.min(100, budgetHealth.overallUtilization)}%` }}
          />
        </div>
      </div>

      {budgetHealth.overBudgetCategories.length > 0 && (
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-negative)] flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Categories Exceeding Limit</span>
          </div>

          <div className="space-y-2">
            {budgetHealth.overBudgetCategories.map((cat) => (
              <div
                key={cat.name}
                className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] flex items-center justify-between gap-2 text-xs tabular-nums"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-[var(--color-text-primary)] block truncate">{cat.name}</span>
                  <div className="text-[var(--color-text-secondary)] text-[11px]">
                    Limit {formatRupee(cat.limit)} · Spent {formatRupee(cat.spent)}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[var(--color-negative)] font-semibold">+{formatRupee(cat.overAmount)}</span>
                  <div className="text-[10px] text-[var(--color-text-muted)]">
                    {Math.round((cat.spent / (cat.limit || 1)) * 100)}%
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
