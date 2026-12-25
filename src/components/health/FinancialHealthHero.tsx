import React from 'react';
import {
  ShieldCheck,
  TrendingUp,
  Wallet,
  CreditCard,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  AlertTriangle,
  Sparkles,
  PieChart,
} from 'lucide-react';
import { FinancialHealthFullReport } from '../../types';
import { formatRupee, formatPercentage } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface FinancialHealthHeroProps {
  report: FinancialHealthFullReport;
  netWorth: number;
  totalAssets: number;
  totalLiabilities: number;
  onNavigateToTab?: (tab: string) => void;
  className?: string;
}

export const FinancialHealthHero: React.FC<FinancialHealthHeroProps> = ({
  report,
  netWorth,
  totalAssets,
  totalLiabilities,
  onNavigateToTab,
  className,
}) => {
  const { liquidity, cashflowTrend, budgetHealth, creditHealth } = report;
  const curMonth = cashflowTrend.currentMonth;
  const isNetCashflowPositive = curMonth.netCashflow >= 0;

  return (
    <div
      id="afinity-financial-health-hero"
      className={cn(
        'relative rounded-3xl p-5 sm:p-6 lg:p-7 bg-gradient-to-br from-[#0c1322] via-[#09101d] to-[#060a14] border border-cyan-500/25 shadow-2xl overflow-hidden',
        className
      )}
    >
      {/* Background glow effects */}
      <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-cyan-500/10 blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 -ml-16 -mb-16 w-64 h-64 rounded-full bg-emerald-500/5 blur-3xl pointer-events-none" />

      {/* Top Header Row */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-800/80">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 mb-1">
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
            <span className="uppercase tracking-wider">Financial Health & Insights</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-400">{curMonth.monthName}</span>
          </div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-white font-heading tracking-tight">
            Financial Position Diagnostics
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Factual, multi-dimensional health analysis across liquid reserves, debt, and cashflow
          </p>
        </div>

        {/* Status Callout */}
        <div className="flex items-center gap-3">
          <div className="px-3.5 py-1.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center gap-2">
            <span
              className={cn(
                'w-2 h-2 rounded-full',
                liquidity.status === 'SURPLUS'
                  ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
                  : liquidity.status === 'TIGHT'
                  ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]'
                  : 'bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.8)]'
              )}
            />
            <span className="text-xs font-mono font-medium text-slate-300">
              Liquidity {liquidity.status === 'SURPLUS' ? 'Surplus' : liquidity.status === 'TIGHT' ? 'Tight' : 'Deficit'}
            </span>
          </div>
        </div>
      </div>

      {/* Core Numbers 4-Pillar Grid */}
      <div className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 my-5">
        {/* Pillar 1: Net Worth */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-900/50 border border-slate-800/80 hover:border-cyan-500/30 transition-all">
          <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
            <span>Net Worth</span>
            <Layers className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div className="text-lg sm:text-xl lg:text-2xl font-bold text-white font-heading mt-1">
            {formatRupee(netWorth)}
          </div>
          <div className="text-[10px] sm:text-xs text-slate-400 mt-1 flex items-center gap-1 font-mono">
            <span>Assets {formatRupee(totalAssets)}</span>
          </div>
        </div>

        {/* Pillar 2: Liquid Funds */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-900/50 border border-slate-800/80 hover:border-emerald-500/30 transition-all">
          <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
            <span>Liquid Funds</span>
            <Wallet className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="text-lg sm:text-xl lg:text-2xl font-bold text-emerald-400 font-heading mt-1">
            {formatRupee(liquidity.totalLiquid)}
          </div>
          <div className="text-[10px] sm:text-xs text-slate-400 mt-1 flex items-center gap-1 font-mono">
            <span>
              {liquidity.coverage30Days !== null ? `${liquidity.coverage30Days}× 30-Day Coverage` : 'No 30-Day Dues'}
            </span>
          </div>
        </div>

        {/* Pillar 3: Net Cashflow */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-900/50 border border-slate-800/80 hover:border-blue-500/30 transition-all">
          <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
            <span>Current Month Net</span>
            {isNetCashflowPositive ? (
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <ArrowDownRight className="w-3.5 h-3.5 text-rose-400" />
            )}
          </div>
          <div
            className={cn(
              'text-lg sm:text-xl lg:text-2xl font-bold font-heading mt-1',
              isNetCashflowPositive ? 'text-emerald-400' : 'text-rose-400'
            )}
          >
            {isNetCashflowPositive ? '+' : ''}
            {formatRupee(curMonth.netCashflow)}
          </div>
          <div className="text-[10px] sm:text-xs text-slate-400 mt-1 flex items-center gap-1 font-mono">
            <span>Inflow {formatRupee(curMonth.income)}</span>
          </div>
        </div>

        {/* Pillar 4: Total Liabilities */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-900/50 border border-slate-800/80 hover:border-rose-500/30 transition-all">
          <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
            <span>Total Liabilities</span>
            <CreditCard className="w-3.5 h-3.5 text-rose-400" />
          </div>
          <div className="text-lg sm:text-xl lg:text-2xl font-bold text-white font-heading mt-1">
            {formatRupee(totalLiabilities)}
          </div>
          <div className="text-[10px] sm:text-xs text-slate-400 mt-1 flex items-center gap-1 font-mono">
            <span>{creditHealth.utilizationPct}% Card Utilization</span>
          </div>
        </div>
      </div>

      {/* Quick Diagnostic Strip */}
      <div className="relative z-10 pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-y-2 gap-x-4 text-xs font-mono text-slate-400">
        <div className="flex items-center gap-2">
          <span className="text-slate-500">Upcoming 7 Days:</span>
          <span className="font-semibold text-slate-200">{formatRupee(report.pressure.totalNext7Days)}</span>
        </div>
        <span aria-hidden="true" className="hidden sm:inline text-slate-700">·</span>
        <div className="flex items-center gap-2">
          <span className="text-slate-500">Active Budgets:</span>
          <span className="font-semibold text-slate-200">
            {budgetHealth.underCount} under / {budgetHealth.overCount} over ({budgetHealth.overallUtilization}% used)
          </span>
        </div>
        <span aria-hidden="true" className="hidden sm:inline text-slate-700">·</span>
        <div className="flex items-center gap-2">
          <span className="text-slate-500">Month Investments:</span>
          <span className="font-semibold text-cyan-300">{formatRupee(curMonth.investments)}</span>
        </div>
      </div>
    </div>
  );
};
