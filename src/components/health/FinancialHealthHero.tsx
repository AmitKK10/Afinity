import React from 'react';
import {
  ShieldCheck,
  Wallet,
  CreditCard,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  Scale,
  BookOpen,
  Info,
} from 'lucide-react';
import { FinancialHealthFullReport } from '../../types';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface FinancialHealthHeroProps {
  report: FinancialHealthFullReport;
  netWorth: number;
  totalAssets: number;
  totalLiabilities: number;
  emergencyCoverageMonths: number | null;
  hasData: boolean;
  onNavigateToIntegrity?: () => void;
  onNavigateToMethodology?: () => void;
  className?: string;
}

export const FinancialHealthHero: React.FC<FinancialHealthHeroProps> = ({
  report,
  netWorth,
  totalAssets,
  totalLiabilities,
  emergencyCoverageMonths,
  hasData,
  onNavigateToIntegrity,
  onNavigateToMethodology,
  className,
}) => {
  const { liquidity, cashflowTrend, budgetHealth, creditHealth } = report;
  const curMonth = cashflowTrend.currentMonth;
  const isNetCashflowPositive = curMonth.netCashflow >= 0;

  const statusMeta = !hasData
    ? {
        label: 'Awaiting Records',
        desc: 'Add accounts or cashflow entries to generate local diagnostics.',
        container: 'bg-[var(--color-bg-subtle)] border-[var(--color-border-strong)] text-[var(--color-text-secondary)]',
        dot: 'bg-[var(--color-text-muted)]',
      }
    : liquidity.status === 'SURPLUS'
    ? {
        label: 'Liquid Surplus Position',
        desc: 'Immediately spendable reserves exceed scheduled 30-day obligations.',
        container: 'bg-[var(--color-positive-soft)] border-[var(--color-positive-border)] text-[var(--color-positive)]',
        dot: 'bg-[var(--color-positive)]',
      }
    : liquidity.status === 'TIGHT'
    ? {
        label: 'Tight Liquidity Coverage',
        desc: 'Reserves cover 30-day dues with a narrow buffer (1.0× to 1.49×).',
        container: 'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)] text-[var(--color-warning)]',
        dot: 'bg-[var(--color-warning)]',
      }
    : {
        label: 'Liquidity Shortfall Risk',
        desc: 'Scheduled 30-day obligations exceed immediately spendable reserves.',
        container: 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)] text-[var(--color-negative)]',
        dot: 'bg-[var(--color-negative)]',
      };

  const debtToAssetPct = totalAssets > 0 ? Math.round((totalLiabilities / totalAssets) * 1000) / 10 : null;

  return (
    <section
      id="afinity-financial-health-hero"
      aria-label="Financial Vitality Overview"
      className={cn(
        'af-hero relative rounded-2xl p-5 sm:p-6 lg:p-8 overflow-hidden border border-[var(--color-border-default)]',
        className
      )}
    >
      {/* Top Editorial Header */}
      <div className="relative z-10 flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-6 border-b border-[var(--color-border-subtle)]">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[var(--color-info)]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span className="tracking-wide uppercase text-[11px] font-semibold">Financial Vitality Center</span>
            <span aria-hidden="true" className="text-[var(--color-text-dim)]">·</span>
            <span className="text-[var(--color-text-secondary)]">{curMonth.monthName}</span>
            <span aria-hidden="true" className="text-[var(--color-text-dim)]">·</span>
            <span className="text-[var(--color-text-muted)]">Qualitative Assessment</span>
          </div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-[var(--color-text-primary)] font-heading tracking-tight leading-tight">
            Household Financial Position
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] leading-relaxed">
            {statusMeta.desc} Transparent factor-by-factor reading without opaque composite scores.
          </p>
        </div>

        {/* Status Callout & Actions */}
        <div className="flex flex-col sm:flex-row lg:flex-col items-start lg:items-end gap-2.5 shrink-0">
          <div
            className={cn(
              'px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 whitespace-nowrap',
              statusMeta.container
            )}
          >
            <span className={cn('w-2 h-2 rounded-full shrink-0', statusMeta.dot)} />
            <span>{statusMeta.label}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onNavigateToMethodology && (
              <button
                type="button"
                onClick={onNavigateToMethodology}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--color-info)] bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>How It&apos;s Calculated</span>
              </button>
            )}
            {onNavigateToIntegrity && (
              <button
                type="button"
                onClick={onNavigateToIntegrity}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--color-text-primary)] bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Scale className="w-3.5 h-3.5 text-[var(--color-info)]" />
                <span>Vault Integrity</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4-Pillar Editorial Metrics */}
      <div className="relative z-10 grid grid-cols-1 min-[390px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 my-6">
        <div className="af-card-subtle p-4 rounded-xl border border-[var(--color-border-subtle)] flex flex-col justify-between gap-2">
          <div className="text-[11px] font-medium text-[var(--color-text-secondary)] flex items-center justify-between gap-2">
            <span>Net Worth</span>
            <Layers className="w-3.5 h-3.5 text-[var(--color-info)] shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-semibold text-[var(--color-text-primary)] font-heading tabular-nums tracking-tight break-words">
            {formatRupee(netWorth)}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
            Gross assets {formatRupee(totalAssets)}
          </div>
        </div>

        <div className="af-card-subtle p-4 rounded-xl border border-[var(--color-border-subtle)] flex flex-col justify-between gap-2">
          <div className="text-[11px] font-medium text-[var(--color-text-secondary)] flex items-center justify-between gap-2">
            <span>Spendable Liquidity</span>
            <Wallet className="w-3.5 h-3.5 text-[var(--color-positive)] shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-semibold text-[var(--color-positive)] font-heading tabular-nums tracking-tight break-words">
            {formatRupee(liquidity.totalLiquid)}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
            {emergencyCoverageMonths !== null
              ? `${emergencyCoverageMonths} mo essential cover`
              : liquidity.coverage30Days !== null
              ? `${liquidity.coverage30Days}× 30-day cover`
              : 'No 30-day dues recorded'}
          </div>
        </div>

        <div className="af-card-subtle p-4 rounded-xl border border-[var(--color-border-subtle)] flex flex-col justify-between gap-2">
          <div className="text-[11px] font-medium text-[var(--color-text-secondary)] flex items-center justify-between gap-2">
            <span>Month Operating Net</span>
            {isNetCashflowPositive ? (
              <ArrowUpRight className="w-3.5 h-3.5 text-[var(--color-positive)] shrink-0" />
            ) : (
              <ArrowDownRight className="w-3.5 h-3.5 text-[var(--color-negative)] shrink-0" />
            )}
          </div>
          <div
            className={cn(
              'text-xl sm:text-2xl font-semibold font-heading tabular-nums tracking-tight break-words',
              curMonth.income === 0 && curMonth.expenses === 0
                ? 'text-[var(--color-text-primary)]'
                : isNetCashflowPositive
                ? 'text-[var(--color-positive)]'
                : 'text-[var(--color-negative)]'
            )}
          >
            {curMonth.income === 0 && curMonth.expenses === 0
              ? formatRupee(0)
              : formatRupee(curMonth.netCashflow, { showSign: true })}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
            Inflow {formatRupee(curMonth.income)}
          </div>
        </div>

        <div className="af-card-subtle p-4 rounded-xl border border-[var(--color-border-subtle)] flex flex-col justify-between gap-2">
          <div className="text-[11px] font-medium text-[var(--color-text-secondary)] flex items-center justify-between gap-2">
            <span>Total Liabilities</span>
            <CreditCard className="w-3.5 h-3.5 text-[var(--color-warning)] shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-semibold text-[var(--color-text-primary)] font-heading tabular-nums tracking-tight break-words">
            {formatRupee(totalLiabilities)}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
            {creditHealth.totalLimit > 0
              ? `${creditHealth.utilizationPct}% card util`
              : 'No active cards'}
            {debtToAssetPct !== null ? ` · ${debtToAssetPct}% D/A` : ''}
          </div>
        </div>
      </div>

      {/* Diagnostic Footer Strip + Explicit Disclaimer */}
      <div className="relative z-10 pt-4 border-t border-[var(--color-border-subtle)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-y-2 gap-x-5 text-xs text-[var(--color-text-secondary)]">
          <div className="flex items-center gap-1.5">
            <span className="text-[var(--color-text-muted)]">Next 7 days due:</span>
            <span className="font-semibold text-[var(--color-text-primary)] tabular-nums">
              {formatRupee(report.pressure.totalNext7Days)}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[var(--color-text-muted)]">Active budgets:</span>
            <span className="font-semibold text-[var(--color-text-primary)] tabular-nums">
              {budgetHealth.activeCount > 0
                ? `${budgetHealth.underCount} under · ${budgetHealth.overCount} over (${budgetHealth.overallUtilization}%)`
                : 'None configured'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[var(--color-text-muted)]">Month investments:</span>
            <span className="font-semibold text-[var(--color-info)] tabular-nums">
              {formatRupee(curMonth.investments)}
            </span>
          </div>
        </div>

        <div className="flex items-start gap-2 text-[11px] text-[var(--color-text-muted)] leading-relaxed">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--color-info)]" />
          <span>
            Local analytical estimates calculated strictly from your recorded Afinity ledger. Not official credit bureau scores, lending advice, or regulated financial planning.
          </span>
        </div>
      </div>
    </section>
  );
};
