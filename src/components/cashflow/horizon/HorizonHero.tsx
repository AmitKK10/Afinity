import React from 'react';
import {
  Calendar,
  List,
  Layers,
  BookOpen,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { formatRupee } from '../../../utils/formatters';
import {
  AggregateFundingSafetyReport,
  HorizonDisplayMode,
  HorizonSummaryMetrics,
} from '../../../utils/financialHorizon';
import { cn } from '../../../utils/cn';

export type HorizonPeriodPreset = 'current_month' | 'next_month' | 'next_30_days' | 'custom';

interface HorizonHeroProps {
  metrics: HorizonSummaryMetrics;
  fundingReport: AggregateFundingSafetyReport;
  displayMode: HorizonDisplayMode;
  onDisplayModeChange: (mode: HorizonDisplayMode) => void;
  periodPreset: HorizonPeriodPreset;
  periodLabel: string;
  onPeriodPresetChange: (preset: HorizonPeriodPreset) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onJumpToday: () => void;
  customStartDate: string;
  customEndDate: string;
  onCustomStartChange: (val: string) => void;
  onCustomEndChange: (val: string) => void;
  onOpenManageCommitments?: () => void;
  onScrollToFunding?: () => void;
}

const DISPLAY_MODES: Array<{
  key: HorizonDisplayMode;
  label: string;
  ariaLabel?: string;
  icon: React.ReactNode;
}> = [
  { key: 'horizon', label: 'Horizon', icon: <Layers className="w-3.5 h-3.5" aria-hidden="true" /> },
  { key: 'calendar', label: 'Calendar', icon: <Calendar className="w-3.5 h-3.5" aria-hidden="true" /> },
  { key: 'agenda', label: 'Agenda', icon: <List className="w-3.5 h-3.5" aria-hidden="true" /> },
  {
    key: 'ledger',
    label: 'Ledger',
    ariaLabel: 'Commitment Ledger',
    icon: <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />,
  },
];

export const HorizonHero: React.FC<HorizonHeroProps> = ({
  metrics,
  fundingReport,
  displayMode,
  onDisplayModeChange,
  periodPreset,
  periodLabel,
  onPeriodPresetChange,
  onPrevMonth,
  onNextMonth,
  onJumpToday,
  customStartDate,
  customEndDate,
  onCustomStartChange,
  onCustomEndChange,
  onOpenManageCommitments,
  onScrollToFunding,
}) => {
  const hasShortfall = fundingReport.hasShortfall;

  return (
    <section
      id="financial-horizon-hero"
      data-ui-v2="true"
      className="af-card rounded-3xl p-5 sm:p-7 space-y-6"
    >
      {/* Top Row: Eyebrow + Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="af-editorial-eyebrow text-[var(--color-accent-primary)] block">
            Financial Horizon
          </span>
          <h2 className="font-heading text-2xl sm:text-3xl font-semibold text-[var(--color-text-primary)] tracking-tight mt-0.5 text-balance">
            Upcoming Commitments &amp; Calendar
          </h2>
          <p className="text-xs sm:text-sm text-[var(--color-text-muted)] mt-1">
            {periodLabel} · Predictive view — zero balance impact until recorded.
          </p>
        </div>

        <button
          type="button"
          id="manage-recurring-rules-btn"
          onClick={onOpenManageCommitments}
          className="af-btn-primary min-h-[42px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          <Settings2 className="w-4 h-4" aria-hidden="true" />
          <span>Manage Rules</span>
        </button>
      </div>

      {/* Asymmetric Editorial Metrics Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch border-y border-[var(--color-divider)] py-5">
        {/* Left Dominant Focal Anchor (7 cols): Total Upcoming Outflows separated cleanly */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-5 min-w-0">
          <div>
            <span className="text-xs font-medium text-[var(--color-text-muted)]">
              Pending Upcoming Outflows
            </span>
            <div className="font-display text-4xl sm:text-5xl font-medium text-[var(--color-text-primary)] tracking-tight af-tabular-num mt-1">
              {formatRupee(metrics.totalUpcomingOutflows)}
            </div>
            <p className="text-xs text-[var(--color-text-dim)] mt-1">
              {metrics.pendingCount} pending · {metrics.recordedCount} recorded · {metrics.skippedCount} skipped
            </p>
            {metrics.internalTransfers > 0 && (
              <p className="text-[11px] text-[var(--color-text-muted)] mt-1 af-tabular-num">
                Excludes {formatRupee(metrics.internalTransfers)} neutral internal transfers ({formatRupee(metrics.totalUpcomingOutflows + metrics.internalTransfers)} gross movements).
              </p>
            )}
          </div>

          {/* Separated Outflow Composition (never blended together ambiguously) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 pt-4 border-t border-[var(--color-divider)]">
            <div className="min-w-0">
              <div className="text-[11px] text-[var(--color-text-muted)]">Expenses &amp; Bills</div>
              <div className="font-heading text-sm sm:text-base font-semibold text-[var(--color-negative)] af-tabular-num mt-0.5 truncate">
                {formatRupee(metrics.consumptionExpenses)}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-[var(--color-text-muted)]">Card Repayments</div>
              <div className="font-heading text-sm sm:text-base font-semibold text-[var(--color-warning)] af-tabular-num mt-0.5 truncate">
                {formatRupee(metrics.cardRepayments)}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-[var(--color-text-muted)]">SIP Investments</div>
              <div className="font-heading text-sm sm:text-base font-semibold text-[var(--color-accent-primary)] af-tabular-num mt-0.5 truncate">
                {formatRupee(metrics.investmentContributions)}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-[var(--color-text-muted)]">Transfers (Neutral)</div>
              <div className="font-heading text-sm sm:text-base font-semibold text-[var(--color-text-secondary)] af-tabular-num mt-0.5 truncate">
                {formatRupee(metrics.internalTransfers)}
              </div>
            </div>
          </div>
        </div>

        {/* Right Editorial Ledger Column (5 cols): Inflows, Windows, Overdue & Shortfall */}
        <div className="lg:col-span-5 lg:border-l lg:border-[var(--color-divider)] lg:pl-6 flex flex-col justify-between gap-4 min-w-0">
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--color-divider)]">
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[var(--color-text-muted)]">
                Expected Inflows
              </div>
              <div className="text-[11px] text-[var(--color-text-dim)] mt-0.5">
                Projected only — excluded from funding safety
              </div>
            </div>
            <div className="font-heading text-lg sm:text-xl font-semibold text-[var(--color-positive)] af-tabular-num shrink-0">
              +{formatRupee(metrics.expectedInflows)}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-left">
            <div className="min-w-0">
              <div className="text-[11px] text-[var(--color-text-muted)]">Next 7 Days</div>
              <div className="font-heading text-sm sm:text-base font-semibold text-[var(--color-text-primary)] af-tabular-num mt-0.5 truncate">
                {formatRupee(metrics.next7DaysOutflows)}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-[var(--color-text-muted)]">Next 30 Days</div>
              <div className="font-heading text-sm sm:text-base font-semibold text-[var(--color-text-primary)] af-tabular-num mt-0.5 truncate">
                {formatRupee(metrics.next30DaysOutflows)}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-[var(--color-text-muted)]">Overdue</div>
              <div
                className="font-heading text-sm sm:text-base font-semibold af-tabular-num mt-0.5 truncate"
                style={{
                  color: metrics.overdueCount > 0 ? 'var(--color-negative)' : 'var(--color-text-primary)',
                }}
              >
                {formatRupee(metrics.overdueAmount)}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onScrollToFunding}
            className="w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
            style={{
              backgroundColor: hasShortfall ? 'var(--color-negative-soft)' : 'var(--color-positive-soft)',
              borderColor: hasShortfall ? 'var(--color-negative-border)' : 'var(--color-positive-border)',
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {hasShortfall ? (
                <ShieldAlert className="w-4 h-4 shrink-0" style={{ color: 'var(--color-negative)' }} aria-hidden="true" />
              ) : (
                <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--color-positive)' }} aria-hidden="true" />
              )}
              <div className="min-w-0">
                <div
                  className="text-xs font-semibold truncate"
                  style={{ color: hasShortfall ? 'var(--color-negative)' : 'var(--color-positive)' }}
                >
                  {hasShortfall
                    ? `Funding Shortfall · ${fundingReport.shortfallAccountCount} account${fundingReport.shortfallAccountCount === 1 ? '' : 's'}`
                    : 'All linked accounts funded'}
                </div>
                <div className="text-[11px] text-[var(--color-text-secondary)] truncate">
                  {hasShortfall
                    ? 'Inspect combined obligations'
                    : fundingReport.unassignedObligations.length > 0
                    ? `${fundingReport.unassignedObligations.length} unassigned obligation${fundingReport.unassignedObligations.length === 1 ? '' : 's'}`
                    : 'Actual balances cover pending obligations'}
                </div>
              </div>
            </div>
            <span
              className="font-heading text-sm font-semibold af-tabular-num shrink-0"
              style={{ color: hasShortfall ? 'var(--color-negative)' : 'var(--color-positive)' }}
            >
              {hasShortfall ? formatRupee(fundingReport.totalShortfall) : 'Covered'}
            </span>
          </button>
        </div>
      </div>

      {/* Controls Bar: 4 Display Modes + Period Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 min-w-0">
        {/* 4 Flagship Display Modes */}
        <div
          role="tablist"
          aria-label="Financial Horizon display modes"
          className="flex items-center gap-1 p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] overflow-x-auto max-w-full min-w-0"
        >
          {DISPLAY_MODES.map((m) => {
            const active = displayMode === m.key;
            return (
              <button
                key={m.key}
                type="button"
                role="tab"
                id={`horizon-mode-${m.key}`}
                aria-label={m.ariaLabel}
                aria-selected={active}
                onClick={() => onDisplayModeChange(m.key)}
                className={cn(
                  'min-h-[36px] px-2.5 sm:px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                  active
                    ? 'bg-[var(--color-accent-primary)] text-[var(--color-text-inverse)]'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                )}
              >
                {m.icon}
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* Period Switcher + Month Stepping */}
        <div className="flex flex-wrap xl:flex-nowrap items-center gap-2 min-w-0 shrink-0">
          <div className="flex items-center gap-0.5 p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] overflow-x-auto max-w-full min-w-0">
            {(
              [
                ['current_month', 'This Month'],
                ['next_month', 'Next Month'],
                ['next_30_days', '30 Days'],
                ['custom', 'Custom'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                id={`horizon-period-${key}`}
                onClick={() => onPeriodPresetChange(key)}
                className={cn(
                  'min-h-[32px] px-2 sm:px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                  periodPreset === key
                    ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] shadow-sm'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {(periodPreset === 'current_month' || periodPreset === 'next_month' || displayMode === 'calendar') && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                id="horizon-prev-month-btn"
                onClick={onPrevMonth}
                aria-label="Previous month"
                className="af-btn-secondary w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                id="horizon-today-btn"
                onClick={onJumpToday}
                className="af-btn-secondary min-h-[32px] sm:min-h-[36px] px-2.5 sm:px-3 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap"
              >
                Today
              </button>
              <button
                type="button"
                id="horizon-next-month-btn"
                onClick={onNextMonth}
                aria-label="Next month"
                className="af-btn-secondary w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {periodPreset === 'custom' && (
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[var(--color-divider)]">
          <label className="text-xs text-[var(--color-text-muted)]" htmlFor="horizon-custom-start">
            From
          </label>
          <input
            id="horizon-custom-start"
            type="date"
            value={customStartDate}
            onChange={(e) => onCustomStartChange(e.target.value)}
            className="min-h-[38px] px-3 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)] af-tabular-num focus:outline-none focus:border-[var(--color-accent-primary)]"
          />
          <label className="text-xs text-[var(--color-text-muted)]" htmlFor="horizon-custom-end">
            to
          </label>
          <input
            id="horizon-custom-end"
            type="date"
            value={customEndDate}
            onChange={(e) => onCustomEndChange(e.target.value)}
            className="min-h-[38px] px-3 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)] af-tabular-num focus:outline-none focus:border-[var(--color-accent-primary)]"
          />
        </div>
      )}
    </section>
  );
};
