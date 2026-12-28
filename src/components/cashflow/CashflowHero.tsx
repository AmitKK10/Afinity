import React from 'react';
import {
  ArrowLeftRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  CreditCard as CreditCardIcon,
  Download,
  FileSpreadsheet,
  Minus,
  Plus,
  ShieldCheck,
  Tags,
  TrendingUp,
} from 'lucide-react';
import { formatRupee } from '../../utils/formatters';
import type {
  CashflowDateRange,
  CashflowOverviewStats,
  CashflowPeriodPreset,
} from '../../utils/cashflowDisplayPrefs';
import { cn } from '../../utils/cn';

interface CashflowHeroProps {
  overview: CashflowOverviewStats;
  periodPreset: CashflowPeriodPreset;
  dateRange: CashflowDateRange;
  customStartDate: string;
  customEndDate: string;
  defaultRecordingMode: 'TRACKING_ONLY' | 'LINKED_ACCOUNTING';
  mmImportedCount: number;
  hasActiveTransactions: boolean;
  onPeriodPresetChange: (preset: CashflowPeriodPreset) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onResetCurrentMonth: () => void;
  onCustomStartChange: (value: string) => void;
  onCustomEndChange: (value: string) => void;
  onToggleRecordingMode: (nextMode: 'TRACKING_ONLY' | 'LINKED_ACCOUNTING') => void;
  onAddIncome: () => void;
  onAddExpense: () => void;
  onTransfer: () => void;
  onPayCard: () => void;
  onRecordInvestment: () => void;
  onOpenImport: () => void;
  onOpenReconciliation: () => void;
  onExportCsv: () => void;
  onOpenCategories: () => void;
}

const PERIOD_PRESETS: Array<{ id: CashflowPeriodPreset; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'this_week', label: 'This Week' },
  { id: 'this_month', label: 'Month' },
  { id: 'prev_month', label: 'Prev Month' },
  { id: 'custom', label: 'Custom' },
  { id: 'all_time', label: 'All Time' },
];

export const CashflowHero: React.FC<CashflowHeroProps> = ({
  overview,
  periodPreset,
  dateRange,
  customStartDate,
  customEndDate,
  defaultRecordingMode,
  mmImportedCount,
  hasActiveTransactions,
  onPeriodPresetChange,
  onPrevMonth,
  onNextMonth,
  onResetCurrentMonth,
  onCustomStartChange,
  onCustomEndChange,
  onToggleRecordingMode,
  onAddIncome,
  onAddExpense,
  onTransfer,
  onPayCard,
  onRecordInvestment,
  onOpenImport,
  onOpenReconciliation,
  onExportCsv,
  onOpenCategories,
}) => {
  const totalVolume = Math.max(overview.incomeTotal + overview.expenseTotal, 1);
  const incomeShare = overview.incomeTotal > 0 ? Math.round((overview.incomeTotal / totalVolume) * 100) : 0;
  const expenseShare = overview.expenseTotal > 0 ? Math.round((overview.expenseTotal / totalVolume) * 100) : 0;

  const netColor =
    overview.netCashflow > 0
      ? 'var(--color-positive)'
      : overview.netCashflow < 0
      ? 'var(--color-negative)'
      : 'var(--color-text-primary)';

  return (
    <section
      className="af-hero rounded-2xl p-5 sm:p-6 lg:p-7 space-y-5 min-w-0 overflow-hidden"
      data-ui-v2="true"
      aria-label="Cashflow command summary"
    >
      {/* Top Editorial Bar */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 min-w-0">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="af-editorial-eyebrow text-[var(--color-accent-primary)] inline-flex items-center gap-1.5">
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Private Ledger</span>
            </span>
            <span className="text-[var(--color-border-strong)]" aria-hidden="true">·</span>
            <span className="text-[11px] font-medium text-[var(--color-text-muted)] af-tabular-num">
              {dateRange.label}
              {dateRange.isIncompleteCurrentMonth ? ' (Month to date)' : ''}
            </span>
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--color-text-primary)]">
            Cashflow &amp; Transactions
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-muted)] max-w-2xl leading-relaxed">
            Net cashflow measures recorded income minus expenses for this period — it is not your bank balance.
          </p>
        </div>

        {/* Accounting Mode & Utility Strip */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            id="cashflow-recording-mode-btn"
            onClick={() =>
              onToggleRecordingMode(
                defaultRecordingMode === 'TRACKING_ONLY' ? 'LINKED_ACCOUNTING' : 'TRACKING_ONLY'
              )
            }
            title="Applies only to newly created manual entries. Existing and imported historical records are never modified."
            className="min-h-[40px] px-3 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
            style={{
              backgroundColor:
                defaultRecordingMode === 'TRACKING_ONLY'
                  ? 'var(--color-warning-soft)'
                  : 'var(--color-positive-soft)',
              borderColor:
                defaultRecordingMode === 'TRACKING_ONLY'
                  ? 'var(--color-warning-border)'
                  : 'var(--color-positive-border)',
              color:
                defaultRecordingMode === 'TRACKING_ONLY'
                  ? 'var(--color-warning)'
                  : 'var(--color-positive)',
            }}
          >
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{
                backgroundColor:
                  defaultRecordingMode === 'TRACKING_ONLY'
                    ? 'var(--color-warning)'
                    : 'var(--color-positive)',
              }}
              aria-hidden="true"
            />
            <span>
              New Entries: {defaultRecordingMode === 'TRACKING_ONLY' ? 'Tracking Only' : 'Linked Accounting'}
            </span>
          </button>

          <button
            type="button"
            id="cashflow-categories-btn"
            onClick={onOpenCategories}
            className="af-btn-secondary min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Tags className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
            <span>Categories</span>
          </button>
        </div>
      </div>

      {/* Primary Hero Figure + Income vs Expense Hairline Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-4 border-t border-[var(--color-divider)] min-w-0">
        {/* Left: Flagship Net Cashflow */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-4 min-w-0">
          <div className="space-y-1">
            <span className="af-editorial-eyebrow text-[var(--color-text-muted)]">
              Net Cashflow
            </span>
            <div
              className="font-heading text-4xl sm:text-5xl font-semibold tracking-tight af-tabular-num leading-none pt-1"
              style={{ color: netColor }}
              id="cashflow-hero-net-value"
            >
              {formatRupee(overview.netCashflow, { showSign: true })}
            </div>
            <p className="text-xs text-[var(--color-text-muted)] pt-1 af-tabular-num">
              {overview.totalCount.toLocaleString('en-IN')} transaction{overview.totalCount === 1 ? '' : 's'} ·{' '}
              Transfers, card settlements &amp; investments excluded
            </p>
          </div>

          {/* Primary Action Trio + Utility Actions */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              id="cashflow-add-income-btn"
              onClick={onAddIncome}
              className="min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-90 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--color-accent-primary)',
                color: 'var(--color-accent-contrast)',
              }}
            >
              <Plus className="w-4 h-4 stroke-[2.25]" />
              <span>Income</span>
            </button>
            <button
              type="button"
              id="cashflow-add-expense-btn"
              onClick={onAddExpense}
              className="af-btn-secondary min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Minus className="w-4 h-4 stroke-[2.25]" style={{ color: 'var(--color-negative)' }} />
              <span>Expense</span>
            </button>
            <button
              type="button"
              id="cashflow-transfer-btn"
              onClick={onTransfer}
              className="af-btn-secondary min-h-[44px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Transfer</span>
            </button>
            <button
              type="button"
              id="cashflow-pay-card-btn"
              onClick={onPayCard}
              className="af-btn-secondary min-h-[44px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <CreditCardIcon className="w-3.5 h-3.5" />
              <span>Pay Card</span>
            </button>
            <button
              type="button"
              id="cashflow-record-investment-btn"
              onClick={onRecordInvestment}
              className="af-btn-secondary min-h-[44px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Invest / SIP</span>
            </button>
          </div>
        </div>

        {/* Right: Asymmetric Income vs Expense Breakdown + Neutral Capital Movements */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-4 lg:pl-6 lg:border-l border-[var(--color-divider)] min-w-0">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 min-w-0">
            <div className="space-y-1 min-w-0">
              <span className="text-[11px] font-medium text-[var(--color-text-muted)] block">
                Income
              </span>
              <div
                className="font-heading text-lg sm:text-xl font-semibold af-tabular-num truncate"
                style={{ color: 'var(--color-positive)' }}
              >
                {formatRupee(overview.incomeTotal)}
              </div>
              <span className="text-[11px] text-[var(--color-text-dim)] af-tabular-num">
                {overview.incomeCount} entr{overview.incomeCount === 1 ? 'y' : 'ies'}
              </span>
            </div>

            <div className="space-y-1 min-w-0">
              <span className="text-[11px] font-medium text-[var(--color-text-muted)] block">
                Gross Expenses
              </span>
              <div
                className="font-heading text-lg sm:text-xl font-semibold af-tabular-num truncate"
                style={{ color: 'var(--color-negative)' }}
              >
                {formatRupee(overview.expenseTotal)}
              </div>
              <span className="text-[11px] text-[var(--color-text-dim)] af-tabular-num">
                {overview.expenseCount} entr{overview.expenseCount === 1 ? 'y' : 'ies'}
              </span>
            </div>

            <div className="space-y-1 min-w-0">
              <span className="text-[11px] font-medium text-[var(--color-text-muted)] block">
                Net Spending
              </span>
              <div className="font-heading text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] af-tabular-num truncate">
                {formatRupee(overview.netSpending)}
              </div>
              <span className="text-[11px] text-[var(--color-text-dim)] af-tabular-num">
                {overview.refundTotal > 0 || overview.cashbackTotal > 0
                  ? `After ${formatRupee(overview.refundTotal + overview.cashbackTotal)} back`
                  : 'No refunds/cashback'}
              </span>
            </div>

            <div className="space-y-1 min-w-0">
              <span className="text-[11px] font-medium text-[var(--color-text-muted)] block">
                Investments / SIP
              </span>
              <div className="font-heading text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] af-tabular-num truncate">
                {formatRupee(overview.investmentTotal)}
              </div>
              <span className="text-[11px] text-[var(--color-text-dim)] af-tabular-num">
                {overview.investmentCount} transfer{overview.investmentCount === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          {/* Hairline Inflow vs Outflow Proportion Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-[var(--color-text-muted)] af-tabular-num">
              <span>Inflow {incomeShare}%</span>
              <span>Outflow {expenseShare}%</span>
            </div>
            <div
              className="h-2 w-full rounded-full overflow-hidden flex"
              style={{ backgroundColor: 'var(--color-bg-subtle)' }}
              role="img"
              aria-label={`Income ${incomeShare} percent, Expenses ${expenseShare} percent`}
            >
              {overview.incomeTotal > 0 && (
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${incomeShare}%`,
                    backgroundColor: 'var(--color-positive)',
                  }}
                />
              )}
              {overview.expenseTotal > 0 && (
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${expenseShare}%`,
                    backgroundColor: 'var(--color-negative)',
                  }}
                />
              )}
            </div>
          </div>

          {/* Secondary Utility Actions: Import, Reconcile, Export CSV */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--color-divider)]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                id="cashflow-mm-import-btn"
                onClick={onOpenImport}
                className="af-btn-secondary min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                <span>Import Money Manager</span>
              </button>
              <button
                type="button"
                id="cashflow-mm-recon-btn"
                onClick={onOpenReconciliation}
                className="af-btn-secondary min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--color-positive)' }} />
                <span>Reconcile{mmImportedCount > 0 ? ` (${mmImportedCount.toLocaleString('en-IN')})` : ''}</span>
              </button>
            </div>
            <button
              type="button"
              id="cashflow-export-csv-btn"
              disabled={!hasActiveTransactions}
              onClick={onExportCsv}
              className="min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Period Selector Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-4 border-t border-[var(--color-divider)] min-w-0">
        <div
          className="flex flex-wrap items-center gap-1.5 min-w-0"
          role="tablist"
          aria-label="Reporting period presets"
        >
          {PERIOD_PRESETS.map((p) => {
            const active = periodPreset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={active}
                id={`cashflow-period-${p.id}-btn`}
                onClick={() => onPeriodPresetChange(p.id)}
                className={cn(
                  'min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border',
                  active
                    ? 'border-[var(--color-accent-primary)]'
                    : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)]'
                )}
                style={
                  active
                    ? {
                        backgroundColor: 'var(--color-accent-primary)',
                        color: 'var(--color-accent-contrast)',
                      }
                    : undefined
                }
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Contextual Month Stepper or Custom Date Range */}
        {periodPreset === 'custom' ? (
          <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
            <label className="inline-flex items-center gap-1.5 text-[var(--color-text-muted)]">
              <span className="font-medium">From</span>
              <input
                type="date"
                aria-label="Custom start date"
                value={customStartDate}
                onChange={(e) => onCustomStartChange(e.target.value)}
                className="min-h-[36px] px-2.5 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-primary)] af-tabular-num"
              />
            </label>
            <label className="inline-flex items-center gap-1.5 text-[var(--color-text-muted)]">
              <span className="font-medium">To</span>
              <input
                type="date"
                aria-label="Custom end date"
                value={customEndDate}
                onChange={(e) => onCustomEndChange(e.target.value)}
                className="min-h-[36px] px-2.5 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-primary)] af-tabular-num"
              />
            </label>
          </div>
        ) : periodPreset === 'this_month' ? (
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] self-start xl:self-auto max-w-full">
            <button
              type="button"
              onClick={onPrevMonth}
              aria-label="Previous Month"
              title="Previous Month"
              className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onResetCurrentMonth}
              className="px-3 min-h-[36px] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap font-heading"
            >
              <Calendar className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              <span>{dateRange.label}</span>
            </button>
            <button
              type="button"
              onClick={onNextMonth}
              aria-label="Next Month"
              title="Next Month"
              className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="text-xs text-[var(--color-text-muted)] inline-flex items-center gap-1.5 af-tabular-num">
            <Calendar className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
            <span>{dateRange.label}</span>
          </div>
        )}
      </div>
    </section>
  );
};
