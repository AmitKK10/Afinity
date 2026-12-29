/**
 * Afinity Financial Health & Smart Insights Service (Task 16)
 *
 * Factual, calculation-driven financial diagnostics engine.
 * STRICT CONSTRAINTS:
 * - Read-only aggregation of existing authoritative services.
 * - Does NOT mutate any databases or alter Net Worth calculations.
 * - Does NOT provide investment recommendations, buy/sell advice, or loan advice.
 * - Produces deterministic, descriptive, factual insights only.
 */

import {
  CashflowTransaction,
  TransactionCategory,
  BankAccount,
  CashHoldingAccount,
  DigitalWallet,
  CreditCard,
  CreditLimitGroup,
  InvestmentHolding,
  IPOApplication,
  KhatabookEntry,
  SIPRecord,
  RecurringCommitment,
  CategoryBudget,
  FinancialGoal,
  FinancialHealthFullReport,
  CashflowTrendSummary,
  CashflowHistoricalMonth,
  CategoryExpenseChange,
  SpendingConcentrationItem,
  LiquidityHealthAnalysis,
  FinancialPressureBreakdown,
  SmartInsight,
  GoalWithProgress,
} from '../types';
import { calculateTotalInvestmentProfitLoss, calculateCreditPositionSummary } from './calculations';
import { calculateBudgetVsActual, getBudgetPeriodDates } from './budgetService';
import { calculateGoalProgress } from './goalService';
import { CreditSafetyService } from './creditSafetyService';
import {
  generateScheduledOccurrences,
  getEffectiveRecurringCommitments,
} from './recurringCommitmentsService';
import { formatRupee, formatPercentage } from '../utils/formatters';

const creditSafetyService = new CreditSafetyService();

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export interface FinancialHealthInputs {
  cashflowTransactions: CashflowTransaction[];
  transactionCategories: TransactionCategory[];
  bankAccounts: BankAccount[];
  cashHoldings: CashHoldingAccount[];
  wallets: DigitalWallet[];
  creditCards: CreditCard[];
  creditLimitGroups?: CreditLimitGroup[];
  investments: InvestmentHolding[];
  ipoApplications?: IPOApplication[];
  khatabookEntries: KhatabookEntry[];
  sips: SIPRecord[];
  recurringCommitments: RecurringCommitment[];
  categoryBudgets: CategoryBudget[];
  financialGoals: FinancialGoal[];
  netWorth: number;
  totalAssets: number;
  totalLiabilities: number;
  liquidAssets: number;
  referenceDate?: Date;
}

/**
 * Builds the complete factual Financial Health and Smart Insights Report.
 */
export function generateFinancialHealthReport(inputs: FinancialHealthInputs): FinancialHealthFullReport {
  const refDate = inputs.referenceDate || new Date();
  const currentYear = refDate.getFullYear();
  const currentMonthIdx = refDate.getMonth();

  // Helper date strings
  const currentYearMonth = `${currentYear}-${String(currentMonthIdx + 1).padStart(2, '0')}`;
  const prevDate = new Date(currentYear, currentMonthIdx - 1, 1);
  const prevYear = prevDate.getFullYear();
  const prevMonthIdx = prevDate.getMonth();
  const prevYearMonth = `${prevYear}-${String(prevMonthIdx + 1).padStart(2, '0')}`;

  // ----------------------------------------------------
  // 1. CASHFLOW HISTORICAL MONTHLY AGGREGATIONS
  // ----------------------------------------------------
  const monthlyBuckets = new Map<string, { income: number; expenses: number; investments: number }>();

  // Initialize last 6 months buckets
  const last6MonthsKeys: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(currentYear, currentMonthIdx - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    last6MonthsKeys.push(key);
    monthlyBuckets.set(key, { income: 0, expenses: 0, investments: 0 });
  }

  // Single-pass O(N) scan: monthly buckets + current/prev expense categories + goal index
  const currentMonthExpensesByCategory = new Map<string, number>();
  const prevMonthExpensesByCategory = new Map<string, number>();
  const goalTxsByGoalId = new Map<string, CashflowTransaction[]>();
  const allTxs = inputs.cashflowTransactions || [];

  for (let i = 0; i < allTxs.length; i++) {
    const tx = allTxs[i];
    const gId = tx.goalContributionDetails?.goalId;
    if (gId) {
      let gList = goalTxsByGoalId.get(gId);
      if (!gList) {
        gList = [];
        goalTxsByGoalId.set(gId, gList);
      }
      gList.push(tx);
    }
    if (!tx.date) continue;
    const ym = tx.date.substring(0, 7);
    const amt = Number(tx.amount || 0);
    let b = monthlyBuckets.get(ym);
    if (!b) {
      b = { income: 0, expenses: 0, investments: 0 };
      monthlyBuckets.set(ym, b);
    }
    if (tx.type === 'INCOME') {
      b.income += amt;
    } else if (tx.type === 'EXPENSE') {
      b.expenses += amt;
      if (ym === currentYearMonth) {
        const catId = tx.categoryId || 'uncategorized';
        currentMonthExpensesByCategory.set(catId, (currentMonthExpensesByCategory.get(catId) || 0) + amt);
      } else if (ym === prevYearMonth) {
        const catId = tx.categoryId || 'uncategorized';
        prevMonthExpensesByCategory.set(catId, (prevMonthExpensesByCategory.get(catId) || 0) + amt);
      }
    } else if (tx.type === 'INVESTMENT') {
      b.investments += amt;
    }
  }

  const formatMonthRecord = (ym: string): CashflowHistoricalMonth => {
    const [yStr, mStr] = ym.split('-');
    const mIndex = parseInt(mStr, 10) - 1;
    const b = monthlyBuckets.get(ym) || { income: 0, expenses: 0, investments: 0 };
    return {
      yearMonth: ym,
      monthName: `${MONTH_NAMES[mIndex]} ${yStr}`,
      income: b.income,
      expenses: b.expenses,
      netCashflow: b.income - b.expenses,
      investments: b.investments,
    };
  };

  const historyMonths = last6MonthsKeys.map((k) => formatMonthRecord(k));
  const currentMonthRecord = formatMonthRecord(currentYearMonth);
  const previousMonthRecord = formatMonthRecord(prevYearMonth);

  // Check if historical data exists (previous month has recorded transactions)
  const prevMonthHasActivity =
    previousMonthRecord.income > 0 ||
    previousMonthRecord.expenses > 0 ||
    previousMonthRecord.investments > 0;

  // Month-over-month deltas
  const calcPctChange = (cur: number, prev: number): number | null => {
    if (!prev || prev === 0) return null;
    return Math.round(((cur - prev) / prev) * 1000) / 10;
  };

  const incomeChangePct = prevMonthHasActivity
    ? calcPctChange(currentMonthRecord.income, previousMonthRecord.income)
    : null;
  const expenseChangePct = prevMonthHasActivity
    ? calcPctChange(currentMonthRecord.expenses, previousMonthRecord.expenses)
    : null;
  const netCashflowChangePct = prevMonthHasActivity && previousMonthRecord.netCashflow !== 0
    ? calcPctChange(currentMonthRecord.netCashflow, previousMonthRecord.netCashflow)
    : null;

  // 3-Month Average (current + 2 previous)
  const last3Keys = last6MonthsKeys.slice(-3);
  let sum3Income = 0;
  let sum3Expenses = 0;
  let sum3Net = 0;
  let sum3Investments = 0;
  let activeMonthCount = 0;

  for (const k of last3Keys) {
    const b = monthlyBuckets.get(k);
    if (b && (b.income > 0 || b.expenses > 0 || b.investments > 0)) {
      activeMonthCount++;
      sum3Income += b.income;
      sum3Expenses += b.expenses;
      sum3Net += b.income - b.expenses;
      sum3Investments += b.investments;
    }
  }

  const threeMonthAverage =
    activeMonthCount > 0
      ? {
          income: Math.round(sum3Income / activeMonthCount),
          expenses: Math.round(sum3Expenses / activeMonthCount),
          netCashflow: Math.round(sum3Net / activeMonthCount),
          investments: Math.round(sum3Investments / activeMonthCount),
        }
      : null;

  const cashflowTrend: CashflowTrendSummary = {
    currentMonth: currentMonthRecord,
    previousMonth: prevMonthHasActivity ? previousMonthRecord : null,
    incomeChangePct,
    expenseChangePct,
    netCashflowChangePct,
    threeMonthAverage,
    historyMonths,
    hasEnoughHistoricalData: prevMonthHasActivity,
  };

  // ----------------------------------------------------
  // Expense changes (>= 20% & >= ₹500) computed from single-pass maps above

  const categoryMap = new Map<string, TransactionCategory>();
  for (const c of inputs.transactionCategories || []) {
    categoryMap.set(c.id, c);
  }

  const expenseChanges: CategoryExpenseChange[] = [];
  const allExpenseCategoryIds = new Set([
    ...Array.from(currentMonthExpensesByCategory.keys()),
    ...Array.from(prevMonthExpensesByCategory.keys()),
  ]);

  for (const catId of allExpenseCategoryIds) {
    const cur = currentMonthExpensesByCategory.get(catId) || 0;
    const prev = prevMonthExpensesByCategory.get(catId) || 0;
    const diff = cur - prev;
    const absDiff = Math.abs(diff);

    // Filter by >= 20% and >= ₹500
    if (prev > 0) {
      const pct = Math.round((absDiff / prev) * 1000) / 10;
      if (pct >= 20 && absDiff >= 500) {
        const cat = categoryMap.get(catId);
        expenseChanges.push({
          categoryId: catId,
          categoryName: cat?.name || 'Uncategorized',
          currentAmount: cur,
          previousAmount: prev,
          diffAmount: absDiff,
          pctChange: pct,
          direction: cur >= prev ? 'INCREASE' : 'DECREASE',
        });
      }
    } else if (cur >= 1000) {
      // New category with significant expense
      const cat = categoryMap.get(catId);
      expenseChanges.push({
        categoryId: catId,
        categoryName: cat?.name || 'Uncategorized',
        currentAmount: cur,
        previousAmount: 0,
        diffAmount: cur,
        pctChange: 100,
        direction: 'INCREASE',
      });
    }
  }

  expenseChanges.sort((a, b) => b.diffAmount - a.diffAmount);

  // ----------------------------------------------------
  // 3. SPENDING CONCENTRATION (Current Month)
  // ----------------------------------------------------
  const spendingConcentration: SpendingConcentrationItem[] = [];
  const totalCurrExpenses = currentMonthRecord.expenses;

  for (const [catId, amt] of currentMonthExpensesByCategory.entries()) {
    const cat = categoryMap.get(catId);
    const pct = totalCurrExpenses > 0 ? Math.round((amt / totalCurrExpenses) * 1000) / 10 : 0;
    spendingConcentration.push({
      categoryId: catId,
      categoryName: cat?.name || 'Uncategorized',
      amount: amt,
      percentage: pct,
    });
  }

  spendingConcentration.sort((a, b) => b.amount - a.amount);

  // ----------------------------------------------------
  // 4. LIQUIDITY POSITION & AVAILABLE MONEY
  // ----------------------------------------------------
  const bankBalance = (inputs.bankAccounts || [])
    .filter((b) => b.status === 'active')
    .reduce((sum, b) => sum + Number(b.balance || 0), 0);

  const cashBalance = (inputs.cashHoldings || [])
    .filter((c) => c.status !== 'archived')
    .reduce((sum, c) => sum + Number(c.balance || 0), 0);

  const walletBalance = (inputs.wallets || [])
    .filter((w) => w.status !== 'archived' && w.includeInNetWorth !== false)
    .reduce((sum, w) => sum + Number(w.balance || 0), 0);

  const totalLiquid = bankBalance + cashBalance + walletBalance;

  // Credit card known dues
  const creditCardDues = (inputs.creditCards || [])
    .filter((c) => c.status !== 'archived' && c.status !== 'closed')
    .reduce((sum, c) => sum + Math.max(0, Number(c.outstanding || c.outstandingBalance || 0)), 0);

  // ----------------------------------------------------
  // 5. UPCOMING FINANCIAL PRESSURE (7-day & 30-day windows, local calendar)
  // ----------------------------------------------------
  const formatYmd = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const todayStr = formatYmd(refDate);

  const d7 = new Date(refDate);
  d7.setDate(d7.getDate() + 7);
  const end7DaysStr = formatYmd(d7);

  const d30 = new Date(refDate);
  d30.setDate(d30.getDate() + 30);
  const end30DaysStr = formatYmd(d30);

  // Use strictly recorded recurring commitments (never substitute demo defaults on empty vaults)
  const effectiveCommitments = inputs.recurringCommitments || [];

  const occurrences30Days = generateScheduledOccurrences({
    commitments: effectiveCommitments,
    sips: inputs.sips || [],
    creditCards: inputs.creditCards || [],
    bankAccounts: inputs.bankAccounts || [],
    cashflowTransactions: inputs.cashflowTransactions || [],
    startDate: todayStr,
    endDate: end30DaysStr,
    refDate,
  });

  let sipsNext7Days = 0;
  let sipsNext30Days = 0;
  let creditCardsNext7Days = 0;
  let creditCardsNext30Days = 0;
  let billsNext7Days = 0;
  let billsNext30Days = 0;

  for (const occ of occurrences30Days) {
    if (occ.type === 'INCOME') continue;
    const is7Day = occ.date <= end7DaysStr;
    const amt = Number(occ.amount || 0);

    if (occ.type === 'SIP') {
      sipsNext30Days += amt;
      if (is7Day) sipsNext7Days += amt;
    } else if (occ.type === 'CARD_PAYMENT') {
      creditCardsNext30Days += amt;
      if (is7Day) creditCardsNext7Days += amt;
    } else if (occ.type === 'EXPENSE') {
      billsNext30Days += amt;
      if (is7Day) billsNext7Days += amt;
    }
  }

  // Khatabook payables due in 7 and 30 days
  let khatabookPayablesNext7Days = 0;
  let khatabookPayablesNext30Days = 0;
  for (const entry of inputs.khatabookEntries || []) {
    if (entry.isSettled || entry.status === 'PAID') continue;
    const isPayable = entry.entryType === 'PAYABLE' || (entry.type as string) === 'PAYABLE' || (entry.type as string) === 'payable';
    if (!isPayable) continue;
    const amt = Number(entry.remainingAmount !== undefined ? entry.remainingAmount : entry.amount || 0);
    if (amt <= 0) continue;
    if (entry.dueDate) {
      if (entry.dueDate >= todayStr && entry.dueDate <= end7DaysStr) {
        khatabookPayablesNext7Days += amt;
        khatabookPayablesNext30Days += amt;
      } else if (entry.dueDate >= todayStr && entry.dueDate <= end30DaysStr) {
        khatabookPayablesNext30Days += amt;
      }
    }
  }

  const totalNext7Days =
    sipsNext7Days + creditCardsNext7Days + billsNext7Days + khatabookPayablesNext7Days;
  const totalNext30Days =
    sipsNext30Days + creditCardsNext30Days + billsNext30Days + khatabookPayablesNext30Days;

  const pressure: FinancialPressureBreakdown = {
    sipsNext7Days,
    sipsNext30Days,
    creditCardsNext7Days,
    creditCardsNext30Days,
    billsNext7Days,
    billsNext30Days,
    khatabookPayablesNext7Days,
    khatabookPayablesNext30Days,
    totalNext7Days,
    totalNext30Days,
  };

  const coverage7Days =
    totalNext7Days > 0 ? Math.round((totalLiquid / totalNext7Days) * 100) / 100 : null;
  const coverage30Days =
    totalNext30Days > 0 ? Math.round((totalLiquid / totalNext30Days) * 100) / 100 : null;
  const netBuffer30Days = totalLiquid - totalNext30Days;

  let liquidityStatus: 'SURPLUS' | 'TIGHT' | 'DEFICIT' = 'SURPLUS';
  if (totalNext30Days > 0) {
    if (totalLiquid < totalNext30Days) {
      liquidityStatus = 'DEFICIT';
    } else if (coverage30Days !== null && coverage30Days < 1.5) {
      liquidityStatus = 'TIGHT';
    }
  }

  const liquidity: LiquidityHealthAnalysis = {
    bankBalance,
    cashBalance,
    walletBalance,
    totalLiquid,
    commitments7Days: totalNext7Days,
    commitments30Days: totalNext30Days,
    creditCardDues,
    coverage7Days,
    coverage30Days,
    netBuffer30Days,
    status: liquidityStatus,
  };

  // ----------------------------------------------------
  // 6. BUDGET STATUS & DISCIPLINE
  // ----------------------------------------------------
  const activeBudgets = (inputs.categoryBudgets || []).filter((b) => b.status === 'ACTIVE');
  const budgetDates = getBudgetPeriodDates('MONTHLY', refDate);
  const budgetResults = calculateBudgetVsActual({
    budgets: activeBudgets,
    cashflowTransactions: inputs.cashflowTransactions || [],
    categories: inputs.transactionCategories || [],
    startDate: budgetDates.startDate,
    endDate: budgetDates.endDate,
    periodLabel: budgetDates.periodLabel,
  });

  let underCount = 0;
  let nearLimitCount = 0;
  let overCount = 0;
  let totalBudget = 0;
  let totalSpentInBudgets = 0;
  const overBudgetCategories: Array<{ name: string; limit: number; spent: number; overAmount: number }> = [];

  for (const r of budgetResults) {
    totalBudget += Number(r.limitAmount || 0);
    totalSpentInBudgets += Number(r.netActual || 0);

    if (r.status === 'OVER_BUDGET') {
      overCount++;
      overBudgetCategories.push({
        name: r.categoryName,
        limit: Number(r.limitAmount || 0),
        spent: Number(r.netActual || 0),
        overAmount: Math.max(0, Number(r.netActual || 0) - Number(r.limitAmount || 0)),
      });
    } else if (r.status === 'NEAR_LIMIT') {
      nearLimitCount++;
    } else {
      underCount++;
    }
  }

  const overallBudgetUtilization =
    totalBudget > 0 ? Math.round((totalSpentInBudgets / totalBudget) * 100) : 0;

  // ----------------------------------------------------
  // 7. CREDIT OBLIGATIONS & SAFETY RATIOS
  // ----------------------------------------------------
  const activeCards = (inputs.creditCards || []).filter(
    (c) => c.status !== 'archived' && c.status !== 'closed'
  );
  // Deduplicate shared credit limit pools via authoritative calculations.ts
  const creditSummary = calculateCreditPositionSummary(
    inputs.creditCards || [],
    inputs.creditLimitGroups || []
  );
  const totalCreditLimit = creditSummary.totalCreditLimit;
  const totalOutstanding = creditSummary.totalOutstanding;
  const creditUtilizationPct = Math.round(creditSummary.totalUtilization * 10) / 10;

  let nearestDueCardName: string | undefined;
  let nearestDueDate: string | undefined;
  let nearestDueAmount: number | undefined;

  for (const card of activeCards) {
    const debt = Math.max(0, Number(card.outstanding !== undefined ? card.outstanding : card.outstandingBalance || 0));
    if (debt > 0 && card.dueDate) {
      if (!nearestDueDate || card.dueDate < nearestDueDate) {
        nearestDueDate = card.dueDate;
        nearestDueCardName = card.cardName || card.displayName;
        nearestDueAmount = debt;
      }
    }
  }

  const safetyReport = creditSafetyService.evaluateCreditCardSafety(
    inputs.creditCards || [],
    inputs.bankAccounts || [],
    refDate
  );

  const safetyStatus = safetyReport.hasInsufficientBalance
    ? 'DEFICIT'
    : safetyReport.totalCardsWithAutoPay > 0
    ? 'SUFFICIENT'
    : 'NO_AUTOPAY';

  const creditHealth = {
    totalLimit: totalCreditLimit,
    totalOutstanding,
    utilizationPct: creditUtilizationPct,
    nearestDueCardName,
    nearestDueDate,
    nearestDueAmount,
    safetyStatus,
  };

  // ----------------------------------------------------
  // 8. INVESTMENT ACTIVITY & RUNWAY
  // ----------------------------------------------------
  const activeHoldings = (inputs.investments || []).filter((i) => i.status !== 'archived');
  const invPnl = calculateTotalInvestmentProfitLoss(activeHoldings);

  const activeSIPs = (inputs.sips || []).filter((s) => s.status === 'active' || s.status === 'ACTIVE');
  const monthlySipCommitment = activeSIPs.reduce((sum, s) => sum + Number(s.amount || 0), 0);

  const investmentHealth = {
    monthlyContributions: currentMonthRecord.investments,
    totalPortfolioValue: invPnl.totalCurrent,
    totalGainLoss: invPnl.profitLoss,
    returnPct: invPnl.returnPercentage,
    activeSipCount: activeSIPs.length,
    monthlySipCommitment,
  };

  // ----------------------------------------------------
  // 9. RECEIVABLES & PAYABLES (KHATABOOK)
  // ----------------------------------------------------
  let totalReceivables = 0;
  let totalPayables = 0;
  let unsettledCount = 0;
  const counterpartyBalances = new Map<string, { name: string; net: number }>();

  for (const entry of inputs.khatabookEntries || []) {
    if (entry.isSettled || entry.status === 'PAID') continue;
    unsettledCount++;
    const amt = Number(entry.remainingAmount !== undefined ? entry.remainingAmount : entry.amount || 0);
    const person = entry.personName || 'Counterparty';
    const isReceivable =
      entry.entryType === 'RECEIVABLE' ||
      (entry.type as string) === 'RECEIVABLE' ||
      (entry.type as string) === 'receivable';

    if (isReceivable) {
      // You gave money -> counterparty owes you (Receivable)
      totalReceivables += amt;
      const cur = counterpartyBalances.get(person) || { name: person, net: 0 };
      cur.net += amt;
      counterpartyBalances.set(person, cur);
    } else {
      // You got money -> you owe counterparty (Payable)
      totalPayables += amt;
      const cur = counterpartyBalances.get(person) || { name: person, net: 0 };
      cur.net -= amt;
      counterpartyBalances.set(person, cur);
    }
  }

  const topCounterparties: Array<{ name: string; amount: number; type: 'RECEIVABLE' | 'PAYABLE' }> =
    Array.from(counterpartyBalances.values())
      .filter((c) => c.net !== 0)
      .map((c) => ({
        name: c.name,
        amount: Math.abs(c.net),
        type: c.net > 0 ? ('RECEIVABLE' as const) : ('PAYABLE' as const),
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

  const receivablesPayables = {
    totalReceivables,
    totalPayables,
    netPosition: totalReceivables - totalPayables,
    unsettledCount,
    topCounterparties,
  };

  // ----------------------------------------------------
  // 10. GOAL PROGRESS & RUNWAY
  // ----------------------------------------------------
  const activeGoalsRaw = (inputs.financialGoals || []).filter((g) => g.status === 'ACTIVE');
  const goalsWithProgress: GoalWithProgress[] = activeGoalsRaw.map((goal) =>
    calculateGoalProgress(goal, goalTxsByGoalId.get(goal.id) || [])
  );

  let totalTarget = 0;
  let totalAccumulated = 0;
  let achievedCount = 0;

  for (const g of goalsWithProgress) {
    totalTarget += g.targetAmount;
    totalAccumulated += g.totalProgress;
    if (g.isAchieved) achievedCount++;
  }

  const overallGoalProgressPct =
    totalTarget > 0 ? Math.round((totalAccumulated / totalTarget) * 100) : 0;

  const goalHealth = {
    activeCount: goalsWithProgress.length,
    achievedCount,
    totalTarget,
    totalAccumulated,
    overallProgressPct: overallGoalProgressPct,
    goals: goalsWithProgress,
  };

  // ----------------------------------------------------
  // 11. FACTUAL SMART INSIGHTS ENGINE
  // Strictly deterministic, factual, zero advice.
  // ----------------------------------------------------
  const insights: SmartInsight[] = [];

  // Insight 1: Cashflow month comparison
  if (prevMonthHasActivity) {
    if (expenseChangePct !== null && Math.abs(expenseChangePct) >= 5) {
      const isUp = expenseChangePct > 0;
      insights.push({
        id: 'ins_cashflow_expenses',
        severity: Math.abs(expenseChangePct) >= 25 ? 'ATTENTION' : 'NOTICE',
        category: 'CASHFLOW',
        title: `Expenses ${isUp ? 'Increased' : 'Decreased'} by ${Math.abs(expenseChangePct)}%`,
        description: `${currentMonthRecord.monthName} expenses recorded at ${formatRupee(
          currentMonthRecord.expenses
        )} compared with ${formatRupee(previousMonthRecord.expenses)} in ${
          previousMonthRecord.monthName
        }.`,
        metric: {
          label: 'Net Outflow Change',
          value: formatRupee(Math.abs(currentMonthRecord.expenses - previousMonthRecord.expenses)),
          delta: `${isUp ? '+' : '-'}${Math.abs(expenseChangePct)}%`,
        },
        actionText: 'View Cashflow',
        actionPath: '/cashflow',
      });
    }

    if (incomeChangePct !== null && Math.abs(incomeChangePct) >= 5) {
      const isUp = incomeChangePct > 0;
      insights.push({
        id: 'ins_cashflow_income',
        severity: 'INFO',
        category: 'CASHFLOW',
        title: `Monthly Inflow recorded at ${formatRupee(currentMonthRecord.income)}`,
        description: `${currentMonthRecord.monthName} income is ${
          isUp ? 'higher' : 'lower'
        } than ${previousMonthRecord.monthName} by ${formatRupee(
          Math.abs(currentMonthRecord.income - previousMonthRecord.income)
        )} (${Math.abs(incomeChangePct)}%).`,
        metric: {
          label: 'Inflow Delta',
          value: formatRupee(currentMonthRecord.income),
          delta: `${isUp ? '+' : '-'}${Math.abs(incomeChangePct)}%`,
        },
        actionText: 'View Cashflow',
        actionPath: '/cashflow',
      });
    }
  } else if (currentMonthRecord.expenses > 0 || currentMonthRecord.income > 0) {
    insights.push({
      id: 'ins_cashflow_current',
      severity: 'INFO',
      category: 'CASHFLOW',
      title: `${currentMonthRecord.monthName} Net Cashflow: ${formatRupee(
        currentMonthRecord.netCashflow
      )}`,
      description: `Total recorded income is ${formatRupee(
        currentMonthRecord.income
      )} and operating expenses are ${formatRupee(currentMonthRecord.expenses)}.`,
      metric: {
        label: 'Net Cashflow',
        value: formatRupee(currentMonthRecord.netCashflow),
      },
      actionText: 'View Cashflow',
      actionPath: '/cashflow',
    });
  }

  // Insight 2: Top spending concentration
  if (spendingConcentration.length > 0) {
    const top = spendingConcentration[0];
    if (top.percentage >= 30) {
      insights.push({
        id: 'ins_spending_concentration',
        severity: top.percentage >= 50 ? 'ATTENTION' : 'NOTICE',
        category: 'SPENDING',
        title: `${top.categoryName} represents ${top.percentage}% of monthly spending`,
        description: `Recorded expenditure of ${formatRupee(
          top.amount
        )} in ${top.categoryName} out of ${formatRupee(totalCurrExpenses)} total expenses this month.`,
        metric: {
          label: 'Category Share',
          value: `${top.percentage}%`,
        },
        actionText: 'View Categories',
        actionPath: '/categories',
      });
    }
  }

  // Insight 3: Liquidity and 30-day coverage
  if (totalNext30Days > 0) {
    if (coverage30Days !== null && coverage30Days < 1.0) {
      insights.push({
        id: 'ins_liquidity_deficit',
        severity: 'ATTENTION',
        category: 'LIQUIDITY',
        title: `Upcoming 30-Day Obligations Exceed Available Liquid Funds`,
        description: `Scheduled commitments next 30 days total ${formatRupee(
          totalNext30Days
        )}, while available liquid funds (bank, cash, wallets) stand at ${formatRupee(
          totalLiquid
        )}. Liquidity gap of ${formatRupee(Math.abs(netBuffer30Days))}.`,
        metric: {
          label: 'Liquidity Coverage',
          value: `${coverage30Days}×`,
        },
        actionText: 'View Accounts',
        actionPath: '/accounts',
      });
    } else if (coverage30Days !== null && coverage30Days >= 2.0) {
      insights.push({
        id: 'ins_liquidity_surplus',
        severity: 'INFO',
        category: 'LIQUIDITY',
        title: `Liquid Reserve Covers ${coverage30Days}× of 30-Day Obligations`,
        description: `Available liquid capital of ${formatRupee(
          totalLiquid
        )} provides a surplus of ${formatRupee(netBuffer30Days)} beyond upcoming 30-day commitments (${formatRupee(
          totalNext30Days
        )}).`,
        metric: {
          label: 'Buffer Ratio',
          value: `${coverage30Days}×`,
        },
        actionText: 'View Accounts',
        actionPath: '/accounts',
      });
    }
  }

  // Insight 4: Upcoming 7-day pressure
  if (totalNext7Days > 0) {
    insights.push({
      id: 'ins_pressure_7days',
      severity: totalNext7Days > totalLiquid ? 'ATTENTION' : 'NOTICE',
      category: 'LIQUIDITY',
      title: `${formatRupee(totalNext7Days)} in financial commitments due within 7 days`,
      description: `Includes scheduled SIP deductions (${formatRupee(
        sipsNext7Days
      )}), credit card dues (${formatRupee(
        creditCardsNext7Days
      )}), recurring bills (${formatRupee(billsNext7Days)}), and Khatabook payables (${formatRupee(
        khatabookPayablesNext7Days
      )}).`,
      metric: {
        label: '7-Day Due',
        value: formatRupee(totalNext7Days),
      },
      actionText: 'View Cashflow',
      actionPath: '/cashflow/upcoming',
    });
  }

  // Insight 5: Budget over-limit alerts
  if (overCount > 0) {
    const names = overBudgetCategories.map((c) => c.name).join(', ');
    insights.push({
      id: 'ins_budget_over',
      severity: 'ATTENTION',
      category: 'BUDGET',
      title: `${overCount} ${overCount === 1 ? 'category has' : 'categories have'} exceeded budget limit`,
      description: `Recorded expenses have surpassed monthly limits for: ${names}. Total budget utilization is at ${overallBudgetUtilization}%.`,
      metric: {
        label: 'Over Budget',
        value: `${overCount} active`,
      },
      actionText: 'View Budgets',
      actionPath: '/cashflow',
    });
  } else if (activeBudgets.length > 0) {
    insights.push({
      id: 'ins_budget_disciplined',
      severity: 'INFO',
      category: 'BUDGET',
      title: `All ${activeBudgets.length} active category budgets within limits`,
      description: `${underCount} categories under budget, ${nearLimitCount} near limit. Total budget utilization is ${overallBudgetUtilization}%.`,
      metric: {
        label: 'Utilization',
        value: `${overallBudgetUtilization}%`,
      },
      actionText: 'View Budgets',
      actionPath: '/cashflow',
    });
  }

  // Insight 6: Credit card utilization and payment safety
  if (totalCreditLimit > 0) {
    if (creditUtilizationPct > 30) {
      insights.push({
        id: 'ins_credit_utilization',
        severity: creditUtilizationPct > 50 ? 'ATTENTION' : 'NOTICE',
        category: 'CREDIT',
        title: `Credit limit utilization is at ${creditUtilizationPct}%`,
        description: `Current credit card liability stands at ${formatRupee(
          totalOutstanding
        )} out of total available limit ${formatRupee(totalCreditLimit)}. Standard utilization baseline is 30%.`,
        metric: {
          label: 'Utilization Ratio',
          value: `${creditUtilizationPct}%`,
        },
        actionText: 'View Credit Cards',
        actionPath: '/credit',
      });
    }
  }

  if (safetyReport.hasInsufficientBalance) {
    insights.push({
      id: 'ins_credit_safety_deficit',
      severity: 'ATTENTION',
      category: 'CREDIT',
      title: 'Credit Card Auto-Pay Shortfall Detected',
      description: `Linked bank account balance is insufficient for scheduled auto-pay obligations. Immediate attention required to prevent bounce fees.`,
      metric: {
        label: 'Status',
        value: 'Shortfall',
      },
      actionText: 'View Credit Safety',
      actionPath: '/credit',
    });
  }

  // Insight 7: Investment contributions this month
  if (currentMonthRecord.investments > 0) {
    insights.push({
      id: 'ins_investment_contributions',
      severity: 'INFO',
      category: 'INVESTMENT',
      title: `Investment contributions of ${formatRupee(currentMonthRecord.investments)} recorded this month`,
      description: `Capital deployed across equities, mutual funds, or SIPs during ${currentMonthRecord.monthName}. Total investment portfolio value is ${formatRupee(
        invPnl.totalCurrent
      )}.`,
      metric: {
        label: 'Month Deployed',
        value: formatRupee(currentMonthRecord.investments),
      },
      actionText: 'View Investments',
      actionPath: '/investments',
    });
  }

  // Insight 8: Khatabook Dues & Counterparty Exposure
  if (totalReceivables > 0 || totalPayables > 0) {
    const netPos = totalReceivables - totalPayables;
    insights.push({
      id: 'ins_khatabook_dues',
      severity: 'INFO',
      category: 'DUES',
      title: `Net counterparty due position: ${netPos >= 0 ? '+' : ''}${formatRupee(netPos)}`,
      description: `To collect: ${formatRupee(totalReceivables)} across active loans/receivables. To pay: ${formatRupee(
        totalPayables
      )}. Total ${unsettledCount} pending transactions recorded.`,
      metric: {
        label: 'Net Balance',
        value: formatRupee(netPos),
      },
      actionText: 'View Dues',
      actionPath: '/accounts',
    });
  }

  // Insight 9: Goals milestone progress
  for (const g of goalsWithProgress) {
    if (g.isAchieved) {
      insights.push({
        id: `ins_goal_achieved_${g.id}`,
        severity: 'INFO',
        category: 'GOALS',
        title: `Goal "${g.name}" Achieved (100%)`,
        description: `Accumulated ${formatRupee(g.totalProgress)} of ${formatRupee(
          g.targetAmount
        )} target.`,
        metric: {
          label: 'Progress',
          value: '100%',
        },
        actionText: 'View Goals',
        actionPath: '/cashflow',
      });
    } else if (g.percentage >= 75) {
      insights.push({
        id: `ins_goal_near_${g.id}`,
        severity: 'NOTICE',
        category: 'GOALS',
        title: `Goal "${g.name}" reached ${g.percentage}% completion`,
        description: `Recorded ${formatRupee(g.totalProgress)} toward ${formatRupee(
          g.targetAmount
        )} target. Remaining required: ${formatRupee(g.remainingAmount)}.`,
        metric: {
          label: 'Goal Progress',
          value: `${g.percentage}%`,
        },
        actionText: 'View Goals',
        actionPath: '/cashflow',
      });
    }
  }

  return {
    cashflowTrend,
    expenseChanges,
    hasEnoughHistoricalDataForExpenseChange: prevMonthHasActivity,
    spendingConcentration,
    liquidity,
    pressure,
    budgetHealth: {
      activeCount: activeBudgets.length,
      underCount,
      nearLimitCount,
      overCount,
      totalBudget,
      totalSpent: totalSpentInBudgets,
      overallUtilization: overallBudgetUtilization,
      overBudgetCategories,
    },
    creditHealth,
    investmentHealth,
    receivablesPayables,
    goalHealth,
    insights,
  };
}
