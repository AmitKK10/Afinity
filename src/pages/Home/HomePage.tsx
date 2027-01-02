import React, { useState, Suspense } from 'react';
import { ErrorBoundary } from '../../components/ui/ErrorBoundary';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Banknote,
  Building2,
  CreditCard,
  TrendingUp,
  BookOpen,
  ArrowRight,
  ShieldCheck,
  Zap,
  Sparkles,
  RefreshCw,
  SlidersHorizontal,
  GripVertical,
  ChevronUp,
  ChevronDown,
  Eye,
  EyeOff,
  RotateCcw,
  Check,
  LayoutGrid,
  Layers,
  PieChart,
  LineChart,
} from 'lucide-react';
import { NetWorthHero } from '../../components/financial/NetWorthHero';
import { AssetLiabilityGrid } from '../../components/financial/AssetLiabilityGrid';
const PortfolioDistributionDonut = lazyWithRetry(() =>
  import('../../components/financial/PortfolioDistributionDonut').then((m) => ({
    default: m.PortfolioDistributionDonut,
  }))
);
const NetWorthTrendChart = lazyWithRetry(() =>
  import('../../components/financial/NetWorthTrendChart').then((m) => ({
    default: m.NetWorthTrendChart,
  }))
);
import { CreditCardVisual } from '../../components/financial/CreditCardVisual';
import { AccountCard } from '../../components/financial/AccountCard';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { QuickAction } from '../../components/ui/QuickAction';
import { Skeleton } from '../../components/ui/Skeleton';
import { TimePeriod } from '../../types/navigation';
import { useFinancialData } from '../../context/FinancialDataContext';
import { QuickFinancialSnapshot } from '../../components/dashboard/QuickFinancialSnapshot';
import { FinancialHealthSummary } from '../../components/dashboard/FinancialHealthSummary';
import { AvailableCashCommitmentsCard } from '../../components/dashboard/AvailableCashCommitmentsCard';
import { ActionRequiredAlerts } from '../../components/dashboard/ActionRequiredAlerts';
import { UpcomingCommitmentsTimeline } from '../../components/dashboard/UpcomingCommitmentsTimeline';
import { DataHealthIndicator } from '../../components/dashboard/DataHealthIndicator';
import { DailyMoneyOverviewCard } from '../../components/dashboard/DailyMoneyOverviewCard';
import { LiquiditySnapshotCard } from '../../components/dashboard/LiquiditySnapshotCard';
import { MonthlyCashflowCommandCard } from '../../components/dashboard/MonthlyCashflowCommandCard';
import { BudgetHealthHomeCard } from '../../components/dashboard/BudgetHealthHomeCard';
import { FinancialGoalsHomeCard } from '../../components/dashboard/FinancialGoalsHomeCard';
import { RecentActivityHomeCard } from '../../components/dashboard/RecentActivityHomeCard';

import type { InitialExpenseValues } from '../../components/cashflow/AddExpenseModal';
import type { InitialIncomeValues } from '../../components/cashflow/AddIncomeModal';
import type { InitialTransferValues } from '../../components/cashflow/TransferMoneyModal';
import type { InitialInvestmentContributionValues } from '../../components/cashflow/RecordInvestmentModal';
import type { InitialCardPaymentValues } from '../../components/forms/RecordCardPaymentModal';
import { KhatabookHomeWidget } from '../../components/khatabook/KhatabookHomeWidget';

const DashboardCustomizationModal = React.lazy(() => import('../../components/dashboard/DashboardCustomizationModal').then((m) => ({ default: m.DashboardCustomizationModal })));
const AndroidWidgetModal = React.lazy(() => import('../../components/widgets/AndroidWidgetModal').then((m) => ({ default: m.AndroidWidgetModal })));
const CashDenominationEditorModal = React.lazy(() => import('../../components/cash/CashDenominationEditorModal').then((m) => ({ default: m.CashDenominationEditorModal })));
const AddKhatabookEntryModal = React.lazy(() => import('../../components/khatabook/AddKhatabookEntryModal').then((m) => ({ default: m.AddKhatabookEntryModal })));
const KhatabookSettlementModal = React.lazy(() => import('../../components/khatabook/KhatabookSettlementModal').then((m) => ({ default: m.KhatabookSettlementModal })));
const TransactionAuditInspectorModal = React.lazy(() => import('../../components/cashflow/TransactionAuditInspectorModal').then((m) => ({ default: m.TransactionAuditInspectorModal })));
const AddExpenseModal = React.lazy(() => import('../../components/cashflow/AddExpenseModal').then((m) => ({ default: m.AddExpenseModal })));
const AddIncomeModal = React.lazy(() => import('../../components/cashflow/AddIncomeModal').then((m) => ({ default: m.AddIncomeModal })));
const TransferMoneyModal = React.lazy(() => import('../../components/cashflow/TransferMoneyModal').then((m) => ({ default: m.TransferMoneyModal })));
const RecordInvestmentModal = React.lazy(() => import('../../components/cashflow/RecordInvestmentModal').then((m) => ({ default: m.RecordInvestmentModal })));
const RecordCardPaymentModal = React.lazy(() => import('../../components/forms/RecordCardPaymentModal').then((m) => ({ default: m.RecordCardPaymentModal })));

import { creditSafetyService } from '../../services/creditSafetyService';
import { calculateBudgetVsActual, getBudgetPeriodDateRange } from '../../services/budgetService';
import { KhatabookEntry, DashboardCardId, DashboardPresetKey, CashflowTransaction, type CreditCard as CreditCardType } from '../../types';
import { formatRupee, formatFinancialDate, formatPercentage, formatPriceUpdatedTime, formatLastSyncedTime } from '../../utils/formatters';
import {
  calculateCardBillingCycle,
  getCreditUtilizationInfo,
  calculateTotalInvestmentProfitLoss,
  calculateTotalInvestmentValue,
  getHoldingCategoryCounts,
} from '../../services/calculations';
import { getUtilizationSemanticTone } from '../../utils/creditCardsDisplayPrefs';
import { auditFinancialDataIntegrity } from '../../services/reconciliationService';
import {
  getResolvedDashboardLayout,
  getCardDefinition,
  DEFAULT_DASHBOARD_ORDER,
  DASHBOARD_PRESETS,
} from '../../services/dashboardConfig';
import { cn } from '../../utils/cn';

const dashboardContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.04,
    },
  },
};

const dashboardItemVariants: any = {
  hidden: { opacity: 0, y: 22 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
      ease: [0.22, 1, 0.36, 1],
    },
  },
};

interface HomePageProps {
  onQuickUpdateClick: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onQuickUpdateClick }) => {
  const navigate = useNavigate();
  const [selectedPeriod, setSelectedPeriod] = useState<TimePeriod>('1M');
  const [isCashModalOpen, setIsCashModalOpen] = useState<boolean>(false);
  const [isAddKhatabookOpen, setIsAddKhatabookOpen] = useState<boolean>(false);
  const [settleKhatabookTarget, setSettleKhatabookTarget] = useState<KhatabookEntry | null>(null);
  const [isCustomizeModalOpen, setIsCustomizeModalOpen] = useState<boolean>(false);
  const [isWidgetModalOpen, setIsWidgetModalOpen] = useState<boolean>(false);
  const [isEditMode, setIsEditMode] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [snapshotHeroMode, setSnapshotHeroMode] = useState<'net_worth' | 'cashflow'>('net_worth');

  // Fast action modal states for unified command center
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState<boolean>(false);
  const [isAddIncomeOpen, setIsAddIncomeOpen] = useState<boolean>(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState<boolean>(false);
  const [isRecordCardPaymentOpen, setIsRecordCardPaymentOpen] = useState<boolean>(false);
  const [isRecordInvestmentOpen, setIsRecordInvestmentOpen] = useState<boolean>(false);
  const [inspectingTransaction, setInspectingTransaction] = useState<CashflowTransaction | null>(null);

  // Pre-fill initial values for duplicate / copy transactions
  const [expenseInitialValues, setExpenseInitialValues] = useState<InitialExpenseValues | null>(null);
  const [incomeInitialValues, setIncomeInitialValues] = useState<InitialIncomeValues | null>(null);
  const [transferInitialValues, setTransferInitialValues] = useState<InitialTransferValues | null>(null);
  const [cardPaymentInitialValues, setCardPaymentInitialValues] = useState<InitialCardPaymentValues | null>(null);
  const [initialInvestmentValues, setInitialInvestmentValues] = useState<InitialInvestmentContributionValues | null>(null);
  const [selectedCardForPayment, setSelectedCardForPayment] = useState<CreditCardType | null>(null);

  const {
    isLoading,
    portfolioSummary,
    totalAssets,
    totalLiabilities,
    netWorth,
    liquidAssets,
    bankAccounts,
    fixedDeposits,
    cashHoldings,
    wallets,
    creditCards,
    creditLimitGroups,
    ipoApplications = [],
    creditPosition,
    investments,
    sips,
    khatabookEntries,
    snapshots,
    settings,
    lastSyncedAt,
    isSyncing,
    refreshAllData,
    updateUserSettings,
    cashflowTransactions,
    categoryBudgets,
    transactionCategories,
    financialGoals,
    recurringCommitments,
    auditEvents,
    balanceHistory,
  } = useFinancialData();

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Resolved layout from settings
  const resolvedLayout = getResolvedDashboardLayout(settings);
  const { cardOrder, hiddenCards, visibleCards, preset } = resolvedLayout;

  // Real period delta derived from persisted snapshots (zero fabricated figures)
  const periodStats = React.useMemo(() => {
    const validSnaps = (snapshots || [])
      .map((s) => ({
        date: s.date ? new Date(s.date).getTime() : 0,
        nw: Number(s.totalNetWorth ?? s.netWorth ?? 0),
      }))
      .filter((s) => s.date > 0)
      .sort((a, b) => a.date - b.date);

    if (validSnaps.length === 0) {
      return { changeAmount: 0, changePct: 0 };
    }

    const nowMs = Date.now();
    const daysMap: Record<TimePeriod, number | null> = {
      '1M': 30,
      '3M': 90,
      '6M': 180,
      '1Y': 365,
      ALL: null,
    };
    const days = daysMap[selectedPeriod];
    let baseline = validSnaps[0].nw;
    if (days !== null) {
      const cutoff = nowMs - days * 86_400_000;
      const candidate = validSnaps.find((s) => s.date >= cutoff);
      baseline = candidate ? candidate.nw : validSnaps[0].nw;
    }

    const changeAmount = netWorth - baseline;
    const changePct = baseline !== 0 ? (changeAmount / Math.abs(baseline)) * 100 : 0;
    return {
      changeAmount,
      changePct: Number(changePct.toFixed(2)),
    };
  }, [snapshots, selectedPeriod, netWorth]);

  const activeBanks = (bankAccounts || []).filter((b) => b?.status === 'active');
  const activeFds = (fixedDeposits || []).filter((f) => f?.status === 'active');
  const activeCash = (cashHoldings || []).filter((c) => c?.status === 'active');
  const activeWallets = (wallets || []).filter((w) => w?.status === 'active');
  const activeCards = (creditCards || []).filter((c) => c?.status === 'active');
  const activeInvs = (investments || []).filter((i) => i?.status === 'active');
  const activeReceivables = (khatabookEntries || []).filter((k) => k?.status === 'active' && k?.type === 'receivable' && !k?.isSettled);
  const activePayables = (khatabookEntries || []).filter((k) => k?.status === 'active' && k?.type === 'payable' && !k?.isSettled);

  const cashTotal = activeCash.reduce((s, c) => s + Math.max(0, Number(c?.balance || 0)), 0);
  const bankTotal =
    activeBanks.reduce((s, b) => s + Math.max(0, Number(b?.balance || 0)), 0) +
    activeFds.reduce((s, f) => s + Math.max(0, Number(f?.balance !== undefined && f?.balance !== null ? f.balance : f?.principal || 0)), 0);
  const walletTotal = activeWallets.reduce((s, w) => s + Math.max(0, Number(w?.balance || 0)), 0);
  const investmentTotal = calculateTotalInvestmentValue(activeInvs);
  const receivablesTotal = activeReceivables.reduce((s, r) => s + Math.max(0, Number(r?.amount || 0)), 0);
  const creditCardTotal = activeCards.reduce((s, c) => s + Math.max(0, Number(c?.outstanding !== undefined ? c.outstanding : c?.outstandingBalance || 0)), 0);
  const payablesTotal = activePayables.reduce((s, p) => s + Math.max(0, Number(p?.amount || 0)), 0);

  // Compute nearest due card
  const nearestDueInfo = React.useMemo(() => {
    if (activeCards.length === 0) return null;
    const cardsWithDue = activeCards
      .map((c) => {
        const cycle = calculateCardBillingCycle(c);
        const out = Number(c.outstanding !== undefined ? c.outstanding : c.outstandingBalance || 0);
        return { card: c, cycle, out };
      })
      .filter((i) => i.out > 0)
      .sort((a, b) => a.cycle.daysUntilDue - b.cycle.daysUntilDue);

    if (cardsWithDue.length === 0) return null;
    return cardsWithDue[0];
  }, [activeCards]);

  const utilInfo = getCreditUtilizationInfo(creditPosition.totalUtilization);

  // Investment summary metrics
  const investmentValuation = React.useMemo(() => {
    const summary = calculateTotalInvestmentProfitLoss(activeInvs);

    // Latest price update timestamp
    let latestTimestamp: string | null = null;
    activeInvs.forEach((inv) => {
      const ts = inv.priceUpdatedAt || inv.updatedAt;
      if (ts && (!latestTimestamp || new Date(ts).getTime() > new Date(latestTimestamp).getTime())) {
        latestTimestamp = ts;
      }
    });

    return {
      totalVal: summary.totalCurrent,
      totalInvested: summary.totalInvested,
      totalPnl: summary.profitLoss,
      totalRetPct: summary.returnPercentage,
      isPositive: summary.profitLoss >= 0,
      latestTimestamp,
    };
  }, [activeInvs]);

  // Holding category counts (stocks, ETFs, mutual funds, gold)
  const holdingCounts = React.useMemo(
    () => getHoldingCategoryCounts(activeInvs),
    [activeInvs]
  );

  // Authoritative FD yield estimate (only real FD principal & rate)
  const fdMonthlyYield = React.useMemo(() => {
    return Math.round(
      activeFds.reduce((sum, fd) => {
        const principal = Number(fd.principal || fd.balance || 0);
        const rate = Number(fd.interestRate || 0);
        return sum + (principal * (rate / 100)) / 12;
      }, 0)
    );
  }, [activeFds]);

  // Authoritative Current Month Cashflow Metrics (Requirement 5)
  const currentMonthCashflowMetrics = React.useMemo(() => {
    const now = new Date();
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    let income = 0;
    let expenses = 0;
    let investments = 0;

    for (const tx of (cashflowTransactions || [])) {
      if (!tx.date || !tx.date.startsWith(currentMonthKey)) continue;
      const amt = Number(tx.amount || 0);
      if (tx.type === 'INCOME') {
        income += amt;
      } else if (tx.type === 'EXPENSE') {
        expenses += amt;
      } else if (tx.type === 'INVESTMENT') {
        investments += amt;
      }
    }

    const netCashflow = income - expenses; // Strictly income - expenses, NOT subtracting investments

    return {
      income,
      expenses,
      netCashflow,
      investments,
    };
  }, [cashflowTransactions]);

  // Authoritative Budget Health Metrics (Requirement 7)
  const budgetHealthMetrics = React.useMemo(() => {
    const activeBudgets = (categoryBudgets || []).filter((b) => b.status === 'ACTIVE');
    const { startDate, endDate, periodLabel } = getBudgetPeriodDateRange('MONTHLY');
    const results = calculateBudgetVsActual({
      budgets: activeBudgets,
      cashflowTransactions: cashflowTransactions || [],
      categories: transactionCategories,
      startDate,
      endDate,
      periodLabel,
    });

    let under = 0;
    let nearLimit = 0;
    let over = 0;
    for (const r of results) {
      if (r.status === 'OVER_BUDGET') over += 1;
      else if (r.status === 'NEAR_LIMIT') nearLimit += 1;
      else under += 1;
    }

    return {
      active: results.length,
      under,
      nearLimit,
      over,
    };
  }, [categoryBudgets, cashflowTransactions, transactionCategories]);

  // Authoritative Upcoming Commitments & Obligations Metrics (Requirements 9 & 14)
  const upcomingObligationsMetrics = React.useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    const currentDay = now.getDate();
    let total30Days = 0;
    let total7Days = 0;

    // SIPs
    (sips || [])
      .filter((s) => s.sipStatus === 'active' && s.status !== 'archived')
      .forEach((s) => {
        const deductionDay = Number(s.deductionDay || 1);
        let targetDate: Date;
        if (deductionDay >= currentDay) {
          const maxDays = new Date(currentYear, currentMonth + 1, 0).getDate();
          targetDate = new Date(currentYear, currentMonth, Math.min(deductionDay, maxDays), 10, 0, 0);
        } else {
          const nextMonthYear = currentMonth === 11 ? currentYear + 1 : currentYear;
          const nextMonth = currentMonth === 11 ? 0 : currentMonth + 1;
          const maxDays = new Date(nextMonthYear, nextMonth + 1, 0).getDate();
          targetDate = new Date(nextMonthYear, nextMonth, Math.min(deductionDay, maxDays), 10, 0, 0);
        }
        const daysUntil = Math.ceil((targetDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        const amt = Number(s.amount || 0);
        if (daysUntil >= 0 && daysUntil <= 30) total30Days += amt;
        if (daysUntil >= 0 && daysUntil <= 7) total7Days += amt;
      });

    // Credit cards
    activeCards.forEach((c) => {
      const out = Number(c.outstanding !== undefined ? c.outstanding : c.outstandingBalance || 0);
      if (out > 0) {
        const billing = calculateCardBillingCycle(c, now);
        if (billing.daysUntilDue >= -7 && billing.daysUntilDue <= 30) total30Days += out;
        if (billing.daysUntilDue >= 0 && billing.daysUntilDue <= 7) total7Days += out;
      }
    });

    // Recurring commitments
    (recurringCommitments || [])
      .filter((r) => r.status === 'ACTIVE')
      .forEach((rc) => {
        const day = Number(rc.dayOfMonth || 1);
        let targetDate: Date;
        if (day >= currentDay) {
          const maxDays = new Date(currentYear, currentMonth + 1, 0).getDate();
          targetDate = new Date(currentYear, currentMonth, Math.min(day, maxDays), 10, 0, 0);
        } else {
          const nextMonthYear = currentMonth === 11 ? currentYear + 1 : currentYear;
          const nextMonth = currentMonth === 11 ? 0 : currentMonth + 1;
          const maxDays = new Date(nextMonthYear, nextMonth + 1, 0).getDate();
          targetDate = new Date(nextMonthYear, nextMonth, Math.min(day, maxDays), 10, 0, 0);
        }
        const daysUntil = Math.ceil((targetDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        const amt = Number(rc.amount || 0);
        if (daysUntil >= 0 && daysUntil <= 30) total30Days += amt;
        if (daysUntil >= 0 && daysUntil <= 7) total7Days += amt;
      });

    // Khatabook payables
    (khatabookEntries || [])
      .filter((k) => k.status === 'active' && !k.isSettled && k.dueDate && k.type === 'payable')
      .forEach((due) => {
        const dueDateObj = new Date(due.dueDate!);
        const daysUntil = Math.ceil((dueDateObj.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        const amt = Number(due.amount || 0);
        if (daysUntil >= -7 && daysUntil <= 30) total30Days += amt;
        if (daysUntil >= 0 && daysUntil <= 7) total7Days += amt;
      });

    return { total30Days, total7Days };
  }, [sips, activeCards, recurringCommitments, khatabookEntries]);

  // Credit Card Payment Safety Report (Requirement 11)
  const creditSafetyReport = React.useMemo(() => {
    return creditSafetyService.evaluateCreditCardSafety(creditCards || [], bankAccounts || []);
  }, [creditCards, bankAccounts]);

  // Comprehensive Financial Integrity & Reconciliation Audit (SSOT across all modules)
  const reconciliationReport = React.useMemo(() => {
    return auditFinancialDataIntegrity({
      bankAccounts,
      fixedDeposits,
      cashHoldings,
      wallets,
      creditCards,
      creditLimitGroups,
      investments,
      ipoApplications,
      sips,
      khatabookEntries,
      totalAssets,
      totalLiabilities,
      netWorth,
      portfolioSummary,
      creditPosition,
    });
  }, [
    bankAccounts,
    fixedDeposits,
    cashHoldings,
    wallets,
    creditCards,
    creditLimitGroups,
    investments,
    ipoApplications,
    sips,
    khatabookEntries,
    totalAssets,
    totalLiabilities,
    netWorth,
    portfolioSummary,
    creditPosition,
  ]);

  // Quick inline move handler for live edit mode
  const handleInlineMove = async (cardId: DashboardCardId, direction: 'up' | 'down') => {
    const currentIndex = cardOrder.indexOf(cardId);
    if (currentIndex === -1) return;
    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= cardOrder.length) return;

    const newOrder = [...cardOrder];
    const [moved] = newOrder.splice(currentIndex, 1);
    newOrder.splice(targetIndex, 0, moved);

    await updateUserSettings({
      dashboardCardOrder: newOrder,
      dashboardPreset: 'custom',
    });
    showToast(`✓ Moved "${getCardDefinition(cardId).title}" ${direction}`);
  };

  // Quick inline hide handler for live edit mode
  const handleInlineHide = async (cardId: DashboardCardId) => {
    if (visibleCards.length <= 1 && !hiddenCards.has(cardId)) {
      showToast('At least 1 card must remain visible on the dashboard');
      return;
    }

    const nextHidden = new Set(hiddenCards);
    if (nextHidden.has(cardId)) {
      nextHidden.delete(cardId);
      showToast(`✓ Unhid "${getCardDefinition(cardId).title}"`);
    } else {
      nextHidden.add(cardId);
      showToast(`✓ Hidden "${getCardDefinition(cardId).title}"`);
    }

    await updateUserSettings({
      hiddenDashboardCards: Array.from(nextHidden),
      dashboardPreset: 'custom',
    });
  };

  if (isLoading) {
    return (
      <div id="afinity-home-page-loading" className="space-y-6 sm:space-y-8 animate-pulse">
        <Skeleton className="h-64 sm:h-72 w-full rounded-3xl" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-28 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-80 w-full rounded-3xl" />
      </div>
    );
  }

  // Quick Copy / Duplicate Transaction (Task 18)
  const handleCopyTransaction = (tx: CashflowTransaction) => {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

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
          copiedFromTransactionId: tx.id,
          balanceImpactMode: tx.balanceImpactMode === 'TRACKING_ONLY' ? 'TRACKING_ONLY' : undefined,
        });
        setIsAddExpenseOpen(true);
        break;
      }

      case 'INCOME': {
        setIncomeInitialValues({
          categoryId: tx.categoryId,
          subcategoryId: tx.subcategoryId,
          amount: tx.amount,
          date: todayStr,
          paymentSourceType: ((tx.destinationType === 'credit_card' ? 'bank' : tx.destinationType) || (tx.paymentSourceType === 'credit_card' ? 'bank' : tx.paymentSourceType) || 'bank') as 'wallet' | 'cash' | 'bank',
          paymentSourceId: tx.destinationId || tx.paymentSourceId,
          description: tx.description || tx.merchant || '',
          notes: tx.notes || '',
          balanceImpactMode: tx.balanceImpactMode === 'TRACKING_ONLY' ? 'TRACKING_ONLY' : undefined,
        });
        setIsAddIncomeOpen(true);
        break;
      }

      case 'TRANSFER': {
        const fromType = (tx.paymentSourceType === 'credit_card' ? 'bank' : tx.paymentSourceType) as 'bank' | 'cash' | 'wallet';
        const toType = (tx.destinationType === 'credit_card' ? 'bank' : (tx.destinationType || 'bank')) as 'bank' | 'cash' | 'wallet';

        setTransferInitialValues({
          fromEntityType: fromType,
          fromEntityId: tx.paymentSourceId,
          toEntityType: toType,
          toEntityId: tx.destinationId || '',
          amount: tx.amount,
          date: todayStr,
          notes: tx.notes || '',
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
        setIsRecordCardPaymentOpen(true);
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
        });
        setIsRecordInvestmentOpen(true);
        break;
      }

      default:
        showToast('This transaction type cannot be duplicated.');
        break;
    }
  };

  // Render individual card content by ID
  const renderCardContent = (cardId: DashboardCardId) => {
    switch (cardId) {
      case 'daily_money_overview':
        return (
          <DailyMoneyOverviewCard
            currentMonthNetCashflow={currentMonthCashflowMetrics.netCashflow}
            currentMonthInvestments={currentMonthCashflowMetrics.investments}
            overBudgetCount={budgetHealthMetrics.over}
            nearLimitBudgetCount={budgetHealthMetrics.nearLimit}
            upcomingObligationsAmount={upcomingObligationsMetrics.total30Days}
            upcoming7DaysAmount={upcomingObligationsMetrics.total7Days}
            onAddExpense={() => setIsAddExpenseOpen(true)}
            onAddIncome={() => setIsAddIncomeOpen(true)}
            onTransfer={() => setIsTransferModalOpen(true)}
            onPayCard={() => setIsRecordCardPaymentOpen(true)}
            onInvest={() => setIsRecordInvestmentOpen(true)}
            onOpenBudgets={() => navigate('/cashflow')}
            onOpenGoals={() => navigate('/cashflow')}
          />
        );

      case 'liquidity_snapshot':
        return (
          <LiquiditySnapshotCard
            bankTotal={bankTotal}
            cashTotal={cashTotal}
            walletTotal={walletTotal}
            liquidTotal={cashTotal + bankTotal + walletTotal}
            creditCardTotal={creditCardTotal}
            bankCount={activeBanks.length + activeFds.length}
            walletCount={activeWallets.length}
            onOpenCashModal={() => setIsCashModalOpen(true)}
          />
        );

      case 'monthly_cashflow':
        return (
          <MonthlyCashflowCommandCard
            cashflowTransactions={cashflowTransactions || []}
          />
        );

      case 'budget_health':
        return (
          <BudgetHealthHomeCard
            onOpenBudgetCommandCenter={() => navigate('/cashflow')}
            onOpenAddBudget={() => navigate('/cashflow')}
          />
        );

      case 'financial_goals':
        return (
          <FinancialGoalsHomeCard
            onOpenGoalsHub={() => navigate('/cashflow')}
            onOpenCreateGoal={() => navigate('/cashflow')}
          />
        );

      case 'recent_activity':
        return (
          <RecentActivityHomeCard
            cashflowTransactions={cashflowTransactions || []}
            onInspectTransaction={(tx) => setInspectingTransaction(tx)}
          />
        );

      case 'quick_financial_snapshot':
        return (
          <QuickFinancialSnapshot
            onQuickUpdateClick={onQuickUpdateClick}
            onOpenWidgetCompanion={() => setIsWidgetModalOpen(true)}
          />
        );

      case 'financial_health_summary':
        return <FinancialHealthSummary />;

      case 'action_required':
        return <ActionRequiredAlerts />;

      case 'safe_cash_commitments':
        return <AvailableCashCommitmentsCard />;

      case 'upcoming_30_days':
        return <UpcomingCommitmentsTimeline />;

      case 'net_worth_hero':
        return (
          <NetWorthHero
            netWorth={netWorth}
            changeAmount={periodStats.changeAmount}
            changePercentage={periodStats.changePct}
            totalAssets={totalAssets}
            totalLiabilities={totalLiabilities}
            selectedPeriod={selectedPeriod}
            onPeriodChange={setSelectedPeriod}
            lastUpdated={formatLastSyncedTime(lastSyncedAt)}
            onQuickUpdate={onQuickUpdateClick}
            snapshots={snapshots}
            snapshotMode={snapshotHeroMode}
            onSnapshotModeChange={setSnapshotHeroMode}
            monthlyInflow={currentMonthCashflowMetrics.income}
            monthlyOutflow={currentMonthCashflowMetrics.expenses}
            monthlyNetCashflow={currentMonthCashflowMetrics.netCashflow}
            savingsRate={
              currentMonthCashflowMetrics.income > 0
                ? Math.round(
                    (currentMonthCashflowMetrics.netCashflow /
                      currentMonthCashflowMetrics.income) *
                      100
                  )
                : 0
            }
            fdMonthlyYield={fdMonthlyYield}
            creditCardDues={creditCardTotal}
            receivablesDue={receivablesTotal}
            payablesDue={payablesTotal}
            liquidTotal={cashTotal + bankTotal + walletTotal}
            investmentTotal={investmentTotal}
            receivablesTotal={receivablesTotal}
          />
        );

      case 'quick_actions':
        return (
          <div>
            <SectionHeader
              title="Quick Vault Actions"
              subtitle="Fast balance adjustments and transaction logging"
            />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
              <QuickAction
                label="Physical Cash"
                sublabel="Notes & Denominations"
                icon={Banknote}
                iconColor="gold"
                onClick={() => setIsCashModalOpen(true)}
              />
              <QuickAction
                label="Bank Balance"
                sublabel="Update closing"
                icon={Building2}
                iconColor="blue"
                onClick={onQuickUpdateClick}
              />
              <QuickAction
                label="Credit Dues"
                sublabel="Bill & limits"
                icon={CreditCard}
                iconColor="coral"
                onClick={() => navigate('/credit')}
              />
              <QuickAction
                label="Investments"
                sublabel="Valuation check"
                icon={TrendingUp}
                iconColor="emerald"
                onClick={() => navigate('/investments')}
              />
            </div>
          </div>
        );

      case 'asset_liability_grid':
        return (
          <AssetLiabilityGrid
            cashTotal={cashTotal}
            bankTotal={bankTotal}
            walletTotal={walletTotal}
            investmentTotal={investmentTotal}
            receivablesTotal={receivablesTotal}
            creditCardTotal={creditCardTotal}
            payablesTotal={payablesTotal}
            onSelectCategory={(cat) => {
              if (cat === 'credit_cards') navigate('/credit');
              else if (cat === 'investments') navigate('/investments');
              else navigate('/accounts');
            }}
          />
        );

      case 'asset_distribution':
        return (
          <ErrorBoundary compact fallbackTitle="Distribution chart unavailable">
            <Suspense fallback={<Skeleton className="h-[340px] w-full rounded-2xl" />}>
              <PortfolioDistributionDonut
                cashTotal={cashTotal}
                bankTotal={bankTotal}
                walletTotal={walletTotal}
                investmentTotal={investmentTotal}
                receivablesTotal={receivablesTotal}
                creditCardTotal={creditCardTotal}
                payablesTotal={payablesTotal}
                totalAssets={totalAssets}
                totalLiabilities={totalLiabilities}
                netWorth={netWorth}
              />
            </Suspense>
          </ErrorBoundary>
        );

      case 'net_worth_trend':
        return (
          <ErrorBoundary compact fallbackTitle="Net worth trend chart unavailable">
            <Suspense fallback={<Skeleton className="h-[320px] w-full rounded-2xl" />}>
              <NetWorthTrendChart
                snapshots={snapshots}
                currentNetWorth={netWorth}
                totalAssets={totalAssets}
                totalLiabilities={totalLiabilities}
              />
            </Suspense>
          </ErrorBoundary>
        );

      case 'investments_summary':
        if (activeInvs.length === 0) return null;
        return (
          <div data-ui-v2="" className="space-y-3">
            <SectionHeader
              title="Investment Portfolio"
              subtitle="Market valuation, unrealized returns, and asset class holdings"
              actionText={`Holdings (${activeInvs.length})`}
              onActionClick={() => navigate('/investments')}
            />

            <div
              id="home-investment-summary-card"
              onClick={() => navigate('/investments')}
              className="p-5 sm:p-6 rounded-3xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] hover:border-[var(--color-border-strong)] transition-colors cursor-pointer shadow-sm group space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-center text-[var(--color-accent-primary)] flex-shrink-0">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="af-editorial-eyebrow text-[var(--color-text-muted)]">
                        Investment Value
                      </span>
                      <span
                        className="text-[10px] px-2 py-0.5 rounded-md font-semibold af-tabular-num border"
                        style={{
                          backgroundColor: investmentValuation.isPositive
                            ? 'var(--color-positive-soft)'
                            : 'var(--color-negative-soft)',
                          borderColor: investmentValuation.isPositive
                            ? 'var(--color-positive-border)'
                            : 'var(--color-negative-border)',
                          color: investmentValuation.isPositive
                            ? 'var(--color-positive)'
                            : 'var(--color-negative)',
                        }}
                      >
                        {investmentValuation.totalInvested > 0 && Number.isFinite(investmentValuation.totalRetPct)
                          ? formatPercentage(investmentValuation.totalRetPct, true)
                          : 'Unavailable'}
                      </span>
                    </div>
                    <div className="font-heading text-2xl sm:text-3xl font-semibold text-[var(--color-text-primary)] af-tabular-num mt-1">
                      {formatRupee(investmentValuation.totalVal)}
                    </div>
                  </div>
                </div>

                {/* Profit/Loss & Invested Status */}
                <div className="flex items-center justify-between sm:justify-end gap-5 pt-3 sm:pt-0 border-t sm:border-t-0 border-[var(--color-divider)]">
                  <div className="text-left sm:text-right">
                    <span className="text-[10px] text-[var(--color-text-dim)] block font-medium">
                      Invested
                    </span>
                    <div className="font-heading text-sm sm:text-base font-semibold text-[var(--color-text-primary)] af-tabular-num mt-0.5">
                      {formatRupee(investmentValuation.totalInvested)}
                    </div>
                  </div>

                  <div className="text-left sm:text-right">
                    <span className="text-[10px] text-[var(--color-text-dim)] block font-medium">
                      Profit / Loss
                    </span>
                    <div
                      className="font-heading text-sm sm:text-base font-semibold af-tabular-num mt-0.5"
                      style={{
                        color: investmentValuation.isPositive
                          ? 'var(--color-positive)'
                          : 'var(--color-negative)',
                      }}
                    >
                      {formatRupee(investmentValuation.totalPnl, { showSign: true })}
                    </div>
                  </div>

                  <ArrowRight className="w-4 h-4 text-[var(--color-text-dim)] group-hover:text-[var(--color-accent-primary)] group-hover:translate-x-0.5 transition-all flex-shrink-0" />
                </div>
              </div>

              {/* Holding Counts Hairline Strip */}
              <div className="pt-3.5 border-t border-[var(--color-divider)] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-[var(--color-text-muted)]">Stocks</span>
                  <span className="font-semibold text-[var(--color-text-primary)] af-tabular-num">
                    {holdingCounts.stocksCount}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[var(--color-text-muted)]">ETFs</span>
                  <span className="font-semibold text-[var(--color-text-primary)] af-tabular-num">
                    {holdingCounts.etfCount}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[var(--color-text-muted)]">Mutual Funds</span>
                  <span className="font-semibold text-[var(--color-text-primary)] af-tabular-num">
                    {holdingCounts.mfCount}
                  </span>
                </div>
                {holdingCounts.goldCount > 0 && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[var(--color-text-muted)]">Gold / SGB</span>
                    <span className="font-semibold text-[var(--color-accent-primary)] af-tabular-num">
                      {holdingCounts.goldCount}
                    </span>
                  </div>
                )}
                {investmentValuation.latestTimestamp && (
                  <span className="text-[11px] text-[var(--color-text-dim)] ml-auto hidden sm:inline">
                    Updated {formatPriceUpdatedTime(investmentValuation.latestTimestamp)}
                  </span>
                )}
              </div>
            </div>
          </div>
        );

      case 'credit_cards_summary': {
        if (activeCards.length === 0) {
          return (
            <div data-ui-v2="" className="space-y-3">
              <SectionHeader
                title="Credit Cards & Dues"
                subtitle="Live exposure, overall utilization, and upcoming statement deadlines"
                actionText="Add Card"
                onActionClick={() => navigate('/credit')}
              />
              <div className="p-6 rounded-3xl bg-[var(--color-bg-card)] border border-dashed border-[var(--color-border-subtle)] text-center space-y-2.5">
                <p className="text-xs text-[var(--color-text-muted)]">
                  No credit cards added yet. Track statement balances, limits, and payment deadlines.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/credit')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-text-inverse)] text-xs font-semibold cursor-pointer hover:opacity-90 transition-opacity"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Add Credit Card</span>
                </button>
              </div>
            </div>
          );
        }

        const availableCreditLimit = Math.max(0, creditPosition.totalCreditLimit - creditPosition.totalCreditLiability);
        const hasSafetyReport =
          Boolean(creditSafetyReport) && Array.isArray(creditSafetyReport.evaluations);
        const autoPayEvaluations = hasSafetyReport ? creditSafetyReport.evaluations : [];
        const insufficientBankCount = autoPayEvaluations.filter(
          (e) => e.status === 'INSUFFICIENT'
        ).length;
        const noBankLinkedCount = autoPayEvaluations.filter(
          (e) => e.status === 'NO_BANK_LINKED'
        ).length;

        let safetyStatusLabel = 'Unavailable';
        let safetyTone: 'neutral' | 'positive' | 'warning' | 'negative' = 'neutral';
        let safetyDetailText = 'Safety data unavailable';

        if (hasSafetyReport) {
          if (creditSafetyReport.totalCardsWithAutoPay === 0) {
            if (creditPosition.totalCreditLiability <= 0) {
              safetyStatusLabel = 'All Dues Settled';
              safetyTone = 'positive';
              safetyDetailText = 'No Outstanding Dues';
            } else {
              safetyStatusLabel = 'Manual Pay';
              safetyTone = 'neutral';
              safetyDetailText = 'Auto-Pay Not Enabled';
            }
          } else if (
            creditSafetyReport.totalAutoPayCommitment <= 0 &&
            !creditSafetyReport.hasInsufficientBalance
          ) {
            safetyStatusLabel = 'All Dues Settled';
            safetyTone = 'positive';
            safetyDetailText = 'No Upcoming Auto-Pay Due';
          } else if (creditSafetyReport.hasInsufficientBalance) {
            if (insufficientBankCount > 0) {
              safetyStatusLabel = 'Payment Deficit';
              safetyTone = 'negative';
              safetyDetailText = `Shortfall ${formatRupee(creditSafetyReport.totalShortfall)}`;
            } else if (noBankLinkedCount > 0) {
              safetyStatusLabel = 'Bank Unlinked';
              safetyTone = 'warning';
              safetyDetailText = `${noBankLinkedCount} Auto-Pay Card${noBankLinkedCount === 1 ? '' : 's'} Missing Bank`;
            } else {
              safetyStatusLabel = 'Payment Deficit';
              safetyTone = 'negative';
              safetyDetailText = `Shortfall ${formatRupee(creditSafetyReport.totalShortfall)}`;
            }
          } else {
            safetyStatusLabel = 'Safe Coverage';
            safetyTone = 'positive';
            safetyDetailText = 'Fully Covered by Bank';
          }
        }

        const toneStyles = {
          neutral: {
            bg: 'var(--color-bg-subtle)',
            border: 'var(--color-border-subtle)',
            text: 'var(--color-text-secondary)',
          },
          positive: {
            bg: 'var(--color-positive-soft)',
            border: 'var(--color-positive-border)',
            text: 'var(--color-positive)',
          },
          warning: {
            bg: 'var(--color-warning-soft)',
            border: 'var(--color-warning-border)',
            text: 'var(--color-warning)',
          },
          negative: {
            bg: 'var(--color-negative-soft)',
            border: 'var(--color-negative-border)',
            text: 'var(--color-negative)',
          },
        }[safetyTone];

        return (
          <div data-ui-v2="" className="space-y-3">
            <SectionHeader
              title="Credit Cards & Dues"
              subtitle="Live exposure, overall utilization, and upcoming statement deadlines"
              actionText={`Command Center (${activeCards.length})`}
              onActionClick={() => navigate('/credit')}
            />

            <div
              onClick={() => navigate('/credit')}
              className="p-5 sm:p-6 rounded-3xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] hover:border-[var(--color-border-strong)] transition-colors cursor-pointer shadow-sm group space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] flex items-center justify-center text-[var(--color-negative)] flex-shrink-0">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="af-editorial-eyebrow text-[var(--color-text-muted)]">
                        Credit Outstanding
                      </span>
                      {(() => {
                        const homeUtilTone = getUtilizationSemanticTone(creditPosition.totalUtilization, {
                          creditLimit: creditPosition.totalCreditLimit,
                          outstanding: creditPosition.totalCreditLiability,
                        });
                        return (
                          <span
                            className="text-[10px] px-2 py-0.5 rounded-md font-semibold border tabular-nums"
                            style={{
                              backgroundColor: homeUtilTone.bg,
                              borderColor: homeUtilTone.border,
                              color: homeUtilTone.text,
                            }}
                          >
                            {creditPosition.totalUtilization}% Utilized
                          </span>
                        );
                      })()}
                      <span
                        className="text-[10px] px-2 py-0.5 rounded-md font-semibold border"
                        style={{
                          backgroundColor: toneStyles.bg,
                          borderColor: toneStyles.border,
                          color: toneStyles.text,
                        }}
                      >
                        {safetyStatusLabel}
                      </span>
                    </div>
                    <div className="font-heading text-2xl sm:text-3xl font-semibold text-[var(--color-text-primary)] af-tabular-num mt-1">
                      {formatRupee(creditPosition.totalCreditLiability)}
                    </div>
                  </div>
                </div>

                {/* Nearest Due Date or Status */}
                <div className="flex items-center justify-between sm:justify-end gap-3 pt-3 sm:pt-0 border-t sm:border-t-0 border-[var(--color-divider)]">
                  <div className="text-left sm:text-right">
                    <span className="text-[10px] text-[var(--color-text-dim)] block font-medium">
                      Nearest Payment Deadline
                    </span>
                    {nearestDueInfo ? (
                      <div className="text-xs font-semibold text-[var(--color-text-primary)] mt-0.5">
                        <span
                          style={{
                            color:
                              nearestDueInfo.cycle.daysUntilDue <= 3
                                ? 'var(--color-warning)'
                                : 'var(--color-text-primary)',
                          }}
                        >
                          {formatRupee(nearestDueInfo.out)} due{' '}
                          {nearestDueInfo.cycle.currentDueDate
                            ? formatFinancialDate(nearestDueInfo.cycle.currentDueDate)
                            : 'Soon'}
                        </span>
                        <span className="text-[var(--color-text-muted)] font-normal">
                          {' '}· {nearestDueInfo.card.displayName || nearestDueInfo.card.cardName}
                        </span>
                      </div>
                    ) : (
                      <div className="text-xs font-semibold text-[var(--color-positive)] mt-0.5 flex items-center sm:justify-end gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>All Dues Settled</span>
                      </div>
                    )}
                  </div>

                  <ArrowRight className="w-4 h-4 text-[var(--color-text-dim)] group-hover:text-[var(--color-accent-primary)] group-hover:translate-x-0.5 transition-all flex-shrink-0" />
                </div>
              </div>

              {/* Hairline Limit Summary */}
              <div className="pt-3.5 border-t border-[var(--color-divider)] grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-[11px] text-[var(--color-text-muted)] block">
                    Available Limit
                  </span>
                  <span className="font-heading text-sm sm:text-base font-semibold text-[var(--color-text-primary)] af-tabular-num">
                    {formatRupee(availableCreditLimit)}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[var(--color-text-muted)] block">
                    Total Limit Pool
                  </span>
                  <span className="font-heading text-sm sm:text-base font-semibold text-[var(--color-text-primary)] af-tabular-num">
                    {formatRupee(creditPosition.totalCreditLimit)}
                  </span>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-[11px] text-[var(--color-text-muted)] block">
                    Payment Safety
                  </span>
                  <span className="text-xs font-semibold" style={{ color: toneStyles.text }}>
                    {safetyDetailText}
                  </span>
                </div>
              </div>
            </div>

            {/* Top 2 Cards Visual */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              {activeCards.slice(0, 2).map((card) => (
                <CreditCardVisual
                  key={card.id}
                  card={card}
                  onClick={() => navigate('/credit')}
                />
              ))}
            </div>
          </div>
        );
      }

      case 'bank_accounts_summary':
        if (activeBanks.length === 0) return null;
        return (
          <div>
            <SectionHeader
              title="Primary Bank Accounts"
              subtitle="Core operational checking and savings accounts"
              actionText="View all"
              onActionClick={() => navigate('/accounts')}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeBanks.slice(0, 2).map((bank) => (
                <AccountCard
                  key={bank.id}
                  account={bank}
                  onClick={() => navigate('/accounts')}
                  badge="Active Bank"
                  badgeVariant="blue"
                />
              ))}
            </div>
          </div>
        );

      case 'khatabook_widget':
        return (
          <KhatabookHomeWidget
            onNavigateToKhatabook={() => navigate('/accounts')}
            onAddEntry={() => setIsAddKhatabookOpen(true)}
            onSettleEntry={(entry) => setSettleKhatabookTarget(entry)}
          />
        );

      default:
        return null;
    }
  };

  const cardsToRender = isEditMode
    ? cardOrder // in edit mode, show all cards so user can reorder and unhide
    : visibleCards;

  return (
    <motion.div
      id="afinity-home-page"
      variants={dashboardContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-4 sm:space-y-5"
    >
      {/* Dashboard Top Customization Utility Toolbar */}
      <div
        data-ui-v2=""
        className="flex flex-wrap items-center justify-between gap-3 py-2.5 border-b border-[var(--color-divider)]"
      >
        <div className="flex items-center gap-2.5 flex-wrap min-w-0 max-w-full w-full sm:w-auto">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-primary)]">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
            <span className="capitalize">{preset} Layout</span>
          </div>

          <span className="text-xs text-[var(--color-text-muted)] af-tabular-num">
            {visibleCards.length} / {cardOrder.length} cards
          </span>

          {hiddenCards.size > 0 && !isEditMode && (
            <span className="text-[11px] font-medium text-[var(--color-warning)]">
              {hiddenCards.size} hidden
            </span>
          )}

          {/* Financial Data Reconciliation & Accuracy Indicator */}
          <DataHealthIndicator
            report={reconciliationReport}
            onRefresh={() => refreshAllData()}
            className="max-w-full min-w-0"
          />
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={() => refreshAllData()}
            disabled={isSyncing}
            title="Refresh local ledger"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] text-[11px] font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer"
          >
            <RefreshCw className={cn('w-3 h-3', isSyncing && 'animate-spin')} />
            <span>{isSyncing ? 'Syncing…' : `Synced ${formatLastSyncedTime(lastSyncedAt)}`}</span>
          </button>

          <button
            type="button"
            id="dashboard-live-edit-mode-btn"
            onClick={() => setIsEditMode(!isEditMode)}
            className={cn(
              'px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer border',
              isEditMode
                ? 'bg-[var(--color-accent-primary)] text-[var(--color-text-inverse)] border-[var(--color-accent-primary)]'
                : 'bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-card-hover)] text-[var(--color-text-primary)] border-[var(--color-border-default)]'
            )}
          >
            {isEditMode ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Done</span>
              </>
            ) : (
              <>
                <GripVertical className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
                <span>Reorder</span>
              </>
            )}
          </button>

          <button
            type="button"
            id="dashboard-customize-modal-trigger-btn"
            onClick={() => setIsCustomizeModalOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-card-hover)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
            <span>Customize</span>
          </button>
        </div>
      </div>

      {/* Live Customization Active Banner */}
      {isEditMode && (
        <div
          data-ui-v2=""
          className="p-4 rounded-2xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-accent-primary)] flex flex-wrap items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-center gap-2.5">
            <GripVertical className="w-4 h-4 text-[var(--color-accent-primary)] flex-shrink-0" />
            <div>
              <p className="font-semibold text-[var(--color-text-primary)]">
                Reorder &amp; Visibility Mode
              </p>
              <p className="text-[11px] text-[var(--color-text-secondary)]">
                Use the controls above each card to change order or hide it.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => setIsCustomizeModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-[11px] font-semibold cursor-pointer"
            >
              Presets
            </button>
            <button
              type="button"
              onClick={() => setIsEditMode(false)}
              className="px-3 py-1.5 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-text-inverse)] text-[11px] font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Dynamic Ordered Summary Cards List */}
      {cardsToRender.map((cardId, index) => {
        const isCardHidden = hiddenCards.has(cardId);
        const cardDef = getCardDefinition(cardId);
        const cardContent = renderCardContent(cardId);

        if (!cardContent && !isEditMode) return null;

        return (
          <motion.div
            key={cardId}
            variants={dashboardItemVariants}
            className={cn(
              'relative transition-all',
              isEditMode &&
                'p-3 sm:p-4 rounded-3xl border border-[var(--color-accent-primary)] bg-[var(--color-bg-subtle)]',
              isEditMode &&
                isCardHidden &&
                'opacity-65 border-dashed border-[var(--color-border-strong)]'
            )}
          >
            {isEditMode && (
              <div className="flex items-center justify-between gap-2 mb-3 pb-2.5 border-b border-[var(--color-divider)]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[11px] font-semibold text-[var(--color-accent-primary)] af-tabular-num">
                    #{index + 1}
                  </span>
                  <span className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                    {cardDef.title}
                  </span>
                  {isCardHidden && (
                    <span className="text-[10px] font-semibold text-[var(--color-negative)]">
                      Hidden
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => handleInlineMove(cardId, 'up')}
                    disabled={index === 0}
                    title="Move up"
                    className="p-1.5 rounded-lg bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] text-[var(--color-text-primary)] disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleInlineMove(cardId, 'down')}
                    disabled={index === cardOrder.length - 1}
                    title="Move down"
                    className="p-1.5 rounded-lg bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] text-[var(--color-text-primary)] disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleInlineHide(cardId)}
                    title={isCardHidden ? 'Show card' : 'Hide card'}
                    className="px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] text-[var(--color-text-primary)] hover:border-[var(--color-accent-primary)]"
                  >
                    {isCardHidden ? (
                      <Eye className="w-3.5 h-3.5" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5" />
                    )}
                    <span className="hidden sm:inline">{isCardHidden ? 'Show' : 'Hide'}</span>
                  </button>
                </div>
              </div>
            )}

            {cardContent}
          </motion.div>
        );
      })}

      {/* Hidden Cards Indicator Footer when not in edit mode */}
      {hiddenCards.size > 0 && !isEditMode && (
        <div
          data-ui-v2=""
          className="p-4 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--color-text-muted)]"
        >
          <div className="flex items-center gap-2">
            <EyeOff className="w-4 h-4 flex-shrink-0" />
            <span>
              {hiddenCards.size} card{hiddenCards.size > 1 ? 's are' : ' is'} currently hidden.
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsCustomizeModalOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-semibold cursor-pointer flex-shrink-0"
          >
            Manage Visibility
          </button>
        </div>
      )}

      {/* Lazy-loaded On-Demand Modals */}
      <React.Suspense fallback={null}>
        {isCustomizeModalOpen && (
          <DashboardCustomizationModal
            isOpen={isCustomizeModalOpen}
            onClose={() => setIsCustomizeModalOpen(false)}
            onSuccessToast={(msg) => showToast(msg)}
          />
        )}

        {isAddKhatabookOpen && (
          <AddKhatabookEntryModal
            isOpen={isAddKhatabookOpen}
            onClose={() => setIsAddKhatabookOpen(false)}
            onSuccess={(msg) => showToast(msg)}
          />
        )}

        {!!settleKhatabookTarget && (
          <KhatabookSettlementModal
            isOpen={!!settleKhatabookTarget}
            entry={settleKhatabookTarget}
            onClose={() => setSettleKhatabookTarget(null)}
            onSuccess={(msg) => showToast(msg)}
          />
        )}

        {isCashModalOpen && (
          <CashDenominationEditorModal
            isOpen={isCashModalOpen}
            onClose={() => setIsCashModalOpen(false)}
            onSuccess={(msg) => showToast(msg)}
          />
        )}

        {isWidgetModalOpen && (
          <AndroidWidgetModal
            isOpen={isWidgetModalOpen}
            onClose={() => setIsWidgetModalOpen(false)}
          />
        )}

        {isAddExpenseOpen && (
          <AddExpenseModal
            isOpen={isAddExpenseOpen}
            onClose={() => {
              setIsAddExpenseOpen(false);
              setExpenseInitialValues(null);
            }}
            initialValues={expenseInitialValues}
            onSuccess={(msg) => showToast(msg)}
          />
        )}

        {isAddIncomeOpen && (
          <AddIncomeModal
            isOpen={isAddIncomeOpen}
            onClose={() => {
              setIsAddIncomeOpen(false);
              setIncomeInitialValues(null);
            }}
            initialValues={incomeInitialValues}
            onSuccess={(msg) => showToast(msg)}
          />
        )}

        {isTransferModalOpen && (
          <TransferMoneyModal
            isOpen={isTransferModalOpen}
            onClose={() => {
              setIsTransferModalOpen(false);
              setTransferInitialValues(null);
            }}
            initialValues={transferInitialValues}
            onSuccess={(msg) => showToast(msg)}
          />
        )}

        {isRecordCardPaymentOpen && (
          <RecordCardPaymentModal
            isOpen={isRecordCardPaymentOpen}
            onClose={() => {
              setIsRecordCardPaymentOpen(false);
              setCardPaymentInitialValues(null);
              setSelectedCardForPayment(null);
            }}
            card={selectedCardForPayment}
            initialValues={cardPaymentInitialValues}
            onSuccess={(msg) => showToast(msg)}
          />
        )}

        {isRecordInvestmentOpen && (
          <RecordInvestmentModal
            isOpen={isRecordInvestmentOpen}
            onClose={() => {
              setIsRecordInvestmentOpen(false);
              setInitialInvestmentValues(null);
            }}
            initialValues={initialInvestmentValues}
            onSuccess={({ investmentName, amount }) => {
              showToast(`✓ Recorded ${investmentName} contribution: ${formatRupee(amount)}`);
            }}
          />
        )}

        {!!inspectingTransaction && (
          <TransactionAuditInspectorModal
            isOpen={!!inspectingTransaction}
            transaction={inspectingTransaction}
            onClose={() => setInspectingTransaction(null)}
            auditEvents={auditEvents}
            balanceHistory={balanceHistory}
            khatabookEntries={khatabookEntries}
            onCopyTransaction={handleCopyTransaction}
          />
        )}
      </React.Suspense>

      {/* Toast Notification */}
      {toastMessage && (
        <div
          data-ui-v2=""
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-xl text-xs font-semibold text-[var(--color-text-primary)]"
        >
          {toastMessage}
        </div>
      )}
    </motion.div>
  );
};

