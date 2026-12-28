import React from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { formatPercentage, formatRupee } from '../../utils/formatters';
import type { CashflowOverviewStats } from '../../utils/cashflowDisplayPrefs';

interface CashflowMonthlyOverviewProps {
  overview: CashflowOverviewStats;
  previousOverview: CashflowOverviewStats | null;
  periodLabel: string;
  previousPeriodLabel: string | null;
  isIncompleteCurrentMonth: boolean;
  onSelectTransaction?: (txId: string) => void;
}

export const CashflowMonthlyOverview: React.FC<CashflowMonthlyOverviewProps> = ({
  overview,
  previousOverview,
  periodLabel,
  previousPeriodLabel,
  isIncompleteCurrentMonth,
  onSelectTransaction,
}) => {
  const expenseDeltaPct =
    previousOverview && previousOverview.netSpending > 0
      ? ((overview.netSpending - previousOverview.netSpending) / previousOverview.netSpending) * 100
      : null;

  const incomeDeltaPct =
    previousOverview && previousOverview.incomeTotal > 0
      ? ((overview.incomeTotal - previousOverview.incomeTotal) / previousOverview.incomeTotal) * 100
      : null;

  const largestExpName =
    overview.largestExpense?.merchant ||
    overview.largestExpense?.description ||
    overview.largestExpense?.subcategoryName ||
    overview.largestExpense?.categoryName ||
    'None';

  const largestIncName =
    overview.largestIncome?.description ||
    overview.largestIncome?.merchant ||
    overview.largestIncome?.subcategoryName ||
    overview.largestIncome?.categoryName ||
    'None';

  return (
    <section
      className="af-card rounded-2xl p-5 sm:p-6 space-y-4 min-w-0"
      data-ui-v2="true"
      aria-label="Period overview"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-[var(--color-divider)]">
        <div>
          <span className="af-editorial-eyebrow text-[var(--color-text-muted)]">
            Period Overview
          </span>
          <h2 className="font-heading text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] mt-0.5">
            {periodLabel}
          </h2>
        </div>

        {previousOverview && previousPeriodLabel && (
          <p className="text-[11px] text-[var(--color-text-muted)]">
            Compared with {previousPeriodLabel}
            {isIncompleteCurrentMonth ? ' · Current month is still in progress' : ''}
          </p>
        )}
      </div>

      {/* Editorial Key Figures Strip — asymmetric typography, hairline dividers, zero card-box noise */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 min-w-0">
        {/* 1. Leading Category */}
        <div className="space-y-1 min-w-0">
          <span className="text-[11px] font-medium text-[var(--color-text-muted)] block">
            Leading Spending Category
          </span>
          {overview.leadingCategory ? (
            <>
              <div className="font-heading text-base sm:text-lg font-semibold text-[var(--color-text-primary)] truncate">
                {overview.leadingCategory.name}
              </div>
              <div className="text-xs text-[var(--color-text-secondary)] af-tabular-num">
                {formatRupee(overview.leadingCategory.amount)} · {overview.leadingCategory.percentage}% of net spend
              </div>
            </>
          ) : (
            <div className="text-sm text-[var(--color-text-dim)]">No expenses recorded</div>
          )}
        </div>

        {/* 2. Largest Expense */}
        <div className="space-y-1 min-w-0 sm:border-l border-[var(--color-divider)] sm:pl-5">
          <span className="text-[11px] font-medium text-[var(--color-text-muted)] block">
            Largest Expense
          </span>
          {overview.largestExpense ? (
            <button
              type="button"
              onClick={() => onSelectTransaction?.(overview.largestExpense!.id)}
              className="text-left group cursor-pointer w-full min-w-0"
            >
              <div
                className="font-heading text-base sm:text-lg font-semibold af-tabular-num"
                style={{ color: 'var(--color-negative)' }}
              >
                {formatRupee(overview.largestExpense.amount)}
              </div>
              <div className="text-xs text-[var(--color-text-secondary)] truncate group-hover:text-[var(--color-accent-primary)] transition-colors">
                {largestExpName}
              </div>
            </button>
          ) : (
            <div className="text-sm text-[var(--color-text-dim)]">None recorded</div>
          )}
        </div>

        {/* 3. Largest Income */}
        <div className="space-y-1 min-w-0 xl:border-l border-[var(--color-divider)] xl:pl-5">
          <span className="text-[11px] font-medium text-[var(--color-text-muted)] block">
            Largest Income
          </span>
          {overview.largestIncome ? (
            <button
              type="button"
              onClick={() => onSelectTransaction?.(overview.largestIncome!.id)}
              className="text-left group cursor-pointer w-full min-w-0"
            >
              <div
                className="font-heading text-base sm:text-lg font-semibold af-tabular-num"
                style={{ color: 'var(--color-positive)' }}
              >
                {formatRupee(overview.largestIncome.amount)}
              </div>
              <div className="text-xs text-[var(--color-text-secondary)] truncate group-hover:text-[var(--color-accent-primary)] transition-colors">
                {largestIncName}
              </div>
            </button>
          ) : (
            <div className="text-sm text-[var(--color-text-dim)]">None recorded</div>
          )}
        </div>

        {/* 4. Honest Month-over-Month & Neutral Volume */}
        <div className="space-y-1 min-w-0 sm:border-l border-[var(--color-divider)] sm:pl-5">
          <span className="text-[11px] font-medium text-[var(--color-text-muted)] block">
            Neutral Movements
          </span>
          <div className="font-heading text-base sm:text-lg font-semibold text-[var(--color-text-primary)] af-tabular-num">
            {formatRupee(overview.transferTotal + overview.cardPaymentTotal)}
          </div>
          <div className="text-xs text-[var(--color-text-secondary)] af-tabular-num">
            {overview.transferCount} transfer{overview.transferCount === 1 ? '' : 's'} · {overview.cardPaymentCount} card bill{overview.cardPaymentCount === 1 ? '' : 's'}
          </div>
        </div>
      </div>

      {/* Previous-Month Comparison Strip (Only rendered when meaningful) */}
      {previousOverview && previousPeriodLabel && (incomeDeltaPct !== null || expenseDeltaPct !== null) && (
        <div className="pt-3 border-t border-[var(--color-divider)] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
          {incomeDeltaPct !== null && Number.isFinite(incomeDeltaPct) && (
            <span className="inline-flex items-center gap-1.5 text-[var(--color-text-secondary)] af-tabular-num">
              {incomeDeltaPct >= 0 ? (
                <ArrowUpRight className="w-3.5 h-3.5" style={{ color: 'var(--color-positive)' }} />
              ) : (
                <ArrowDownRight className="w-3.5 h-3.5" style={{ color: 'var(--color-negative)' }} />
              )}
              <span>
                Income {formatPercentage(incomeDeltaPct, true, 1)} vs {previousPeriodLabel}
              </span>
            </span>
          )}
          {expenseDeltaPct !== null && Number.isFinite(expenseDeltaPct) && (
            <span className="inline-flex items-center gap-1.5 text-[var(--color-text-secondary)] af-tabular-num">
              {expenseDeltaPct <= 0 ? (
                <ArrowDownRight className="w-3.5 h-3.5" style={{ color: 'var(--color-positive)' }} />
              ) : (
                <ArrowUpRight className="w-3.5 h-3.5" style={{ color: 'var(--color-negative)' }} />
              )}
              <span>
                Net Spend {formatPercentage(expenseDeltaPct, true, 1)} vs {previousPeriodLabel}
              </span>
            </span>
          )}
          {overview.mmImportedCount > 0 && (
            <span className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
              Includes {overview.mmImportedCount.toLocaleString('en-IN')} Money Manager record{overview.mmImportedCount === 1 ? '' : 's'}
            </span>
          )}
        </div>
      )}
    </section>
  );
};
