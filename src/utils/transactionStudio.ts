/**
 * Afinity Transaction Studio Utilities
 * Pure, framework-agnostic helpers for safe arithmetic amount entry (zero eval/Function),
 * exact paise math, local-calendar dates, real-history suggestions, read-only financial
 * impact previews, Quick Copy sanitization, and Tracking-Only safe edit diffs.
 */

import type { BalanceImpactMode, CashflowTransaction } from '../types';

export const MAX_TRANSACTION_AMOUNT = 1_000_000_000_000; // ₹1 lakh crore hard sanity cap

export function roundPaise(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function getLocalDateOffset(daysOffset = 0, referenceDate: Date = new Date()): string {
  const d = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() + daysOffset
  );
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getLocalTodayDate(referenceDate?: Date): string {
  return getLocalDateOffset(0, referenceDate);
}

export function getLocalYesterdayDate(referenceDate?: Date): string {
  return getLocalDateOffset(-1, referenceDate);
}

export function formatMaskedInstrumentId(raw?: string | null): string {
  if (!raw) return '';
  const digits = String(raw).replace(/\D/g, '');
  if (digits.length === 0) return '';
  const last4 = digits.slice(-4);
  return `•••• ${last4}`;
}

// ============================================================
// SAFE ARITHMETIC AMOUNT PARSER (Recursive Descent — NO eval)
// ============================================================

export type AmountEvalResult =
  | {
      ok: true;
      value: number;
      expression: string;
      hasOperators: boolean;
    }
  | {
      ok: false;
      error: string;
    };

type Token =
  | { kind: 'num'; value: number }
  | { kind: 'op'; value: '+' | '-' | '*' | '/' }
  | { kind: 'lparen' }
  | { kind: 'rparen' };

function tokenizeExpression(input: string): { ok: true; tokens: Token[] } | { ok: false; error: string } {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i++;
      continue;
    }

    // Ignore Indian/international thousands commas & currency symbol inside user-pasted amounts
    if (ch === ',' || ch === '₹') {
      i++;
      continue;
    }

    // Normalize common typographic math operators
    if (ch === '×' || ch === 'x' || ch === 'X') {
      tokens.push({ kind: 'op', value: '*' });
      i++;
      continue;
    }
    if (ch === '÷') {
      tokens.push({ kind: 'op', value: '/' });
      i++;
      continue;
    }
    if (ch === '−' || ch === '–') {
      tokens.push({ kind: 'op', value: '-' });
      i++;
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      tokens.push({ kind: 'op', value: ch });
      i++;
      continue;
    }

    if (ch === '(') {
      tokens.push({ kind: 'lparen' });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ kind: 'rparen' });
      i++;
      continue;
    }

    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let numStr = '';
      let dotCount = 0;
      while (i < input.length && ((input[i] >= '0' && input[i] <= '9') || input[i] === '.' || input[i] === ',')) {
        if (input[i] === ',') {
          i++;
          continue;
        }
        if (input[i] === '.') {
          dotCount++;
          if (dotCount > 1) {
            return { ok: false, error: 'Invalid decimal number format.' };
          }
        }
        numStr += input[i];
        i++;
      }
      if (numStr === '.' || numStr.length === 0) {
        return { ok: false, error: 'Incomplete decimal number.' };
      }
      const parsed = Number(numStr);
      if (!Number.isFinite(parsed)) {
        return { ok: false, error: 'Number is out of range.' };
      }
      tokens.push({ kind: 'num', value: parsed });
      continue;
    }

    return { ok: false, error: `Unsupported character "${ch}" in amount expression.` };
  }

  return { ok: true, tokens };
}

/**
 * Safely evaluates simple arithmetic expressions like `250 + 120 + 80`, `(500 * 2) - 150`,
 * or `1200 / 3` using a recursive-descent parser with zero dynamic code execution.
 * Enforces positive, finite results rounded to exact paise (2 decimals).
 */
export function evaluateAmountExpression(raw: string): AmountEvalResult {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Enter an amount greater than ₹0.' };
  }
  if (trimmed.length > 120) {
    return { ok: false, error: 'Expression is too long.' };
  }

  const tokenized = tokenizeExpression(trimmed);
  if (tokenized.ok === false) {
    return { ok: false, error: tokenized.error };
  }
  const { tokens } = tokenized;
  if (tokens.length === 0) {
    return { ok: false, error: 'Enter an amount greater than ₹0.' };
  }

  const hasOperators = tokens.some((t) => t.kind === 'op' || t.kind === 'lparen' || t.kind === 'rparen');
  let pos = 0;

  const peek = (): Token | undefined => tokens[pos];
  const consume = (): Token | undefined => tokens[pos++];

  let parseError: string | null = null;
  let depth = 0;

  const parseExpression = (): number => {
    let left = parseTerm();
    while (!parseError) {
      const next = peek();
      if (next && next.kind === 'op' && (next.value === '+' || next.value === '-')) {
        consume();
        const right = parseTerm();
        left = next.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parseUnary();
    while (!parseError) {
      const next = peek();
      if (next && next.kind === 'op' && (next.value === '*' || next.value === '/')) {
        consume();
        const right = parseUnary();
        if (next.value === '*') {
          left = left * right;
        } else {
          if (right === 0) {
            parseError = 'Cannot divide by zero.';
            return 0;
          }
          left = left / right;
        }
      } else {
        break;
      }
    }
    return left;
  };

  const parseUnary = (): number => {
    const next = peek();
    if (next && next.kind === 'op' && (next.value === '+' || next.value === '-')) {
      consume();
      const val = parseUnary();
      return next.value === '-' ? -val : val;
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    const next = peek();
    if (!next) {
      parseError = 'Expression is incomplete.';
      return 0;
    }
    if (next.kind === 'num') {
      consume();
      return next.value;
    }
    if (next.kind === 'lparen') {
      depth++;
      if (depth > 16) {
        parseError = 'Too many nested parentheses.';
        return 0;
      }
      consume();
      const val = parseExpression();
      const close = peek();
      if (!close || close.kind !== 'rparen') {
        parseError = 'Unbalanced parentheses.';
        return 0;
      }
      consume();
      depth--;
      return val;
    }
    parseError = 'Unexpected operator in expression.';
    return 0;
  };

  const rawResult = parseExpression();

  if (parseError) {
    return { ok: false, error: parseError };
  }
  if (pos < tokens.length) {
    return { ok: false, error: 'Unexpected trailing input in expression.' };
  }
  if (!Number.isFinite(rawResult)) {
    return { ok: false, error: 'Result is not a valid finite amount.' };
  }

  const rounded = roundPaise(rawResult);
  if (rounded <= 0) {
    return { ok: false, error: 'Amount must be greater than ₹0.' };
  }
  if (rounded > MAX_TRANSACTION_AMOUNT) {
    return { ok: false, error: 'Amount exceeds the maximum supported limit.' };
  }

  return {
    ok: true,
    value: rounded,
    expression: trimmed,
    hasOperators,
  };
}

export function validatePositiveAmount(raw: string | number): { ok: true; value: number } | { ok: false; error: string } {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) {
      return { ok: false, error: 'Please enter an amount greater than ₹0.' };
    }
    const rounded = roundPaise(raw);
    if (rounded <= 0) {
      return { ok: false, error: 'Please enter an amount greater than ₹0.' };
    }
    if (rounded > MAX_TRANSACTION_AMOUNT) {
      return { ok: false, error: 'Amount exceeds the maximum supported limit.' };
    }
    return { ok: true, value: rounded };
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Please enter an amount greater than ₹0.' };
  }
  const normalized = trimmed.replace(/[₹,\s]/g, '');
  const numeric = Number(normalized);
  if (!Number.isFinite(numeric)) {
    return { ok: false, error: 'Please enter a valid numeric amount.' };
  }
  return validatePositiveAmount(numeric);
}

// ============================================================
// REAL LOCAL HISTORY SUGGESTIONS (Zero fabrication)
// ============================================================

export function extractRecentMerchants(
  transactions: ReadonlyArray<CashflowTransaction> | undefined,
  type: CashflowTransaction['type'],
  limit = 6
): string[] {
  if (!transactions || transactions.length === 0) return [];
  const counts = new Map<string, { label: string; count: number; latest: string }>();

  for (const tx of transactions) {
    if (tx.type !== type) continue;
    const raw = (type === 'INCOME' ? tx.description || tx.merchant : tx.merchant || tx.description) || '';
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length < 2) continue;
    const key = trimmed.toLowerCase();
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
      if (tx.date > existing.latest) existing.latest = tx.date;
    } else {
      counts.set(key, { label: trimmed, count: 1, latest: tx.date || '' });
    }
  }

  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count || b.latest.localeCompare(a.latest))
    .slice(0, limit)
    .map((x) => x.label);
}

export function extractRecentCategoryIds(
  transactions: ReadonlyArray<CashflowTransaction> | undefined,
  type: CashflowTransaction['type'],
  activeCategoryIds: ReadonlySet<string>,
  limit = 5
): string[] {
  if (!transactions || transactions.length === 0) return [];
  const counts = new Map<string, { id: string; count: number; latest: string }>();

  for (const tx of transactions) {
    if (tx.type !== type || !tx.categoryId || !activeCategoryIds.has(tx.categoryId)) continue;
    const existing = counts.get(tx.categoryId);
    if (existing) {
      existing.count += 1;
      if (tx.date > existing.latest) existing.latest = tx.date;
    } else {
      counts.set(tx.categoryId, { id: tx.categoryId, count: 1, latest: tx.date || '' });
    }
  }

  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count || b.latest.localeCompare(a.latest))
    .slice(0, limit)
    .map((x) => x.id);
}

export function extractRecentAccountKeys(
  transactions: ReadonlyArray<CashflowTransaction> | undefined,
  type: CashflowTransaction['type'],
  activeAccountKeys: ReadonlySet<string>,
  limit = 4
): string[] {
  if (!transactions || transactions.length === 0) return [];
  const counts = new Map<string, { key: string; count: number; latest: string }>();

  for (const tx of transactions) {
    if (tx.type !== type) continue;
    const acctType = type === 'INCOME' ? tx.destinationType || tx.paymentSourceType : tx.paymentSourceType;
    const acctId = type === 'INCOME' ? tx.destinationId || tx.paymentSourceId : tx.paymentSourceId;
    if (!acctType || !acctId) continue;
    const key = `${acctType}:${acctId}`;
    if (!activeAccountKeys.has(key)) continue;
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
      if (tx.date > existing.latest) existing.latest = tx.date;
    } else {
      counts.set(key, { key, count: 1, latest: tx.date || '' });
    }
  }

  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count || b.latest.localeCompare(a.latest))
    .slice(0, limit)
    .map((x) => x.key);
}

// ============================================================
// READ-ONLY FINANCIAL IMPACT PREVIEW CALCULATORS
// ============================================================

export interface ImpactPreviewLine {
  label: string;
  before?: number;
  after?: number;
  delta?: number;
  formattedValue?: string;
  tone: 'positive' | 'negative' | 'neutral' | 'warning';
}

export interface StudioImpactPreview {
  title: string;
  mode: BalanceImpactMode | 'ATOMIC_LINKED';
  netWorthDelta: number;
  netWorthLabel: string;
  lines: ImpactPreviewLine[];
  note?: string;
}

export function computeExpenseImpactPreview(params: {
  mode: BalanceImpactMode;
  amount: number;
  sourceName: string;
  isCreditCard: boolean;
  currentBalanceOrOutstanding?: number;
  creditLimit?: number;
  isSplit?: boolean;
  myShare?: number;
  otherReceivablesTotal?: number;
  cashbackAmount?: number;
  cashbackDestName?: string;
}): StudioImpactPreview {
  const {
    mode,
    amount,
    sourceName,
    isCreditCard,
    currentBalanceOrOutstanding,
    isSplit,
    myShare = 0,
    otherReceivablesTotal = 0,
    cashbackAmount = 0,
    cashbackDestName,
  } = params;

  const bill = roundPaise(Math.max(0, amount));
  const personalExpense = isSplit ? roundPaise(Math.max(0, myShare)) : bill;
  const cashback = roundPaise(Math.max(0, cashbackAmount));

  if (mode === 'TRACKING_ONLY') {
    return {
      title: 'Tracking-Only Ledger Entry',
      mode: 'TRACKING_ONLY',
      netWorthDelta: 0,
      netWorthLabel: '₹0 (Tracking Only)',
      lines: [
        {
          label: 'Live Account Balance',
          formattedValue: 'Unchanged (₹0 impact)',
          tone: 'neutral',
        },
        {
          label: 'Cashflow Expense Total',
          delta: -personalExpense,
          tone: 'negative',
        },
        ...(isSplit && otherReceivablesTotal > 0
          ? [{
              label: 'Smart Split Receivables',
              delta: roundPaise(otherReceivablesTotal),
              tone: 'positive' as const,
            }]
          : []),
      ],
      note: 'Recorded for reporting and budget tracking without modifying any live account or card balance.',
    };
  }

  const lines: ImpactPreviewLine[] = [];
  if (typeof currentBalanceOrOutstanding === 'number' && Number.isFinite(currentBalanceOrOutstanding)) {
    if (isCreditCard) {
      lines.push({
        label: `${sourceName} Outstanding`,
        before: roundPaise(currentBalanceOrOutstanding),
        after: roundPaise(currentBalanceOrOutstanding + bill),
        delta: bill,
        tone: 'negative',
      });
    } else {
      lines.push({
        label: `${sourceName} Balance`,
        before: roundPaise(currentBalanceOrOutstanding),
        after: roundPaise(currentBalanceOrOutstanding - bill),
        delta: -bill,
        tone: 'negative',
      });
    }
  } else {
    lines.push({
      label: sourceName,
      formattedValue: 'Balance unavailable',
      tone: 'neutral',
    });
  }

  if (isSplit) {
    lines.push({
      label: 'Your Personal Expense',
      delta: -personalExpense,
      tone: 'negative',
    });
    if (otherReceivablesTotal > 0) {
      lines.push({
        label: 'Receivables (Others Owe You)',
        delta: roundPaise(otherReceivablesTotal),
        tone: 'positive',
      });
    }
  }

  if (cashback > 0 && cashbackDestName) {
    lines.push({
      label: `Cashback to ${cashbackDestName}`,
      delta: cashback,
      tone: 'positive',
    });
  }

  const netWorthDelta = roundPaise(cashback - personalExpense);
  return {
    title: isSplit ? 'Linked Accounting · Smart Split' : 'Linked Accounting Impact',
    mode: 'LINKED_ACCOUNTING',
    netWorthDelta,
    netWorthLabel: netWorthDelta === 0 ? '₹0' : undefined as unknown as string,
    lines,
  };
}

export function computeIncomeImpactPreview(params: {
  mode: BalanceImpactMode;
  amount: number;
  destinationName: string;
  currentBalance?: number;
  goalName?: string;
  goalContribution?: number;
}): StudioImpactPreview {
  const amt = roundPaise(Math.max(0, params.amount));
  const goalAmt = roundPaise(Math.max(0, params.goalContribution || 0));

  if (params.mode === 'TRACKING_ONLY') {
    return {
      title: 'Tracking-Only Income Entry',
      mode: 'TRACKING_ONLY',
      netWorthDelta: 0,
      netWorthLabel: '₹0 (Tracking Only)',
      lines: [
        { label: 'Live Account Balance', formattedValue: 'Unchanged (₹0 impact)', tone: 'neutral' },
        { label: 'Cashflow Income Total', delta: amt, tone: 'positive' },
        ...(params.goalName && goalAmt > 0
          ? [{ label: `Goal Allocation (${params.goalName})`, delta: goalAmt, tone: 'positive' as const }]
          : []),
      ],
      note: 'Included in income analytics with zero change to live account balances.',
    };
  }

  const lines: ImpactPreviewLine[] = [];
  if (typeof params.currentBalance === 'number' && Number.isFinite(params.currentBalance)) {
    lines.push({
      label: `${params.destinationName} Balance`,
      before: roundPaise(params.currentBalance),
      after: roundPaise(params.currentBalance + amt),
      delta: amt,
      tone: 'positive',
    });
  } else {
    lines.push({
      label: params.destinationName,
      formattedValue: 'Balance unavailable',
      tone: 'neutral',
    });
  }

  if (params.goalName && goalAmt > 0) {
    lines.push({
      label: `Attributed to ${params.goalName}`,
      formattedValue: `Included inside income (not double-counted)`,
      tone: 'neutral',
    });
  }

  return {
    title: 'Linked Accounting Impact',
    mode: 'LINKED_ACCOUNTING',
    netWorthDelta: amt,
    netWorthLabel: '',
    lines,
  };
}

export function computeTransferImpactPreview(params: {
  mode: BalanceImpactMode;
  amount: number;
  sourceName: string;
  sourceBalance?: number;
  destName: string;
  destBalance?: number;
}): StudioImpactPreview {
  const amt = roundPaise(Math.max(0, params.amount));

  if (params.mode === 'TRACKING_ONLY') {
    return {
      title: 'Tracking-Only Transfer Record',
      mode: 'TRACKING_ONLY',
      netWorthDelta: 0,
      netWorthLabel: '₹0 (Neutral)',
      lines: [
        { label: params.sourceName, formattedValue: 'Unchanged (Tracking Only)', tone: 'neutral' },
        { label: params.destName, formattedValue: 'Unchanged (Tracking Only)', tone: 'neutral' },
      ],
      note: 'Logged in cashflow ledger only. Neither live account balance changes.',
    };
  }

  const lines: ImpactPreviewLine[] = [];
  if (typeof params.sourceBalance === 'number' && Number.isFinite(params.sourceBalance)) {
    lines.push({
      label: params.sourceName,
      before: roundPaise(params.sourceBalance),
      after: roundPaise(params.sourceBalance - amt),
      delta: -amt,
      tone: 'negative',
    });
  }
  if (typeof params.destBalance === 'number' && Number.isFinite(params.destBalance)) {
    lines.push({
      label: params.destName,
      before: roundPaise(params.destBalance),
      after: roundPaise(params.destBalance + amt),
      delta: amt,
      tone: 'positive',
    });
  }

  return {
    title: 'Internal Transfer Impact',
    mode: 'LINKED_ACCOUNTING',
    netWorthDelta: 0,
    netWorthLabel: '₹0 (Internal Movement)',
    lines,
    note: 'Moves funds between your own accounts without counting as income or expense.',
  };
}

// ============================================================
// QUICK COPY SANITIZATION & TRACKING-ONLY EDIT DIFF
// ============================================================

export interface QuickCopySanitizedMeta {
  copiedFromTransactionId: string;
  preservedBalanceImpactMode?: BalanceImpactMode;
  suggestedDate: string;
}

/**
 * Computes safe metadata for duplicating an existing transaction into a new entry.
 * Always keeps original immutable, strips link IDs, preserves TRACKING_ONLY mode,
 * and tags `copiedFromTransactionId`.
 */
export function buildQuickCopyMeta(
  tx: Pick<CashflowTransaction, 'id' | 'balanceImpactMode'>,
  todayDate: string = getLocalTodayDate()
): QuickCopySanitizedMeta {
  return {
    copiedFromTransactionId: tx.id,
    preservedBalanceImpactMode: tx.balanceImpactMode === 'TRACKING_ONLY' ? 'TRACKING_ONLY' : undefined,
    suggestedDate: todayDate,
  };
}

export interface TrackingOnlyDiffItem {
  field: string;
  label: string;
  from: string;
  to: string;
}

export function diffTrackingOnlyChanges(
  original: Pick<
    CashflowTransaction,
    'amount' | 'date' | 'merchant' | 'description' | 'notes' | 'categoryName' | 'subcategoryName'
  >,
  next: {
    amount: number;
    date: string;
    merchant?: string;
    description?: string;
    notes?: string;
    categoryName?: string;
    subcategoryName?: string;
  }
): TrackingOnlyDiffItem[] {
  const diffs: TrackingOnlyDiffItem[] = [];
  if (roundPaise(original.amount) !== roundPaise(next.amount)) {
    diffs.push({
      field: 'amount',
      label: 'Amount',
      from: `₹${roundPaise(original.amount).toLocaleString('en-IN')}`,
      to: `₹${roundPaise(next.amount).toLocaleString('en-IN')}`,
    });
  }
  if ((original.date || '') !== (next.date || '')) {
    diffs.push({ field: 'date', label: 'Date', from: original.date || '—', to: next.date || '—' });
  }
  if ((original.categoryName || '') !== (next.categoryName || '')) {
    diffs.push({
      field: 'category',
      label: 'Category',
      from: original.categoryName || '—',
      to: next.categoryName || '—',
    });
  }
  if ((original.subcategoryName || '') !== (next.subcategoryName || '')) {
    diffs.push({
      field: 'subcategory',
      label: 'Subcategory',
      from: original.subcategoryName || '—',
      to: next.subcategoryName || '—',
    });
  }
  const origMerchant = (original.merchant || original.description || '').trim();
  const nextMerchant = (next.merchant || next.description || '').trim();
  if (origMerchant !== nextMerchant) {
    diffs.push({
      field: 'merchant',
      label: 'Merchant / Title',
      from: origMerchant || '—',
      to: nextMerchant || '—',
    });
  }
  const origNotes = (original.notes || '').trim();
  const nextNotes = (next.notes || '').trim();
  if (origNotes !== nextNotes) {
    diffs.push({
      field: 'notes',
      label: 'Notes',
      from: origNotes || '—',
      to: nextNotes || '—',
    });
  }
  return diffs;
}

/**
 * Checks whether a transaction record is eligible for a balance-neutral refund.
 * Blocks Tracking-Only entries and fully refunded entries.
 */
export function getRefundEligibility(
  tx: CashflowTransaction | null | undefined
): { eligible: boolean; remainingRefundable: number; reason?: string } {
  if (!tx) return { eligible: false, remainingRefundable: 0, reason: 'No transaction selected.' };
  if (tx.type !== 'EXPENSE') {
    return { eligible: false, remainingRefundable: 0, reason: 'Only Expense transactions can be refunded.' };
  }
  if (tx.balanceImpactMode === 'TRACKING_ONLY') {
    return {
      eligible: false,
      remainingRefundable: 0,
      reason: 'Tracking-Only expenses cannot trigger balance-affecting refunds. Edit or record a separate entry instead.',
    };
  }
  const bill = roundPaise(Number(tx.totalAmount || tx.amount || 0));
  const alreadyRefunded = roundPaise(Number(tx.refundDetails?.totalRefunded || 0));
  const remaining = Math.max(0, roundPaise(bill - alreadyRefunded));
  if (remaining <= 0) {
    return { eligible: false, remainingRefundable: 0, reason: 'This expense has already been fully refunded.' };
  }
  return { eligible: true, remainingRefundable: remaining };
}
