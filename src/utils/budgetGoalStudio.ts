import type {
  BudgetVsActualResult,
  CategoryBudget,
  FinancialGoalCategory,
  GoalWithProgress,
} from '../types';

// ── Display Mode Persistence (UI Preferences Only) ──────────────────────────

export type BudgetDisplayMode = 'intelligence' | 'ledger' | 'groups' | 'focus';
export type GoalDisplayMode = 'collection' | 'ledger' | 'timeline' | 'completed';

const BUDGET_DISPLAY_MODE_KEY = 'afinity_budget_display_mode';
const GOAL_DISPLAY_MODE_KEY = 'afinity_goal_display_mode';

const VALID_BUDGET_MODES: readonly BudgetDisplayMode[] = [
  'intelligence',
  'ledger',
  'groups',
  'focus',
];

const VALID_GOAL_MODES: readonly GoalDisplayMode[] = [
  'collection',
  'ledger',
  'timeline',
  'completed',
];

export function sanitizeBudgetDisplayMode(raw: unknown): BudgetDisplayMode {
  if (typeof raw === 'string' && (VALID_BUDGET_MODES as readonly string[]).includes(raw)) {
    return raw as BudgetDisplayMode;
  }
  return 'intelligence';
}

export function loadBudgetDisplayMode(): BudgetDisplayMode {
  try {
    return sanitizeBudgetDisplayMode(localStorage.getItem(BUDGET_DISPLAY_MODE_KEY));
  } catch {
    return 'intelligence';
  }
}

export function saveBudgetDisplayMode(mode: BudgetDisplayMode): void {
  try {
    localStorage.setItem(BUDGET_DISPLAY_MODE_KEY, sanitizeBudgetDisplayMode(mode));
  } catch {
    // Ignore storage quota/access failures
  }
}

export function sanitizeGoalDisplayMode(raw: unknown): GoalDisplayMode {
  if (typeof raw === 'string' && (VALID_GOAL_MODES as readonly string[]).includes(raw)) {
    return raw as GoalDisplayMode;
  }
  return 'collection';
}

export function loadGoalDisplayMode(): GoalDisplayMode {
  try {
    return sanitizeGoalDisplayMode(localStorage.getItem(GOAL_DISPLAY_MODE_KEY));
  } catch {
    return 'collection';
  }
}

export function saveGoalDisplayMode(mode: GoalDisplayMode): void {
  try {
    localStorage.setItem(GOAL_DISPLAY_MODE_KEY, sanitizeGoalDisplayMode(mode));
  } catch {
    // Ignore storage quota/access failures
  }
}

// ── Local Calendar Date Arithmetic (Timezone-Safe) ──────────────────────────

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const SHORT_MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function formatLocalDateYYYYMMDD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDateYYYYMMDD(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [yStr, mStr, dStr] = dateStr.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  const parsed = new Date(y, m - 1, d);
  if (
    parsed.getFullYear() !== y ||
    parsed.getMonth() !== m - 1 ||
    parsed.getDate() !== d
  ) {
    return null;
  }
  return parsed;
}

export function shiftMonthPeriod(
  year: number,
  monthIdx: number,
  delta: number
): {
  year: number;
  monthIdx: number;
  startDate: string;
  endDate: string;
  periodLabel: string;
  shortLabel: string;
  daysInMonth: number;
} {
  const anchor = new Date(year, monthIdx + delta, 1);
  const y = anchor.getFullYear();
  const m = anchor.getMonth();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const startDate = `${y}-${String(m + 1).padStart(2, '0')}-01`;
  const endDate = `${y}-${String(m + 1).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;
  return {
    year: y,
    monthIdx: m,
    startDate,
    endDate,
    periodLabel: `${MONTH_NAMES[m]} ${y}`,
    shortLabel: `${SHORT_MONTH_NAMES[m]} ${y}`,
    daysInMonth,
  };
}

// ── Round helper (paise-safe) ───────────────────────────────────────────────

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

// ── Budget Status, Aggregates & Daily Allowance Guidance ────────────────────

export type BudgetStatusKey =
  | 'NO_SPENDING'
  | 'WITHIN_BUDGET'
  | 'APPROACHING_LIMIT'
  | 'FULLY_UTILIZED'
  | 'EXCEEDED_BUDGET';

export interface BudgetStatusMeta {
  key: BudgetStatusKey;
  label: string;
  shortLabel: string;
  colorVar: string;
  softBgVar: string;
  borderVar: string;
  rank: number; // higher = needs attention sooner
}

export function computeBudgetStatusMeta(
  result: Pick<BudgetVsActualResult, 'netActual' | 'limitAmount' | 'utilizationPercentage'>,
  warningThreshold = 80
): BudgetStatusMeta {
  const net = roundCurrency(result.netActual);
  const limit = roundCurrency(result.limitAmount);
  const pct = limit > 0 ? (net / limit) * 100 : 0;

  if (net > limit && limit > 0) {
    return {
      key: 'EXCEEDED_BUDGET',
      label: 'Exceeded Budget',
      shortLabel: 'Exceeded',
      colorVar: 'var(--color-negative)',
      softBgVar: 'var(--color-negative-soft)',
      borderVar: 'var(--color-negative-border)',
      rank: 4,
    };
  }

  if (limit > 0 && Math.abs(net - limit) < 0.005) {
    return {
      key: 'FULLY_UTILIZED',
      label: 'Fully Utilized',
      shortLabel: 'At Limit',
      colorVar: 'var(--color-warning)',
      softBgVar: 'var(--color-warning-soft)',
      borderVar: 'var(--color-warning-border)',
      rank: 3,
    };
  }

  if (pct >= warningThreshold && net > 0) {
    return {
      key: 'APPROACHING_LIMIT',
      label: 'Approaching Limit',
      shortLabel: 'Approaching',
      colorVar: 'var(--color-warning)',
      softBgVar: 'var(--color-warning-soft)',
      borderVar: 'var(--color-warning-border)',
      rank: 2,
    };
  }

  if (net <= 0) {
    return {
      key: 'NO_SPENDING',
      label: 'No Spending',
      shortLabel: 'No Spend',
      colorVar: 'var(--color-text-muted)',
      softBgVar: 'var(--color-bg-subtle)',
      borderVar: 'var(--color-border-subtle)',
      rank: 0,
    };
  }

  return {
    key: 'WITHIN_BUDGET',
    label: 'Within Budget',
    shortLabel: 'Within Limit',
    colorVar: 'var(--color-positive)',
    softBgVar: 'var(--color-positive-soft)',
    borderVar: 'var(--color-positive-border)',
    rank: 1,
  };
}

export interface DailySpendingGuidance {
  state: 'ACTIVE' | 'LAST_DAY' | 'EXCEEDED' | 'ZERO_REMAINING' | 'PERIOD_ENDED' | 'FUTURE_PERIOD' | 'INVALID_PERIOD';
  dailyAllowance: number | null;
  remainingDays: number;
  label: string;
  detail: string;
}

/**
 * Pure arithmetic daily spending planning guide for a budget period.
 * Never fabricates predictions or averages historical behavior.
 */
export function computeDailySpendingGuidance(params: {
  remainingAmount: number;
  startDate: string;
  endDate: string;
  today?: Date;
}): DailySpendingGuidance {
  const { remainingAmount, startDate, endDate } = params;
  const start = parseLocalDateYYYYMMDD(startDate);
  const end = parseLocalDateYYYYMMDD(endDate);
  const now = params.today ?? new Date();
  const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (!start || !end || end < start) {
    return {
      state: 'INVALID_PERIOD',
      dailyAllowance: null,
      remainingDays: 0,
      label: 'Custom period',
      detail: 'Select a valid start and end date to calculate daily guidance.',
    };
  }

  const msPerDay = 86_400_000;
  const remaining = roundCurrency(remainingAmount);

  if (todayLocal > end) {
    return {
      state: 'PERIOD_ENDED',
      dailyAllowance: null,
      remainingDays: 0,
      label: 'Period ended',
      detail: 'This budget period is closed; figures reflect recorded spending.',
    };
  }

  if (remaining < 0) {
    return {
      state: 'EXCEEDED',
      dailyAllowance: 0,
      remainingDays: Math.max(0, Math.floor((end.getTime() - todayLocal.getTime()) / msPerDay) + 1),
      label: 'Limit exceeded',
      detail: 'No remaining allowance in this budget period.',
    };
  }

  if (remaining === 0) {
    return {
      state: 'ZERO_REMAINING',
      dailyAllowance: 0,
      remainingDays: Math.max(0, Math.floor((end.getTime() - todayLocal.getTime()) / msPerDay) + 1),
      label: 'Fully allocated',
      detail: 'All planned budget has been utilized.',
    };
  }

  if (todayLocal < start) {
    const totalDays = Math.floor((end.getTime() - start.getTime()) / msPerDay) + 1;
    const perDay = roundCurrency(remaining / totalDays);
    return {
      state: 'FUTURE_PERIOD',
      dailyAllowance: perDay,
      remainingDays: totalDays,
      label: `${totalDays} days planned`,
      detail: 'Arithmetic allowance across the upcoming period.',
    };
  }

  const daysLeft = Math.floor((end.getTime() - todayLocal.getTime()) / msPerDay) + 1;
  if (daysLeft === 1) {
    return {
      state: 'LAST_DAY',
      dailyAllowance: remaining,
      remainingDays: 1,
      label: 'Final day remaining',
      detail: 'Full remaining budget applies to today.',
    };
  }

  return {
    state: 'ACTIVE',
    dailyAllowance: roundCurrency(remaining / daysLeft),
    remainingDays: daysLeft,
    label: `${daysLeft} days left`,
    detail: 'Remaining budget divided evenly across remaining days.',
  };
}

export interface BudgetAggregateMetrics {
  totalBudget: number;
  totalGrossActual: number;
  totalRefunds: number;
  totalCashback: number;
  totalNetActual: number;
  totalRemaining: number;
  totalUpcoming: number;
  projectedTotal: number;
  overallUtilization: number;
  activeCount: number;
  overBudgetCount: number;
  nearLimitCount: number;
  underBudgetCount: number;
  noSpendingCount: number;
  attentionCount: number;
}

export function computeBudgetAggregateMetrics(
  results: BudgetVsActualResult[]
): BudgetAggregateMetrics {
  let totalBudget = 0;
  let totalGrossActual = 0;
  let totalRefunds = 0;
  let totalCashback = 0;
  let totalNetActual = 0;
  let totalUpcoming = 0;
  let overBudgetCount = 0;
  let nearLimitCount = 0;
  let underBudgetCount = 0;
  let noSpendingCount = 0;

  for (const b of results) {
    totalBudget += b.limitAmount;
    totalGrossActual += b.grossActual;
    totalRefunds += b.refunds;
    totalCashback += b.cashback;
    totalNetActual += b.netActual;
    totalUpcoming += b.upcomingScheduled;

    if (b.status === 'OVER_BUDGET') overBudgetCount++;
    else if (b.status === 'NEAR_LIMIT') nearLimitCount++;
    else if (b.netActual <= 0) noSpendingCount++;
    else underBudgetCount++;
  }

  const totalRemaining = roundCurrency(totalBudget - totalNetActual);
  const overallUtilization =
    totalBudget > 0 ? Math.round((totalNetActual / totalBudget) * 100) : 0;

  return {
    totalBudget: roundCurrency(totalBudget),
    totalGrossActual: roundCurrency(totalGrossActual),
    totalRefunds: roundCurrency(totalRefunds),
    totalCashback: roundCurrency(totalCashback),
    totalNetActual: roundCurrency(totalNetActual),
    totalRemaining,
    totalUpcoming: roundCurrency(totalUpcoming),
    projectedTotal: roundCurrency(totalNetActual + totalUpcoming),
    overallUtilization,
    activeCount: results.length,
    overBudgetCount,
    nearLimitCount,
    underBudgetCount,
    noSpendingCount,
    attentionCount: overBudgetCount + nearLimitCount,
  };
}

export function findDuplicateActiveBudget(
  budgets: CategoryBudget[],
  categoryId: string,
  excludeBudgetId?: string
): CategoryBudget | undefined {
  return budgets.find(
    (b) =>
      b.status === 'ACTIVE' &&
      b.categoryId === categoryId &&
      b.id !== excludeBudgetId
  );
}

// ── Financial Ambition Studio Helpers ───────────────────────────────────────

export interface GoalCategoryIdentity {
  id: FinancialGoalCategory;
  label: string;
  shortLabel: string;
  description: string;
  accentVar: string;
  softBgVar: string;
}

export const GOAL_CATEGORY_IDENTITIES: Record<FinancialGoalCategory, GoalCategoryIdentity> = {
  EMERGENCY: {
    id: 'EMERGENCY',
    label: 'Emergency Fund',
    shortLabel: 'Emergency',
    description: 'Liquid resilience reserve',
    accentVar: 'var(--color-positive)',
    softBgVar: 'var(--color-positive-soft)',
  },
  SAVINGS: {
    id: 'SAVINGS',
    label: 'Savings & Reserve',
    shortLabel: 'Savings',
    description: 'Planned personal reserve',
    accentVar: 'var(--color-accent-primary)',
    softBgVar: 'var(--color-accent-primary-soft)',
  },
  TRAVEL: {
    id: 'TRAVEL',
    label: 'Travel & Experience',
    shortLabel: 'Travel',
    description: 'Trips and memorable escapes',
    accentVar: 'var(--color-info)',
    softBgVar: 'var(--color-info-soft)',
  },
  PURCHASE: {
    id: 'PURCHASE',
    label: 'Purchase & Tech',
    shortLabel: 'Purchase',
    description: 'Equipment, gear, or planned buy',
    accentVar: 'var(--color-accent-secondary)',
    softBgVar: 'var(--color-accent-primary-soft)',
  },
  INVESTMENT: {
    id: 'INVESTMENT',
    label: 'Wealth & Corpus',
    shortLabel: 'Wealth',
    description: 'Long-horizon capital target',
    accentVar: 'var(--color-warning)',
    softBgVar: 'var(--color-warning-soft)',
  },
  DEBT_PAYOFF: {
    id: 'DEBT_PAYOFF',
    label: 'Debt Freedom',
    shortLabel: 'Debt Payoff',
    description: 'Liability payoff milestone',
    accentVar: 'var(--color-negative)',
    softBgVar: 'var(--color-negative-soft)',
  },
  OTHER: {
    id: 'OTHER',
    label: 'Custom Milestone',
    shortLabel: 'Milestone',
    description: 'Personal financial ambition',
    accentVar: 'var(--color-text-secondary)',
    softBgVar: 'var(--color-bg-subtle)',
  },
};

export function getGoalCategoryIdentity(category: string): GoalCategoryIdentity {
  return (
    GOAL_CATEGORY_IDENTITIES[category as FinancialGoalCategory] ||
    GOAL_CATEGORY_IDENTITIES.OTHER
  );
}

export interface CombinedGoalProgress {
  goalCount: number;
  activeCount: number;
  completedCount: number;
  totalTarget: number;
  totalProgress: number;
  totalBaseline: number;
  totalCashflow: number;
  totalRemaining: number;
  /** Strictly totalProgress / totalTarget (capped at 100), never mean of individual %. */
  overallPercentage: number;
  rawOverallPercentage: number;
  totalExceededAmount: number;
}

export function computeCombinedGoalProgress(
  goals: GoalWithProgress[]
): CombinedGoalProgress {
  let totalTarget = 0;
  let totalProgress = 0;
  let totalBaseline = 0;
  let totalCashflow = 0;
  let activeCount = 0;
  let completedCount = 0;

  for (const g of goals) {
    totalTarget += Number(g.targetAmount || 0);
    totalProgress += Number(g.totalProgress || 0);
    totalBaseline += Number(g.baselineAmount || 0);
    totalCashflow += Number(g.cashflowContributionsTotal || 0);
    if (g.isAchieved || g.status === 'ACHIEVED') completedCount++;
    else activeCount++;
  }

  const rawOverallPercentage =
    totalTarget > 0 ? Math.round((totalProgress / totalTarget) * 100) : 0;

  return {
    goalCount: goals.length,
    activeCount,
    completedCount,
    totalTarget: roundCurrency(totalTarget),
    totalProgress: roundCurrency(totalProgress),
    totalBaseline: roundCurrency(totalBaseline),
    totalCashflow: roundCurrency(totalCashflow),
    totalRemaining: Math.max(0, roundCurrency(totalTarget - totalProgress)),
    overallPercentage: Math.min(100, Math.max(0, rawOverallPercentage)),
    rawOverallPercentage,
    totalExceededAmount: Math.max(0, roundCurrency(totalProgress - totalTarget)),
  };
}

export interface GoalStatusMeta {
  key: 'EXCEEDED' | 'ACHIEVED' | 'NEAR_COMPLETION' | 'IN_PROGRESS' | 'NOT_STARTED';
  label: string;
  overTargetAmount: number;
  colorVar: string;
  softBgVar: string;
  borderVar: string;
}

export function computeGoalStatusMeta(
  goal: Pick<GoalWithProgress, 'totalProgress' | 'targetAmount' | 'percentage' | 'isAchieved'>
): GoalStatusMeta {
  const overTargetAmount = Math.max(0, roundCurrency(goal.totalProgress - goal.targetAmount));
  if (overTargetAmount > 0.005) {
    return {
      key: 'EXCEEDED',
      label: 'Exceeded Target',
      overTargetAmount,
      colorVar: 'var(--color-positive)',
      softBgVar: 'var(--color-positive-soft)',
      borderVar: 'var(--color-positive-border)',
    };
  }
  if (goal.isAchieved || (goal.targetAmount > 0 && goal.totalProgress >= goal.targetAmount)) {
    return {
      key: 'ACHIEVED',
      label: 'Target Achieved',
      overTargetAmount: 0,
      colorVar: 'var(--color-positive)',
      softBgVar: 'var(--color-positive-soft)',
      borderVar: 'var(--color-positive-border)',
    };
  }
  if (goal.percentage >= 75) {
    return {
      key: 'NEAR_COMPLETION',
      label: 'Final Stretch',
      overTargetAmount: 0,
      colorVar: 'var(--color-accent-primary)',
      softBgVar: 'var(--color-accent-primary-soft)',
      borderVar: 'var(--color-accent-border)',
    };
  }
  if (goal.totalProgress > 0) {
    return {
      key: 'IN_PROGRESS',
      label: 'In Progress',
      overTargetAmount: 0,
      colorVar: 'var(--color-info)',
      softBgVar: 'var(--color-info-soft)',
      borderVar: 'var(--color-info-border)',
    };
  }
  return {
    key: 'NOT_STARTED',
    label: 'Awaiting Funding',
    overTargetAmount: 0,
    colorVar: 'var(--color-text-muted)',
    softBgVar: 'var(--color-bg-subtle)',
    borderVar: 'var(--color-border-subtle)',
  };
}

export interface GoalPlanningGuidance {
  state: 'COMPLETED' | 'NO_TARGET_DATE' | 'PAST_DUE' | 'DUE_SOON' | 'ON_PLAN';
  remainingAmount: number;
  monthsRemaining: number | null;
  daysRemaining: number | null;
  requiredMonthlyAllocation: number | null;
  label: string;
  detail: string;
}

/**
 * Simple arithmetic monthly allocation helper.
 * Assumes zero investment return, zero inflation, and zero fabricated projections.
 */
export function computeGoalPlanningGuidance(params: {
  targetAmount: number;
  totalProgress: number;
  targetDate?: string;
  today?: Date;
}): GoalPlanningGuidance {
  const { targetAmount, totalProgress, targetDate } = params;
  const remaining = Math.max(0, roundCurrency(targetAmount - totalProgress));

  if (remaining <= 0 && targetAmount > 0) {
    return {
      state: 'COMPLETED',
      remainingAmount: 0,
      monthsRemaining: 0,
      daysRemaining: 0,
      requiredMonthlyAllocation: 0,
      label: 'Target reached',
      detail: 'No further allocation required to meet this target.',
    };
  }

  if (!targetDate) {
    return {
      state: 'NO_TARGET_DATE',
      remainingAmount: remaining,
      monthsRemaining: null,
      daysRemaining: null,
      requiredMonthlyAllocation: null,
      label: 'Open timeline',
      detail: 'Set a target date to calculate simple monthly allocation.',
    };
  }

  const parsedTarget = parseLocalDateYYYYMMDD(targetDate);
  if (!parsedTarget) {
    return {
      state: 'NO_TARGET_DATE',
      remainingAmount: remaining,
      monthsRemaining: null,
      daysRemaining: null,
      requiredMonthlyAllocation: null,
      label: 'Invalid date',
      detail: 'Update target date to calculate monthly allocation.',
    };
  }

  const now = params.today ?? new Date();
  const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msPerDay = 86_400_000;
  const daysRemaining = Math.floor((parsedTarget.getTime() - todayLocal.getTime()) / msPerDay);

  if (daysRemaining < 0) {
    return {
      state: 'PAST_DUE',
      remainingAmount: remaining,
      monthsRemaining: 0,
      daysRemaining,
      requiredMonthlyAllocation: null,
      label: 'Past target date',
      detail: 'Target date has passed. Update the timeline or record funding.',
    };
  }

  if (daysRemaining <= 30) {
    return {
      state: 'DUE_SOON',
      remainingAmount: remaining,
      monthsRemaining: 1,
      daysRemaining,
      requiredMonthlyAllocation: remaining,
      label: daysRemaining === 0 ? 'Due today' : `${daysRemaining} days left`,
      detail: 'Simple remaining amount due within the current month.',
    };
  }

  const monthsRemaining = Math.max(1, Math.ceil(daysRemaining / 30.4375));
  return {
    state: 'ON_PLAN',
    remainingAmount: remaining,
    monthsRemaining,
    daysRemaining,
    requiredMonthlyAllocation: roundCurrency(remaining / monthsRemaining),
    label: `${monthsRemaining} months left`,
    detail: 'Remaining target divided evenly (no return or inflation assumed).',
  };
}

export interface GoalMilestone {
  percent: 25 | 50 | 75 | 100;
  label: string;
  reached: boolean;
}

/** Visual milestone thresholds only — zero fabricated completion dates. */
export function computeGoalMilestones(percentage: number): GoalMilestone[] {
  const milestones: ReadonlyArray<25 | 50 | 75 | 100> = [25, 50, 75, 100];
  return milestones.map((pct) => ({
    percent: pct,
    label: `${pct}%`,
    reached: percentage >= pct,
  }));
}

export interface GoalTimelineGroup {
  key: string;
  title: string;
  subtitle: string;
  goals: GoalWithProgress[];
  tone: 'overdue' | 'active' | 'unscheduled' | 'completed';
}

export function groupGoalsByTimeline(
  goals: GoalWithProgress[],
  today: Date = new Date()
): GoalTimelineGroup[] {
  const todayLocal = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const overdue: GoalWithProgress[] = [];
  const completed: GoalWithProgress[] = [];
  const unscheduled: GoalWithProgress[] = [];
  const datedBuckets = new Map<string, { sortKey: string; title: string; goals: GoalWithProgress[] }>();

  for (const g of goals) {
    if (g.isAchieved || g.status === 'ACHIEVED') {
      completed.push(g);
      continue;
    }
    if (!g.targetDate) {
      unscheduled.push(g);
      continue;
    }
    const parsed = parseLocalDateYYYYMMDD(g.targetDate);
    if (!parsed) {
      unscheduled.push(g);
      continue;
    }
    if (parsed < todayLocal) {
      overdue.push(g);
      continue;
    }
    const y = parsed.getFullYear();
    const q = Math.floor(parsed.getMonth() / 3) + 1;
    const key = `${y}-Q${q}`;
    const existing = datedBuckets.get(key);
    if (existing) {
      existing.goals.push(g);
    } else {
      datedBuckets.set(key, {
        sortKey: key,
        title: `Q${q} ${y}`,
        goals: [g],
      });
    }
  }

  const groups: GoalTimelineGroup[] = [];
  if (overdue.length > 0) {
    overdue.sort((a, b) => (a.targetDate || '').localeCompare(b.targetDate || ''));
    groups.push({
      key: 'past_due',
      title: 'Past Target Date',
      subtitle: 'Review timeline or adjust target date',
      goals: overdue,
      tone: 'overdue',
    });
  }

  const sortedDated = Array.from(datedBuckets.values()).sort((a, b) =>
    a.sortKey.localeCompare(b.sortKey)
  );
  for (const bucket of sortedDated) {
    bucket.goals.sort((a, b) => (a.targetDate || '').localeCompare(b.targetDate || ''));
    groups.push({
      key: bucket.sortKey,
      title: bucket.title,
      subtitle: `${bucket.goals.length} ${bucket.goals.length === 1 ? 'target' : 'targets'} scheduled`,
      goals: bucket.goals,
      tone: 'active',
    });
  }

  if (unscheduled.length > 0) {
    groups.push({
      key: 'open_timeline',
      title: 'Open Timeline',
      subtitle: 'No target date assigned',
      goals: unscheduled,
      tone: 'unscheduled',
    });
  }

  if (completed.length > 0) {
    groups.push({
      key: 'completed',
      title: 'Completed Targets',
      subtitle: 'Reached or exceeded target amount',
      goals: completed,
      tone: 'completed',
    });
  }

  return groups;
}
