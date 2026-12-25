import React, { useState, useMemo } from 'react';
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
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  LineChart,
  Line,
} from 'recharts';
import { useFinancialData } from '../../context/FinancialDataContext';
import { formatRupee } from '../../utils/formatters';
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
import { TransactionAuditInspectorModal } from './TransactionAuditInspectorModal';

export const CashflowAnalyticsView: React.FC = () => {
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

  // Audit trail search & filter state
  const [auditSearchQuery, setAuditSearchQuery] = useState<string>('');
  const [auditTypeFilter, setAuditTypeFilter] = useState<string>('ALL');

  // Inspection modal state
  const [inspectingTx, setInspectingTx] = useState<CashflowTransaction | null>(null);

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

    return sortedKeys.map((k) => {
      const data = monthMap.get(k)!;
      const [y, m] = k.split('-');
      const label = `${monthNames[Number(m) - 1]?.slice(0, 3)} ${y}`;
      return {
        monthKey: k,
        label,
        income: data.income,
        expenses: data.expenses,
        net: data.income - data.expenses,
        txCount: data.count,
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
      const d = tx.date;
      if (!d) continue;

      if (!dayMap.has(d)) {
        dayMap.set(d, { expenses: 0, refunds: 0, cashback: 0 });
      }

      const entry = dayMap.get(d)!;
      if (tx.type === 'EXPENSE') {
        entry.expenses += Number(tx.amount || 0);
        if (tx.refundDetails?.totalRefunded) {
          entry.refunds += Number(tx.refundDetails.totalRefunded);
        }
        if (tx.cashbackDetails?.enabled && tx.cashbackDetails.amount > 0) {
          entry.cashback += Number(tx.cashbackDetails.amount);
        }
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
    entities: { name: string; amount: number; count: number }[];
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

    typeMap.forEach((val, key) => {
      if (val.amount > 0) {
        const entities = Array.from(val.entityMap.entries()).map(([name, data]) => ({
          name,
          amount: data.amount,
          count: data.count,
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
  }, [periodTransactions, totalExpenses]);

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

  const categoryColors = [
    '#38bdf8', '#818cf8', '#34d399', '#f472b6', '#fbbf24',
    '#a78bfa', '#2dd4bf', '#fb923c', '#4ade80', '#e879f9',
  ];

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* 1. COMMAND CENTER HEADER & TIMEFRAME SELECTOR */}
      <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-[#0d162b] via-[#091122] to-[#080d1a] border border-slate-800 shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-cyan-950/90 border border-cyan-800/80 text-cyan-300 font-mono uppercase tracking-wider flex items-center gap-1.5 shadow-sm">
                <BarChart3 className="w-3 h-3 text-cyan-400" />
                <span>Command Center</span>
              </span>
              <span className="text-xs text-slate-500 font-mono">•</span>
              <span className="text-xs text-slate-400">Cashflow Analytics &amp; Complete Audit Trail</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white font-heading tracking-tight">
              CASHFLOW ANALYTICS
            </h1>
            <p className="text-xs sm:text-sm text-slate-400">
              Deep spending insights, category breakdowns &amp; comprehensive transaction auditability
            </p>
          </div>

          {/* Period Mode Selector Pills */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl bg-slate-950/90 border border-slate-800 self-start md:self-center shadow-inner">
            <button
              type="button"
              id="analytics-period-current"
              onClick={() => setPeriodMode('current')}
              className={cn(
                'px-3 py-1.5 rounded-xl text-xs font-bold font-heading transition-all cursor-pointer',
                periodMode === 'current'
                  ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              )}
            >
              Current Month
            </button>
            <button
              type="button"
              id="analytics-period-previous"
              onClick={() => setPeriodMode('previous')}
              className={cn(
                'px-3 py-1.5 rounded-xl text-xs font-bold font-heading transition-all cursor-pointer',
                periodMode === 'previous'
                  ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              )}
            >
              Previous Month
            </button>
            <button
              type="button"
              id="analytics-period-custom"
              onClick={() => setPeriodMode('custom')}
              className={cn(
                'px-3 py-1.5 rounded-xl text-xs font-bold font-heading transition-all cursor-pointer',
                periodMode === 'custom'
                  ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              )}
            >
              Custom Range
            </button>
            <button
              type="button"
              id="analytics-period-all"
              onClick={() => setPeriodMode('all')}
              className={cn(
                'px-3 py-1.5 rounded-xl text-xs font-bold font-heading transition-all cursor-pointer',
                periodMode === 'all'
                  ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              )}
            >
              All Time
            </button>
          </div>
        </div>

        {/* Date Filter Controls & Range Description */}
        <div className="pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-300 font-mono">
            <Calendar className="w-4 h-4 text-cyan-400" />
            <span className="font-bold text-white">{periodLabel}</span>
            <span className="text-slate-500">•</span>
            <span className="text-slate-400">
              {periodTransactions.length} transaction{periodTransactions.length === 1 ? '' : 's'} in range
            </span>
          </div>

          {/* Interactive Date Pickers for Custom Mode */}
          {periodMode === 'custom' && (
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 bg-slate-900/90 border border-slate-700/80 px-2.5 py-1 rounded-xl">
                <span className="text-[10.5px] text-slate-400 font-mono">From:</span>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="bg-transparent text-white font-mono text-xs focus:outline-none cursor-pointer"
                />
              </div>
              <div className="flex items-center gap-1.5 bg-slate-900/90 border border-slate-700/80 px-2.5 py-1 rounded-xl">
                <span className="text-[10.5px] text-slate-400 font-mono">To:</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="bg-transparent text-white font-mono text-xs focus:outline-none cursor-pointer"
                />
              </div>
            </div>
          )}

          {/* Month Step Controls */}
          {periodMode !== 'all' && (
            <div className="flex items-center gap-1.5 self-start sm:self-auto">
              <button
                type="button"
                onClick={handlePrevMonth}
                title="Shift 1 Month Backward"
                className="p-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                title="Shift 1 Month Forward"
                className="p-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 2. SECTION 2: CORE SUMMARY — ACTUAL vs UPCOMING (Requirement 14) */}
      <div className="space-y-4">
        {/* 2A. ACTUAL COMPLETED TRANSACTIONS */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-cyan-950/80 border border-cyan-800/60 text-cyan-300 font-mono uppercase tracking-wider">
                ACTUAL
              </span>
              <span className="text-xs font-bold text-white font-heading uppercase tracking-wide">
                Completed Cashflow Ledger
              </span>
            </div>
            <span className="text-[11px] text-slate-400 font-mono">
              Recorded in period ({periodTransactions.length} transactions)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {/* TOTAL ACTUAL INCOME */}
            <div className="p-5 rounded-2xl bg-[#0b1325]/95 border border-emerald-900/40 hover:border-emerald-600/50 transition-all shadow-lg flex flex-col justify-between relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none" />
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-bold tracking-wider text-emerald-400 uppercase font-heading">
                  Actual Income
                </span>
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                  <ArrowDownLeft className="w-4 h-4 stroke-[2.5]" />
                </div>
              </div>
              <div>
                <div className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">
                  {formatRupee(totalIncome)}
                </div>
                <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1 font-mono">
                  <Clock className="w-3 h-3 text-slate-500" />
                  <span>Genuine liquid earnings received</span>
                </p>
              </div>
            </div>

            {/* TOTAL ACTUAL EXPENSES */}
            <div className="p-5 rounded-2xl bg-[#0b1325]/95 border border-rose-900/40 hover:border-rose-600/50 transition-all shadow-lg flex flex-col justify-between relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-24 h-24 bg-rose-500/5 rounded-full blur-2xl pointer-events-none" />
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-bold tracking-wider text-rose-400 uppercase font-heading">
                  Actual Expenses
                </span>
                <div className="w-8 h-8 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
                  <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
                </div>
              </div>
              <div>
                <div className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">
                  {formatRupee(totalExpenses)}
                </div>
                <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1 font-mono">
                  <Users className="w-3 h-3 text-slate-500" />
                  <span>Personal expense share (excl. friend share)</span>
                </p>
              </div>
            </div>

            {/* ACTUAL NET CASHFLOW / SURPLUS */}
            <div className="p-5 rounded-2xl bg-[#0b1325]/95 border border-cyan-900/40 hover:border-cyan-600/50 transition-all shadow-lg flex flex-col justify-between relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/5 rounded-full blur-2xl pointer-events-none" />
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-bold tracking-wider text-cyan-400 uppercase font-heading">
                  Actual Net Cashflow
                </span>
                <div className="w-8 h-8 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
                  <Sparkles className="w-4 h-4 stroke-[2.5]" />
                </div>
              </div>
              <div>
                <div
                  className={cn(
                    'text-2xl sm:text-3xl font-black font-mono tracking-tight',
                    netCashflow < 0 ? 'text-rose-400' : netCashflow > 0 ? 'text-emerald-400' : 'text-white'
                  )}
                >
                  {netCashflow < 0
                    ? `−₹${formatRupee(Math.abs(netCashflow), { includeSymbol: false })}`
                    : netCashflow > 0
                    ? `+₹${formatRupee(netCashflow, { includeSymbol: false })}`
                    : '₹0'}
                </div>
                <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1 font-mono">
                  <span>Actual Income − Actual Expenses</span>
                </p>
              </div>
            </div>

            {/* INVESTMENT ACTIVITY / CONTRIBUTIONS (Task 14 Requirement 6) */}
            <div className="p-5 rounded-2xl bg-[#0b1325]/95 border border-indigo-900/40 hover:border-indigo-600/50 transition-all shadow-lg flex flex-col justify-between relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/5 rounded-full blur-2xl pointer-events-none" />
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-bold tracking-wider text-indigo-400 uppercase font-heading">
                  Investment Activity
                </span>
                <div className="w-8 h-8 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                  <Coins className="w-4 h-4 stroke-[2.5]" />
                </div>
              </div>
              <div>
                <div className="text-2xl sm:text-3xl font-black text-indigo-300 font-mono tracking-tight">
                  {formatRupee(totalInvestmentContributions)}
                </div>
                <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1 font-mono">
                  <span>{investmentTransactionCount} contribution{investmentTransactionCount === 1 ? '' : 's'} • ₹0 expense impact</span>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 2B. UPCOMING / EXPECTED COMMITMENTS (Requirement 14: Kept completely separate from actual results) */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between px-1 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-amber-950/80 border border-amber-800/60 text-amber-300 font-mono uppercase tracking-wider">
                UPCOMING
              </span>
              <span className="text-xs font-bold text-white font-heading uppercase tracking-wide">
                Expected Scheduled Commitments
              </span>
            </div>
            <div className="flex items-center gap-2 text-[10.5px] font-mono text-slate-400">
              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-amber-300">
                Expected ≠ Actual (₹0 Net Worth Impact until recorded)
              </span>
              <span>•</span>
              <span>{expectedSummary.pendingCount} pending event{expectedSummary.pendingCount === 1 ? '' : 's'}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
            {/* EXPECTED INCOME */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#091222]/80 border border-emerald-950/60 hover:border-emerald-800/50 transition-all shadow-md flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-[11px] font-bold tracking-wider text-emerald-400 uppercase font-heading">
                  Expected Income
                </span>
                <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                  <TrendingUp className="w-3.5 h-3.5" />
                </div>
              </div>
              <div>
                <div className="text-xl sm:text-2xl font-black text-emerald-300 font-mono tracking-tight">
                  +{formatRupee(expectedSummary.expectedIncome)}
                </div>
                <p className="text-[10.5px] text-slate-400 mt-1 font-mono">
                  Scheduled salary / recurring inflows
                </p>
              </div>
            </div>

            {/* EXPECTED EXPENSES */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#091222]/80 border border-rose-950/60 hover:border-rose-800/50 transition-all shadow-md flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-[11px] font-bold tracking-wider text-rose-400 uppercase font-heading">
                  Expected Expenses
                </span>
                <div className="w-7 h-7 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
                  <TrendingDown className="w-3.5 h-3.5" />
                </div>
              </div>
              <div>
                <div className="text-xl sm:text-2xl font-black text-rose-300 font-mono tracking-tight">
                  {formatRupee(expectedSummary.expectedExpenses)}
                </div>
                <p className="text-[10.5px] text-slate-400 mt-1 font-mono">
                  Scheduled rent, SIPs & commitments
                </p>
              </div>
            </div>

            {/* EXPECTED NET CASHFLOW */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#091222]/80 border border-cyan-950/60 hover:border-cyan-800/50 transition-all shadow-md flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-[11px] font-bold tracking-wider text-cyan-400 uppercase font-heading">
                  Expected Net Cashflow
                </span>
                <div className="w-7 h-7 rounded-lg bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
                  <Coins className="w-3.5 h-3.5" />
                </div>
              </div>
              <div>
                <div
                  className={cn(
                    'text-xl sm:text-2xl font-black font-mono tracking-tight',
                    expectedSummary.expectedNetCashflow < 0
                      ? 'text-rose-400'
                      : expectedSummary.expectedNetCashflow > 0
                      ? 'text-emerald-400'
                      : 'text-slate-300'
                  )}
                >
                  {expectedSummary.expectedNetCashflow < 0
                    ? `−₹${formatRupee(Math.abs(expectedSummary.expectedNetCashflow), { includeSymbol: false })}`
                    : expectedSummary.expectedNetCashflow > 0
                    ? `+₹${formatRupee(expectedSummary.expectedNetCashflow), { includeSymbol: false }}`
                    : '₹0'}
                </div>
                <p className="text-[10.5px] text-slate-400 mt-1 font-mono">
                  Expected Income − Expected Expenses
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. SECTION 3: NET SPENDING WATERFALL (Gross - Refunds - Cashback) */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#090f1e]/90 border border-slate-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider font-heading flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-cyan-400" />
              <span>Net Spending Analysis</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Effective out-of-pocket cost accounting for cashback earned and merchant refunds
            </p>
          </div>
          <div className="text-[11px] font-mono text-cyan-400 bg-cyan-950/60 border border-cyan-800/60 px-2.5 py-1 rounded-xl self-start sm:self-auto">
            Accounting Formula: Gross − Refunds − Cashback
          </div>
        </div>

        {/* Visual Calculation Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          {/* Gross Expenses */}
          <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-heading">
              1. Gross Expenses
            </span>
            <div className="text-xl font-black font-mono text-white">
              {formatRupee(grossExpenses)}
            </div>
            <p className="text-[10px] text-slate-500 font-mono">
              Personal share of purchases
            </p>
          </div>

          {/* Refunds Received */}
          <div className="p-3.5 rounded-2xl bg-teal-950/30 border border-teal-800/40 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-teal-400 uppercase tracking-wider font-heading">
                2. Less: Refunds
              </span>
              <RotateCcw className="w-3.5 h-3.5 text-teal-400" />
            </div>
            <div className="text-xl font-black font-mono text-teal-300">
              −{formatRupee(totalRefunds)}
            </div>
            <p className="text-[10px] text-slate-400 font-mono">
              Returned merchant funds
            </p>
          </div>

          {/* Cashback Earned */}
          <div className="p-3.5 rounded-2xl bg-purple-950/30 border border-purple-800/40 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-purple-400 uppercase tracking-wider font-heading">
                3. Less: Cashback
              </span>
              <Gift className="w-3.5 h-3.5 text-purple-400" />
            </div>
            <div className="text-xl font-black font-mono text-purple-300">
              −{formatRupee(totalCashback)}
            </div>
            <p className="text-[10px] text-slate-400 font-mono">
              Direct cashback credits
            </p>
          </div>

          {/* Net Spending Result */}
          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-cyan-950/60 to-blue-950/60 border border-cyan-800/60 space-y-1 shadow-md">
            <span className="text-[10px] font-bold text-cyan-300 uppercase tracking-wider font-heading">
              = Net Spending
            </span>
            <div className="text-xl font-black font-mono text-cyan-200">
              {formatRupee(netSpending)}
            </div>
            <p className="text-[10px] text-cyan-400/80 font-mono">
              Real Out-of-Pocket Outflow
            </p>
          </div>
        </div>

        {/* Informative Note */}
        <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/80 text-[11.5px] text-slate-400 flex items-start gap-2 leading-relaxed">
          <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
          <span>
            Smart Split transactions strictly factor your personal share (e.g. ₹400 of a ₹1,000 bill), not the total bill. Refunds and cashback are linked directly to their originating transactions, preventing double-counting or artificial income inflation.
          </span>
        </div>
      </div>

      {/* 4 & 5. EXPENSE CATEGORY & SUBCATEGORY ANALYSIS */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#090f1e]/90 border border-slate-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider font-heading flex items-center gap-2">
              <PieChartIcon className="w-4 h-4 text-cyan-400" />
              <span>Expense Category &amp; Subcategory Analysis</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Click any category row to drill down into subcategory distribution
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {categoryAnalysis.length} active categories
          </span>
        </div>

        {categoryAnalysis.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-slate-900/40 border border-dashed border-slate-800">
            <PieChartIcon className="w-8 h-8 text-slate-600 mx-auto mb-2" />
            <div className="text-xs text-slate-400 font-medium">
              No expense transactions recorded in this period.
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {categoryAnalysis.map((cat, idx) => {
              const isExpanded = expandedCategoryId === cat.categoryId;
              const color = categoryColors[idx % categoryColors.length];

              return (
                <div
                  key={cat.categoryId}
                  className="rounded-2xl bg-slate-900/60 border border-slate-800/90 overflow-hidden transition-all hover:border-slate-700"
                >
                  {/* Category Header Row */}
                  <button
                    type="button"
                    onClick={() => setExpandedCategoryId(isExpanded ? null : cat.categoryId)}
                    className="w-full p-4 flex items-center justify-between text-left cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0 pr-4">
                      <div
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white flex items-center gap-2">
                          <span className="truncate">{cat.categoryName}</span>
                          <span className="text-[10px] text-slate-500 font-mono font-normal">
                            ({cat.count} tx{cat.count === 1 ? '' : 's'})
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {cat.percentage}% of total expenses
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <div className="text-sm sm:text-base font-black font-mono text-white">
                          {formatRupee(cat.amount)}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          {cat.subcategories.length} subcategor{cat.subcategories.length === 1 ? 'y' : 'ies'}
                        </div>
                      </div>
                      <div className="p-1 rounded-lg bg-slate-800 text-slate-400">
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </div>
                    </div>
                  </button>

                  {/* Progress Bar */}
                  <div className="px-4 pb-3">
                    <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${cat.percentage}%`, backgroundColor: color }}
                      />
                    </div>
                  </div>

                  {/* Subcategory Drilldown List */}
                  {isExpanded && (
                    <div className="px-4 pb-4 pt-2 border-t border-slate-800/80 bg-slate-950/40 space-y-2">
                      <div className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider font-heading mb-2">
                        Subcategory Breakdown:
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {cat.subcategories.map((sub) => (
                          <div
                            key={sub.subcategoryId}
                            className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between text-xs"
                          >
                            <div className="space-y-0.5 min-w-0 pr-2">
                              <div className="font-bold text-slate-200 truncate">
                                {sub.subcategoryName}
                              </div>
                              <div className="text-[10px] font-mono text-slate-500">
                                {sub.percentageOfCategory}% of {cat.categoryName} • {sub.percentageOfTotal}% of total
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-bold font-mono text-rose-300">
                                {formatRupee(sub.amount)}
                              </div>
                              <div className="text-[9.5px] text-slate-500 font-mono">
                                {sub.count} tx{sub.count === 1 ? '' : 's'}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5B. SECTION 5B: BUDGET VS ACTUAL COMMAND CENTER (Task 12) */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#090f1e]/90 border border-slate-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider font-heading flex items-center gap-2">
                <PieChartIcon className="w-4 h-4 text-amber-400" />
                <span>Budget vs. Actual Performance</span>
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono">
                Read-Only
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Category spending limits compared against real recorded Cashflow outflows for {periodLabel}. Purely planning data; balances &amp; Net Worth remain unchanged.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {budgetVsActualResults.length} active category budgets
          </span>
        </div>

        {/* Budget Aggregate Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800">
            <span className="text-[10px] text-slate-400 uppercase font-heading tracking-wider">
              Total Budget
            </span>
            <div className="text-lg font-black font-mono text-white mt-0.5">
              {formatRupee(budgetAggregate.totalBudget)}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800">
            <span className="text-[10px] text-slate-400 uppercase font-heading tracking-wider">
              Actual Net Outflow
            </span>
            <div className="text-lg font-black font-mono text-rose-400 mt-0.5">
              {formatRupee(budgetAggregate.totalActual)}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800">
            <span className="text-[10px] text-slate-400 uppercase font-heading tracking-wider">
              Remaining / Over
            </span>
            <div
              className={cn(
                "text-lg font-black font-mono mt-0.5",
                budgetAggregate.totalRemaining >= 0 ? "text-emerald-400" : "text-rose-400"
              )}
            >
              {budgetAggregate.totalRemaining >= 0
                ? `${formatRupee(budgetAggregate.totalRemaining)}`
                : `−${formatRupee(Math.abs(budgetAggregate.totalRemaining))}`}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800">
            <span className="text-[10px] text-slate-400 uppercase font-heading tracking-wider">
              Utilization Rate
            </span>
            <div
              className={cn(
                "text-lg font-black font-mono mt-0.5",
                budgetAggregate.overallUtilization >= 100
                  ? "text-rose-400"
                  : budgetAggregate.overallUtilization >= 80
                  ? "text-amber-400"
                  : "text-emerald-400"
              )}
            >
              {budgetAggregate.overallUtilization}%
            </div>
          </div>
        </div>

        {/* Budget Alerts Banner */}
        {budgetAlerts.length > 0 && (
          <div className="space-y-2">
            {budgetAlerts.map((alt) => (
              <div
                key={alt.id}
                className={cn(
                  "p-3 rounded-2xl border flex items-center justify-between gap-3 text-xs",
                  alt.type === 'EXCEEDED'
                    ? "bg-rose-950/20 border-rose-600/40 text-rose-300"
                    : "bg-amber-950/20 border-amber-500/40 text-amber-300"
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={cn(
                      "w-7 h-7 rounded-lg flex items-center justify-center shrink-0",
                      alt.type === 'EXCEEDED'
                        ? "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                        : "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                    )}
                  >
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold font-heading">{alt.message}</div>
                    <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                      Actual recorded Cashflow expenses trigger this alert.
                    </div>
                  </div>
                </div>
                <span
                  className={cn(
                    "px-2 py-0.5 rounded-full text-[10px] font-bold font-mono shrink-0 uppercase",
                    alt.type === 'EXCEEDED'
                      ? "bg-rose-950 text-rose-300 border border-rose-800"
                      : "bg-amber-950 text-amber-300 border border-amber-800"
                  )}
                >
                  {alt.type === 'EXCEEDED' ? 'OVER BUDGET' : 'NEAR LIMIT'}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* List of Category Budgets (Read-Only) */}
        {budgetVsActualResults.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-slate-900/40 border border-dashed border-slate-800">
            <PieChartIcon className="w-8 h-8 text-slate-600 mx-auto mb-2" />
            <div className="text-xs text-slate-400 font-medium">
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
                    "rounded-2xl border p-4 transition-all space-y-3",
                    res.isOverBudget
                      ? "bg-rose-950/10 border-rose-500/30"
                      : res.isNearLimit
                      ? "bg-amber-950/10 border-amber-500/30"
                      : "bg-slate-900/60 border-slate-800"
                  )}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: catDef?.color || '#f97316' }}
                      >
                        <IconComp className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-white font-heading truncate">
                            {res.categoryName}
                          </span>
                          <span
                            className={cn(
                              "px-2 py-0.5 rounded-full text-[9.5px] font-bold font-mono uppercase tracking-wider",
                              res.isOverBudget
                                ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                                : res.isNearLimit
                                ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                                : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                            )}
                          >
                            {res.status.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono mt-0.5 flex items-center gap-2 flex-wrap">
                          <span>Budget: {formatRupee(res.limitAmount)}</span>
                          <span>•</span>
                          <span>
                            {res.remainingAmount >= 0 ? (
                              <span className="text-emerald-400">
                                {formatRupee(res.remainingAmount)} remaining
                              </span>
                            ) : (
                              <span className="text-rose-400 font-bold">
                                {formatRupee(Math.abs(res.remainingAmount))} over limit
                              </span>
                            )}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="text-right">
                        <div
                          className={cn(
                            "text-sm sm:text-base font-black font-mono",
                            res.isOverBudget ? "text-rose-400" : "text-white"
                          )}
                        >
                          {formatRupee(res.netActual)}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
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
                        className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white cursor-pointer transition-colors"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        res.isOverBudget
                          ? "bg-rose-500"
                          : res.isNearLimit
                          ? "bg-amber-500"
                          : "bg-emerald-500"
                      )}
                      style={{ width: `${Math.min(100, Math.max(2, res.utilizationPercentage))}%` }}
                    />
                  </div>

                  {/* Expandable Subcategory and Payment Source Breakdown */}
                  {isExpanded && (
                    <div className="pt-2 border-t border-slate-800/80 space-y-3 animate-in fade-in duration-200">
                      {/* Subcategories (Requirement 11) */}
                      {res.subcategories && res.subcategories.length > 0 && (
                        <div className="space-y-1.5">
                          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider font-heading flex items-center gap-1.5">
                            <Layers className="w-3 h-3 text-cyan-400" />
                            <span>Subcategory Spending Breakdown</span>
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
                            {res.subcategories.map((sub) => (
                              <div
                                key={sub.subcategoryId}
                                className="p-2 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-center justify-between"
                              >
                                <span className="text-slate-300 font-medium truncate">
                                  {sub.subcategoryName}
                                </span>
                                <div className="text-right">
                                  <span className="text-white font-bold">
                                    {formatRupee(sub.actualAmount)}
                                  </span>
                                  {sub.limitAmount !== undefined && sub.limitAmount > 0 && (
                                    <div className="text-[9.5px] text-slate-500">
                                      / {formatRupee(sub.limitAmount)} ({sub.utilizationPercentage}%)
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Payment Source Split (Requirement 15) */}
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider font-heading flex items-center gap-1.5">
                          <CreditCardIcon className="w-3 h-3 text-purple-400" />
                          <span>Outflow Channels (Informational)</span>
                        </span>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                          <div className="p-2 rounded-xl bg-slate-950/60 border border-slate-800">
                            <span className="text-[10px] text-slate-400">Credit Cards</span>
                            <div className="text-white font-bold mt-0.5">
                              {formatRupee(res.paymentSourceBreakdown.creditCard)}
                            </div>
                          </div>
                          <div className="p-2 rounded-xl bg-slate-950/60 border border-slate-800">
                            <span className="text-[10px] text-slate-400">Bank Accounts</span>
                            <div className="text-white font-bold mt-0.5">
                              {formatRupee(res.paymentSourceBreakdown.bank)}
                            </div>
                          </div>
                          <div className="p-2 rounded-xl bg-slate-950/60 border border-slate-800">
                            <span className="text-[10px] text-slate-400">Cash Vaults</span>
                            <div className="text-white font-bold mt-0.5">
                              {formatRupee(res.paymentSourceBreakdown.cash)}
                            </div>
                          </div>
                          <div className="p-2 rounded-xl bg-slate-950/60 border border-slate-800">
                            <span className="text-[10px] text-slate-400">Wallets</span>
                            <div className="text-white font-bold mt-0.5">
                              {formatRupee(res.paymentSourceBreakdown.wallet)}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Upcoming Expected Outflow (Requirement 13) */}
                      {res.upcomingScheduled > 0 && (
                        <div className="p-2.5 rounded-xl bg-amber-950/20 border border-amber-800/40 text-xs font-mono flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <CalendarClock className="w-4 h-4 text-amber-400 shrink-0" />
                            <span className="text-slate-300">
                              Upcoming Scheduled:{' '}
                              <strong className="text-amber-300">
                                {formatRupee(res.upcomingScheduled)}
                              </strong>
                            </span>
                          </div>
                          <span className="text-slate-400 text-[11px]">
                            Projected Total: <strong className="text-white">{formatRupee(res.projectedSpending)}</strong>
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
      </div>

      {/* 6. SECTION 6: MONTHLY TREND CHART (Historical Income, Expenses & Net Cashflow) */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#090f1e]/90 border border-slate-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider font-heading flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-cyan-400" />
              <span>Historical Monthly Trend</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Actual stored financial transaction trajectory (Income vs Expenses vs Net Cashflow)
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
              <span className="text-slate-300">Income</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
              <span className="text-slate-300">Expenses</span>
            </span>
          </div>
        </div>

        {monthlyTrends.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-slate-900/40 border border-dashed border-slate-800">
            <div className="text-xs text-slate-400">
              No historical transactions available to chart.
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyTrends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <XAxis dataKey="label" stroke="var(--chart-axis)" fontSize={11} tickLine={false} />
                  <YAxis stroke="var(--chart-axis)" fontSize={11} tickLine={false} tickFormatter={(v) => formatRupee(v, { compact: true })} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const data = payload[0].payload as MonthlyTrendItem;
                      return (
                        <div
                          className="p-3 rounded-xl border shadow-xl text-xs font-mono space-y-1"
                          style={{
                            backgroundColor: 'var(--chart-tooltip-bg)',
                            borderColor: 'var(--chart-tooltip-border)',
                            color: 'var(--chart-tooltip-text)',
                          }}
                        >
                          <div className="font-bold" style={{ color: 'var(--chart-tooltip-text)' }}>{data.label}</div>
                          <div className="text-emerald-400">Income: +{formatRupee(data.income)}</div>
                          <div className="text-rose-400">Expenses: −{formatRupee(data.expenses)}</div>
                          <div className={data.net >= 0 ? 'text-cyan-300' : 'text-amber-400'}>
                            Net Surplus: {data.net >= 0 ? '+' : '−'}{formatRupee(Math.abs(data.net))}
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="income" fill="#10b981" radius={[4, 4, 0, 0]} name="Income" />
                  <Bar dataKey="expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} name="Expenses" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Monthly Trend Data Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {monthlyTrends.map((m) => (
                <div key={m.monthKey} className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1 text-xs font-mono">
                  <div className="font-bold text-slate-200">{m.label}</div>
                  <div className="text-emerald-400 text-[11px]">+{formatRupee(m.income)}</div>
                  <div className="text-rose-400 text-[11px]">−{formatRupee(m.expenses)}</div>
                  <div className={cn('text-[11px] font-bold pt-0.5 border-t border-slate-800', m.net >= 0 ? 'text-cyan-300' : 'text-amber-400')}>
                    Net: {m.net >= 0 ? '+' : '−'}{formatRupee(Math.abs(m.net))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 7. SECTION 7: DAILY SPENDING TREND */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#090f1e]/90 border border-slate-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider font-heading flex items-center gap-2">
              <Calendar className="w-4 h-4 text-cyan-400" />
              <span>Daily Spending Trend</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Daily expense totals based on transaction dates
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono">
            {peakSpendingDay && (
              <div>
                <span className="text-slate-400">Peak: </span>
                <span className="text-rose-400 font-bold">{peakSpendingDay.displayDate} ({formatRupee(peakSpendingDay.expenses)})</span>
              </div>
            )}
            <div>
              <span className="text-slate-400">Daily Avg: </span>
              <span className="text-cyan-300 font-bold">{formatRupee(dailyAverageExpense)}</span>
            </div>
          </div>
        </div>

        {dailySpendingTrend.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-slate-900/40 border border-dashed border-slate-800">
            <div className="text-xs text-slate-400 font-medium">
              No daily expense records in this timeframe.
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailySpendingTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <XAxis dataKey="displayDate" stroke="var(--chart-axis)" fontSize={10} tickLine={false} />
                  <YAxis stroke="var(--chart-axis)" fontSize={10} tickLine={false} tickFormatter={(v) => formatRupee(v, { compact: true })} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const data = payload[0].payload as DailySpendingItem;
                      return (
                        <div
                          className="p-2.5 rounded-xl border shadow-xl text-xs font-mono space-y-1"
                          style={{
                            backgroundColor: 'var(--chart-tooltip-bg)',
                            borderColor: 'var(--chart-tooltip-border)',
                            color: 'var(--chart-tooltip-text)',
                          }}
                        >
                          <div className="font-bold" style={{ color: 'var(--chart-tooltip-text)' }}>{data.date}</div>
                          <div className="text-rose-400">Expenses: {formatRupee(data.expenses)}</div>
                          {data.refunds > 0 && <div className="text-teal-400">Refunds: {formatRupee(data.refunds)}</div>}
                          {data.cashback > 0 && <div className="text-purple-400">Cashback: {formatRupee(data.cashback)}</div>}
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Daily Expense Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 max-h-48 overflow-y-auto pr-1">
              {dailySpendingTrend.map((d) => (
                <div key={d.date} className="p-2 rounded-xl bg-slate-900/70 border border-slate-800 text-xs font-mono space-y-0.5">
                  <div className="text-[10px] text-slate-400">{d.displayDate}</div>
                  <div className="font-bold text-white">{formatRupee(d.expenses)}</div>
                  {d.refunds > 0 && <div className="text-[9.5px] text-teal-400">−{formatRupee(d.refunds)} ref</div>}
                  {d.cashback > 0 && <div className="text-[9.5px] text-purple-400">−{formatRupee(d.cashback)} cb</div>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 8. SECTION 8: PAYMENT SOURCE ANALYSIS */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#090f1e]/90 border border-slate-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider font-heading flex items-center gap-2">
              <Building2 className="w-4 h-4 text-cyan-400" />
              <span>Payment Source Analysis</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Breakdown of accounts funding purchases (Credit Card payments excluded from expense count)
            </p>
          </div>
        </div>

        {paymentSourceAnalysis.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-slate-900/40 border border-dashed border-slate-800">
            <div className="text-xs text-slate-400 font-medium">
              No expenses recorded to analyze payment sources.
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {paymentSourceAnalysis.map((src) => (
              <div
                key={src.sourceType}
                className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {renderSourceIcon(src.sourceType)}
                    <span className="font-bold text-white text-sm">{src.label}</span>
                  </div>
                  <span className="text-xs font-mono font-bold text-cyan-300">
                    {src.percentage}%
                  </span>
                </div>

                <div className="flex items-baseline justify-between">
                  <div className="text-xl font-black font-mono text-white">
                    {formatRupee(src.amount)}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono">
                    {src.count} expense{src.count === 1 ? '' : 's'}
                  </div>
                </div>

                {/* Account Entity List */}
                <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                  {src.entities.map((e, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs font-mono">
                      <span className="text-slate-300 truncate max-w-[180px]">{e.name}</span>
                      <span className="text-slate-400 font-semibold">{formatRupee(e.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 9. SECTION 9: TRANSACTION TYPE ACTIVITY BREAKDOWN */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#090f1e]/90 border border-slate-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider font-heading flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400" />
              <span>Financial Activity &amp; Transaction Type Summary</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Read-only ledger activity visibility (Not added together into Net Income)
            </p>
          </div>
          <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
            Audit Ledger Layer
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {/* Expenses */}
          <div className="p-3.5 rounded-2xl bg-rose-950/20 border border-rose-800/30 space-y-1">
            <span className="text-[10px] font-bold text-rose-400 uppercase tracking-wider font-heading">
              Expenses
            </span>
            <div className="text-lg font-black font-mono text-rose-300">
              {formatRupee(activitySummary.expenses.amount)}
            </div>
            <div className="text-[10.5px] font-mono text-slate-400">
              {activitySummary.expenses.count} transactions
            </div>
          </div>

          {/* Income */}
          <div className="p-3.5 rounded-2xl bg-emerald-950/20 border border-emerald-800/30 space-y-1">
            <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider font-heading">
              Income
            </span>
            <div className="text-lg font-black font-mono text-emerald-300">
              {formatRupee(activitySummary.income.amount)}
            </div>
            <div className="text-[10.5px] font-mono text-slate-400">
              {activitySummary.income.count} transactions
            </div>
          </div>

          {/* Transfers */}
          <div className="p-3.5 rounded-2xl bg-cyan-950/20 border border-cyan-800/30 space-y-1">
            <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider font-heading">
              Internal Transfers
            </span>
            <div className="text-lg font-black font-mono text-cyan-300">
              {formatRupee(activitySummary.transfers.amount)}
            </div>
            <div className="text-[10.5px] font-mono text-slate-400">
              {activitySummary.transfers.count} money movements
            </div>
          </div>

          {/* Card Payments */}
          <div className="p-3.5 rounded-2xl bg-purple-950/20 border border-purple-800/30 space-y-1">
            <span className="text-[10px] font-bold text-purple-400 uppercase tracking-wider font-heading">
              Card Payments
            </span>
            <div className="text-lg font-black font-mono text-purple-300">
              {formatRupee(activitySummary.cardPayments.amount)}
            </div>
            <div className="text-[10.5px] font-mono text-slate-400">
              {activitySummary.cardPayments.count} debt settlements
            </div>
          </div>

          {/* Cashback */}
          <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
            <span className="text-[10px] font-bold text-purple-400 uppercase tracking-wider font-heading">
              Cashback Earned
            </span>
            <div className="text-lg font-black font-mono text-purple-300">
              {formatRupee(activitySummary.cashback.amount)}
            </div>
            <div className="text-[10.5px] font-mono text-slate-400">
              {activitySummary.cashback.count} rewards credited
            </div>
          </div>

          {/* Refunds */}
          <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
            <span className="text-[10px] font-bold text-teal-400 uppercase tracking-wider font-heading">
              Refunds Received
            </span>
            <div className="text-lg font-black font-mono text-teal-300">
              {formatRupee(activitySummary.refunds.amount)}
            </div>
            <div className="text-[10.5px] font-mono text-slate-400">
              {activitySummary.refunds.count} purchase refunds
            </div>
          </div>

          {/* Smart Split */}
          <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
            <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider font-heading">
              Smart Split Bills
            </span>
            <div className="text-lg font-black font-mono text-amber-300">
              {formatRupee(activitySummary.smartSplit.totalBill)}
            </div>
            <div className="text-[10.5px] font-mono text-slate-400">
              You: {formatRupee(activitySummary.smartSplit.userShare)} • Friends: {formatRupee(activitySummary.smartSplit.othersShare)}
            </div>
          </div>

          {/* Khatabook Settlements */}
          <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
            <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider font-heading">
              Settlements
            </span>
            <div className="text-lg font-black font-mono text-emerald-300">
              {formatRupee(activitySummary.settlements.amount)}
            </div>
            <div className="text-[10.5px] font-mono text-slate-400">
              {activitySummary.settlements.count} receivable payouts
            </div>
          </div>
        </div>
      </div>

      {/* 10. SECTION 10: COMPLETE AUDIT TRAIL & TRANSACTION AUDITABILITY */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#090f1e]/90 border border-slate-800 shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider font-heading flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-cyan-400" />
              <span>Complete Transaction Audit Trail</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Chronological financial records with full before &amp; after balance trace and inspector access
            </p>
          </div>

          <button
            type="button"
            id="audit-trail-export-csv"
            onClick={handleExportCsv}
            disabled={filteredAuditTransactions.length === 0}
            className="py-2 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-cyan-300 hover:text-cyan-200 font-bold text-xs flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed self-start md:self-auto font-heading shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Audit CSV</span>
          </button>
        </div>

        {/* Filter and Search Bar */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
            <input
              type="text"
              id="audit-search-input"
              value={auditSearchQuery}
              onChange={(e) => setAuditSearchQuery(e.target.value)}
              placeholder="Search by merchant, note, person or account..."
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-900/80 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500/60"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {['ALL', 'EXPENSE', 'INCOME', 'TRANSFER', 'CARD_PAYMENT', 'INVESTMENT', 'SPLIT', 'REFUND', 'CASHBACK'].map((typeKey) => (
              <button
                key={typeKey}
                type="button"
                onClick={() => setAuditTypeFilter(typeKey)}
                className={cn(
                  'px-2.5 py-1.5 rounded-xl text-[11px] font-bold font-mono transition-colors shrink-0 cursor-pointer',
                  auditTypeFilter === typeKey
                    ? 'bg-cyan-950 border border-cyan-800 text-cyan-300 shadow-sm'
                    : 'bg-slate-900/70 border border-slate-800 text-slate-400 hover:text-white'
                )}
              >
                {typeKey}
              </button>
            ))}
          </div>
        </div>

        {/* Audit Log Table / Cards */}
        {filteredAuditTransactions.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-slate-900/40 border border-dashed border-slate-800">
            <div className="text-xs text-slate-400 font-medium">
              No transactions match the selected audit filter or search query.
            </div>
          </div>
        ) : (
          <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
            {filteredAuditTransactions.map((tx) => (
              <div
                key={tx.id}
                className="p-3 sm:p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800/90 hover:border-cyan-900/60 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div
                    className={cn(
                      'w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 sm:mt-0',
                      tx.type === 'INCOME'
                        ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                        : tx.type === 'TRANSFER'
                        ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan-300'
                        : tx.type === 'CARD_PAYMENT'
                        ? 'bg-purple-500/10 border-purple-500/20 text-purple-300'
                        : tx.type === 'INVESTMENT'
                        ? 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400'
                        : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                    )}
                  >
                    {tx.type === 'INCOME' ? (
                      <ArrowDownLeft className="w-4 h-4 stroke-[2.5]" />
                    ) : tx.type === 'TRANSFER' ? (
                      <ArrowLeftRight className="w-4 h-4 stroke-[2.5]" />
                    ) : tx.type === 'CARD_PAYMENT' ? (
                      <CreditCardIcon className="w-4 h-4 stroke-[2.5]" />
                    ) : tx.type === 'INVESTMENT' ? (
                      <Coins className="w-4 h-4 stroke-[2.5]" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
                    )}
                  </div>

                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-white truncate max-w-[200px]">
                        {tx.merchant || tx.description || 'Financial Record'}
                      </span>
                      <span className="text-[9.5px] uppercase font-bold tracking-wider font-heading px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 border border-slate-700">
                        {tx.type === 'INVESTMENT' ? 'INVESTMENT / SIP' : tx.type}
                      </span>
                      {tx.categoryName && (
                        <span className="text-[10px] text-slate-400 font-mono">
                          • {tx.categoryName}
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-400 font-mono flex items-center gap-2 flex-wrap">
                      <span>{tx.date}</span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        {renderSourceIcon(tx.paymentSourceType)}
                        <span className="truncate max-w-[120px]">{tx.paymentSourceName}</span>
                      </span>
                      {tx.destinationName && (
                        <>
                          <span className="text-cyan-400">→</span>
                          <span className="text-slate-300 truncate max-w-[120px]">{tx.destinationName}</span>
                        </>
                      )}
                      {tx.isSplit && (
                        <span className="text-amber-300 font-semibold">• Split Bill</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800">
                  <div className="text-left sm:text-right">
                    <div
                      className={cn(
                        'text-sm font-black font-mono',
                        tx.type === 'INCOME'
                          ? 'text-emerald-400'
                          : tx.type === 'TRANSFER'
                          ? 'text-cyan-300'
                          : tx.type === 'CARD_PAYMENT'
                          ? 'text-purple-300'
                          : tx.type === 'INVESTMENT'
                          ? 'text-indigo-400'
                          : 'text-rose-400'
                      )}
                    >
                      {tx.type === 'INCOME'
                        ? `+${formatRupee(tx.amount)}`
                        : tx.type === 'TRANSFER'
                        ? `↔ ${formatRupee(tx.amount)}`
                        : tx.type === 'CARD_PAYMENT'
                        ? `${formatRupee(tx.amount)}`
                        : tx.type === 'INVESTMENT'
                        ? `${formatRupee(tx.amount)}`
                        : `−${formatRupee(tx.amount)}`}
                    </div>
                    {tx.isSplit && tx.totalAmount && (
                      <div className="text-[10px] text-slate-500 font-mono">
                        ({formatRupee(tx.totalAmount)} bill)
                      </div>
                    )}
                  </div>

                  {/* Inspect Button */}
                  <button
                    type="button"
                    onClick={() => setInspectingTx(tx)}
                    className="py-1.5 px-3 rounded-xl bg-slate-800/90 hover:bg-cyan-950 border border-slate-700/80 hover:border-cyan-700 text-slate-300 hover:text-cyan-300 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 font-heading shadow-sm"
                    title="Inspect complete audit trail & balance changes"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Inspect</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Transaction Audit Inspector Modal */}
      <TransactionAuditInspectorModal
        isOpen={Boolean(inspectingTx)}
        onClose={() => setInspectingTx(null)}
        transaction={inspectingTx}
        auditEvents={auditEvents}
        balanceHistory={balanceHistory}
        khatabookEntries={khatabookEntries}
      />
    </div>
  );
};
