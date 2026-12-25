import React from 'react';
import {
  TrendingUp,
  TrendingDown,
  Coins,
  AlertTriangle,
  CalendarClock,
  Plus,
  ArrowLeftRight,
  CreditCard,
  Target,
  Sparkles,
  PieChart,
  CheckCircle2,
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
    <div
      id="daily-money-overview-card"
      className={cn(
        'rounded-3xl p-4 sm:p-5 bg-gradient-to-br from-[#0c1322] via-[#091122] to-[#070d1a] border border-cyan-500/30 shadow-xl space-y-4',
        className
      )}
    >
      {/* 1. Header & Factual Daily Money Manager Summary Strip (Requirement 14) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xs font-bold text-white uppercase tracking-wider font-heading">
                Daily Money Overview
              </h2>
              <p className="text-[11px] text-slate-400">
                Factual position across cashflow, capital deployed, budgets &amp; obligations
              </p>
            </div>
          </div>
          <a
            href="#/health"
            className="text-[11px] font-mono font-medium text-cyan-400 hover:text-cyan-300 flex items-center gap-1 shrink-0 transition-colors"
          >
            <span>Health Insights →</span>
          </a>
        </div>

        {/* Factual Summary Statement (Requirement 14) */}
        <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-cyan-500/30 text-xs sm:text-[13px] text-slate-200 leading-relaxed font-sans shadow-inner">
          This month you have a{' '}
          <strong className={isSurplus ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
            {isSurplus ? 'positive net cashflow of ' : 'net cashflow deficit of '}
            ₹{formatRupee(Math.abs(currentMonthNetCashflow))}
          </strong>
          {currentMonthInvestments > 0 && (
            <>
              , deployed <strong className="text-indigo-300 font-bold">₹{formatRupee(currentMonthInvestments)}</strong> into investments
            </>
          )}
          {overBudgetCount > 0 ? (
            <>, <strong className="text-rose-400 font-bold">{overBudgetCount} {overBudgetCount === 1 ? 'budget is' : 'budgets are'} over limit</strong></>
          ) : nearLimitBudgetCount > 0 ? (
            <>, <strong className="text-amber-400 font-bold">{nearLimitBudgetCount} {nearLimitBudgetCount === 1 ? 'budget is' : 'budgets are'} near limit</strong></>
          ) : (
            <>, all active budgets are on track</>
          )}
          {upcoming7DaysAmount > 0 ? (
            <>, and <strong className="text-cyan-300 font-bold">₹{formatRupee(upcoming7DaysAmount)}</strong> in dues/commitments are coming up in the next 7 days.</>
          ) : (
            <>, and no dues are coming up in the next 7 days.</>
          )}
        </div>

        {/* Factual Computed Summary Badges */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono text-xs">
          {/* Net Cashflow Stat */}
          <div className="p-2.5 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between">
            <span className="text-[10px] uppercase font-bold text-slate-400 font-heading flex items-center gap-1">
              {isSurplus ? (
                <TrendingUp className="w-3 h-3 text-emerald-400" />
              ) : (
                <TrendingDown className="w-3 h-3 text-rose-400" />
              )}
              <span>This Month Net</span>
            </span>
            <div
              className={cn(
                'text-sm sm:text-base font-extrabold mt-1 truncate',
                isSurplus ? 'text-emerald-400' : 'text-rose-400'
              )}
            >
              {isSurplus ? '+' : '−'}₹{formatRupee(Math.abs(currentMonthNetCashflow))}
            </div>
            <span className="text-[9.5px] text-slate-500 mt-0.5">
              {isSurplus ? 'Operating surplus' : 'Operating deficit'}
            </span>
          </div>

          {/* Capital Invested Stat */}
          <div className="p-2.5 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between">
            <span className="text-[10px] uppercase font-bold text-slate-400 font-heading flex items-center gap-1">
              <Coins className="w-3 h-3 text-indigo-400" />
              <span>Capital Invested</span>
            </span>
            <div className="text-sm sm:text-base font-extrabold text-indigo-300 mt-1 truncate">
              ₹{formatRupee(currentMonthInvestments)}
            </div>
            <span className="text-[9.5px] text-slate-500 mt-0.5">
              Deployed this month
            </span>
          </div>

          {/* Budget Health Stat */}
          <div className="p-2.5 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between">
            <span className="text-[10px] uppercase font-bold text-slate-400 font-heading flex items-center gap-1">
              <PieChart className="w-3 h-3 text-amber-400" />
              <span>Budget Status</span>
            </span>
            <div
              className={cn(
                'text-sm sm:text-base font-extrabold mt-1 truncate',
                overBudgetCount > 0
                  ? 'text-rose-400'
                  : nearLimitBudgetCount > 0
                  ? 'text-amber-400'
                  : 'text-emerald-400'
              )}
            >
              {overBudgetCount > 0
                ? `${overBudgetCount} Over Limit`
                : nearLimitBudgetCount > 0
                ? `${nearLimitBudgetCount} Near Limit`
                : 'All On Track'}
            </div>
            <span className="text-[9.5px] text-slate-500 mt-0.5">
              Spending discipline
            </span>
          </div>

          {/* Upcoming Obligations Stat */}
          <div className="p-2.5 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between">
            <span className="text-[10px] uppercase font-bold text-slate-400 font-heading flex items-center gap-1">
              <CalendarClock className="w-3 h-3 text-cyan-400" />
              <span>Upcoming Due</span>
            </span>
            <div className="text-sm sm:text-base font-extrabold text-cyan-300 mt-1 truncate">
              ₹{formatRupee(upcomingObligationsAmount)}
            </div>
            <span className="text-[9.5px] text-slate-500 mt-0.5">
              Next 30 days commitments
            </span>
          </div>
        </div>
      </div>

      {/* 2. Action Shortcuts Strip (Requirement 15) */}
      <div className="pt-2 border-t border-slate-800/80 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider font-heading">
            Fast Action Shortcuts
          </span>
          <span className="text-[10px] text-slate-500">Instant SSOT Logging</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {/* Add Expense */}
          <button
            type="button"
            id="shortcut-btn-expense"
            onClick={onAddExpense}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-rose-950/40 hover:bg-rose-900/60 border border-rose-800/50 hover:border-rose-600 text-rose-300 hover:text-white text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-sm font-heading min-h-[40px]"
            title="Record spending with Smart Split & tags"
          >
            <Plus className="w-3.5 h-3.5 stroke-[3]" />
            <span>Expense</span>
          </button>

          {/* Add Income */}
          <button
            type="button"
            id="shortcut-btn-income"
            onClick={onAddIncome}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-950/40 hover:bg-emerald-900/60 border border-emerald-800/50 hover:border-emerald-600 text-emerald-300 hover:text-white text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-sm font-heading min-h-[40px]"
            title="Record salary, dividend, or earning"
          >
            <Plus className="w-3.5 h-3.5 stroke-[3]" />
            <span>Income</span>
          </button>

          {/* Transfer */}
          <button
            type="button"
            id="shortcut-btn-transfer"
            onClick={onTransfer}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-cyan-950/40 hover:bg-cyan-900/60 border border-cyan-800/50 hover:border-cyan-600 text-cyan-300 hover:text-white text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-sm font-heading min-h-[40px]"
            title="Transfer between Banks, Cash Vault, or Wallets"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Transfer</span>
          </button>

          {/* Pay Card */}
          <button
            type="button"
            id="shortcut-btn-pay-card"
            onClick={onPayCard}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-purple-950/40 hover:bg-purple-900/60 border border-purple-800/50 hover:border-purple-600 text-purple-300 hover:text-white text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-sm font-heading min-h-[40px]"
            title="Settle Credit Card bill without artificial expense"
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>Pay Card</span>
          </button>

          {/* Invest */}
          <button
            type="button"
            id="shortcut-btn-invest"
            onClick={onInvest}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-indigo-950/40 hover:bg-indigo-900/60 border border-indigo-800/50 hover:border-indigo-600 text-indigo-300 hover:text-white text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-sm font-heading min-h-[40px]"
            title="Record SIP installment or investment contribution"
          >
            <Coins className="w-3.5 h-3.5 text-indigo-400" />
            <span>Invest</span>
          </button>

          {/* Budgets */}
          <button
            type="button"
            id="shortcut-btn-budgets"
            onClick={onOpenBudgets}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-amber-950/40 hover:bg-amber-900/60 border border-amber-800/50 hover:border-amber-600 text-amber-300 hover:text-white text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-sm font-heading min-h-[40px]"
            title="Open Budget Command Center"
          >
            <PieChart className="w-3.5 h-3.5 text-amber-400" />
            <span>Budgets</span>
          </button>

          {/* Goals */}
          <button
            type="button"
            id="shortcut-btn-goals"
            onClick={onOpenGoals}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-teal-950/40 hover:bg-teal-900/60 border border-teal-800/50 hover:border-teal-600 text-teal-300 hover:text-white text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-sm font-heading min-h-[40px] col-span-2 sm:col-span-1"
            title="Open Financial Goals Hub"
          >
            <Target className="w-3.5 h-3.5 text-teal-400" />
            <span>Goals</span>
          </button>
        </div>
      </div>
    </div>
  );
};
