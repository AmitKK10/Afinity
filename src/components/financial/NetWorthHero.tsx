import React, { useState, Suspense } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowUpRight,
  ArrowDownRight,
  Landmark,
  TrendingUp,
  Percent,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { ChangeIndicator } from '../ui/ChangeIndicator';
import { TIME_PERIODS } from '../../utils/constants';
import { TimePeriod } from '../../types/navigation';
import { formatRupee } from '../../utils/formatters';
import { FinancialSnapshot } from '../../types';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { cn } from '../../utils/cn';

const NetWorthMiniTrendSparkline = lazyWithRetry(() =>
  import('./NetWorthMiniTrendSparkline').then((m) => ({ default: m.NetWorthMiniTrendSparkline }))
);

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
  cashflowChangeAmount = 0,
  cashflowChangePercentage = 0,
  creditCardDues = 0,
  payablesDue = 0,
  liquidTotal,
  investmentTotal,
  receivablesTotal,
  className,
}) => {
  const [internalMode, setInternalMode] = useState<QuickSnapshotMode>('net_worth');
  const [cashflowViewType, setCashflowViewType] = useState<'this_month' | '3m_avg'>('this_month');

  const activeMode = controlledMode !== undefined ? controlledMode : internalMode;

  const handleModeToggle = (mode: QuickSnapshotMode) => {
    setInternalMode(mode);
    if (onSnapshotModeChange) {
      onSnapshotModeChange(mode);
    }
  };

  // Strict real values only — zero fabricated fallbacks
  const effectiveInflow = propInflow ?? 0;
  const effectiveOutflow = propOutflow ?? (creditCardDues + payablesDue);
  const effectiveNetCashflow = propNetCashflow ?? (effectiveInflow - effectiveOutflow);
  const effectiveSavingsRate =
    propSavingsRate ??
    (effectiveInflow > 0 ? Math.round((effectiveNetCashflow / effectiveInflow) * 100) : 0);
  const isPositiveCashflow = effectiveNetCashflow >= 0;

  const outflowRatio =
    effectiveInflow > 0
      ? Math.min(100, Math.max(0, Math.round((effectiveOutflow / effectiveInflow) * 100)))
      : effectiveOutflow > 0
      ? 100
      : 0;
  const surplusRatio = Math.max(0, 100 - outflowRatio);

  const hasCashflowDelta = cashflowChangeAmount !== 0 || cashflowChangePercentage !== 0;

  return (
    <motion.div
      id="net-worth-hero-card"
      data-ui-v2=""
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        'af-hero relative overflow-hidden rounded-3xl p-5 sm:p-7 lg:p-8',
        className
      )}
    >
      {/* Editorial top hairline glint */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--color-accent-primary) 55%, transparent) 50%, transparent 100%)',
        }}
      />

      {/* Top Controls Row: Quick Snapshot Switcher & Contextual Period Filters */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 mb-6">
        <div
          id="quick-snapshot-toggle-container"
          className="inline-flex items-center p-1 rounded-full bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]"
        >
          <button
            id="snapshot-btn-net-worth"
            type="button"
            onClick={() => handleModeToggle('net_worth')}
            className={cn(
              'flex items-center gap-1.5 px-3.5 min-h-[34px] rounded-full text-xs font-semibold transition-all cursor-pointer select-none whitespace-nowrap',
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
              'flex items-center gap-1.5 px-3.5 min-h-[34px] rounded-full text-xs font-semibold transition-all cursor-pointer select-none whitespace-nowrap',
              activeMode === 'cashflow'
                ? 'bg-[var(--color-accent-primary)] text-[var(--color-text-inverse)] shadow-sm'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
            )}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Cashflow</span>
          </button>
        </div>

        {/* Period or Cashflow View Filter */}
        {activeMode === 'net_worth' ? (
          <div className="inline-flex items-center gap-0.5 p-1 rounded-full bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] overflow-x-auto max-w-full">
            {TIME_PERIODS.map((period) => {
              const isActive = selectedPeriod === period.key;
              return (
                <button
                  key={period.key}
                  type="button"
                  onClick={() => onPeriodChange(period.key)}
                  className={cn(
                    'px-2.5 min-h-[30px] rounded-full text-[11px] font-semibold transition-colors cursor-pointer select-none whitespace-nowrap',
                    isActive
                      ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] border border-[var(--color-border-default)] shadow-xs'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-transparent'
                  )}
                >
                  {period.label}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="inline-flex items-center gap-0.5 p-1 rounded-full bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
            <button
              type="button"
              onClick={() => setCashflowViewType('this_month')}
              className={cn(
                'px-3 min-h-[30px] rounded-full text-[11px] font-semibold transition-colors cursor-pointer select-none whitespace-nowrap',
                cashflowViewType === 'this_month'
                  ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] border border-[var(--color-border-default)] shadow-xs'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-transparent'
              )}
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => setCashflowViewType('3m_avg')}
              className={cn(
                'px-3 min-h-[30px] rounded-full text-[11px] font-semibold transition-colors cursor-pointer select-none whitespace-nowrap',
                cashflowViewType === '3m_avg'
                  ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] border border-[var(--color-border-default)] shadow-xs'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-transparent'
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
            transition={{ duration: 0.22 }}
            className="relative z-10"
          >
            {/* Editorial label row */}
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="af-editorial-eyebrow text-[var(--color-text-muted)]">
                Total Net Worth
              </span>
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-[var(--color-text-dim)]">
                <RefreshCw className="w-3 h-3" />
                <span>Updated {lastUpdated}</span>
              </span>
            </div>

            {/* Hero Editorial Figure */}
            <div className="mb-5">
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
                <MoneyDisplay
                  id="hero-net-worth-amount"
                  amount={netWorth}
                  size="hero"
                  className="af-display-num font-heading text-[var(--color-text-primary)] tracking-tight leading-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 mt-3">
                <ChangeIndicator
                  amount={changeAmount}
                  percentage={changePercentage}
                  label={`this ${selectedPeriod.toLowerCase()}`}
                  variant="pill"
                  size="md"
                />
                <span className="sm:hidden text-[11px] text-[var(--color-text-muted)] inline-flex items-center gap-1">
                  <RefreshCw className="w-3 h-3 text-[var(--color-text-dim)]" />
                  Updated {lastUpdated}
                </span>
              </div>
            </div>

            {/* Clean inline 30-day sparkline */}
            <div className="my-5">
              <Suspense
                fallback={
                  <div
                    className="h-[116px] w-full rounded-xl bg-[var(--color-bg-subtle)]/60 animate-pulse"
                    aria-hidden="true"
                  />
                }
              >
                <NetWorthMiniTrendSparkline
                  netWorth={netWorth}
                  snapshots={snapshots}
                  totalAssets={totalAssets}
                  totalLiabilities={totalLiabilities}
                  variant="hero-inline"
                  showStats={true}
                />
              </Suspense>
            </div>

            {/* Hairline-Divided Balance Sheet Strip (No nested boxes) */}
            <div className="mt-6 pt-5 border-t border-[var(--color-divider)]">
              <div className="grid grid-cols-2 divide-x divide-[var(--color-divider)]">
                <div className="pr-4 sm:pr-6">
                  <span className="af-editorial-eyebrow text-[var(--color-text-muted)] block mb-1">
                    Total Assets
                  </span>
                  <span className="font-heading text-lg sm:text-2xl font-semibold text-[var(--color-positive)] af-tabular-num">
                    {formatRupee(totalAssets)}
                  </span>
                </div>

                <div className="pl-4 sm:pl-6">
                  <span className="af-editorial-eyebrow text-[var(--color-text-muted)] block mb-1">
                    Total Liabilities
                  </span>
                  <span className="font-heading text-lg sm:text-2xl font-semibold text-[var(--color-negative)] af-tabular-num">
                    {formatRupee(totalLiabilities)}
                  </span>
                </div>
              </div>

              {(liquidTotal !== undefined ||
                investmentTotal !== undefined ||
                receivablesTotal !== undefined) && (
                <div className="grid grid-cols-3 divide-x divide-[var(--color-divider)] mt-4 pt-4 border-t border-[var(--color-divider)]">
                  <div className="pr-2 sm:pr-4 min-w-0">
                    <span className="text-[11px] font-medium text-[var(--color-text-muted)] block">
                      Liquid
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] af-tabular-num mt-0.5 block truncate">
                      {formatRupee(liquidTotal || 0)}
                    </span>
                  </div>
                  <div className="px-2 sm:px-4 min-w-0">
                    <span className="text-[11px] font-medium text-[var(--color-text-muted)] block">
                      Investments
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] af-tabular-num mt-0.5 block truncate">
                      {formatRupee(investmentTotal || 0)}
                    </span>
                  </div>
                  <div className="pl-2 sm:pl-4 min-w-0">
                    <span className="text-[11px] font-medium text-[var(--color-text-muted)] block">
                      Receivables
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] af-tabular-num mt-0.5 block truncate">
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
            transition={{ duration: 0.22 }}
            className="relative z-10"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="af-editorial-eyebrow text-[var(--color-text-muted)]">
                Monthly Net Cashflow
              </span>
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-[var(--color-text-dim)]">
                <CheckCircle2
                  className={cn(
                    'w-3.5 h-3.5',
                    isPositiveCashflow
                      ? 'text-[var(--color-positive)]'
                      : 'text-[var(--color-negative)]'
                  )}
                />
                <span>{isPositiveCashflow ? 'Net surplus' : 'Net deficit'}</span>
              </span>
            </div>

            <div className="mb-5">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <MoneyDisplay
                  id="hero-cashflow-amount"
                  amount={effectiveNetCashflow}
                  size="hero"
                  className={cn(
                    'af-display-num font-heading leading-none',
                    isPositiveCashflow
                      ? 'text-[var(--color-positive)]'
                      : 'text-[var(--color-negative)]'
                  )}
                />
                <span className="text-sm font-medium text-[var(--color-text-muted)]">
                  net this month
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 mt-3">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--color-bg-subtle)] text-[var(--color-text-primary)] border border-[var(--color-border-subtle)] text-xs font-semibold af-tabular-num">
                  <Percent className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                  <span>{effectiveSavingsRate}% savings rate</span>
                </span>

                {hasCashflowDelta && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border border-[var(--color-border-subtle)] text-xs font-medium af-tabular-num">
                    {cashflowChangeAmount >= 0 ? (
                      <ArrowUpRight className="w-3.5 h-3.5 text-[var(--color-positive)]" />
                    ) : (
                      <ArrowDownRight className="w-3.5 h-3.5 text-[var(--color-negative)]" />
                    )}
                    <span>
                      {cashflowChangeAmount >= 0 ? '+' : ''}
                      {formatRupee(cashflowChangeAmount)} ({cashflowChangePercentage >= 0 ? '+' : ''}
                      {cashflowChangePercentage}%) vs last mo
                    </span>
                  </span>
                )}
              </div>
            </div>

            {/* Hairline-Divided Inflow vs Outflow Strip */}
            <div className="mt-6 pt-5 border-t border-[var(--color-divider)] space-y-5">
              <div className="grid grid-cols-2 divide-x divide-[var(--color-divider)]">
                <div className="pr-4 sm:pr-6">
                  <span className="af-editorial-eyebrow text-[var(--color-text-muted)] block mb-1">
                    Monthly Inflow
                  </span>
                  <span className="font-heading text-lg sm:text-2xl font-semibold text-[var(--color-positive)] af-tabular-num">
                    +{formatRupee(effectiveInflow)}
                  </span>
                </div>

                <div className="pl-4 sm:pl-6">
                  <span className="af-editorial-eyebrow text-[var(--color-text-muted)] block mb-1">
                    Monthly Outflow
                  </span>
                  <span className="font-heading text-lg sm:text-2xl font-semibold text-[var(--color-warning)] af-tabular-num">
                    −{formatRupee(effectiveOutflow)}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-medium">
                  <span className="text-[var(--color-positive)]">
                    Retained ({surplusRatio}%)
                  </span>
                  <span className="text-[var(--color-text-muted)]">
                    Outflow ({outflowRatio}%)
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[var(--color-bg-subtle)] overflow-hidden flex">
                  <div
                    className="h-full transition-all duration-500"
                    style={{
                      width: `${surplusRatio}%`,
                      backgroundColor: 'var(--color-positive)',
                    }}
                  />
                  <div
                    className="h-full transition-all duration-500"
                    style={{
                      width: `${outflowRatio}%`,
                      backgroundColor: 'var(--color-warning)',
                    }}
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
