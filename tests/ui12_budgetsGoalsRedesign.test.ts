import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  calculateBudgetVsActual,
  getBudgetAlerts,
  getBudgetPeriodDateRange,
} from '../src/services/budgetService';
import {
  calculateAllGoalsProgress,
  calculateGoalProgress,
  validateGoalContribution,
} from '../src/services/goalService';
import {
  computeBudgetAggregateMetrics,
  computeBudgetStatusMeta,
  computeCombinedGoalProgress,
  computeDailySpendingGuidance,
  computeGoalMilestones,
  computeGoalPlanningGuidance,
  computeGoalStatusMeta,
  findDuplicateActiveBudget,
  groupGoalsByTimeline,
  sanitizeBudgetDisplayMode,
  sanitizeGoalDisplayMode,
  shiftMonthPeriod,
} from '../src/utils/budgetGoalStudio';
import type {
  CashflowTransaction,
  CategoryBudget,
  FinancialGoal,
  TransactionCategory,
} from '../src/types';

function makeTx(partial: Partial<CashflowTransaction> & Pick<CashflowTransaction, 'id' | 'type' | 'amount' | 'date'>): CashflowTransaction {
  return {
    categoryId: 'cat_food',
    categoryName: 'Food & Dining',
    subcategoryId: 'sub_rest',
    subcategoryName: 'Restaurant',
    paymentSourceType: 'bank',
    paymentSourceId: 'bank_1',
    paymentSourceName: 'Primary Bank',
    balanceImpactMode: 'LINKED_ACCOUNTING',
    createdAt: '2026-02-01T00:00:00.000Z',
    updatedAt: '2026-02-01T00:00:00.000Z',
    ...partial,
  };
}

const SAMPLE_CATEGORIES: TransactionCategory[] = [
  {
    id: 'cat_food',
    name: 'Food & Dining',
    type: 'EXPENSE',
    color: '#f97316',
    icon: 'Utensils',
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    subcategories: [
      { id: 'sub_rest', name: 'Restaurant', categoryId: 'cat_food', categoryType: 'EXPENSE', status: 'active', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' },
      { id: 'sub_groc', name: 'Groceries', categoryId: 'cat_food', categoryType: 'EXPENSE', status: 'active', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' },
      { id: 'sub_cafe', name: 'Cafe', categoryId: 'cat_food', categoryType: 'EXPENSE', status: 'active', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' },
    ],
  },
];

const FOOD_BUDGET: CategoryBudget = {
  id: 'bgt_food',
  categoryId: 'cat_food',
  categoryName: 'Food & Dining',
  period: 'MONTHLY',
  limitAmount: 5000,
  warningThresholdPercentage: 80,
  subcategories: [
    { subcategoryId: 'sub_rest', subcategoryName: 'Restaurant', limitAmount: 2500 },
    { subcategoryId: 'sub_groc', subcategoryName: 'Groceries', limitAmount: 2500 },
  ],
  status: 'ACTIVE',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

// ── Period Boundaries & Non-Mutating WEEKLY Fix ─────────────────────────────

test('UI 12: WEEKLY period range does not mutate refDate and returns local calendar dates', () => {
  const ref = new Date(2026, 1, 18); // Wed, Feb 18, 2026 local
  const originalTime = ref.getTime();
  const range = getBudgetPeriodDateRange('WEEKLY', ref);

  assert.equal(ref.getTime(), originalTime, 'refDate must not be mutated');
  assert.equal(range.startDate, '2026-02-16'); // Monday
  assert.equal(range.endDate, '2026-02-22'); // Sunday
});

test('UI 12: shiftMonthPeriod handles February standard vs leap year accurately', () => {
  const feb2026 = shiftMonthPeriod(2026, 2, -1); // March 2026 - 1 => Feb 2026
  assert.equal(feb2026.startDate, '2026-02-01');
  assert.equal(feb2026.endDate, '2026-02-28');
  assert.equal(feb2026.daysInMonth, 28);

  const feb2024 = shiftMonthPeriod(2024, 0, 1); // Jan 2024 + 1 => Feb 2024 (leap)
  assert.equal(feb2024.startDate, '2024-02-01');
  assert.equal(feb2024.endDate, '2024-02-29');
  assert.equal(feb2024.daysInMonth, 29);

  const decToJan = shiftMonthPeriod(2025, 11, 1);
  assert.equal(decToJan.year, 2026);
  assert.equal(decToJan.monthIdx, 0);
  assert.equal(decToJan.startDate, '2026-01-01');
  assert.equal(decToJan.endDate, '2026-01-31');
});

// ── Budget Accounting Accuracy & Non-Double-Counting ────────────────────────

test('UI 12: Budget counts eligible expenses once, handles refunds/cashback/Smart Split/Tracking Only, excludes non-expenses', () => {
  const transactions: CashflowTransaction[] = [
    // Eligible restaurant expense: ₹2,000 with ₹500 refund & ₹100 cashback => net ₹1,400
    makeTx({
      id: 'tx_rest',
      type: 'EXPENSE',
      amount: 2000,
      date: '2026-02-05',
      subcategoryId: 'sub_rest',
      subcategoryName: 'Restaurant',
      refundDetails: {
        totalRefunded: 500,
        remainingRefundable: 1500,
        refunds: [],
      },
      cashbackDetails: {
        enabled: true,
        amount: 100,
        destinationType: 'bank',
        destinationId: 'bank_1',
        destinationName: 'Primary Bank',
      },
      paymentSourceType: 'credit_card',
      paymentSourceName: 'Sapphire CC',
    }),
    // Smart Split grocery expense: user personal share is ₹600 (gross ₹1,800)
    makeTx({
      id: 'tx_split',
      type: 'EXPENSE',
      amount: 600,
      date: '2026-02-08',
      subcategoryId: 'sub_groc',
      subcategoryName: 'Groceries',
      isSplit: true,
      splitDetails: {
        isSplit: true,
        totalAmount: 1800,
        myShare: 600,
        theirShare: 1200,
        participants: [],
      },
    }),
    // Unbudgeted subcategory expense (Cafe): ₹400
    makeTx({
      id: 'tx_cafe',
      type: 'EXPENSE',
      amount: 400,
      date: '2026-02-10',
      subcategoryId: 'sub_cafe',
      subcategoryName: 'Cafe',
      paymentSourceType: 'wallet',
    }),
    // Tracking-only historical expense: ₹500 (still reported in budget actuals)
    makeTx({
      id: 'tx_hist',
      type: 'EXPENSE',
      amount: 500,
      date: '2026-02-11',
      subcategoryId: 'sub_rest',
      subcategoryName: 'Restaurant',
      balanceImpactMode: 'TRACKING_ONLY',
      source: 'MONEY_MANAGER',
    }),
    // Excluded types (must NEVER count against Food budget):
    makeTx({ id: 'tx_inc', type: 'INCOME', amount: 15000, date: '2026-02-01' }),
    makeTx({ id: 'tx_tr', type: 'TRANSFER', amount: 3000, date: '2026-02-02' }),
    makeTx({ id: 'tx_cc', type: 'CARD_PAYMENT', amount: 4000, date: '2026-02-03' }),
    makeTx({ id: 'tx_inv', type: 'INVESTMENT', amount: 5000, date: '2026-02-04' }),
    // Outside date range (must NOT count):
    makeTx({ id: 'tx_prev', type: 'EXPENSE', amount: 9999, date: '2026-01-31' }),
  ];

  const [res] = calculateBudgetVsActual({
    budgets: [FOOD_BUDGET],
    cashflowTransactions: transactions,
    categories: SAMPLE_CATEGORIES,
    startDate: '2026-02-01',
    endDate: '2026-02-28',
    periodLabel: 'February 2026',
  });

  // Gross = 2000 + 600 + 400 + 500 = 3500; refunds = 500; cashback = 100 => net = 2900
  assert.equal(res.grossActual, 3500);
  assert.equal(res.refunds, 500);
  assert.equal(res.cashback, 100);
  assert.equal(res.netActual, 2900);
  assert.equal(res.remainingAmount, 2100);

  // Parent netActual MUST equal sum of subcategories without double counting
  const subTotal = res.subcategories.reduce((sum, s) => sum + s.actualAmount, 0);
  assert.equal(subTotal, res.netActual);
  const restSub = res.subcategories.find((s) => s.subcategoryId === 'sub_rest');
  const cafeSub = res.subcategories.find((s) => s.subcategoryId === 'sub_cafe');
  assert.equal(restSub?.actualAmount, 1900); // 1400 + 500
  assert.equal(cafeSub?.actualAmount, 400);
  assert.equal(cafeSub?.limitAmount ?? 0, 0);
});

test('UI 12: Overspending 120% produces EXCEEDED_BUDGET status meta and alert', () => {
  const [res] = calculateBudgetVsActual({
    budgets: [FOOD_BUDGET],
    cashflowTransactions: [
      makeTx({ id: 'tx_big', type: 'EXPENSE', amount: 6000, date: '2026-02-10' }),
    ],
    categories: SAMPLE_CATEGORIES,
    startDate: '2026-02-01',
    endDate: '2026-02-28',
    periodLabel: 'February 2026',
  });

  assert.equal(res.utilizationPercentage, 120);
  assert.equal(res.remainingAmount, -1000);
  assert.equal(res.isOverBudget, true);

  const statusMeta = computeBudgetStatusMeta(res, 80);
  assert.equal(statusMeta.key, 'EXCEEDED_BUDGET');
  assert.equal(statusMeta.label, 'Exceeded Budget');

  const alerts = getBudgetAlerts([res]);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].type, 'EXCEEDED');
  assert.equal(alerts[0].utilizationPercentage, 120);

  const agg = computeBudgetAggregateMetrics([res]);
  assert.equal(agg.overBudgetCount, 1);
  assert.equal(agg.totalRemaining, -1000);
});

test('UI 12: Zero-spending budget shows NO_SPENDING and duplicate guard detects active match', () => {
  const [res] = calculateBudgetVsActual({
    budgets: [FOOD_BUDGET],
    cashflowTransactions: [],
    categories: SAMPLE_CATEGORIES,
    startDate: '2026-02-01',
    endDate: '2026-02-28',
    periodLabel: 'February 2026',
  });
  assert.equal(res.netActual, 0);
  assert.equal(computeBudgetStatusMeta(res, 80).key, 'NO_SPENDING');

  assert.ok(findDuplicateActiveBudget([FOOD_BUDGET], 'cat_food'));
  assert.equal(findDuplicateActiveBudget([FOOD_BUDGET], 'cat_food', 'bgt_food'), undefined);
  assert.equal(findDuplicateActiveBudget([FOOD_BUDGET], 'cat_other'), undefined);
});

test('UI 12: Daily spending guidance handles active, last day, exceeded, zero, past, future, and invalid periods', () => {
  const active = computeDailySpendingGuidance({
    remainingAmount: 1000,
    startDate: '2026-02-01',
    endDate: '2026-02-10',
    today: new Date(2026, 1, 6), // 5 days inclusive (6,7,8,9,10)
  });
  assert.equal(active.state, 'ACTIVE');
  assert.equal(active.remainingDays, 5);
  assert.equal(active.dailyAllowance, 200);

  const lastDay = computeDailySpendingGuidance({
    remainingAmount: 450,
    startDate: '2026-02-01',
    endDate: '2026-02-28',
    today: new Date(2026, 1, 28),
  });
  assert.equal(lastDay.state, 'LAST_DAY');
  assert.equal(lastDay.dailyAllowance, 450);

  const exceeded = computeDailySpendingGuidance({
    remainingAmount: -200,
    startDate: '2026-02-01',
    endDate: '2026-02-28',
    today: new Date(2026, 1, 10),
  });
  assert.equal(exceeded.state, 'EXCEEDED');
  assert.equal(exceeded.dailyAllowance, 0);

  const zero = computeDailySpendingGuidance({
    remainingAmount: 0,
    startDate: '2026-02-01',
    endDate: '2026-02-28',
    today: new Date(2026, 1, 10),
  });
  assert.equal(zero.state, 'ZERO_REMAINING');

  const ended = computeDailySpendingGuidance({
    remainingAmount: 500,
    startDate: '2026-01-01',
    endDate: '2026-01-31',
    today: new Date(2026, 1, 10),
  });
  assert.equal(ended.state, 'PERIOD_ENDED');
  assert.equal(ended.dailyAllowance, null);

  const future = computeDailySpendingGuidance({
    remainingAmount: 3000,
    startDate: '2026-03-01',
    endDate: '2026-03-30',
    today: new Date(2026, 1, 10),
  });
  assert.equal(future.state, 'FUTURE_PERIOD');
  assert.equal(future.dailyAllowance, 100);

  const invalid = computeDailySpendingGuidance({
    remainingAmount: 1000,
    startDate: '2026-02-20',
    endDate: '2026-02-10',
  });
  assert.equal(invalid.state, 'INVALID_PERIOD');
  assert.equal(invalid.dailyAllowance, null);
});

// ── Financial Ambition Studio & Goal Accounting ─────────────────────────────

test('UI 12: Income ₹15,000 with ₹3,000 goal attribution credits goal once and ignores Tracking Only income', () => {
  const goal: FinancialGoal = {
    id: 'goal_emergency',
    name: 'Emergency Fund',
    category: 'EMERGENCY',
    targetAmount: 10000,
    baselineAmount: 2000,
    status: 'ACTIVE',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  const txs: CashflowTransaction[] = [
    makeTx({
      id: 'tx_salary',
      type: 'INCOME',
      amount: 15000,
      date: '2026-02-01',
      categoryId: 'cat_inc',
      categoryName: 'Salary',
      balanceImpactMode: 'LINKED_ACCOUNTING',
      goalContributionDetails: {
        goalId: 'goal_emergency',
        goalName: 'Emergency Fund',
        contributionAmount: 3000,
      },
    }),
    // Tracking-only income with goal metadata MUST be ignored
    makeTx({
      id: 'tx_hist_inc',
      type: 'INCOME',
      amount: 20000,
      date: '2026-02-02',
      categoryId: 'cat_inc',
      categoryName: 'Legacy Salary',
      balanceImpactMode: 'TRACKING_ONLY',
      goalContributionDetails: {
        goalId: 'goal_emergency',
        goalName: 'Emergency Fund',
        contributionAmount: 5000,
      },
    }),
  ];

  const progress = calculateGoalProgress(goal, txs);
  assert.equal(progress.baselineAmount, 2000);
  assert.equal(progress.cashflowContributionsTotal, 3000);
  assert.equal(progress.totalProgress, 5000);
  assert.equal(progress.remainingAmount, 5000);
  assert.equal(progress.percentage, 50);
  assert.equal(progress.contributions.length, 1);

  assert.equal(validateGoalContribution(15000, 3000).isValid, true);
  assert.equal(validateGoalContribution(15000, 16000).isValid, false);
  assert.equal(validateGoalContribution(15000, 0).isValid, false);
});

test('UI 12: Combined goal ratio uses sum(progress)/sum(target), never mean of percentages, and distinguishes exceeded vs achieved', () => {
  const g1: FinancialGoal = {
    id: 'g1',
    name: 'Small Goal',
    category: 'TRAVEL',
    targetAmount: 1000,
    baselineAmount: 1200, // 120% exceeded
    status: 'ACTIVE',
    createdAt: '',
    updatedAt: '',
  };
  const g2: FinancialGoal = {
    id: 'g2',
    name: 'Large Goal',
    category: 'INVESTMENT',
    targetAmount: 99000,
    baselineAmount: 0, // 0%
    status: 'ACTIVE',
    createdAt: '',
    updatedAt: '',
  };
  const g3: FinancialGoal = {
    id: 'g3',
    name: 'Exact Goal',
    category: 'PURCHASE',
    targetAmount: 5000,
    baselineAmount: 5000, // 100% exact
    status: 'ACTIVE',
    createdAt: '',
    updatedAt: '',
  };

  const results = calculateAllGoalsProgress([g1, g2, g3], []);
  const combined = computeCombinedGoalProgress(results);
  // 6200 / 105000 = 5.9% -> rounds to 6% (NOT mean of 100%, 0%, 100% = 67%!)
  assert.equal(combined.totalTarget, 105000);
  assert.equal(combined.totalProgress, 6200);
  assert.equal(combined.overallPercentage, 6);
  assert.equal(combined.completedCount, 2);
  assert.equal(combined.activeCount, 1);

  const metaExceeded = computeGoalStatusMeta(results[0]);
  assert.equal(metaExceeded.key, 'EXCEEDED');
  assert.equal(metaExceeded.overTargetAmount, 200);

  const metaExact = computeGoalStatusMeta(results[2]);
  assert.equal(metaExact.key, 'ACHIEVED');
  assert.equal(metaExact.overTargetAmount, 0);
});

test('UI 12: Goal planning guidance and timeline grouping handle edge cases honestly', () => {
  const completed = computeGoalPlanningGuidance({
    targetAmount: 10000,
    totalProgress: 10000,
    targetDate: '2026-12-31',
    today: new Date(2026, 1, 1),
  });
  assert.equal(completed.state, 'COMPLETED');

  const open = computeGoalPlanningGuidance({
    targetAmount: 10000,
    totalProgress: 2000,
  });
  assert.equal(open.state, 'NO_TARGET_DATE');
  assert.equal(open.requiredMonthlyAllocation, null);

  const past = computeGoalPlanningGuidance({
    targetAmount: 10000,
    totalProgress: 2000,
    targetDate: '2025-12-31',
    today: new Date(2026, 1, 1),
  });
  assert.equal(past.state, 'PAST_DUE');
  assert.equal(past.requiredMonthlyAllocation, null);

  const onPlan = computeGoalPlanningGuidance({
    targetAmount: 12000,
    totalProgress: 0,
    targetDate: '2026-08-01',
    today: new Date(2026, 1, 1),
  });
  assert.equal(onPlan.state, 'ON_PLAN');
  assert.ok((onPlan.requiredMonthlyAllocation || 0) > 0);

  const milestones = computeGoalMilestones(55);
  assert.deepEqual(
    milestones.map((m) => m.reached),
    [true, true, false, false]
  );

  const grouped = groupGoalsByTimeline(
    calculateAllGoalsProgress(
      [
        { id: 'a', name: 'Overdue', category: 'SAVINGS', targetAmount: 1000, baselineAmount: 0, targetDate: '2025-10-01', status: 'ACTIVE', createdAt: '', updatedAt: '' },
        { id: 'b', name: 'Q3', category: 'TRAVEL', targetAmount: 1000, baselineAmount: 0, targetDate: '2026-08-15', status: 'ACTIVE', createdAt: '', updatedAt: '' },
        { id: 'c', name: 'Open', category: 'OTHER', targetAmount: 1000, baselineAmount: 0, status: 'ACTIVE', createdAt: '', updatedAt: '' },
        { id: 'd', name: 'Done', category: 'EMERGENCY', targetAmount: 1000, baselineAmount: 1000, status: 'ACTIVE', createdAt: '', updatedAt: '' },
      ],
      []
    ),
    new Date(2026, 1, 1)
  );
  assert.deepEqual(
    grouped.map((g) => g.key),
    ['past_due', '2026-Q3', 'open_timeline', 'completed']
  );
});

// ── Display Mode Sanitization & Static V3 Hygiene ───────────────────────────

test('UI 12: Display mode sanitizers fall back safely for corrupted values', () => {
  assert.equal(sanitizeBudgetDisplayMode('ledger'), 'ledger');
  assert.equal(sanitizeBudgetDisplayMode('groups'), 'groups');
  assert.equal(sanitizeBudgetDisplayMode('focus'), 'focus');
  assert.equal(sanitizeBudgetDisplayMode('__invalid__'), 'intelligence');
  assert.equal(sanitizeBudgetDisplayMode(null), 'intelligence');

  assert.equal(sanitizeGoalDisplayMode('ledger'), 'ledger');
  assert.equal(sanitizeGoalDisplayMode('timeline'), 'timeline');
  assert.equal(sanitizeGoalDisplayMode('completed'), 'completed');
  assert.equal(sanitizeGoalDisplayMode(42), 'collection');
});

test('UI 12: Static hygiene across all Budget & Goal modules (no native dialogs, legacy dark classes, pulse/bounce, or undefined tokens)', () => {
  const files = [
    'src/components/cashflow/BudgetCommandCenterModal.tsx',
    'src/components/cashflow/CategoryBudgetFormModal.tsx',
    'src/components/cashflow/BudgetProgressCard.tsx',
    'src/components/cashflow/FinancialGoalsHubModal.tsx',
    'src/components/cashflow/FinancialGoalFormModal.tsx',
    'src/components/cashflow/FinancialGoalsCard.tsx',
    'src/components/dashboard/BudgetHealthHomeCard.tsx',
    'src/components/dashboard/FinancialGoalsHomeCard.tsx',
    'src/utils/budgetGoalStudio.ts',
  ];

  const forbiddenPatterns: Array<{ label: string; regex: RegExp }> = [
    { label: 'native alert/confirm/prompt', regex: /\b(?:window\.)?(?:alert|confirm|prompt)\s*\(/ },
    { label: 'hardcoded slate-900/950 dark bg', regex: /\bbg-(?:slate|gray|zinc)-9(?:00|50)\b/ },
    { label: 'hardcoded amber/emerald/rose/cyan/teal dark bg', regex: /\bbg-(?:amber|emerald|rose|cyan|teal)-9(?:00|50)\b/ },
    { label: 'animate-pulse or animate-bounce', regex: /\banimate-(?:pulse|bounce)\b/ },
    { label: 'undefined token --color-bg-app', regex: /--color-bg-app\b/ },
    { label: 'undefined token --color-accent-soft', regex: /--color-accent-soft\b/ },
    { label: 'undefined token --color-accent-contrast', regex: /--color-accent-contrast\b/ },
  ];

  for (const relPath of files) {
    const content = fs.readFileSync(path.resolve(relPath), 'utf8');
    for (const rule of forbiddenPatterns) {
      assert.equal(
        rule.regex.test(content),
        false,
        `${relPath} must not contain ${rule.label}`
      );
    }
  }

  // Ensure BudgetCommandCenterModal never renders raw alt.message (Privacy Mode safety)
  const budgetCenterSrc = fs.readFileSync(
    path.resolve('src/components/cashflow/BudgetCommandCenterModal.tsx'),
    'utf8'
  );
  assert.equal(/alt\.message\b/.test(budgetCenterSrc), false);
});
