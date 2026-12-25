import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowUpRight,
  ShieldCheck,
  RefreshCw,
  Landmark,
  TrendingUp,
  ArrowLeftRight,
  Percent,
  CheckCircle2,
} from 'lucide-react';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { ChangeIndicator } from '../ui/ChangeIndicator';
import { TIME_PERIODS } from '../../utils/constants';
import { TimePeriod } from '../../types/navigation';
import { formatRupee } from '../../utils/formatters';
import { FinancialSnapshot } from '../../types';
import { NetWorthMiniTrendSparkline } from './NetWorthMiniTrendSparkline';
import { cn } from '../../utils/cn';

export type QuickSnapshotMode = 'net_worth' | 'cashflow';

interface NetWorthHeroProps {
  netWorth: number;
  changeAmount: number;
  changePercentage: number;
  totalAssets: number;
  totalLiabilities: number;
  selectedPeriod: TimePeriod;
  onPeriodChange: (period: TimePeriod) => void;
  lastUpdated?: string;
  onQuickUpdate?: () => void;
  snapshots?: FinancialSnapshot[];
  // Optional Cashflow props
  snapshotMode?: QuickSnapshotMode;
  onSnapshotModeChange?: (mode: QuickSnapshotMode) => void;
  monthlyInflow?: number;
  monthlyOutflow?: number;
  monthlyNetCashflow?: number;
  savingsRate?: number;
  cashflowChangeAmount?: number;
  cashflowChangePercentage?: number;
  fdMonthlyYield?: number;
  creditCardDues?: number;
  receivablesDue?: number;
  payablesDue?: number;
  liquidTotal?: number;
  investmentTotal?: number;
  receivablesTotal?: number;
  className?: string;
}

export const NetWorthHero: React.FC<NetWorthHeroProps> = ({
  netWorth,
  changeAmount,
  changePercentage,
  totalAssets,
  totalLiabilities,
  selectedPeriod,
  onPeriodChange,
  lastUpdated = 'Just now',
  snapshots = [],
  snapshotMode: controlledMode,
  onSnapshotModeChange,
  monthlyInflow: propInflow,
  monthlyOutflow: propOutflow,
  monthlyNetCashflow: propNetCashflow,
  savingsRate: propSavingsRate,
  cashflowChangeAmount = 6800,
  cashflowChangePercentage = 12.8,
  creditCardDues = 68475,
  payablesDue = 32000,
  liquidTotal,
  investmentTotal,
  receivablesTotal,
  className,
}) => {
  const [internalMode, setInternalMode] = useState<QuickSnapshotMode>('net_worth');
  const [cashflowViewType, setCashflowViewType] = useState<'this_month' | '3m_avg' | 'projected'>('this_month');

  const activeMode = controlledMode !== undefined ? controlledMode : internalMode;

  const handleModeToggle = (mode: QuickSnapshotMode) => {
    setInternalMode(mode);
    if (onSnapshotModeChange) {
      onSnapshotModeChange(mode);
    }
  };

  // Preserve authoritative prop derivation
  const effectiveInflow = propInflow ?? 137450;
  const effectiveOutflow = propOutflow ?? (creditCardDues > 0 ? creditCardDues + (payablesDue > 0 ? 12000 : 0) : 56800);
  const effectiveNetCashflow = propNetCashflow ?? (effectiveInflow - effectiveOutflow);
  const effectiveSavingsRate = propSavingsRate ?? (effectiveInflow > 0 ? Math.round((effectiveNetCashflow / effectiveInflow) * 100) : 54);
  const isPositiveCashflow = effectiveNetCashflow >= 0;

  // Inflow to Outflow percentage ratio
  const outflowRatio = effectiveInflow > 0 ? Math.min(100, Math.round((effectiveOutflow / effectiveInflow) * 100)) : 45;
  const surplusRatio = Math.max(0, 100 - outflowRatio);

  return (
    <motion.div
      id="net-worth-hero-card"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        'af-hero relative overflow-hidden rounded-2xl p-5 sm:p-6 lg:p-7',
        className
      )}
    >
      {/* Top Controls Row: Quick Snapshot Switcher & Contextual Period Filters */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 mb-5">
        {/* Quick Snapshot Toggle Segmented Control */}
        <div
          id="quick-snapshot-toggle-container"
          className="flex items-center p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]"
        >
          <button
            id="snapshot-btn-net-worth"
            type="button"
            onClick={() => handleModeToggle('net_worth')}
            className={cn(
              'flex items-center gap-1.5 px-3 min-h-[34px] rounded-lg text-xs font-semibold transition-colors cursor-pointer select-none font-heading whitespace-nowrap',
              activeMode === 'net_worth'
                ? 'bg-[var(--color-accent-primary)] text-[var(--color-text-inverse)] shadow-sm'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
            )}
          >
            <Landmark className="w-3.5 h-3.5" />
            <span>Net Worth</span>
          </button>

          <button
            id="snapshot-btn-cashflow"
            type="button"
            onClick={() => handleModeToggle('cashflow')}
            className={cn(
              'flex items-center gap-1.5 px-3 min-h-[34px] rounded-lg text-xs font-semibold transition-colors cursor-pointer select-none font-heading whitespace-nowrap',
              activeMode === 'cashflow'
                ? 'bg-[var(--color-positive)] text-[var(--color-text-inverse)] shadow-sm'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
            )}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Cashflow</span>
          </button>
        </div>

        {/* Secondary Contextual Filter (Period for Net Worth / Mode for Cashflow) */}
        {activeMode === 'net_worth' ? (
          <div className="flex items-center p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] overflow-x-auto max-w-full">
            {TIME_PERIODS.map((period) => {
              const isActive = selectedPeriod === period.key;
              return (
                <button
                  key={period.key}
                  type="button"
                  onClick={() => onPeriodChange(period.key)}
                  className={cn(
                    'px-2.5 min-h-[32px] rounded-lg text-xs font-medium transition-colors cursor-pointer select-none font-heading whitespace-nowrap',
                    isActive
                      ? 'bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)] border border-[var(--color-border-default)] shadow-xs'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                  )}
                >
                  {period.label}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
            <button
              type="button"
              onClick={() => setCashflowViewType('this_month')}
              className={cn(
                'px-2.5 min-h-[32px] rounded-lg text-xs font-medium transition-colors cursor-pointer select-none font-heading whitespace-nowrap',
                cashflowViewType === 'this_month'
                  ? 'bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)] border border-[var(--color-border-default)] shadow-xs'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              )}
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => setCashflowViewType('3m_avg')}
              className={cn(
                'px-2.5 min-h-[32px] rounded-lg text-xs font-medium transition-colors cursor-pointer select-none font-heading whitespace-nowrap',
                cashflowViewType === '3m_avg'
                  ? 'bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)] border border-[var(--color-border-default)] shadow-xs'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              )}
            >
              3M Average
            </button>
          </div>
        )}
      </div>

      {/* Main Metric Transition Area */}
      <AnimatePresence mode="wait">
        {activeMode === 'net_worth' ? (
          <motion.div
            key="snapshot-view-net-worth"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="relative z-10"
          >
            {/* Subtitle */}
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-xs font-medium text-[var(--color-text-muted)] font-heading">
                Total Net Worth
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[var(--color-text-dim)]">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                <span>Local Vault</span>
              </span>
            </div>

            {/* Hero Valuation */}
            <div className="my-2">
              <div className="flex items-baseline gap-2">
                <MoneyDisplay
                  id="hero-net-worth-amount"
                  amount={netWorth}
                  size="hero"
                  className="text-[var(--color-text-primary)] tracking-tight"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5 mt-2.5">
                <ChangeIndicator
                  amount={changeAmount}
                  percentage={changePercentage}
                  label={`this ${selectedPeriod.toLowerCase()}`}
                  variant="pill"
                  size="md"
                />

                <span className="text-[11px] text-[var(--color-text-muted)] inline-flex items-center gap-1">
                  <RefreshCw className="w-3 h-3 text-[var(--color-text-dim)]" />
                  Updated {lastUpdated}
                </span>
              </div>
            </div>

            {/* Mini Trend Sparkline (30-Day Trajectory using Recharts) */}
            <div className="my-4">
              <NetWorthMiniTrendSparkline
                netWorth={netWorth}
                snapshots={snapshots}
                totalAssets={totalAssets}
                totalLiabilities={totalLiabilities}
                variant="hero-inline"
                showStats={true}
              />
            </div>

            {/* Bottom Summary Strip: Total Assets vs Total Liabilities */}
            <div className="mt-5 pt-4 border-t border-[var(--color-border-subtle)] space-y-3">
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div className="af-card-subtle flex flex-col p-3.5 rounded-xl">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-[var(--color-text-muted)]">Total Assets</span>
                    <span className="text-[11px] font-medium text-[var(--color-positive)]">Assets</span>
                  </div>
                  <span className="text-base sm:text-lg font-bold text-[var(--color-positive)] tabular-nums">
                    {formatRupee(totalAssets)}
                  </span>
                </div>

                <div className="af-card-subtle flex flex-col p-3.5 rounded-xl">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-[var(--color-text-muted)]">Total Liabilities</span>
                    <span className="text-[11px] font-medium text-[var(--color-negative)]">Dues</span>
                  </div>
                  <span className="text-base sm:text-lg font-bold text-[var(--color-negative)] tabular-nums">
                    {formatRupee(totalLiabilities)}
                  </span>
                </div>
              </div>

              {/* Compact Asset Class Breakdown */}
              {(liquidTotal !== undefined || investmentTotal !== undefined || receivablesTotal !== undefined) && (
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--color-border-subtle)] text-xs">
                  <div className="p-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
                    <span className="text-[11px] font-medium text-[var(--color-text-muted)] block font-heading">
                      Liquid
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] tabular-nums mt-0.5 block truncate">
                      {formatRupee(liquidTotal || 0)}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
                    <span className="text-[11px] font-medium text-[var(--color-text-muted)] block font-heading">
                      Investments
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] tabular-nums mt-0.5 block truncate">
                      {formatRupee(investmentTotal || 0)}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
                    <span className="text-[11px] font-medium text-[var(--color-text-muted)] block font-heading">
                      Receivables
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] tabular-nums mt-0.5 block truncate">
                      {formatRupee(receivablesTotal || 0)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="snapshot-view-cashflow"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="relative z-10"
          >
            {/* Subtitle */}
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-xs font-medium text-[var(--color-text-muted)] font-heading">
                Monthly Net Cashflow
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[var(--color-text-dim)]">
                <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--color-positive)]" />
                <span>Inflows vs Outflows</span>
              </span>
            </div>

            {/* Hero Cashflow Metric */}
            <div className="my-2">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <MoneyDisplay
                  id="hero-cashflow-amount"
                  amount={effectiveNetCashflow}
                  size="hero"
                  sentiment="positive"
                  className={cn(
                    isPositiveCashflow
                      ? 'text-[var(--color-positive)]'
                      : 'text-[var(--color-negative)]'
                  )}
                />
                <span className="text-sm font-medium text-[var(--color-text-muted)] font-heading">
                  net surplus / mo
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-2.5">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--color-positive-soft)] text-[var(--color-positive)] border border-[var(--color-positive-border)] text-xs font-semibold tabular-nums">
                  <Percent className="w-3.5 h-3.5" />
                  <span>{effectiveSavingsRate}% savings rate</span>
                </div>

                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--color-bg-pill)] text-[var(--color-text-secondary)] border border-[var(--color-border-subtle)] text-xs font-medium tabular-nums">
                  <ArrowUpRight className="w-3.5 h-3.5 text-[var(--color-positive)]" />
                  <span>+{formatRupee(cashflowChangeAmount)} (+{cashflowChangePercentage}%) vs last mo</span>
                </div>

                <span className="text-[11px] text-[var(--color-text-muted)] inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-[var(--color-positive)]" />
                  {isPositiveCashflow ? 'Positive cashflow' : 'Net deficit'}
                </span>
              </div>
            </div>

            {/* Bottom Summary Strip: Inflows vs Outflows */}
            <div className="mt-5 pt-4 border-t border-[var(--color-border-subtle)] space-y-3">
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div className="af-card-subtle flex flex-col p-3.5 rounded-xl">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-[var(--color-text-muted)]">Est. Monthly Inflow</span>
                    <span className="text-[11px] font-medium text-[var(--color-positive)]">In</span>
                  </div>
                  <span className="text-base sm:text-lg font-bold text-[var(--color-positive)] tabular-nums">
                    +{formatRupee(effectiveInflow)}
                  </span>
                  <span className="text-[11px] text-[var(--color-text-dim)] mt-0.5 truncate">
                    Includes FD yields &amp; earnings
                  </span>
                </div>

                <div className="af-card-subtle flex flex-col p-3.5 rounded-xl">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-[var(--color-text-muted)]">Est. Monthly Outflow</span>
                    <span className="text-[11px] font-medium text-[var(--color-warning)]">Out</span>
                  </div>
                  <span className="text-base sm:text-lg font-bold text-[var(--color-warning)] tabular-nums">
                    -{formatRupee(effectiveOutflow)}
                  </span>
                  <span className="text-[11px] text-[var(--color-text-dim)] mt-0.5 truncate">
                    Card dues &amp; living expenses
                  </span>
                </div>
              </div>

              {/* Cashflow Efficiency Visual Meter */}
              <div className="p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-2">
                <div className="flex items-center justify-between text-[11px] font-medium font-heading">
                  <span className="text-[var(--color-positive)]">
                    Surplus retained ({surplusRatio}%)
                  </span>
                  <span className="text-[var(--color-warning)]">
                    Expenses &amp; dues ({outflowRatio}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[var(--color-bg-pill)] overflow-hidden flex">
                  <div
                    className="h-full bg-[var(--color-positive)] rounded-l-full transition-all duration-500"
                    style={{ width: `${surplusRatio}%` }}
                  />
                  <div
                    className="h-full bg-[var(--color-warning)] rounded-r-full transition-all duration-500"
                    style={{ width: `${outflowRatio}%` }}
                  />
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};


