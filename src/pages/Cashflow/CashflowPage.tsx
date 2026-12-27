import React, { useState, useMemo, useEffect } from 'react';
import { ErrorBoundary } from '../../components/ui/ErrorBoundary';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import {
  ArrowLeftRight,
  TrendingDown,
  TrendingUp,
  Plus,
  Minus,
  Receipt,
  PieChart,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Tags,
  Sparkles,
  Info,
  Clock,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  X,
  Building2,
  Wallet,
  CreditCard as CreditCardIcon,
  Banknote,
  Store,
  Users,
  RotateCcw,
  AlertTriangle,
  Gift,
  BarChart3,
  ShieldCheck,
  CalendarClock,
  Coins,
  Target,
  Copy,
  FileSpreadsheet,
  SlidersHorizontal,
} from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import { repository } from '../../services/repository';
import { formatRupee, formatFinancialDate } from '../../utils/formatters';
import { Modal } from '../../components/ui/Modal';
import { AddExpenseModal, InitialExpenseValues } from '../../components/cashflow/AddExpenseModal';
import { AddIncomeModal, InitialIncomeValues } from '../../components/cashflow/AddIncomeModal';
import { TransferMoneyModal, InitialTransferValues } from '../../components/cashflow/TransferMoneyModal';
import { RecordCardPaymentModal, InitialCardPaymentValues } from '../../components/forms/RecordCardPaymentModal';
import { KhatabookSettlementModal } from '../../components/khatabook/KhatabookSettlementModal';
import { RefundExpenseModal } from '../../components/cashflow/RefundExpenseModal';
import { CashflowAnalyticsView } from '../../components/cashflow/CashflowAnalyticsView';
import { CashflowUpcomingView } from '../../components/cashflow/CashflowUpcomingView';
import { ManageRecurringCommitmentsModal } from '../../components/cashflow/ManageRecurringCommitmentsModal';
import { TransactionAuditInspectorModal } from '../../components/cashflow/TransactionAuditInspectorModal';
import { BudgetProgressCard } from '../../components/cashflow/BudgetProgressCard';
import { BudgetCommandCenterModal } from '../../components/cashflow/BudgetCommandCenterModal';
import { CategoryBudgetFormModal } from '../../components/cashflow/CategoryBudgetFormModal';
import { FinancialGoalsCard } from '../../components/cashflow/FinancialGoalsCard';
import { FinancialGoalsHubModal } from '../../components/cashflow/FinancialGoalsHubModal';
import { FinancialGoalFormModal } from '../../components/cashflow/FinancialGoalFormModal';
import { RecordInvestmentModal, InitialInvestmentContributionValues } from '../../components/cashflow/RecordInvestmentModal';
import { MoneyManagerImportModal } from '../../components/cashflow/MoneyManagerImportModal';
import { MoneyManagerReconciliationModal } from '../../components/cashflow/MoneyManagerReconciliationModal';
import type { MoneyManagerParseResult } from '../../services/moneyManagerParser';
import type { FinancialStateComparison } from '../../services/moneyManagerImportService';
import {
  CashflowTransaction,
  KhatabookEntry,
  CreditCard,
  ScheduledEventOccurrence,
  CategoryBudget,
  FinancialGoal,
} from '../../types';
import {
  generateScheduledOccurrences,
  getEffectiveRecurringCommitments,
  isOccurrenceAlreadyRecorded,
} from '../../services/recurringCommitmentsService';
import { cn } from '../../utils/cn';

interface CashflowPageProps {
  onToast?: (message: string) => void;
  initialTab?: 'transactions' | 'analytics' | 'upcoming';
}

export const CashflowPage: React.FC<CashflowPageProps> = ({ onToast, initialTab }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const urlTab =
    searchParams.get('tab') ||
    searchParams.get('view') ||
    (location.pathname.includes('/analytics')
      ? 'analytics'
      : location.pathname.includes('/upcoming')
      ? 'upcoming'
      : null);
  const [activeTab, setActiveTab] = useState<'transactions' | 'analytics' | 'upcoming'>(() => {
    if (urlTab === 'upcoming' || initialTab === 'upcoming') return 'upcoming';
    if (urlTab === 'analytics' || initialTab === 'analytics') return 'analytics';
    return 'transactions';
  });

  useEffect(() => {
    if (location.pathname.includes('/upcoming') || initialTab === 'upcoming') {
      setActiveTab('upcoming');
    } else if (location.pathname.includes('/analytics') || initialTab === 'analytics') {
      setActiveTab('analytics');
    }
  }, [location.pathname, initialTab]);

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
    categoryBudgets,
    saveCategoryBudget,
    settings,
    refreshAllData,
  } = useFinancialData();

  // Current selected month for Cashflow period filtering
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  // Filter for transactions list: Actual vs Upcoming (Requirement 15)
  const [transactionFilter, setTransactionFilter] = useState<'actual' | 'upcoming'>('actual');
  const [isAddExpenseModalOpen, setIsAddExpenseModalOpen] = useState<boolean>(false);
  const [isAddIncomeModalOpen, setIsAddIncomeModalOpen] = useState<boolean>(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState<boolean>(false);
  const [isPayCardModalOpen, setIsPayCardModalOpen] = useState<boolean>(false);
  const [isManageCommitmentsOpen, setIsManageCommitmentsOpen] = useState<boolean>(false);
  const [isBudgetCommandCenterOpen, setIsBudgetCommandCenterOpen] = useState<boolean>(false);
  const [isAddBudgetModalOpen, setIsAddBudgetModalOpen] = useState<boolean>(false);
  const [budgetToEdit, setBudgetToEdit] = useState<CategoryBudget | null>(null);

  // Financial Goals Hub & Modal States (Task 13)
  const [isFinancialGoalsHubOpen, setIsFinancialGoalsHubOpen] = useState<boolean>(false);
  const [isAddGoalModalOpen, setIsAddGoalModalOpen] = useState<boolean>(false);
  const [goalToEdit, setGoalToEdit] = useState<FinancialGoal | null>(null);

  // Pre-fill initial values for scheduled recordings
  const [expenseInitialValues, setExpenseInitialValues] = useState<InitialExpenseValues | null>(null);
  const [incomeInitialValues, setIncomeInitialValues] = useState<InitialIncomeValues | null>(null);
  const [transferInitialValues, setTransferInitialValues] = useState<InitialTransferValues | null>(null);
  const [cardPaymentInitialValues, setCardPaymentInitialValues] = useState<InitialCardPaymentValues | null>(null);
  const [initialInvestmentValues, setInitialInvestmentValues] = useState<InitialInvestmentContributionValues | null>(null);
  const [isRecordInvestmentModalOpen, setIsRecordInvestmentModalOpen] = useState<boolean>(false);
  const [selectedCardForPayment, setSelectedCardForPayment] = useState<CreditCard | null>(null);

  const [settleEntry, setSettleEntry] = useState<KhatabookEntry | null>(null);
  const [refundingTransaction, setRefundingTransaction] = useState<CashflowTransaction | null>(null);
  const [inspectingTransaction, setInspectingTransaction] = useState<CashflowTransaction | null>(null);
  const [isResetTestModalOpen, setIsResetTestModalOpen] = useState<boolean>(false);
  const [isResettingTest, setIsResettingTest] = useState<boolean>(false);

  // MM-01 Historical Import, Reconciliation & Filters
  const [isMmImportModalOpen, setIsMmImportModalOpen] = useState<boolean>(false);
  const [isMmReconModalOpen, setIsMmReconModalOpen] = useState<boolean>(false);
  const [mmReconParseResult, setMmReconParseResult] = useState<MoneyManagerParseResult | null>(null);
  const [mmReconBalanceCmp, setMmReconBalanceCmp] = useState<FinancialStateComparison | undefined>(undefined);
  const [sourceFilter, setSourceFilter] = useState<'ALL' | 'AFINITY_NATIVE' | 'MONEY_MANAGER' | 'TRACKING_ONLY' | 'LINKED_ACCOUNTING'>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'INCOME' | 'EXPENSE' | 'TRANSFER'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [accountFilter, setAccountFilter] = useState<string>('ALL');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState<boolean>(false);

  const defaultRecordingMode = settings?.defaultCashflowRecordingMode ?? 'TRACKING_ONLY';

  const handleToggleDefaultRecordingMode = async (nextMode: 'TRACKING_ONLY' | 'LINKED_ACCOUNTING') => {
    try {
      await repository.updateSettings({ defaultCashflowRecordingMode: nextMode });
      await refreshAllData();
      onToast?.(
        nextMode === 'TRACKING_ONLY'
          ? 'New manual Cashflow entries now default to Tracking Only (no balance changes).'
          : 'New manual Cashflow entries now default to Linked Accounting. Existing records are untouched.'
      );
    } catch (err: any) {
      onToast?.(err?.message || 'Unable to update recording mode.');
    }
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  const currentYear = selectedDate.getFullYear();
  const currentMonthIndex = selectedDate.getMonth();
  const monthLabel = `${monthNames[currentMonthIndex]} ${currentYear}`;
  const monthPrefix = `${currentYear}-${String(currentMonthIndex + 1).padStart(2, '0')}`;
  const monthLastDay = new Date(currentYear, currentMonthIndex + 1, 0).getDate();
  const monthStart = `${monthPrefix}-01`;
  const monthEnd = `${monthPrefix}-${String(monthLastDay).padStart(2, '0')}`;

  const now = new Date();
  const isCurrentMonth =
    now.getFullYear() === currentYear && now.getMonth() === currentMonthIndex;

  const handlePrevMonth = () => {
    setSelectedDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setSelectedDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleCurrentMonth = () => {
    setSelectedDate(new Date());
  };

  // Pending scheduled occurrences for badge and preview
  const pendingUpcomingOccurrences = useMemo<ScheduledEventOccurrence[]>(() => {
    const commitments = getEffectiveRecurringCommitments({ recurringCommitments } as any);
    const start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const end = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    const occs = generateScheduledOccurrences({
      commitments,
      sips: sips || [],
      creditCards: creditCards || [],
      bankAccounts: bankAccounts || [],
      cashflowTransactions: cashflowTransactions || [],
      skippedOccurrences: skippedOccurrences || {},
      startDate: start,
      endDate: end,
      refDate: now,
    });
    return occs.filter((o) => o.status === 'UPCOMING' || o.status === 'DUE');
  }, [recurringCommitments, sips, creditCards, bankAccounts, cashflowTransactions, skippedOccurrences, now]);

  // Duplicate Protection (Requirement 17): Check if occurrence already has a linked transaction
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
      if (linkedTx) {
        setInspectingTransaction(linkedTx);
      }
      return true;
    }
    return false;
  };

  const handleQuickSkip = async (occ: ScheduledEventOccurrence) => {
    try {
      await markOccurrenceSkipped(occ.id, 'Skipped via Cashflow');
      onToast?.(`✓ Skipped occurrence: ${occ.name}`);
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
      paymentSourceType: occ.destinationType === 'credit_card' ? undefined : (occ.destinationType as any),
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
      cardId: cardId,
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
    const rawSipId = occ.id.startsWith('rc_sip_')
      ? occ.id.replace('rc_sip_', '').split('_')[0]
      : occ.commitmentId?.startsWith('rc_sip_')
      ? occ.commitmentId.replace('rc_sip_', '')
      : undefined;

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

  // Quick Copy / Duplicate Transaction (Task 18 & MM-01)
  const handleCopyTransaction = (tx: CashflowTransaction) => {
    const nowLocal = new Date();
    const todayStr = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;
    const preservedMode = tx.balanceImpactMode === 'TRACKING_ONLY' ? 'TRACKING_ONLY' : undefined;

    switch (tx.type) {
      case 'EXPENSE': {
        // Clean split participants if smart split was used (Requirement 8)
        let cleanParticipants: { personName: string; share: number }[] | undefined;
        if (tx.isSplit) {
          if (tx.splitDetails?.participants && tx.splitDetails.participants.length > 0) {
            cleanParticipants = tx.splitDetails.participants.map((p) => ({
              personName: p.personName,
              share: p.share,
            }));
          } else if (tx.splitDetails?.personName && tx.splitDetails?.theirShare) {
            cleanParticipants = [
              {
                personName: tx.splitDetails.personName,
                share: tx.splitDetails.theirShare,
              },
            ];
          }
        }

        setExpenseInitialValues({
          categoryId: tx.categoryId,
          subcategoryId: tx.subcategoryId,
          amount: tx.isSplit
            ? (tx.totalAmount || tx.splitDetails?.totalAmount || tx.amount)
            : tx.amount,
          date: todayStr,
          paymentSourceType: tx.paymentSourceType === 'external' ? 'bank' : tx.paymentSourceType,
          paymentSourceId: tx.paymentSourceId,
          merchant: tx.merchant || tx.description || '',
          notes: tx.notes || '',
          isSplit: Boolean(tx.isSplit),
          totalAmount: tx.totalAmount || tx.splitDetails?.totalAmount,
          myShare: tx.isSplit
            ? (tx.splitDetails?.myShare !== undefined ? tx.splitDetails.myShare : tx.amount)
            : undefined,
          participants: cleanParticipants,
          balanceImpactMode: preservedMode,
          // CRITICAL: NEVER copy original transaction IDs, audit IDs, transfer IDs, refund IDs, cashback IDs, or scheduled occurrence IDs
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
          paymentSourceType: (((tx.destinationType === 'credit_card' || tx.destinationType === 'external') ? 'bank' : tx.destinationType) || ((tx.paymentSourceType === 'credit_card' || tx.paymentSourceType === 'external') ? 'bank' : tx.paymentSourceType) || 'bank') as 'wallet' | 'cash' | 'bank',
          paymentSourceId: tx.destinationId || tx.paymentSourceId,
          description: tx.description || tx.merchant || '',
          notes: tx.notes || '',
          balanceImpactMode: preservedMode,
          // CRITICAL: NEVER copy original transaction IDs, audit IDs, or scheduled occurrence IDs
        });
        setIsAddIncomeModalOpen(true);
        break;
      }

      case 'TRANSFER': {
        const fromType = ((tx.paymentSourceType === 'credit_card' || tx.paymentSourceType === 'external') ? 'bank' : tx.paymentSourceType) as 'bank' | 'cash' | 'wallet';
        const toType = ((tx.destinationType === 'credit_card' || tx.destinationType === 'external') ? 'bank' : (tx.destinationType || 'bank')) as 'bank' | 'cash' | 'wallet';

        setTransferInitialValues({
          fromEntityType: fromType,
          fromEntityId: tx.paymentSourceId,
          toEntityType: toType,
          toEntityId: tx.destinationId || '',
          amount: tx.amount,
          date: todayStr,
          notes: tx.notes || '',
          balanceImpactMode: preservedMode,
          // CRITICAL: NEVER copy original linkedTransferId, audit IDs, balance history IDs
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
          // CRITICAL: NEVER copy original payment IDs or audit records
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
          sourceType: (tx.paymentSourceType === 'credit_card' ? 'bank' : tx.paymentSourceType) as 'bank' | 'cash' | 'wallet',
          sourceId: tx.paymentSourceId,
          notes: tx.notes || '',
          // CRITICAL: Treated as fresh contribution; do NOT copy investment transaction ID, SIP occurrence ID, or scheduled event ID
        });
        setIsRecordInvestmentModalOpen(true);
        break;
      }

      default:
        onToast?.('This transaction type cannot be duplicated.');
        break;
    }
  };

  // Scheduled occurrences for currently selected month in period switcher (Requirement 2 & 15)
  const monthOccurrences = useMemo<ScheduledEventOccurrence[]>(() => {
    const commitments = getEffectiveRecurringCommitments({ recurringCommitments } as any);
    const start = `${monthPrefix}-01`;
    const lastDay = new Date(currentYear, currentMonthIndex + 1, 0).getDate();
    const end = `${monthPrefix}-${String(lastDay).padStart(2, '0')}`;
    return generateScheduledOccurrences({
      commitments,
      sips: sips || [],
      creditCards: creditCards || [],
      bankAccounts: bankAccounts || [],
      cashflowTransactions: cashflowTransactions || [],
      skippedOccurrences: skippedOccurrences || {},
      startDate: start,
      endDate: end,
      refDate: now,
    });
  }, [
    recurringCommitments,
    sips,
    creditCards,
    bankAccounts,
    cashflowTransactions,
    skippedOccurrences,
    monthPrefix,
    currentYear,
    currentMonthIndex,
    now,
  ]);

  // Filter transactions for currently selected month (or custom date range) + MM-01 source/mode filters
  const monthTransactions = useMemo<CashflowTransaction[]>(() => {
    return (cashflowTransactions || []).filter((tx) => {
      if (customStartDate || customEndDate) {
        if (customStartDate && tx.date < customStartDate) return false;
        if (customEndDate && tx.date > customEndDate) return false;
      } else if (!tx.date.startsWith(monthPrefix)) {
        return false;
      }
      if (sourceFilter === 'MONEY_MANAGER' && tx.source !== 'MONEY_MANAGER') return false;
      if (sourceFilter === 'AFINITY_NATIVE' && tx.source === 'MONEY_MANAGER') return false;
      if (sourceFilter === 'TRACKING_ONLY' && tx.balanceImpactMode !== 'TRACKING_ONLY') return false;
      if (sourceFilter === 'LINKED_ACCOUNTING' && tx.balanceImpactMode === 'TRACKING_ONLY') return false;
      if (typeFilter !== 'ALL' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'ALL' && (tx.categoryName || '') !== categoryFilter) return false;
      if (accountFilter !== 'ALL' && (tx.sourceAccountName || tx.paymentSourceName || '') !== accountFilter) return false;
      return true;
    });
  }, [cashflowTransactions, monthPrefix, sourceFilter, typeFilter, categoryFilter, accountFilter, customStartDate, customEndDate]);

  const availableCategories = useMemo(
    () =>
      Array.from(new Set((cashflowTransactions || []).map((t) => t.categoryName).filter(Boolean) as string[])).sort((a, b) =>
        a.localeCompare(b)
      ),
    [cashflowTransactions]
  );

  const availableAccounts = useMemo(
    () =>
      Array.from(
        new Set(
          (cashflowTransactions || [])
            .map((t) => t.sourceAccountName || t.paymentSourceName)
            .filter(Boolean) as string[]
        )
      ).sort((a, b) => a.localeCompare(b)),
    [cashflowTransactions]
  );

  const mmImportedCount = useMemo(
    () => (cashflowTransactions || []).filter((t) => t.source === 'MONEY_MANAGER').length,
    [cashflowTransactions]
  );

  // Monthly Metrics
  const monthIncome = useMemo(() => {
    return monthTransactions
      .filter((tx) => tx.type === 'INCOME')
      .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
  }, [monthTransactions]);

  const monthExpenses = useMemo(() => {
    return monthTransactions
      .filter((tx) => tx.type === 'EXPENSE')
      .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
  }, [monthTransactions]);

  const monthRefunds = useMemo(() => {
    return monthTransactions
      .filter((tx) => tx.type === 'EXPENSE')
      .reduce((sum, tx) => sum + Number(tx.refundDetails?.totalRefunded || 0), 0);
  }, [monthTransactions]);

  const monthSurplus = monthIncome - monthExpenses;
  const incomeCount = monthTransactions.filter((tx) => tx.type === 'INCOME').length;
  const expenseCount = monthTransactions.filter((tx) => tx.type === 'EXPENSE').length;
  const transferCount = monthTransactions.filter((tx) => tx.type === 'TRANSFER').length;
  const cardPaymentCount = monthTransactions.filter((tx) => tx.type === 'CARD_PAYMENT').length;
  const investmentCount = monthTransactions.filter((tx) => tx.type === 'INVESTMENT').length;

  const monthInvestments = useMemo(() => {
    return monthTransactions
      .filter((tx) => tx.type === 'INVESTMENT')
      .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
  }, [monthTransactions]);

  // Category breakdown for Spending Analysis
  const categorySpendingBreakdown = useMemo(() => {
    if (monthExpenses === 0) return [];

    const map = new Map<string, { categoryId: string; name: string; amount: number; count: number }>();

    for (const tx of monthTransactions) {
      if (tx.type !== 'EXPENSE') continue;
      const catId = tx.categoryId;
      const catName = tx.categoryName || 'General';
      const existing = map.get(catId);
      if (existing) {
        existing.amount += Number(tx.amount || 0);
        existing.count += 1;
      } else {
        map.set(catId, {
          categoryId: catId,
          name: catName,
          amount: Number(tx.amount || 0),
          count: 1,
        });
      }
    }

    return Array.from(map.values())
      .map((item) => ({
        ...item,
        percentage: Math.round((item.amount / monthExpenses) * 100),
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [monthTransactions, monthExpenses]);

  // Format date for display: "27 Sep 2026"
  const formatTxDate = (dateStr: string) => {
    try {
      const [y, m, d] = dateStr.split('-');
      if (y && m && d) {
        const dateObj = new Date(Number(y), Number(m) - 1, Number(d));
        return dateObj.toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
      }
      return dateStr;
    } catch {
      return dateStr;
    }
  };

  // Helper to render source icon
  const renderSourceIcon = (sourceType: string) => {
    switch (sourceType) {
      case 'bank':
        return <Building2 className="w-3.5 h-3.5 text-blue-400" />;
      case 'cash':
        return <Banknote className="w-3.5 h-3.5 text-emerald-400" />;
      case 'wallet':
        return <Wallet className="w-3.5 h-3.5 text-amber-400" />;
      case 'credit_card':
        return <CreditCardIcon className="w-3.5 h-3.5 text-rose-400" />;
      default:
        return <Building2 className="w-3.5 h-3.5 text-slate-400" />;
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      {/* 1. Header & Period Selector */}
      <div className="af-hero p-5 sm:p-6 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--color-accent-primary)] mb-0.5">
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Money Movement</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--color-text-primary)] font-heading tracking-tight">
            Cashflow
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-muted)] max-w-xl">
            Track your income, expenses, and transfers
          </p>
        </div>

        {/* Action Controls: Categories Access & Month Switcher */}
        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-center">
          <button
            type="button"
            id="cashflow-categories-btn"
            onClick={() => navigate('/categories')}
            className="af-btn-secondary min-h-[40px] px-3.5 rounded-xl font-semibold text-xs flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Tags className="w-4 h-4 text-[var(--color-accent-primary)]" />
            <span className="font-heading">Categories</span>
          </button>

          {/* Month Navigation Control */}
          <div className="flex items-center p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
            <button
              type="button"
              onClick={handlePrevMonth}
              title="Previous Month"
              aria-label="Previous Month"
              className="p-2 min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg hover:bg-[var(--color-bg-hover)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleCurrentMonth}
              className="px-3 py-1 text-xs font-bold text-slate-200 hover:text-cyan-300 transition-colors flex items-center gap-1.5 cursor-pointer font-heading"
            >
              <Calendar className="w-3.5 h-3.5 text-cyan-400" />
              <span>{monthLabel}</span>
            </button>

            <button
              type="button"
              onClick={handleNextMonth}
              title="Next Month"
              aria-label="Next Month"
              className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {!isCurrentMonth && (
            <button
              type="button"
              onClick={handleCurrentMonth}
              className="text-[11px] font-bold text-cyan-400 hover:underline px-2 py-1 cursor-pointer font-mono"
            >
              Reset to Current
            </button>
          )}
        </div>
      </div>

      {/* View Switcher: Transactions vs Upcoming vs Analytics & Audit Trail */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between p-2 rounded-2xl bg-[#090f1d] border border-slate-800 shadow-lg gap-2">
        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto">
          <button
            type="button"
            id="cashflow-view-transactions-btn"
            onClick={() => setActiveTab('transactions')}
            className={cn(
              "flex-1 sm:flex-initial py-2 px-3.5 rounded-xl font-bold text-xs sm:text-sm font-heading flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm whitespace-nowrap",
              activeTab === 'transactions'
                ? "bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-cyan-950/40"
                : "text-slate-400 hover:text-white hover:bg-slate-850"
            )}
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span>Transactions &amp; Activity</span>
          </button>

          <button
            type="button"
            id="cashflow-view-upcoming-btn"
            onClick={() => setActiveTab('upcoming')}
            className={cn(
              "flex-1 sm:flex-initial py-2 px-3.5 rounded-xl font-bold text-xs sm:text-sm font-heading flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm whitespace-nowrap",
              activeTab === 'upcoming'
                ? "bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-cyan-950/40"
                : "text-slate-400 hover:text-white hover:bg-slate-850"
            )}
          >
            <CalendarClock className="w-4 h-4 text-cyan-400" />
            <span>Upcoming &amp; Recurring</span>
            {pendingUpcomingOccurrences.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                {pendingUpcomingOccurrences.length}
              </span>
            )}
          </button>

          <button
            type="button"
            id="cashflow-view-analytics-btn"
            onClick={() => setActiveTab('analytics')}
            className={cn(
              "flex-1 sm:flex-initial py-2 px-3.5 rounded-xl font-bold text-xs sm:text-sm font-heading flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm whitespace-nowrap",
              activeTab === 'analytics'
                ? "bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-cyan-950/40"
                : "text-slate-400 hover:text-white hover:bg-slate-850"
            )}
          >
            <BarChart3 className="w-4 h-4 text-cyan-400" />
            <span>Analytics &amp; Audit Trail</span>
          </button>
        </div>

        <div className="hidden md:flex items-center gap-2 text-xs font-mono text-slate-400 pr-2">
          <ShieldCheck className="w-4 h-4 text-cyan-400" />
          <span>Financial Event Auditability</span>
        </div>
      </div>

      {activeTab === 'analytics' ? (
        <ErrorBoundary compact fallbackTitle="Cashflow analytics unavailable">
          <CashflowAnalyticsView />
        </ErrorBoundary>
      ) : activeTab === 'upcoming' ? (
        <CashflowUpcomingView
          onRecordExpense={handleRecordExpenseFromUpcoming}
          onRecordIncome={handleRecordIncomeFromUpcoming}
          onRecordTransfer={handleRecordTransferFromUpcoming}
          onRecordCardPayment={handleRecordCardPaymentFromUpcoming}
          onRecordInvestment={handleRecordInvestmentFromUpcoming}
          onInspectTransaction={(tx) => setInspectingTransaction(tx)}
          onOpenManageCommitments={() => setIsManageCommitmentsOpen(true)}
        />
      ) : (
        <>
          {/* Requirement 13: Compact Upcoming Card/Section on Cashflow Dashboard */}
          <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-[#0d162a] via-[#091122] to-[#0a1224] border border-amber-500/30 shadow-lg space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2.5 border-b border-slate-800/80">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                  <CalendarClock className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider font-heading">
                      Upcoming Financial Events
                    </h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono">
                      Expected ≠ Actual
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Next scheduled events. Balances & Net Worth remain unchanged until explicitly recorded.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto">
                <button
                  type="button"
                  id="cashflow-dashboard-view-all-upcoming-btn"
                  onClick={() => setActiveTab('upcoming')}
                  className="px-3.5 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-750 text-cyan-400 hover:text-cyan-300 border border-slate-700/80 text-xs font-semibold cursor-pointer transition-colors font-heading flex items-center gap-1 shadow-sm"
                >
                  <span>View All ({pendingUpcomingOccurrences.length})</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {pendingUpcomingOccurrences.length === 0 ? (
              <div className="py-4 px-3 rounded-2xl bg-slate-900/40 border border-slate-800/60 text-center text-xs text-slate-400">
                <span>All scheduled commitments for this period are recorded or up to date.</span>
              </div>
            ) : (
              <div className="space-y-2">
                {pendingUpcomingOccurrences.slice(0, 5).map((occ) => {
                  const isToday = occ.daysRemaining === 0;
                  const isTomorrow = occ.daysRemaining === 1;
                  const isOverdue = occ.isOverdue;

                  return (
                    <div
                      key={occ.id}
                      className={cn(
                        "p-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all",
                        isOverdue || isToday
                          ? "bg-amber-950/20 border-amber-500/40"
                          : "bg-slate-900/60 border-slate-800 hover:border-slate-700"
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Relative date badge: Today, Tomorrow, or Upcoming date */}
                        <span
                          className={cn(
                            "px-2.5 py-1 rounded-xl text-[10.5px] font-bold font-mono uppercase tracking-wider shrink-0 text-center min-w-[76px]",
                            isToday
                              ? "bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse"
                              : isTomorrow
                              ? "bg-blue-500/20 text-cyan-300 border border-blue-500/30"
                              : isOverdue
                              ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                              : "bg-slate-800 text-slate-300 border border-slate-700"
                          )}
                        >
                          {isToday ? "Today" : isTomorrow ? "Tomorrow" : occ.relativeLabel}
                        </span>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-xs sm:text-sm font-bold text-white truncate font-heading">
                              {occ.name}
                            </h4>
                            <span
                              className={cn(
                                "text-[9.5px] font-bold px-1.5 py-0.2 rounded font-mono uppercase",
                                occ.type === "INCOME"
                                  ? "bg-emerald-950/80 text-emerald-300 border border-emerald-800/60"
                                  : occ.type === "CARD_PAYMENT"
                                  ? "bg-purple-950/80 text-purple-300 border border-purple-800/60"
                                  : occ.type === "TRANSFER"
                                  ? "bg-cyan-950/80 text-cyan-300 border border-cyan-800/60"
                                  : occ.type === "SIP"
                                  ? "bg-blue-950/80 text-blue-300 border border-blue-800/60"
                                  : "bg-rose-950/80 text-rose-300 border border-rose-800/60"
                              )}
                            >
                              Expected {occ.type === 'CARD_PAYMENT' ? 'Card Payment' : occ.type === 'SIP' ? 'Investment' : occ.type}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[10.5px] text-slate-400 mt-0.5 flex-wrap">
                            <span className="font-mono text-slate-300">{formatFinancialDate(occ.date)}</span>
                            {occ.sourceName && (
                              <>
                                <span>•</span>
                                <span className="truncate max-w-[130px]">{occ.sourceName}</span>
                              </>
                            )}
                            {occ.destinationName && (
                              <>
                                <span>→</span>
                                <span className="truncate max-w-[130px]">{occ.destinationName}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <span
                          className={cn(
                            "text-sm sm:text-base font-black font-mono",
                            occ.type === "INCOME" ? "text-emerald-400" : "text-white"
                          )}
                        >
                          {occ.type === "INCOME" ? "+" : ""}{formatRupee(occ.amount)}
                        </span>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            id={`compact-record-btn-${occ.id}`}
                            onClick={() => handleRecordAnyOccurrence(occ)}
                            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white text-xs font-bold shadow-md cursor-pointer transition-all"
                          >
                            Record Now
                          </button>
                          <button
                            type="button"
                            title="Skip this occurrence"
                            id={`compact-skip-btn-${occ.id}`}
                            onClick={() => handleQuickSkip(occ)}
                            className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-400 hover:text-slate-200 border border-slate-700 text-xs font-semibold cursor-pointer transition-colors"
                          >
                            Skip
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
      {/* 2. Top Metric Cards: Income, Expenses, Surplus, Investments */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {/* INCOME */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#0b1325]/90 border border-emerald-900/30 hover:border-emerald-600/40 transition-all shadow-lg flex flex-col justify-between relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none" />
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-bold tracking-wider text-emerald-400 uppercase font-heading">
              Income
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <ArrowDownLeft className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">
              {formatRupee(monthIncome)}
            </div>
            <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1 font-mono">
              <Clock className="w-3 h-3 text-slate-500" />
              <span>{incomeCount} transaction{incomeCount === 1 ? '' : 's'} for {monthNames[currentMonthIndex]}</span>
            </p>
          </div>
        </div>

        {/* EXPENSES */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#0b1325]/90 border border-rose-900/30 hover:border-rose-600/40 transition-all shadow-lg flex flex-col justify-between relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-rose-500/5 rounded-full blur-2xl pointer-events-none" />
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-bold tracking-wider text-rose-400 uppercase font-heading">
              Expenses
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
              <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">
              {formatRupee(monthExpenses)}
            </div>
            <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1 font-mono">
              <Clock className="w-3 h-3 text-slate-500" />
              <span>
                {expenseCount} transaction{expenseCount === 1 ? '' : 's'} for {monthNames[currentMonthIndex]}
                {monthRefunds > 0 && <span className="text-teal-400 font-semibold ml-1">({formatRupee(monthRefunds)} refunded)</span>}
              </span>
            </p>
          </div>
        </div>

        {/* SURPLUS / NET CASHFLOW */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#0b1325]/90 border border-cyan-900/30 hover:border-cyan-600/40 transition-all shadow-lg flex flex-col justify-between relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/5 rounded-full blur-2xl pointer-events-none" />
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-bold tracking-wider text-cyan-400 uppercase font-heading">
              Surplus
            </span>
            <div className="w-8 h-8 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
              <Sparkles className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div>
            <div className={cn(
              "text-2xl sm:text-3xl font-black font-mono tracking-tight",
              monthSurplus < 0 ? "text-rose-400" : monthSurplus > 0 ? "text-emerald-400" : "text-white"
            )}>
              {monthSurplus < 0
                ? `−₹${formatRupee(Math.abs(monthSurplus), { includeSymbol: false })}`
                : monthSurplus > 0
                ? `+₹${formatRupee(monthSurplus, { includeSymbol: false })}`
                : '₹0'}
            </div>
            <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
              <span>Net Cashflow (Income − Expenses)</span>
            </p>
          </div>
        </div>

        {/* INVESTMENTS & SIPS (Task 14) */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#0b1325]/90 border border-indigo-900/30 hover:border-indigo-600/40 transition-all shadow-lg flex flex-col justify-between relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/5 rounded-full blur-2xl pointer-events-none" />
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-bold tracking-wider text-indigo-400 uppercase font-heading">
              Investments / SIP
            </span>
            <div className="w-8 h-8 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
              <Coins className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">
              {formatRupee(monthInvestments)}
            </div>
            <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1 font-mono">
              <Clock className="w-3 h-3 text-slate-500" />
              <span>
                {investmentCount} contribution{investmentCount === 1 ? '' : 's'} • Asset Transfer
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* 3. Quick Actions */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#090f1d] border border-slate-800 shadow-md">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-heading flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            <span>Quick Actions</span>
          </h2>

          {Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV) && (
            <button
              type="button"
              id="cashflow-reset-test-data-btn"
              onClick={() => setIsResetTestModalOpen(true)}
              className="text-[11px] text-cyan-400 hover:text-cyan-300 font-bold flex items-center gap-1.5 cursor-pointer transition-colors bg-cyan-950/60 hover:bg-cyan-950/90 px-2.5 py-1 rounded-xl border border-cyan-800/50 shadow-sm"
              title="Reset vault and seed the Task 6 & 7 Smart Split scenario"
            >
              <RotateCcw className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Reset &amp; Add Test Data</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          {/* 1. Add Income */}
          <button
            type="button"
            id="cashflow-add-income-btn"
            onClick={() => setIsAddIncomeModalOpen(true)}
            className="py-3 px-3 rounded-xl bg-gradient-to-r from-emerald-600/20 via-emerald-600/15 to-transparent hover:from-emerald-600/30 hover:to-emerald-600/10 border border-emerald-500/40 hover:border-emerald-500/70 text-emerald-300 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md group"
          >
            <div className="w-6 h-6 rounded-lg bg-emerald-500/20 flex items-center justify-center text-emerald-300 group-hover:scale-110 transition-transform">
              <Plus className="w-4 h-4 stroke-[2.5]" />
            </div>
            <span className="font-heading">+ Add Income</span>
          </button>

          {/* 2. Add Expense */}
          <button
            type="button"
            id="cashflow-add-expense-btn"
            onClick={() => setIsAddExpenseModalOpen(true)}
            className="py-3 px-3 rounded-xl bg-gradient-to-r from-rose-600/20 via-rose-600/15 to-transparent hover:from-rose-600/30 hover:to-rose-600/10 border border-rose-500/40 hover:border-rose-500/70 text-rose-300 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md group"
          >
            <div className="w-6 h-6 rounded-lg bg-rose-500/20 flex items-center justify-center text-rose-300 group-hover:scale-110 transition-transform">
              <Minus className="w-4 h-4 stroke-[2.5]" />
            </div>
            <span className="font-heading">- Add Expense</span>
          </button>

          {/* 3. Transfer Money */}
          <button
            type="button"
            id="cashflow-transfer-btn"
            onClick={() => setIsTransferModalOpen(true)}
            className="py-3 px-3 rounded-xl bg-gradient-to-r from-cyan-600/20 via-cyan-600/15 to-transparent hover:from-cyan-600/30 hover:to-cyan-600/10 border border-cyan-500/40 hover:border-cyan-500/70 text-cyan-300 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md group"
          >
            <div className="w-6 h-6 rounded-lg bg-cyan-500/20 flex items-center justify-center text-cyan-300 group-hover:scale-110 transition-transform">
              <ArrowLeftRight className="w-4 h-4 stroke-[2.5]" />
            </div>
            <span className="font-heading">↔ Transfer</span>
          </button>

          {/* 4. Pay Credit Card */}
          <button
            type="button"
            id="cashflow-pay-card-btn"
            onClick={() => setIsPayCardModalOpen(true)}
            className="py-3 px-3 rounded-xl bg-gradient-to-r from-purple-600/20 via-purple-600/15 to-transparent hover:from-purple-600/30 hover:to-purple-600/10 border border-purple-500/40 hover:border-purple-500/70 text-purple-300 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md group"
          >
            <div className="w-6 h-6 rounded-lg bg-purple-500/20 flex items-center justify-center text-purple-300 group-hover:scale-110 transition-transform">
              <CreditCardIcon className="w-4 h-4 stroke-[2.5]" />
            </div>
            <span className="font-heading">💳 Pay Card</span>
          </button>

          {/* 5. Record Investment / SIP (Task 14) */}
          <button
            type="button"
            id="cashflow-record-investment-btn"
            onClick={() => {
              setInitialInvestmentValues(null);
              setIsRecordInvestmentModalOpen(true);
            }}
            className="py-3 px-3 rounded-xl bg-gradient-to-r from-indigo-600/25 via-violet-600/20 to-transparent hover:from-indigo-600/35 hover:to-violet-600/15 border border-indigo-500/40 hover:border-indigo-500/70 text-indigo-300 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md group col-span-2 sm:col-span-2"
          >
            <div className="w-6 h-6 rounded-lg bg-indigo-500/20 flex items-center justify-center text-indigo-300 group-hover:scale-110 transition-transform">
              <Coins className="w-4 h-4 stroke-[2.5]" />
            </div>
            <span className="font-heading">📈 Record Investment / SIP</span>
          </button>

          {/* 6. Financial Goals (Task 13) */}
          <button
            type="button"
            id="cashflow-quick-goals-btn"
            onClick={() => setIsFinancialGoalsHubOpen(true)}
            className="py-3 px-3 rounded-xl bg-gradient-to-r from-emerald-600/20 via-teal-600/15 to-transparent hover:from-emerald-600/30 hover:to-teal-600/10 border border-emerald-500/40 hover:border-emerald-500/70 text-emerald-300 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md group"
          >
            <div className="w-6 h-6 rounded-lg bg-emerald-500/20 flex items-center justify-center text-emerald-300 group-hover:scale-110 transition-transform">
              <Target className="w-4 h-4 stroke-[2.5]" />
            </div>
            <span className="font-heading">🎯 Financial Goals</span>
          </button>

          {/* 7. Budget Command Center (Task 12) */}
          <button
            type="button"
            id="cashflow-quick-budgets-btn"
            onClick={() => setIsBudgetCommandCenterOpen(true)}
            className="py-3 px-3 rounded-xl bg-gradient-to-r from-amber-600/20 via-orange-600/15 to-transparent hover:from-amber-600/30 hover:to-orange-600/10 border border-amber-500/40 hover:border-amber-500/70 text-amber-300 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md group"
          >
            <div className="w-6 h-6 rounded-lg bg-amber-500/20 flex items-center justify-center text-amber-300 group-hover:scale-110 transition-transform">
              <PieChart className="w-4 h-4 stroke-[2.5]" />
            </div>
            <span className="font-heading">🎯 Budget Hub</span>
          </button>
        </div>
      </div>

      {/* Requirement 9: Compact Budget Progress Section on Cashflow Dashboard */}
      <BudgetProgressCard
        selectedMonthStart={monthStart}
        selectedMonthEnd={monthEnd}
        selectedMonthLabel={monthLabel}
        onOpenBudgetCommandCenter={() => setIsBudgetCommandCenterOpen(true)}
        onOpenAddBudget={() => {
          setBudgetToEdit(null);
          setIsAddBudgetModalOpen(true);
        }}
      />

      {/* Requirement Task 13: Compact Financial Goals Section on Cashflow Dashboard */}
      <FinancialGoalsCard
        onOpenGoalsHub={() => setIsFinancialGoalsHubOpen(true)}
        onOpenAddGoal={() => {
          setGoalToEdit(null);
          setIsAddGoalModalOpen(true);
        }}
      />

      {/* 4. Category Management Access Card */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#0d162a] via-[#091122] to-[#0d182b] border border-cyan-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Tags className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-bold text-white font-heading">
              Cashflow Categories &amp; Subcategories
            </h2>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-950/80 border border-cyan-800/60 text-cyan-300 font-mono">
              2-Level System
            </span>
          </div>
          <p className="text-xs text-slate-400 max-w-xl">
            Manage income &amp; expense categories for Cashflow with child subcategories, custom colors, and icons.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/categories')}
          className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 via-cyan-600 to-teal-600 hover:from-blue-500 hover:to-teal-500 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md flex-shrink-0 font-heading transition-all"
        >
          <Tags className="w-4 h-4" />
          <span>Cashflow Categories</span>
        </button>
      </div>

      {/* 5. Main Content Grid: Recent Transactions & Spending Analysis */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* RECENT TRANSACTIONS */}
        <div className="p-5 sm:p-6 rounded-3xl bg-[#090f1e]/90 border border-slate-800 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-800/80 mb-4 gap-2">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-cyan-400" />
                <h2 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider font-heading">
                  {transactionFilter === 'actual' ? 'Recent Transactions' : 'Upcoming Commitments'}
                </h2>
              </div>

              {/* Requirement 15: Transaction Filter (Actual vs Upcoming) */}
              <div className="flex items-center gap-1 p-0.5 rounded-xl bg-slate-950/90 border border-slate-800">
                <button
                  type="button"
                  id="cashflow-filter-actual-btn"
                  onClick={() => setTransactionFilter('actual')}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-xs font-bold font-heading transition-all cursor-pointer flex items-center gap-1",
                    transactionFilter === 'actual'
                      ? "bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-sm"
                      : "text-slate-400 hover:text-white"
                  )}
                >
                  <span>Actual</span>
                  <span className="text-[10px] font-mono opacity-80">({monthTransactions.length})</span>
                </button>
                <button
                  type="button"
                  id="cashflow-filter-upcoming-btn"
                  onClick={() => setTransactionFilter('upcoming')}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-xs font-bold font-heading transition-all cursor-pointer flex items-center gap-1",
                    transactionFilter === 'upcoming'
                      ? "bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-sm"
                      : "text-slate-400 hover:text-white"
                  )}
                >
                  <span>Upcoming</span>
                  <span className="text-[10px] font-mono opacity-80">({monthOccurrences.length})</span>
                </button>
              </div>
            </div>

            {/* MM-01 Import, Reconciliation, Recording Mode & Source Filter Toolbar */}
            <div className="mb-4 p-3 rounded-2xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] space-y-2.5" data-ui-v2="">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    id="cashflow-mm-import-btn"
                    onClick={() => setIsMmImportModalOpen(true)}
                    className="min-h-[38px] px-3 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90 transition-opacity"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Import Money Manager Excel</span>
                  </button>
                  <button
                    type="button"
                    id="cashflow-mm-recon-btn"
                    onClick={() => setIsMmReconModalOpen(true)}
                    className="min-h-[38px] px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Reconciliation{mmImportedCount > 0 ? ` (${mmImportedCount})` : ''}</span>
                  </button>
                </div>

                {/* Default Manual Recording Mode Toggle */}
                <div className="flex items-center gap-1.5 text-[11px]">
                  <span className="text-[var(--color-text-muted)] font-medium hidden sm:inline">New Entry Mode:</span>
                  <button
                    type="button"
                    onClick={() =>
                      handleToggleDefaultRecordingMode(
                        defaultRecordingMode === 'TRACKING_ONLY' ? 'LINKED_ACCOUNTING' : 'TRACKING_ONLY'
                      )
                    }
                    className={cn(
                      'min-h-[36px] px-2.5 rounded-xl border font-semibold cursor-pointer transition-colors',
                      defaultRecordingMode === 'TRACKING_ONLY'
                        ? 'bg-amber-500/12 border-amber-500/35 text-amber-400'
                        : 'bg-emerald-500/12 border-emerald-500/35 text-emerald-400'
                    )}
                    title="Applies only to future manual Cashflow entries. Existing and imported transactions are never modified."
                  >
                    {defaultRecordingMode === 'TRACKING_ONLY' ? 'Tracking Only (Default)' : 'Linked Accounting'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAdvancedFilters((v) => !v)}
                    className="min-h-[36px] px-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] inline-flex items-center gap-1 cursor-pointer"
                    aria-label="Toggle transaction filters"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Filters</span>
                  </button>
                </div>
              </div>

              {/* Compact Source & Mode Filter Chips */}
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['ALL', 'All'],
                    ['AFINITY_NATIVE', 'Native Afinity'],
                    ['MONEY_MANAGER', 'Money Manager Imports'],
                    ['TRACKING_ONLY', 'Tracking Only'],
                    ['LINKED_ACCOUNTING', 'Linked Accounting'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setSourceFilter(val)}
                    className={cn(
                      'min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors',
                      sourceFilter === val
                        ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] border-[var(--color-accent-primary)]'
                        : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]'
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {showAdvancedFilters && (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-[var(--color-border-subtle)]">
                  <select
                    aria-label="Filter by type"
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value as any)}
                    className="min-h-[36px] px-2 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-primary)]"
                  >
                    <option value="ALL">All Types</option>
                    <option value="INCOME">Income</option>
                    <option value="EXPENSE">Expenses</option>
                    <option value="TRANSFER">Transfers</option>
                  </select>
                  <select
                    aria-label="Filter by category"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="min-h-[36px] px-2 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-primary)]"
                  >
                    <option value="ALL">All Categories</option>
                    {availableCategories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Filter by account"
                    value={accountFilter}
                    onChange={(e) => setAccountFilter(e.target.value)}
                    className="min-h-[36px] px-2 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-primary)]"
                  >
                    <option value="ALL">All Accounts</option>
                    {availableAccounts.map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                  <input
                    type="date"
                    aria-label="Custom start date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="min-h-[36px] px-2 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-primary)]"
                  />
                  <input
                    type="date"
                    aria-label="Custom end date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="min-h-[36px] px-2 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-primary)]"
                  />
                </div>
              )}
            </div>

            {/* Transactions List or Empty State (Requirement 15: Filtered by Actual vs Upcoming) */}
            {transactionFilter === 'actual' ? (
              monthTransactions.length === 0 ? (
                <div className="py-12 sm:py-16 px-4 flex flex-col items-center justify-center text-center">
                  <div className="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-600 mb-3 shadow-inner">
                    <Receipt className="w-7 h-7 stroke-[1.5]" />
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-200 font-heading mb-1">
                    No transactions yet
                  </h3>
                  <p className="text-xs text-slate-400 max-w-sm mb-4">
                    Your income and expense logs for {monthLabel} will appear here once recorded.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAddIncomeModalOpen(true)}
                      className="py-2 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 hover:text-white border border-emerald-900/40 text-xs font-bold transition-all cursor-pointer font-heading flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Record First Income</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAddExpenseModalOpen(true)}
                      className="py-2 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-rose-300 hover:text-white border border-rose-900/40 text-xs font-bold transition-all cursor-pointer font-heading flex items-center gap-1.5"
                    >
                      <Minus className="w-3.5 h-3.5" />
                      <span>Record First Expense</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-slate-800">
                  {monthTransactions.map((tx) => {
                    const isIncome = tx.type === 'INCOME';
                    const isTransfer = tx.type === 'TRANSFER';
                    const isCardPayment = tx.type === 'CARD_PAYMENT';
                    const isInvestment = tx.type === 'INVESTMENT';
                    const isExpense = tx.type === 'EXPENSE' || (!isIncome && !isTransfer && !isCardPayment && !isInvestment);

                    return (
                      <div
                        key={tx.id}
                        className="p-3.5 rounded-2xl bg-slate-900/70 hover:bg-slate-850/80 border border-slate-800/80 hover:border-slate-700 transition-all flex flex-col gap-2.5 group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={cn(
                              'w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform',
                              isIncome
                                ? 'bg-emerald-950/40 border-emerald-800/40 text-emerald-400'
                                : isTransfer
                                ? 'bg-cyan-950/40 border-cyan-800/40 text-cyan-400'
                                : isCardPayment
                                ? 'bg-purple-950/40 border-purple-800/40 text-purple-400'
                                : isInvestment
                                ? 'bg-indigo-950/40 border-indigo-800/40 text-indigo-400'
                                : 'bg-rose-950/40 border-rose-800/40 text-rose-400'
                            )}
                          >
                            {isIncome ? (
                              <ArrowDownLeft className="w-5 h-5 stroke-[2.5]" />
                            ) : isTransfer ? (
                              <ArrowLeftRight className="w-5 h-5 stroke-[2.5]" />
                            ) : isCardPayment ? (
                              <CreditCardIcon className="w-5 h-5 stroke-[2.5]" />
                            ) : isInvestment ? (
                              <Coins className="w-5 h-5 stroke-[2.5]" />
                            ) : (
                              <Minus className="w-5 h-5 stroke-[2.5]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center flex-wrap gap-x-2 gap-y-1">
                              <h4 className="text-xs sm:text-sm font-bold text-white truncate font-heading">
                                {isTransfer
                                  ? tx.description || `${tx.paymentSourceName} → ${tx.destinationName}`
                                  : isCardPayment
                                  ? tx.description || `Payment to ${tx.destinationName || 'Credit Card'}`
                                  : isInvestment
                                  ? tx.description || `${tx.paymentSourceName} → ${tx.destinationName || tx.investmentDetails?.investmentName || 'Investment'}`
                                  : tx.description || tx.merchant || tx.subcategoryName || tx.categoryName}
                              </h4>
                              {isTransfer ? (
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-cyan-950/80 border border-cyan-800/50 text-cyan-300 font-mono">
                                  Transfer
                                </span>
                              ) : isCardPayment ? (
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-purple-950/80 border border-purple-800/50 text-purple-300 font-mono">
                                  Bill Settlement
                                </span>
                              ) : isInvestment ? (
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-950/80 border border-indigo-800/50 text-indigo-300 font-mono">
                                  {tx.investmentDetails?.sipId ? 'SIP Mandate' : 'Investment'}
                                </span>
                              ) : (tx.description || tx.merchant) ? (
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 font-mono">
                                  {tx.subcategoryName || tx.categoryName}
                                </span>
                              ) : null}
                              {isExpense && tx.isSplit && tx.splitDetails && (
                                <span className="text-[9.5px] font-bold px-1.5 py-0.2 rounded bg-amber-950/70 border border-amber-800/60 text-amber-300 font-mono flex items-center gap-0.5">
                                  <Users className="w-2.5 h-2.5" />
                                  <span>Split</span>
                                </span>
                              )}
                              {tx.source === 'MONEY_MANAGER' && (
                                <span className="text-[9.5px] font-bold px-1.5 py-0.2 rounded bg-indigo-950/80 border border-indigo-700/60 text-indigo-300 font-mono shrink-0">
                                  Imported
                                </span>
                              )}
                              {tx.balanceImpactMode === 'TRACKING_ONLY' && (
                                <span className="text-[9.5px] font-bold px-1.5 py-0.2 rounded bg-amber-950/80 border border-amber-700/60 text-amber-300 font-mono shrink-0">
                                  Tracking Only
                                </span>
                              )}
                            </div>

                            {/* Smart Split breakdown if split transaction */}
                            {isExpense && tx.isSplit && tx.splitDetails && (
                              <div className="text-[10.5px] text-amber-300/90 font-mono mt-0.5 flex items-center gap-1.5 flex-wrap">
                                <span className="text-slate-400">{formatRupee(tx.splitDetails.totalAmount)} paid:</span>
                                <span className="text-rose-300 font-semibold">You {formatRupee(tx.splitDetails.myShare)}</span>
                                {tx.splitDetails.participants && tx.splitDetails.participants.length > 0 ? (
                                  tx.splitDetails.participants.map((p, pIdx) => {
                                    const linkedKb = (khatabookEntries || []).find(
                                      (k) =>
                                        (p.khatabookEntryId && k.id === p.khatabookEntryId) ||
                                        (k.cashflowTransactionId === tx.id && k.personName.trim().toLowerCase() === p.personName.trim().toLowerCase())
                                    );
                                    const isSettled = Boolean(p.isSettled || linkedKb?.isSettled);
                                    const remaining = linkedKb ? linkedKb.remainingAmount : (isSettled ? 0 : p.share);
                                    const paid = linkedKb ? linkedKb.paidAmount : (isSettled ? p.share : 0);

                                    return (
                                      <React.Fragment key={pIdx}>
                                        <span className="text-slate-500">•</span>
                                        <span className="text-emerald-300 font-semibold flex items-center gap-1.5 flex-wrap">
                                          <span>{p.personName} {formatRupee(p.share)}</span>
                                          {isSettled ? (
                                            <span className="text-[9.5px] font-sans font-bold px-1.5 py-0.2 rounded bg-emerald-950/80 border border-emerald-800/60 text-emerald-400">
                                              ✓ Settled
                                            </span>
                                          ) : paid > 0 ? (
                                            <span className="text-[9.5px] font-sans text-amber-300">
                                              ({formatRupee(remaining)} left)
                                            </span>
                                          ) : null}
                                          {!isSettled && linkedKb && (
                                            <button
                                              type="button"
                                              id={`cashflow-settle-btn-${p.khatabookEntryId || pIdx}`}
                                              onClick={() => setSettleEntry(linkedKb)}
                                              className="text-[9.5px] font-sans font-bold px-1.5 py-0.2 rounded bg-cyan-950/90 hover:bg-cyan-900 border border-cyan-700/60 text-cyan-300 hover:text-cyan-200 transition-all cursor-pointer"
                                              title={`Settle ${p.personName}'s receivable`}
                                            >
                                              Settle
                                            </button>
                                          )}
                                        </span>
                                      </React.Fragment>
                                    );
                                  })
                                ) : (
                                  (() => {
                                    const linkedKb = (khatabookEntries || []).find(
                                      (k) =>
                                        (tx.splitDetails?.khatabookEntryId && k.id === tx.splitDetails.khatabookEntryId) ||
                                        (k.cashflowTransactionId === tx.id && k.personName.trim().toLowerCase() === tx.splitDetails?.personName?.trim().toLowerCase())
                                    );
                                    const isSettled = Boolean(linkedKb?.isSettled);
                                    const remaining = linkedKb ? linkedKb.remainingAmount : (isSettled ? 0 : (tx.splitDetails?.theirShare || 0));
                                    const paid = linkedKb ? linkedKb.paidAmount : (isSettled ? (tx.splitDetails?.theirShare || 0) : 0);

                                    return (
                                      <>
                                        <span className="text-slate-500">•</span>
                                        <span className="text-emerald-300 font-semibold flex items-center gap-1.5 flex-wrap">
                                          <span>{tx.splitDetails?.personName} {formatRupee(tx.splitDetails?.theirShare || 0)}</span>
                                          {isSettled ? (
                                            <span className="text-[9.5px] font-sans font-bold px-1.5 py-0.2 rounded bg-emerald-950/80 border border-emerald-800/60 text-emerald-400">
                                              ✓ Settled
                                            </span>
                                          ) : paid > 0 ? (
                                            <span className="text-[9.5px] font-sans text-amber-300">
                                              ({formatRupee(remaining)} left)
                                            </span>
                                          ) : null}
                                          {!isSettled && linkedKb && (
                                            <button
                                              type="button"
                                              id={`cashflow-settle-btn-v1-${tx.id}`}
                                              onClick={() => setSettleEntry(linkedKb)}
                                              className="text-[9.5px] font-sans font-bold px-1.5 py-0.2 rounded bg-cyan-950/90 hover:bg-cyan-900 border border-cyan-700/60 text-cyan-300 hover:text-cyan-200 transition-all cursor-pointer"
                                            >
                                              Settle
                                            </button>
                                          )}
                                        </span>
                                      </>
                                    );
                                  })()
                                )}
                              </div>
                            )}

                            {/* Source Details & Transfer / Card Movement indicator */}
                            {isTransfer ? (
                              <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-400 flex-wrap">
                                <span className="flex items-center gap-1 font-mono text-[10.5px] text-slate-300">
                                  {renderSourceIcon(tx.paymentSourceType)}
                                  <span className="truncate max-w-[120px]">{tx.paymentSourceName}</span>
                                </span>
                                <span className="text-cyan-400 font-bold">→</span>
                                <span className="flex items-center gap-1 font-mono text-[10.5px] text-slate-300">
                                  {renderSourceIcon(tx.destinationType || 'bank')}
                                  <span className="truncate max-w-[120px]">{tx.destinationName}</span>
                                </span>
                                <span>•</span>
                                <span className="font-mono text-slate-400 text-[10.5px]">
                                  {formatTxDate(tx.date)}
                                </span>
                                {tx.notes && (
                                  <>
                                    <span>•</span>
                                    <span className="text-slate-400 italic truncate max-w-[150px]">{tx.notes}</span>
                                  </>
                                )}
                              </div>
                            ) : isCardPayment ? (
                              <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-400 flex-wrap">
                                <span className="flex items-center gap-1 font-mono text-[10.5px] text-slate-300">
                                  {renderSourceIcon(tx.paymentSourceType)}
                                  <span className="truncate max-w-[120px]">{tx.paymentSourceName}</span>
                                </span>
                                <span className="text-purple-400 font-bold">→</span>
                                <span className="flex items-center gap-1 font-mono text-[10.5px] text-purple-300 font-semibold">
                                  <CreditCardIcon className="w-3.5 h-3.5 text-purple-400" />
                                  <span className="truncate max-w-[120px]">{tx.destinationName}</span>
                                </span>
                                <span>•</span>
                                <span className="font-mono text-slate-400 text-[10.5px]">
                                  {formatTxDate(tx.date)}
                                </span>
                                {tx.notes && (
                                  <>
                                    <span>•</span>
                                    <span className="text-slate-400 italic truncate max-w-[150px]">{tx.notes}</span>
                                  </>
                                )}
                              </div>
                            ) : isInvestment ? (
                              <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-400 flex-wrap">
                                <span className="flex items-center gap-1 font-mono text-[10.5px] text-slate-300">
                                  {renderSourceIcon(tx.paymentSourceType)}
                                  <span className="truncate max-w-[120px]">{tx.paymentSourceName}</span>
                                </span>
                                <span className="text-indigo-400 font-bold">→</span>
                                <span className="flex items-center gap-1 font-mono text-[10.5px] text-indigo-300 font-semibold">
                                  <TrendingUp className="w-3.5 h-3.5 text-indigo-400" />
                                  <span className="truncate max-w-[140px]">{tx.destinationName || tx.investmentDetails?.investmentName || 'Investment'}</span>
                                </span>
                                <span>•</span>
                                <span className="font-mono text-slate-400 text-[10.5px]">
                                  {formatTxDate(tx.date)}
                                </span>
                                {tx.investmentDetails?.unitsPurchased && (
                                  <span className="text-cyan-400 font-mono text-[10px]">
                                    ({tx.investmentDetails.unitsPurchased} units)
                                  </span>
                                )}
                                {tx.notes && (
                                  <>
                                    <span>•</span>
                                    <span className="text-slate-400 italic truncate max-w-[150px]">{tx.notes}</span>
                                  </>
                                )}
                              </div>
                            ) : (
                              <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
                                <span className="flex items-center gap-1 font-mono text-[10.5px]">
                                  {renderSourceIcon(tx.paymentSourceType)}
                                  <span className="truncate max-w-[130px] sm:max-w-[180px]">
                                    {tx.paymentSourceName}
                                  </span>
                                </span>
                                <span>•</span>
                                <span className="font-mono text-slate-400 text-[10.5px]">
                                  {formatTxDate(tx.date)}
                                </span>
                              </div>
                            )}

                            {/* Cashback Badge (Task 8) */}
                            {tx.cashbackDetails?.enabled && tx.cashbackDetails.amount > 0 && (
                              <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-950/80 border border-purple-800/60 text-purple-300 font-semibold flex items-center gap-1">
                                  <Gift className="w-3 h-3 text-purple-400" />
                                  <span>{formatRupee(tx.cashbackDetails.amount)} Cashback into {tx.cashbackDetails.destinationName}</span>
                                </span>
                              </div>
                            )}

                            {/* Refund Badge (Task 8) */}
                            {tx.refundDetails && tx.refundDetails.totalRefunded > 0 && (
                              <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                                <span className={cn(
                                  "text-[10px] font-mono px-2 py-0.5 rounded-full border font-semibold flex items-center gap-1",
                                  tx.refundDetails.remainingRefundable === 0
                                    ? "bg-teal-950/80 border-teal-800/60 text-teal-300"
                                    : "bg-emerald-950/80 border-emerald-800/60 text-emerald-300"
                                )}>
                                  <RotateCcw className="w-2.5 h-2.5" />
                                  <span>
                                    {tx.refundDetails.remainingRefundable === 0
                                      ? `✓ Fully Refunded (${formatRupee(tx.refundDetails.totalRefunded)})`
                                      : `${formatRupee(tx.refundDetails.totalRefunded)} Refunded (${formatRupee(tx.refundDetails.remainingRefundable)} left)`}
                                  </span>
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="pt-2 border-t border-slate-800/60 flex items-center justify-between flex-wrap gap-2">
                          <div
                            className={cn(
                              'text-sm sm:text-base font-black font-mono',
                              isIncome
                                ? 'text-emerald-400'
                                : isTransfer
                                ? 'text-cyan-300'
                                : isCardPayment
                                ? 'text-purple-300'
                                : isInvestment
                                ? 'text-indigo-400'
                                : 'text-rose-400'
                            )}
                          >
                            {isIncome
                              ? `+${formatRupee(tx.amount)}`
                              : isTransfer
                              ? `↔ ${formatRupee(tx.amount)}`
                              : isCardPayment
                              ? `${formatRupee(tx.amount)}`
                              : isInvestment
                              ? `${formatRupee(tx.amount)}`
                              : `−${formatRupee(tx.amount)}`}
                          </div>
                          <div className="flex items-center flex-wrap gap-1.5 justify-end">
                            <span
                              className={cn(
                                'text-[9.5px] uppercase font-bold tracking-wider font-heading px-1.5 py-0.2 rounded',
                                isIncome
                                  ? 'text-emerald-400 bg-emerald-950/60 border border-emerald-800/40'
                                  : isTransfer
                                  ? 'text-cyan-400 bg-cyan-950/60 border border-cyan-800/40'
                                  : isCardPayment
                                  ? 'text-purple-400 bg-purple-950/60 border border-purple-800/40'
                                  : isInvestment
                                  ? 'text-indigo-300 bg-indigo-950/60 border border-indigo-800/40'
                                  : tx.isSplit
                                  ? 'text-amber-400 bg-amber-950/60 border border-amber-800/40'
                                  : 'text-rose-400 bg-rose-950/60 border border-rose-800/40'
                              )}
                            >
                              {isIncome
                                ? 'Income'
                                : isTransfer
                                ? 'Transfer'
                                : isCardPayment
                                ? 'Card Payment'
                                : isInvestment
                                ? (tx.investmentDetails?.sipId ? 'SIP' : 'Investment')
                                : tx.isSplit
                                ? 'My Share'
                                : 'Expense'}
                            </span>

                            {/* Refund Button for Expense Transactions (Task 8 — disabled for TRACKING_ONLY) */}
                            {isExpense &&
                              tx.balanceImpactMode !== 'TRACKING_ONLY' &&
                              (tx.refundDetails ? tx.refundDetails.remainingRefundable > 0 : true) && (
                              <button
                                type="button"
                                id={`cashflow-refund-btn-${tx.id}`}
                                onClick={() => setRefundingTransaction(tx)}
                                className="text-[9.5px] font-sans font-bold px-2 py-0.5 rounded-lg bg-teal-950/90 hover:bg-teal-900 border border-teal-700/60 text-teal-300 hover:text-teal-200 transition-all cursor-pointer flex items-center gap-1"
                                title="Record full or partial refund for this purchase"
                              >
                                <RotateCcw className="w-2.5 h-2.5" />
                                <span>Refund</span>
                              </button>
                            )}

                            {/* Quick Copy / Duplicate Button (Task 18) */}
                            <button
                              type="button"
                              id={`cashflow-copy-btn-${tx.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopyTransaction(tx);
                              }}
                              className="text-[9.5px] font-sans font-bold px-2 py-0.5 rounded-lg bg-blue-950/90 hover:bg-blue-900 border border-blue-700/60 text-blue-300 hover:text-blue-100 transition-all cursor-pointer flex items-center gap-1 shadow-sm"
                              title="Copy this transaction as a new prefilled entry for today"
                            >
                              <Copy className="w-2.5 h-2.5" />
                              <span>Copy</span>
                            </button>

                            {/* Inspect Audit Button for All Transactions (Task 10) */}
                            <button
                              type="button"
                              id={`cashflow-inspect-btn-${tx.id}`}
                              onClick={() => setInspectingTransaction(tx)}
                              className="text-[9.5px] font-sans font-bold px-2 py-0.5 rounded-lg bg-slate-900/90 hover:bg-cyan-950 border border-slate-700/60 hover:border-cyan-700 text-slate-300 hover:text-cyan-300 transition-all cursor-pointer flex items-center gap-1"
                              title="Inspect transaction audit trail, ledger & balance impact"
                            >
                              <ShieldCheck className="w-2.5 h-2.5 text-cyan-400" />
                              <span>Audit</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : (
              /* Requirement 15: Upcoming Commitments List for Month */
              monthOccurrences.length === 0 ? (
                <div className="py-12 sm:py-16 px-4 flex flex-col items-center justify-center text-center">
                  <div className="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-600 mb-3 shadow-inner">
                    <Calendar className="w-7 h-7 stroke-[1.5]" />
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-200 font-heading mb-1">
                    No scheduled events
                  </h3>
                  <p className="text-xs text-slate-400 max-w-sm mb-4">
                    No recurring commitments or statement dues scheduled for {monthLabel}.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsManageCommitmentsOpen(true)}
                    className="py-2 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 hover:text-white border border-cyan-800/40 text-xs font-bold transition-all cursor-pointer font-heading flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Manage Commitments</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-slate-800">
                  {monthOccurrences.map((occ) => {
                    const isIncome = occ.type === 'INCOME';
                    const isTransfer = occ.type === 'TRANSFER';
                    const isCardPayment = occ.type === 'CARD_PAYMENT';
                    const isInvestment = occ.type === 'SIP';
                    const isRecorded = occ.status === 'RECORDED';
                    const isSkipped = occ.status === 'SKIPPED';
                    const isDue = occ.status === 'DUE';

                    return (
                      <div
                        key={occ.id}
                        className={cn(
                          "p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 group",
                          isRecorded
                            ? "bg-slate-900/40 border-slate-800/50 opacity-80"
                            : isSkipped
                            ? "bg-slate-900/30 border-slate-800/40 opacity-60"
                            : isDue
                            ? "bg-amber-950/15 border-amber-500/30"
                            : "bg-slate-900/70 hover:bg-slate-850/80 border-slate-800/80"
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={cn(
                              'w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform',
                              isIncome
                                ? 'bg-emerald-950/40 border-emerald-800/40 text-emerald-400'
                                : isTransfer
                                ? 'bg-cyan-950/40 border-cyan-800/40 text-cyan-400'
                                : isCardPayment
                                ? 'bg-purple-950/40 border-purple-800/40 text-purple-400'
                                : isInvestment
                                ? 'bg-blue-950/40 border-blue-800/40 text-blue-400'
                                : 'bg-rose-950/40 border-rose-800/40 text-rose-400'
                            )}
                          >
                            {isIncome ? (
                              <ArrowDownLeft className="w-5 h-5 stroke-[2.5]" />
                            ) : isTransfer ? (
                              <ArrowLeftRight className="w-5 h-5 stroke-[2.5]" />
                            ) : isCardPayment ? (
                              <CreditCardIcon className="w-5 h-5 stroke-[2.5]" />
                            ) : (
                              <Minus className="w-5 h-5 stroke-[2.5]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-xs sm:text-sm font-bold text-white truncate font-heading">
                                {occ.name}
                              </h4>
                              {/* Prominent EXPECTED badge per Requirement 15 */}
                              <span className="text-[9px] font-black px-1.5 py-0.2 rounded font-mono uppercase bg-amber-500/20 text-amber-300 border border-amber-500/40">
                                EXPECTED
                              </span>
                              <span className="text-[9.5px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 font-mono">
                                {occ.frequency}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400 flex-wrap">
                              <span className="font-mono text-slate-300 text-[10.5px]">
                                {formatTxDate(occ.date)}
                              </span>
                              {occ.sourceName && (
                                <>
                                  <span>•</span>
                                  <span className="truncate max-w-[130px] font-mono text-[10.5px] text-slate-400">
                                    {occ.sourceName}
                                  </span>
                                </>
                              )}
                              {occ.destinationName && (
                                <>
                                  <span className="text-cyan-400">→</span>
                                  <span className="truncate max-w-[130px] font-mono text-[10.5px] text-slate-400">
                                    {occ.destinationName}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0 flex flex-col items-end gap-1">
                          <div
                            className={cn(
                              'text-sm sm:text-base font-black font-mono',
                              isIncome ? 'text-emerald-400' : 'text-white'
                            )}
                          >
                            {isIncome ? `+${formatRupee(occ.amount)}` : `${formatRupee(occ.amount)}`}
                          </div>

                          <div className="flex items-center gap-1.5">
                            {isRecorded ? (
                              <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-lg bg-emerald-950/80 border border-emerald-800/60 text-emerald-400 flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>RECORDED</span>
                              </span>
                            ) : isSkipped ? (
                              <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-lg bg-slate-800 text-slate-400">
                                SKIPPED
                              </span>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  id={`filter-record-btn-${occ.id}`}
                                  onClick={() => handleRecordAnyOccurrence(occ)}
                                  className="px-2.5 py-0.5 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white text-[10px] font-bold shadow-sm cursor-pointer transition-all"
                                >
                                  Record Now
                                </button>
                                <button
                                  type="button"
                                  title="Skip this occurrence"
                                  id={`filter-skip-btn-${occ.id}`}
                                  onClick={() => handleQuickSkip(occ)}
                                  className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 border border-slate-700 text-[10px] font-semibold cursor-pointer transition-colors"
                                >
                                  Skip
                                </button>
                              </>
                            )}

                            {isRecorded && (
                              <button
                                type="button"
                                onClick={() => {
                                  const linkedTx = (cashflowTransactions || []).find(
                                    (tx) =>
                                      tx.id === occ.linkedTransactionId ||
                                      (tx.scheduledEventId && tx.scheduledEventId === occ.id) ||
                                      (tx.recurringCommitmentId &&
                                        tx.recurringCommitmentId === occ.commitmentId &&
                                        (tx.occurrenceDate === occ.date || tx.date === occ.date))
                                  );
                                  if (linkedTx) setInspectingTransaction(linkedTx);
                                }}
                                className="text-[9.5px] font-sans font-bold px-2 py-0.5 rounded-lg bg-slate-900/90 hover:bg-cyan-950 border border-slate-700/60 text-cyan-300 transition-all cursor-pointer flex items-center gap-1"
                              >
                                <ShieldCheck className="w-2.5 h-2.5 text-cyan-400" />
                                <span>Audit</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            )}
          </div>
        </div>

        {/* SPENDING ANALYSIS */}
        <div className="p-5 sm:p-6 rounded-3xl bg-[#090f1e]/90 border border-slate-800 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-800/80 mb-4">
              <h2 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider font-heading flex items-center gap-2">
                <PieChart className="w-4 h-4 text-cyan-400" />
                <span>Spending</span>
              </h2>
              <span className="text-[11px] text-slate-400 font-mono">
                By Category
              </span>
            </div>

            {/* Empty State or Category Breakdown */}
            {monthExpenses === 0 ? (
              <div className="py-12 sm:py-16 px-4 flex flex-col items-center justify-center text-center">
                <div className="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-600 mb-3 shadow-inner">
                  <PieChart className="w-7 h-7 stroke-[1.5]" />
                </div>
                <h3 className="text-sm sm:text-base font-bold text-slate-200 font-heading mb-1">
                  Your spending analysis will appear here
                </h3>
                <p className="text-xs text-slate-400 max-w-sm">
                  Category breakdowns, outflow distributions, and smart insights will be visualized here as transactions are added.
                </p>
              </div>
            ) : (
              <div className="space-y-3.5 max-h-[480px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-slate-800">
                <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800/80 flex items-center justify-between">
                  <span className="text-xs text-slate-400 font-medium font-heading">Total Outflow ({monthNames[currentMonthIndex]})</span>
                  <span className="text-sm font-mono font-black text-rose-400">
                    {formatRupee(monthExpenses)}
                  </span>
                </div>

                {categorySpendingBreakdown.map((cat) => (
                  <div
                    key={cat.categoryId}
                    className="p-3 rounded-2xl bg-slate-900/60 border border-slate-800/70 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white font-heading flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-cyan-400" />
                        <span>{cat.name}</span>
                        <span className="text-[10px] text-slate-500 font-mono">({cat.count})</span>
                      </span>
                      <div className="flex items-center gap-2 font-mono">
                        <span className="font-bold text-slate-200">
                          {formatRupee(cat.amount)}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 font-semibold">
                          {cat.percentage}%
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-500 transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(4, cat.percentage))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
        </>
      )}

      {/* Real Add Expense Modal (Task 3 & 11) */}
      <AddExpenseModal
        isOpen={isAddExpenseModalOpen}
        onClose={() => {
          setIsAddExpenseModalOpen(false);
          setExpenseInitialValues(null);
        }}
        initialValues={expenseInitialValues}
        onSuccess={(msg) => onToast?.(msg)}
      />

      {/* Real Add Income Modal (Task 4 & 11) */}
      <AddIncomeModal
        isOpen={isAddIncomeModalOpen}
        onClose={() => {
          setIsAddIncomeModalOpen(false);
          setIncomeInitialValues(null);
        }}
        initialValues={incomeInitialValues}
        onSuccess={(msg) => onToast?.(msg)}
      />

      {/* Settle Smart Split Receivables Modal (Task 7) */}
      <KhatabookSettlementModal
        isOpen={!!settleEntry}
        entry={settleEntry}
        onClose={() => setSettleEntry(null)}
        onSuccess={(msg) => onToast?.(msg)}
      />

      {/* Refund Expense Modal (Task 8) */}
      <RefundExpenseModal
        isOpen={Boolean(refundingTransaction)}
        transaction={refundingTransaction}
        onClose={() => setRefundingTransaction(null)}
        onSuccess={(msg) => onToast?.(msg)}
      />

      {/* MM-01 Money Manager Historical Import Wizard */}
      <MoneyManagerImportModal
        isOpen={isMmImportModalOpen}
        onClose={() => setIsMmImportModalOpen(false)}
        onImportComplete={(res, parsed) => {
          setMmReconParseResult(parsed);
          setMmReconBalanceCmp(res.balanceComparison);
          onToast?.(`Imported ${res.batch.recordCount} Money Manager records in Tracking-Only mode (₹0 balance impact).`);
        }}
        onOpenReconciliation={(parsed, res) => {
          setMmReconParseResult(parsed);
          setMmReconBalanceCmp(res?.balanceComparison);
          setIsMmReconModalOpen(true);
        }}
      />

      {/* MM-01 Money Manager Reconciliation Dashboard */}
      <MoneyManagerReconciliationModal
        isOpen={isMmReconModalOpen}
        onClose={() => setIsMmReconModalOpen(false)}
        initialParseResult={mmReconParseResult}
        initialBalanceComparison={mmReconBalanceCmp}
      />

      {/* Real Transfer Money Modal (Task 9 & 11) */}
      <TransferMoneyModal
        isOpen={isTransferModalOpen}
        onClose={() => {
          setIsTransferModalOpen(false);
          setTransferInitialValues(null);
        }}
        initialValues={transferInitialValues}
        onSuccess={(msg) => onToast?.(msg)}
      />

      {/* Credit Card Bill Payment Modal (Task 9 & 11) */}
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

      {/* Manage Recurring Commitments Modal (Task 11) */}
      <ManageRecurringCommitmentsModal
        isOpen={isManageCommitmentsOpen}
        onClose={() => setIsManageCommitmentsOpen(false)}
        onSuccess={(msg) => onToast?.(msg)}
      />

      {/* Transaction Audit Inspector Modal (Task 10 & 11) */}
      <TransactionAuditInspectorModal
        isOpen={Boolean(inspectingTransaction)}
        onClose={() => setInspectingTransaction(null)}
        transaction={inspectingTransaction}
        auditEvents={auditEvents}
        balanceHistory={balanceHistory}
        khatabookEntries={khatabookEntries}
        onCopyTransaction={handleCopyTransaction}
      />

      {/* Budget Command Center Modal (Task 12) */}
      <BudgetCommandCenterModal
        isOpen={isBudgetCommandCenterOpen}
        onClose={() => setIsBudgetCommandCenterOpen(false)}
        onToast={(msg) => onToast?.(msg)}
      />

      {/* Add / Edit Category Budget Modal (Task 12) */}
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

      {/* Reset & Load Smart Split Test Data Confirmation Modal (Development only) */}
      {Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV) && (
      <Modal
        isOpen={isResetTestModalOpen}
        onClose={() => setIsResetTestModalOpen(false)}
        title="Reset All Data & Add Test Scenario"
        subtitle="Wipe existing records and populate the Task 6 & 7 Smart Split dataset"
      >
        <div className="space-y-4 py-2 text-slate-200">
          <div className="p-4 rounded-2xl bg-cyan-950/40 border border-cyan-800/60 text-xs space-y-2">
            <span className="font-bold text-cyan-300 flex items-center gap-1.5 font-heading">
              <RotateCcw className="w-4 h-4 text-cyan-400" />
              <span>Smart Split V2 &amp; Settlement Dataset</span>
            </span>
            <p className="text-slate-300 leading-relaxed text-[11px]">
              This will reset the vault to a clean state and inject the exact multi-person Smart Split scenario:
            </p>
            <div className="space-y-1.5 text-[11px] font-mono text-slate-300 bg-slate-900/80 p-3 rounded-xl border border-slate-800">
              <div>• <strong className="text-white">Restaurant Bill:</strong> ₹1,000 paid from ICICI Smart Current Account</div>
              <div>• <strong className="text-rose-300">Your Share (Expense):</strong> ₹400 (Food &amp; Dining &gt; Restaurant)</div>
              <div>• <strong className="text-emerald-300">Soumik:</strong> ₹300 share → Settled into HDFC Bank (₹0 remaining)</div>
              <div>• <strong className="text-amber-300">Rahul:</strong> ₹200 share → Open Receivable (ready to settle)</div>
              <div>• <strong className="text-amber-300">Amit:</strong> ₹100 share → Open Receivable (ready to settle)</div>
              <div>• <strong className="text-cyan-300">Net Worth Effect:</strong> Exactly −₹400 (unchanged by settlement)</div>
            </div>
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setIsResetTestModalOpen(false)}
              className="flex-1 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="button"
              id="confirm-reset-test-data-btn"
              onClick={async () => {
                setIsResettingTest(true);
                try {
                  await resetAndSeedSmartSplitTestData();
                  setIsResetTestModalOpen(false);
                  onToast?.('✓ Vault reset & Task 6/7 Smart Split test data loaded successfully!');
                } catch (err) {
                  console.error('Reset test data failed:', err);
                  onToast?.('Failed to reset test data');
                } finally {
                  setIsResettingTest(false);
                }
              }}
              disabled={isResettingTest}
              className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-md"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${isResettingTest ? 'animate-spin' : ''}`} />
              <span>{isResettingTest ? 'Resetting...' : 'Yes, Reset & Add Data'}</span>
            </button>
          </div>
        </div>
      </Modal>
      )}
      {/* Financial Goals Hub Modal (Task 13) */}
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

      {/* Add / Edit Financial Goal Modal (Task 13) */}
      <FinancialGoalFormModal
        isOpen={isAddGoalModalOpen}
        onClose={() => {
          setIsAddGoalModalOpen(false);
          setGoalToEdit(null);
        }}
        goalToEdit={goalToEdit}
        onSuccess={(msg) => onToast?.(msg)}
      />

      {/* Record Investment Contribution / SIP Modal (Task 14) */}
      <RecordInvestmentModal
        isOpen={isRecordInvestmentModalOpen}
        onClose={() => {
          setIsRecordInvestmentModalOpen(false);
          setInitialInvestmentValues(null);
        }}
        initialValues={initialInvestmentValues}
        onSuccess={({ investmentName, amount, sourceName }) => {
          onToast?.(`✓ Successfully recorded ${formatRupee(amount)} investment into ${investmentName} from ${sourceName}`);
        }}
      />
    </div>
  );
};
