import {
  CategoryBudget,
  BudgetVsActualResult,
  BudgetAlert,
  CashflowTransaction,
  ScheduledEventOccurrence,
  UserSettings,
  TransactionCategory,
} from '../types';

export const DEFAULT_CATEGORY_BUDGETS: CategoryBudget[] = [
  {
    id: 'bgt_cat_exp_food',
    categoryId: 'cat_exp_food',
    categoryName: 'Food & Dining',
    period: 'MONTHLY',
    limitAmount: 5000,
    warningThresholdPercentage: 80,
    subcategories: [
      {
        subcategoryId: 'sub_exp_food_restaurant',
        subcategoryName: 'Restaurant & Dining Out',
        limitAmount: 2500,
      },
      {
        subcategoryId: 'sub_exp_food_groceries',
        subcategoryName: 'Groceries & Supplies',
        limitAmount: 2500,
      },
    ],
    notes: 'Monthly allocation for dining out, meal deliveries, and groceries',
    status: 'ACTIVE',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'bgt_cat_exp_transport',
    categoryId: 'cat_exp_transport',
    categoryName: 'Transport & Fuel',
    period: 'MONTHLY',
    limitAmount: 3000,
    warningThresholdPercentage: 80,
    notes: 'Monthly allowance for fuel, cab rides, metro, and parking dues',
    status: 'ACTIVE',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'bgt_cat_exp_shopping',
    categoryId: 'cat_exp_shopping',
    categoryName: 'Shopping & Lifestyle',
    period: 'MONTHLY',
    limitAmount: 4000,
    warningThresholdPercentage: 80,
    notes: 'Discretionary apparel, gadgets, home goods, and online retail',
    status: 'ACTIVE',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'bgt_cat_exp_bills',
    categoryId: 'cat_exp_bills',
    categoryName: 'Bills & Utilities',
    period: 'MONTHLY',
    limitAmount: 10000,
    warningThresholdPercentage: 80,
    notes: 'House rent, electricity, broadband, mobile, and recurring maintenance',
    status: 'ACTIVE',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

/**
 * Returns user-configured category budgets or initial defaults.
 */
export function getEffectiveCategoryBudgets(settings?: UserSettings | null): CategoryBudget[] {
  if (settings?.vaultResetState === 'empty_reset') {
    return Array.isArray(settings.categoryBudgets) ? settings.categoryBudgets : [];
  }
  if (Array.isArray(settings?.categoryBudgets)) {
    return settings.categoryBudgets;
  }
  return DEFAULT_CATEGORY_BUDGETS;
}

/**
 * Calculates start and end dates for a given budget period and reference date.
 */
export function getBudgetPeriodDateRange(
  period: 'MONTHLY' | 'WEEKLY' | 'QUARTERLY' | 'YEARLY' | 'CUSTOM',
  refDate: Date = new Date(),
  customRange?: { startDate: string; endDate: string }
): { startDate: string; endDate: string; periodLabel: string } {
  if (period === 'CUSTOM' && customRange) {
    return {
      startDate: customRange.startDate,
      endDate: customRange.endDate,
      periodLabel: `${customRange.startDate} to ${customRange.endDate}`,
    };
  }

  const y = refDate.getFullYear();
  const m = refDate.getMonth();
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  if (period === 'WEEKLY') {
    // Current week: Monday to Sunday (non-mutating local calendar dates)
    const day = refDate.getDay();
    const diffToMonday = refDate.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(y, m, diffToMonday);
    const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    const startStr = fmt(monday);
    const endStr = fmt(sunday);
    return {
      startDate: startStr,
      endDate: endStr,
      periodLabel: `Week of ${startStr}`,
    };
  }

  if (period === 'QUARTERLY') {
    const q = Math.floor(m / 3);
    const qStartMonth = q * 3;
    const qEndMonth = qStartMonth + 2;
    const lastDayOfQ = new Date(y, qEndMonth + 1, 0).getDate();
    return {
      startDate: `${y}-${String(qStartMonth + 1).padStart(2, '0')}-01`,
      endDate: `${y}-${String(qEndMonth + 1).padStart(2, '0')}-${String(lastDayOfQ).padStart(2, '0')}`,
      periodLabel: `Q${q + 1} ${y}`,
    };
  }

  if (period === 'YEARLY') {
    return {
      startDate: `${y}-01-01`,
      endDate: `${y}-12-31`,
      periodLabel: `Full Year ${y}`,
    };
  }

  // Default: MONTHLY
  const lastDay = new Date(y, m + 1, 0).getDate();
  return {
    startDate: `${y}-${String(m + 1).padStart(2, '0')}-01`,
    endDate: `${y}-${String(m + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
    periodLabel: `${monthNames[m]} ${y}`,
  };
}

export const getBudgetPeriodDates = getBudgetPeriodDateRange;

export interface CalculateBudgetVsActualParams {
  budgets: CategoryBudget[];
  cashflowTransactions: CashflowTransaction[];
  categories?: TransactionCategory[];
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  periodLabel?: string;
  scheduledOccurrences?: ScheduledEventOccurrence[];
}

/**
 * Core calculation of Budget vs Actual performance.
 *
 * CRITICAL ACCOUNTING CONSTRAINTS:
 * 1. Read-only: Never modifies any balances, accounts, or Net Worth.
 * 2. Only counts CashflowTransaction.type === 'EXPENSE'.
 * 3. Never counts Income, Transfers, Credit Card Payments, or Settlements.
 * 4. For Smart Split, strictly counts the user's personal share (tx.amount / tx.splitDetails.myShare).
 * 5. Net spending reflects gross minus refunds and cashback.
 * 6. Upcoming scheduled occurrences are calculated separately as expected/projected, never actual.
 */
export function calculateBudgetVsActual({
  budgets,
  cashflowTransactions,
  categories = [],
  startDate,
  endDate,
  periodLabel = 'Current Period',
  scheduledOccurrences = [],
}: CalculateBudgetVsActualParams): BudgetVsActualResult[] {
  // Filter transactions strictly for the active period
  const periodTransactions = cashflowTransactions.filter((tx) => {
    return tx.date >= startDate && tx.date <= endDate;
  });

  return budgets.map((bgt) => {
    // Find all expense transactions matching this category
    const matchingTx = periodTransactions.filter((tx) => {
      // Must strictly be an EXPENSE transaction
      if (tx.type !== 'EXPENSE') return false;

      // Match by categoryId or case-insensitive categoryName fallback
      const catMatch =
        tx.categoryId === bgt.categoryId ||
        (tx.categoryName &&
          bgt.categoryName &&
          tx.categoryName.trim().toLowerCase() === bgt.categoryName.trim().toLowerCase());

      return catMatch;
    });

    let grossActual = 0;
    let refunds = 0;
    let cashback = 0;

    const sourceBreakdown = {
      creditCard: 0,
      bank: 0,
      cash: 0,
      wallet: 0,
    };

    // Subcategory mapping
    const subcategorySpendMap = new Map<string, number>();

    for (const tx of matchingTx) {
      // User's personal share is stored in tx.amount (which reflects splitDetails.myShare)
      const userShare = Number(tx.amount || 0);
      const txRefund = Number(tx.refundDetails?.totalRefunded || 0);
      const txCashback =
        tx.cashbackDetails?.enabled && tx.cashbackDetails.amount > 0
          ? Number(tx.cashbackDetails.amount)
          : 0;

      grossActual += userShare;
      refunds += txRefund;
      cashback += txCashback;

      const netTxSpend = Math.max(0, userShare - txRefund - txCashback);

      // Payment source breakdown (informational only)
      if (tx.paymentSourceType === 'credit_card') {
        sourceBreakdown.creditCard += netTxSpend;
      } else if (tx.paymentSourceType === 'bank') {
        sourceBreakdown.bank += netTxSpend;
      } else if (tx.paymentSourceType === 'cash') {
        sourceBreakdown.cash += netTxSpend;
      } else if (tx.paymentSourceType === 'wallet') {
        sourceBreakdown.wallet += netTxSpend;
      } else {
        sourceBreakdown.bank += netTxSpend;
      }

      // Track subcategory
      if (tx.subcategoryId) {
        subcategorySpendMap.set(
          tx.subcategoryId,
          (subcategorySpendMap.get(tx.subcategoryId) || 0) + netTxSpend
        );
      }
    }

    // Net actual spending = gross - refunds - cashback
    const netActual = Math.max(0, grossActual - refunds - cashback);
    const limitAmount = Number(bgt.limitAmount || 0);
    const remainingAmount = limitAmount - netActual;
    const utilizationPercentage =
      limitAmount > 0 ? Math.round((netActual / limitAmount) * 100) : 0;

    const warningThreshold = bgt.warningThresholdPercentage ?? 80;
    let status: 'UNDER_BUDGET' | 'NEAR_LIMIT' | 'OVER_BUDGET' = 'UNDER_BUDGET';

    if (utilizationPercentage >= 100) {
      status = 'OVER_BUDGET';
    } else if (utilizationPercentage >= warningThreshold) {
      status = 'NEAR_LIMIT';
    } else {
      status = 'UNDER_BUDGET';
    }

    // Upcoming scheduled expenses for this category in the same period
    const upcomingScheduled = scheduledOccurrences
      .filter((occ) => {
        const isExp = occ.type === 'EXPENSE';
        const isPending = occ.status === 'UPCOMING' || occ.status === 'DUE';
        const isCatMatch =
          occ.categoryId === bgt.categoryId ||
          (occ.name &&
            bgt.categoryName &&
            occ.name.toLowerCase().includes(bgt.categoryName.toLowerCase()));
        return isExp && isPending && isCatMatch;
      })
      .reduce((sum, occ) => sum + Number(occ.amount || 0), 0);

    const projectedSpending = netActual + upcomingScheduled;

    // Resolve subcategories with actuals and limits
    // Lookup full category definition from category registry
    const categoryDef = categories.find((c) => c.id === bgt.categoryId);
    const registeredSubcategories = categoryDef?.subcategories || [];

    // Combine configured subcategory budgets with registered subcategories that have spending
    const subcategoryResults: BudgetVsActualResult['subcategories'] = [];

    // 1. Configured subcategories on the budget
    if (bgt.subcategories && bgt.subcategories.length > 0) {
      for (const subBgt of bgt.subcategories) {
        const spent = subcategorySpendMap.get(subBgt.subcategoryId) || 0;
        const subLimit = Number(subBgt.limitAmount || 0);
        const subUtil = subLimit > 0 ? Math.round((spent / subLimit) * 100) : 0;
        const subRemaining = subLimit - spent;
        let subStatus: 'UNDER_BUDGET' | 'NEAR_LIMIT' | 'OVER_BUDGET' = 'UNDER_BUDGET';
        if (subUtil >= 100) subStatus = 'OVER_BUDGET';
        else if (subUtil >= warningThreshold) subStatus = 'NEAR_LIMIT';

        subcategoryResults.push({
          subcategoryId: subBgt.subcategoryId,
          subcategoryName: subBgt.subcategoryName,
          limitAmount: subLimit,
          actualAmount: spent,
          utilizationPercentage: subUtil,
          remainingAmount: subRemaining,
          status: subStatus,
        });
      }
    }

    // 2. Add other subcategories that had spending but weren't individually budgeted
    for (const [subId, spent] of subcategorySpendMap.entries()) {
      const alreadyIncluded = subcategoryResults.some((s) => s.subcategoryId === subId);
      if (!alreadyIncluded && spent > 0) {
        const regSub = registeredSubcategories.find((s) => s.id === subId);
        const subName = regSub?.name || 'Other / General';
        subcategoryResults.push({
          subcategoryId: subId,
          subcategoryName: subName,
          actualAmount: spent,
        });
      }
    }

    return {
      budgetId: bgt.id,
      categoryId: bgt.categoryId,
      categoryName: bgt.categoryName,
      period: bgt.period,
      periodLabel,
      startDate,
      endDate,
      limitAmount,
      grossActual,
      refunds,
      cashback,
      netActual,
      remainingAmount,
      utilizationPercentage,
      status,
      isOverBudget: status === 'OVER_BUDGET',
      isNearLimit: status === 'NEAR_LIMIT',
      upcomingScheduled,
      projectedSpending,
      paymentSourceBreakdown: sourceBreakdown,
      subcategories: subcategoryResults,
    };
  });
}

/**
 * Extracts active alerts for budgets that are NEAR_LIMIT or OVER_BUDGET.
 * Strictly based on actual recorded Cashflow transactions.
 */
export function getBudgetAlerts(results: BudgetVsActualResult[]): BudgetAlert[] {
  const alerts: BudgetAlert[] = [];

  for (const res of results) {
    if (res.isOverBudget) {
      alerts.push({
        id: `alert_over_${res.budgetId}`,
        budgetId: res.budgetId,
        categoryId: res.categoryId,
        categoryName: res.categoryName,
        type: 'EXCEEDED',
        message: `${res.categoryName} is over budget by ₹${Math.abs(res.remainingAmount).toLocaleString('en-IN')} (${res.utilizationPercentage}% spent of ₹${res.limitAmount.toLocaleString('en-IN')})`,
        limitAmount: res.limitAmount,
        actualAmount: res.netActual,
        utilizationPercentage: res.utilizationPercentage,
      });
    } else if (res.isNearLimit) {
      alerts.push({
        id: `alert_near_${res.budgetId}`,
        budgetId: res.budgetId,
        categoryId: res.categoryId,
        categoryName: res.categoryName,
        type: 'WARNING',
        message: `${res.categoryName} has reached ${res.utilizationPercentage}% of budget (₹${res.remainingAmount.toLocaleString('en-IN')} remaining of ₹${res.limitAmount.toLocaleString('en-IN')})`,
        limitAmount: res.limitAmount,
        actualAmount: res.netActual,
        utilizationPercentage: res.utilizationPercentage,
      });
    }
  }

  return alerts;
}
