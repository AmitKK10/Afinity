import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  Calendar,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ClipboardCopy,
  Copy,
  CreditCard as CreditCardIcon,
  Download,
  Hash,
  Layers,
  LayoutList,
  Minus,
  MoreVertical,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  SearchCode,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  Table2,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import type {
  CashflowTransaction,
  KhatabookEntry,
  ScheduledEventOccurrence,
  TransactionCategory,
} from '../../types';
import { formatFinancialDate, formatRupee } from '../../utils/formatters';
import { getCategoryIconComponent } from '../categories/CategoryIconPicker';
import {
  CASHFLOW_DISPLAY_MODE_LABELS,
  exportCashflowTransactionsCsv,
  formatDayHeading,
  formatShortLocalDate,
  formatTransactionSummaryText,
  getTransactionVisualMeta,
  groupTransactionsByCategory,
  groupTransactionsByDay,
  roundPaise,
  toLocalDateKey,
  tokenizeSearchQuery,
  type CashflowDisplayMode,
  type CashflowOverviewStats,
  type CashflowSortOption,
  type CashflowSourceFilter,
  type DailyTotalsSummary,
} from '../../utils/cashflowDisplayPrefs';
import { cn } from '../../utils/cn';

interface CashflowTransactionLedgerProps {
  transactions: CashflowTransaction[];
  occurrences: ScheduledEventOccurrence[];
  khatabookEntries: KhatabookEntry[];
  categories?: TransactionCategory[];
  fullDailyTotalsMap?: Map<string, DailyTotalsSummary>;
  filteredOverview?: CashflowOverviewStats;
  dateRangeSummary?: { minDate: string; maxDate: string } | null;
  transactionFilter: 'actual' | 'upcoming';
  displayMode: CashflowDisplayMode;
  searchQuery: string;
  searchScope?: 'period' | 'all';
  sourceFilter: CashflowSourceFilter;
  sortBy: CashflowSortOption;
  activeFilterCount: number;
  periodLabel: string;
  isFiltered?: boolean;
  isPrivacyMode?: boolean;
  recentSearches?: string[];
  similarContext?: { label: string; count: number } | null;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
  onTransactionFilterChange: (next: 'actual' | 'upcoming') => void;
  onDisplayModeChange: (mode: CashflowDisplayMode) => void;
  onSearchChange: (value: string) => void;
  onSearchScopeChange?: (scope: 'period' | 'all') => void;
  onSaveRecentSearch?: (query: string) => void;
  onClearRecentSearches?: () => void;
  onClearSimilar?: () => void;
  onSourceFilterChange: (next: CashflowSourceFilter) => void;
  onSortChange: (next: CashflowSortOption) => void;
  onOpenFilterSheet: () => void;
  onResetFilters: () => void;
  onCopyTransaction: (tx: CashflowTransaction) => void;
  onCopyDetails?: (tx: CashflowTransaction) => void;
  onCopyAmount?: (tx: CashflowTransaction) => void;
  onCopyMultipleDetails?: (text: string, count: number) => void;
  onFindSimilar?: (tx: CashflowTransaction) => void;
  onEditTrackingOnly?: (tx: CashflowTransaction) => void;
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
    return (
      tx.description ||
      `${tx.paymentSourceName || tx.sourceAccountName || 'Account'} → ${tx.destinationName || tx.sourceToAccountName || 'Account'}`
    );
  }
  if (tx.type === 'CARD_PAYMENT') {
    return tx.description || `Payment to ${tx.destinationName || 'Credit Card'}`;
  }
  if (tx.type === 'INVESTMENT') {
    return (
      tx.description ||
      tx.investmentDetails?.investmentName ||
      `${tx.paymentSourceName || 'Account'} → Investment`
    );
  }
  return tx.description || tx.merchant || tx.subcategoryName || tx.categoryName || 'Transaction';
}

function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Pure React search highlighting using safe text nodes and <mark> elements. */
const HighlightedText: React.FC<{ text: string; tokens: string[] }> = ({ text, tokens }) => {
  if (!text || tokens.length === 0) return <>{text}</>;
  const safeTokens = tokens.filter((t) => t.length >= 2);
  if (safeTokens.length === 0) return <>{text}</>;
  const pattern = new RegExp(`(${safeTokens.map(escapeRegExp).join('|')})`, 'gi');
  const parts = text.split(pattern);
  if (parts.length === 1) return <>{text}</>;
  const tokenSet = new Set(safeTokens.map((t) => t.toLowerCase()));
  return (
    <>
      {parts.map((part, idx) =>
        tokenSet.has(part.toLowerCase()) ? (
          <mark
            key={idx}
            className="rounded px-0.5 font-semibold"
            style={{
              backgroundColor: 'var(--color-accent-primary-soft)',
              color: 'var(--color-accent-primary)',
            }}
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  );
};

export const CashflowTransactionLedger: React.FC<CashflowTransactionLedgerProps> = ({
  transactions,
  occurrences,
  khatabookEntries,
  categories = [],
  fullDailyTotalsMap,
  filteredOverview,
  dateRangeSummary,
  transactionFilter,
  displayMode,
  searchQuery,
  searchScope = 'period',
  sourceFilter,
  sortBy,
  activeFilterCount,
  periodLabel,
  isFiltered = false,
  isPrivacyMode = false,
  recentSearches = [],
  similarContext = null,
  searchInputRef,
  onTransactionFilterChange,
  onDisplayModeChange,
  onSearchChange,
  onSearchScopeChange,
  onSaveRecentSearch,
  onClearRecentSearches,
  onClearSimilar,
  onSourceFilterChange,
  onSortChange,
  onOpenFilterSheet,
  onResetFilters,
  onCopyTransaction,
  onCopyDetails,
  onCopyAmount,
  onCopyMultipleDetails,
  onFindSimilar,
  onEditTrackingOnly,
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
  const [openMenuTxId, setOpenMenuTxId] = useState<string | null>(null);
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [searchFocused, setSearchFocused] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  // Close row contextual menu on outside click or Escape
  useEffect(() => {
    if (!openMenuTxId) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setOpenMenuTxId(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuTxId(null);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKey);
    };
  }, [openMenuTxId]);

  // Reset pagination whenever period, sort, scope, or filter count changes
  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [periodLabel, sortBy, activeFilterCount, searchScope]);

  // Clear selection when leaving select mode
  useEffect(() => {
    if (!isSelectMode && selectedIds.size > 0) {
      setSelectedIds(new Set());
    }
  }, [isSelectMode, selectedIds.size]);

  // O(1) lookup index for category icons
  const categoryIconMap = useMemo(() => {
    const byId = new Map<string, string>();
    const byName = new Map<string, string>();
    for (let i = 0; i < categories.length; i++) {
      const c = categories[i];
      if (c.icon) {
        if (c.id) byId.set(c.id, c.icon);
        if (c.name) byName.set(c.name.trim().toLowerCase(), c.icon);
      }
    }
    return { byId, byName };
  }, [categories]);

  // O(1) lookup index for split-expense Khatabook settlements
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

  const searchTokens = useMemo(() => tokenizeSearchQuery(searchQuery), [searchQuery]);

  const effectiveVisibleCount = Math.min(visibleLimit, transactions.length);
  const pagedTransactions = useMemo(
    () => transactions.slice(0, effectiveVisibleCount),
    [transactions, effectiveVisibleCount]
  );

  const dayDirection: 'newest' | 'oldest' = sortBy === 'oldest' ? 'oldest' : 'newest';
  const dayGroups = useMemo(
    () => (displayMode === 'journal' ? groupTransactionsByDay(pagedTransactions, dayDirection) : []),
    [displayMode, pagedTransactions, dayDirection]
  );

  const categoryGroups = useMemo(
    () => (displayMode === 'category_groups' ? groupTransactionsByCategory(pagedTransactions) : []),
    [displayMode, pagedTransactions]
  );

  // Selected rows summary (read-only)
  const selectedSummary = useMemo(() => {
    if (!isSelectMode || selectedIds.size === 0) return null;
    let income = 0;
    let expense = 0;
    const rows: CashflowTransaction[] = [];
    for (let i = 0; i < transactions.length; i++) {
      const tx = transactions[i];
      if (!selectedIds.has(tx.id)) continue;
      rows.push(tx);
      const amt = Number(tx.amount || 0);
      if (tx.type === 'INCOME') income += amt;
      else if (tx.type === 'EXPENSE') expense += amt;
    }
    return {
      rows,
      count: rows.length,
      income: roundPaise(income),
      expense: roundPaise(expense),
      net: roundPaise(income - expense),
    };
  }, [isSelectMode, selectedIds, transactions]);

  const toggleDay = (dayKey: string) =>
    setCollapsedDays((prev) => ({ ...prev, [dayKey]: !prev[dayKey] }));

  const expandAllVisibleDays = () => setCollapsedDays({});
  const collapseAllVisibleDays = () => {
    const next: Record<string, boolean> = {};
    for (const g of dayGroups) next[g.dateKey] = true;
    setCollapsedDays(next);
  };

  const toggleCategory = (catName: string) =>
    setCollapsedCats((prev) => ({ ...prev, [catName]: !prev[catName] }));

  const toggleSelectTx = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCopySelected = () => {
    if (!selectedSummary || selectedSummary.rows.length === 0) return;
    const text = selectedSummary.rows
      .map((tx) => formatTransactionSummaryText(tx, { privacyMode: isPrivacyMode }))
      .join('\n---\n');
    onCopyMultipleDetails?.(text, selectedSummary.rows.length);
  };

  const handleExportSelectedCsv = () => {
    if (!selectedSummary || selectedSummary.rows.length === 0) return;
    const csv = exportCashflowTransactionsCsv(selectedSummary.rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `afinity_selected_${toLocalDateKey(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderLeadIcon = (tx: CashflowTransaction) => {
    const iconKey =
      (tx.categoryId && categoryIconMap.byId.get(tx.categoryId)) ||
      (tx.categoryName && categoryIconMap.byName.get(tx.categoryName.trim().toLowerCase())) ||
      undefined;
    if (iconKey && (tx.type === 'EXPENSE' || tx.type === 'INCOME')) {
      const CatIcon = getCategoryIconComponent(iconKey);
      return <CatIcon className="w-4 h-4 stroke-[2]" />;
    }
    return renderTypeIcon(tx.type, 'w-4 h-4 stroke-[2.2]');
  };

  const renderRowMenu = (tx: CashflowTransaction, canRefund: boolean, isTrackingOnly: boolean) => {
    const isOpen = openMenuTxId === tx.id;
    return (
      <div className="relative" ref={isOpen ? menuContainerRef : undefined}>
        <button
          type="button"
          id={`cashflow-menu-btn-${tx.id}`}
          aria-label="More transaction actions"
          aria-expanded={isOpen}
          onClick={(e) => {
            e.stopPropagation();
            setOpenMenuTxId(isOpen ? null : tx.id);
          }}
          className="min-h-[30px] w-[28px] rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] inline-flex items-center justify-center cursor-pointer transition-colors"
        >
          <MoreVertical className="w-3.5 h-3.5" />
        </button>
        {isOpen && (
          <div
            role="menu"
            className="absolute right-0 top-full mt-1 z-30 w-52 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-bg-elevated)] shadow-xl py-1 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenMenuTxId(null);
                onInspectTransaction(tx);
              }}
              className="w-full px-3 py-2 text-left flex items-center gap-2 text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0" />
              <span>View Details</span>
            </button>

            {onEditTrackingOnly && (
              <button
                type="button"
                role="menuitem"
                disabled={!isTrackingOnly}
                title={
                  isTrackingOnly
                    ? 'Edit description, category, date, or amount (Tracking Only)'
                    : 'Direct edit unavailable on Linked Accounting records to protect balances'
                }
                onClick={() => {
                  if (!isTrackingOnly) return;
                  setOpenMenuTxId(null);
                  onEditTrackingOnly(tx);
                }}
                className={cn(
                  'w-full px-3 py-2 text-left flex items-center gap-2',
                  isTrackingOnly
                    ? 'text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] cursor-pointer'
                    : 'text-[var(--color-text-dim)] cursor-not-allowed opacity-70'
                )}
              >
                <Pencil className="w-3.5 h-3.5 shrink-0" />
                <div className="min-w-0">
                  <div className="leading-tight">Edit Transaction</div>
                  {!isTrackingOnly && (
                    <div className="text-[10px] text-[var(--color-text-dim)] leading-tight">
                      Linked mode — use refund/reversal
                    </div>
                  )}
                </div>
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenMenuTxId(null);
                onCopyTransaction(tx);
              }}
              className="w-full px-3 py-2 text-left flex items-center gap-2 text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 shrink-0" />
              <span>Duplicate for Today</span>
            </button>

            {onCopyDetails && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenuTxId(null);
                  onCopyDetails(tx);
                }}
                className="w-full px-3 py-2 text-left flex items-center gap-2 text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
              >
                <ClipboardCopy className="w-3.5 h-3.5 shrink-0" />
                <span>Copy Details</span>
              </button>
            )}

            {onCopyAmount && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenuTxId(null);
                  onCopyAmount(tx);
                }}
                className="w-full px-3 py-2 text-left flex items-center gap-2 text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
              >
                <Hash className="w-3.5 h-3.5 shrink-0" />
                <span>Copy Amount</span>
              </button>
            )}

            {onFindSimilar && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenuTxId(null);
                  onFindSimilar(tx);
                }}
                className="w-full px-3 py-2 text-left flex items-center gap-2 text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
              >
                <SearchCode className="w-3.5 h-3.5 shrink-0" />
                <span>Find Similar</span>
              </button>
            )}

            {canRefund && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenuTxId(null);
                  onRefundTransaction(tx);
                }}
                className="w-full px-3 py-2 text-left flex items-center gap-2 text-[var(--color-positive)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>Record Refund</span>
              </button>
            )}

            {isTrackingOnly && (
              <>
                <div className="my-1 border-t border-[var(--color-divider)]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenuTxId(null);
                    onDeleteTrackingOnlyTransaction(tx);
                  }}
                  className="w-full px-3 py-2 text-left flex items-center gap-2 text-[var(--color-negative)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Delete (Tracking Only)</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderRow = (tx: CashflowTransaction, compact = false, showDateInMeta = true) => {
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
    const isSelected = selectedIds.has(tx.id);
    const categoryText =
      tx.categoryName && tx.subcategoryName && tx.categoryName !== tx.subcategoryName
        ? `${tx.categoryName} › ${tx.subcategoryName}`
        : tx.subcategoryName || tx.categoryName || '';

    return (
      <article
        key={tx.id}
        className={cn(
          'group transition-colors hover:bg-[var(--color-bg-hover)] min-w-0',
          openMenuTxId === tx.id
            ? 'relative z-40 overflow-visible bg-[var(--color-bg-hover)]'
            : '[content-visibility:auto] [contain-intrinsic-size:0_64px]',
          compact ? 'py-2.5 px-3' : 'py-3 px-3 sm:px-4',
          isSelected && 'bg-[var(--color-accent-primary-soft)]/50'
        )}
      >
        <div className="flex items-start justify-between gap-2.5 min-w-0">
          {/* Left: Optional Checkbox + Category/Type Icon + Compact Two-Line Details */}
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            {isSelectMode && (
              <button
                type="button"
                aria-label={isSelected ? 'Deselect transaction' : 'Select transaction'}
                onClick={() => toggleSelectTx(tx.id)}
                className="mt-2 shrink-0 text-[var(--color-accent-primary)] cursor-pointer"
              >
                {isSelected ? (
                  <CheckSquare className="w-4 h-4" />
                ) : (
                  <Square className="w-4 h-4 text-[var(--color-text-dim)]" />
                )}
              </button>
            )}

            <div
              className="w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5"
              style={{
                backgroundColor: meta.softBgVar,
                borderColor: meta.borderVar,
                color: meta.colorVar,
              }}
              aria-hidden="true"
            >
              {renderLeadIcon(tx)}
            </div>

            <div className="min-w-0 flex-1 space-y-0.5">
              <button
                type="button"
                onClick={() => (isSelectMode ? toggleSelectTx(tx.id) : onInspectTransaction(tx))}
                className="text-left text-[13px] sm:text-sm font-semibold text-[var(--color-text-primary)] hover:text-[var(--color-accent-primary)] transition-colors block truncate max-w-full cursor-pointer font-heading leading-snug"
              >
                <HighlightedText text={title} tokens={searchTokens} />
              </button>

              {/* Compact Single Metadata Line */}
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--color-text-muted)] af-tabular-num leading-snug">
                {categoryText && (
                  <span className="truncate max-w-[190px]">
                    <HighlightedText text={categoryText} tokens={searchTokens} />
                  </span>
                )}
                {categoryText && sourceLabel && <span aria-hidden="true">·</span>}
                {sourceLabel && (
                  <span className="truncate max-w-[155px] text-[var(--color-text-secondary)]">
                    <HighlightedText
                      text={
                        isTransfer || isCardPayment || isInvestment
                          ? `${sourceLabel} → ${destLabel || 'Account'}`
                          : sourceLabel
                      }
                      tokens={searchTokens}
                    />
                  </span>
                )}
                {showDateInMeta && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{formatShortLocalDate(tx.date)}</span>
                  </>
                )}
                {tx.sourceTime && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{tx.sourceTime.slice(0, 5)}</span>
                  </>
                )}
                {isTrackingOnly && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span style={{ color: 'var(--color-warning)' }} className="font-medium">
                      Tracking
                    </span>
                  </>
                )}
                {tx.source === 'MONEY_MANAGER' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-[var(--color-accent-primary)]">MM</span>
                  </>
                )}
              </div>

              {/* Smart Split Details */}
              {isExpense && tx.isSplit && tx.splitDetails && (
                <div className="text-[11px] text-[var(--color-text-secondary)] flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-0.5 af-tabular-num">
                  <span className="inline-flex items-center gap-1 font-medium text-[var(--color-warning)]">
                    <Users className="w-3 h-3" />
                    <span>Split {formatRupee(tx.splitDetails.totalAmount)}</span>
                  </span>
                  <span>You {formatRupee(tx.splitDetails.myShare)}</span>
                  {tx.splitDetails.participants && tx.splitDetails.participants.length > 0
                    ? tx.splitDetails.participants.map((p, idx) => {
                        const linkedKb =
                          (p.khatabookEntryId ? khatabookLookup.byId.get(p.khatabookEntryId) : undefined) ||
                          khatabookLookup.byTxAndPerson.get(
                            `${tx.id}::${p.personName.trim().toLowerCase()}`
                          );
                        const isSettled = Boolean(p.isSettled || linkedKb?.isSettled);
                        return (
                          <span key={idx} className="inline-flex items-center gap-1">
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
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] af-tabular-num">
                  {tx.refundDetails && tx.refundDetails.totalRefunded > 0 && (
                    <span style={{ color: 'var(--color-positive)' }} className="font-medium">
                      {tx.refundDetails.remainingRefundable === 0
                        ? `Refunded ${formatRupee(tx.refundDetails.totalRefunded)}`
                        : `${formatRupee(tx.refundDetails.totalRefunded)} refunded · ${formatRupee(tx.refundDetails.remainingRefundable)} left`}
                    </span>
                  )}
                  {tx.cashbackDetails?.enabled && tx.cashbackDetails.amount > 0 && (
                    <span className="text-[var(--color-accent-primary)] font-medium">
                      +{formatRupee(tx.cashbackDetails.amount)} cashback
                    </span>
                  )}
                </div>
              ) : null}
            </div>
          </div>

          {/* Right: Amount + Compact Action Controls */}
          <div className="flex flex-col items-end gap-1 shrink-0">
            <div
              className="text-sm font-semibold af-tabular-num whitespace-nowrap font-heading leading-snug"
              style={{ color: meta.colorVar }}
            >
              {meta.signPrefix}
              {formatRupee(tx.amount)}
            </div>

            <div className="flex items-center gap-0.5 justify-end">
              <button
                type="button"
                id={`cashflow-copy-btn-${tx.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onCopyTransaction(tx);
                }}
                title="Duplicate as new entry for today"
                aria-label="Copy transaction"
                className="min-h-[28px] w-[28px] rounded-lg text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] inline-flex items-center justify-center cursor-pointer transition-colors"
              >
                <Copy className="w-3 h-3" />
              </button>
              <button
                type="button"
                id={`cashflow-inspect-btn-${tx.id}`}
                onClick={() => onInspectTransaction(tx)}
                title="View details and audit trail"
                aria-label="Inspect transaction audit"
                className="min-h-[28px] w-[28px] rounded-lg text-[var(--color-text-dim)] hover:text-[var(--color-accent-primary)] hover:bg-[var(--color-bg-subtle)] inline-flex items-center justify-center cursor-pointer transition-colors"
              >
                <ShieldCheck className="w-3 h-3" />
              </button>
              {canRefund && (
                <button
                  type="button"
                  id={`cashflow-refund-btn-${tx.id}`}
                  onClick={() => onRefundTransaction(tx)}
                  title="Record full or partial refund"
                  aria-label="Refund transaction"
                  className="hidden sm:inline-flex min-h-[28px] w-[28px] rounded-lg text-[var(--color-text-dim)] hover:text-[var(--color-positive)] hover:bg-[var(--color-bg-subtle)] items-center justify-center cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
              {isTrackingOnly && (
                <button
                  type="button"
                  id={`cashflow-delete-btn-${tx.id}`}
                  onClick={() => onDeleteTrackingOnlyTransaction(tx)}
                  title="Delete tracking-only transaction (₹0 balance impact)"
                  aria-label="Delete tracking-only transaction"
                  className="hidden sm:inline-flex min-h-[28px] w-[28px] rounded-lg text-[var(--color-text-dim)] hover:text-[var(--color-negative)] hover:bg-[var(--color-bg-subtle)] items-center justify-center cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
              {renderRowMenu(tx, canRefund, isTrackingOnly)}
            </div>
          </div>
        </div>
      </article>
    );
  };

  const showFilteredSummary =
    transactionFilter === 'actual' &&
    Boolean(filteredOverview) &&
    (isFiltered || Boolean(searchQuery.trim()) || searchScope === 'all' || Boolean(similarContext));

  const showRecentSearches =
    searchFocused && !searchQuery.trim() && !isPrivacyMode && recentSearches.length > 0;

  return (
    <section
      className="af-card rounded-2xl overflow-visible min-w-0"
      data-ui-v2="true"
      aria-label="Transaction ledger"
    >
      {/* Header Toolbar */}
      <div className="p-3.5 sm:p-4 border-b border-[var(--color-divider)] space-y-2.5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <Receipt className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />
            <h2 className="font-heading text-base sm:text-lg font-semibold text-[var(--color-text-primary)] truncate">
              {transactionFilter === 'actual' ? 'Transaction Ledger' : 'Scheduled in Period'}
            </h2>
            <span className="text-xs text-[var(--color-text-muted)] af-tabular-num shrink-0">
              ({transactionFilter === 'actual' ? transactions.length.toLocaleString('en-IN') : occurrences.length})
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {transactionFilter === 'actual' && transactions.length > 0 && (
              <button
                type="button"
                id="cashflow-multiselect-toggle-btn"
                onClick={() => setIsSelectMode((prev) => !prev)}
                className={cn(
                  'min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold border cursor-pointer inline-flex items-center gap-1 transition-colors',
                  isSelectMode
                    ? 'border-[var(--color-accent-primary)] text-[var(--color-accent-primary)] bg-[var(--color-accent-primary-soft)]'
                    : 'border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                )}
                title="Select transactions to copy details, view totals, or export CSV (read-only)"
              >
                <CheckSquare className="w-3 h-3" />
                <span>{isSelectMode ? 'Done' : 'Select'}</span>
              </button>
            )}

            {/* Actual vs Upcoming Switch */}
            <div className="inline-flex items-center p-0.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
              <button
                type="button"
                id="cashflow-filter-actual-btn"
                onClick={() => onTransactionFilterChange('actual')}
                className={cn(
                  'min-h-[32px] px-2.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap',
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
                  'min-h-[32px] px-2.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap',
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

        {/* Actual Ledger Search, Scope, Sort, Filter & 4 Display Mode Switcher */}
        {transactionFilter === 'actual' && (
          <div className="space-y-2.5 min-w-0">
            <div className="flex flex-col md:flex-row gap-2 min-w-0">
              {/* Search input + Scope switch */}
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[var(--color-text-dim)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef as React.RefObject<HTMLInputElement>}
                  type="text"
                  role="searchbox"
                  enterKeyHint="search"
                  id="cashflow-search-input"
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && searchQuery.trim()) {
                      onSaveRecentSearch?.(searchQuery);
                    }
                  }}
                  onChange={(e) => {
                    setVisibleLimit(PAGE_SIZE);
                    onSearchChange(e.target.value);
                  }}
                  placeholder="Search merchant, category, account, month, or amount..."
                  className="w-full min-h-[38px] pl-9 pr-9 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]"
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

                {showRecentSearches && (
                  <div className="mt-1.5 absolute left-0 right-0 top-full z-20 p-2.5 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-bg-elevated)] shadow-lg space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">
                      <span>Recent Searches</span>
                      {onClearRecentSearches && (
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={onClearRecentSearches}
                          className="text-[var(--color-accent-primary)] hover:underline cursor-pointer normal-case"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {recentSearches.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            onSearchChange(term);
                            setSearchFocused(false);
                          }}
                          className="px-2 py-1 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[11px] text-[var(--color-text-primary)] hover:border-[var(--color-accent-primary)] cursor-pointer"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {onSearchScopeChange && (
                  <div
                    role="group"
                    aria-label="Search scope"
                    className="inline-flex items-center p-0.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]"
                  >
                    <button
                      type="button"
                      id="cashflow-scope-period-btn"
                      onClick={() => onSearchScopeChange('period')}
                      className={cn(
                        'min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap',
                        searchScope === 'period'
                          ? 'shadow-sm bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)]'
                          : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                      )}
                    >
                      Period
                    </button>
                    <button
                      type="button"
                      id="cashflow-scope-all-btn"
                      onClick={() => onSearchScopeChange('all')}
                      className={cn(
                        'min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap',
                        searchScope === 'all'
                          ? 'shadow-sm bg-[var(--color-bg-elevated)] text-[var(--color-accent-primary)]'
                          : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                      )}
                    >
                      All Time
                    </button>
                  </div>
                )}

                <select
                  id="cashflow-sort-select"
                  aria-label="Sort transactions"
                  value={sortBy}
                  onChange={(e) => onSortChange(e.target.value as CashflowSortOption)}
                  className="min-h-[38px] px-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs font-medium text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-primary)]"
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
                  className="af-btn-secondary min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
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

            {/* Source Filter Strip + 4 Display Mode Switcher + Day Expand/Collapse */}
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                {(
                  [
                    ['ALL', 'All'],
                    ['AFINITY_NATIVE', 'Native'],
                    ['MONEY_MANAGER', 'Money Manager'],
                    ['TRACKING_ONLY', 'Tracking'],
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
                        'min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors whitespace-nowrap',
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

                {(activeFilterCount > 0 || searchQuery || searchScope === 'all') && (
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="min-h-[30px] px-2 rounded-lg text-[11px] font-semibold text-[var(--color-accent-primary)] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Reset all
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
                {/* 4-Mode Display Switcher */}
                <div
                  id="cashflow-display-mode-switcher"
                  role="tablist"
                  aria-label="Transaction ledger display mode"
                  className="grid grid-cols-4 sm:inline-flex p-0.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] w-full sm:w-auto max-w-full min-w-0"
                >
                  {(['journal', 'editorial', 'terminal', 'category_groups'] as CashflowDisplayMode[]).map(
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
                            'min-h-[32px] px-2 sm:px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap min-w-0',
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

                {displayMode === 'journal' && dayGroups.length > 1 && (
                  <div className="inline-flex items-center gap-1 text-[11px] text-[var(--color-text-muted)]">
                    <button
                      type="button"
                      onClick={expandAllVisibleDays}
                      className="px-2 py-1 rounded-lg hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text-primary)] cursor-pointer font-medium"
                    >
                      Expand all
                    </button>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={collapseAllVisibleDays}
                      className="px-2 py-1 rounded-lg hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text-primary)] cursor-pointer font-medium"
                    >
                      Collapse all
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Similar Transactions Banner */}
            {similarContext && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-accent-primary-soft)] text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <SearchCode className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />
                  <span className="text-[var(--color-text-primary)] truncate">
                    Showing <strong>{similarContext.count.toLocaleString('en-IN')}</strong> similar to{' '}
                    <span className="font-semibold">{similarContext.label}</span>
                  </span>
                </div>
                {onClearSimilar && (
                  <button
                    type="button"
                    onClick={onClearSimilar}
                    className="text-[11px] font-semibold text-[var(--color-accent-primary)] hover:underline cursor-pointer shrink-0"
                  >
                    Exit Similar
                  </button>
                )}
              </div>
            )}

            {/* Filtered Search Summary Strip */}
            {showFilteredSummary && filteredOverview && (
              <div
                id="cashflow-filtered-summary"
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[11px] af-tabular-num"
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[var(--color-text-secondary)]">
                  <span>
                    <strong className="text-[var(--color-text-primary)]">
                      {transactions.length.toLocaleString('en-IN')}
                    </strong>{' '}
                    match{transactions.length === 1 ? '' : 'es'}
                    {searchScope === 'all' ? ' (All Time)' : ''}
                  </span>
                  {dateRangeSummary && (
                    <span className="text-[var(--color-text-muted)]">
                      {formatShortLocalDate(dateRangeSummary.minDate)}
                      {dateRangeSummary.minDate !== dateRangeSummary.maxDate
                        ? ` – ${formatShortLocalDate(dateRangeSummary.maxDate)}`
                        : ''}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-semibold">
                  <span style={{ color: 'var(--color-positive)' }}>
                    +{formatRupee(filteredOverview.incomeTotal)}
                  </span>
                  <span style={{ color: 'var(--color-negative)' }}>
                    −{formatRupee(filteredOverview.expenseTotal)}
                  </span>
                  <span
                    style={{
                      color:
                        filteredOverview.netCashflow >= 0
                          ? 'var(--color-positive)'
                          : 'var(--color-negative)',
                    }}
                  >
                    Net {filteredOverview.netCashflow >= 0 ? '+' : '−'}
                    {formatRupee(Math.abs(filteredOverview.netCashflow))}
                  </span>
                </div>
              </div>
            )}

            {/* Read-Only Multi-Select Bar */}
            {isSelectMode && (
              <div
                id="cashflow-multiselect-bar"
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-bg-elevated)] text-xs af-tabular-num"
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                  <span className="font-semibold text-[var(--color-text-primary)]">
                    {selectedSummary ? selectedSummary.count : 0} selected
                  </span>
                  {selectedSummary && (
                    <>
                      <span style={{ color: 'var(--color-positive)' }}>
                        +{formatRupee(selectedSummary.income)}
                      </span>
                      <span style={{ color: 'var(--color-negative)' }}>
                        −{formatRupee(selectedSummary.expense)}
                      </span>
                      <span className="text-[var(--color-text-secondary)]">
                        Net {selectedSummary.net >= 0 ? '+' : '−'}
                        {formatRupee(Math.abs(selectedSummary.net))}
                      </span>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!selectedSummary || selectedSummary.count === 0}
                    onClick={handleCopySelected}
                    className="af-btn-secondary min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
                  >
                    <Check className="w-3 h-3" />
                    <span>Copy Details</span>
                  </button>
                  <button
                    type="button"
                    disabled={!selectedSummary || selectedSummary.count === 0}
                    onClick={handleExportSelectedCsv}
                    className="af-btn-secondary min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
                  >
                    <Download className="w-3 h-3" />
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>
            )}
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
        <div className="py-12 px-5 text-center space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-center mx-auto text-[var(--color-text-dim)]">
            <Receipt className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="font-heading text-base font-semibold text-[var(--color-text-primary)]">
              {searchQuery || activeFilterCount > 0 || similarContext
                ? 'No matching transactions'
                : `No transactions in ${periodLabel}`}
            </h3>
            <p className="text-xs text-[var(--color-text-muted)] max-w-sm mx-auto">
              {searchQuery && searchScope === 'period'
                ? 'Try switching search scope to All Time or broadening active filters.'
                : searchQuery || activeFilterCount > 0
                ? 'Try clearing your search or broadening the active filters.'
                : 'Record an income or expense entry, or import historical transactions from Money Manager.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {searchQuery && searchScope === 'period' && onSearchScopeChange && (
              <button
                type="button"
                onClick={() => onSearchScopeChange('all')}
                className="min-h-[38px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-accent-primary)',
                  color: 'var(--color-text-inverse)',
                }}
              >
                Search All Time
              </button>
            )}
            {searchQuery || activeFilterCount > 0 || similarContext ? (
              <button
                type="button"
                onClick={onResetFilters}
                className="af-btn-secondary min-h-[38px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Reset Filters
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onAddIncome}
                  className="min-h-[38px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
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
                  className="af-btn-secondary min-h-[38px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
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
                        <HighlightedText text={getTxTitle(tx)} tokens={searchTokens} />
                      </button>
                    </td>
                    <td className="py-2 px-3 text-[var(--color-text-muted)] truncate max-w-[140px]">
                      <HighlightedText
                        text={tx.subcategoryName ? `${tx.categoryName || ''} › ${tx.subcategoryName}` : tx.categoryName || meta.label}
                        tokens={searchTokens}
                      />
                    </td>
                    <td className="py-2 px-3 text-[var(--color-text-secondary)] truncate max-w-[140px]">
                      <HighlightedText
                        text={tx.sourceAccountName || tx.paymentSourceName || '—'}
                        tokens={searchTokens}
                      />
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
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => onCopyTransaction(tx)}
                          title="Duplicate for Today"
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
            // Use full filtered totals map so paginated slices never undercount daily totals
            const dayTotals = fullDailyTotalsMap?.get(group.dateKey) || {
              incomeTotal: group.incomeTotal,
              expenseTotal: group.expenseTotal,
              netCashflow: group.netCashflow,
              transferTotal: group.transferTotal,
              count: group.count,
            };
            const isTruncatedDay = dayTotals.count > group.count;

            return (
              <div key={group.dateKey}>
                <button
                  type="button"
                  onClick={() => toggleDay(group.dateKey)}
                  aria-expanded={!isCollapsed}
                  className="sticky top-0 z-10 w-full px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-left cursor-pointer border-b border-[var(--color-divider)] backdrop-blur-sm hover:bg-[var(--color-bg-hover)] transition-colors"
                  style={{ backgroundColor: 'var(--color-bg-subtle)' }}
                >
                  <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                    {isCollapsed ? (
                      <ChevronRight className="w-3.5 h-3.5 text-[var(--color-text-dim)] shrink-0" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-[var(--color-text-dim)] shrink-0" />
                    )}
                    <span className="font-heading text-xs sm:text-[13px] font-semibold text-[var(--color-text-primary)]">
                      {heading.title}
                    </span>
                    {heading.relativeTag && (
                      <span
                        className="text-[10px] font-semibold uppercase tracking-wider"
                        style={{ color: 'var(--color-accent-primary)' }}
                      >
                        {heading.relativeTag}
                      </span>
                    )}
                    {heading.weekday && (
                      <span className="text-[11px] text-[var(--color-text-muted)]">
                        · {heading.weekday}
                      </span>
                    )}
                    <span className="text-[11px] text-[var(--color-text-dim)] af-tabular-num">
                      · {dayTotals.count}
                      {isTruncatedDay ? ` (${group.count} shown)` : ''}
                    </span>
                    {(isFiltered || Boolean(searchQuery.trim())) && (
                      <span className="text-[10px] font-medium text-[var(--color-text-dim)]">
                        (Filtered)
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5 text-[11px] af-tabular-num font-semibold">
                    {dayTotals.incomeTotal > 0 && (
                      <span style={{ color: 'var(--color-positive)' }}>
                        +{formatRupee(dayTotals.incomeTotal)}
                      </span>
                    )}
                    {dayTotals.expenseTotal > 0 && (
                      <span style={{ color: 'var(--color-negative)' }}>
                        −{formatRupee(dayTotals.expenseTotal)}
                      </span>
                    )}
                    {(dayTotals.incomeTotal > 0 || dayTotals.expenseTotal > 0) && (
                      <span
                        className="hidden sm:inline text-[var(--color-text-muted)] font-medium"
                        title="Daily Net Cashflow (Income − Expenses)"
                      >
                        Net {dayTotals.netCashflow >= 0 ? '+' : '−'}
                        {formatRupee(Math.abs(dayTotals.netCashflow))}
                      </span>
                    )}
                    {dayTotals.incomeTotal === 0 && dayTotals.expenseTotal === 0 && dayTotals.transferTotal > 0 && (
                      <span className="text-[var(--color-text-muted)]">
                        Neutral {formatRupee(dayTotals.transferTotal)}
                      </span>
                    )}
                  </div>
                </button>
                {!isCollapsed && (
                  <div className="divide-y divide-[var(--color-divider)]">
                    {group.transactions.map((tx) => renderRow(tx, true, false))}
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
                    {group.transactions.map((tx) => renderRow(tx, true, true))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="divide-y divide-[var(--color-divider)]">
          {pagedTransactions.map((tx) => renderRow(tx, false, true))}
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
