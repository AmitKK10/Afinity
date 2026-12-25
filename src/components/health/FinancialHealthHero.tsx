import React from 'react';
import {
  ShieldCheck,
  Wallet,
  CreditCard,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { FinancialHealthFullReport } from '../../types';
import { formatRupee } from '../../utils/formatters';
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
  className,
}) => {
  const { liquidity, cashflowTrend, budgetHealth, creditHealth } = report;
  const curMonth = cashflowTrend.currentMonth;
  const isNetCashflowPositive = curMonth.netCashflow >= 0;

  return (
    <div
      id="afinity-financial-health-hero"
      className={cn(
        'af-hero relative rounded-2xl p-5 sm:p-6 lg:p-7 overflow-hidden',
        className
      )}
    >
      {/* Top Header Row */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-[var(--color-border-subtle)]">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--color-accent-primary)] mb-1">
            <ShieldCheck className="w-4 h-4" />
            <span>Financial Health</span>
            <span aria-hidden="true" className="text-[var(--color-text-dim)]">·</span>
            <span className="text-[var(--color-text-muted)]">{curMonth.monthName}</span>
          </div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-[var(--color-text-primary)] font-heading tracking-tight">
            Financial Position Diagnostics
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-muted)] mt-0.5">
            Health analysis across liquid reserves, debt, budgets, and cashflow
          </p>
        </div>

        {/* Status Callout */}
        <div
          className={cn(
            'px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-2 self-start sm:self-auto whitespace-nowrap',
            liquidity.status === 'SURPLUS'
              ? 'bg-[var(--color-positive-soft)] border-[var(--color-positive-border)] text-[var(--color-positive)]'
              : liquidity.status === 'TIGHT'
              ? 'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)] text-[var(--color-warning)]'
              : 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)] text-[var(--color-negative)]'
          )}
        >
          <span
            className={cn(
              'w-1.5 h-1.5 rounded-full',
              liquidity.status === 'SURPLUS'
                ? 'bg-[var(--color-positive)]'
                : liquidity.status === 'TIGHT'
                ? 'bg-[var(--color-warning)]'
                : 'bg-[var(--color-negative)]'
            )}
          />
          <span>
            Liquidity {liquidity.status === 'SURPLUS' ? 'Surplus' : liquidity.status === 'TIGHT' ? 'Tight' : 'Deficit'}
          </span>
        </div>
      </div>

      {/* Core Numbers 4-Pillar Grid */}
      <div className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 my-5">
        <div className="af-card-subtle p-3.5 sm:p-4 rounded-xl">
          <div className="text-[11px] font-medium text-[var(--color-text-muted)] flex items-center justify-between">
            <span>Net Worth</span>
            <Layers className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
          </div>
          <div className="text-lg sm:text-xl lg:text-2xl font-bold text-[var(--color-text-primary)] font-heading tabular-nums mt-1">
            {formatRupee(netWorth)}
          </div>
          <div className="text-[11px] text-[var(--color-text-dim)] mt-1 tabular-nums">
            Assets {formatRupee(totalAssets)}
          </div>
        </div>

        <div className="af-card-subtle p-3.5 sm:p-4 rounded-xl">
          <div className="text-[11px] font-medium text-[var(--color-text-muted)] flex items-center justify-between">
            <span>Liquid Funds</span>
            <Wallet className="w-3.5 h-3.5 text-[var(--color-positive)]" />
          </div>
          <div className="text-lg sm:text-xl lg:text-2xl font-bold text-[var(--color-positive)] font-heading tabular-nums mt-1">
            {formatRupee(liquidity.totalLiquid)}
          </div>
          <div className="text-[11px] text-[var(--color-text-dim)] mt-1 tabular-nums">
            {liquidity.coverage30Days !== null ? `${liquidity.coverage30Days}× 30-day coverage` : 'No 30-day dues'}
          </div>
        </div>

        <div className="af-card-subtle p-3.5 sm:p-4 rounded-xl">
          <div className="text-[11px] font-medium text-[var(--color-text-muted)] flex items-center justify-between">
            <span>Current Month Net</span>
            {isNetCashflowPositive ? (
              <ArrowUpRight className="w-3.5 h-3.5 text-[var(--color-positive)]" />
            ) : (
              <ArrowDownRight className="w-3.5 h-3.5 text-[var(--color-negative)]" />
            )}
          </div>
          <div
            className={cn(
              'text-lg sm:text-xl lg:text-2xl font-bold font-heading tabular-nums mt-1',
              isNetCashflowPositive ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]'
            )}
          >
            {isNetCashflowPositive ? '+' : ''}
            {formatRupee(curMonth.netCashflow)}
          </div>
          <div className="text-[11px] text-[var(--color-text-dim)] mt-1 tabular-nums">
            Inflow {formatRupee(curMonth.income)}
          </div>
        </div>

        <div className="af-card-subtle p-3.5 sm:p-4 rounded-xl">
          <div className="text-[11px] font-medium text-[var(--color-text-muted)] flex items-center justify-between">
            <span>Total Liabilities</span>
            <CreditCard className="w-3.5 h-3.5 text-[var(--color-negative)]" />
          </div>
          <div className="text-lg sm:text-xl lg:text-2xl font-bold text-[var(--color-text-primary)] font-heading tabular-nums mt-1">
            {formatRupee(totalLiabilities)}
          </div>
          <div className="text-[11px] text-[var(--color-text-dim)] mt-1 tabular-nums">
            {creditHealth.utilizationPct}% card utilization
          </div>
        </div>
      </div>

      {/* Quick Diagnostic Strip */}
      <div className="relative z-10 pt-4 border-t border-[var(--color-border-subtle)] flex flex-wrap items-center justify-between gap-y-2 gap-x-4 text-xs text-[var(--color-text-muted)]">
        <div className="flex items-center gap-1.5">
          <span>Upcoming 7 days:</span>
          <span className="font-semibold text-[var(--color-text-primary)] tabular-nums">{formatRupee(report.pressure.totalNext7Days)}</span>
        </div>
        <span aria-hidden="true" className="hidden sm:inline text-[var(--color-border-strong)]">·</span>
        <div className="flex items-center gap-1.5">
          <span>Active budgets:</span>
          <span className="font-semibold text-[var(--color-text-primary)] tabular-nums">
            {budgetHealth.underCount} under / {budgetHealth.overCount} over ({budgetHealth.overallUtilization}% used)
          </span>
        </div>
        <span aria-hidden="true" className="hidden sm:inline text-[var(--color-border-strong)]">·</span>
        <div className="flex items-center gap-1.5">
          <span>Month investments:</span>
          <span className="font-semibold text-[var(--color-accent-primary)] tabular-nums">{formatRupee(curMonth.investments)}</span>
        </div>
      </div>
    </div>
  );
};
