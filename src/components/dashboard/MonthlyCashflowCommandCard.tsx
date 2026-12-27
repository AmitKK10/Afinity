import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Coins,
  ArrowRight,
  Calendar,
} from 'lucide-react';
import { CashflowTransaction } from '../../types';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface MonthlyCashflowCommandCardProps {
  cashflowTransactions: CashflowTransaction[];
  className?: string;
}

const monthNames = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

interface MonthlyRecord {
  monthKey: string;
  label: string;
  income: number;
  expenses: number;
  net: number;
  investments: number;
  txCount: number;
}

export const MonthlyCashflowCommandCard: React.FC<MonthlyCashflowCommandCardProps> = ({
  cashflowTransactions,
  className,
}) => {
  const navigate = useNavigate();

  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const currentMonthName = `${monthNames[now.getMonth()]} ${now.getFullYear()}`;

  const currentMonthMetrics = useMemo(() => {
    let income = 0;
    let expenses = 0;
    let investments = 0;

    for (const tx of cashflowTransactions) {
      if (!tx.date || !tx.date.startsWith(currentMonthKey)) continue;
      const amt = Number(tx.amount || 0);
      if (tx.type === 'INCOME') income += amt;
      else if (tx.type === 'EXPENSE') expenses += amt;
      else if (tx.type === 'INVESTMENT') investments += amt;
    }

    return { income, expenses, netCashflow: income - expenses, investments };
  }, [cashflowTransactions, currentMonthKey]);

  const monthlyTrends = useMemo<MonthlyRecord[]>(() => {
    if (cashflowTransactions.length === 0) return [];
    const monthMap = new Map<
      string,
      { income: number; expenses: number; investments: number; count: number }
    >();

    for (const tx of cashflowTransactions) {
      if (!tx.date || tx.date.length < 7) continue;
      const monthKey = tx.date.slice(0, 7);
      if (!monthMap.has(monthKey)) {
        monthMap.set(monthKey, { income: 0, expenses: 0, investments: 0, count: 0 });
      }
      const entry = monthMap.get(monthKey)!;
      entry.count += 1;
      const amt = Number(tx.amount || 0);
      if (tx.type === 'INCOME') entry.income += amt;
      else if (tx.type === 'EXPENSE') entry.expenses += amt;
      else if (tx.type === 'INVESTMENT') entry.investments += amt;
    }

    return Array.from(monthMap.keys())
      .sort()
      .slice(-6)
      .map((k) => {
        const data = monthMap.get(k)!;
        const [y, m] = k.split('-');
        return {
          monthKey: k,
          label: `${monthNames[Number(m) - 1]?.slice(0, 3)} ${y}`,
          income: data.income,
          expenses: data.expenses,
          net: data.income - data.expenses,
          investments: data.investments,
          txCount: data.count,
        };
      });
  }, [cashflowTransactions]);

  const isNetSurplus = currentMonthMetrics.netCashflow >= 0;

  return (
    <section
      id="monthly-cashflow-command-card"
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
            {currentMonthName}
          </span>
          <h3 className="font-heading text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] tracking-tight">
            Monthly Cashflow &amp; Trend
          </h3>
        </div>

        <button
          type="button"
          onClick={() => navigate('/cashflow')}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-accent-primary)] hover:underline cursor-pointer mt-1"
        >
          <span>Cashflow Ledger</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 4 Hairline Pillars */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[var(--color-divider)] border-b border-[var(--color-divider)] pb-4">
        <div className="py-2.5 pr-3 lg:pr-4 flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between text-[11px] font-medium text-[var(--color-text-muted)]">
            <span>Income</span>
            <ArrowDownLeft className="w-3.5 h-3.5 text-[var(--color-positive)]" />
          </div>
          <div className="font-heading text-lg sm:text-xl font-semibold text-[var(--color-positive)] mt-1 af-tabular-num truncate">
            {formatRupee(currentMonthMetrics.income)}
          </div>
          <span className="text-[10px] text-[var(--color-text-dim)] mt-0.5">Earned inflow</span>
        </div>

        <div className="py-2.5 pl-3 lg:px-4 border-l border-[var(--color-divider)] lg:border-l-0 flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between text-[11px] font-medium text-[var(--color-text-muted)]">
            <span>Expenses</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[var(--color-negative)]" />
          </div>
          <div className="font-heading text-lg sm:text-xl font-semibold text-[var(--color-negative)] mt-1 af-tabular-num truncate">
            {formatRupee(currentMonthMetrics.expenses)}
          </div>
          <span className="text-[10px] text-[var(--color-text-dim)] mt-0.5">Living spending</span>
        </div>

        <div className="py-2.5 pr-3 lg:px-4 flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between text-[11px] font-medium text-[var(--color-text-muted)]">
            <span>Net Cashflow</span>
          </div>
          <div
            className="font-heading text-lg sm:text-xl font-semibold mt-1 af-tabular-num truncate"
            style={{ color: isNetSurplus ? 'var(--color-positive)' : 'var(--color-negative)' }}
          >
            {isNetSurplus ? '+' : '−'}
            {formatRupee(Math.abs(currentMonthMetrics.netCashflow))}
          </div>
          <span className="text-[10px] text-[var(--color-text-dim)] mt-0.5">
            Income − Expenses
          </span>
        </div>

        <div className="py-2.5 pl-3 lg:pl-4 border-l border-[var(--color-divider)] lg:border-l-0 flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between text-[11px] font-medium text-[var(--color-text-muted)]">
            <span>Investments</span>
            <Coins className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
          </div>
          <div className="font-heading text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] mt-1 af-tabular-num truncate">
            {formatRupee(currentMonthMetrics.investments)}
          </div>
          <span className="text-[10px] text-[var(--color-text-dim)] mt-0.5">
            Capital deployed
          </span>
        </div>
      </div>

      {/* 6-Month Trajectory */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="af-editorial-eyebrow text-[var(--color-text-muted)] flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
            Recent Monthly Trajectory
          </span>
          <span className="text-[11px] text-[var(--color-text-dim)] af-tabular-num">
            {monthlyTrends.length} {monthlyTrends.length === 1 ? 'month' : 'months'}
          </span>
        </div>

        {monthlyTrends.length === 0 ? (
          <div className="py-6 px-4 rounded-2xl border border-dashed border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] text-center text-xs text-[var(--color-text-muted)]">
            No historical transaction data recorded yet.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {monthlyTrends.map((m) => {
              const isMonthSurplus = m.net >= 0;
              const isCurrent = m.monthKey === currentMonthKey;

              return (
                <div
                  key={m.monthKey}
                  className={cn(
                    'p-3 rounded-2xl border flex flex-col justify-between text-xs transition-colors',
                    isCurrent
                      ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)]'
                      : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)]'
                  )}
                >
                  <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-[var(--color-divider)] text-[11px] font-semibold text-[var(--color-text-primary)]">
                    <span>{m.label}</span>
                    {isCurrent && (
                      <span className="text-[9px] uppercase tracking-wider text-[var(--color-accent-primary)]">
                        Now
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 text-[11px] af-tabular-num">
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--color-text-dim)]">In</span>
                      <span className="font-semibold text-[var(--color-positive)]">
                        +{formatRupee(m.income, { compact: true })}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--color-text-dim)]">Out</span>
                      <span className="font-semibold text-[var(--color-negative)]">
                        −{formatRupee(m.expenses, { compact: true })}
                      </span>
                    </div>
                    {m.investments > 0 && (
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--color-text-dim)]">Inv</span>
                        <span className="font-semibold text-[var(--color-text-secondary)]">
                          {formatRupee(m.investments, { compact: true })}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="pt-1.5 mt-1.5 border-t border-[var(--color-divider)] flex items-center justify-between text-[11px] af-tabular-num">
                    <span className="text-[var(--color-text-dim)]">Net</span>
                    <span
                      className="font-semibold"
                      style={{
                        color: isMonthSurplus ? 'var(--color-positive)' : 'var(--color-negative)',
                      }}
                    >
                      {isMonthSurplus ? '+' : '−'}
                      {formatRupee(Math.abs(m.net), { compact: true })}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
