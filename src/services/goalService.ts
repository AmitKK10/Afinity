import {
  FinancialGoal,
  GoalContributionDetails,
  GoalWithProgress,
  GoalContributionRecord,
  CashflowTransaction,
  UserSettings,
} from '../types';

export const DEFAULT_FINANCIAL_GOALS: FinancialGoal[] = [
  {
    id: 'goal_emergency_fund',
    name: 'Emergency Fund',
    targetAmount: 100000,
    baselineAmount: 25000,
    targetDate: '2026-12-31',
    category: 'EMERGENCY',
    color: '#10b981',
    icon: 'ShieldCheck',
    notes: '6 months of essential survival expenses kept liquid for emergencies',
    status: 'ACTIVE',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'goal_vacation_travel',
    name: 'Annual Travel & Vacation',
    targetAmount: 50000,
    baselineAmount: 10000,
    targetDate: '2026-10-31',
    category: 'TRAVEL',
    color: '#06b6d4',
    icon: 'Plane',
    notes: 'Year-end holiday getaway & flight bookings',
    status: 'ACTIVE',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'goal_tech_upgrade',
    name: 'Tech & Workstation Upgrade',
    targetAmount: 75000,
    baselineAmount: 15000,
    targetDate: '2026-11-30',
    category: 'PURCHASE',
    color: '#8b5cf6',
    icon: 'Laptop',
    notes: 'High-performance laptop and dual-monitor setup',
    status: 'ACTIVE',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'goal_wealth_corpus',
    name: 'Long-Term Wealth Corpus',
    targetAmount: 500000,
    baselineAmount: 120000,
    targetDate: '2027-12-31',
    category: 'INVESTMENT',
    color: '#f59e0b',
    icon: 'TrendingUp',
    notes: 'Compounding equity & SIP growth fund',
    status: 'ACTIVE',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

/**
 * Returns user-configured financial goals or the defaults if none are set.
 */
export const getEffectiveFinancialGoals = (settings?: UserSettings | null): FinancialGoal[] => {
  if (settings?.vaultResetState === 'empty_reset') {
    return Array.isArray(settings.financialGoals) ? settings.financialGoals : [];
  }
  if (Array.isArray(settings?.financialGoals)) {
    return settings.financialGoals;
  }
  return DEFAULT_FINANCIAL_GOALS;
};

/**
 * Calculates real-time progress for a single financial goal against actual Cashflow transactions.
 * Accounting safe: only includes explicit goal allocations from real Cashflow transactions.
 */
export const calculateGoalProgress = (
  goal: FinancialGoal,
  transactions: CashflowTransaction[]
): GoalWithProgress => {
  // Filter transactions that explicitly allocated money to this goal
  const matchingTransactions = transactions.filter(
    (tx) =>
      tx.balanceImpactMode !== 'TRACKING_ONLY' &&
      tx.goalContributionDetails &&
      tx.goalContributionDetails.goalId === goal.id &&
      tx.goalContributionDetails.contributionAmount > 0
  );

  const contributions: GoalContributionRecord[] = matchingTransactions
    .map((tx) => ({
      transactionId: tx.id,
      transactionDate: tx.date,
      transactionDescription:
        tx.description ||
        tx.merchant ||
        tx.subcategoryName ||
        `${tx.paymentSourceName || 'Account'} Income`,
      amount: tx.goalContributionDetails!.contributionAmount,
    }))
    .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate));

  const cashflowContributionsTotal = contributions.reduce(
    (acc, curr) => acc + curr.amount,
    0
  );

  const baseline = Number(goal.baselineAmount || 0);
  const totalProgress = Math.round((baseline + cashflowContributionsTotal) * 100) / 100;
  const target = Number(goal.targetAmount || 0);
  const remainingAmount = Math.max(0, Math.round((target - totalProgress) * 100) / 100);
  const percentage =
    target > 0 ? Math.min(100, Math.round((totalProgress / target) * 100)) : 0;
  const isAchieved = totalProgress >= target;

  return {
    ...goal,
    cashflowContributionsTotal,
    totalProgress,
    remainingAmount,
    percentage,
    isAchieved,
    contributions,
  };
};

/**
 * Calculates progress for all configured financial goals.
 */
export const calculateAllGoalsProgress = (
  goals: FinancialGoal[],
  transactions: CashflowTransaction[]
): GoalWithProgress[] => {
  return goals.map((g) => calculateGoalProgress(g, transactions));
};

/**
 * Validates a goal contribution input.
 */
export const validateGoalContribution = (
  incomeAmount: number,
  contributionAmount: number
): { isValid: boolean; error?: string } => {
  if (isNaN(contributionAmount) || contributionAmount <= 0) {
    return {
      isValid: false,
      error: 'Contribution amount must be greater than ₹0',
    };
  }

  if (contributionAmount > incomeAmount) {
    return {
      isValid: false,
      error: `Contribution amount cannot exceed the income amount of ₹${incomeAmount.toLocaleString('en-IN')}`,
    };
  }

  return { isValid: true };
};
