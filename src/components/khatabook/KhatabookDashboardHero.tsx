import React from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Columns2,
  History,
  List,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { FinancialCard } from '../ui/FinancialCard';
import { SelectField } from '../ui/SelectionSheet';
import { KhatabookSummary } from '../../types';
import { formatRupee } from '../../utils/formatters';
import type { KhatabookDisplayMode } from '../../utils/khatabookStudio';
import { cn } from '../../utils/cn';

export type KhatabookFilterTab =
  | 'all'
  | 'receivable'
  | 'payable'
  | 'smart_split'
  | 'overdue'
  | 'paid'
  | 'archived';

export type KhatabookSortOption = 'highest_remaining' | 'highest_amount' | 'nearest_due' | 'name';

interface KhatabookDashboardHeroProps {
  summary: KhatabookSummary;
  displayMode: KhatabookDisplayMode;
  onDisplayModeChange: (mode: KhatabookDisplayMode) => void;
  activeFilter: KhatabookFilterTab;
  onFilterChange: (tab: KhatabookFilterTab) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  sortOption: KhatabookSortOption;
  onSortChange: (sort: KhatabookSortOption) => void;
  smartSplitCount: number;
  onAddEntry: () => void;
  onResetFilters: () => void;
}

const DISPLAY_MODES: Array<{ key: KhatabookDisplayMode; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'dossiers', label: 'Dossiers', icon: Users },
  { key: 'ledger', label: 'Ledger', icon: List },
  { key: 'timeline', label: 'Timeline', icon: History },
  { key: 'grouped', label: 'Grouped', icon: Columns2 },
];

export const KhatabookDashboardHero: React.FC<KhatabookDashboardHeroProps> = ({
  summary,
  displayMode,
  onDisplayModeChange,
  activeFilter,
  onFilterChange,
  searchQuery,
  onSearchChange,
  sortOption,
  onSortChange,
  smartSplitCount,
  onAddEntry,
  onResetFilters,
}) => {
  const isNetPositive = summary.netPosition >= 0;
  const totalExposure = summary.totalReceivables + summary.totalPayables;
  const recSharePct = totalExposure > 0 ? (summary.totalReceivables / totalExposure) * 100 : 0;
  const paySharePct = totalExposure > 0 ? (summary.totalPayables / totalExposure) * 100 : 0;
  const activeFilterCount = (activeFilter !== 'all' ? 1 : 0) + (searchQuery.trim() ? 1 : 0);

  return (
    <div className="space-y-5" data-ui-v2="true">
      {/* 1. Signature Editorial Relationship Hero */}
      <FinancialCard variant="gradient" padding="p-5 sm:p-7" className="relative overflow-hidden">
        <div className="space-y-6">
          {/* Header Row */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="af-editorial-eyebrow text-[var(--color-accent-primary)]">
                Personal Relationship Ledger · {summary.personCount}{' '}
                {summary.personCount === 1 ? 'Person' : 'People'}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-[var(--color-text-primary)] leading-tight">
                Dues &amp; Receivables
              </h2>
              <p className="text-xs sm:text-[13px] text-[var(--color-text-muted)] max-w-xl leading-relaxed">
                Track money lent, borrowed obligations, and shared bill reimbursements separately from liquid cash.
              </p>
            </div>

            <button
              type="button"
              id="khatabook-add-entry-btn"
              onClick={onAddEntry}
              className="af-btn-primary min-h-[44px] px-5 rounded-xl font-semibold text-xs inline-flex items-center justify-center gap-2 cursor-pointer self-start whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Record</span>
            </button>
          </div>

          {/* Asymmetric Balance Composition */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-4 border-t border-[var(--color-divider)] items-end">
            {/* Dominant Focal Anchor: Net Relationship Balance */}
            <div className="lg:col-span-5 space-y-1.5 min-w-0">
              <span className="text-[11px] font-medium text-[var(--color-text-muted)] block">
                Net Relationship Balance
              </span>
              <div
                className="font-display text-4xl sm:text-5xl font-medium tracking-tight af-tabular-num leading-none"
                style={{
                  color:
                    summary.netPosition === 0
                      ? 'var(--color-text-primary)'
                      : isNetPositive
                      ? 'var(--color-positive)'
                      : 'var(--color-warning)',
                }}
              >
                {summary.netPosition > 0 ? '+' : ''}
                {formatRupee(summary.netPosition)}
              </div>
              <p className="text-[11px] text-[var(--color-text-dim)] leading-relaxed pt-1">
                {summary.netPosition === 0
                  ? 'All active obligations currently balance out.'
                  : isNetPositive
                  ? 'Net recoverable asset position across open entries.'
                  : 'Net payable liability position across open entries.'}
                {' '}Distinct from bank cash and total net worth.
              </p>
            </div>

            {/* Right: To Receive vs To Pay Columns + Settlement Readout */}
            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-4 lg:pl-6 lg:border-l border-[var(--color-divider)] min-w-0">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--color-text-muted)]">
                  <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--color-positive)' }} />
                  <span>To Receive</span>
                </div>
                <div
                  className="font-heading text-xl sm:text-2xl font-semibold af-tabular-num tracking-tight"
                  style={{ color: 'var(--color-positive)' }}
                >
                  {formatRupee(summary.totalReceivables)}
                </div>
                <div className="text-[11px] text-[var(--color-text-dim)] af-tabular-num">
                  {summary.activeReceivablesCount} open · {formatRupee(summary.totalSettledReceivables)} recovered
                </div>
              </div>

              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--color-text-muted)]">
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--color-negative)' }} />
                  <span>To Pay</span>
                </div>
                <div
                  className="font-heading text-xl sm:text-2xl font-semibold af-tabular-num tracking-tight"
                  style={{ color: 'var(--color-negative)' }}
                >
                  {formatRupee(summary.totalPayables)}
                </div>
                <div className="text-[11px] text-[var(--color-text-dim)] af-tabular-num">
                  {summary.activePayablesCount} open · {formatRupee(summary.totalSettledPayables)} repaid
                </div>
              </div>

              <div className="col-span-2 sm:col-span-1 space-y-1 min-w-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[var(--color-divider)]">
                <div className="text-[11px] font-medium text-[var(--color-text-muted)]">
                  Settled History
                </div>
                <div className="font-heading text-xl sm:text-2xl font-semibold af-tabular-num tracking-tight text-[var(--color-text-primary)]">
                  {formatRupee(summary.totalSettledReceivables + summary.totalSettledPayables)}
                </div>
                <div className="text-[11px] text-[var(--color-text-dim)] af-tabular-num">
                  {summary.settledCount} closed · excluded from net worth
                </div>
              </div>
            </div>
          </div>

          {/* Proportional Relationship Balance Band */}
          {totalExposure > 0 && (
            <div className="space-y-2">
              <div className="h-2 w-full rounded-full overflow-hidden flex bg-[var(--color-bg-subtle)]">
                {recSharePct > 0 && (
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${recSharePct}%`,
                      backgroundColor: 'var(--color-positive)',
                    }}
                    title={`Receivables: ${recSharePct.toFixed(1)}%`}
                  />
                )}
                {paySharePct > 0 && (
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${paySharePct}%`,
                      backgroundColor: 'var(--color-negative)',
                    }}
                    title={`Payables: ${paySharePct.toFixed(1)}%`}
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                <span>Receivable share {recSharePct.toFixed(0)}%</span>
                <span className="inline-flex items-center gap-1.5 text-[var(--color-text-dim)]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0" />
                  <span>Receivables are recoverable assets, not immediately spendable cash</span>
                </span>
                <span>Payable share {paySharePct.toFixed(0)}%</span>
              </div>
            </div>
          )}

          {/* Real Due-Date Alerts (only when actual dueDate entries exist) */}
          {(summary.overdueCount > 0 || summary.dueSoonCount > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {summary.overdueCount > 0 && (
                <button
                  type="button"
                  onClick={() => onFilterChange('overdue')}
                  className="w-full text-left px-4 py-3 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--color-negative-soft)',
                    borderColor: 'var(--color-negative-border)',
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: 'var(--color-negative)' }} />
                    <div className="min-w-0">
                      <span className="text-xs font-semibold block" style={{ color: 'var(--color-negative)' }}>
                        {summary.overdueCount} {summary.overdueCount === 1 ? 'Entry' : 'Entries'} Overdue
                      </span>
                      <span className="text-[11px] text-[var(--color-text-secondary)] af-tabular-num">
                        {summary.overdueReceivablesAmount > 0 && `Receive ${formatRupee(summary.overdueReceivablesAmount)}`}
                        {summary.overdueReceivablesAmount > 0 && summary.overduePayablesAmount > 0 && ' · '}
                        {summary.overduePayablesAmount > 0 && `Pay ${formatRupee(summary.overduePayablesAmount)}`}
                      </span>
                    </div>
                  </div>
                  <span className="font-heading font-semibold text-xs af-tabular-num shrink-0" style={{ color: 'var(--color-negative)' }}>
                    {formatRupee(summary.overdueAmount)}
                  </span>
                </button>
              )}

              {summary.dueSoonCount > 0 && (
                <div
                  className="px-4 py-3 rounded-xl border flex items-center justify-between gap-3"
                  style={{
                    backgroundColor: 'var(--color-warning-soft)',
                    borderColor: 'var(--color-warning-border)',
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Clock className="w-4 h-4 shrink-0" style={{ color: 'var(--color-warning)' }} />
                    <div className="min-w-0">
                      <span className="text-xs font-semibold block" style={{ color: 'var(--color-warning)' }}>
                        {summary.dueSoonCount} {summary.dueSoonCount === 1 ? 'Entry' : 'Entries'} Due Soon
                      </span>
                      <span className="text-[11px] text-[var(--color-text-secondary)]">
                        Scheduled within the next 7 days
                      </span>
                    </div>
                  </div>
                  <span className="font-heading font-semibold text-xs af-tabular-num shrink-0" style={{ color: 'var(--color-warning)' }}>
                    {formatRupee(summary.dueSoonAmount)}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </FinancialCard>

      {/* 2. Display Modes, Search, Sort & Contextual Filters */}
      <div className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* 4 Display Mode Tabs */}
          <div
            role="tablist"
            aria-label="Relationship display modes"
            className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] self-start"
          >
            {DISPLAY_MODES.map((m) => {
              const Icon = m.icon;
              const active = displayMode === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  id={`khatabook-mode-${m.key}`}
                  onClick={() => onDisplayModeChange(m.key)}
                  className={cn(
                    'min-h-[38px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap',
                    active
                      ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] border border-[var(--color-border-default)]'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-transparent'
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          {/* Search & Sort */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 lg:max-w-lg">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[var(--color-text-dim)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                id="khatabook-search-input"
                placeholder="Search person, notes, or phone..."
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                className="w-full min-h-[44px] pl-9 pr-9 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-base sm:text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="sm:w-52 shrink-0">
              <SelectField
                value={sortOption}
                onChange={(val) => onSortChange(val as KhatabookSortOption)}
                options={[
                  { value: 'highest_remaining', label: 'Highest Remaining' },
                  { value: 'highest_amount', label: 'Highest Original' },
                  { value: 'nearest_due', label: 'Nearest Due Date' },
                  { value: 'name', label: 'Name (A–Z)' },
                ]}
                triggerClassName="min-h-[44px] px-3 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs"
              />
            </div>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {(
            [
              { id: 'khatabook-filter-all', key: 'all' as const, label: 'All Active' },
              { id: 'khatabook-filter-receivable', key: 'receivable' as const, label: `Receivable (${summary.activeReceivablesCount})` },
              { id: 'khatabook-filter-payable', key: 'payable' as const, label: `Payable (${summary.activePayablesCount})` },
              { id: 'khatabook-filter-smart-split', key: 'smart_split' as const, label: `Shared Splits (${smartSplitCount})` },
              { id: 'khatabook-filter-overdue', key: 'overdue' as const, label: summary.overdueCount > 0 ? `Overdue (${summary.overdueCount})` : 'Overdue' },
              { id: 'khatabook-filter-paid', key: 'paid' as const, label: `Settled (${summary.settledCount})` },
              { id: 'khatabook-filter-archived', key: 'archived' as const, label: 'Archived' },
            ] as const
          ).map((tab) => {
            const active = activeFilter === tab.key;
            const isOverdueAlert = tab.key === 'overdue' && summary.overdueCount > 0 && !active;
            return (
              <button
                key={tab.key}
                type="button"
                id={tab.id}
                onClick={() => onFilterChange(tab.key)}
                className={cn(
                  'min-h-[36px] px-3 rounded-lg font-semibold whitespace-nowrap transition-colors cursor-pointer border',
                  active
                    ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)] text-[var(--color-accent-primary)]'
                    : isOverdueAlert
                    ? 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)] text-[var(--color-negative)]'
                    : 'bg-transparent border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)]'
                )}
              >
                {tab.label}
              </button>
            );
          })}

          {activeFilterCount > 0 && (
            <button
              type="button"
              id="khatabook-reset-filters-btn"
              onClick={onResetFilters}
              className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
