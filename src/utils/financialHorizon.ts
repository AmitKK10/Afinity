/**
 * Pure Financial Horizon, Calendar & Funding Safety helpers for Afinity UI 13.
 * All date operations use local calendar semantics (never UTC string shifts) so
 * month-end clamping (Jan 31, Feb 28/29 leap years, Apr 30), year transitions,
 * and relative buckets remain deterministic in every timezone.
 *
 * Strictly read-only: never mutates financial balances, net worth, or records.
 */

import {
  BankAccount,
  CashHoldingAccount,
  CashflowTransaction,
  CreditCard,
  DigitalWallet,
  RecurringCommitment,
  RecurringCommitmentType,
  RecurringFrequency,
  ScheduledEventOccurrence,
  SIPRecord,
} from '../types';
import { getSafeDayForMonth } from './sipDateUtils';
import { creditSafetyService } from '../services/creditSafetyService';

export type HorizonDisplayMode = 'horizon' | 'calendar' | 'agenda' | 'ledger';

export const HORIZON_DISPLAY_MODE_KEY = 'afinity_horizon_display_mode';

export const VALID_HORIZON_DISPLAY_MODES: readonly HorizonDisplayMode[] = [
  'horizon',
  'calendar',
  'agenda',
  'ledger',
];

export function sanitizeHorizonDisplayMode(raw: unknown): HorizonDisplayMode {
  if (typeof raw === 'string' && VALID_HORIZON_DISPLAY_MODES.includes(raw as HorizonDisplayMode)) {
    return raw as HorizonDisplayMode;
  }
  return 'horizon';
}

export function loadHorizonDisplayMode(): HorizonDisplayMode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'horizon';
    return sanitizeHorizonDisplayMode(window.localStorage.getItem(HORIZON_DISPLAY_MODE_KEY));
  } catch {
    return 'horizon';
  }
}

export function saveHorizonDisplayMode(mode: HorizonDisplayMode): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(HORIZON_DISPLAY_MODE_KEY, sanitizeHorizonDisplayMode(mode));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

// ---------------------------------------------------------------------------
// Local Calendar Semantics
// ---------------------------------------------------------------------------

export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDateKey(dateKey: string): Date | null {
  if (!dateKey || typeof dateKey !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateKey.trim());
  if (!match) {
    const d = new Date(dateKey);
    return Number.isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const result = new Date(y, m - 1, d);
  if (result.getFullYear() !== y || result.getMonth() !== m - 1 || result.getDate() !== d) {
    return null;
  }
  return result;
}

export function addLocalDays(dateKey: string, deltaDays: number): string {
  const d = parseLocalDateKey(dateKey) || new Date();
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + deltaDays);
  return toLocalDateKey(next);
}

export function diffLocalDays(targetKey: string, refKey: string): number {
  const t = parseLocalDateKey(targetKey);
  const r = parseLocalDateKey(refKey);
  if (!t || !r) return 0;
  const tUtc = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate());
  const rUtc = Date.UTC(r.getFullYear(), r.getMonth(), r.getDate());
  return Math.round((tUtc - rUtc) / (1000 * 60 * 60 * 24));
}

export function getMonthWindowKeys(year: number, monthIndex: number): {
  startDate: string;
  endDate: string;
  daysInMonth: number;
  label: string;
  shortLabel: string;
} {
  const norm = new Date(year, monthIndex, 1);
  const y = norm.getFullYear();
  const m = norm.getMonth();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const mm = String(m + 1).padStart(2, '0');
  const label = norm.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const shortLabel = norm.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
  return {
    startDate: `${y}-${mm}-01`,
    endDate: `${y}-${mm}-${String(daysInMonth).padStart(2, '0')}`,
    daysInMonth,
    label,
    shortLabel,
  };
}

export function formatLocalDateFull(dateKey: string): string {
  const d = parseLocalDateKey(dateKey);
  if (!d) return dateKey;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatLocalDateShort(dateKey: string): string {
  const d = parseLocalDateKey(dateKey);
  if (!d) return dateKey;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatLocalWeekdayShort(dateKey: string): string {
  const d = parseLocalDateKey(dateKey);
  if (!d) return '';
  return d.toLocaleDateString('en-IN', { weekday: 'short' });
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

// ---------------------------------------------------------------------------
// Next Occurrence Preview & Month-End Handling Policy
// ---------------------------------------------------------------------------

export function getMonthEndPolicyNote(
  dayOfMonth: number,
  frequency: RecurringFrequency
): string | null {
  if (frequency === 'DAILY' || frequency === 'WEEKLY' || frequency === 'BIWEEKLY') {
    return null;
  }
  const day = Math.max(1, Math.min(31, Math.round(dayOfMonth || 1)));
  if (day === 31) {
    return 'In 30-day months (Apr, Jun, Sep, Nov) this falls on the 30th; in February on the 28th (29th in leap years).';
  }
  if (day === 30) {
    return 'In February this automatically adjusts to the 28th (29th in leap years).';
  }
  if (day === 29) {
    return 'In non-leap-year Februaries this automatically adjusts to the 28th.';
  }
  return null;
}

export function computeNextCommitmentOccurrence(
  params: {
    frequency: RecurringFrequency;
    dayOfMonth?: number;
    startDate?: string;
  },
  refDate: Date = new Date()
): {
  nextDateKey: string;
  formattedDate: string;
  daysUntil: number;
  policyNote: string | null;
} {
  const freq = params.frequency || 'MONTHLY';
  const refLocal = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  const refKey = toLocalDateKey(refLocal);
  const startLocal = params.startDate ? parseLocalDateKey(params.startDate) : null;
  const targetDay = Math.max(1, Math.min(31, Math.round(params.dayOfMonth || startLocal?.getDate() || 1)));

  let candidate: Date;

  if (freq === 'DAILY' || freq === 'WEEKLY' || freq === 'BIWEEKLY') {
    const stepDays = freq === 'BIWEEKLY' ? 14 : freq === 'WEEKLY' ? 7 : 1;
    const anchor = startLocal || new Date(refLocal.getFullYear(), refLocal.getMonth(), getSafeDayForMonth(refLocal.getFullYear(), refLocal.getMonth(), targetDay));
    const anchorUtc = Date.UTC(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
    const refUtc = Date.UTC(refLocal.getFullYear(), refLocal.getMonth(), refLocal.getDate());
    const diff = Math.round((refUtc - anchorUtc) / (1000 * 60 * 60 * 24));
    const steps = diff <= 0 ? 0 : Math.ceil(diff / stepDays);
    candidate = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + steps * stepDays);
  } else {
    const stepMonths = freq === 'YEARLY' ? 12 : freq === 'QUARTERLY' ? 3 : 1;
    const anchorYear = startLocal ? startLocal.getFullYear() : refLocal.getFullYear();
    const anchorMonth = startLocal ? startLocal.getMonth() : refLocal.getMonth();
    const anchorAbs = anchorYear * 12 + anchorMonth;
    const refAbs = refLocal.getFullYear() * 12 + refLocal.getMonth();

    let offsetMonths = 0;
    if (anchorAbs > refAbs) {
      offsetMonths = anchorAbs - refAbs;
    } else if (stepMonths > 1) {
      const rem = ((refAbs - anchorAbs) % stepMonths + stepMonths) % stepMonths;
      offsetMonths = rem === 0 ? 0 : stepMonths - rem;
    }

    const tryMonth = new Date(refLocal.getFullYear(), refLocal.getMonth() + offsetMonths, 1);
    const safeDay = getSafeDayForMonth(tryMonth.getFullYear(), tryMonth.getMonth(), targetDay);
    candidate = new Date(tryMonth.getFullYear(), tryMonth.getMonth(), safeDay);

    if (toLocalDateKey(candidate) < refKey) {
      const nextMonth = new Date(tryMonth.getFullYear(), tryMonth.getMonth() + stepMonths, 1);
      const nextSafeDay = getSafeDayForMonth(nextMonth.getFullYear(), nextMonth.getMonth(), targetDay);
      candidate = new Date(nextMonth.getFullYear(), nextMonth.getMonth(), nextSafeDay);
    }
  }

  const nextDateKey = toLocalDateKey(candidate);
  return {
    nextDateKey,
    formattedDate: formatLocalDateFull(nextDateKey),
    daysUntil: diffLocalDays(nextDateKey, refKey),
    policyNote: getMonthEndPolicyNote(targetDay, freq),
  };
}

// ---------------------------------------------------------------------------
// Normalized Monthly & Annual Equivalents (never confused with actual due)
// ---------------------------------------------------------------------------

export interface NormalizedEquivalents {
  monthlyEquivalent: number;
  annualEquivalent: number;
  isNormalized: boolean;
  cadenceLabel: string;
}

export function getNormalizedEquivalents(
  amount: number,
  frequency: RecurringFrequency = 'MONTHLY'
): NormalizedEquivalents {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  switch (frequency) {
    case 'DAILY':
      return {
        monthlyEquivalent: Math.round(safe * 30.4375),
        annualEquivalent: Math.round(safe * 365),
        isNormalized: true,
        cadenceLabel: 'Daily',
      };
    case 'WEEKLY':
      return {
        monthlyEquivalent: Math.round((safe * 52) / 12),
        annualEquivalent: Math.round(safe * 52),
        isNormalized: true,
        cadenceLabel: 'Weekly',
      };
    case 'BIWEEKLY':
      return {
        monthlyEquivalent: Math.round((safe * 26) / 12),
        annualEquivalent: Math.round(safe * 26),
        isNormalized: true,
        cadenceLabel: 'Biweekly',
      };
    case 'QUARTERLY':
      return {
        monthlyEquivalent: Math.round(safe / 3),
        annualEquivalent: Math.round(safe * 4),
        isNormalized: true,
        cadenceLabel: 'Quarterly',
      };
    case 'YEARLY':
      return {
        monthlyEquivalent: Math.round(safe / 12),
        annualEquivalent: Math.round(safe),
        isNormalized: true,
        cadenceLabel: 'Yearly',
      };
    case 'MONTHLY':
    default:
      return {
        monthlyEquivalent: Math.round(safe),
        annualEquivalent: Math.round(safe * 12),
        isNormalized: false,
        cadenceLabel: 'Monthly',
      };
  }
}

// ---------------------------------------------------------------------------
// Event Identity & Status Presentation (never hue-only)
// ---------------------------------------------------------------------------

export interface EventVisualMeta {
  typeLabel: string;
  shortLabel: string;
  categoryGroup: 'INFLOW' | 'CONSUMPTION' | 'CARD_REPAYMENT' | 'INVESTMENT' | 'TRANSFER';
  colorVar: string;
  softVar: string;
  borderVar: string;
  signPrefix: string;
}

export function getEventVisualMeta(type: RecurringCommitmentType): EventVisualMeta {
  switch (type) {
    case 'INCOME':
      return {
        typeLabel: 'Expected Income',
        shortLabel: 'Income',
        categoryGroup: 'INFLOW',
        colorVar: 'var(--color-positive)',
        softVar: 'var(--color-positive-soft)',
        borderVar: 'var(--color-positive-border)',
        signPrefix: '+',
      };
    case 'CARD_PAYMENT':
      return {
        typeLabel: 'Card Repayment',
        shortLabel: 'Card Due',
        categoryGroup: 'CARD_REPAYMENT',
        colorVar: 'var(--color-warning)',
        softVar: 'var(--color-warning-soft)',
        borderVar: 'var(--color-warning-border)',
        signPrefix: '−',
      };
    case 'SIP':
      return {
        typeLabel: 'SIP Mandate',
        shortLabel: 'SIP',
        categoryGroup: 'INVESTMENT',
        colorVar: 'var(--color-accent-primary)',
        softVar: 'var(--color-accent-primary-soft)',
        borderVar: 'var(--color-border-strong)',
        signPrefix: '−',
      };
    case 'TRANSFER':
      return {
        typeLabel: 'Internal Transfer',
        shortLabel: 'Transfer',
        categoryGroup: 'TRANSFER',
        colorVar: 'var(--color-text-secondary)',
        softVar: 'var(--color-bg-subtle)',
        borderVar: 'var(--color-border-default)',
        signPrefix: '',
      };
    case 'EXPENSE':
    default:
      return {
        typeLabel: 'Bill & Expense',
        shortLabel: 'Expense',
        categoryGroup: 'CONSUMPTION',
        colorVar: 'var(--color-negative)',
        softVar: 'var(--color-negative-soft)',
        borderVar: 'var(--color-negative-border)',
        signPrefix: '−',
      };
  }
}

// ---------------------------------------------------------------------------
// Horizon Metrics Summary (strictly separates outflow categories!)
// ---------------------------------------------------------------------------

export interface HorizonSummaryMetrics {
  expectedInflows: number;
  consumptionExpenses: number;
  cardRepayments: number;
  investmentContributions: number;
  internalTransfers: number;
  totalUpcomingOutflows: number; // consumption + card repayments + investments (transfers excluded from outflows)
  recordedInflows: number;
  recordedOutflows: number;
  next7DaysOutflows: number;
  next30DaysOutflows: number;
  overdueAmount: number;
  overdueCount: number;
  dueTodayCount: number;
  pendingCount: number;
  recordedCount: number;
  skippedCount: number;
  totalCount: number;
}

export function summarizeHorizonMetrics(
  occurrences: ScheduledEventOccurrence[],
  todayKey: string = toLocalDateKey(new Date())
): HorizonSummaryMetrics {
  let expectedInflows = 0;
  let consumptionExpenses = 0;
  let cardRepayments = 0;
  let investmentContributions = 0;
  let internalTransfers = 0;
  let recordedInflows = 0;
  let recordedOutflows = 0;
  let next7DaysOutflows = 0;
  let next30DaysOutflows = 0;
  let overdueAmount = 0;
  let overdueCount = 0;
  let dueTodayCount = 0;
  let pendingCount = 0;
  let recordedCount = 0;
  let skippedCount = 0;

  for (const occ of occurrences) {
    const amt = Math.max(0, Number(occ.amount || 0));

    if (occ.status === 'RECORDED') {
      recordedCount += 1;
      if (occ.type === 'INCOME') recordedInflows += amt;
      else if (occ.type === 'EXPENSE' || occ.type === 'SIP' || occ.type === 'CARD_PAYMENT') {
        recordedOutflows += amt;
      }
      continue;
    }

    if (occ.status === 'SKIPPED') {
      skippedCount += 1;
      continue;
    }

    // Pending (UPCOMING or DUE)
    pendingCount += 1;
    const daysDelta = diffLocalDays(occ.date, todayKey);
    const isOutflow =
      occ.type === 'EXPENSE' || occ.type === 'CARD_PAYMENT' || occ.type === 'SIP';

    if (daysDelta < 0) {
      overdueCount += 1;
      if (isOutflow) overdueAmount += amt;
    } else if (daysDelta === 0) {
      dueTodayCount += 1;
    }

    if (occ.type === 'INCOME') {
      expectedInflows += amt;
    } else if (occ.type === 'EXPENSE') {
      consumptionExpenses += amt;
    } else if (occ.type === 'CARD_PAYMENT') {
      cardRepayments += amt;
    } else if (occ.type === 'SIP') {
      investmentContributions += amt;
    } else if (occ.type === 'TRANSFER') {
      internalTransfers += amt;
    }

    if (isOutflow) {
      if (daysDelta >= 0 && daysDelta <= 7) next7DaysOutflows += amt;
      if (daysDelta >= 0 && daysDelta <= 30) next30DaysOutflows += amt;
    }
  }

  return {
    expectedInflows,
    consumptionExpenses,
    cardRepayments,
    investmentContributions,
    internalTransfers,
    totalUpcomingOutflows: consumptionExpenses + cardRepayments + investmentContributions,
    recordedInflows,
    recordedOutflows,
    next7DaysOutflows,
    next30DaysOutflows,
    overdueAmount,
    overdueCount,
    dueTodayCount,
    pendingCount,
    recordedCount,
    skippedCount,
    totalCount: occurrences.length,
  };
}

// ---------------------------------------------------------------------------
// Mutually Exclusive Horizon Buckets (zero double counting!)
// ---------------------------------------------------------------------------

export type HorizonBucketKey =
  | 'overdue'
  | 'today'
  | 'tomorrow'
  | 'next_7'
  | 'days_8_30'
  | 'beyond_30';

export interface HorizonBucket {
  key: HorizonBucketKey;
  label: string;
  sublabel: string;
  items: ScheduledEventOccurrence[];
  pendingOutflow: number;
  expectedInflow: number;
}

export function bucketOccurrencesByHorizon(
  occurrences: ScheduledEventOccurrence[],
  todayKey: string = toLocalDateKey(new Date())
): HorizonBucket[] {
  const buckets: HorizonBucket[] = [
    { key: 'overdue', label: 'Overdue', sublabel: 'Needs attention', items: [], pendingOutflow: 0, expectedInflow: 0 },
    { key: 'today', label: 'Today', sublabel: formatLocalDateShort(todayKey), items: [], pendingOutflow: 0, expectedInflow: 0 },
    { key: 'tomorrow', label: 'Tomorrow', sublabel: formatLocalDateShort(addLocalDays(todayKey, 1)), items: [], pendingOutflow: 0, expectedInflow: 0 },
    { key: 'next_7', label: 'Next 7 Days', sublabel: 'Days 2–7', items: [], pendingOutflow: 0, expectedInflow: 0 },
    { key: 'days_8_30', label: '8–30 Days', sublabel: 'This cycle', items: [], pendingOutflow: 0, expectedInflow: 0 },
    { key: 'beyond_30', label: 'Beyond 30 Days', sublabel: 'Later horizon', items: [], pendingOutflow: 0, expectedInflow: 0 },
  ];

  const byKey = new Map<HorizonBucketKey, HorizonBucket>();
  buckets.forEach((b) => byKey.set(b.key, b));

  for (const occ of occurrences) {
    const delta = diffLocalDays(occ.date, todayKey);
    let targetKey: HorizonBucketKey;
    if (delta < 0 && occ.status !== 'RECORDED' && occ.status !== 'SKIPPED') {
      targetKey = 'overdue';
    } else if (delta === 0) {
      targetKey = 'today';
    } else if (delta === 1) {
      targetKey = 'tomorrow';
    } else if (delta > 1 && delta <= 7) {
      targetKey = 'next_7';
    } else if (delta > 7 && delta <= 30) {
      targetKey = 'days_8_30';
    } else if (delta > 30) {
      targetKey = 'beyond_30';
    } else {
      // Already recorded or skipped past dates in the viewed window stay in "today" if none else; group cleanly into overdue/past
      targetKey = 'overdue';
    }

    const bucket = byKey.get(targetKey)!;
    bucket.items.push(occ);
    if (occ.status !== 'RECORDED' && occ.status !== 'SKIPPED') {
      if (occ.type === 'INCOME') bucket.expectedInflow += Math.max(0, Number(occ.amount || 0));
      else if (occ.type !== 'TRANSFER') bucket.pendingOutflow += Math.max(0, Number(occ.amount || 0));
    }
  }

  return buckets;
}

// ---------------------------------------------------------------------------
// Interactive Monthly Calendar Grid & Weekly Agenda
// ---------------------------------------------------------------------------

export interface CalendarDayCell {
  dateKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  occurrences: ScheduledEventOccurrence[];
  pendingOutflow: number;
  expectedInflow: number;
  hasOverdue: boolean;
  hasDue: boolean;
  hasSip: boolean;
  hasCard: boolean;
  hasExpense: boolean;
  hasIncome: boolean;
  hasTransfer: boolean;
}

export function buildCalendarMonthGrid(
  year: number,
  monthIndex: number,
  occurrences: ScheduledEventOccurrence[],
  todayKey: string = toLocalDateKey(new Date())
): CalendarDayCell[] {
  const byDate = new Map<string, ScheduledEventOccurrence[]>();
  for (const occ of occurrences) {
    const list = byDate.get(occ.date) || [];
    list.push(occ);
    byDate.set(occ.date, list);
  }

  const firstOfMonth = new Date(year, monthIndex, 1);
  // Monday-first week layout (0 = Mon ... 6 = Sun)
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const cellDate = new Date(year, monthIndex, 1 - startOffset + i);
    const dateKey = toLocalDateKey(cellDate);
    const inCurrentMonth = cellDate.getMonth() === monthIndex && cellDate.getFullYear() === year;
    const dayOccs = byDate.get(dateKey) || [];

    let pendingOutflow = 0;
    let expectedInflow = 0;
    let hasOverdue = false;
    let hasDue = false;
    let hasSip = false;
    let hasCard = false;
    let hasExpense = false;
    let hasIncome = false;
    let hasTransfer = false;

    for (const o of dayOccs) {
      if (o.type === 'SIP') hasSip = true;
      else if (o.type === 'CARD_PAYMENT') hasCard = true;
      else if (o.type === 'EXPENSE') hasExpense = true;
      else if (o.type === 'INCOME') hasIncome = true;
      else if (o.type === 'TRANSFER') hasTransfer = true;

      if (o.status !== 'RECORDED' && o.status !== 'SKIPPED') {
        if (o.type === 'INCOME') expectedInflow += Number(o.amount || 0);
        else if (o.type !== 'TRANSFER') pendingOutflow += Number(o.amount || 0);
        if (diffLocalDays(o.date, todayKey) < 0) hasOverdue = true;
        else if (o.date === todayKey) hasDue = true;
      }
    }

    cells.push({
      dateKey,
      dayNumber: cellDate.getDate(),
      inCurrentMonth,
      isToday: dateKey === todayKey,
      occurrences: dayOccs,
      pendingOutflow,
      expectedInflow,
      hasOverdue,
      hasDue,
      hasSip,
      hasCard,
      hasExpense,
      hasIncome,
      hasTransfer,
    });
  }

  return cells;
}

export interface WeeklyAgendaDay {
  dateKey: string;
  weekdayLabel: string;
  dayNumber: number;
  monthShort: string;
  isToday: boolean;
  occurrences: ScheduledEventOccurrence[];
  pendingOutflow: number;
  expectedInflow: number;
}

export function buildWeeklyAgenda(
  startDateKey: string,
  occurrences: ScheduledEventOccurrence[],
  todayKey: string = toLocalDateKey(new Date())
): WeeklyAgendaDay[] {
  const byDate = new Map<string, ScheduledEventOccurrence[]>();
  for (const occ of occurrences) {
    const list = byDate.get(occ.date) || [];
    list.push(occ);
    byDate.set(occ.date, list);
  }

  const days: WeeklyAgendaDay[] = [];
  for (let i = 0; i < 7; i++) {
    const key = addLocalDays(startDateKey, i);
    const d = parseLocalDateKey(key) || new Date();
    const list = byDate.get(key) || [];
    let pendingOutflow = 0;
    let expectedInflow = 0;
    for (const o of list) {
      if (o.status !== 'RECORDED' && o.status !== 'SKIPPED') {
        if (o.type === 'INCOME') expectedInflow += Number(o.amount || 0);
        else if (o.type !== 'TRANSFER') pendingOutflow += Number(o.amount || 0);
      }
    }
    days.push({
      dateKey: key,
      weekdayLabel: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      dayNumber: d.getDate(),
      monthShort: d.toLocaleDateString('en-IN', { month: 'short' }),
      isToday: key === todayKey,
      occurrences: list,
      pendingOutflow,
      expectedInflow,
    });
  }
  return days;
}

// ---------------------------------------------------------------------------
// Authoritative Aggregate Funding Safety Evaluator
// Reuses existing creditSafetyService & checks ALL pending obligations sharing
// the same funding account (SIP + Card + Recurring Bills + Outgoing Transfers).
// Expected income is NEVER treated as available cash!
// ---------------------------------------------------------------------------

export type AggregateRiskOrigin = 'NONE' | 'CARD' | 'SIP' | 'RECURRING' | 'COMBINED';

export interface FundingTimelineStep {
  occurrenceId: string;
  date: string;
  name: string;
  type: RecurringCommitmentType;
  amount: number;
  projectedBalanceAfter: number;
  causesShortfall: boolean;
}

export interface AccountFundingEvaluation {
  accountKey: string;
  accountType: 'bank' | 'cash' | 'wallet';
  accountId: string;
  accountName: string;
  availableBalance: number;
  sipTotal: number;
  cardTotal: number;
  expenseTotal: number;
  transferOutTotal: number;
  totalRequired: number;
  projectedRemaining: number;
  shortfall: number;
  isShortfall: boolean;
  riskOrigin: AggregateRiskOrigin;
  riskLabel: string;
  obligationCount: number;
  timeline: FundingTimelineStep[];
}

export interface SharedCreditLimitGroup {
  groupKey: string;
  cardNames: string[];
  sharedLimit: number;
  combinedOutstanding: number;
  availableLimit: number;
  utilizationPercent: number;
}

export interface AggregateFundingSafetyReport {
  accounts: AccountFundingEvaluation[];
  unassignedObligations: ScheduledEventOccurrence[];
  totalUnassignedAmount: number;
  totalAvailableOnCommittedAccounts: number;
  totalPendingObligations: number;
  totalShortfall: number;
  hasShortfall: boolean;
  shortfallAccountCount: number;
  sharedLimitGroups: SharedCreditLimitGroup[];
  autoPayShortfallCount: number;
}

function isEntityActive(status?: string): boolean {
  if (!status) return true;
  const s = status.toLowerCase();
  return s === 'active';
}

export function evaluateAggregateFundingSafety(params: {
  occurrences: ScheduledEventOccurrence[];
  bankAccounts?: BankAccount[];
  cashHoldings?: CashHoldingAccount[];
  wallets?: DigitalWallet[];
  creditCards?: CreditCard[];
  sips?: SIPRecord[];
  refDate?: Date;
}): AggregateFundingSafetyReport {
  const {
    occurrences,
    bankAccounts = [],
    cashHoldings = [],
    wallets = [],
    creditCards = [],
    sips = [],
    refDate = new Date(),
  } = params;

  // Reuse existing combined safety service for authoritative auto-pay card risk count
  const combinedReport = creditSafetyService.evaluateCombinedPaymentSafety(
    sips,
    creditCards,
    bankAccounts,
    refDate
  );

  // Build unified lookup for funding accounts (bank, cash, wallet)
  const accountMap = new Map<
    string,
    { key: string; type: 'bank' | 'cash' | 'wallet'; id: string; name: string; balance: number }
  >();

  for (const b of bankAccounts) {
    if (!isEntityActive(b.status)) continue;
    const entry = {
      key: `bank:${b.id}`,
      type: 'bank' as const,
      id: b.id,
      name: b.displayName || b.name || b.institutionName || 'Bank Account',
      balance: Number(b.balance ?? 0),
    };
    accountMap.set(entry.key, entry);
    if (b.bankId) accountMap.set(`bank:${b.bankId}`, entry);
  }
  for (const c of cashHoldings) {
    if (!isEntityActive(c.status)) continue;
    accountMap.set(`cash:${c.id}`, {
      key: `cash:${c.id}`,
      type: 'cash',
      id: c.id,
      name: c.displayName || c.name || 'Cash Holding',
      balance: Number(c.balance ?? 0),
    });
  }
  for (const w of wallets) {
    if (!isEntityActive(w.status)) continue;
    accountMap.set(`wallet:${w.id}`, {
      key: `wallet:${w.id}`,
      type: 'wallet',
      id: w.id,
      name: w.displayName || w.name || 'Wallet',
      balance: Number(w.balance ?? 0),
    });
  }

  // Deduplicate pending outflow occurrences strictly by ID (expected INCOME never included!)
  const seenIds = new Set<string>();
  const pendingOutflows = occurrences.filter((occ) => {
    if (seenIds.has(occ.id)) return false;
    seenIds.add(occ.id);
    if (occ.status === 'RECORDED' || occ.status === 'SKIPPED') return false;
    if (occ.type === 'INCOME') return false;
    return Number(occ.amount || 0) > 0;
  });

  const groupedByAccount = new Map<
    string,
    { meta: { key: string; type: 'bank' | 'cash' | 'wallet'; id: string; name: string; balance: number }; items: ScheduledEventOccurrence[] }
  >();
  const unassignedObligations: ScheduledEventOccurrence[] = [];

  for (const occ of pendingOutflows) {
    const srcType =
      occ.sourceType === 'cash' || occ.sourceType === 'wallet' || occ.sourceType === 'bank'
        ? occ.sourceType
        : 'bank';
    const lookupKey = occ.sourceId ? `${srcType}:${occ.sourceId}` : '';
    const found = lookupKey ? accountMap.get(lookupKey) : undefined;

    if (!found) {
      unassignedObligations.push(occ);
      continue;
    }

    const bucket = groupedByAccount.get(found.key) || { meta: found, items: [] };
    bucket.items.push(occ);
    groupedByAccount.set(found.key, bucket);
  }

  const accounts: AccountFundingEvaluation[] = [];

  groupedByAccount.forEach(({ meta, items }) => {
    const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
    let sipTotal = 0;
    let cardTotal = 0;
    let expenseTotal = 0;
    let transferOutTotal = 0;
    let runningBalance = meta.balance;

    const timeline: FundingTimelineStep[] = [];
    for (const occ of sorted) {
      const amt = Math.max(0, Number(occ.amount || 0));
      if (occ.type === 'SIP') sipTotal += amt;
      else if (occ.type === 'CARD_PAYMENT') cardTotal += amt;
      else if (occ.type === 'EXPENSE') expenseTotal += amt;
      else if (occ.type === 'TRANSFER') transferOutTotal += amt;

      runningBalance -= amt;
      timeline.push({
        occurrenceId: occ.id,
        date: occ.date,
        name: occ.name,
        type: occ.type,
        amount: amt,
        projectedBalanceAfter: runningBalance,
        causesShortfall: runningBalance < 0,
      });
    }

    const totalRequired = sipTotal + cardTotal + expenseTotal + transferOutTotal;
    const projectedRemaining = meta.balance - totalRequired;
    const isShortfall = projectedRemaining < 0;
    const shortfall = isShortfall ? Math.abs(projectedRemaining) : 0;

    let riskOrigin: AggregateRiskOrigin = 'NONE';
    let riskLabel = 'Covered';

    if (isShortfall) {
      const categoriesPresent: Array<'CARD' | 'SIP' | 'RECURRING'> = [];
      if (cardTotal > 0) categoriesPresent.push('CARD');
      if (sipTotal > 0) categoriesPresent.push('SIP');
      if (expenseTotal + transferOutTotal > 0) categoriesPresent.push('RECURRING');

      const cardAloneShort = meta.balance < cardTotal;
      const sipAloneShort = meta.balance < sipTotal;
      const recAloneShort = meta.balance < expenseTotal + transferOutTotal;

      if (categoriesPresent.length === 1) {
        riskOrigin = categoriesPresent[0];
        riskLabel =
          riskOrigin === 'CARD'
            ? 'Shortfall (Card Due)'
            : riskOrigin === 'SIP'
            ? 'Shortfall (SIP Mandate)'
            : 'Shortfall (Recurring Bills)';
      } else if (cardAloneShort && !sipAloneShort && !recAloneShort) {
        riskOrigin = 'CARD';
        riskLabel = 'Shortfall (Card Due + others)';
      } else if (sipAloneShort && !cardAloneShort && !recAloneShort) {
        riskOrigin = 'SIP';
        riskLabel = 'Shortfall (SIP + others)';
      } else if (recAloneShort && !cardAloneShort && !sipAloneShort) {
        riskOrigin = 'RECURRING';
        riskLabel = 'Shortfall (Recurring + others)';
      } else {
        riskOrigin = 'COMBINED';
        riskLabel = 'Combined Shortfall';
      }
    }

    accounts.push({
      accountKey: meta.key,
      accountType: meta.type,
      accountId: meta.id,
      accountName: meta.name,
      availableBalance: meta.balance,
      sipTotal,
      cardTotal,
      expenseTotal,
      transferOutTotal,
      totalRequired,
      projectedRemaining,
      shortfall,
      isShortfall,
      riskOrigin,
      riskLabel,
      obligationCount: sorted.length,
      timeline,
    });
  });

  // Sort shortfalls first, then by highest required amount
  accounts.sort((a, b) => {
    if (a.isShortfall !== b.isShortfall) return a.isShortfall ? -1 : 1;
    return b.shortfall - a.shortfall || b.totalRequired - a.totalRequired;
  });

  // Shared credit limit groups (avoid double-counting shared limits!)
  const sharedMap = new Map<string, CreditCard[]>();
  for (const card of creditCards) {
    if (card.status === 'archived' || card.status === 'closed') continue;
    const poolKey = card.creditLimitGroupId || card.sharedLimitGroupId || '';
    if (!poolKey) continue;
    const list = sharedMap.get(poolKey) || [];
    list.push(card);
    sharedMap.set(poolKey, list);
  }

  const sharedLimitGroups: SharedCreditLimitGroup[] = [];
  sharedMap.forEach((cards, groupKey) => {
    if (cards.length < 2) return;
    const sharedLimit = Math.max(0, ...cards.map((c) => Number(c.creditLimit || 0)));
    const combinedOutstanding = cards.reduce(
      (sum, c) => sum + Math.max(0, Number(c.outstanding !== undefined ? c.outstanding : c.outstandingBalance || 0)),
      0
    );
    const availableLimit = Math.max(0, sharedLimit - combinedOutstanding);
    const utilizationPercent = sharedLimit > 0 ? Math.min(100, Math.round((combinedOutstanding / sharedLimit) * 100)) : 0;
    sharedLimitGroups.push({
      groupKey,
      cardNames: cards.map((c) => c.displayName || c.cardName || 'Card'),
      sharedLimit,
      combinedOutstanding,
      availableLimit,
      utilizationPercent,
    });
  });

  const totalUnassignedAmount = unassignedObligations.reduce(
    (sum, o) => sum + Math.max(0, Number(o.amount || 0)),
    0
  );
  const totalAvailableOnCommittedAccounts = accounts.reduce((sum, a) => sum + a.availableBalance, 0);
  const totalPendingObligations =
    accounts.reduce((sum, a) => sum + a.totalRequired, 0) + totalUnassignedAmount;
  const shortfallAccounts = accounts.filter((a) => a.isShortfall);
  const totalShortfall = shortfallAccounts.reduce((sum, a) => sum + a.shortfall, 0);

  return {
    accounts,
    unassignedObligations,
    totalUnassignedAmount,
    totalAvailableOnCommittedAccounts,
    totalPendingObligations,
    totalShortfall,
    hasShortfall: shortfallAccounts.length > 0,
    shortfallAccountCount: shortfallAccounts.length,
    sharedLimitGroups,
    autoPayShortfallCount: combinedReport.creditCardSafety.insufficientCardsCount,
  };
}

// ---------------------------------------------------------------------------
// Real Commitment Occurrence History (zero fabricated entries)
// ---------------------------------------------------------------------------

export interface CommitmentHistoryEntry {
  id: string;
  date: string;
  amount: number;
  status: 'RECORDED' | 'SKIPPED' | 'OVERDUE' | 'DUE' | 'UPCOMING';
  label: string;
  linkedTransaction?: CashflowTransaction;
  skipReason?: string;
}

export function getCommitmentHistory(params: {
  commitmentId: string;
  cashflowTransactions: CashflowTransaction[];
  skippedOccurrences: Record<string, { skippedAt: string; reason?: string }>;
  windowOccurrences: ScheduledEventOccurrence[];
}): CommitmentHistoryEntry[] {
  const { commitmentId, cashflowTransactions, skippedOccurrences, windowOccurrences } = params;
  const entries: CommitmentHistoryEntry[] = [];
  const seenKeys = new Set<string>();

  // 1. Real recorded linked transactions
  for (const tx of cashflowTransactions) {
    if (tx.balanceImpactMode === 'TRACKING_ONLY') continue;
    const matchesRc = tx.recurringCommitmentId === commitmentId;
    const matchesSip =
      commitmentId.startsWith('rc_sip_') &&
      tx.type === 'INVESTMENT' &&
      tx.investmentDetails?.sipId === commitmentId.slice('rc_sip_'.length);
    const matchesCard =
      commitmentId.startsWith('rc_card_') &&
      tx.type === 'CARD_PAYMENT' &&
      tx.destinationId === commitmentId.slice('rc_card_'.length);

    if (matchesRc || matchesSip || matchesCard) {
      const dateKey = (tx.occurrenceDate || tx.date || '').slice(0, 10);
      entries.push({
        id: `tx_${tx.id}`,
        date: dateKey,
        amount: Number(tx.amount || 0),
        status: 'RECORDED',
        label: tx.merchant || tx.description || 'Recorded transaction',
        linkedTransaction: tx,
      });
      if (dateKey) seenKeys.add(dateKey);
      if (tx.scheduledEventId) seenKeys.add(tx.scheduledEventId);
    }
  }

  // 2. Real skipped occurrence keys for this commitment
  const prefix = `${commitmentId}_`;
  for (const [occId, meta] of Object.entries(skippedOccurrences || {})) {
    if (!occId.startsWith(prefix)) continue;
    if (seenKeys.has(occId)) continue;
    const dateKey = occId.slice(prefix.length).slice(0, 10);
    if (seenKeys.has(dateKey)) continue;
    entries.push({
      id: `skip_${occId}`,
      date: dateKey,
      amount: 0,
      status: 'SKIPPED',
      label: 'Skipped occurrence',
      skipReason: meta?.reason,
    });
    seenKeys.add(occId);
    if (dateKey) seenKeys.add(dateKey);
  }

  // 3. Pending/overdue occurrences in current generated window
  for (const occ of windowOccurrences) {
    if (occ.commitmentId !== commitmentId) continue;
    if (occ.status === 'RECORDED' || seenKeys.has(occ.id) || seenKeys.has(occ.date)) continue;
    entries.push({
      id: `occ_${occ.id}`,
      date: occ.date,
      amount: Number(occ.amount || 0),
      status: occ.isOverdue ? 'OVERDUE' : occ.status,
      label: occ.relativeLabel,
    });
    seenKeys.add(occ.id);
  }

  return entries.sort((a, b) => b.date.localeCompare(a.date));
}
