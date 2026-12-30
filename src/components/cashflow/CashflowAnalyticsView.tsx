import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  TrendingUp,
  TrendingDown,
  PieChart as PieChartIcon,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  CreditCard as CreditCardIcon,
  Building2,
  Wallet,
  Banknote,
  Users,
  Gift,
  RotateCcw,
  CheckCircle2,
  FileText,
  Search,
  Filter,
  Download,
  ShieldCheck,
  Info,
  Clock,
  ChevronDown,
  ChevronUp,
  Layers,
  BarChart3,
  SlidersHorizontal,
  CalendarClock,
  Coins,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  LineChart,
  Line,
} from 'recharts';
import { useFinancialData } from '../../context/FinancialDataContext';
import { formatRupee, getGlobalDisplayPreferences } from '../../utils/formatters';
import {
  CashflowTransaction,
  AuditEvent,
  BalanceHistoryRecord,
  KhatabookEntry,
  ScheduledEventOccurrence,
} from '../../types';
import {
  generateScheduledOccurrences,
  getEffectiveRecurringCommitments,
} from '../../services/recurringCommitmentsService';
import {
  calculateBudgetVsActual,
  getBudgetAlerts,
} from '../../services/budgetService';
import { getCategoryIconComponent } from '../categories/CategoryIconPicker';
import { cn } from '../../utils/cn';
import {
  copyTextSafely,
  formatDayHeading,
  formatTransactionAmountText,
  formatTransactionSummaryText,
} from '../../utils/cashflowDisplayPrefs';
import { TransactionAuditInspectorModal } from './TransactionAuditInspectorModal';

export const CashflowAnalyticsView: React.FC = () => {
  const navigate = useNavigate();
  const {
    cashflowTransactions = [],
    transactionCategories = [],
    categoryBudgets = [],
    khatabookEntries = [],
    auditEvents = [],
    balanceHistory = [],
    bankAccounts = [],
    wallets = [],
    creditCards = [],
    cashHoldings = [],
    recurringCommitments = [],
    skippedOccurrences = {},
    sips = [],
  } = useFinancialData();

  // Period state
  type PeriodMode = 'current' | 'previous' | 'custom' | 'all';
  const [periodMode, setPeriodMode] = useState<PeriodMode>('current');

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonthIdx = now.getMonth();

  // Selected single month navigation
  const [activeDate, setActiveDate] = useState<Date>(() => new Date());
  
  // Custom date range state (defaults to current month)
  const currentMonthStart = `${currentYear}-${String(currentMonthIdx + 1).padStart(2, '0')}-01`;
  const lastDayOfCurrentMonth = new Date(currentYear, currentMonthIdx + 1, 0).getDate();
  const currentMonthEnd = `${currentYear}-${String(currentMonthIdx + 1).padStart(2, '0')}-${String(lastDayOfCurrentMonth).padStart(2, '0')}`;
  
  const [customStartDate, setCustomStartDate] = useState<string>(currentMonthStart);
  const [customEndDate, setCustomEndDate] = useState<string>(currentMonthEnd);

  // Drilldown category state
  const [expandedCategoryId, setExpandedCategoryId] = useState<string | null>(null);

  // Audit trail search, filter & pagination state
  const [auditSearchQuery, setAuditSearchQuery] = useState<string>('');
  const [auditTypeFilter, setAuditTypeFilter] = useState<string>('ALL');
  const AUDIT_PAGE_SIZE = 25;
  const [auditVisibleLimit, setAuditVisibleLimit] = useState<number>(AUDIT_PAGE_SIZE);

  // Inspection modal state
  const [inspectingTx, setInspectingTx] = useState<CashflowTransaction | null>(null);
  const [showDailySummaryTable, setShowDailySummaryTable] = useState<boolean>(false);
  const [analyticsNotice, setAnalyticsNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!analyticsNotice) return;
    const t = window.setTimeout(() => setAnalyticsNotice(null), 2600);
    return () => window.clearTimeout(t);
  }, [analyticsNotice]);

  useEffect(() => {
    setAuditVisibleLimit(AUDIT_PAGE_SIZE);
  }, [auditSearchQuery, auditTypeFilter, periodMode, customStartDate, customEndDate]);

  const openLedgerDrilldown = (params: Record<string, string | undefined>) => {
    const qs = new URLSearchParams();
    qs.set('from', 'analytics');
    Object.entries(params).forEach(([k, v]) => {
      if (v && v.trim() !== '') qs.set(k, v);
    });
    navigate(`/cashflow?${qs.toString()}`);
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  // Helper date navigation
  const handlePrevMonth = () => {
    setActiveDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
    setPeriodMode('custom');
    const prevDate = new Date(activeDate.getFullYear(), activeDate.getMonth() - 1, 1);
    const y = prevDate.getFullYear();
    const m = prevDate.getMonth();
    const lastDay = new Date(y, m + 1, 0).getDate();
    setCustomStartDate(`${y}-${String(m + 1).padStart(2, '0')}-01`);
    setCustomEndDate(`${y}-${String(m + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`);
  };

  const handleNextMonth = () => {
    setActiveDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
    setPeriodMode('custom');
    const nextDate = new Date(activeDate.getFullYear(), activeDate.getMonth() + 1, 1);
    const y = nextDate.getFullYear();
    const m = nextDate.getMonth();
    const lastDay = new Date(y, m + 1, 0).getDate();
    setCustomStartDate(`${y}-${String(m + 1).padStart(2, '0')}-01`);
    setCustomEndDate(`${y}-${String(m + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`);
  };

  // Determine effective start and end dates
  const { startDate, endDate, periodLabel } = useMemo(() => {
    if (periodMode === 'current') {
      const start = currentMonthStart;
      const end = currentMonthEnd;
      return {
        startDate: start,
        endDate: end,
        periodLabel: `${monthNames[currentMonthIdx]} ${currentYear} (Current Month)`,
      };
    }

    if (periodMode === 'previous') {
      const prevDate = new Date(currentYear, currentMonthIdx - 1, 1);
      const py = prevDate.getFullYear();
      const pm = prevDate.getMonth();
      const pLastDay = new Date(py, pm + 1, 0).getDate();
      const start = `${py}-${String(pm + 1).padStart(2, '0')}-01`;
      const end = `${py}-${String(pm + 1).padStart(2, '0')}-${String(pLastDay).padStart(2, '0')}`;
      return {
        startDate: start,
        endDate: end,
        periodLabel: `${monthNames[pm]} ${py} (Previous Month)`,
      };
    }

    if (periodMode === 'all') {
      return {
        startDate: '1970-01-01',
        endDate: '2099-12-31',
        periodLabel: 'All Recorded History',
      };
    }

    // Custom
    return {
      startDate: customStartDate,
      endDate: customEndDate,
      periodLabel: `${customStartDate} to ${customEndDate}`,
    };
  }, [periodMode, currentMonthStart, currentMonthEnd, currentMonthIdx, currentYear, customStartDate, customEndDate]);

  // Filter transactions strictly for the active period
  const periodTransactions = useMemo(() => {
    return cashflowTransactions.filter((tx) => {
      const txDate = tx.date;
      return txDate >= startDate && txDate <= endDate;
    });
  }, [cashflowTransactions, startDate, endDate]);

  // ==========================================
  // SECTION 2: CORE SUMMARY (Genuine Income & Expense only)
  // ==========================================
  const totalIncome = useMemo(() => {
    return periodTransactions
      .filter((tx) => tx.type === 'INCOME')
      .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
  }, [periodTransactions]);

  const totalExpenses = useMemo(() => {
    // Smart split personal share is stored in tx.amount
    return periodTransactions
      .filter((tx) => tx.type === 'EXPENSE')
      .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
  }, [periodTransactions]);

  const netCashflow = totalIncome - totalExpenses;

  const totalInvestmentContributions = useMemo(() => {
    return periodTransactions
      .filter((tx) => tx.type === 'INVESTMENT')
      .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
  }, [periodTransactions]);

  const investmentTransactionCount = useMemo(() => {
    return periodTransactions.filter((tx) => tx.type === 'INVESTMENT').length;
  }, [periodTransactions]);

  // ==========================================
  // SECTION 2B: EXPECTED RECURRING COMMITMENTS (Requirement 14: Separate from Actual)
  // Historical analytics strictly respects date boundaries; future occurrences outside
  // the selected period are never included.
  // ==========================================
  const periodScheduledOccurrences = useMemo<ScheduledEventOccurrence[]>(() => {
    if (periodMode === 'all') {
      return [];
    }
    const commitments = getEffectiveRecurringCommitments({ recurringCommitments } as any);
    return generateScheduledOccurrences({
      commitments,
      sips: sips || [],
      creditCards: creditCards || [],
      bankAccounts: bankAccounts || [],
      cashflowTransactions: cashflowTransactions || [],
      skippedOccurrences: skippedOccurrences || {},
      startDate,
      endDate,
      refDate: now,
    });
  }, [
    periodMode,
    recurringCommitments,
    sips,
    creditCards,
    bankAccounts,
    cashflowTransactions,
    skippedOccurrences,
    startDate,
    endDate,
    now,
  ]);

  const expectedSummary = useMemo(() => {
    let expectedIncome = 0;
    let expectedExpenses = 0;
    let pendingCount = 0;

    for (const occ of periodScheduledOccurrences) {
      if (occ.status === 'UPCOMING' || occ.status === 'DUE') {
        pendingCount += 1;
        const amt = Number(occ.amount || 0);
        if (occ.type === 'INCOME') {
          expectedIncome += amt;
        } else if (occ.type === 'EXPENSE' || occ.type === 'SIP') {
          expectedExpenses += amt;
        }
      }
    }

    const expectedNetCashflow = expectedIncome - expectedExpenses;

    return {
      expectedIncome,
      expectedExpenses,
      expectedNetCashflow,
      pendingCount,
    };
  }, [periodScheduledOccurrences]);

  // ==========================================
  // SECTION 3: NET SPENDING (Gross - Refunds - Cashback)
  // ==========================================
  const grossExpenses = totalExpenses;

  const totalRefunds = useMemo(() => {
    return periodTransactions
      .filter((tx) => tx.type === 'EXPENSE')
      .reduce((sum, tx) => {
        const refAmount = tx.refundDetails?.totalRefunded || 0;
        return sum + Number(refAmount);
      }, 0);
  }, [periodTransactions]);

  const totalCashback = useMemo(() => {
    return periodTransactions
      .filter((tx) => tx.type === 'EXPENSE')
      .reduce((sum, tx) => {
        if (tx.cashbackDetails?.enabled && tx.cashbackDetails.amount > 0) {
          return sum + Number(tx.cashbackDetails.amount);
        }
        return sum;
      }, 0);
  }, [periodTransactions]);

  const netSpending = Math.max(0, grossExpenses - totalRefunds - totalCashback);

  // ==========================================
  // SECTION 4 & 5: EXPENSE CATEGORY & SUBCATEGORY ANALYSIS
  // ==========================================
  interface SubcategoryItem {
    subcategoryId: string;
    subcategoryName: string;
    amount: number;
    count: number;
    percentageOfCategory: number;
    percentageOfTotal: number;
  }

  interface CategoryItem {
    categoryId: string;
    categoryName: string;
    amount: number;
    count: number;
    percentage: number;
    subcategories: SubcategoryItem[];
  }

  const categoryAnalysis = useMemo<CategoryItem[]>(() => {
    if (totalExpenses === 0) return [];

    const catMap = new Map<string, {
      name: string;
      amount: number;
      count: number;
      subMap: Map<string, { name: string; amount: number; count: number }>;
    }>();

    for (const tx of periodTransactions) {
      if (tx.type !== 'EXPENSE') continue;
      const catId = tx.categoryId || 'uncategorized';
      const catName = tx.categoryName || 'General Expenses';
      const subId = tx.subcategoryId || 'default';
      const subName = tx.subcategoryName || 'General';
      const amt = Number(tx.amount || 0);

      if (!catMap.has(catId)) {
        catMap.set(catId, {
          name: catName,
          amount: 0,
          count: 0,
          subMap: new Map(),
        });
      }

      const catEntry = catMap.get(catId)!;
      catEntry.amount += amt;
      catEntry.count += 1;

      if (!catEntry.subMap.has(subId)) {
        catEntry.subMap.set(subId, { name: subName, amount: 0, count: 0 });
      }
      const subEntry = catEntry.subMap.get(subId)!;
      subEntry.amount += amt;
      subEntry.count += 1;
    }

    const categories: CategoryItem[] = [];

    catMap.forEach((val, catId) => {
      const subcategories: SubcategoryItem[] = [];
      val.subMap.forEach((subVal, subId) => {
        subcategories.push({
          subcategoryId: subId,
          subcategoryName: subVal.name,
          amount: subVal.amount,
          count: subVal.count,
          percentageOfCategory: val.amount > 0 ? Math.round((subVal.amount / val.amount) * 100) : 0,
          percentageOfTotal: Math.round((subVal.amount / totalExpenses) * 100),
        });
      });

      subcategories.sort((a, b) => b.amount - a.amount);

      categories.push({
        categoryId: catId,
        categoryName: val.name,
        amount: val.amount,
        count: val.count,
        percentage: Math.round((val.amount / totalExpenses) * 100),
        subcategories,
      });
    });

    return categories.sort((a, b) => b.amount - a.amount);
  }, [periodTransactions, totalExpenses]);

  // ==========================================
  // SECTION 5B: BUDGET VS ACTUAL CALCULATION (Task 12)
  // Strictly read-only against Cashflow EXPENSE transactions
  // ==========================================
  const [expandedBudgetCategoryIds, setExpandedBudgetCategoryIds] = useState<Record<string, boolean>>({});

  const budgetVsActualResults = useMemo(() => {
    return calculateBudgetVsActual({
      budgets: categoryBudgets.filter((b) => b.status === 'ACTIVE'),
      cashflowTransactions,
      categories: transactionCategories,
      startDate,
      endDate,
      periodLabel,
      scheduledOccurrences: periodScheduledOccurrences,
    });
  }, [
    categoryBudgets,
    cashflowTransactions,
    transactionCategories,
    startDate,
    endDate,
    periodLabel,
    periodScheduledOccurrences,
  ]);

  const budgetAlerts = useMemo(() => {
    return getBudgetAlerts(budgetVsActualResults);
  }, [budgetVsActualResults]);

  const budgetAggregate = useMemo(() => {
    let totalBudget = 0;
    let totalActual = 0;
    let totalRefunds = 0;
    let totalCashback = 0;
    let totalUpcoming = 0;

    for (const b of budgetVsActualResults) {
      totalBudget += b.limitAmount;
      totalActual += b.netActual;
      totalRefunds += b.refunds;
      totalCashback += b.cashback;
      totalUpcoming += b.upcomingScheduled;
    }

    const totalRemaining = totalBudget - totalActual;
    const overallUtilization =
      totalBudget > 0 ? Math.round((totalActual / totalBudget) * 100) : 0;

    return {
      totalBudget,
      totalActual,
      totalRefunds,
      totalCashback,
      totalRemaining,
      totalUpcoming,
      projectedTotal: totalActual + totalUpcoming,
      overallUtilization,
    };
  }, [budgetVsActualResults]);

  // ==========================================
  // SECTION 6: MONTHLY TREND (Full history)
  // ==========================================
  interface MonthlyTrendItem {
    monthKey: string; // YYYY-MM
    label: string; // "Sep 2026"
    income: number;
    expenses: number;
    net: number;
    txCount: number;
    expenseDelta: number | null;
    netDelta: number | null;
  }

  const monthlyTrends = useMemo<MonthlyTrendItem[]>(() => {
    if (cashflowTransactions.length === 0) return [];

    const monthMap = new Map<string, { income: number; expenses: number; count: number }>();

    for (const tx of cashflowTransactions) {
      if (!tx.date || tx.date.length < 7) continue;
      const monthKey = tx.date.slice(0, 7); // YYYY-MM
      if (!monthMap.has(monthKey)) {
        monthMap.set(monthKey, { income: 0, expenses: 0, count: 0 });
      }
      const entry = monthMap.get(monthKey)!;
      entry.count += 1;
      if (tx.type === 'INCOME') {
        entry.income += Number(tx.amount || 0);
      } else if (tx.type === 'EXPENSE') {
        entry.expenses += Number(tx.amount || 0);
      }
    }

    // Sort chronologically
    const sortedKeys = Array.from(monthMap.keys()).sort();

    return sortedKeys.map((k, idx) => {
      const data = monthMap.get(k)!;
      const [y, m] = k.split('-');
      const label = `${monthNames[Number(m) - 1]?.slice(0, 3)} ${y}`;
      const net = data.income - data.expenses;
      const prevKey = idx > 0 ? sortedKeys[idx - 1] : null;
      const prevData = prevKey ? monthMap.get(prevKey)! : null;
      const prevNet = prevData ? prevData.income - prevData.expenses : null;
      return {
        monthKey: k,
        label,
        income: data.income,
        expenses: data.expenses,
        net,
        txCount: data.count,
        expenseDelta: prevData ? data.expenses - prevData.expenses : null,
        netDelta: prevNet !== null ? net - prevNet : null,
      };
    });
  }, [cashflowTransactions]);

  // ==========================================
  // SECTION 7: DAILY SPENDING TREND (for selected period)
  // ==========================================
  interface DailySpendingItem {
    date: string; // YYYY-MM-DD
    displayDate: string; // "1 Sep"
    expenses: number;
    refunds: number;
    cashback: number;
  }

  const dailySpendingTrend = useMemo<DailySpendingItem[]>(() => {
    const dayMap = new Map<string, { expenses: number; refunds: number; cashback: number }>();

    for (const tx of periodTransactions) {
      if (tx.type !== 'EXPENSE') continue;
      const d = tx.date;
      if (!d) continue;

      if (!dayMap.has(d)) {
        dayMap.set(d, { expenses: 0, refunds: 0, cashback: 0 });
      }

      const entry = dayMap.get(d)!;
      entry.expenses += Number(tx.amount || 0);
      if (tx.refundDetails?.totalRefunded) {
        entry.refunds += Number(tx.refundDetails.totalRefunded);
      }
      if (tx.cashbackDetails?.enabled && tx.cashbackDetails.amount > 0) {
        entry.cashback += Number(tx.cashbackDetails.amount);
      }
    }

    // Sort dates ascending
    const sortedDays = Array.from(dayMap.keys()).sort();

    return sortedDays.map((d) => {
      const val = dayMap.get(d)!;
      const parts = d.split('-');
      const displayDate = parts.length === 3 ? `${Number(parts[2])} ${monthNames[Number(parts[1]) - 1]?.slice(0, 3)}` : d;
      return {
        date: d,
        displayDate,
        expenses: val.expenses,
        refunds: val.refunds,
        cashback: val.cashback,
      };
    });
  }, [periodTransactions]);

  const peakSpendingDay = useMemo(() => {
    if (dailySpendingTrend.length === 0) return null;
    return dailySpendingTrend.reduce((max, cur) => cur.expenses > max.expenses ? cur : max, dailySpendingTrend[0]);
  }, [dailySpendingTrend]);

  const lowestSpendingDay = useMemo(() => {
    const activeSpendDays = dailySpendingTrend.filter((d) => d.expenses > 0);
    if (activeSpendDays.length <= 1) return null;
    return activeSpendDays.reduce((min, cur) => cur.expenses < min.expenses ? cur : min, activeSpendDays[0]);
  }, [dailySpendingTrend]);

  const dailyIncomeExpenseSummary = useMemo(() => {
    const dayMap = new Map<string, { income: number; expenses: number; count: number }>();
    for (const tx of periodTransactions) {
      if (!tx.date) continue;
      if (!dayMap.has(tx.date)) dayMap.set(tx.date, { income: 0, expenses: 0, count: 0 });
      const entry = dayMap.get(tx.date)!;
      entry.count += 1;
      if (tx.type === 'INCOME') entry.income += Number(tx.amount || 0);
      else if (tx.type === 'EXPENSE') entry.expenses += Number(tx.amount || 0);
    }
    return Array.from(dayMap.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([date, v]) => ({
        date,
        label: formatDayHeading(date).title,
        income: v.income,
        expenses: v.expenses,
        net: v.income - v.expenses,
        count: v.count,
      }));
  }, [periodTransactions]);

  const dailyAverageExpense = useMemo(() => {
    if (dailySpendingTrend.length === 0) return 0;
    return Math.round(totalExpenses / dailySpendingTrend.length);
  }, [totalExpenses, dailySpendingTrend]);

  // ==========================================
  // SECTION 8: PAYMENT SOURCE ANALYSIS (EXPENSES ONLY)
  // ==========================================
  interface PaymentSourceBreakdown {
    sourceType: 'bank' | 'cash' | 'wallet' | 'credit_card';
    label: string;
    amount: number;
    percentage: number;
    count: number;
    entities: { name: string; amount: number; count: number; origin: 'linked' | 'mapped' | 'external' }[];
  }

  const paymentSourceAnalysis = useMemo<PaymentSourceBreakdown[]>(() => {
    if (totalExpenses === 0) return [];

    const typeMap = new Map<string, {
      amount: number;
      count: number;
      entityMap: Map<string, { amount: number; count: number }>;
    }>();

    ['credit_card', 'bank', 'cash', 'wallet'].forEach((t) => {
      typeMap.set(t, { amount: 0, count: 0, entityMap: new Map() });
    });

    for (const tx of periodTransactions) {
      if (tx.type !== 'EXPENSE') continue;
      const t = tx.paymentSourceType || 'bank';
      const entityName = tx.paymentSourceName || 'Unknown Source';
      const amt = Number(tx.amount || 0);

      if (!typeMap.has(t)) {
        typeMap.set(t, { amount: 0, count: 0, entityMap: new Map() });
      }

      const entry = typeMap.get(t)!;
      entry.amount += amt;
      entry.count += 1;

      if (!entry.entityMap.has(entityName)) {
        entry.entityMap.set(entityName, { amount: 0, count: 0 });
      }
      const e = entry.entityMap.get(entityName)!;
      e.amount += amt;
      e.count += 1;
    }

    const typeLabels: Record<string, string> = {
      credit_card: 'Credit Cards',
      bank: 'Bank Accounts',
      cash: 'Physical Cash Vault',
      wallet: 'Digital Wallets',
    };

    const results: PaymentSourceBreakdown[] = [];

    const entityStatusMap = new Map<string, 'linked' | 'mapped' | 'external'>();
    const knownNames = new Set(
      [
        ...bankAccounts.map((a) => a.name),
        ...wallets.map((w) => w.name),
        ...creditCards.map((c) => c.name),
        ...cashHoldings.map((c) => c.name),
      ]
        .filter(Boolean)
        .map((n) => n.toLowerCase())
    );
    for (const tx of periodTransactions) {
      if (tx.type !== 'EXPENSE') continue;
      const entityName = tx.paymentSourceName || 'Unknown Source';
      const current = entityStatusMap.get(entityName);
      if (tx.balanceImpactMode !== 'TRACKING_ONLY') {
        entityStatusMap.set(entityName, 'linked');
      } else if (knownNames.has(entityName.toLowerCase()) && current !== 'linked') {
        entityStatusMap.set(entityName, 'mapped');
      } else if (!current) {
        entityStatusMap.set(entityName, 'external');
      }
    }

    typeMap.forEach((val, key) => {
      if (val.amount > 0) {
        const entities = Array.from(val.entityMap.entries()).map(([name, data]) => ({
          name,
          amount: data.amount,
          count: data.count,
          origin: entityStatusMap.get(name) || 'external',
        })).sort((a, b) => b.amount - a.amount);

        results.push({
          sourceType: key as any,
          label: typeLabels[key] || key,
          amount: val.amount,
          percentage: Math.round((val.amount / totalExpenses) * 100),
          count: val.count,
          entities,
        });
      }
    });

    return results.sort((a, b) => b.amount - a.amount);
  }, [periodTransactions, totalExpenses, bankAccounts, wallets, creditCards, cashHoldings]);

  // ==========================================
  // SECTION 9: TRANSACTION TYPE ACTIVITY BREAKDOWN (Read-only Audit Summary)
  // ==========================================
  const activitySummary = useMemo(() => {
    let expenseTotal = 0;
    let expenseCount = 0;
    let incomeTotal = 0;
    let incomeCount = 0;
    let transferTotal = 0;
    let transferCount = 0;
    let cardPaymentTotal = 0;
    let cardPaymentCount = 0;
    let investmentTotal = 0;
    let investmentCount = 0;
    let cashbackTotal = 0;
    let cashbackCount = 0;
    let refundTotal = 0;
    let refundCount = 0;
    let splitTotal = 0;
    let splitCount = 0;
    let userSplitShareTotal = 0;
    let othersSplitShareTotal = 0;

    for (const tx of periodTransactions) {
      const amt = Number(tx.amount || 0);

      if (tx.type === 'EXPENSE') {
        expenseTotal += amt;
        expenseCount += 1;

        if (tx.isSplit && tx.splitDetails) {
          splitCount += 1;
          splitTotal += Number(tx.splitDetails.totalAmount || amt);
          userSplitShareTotal += Number(tx.splitDetails.myShare || amt);
          othersSplitShareTotal += (Number(tx.splitDetails.totalAmount || amt) - Number(tx.splitDetails.myShare || amt));
        }

        if (tx.cashbackDetails?.enabled && tx.cashbackDetails.amount > 0) {
          cashbackTotal += Number(tx.cashbackDetails.amount);
          cashbackCount += 1;
        }

        if (tx.refundDetails && tx.refundDetails.totalRefunded > 0) {
          refundTotal += Number(tx.refundDetails.totalRefunded);
          refundCount += (tx.refundDetails.refunds?.length || 1);
        }
      } else if (tx.type === 'INCOME') {
        incomeTotal += amt;
        incomeCount += 1;
      } else if (tx.type === 'TRANSFER') {
        transferTotal += amt;
        transferCount += 1;
      } else if (tx.type === 'CARD_PAYMENT') {
        cardPaymentTotal += amt;
        cardPaymentCount += 1;
      } else if (tx.type === 'INVESTMENT') {
        investmentTotal += amt;
        investmentCount += 1;
      }
    }

    // Settlements from Khatabook
    const periodSettledEntries = khatabookEntries.filter((k) => {
      const sDate = k.settledDate || k.lastUpdated;
      if (!sDate) return false;
      return sDate >= startDate && sDate <= endDate && (k.paidAmount > 0 || k.isSettled);
    });

    const settlementTotal = periodSettledEntries.reduce((sum, k) => sum + Number(k.paidAmount || 0), 0);
    const settlementCount = periodSettledEntries.length;

    return {
      expenses: { count: expenseCount, amount: expenseTotal },
      income: { count: incomeCount, amount: incomeTotal },
      transfers: { count: transferCount, amount: transferTotal },
      cardPayments: { count: cardPaymentCount, amount: cardPaymentTotal },
      investments: { count: investmentCount, amount: investmentTotal },
      cashback: { count: cashbackCount, amount: cashbackTotal },
      refunds: { count: refundCount, amount: refundTotal },
      smartSplit: {
        count: splitCount,
        totalBill: splitTotal,
        userShare: userSplitShareTotal,
        othersShare: othersSplitShareTotal,
      },
      settlements: { count: settlementCount, amount: settlementTotal },
    };
  }, [periodTransactions, khatabookEntries, startDate, endDate]);

  // ==========================================
  // SECTION 10: AUDIT TRAIL FILTERING
  // ==========================================
  const filteredAuditTransactions = useMemo(() => {
    return periodTransactions.filter((tx) => {
      // Type filter
      if (auditTypeFilter !== 'ALL') {
        if (auditTypeFilter === 'EXPENSE' && tx.type !== 'EXPENSE') return false;
        if (auditTypeFilter === 'INCOME' && tx.type !== 'INCOME') return false;
        if (auditTypeFilter === 'TRANSFER' && tx.type !== 'TRANSFER') return false;
        if (auditTypeFilter === 'CARD_PAYMENT' && tx.type !== 'CARD_PAYMENT') return false;
        if (auditTypeFilter === 'INVESTMENT' && tx.type !== 'INVESTMENT') return false;
        if (auditTypeFilter === 'SPLIT' && (!tx.isSplit || tx.type !== 'EXPENSE')) return false;
        if (auditTypeFilter === 'REFUND' && (!tx.refundDetails || tx.refundDetails.totalRefunded <= 0)) return false;
        if (auditTypeFilter === 'CASHBACK' && (!tx.cashbackDetails?.enabled || tx.cashbackDetails.amount <= 0)) return false;
      }

      // Query search
      if (auditSearchQuery.trim()) {
        const q = auditSearchQuery.toLowerCase();
        const merchant = (tx.merchant || '').toLowerCase();
        const desc = (tx.description || '').toLowerCase();
        const notes = (tx.notes || '').toLowerCase();
        const cat = (tx.categoryName || '').toLowerCase();
        const sub = (tx.subcategoryName || '').toLowerCase();
        const source = (tx.paymentSourceName || '').toLowerCase();
        const dest = (tx.destinationName || '').toLowerCase();
        const matchParticipant = tx.splitDetails?.participants?.some((p) => p.personName.toLowerCase().includes(q));

        if (!merchant.includes(q) &&
          !desc.includes(q) &&
          !notes.includes(q) &&
          !cat.includes(q) &&
          !sub.includes(q) &&
          !source.includes(q) &&
          !dest.includes(q) &&
          !matchParticipant
        ) {
          return false;
        }
      }

      return true;
    });
  }, [periodTransactions, auditTypeFilter, auditSearchQuery]);

  // CSV Export for Audit Trail
  const handleExportCsv = () => {
    if (filteredAuditTransactions.length === 0) return;

    const headers = [
      'Transaction ID',
      'Date',
      'Type',
      'Category',
      'Subcategory',
      'Merchant / Description',
      'Amount (User Share)',
      'Total Bill (Split)',
      'Payment Source',
      'Destination Account',
      'Smart Split',
      'Cashback Amount',
      'Refunded Amount',
      'Notes',
    ];

    const rows = filteredAuditTransactions.map((tx) => [
      `"${tx.id}"`,
      `"${tx.date}"`,
      `"${tx.type}"`,
      `"${tx.categoryName || ''}"`,
      `"${tx.subcategoryName || ''}"`,
      `"${(tx.merchant || tx.description || '').replace(/"/g, '""')}"`,
      tx.amount,
      tx.totalAmount || tx.amount,
      `"${tx.paymentSourceName || tx.paymentSourceType}"`,
      `"${tx.destinationName || ''}"`,
      tx.isSplit ? 'Yes' : 'No',
      tx.cashbackDetails?.amount || 0,
      tx.refundDetails?.totalRefunded || 0,
      `"${(tx.notes || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Afinity_Cashflow_Audit_${startDate}_to_${endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const renderSourceIcon = (sourceType: string) => {
    switch (sourceType) {
      case 'bank':
        return <Building2 className="w-3.5 h-3.5 text-[var(--color-info)]" />;
      case 'cash':
        return <Banknote className="w-3.5 h-3.5 text-[var(--color-positive)]" />;
      case 'wallet':
        return <Wallet className="w-3.5 h-3.5 text-[var(--color-warning)]" />;
      case 'credit_card':
        return <CreditCardIcon className="w-3.5 h-3.5 text-[var(--color-negative)]" />;
      default:
        return <Building2 className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />;
    }
  };

  const categoryColors = [
    'var(--chart-1)',
    'var(--chart-2)',
    'var(--chart-3)',
    'var(--chart-4)',
    'var(--chart-5)',
    'var(--chart-6)',
  ];

  const surfaceCardClass =
    'rounded-[var(--radius-card-lg)] bg-[var(--color-bg-card)] border border-[var(--color-border-card)] shadow-[var(--card-shadow)]';
  const nestedCardClass =
    'rounded-[var(--radius-card)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]';

  const formatSignedCashflow = (value: number): string => {
    if (value < 0) return `−${formatRupee(Math.abs(value))}`;
    if (value > 0) return `+${formatRupee(value)}`;
    return formatRupee(0);
  };

  return (
    <div className="space-y-5 sm:space-y-6 max-w-5xl mx-auto pb-28 sm:pb-12">
      {/* 1. COMPACT EDITORIAL HEADER & TIMEFRAME SELECTOR */}
      <section
        className="p-4 sm:p-6 rounded-[var(--radius-card-lg)] border border-[var(--color-border-card)] shadow-[var(--card-shadow)] space-y-4"
        style={{ background: 'var(--gradient-hero)' }}
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--color-accent-primary)]">
              <BarChart3 className="w-3.5 h-3.5 shrink-0" />
              <span>Cashflow Intelligence</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-text-primary)] font-heading tracking-tight leading-tight">
              Cashflow Analytics
            </h1>
            <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] max-w-xl">
              Personal income, net spending, budgets, and verifiable transaction history.
            </p>
          </div>

          {/* Period Mode Selector */}
          <div
            role="tablist"
            aria-label="Analytics period selector"
            className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1 p-1 rounded-[var(--radius-control)] bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] w-full md:w-auto"
          >
            {(
              [
                { id: 'current', elementId: 'analytics-period-current', label: 'Current' },
                { id: 'previous', elementId: 'analytics-period-previous', label: 'Previous' },
                { id: 'custom', elementId: 'analytics-period-custom', label: 'Custom' },
                { id: 'all', elementId: 'analytics-period-all', label: 'All Time' },
              ] as const
            ).map((tab) => {
              const active = periodMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  id={tab.elementId}
                  onClick={() => setPeriodMode(tab.id)}
                  className={cn(
                    'px-3 py-2 sm:py-1.5 min-h-[38px] sm:min-h-[34px] rounded-[calc(var(--radius-control)-2px)] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
                    active
                      ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] shadow-[var(--shadow-sm)]'
                      : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)]'
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Date Filter Controls & Range Summary */}
        <div className="pt-3 border-t border-[var(--color-divider)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[var(--color-text-secondary)]">
            <Calendar className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />
            <span className="font-semibold text-[var(--color-text-primary)]">{periodLabel}</span>
            <span aria-hidden="true" className="text-[var(--color-text-dim)]">•</span>
            <span className="text-[var(--color-text-muted)] af-tabular-num">
              {periodTransactions.length} transaction{periodTransactions.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap">
            {periodMode === 'custom' && (
              <div className="flex items-center gap-2 flex-wrap">
                <label className="flex items-center gap-1.5 bg-[var(--color-bg-input)] border border-[var(--color-border-default)] px-2.5 py-1.5 rounded-[var(--radius-control)]">
                  <span className="text-[11px] text-[var(--color-text-muted)]">From</span>
                  <input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="bg-transparent text-[var(--color-text-primary)] af-tabular-num text-xs focus:outline-none cursor-pointer"
                  />
                </label>
                <label className="flex items-center gap-1.5 bg-[var(--color-bg-input)] border border-[var(--color-border-default)] px-2.5 py-1.5 rounded-[var(--radius-control)]">
                  <span className="text-[11px] text-[var(--color-text-muted)]">To</span>
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="bg-transparent text-[var(--color-text-primary)] af-tabular-num text-xs focus:outline-none cursor-pointer"
                  />
                </label>
              </div>
            )}

            {periodMode !== 'all' && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="Previous month"
                  title="Shift 1 Month Backward"
                  className="w-10 h-10 sm:w-9 sm:h-9 rounded-[var(--radius-control)] bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="Next month"
                  title="Shift 1 Month Forward"
                  className="w-10 h-10 sm:w-9 sm:h-9 rounded-[var(--radius-control)] bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. CORE SUMMARY — ACTUAL vs UPCOMING */}
      <section className="space-y-4">
        {/* 2A. ACTUAL COMPLETED LEDGER (Asymmetric Luxury Hierarchy) */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2">
              <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-default)] text-[var(--color-accent-primary)] uppercase tracking-wider">
                Actual
              </span>
              <span className="text-xs font-semibold text-[var(--color-text-primary)] uppercase tracking-wide">
                Completed Cashflow Ledger
              </span>
            </div>
            <span className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
              {periodTransactions.length} recorded • Surplus ≠ bank balance
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            {/* Primary Focal Metric: Net Cashflow Surplus */}
            <div className={cn(surfaceCardClass, 'lg:col-span-5 p-5 flex flex-col justify-between gap-4')}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
                  Actual Net Cashflow
                </span>
                <div className="w-8 h-8 rounded-[var(--radius-control)] bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-subtle)] flex items-center justify-center text-[var(--color-accent-primary)]">
                  <Sparkles className="w-4 h-4" />
                </div>
              </div>
              <div className="space-y-1.5">
                <div
                  className={cn(
                    'text-3xl sm:text-4xl font-semibold font-heading tracking-tight af-tabular-num',
                    netCashflow < 0
                      ? 'text-[var(--color-negative)]'
                      : netCashflow > 0
                      ? 'text-[var(--color-positive)]'
                      : 'text-[var(--color-text-primary)]'
                  )}
                >
                  {formatSignedCashflow(netCashflow)}
                </div>
                <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                  Actual Income minus Personal Expenses for {periodLabel}. Distinct from total available bank balance.
                </p>
              </div>
            </div>

            {/* Supporting Actual Metrics */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className={cn(surfaceCardClass, 'p-4 sm:p-5 flex flex-col justify-between gap-3')}>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-wider text-[var(--color-positive)] uppercase">
                    Income
                  </span>
                  <div className="w-7 h-7 rounded-[var(--radius-control)] bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] flex items-center justify-center text-[var(--color-positive)]">
                    <ArrowDownLeft className="w-3.5 h-3.5" />
                  </div>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-semibold text-[var(--color-text-primary)] af-tabular-num tracking-tight">
                    {formatRupee(totalIncome)}
                  </div>
                  <p className="text-[11px] text-[var(--color-text-muted)] mt-1 flex items-center gap-1">
                    <Clock className="w-3 h-3 shrink-0" />
                    <span>Liquid earnings received</span>
                  </p>
                </div>
              </div>

              <div className={cn(surfaceCardClass, 'p-4 sm:p-5 flex flex-col justify-between gap-3')}>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-wider text-[var(--color-negative)] uppercase">
                    Expenses
                  </span>
                  <div className="w-7 h-7 rounded-[var(--radius-control)] bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] flex items-center justify-center text-[var(--color-negative)]">
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </div>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-semibold text-[var(--color-text-primary)] af-tabular-num tracking-tight">
                    {formatRupee(totalExpenses)}
                  </div>
                  <p className="text-[11px] text-[var(--color-text-muted)] mt-1 flex items-center gap-1">
                    <Users className="w-3 h-3 shrink-0" />
                    <span>Personal share only</span>
                  </p>
                </div>
              </div>

              <div className={cn(surfaceCardClass, 'p-4 sm:p-5 flex flex-col justify-between gap-3')}>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-wider text-[var(--color-info)] uppercase">
                    Investments
                  </span>
                  <div className="w-7 h-7 rounded-[var(--radius-control)] bg-[var(--color-info-soft)] border border-[var(--color-info-border)] flex items-center justify-center text-[var(--color-info)]">
                    <Coins className="w-3.5 h-3.5" />
                  </div>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-semibold text-[var(--color-text-primary)] af-tabular-num tracking-tight">
                    {formatRupee(totalInvestmentContributions)}
                  </div>
                  <p className="text-[11px] text-[var(--color-text-muted)] mt-1 af-tabular-num">
                    {investmentTransactionCount} contribution{investmentTransactionCount === 1 ? '' : 's'} • ₹0 expense
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 2B. UPCOMING / EXPECTED COMMITMENTS (Kept Strictly Separate) */}
        <div className="p-4 sm:p-5 rounded-[var(--radius-card-lg)] bg-[var(--color-bg-card-secondary)] border border-dashed border-[var(--color-border-strong)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-[var(--color-warning-soft)] border border-[var(--color-warning-border)] text-[var(--color-warning)] uppercase tracking-wider">
                Upcoming
              </span>
              <span className="text-xs font-semibold text-[var(--color-text-primary)] uppercase tracking-wide">
                Expected Scheduled Commitments
              </span>
            </div>
            <span className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
              Expected ≠ Actual • {expectedSummary.pendingCount} pending event{expectedSummary.pendingCount === 1 ? '' : 's'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className={cn(surfaceCardClass, 'p-4 flex flex-col justify-between gap-2')}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold tracking-wider text-[var(--color-positive)] uppercase">
                  Expected Income
                </span>
                <TrendingUp className="w-4 h-4 text-[var(--color-positive)]" />
              </div>
              <div>
                <div className="text-lg sm:text-xl font-semibold text-[var(--color-positive)] af-tabular-num">
                  +{formatRupee(expectedSummary.expectedIncome)}
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
                  Scheduled salary &amp; inflows
                </p>
              </div>
            </div>

            <div className={cn(surfaceCardClass, 'p-4 flex flex-col justify-between gap-2')}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold tracking-wider text-[var(--color-negative)] uppercase">
                  Expected Expenses
                </span>
                <TrendingDown className="w-4 h-4 text-[var(--color-negative)]" />
              </div>
              <div>
                <div className="text-lg sm:text-xl font-semibold text-[var(--color-negative)] af-tabular-num">
                  {formatRupee(expectedSummary.expectedExpenses)}
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
                  Scheduled bills &amp; commitments
                </p>
              </div>
            </div>

            <div className={cn(surfaceCardClass, 'p-4 flex flex-col justify-between gap-2')}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
                  Expected Net
                </span>
                <Coins className="w-4 h-4 text-[var(--color-accent-primary)]" />
              </div>
              <div>
                <div
                  className={cn(
                    'text-lg sm:text-xl font-semibold af-tabular-num',
                    expectedSummary.expectedNetCashflow < 0
                      ? 'text-[var(--color-negative)]'
                      : expectedSummary.expectedNetCashflow > 0
                      ? 'text-[var(--color-positive)]'
                      : 'text-[var(--color-text-primary)]'
                  )}
                >
                  {formatSignedCashflow(expectedSummary.expectedNetCashflow)}
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
                  Projected inflows minus outflows
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. NET SPENDING WATERFALL (Gross - Refunds - Cashback) */}
      <section className={cn(surfaceCardClass, 'p-4 sm:p-6 space-y-4')}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--color-divider)]">
          <div>
            <h2 className="text-sm font-semibold text-[var(--color-text-primary)] uppercase tracking-wider font-heading flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[var(--color-accent-primary)]" />
              <span>Net Spending Analysis</span>
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              Effective out-of-pocket cost after cashback earned and merchant refunds
            </p>
          </div>
          <span className="text-[11px] af-tabular-num text-[var(--color-accent-primary)] bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-subtle)] px-2.5 py-1 rounded-[var(--radius-control)] self-start sm:self-auto">
            Gross − Refunds − Cashback
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className={cn(nestedCardClass, 'p-3.5 space-y-1')}>
            <span className="text-[10.5px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">
              1. Gross Expenses
            </span>
            <div className="text-xl font-semibold af-tabular-num text-[var(--color-text-primary)]">
              {formatRupee(grossExpenses)}
            </div>
            <p className="text-[11px] text-[var(--color-text-muted)]">Personal share of purchases</p>
          </div>

          <div className="p-3.5 rounded-[var(--radius-card)] bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-semibold text-[var(--color-positive)] uppercase tracking-wider">
                2. Less: Refunds
              </span>
              <RotateCcw className="w-3.5 h-3.5 text-[var(--color-positive)]" />
            </div>
            <div className="text-xl font-semibold af-tabular-num text-[var(--color-positive)]">
              −{formatRupee(totalRefunds)}
            </div>
            <p className="text-[11px] text-[var(--color-text-secondary)]">Returned merchant funds</p>
          </div>

          <div className="p-3.5 rounded-[var(--radius-card)] bg-[var(--color-info-soft)] border border-[var(--color-info-border)] space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-semibold text-[var(--color-info)] uppercase tracking-wider">
                3. Less: Cashback
              </span>
              <Gift className="w-3.5 h-3.5 text-[var(--color-info)]" />
            </div>
            <div className="text-xl font-semibold af-tabular-num text-[var(--color-info)]">
              −{formatRupee(totalCashback)}
            </div>
            <p className="text-[11px] text-[var(--color-text-secondary)]">Direct cashback credits</p>
          </div>

          <div className="p-3.5 rounded-[var(--radius-card)] bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-strong)] space-y-1">
            <span className="text-[10.5px] font-semibold text-[var(--color-accent-primary)] uppercase tracking-wider">
              = Net Spending
            </span>
            <div className="text-xl font-semibold af-tabular-num text-[var(--color-text-primary)]">
              {formatRupee(netSpending)}
            </div>
            <p className="text-[11px] text-[var(--color-text-secondary)]">Real out-of-pocket outflow</p>
          </div>
        </div>

        <div className="p-3 rounded-[var(--radius-control)] bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-secondary)] flex items-start gap-2.5 leading-relaxed">
          <Info className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0 mt-0.5" />
          <span>
            Smart Split transactions strictly count your personal share rather than the total bill. Refunds and cashback remain linked to their originating purchases to avoid double-counting.
          </span>
        </div>
      </section>

      {/* 4 & 5. EXPENSE CATEGORY & SUBCATEGORY ANALYSIS */}
      <section className={cn(surfaceCardClass, 'p-4 sm:p-6 space-y-4')}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--color-divider)]">
          <div>
            <h2 className="text-sm font-semibold text-[var(--color-text-primary)] uppercase tracking-wider font-heading flex items-center gap-2">
              <PieChartIcon className="w-4 h-4 text-[var(--color-accent-primary)]" />
              <span>Expense Category &amp; Subcategory Analysis</span>
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              Select any category row to drill down into subcategory spending
            </p>
          </div>
          <span className="text-xs af-tabular-num text-[var(--color-text-muted)]">
            {categoryAnalysis.length} active categor{categoryAnalysis.length === 1 ? 'y' : 'ies'}
          </span>
        </div>

        {categoryAnalysis.length === 0 ? (
          <div className="p-8 text-center rounded-[var(--radius-card)] bg-[var(--color-bg-subtle)] border border-dashed border-[var(--color-border-default)]">
            <PieChartIcon className="w-8 h-8 text-[var(--color-text-dim)] mx-auto mb-2" />
            <div className="text-xs text-[var(--color-text-muted)] font-medium">
              No expense transactions recorded in this period.
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {categoryAnalysis.map((cat, idx) => {
              const isExpanded = expandedCategoryId === cat.categoryId;
              const color = categoryColors[idx % categoryColors.length];

              return (
                <div
                  key={cat.categoryId}
                  className={cn(nestedCardClass, 'overflow-hidden transition-colors hover:border-[var(--color-border-strong)]')}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedCategoryId(isExpanded ? null : cat.categoryId)}
                    aria-expanded={isExpanded}
                    className="w-full p-3.5 sm:p-4 flex items-center justify-between text-left cursor-pointer gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--color-text-primary)] flex flex-wrap items-center gap-x-2">
                          <span className="truncate">{cat.categoryName}</span>
                          <span className="text-[11px] text-[var(--color-text-muted)] af-tabular-num font-normal">
                            ({cat.count} tx{cat.count === 1 ? '' : 's'})
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                          {cat.percentage}% of total expenses · Avg {formatRupee(Math.round(cat.amount / Math.max(1, cat.count)))}/tx
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="text-right">
                        <div className="text-sm sm:text-base font-semibold af-tabular-num text-[var(--color-text-primary)]">
                          {formatRupee(cat.amount)}
                        </div>
                        <div className="text-[10.5px] text-[var(--color-text-muted)] af-tabular-num">
                          {cat.subcategories.length} subcategor{cat.subcategories.length === 1 ? 'y' : 'ies'}
                        </div>
                      </div>
                      <div className="w-8 h-8 rounded-[var(--radius-control)] bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] flex items-center justify-center">
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </div>
                    </div>
                  </button>

                  <div className="px-4 pb-3">
                    <div className="w-full h-1.5 rounded-full bg-[var(--color-bg-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${cat.percentage}%`, backgroundColor: color }}
                      />
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="px-3.5 sm:px-4 pb-4 pt-3 border-t border-[var(--color-divider)] bg-[var(--color-bg-subtle)] space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[10.5px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">
                          Subcategory Breakdown
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            openLedgerDrilldown({
                              type: 'EXPENSE',
                              category: cat.categoryName,
                              start: periodMode === 'all' ? undefined : startDate,
                              end: periodMode === 'all' ? undefined : endDate,
                            })
                          }
                          className="text-[11px] font-semibold text-[var(--color-accent-primary)] hover:underline cursor-pointer"
                        >
                          View in Ledger →
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {cat.subcategories.map((sub) => (
                          <button
                            type="button"
                            key={sub.subcategoryId}
                            onClick={() =>
                              openLedgerDrilldown({
                                type: 'EXPENSE',
                                category: cat.categoryName,
                                subcategory: sub.subcategoryName,
                                start: periodMode === 'all' ? undefined : startDate,
                                end: periodMode === 'all' ? undefined : endDate,
                              })
                            }
                            className="p-3 rounded-[var(--radius-control)] bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] hover:border-[var(--color-accent-primary)] flex items-center justify-between gap-2 text-xs text-left cursor-pointer transition-colors"
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="font-semibold text-[var(--color-text-primary)] truncate">
                                {sub.subcategoryName}
                              </div>
                              <div className="text-[10.5px] af-tabular-num text-[var(--color-text-muted)]">
                                {sub.percentageOfCategory}% of {cat.categoryName} • {sub.percentageOfTotal}% total
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-semibold af-tabular-num text-[var(--color-negative)]">
                                {formatRupee(sub.amount)}
                              </div>
                              <div className="text-[10px] text-[var(--color-text-muted)] af-tabular-num">
                                {sub.count} tx{sub.count === 1 ? '' : 's'}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 5B. BUDGET VS ACTUAL PERFORMANCE */}
      <section className={cn(surfaceCardClass, 'p-4 sm:p-6 space-y-4')}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--color-divider)]">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-semibold text-[var(--color-text-primary)] uppercase tracking-wider font-heading flex items-center gap-2">
                <PieChartIcon className="w-4 h-4 text-[var(--color-warning)]" />
                <span>Budget vs. Actual Performance</span>
              </h2>
              <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-[var(--color-warning-soft)] text-[var(--color-warning)] border border-[var(--color-warning-border)]">
                Read-Only
              </span>
            </div>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              Category spending limits compared against recorded outflows for {periodLabel}.
            </p>
          </div>
          <span className="text-xs af-tabular-num text-[var(--color-text-muted)]">
            {budgetVsActualResults.length} active budget{budgetVsActualResults.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className={cn(nestedCardClass, 'p-3.5')}>
            <span className="text-[10.5px] text-[var(--color-text-muted)] uppercase tracking-wider font-semibold">
              Total Budget
            </span>
            <div className="text-lg font-semibold af-tabular-num text-[var(--color-text-primary)] mt-1">
              {formatRupee(budgetAggregate.totalBudget)}
            </div>
          </div>

          <div className={cn(nestedCardClass, 'p-3.5')}>
            <span className="text-[10.5px] text-[var(--color-text-muted)] uppercase tracking-wider font-semibold">
              Actual Outflow
            </span>
            <div className="text-lg font-semibold af-tabular-num text-[var(--color-negative)] mt-1">
              {formatRupee(budgetAggregate.totalActual)}
            </div>
          </div>

          <div className={cn(nestedCardClass, 'p-3.5')}>
            <span className="text-[10.5px] text-[var(--color-text-muted)] uppercase tracking-wider font-semibold">
              Remaining / Over
            </span>
            <div
              className={cn(
                'text-lg font-semibold af-tabular-num mt-1',
                budgetAggregate.totalRemaining >= 0
                  ? 'text-[var(--color-positive)]'
                  : 'text-[var(--color-negative)]'
              )}
            >
              {budgetAggregate.totalRemaining >= 0
                ? formatRupee(budgetAggregate.totalRemaining)
                : `−${formatRupee(Math.abs(budgetAggregate.totalRemaining))}`}
            </div>
          </div>

          <div className={cn(nestedCardClass, 'p-3.5')}>
            <span className="text-[10.5px] text-[var(--color-text-muted)] uppercase tracking-wider font-semibold">
              Utilization
            </span>
            <div
              className={cn(
                'text-lg font-semibold af-tabular-num mt-1',
                budgetAggregate.overallUtilization >= 100
                  ? 'text-[var(--color-negative)]'
                  : budgetAggregate.overallUtilization >= 80
                  ? 'text-[var(--color-warning)]'
                  : 'text-[var(--color-positive)]'
              )}
            >
              {budgetAggregate.overallUtilization}%
            </div>
          </div>
        </div>

        {budgetAlerts.length > 0 && (
          <div className="space-y-2">
            {budgetAlerts.map((alt) => (
              <div
                key={alt.id}
                className={cn(
                  'p-3 rounded-[var(--radius-card)] border flex flex-wrap items-center justify-between gap-2.5 text-xs',
                  alt.type === 'EXCEEDED'
                    ? 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)] text-[var(--color-text-primary)]'
                    : 'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)] text-[var(--color-text-primary)]'
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={cn(
                      'w-8 h-8 rounded-[var(--radius-control)] flex items-center justify-center shrink-0 bg-[var(--color-bg-card)] border',
                      alt.type === 'EXCEEDED'
                        ? 'text-[var(--color-negative)] border-[var(--color-negative-border)]'
                        : 'text-[var(--color-warning)] border-[var(--color-warning-border)]'
                    )}
                  >
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--color-text-primary)]">{alt.message}</div>
                    <div className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
                      Triggered by recorded Cashflow expenses.
                    </div>
                  </div>
                </div>
                <span
                  className={cn(
                    'px-2 py-0.5 rounded text-[10.5px] font-semibold uppercase tracking-wide shrink-0 border',
                    alt.type === 'EXCEEDED'
                      ? 'bg-[var(--color-bg-card)] text-[var(--color-negative)] border-[var(--color-negative-border)]'
                      : 'bg-[var(--color-bg-card)] text-[var(--color-warning)] border-[var(--color-warning-border)]'
                  )}
                >
                  {alt.type === 'EXCEEDED' ? 'Over Budget' : 'Near Limit'}
                </span>
              </div>
            ))}
          </div>
        )}

        {budgetVsActualResults.length === 0 ? (
          <div className="p-8 text-center rounded-[var(--radius-card)] bg-[var(--color-bg-subtle)] border border-dashed border-[var(--color-border-default)]">
            <PieChartIcon className="w-8 h-8 text-[var(--color-text-dim)] mx-auto mb-2" />
            <div className="text-xs text-[var(--color-text-muted)] font-medium">
              No budgets configured for this period.
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {budgetVsActualResults.map((res) => {
              const catDef = transactionCategories.find((c) => c.id === res.categoryId);
              const IconComp = getCategoryIconComponent(catDef?.icon);
              const isExpanded = Boolean(expandedBudgetCategoryIds[res.budgetId]);

              return (
                <div
                  key={res.budgetId}
                  className={cn(
                    'rounded-[var(--radius-card)] border p-3.5 sm:p-4 transition-colors space-y-3',
                    res.isOverBudget
                      ? 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)]'
                      : res.isNearLimit
                      ? 'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)]'
                      : 'bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)]'
                  )}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-9 h-9 rounded-[var(--radius-control)] flex items-center justify-center shrink-0 bg-[var(--color-bg-card)] border border-[var(--color-border-default)]"
                        style={{ color: catDef?.color || 'var(--color-accent-primary)' }}
                      >
                        <IconComp className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-[var(--color-text-primary)] truncate">
                            {res.categoryName}
                          </span>
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border bg-[var(--color-bg-card)]',
                              res.isOverBudget
                                ? 'text-[var(--color-negative)] border-[var(--color-negative-border)]'
                                : res.isNearLimit
                                ? 'text-[var(--color-warning)] border-[var(--color-warning-border)]'
                                : 'text-[var(--color-positive)] border-[var(--color-positive-border)]'
                            )}
                          >
                            {res.status.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--color-text-secondary)] af-tabular-num mt-0.5 flex items-center gap-x-2 flex-wrap">
                          <span>Budget: {formatRupee(res.limitAmount)}</span>
                          <span aria-hidden="true">•</span>
                          <span>
                            {res.remainingAmount >= 0 ? (
                              <span className="text-[var(--color-positive)] font-medium">
                                {formatRupee(res.remainingAmount)} remaining
                              </span>
                            ) : (
                              <span className="text-[var(--color-negative)] font-semibold">
                                {formatRupee(Math.abs(res.remainingAmount))} over limit
                              </span>
                            )}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="text-left sm:text-right">
                        <div
                          className={cn(
                            'text-sm sm:text-base font-semibold af-tabular-num',
                            res.isOverBudget ? 'text-[var(--color-negative)]' : 'text-[var(--color-text-primary)]'
                          )}
                        >
                          {formatRupee(res.netActual)}
                        </div>
                        <div className="text-[10.5px] text-[var(--color-text-muted)] af-tabular-num">
                          {res.utilizationPercentage}% utilization
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedBudgetCategoryIds((prev) => ({
                            ...prev,
                            [res.budgetId]: !prev[res.budgetId],
                          }))
                        }
                        aria-expanded={isExpanded}
                        aria-label={`Toggle ${res.categoryName} budget breakdown`}
                        className="w-9 h-9 rounded-[var(--radius-control)] bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] flex items-center justify-center cursor-pointer transition-colors"
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-[var(--color-bg-card)] overflow-hidden">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-300',
                        res.isOverBudget
                          ? 'bg-[var(--color-negative)]'
                          : res.isNearLimit
                          ? 'bg-[var(--color-warning)]'
                          : 'bg-[var(--color-positive)]'
                      )}
                      style={{ width: `${Math.min(100, Math.max(2, res.utilizationPercentage))}%` }}
                    />
                  </div>

                  {isExpanded && (
                    <div className="pt-3 border-t border-[var(--color-divider)] space-y-3">
                      {res.subcategories && res.subcategories.length > 0 && (
                        <div className="space-y-1.5">
                          <span className="text-[10.5px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider flex items-center gap-1.5">
                            <Layers className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                            <span>Subcategory Spending Breakdown</span>
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs af-tabular-num">
                            {res.subcategories.map((sub) => (
                              <div
                                key={sub.subcategoryId}
                                className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-2"
                              >
                                <span className="text-[var(--color-text-secondary)] font-medium truncate">
                                  {sub.subcategoryName}
                                </span>
                                <div className="text-right shrink-0">
                                  <span className="text-[var(--color-text-primary)] font-semibold">
                                    {formatRupee(sub.actualAmount)}
                                  </span>
                                  {sub.limitAmount !== undefined && sub.limitAmount > 0 && (
                                    <div className="text-[10px] text-[var(--color-text-muted)]">
                                      / {formatRupee(sub.limitAmount)} ({sub.utilizationPercentage}%)
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <span className="text-[10.5px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider flex items-center gap-1.5">
                          <CreditCardIcon className="w-3.5 h-3.5 text-[var(--color-info)]" />
                          <span>Outflow Channels (Informational)</span>
                        </span>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs af-tabular-num">
                          {[
                            { label: 'Credit Cards', val: res.paymentSourceBreakdown.creditCard },
                            { label: 'Bank Accounts', val: res.paymentSourceBreakdown.bank },
                            { label: 'Cash Vaults', val: res.paymentSourceBreakdown.cash },
                            { label: 'Wallets', val: res.paymentSourceBreakdown.wallet },
                          ].map((ch) => (
                            <div
                              key={ch.label}
                              className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)]"
                            >
                              <span className="text-[10.5px] text-[var(--color-text-muted)]">{ch.label}</span>
                              <div className="text-[var(--color-text-primary)] font-semibold mt-0.5">
                                {formatRupee(ch.val)}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {res.upcomingScheduled > 0 && (
                        <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-card)] border border-[var(--color-warning-border)] text-xs af-tabular-num flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <CalendarClock className="w-4 h-4 text-[var(--color-warning)] shrink-0" />
                            <span className="text-[var(--color-text-secondary)]">
                              Upcoming Scheduled:{' '}
                              <strong className="text-[var(--color-warning)]">
                                {formatRupee(res.upcomingScheduled)}
                              </strong>
                            </span>
                          </div>
                          <span className="text-[var(--color-text-muted)] text-[11px]">
                            Projected Total:{' '}
                            <strong className="text-[var(--color-text-primary)]">
                              {formatRupee(res.projectedSpending)}
                            </strong>
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 6. MONTHLY TREND CHART */}
      <section className={cn(surfaceCardClass, 'p-4 sm:p-6 space-y-4')}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--color-divider)]">
          <div>
            <h2 className="text-sm font-semibold text-[var(--color-text-primary)] uppercase tracking-wider font-heading flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[var(--color-accent-primary)]" />
              <span>Historical Monthly Trend</span>
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              Actual recorded income versus expenses across periods
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="flex items-center gap-1.5 text-[var(--color-text-secondary)]">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-positive)]" />
              <span>Income</span>
            </span>
            <span className="flex items-center gap-1.5 text-[var(--color-text-secondary)]">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-negative)]" />
              <span>Expenses</span>
            </span>
          </div>
        </div>

        {monthlyTrends.length === 0 ? (
          <div className="p-8 text-center rounded-[var(--radius-card)] bg-[var(--color-bg-subtle)] border border-dashed border-[var(--color-border-default)]">
            <div className="text-xs text-[var(--color-text-muted)]">
              No historical transactions available to chart.
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyTrends} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    stroke="var(--chart-axis)"
                    tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--chart-grid)' }}
                  />
                  <YAxis
                    stroke="var(--chart-axis)"
                    tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => formatRupee(v, { compact: true })}
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--color-bg-hover)' }}
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const data = payload[0].payload as MonthlyTrendItem;
                      return (
                        <div
                          className="p-3 rounded-[var(--radius-control)] border shadow-[var(--card-shadow-elevated)] text-xs af-tabular-num space-y-1"
                          style={{
                            backgroundColor: 'var(--chart-tooltip-bg)',
                            borderColor: 'var(--chart-tooltip-border)',
                            color: 'var(--chart-tooltip-text)',
                          }}
                        >
                          <div className="font-semibold">{data.label}</div>
                          <div className="text-[var(--color-positive)]">Income: +{formatRupee(data.income)}</div>
                          <div className="text-[var(--color-negative)]">Expenses: −{formatRupee(data.expenses)}</div>
                          <div className={data.net >= 0 ? 'text-[var(--color-accent-primary)] font-semibold' : 'text-[var(--color-warning)] font-semibold'}>
                            Net Surplus: {data.net >= 0 ? '+' : '−'}{formatRupee(Math.abs(data.net))}
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="income" fill="var(--color-positive)" radius={[4, 4, 0, 0]} name="Income" />
                  <Bar dataKey="expenses" fill="var(--color-negative)" radius={[4, 4, 0, 0]} name="Expenses" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {monthlyTrends.map((m) => {
                const [yrStr, moStr] = m.monthKey.split('-');
                const yr = Number(yrStr);
                const mo = Number(moStr);
                const lastDay = yr && mo ? new Date(yr, mo, 0).getDate() : 31;
                const mStart = `${m.monthKey}-01`;
                const mEnd = `${m.monthKey}-${String(lastDay).padStart(2, '0')}`;
                return (
                  <button
                    type="button"
                    key={m.monthKey}
                    onClick={() => openLedgerDrilldown({ start: mStart, end: mEnd })}
                    title={`Open ${m.label} transactions in Ledger`}
                    className={cn(nestedCardClass, 'p-3 space-y-1 text-xs af-tabular-num text-left hover:border-[var(--color-accent-primary)] cursor-pointer transition-colors')}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-[var(--color-text-primary)]">{m.label}</span>
                      <span className="text-[10px] text-[var(--color-text-dim)]">{m.txCount} tx</span>
                    </div>
                    <div className="text-[var(--color-positive)] text-[11px]">+{formatRupee(m.income)}</div>
                    <div className="text-[var(--color-negative)] text-[11px]">−{formatRupee(m.expenses)}</div>
                    <div
                      className={cn(
                        'text-[11px] font-semibold pt-1 border-t border-[var(--color-divider)]',
                        m.net >= 0 ? 'text-[var(--color-accent-primary)]' : 'text-[var(--color-warning)]'
                      )}
                    >
                      Net: {m.net >= 0 ? '+' : '−'}{formatRupee(Math.abs(m.net))}
                    </div>
                    {m.expenseDelta !== null && (
                      <div className="text-[10px] text-[var(--color-text-muted)]">
                        Spend vs prev: {m.expenseDelta >= 0 ? '+' : '−'}{formatRupee(Math.abs(m.expenseDelta))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 7. DAILY SPENDING TREND */}
      <section className={cn(surfaceCardClass, 'p-4 sm:p-6 space-y-4')}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--color-divider)]">
          <div>
            <h2 className="text-sm font-semibold text-[var(--color-text-primary)] uppercase tracking-wider font-heading flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[var(--color-accent-primary)]" />
              <span>Daily Spending Trend</span>
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              Daily expense totals based on recorded transaction dates
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs af-tabular-num">
            {peakSpendingDay && (
              <div>
                <span className="text-[var(--color-text-muted)]">Peak: </span>
                <span className="text-[var(--color-negative)] font-semibold">
                  {peakSpendingDay.displayDate} ({formatRupee(peakSpendingDay.expenses)})
                </span>
              </div>
            )}
            {lowestSpendingDay && (
              <div>
                <span className="text-[var(--color-text-muted)]">Lowest: </span>
                <span className="text-[var(--color-positive)] font-semibold">
                  {lowestSpendingDay.displayDate} ({formatRupee(lowestSpendingDay.expenses)})
                </span>
              </div>
            )}
            <div>
              <span className="text-[var(--color-text-muted)]">Avg / Active Day: </span>
              <span className="text-[var(--color-accent-primary)] font-semibold">
                {formatRupee(dailyAverageExpense)}
              </span>
              <span className="text-[10.5px] text-[var(--color-text-dim)] ml-1">
                ({dailySpendingTrend.length} spend day{dailySpendingTrend.length === 1 ? '' : 's'})
              </span>
            </div>
          </div>
        </div>

        {dailySpendingTrend.length === 0 ? (
          <div className="p-8 text-center rounded-[var(--radius-card)] bg-[var(--color-bg-subtle)] border border-dashed border-[var(--color-border-default)]">
            <div className="text-xs text-[var(--color-text-muted)] font-medium">
              No daily expense records in this timeframe.
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="h-48 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailySpendingTrend} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="displayDate"
                    stroke="var(--chart-axis)"
                    tick={{ fill: 'var(--chart-axis)', fontSize: 10 }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--chart-grid)' }}
                  />
                  <YAxis
                    stroke="var(--chart-axis)"
                    tick={{ fill: 'var(--chart-axis)', fontSize: 10 }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => formatRupee(v, { compact: true })}
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--color-bg-hover)' }}
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const data = payload[0].payload as DailySpendingItem;
                      return (
                        <div
                          className="p-2.5 rounded-[var(--radius-control)] border shadow-[var(--card-shadow-elevated)] text-xs af-tabular-num space-y-1"
                          style={{
                            backgroundColor: 'var(--chart-tooltip-bg)',
                            borderColor: 'var(--chart-tooltip-border)',
                            color: 'var(--chart-tooltip-text)',
                          }}
                        >
                          <div className="font-semibold">{data.date}</div>
                          <div className="text-[var(--color-negative)]">Expenses: {formatRupee(data.expenses)}</div>
                          {data.refunds > 0 && (
                            <div className="text-[var(--color-positive)]">Refunds: {formatRupee(data.refunds)}</div>
                          )}
                          {data.cashback > 0 && (
                            <div className="text-[var(--color-info)]">Cashback: {formatRupee(data.cashback)}</div>
                          )}
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="expenses" fill="var(--color-negative)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 max-h-48 overflow-y-auto pr-1">
              {dailySpendingTrend.map((d) => (
                <button
                  type="button"
                  key={d.date}
                  onClick={() => openLedgerDrilldown({ start: d.date, end: d.date })}
                  title={`Open transactions on ${d.date}`}
                  className={cn(nestedCardClass, 'p-2.5 text-xs af-tabular-num space-y-0.5 text-left hover:border-[var(--color-accent-primary)] cursor-pointer transition-colors')}
                >
                  <div className="text-[10.5px] text-[var(--color-text-muted)]">{d.displayDate}</div>
                  <div className="font-semibold text-[var(--color-text-primary)]">{formatRupee(d.expenses)}</div>
                  {d.refunds > 0 && (
                    <div className="text-[10px] text-[var(--color-positive)]">−{formatRupee(d.refunds)} ref</div>
                  )}
                  {d.cashback > 0 && (
                    <div className="text-[10px] text-[var(--color-info)]">−{formatRupee(d.cashback)} cb</div>
                  )}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-[var(--color-text-dim)]">
                Days with no recorded expenses are omitted rather than shown as ₹0 spending. Tap any date tile to view that day&apos;s entries in the Ledger.
              </p>
              {dailyIncomeExpenseSummary.length > 0 && (
                <button
                  type="button"
                  id="analytics-daily-table-toggle"
                  onClick={() => setShowDailySummaryTable((prev) => !prev)}
                  className="text-[11px] font-semibold text-[var(--color-accent-primary)] hover:underline cursor-pointer shrink-0"
                >
                  {showDailySummaryTable ? 'Hide Daily Table' : `View Daily Summary Table (${dailyIncomeExpenseSummary.length})`}
                </button>
              )}
            </div>
            {showDailySummaryTable && dailyIncomeExpenseSummary.length > 0 && (
              <div className="overflow-x-auto rounded-[var(--radius-control)] border border-[var(--color-border-subtle)]">
                <table className="w-full text-[11px] sm:text-xs af-tabular-num border-collapse">
                  <thead className="bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)] uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="text-left px-2.5 sm:px-3 py-2 font-semibold whitespace-nowrap">Date</th>
                      <th className="hidden sm:table-cell text-right px-2.5 sm:px-3 py-2 font-semibold whitespace-nowrap">Tx</th>
                      <th className="text-right px-2 sm:px-3 py-2 font-semibold whitespace-nowrap">Income</th>
                      <th className="text-right px-2 sm:px-3 py-2 font-semibold whitespace-nowrap">Expenses</th>
                      <th className="text-right px-2.5 sm:px-3 py-2 font-semibold whitespace-nowrap">Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-divider)]">
                    {dailyIncomeExpenseSummary.slice(0, 60).map((row) => {
                      const parts = row.date.split('-');
                      const shortDate =
                        parts.length === 3
                          ? `${Number(parts[2])} ${monthNames[Number(parts[1]) - 1]?.slice(0, 3)}`
                          : row.label;
                      return (
                        <tr
                          key={row.date}
                          onClick={() => openLedgerDrilldown({ start: row.date, end: row.date })}
                          className="hover:bg-[var(--color-bg-hover)] cursor-pointer transition-colors"
                        >
                          <td className="px-2.5 sm:px-3 py-2 font-medium text-[var(--color-text-primary)] whitespace-nowrap">
                            <span className="sm:hidden">{shortDate}</span>
                            <span className="hidden sm:inline">{row.label}</span>
                          </td>
                          <td className="hidden sm:table-cell px-2.5 sm:px-3 py-2 text-right text-[var(--color-text-muted)] whitespace-nowrap">{row.count}</td>
                          <td className="px-2 sm:px-3 py-2 text-right text-[var(--color-positive)] whitespace-nowrap">
                            {row.income > 0 ? `+${formatRupee(row.income)}` : '—'}
                          </td>
                          <td className="px-2 sm:px-3 py-2 text-right text-[var(--color-negative)] whitespace-nowrap">
                            {row.expenses > 0 ? `−${formatRupee(row.expenses)}` : '—'}
                          </td>
                          <td className={cn('px-2.5 sm:px-3 py-2 text-right font-semibold whitespace-nowrap', row.net >= 0 ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]')}>
                            {formatSignedCashflow(row.net)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 8. PAYMENT SOURCE ANALYSIS */}
      <section className={cn(surfaceCardClass, 'p-4 sm:p-6 space-y-4')}>
        <div className="pb-3 border-b border-[var(--color-divider)]">
          <h2 className="text-sm font-semibold text-[var(--color-text-primary)] uppercase tracking-wider font-heading flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[var(--color-accent-primary)]" />
            <span>Payment Source Analysis</span>
          </h2>
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
            Recorded cashflow by funding source (Credit Card bill settlements excluded from expense count; historical cashflow does not represent live bank balance).
          </p>
        </div>

        {paymentSourceAnalysis.length === 0 ? (
          <div className="p-8 text-center rounded-[var(--radius-card)] bg-[var(--color-bg-subtle)] border border-dashed border-[var(--color-border-default)]">
            <div className="text-xs text-[var(--color-text-muted)] font-medium">
              No expenses recorded to analyze payment sources.
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {paymentSourceAnalysis.map((src) => (
              <div key={src.sourceType} className={cn(nestedCardClass, 'p-4 space-y-3')}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {renderSourceIcon(src.sourceType)}
                    <span className="font-semibold text-[var(--color-text-primary)] text-sm truncate">
                      {src.label}
                    </span>
                  </div>
                  <span className="text-xs af-tabular-num font-semibold text-[var(--color-accent-primary)] shrink-0">
                    {src.percentage}%
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <div className="text-xl font-semibold af-tabular-num text-[var(--color-text-primary)]">
                    {formatRupee(src.amount)}
                  </div>
                  <div className="text-[11px] text-[var(--color-text-muted)] af-tabular-num shrink-0">
                    {src.count} expense{src.count === 1 ? '' : 's'}
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[var(--color-divider)] space-y-1.5">
                  {src.entities.map((e, idx) => (
                    <button
                      type="button"
                      key={idx}
                      onClick={() =>
                        openLedgerDrilldown({
                          type: 'EXPENSE',
                          account: e.name,
                          start: periodMode === 'all' ? undefined : startDate,
                          end: periodMode === 'all' ? undefined : endDate,
                        })
                      }
                      className="w-full flex items-center justify-between gap-2 text-xs af-tabular-num hover:text-[var(--color-accent-primary)] cursor-pointer text-left transition-colors"
                    >
                      <span className="text-[var(--color-text-secondary)] hover:text-[var(--color-accent-primary)] truncate flex items-center gap-1.5 min-w-0">
                        <span className="truncate">{e.name}</span>
                        <span className="text-[9.5px] uppercase tracking-wider text-[var(--color-text-dim)] shrink-0">
                          {e.origin === 'linked' ? 'Linked' : e.origin === 'mapped' ? 'Mapped' : 'External'}
                        </span>
                      </span>
                      <span className="text-[var(--color-text-primary)] font-medium shrink-0">
                        {formatRupee(e.amount)} →
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 9. TRANSACTION TYPE ACTIVITY BREAKDOWN */}
      <section className={cn(surfaceCardClass, 'p-4 sm:p-6 space-y-4')}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--color-divider)]">
          <div>
            <h2 className="text-sm font-semibold text-[var(--color-text-primary)] uppercase tracking-wider font-heading flex items-center gap-2">
              <Layers className="w-4 h-4 text-[var(--color-accent-primary)]" />
              <span>Activity &amp; Transaction Type Summary</span>
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              Read-only ledger activity breakdown (not summed together into Net Income)
            </p>
          </div>
          <span className="text-[10.5px] uppercase tracking-wider px-2.5 py-0.5 rounded bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border border-[var(--color-border-subtle)] self-start sm:self-auto">
            Audit Layer
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            {
              label: 'Expenses',
              value: formatRupee(activitySummary.expenses.amount),
              meta: `${activitySummary.expenses.count} transactions`,
              tone: 'text-[var(--color-negative)]',
              box: 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)]',
            },
            {
              label: 'Income',
              value: formatRupee(activitySummary.income.amount),
              meta: `${activitySummary.income.count} transactions`,
              tone: 'text-[var(--color-positive)]',
              box: 'bg-[var(--color-positive-soft)] border-[var(--color-positive-border)]',
            },
            {
              label: 'Internal Transfers',
              value: formatRupee(activitySummary.transfers.amount),
              meta: `${activitySummary.transfers.count} movements`,
              tone: 'text-[var(--color-info)]',
              box: 'bg-[var(--color-info-soft)] border-[var(--color-info-border)]',
            },
            {
              label: 'Card Payments',
              value: formatRupee(activitySummary.cardPayments.amount),
              meta: `${activitySummary.cardPayments.count} settlements`,
              tone: 'text-[var(--color-accent-primary)]',
              box: 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-default)]',
            },
            {
              label: 'Cashback Earned',
              value: formatRupee(activitySummary.cashback.amount),
              meta: `${activitySummary.cashback.count} rewards`,
              tone: 'text-[var(--color-info)]',
              box: 'bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)]',
            },
            {
              label: 'Refunds Received',
              value: formatRupee(activitySummary.refunds.amount),
              meta: `${activitySummary.refunds.count} refunds`,
              tone: 'text-[var(--color-positive)]',
              box: 'bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)]',
            },
            {
              label: 'Smart Split Bills',
              value: formatRupee(activitySummary.smartSplit.totalBill),
              meta: `You: ${formatRupee(activitySummary.smartSplit.userShare)}`,
              tone: 'text-[var(--color-warning)]',
              box: 'bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)]',
            },
            {
              label: 'Settlements',
              value: formatRupee(activitySummary.settlements.amount),
              meta: `${activitySummary.settlements.count} payouts`,
              tone: 'text-[var(--color-positive)]',
              box: 'bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)]',
            },
          ].map((item) => (
            <div key={item.label} className={cn('p-3.5 rounded-[var(--radius-card)] border space-y-1', item.box)}>
              <span className={cn('text-[10.5px] font-semibold uppercase tracking-wider', item.tone)}>
                {item.label}
              </span>
              <div className="text-base sm:text-lg font-semibold af-tabular-num text-[var(--color-text-primary)]">
                {item.value}
              </div>
              <div className="text-[11px] af-tabular-num text-[var(--color-text-muted)]">
                {item.meta}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 10. COMPLETE TRANSACTION AUDIT TRAIL */}
      <section className={cn(surfaceCardClass, 'p-4 sm:p-6 space-y-4')}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[var(--color-divider)]">
          <div>
            <h2 className="text-sm font-semibold text-[var(--color-text-primary)] uppercase tracking-wider font-heading flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[var(--color-accent-primary)]" />
              <span>Complete Transaction Audit Trail</span>
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              Chronological records with full before &amp; after balance trace
            </p>
          </div>

          <button
            type="button"
            id="audit-trail-export-csv"
            onClick={handleExportCsv}
            disabled={filteredAuditTransactions.length === 0}
            className="py-2 px-3.5 min-h-[40px] rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-semibold text-xs flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed self-start md:self-auto"
          >
            <Download className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
            <span>Export Audit CSV</span>
          </button>
        </div>

        {/* Filter and Search Bar */}
        <div className="flex flex-col gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--color-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              id="audit-search-input"
              value={auditSearchQuery}
              onChange={(e) => setAuditSearchQuery(e.target.value)}
              placeholder="Search merchant, note, person, or account..."
              className="w-full pl-9 pr-4 py-2.5 min-h-[42px] rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-border-focus)]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {['ALL', 'EXPENSE', 'INCOME', 'TRANSFER', 'CARD_PAYMENT', 'INVESTMENT', 'SPLIT', 'REFUND', 'CASHBACK'].map((typeKey) => {
              const active = auditTypeFilter === typeKey;
              return (
                <button
                  key={typeKey}
                  type="button"
                  onClick={() => setAuditTypeFilter(typeKey)}
                  className={cn(
                    'px-3 py-1.5 min-h-[34px] rounded-[var(--radius-control)] text-[11px] font-semibold transition-colors shrink-0 cursor-pointer border',
                    active
                      ? 'bg-[var(--color-accent-primary)] border-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                      : 'bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)]'
                  )}
                >
                  {typeKey.replace('_', ' ')}
                </button>
              );
            })}
          </div>
        </div>

        {/* Audit Log List */}
        {filteredAuditTransactions.length === 0 ? (
          <div className="p-8 text-center rounded-[var(--radius-card)] bg-[var(--color-bg-subtle)] border border-dashed border-[var(--color-border-default)]">
            <div className="text-xs text-[var(--color-text-muted)] font-medium">
              No transactions match the selected audit filter or search query.
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
          <div className="space-y-2">
            {filteredAuditTransactions.slice(0, auditVisibleLimit).map((tx, idx, slice) => {
              const showDateHeader = idx === 0 || slice[idx - 1].date !== tx.date;
              return (
              <React.Fragment key={tx.id}>
              {showDateHeader && (
                <div className="pt-2 first:pt-0 pb-0.5 text-[11px] font-semibold text-[var(--color-text-secondary)] flex items-center justify-between border-b border-[var(--color-divider)]">
                  <span>{formatDayHeading(tx.date).title}</span>
                  <span className="text-[10px] font-normal text-[var(--color-text-dim)]">{formatDayHeading(tx.date).weekday}</span>
                </div>
              )}
              <div
                className={cn(
                  nestedCardClass,
                  'p-3 sm:p-3.5 hover:border-[var(--color-border-strong)] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3'
                )}
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div
                    className={cn(
                      'w-9 h-9 rounded-[var(--radius-control)] border flex items-center justify-center shrink-0 mt-0.5 sm:mt-0',
                      tx.type === 'INCOME'
                        ? 'bg-[var(--color-positive-soft)] border-[var(--color-positive-border)] text-[var(--color-positive)]'
                        : tx.type === 'TRANSFER'
                        ? 'bg-[var(--color-info-soft)] border-[var(--color-info-border)] text-[var(--color-info)]'
                        : tx.type === 'CARD_PAYMENT'
                        ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-default)] text-[var(--color-accent-primary)]'
                        : tx.type === 'INVESTMENT'
                        ? 'bg-[var(--color-info-soft)] border-[var(--color-info-border)] text-[var(--color-info)]'
                        : 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)] text-[var(--color-negative)]'
                    )}
                  >
                    {tx.type === 'INCOME' ? (
                      <ArrowDownLeft className="w-4 h-4" />
                    ) : tx.type === 'TRANSFER' ? (
                      <ArrowLeftRight className="w-4 h-4" />
                    ) : tx.type === 'CARD_PAYMENT' ? (
                      <CreditCardIcon className="w-4 h-4" />
                    ) : tx.type === 'INVESTMENT' ? (
                      <Coins className="w-4 h-4" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </div>

                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] truncate max-w-[220px]">
                        {tx.merchant || tx.description || 'Financial Record'}
                      </span>
                      <span className="text-[10px] uppercase font-semibold tracking-wider px-1.5 py-0.5 rounded bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border border-[var(--color-border-subtle)]">
                        {tx.type === 'INVESTMENT' ? 'Investment' : tx.type.replace('_', ' ')}
                      </span>
                      {tx.categoryName && (
                        <span className="text-[11px] text-[var(--color-text-muted)]">
                          • {tx.categoryName}
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-[var(--color-text-muted)] af-tabular-num flex items-center gap-x-2 gap-y-0.5 flex-wrap">
                      <span>{tx.date}</span>
                      <span aria-hidden="true">•</span>
                      <span className="flex items-center gap-1">
                        {renderSourceIcon(tx.paymentSourceType)}
                        <span className="truncate max-w-[140px]">{tx.paymentSourceName}</span>
                      </span>
                      {tx.destinationName && (
                        <>
                          <span className="text-[var(--color-accent-primary)]">→</span>
                          <span className="text-[var(--color-text-secondary)] truncate max-w-[140px]">
                            {tx.destinationName}
                          </span>
                        </>
                      )}
                      {tx.isSplit && (
                        <span className="text-[var(--color-warning)] font-semibold">• Split Bill</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[var(--color-divider)]">
                  <div className="text-left sm:text-right">
                    <div
                      className={cn(
                        'text-sm font-semibold af-tabular-num',
                        tx.type === 'INCOME'
                          ? 'text-[var(--color-positive)]'
                          : tx.type === 'TRANSFER'
                          ? 'text-[var(--color-info)]'
                          : tx.type === 'CARD_PAYMENT'
                          ? 'text-[var(--color-accent-primary)]'
                          : tx.type === 'INVESTMENT'
                          ? 'text-[var(--color-info)]'
                          : 'text-[var(--color-negative)]'
                      )}
                    >
                      {tx.type === 'INCOME'
                        ? `+${formatRupee(tx.amount)}`
                        : tx.type === 'TRANSFER'
                        ? `↔ ${formatRupee(tx.amount)}`
                        : tx.type === 'CARD_PAYMENT' || tx.type === 'INVESTMENT'
                        ? formatRupee(tx.amount)
                        : `−${formatRupee(tx.amount)}`}
                    </div>
                    {tx.isSplit && tx.totalAmount && (
                      <div className="text-[10.5px] text-[var(--color-text-muted)] af-tabular-num">
                        ({formatRupee(tx.totalAmount)} bill)
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setInspectingTx(tx)}
                    className="py-2 px-3 min-h-[38px] rounded-[var(--radius-control)] bg-[var(--color-bg-card)] hover:bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
                    title="Inspect complete audit trail & balance changes"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                    <span>Inspect</span>
                  </button>
                </div>
              </div>
              </React.Fragment>
              );
            })}
          </div>
          {filteredAuditTransactions.length > AUDIT_PAGE_SIZE && (
            <div className="pt-3 border-t border-[var(--color-divider)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-text-muted)] af-tabular-num">
              <span>
                Showing <strong className="text-[var(--color-text-primary)]">{Math.min(auditVisibleLimit, filteredAuditTransactions.length).toLocaleString('en-IN')}</strong> of{' '}
                <strong className="text-[var(--color-text-primary)]">{filteredAuditTransactions.length.toLocaleString('en-IN')}</strong> records
              </span>
              {auditVisibleLimit < filteredAuditTransactions.length ? (
                <button
                  type="button"
                  id="audit-trail-load-more-btn"
                  onClick={() => setAuditVisibleLimit((prev) => prev + AUDIT_PAGE_SIZE)}
                  className="af-btn-secondary min-h-[36px] px-3 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Show {Math.min(AUDIT_PAGE_SIZE, filteredAuditTransactions.length - auditVisibleLimit)} more
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuditVisibleLimit(AUDIT_PAGE_SIZE)}
                  className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-[var(--color-accent-primary)] hover:underline cursor-pointer"
                >
                  Collapse to {AUDIT_PAGE_SIZE}
                </button>
              )}
            </div>
          )}
          </div>
        )}
      </section>

      {analyticsNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[var(--color-bg-elevated)] border border-[var(--color-border-strong)] text-xs font-semibold text-[var(--color-text-primary)] shadow-[var(--card-shadow-elevated)]"
        >
          {analyticsNotice}
        </div>
      )}

      {/* Transaction Audit Inspector Modal */}
      <TransactionAuditInspectorModal
        isOpen={Boolean(inspectingTx)}
        onClose={() => setInspectingTx(null)}
        transaction={inspectingTx}
        auditEvents={auditEvents}
        balanceHistory={balanceHistory}
        khatabookEntries={khatabookEntries}
        onCopyDetails={async (tx) => {
          const privacyMode = Boolean(getGlobalDisplayPreferences().privacyMode);
          const ok = await copyTextSafely(formatTransactionSummaryText(tx, { privacyMode }));
          setAnalyticsNotice(
            ok
              ? privacyMode
                ? 'Copied privacy-masked summary.'
                : 'Transaction details copied.'
              : 'Unable to copy to clipboard.'
          );
        }}
        onCopyAmount={async (tx) => {
          const privacyMode = Boolean(getGlobalDisplayPreferences().privacyMode);
          const ok = await copyTextSafely(formatTransactionAmountText(tx, { privacyMode }));
          setAnalyticsNotice(
            ok
              ? privacyMode
                ? 'Copied masked amount.'
                : 'Amount copied.'
              : 'Unable to copy amount.'
          );
        }}
        onFindSimilar={(tx) => {
          setInspectingTx(null);
          const q = (tx.merchant || tx.description || tx.subcategoryName || tx.categoryName || '').trim();
          openLedgerDrilldown({
            search: q || undefined,
            category: !q ? tx.categoryName : undefined,
          });
        }}
      />
    </div>
  );
};
