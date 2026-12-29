import React from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Scale,
  AlertCircle,
  Info,
  TrendingUp,
  AlertTriangle,
} from 'lucide-react';
import type {
  ComprehensiveFinancialIntelligence,
  IntelligencePeriodPreset,
  IntelligenceSectionId,
  ReportingScope,
} from '../../../utils/financialIntelligence';
import {
  formatRupee,
  formatSignedPercentage,
  formatSignedRupee,
} from '../../../utils/formatters';
import { cn } from '../../../utils/cn';

interface IntelligenceHeroProps {
  data: ComprehensiveFinancialIntelligence;
  customStart: string;
  customEnd: string;
  onPeriodPresetChange: (preset: IntelligencePeriodPreset) => void;
  onStepPeriod: (dir: -1 | 1) => void;
  onJumpCurrent: () => void;
  onCustomStartChange: (val: string) => void;
  onCustomEndChange: (val: string) => void;
  onScopeChange: (scope: ReportingScope) => void;
  onTakeSnapshot: () => void;
  onCompareSnapshots: () => void;
  onExportCsv: () => void;
  onExportPdf: () => void;
  onJumpToSection: (sectionId: IntelligenceSectionId) => void;
}

const PERIOD_OPTIONS: ReadonlyArray<{ id: IntelligencePeriodPreset; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'this_week', label: 'Week' },
  { id: 'this_month', label: 'Month' },
  { id: 'prev_month', label: 'Prev Mo' },
  { id: 'this_quarter', label: 'Quarter' },
  { id: 'this_year', label: 'Year' },
  { id: 'prev_year', label: 'Prev Yr' },
  { id: 'all_time', label: 'All Time' },
  { id: 'custom', label: 'Custom' },
];

const SCOPE_OPTIONS: ReadonlyArray<{ id: ReportingScope; label: string }> = [
  { id: 'all', label: 'All Records' },
  { id: 'linked', label: 'Linked Accounting' },
  { id: 'tracking', label: 'Tracking Only' },
];

export const IntelligenceHero: React.FC<IntelligenceHeroProps> = ({
  data,
  customStart,
  customEnd,
  onPeriodPresetChange,
  onStepPeriod,
  onJumpCurrent,
  onCustomStartChange,
  onCustomEndChange,
  onScopeChange,
  onTakeSnapshot,
  onCompareSnapshots,
  onExportCsv,
  onExportPdf,
  onJumpToSection,
}) => {
  const { overview, period, reportingScope, scopeCounts, insights } = data;
  const canStep =
    period.preset !== 'all_time' && period.preset !== 'custom';

  const nwDeltaTone =
    overview.netWorthDeltaVsPrev === null || Math.abs(overview.netWorthDeltaVsPrev) < 0.005
      ? 'var(--color-text-secondary)'
      : overview.netWorthDeltaVsPrev > 0
      ? 'var(--color-positive)'
      : 'var(--color-negative)';

  return (
    <section
      id="afinity-intelligence-hero"
      data-ui-v2="true"
      className="af-card rounded-3xl p-4 sm:p-6 lg:p-7 space-y-5 overflow-hidden"
    >
      {/* Top Editorial Header + Actions */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <span className="af-editorial-eyebrow text-[var(--color-text-secondary)] block">
            Financial Intelligence Center
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-medium text-[var(--color-text-primary)] tracking-tight leading-tight text-balance">
            Comprehensive Financial Analytics
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-muted)]">
            {period.label}
            {period.isIncompleteCurrentPeriod ? ' · In-progress period (local calendar)' : ''}
            {' · '}Read-only authoritative view
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            id="btn-intel-export-csv"
            onClick={onExportCsv}
            className="af-btn-secondary min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            id="btn-intel-export-pdf"
            onClick={onExportPdf}
            className="af-btn-secondary min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            id="btn-intel-compare-snapshots"
            onClick={onCompareSnapshots}
            className="af-btn-secondary min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Scale className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Compare</span>
          </button>
          <button
            type="button"
            id="btn-intel-take-snapshot"
            onClick={onTakeSnapshot}
            className="af-btn-primary min-h-[38px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Snapshot</span>
          </button>
        </div>
      </div>

      {/* Asymmetric Editorial Focal Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch border-y border-[var(--color-divider)] py-5">
        <div className="lg:col-span-5 flex flex-col justify-between gap-3 min-w-0">
          <div>
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
              Live Net Worth
            </span>
            <div className="font-display text-4xl sm:text-5xl font-medium text-[var(--color-text-primary)] tracking-tight af-tabular-num mt-1 break-words">
              {formatRupee(overview.netWorth)}
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-2 text-xs af-tabular-num">
              {overview.netWorthDeltaVsPrev !== null ? (
                <span className="font-semibold" style={{ color: nwDeltaTone }}>
                  {formatSignedRupee(overview.netWorthDeltaVsPrev)} (
                  {formatSignedPercentage(overview.netWorthDeltaPctVsPrev, { unavailableLabel: 'N/A' })})
                </span>
              ) : (
                <span className="text-[var(--color-text-muted)]">No prior snapshot baseline</span>
              )}
              <span className="text-[var(--color-text-dim)]">·</span>
              <span className="text-[var(--color-text-muted)]">
                Assets {formatRupee(overview.totalAssets)} − Dues {formatRupee(overview.totalLiabilities)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 border-t border-[var(--color-divider)] text-xs af-tabular-num">
            <div>
              <span className="text-[var(--color-text-muted)] block text-[11px]">Liquid</span>
              <span className="font-semibold text-[var(--color-text-primary)]">
                {formatRupee(overview.liquidAssets)}
              </span>
            </div>
            <div>
              <span className="text-[var(--color-text-muted)] block text-[11px]">Investments</span>
              <span className="font-semibold text-[var(--color-text-primary)]">
                {formatRupee(overview.investmentsValue)}
              </span>
            </div>
            <div>
              <span className="text-[var(--color-text-muted)] block text-[11px]">Debt / Asset</span>
              <span className="font-semibold text-[var(--color-text-primary)]">
                {overview.debtToAssetPct !== null ? `${overview.debtToAssetPct.toFixed(1)}%` : 'N/A'}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 lg:border-l lg:border-[var(--color-divider)] lg:pl-6 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-4 content-center min-w-0">
          <div className="min-w-0">
            <span className="text-[11px] text-[var(--color-text-muted)] block">Period Income</span>
            <span className="font-heading text-lg sm:text-xl font-semibold text-[var(--color-positive)] af-tabular-num block mt-0.5 truncate">
              {formatRupee(overview.periodIncome)}
            </span>
            <span className="text-[11px] text-[var(--color-text-dim)] af-tabular-num">
              vs prev: {formatSignedPercentage(overview.incomeDeltaPctVsPrev, { unavailableLabel: 'N/A' })}
            </span>
          </div>

          <div className="min-w-0">
            <span className="text-[11px] text-[var(--color-text-muted)] block">Net Spending</span>
            <span className="font-heading text-lg sm:text-xl font-semibold text-[var(--color-negative)] af-tabular-num block mt-0.5 truncate">
              {formatRupee(overview.periodNetExpense)}
            </span>
            <span className="text-[11px] text-[var(--color-text-dim)] af-tabular-num">
              vs prev: {formatSignedPercentage(overview.expenseDeltaPctVsPrev, { unavailableLabel: 'N/A' })}
            </span>
          </div>

          <div className="min-w-0">
            <span className="text-[11px] text-[var(--color-text-muted)] block">Operating Surplus</span>
            <span
              className="font-heading text-lg sm:text-xl font-semibold af-tabular-num block mt-0.5 truncate"
              style={{
                color:
                  overview.periodSurplus > 0
                    ? 'var(--color-positive)'
                    : overview.periodSurplus < 0
                    ? 'var(--color-negative)'
                    : 'var(--color-text-primary)',
              }}
            >
              {formatSignedRupee(overview.periodSurplus)}
            </span>
            <span className="text-[11px] text-[var(--color-text-dim)] af-tabular-num">
              Savings:{' '}
              {overview.savingsRatePct !== null
                ? formatSignedPercentage(overview.savingsRatePct, { showPlus: false, decimals: 1 })
                : 'N/A'}
            </span>
          </div>

          <div className="min-w-0">
            <span className="text-[11px] text-[var(--color-text-muted)] block">Investments Added</span>
            <span className="font-heading text-sm sm:text-base font-semibold text-[var(--color-info)] af-tabular-num block mt-0.5 truncate">
              {formatRupee(overview.periodInvestments)}
            </span>
            <span className="text-[11px] text-[var(--color-text-dim)]">Capital allocation</span>
          </div>

          <div className="min-w-0">
            <span className="text-[11px] text-[var(--color-text-muted)] block">Card Repayments</span>
            <span className="font-heading text-sm sm:text-base font-semibold text-[var(--color-warning)] af-tabular-num block mt-0.5 truncate">
              {formatRupee(overview.periodCardPayments)}
            </span>
            <span className="text-[11px] text-[var(--color-text-dim)]">Debt settlement</span>
          </div>

          <div className="min-w-0">
            <span className="text-[11px] text-[var(--color-text-muted)] block">Neutral Transfers</span>
            <span className="font-heading text-sm sm:text-base font-semibold text-[var(--color-text-secondary)] af-tabular-num block mt-0.5 truncate">
              {formatRupee(overview.periodTransfers)}
            </span>
            <span className="text-[11px] text-[var(--color-text-dim)]">Excluded from spend</span>
          </div>
        </div>
      </div>

      {/* Global Reporting Period & Scope Controls */}
      <div className="flex flex-col gap-3 min-w-0">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 min-w-0">
          <div
            role="tablist"
            aria-label="Global reporting period"
            className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] max-w-full min-w-0"
          >
            {PERIOD_OPTIONS.map((opt) => {
              const active = period.preset === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  id={`intel-period-${opt.id}`}
                  aria-selected={active}
                  onClick={() => onPeriodPresetChange(opt.id)}
                  className={cn(
                    'min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                    active
                      ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canStep && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  id="intel-period-prev"
                  onClick={() => onStepPeriod(-1)}
                  aria-label="Previous reporting period"
                  className="af-btn-secondary w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  id="intel-period-current"
                  onClick={onJumpCurrent}
                  className="af-btn-secondary min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                >
                  Current
                </button>
                <button
                  type="button"
                  id="intel-period-next"
                  onClick={() => onStepPeriod(1)}
                  aria-label="Next reporting period"
                  className="af-btn-secondary w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <div
              role="group"
              aria-label="Reporting accounting scope"
              className="flex items-center gap-0.5 p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] overflow-x-auto max-w-full"
            >
              {SCOPE_OPTIONS.map((sc) => {
                const active = reportingScope === sc.id;
                const count = scopeCounts[sc.id];
                return (
                  <button
                    key={sc.id}
                    type="button"
                    id={`intel-scope-${sc.id}`}
                    aria-pressed={active}
                    onClick={() => onScopeChange(sc.id)}
                    className={cn(
                      'min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer af-tabular-num',
                      active
                        ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] shadow-sm'
                        : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                    )}
                  >
                    {sc.label} ({count})
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Custom Range Date Inputs */}
        {period.preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[var(--color-divider)]">
            <label htmlFor="intel-custom-start" className="text-xs text-[var(--color-text-muted)]">
              From
            </label>
            <input
              id="intel-custom-start"
              type="date"
              value={customStart}
              onChange={(e) => onCustomStartChange(e.target.value)}
              className="min-h-[38px] px-3 rounded-lg bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)] af-tabular-num focus:outline-none focus:border-[var(--color-accent-primary)]"
            />
            <label htmlFor="intel-custom-end" className="text-xs text-[var(--color-text-muted)]">
              to
            </label>
            <input
              id="intel-custom-end"
              type="date"
              value={customEnd}
              onChange={(e) => onCustomEndChange(e.target.value)}
              className="min-h-[38px] px-3 rounded-lg bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)] af-tabular-num focus:outline-none focus:border-[var(--color-accent-primary)]"
            />
            {period.isInvalidRange && (
              <span className="text-xs font-medium text-[var(--color-negative)] inline-flex items-center gap-1" role="alert">
                <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                Start date must be on or before end date.
              </span>
            )}
          </div>
        )}
      </div>

      {/* Deterministic Local Financial Insights Strip */}
      {insights.length > 0 && (
        <div className="pt-3 border-t border-[var(--color-divider)] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="af-editorial-eyebrow text-[var(--color-text-muted)]">
              Key Observations
            </span>
            <span className="text-[11px] text-[var(--color-text-dim)]">
              Computed locally from verified records
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {insights.map((ins) => {
              const toneColor =
                ins.tone === 'positive'
                  ? 'var(--color-positive)'
                  : ins.tone === 'warning'
                  ? 'var(--color-warning)'
                  : ins.tone === 'negative'
                  ? 'var(--color-negative)'
                  : 'var(--color-info)';
              const Icon =
                ins.tone === 'positive'
                  ? TrendingUp
                  : ins.tone === 'warning' || ins.tone === 'negative'
                  ? AlertTriangle
                  : Info;
              return (
                <button
                  key={ins.id}
                  type="button"
                  onClick={() => onJumpToSection(ins.sectionId)}
                  className="text-left p-3 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] transition-colors cursor-pointer space-y-1 min-w-0"
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: toneColor }}>
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{ins.title}</span>
                  </div>
                  <p className="text-[11px] text-[var(--color-text-secondary)] leading-relaxed line-clamp-2">
                    {ins.summary}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
