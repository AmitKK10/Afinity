import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  Calendar,
  ChevronDown,
  ChevronRight,
  Copy,
  CreditCard as CreditCardIcon,
  Layers,
  LayoutList,
  Minus,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Table2,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import type { CashflowTransaction, KhatabookEntry, ScheduledEventOccurrence } from '../../types';
import { formatFinancialDate, formatRupee } from '../../utils/formatters';
import {
  CASHFLOW_DISPLAY_MODE_LABELS,
  formatDayHeading,
  formatShortLocalDate,
  getTransactionVisualMeta,
  groupTransactionsByCategory,
  groupTransactionsByDay,
  type CashflowDisplayMode,
  type CashflowSortOption,
  type CashflowSourceFilter,
} from '../../utils/cashflowDisplayPrefs';
import { cn } from '../../utils/cn';

interface CashflowTransactionLedgerProps {
  transactions: CashflowTransaction[];
  occurrences: ScheduledEventOccurrence[];
  khatabookEntries: KhatabookEntry[];
  transactionFilter: 'actual' | 'upcoming';
  displayMode: CashflowDisplayMode;
  searchQuery: string;
  sourceFilter: CashflowSourceFilter;
  sortBy: CashflowSortOption;
  activeFilterCount: number;
  periodLabel: string;
  onTransactionFilterChange: (next: 'actual' | 'upcoming') => void;
  onDisplayModeChange: (mode: CashflowDisplayMode) => void;
  onSearchChange: (value: string) => void;
  onSourceFilterChange: (next: CashflowSourceFilter) => void;
  onSortChange: (next: CashflowSortOption) => void;
  onOpenFilterSheet: () => void;
  onResetFilters: () => void;
  onCopyTransaction: (tx: CashflowTransaction) => void;
  onRefundTransaction: (tx: CashflowTransaction) => void;
  onInspectTransaction: (tx: CashflowTransaction) => void;
  onDeleteTrackingOnlyTransaction: (tx: CashflowTransaction) => void;
  onSettleSmartSplit: (entry: KhatabookEntry) => void;
  onRecordOccurrence: (occ: ScheduledEventOccurrence) => void;
  onSkipOccurrence: (occ: ScheduledEventOccurrence) => void;
  onAddIncome: () => void;
  onAddExpense: () => void;
}

const PAGE_SIZE = 25;

const MODE_ICONS: Record<CashflowDisplayMode, React.FC<{ className?: string }>> = {
  editorial: LayoutList,
  journal: Calendar,
  terminal: Table2,
  category_groups: Layers,
};

function renderTypeIcon(type: CashflowTransaction['type'], className = 'w-4 h-4') {
  switch (type) {
    case 'INCOME':
      return <ArrowDownLeft className={className} />;
    case 'TRANSFER':
      return <ArrowLeftRight className={className} />;
    case 'CARD_PAYMENT':
      return <CreditCardIcon className={className} />;
    case 'INVESTMENT':
      return <TrendingUp className={className} />;
    case 'EXPENSE':
    default:
      return <Minus className={className} />;
  }
}

function getTxTitle(tx: CashflowTransaction): string {
  if (tx.type === 'TRANSFER') {
    return tx.description || `${tx.paymentSourceName || tx.sourceAccountName || 'Account'} → ${tx.destinationName || tx.sourceToAccountName || 'Account'}`;
  }
  if (tx.type === 'CARD_PAYMENT') {
    return tx.description || `Payment to ${tx.destinationName || 'Credit Card'}`;
  }
  if (tx.type === 'INVESTMENT') {
    return tx.description || tx.investmentDetails?.investmentName || `${tx.paymentSourceName || 'Account'} → Investment`;
  }
  return tx.description || tx.merchant || tx.subcategoryName || tx.categoryName || 'Transaction';
}

export const CashflowTransactionLedger: React.FC<CashflowTransactionLedgerProps> = ({
  transactions,
  occurrences,
  khatabookEntries,
  transactionFilter,
  displayMode,
  searchQuery,
  sourceFilter,
  sortBy,
  activeFilterCount,
  periodLabel,
  onTransactionFilterChange,
  onDisplayModeChange,
  onSearchChange,
  onSourceFilterChange,
  onSortChange,
  onOpenFilterSheet,
  onResetFilters,
  onCopyTransaction,
  onRefundTransaction,
  onInspectTransaction,
  onDeleteTrackingOnlyTransaction,
  onSettleSmartSplit,
  onRecordOccurrence,
  onSkipOccurrence,
  onAddIncome,
  onAddExpense,
}) => {
  const [visibleLimit, setVisibleLimit] = useState<number>(PAGE_SIZE);
  const [collapsedDays, setCollapsedDays] = useState<Record<string, boolean>>({});
  const [collapsedCats, setCollapsedCats] = useState<Record<string, boolean>>({});

  // Reset pagination whenever period, sort, or filter count changes
  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [periodLabel, sortBy, activeFilterCount]);

  // O(1) lookup index for split-expense Khatabook settlements (avoids linear scans per row)
  const khatabookLookup = useMemo(() => {
    const byId = new Map<string, KhatabookEntry>();
    const byTxAndPerson = new Map<string, KhatabookEntry>();
    for (let i = 0; i < (khatabookEntries || []).length; i++) {
      const k = khatabookEntries[i];
      if (k.id) byId.set(k.id, k);
      if (k.cashflowTransactionId && k.personName) {
        byTxAndPerson.set(
          `${k.cashflowTransactionId}::${k.personName.trim().toLowerCase()}`,
          k
        );
      }
    }
    return { byId, byTxAndPerson };
  }, [khatabookEntries]);

  const effectiveVisibleCount = Math.min(visibleLimit, transactions.length);
  const pagedTransactions = useMemo(
    () => transactions.slice(0, effectiveVisibleCount),
    [transactions, effectiveVisibleCount]
  );

  const dayGroups = useMemo(
    () => (displayMode === 'journal' ? groupTransactionsByDay(pagedTransactions) : []),
    [displayMode, pagedTransactions]
  );

  const categoryGroups = useMemo(
    () => (displayMode === 'category_groups' ? groupTransactionsByCategory(pagedTransactions) : []),
    [displayMode, pagedTransactions]
  );

  const toggleDay = (dayKey: string) =>
    setCollapsedDays((prev) => ({ ...prev, [dayKey]: !prev[dayKey] }));

  const toggleCategory = (catName: string) =>
    setCollapsedCats((prev) => ({ ...prev, [catName]: !prev[catName] }));

  const renderRow = (tx: CashflowTransaction, compact = false) => {
    const meta = getTransactionVisualMeta(tx);
    const isExpense = tx.type === 'EXPENSE';
    const isTransfer = tx.type === 'TRANSFER';
    const isCardPayment = tx.type === 'CARD_PAYMENT';
    const isInvestment = tx.type === 'INVESTMENT';
    const isTrackingOnly = tx.balanceImpactMode === 'TRACKING_ONLY';
    const canRefund =
      isExpense &&
      !isTrackingOnly &&
      (tx.refundDetails ? tx.refundDetails.remainingRefundable > 0 : true);

    const sourceLabel = tx.sourceAccountName || tx.paymentSourceName || '';
    const destLabel = tx.sourceToAccountName || tx.destinationName || '';
    const title = getTxTitle(tx);

    return (
      <article
        key={tx.id}
        className={cn(
          'group transition-colors hover:bg-[var(--color-bg-hover)] min-w-0 [content-visibility:auto] [contain-intrinsic-size:0_76px]',
          compact ? 'py-2.5 px-3' : 'py-3.5 px-3 sm:px-4'
        )}
      >
        <div className="flex items-start justify-between gap-3 min-w-0">
          {/* Left: Type Marker + Details */}
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div
              className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5"
              style={{
                backgroundColor: meta.softBgVar,
                borderColor: meta.borderVar,
                color: meta.colorVar,
              }}
              aria-hidden="true"
            >
              {renderTypeIcon(tx.type, 'w-4 h-4 stroke-[2.2]')}
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5 min-w-0">
                <button
                  type="button"
                  onClick={() => onInspectTransaction(tx)}
                  className="text-left text-sm font-semibold text-[var(--color-text-primary)] hover:text-[var(--color-accent-primary)] transition-colors truncate max-w-full cursor-pointer font-heading"
                >
                  {title}
                </button>
                {(tx.subcategoryName || tx.categoryName) && (
                  <span className="text-[11px] text-[var(--color-text-muted)] truncate">
                    {tx.categoryName && tx.subcategoryName && tx.categoryName !== tx.subcategoryName
                      ? `${tx.categoryName} › ${tx.subcategoryName}`
                      : tx.subcategoryName || tx.categoryName}
                  </span>
                )}
              </div>

              {/* Clean unboxed metadata line */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                <span>{formatShortLocalDate(tx.date)}</span>
                {tx.sourceTime && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{tx.sourceTime.slice(0, 5)}</span>
                  </>
                )}
                {sourceLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="truncate max-w-[160px] text-[var(--color-text-secondary)]">
                      {isTransfer || isCardPayment || isInvestment
                        ? `${sourceLabel} → ${destLabel || 'Account'}`
                        : sourceLabel}
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span style={{ color: meta.colorVar }} className="font-medium">
                  {meta.label}
                </span>
                {isTrackingOnly && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span style={{ color: 'var(--color-warning)' }} className="font-medium">
                      Tracking Only
                    </span>
                  </>
                )}
                {tx.source === 'MONEY_MANAGER' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-[var(--color-accent-primary)]">
                      Money Manager
                    </span>
                  </>
                )}
              </div>

              {/* Smart Split Details */}
              {isExpense && tx.isSplit && tx.splitDetails && (
                <div className="text-[11px] text-[var(--color-text-secondary)] flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 af-tabular-num">
                  <span className="inline-flex items-center gap-1 font-medium text-[var(--color-warning)]">
                    <Users className="w-3 h-3" />
                    <span>Split bill {formatRupee(tx.splitDetails.totalAmount)}</span>
                  </span>
                  <span>Your share {formatRupee(tx.splitDetails.myShare)}</span>
                  {tx.splitDetails.participants && tx.splitDetails.participants.length > 0
                    ? tx.splitDetails.participants.map((p, idx) => {
                        const linkedKb =
                          (p.khatabookEntryId ? khatabookLookup.byId.get(p.khatabookEntryId) : undefined) ||
                          khatabookLookup.byTxAndPerson.get(
                            `${tx.id}::${p.personName.trim().toLowerCase()}`
                          );
                        const isSettled = Boolean(p.isSettled || linkedKb?.isSettled);
                        return (
                          <span key={idx} className="inline-flex items-center gap-1.5">
                            <span>·</span>
                            <span>
                              {p.personName} {formatRupee(p.share)}{' '}
                              {isSettled ? (
                                <span style={{ color: 'var(--color-positive)' }} className="font-semibold">
                                  Settled
                                </span>
                              ) : linkedKb && linkedKb.paidAmount > 0 ? (
                                <span className="text-[var(--color-text-muted)]">
                                  ({formatRupee(linkedKb.remainingAmount)} left)
                                </span>
                              ) : null}
                            </span>
                            {!isSettled && linkedKb && (
                              <button
                                type="button"
                                id={`cashflow-settle-btn-${p.khatabookEntryId || idx}`}
                                onClick={() => onSettleSmartSplit(linkedKb)}
                                className="text-[11px] font-semibold underline cursor-pointer text-[var(--color-accent-primary)] hover:opacity-80"
                              >
                                Settle
                              </button>
                            )}
                          </span>
                        );
                      })
                    : null}
                </div>
              )}

              {/* Refund & Cashback inline notes */}
              {(tx.refundDetails && tx.refundDetails.totalRefunded > 0) ||
              (tx.cashbackDetails?.enabled && tx.cashbackDetails.amount > 0) ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] af-tabular-num">
                  {tx.refundDetails && tx.refundDetails.totalRefunded > 0 && (
                    <span style={{ color: 'var(--color-positive)' }} className="font-medium">
                      {tx.refundDetails.remainingRefundable === 0
                        ? `Fully refunded (${formatRupee(tx.refundDetails.totalRefunded)})`
                        : `${formatRupee(tx.refundDetails.totalRefunded)} refunded · ${formatRupee(tx.refundDetails.remainingRefundable)} left`}
                    </span>
                  )}
                  {tx.cashbackDetails?.enabled && tx.cashbackDetails.amount > 0 && (
                    <span className="text-[var(--color-accent-primary)] font-medium">
                      +{formatRupee(tx.cashbackDetails.amount)} cashback to {tx.cashbackDetails.destinationName || 'account'}
                    </span>
                  )}
                </div>
              ) : null}
            </div>
          </div>

          {/* Right: Amount + Contextual Controls */}
          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <div
              className="text-sm sm:text-base font-semibold af-tabular-num whitespace-nowrap font-heading"
              style={{ color: meta.colorVar }}
            >
              {meta.signPrefix}
              {formatRupee(tx.amount)}
            </div>

            <div className="flex items-center gap-1 flex-wrap justify-end">
              {canRefund && (
                <button
                  type="button"
                  id={`cashflow-refund-btn-${tx.id}`}
                  onClick={() => onRefundTransaction(tx)}
                  title="Record full or partial refund"
                  className="min-h-[30px] px-2 rounded-lg text-[11px] font-medium text-[var(--color-text-muted)] hover:text-[var(--color-positive)] hover:bg-[var(--color-bg-subtle)] inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span className="hidden sm:inline">Refund</span>
                </button>
              )}
              <button
                type="button"
                id={`cashflow-copy-btn-${tx.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onCopyTransaction(tx);
                }}
                title="Copy as new entry for today"
                aria-label="Copy transaction"
                className="min-h-[30px] px-2 rounded-lg text-[11px] font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Copy className="w-3 h-3" />
                <span className="hidden sm:inline">Copy</span>
              </button>
              <button
                type="button"
                id={`cashflow-inspect-btn-${tx.id}`}
                onClick={() => onInspectTransaction(tx)}
                title="Inspect transaction receipt and audit trail"
                aria-label="Inspect transaction audit"
                className="min-h-[30px] px-2 rounded-lg text-[11px] font-medium text-[var(--color-text-muted)] hover:text-[var(--color-accent-primary)] hover:bg-[var(--color-bg-subtle)] inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <ShieldCheck className="w-3 h-3" />
                <span className="hidden sm:inline">Audit</span>
              </button>
              {isTrackingOnly && (
                <button
                  type="button"
                  id={`cashflow-delete-btn-${tx.id}`}
                  onClick={() => onDeleteTrackingOnlyTransaction(tx)}
                  title="Delete tracking-only transaction (no balance reversal)"
                  aria-label="Delete tracking-only transaction"
                  className="min-h-[30px] px-1.5 rounded-lg text-[var(--color-text-dim)] hover:text-[var(--color-negative)] hover:bg-[var(--color-bg-subtle)] inline-flex items-center cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <section
      className="af-card rounded-2xl overflow-hidden min-w-0"
      data-ui-v2="true"
      aria-label="Transaction ledger"
    >
      {/* Header Toolbar */}
      <div className="p-4 sm:p-5 border-b border-[var(--color-divider)] space-y-3.5 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <Receipt className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />
            <h2 className="font-heading text-lg font-semibold text-[var(--color-text-primary)] truncate">
              {transactionFilter === 'actual' ? 'Transaction Ledger' : 'Scheduled in Period'}
            </h2>
            <span className="text-xs text-[var(--color-text-muted)] af-tabular-num shrink-0">
              ({transactionFilter === 'actual' ? transactions.length.toLocaleString('en-IN') : occurrences.length})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Actual vs Upcoming Switch */}
            <div className="inline-flex items-center p-0.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
              <button
                type="button"
                id="cashflow-filter-actual-btn"
                onClick={() => onTransactionFilterChange('actual')}
                className={cn(
                  'min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap',
                  transactionFilter === 'actual'
                    ? 'shadow-sm'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                )}
                style={
                  transactionFilter === 'actual'
                    ? {
                        backgroundColor: 'var(--color-bg-elevated)',
                        color: 'var(--color-text-primary)',
                      }
                    : undefined
                }
              >
                Actual
              </button>
              <button
                type="button"
                id="cashflow-filter-upcoming-btn"
                onClick={() => onTransactionFilterChange('upcoming')}
                className={cn(
                  'min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap',
                  transactionFilter === 'upcoming'
                    ? 'shadow-sm'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                )}
                style={
                  transactionFilter === 'upcoming'
                    ? {
                        backgroundColor: 'var(--color-bg-elevated)',
                        color: 'var(--color-text-primary)',
                      }
                    : undefined
                }
              >
                Upcoming
              </button>
            </div>
          </div>
        </div>

        {/* Actual Ledger Search, Sort, Filter & 4 Display Mode Switcher */}
        {transactionFilter === 'actual' && (
          <div className="space-y-3 min-w-0">
            <div className="flex flex-col md:flex-row gap-2 min-w-0">
              {/* Search */}
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[var(--color-text-dim)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  id="cashflow-search-input"
                  value={searchQuery}
                  onChange={(e) => {
                    setVisibleLimit(PAGE_SIZE);
                    onSearchChange(e.target.value);
                  }}
                  placeholder="Search merchant, note, category, account, or batch..."
                  className="w-full min-h-[40px] pl-9 pr-9 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => onSearchChange('')}
                    className="p-1 rounded-md text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)] absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  id="cashflow-sort-select"
                  aria-label="Sort transactions"
                  value={sortBy}
                  onChange={(e) => onSortChange(e.target.value as CashflowSortOption)}
                  className="min-h-[40px] px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs font-medium text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="highest">Highest amount</option>
                  <option value="lowest">Lowest amount</option>
                  <option value="category">Category A–Z</option>
                </select>

                <button
                  type="button"
                  id="cashflow-open-filters-btn"
                  onClick={onOpenFilterSheet}
                  className="af-btn-secondary min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Filters</span>
                  {activeFilterCount > 0 && (
                    <span
                      className="min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold inline-flex items-center justify-center af-tabular-num"
                      style={{
                        backgroundColor: 'var(--color-accent-primary)',
                        color: 'var(--color-text-inverse)',
                      }}
                    >
                      {activeFilterCount}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Source Filter Strip + 4 Display Mode Switcher */}
            <div className="flex flex-col gap-2.5 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  {(
                    [
                      ['ALL', 'All'],
                      ['AFINITY_NATIVE', 'Native'],
                      ['MONEY_MANAGER', 'Money Manager'],
                      ['TRACKING_ONLY', 'Tracking Only'],
                      ['LINKED_ACCOUNTING', 'Linked'],
                    ] as Array<[CashflowSourceFilter, string]>
                  ).map(([value, label]) => {
                    const active = sourceFilter === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => {
                          setVisibleLimit(PAGE_SIZE);
                          onSourceFilterChange(value);
                        }}
                        className={cn(
                          'min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors whitespace-nowrap',
                          active
                            ? 'border-[var(--color-accent-primary)]'
                            : 'border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                        )}
                        style={
                          active
                            ? {
                                backgroundColor: 'var(--color-accent-primary-soft)',
                                color: 'var(--color-accent-primary)',
                              }
                            : undefined
                        }
                      >
                        {label}
                      </button>
                    );
                  })}

                  {(activeFilterCount > 0 || searchQuery) && (
                    <button
                      type="button"
                      onClick={onResetFilters}
                      className="min-h-[32px] px-2 rounded-lg text-[11px] font-semibold text-[var(--color-accent-primary)] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Reset all
                    </button>
                  )}
                </div>
              </div>

              {/* 4-Mode Display Switcher (Full Unclipped Labels) */}
              <div
                id="cashflow-display-mode-switcher"
                role="tablist"
                aria-label="Transaction ledger display mode"
                className="grid grid-cols-4 sm:inline-flex p-0.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] w-full sm:w-auto sm:self-start max-w-full min-w-0"
              >
                {(['editorial', 'journal', 'terminal', 'category_groups'] as CashflowDisplayMode[]).map(
                  (mode) => {
                    const active = displayMode === mode;
                    const Icon = MODE_ICONS[mode];
                    return (
                      <button
                        key={mode}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        id={`cashflow-mode-${mode}-btn`}
                        title={CASHFLOW_DISPLAY_MODE_LABELS[mode].description}
                        onClick={() => onDisplayModeChange(mode)}
                        className={cn(
                          'min-h-[34px] px-2 sm:px-3 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap min-w-0',
                          active
                            ? 'shadow-sm'
                            : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                        )}
                        style={
                          active
                            ? {
                                backgroundColor: 'var(--color-bg-elevated)',
                                color: 'var(--color-text-primary)',
                              }
                            : undefined
                        }
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{CASHFLOW_DISPLAY_MODE_LABELS[mode].shortLabel}</span>
                      </button>
                    );
                  }
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Body */}
      {transactionFilter === 'upcoming' ? (
        occurrences.length === 0 ? (
          <div className="py-14 px-5 text-center space-y-2">
            <Calendar className="w-8 h-8 text-[var(--color-text-dim)] mx-auto" />
            <p className="text-sm font-medium text-[var(--color-text-primary)]">
              No scheduled events for {periodLabel}
            </p>
            <p className="text-xs text-[var(--color-text-muted)] max-w-sm mx-auto">
              Recurring commitments, SIP mandates, and credit card bills due in this period appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--color-divider)]">
            {occurrences.map((occ) => {
              const isRecorded = occ.status === 'RECORDED';
              const isSkipped = occ.status === 'SKIPPED';
              return (
                <div
                  key={occ.id}
                  className={cn(
                    'p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3',
                    (isRecorded || isSkipped) && 'opacity-65'
                  )}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center flex-wrap gap-2">
                      <span className="text-sm font-semibold text-[var(--color-text-primary)] font-heading truncate">
                        {occ.name}
                      </span>
                      <span className="text-[11px] font-medium text-[var(--color-text-muted)]">
                        {occ.type === 'CARD_PAYMENT' ? 'Card Bill' : occ.type === 'SIP' ? 'SIP' : occ.type}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--color-text-muted)] af-tabular-num flex flex-wrap items-center gap-x-2">
                      <span>{formatFinancialDate(occ.date)}</span>
                      {occ.sourceName && (
                        <>
                          <span>·</span>
                          <span className="truncate max-w-[160px]">{occ.sourceName}</span>
                        </>
                      )}
                      {occ.destinationName && (
                        <>
                          <span>→</span>
                          <span className="truncate max-w-[160px]">{occ.destinationName}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <span className="text-sm font-semibold af-tabular-num font-heading text-[var(--color-text-primary)]">
                      {formatRupee(occ.amount)}
                    </span>
                    {isRecorded ? (
                      <span className="text-[11px] font-semibold" style={{ color: 'var(--color-positive)' }}>
                        Recorded
                      </span>
                    ) : isSkipped ? (
                      <span className="text-[11px] font-medium text-[var(--color-text-dim)]">
                        Skipped
                      </span>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          id={`filter-record-btn-${occ.id}`}
                          onClick={() => onRecordOccurrence(occ)}
                          className="min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer hover:opacity-90"
                          style={{
                            backgroundColor: 'var(--color-accent-primary)',
                            color: 'var(--color-text-inverse)',
                          }}
                        >
                          Record
                        </button>
                        <button
                          type="button"
                          id={`filter-skip-btn-${occ.id}`}
                          onClick={() => onSkipOccurrence(occ)}
                          className="af-btn-secondary min-h-[34px] px-2.5 rounded-lg text-xs font-medium cursor-pointer"
                        >
                          Skip
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : transactions.length === 0 ? (
        <div className="py-14 px-5 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-center mx-auto text-[var(--color-text-dim)]">
            <Receipt className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="font-heading text-base font-semibold text-[var(--color-text-primary)]">
              {searchQuery || activeFilterCount > 0
                ? 'No matching transactions'
                : `No transactions in ${periodLabel}`}
            </h3>
            <p className="text-xs text-[var(--color-text-muted)] max-w-sm mx-auto">
              {searchQuery || activeFilterCount > 0
                ? 'Try clearing your search or broadening the active filters.'
                : 'Record an income or expense entry, or import historical transactions from Money Manager.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {searchQuery || activeFilterCount > 0 ? (
              <button
                type="button"
                onClick={onResetFilters}
                className="af-btn-secondary min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Reset Filters
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onAddIncome}
                  className="min-h-[40px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-accent-primary)',
                    color: 'var(--color-text-inverse)',
                  }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Record Income</span>
                </button>
                <button
                  type="button"
                  onClick={onAddExpense}
                  className="af-btn-secondary min-h-[40px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                  <span>Record Expense</span>
                </button>
              </>
            )}
          </div>
        </div>
      ) : displayMode === 'terminal' ? (
        <div className="overflow-x-auto max-w-full">
          <table className="w-full text-xs border-collapse min-w-[680px]">
            <thead>
              <tr
                className="border-b border-[var(--color-divider)] text-left text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]"
                style={{ backgroundColor: 'var(--color-bg-subtle)' }}
              >
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Account</th>
                <th className="py-2.5 px-3">Mode</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-divider)]">
              {pagedTransactions.map((tx) => {
                const meta = getTransactionVisualMeta(tx);
                const isTrackingOnly = tx.balanceImpactMode === 'TRACKING_ONLY';
                return (
                  <tr
                    key={tx.id}
                    className="hover:bg-[var(--color-bg-hover)] transition-colors"
                  >
                    <td className="py-2 px-3 af-tabular-num whitespace-nowrap text-[var(--color-text-secondary)]">
                      {tx.date}
                    </td>
                    <td className="py-2 px-3 max-w-[220px]">
                      <button
                        type="button"
                        onClick={() => onInspectTransaction(tx)}
                        className="text-left font-medium text-[var(--color-text-primary)] hover:text-[var(--color-accent-primary)] truncate block max-w-full cursor-pointer"
                      >
                        {getTxTitle(tx)}
                      </button>
                    </td>
                    <td className="py-2 px-3 text-[var(--color-text-muted)] truncate max-w-[140px]">
                      {tx.categoryName || meta.label}
                    </td>
                    <td className="py-2 px-3 text-[var(--color-text-secondary)] truncate max-w-[140px]">
                      {tx.sourceAccountName || tx.paymentSourceName || '—'}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap text-[11px]">
                      <span
                        style={{
                          color: isTrackingOnly ? 'var(--color-warning)' : 'var(--color-positive)',
                        }}
                        className="font-medium"
                      >
                        {isTrackingOnly ? 'Tracking' : 'Linked'}
                      </span>
                      {tx.source === 'MONEY_MANAGER' && (
                        <span className="ml-1.5 text-[var(--color-accent-primary)]">MM</span>
                      )}
                    </td>
                    <td
                      className="py-2 px-3 text-right af-tabular-num font-semibold whitespace-nowrap"
                      style={{ color: meta.colorVar }}
                    >
                      {meta.signPrefix}
                      {formatRupee(tx.amount)}
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onCopyTransaction(tx)}
                          title="Copy"
                          className="p-1.5 rounded-md text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onInspectTransaction(tx)}
                          title="Audit"
                          className="p-1.5 rounded-md text-[var(--color-text-muted)] hover:text-[var(--color-accent-primary)] hover:bg-[var(--color-bg-subtle)] cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : displayMode === 'journal' ? (
        <div className="divide-y divide-[var(--color-divider)]">
          {dayGroups.map((group) => {
            const heading = formatDayHeading(group.dateKey);
            const isCollapsed = Boolean(collapsedDays[group.dateKey]);
            return (
              <div key={group.dateKey}>
                <button
                  type="button"
                  onClick={() => toggleDay(group.dateKey)}
                  className="w-full px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--color-bg-hover)] transition-colors"
                  style={{ backgroundColor: 'var(--color-bg-subtle)' }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isCollapsed ? (
                      <ChevronRight className="w-3.5 h-3.5 text-[var(--color-text-dim)]" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-[var(--color-text-dim)]" />
                    )}
                    <span className="font-heading text-xs sm:text-sm font-semibold text-[var(--color-text-primary)]">
                      {heading.title}
                    </span>
                    {heading.subtitle && (
                      <span className="text-[11px] text-[var(--color-text-muted)] hidden sm:inline">
                        {heading.subtitle}
                      </span>
                    )}
                    <span className="text-[11px] text-[var(--color-text-dim)] af-tabular-num">
                      · {group.count}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] af-tabular-num font-semibold">
                    {group.incomeTotal > 0 && (
                      <span style={{ color: 'var(--color-positive)' }}>
                        +{formatRupee(group.incomeTotal)}
                      </span>
                    )}
                    {group.expenseTotal > 0 && (
                      <span style={{ color: 'var(--color-negative)' }}>
                        −{formatRupee(group.expenseTotal)}
                      </span>
                    )}
                    {group.incomeTotal === 0 && group.expenseTotal === 0 && group.transferTotal > 0 && (
                      <span className="text-[var(--color-text-muted)]">
                        Neutral {formatRupee(group.transferTotal)}
                      </span>
                    )}
                  </div>
                </button>
                {!isCollapsed && (
                  <div className="divide-y divide-[var(--color-divider)]">
                    {group.transactions.map((tx) => renderRow(tx, true))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : displayMode === 'category_groups' ? (
        <div className="divide-y divide-[var(--color-divider)]">
          {categoryGroups.map((group) => {
            const isCollapsed = Boolean(collapsedCats[group.categoryName]);
            return (
              <div key={group.categoryName}>
                <button
                  type="button"
                  onClick={() => toggleCategory(group.categoryName)}
                  className="w-full px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--color-bg-hover)] transition-colors"
                  style={{ backgroundColor: 'var(--color-bg-subtle)' }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isCollapsed ? (
                      <ChevronRight className="w-3.5 h-3.5 text-[var(--color-text-dim)]" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-[var(--color-text-dim)]" />
                    )}
                    <span className="font-heading text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] truncate">
                      {group.categoryName}
                    </span>
                    <span className="text-[11px] text-[var(--color-text-dim)] af-tabular-num">
                      · {group.count}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] af-tabular-num font-semibold">
                    {group.incomeTotal > 0 && (
                      <span style={{ color: 'var(--color-positive)' }}>
                        +{formatRupee(group.incomeTotal)}
                      </span>
                    )}
                    {group.expenseTotal > 0 && (
                      <span style={{ color: 'var(--color-negative)' }}>
                        −{formatRupee(group.expenseTotal)}
                      </span>
                    )}
                    {group.transferTotal > 0 && (
                      <span className="text-[var(--color-text-muted)]">
                        {formatRupee(group.transferTotal)}
                      </span>
                    )}
                  </div>
                </button>
                {!isCollapsed && (
                  <div className="divide-y divide-[var(--color-divider)]">
                    {group.transactions.map((tx) => renderRow(tx, true))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="divide-y divide-[var(--color-divider)]">
          {pagedTransactions.map((tx) => renderRow(tx, false))}
        </div>
      )}

      {/* Windowed Pagination Footer for Large Datasets */}
      {transactionFilter === 'actual' && transactions.length > PAGE_SIZE && (
        <div className="p-3.5 sm:px-5 border-t border-[var(--color-divider)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-text-muted)] af-tabular-num">
          <span>
            Showing <strong className="text-[var(--color-text-primary)]">{effectiveVisibleCount.toLocaleString('en-IN')}</strong> of{' '}
            <strong className="text-[var(--color-text-primary)]">{transactions.length.toLocaleString('en-IN')}</strong> transactions
          </span>
          <div className="flex items-center gap-2">
            {effectiveVisibleCount < transactions.length ? (
              <>
                <button
                  type="button"
                  id="cashflow-load-more-btn"
                  onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
                  className="af-btn-secondary min-h-[36px] px-3 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Load {Math.min(PAGE_SIZE, transactions.length - effectiveVisibleCount)} more
                </button>
                {transactions.length <= 500 && (
                  <button
                    type="button"
                    onClick={() => setVisibleLimit(transactions.length)}
                    className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-[var(--color-accent-primary)] hover:underline cursor-pointer"
                  >
                    Show all
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={() => setVisibleLimit(PAGE_SIZE)}
                className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-[var(--color-accent-primary)] hover:underline cursor-pointer"
              >
                Collapse to {PAGE_SIZE}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
