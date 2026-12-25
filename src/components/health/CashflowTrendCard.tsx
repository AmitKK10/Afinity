import React from 'react';
import {
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Layers,
  Sparkles,
} from 'lucide-react';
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
    netCashflowChangePct,
    threeMonthAverage,
    historyMonths,
    hasEnoughHistoricalData,
  } = trend;

  return (
    <div
      id="cashflow-trend-card"
      className={cn(
        'rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-[#0e1628] via-[#091222] to-[#070d1a] border border-cyan-500/20 shadow-xl space-y-5',
        className
      )}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 mb-0.5">
            <TrendingUp className="w-4 h-4 text-cyan-400" />
            <span>CASHFLOW TREND ANALYSIS</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-400">Historical Comparison</span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-white font-heading">
            Current vs Previous Period Movement
          </h2>
        </div>

        {hasEnoughHistoricalData && previousMonth && (
          <div className="text-xs font-mono text-slate-400 self-start sm:self-auto">
            Comparing <span className="text-white font-bold">{currentMonth.monthName}</span> with{' '}
            <span className="text-slate-300">{previousMonth.monthName}</span>
          </div>
        )}
      </div>

      {/* Month-over-Month Comparison Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Metric 1: Income */}
        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="text-[11px] font-mono text-slate-400">Operating Inflow</div>
          <div className="text-base sm:text-lg font-bold text-white font-heading mt-1">
            {formatRupee(currentMonth.income)}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">
            {previousMonth ? (
              <span className="flex items-center gap-1">
                <span>vs {formatRupee(previousMonth.income)}</span>
                {incomeChangePct !== null && (
                  <span
                    className={cn(
                      'font-semibold',
                      incomeChangePct >= 0 ? 'text-emerald-400' : 'text-slate-400'
                    )}
                  >
                    ({incomeChangePct >= 0 ? '+' : ''}{incomeChangePct}%)
                  </span>
                )}
              </span>
            ) : (
              <span>First recorded period</span>
            )}
          </div>
        </div>

        {/* Metric 2: Expenses */}
        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="text-[11px] font-mono text-slate-400">Operating Outflow</div>
          <div className="text-base sm:text-lg font-bold text-white font-heading mt-1">
            {formatRupee(currentMonth.expenses)}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">
            {previousMonth ? (
              <span className="flex items-center gap-1">
                <span>vs {formatRupee(previousMonth.expenses)}</span>
                {expenseChangePct !== null && (
                  <span
                    className={cn(
                      'font-semibold',
                      expenseChangePct > 0 ? 'text-amber-400' : 'text-emerald-400'
                    )}
                  >
                    ({expenseChangePct >= 0 ? '+' : ''}{expenseChangePct}%)
                  </span>
                )}
              </span>
            ) : (
              <span>First recorded period</span>
            )}
          </div>
        </div>

        {/* Metric 3: Net Cashflow */}
        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="text-[11px] font-mono text-slate-400">Net Cashflow</div>
          <div
            className={cn(
              'text-base sm:text-lg font-bold font-heading mt-1',
              currentMonth.netCashflow >= 0 ? 'text-emerald-400' : 'text-rose-400'
            )}
          >
            {currentMonth.netCashflow >= 0 ? '+' : ''}
            {formatRupee(currentMonth.netCashflow)}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">
            {previousMonth ? (
              <span>vs {formatRupee(previousMonth.netCashflow)}</span>
            ) : (
              <span>Income − Expenses</span>
            )}
          </div>
        </div>

        {/* Metric 4: Investment Contributions */}
        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="text-[11px] font-mono text-slate-400">Investment Contributions</div>
          <div className="text-base sm:text-lg font-bold text-cyan-300 font-heading mt-1">
            {formatRupee(currentMonth.investments)}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">
            {previousMonth ? (
              <span>vs {formatRupee(previousMonth.investments)}</span>
            ) : (
              <span>Excluded from cashflow</span>
            )}
          </div>
        </div>
      </div>

      {/* Factual Statement Block */}
      <div className="p-3.5 rounded-2xl bg-slate-900/40 border border-slate-800/80 text-xs text-slate-300 space-y-1">
        <div className="font-mono text-[11px] text-cyan-400 uppercase tracking-wider font-semibold">
          Factual Observations
        </div>
        <p>
          {currentMonth.monthName} income was recorded at{' '}
          <span className="text-white font-semibold">{formatRupee(currentMonth.income)}</span>
          {previousMonth && (
            <>
              {' '}compared with{' '}
              <span className="text-slate-200 font-semibold">{formatRupee(previousMonth.income)}</span> in{' '}
              {previousMonth.monthName}
            </>
          )}
          .
        </p>
        <p>
          {currentMonth.monthName} operating expenses were{' '}
          <span className="text-white font-semibold">{formatRupee(currentMonth.expenses)}</span>
          {previousMonth && (
            <>
              {' '}compared with{' '}
              <span className="text-slate-200 font-semibold">{formatRupee(previousMonth.expenses)}</span> in{' '}
              {previousMonth.monthName}
            </>
          )}
          .
        </p>
        {currentMonth.investments > 0 && (
          <p>
            Investment contributions were{' '}
            <span className="text-cyan-300 font-semibold">{formatRupee(currentMonth.investments)}</span> this month
            (tracked independently from operational expenses).
          </p>
        )}
      </div>

      {/* 3-Month Average & 6-Month History Table */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between text-xs font-mono text-slate-400">
          <span>6-MONTH CASHFLOW TIMELINE</span>
          {threeMonthAverage && (
            <span>
              3-Mo Avg Net:{' '}
              <strong className="text-white font-semibold">
                {threeMonthAverage.netCashflow >= 0 ? '+' : ''}
                {formatRupee(threeMonthAverage.netCashflow)}
              </strong>
            </span>
          )}
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-800">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-900/80 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3">Month</th>
                <th className="py-2.5 px-3">Inflow</th>
                <th className="py-2.5 px-3">Outflow</th>
                <th className="py-2.5 px-3">Net Cashflow</th>
                <th className="py-2.5 px-3">Investments</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 bg-slate-900/30">
              {historyMonths.map((m) => {
                const isCur = m.yearMonth === currentMonth.yearMonth;
                return (
                  <tr
                    key={m.yearMonth}
                    className={cn(
                      'hover:bg-slate-800/40 transition-colors',
                      isCur && 'bg-cyan-950/20 font-semibold text-white'
                    )}
                  >
                    <td className="py-2.5 px-3 flex items-center gap-1.5">
                      {isCur && <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />}
                      <span>{m.monthName}</span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-200">{formatRupee(m.income)}</td>
                    <td className="py-2.5 px-3 text-slate-300">{formatRupee(m.expenses)}</td>
                    <td
                      className={cn(
                        'py-2.5 px-3 font-semibold',
                        m.netCashflow >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      )}
                    >
                      {m.netCashflow >= 0 ? '+' : ''}
                      {formatRupee(m.netCashflow)}
                    </td>
                    <td className="py-2.5 px-3 text-cyan-300">{formatRupee(m.investments)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
