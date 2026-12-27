import React from 'react';
import {
  TrendingUp,
  TrendingDown,
  Coins,
  CalendarClock,
  Plus,
  ArrowLeftRight,
  CreditCard,
  Target,
  PieChart,
  ArrowRight,
} from 'lucide-react';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface DailyMoneyOverviewCardProps {
  currentMonthNetCashflow: number;
  currentMonthInvestments: number;
  overBudgetCount: number;
  nearLimitBudgetCount: number;
  upcomingObligationsAmount: number;
  upcoming7DaysAmount?: number;
  onAddExpense: () => void;
  onAddIncome: () => void;
  onTransfer: () => void;
  onPayCard: () => void;
  onInvest: () => void;
  onOpenBudgets: () => void;
  onOpenGoals: () => void;
  className?: string;
}

export const DailyMoneyOverviewCard: React.FC<DailyMoneyOverviewCardProps> = ({
  currentMonthNetCashflow,
  currentMonthInvestments,
  overBudgetCount,
  nearLimitBudgetCount,
  upcomingObligationsAmount,
  upcoming7DaysAmount = 0,
  onAddExpense,
  onAddIncome,
  onTransfer,
  onPayCard,
  onInvest,
  onOpenBudgets,
  onOpenGoals,
  className,
}) => {
  const isSurplus = currentMonthNetCashflow >= 0;

  return (
    <section
      id="daily-money-overview-card"
      data-ui-v2=""
      className={cn(
        'rounded-3xl p-5 sm:p-6 bg-[var(--color-bg-card)] border border-[var(--color-border-default)] shadow-sm space-y-5',
        className
      )}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 pb-4 border-b border-[var(--color-divider)]">
        <div>
          <span className="af-editorial-eyebrow text-[var(--color-accent-primary)] block mb-1">
            Daily Briefing
          </span>
          <h2 className="font-heading text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] tracking-tight">
            Money Overview
          </h2>
        </div>
        <a
          href="#/health"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-accent-primary)] hover:underline shrink-0 mt-1"
        >
          <span>Health Insights</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* Editorial Narrative Statement */}
      <p className="text-[13px] sm:text-sm text-[var(--color-text-secondary)] leading-relaxed max-w-3xl">
        This month you hold a{' '}
        <strong
          className="font-semibold af-tabular-num"
          style={{ color: isSurplus ? 'var(--color-positive)' : 'var(--color-negative)' }}
        >
          {isSurplus ? 'positive net cashflow of ' : 'net cashflow deficit of '}
          {formatRupee(Math.abs(currentMonthNetCashflow))}
        </strong>
        {currentMonthInvestments > 0 && (
          <>
            , deployed{' '}
            <strong className="font-semibold text-[var(--color-text-primary)] af-tabular-num">
              {formatRupee(currentMonthInvestments)}
            </strong>{' '}
            into investments
          </>
        )}
        {overBudgetCount > 0 ? (
          <>
            ,{' '}
            <strong className="font-semibold text-[var(--color-negative)]">
              {overBudgetCount} {overBudgetCount === 1 ? 'budget is' : 'budgets are'} over limit
            </strong>
          </>
        ) : nearLimitBudgetCount > 0 ? (
          <>
            ,{' '}
            <strong className="font-semibold text-[var(--color-warning)]">
              {nearLimitBudgetCount} {nearLimitBudgetCount === 1 ? 'budget is' : 'budgets are'} near limit
            </strong>
          </>
        ) : (
          <>, all active budgets are on track</>
        )}
        {upcoming7DaysAmount > 0 ? (
          <>
            , and{' '}
            <strong className="font-semibold text-[var(--color-text-primary)] af-tabular-num">
              {formatRupee(upcoming7DaysAmount)}
            </strong>{' '}
            in dues fall within the next 7 days.
          </>
        ) : (
          <>, with no dues scheduled in the next 7 days.</>
        )}
      </p>

      {/* Hairline-Divided 4-Column Metric Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-[var(--color-divider)] divide-y lg:divide-y-0 lg:divide-x divide-[var(--color-divider)]">
        <div className="py-3.5 pr-3 lg:pr-4 flex flex-col justify-between min-w-0">
          <span className="text-[11px] font-medium text-[var(--color-text-muted)] flex items-center gap-1.5">
            {isSurplus ? (
              <TrendingUp className="w-3.5 h-3.5 text-[var(--color-positive)] shrink-0" />
            ) : (
              <TrendingDown className="w-3.5 h-3.5 text-[var(--color-negative)] shrink-0" />
            )}
            <span className="truncate">This Month Net</span>
          </span>
          <div
            className="font-heading text-base sm:text-lg font-semibold mt-1.5 af-tabular-num truncate"
            style={{ color: isSurplus ? 'var(--color-positive)' : 'var(--color-negative)' }}
          >
            {isSurplus ? '+' : '−'}
            {formatRupee(Math.abs(currentMonthNetCashflow))}
          </div>
          <span className="text-[10px] text-[var(--color-text-dim)] mt-0.5">
            {isSurplus ? 'Operating surplus' : 'Operating deficit'}
          </span>
        </div>

        <div className="py-3.5 pl-3 lg:px-4 border-l border-[var(--color-divider)] lg:border-l-0 flex flex-col justify-between min-w-0">
          <span className="text-[11px] font-medium text-[var(--color-text-muted)] flex items-center gap-1.5">
            <Coins className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0" />
            <span className="truncate">Capital Invested</span>
          </span>
          <div className="font-heading text-base sm:text-lg font-semibold text-[var(--color-text-primary)] mt-1.5 af-tabular-num truncate">
            {formatRupee(currentMonthInvestments)}
          </div>
          <span className="text-[10px] text-[var(--color-text-dim)] mt-0.5">
            Deployed this month
          </span>
        </div>

        <div className="py-3.5 pr-3 lg:px-4 flex flex-col justify-between min-w-0">
          <span className="text-[11px] font-medium text-[var(--color-text-muted)] flex items-center gap-1.5">
            <PieChart className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0" />
            <span className="truncate">Budget Status</span>
          </span>
          <div
            className="font-heading text-base sm:text-lg font-semibold mt-1.5 truncate"
            style={{
              color:
                overBudgetCount > 0
                  ? 'var(--color-negative)'
                  : nearLimitBudgetCount > 0
                  ? 'var(--color-warning)'
                  : 'var(--color-positive)',
            }}
          >
            {overBudgetCount > 0
              ? `${overBudgetCount} Over Limit`
              : nearLimitBudgetCount > 0
              ? `${nearLimitBudgetCount} Near Limit`
              : 'On Track'}
          </div>
          <span className="text-[10px] text-[var(--color-text-dim)] mt-0.5">
            Spending discipline
          </span>
        </div>

        <div className="py-3.5 pl-3 lg:pl-4 border-l border-[var(--color-divider)] lg:border-l-0 flex flex-col justify-between min-w-0">
          <span className="text-[11px] font-medium text-[var(--color-text-muted)] flex items-center gap-1.5">
            <CalendarClock className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0" />
            <span className="truncate">Upcoming Due</span>
          </span>
          <div className="font-heading text-base sm:text-lg font-semibold text-[var(--color-text-primary)] mt-1.5 af-tabular-num truncate">
            {formatRupee(upcomingObligationsAmount)}
          </div>
          <span className="text-[10px] text-[var(--color-text-dim)] mt-0.5">
            Next 30 days
          </span>
        </div>
      </div>

      {/* Cohesive Tactile Action Bar */}
      <div className="space-y-2.5">
        <span className="af-editorial-eyebrow text-[var(--color-text-dim)] block">
          Quick Actions
        </span>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          <button
            type="button"
            id="shortcut-btn-expense"
            onClick={onAddExpense}
            className="flex items-center justify-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-[var(--color-negative-soft)] hover:opacity-90 border border-[var(--color-negative-border)] text-[var(--color-negative)] text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Expense</span>
          </button>

          <button
            type="button"
            id="shortcut-btn-income"
            onClick={onAddIncome}
            className="flex items-center justify-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-[var(--color-positive-soft)] hover:opacity-90 border border-[var(--color-positive-border)] text-[var(--color-positive)] text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Income</span>
          </button>

          <button
            type="button"
            id="shortcut-btn-transfer"
            onClick={onTransfer}
            className="flex items-center justify-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
            <span>Transfer</span>
          </button>

          <button
            type="button"
            id="shortcut-btn-pay-card"
            onClick={onPayCard}
            className="flex items-center justify-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer"
          >
            <CreditCard className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
            <span>Pay Card</span>
          </button>

          <button
            type="button"
            id="shortcut-btn-invest"
            onClick={onInvest}
            className="flex items-center justify-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer"
          >
            <Coins className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
            <span>Invest</span>
          </button>

          <button
            type="button"
            id="shortcut-btn-budgets"
            onClick={onOpenBudgets}
            className="flex items-center justify-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer"
          >
            <PieChart className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
            <span>Budgets</span>
          </button>

          <button
            type="button"
            id="shortcut-btn-goals"
            onClick={onOpenGoals}
            className="flex items-center justify-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer col-span-2 sm:col-span-1"
          >
            <Target className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
            <span>Goals</span>
          </button>
        </div>
      </div>
    </section>
  );
};
