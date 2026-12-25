import React from 'react';
import {
  BookOpen,
  ArrowDownLeft,
  ArrowUpRight,
  Users,
  AlertTriangle,
  Clock,
  CheckCircle2,
  TrendingUp,
  Plus,
  Search,
  Filter,
  ArrowUpDown,
  UserCheck,
  ListFilter,
  ShieldCheck,
} from 'lucide-react';
import { FinancialCard } from '../ui/FinancialCard';
import { Badge } from '../ui/Badge';
import { SelectField } from '../ui/SelectionSheet';
import { KhatabookSummary } from '../../types';
import { formatRupee } from '../../utils/formatters';

export type KhatabookFilterTab = 'all' | 'receivable' | 'payable' | 'overdue' | 'paid' | 'archived';
export type KhatabookViewMode = 'entries' | 'people';
export type KhatabookSortOption = 'highest_remaining' | 'highest_amount' | 'nearest_due' | 'name';

interface KhatabookDashboardHeroProps {
  summary: KhatabookSummary;
  viewMode: KhatabookViewMode;
  onViewModeChange: (mode: KhatabookViewMode) => void;
  activeFilter: KhatabookFilterTab;
  onFilterChange: (tab: KhatabookFilterTab) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  sortOption: KhatabookSortOption;
  onSortChange: (sort: KhatabookSortOption) => void;
  onAddEntry: () => void;
}

export const KhatabookDashboardHero: React.FC<KhatabookDashboardHeroProps> = ({
  summary,
  viewMode,
  onViewModeChange,
  activeFilter,
  onFilterChange,
  searchQuery,
  onSearchChange,
  sortOption,
  onSortChange,
  onAddEntry,
}) => {
  const isNetPositive = summary.netPosition >= 0;

  return (
    <div className="space-y-4">
      {/* 1. Main Summary Header Card */}
      <FinancialCard
        variant="gradient"
        padding="p-5 sm:p-6"
        className="relative overflow-hidden"
      >
        <div className="relative z-10 space-y-4">
          {/* Header row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-info-border)] flex items-center justify-center text-[var(--color-accent-primary)]">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-lg font-bold text-[var(--color-text-primary)] font-heading tracking-tight">
                    Dues &amp; Receivables
                  </h2>
                  <span className="text-xs text-[var(--color-text-muted)] font-medium">
                    · {summary.personCount} {summary.personCount === 1 ? 'Person' : 'People'}
                  </span>
                </div>
                <p className="text-xs text-[var(--color-text-muted)]">
                  Track personal lendings, friend splits, and upcoming payables
                </p>
              </div>
            </div>

            <button
              type="button"
              id="khatabook-add-entry-btn"
              onClick={onAddEntry}
              className="af-btn-primary px-4 min-h-[42px] rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer self-start sm:self-auto whitespace-nowrap font-heading"
            >
              <Plus className="w-4 h-4" />
              <span>Add Record</span>
            </button>
          </div>

          {/* Core Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* You will receive */}
            <div className="af-card-subtle p-3.5 rounded-xl">
              <div className="flex items-center justify-between text-xs text-[var(--color-text-muted)] font-medium mb-1">
                <span className="flex items-center gap-1.5">
                  <ArrowDownLeft className="w-4 h-4 text-[var(--color-positive)]" />
                  You Will Receive
                </span>
                <span className="text-[11px] text-[var(--color-accent-primary)] font-medium">
                  {summary.activeReceivablesCount} active
                </span>
              </div>
              <div className="text-xl sm:text-2xl font-bold text-[var(--color-text-primary)] tabular-nums tracking-tight font-heading">
                +{formatRupee(summary.totalReceivables)}
              </div>
              <div className="text-[11px] text-[var(--color-text-dim)] mt-1 flex items-center justify-between tabular-nums">
                <span>Original: {formatRupee(summary.totalOriginalReceivables)}</span>
                <span className="text-[var(--color-positive)]">Settled: {formatRupee(summary.totalSettledReceivables)}</span>
              </div>
            </div>

            {/* You owe */}
            <div className="af-card-subtle p-3.5 rounded-xl">
              <div className="flex items-center justify-between text-xs text-[var(--color-text-muted)] font-medium mb-1">
                <span className="flex items-center gap-1.5">
                  <ArrowUpRight className="w-4 h-4 text-[var(--color-negative)]" />
                  You Owe
                </span>
                <span className="text-[11px] text-[var(--color-negative)] font-medium">
                  {summary.activePayablesCount} active
                </span>
              </div>
              <div className="text-xl sm:text-2xl font-bold text-[var(--color-negative)] tabular-nums tracking-tight font-heading">
                -{formatRupee(summary.totalPayables)}
              </div>
              <div className="text-[11px] text-[var(--color-text-dim)] mt-1 flex items-center justify-between tabular-nums">
                <span>Original: {formatRupee(summary.totalOriginalPayables)}</span>
                <span className="text-[var(--color-positive)]">Paid: {formatRupee(summary.totalSettledPayables)}</span>
              </div>
            </div>

            {/* Net Balance */}
            <div className="af-card-subtle p-3.5 rounded-xl">
              <div className="flex items-center justify-between text-xs font-medium mb-1">
                <span className={`flex items-center gap-1.5 ${isNetPositive ? 'text-[var(--color-positive)]' : 'text-[var(--color-warning)]'}`}>
                  <TrendingUp className="w-4 h-4" />
                  {isNetPositive ? 'Net Receivable' : 'Net Payable'}
                </span>
                <span className="text-[11px] text-[var(--color-text-muted)] font-medium">
                  {isNetPositive ? 'Asset' : 'Liability'}
                </span>
              </div>
              <div
                className={`text-xl sm:text-2xl font-bold tabular-nums tracking-tight font-heading ${
                  isNetPositive ? 'text-[var(--color-positive)]' : 'text-[var(--color-warning)]'
                }`}
              >
                {isNetPositive ? '+' : ''}
                {formatRupee(summary.netPosition)}
              </div>
              <div className="text-[11px] text-[var(--color-text-dim)] mt-1">
                {isNetPositive
                  ? 'Included as positive net worth'
                  : 'Deducted from net worth'}
              </div>
            </div>
          </div>

          {/* Overdue / Due Soon Alert Ribbon */}
          {(summary.overdueCount > 0 || summary.dueSoonCount > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {summary.overdueCount > 0 && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-[var(--color-negative)] flex-shrink-0" />
                    <div>
                      <span className="text-xs font-semibold text-[var(--color-negative)] block">
                        {summary.overdueCount} {summary.overdueCount === 1 ? 'Entry' : 'Entries'} Overdue
                      </span>
                      <span className="text-[11px] text-[var(--color-text-muted)]">
                        {summary.overdueReceivablesAmount > 0 && `Receivable: ${formatRupee(summary.overdueReceivablesAmount)}`}
                        {summary.overdueReceivablesAmount > 0 && summary.overduePayablesAmount > 0 && ' · '}
                        {summary.overduePayablesAmount > 0 && `Payable: ${formatRupee(summary.overduePayablesAmount)}`}
                      </span>
                    </div>
                  </div>
                  <Badge variant="rose" size="sm">
                    {formatRupee(summary.overdueAmount)}
                  </Badge>
                </div>
              )}

              {summary.dueSoonCount > 0 && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[var(--color-warning-soft)] border border-[var(--color-warning-border)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[var(--color-warning)] flex-shrink-0" />
                    <div>
                      <span className="text-xs font-semibold text-[var(--color-warning)] block">
                        {summary.dueSoonCount} {summary.dueSoonCount === 1 ? 'Entry' : 'Entries'} Due Soon
                      </span>
                      <span className="text-[11px] text-[var(--color-text-muted)]">Due within next 7 days</span>
                    </div>
                  </div>
                  <Badge variant="amber" size="sm">
                    {formatRupee(summary.dueSoonAmount)}
                  </Badge>
                </div>
              )}
            </div>
          )}

          {/* Net Worth Contribution Bar */}
          <div className="px-3.5 py-2 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--color-text-muted)]">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0" />
              <span>
                <strong className="text-[var(--color-text-secondary)]">Net Worth Impact:</strong> +{formatRupee(summary.totalReceivables)} assets
                {' · '}-{formatRupee(summary.totalPayables)} liabilities ={' '}
                <strong className={isNetPositive ? 'text-[var(--color-positive)]' : 'text-[var(--color-warning)]'}>
                  {isNetPositive ? '+' : ''}{formatRupee(summary.netPosition)}
                </strong>
              </span>
            </div>
            <span className="text-[11px] text-[var(--color-text-dim)]">Synced with balances</span>
          </div>
        </div>
      </FinancialCard>

      {/* 2. Controls & Filter Bar */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          {/* View Mode Toggle */}
          <div className="flex items-center p-1 bg-[var(--color-bg-subtle)] rounded-xl border border-[var(--color-border-subtle)] self-start">
            <button
              type="button"
              id="khatabook-view-entries-tab"
              onClick={() => onViewModeChange('entries')}
              className={`px-3 min-h-[36px] rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                viewMode === 'entries'
                  ? 'bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)] border border-[var(--color-border-default)] shadow-xs'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              <ListFilter className="w-3.5 h-3.5" />
              <span>All Entries</span>
            </button>
            <button
              type="button"
              id="khatabook-view-people-tab"
              onClick={() => onViewModeChange('people')}
              className={`px-3 min-h-[36px] rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                viewMode === 'people'
                  ? 'bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)] border border-[var(--color-border-default)] shadow-xs'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>By Person ({summary.personCount})</span>
            </button>
          </div>

          {/* Search and Sort controls */}
          <div className="flex items-center gap-2 flex-1 sm:max-w-md">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[var(--color-text-dim)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                id="khatabook-search-input"
                placeholder="Search person or notes..."
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                className="af-input w-full min-h-[40px] pl-9 pr-8 py-2 rounded-xl text-xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] text-xs cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="w-44 flex-shrink-0">
              <SelectField
                value={sortOption}
                onChange={(val) => onSortChange(val as KhatabookSortOption)}
                options={[
                  { value: 'highest_remaining', label: 'Highest Remaining', sublabel: 'Sort by balance pending' },
                  { value: 'highest_amount', label: 'Highest Original', sublabel: 'Sort by initial principal' },
                  { value: 'nearest_due', label: 'Nearest Due Date', sublabel: 'Sort by payment timeline' },
                  { value: 'name', label: 'Name (A-Z)', sublabel: 'Alphabetical order' },
                ]}
                triggerClassName="py-2 px-3 min-h-[40px] rounded-xl bg-[var(--color-bg-input)] border-[var(--color-border-default)] text-xs"
              />
            </div>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
          {[
            { id: 'khatabook-filter-all', key: 'all' as const, label: 'All' },
            { id: 'khatabook-filter-receivable', key: 'receivable' as const, label: `Receivable (${summary.activeReceivablesCount})` },
            { id: 'khatabook-filter-payable', key: 'payable' as const, label: `Payable (${summary.activePayablesCount})` },
            { id: 'khatabook-filter-overdue', key: 'overdue' as const, label: summary.overdueCount > 0 ? `Overdue (${summary.overdueCount})` : 'Overdue' },
            { id: 'khatabook-filter-paid', key: 'paid' as const, label: `Paid (${summary.settledCount})` },
            { id: 'khatabook-filter-archived', key: 'archived' as const, label: 'Archived' },
          ].map((tab) => {
            const isActive = activeFilter === tab.key;
            const isOverdueAlert = tab.key === 'overdue' && summary.overdueCount > 0 && !isActive;
            return (
              <button
                key={tab.key}
                type="button"
                id={tab.id}
                onClick={() => onFilterChange(tab.key)}
                className={`px-3 min-h-[36px] rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[var(--color-accent-primary)] text-[var(--color-text-inverse)]'
                    : isOverdueAlert
                    ? 'bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)]'
                    : 'bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
