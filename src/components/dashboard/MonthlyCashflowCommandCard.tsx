import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  TrendingUp,
  TrendingDown,
  ArrowDownLeft,
  ArrowUpRight,
  Coins,
  Sparkles,
  ArrowRight,
  Calendar,
  Layers,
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
  monthKey: string; // YYYY-MM
  label: string;    // "Sep 2026"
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

  // Current Month String (YYYY-MM)
  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const currentMonthName = `${monthNames[now.getMonth()]} ${now.getFullYear()}`;

  // Current month transactions calculation (Requirement 5)
  const currentMonthMetrics = useMemo(() => {
    let income = 0;
    let expenses = 0;
    let investments = 0;

    for (const tx of cashflowTransactions) {
      if (!tx.date || !tx.date.startsWith(currentMonthKey)) continue;

      const amt = Number(tx.amount || 0);
      if (tx.type === 'INCOME') {
        income += amt;
      } else if (tx.type === 'EXPENSE') {
        expenses += amt;
      } else if (tx.type === 'INVESTMENT') {
        investments += amt;
      }
    }

    const netCashflow = income - expenses; // Strictly income - expenses, NOT subtracting investments

    return {
      income,
      expenses,
      netCashflow,
      investments,
    };
  }, [cashflowTransactions, currentMonthKey]);

  // Historical Monthly Trend (last ~6 months) (Requirement 6)
  const monthlyTrends = useMemo<MonthlyRecord[]>(() => {
    if (cashflowTransactions.length === 0) return [];

    const monthMap = new Map<string, { income: number; expenses: number; investments: number; count: number }>();

    for (const tx of cashflowTransactions) {
      if (!tx.date || tx.date.length < 7) continue;
      const monthKey = tx.date.slice(0, 7); // YYYY-MM

      if (!monthMap.has(monthKey)) {
        monthMap.set(monthKey, { income: 0, expenses: 0, investments: 0, count: 0 });
      }

      const entry = monthMap.get(monthKey)!;
      entry.count += 1;
      const amt = Number(tx.amount || 0);

      if (tx.type === 'INCOME') {
        entry.income += amt;
      } else if (tx.type === 'EXPENSE') {
        entry.expenses += amt;
      } else if (tx.type === 'INVESTMENT') {
        entry.investments += amt;
      }
    }

    const sortedKeys = Array.from(monthMap.keys()).sort();
    // Take the last 6 months
    const last6Keys = sortedKeys.slice(-6);

    return last6Keys.map((k) => {
      const data = monthMap.get(k)!;
      const [y, m] = k.split('-');
      const label = `${monthNames[Number(m) - 1]?.slice(0, 3)} ${y}`;
      return {
        monthKey: k,
        label,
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
    <div
      id="monthly-cashflow-command-card"
      className={cn(
        'rounded-3xl p-4 sm:p-5 bg-gradient-to-br from-[#0c1424] via-[#091120] to-[#070b16] border border-cyan-500/30 shadow-xl space-y-4',
        className
      )}
    >
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-2xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 flex-shrink-0">
            <TrendingUp className="w-4 h-4 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider font-heading">
                Monthly Cashflow &amp; Trend
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono">
                {currentMonthName}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Operating liquidity delta and historical 6-month capital trajectory
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/cashflow')}
          className="text-xs font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 transition-colors self-start sm:self-auto cursor-pointer font-heading"
        >
          <span>Cashflow Ledger</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 4 Pillars Grid (Requirement 5): Income, Expenses, Net Cashflow, Investments */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {/* Actual Operating Income */}
        <div className="p-3.5 rounded-2xl bg-emerald-950/20 border border-emerald-900/40 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-400 font-heading">
              Income
            </span>
            <div className="w-6 h-6 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <ArrowDownLeft className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl font-black font-mono text-white mt-1">
            ₹{formatRupee(currentMonthMetrics.income)}
          </div>
          <span className="text-[10px] text-slate-500 mt-1">
            Earned liquid earnings
          </span>
        </div>

        {/* Actual Operating Expenses */}
        <div className="p-3.5 rounded-2xl bg-rose-950/20 border border-rose-900/40 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-rose-400 font-heading">
              Expenses
            </span>
            <div className="w-6 h-6 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
              <ArrowUpRight className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl font-black font-mono text-white mt-1">
            ₹{formatRupee(currentMonthMetrics.expenses)}
          </div>
          <span className="text-[10px] text-slate-500 mt-1">
            Personal living spending
          </span>
        </div>

        {/* Actual Net Cashflow */}
        <div className="p-3.5 rounded-2xl bg-cyan-950/20 border border-cyan-900/40 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-cyan-400 font-heading">
              Net Cashflow
            </span>
            <div className="w-6 h-6 rounded-lg bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
          </div>
          <div
            className={cn(
              'text-xl font-black font-mono mt-1',
              isNetSurplus ? 'text-emerald-400' : 'text-rose-400'
            )}
          >
            {isNetSurplus ? '+' : '−'}₹{formatRupee(Math.abs(currentMonthMetrics.netCashflow))}
          </div>
          <span className="text-[10px] text-slate-500 mt-1">
            Income − Expenses
          </span>
        </div>

        {/* Investment Contributions (Held strictly separate) */}
        <div className="p-3.5 rounded-2xl bg-indigo-950/20 border border-indigo-900/40 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-indigo-400 font-heading">
              Investments
            </span>
            <div className="w-6 h-6 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
              <Coins className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl font-black font-mono text-indigo-300 mt-1">
            ₹{formatRupee(currentMonthMetrics.investments)}
          </div>
          <span className="text-[10px] text-slate-500 mt-1">
            Capital deployed • ₹0 expense
          </span>
        </div>
      </div>

      {/* Monthly Trend Visual (Requirement 6: Last ~6 months) */}
      <div className="pt-2 border-t border-slate-800/80 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider font-heading flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-cyan-400" />
            <span>Recent Monthly Trajectory</span>
          </span>
          <span className="text-[10.5px] font-mono text-slate-400">
            {monthlyTrends.length} {monthlyTrends.length === 1 ? 'month' : 'months'} stored
          </span>
        </div>

        {monthlyTrends.length === 0 ? (
          <div className="p-4 rounded-2xl bg-slate-900/40 border border-dashed border-slate-800 text-center text-xs text-slate-500">
            No historical transaction data recorded yet.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {monthlyTrends.map((m) => {
              const isMonthSurplus = m.net >= 0;
              const isCurrent = m.monthKey === currentMonthKey;

              return (
                <div
                  key={m.monthKey}
                  className={cn(
                    'p-2.5 rounded-xl border flex flex-col justify-between font-mono text-xs transition-all',
                    isCurrent
                      ? 'bg-cyan-950/30 border-cyan-500/40 ring-1 ring-cyan-500/20'
                      : 'bg-slate-900/60 border-slate-800/80 hover:border-slate-700'
                  )}
                >
                  <div className="flex items-center justify-between pb-1 mb-1 border-b border-slate-800 text-[11px] font-bold">
                    <span className={isCurrent ? 'text-cyan-300' : 'text-slate-300'}>
                      {m.label}
                    </span>
                    {isCurrent && (
                      <span className="text-[9px] uppercase px-1 py-0.2 rounded bg-cyan-950 text-cyan-400 font-extrabold border border-cyan-800">
                        Now
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 text-[10.5px]">
                    <div className="flex items-center justify-between text-emerald-400">
                      <span>In:</span>
                      <span className="font-bold">+{formatRupee(m.income, { compact: true })}</span>
                    </div>
                    <div className="flex items-center justify-between text-rose-400">
                      <span>Out:</span>
                      <span className="font-bold">−{formatRupee(m.expenses, { compact: true })}</span>
                    </div>
                    {m.investments > 0 && (
                      <div className="flex items-center justify-between text-indigo-400">
                        <span>Inv:</span>
                        <span className="font-bold">₹{formatRupee(m.investments, { compact: true })}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-1.5 mt-1.5 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">Net:</span>
                    <span
                      className={cn(
                        'font-black',
                        isMonthSurplus ? 'text-emerald-400' : 'text-rose-400'
                      )}
                    >
                      {isMonthSurplus ? '+' : '−'}₹{formatRupee(Math.abs(m.net), { compact: true })}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
