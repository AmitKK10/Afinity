import React from 'react';
import { TrendingUp } from 'lucide-react';
import { CashflowTrendSummary } from '../../types';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface CashflowTrendCardProps {
  trend: CashflowTrendSummary;
  className?: string;
}

export const CashflowTrendCard: React.FC<CashflowTrendCardProps> = ({ trend, className }) => {
  const {
    currentMonth,
    previousMonth,
    incomeChangePct,
    expenseChangePct,
    threeMonthAverage,
    historyMonths,
    hasEnoughHistoricalData,
  } = trend;

  return (
    <section
      id="cashflow-trend-card"
      className={cn(
        'af-card rounded-2xl p-5 sm:p-6 border border-[var(--color-border-default)] space-y-5',
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[var(--color-border-subtle)]">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-info)] mb-0.5">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Cashflow Trend Analysis</span>
          </div>
          <h2 className="text-base sm:text-lg font-semibold text-[var(--color-text-primary)] font-heading">
            Current vs Previous Period Movement
          </h2>
        </div>

        {hasEnoughHistoricalData && previousMonth && (
          <div className="text-xs text-[var(--color-text-muted)] self-start sm:self-auto">
            Comparing <strong className="text-[var(--color-text-primary)]">{currentMonth.monthName}</strong> vs{' '}
            <span className="text-[var(--color-text-secondary)]">{previousMonth.monthName}</span>
          </div>
        )}
      </div>

      {/* 4-Metric Comparison Grid */}
      <div className="grid grid-cols-1 min-[390px]:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
          <div className="text-[11px] text-[var(--color-text-muted)]">Operating Inflow</div>
          <div className="text-base sm:text-lg font-semibold text-[var(--color-text-primary)] font-heading tabular-nums mt-1">
            {formatRupee(currentMonth.income)}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] mt-1 tabular-nums">
            {previousMonth ? (
              <span>
                vs {formatRupee(previousMonth.income)}
                {incomeChangePct !== null && (
                  <span
                    className={cn(
                      'ml-1 font-semibold',
                      incomeChangePct >= 0 ? 'text-[var(--color-positive)]' : 'text-[var(--color-text-secondary)]'
                    )}
                  >
                    ({incomeChangePct >= 0 ? '+' : ''}{incomeChangePct}%)
                  </span>
                )}
              </span>
            ) : (
              'First recorded period'
            )}
          </div>
        </div>

        <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
          <div className="text-[11px] text-[var(--color-text-muted)]">Operating Outflow</div>
          <div className="text-base sm:text-lg font-semibold text-[var(--color-text-primary)] font-heading tabular-nums mt-1">
            {formatRupee(currentMonth.expenses)}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] mt-1 tabular-nums">
            {previousMonth ? (
              <span>
                vs {formatRupee(previousMonth.expenses)}
                {expenseChangePct !== null && (
                  <span
                    className={cn(
                      'ml-1 font-semibold',
                      expenseChangePct > 0 ? 'text-[var(--color-warning)]' : 'text-[var(--color-positive)]'
                    )}
                  >
                    ({expenseChangePct >= 0 ? '+' : ''}{expenseChangePct}%)
                  </span>
                )}
              </span>
            ) : (
              'First recorded period'
            )}
          </div>
        </div>

        <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
          <div className="text-[11px] text-[var(--color-text-muted)]">Net Cashflow</div>
          <div
            className={cn(
              'text-base sm:text-lg font-semibold font-heading tabular-nums mt-1',
              currentMonth.netCashflow >= 0 ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]'
            )}
          >
            {formatRupee(currentMonth.netCashflow, { showSign: true })}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] mt-1 tabular-nums">
            {previousMonth ? `vs ${formatRupee(previousMonth.netCashflow)}` : 'Income − Expenses'}
          </div>
        </div>

        <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
          <div className="text-[11px] text-[var(--color-text-muted)]">Investment Outflow</div>
          <div className="text-base sm:text-lg font-semibold text-[var(--color-info)] font-heading tabular-nums mt-1">
            {formatRupee(currentMonth.investments)}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] mt-1 tabular-nums">
            {previousMonth ? `vs ${formatRupee(previousMonth.investments)}` : 'Excluded from expenses'}
          </div>
        </div>
      </div>

      {/* 6-Month Timeline Table */}
      <div className="space-y-3 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-text-muted)]">
          <span className="uppercase tracking-wider font-semibold text-[11px]">6-Month Cashflow Ledger</span>
          {threeMonthAverage && (
            <span className="tabular-nums">
              3-Mo Avg Net:{' '}
              <strong className="text-[var(--color-text-primary)] font-semibold">
                {formatRupee(threeMonthAverage.netCashflow, { showSign: true })}
              </strong>
            </span>
          )}
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--color-border-subtle)]">
          <table className="w-full text-left text-xs tabular-nums min-w-[460px]">
            <thead className="bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-b border-[var(--color-border-subtle)]">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Month</th>
                <th className="py-2.5 px-3 font-semibold text-right">Inflow</th>
                <th className="py-2.5 px-3 font-semibold text-right">Outflow</th>
                <th className="py-2.5 px-3 font-semibold text-right">Net</th>
                <th className="py-2.5 px-3 font-semibold text-right">Investments</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border-subtle)]">
              {historyMonths.map((m) => {
                const isCur = m.yearMonth === currentMonth.yearMonth;
                return (
                  <tr
                    key={m.yearMonth}
                    className={cn(isCur && 'bg-[var(--color-bg-subtle)] font-semibold')}
                  >
                    <td className="py-2.5 px-3 text-[var(--color-text-primary)]">
                      <span className="inline-flex items-center gap-1.5">
                        {isCur && <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-info)]" />}
                        {m.monthName}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right text-[var(--color-text-primary)]">{formatRupee(m.income)}</td>
                    <td className="py-2.5 px-3 text-right text-[var(--color-text-secondary)]">{formatRupee(m.expenses)}</td>
                    <td
                      className={cn(
                        'py-2.5 px-3 text-right font-semibold',
                        m.netCashflow >= 0 ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]'
                      )}
                    >
                      {formatRupee(m.netCashflow, { showSign: true })}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[var(--color-info)]">{formatRupee(m.investments)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
