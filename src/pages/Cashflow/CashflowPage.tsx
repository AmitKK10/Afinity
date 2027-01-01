import React, { Suspense, lazy, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowLeftRight,
  BarChart3,
  Calendar,
  CalendarClock,
  ChevronRight,
  Database,
  FileText,
  GitCompare,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { ErrorBoundary } from '../../components/ui/ErrorBoundary';
import { Modal } from '../../components/ui/Modal';
import { PageSkeleton } from '../../components/ui/PageState';
import { useFinancialData } from '../../context/FinancialDataContext';
import { repository } from '../../services/repository';
import { formatFinancialDate, formatRupee, getGlobalDisplayPreferences } from '../../utils/formatters';
import { formatLocalDateFull } from '../../utils/financialHorizon';
import {
  clearRecentCashflowSearches,
  computeCashflowOverview,
  computeCategorySpendingDistribution,
  computeDailyTotalsMap,
  copyTextSafely,
  exportCashflowTransactionsCsv,
  extractCashflowFacets,
  filterCashflowTransactions,
  findSimilarTransactions,
  formatTransactionAmountText,
  formatTransactionSummaryText,
  getAvailableCashflowYears,
  loadCashflowDisplayMode,
  loadRecentCashflowSearches,
  resolvePeriodDateRange,
  saveCashflowDisplayMode,
  saveRecentCashflowSearch,
  sortCashflowTransactions,
  toLocalDateKey,
  type CashflowDisplayMode,
  type CashflowFilterCriteria,
  type CashflowPeriodPreset,
  type CashflowSortOption,
  type CashflowSourceFilter,
} from '../../utils/cashflowDisplayPrefs';
import {
  generateScheduledOccurrences,
  getEffectiveRecurringCommitments,
  isOccurrenceAlreadyRecorded,
} from '../../services/recurringCommitmentsService';
import type {
  CashflowTransaction,
  CategoryBudget,
  CreditCard,
  FinancialGoal,
  KhatabookEntry,
  ScheduledEventOccurrence,
} from '../../types';
import type { MoneyManagerParseResult } from '../../services/moneyManagerParser';
import type { FinancialStateComparison } from '../../services/moneyManagerImportService';
import type { InitialExpenseValues } from '../../components/cashflow/AddExpenseModal';
import type { InitialIncomeValues } from '../../components/cashflow/AddIncomeModal';
import type { InitialTransferValues } from '../../components/cashflow/TransferMoneyModal';
import type { InitialCardPaymentValues } from '../../components/forms/RecordCardPaymentModal';
import type { InitialInvestmentContributionValues } from '../../components/cashflow/RecordInvestmentModal';
import { CashflowHero } from '../../components/cashflow/CashflowHero';
import { CashflowMonthlyOverview } from '../../components/cashflow/CashflowMonthlyOverview';
import { CashflowTransactionLedger } from '../../components/cashflow/CashflowTransactionLedger';
import { CashflowSpendingCard } from '../../components/cashflow/CashflowSpendingCard';
import { BudgetProgressCard } from '../../components/cashflow/BudgetProgressCard';
import { FinancialGoalsCard } from '../../components/cashflow/FinancialGoalsCard';
import { cn } from '../../utils/cn';

// Lazy-load secondary views and heavy workflow modals so opening Cashflow never parses/mounts unused trees
const CashflowAnalyticsView = lazy(() =>
  import('../../components/cashflow/intelligence/CashflowIntelligenceView').then((m) => ({ default: m.CashflowIntelligenceView }))
);
const CashflowReportStudio = lazy(() =>
  import('../../components/cashflow/intelligence/CashflowReportStudio').then((m) => ({ default: m.CashflowReportStudio }))
);
const CashflowUpcomingView = lazy(() =>
  import('../../components/cashflow/CashflowUpcomingView').then((m) => ({ default: m.CashflowUpcomingView }))
);
const CashflowFilterSheet = lazy(() =>
  import('../../components/cashflow/CashflowFilterSheet').then((m) => ({ default: m.CashflowFilterSheet }))
);
const CashflowConfirmModal = lazy(() =>
  import('../../components/cashflow/CashflowConfirmModal').then((m) => ({ default: m.CashflowConfirmModal }))
);
const AddExpenseModal = lazy(() =>
  import('../../components/cashflow/AddExpenseModal').then((m) => ({ default: m.AddExpenseModal }))
);
const AddIncomeModal = lazy(() =>
  import('../../components/cashflow/AddIncomeModal').then((m) => ({ default: m.AddIncomeModal }))
);
const TransferMoneyModal = lazy(() =>
  import('../../components/cashflow/TransferMoneyModal').then((m) => ({ default: m.TransferMoneyModal }))
);
const RecordCardPaymentModal = lazy(() =>
  import('../../components/forms/RecordCardPaymentModal').then((m) => ({ default: m.RecordCardPaymentModal }))
);
const KhatabookSettlementModal = lazy(() =>
  import('../../components/khatabook/KhatabookSettlementModal').then((m) => ({ default: m.KhatabookSettlementModal }))
);
const RefundExpenseModal = lazy(() =>
  import('../../components/cashflow/RefundExpenseModal').then((m) => ({ default: m.RefundExpenseModal }))
);
const EditTrackingOnlyTransactionModal = lazy(() =>
  import('../../components/cashflow/EditTrackingOnlyTransactionModal').then((m) => ({ default: m.EditTrackingOnlyTransactionModal }))
);
const ManageRecurringCommitmentsModal = lazy(() =>
  import('../../components/cashflow/ManageRecurringCommitmentsModal').then((m) => ({ default: m.ManageRecurringCommitmentsModal }))
);
const TransactionAuditInspectorModal = lazy(() =>
  import('../../components/cashflow/TransactionAuditInspectorModal').then((m) => ({ default: m.TransactionAuditInspectorModal }))
);
const BudgetCommandCenterModal = lazy(() =>
  import('../../components/cashflow/BudgetCommandCenterModal').then((m) => ({ default: m.BudgetCommandCenterModal }))
);
const CategoryBudgetFormModal = lazy(() =>
  import('../../components/cashflow/CategoryBudgetFormModal').then((m) => ({ default: m.CategoryBudgetFormModal }))
);
const FinancialGoalsHubModal = lazy(() =>
  import('../../components/cashflow/FinancialGoalsHubModal').then((m) => ({ default: m.FinancialGoalsHubModal }))
);
const FinancialGoalFormModal = lazy(() =>
  import('../../components/cashflow/FinancialGoalFormModal').then((m) => ({ default: m.FinancialGoalFormModal }))
);
const RecordInvestmentModal = lazy(() =>
  import('../../components/cashflow/RecordInvestmentModal').then((m) => ({ default: m.RecordInvestmentModal }))
);
const MoneyManagerImportModal = lazy(() =>
  import('../../components/cashflow/MoneyManagerImportModal').then((m) => ({ default: m.MoneyManagerImportModal }))
);
const MoneyManagerReconciliationModal = lazy(() =>
  import('../../components/cashflow/MoneyManagerReconciliationModal').then((m) => ({ default: m.MoneyManagerReconciliationModal }))
);

interface CashflowPageProps {
  onToast?: (message: string) => void;
  initialTab?: 'transactions' | 'analytics' | 'comparison' | 'annual' | 'reports' | 'upcoming';
}

export const CashflowPage: React.FC<CashflowPageProps> = ({ onToast, initialTab }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const urlTab =
    searchParams.get('tab') ||
    searchParams.get('view') ||
    (location.pathname.includes('/comparison')
      ? 'comparison'
      : location.pathname.includes('/annual')
      ? 'annual'
      : location.pathname.includes('/reports')
      ? 'reports'
      : location.pathname.includes('/analytics')
      ? 'analytics'
      : location.pathname.includes('/upcoming')
      ? 'upcoming'
      : null);

  type CashflowTabId = 'transactions' | 'analytics' | 'comparison' | 'annual' | 'reports' | 'upcoming';

  const [activeTab, setActiveTab] = useState<CashflowTabId>(() => {
    const candidate = urlTab || initialTab;
    if (
      candidate === 'upcoming' ||
      candidate === 'analytics' ||
      candidate === 'comparison' ||
      candidate === 'annual' ||
      candidate === 'reports'
    ) {
      return candidate;
    }
    return 'transactions';
  });

  useEffect(() => {
    if (location.pathname.includes('/comparison') || initialTab === 'comparison') {
      setActiveTab('comparison');
    } else if (location.pathname.includes('/annual') || initialTab === 'annual') {
      setActiveTab('annual');
    } else if (location.pathname.includes('/reports') || initialTab === 'reports') {
      setActiveTab('reports');
    } else if (location.pathname.includes('/upcoming') || initialTab === 'upcoming') {
      setActiveTab('upcoming');
    } else if (location.pathname.includes('/analytics') || initialTab === 'analytics') {
      setActiveTab('analytics');
    } else if (location.pathname === '/cashflow' && !urlTab) {
      setActiveTab('transactions');
    }
  }, [location.pathname, initialTab, urlTab]);

  const {
    cashflowTransactions,
    transactionCategories,
    khatabookEntries,
    auditEvents,
    balanceHistory,
    recurringCommitments,
    skippedOccurrences,
    markOccurrenceSkipped,
    creditCards,
    sips,
    bankAccounts,
    resetAndSeedSmartSplitTestData,
    saveCategoryBudget,
    settings,
    updateUserSettings,
    refreshAllData,
  } = useFinancialData();

  const isPrivacyMode = Boolean(getGlobalDisplayPreferences().privacyMode);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Persisted Ledger Display Mode (4 modes — defaults to Daily Journal for fresh preferences)
  const [displayMode, setDisplayMode] = useState<CashflowDisplayMode>(() => loadCashflowDisplayMode());
  const handleDisplayModeChange = useCallback((mode: CashflowDisplayMode) => {
    setDisplayMode(mode);
    saveCashflowDisplayMode(mode);
  }, []);

  // Compact header: monthly insights collapsed by default so Daily Ledger sits near the top
  const [isDetailsExpanded, setIsDetailsExpanded] = useState<boolean>(false);

  // Reporting Period State
  const [periodPreset, setPeriodPreset] = useState<CashflowPeriodPreset>(() => {
    const startParam = searchParams.get('start');
    const endParam = searchParams.get('end');
    if (startParam || endParam) return 'custom';
    return 'this_month';
  });
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [customStartDate, setCustomStartDate] = useState<string>(() => searchParams.get('start') || '');
  const [customEndDate, setCustomEndDate] = useState<string>(() => searchParams.get('end') || '');

  // Actual vs Upcoming toggle within Ledger
  const [transactionFilter, setTransactionFilter] = useState<'actual' | 'upcoming'>('actual');

  // Search, Scope, Recent Searches, Filters & Sorting
  const [searchQuery, setSearchQuery] = useState<string>(() => searchParams.get('search') || '');
  const [searchScope, setSearchScope] = useState<'period' | 'all'>('period');
  const [recentSearches, setRecentSearches] = useState<string[]>(() => loadRecentCashflowSearches());
  const previousScopePresetRef = useRef<{ preset: CashflowPeriodPreset; start: string; end: string } | null>(null);

  const [sourceFilter, setSourceFilter] = useState<CashflowSourceFilter>('ALL');
  const [typeFilter, setTypeFilter] = useState<CashflowFilterCriteria['typeFilter']>(() => {
    const t = searchParams.get('type');
    if (t === 'INCOME' || t === 'EXPENSE' || t === 'TRANSFER' || t === 'CARD_PAYMENT' || t === 'INVESTMENT' || t === 'REFUNDED' || t === 'CASHBACK' || t === 'SMART_SPLIT') {
      return t;
    }
    return 'ALL';
  });
  const [categoryFilter, setCategoryFilter] = useState<string>(() => searchParams.get('category') || 'ALL');
  const [subcategoryFilter, setSubcategoryFilter] = useState<string>(() => searchParams.get('subcategory') || 'ALL');
  const [accountFilter, setAccountFilter] = useState<string>(() => searchParams.get('account') || 'ALL');
  const [batchFilter, setBatchFilter] = useState<string>('ALL');
  const [minAmount, setMinAmount] = useState<string>('');
  const [maxAmount, setMaxAmount] = useState<string>('');
  const [sortBy, setSortBy] = useState<CashflowSortOption>('newest');
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState<boolean>(false);

  // Drill-down from Cashflow Analytics & Similar Transactions state
  const [fromAnalytics, setFromAnalytics] = useState<boolean>(() => searchParams.get('from') === 'analytics');
  const [similarContext, setSimilarContext] = useState<{ label: string; ids: Set<string>; count: number } | null>(null);

  // Sync URL query params when navigating from Cashflow Analytics drill-downs
  useEffect(() => {
    const fromParam = searchParams.get('from');
    const qCat = searchParams.get('category');
    const qSub = searchParams.get('subcategory');
    const qAcc = searchParams.get('account');
    const qType = searchParams.get('type');
    const qStart = searchParams.get('start');
    const qEnd = searchParams.get('end');
    const qSearch = searchParams.get('search');
    if (!fromParam && !qCat && !qSub && !qAcc && !qType && !qStart && !qEnd && !qSearch) return;
    setFromAnalytics(fromParam === 'analytics');
    if (qCat) setCategoryFilter(qCat);
    if (qSub) setSubcategoryFilter(qSub);
    if (qAcc) setAccountFilter(qAcc);
    if (
      qType === 'INCOME' ||
      qType === 'EXPENSE' ||
      qType === 'TRANSFER' ||
      qType === 'CARD_PAYMENT' ||
      qType === 'INVESTMENT' ||
      qType === 'REFUNDED' ||
      qType === 'CASHBACK' ||
      qType === 'SMART_SPLIT'
    ) {
      setTypeFilter(qType);
    }
    if (qSearch !== null) setSearchQuery(qSearch);
    if (qStart || qEnd) {
      setPeriodPreset('custom');
      setCustomStartDate(qStart || '');
      setCustomEndDate(qEnd || '');
    }
    setActiveTab('transactions');
    setTransactionFilter('actual');
  }, [searchParams]);

  // Modal States
  const [isAddExpenseModalOpen, setIsAddExpenseModalOpen] = useState(false);
  const [isAddIncomeModalOpen, setIsAddIncomeModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isPayCardModalOpen, setIsPayCardModalOpen] = useState(false);
  const [isManageCommitmentsOpen, setIsManageCommitmentsOpen] = useState(false);
  const [isBudgetCommandCenterOpen, setIsBudgetCommandCenterOpen] = useState(false);
  const [isAddBudgetModalOpen, setIsAddBudgetModalOpen] = useState(false);
  const [budgetToEdit, setBudgetToEdit] = useState<CategoryBudget | null>(null);
  const [isFinancialGoalsHubOpen, setIsFinancialGoalsHubOpen] = useState(false);
  const [isAddGoalModalOpen, setIsAddGoalModalOpen] = useState(false);
  const [goalToEdit, setGoalToEdit] = useState<FinancialGoal | null>(null);
  const [isRecordInvestmentModalOpen, setIsRecordInvestmentModalOpen] = useState(false);
  const [isResetTestModalOpen, setIsResetTestModalOpen] = useState(false);
  const [isResettingTest, setIsResettingTest] = useState(false);

  // Safe Tracking-Only Delete Confirmation
  const [deletingTx, setDeletingTx] = useState<CashflowTransaction | null>(null);
  const [isDeletingTx, setIsDeletingTx] = useState(false);

  // Pre-fill Initial Values
  const [expenseInitialValues, setExpenseInitialValues] = useState<InitialExpenseValues | null>(null);
  const [incomeInitialValues, setIncomeInitialValues] = useState<InitialIncomeValues | null>(null);
  const [transferInitialValues, setTransferInitialValues] = useState<InitialTransferValues | null>(null);
  const [cardPaymentInitialValues, setCardPaymentInitialValues] = useState<InitialCardPaymentValues | null>(null);
  const [initialInvestmentValues, setInitialInvestmentValues] = useState<InitialInvestmentContributionValues | null>(null);
  const [selectedCardForPayment, setSelectedCardForPayment] = useState<CreditCard | null>(null);

  const [settleEntry, setSettleEntry] = useState<KhatabookEntry | null>(null);
  const [refundingTransaction, setRefundingTransaction] = useState<CashflowTransaction | null>(null);
  const [editingTrackingTx, setEditingTrackingTx] = useState<CashflowTransaction | null>(null);
  const [inspectingTransaction, setInspectingTransaction] = useState<CashflowTransaction | null>(null);

  // MM-01 Historical Import & Reconciliation
  const [isMmImportModalOpen, setIsMmImportModalOpen] = useState(false);
  const [isMmReconModalOpen, setIsMmReconModalOpen] = useState(false);
  const [mmReconParseResult, setMmReconParseResult] = useState<MoneyManagerParseResult | null>(null);
  const [mmReconBalanceCmp, setMmReconBalanceCmp] = useState<FinancialStateComparison | undefined>(undefined);

  const defaultRecordingMode = settings?.defaultCashflowRecordingMode ?? 'TRACKING_ONLY';

  const handleToggleDefaultRecordingMode = async (nextMode: 'TRACKING_ONLY' | 'LINKED_ACCOUNTING') => {
    try {
      await updateUserSettings({ defaultCashflowRecordingMode: nextMode });
      onToast?.(
        nextMode === 'TRACKING_ONLY'
          ? 'New manual Cashflow entries now default to Tracking Only (₹0 balance impact).'
          : 'New manual Cashflow entries now default to Linked Accounting. Existing records remain unchanged.'
      );
    } catch (err: any) {
      onToast?.(err?.message || 'Unable to update recording mode.');
    }
  };

  // Stable reference date for local calendar computations
  const todayRef = useMemo(() => new Date(), []);

  const dateRange = useMemo(
    () =>
      resolvePeriodDateRange(periodPreset, selectedDate, customStartDate, customEndDate, todayRef),
    [periodPreset, selectedDate, customStartDate, customEndDate, todayRef]
  );

  // Previous month range for honest period-over-period comparisons
  const previousMonthRange = useMemo(() => {
    if (periodPreset !== 'this_month' && periodPreset !== 'prev_month') return null;
    const anchor =
      periodPreset === 'prev_month'
        ? new Date(todayRef.getFullYear(), todayRef.getMonth() - 2, 1)
        : new Date(selectedDate.getFullYear(), selectedDate.getMonth() - 1, 1);
    return resolvePeriodDateRange('this_month', anchor, '', '', todayRef);
  }, [periodPreset, selectedDate, todayRef]);

  const handlePrevMonth = () => {
    setPeriodPreset('this_month');
    setSelectedDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setPeriodPreset('this_month');
    setSelectedDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleResetCurrentMonth = () => {
    setPeriodPreset('this_month');
    setSelectedDate(new Date());
  };

  const availableYears = useMemo(
    () => getAvailableCashflowYears(cashflowTransactions || [], todayRef.getFullYear()),
    [cashflowTransactions, todayRef]
  );

  const handleSelectMonthYear = useCallback((year: number, monthIndex: number) => {
    setSearchScope('period');
    setPeriodPreset('this_month');
    setSelectedDate(new Date(year, monthIndex, 1));
  }, []);

  const handleSearchScopeChange = useCallback(
    (nextScope: 'period' | 'all') => {
      if (nextScope === 'all' && searchScope === 'period') {
        previousScopePresetRef.current = {
          preset: periodPreset,
          start: customStartDate,
          end: customEndDate,
        };
      } else if (nextScope === 'period' && previousScopePresetRef.current) {
        const prev = previousScopePresetRef.current;
        setPeriodPreset(prev.preset);
        setCustomStartDate(prev.start);
        setCustomEndDate(prev.end);
        previousScopePresetRef.current = null;
      }
      setSearchScope(nextScope);
    },
    [searchScope, periodPreset, customStartDate, customEndDate]
  );

  const handleSaveRecentSearch = useCallback(
    (query: string) => {
      const next = saveRecentCashflowSearch(query, isPrivacyMode);
      setRecentSearches(next);
    },
    [isPrivacyMode]
  );

  const handleClearRecentSearches = useCallback(() => {
    clearRecentCashflowSearches();
    setRecentSearches([]);
  }, []);

  const handleFocusSearch = useCallback(() => {
    setActiveTab('transactions');
    setTransactionFilter('actual');
    setTimeout(() => {
      searchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      searchInputRef.current?.focus();
    }, 60);
  }, []);

  const handleCopyDetails = useCallback(
    async (tx: CashflowTransaction) => {
      const text = formatTransactionSummaryText(tx, { privacyMode: isPrivacyMode });
      const ok = await copyTextSafely(text);
      onToast?.(
        ok
          ? isPrivacyMode
            ? 'Copied redacted transaction summary (Privacy Mode).'
            : 'Transaction details copied to clipboard.'
          : 'Unable to copy to clipboard.'
      );
    },
    [isPrivacyMode, onToast]
  );

  const handleCopyAmount = useCallback(
    async (tx: CashflowTransaction) => {
      const text = formatTransactionAmountText(tx, { privacyMode: isPrivacyMode });
      const ok = await copyTextSafely(text);
      onToast?.(
        ok
          ? isPrivacyMode
            ? 'Copied masked amount (Privacy Mode).'
            : `Copied ${text}.`
          : 'Unable to copy amount.'
      );
    },
    [isPrivacyMode, onToast]
  );

  const handleCopyMultipleDetails = useCallback(
    async (text: string, count: number) => {
      const ok = await copyTextSafely(text);
      onToast?.(
        ok
          ? `Copied details for ${count} transaction${count === 1 ? '' : 's'}.`
          : 'Unable to copy selected details.'
      );
    },
    [onToast]
  );

  const handleFindSimilar = useCallback(
    (tx: CashflowTransaction) => {
      const result = findSimilarTransactions(tx, cashflowTransactions || []);
      setSimilarContext({
        label: result.queryHint || tx.categoryName || 'Transaction',
        ids: new Set(result.matches.map((m) => m.id)),
        count: result.matches.length,
      });
      handleSearchScopeChange('all');
      setActiveTab('transactions');
      setTransactionFilter('actual');
      onToast?.(
        `Found ${result.matches.length.toLocaleString('en-IN')} similar transaction${result.matches.length === 1 ? '' : 's'}.`
      );
    },
    [cashflowTransactions, handleSearchScopeChange, onToast]
  );

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setSourceFilter('ALL');
    setTypeFilter('ALL');
    setCategoryFilter('ALL');
    setSubcategoryFilter('ALL');
    setAccountFilter('ALL');
    setBatchFilter('ALL');
    setMinAmount('');
    setMaxAmount('');
    setSimilarContext(null);
    if (searchScope === 'all') handleSearchScopeChange('period');
  }, [searchScope, handleSearchScopeChange]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (sourceFilter !== 'ALL') count += 1;
    if (typeFilter !== 'ALL') count += 1;
    if (categoryFilter !== 'ALL') count += 1;
    if (subcategoryFilter !== 'ALL') count += 1;
    if (accountFilter !== 'ALL') count += 1;
    if (batchFilter !== 'ALL') count += 1;
    if (minAmount.trim() !== '') count += 1;
    if (maxAmount.trim() !== '') count += 1;
    return count;
  }, [sourceFilter, typeFilter, categoryFilter, subcategoryFilter, accountFilter, batchFilter, minAmount, maxAmount]);

  const deferredSearchQuery = useDeferredValue(searchQuery);

  // Single-pass facet extraction; build sorted dropdown sets only when Filter Sheet is open
  const facets = useMemo(
    () => extractCashflowFacets(cashflowTransactions || [], categoryFilter, isFilterSheetOpen),
    [cashflowTransactions, categoryFilter, isFilterSheetOpen]
  );
  const availableCategories = facets.availableCategories;
  const availableSubcategories = facets.availableSubcategories;
  const availableAccounts = facets.availableAccounts;
  const mmImportedCount = facets.mmImportedCount;

  const availableBatches = useMemo(() => {
    const batches = settings?.moneyManagerImportBatches || [];
    return batches.map((b) => ({
      id: b.batchId,
      label: `${b.fileName} (${b.recordCount.toLocaleString('en-IN')})`,
    }));
  }, [settings?.moneyManagerImportBatches]);

  // Filter & Sort transactions (respects global All Time search scope and Find Similar)
  const filterCriteria: CashflowFilterCriteria = useMemo(
    () => ({
      startDate: searchScope === 'all' ? '' : dateRange.startDate,
      endDate: searchScope === 'all' ? '' : dateRange.endDate,
      sourceFilter,
      typeFilter,
      categoryFilter,
      subcategoryFilter,
      accountFilter,
      batchFilter,
      minAmount,
      maxAmount,
      searchQuery: deferredSearchQuery,
    }),
    [
      searchScope,
      dateRange.startDate,
      dateRange.endDate,
      sourceFilter,
      typeFilter,
      categoryFilter,
      subcategoryFilter,
      accountFilter,
      batchFilter,
      minAmount,
      maxAmount,
      deferredSearchQuery,
    ]
  );

  const filteredTransactions = useMemo(() => {
    const base = filterCashflowTransactions(cashflowTransactions || [], filterCriteria);
    if (similarContext) {
      return base.filter((tx) => similarContext.ids.has(tx.id));
    }
    return base;
  }, [cashflowTransactions, filterCriteria, similarContext]);

  const sortedTransactions = useMemo(
    () => sortCashflowTransactions(filteredTransactions, sortBy),
    [filteredTransactions, sortBy]
  );

  // Full-period/full-filtered daily totals independent of pagination slices
  const fullDailyTotalsMap = useMemo(
    () => computeDailyTotalsMap(sortedTransactions),
    [sortedTransactions]
  );

  const dateRangeSummary = useMemo(() => {
    if (sortedTransactions.length === 0) return null;
    let minDate = String(sortedTransactions[0].date || '').slice(0, 10);
    let maxDate = minDate;
    for (let i = 1; i < sortedTransactions.length; i++) {
      const d = String(sortedTransactions[i].date || '').slice(0, 10);
      if (d && d < minDate) minDate = d;
      if (d && d > maxDate) maxDate = d;
    }
    return minDate && maxDate ? { minDate, maxDate } : null;
  }, [sortedTransactions]);

  // Overview stats for active period & previous month comparison
  const overview = useMemo(
    () => computeCashflowOverview(filteredTransactions),
    [filteredTransactions]
  );

  const previousOverview = useMemo(() => {
    if (!previousMonthRange) return null;
    const prevTxs = filterCashflowTransactions(cashflowTransactions || [], {
      startDate: previousMonthRange.startDate,
      endDate: previousMonthRange.endDate,
      sourceFilter,
      typeFilter: 'ALL',
      categoryFilter: 'ALL',
      subcategoryFilter: 'ALL',
      accountFilter: 'ALL',
      batchFilter: 'ALL',
      searchQuery: '',
    });
    if (prevTxs.length === 0) return null;
    return computeCashflowOverview(prevTxs);
  }, [cashflowTransactions, previousMonthRange, sourceFilter]);

  const spendingDistribution = useMemo(
    () => computeCategorySpendingDistribution(filteredTransactions),
    [filteredTransactions]
  );

  // Scheduled Occurrences — computed once for current month and reused when active period matches
  const currentMonthWindow = useMemo(() => {
    const y = todayRef.getFullYear();
    const m = todayRef.getMonth();
    const start = `${y}-${String(m + 1).padStart(2, '0')}-01`;
    const lastDay = new Date(y, m + 1, 0).getDate();
    const end = `${y}-${String(m + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    return { start, end };
  }, [todayRef]);

  const currentMonthOccurrences = useMemo<ScheduledEventOccurrence[]>(() => {
    const commitments = getEffectiveRecurringCommitments({ recurringCommitments } as any);
    return generateScheduledOccurrences({
      commitments,
      sips: sips || [],
      creditCards: creditCards || [],
      bankAccounts: bankAccounts || [],
      cashflowTransactions: cashflowTransactions || [],
      skippedOccurrences: skippedOccurrences || {},
      startDate: currentMonthWindow.start,
      endDate: currentMonthWindow.end,
      refDate: todayRef,
    });
  }, [recurringCommitments, sips, creditCards, bankAccounts, cashflowTransactions, skippedOccurrences, currentMonthWindow, todayRef]);

  const pendingUpcomingOccurrences = useMemo<ScheduledEventOccurrence[]>(
    () => currentMonthOccurrences.filter((o) => o.status === 'UPCOMING' || o.status === 'DUE'),
    [currentMonthOccurrences]
  );

  const periodOccurrences = useMemo<ScheduledEventOccurrence[]>(() => {
    if (!dateRange.startDate || !dateRange.endDate) return pendingUpcomingOccurrences;
    if (dateRange.startDate === currentMonthWindow.start && dateRange.endDate === currentMonthWindow.end) {
      return currentMonthOccurrences;
    }
    const commitments = getEffectiveRecurringCommitments({ recurringCommitments } as any);
    return generateScheduledOccurrences({
      commitments,
      sips: sips || [],
      creditCards: creditCards || [],
      bankAccounts: bankAccounts || [],
      cashflowTransactions: cashflowTransactions || [],
      skippedOccurrences: skippedOccurrences || {},
      startDate: dateRange.startDate,
      endDate: dateRange.endDate,
      refDate: todayRef,
    });
  }, [
    dateRange.startDate,
    dateRange.endDate,
    currentMonthWindow,
    currentMonthOccurrences,
    pendingUpcomingOccurrences,
    recurringCommitments,
    sips,
    creditCards,
    bankAccounts,
    cashflowTransactions,
    skippedOccurrences,
    todayRef,
  ]);

  // Duplicate Protection for Scheduled Occurrences
  const handleDuplicateCheck = (occ: ScheduledEventOccurrence): boolean => {
    if (isOccurrenceAlreadyRecorded(occ, cashflowTransactions || [])) {
      onToast?.('This scheduled occurrence has already been recorded.');
      const linkedTx = (cashflowTransactions || []).find(
        (tx) =>
          tx.id === occ.linkedTransactionId ||
          (tx.scheduledEventId && tx.scheduledEventId === occ.id) ||
          (tx.recurringCommitmentId &&
            tx.recurringCommitmentId === occ.commitmentId &&
            (tx.occurrenceDate === occ.date || tx.date === occ.date))
      );
      if (linkedTx) setInspectingTransaction(linkedTx);
      return true;
    }
    return false;
  };

  const handleQuickSkip = async (occ: ScheduledEventOccurrence) => {
    try {
      await markOccurrenceSkipped(occ.id, 'Skipped via Cashflow');
      onToast?.(`Skipped occurrence: ${occ.name}`);
    } catch (err) {
      console.error('Failed to skip occurrence:', err);
      onToast?.('Failed to skip occurrence');
    }
  };

  const handleRecordExpenseFromUpcoming = (occ: ScheduledEventOccurrence) => {
    if (handleDuplicateCheck(occ)) return;
    setExpenseInitialValues({
      categoryId: occ.categoryId,
      subcategoryId: occ.subcategoryId,
      amount: occ.amount,
      date: occ.date,
      paymentSourceType: occ.sourceType,
      paymentSourceId: occ.sourceId,
      merchant: occ.name,
      notes: occ.notes,
      recurringCommitmentId: occ.commitmentId,
      scheduledEventId: occ.id,
      occurrenceDate: occ.date,
    });
    setIsAddExpenseModalOpen(true);
  };

  const handleRecordIncomeFromUpcoming = (occ: ScheduledEventOccurrence) => {
    if (handleDuplicateCheck(occ)) return;
    setIncomeInitialValues({
      categoryId: occ.categoryId,
      subcategoryId: occ.subcategoryId,
      amount: occ.amount,
      date: occ.date,
      paymentSourceType:
        occ.destinationType === 'credit_card' ? undefined : (occ.destinationType as any),
      paymentSourceId: occ.destinationId,
      description: occ.name,
      notes: occ.notes,
      recurringCommitmentId: occ.commitmentId,
      scheduledEventId: occ.id,
      occurrenceDate: occ.date,
    });
    setIsAddIncomeModalOpen(true);
  };

  const handleRecordTransferFromUpcoming = (occ: ScheduledEventOccurrence) => {
    if (handleDuplicateCheck(occ)) return;
    setTransferInitialValues({
      fromEntityType: occ.sourceType as any,
      fromEntityId: occ.sourceId,
      toEntityType: occ.destinationType as any,
      toEntityId: occ.destinationId,
      amount: occ.amount,
      date: occ.date,
      notes: occ.notes,
      recurringCommitmentId: occ.commitmentId,
      scheduledEventId: occ.id,
      occurrenceDate: occ.date,
    });
    setIsTransferModalOpen(true);
  };

  const handleRecordCardPaymentFromUpcoming = (occ: ScheduledEventOccurrence) => {
    if (handleDuplicateCheck(occ)) return;
    const cardId = occ.linkedCardId || occ.destinationId;
    const card = (creditCards || []).find((c) => c.id === cardId) || null;
    setSelectedCardForPayment(card);
    setCardPaymentInitialValues({
      cardId,
      amount: occ.amount,
      paymentDate: occ.date,
      sourceAccountId: occ.sourceId,
      notes: occ.notes,
      recurringCommitmentId: occ.commitmentId,
      scheduledEventId: occ.id,
      occurrenceDate: occ.date,
    });
    setIsPayCardModalOpen(true);
  };

  const handleRecordInvestmentFromUpcoming = (occ: ScheduledEventOccurrence) => {
    if (handleDuplicateCheck(occ)) return;
    const rawSipId =
      occ.linkedSipId ||
      (occ.commitmentId?.startsWith('rc_sip_')
        ? occ.commitmentId.slice('rc_sip_'.length)
        : undefined);

    setInitialInvestmentValues({
      sipId: rawSipId,
      amount: occ.amount,
      date: occ.date,
      sourceType: (occ.sourceType as any) || 'bank',
      sourceId: occ.sourceId,
      recurringCommitmentId: occ.commitmentId,
      scheduledEventId: occ.id,
      occurrenceDate: occ.date,
      notes: occ.notes || `Scheduled SIP: ${occ.name}`,
    });
    setIsRecordInvestmentModalOpen(true);
  };

  const handleRecordAnyOccurrence = (occ: ScheduledEventOccurrence) => {
    if (occ.type === 'INCOME') handleRecordIncomeFromUpcoming(occ);
    else if (occ.type === 'TRANSFER') handleRecordTransferFromUpcoming(occ);
    else if (occ.type === 'CARD_PAYMENT') handleRecordCardPaymentFromUpcoming(occ);
    else if (occ.type === 'SIP') handleRecordInvestmentFromUpcoming(occ);
    else handleRecordExpenseFromUpcoming(occ);
  };

  // Safe Quick Copy / Duplicate (NEVER copies IDs, audit records, transfer/refund/cashback/occurrence links)
  const handleCopyTransaction = (tx: CashflowTransaction) => {
    const todayStr = toLocalDateKey(new Date());
    const preservedMode = tx.balanceImpactMode === 'TRACKING_ONLY' ? 'TRACKING_ONLY' : undefined;

    switch (tx.type) {
      case 'EXPENSE': {
        let cleanParticipants: { personName: string; share: number }[] | undefined;
        if (tx.isSplit) {
          if (tx.splitDetails?.participants && tx.splitDetails.participants.length > 0) {
            cleanParticipants = tx.splitDetails.participants.map((p) => ({
              personName: p.personName,
              share: p.share,
            }));
          } else if (tx.splitDetails?.personName && tx.splitDetails?.theirShare) {
            cleanParticipants = [
              { personName: tx.splitDetails.personName, share: tx.splitDetails.theirShare },
            ];
          }
        }
        setExpenseInitialValues({
          categoryId: tx.categoryId,
          subcategoryId: tx.subcategoryId,
          amount: tx.isSplit
            ? tx.totalAmount || tx.splitDetails?.totalAmount || tx.amount
            : tx.amount,
          date: todayStr,
          paymentSourceType: tx.paymentSourceType === 'external' ? 'bank' : tx.paymentSourceType,
          paymentSourceId: tx.paymentSourceId,
          merchant: tx.merchant || tx.description || '',
          notes: tx.notes || '',
          isSplit: Boolean(tx.isSplit),
          totalAmount: tx.totalAmount || tx.splitDetails?.totalAmount,
          myShare: tx.isSplit
            ? tx.splitDetails?.myShare !== undefined
              ? tx.splitDetails.myShare
              : tx.amount
            : undefined,
          participants: cleanParticipants,
          copiedFromTransactionId: tx.id,
          balanceImpactMode: preservedMode,
        });
        setIsAddExpenseModalOpen(true);
        break;
      }
      case 'INCOME': {
        setIncomeInitialValues({
          categoryId: tx.categoryId,
          subcategoryId: tx.subcategoryId,
          amount: tx.amount,
          date: todayStr,
          paymentSourceType: ((tx.destinationType === 'credit_card' || tx.destinationType === 'external'
            ? 'bank'
            : tx.destinationType) ||
            (tx.paymentSourceType === 'credit_card' || tx.paymentSourceType === 'external'
              ? 'bank'
              : tx.paymentSourceType) ||
            'bank') as 'wallet' | 'cash' | 'bank',
          paymentSourceId: tx.destinationId || tx.paymentSourceId,
          description: tx.description || tx.merchant || '',
          notes: tx.notes || '',
          balanceImpactMode: preservedMode,
        });
        setIsAddIncomeModalOpen(true);
        break;
      }
      case 'TRANSFER': {
        const fromType = (tx.paymentSourceType === 'credit_card' || tx.paymentSourceType === 'external'
          ? 'bank'
          : tx.paymentSourceType) as 'bank' | 'cash' | 'wallet';
        const toType = (tx.destinationType === 'credit_card' || tx.destinationType === 'external'
          ? 'bank'
          : tx.destinationType || 'bank') as 'bank' | 'cash' | 'wallet';
        setTransferInitialValues({
          fromEntityType: fromType,
          fromEntityId: tx.paymentSourceId,
          toEntityType: toType,
          toEntityId: tx.destinationId || '',
          amount: tx.amount,
          date: todayStr,
          notes: tx.notes || '',
          balanceImpactMode: preservedMode,
        });
        setIsTransferModalOpen(true);
        break;
      }
      case 'CARD_PAYMENT': {
        const targetCard = (creditCards || []).find((c) => c.id === tx.destinationId);
        setSelectedCardForPayment(targetCard || null);
        setCardPaymentInitialValues({
          cardId: tx.destinationId,
          amount: tx.amount,
          paymentDate: todayStr,
          paymentMethod:
            tx.paymentSourceType === 'cash'
              ? 'cash'
              : tx.paymentSourceType === 'wallet'
              ? 'wallet'
              : 'bank_account',
          sourceAccountId: tx.paymentSourceId,
          notes: tx.notes || '',
        });
        setIsPayCardModalOpen(true);
        break;
      }
      case 'INVESTMENT': {
        setInitialInvestmentValues({
          investmentId: tx.investmentDetails?.investmentId,
          investmentName: tx.investmentDetails?.investmentName || tx.merchant || tx.description,
          investmentType: tx.investmentDetails?.investmentType,
          sipId: tx.investmentDetails?.sipId,
          amount: tx.amount,
          date: todayStr,
          sourceType: (tx.paymentSourceType === 'credit_card' ? 'bank' : tx.paymentSourceType) as
            | 'bank'
            | 'cash'
            | 'wallet',
          sourceId: tx.paymentSourceId,
          notes: tx.notes || '',
        });
        setIsRecordInvestmentModalOpen(true);
        break;
      }
      default:
        onToast?.('This transaction type cannot be duplicated.');
    }
  };

  const handleExportCsv = () => {
    if (sortedTransactions.length === 0) return;
    const csv = exportCashflowTransactionsCsv(sortedTransactions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `afinity_cashflow_${toLocalDateKey(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onToast?.(`Exported ${sortedTransactions.length.toLocaleString('en-IN')} transactions to CSV.`);
  };

  const handleConfirmDeleteTrackingOnly = async () => {
    if (!deletingTx) return;
    setIsDeletingTx(true);
    try {
      await repository.deleteTrackingOnlyTransaction(deletingTx.id);
      await refreshAllData();
      setDeletingTx(null);
      onToast?.('Tracking-only transaction deleted (₹0 balance impact).');
    } catch (err: any) {
      onToast?.(err?.message || 'Unable to delete transaction.');
    } finally {
      setIsDeletingTx(false);
    }
  };

  const handleSelectTxById = (id: string) => {
    const found = (cashflowTransactions || []).find((t) => t.id === id);
    if (found) setInspectingTransaction(found);
  };

  const budgetMonthStart = dateRange.startDate || `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-01`;
  const budgetMonthEnd =
    dateRange.endDate ||
    `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(
      new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 1, 0).getDate()
    ).padStart(2, '0')}`;

  return (
    <div className="space-y-5 max-w-6xl mx-auto pb-12 min-w-0" data-ui-v2="true">
      {/* Primary Section Tabs */}
      <nav
        aria-label="Cashflow sections"
        className="flex flex-col gap-2 pb-1 min-w-0"
      >
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] w-full max-w-full">
          {(
            [
              { id: 'transactions', label: 'Ledger', fullLabel: 'Transactions', icon: ArrowLeftRight },
              { id: 'analytics', label: 'Analytics', fullLabel: 'Analytics', icon: BarChart3 },
              { id: 'comparison', label: 'Compare', fullLabel: 'Comparison', icon: GitCompare },
              { id: 'annual', label: 'Annual', fullLabel: 'Annual', icon: Calendar },
              { id: 'reports', label: 'Reports', fullLabel: 'Reports', icon: FileText },
              {
                id: 'upcoming',
                label: 'Upcoming',
                fullLabel: `Upcoming${pendingUpcomingOccurrences.length > 0 ? ` (${pendingUpcomingOccurrences.length})` : ''}`,
                icon: CalendarClock,
              },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                id={`cashflow-view-${tab.id}-btn`}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'min-h-[38px] px-2.5 sm:px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0',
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
                <Icon className="w-3.5 h-3.5 shrink-0 text-[var(--color-accent-primary)]" />
                <span className="sm:hidden">{tab.label}</span>
                <span className="hidden sm:inline">{tab.fullLabel}</span>
              </button>
            );
          })}
          <button
            type="button"
            id="cashflow-open-data-center-btn"
            onClick={() => navigate('/cashflow/data-management')}
            className="min-h-[38px] px-2.5 sm:px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
          >
            <Database className="w-3.5 h-3.5 shrink-0 text-[var(--color-accent-primary)]" />
            <span className="sm:hidden">Data</span>
            <span className="hidden sm:inline">Data Center</span>
          </button>
        </div>

        <div className="hidden sm:flex items-center justify-end gap-2 text-[11px] text-[var(--color-text-muted)] px-1 min-w-0">
          <ShieldCheck className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0" />
          <span className="truncate">Local-first ledger · Double-entry audit trail</span>
          {Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV) && (
            <button
              type="button"
              id="cashflow-reset-test-data-btn"
              onClick={() => setIsResetTestModalOpen(true)}
              className="ml-2 text-[11px] font-semibold text-[var(--color-accent-primary)] hover:underline cursor-pointer shrink-0"
            >
              Reset Test Data
            </button>
          )}
        </div>
      </nav>

      {activeTab === 'analytics' || activeTab === 'comparison' || activeTab === 'annual' ? (
        <ErrorBoundary compact fallbackTitle="Cashflow analytics unavailable">
          <Suspense fallback={<PageSkeleton />}>
            <CashflowAnalyticsView
              initialFocus={activeTab === 'comparison' ? 'comparison' : activeTab === 'annual' ? 'annual' : 'overview'}
              onOpenReports={() => setActiveTab('reports')}
            />
          </Suspense>
        </ErrorBoundary>
      ) : activeTab === 'reports' ? (
        <ErrorBoundary compact fallbackTitle="Cashflow report studio unavailable">
          <Suspense fallback={<PageSkeleton />}>
            <CashflowReportStudio onToast={onToast} />
          </Suspense>
        </ErrorBoundary>
      ) : activeTab === 'upcoming' ? (
        <ErrorBoundary compact fallbackTitle="Upcoming events unavailable">
          <Suspense fallback={<PageSkeleton />}>
            <CashflowUpcomingView
              onRecordExpense={handleRecordExpenseFromUpcoming}
              onRecordIncome={handleRecordIncomeFromUpcoming}
              onRecordTransfer={handleRecordTransferFromUpcoming}
              onRecordCardPayment={handleRecordCardPaymentFromUpcoming}
              onRecordInvestment={handleRecordInvestmentFromUpcoming}
              onInspectTransaction={(tx) => setInspectingTransaction(tx)}
              onOpenManageCommitments={() => setIsManageCommitmentsOpen(true)}
            />
          </Suspense>
        </ErrorBoundary>
      ) : (
        <div className="space-y-4 min-w-0">
          {fromAnalytics && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl border border-[var(--color-border-strong)] bg-[var(--color-accent-primary-soft)] text-xs">
              <button
                type="button"
                id="cashflow-return-analytics-btn"
                onClick={() => {
                  setFromAnalytics(false);
                  navigate('/cashflow/analytics');
                }}
                className="inline-flex items-center gap-1.5 font-semibold text-[var(--color-accent-primary)] hover:underline cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Return to Cashflow Analytics</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFromAnalytics(false);
                  handleResetFilters();
                }}
                className="text-[11px] font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
              >
                Clear drill-down
              </button>
            </div>
          )}

          {/* 1. Compact Cashflow Header & Month/Year Navigator */}
          <CashflowHero
            overview={overview}
            periodPreset={periodPreset}
            selectedDate={selectedDate}
            availableYears={availableYears}
            dateRange={dateRange}
            customStartDate={customStartDate}
            customEndDate={customEndDate}
            defaultRecordingMode={defaultRecordingMode}
            mmImportedCount={mmImportedCount}
            hasActiveTransactions={sortedTransactions.length > 0}
            activeFilterCount={activeFilterCount}
            hasSearchQuery={Boolean(searchQuery.trim())}
            isDetailsExpanded={isDetailsExpanded}
            onToggleDetails={() => setIsDetailsExpanded((prev) => !prev)}
            onFocusSearch={handleFocusSearch}
            onOpenFilters={() => setIsFilterSheetOpen(true)}
            onPeriodPresetChange={(preset) => {
              if (searchScope === 'all') setSearchScope('period');
              setPeriodPreset(preset);
            }}
            onSelectMonthYear={handleSelectMonthYear}
            onPrevMonth={() => {
              if (searchScope === 'all') setSearchScope('period');
              handlePrevMonth();
            }}
            onNextMonth={() => {
              if (searchScope === 'all') setSearchScope('period');
              handleNextMonth();
            }}
            onResetCurrentMonth={() => {
              if (searchScope === 'all') setSearchScope('period');
              handleResetCurrentMonth();
            }}
            onCustomStartChange={setCustomStartDate}
            onCustomEndChange={setCustomEndDate}
            onToggleRecordingMode={handleToggleDefaultRecordingMode}
            onAddIncome={() => setIsAddIncomeModalOpen(true)}
            onAddExpense={() => setIsAddExpenseModalOpen(true)}
            onTransfer={() => setIsTransferModalOpen(true)}
            onPayCard={() => setIsPayCardModalOpen(true)}
            onRecordInvestment={() => {
              setInitialInvestmentValues(null);
              setIsRecordInvestmentModalOpen(true);
            }}
            onOpenImport={() => setIsMmImportModalOpen(true)}
            onOpenReconciliation={() => setIsMmReconModalOpen(true)}
            onExportCsv={handleExportCsv}
            onOpenCategories={() => navigate('/categories')}
          />

          {/* 2. Collapsible Monthly / Period Overview (keeps Daily Ledger near top by default) */}
          {isDetailsExpanded && (
            <CashflowMonthlyOverview
              overview={overview}
              previousOverview={previousOverview}
              periodLabel={dateRange.label}
              previousPeriodLabel={previousMonthRange?.label || null}
              isIncompleteCurrentMonth={dateRange.isIncompleteCurrentMonth}
              onSelectTransaction={handleSelectTxById}
            />
          )}

          {/* 3. Main Workspace: Transaction Ledger + Spending Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start min-w-0">
            <div className="lg:col-span-8 min-w-0">
              <CashflowTransactionLedger
                transactions={sortedTransactions}
                occurrences={periodOccurrences}
                khatabookEntries={khatabookEntries || []}
                categories={transactionCategories || []}
                fullDailyTotalsMap={fullDailyTotalsMap}
                filteredOverview={overview}
                dateRangeSummary={dateRangeSummary}
                transactionFilter={transactionFilter}
                displayMode={displayMode}
                searchQuery={searchQuery}
                searchScope={searchScope}
                sourceFilter={sourceFilter}
                sortBy={sortBy}
                activeFilterCount={activeFilterCount}
                periodLabel={searchScope === 'all' ? 'All Time' : dateRange.label}
                isFiltered={activeFilterCount > 0}
                isPrivacyMode={isPrivacyMode}
                recentSearches={recentSearches}
                similarContext={similarContext ? { label: similarContext.label, count: similarContext.count } : null}
                searchInputRef={searchInputRef}
                onTransactionFilterChange={setTransactionFilter}
                onDisplayModeChange={handleDisplayModeChange}
                onSearchChange={setSearchQuery}
                onSearchScopeChange={handleSearchScopeChange}
                onSaveRecentSearch={handleSaveRecentSearch}
                onClearRecentSearches={handleClearRecentSearches}
                onClearSimilar={() => {
                  setSimilarContext(null);
                  if (searchScope === 'all') handleSearchScopeChange('period');
                }}
                onSourceFilterChange={setSourceFilter}
                onSortChange={setSortBy}
                onOpenFilterSheet={() => setIsFilterSheetOpen(true)}
                onResetFilters={handleResetFilters}
                onCopyTransaction={handleCopyTransaction}
                onCopyDetails={handleCopyDetails}
                onCopyAmount={handleCopyAmount}
                onCopyMultipleDetails={handleCopyMultipleDetails}
                onFindSimilar={handleFindSimilar}
                onEditTrackingOnly={(tx) => setEditingTrackingTx(tx)}
                onRefundTransaction={(tx) => setRefundingTransaction(tx)}
                onInspectTransaction={(tx) => setInspectingTransaction(tx)}
                onDeleteTrackingOnlyTransaction={(tx) => setDeletingTx(tx)}
                onSettleSmartSplit={(entry) => setSettleEntry(entry)}
                onRecordOccurrence={handleRecordAnyOccurrence}
                onSkipOccurrence={handleQuickSkip}
                onAddIncome={() => setIsAddIncomeModalOpen(true)}
                onAddExpense={() => setIsAddExpenseModalOpen(true)}
              />
            </div>

            <div className="lg:col-span-4 space-y-5 min-w-0">
              <CashflowSpendingCard
                buckets={spendingDistribution}
                netSpendingTotal={overview.netSpending}
                activeCategoryFilter={categoryFilter}
                onSelectCategory={(cat) => {
                  setCategoryFilter(cat);
                  setSubcategoryFilter('ALL');
                }}
                periodLabel={dateRange.label}
              />

              {/* Compact Upcoming Events Strip */}
              {pendingUpcomingOccurrences.length > 0 && (
                <section
                  className="af-card rounded-2xl p-5 space-y-3 min-w-0"
                  aria-label="Upcoming financial events"
                >
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--color-divider)]">
                    <div>
                      <span className="af-editorial-eyebrow text-[var(--color-text-muted)]">
                        Scheduled
                      </span>
                      <h3 className="font-heading text-base font-semibold text-[var(--color-text-primary)]">
                        Upcoming Events ({pendingUpcomingOccurrences.length})
                      </h3>
                    </div>
                    <button
                      type="button"
                      id="cashflow-dashboard-view-all-upcoming-btn"
                      onClick={() => setActiveTab('upcoming')}
                      className="text-xs font-semibold text-[var(--color-accent-primary)] inline-flex items-center gap-0.5 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      <span>View all</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="divide-y divide-[var(--color-divider)]">
                    {pendingUpcomingOccurrences.slice(0, 4).map((occ) => (
                      <div key={occ.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                            {occ.name}
                          </div>
                          <div className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                            {occ.daysRemaining < 0
                              ? `${Math.abs(occ.daysRemaining)}d overdue`
                              : occ.daysRemaining === 0
                              ? 'Today'
                              : occ.daysRemaining === 1
                              ? 'Tomorrow'
                              : formatLocalDateFull(occ.date)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-semibold af-tabular-num text-[var(--color-text-primary)]">
                            {formatRupee(occ.amount)}
                          </span>
                          <button
                            type="button"
                            id={`compact-record-btn-${occ.id}`}
                            onClick={() => handleRecordAnyOccurrence(occ)}
                            className="min-h-[28px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer"
                            style={{
                              backgroundColor: 'var(--color-accent-primary-soft)',
                              color: 'var(--color-accent-primary)',
                            }}
                          >
                            Record
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </div>

          {/* 4. Secondary Planning Modules (Budgets & Goals) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 min-w-0">
            <BudgetProgressCard
              selectedMonthStart={budgetMonthStart}
              selectedMonthEnd={budgetMonthEnd}
              selectedMonthLabel={dateRange.label}
              onOpenBudgetCommandCenter={() => setIsBudgetCommandCenterOpen(true)}
              onOpenAddBudget={() => {
                setBudgetToEdit(null);
                setIsAddBudgetModalOpen(true);
              }}
            />

            <FinancialGoalsCard
              onOpenGoalsHub={() => setIsFinancialGoalsHubOpen(true)}
              onOpenAddGoal={() => {
                setGoalToEdit(null);
                setIsAddGoalModalOpen(true);
              }}
            />
          </div>
        </div>
      )}

      {/* Advanced Filter Sheet (Lazy + Conditional Mount) */}
      {isFilterSheetOpen && (
        <Suspense fallback={null}>
          <CashflowFilterSheet
            isOpen={isFilterSheetOpen}
            onClose={() => setIsFilterSheetOpen(false)}
            criteria={filterCriteria}
            availableCategories={availableCategories}
            availableSubcategories={availableSubcategories}
            availableAccounts={availableAccounts}
            availableBatches={availableBatches}
            matchedCount={filteredTransactions.length}
            onUpdate={(patch) => {
              if (patch.typeFilter !== undefined) setTypeFilter(patch.typeFilter);
              if (patch.sourceFilter !== undefined) setSourceFilter(patch.sourceFilter);
              if (patch.categoryFilter !== undefined) setCategoryFilter(patch.categoryFilter);
              if (patch.subcategoryFilter !== undefined) setSubcategoryFilter(patch.subcategoryFilter);
              if (patch.accountFilter !== undefined) setAccountFilter(patch.accountFilter);
              if (patch.batchFilter !== undefined) setBatchFilter(patch.batchFilter);
              if (patch.minAmount !== undefined) setMinAmount(patch.minAmount);
              if (patch.maxAmount !== undefined) setMaxAmount(patch.maxAmount);
              if (patch.startDate !== undefined) {
                setPeriodPreset('custom');
                setSearchScope('period');
                setCustomStartDate(patch.startDate);
              }
              if (patch.endDate !== undefined) {
                setPeriodPreset('custom');
                setSearchScope('period');
                setCustomEndDate(patch.endDate);
              }
            }}
            onReset={handleResetFilters}
          />
        </Suspense>
      )}

      {/* Safe Tracking-Only Delete Confirmation */}
      {Boolean(deletingTx) && (
        <Suspense fallback={null}>
          <CashflowConfirmModal
            isOpen={Boolean(deletingTx)}
            title="Delete Tracking-Only Transaction"
            subtitle={deletingTx?.merchant || deletingTx?.description || deletingTx?.categoryName}
            description="Removes this Tracking-Only entry from your Cashflow ledger. Because it is not linked to live account accounting, zero bank, cash, wallet, or card balances will change."
            detailLines={
              deletingTx
                ? [
                    `Date: ${deletingTx.date}`,
                    `Amount: ${formatRupee(deletingTx.amount)}`,
                    'Live balance impact: ₹0.00',
                  ]
                : undefined
            }
            confirmLabel="Delete Transaction"
            tone="danger"
            isBusy={isDeletingTx}
            confirmId="confirm-delete-tracking-tx-btn"
            onConfirm={handleConfirmDeleteTrackingOnly}
            onCancel={() => setDeletingTx(null)}
          />
        </Suspense>
      )}

      {/* Preserved Transaction & Workflow Modals — Lazy + Mounted ONLY When Open */}
      {isAddExpenseModalOpen && (
        <Suspense fallback={null}>
          <AddExpenseModal
            isOpen={isAddExpenseModalOpen}
            onClose={() => {
              setIsAddExpenseModalOpen(false);
              setExpenseInitialValues(null);
            }}
            initialValues={expenseInitialValues}
            onSuccess={(msg) => onToast?.(msg)}
          />
        </Suspense>
      )}

      {isAddIncomeModalOpen && (
        <Suspense fallback={null}>
          <AddIncomeModal
            isOpen={isAddIncomeModalOpen}
            onClose={() => {
              setIsAddIncomeModalOpen(false);
              setIncomeInitialValues(null);
            }}
            initialValues={incomeInitialValues}
            onSuccess={(msg) => onToast?.(msg)}
          />
        </Suspense>
      )}

      {Boolean(settleEntry) && (
        <Suspense fallback={null}>
          <KhatabookSettlementModal
            isOpen={!!settleEntry}
            entry={settleEntry}
            onClose={() => setSettleEntry(null)}
            onSuccess={(msg) => onToast?.(msg)}
          />
        </Suspense>
      )}

      {Boolean(refundingTransaction) && (
        <Suspense fallback={null}>
          <RefundExpenseModal
            isOpen={Boolean(refundingTransaction)}
            transaction={refundingTransaction}
            onClose={() => setRefundingTransaction(null)}
            onSuccess={(msg) => onToast?.(msg)}
          />
        </Suspense>
      )}

      {Boolean(editingTrackingTx) && (
        <Suspense fallback={null}>
          <EditTrackingOnlyTransactionModal
            isOpen={Boolean(editingTrackingTx)}
            transaction={editingTrackingTx}
            onClose={() => setEditingTrackingTx(null)}
            onSuccess={(msg) => onToast?.(msg)}
          />
        </Suspense>
      )}

      {isMmImportModalOpen && (
        <Suspense fallback={null}>
          <MoneyManagerImportModal
            isOpen={isMmImportModalOpen}
            onClose={() => setIsMmImportModalOpen(false)}
            onImportComplete={(res, parsed) => {
              setMmReconParseResult(parsed);
              setMmReconBalanceCmp(res.balanceComparison);
              onToast?.(
                `Imported ${res.batch.recordCount.toLocaleString('en-IN')} Money Manager records in Tracking-Only mode (₹0 balance impact).`
              );
            }}
            onOpenReconciliation={(parsed, res) => {
              setMmReconParseResult(parsed);
              setMmReconBalanceCmp(res?.balanceComparison);
              setIsMmReconModalOpen(true);
            }}
          />
        </Suspense>
      )}

      {isMmReconModalOpen && (
        <Suspense fallback={null}>
          <MoneyManagerReconciliationModal
            isOpen={isMmReconModalOpen}
            onClose={() => setIsMmReconModalOpen(false)}
            initialParseResult={mmReconParseResult}
            initialBalanceComparison={mmReconBalanceCmp}
          />
        </Suspense>
      )}

      {isTransferModalOpen && (
        <Suspense fallback={null}>
          <TransferMoneyModal
            isOpen={isTransferModalOpen}
            onClose={() => {
              setIsTransferModalOpen(false);
              setTransferInitialValues(null);
            }}
            initialValues={transferInitialValues}
            onSuccess={(msg) => onToast?.(msg)}
          />
        </Suspense>
      )}

      {isPayCardModalOpen && (
        <Suspense fallback={null}>
          <RecordCardPaymentModal
            isOpen={isPayCardModalOpen}
            card={selectedCardForPayment}
            initialValues={cardPaymentInitialValues}
            onClose={() => {
              setIsPayCardModalOpen(false);
              setCardPaymentInitialValues(null);
              setSelectedCardForPayment(null);
            }}
            onSuccess={(msg) => onToast?.(msg)}
          />
        </Suspense>
      )}

      {isManageCommitmentsOpen && (
        <Suspense fallback={null}>
          <ManageRecurringCommitmentsModal
            isOpen={isManageCommitmentsOpen}
            onClose={() => setIsManageCommitmentsOpen(false)}
            onSuccess={(msg) => onToast?.(msg)}
          />
        </Suspense>
      )}

      {Boolean(inspectingTransaction) && (
        <Suspense fallback={null}>
          <TransactionAuditInspectorModal
            isOpen={Boolean(inspectingTransaction)}
            onClose={() => setInspectingTransaction(null)}
            transaction={inspectingTransaction}
            auditEvents={auditEvents}
            balanceHistory={balanceHistory}
            khatabookEntries={khatabookEntries}
            onCopyTransaction={handleCopyTransaction}
            onCopyDetails={handleCopyDetails}
            onCopyAmount={handleCopyAmount}
            onFindSimilar={handleFindSimilar}
            onRefundTransaction={(tx) => setRefundingTransaction(tx)}
            onEditTrackingOnly={(tx) => setEditingTrackingTx(tx)}
            onDeleteTrackingOnly={(tx) => setDeletingTx(tx)}
          />
        </Suspense>
      )}

      {isBudgetCommandCenterOpen && (
        <Suspense fallback={null}>
          <BudgetCommandCenterModal
            isOpen={isBudgetCommandCenterOpen}
            onClose={() => setIsBudgetCommandCenterOpen(false)}
            onToast={(msg) => onToast?.(msg)}
            onViewTransactions={({ categoryName, subcategoryName, startDate, endDate }) => {
              setTypeFilter('EXPENSE');
              setCategoryFilter(categoryName);
              setSubcategoryFilter(subcategoryName || 'ALL');
              setPeriodPreset('custom');
              setCustomStartDate(startDate);
              setCustomEndDate(endDate);
              setActiveTab('transactions');
              setTransactionFilter('actual');
            }}
          />
        </Suspense>
      )}

      {isAddBudgetModalOpen && (
        <Suspense fallback={null}>
          <CategoryBudgetFormModal
            isOpen={isAddBudgetModalOpen}
            onClose={() => {
              setIsAddBudgetModalOpen(false);
              setBudgetToEdit(null);
            }}
            budget={budgetToEdit}
            onSave={async (bgt) => {
              await saveCategoryBudget(bgt);
            }}
            onToast={(msg) => onToast?.(msg)}
          />
        </Suspense>
      )}

      {isFinancialGoalsHubOpen && (
        <Suspense fallback={null}>
          <FinancialGoalsHubModal
            isOpen={isFinancialGoalsHubOpen}
            onClose={() => setIsFinancialGoalsHubOpen(false)}
            onOpenAddGoal={() => {
              setGoalToEdit(null);
              setIsAddGoalModalOpen(true);
            }}
            onEditGoal={(g) => {
              setGoalToEdit(g);
              setIsAddGoalModalOpen(true);
            }}
            onInspectTransaction={(tx) => setInspectingTransaction(tx)}
            onToast={onToast}
          />
        </Suspense>
      )}

      {isAddGoalModalOpen && (
        <Suspense fallback={null}>
          <FinancialGoalFormModal
            isOpen={isAddGoalModalOpen}
            onClose={() => {
              setIsAddGoalModalOpen(false);
              setGoalToEdit(null);
            }}
            goalToEdit={goalToEdit}
            onSuccess={(msg) => onToast?.(msg)}
          />
        </Suspense>
      )}

      {isRecordInvestmentModalOpen && (
        <Suspense fallback={null}>
          <RecordInvestmentModal
            isOpen={isRecordInvestmentModalOpen}
            onClose={() => {
              setIsRecordInvestmentModalOpen(false);
              setInitialInvestmentValues(null);
            }}
            initialValues={initialInvestmentValues}
            onSuccess={({ investmentName, amount, sourceName }) => {
              onToast?.(
                `Recorded ${formatRupee(amount)} investment into ${investmentName} from ${sourceName}`
              );
            }}
          />
        </Suspense>
      )}

      {Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV) && isResetTestModalOpen && (
        <Modal
          isOpen={isResetTestModalOpen}
          onClose={() => setIsResetTestModalOpen(false)}
          title="Reset All Data & Add Test Scenario"
          subtitle="Wipe existing records and populate the Smart Split scenario"
        >
          <div className="space-y-4 py-1 text-xs" data-ui-v2="true">
            <p className="text-[var(--color-text-secondary)] leading-relaxed">
              Development utility: resets the local vault and injects the Smart Split test scenario.
            </p>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsResetTestModalOpen(false)}
                className="af-btn-secondary flex-1 min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                id="confirm-reset-test-data-btn"
                disabled={isResettingTest}
                onClick={async () => {
                  setIsResettingTest(true);
                  try {
                    await resetAndSeedSmartSplitTestData();
                    setIsResetTestModalOpen(false);
                    onToast?.('Vault reset and Smart Split test scenario loaded.');
                  } catch (err) {
                    console.error('Reset test data failed:', err);
                    onToast?.('Failed to reset test data');
                  } finally {
                    setIsResettingTest(false);
                  }
                }}
                className="flex-1 min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--color-accent-primary)',
                  color: 'var(--color-text-inverse)',
                }}
              >
                <RotateCcw className={cn('w-3.5 h-3.5', isResettingTest && 'animate-spin')} />
                <span>{isResettingTest ? 'Resetting...' : 'Reset & Seed'}</span>
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
