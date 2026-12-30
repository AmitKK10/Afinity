import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CreditCard as CreditCardIcon,
  Download,
  FileSpreadsheet,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Tags,
  TrendingUp,
} from 'lucide-react';
import { formatRupee } from '../../utils/formatters';
import {
  MONTH_NAMES,
  type CashflowDateRange,
  type CashflowOverviewStats,
  type CashflowPeriodPreset,
} from '../../utils/cashflowDisplayPrefs';
import { cn } from '../../utils/cn';

interface CashflowHeroProps {
  overview: CashflowOverviewStats;
  periodPreset: CashflowPeriodPreset;
  selectedDate: Date;
  availableYears: number[];
  dateRange: CashflowDateRange;
  customStartDate: string;
  customEndDate: string;
  defaultRecordingMode: 'TRACKING_ONLY' | 'LINKED_ACCOUNTING';
  mmImportedCount: number;
  hasActiveTransactions: boolean;
  activeFilterCount?: number;
  hasSearchQuery?: boolean;
  isDetailsExpanded?: boolean;
  onToggleDetails?: () => void;
  onFocusSearch?: () => void;
  onOpenFilters?: () => void;
  onPeriodPresetChange: (preset: CashflowPeriodPreset) => void;
  onSelectMonthYear: (year: number, monthIndex: number) => void;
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
  { id: 'this_week', label: 'Week' },
  { id: 'this_month', label: 'Month' },
  { id: 'prev_month', label: 'Prev' },
  { id: 'custom', label: 'Custom' },
  { id: 'all_time', label: 'All Time' },
];

export const CashflowHero: React.FC<CashflowHeroProps> = ({
  overview,
  periodPreset,
  selectedDate,
  availableYears,
  dateRange,
  customStartDate,
  customEndDate,
  defaultRecordingMode,
  mmImportedCount,
  hasActiveTransactions,
  activeFilterCount = 0,
  hasSearchQuery = false,
  isDetailsExpanded = false,
  onToggleDetails,
  onFocusSearch,
  onOpenFilters,
  onPeriodPresetChange,
  onSelectMonthYear,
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
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(() => selectedDate.getFullYear());
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPickerYear(selectedDate.getFullYear());
  }, [selectedDate]);

  useEffect(() => {
    if (!isPickerOpen) return;
    const onOutsideClick = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setIsPickerOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsPickerOpen(false);
    };
    document.addEventListener('mousedown', onOutsideClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onOutsideClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isPickerOpen]);

  const totalVolume = Math.max(overview.incomeTotal + overview.expenseTotal, 1);
  const incomeShare =
    overview.incomeTotal > 0 ? Math.round((overview.incomeTotal / totalVolume) * 100) : 0;
  const expenseShare =
    overview.expenseTotal > 0 ? Math.round((overview.expenseTotal / totalVolume) * 100) : 0;

  const netColor =
    overview.netCashflow > 0
      ? 'var(--color-positive)'
      : overview.netCashflow < 0
      ? 'var(--color-negative)'
      : 'var(--color-text-primary)';

  const selectedYear = selectedDate.getFullYear();
  const selectedMonth = selectedDate.getMonth();

  return (
    <section
      className="af-hero rounded-2xl p-3 sm:p-4 space-y-2.5 min-w-0"
      data-ui-v2="true"
      aria-label="Cashflow command summary"
    >
      {/* Row 1: Compact Month/Year Stepper + Quick Search + Filter (single row even on 390px) */}
      <div className="flex items-center justify-between gap-1.5 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="relative min-w-0" ref={pickerRef}>
            <div className="inline-flex items-center p-0.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] max-w-full">
              <button
                type="button"
                id="cashflow-prev-month-btn"
                onClick={onPrevMonth}
                aria-label="Previous Month"
                title="Previous Month"
                className="min-w-[30px] min-h-[32px] rounded-lg flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] transition-colors cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                id="cashflow-month-year-picker-btn"
                aria-expanded={isPickerOpen}
                aria-haspopup="dialog"
                onClick={() => setIsPickerOpen((v) => !v)}
                className="px-1.5 sm:px-2.5 min-h-[32px] text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap font-heading hover:text-[var(--color-accent-primary)] transition-colors min-w-0"
                title="Jump to any month and year"
              >
                <Calendar className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0 hidden sm:inline" />
                <span className="truncate max-w-[125px] sm:max-w-none">{dateRange.label}</span>
                <ChevronDown
                  className={cn(
                    'w-3.5 h-3.5 text-[var(--color-text-dim)] transition-transform',
                    isPickerOpen && 'rotate-180'
                  )}
                />
              </button>
              <button
                type="button"
                id="cashflow-next-month-btn"
                onClick={onNextMonth}
                aria-label="Next Month"
                title="Next Month"
                className="min-w-[30px] min-h-[32px] rounded-lg flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] transition-colors cursor-pointer shrink-0"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Direct Month & Year Picker Popover */}
            {isPickerOpen && (
              <div
                role="dialog"
                aria-label="Choose month and year"
                className="absolute left-0 top-full mt-2 z-40 w-[280px] sm:w-[300px] rounded-2xl border border-[var(--color-border-strong)] bg-[var(--color-bg-elevated)] shadow-xl p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                    Jump to Month
                  </span>
                  <div className="inline-flex items-center gap-1">
                    <select
                      aria-label="Select year"
                      id="cashflow-picker-year-select"
                      value={pickerYear}
                      onChange={(e) => setPickerYear(Number(e.target.value))}
                      className="min-h-[30px] px-2 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs font-semibold text-[var(--color-text-primary)] af-tabular-num cursor-pointer"
                    >
                      {Array.from(new Set([...availableYears, pickerYear]))
                        .sort((a, b) => b - a)
                        .map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {MONTH_NAMES.map((mName, idx) => {
                    const isSelected =
                      periodPreset === 'this_month' &&
                      pickerYear === selectedYear &&
                      idx === selectedMonth;
                    return (
                      <button
                        key={mName}
                        type="button"
                        onClick={() => {
                          onSelectMonthYear(pickerYear, idx);
                          setIsPickerOpen(false);
                        }}
                        className={cn(
                          'min-h-[34px] rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                          isSelected
                            ? ''
                            : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)]'
                        )}
                        style={
                          isSelected
                            ? {
                                backgroundColor: 'var(--color-accent-primary)',
                                color: 'var(--color-accent-contrast)',
                              }
                            : undefined
                        }
                      >
                        {mName.slice(0, 3)}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--color-divider)]">
                  <button
                    type="button"
                    onClick={() => {
                      onResetCurrentMonth();
                      setIsPickerOpen(false);
                    }}
                    className="text-xs font-semibold text-[var(--color-accent-primary)] hover:underline cursor-pointer"
                  >
                    Current Month
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onPeriodPresetChange('all_time');
                      setIsPickerOpen(false);
                    }}
                    className="text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
                  >
                    All Time
                  </button>
                </div>
              </div>
            )}
          </div>

          <span className="text-[11px] font-medium text-[var(--color-text-muted)] af-tabular-num hidden sm:inline">
            {overview.totalCount.toLocaleString('en-IN')} record{overview.totalCount === 1 ? '' : 's'}
            {dateRange.isIncompleteCurrentMonth ? ' · MTD' : ''}
          </span>
        </div>

        {/* Immediate Search, Filter, & Overview Expand Controls */}
        <div className="flex items-center gap-1 shrink-0">
          {onFocusSearch && (
            <button
              type="button"
              id="cashflow-header-search-btn"
              onClick={onFocusSearch}
              aria-label="Search transactions"
              className={cn(
                'af-btn-secondary min-h-[34px] min-w-[34px] px-2 sm:px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap',
                hasSearchQuery && 'border-[var(--color-accent-primary)] text-[var(--color-accent-primary)]'
              )}
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Search</span>
            </button>
          )}
          {onOpenFilters && (
            <button
              type="button"
              id="cashflow-header-filters-btn"
              onClick={onOpenFilters}
              aria-label="Open transaction filters"
              className="af-btn-secondary min-h-[34px] min-w-[34px] px-2 sm:px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Filters</span>
              {activeFilterCount > 0 && (
                <span
                  className="min-w-[16px] h-[16px] px-1 rounded-full text-[10px] font-bold inline-flex items-center justify-center af-tabular-num"
                  style={{
                    backgroundColor: 'var(--color-accent-primary)',
                    color: 'var(--color-accent-contrast)',
                  }}
                >
                  {activeFilterCount}
                </span>
              )}
            </button>
          )}
          {onToggleDetails && (
            <button
              type="button"
              id="cashflow-toggle-overview-btn"
              aria-expanded={isDetailsExpanded}
              onClick={onToggleDetails}
              className="af-btn-secondary min-h-[34px] min-w-[34px] px-2 sm:px-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
              title={isDetailsExpanded ? 'Collapse detailed monthly overview' : 'Expand detailed monthly overview'}
            >
              <span className="hidden sm:inline">{isDetailsExpanded ? 'Hide Overview' : 'Overview'}</span>
              {isDetailsExpanded ? (
                <ChevronUp className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Row 2: Compact Period Figures Strip (Always Scannable Above the Fold) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1.5 pt-2 border-t border-[var(--color-divider)] min-w-0">
        <div className="min-w-0">
          <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--color-text-muted)] block leading-tight">
            Net Cashflow
          </span>
          <div
            className="font-heading text-base sm:text-xl font-semibold tracking-tight af-tabular-num leading-snug truncate"
            style={{ color: netColor }}
            id="cashflow-hero-net-value"
          >
            {formatRupee(overview.netCashflow, { showSign: true })}
          </div>
        </div>

        <div className="min-w-0">
          <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--color-text-muted)] block leading-tight">
            Income
          </span>
          <div
            className="font-heading text-base sm:text-lg font-semibold af-tabular-num leading-snug truncate"
            style={{ color: 'var(--color-positive)' }}
          >
            {formatRupee(overview.incomeTotal)}
          </div>
        </div>

        <div className="min-w-0">
          <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--color-text-muted)] block leading-tight">
            Expenses
          </span>
          <div
            className="font-heading text-base sm:text-lg font-semibold af-tabular-num leading-snug truncate"
            style={{ color: 'var(--color-negative)' }}
          >
            {formatRupee(overview.expenseTotal)}
          </div>
        </div>

        <div className="min-w-0">
          <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--color-text-muted)] block leading-tight">
            Net Spend
          </span>
          <div className="font-heading text-base sm:text-lg font-semibold text-[var(--color-text-primary)] af-tabular-num leading-snug truncate">
            {formatRupee(overview.netSpending)}
          </div>
        </div>
      </div>

      {/* Row 3: Quick Add Transaction Bar + Accounting Mode Indicator (single horizontal scroll strip on mobile) */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--color-divider)] overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 flex-nowrap shrink-0">
          <button
            type="button"
            id="cashflow-add-income-btn"
            onClick={onAddIncome}
            className="min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-90 whitespace-nowrap"
            style={{
              backgroundColor: 'var(--color-accent-primary)',
              color: 'var(--color-accent-contrast)',
            }}
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.25]" />
            <span>Income</span>
          </button>
          <button
            type="button"
            id="cashflow-add-expense-btn"
            onClick={onAddExpense}
            className="af-btn-secondary min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Minus className="w-3.5 h-3.5 stroke-[2.25]" style={{ color: 'var(--color-negative)' }} />
            <span>Expense</span>
          </button>
          <button
            type="button"
            id="cashflow-transfer-btn"
            onClick={onTransfer}
            className="af-btn-secondary min-h-[38px] px-2.5 sm:px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Transfer</span>
          </button>
          <button
            type="button"
            id="cashflow-pay-card-btn"
            onClick={onPayCard}
            className="af-btn-secondary min-h-[38px] px-2.5 sm:px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <CreditCardIcon className="w-3.5 h-3.5" />
            <span>Card Pay</span>
          </button>
          <button
            type="button"
            id="cashflow-record-investment-btn"
            onClick={onRecordInvestment}
            className="af-btn-secondary min-h-[38px] px-2.5 sm:px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Invest</span>
          </button>
        </div>

        <button
          type="button"
          id="cashflow-recording-mode-btn"
          onClick={() =>
            onToggleRecordingMode(
              defaultRecordingMode === 'TRACKING_ONLY' ? 'LINKED_ACCOUNTING' : 'TRACKING_ONLY'
            )
          }
          title="Applies only to newly created manual entries. Existing and imported historical records are never modified."
          className="min-h-[34px] px-2.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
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
            {defaultRecordingMode === 'TRACKING_ONLY' ? 'Tracking Only' : 'Linked Mode'}
          </span>
        </button>
      </div>

      {/* Row 4: Quick Period Presets + Utilities (single scrollable line on mobile) */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--color-divider)] min-w-0 overflow-x-auto no-scrollbar">
        <div
          className="flex items-center gap-1 flex-nowrap shrink-0"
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
                  'min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap border',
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

        {/* Custom Date Inputs (Only when Custom preset active) */}
        {periodPreset === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
            <label className="inline-flex items-center gap-1.5 text-[var(--color-text-muted)]">
              <span className="font-medium">From</span>
              <input
                type="date"
                aria-label="Custom start date"
                value={customStartDate}
                onChange={(e) => onCustomStartChange(e.target.value)}
                className="min-h-[32px] px-2 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[11px] text-[var(--color-text-primary)] af-tabular-num"
              />
            </label>
            <label className="inline-flex items-center gap-1.5 text-[var(--color-text-muted)]">
              <span className="font-medium">To</span>
              <input
                type="date"
                aria-label="Custom end date"
                value={customEndDate}
                onChange={(e) => onCustomEndChange(e.target.value)}
                className="min-h-[32px] px-2 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[11px] text-[var(--color-text-primary)] af-tabular-num"
              />
            </label>
          </div>
        )}

        {/* Secondary Utilities (Compact Right Strip) */}
        {periodPreset !== 'custom' && (
          <div className="flex items-center gap-1 flex-nowrap shrink-0 pl-1 border-l border-[var(--color-divider)]">
            <button
              type="button"
              id="cashflow-mm-import-btn"
              onClick={onOpenImport}
              className="min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              <span>Import</span>
            </button>
            <button
              type="button"
              id="cashflow-mm-recon-btn"
              onClick={onOpenReconciliation}
              title={
                mmImportedCount > 0
                  ? `${mmImportedCount.toLocaleString('en-IN')} stored Money Manager transactions in your local vault. Open Reconciliation to compare against your original backup file.`
                  : 'Reconcile Money Manager imports against original backup files.'
              }
              className="min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--color-positive)' }} />
              <span>Reconcile{mmImportedCount > 0 ? ` (${mmImportedCount.toLocaleString('en-IN')})` : ''}</span>
            </button>
            <button
              type="button"
              id="cashflow-categories-btn"
              onClick={onOpenCategories}
              className="min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Tags className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              <span>Categories</span>
            </button>
            <button
              type="button"
              id="cashflow-export-csv-btn"
              disabled={!hasActiveTransactions}
              onClick={onExportCsv}
              className="min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          </div>
        )}
      </div>

      {/* Collapsible Proportion Bar & Detailed Context (When Expanded) */}
      {isDetailsExpanded && (
        <div className="pt-3 border-t border-[var(--color-divider)] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--color-text-muted)] af-tabular-num">
            <span>
              Inflow {incomeShare}% · Outflow {expenseShare}%
            </span>
            <span>
              Transfers: {formatRupee(overview.transferTotal)} · Card Bills: {formatRupee(overview.cardPaymentTotal)} · Invested: {formatRupee(overview.investmentTotal)}
            </span>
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
                style={{ width: `${incomeShare}%`, backgroundColor: 'var(--color-positive)' }}
              />
            )}
            {overview.expenseTotal > 0 && (
              <div
                className="h-full transition-all duration-300"
                style={{ width: `${expenseShare}%`, backgroundColor: 'var(--color-negative)' }}
              />
            )}
          </div>
          <p className="text-[11px] text-[var(--color-text-dim)]">
            Net cashflow measures recorded income minus expenses for this period — not your bank balance. Transfers, card repayments, and investments are excluded.
          </p>
        </div>
      )}
    </section>
  );
};
