/**
 * khatabookStudio.ts — Pure helpers for UI 11 Smart Split Studio & Personal Relationship Ledger
 * Zero side effects, zero DB mutations, exact integer-paise arithmetic.
 */

import type { BalanceHistoryRecord, InternalTransferRecord, KhatabookEntry } from '../types';
import {
  getKhatabookDueInfo,
  getKhatabookOriginalAmount,
  getKhatabookPaidAmount,
  getKhatabookRemainingAmount,
  getKhatabookStatus,
  normalizeKhatabookType,
} from '../services/calculations';
import { roundPaise } from './transactionStudio';

export type KhatabookDisplayMode = 'dossiers' | 'ledger' | 'timeline' | 'grouped';

const DISPLAY_MODE_STORAGE_KEY = 'afinity_khatabook_display_mode';

const VALID_DISPLAY_MODES: readonly KhatabookDisplayMode[] = [
  'dossiers',
  'ledger',
  'timeline',
  'grouped',
];

export function sanitizeKhatabookDisplayMode(raw: unknown): KhatabookDisplayMode {
  if (typeof raw === 'string' && (VALID_DISPLAY_MODES as readonly string[]).includes(raw)) {
    return raw as KhatabookDisplayMode;
  }
  return 'dossiers';
}

export function loadKhatabookDisplayMode(): KhatabookDisplayMode {
  try {
    if (typeof localStorage === 'undefined') return 'dossiers';
    return sanitizeKhatabookDisplayMode(localStorage.getItem(DISPLAY_MODE_STORAGE_KEY));
  } catch {
    return 'dossiers';
  }
}

export function saveKhatabookDisplayMode(mode: KhatabookDisplayMode): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(DISPLAY_MODE_STORAGE_KEY, sanitizeKhatabookDisplayMode(mode));
  } catch {
    // Storage quota or restricted iframe — ignore safely
  }
}

/**
 * Generates clean 1-2 character monogram initials preserving original person identity.
 */
export function getPersonMonogram(name: string): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return '?';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

export interface EqualSplitResult {
  myShare: number;
  shares: number[];
  totalPeople: number;
  baseShare: number;
  roundingAdjustmentPaise: number;
}

/**
 * Distributes totalAmount equally across (1 + otherCount) people using exact integer paise.
 * Remainder paise (if any) are assigned to personal share so total strictly equals totalAmount.
 */
export function computeEqualSplitPaise(totalAmount: number, otherCount: number): EqualSplitResult {
  const count = Math.max(1, Math.floor(otherCount));
  const totalPeople = 1 + count;
  const totalPaise = Math.round(Math.max(0, Number(totalAmount) || 0) * 100);
  if (totalPaise === 0) {
    return {
      myShare: 0,
      shares: Array(count).fill(0),
      totalPeople,
      baseShare: 0,
      roundingAdjustmentPaise: 0,
    };
  }
  const basePaise = Math.floor(totalPaise / totalPeople);
  const remainderPaise = totalPaise - basePaise * totalPeople;
  const myShare = (basePaise + remainderPaise) / 100;
  const shares = Array.from({ length: count }, () => basePaise / 100);
  return {
    myShare: roundPaise(myShare),
    shares: shares.map((s) => roundPaise(s)),
    totalPeople,
    baseShare: roundPaise(basePaise / 100),
    roundingAdjustmentPaise: remainderPaise,
  };
}

export interface AllocationSegment {
  id: string;
  label: string;
  amount: number;
  percentage: number;
  isSelf: boolean;
  toneVar: string;
}

const PARTICIPANT_TONES = [
  'var(--chart-1)',
  'var(--chart-3)',
  'var(--chart-5)',
  'var(--chart-6)',
  'var(--color-info)',
  'var(--color-warning)',
];

/**
 * Builds proportional visualization segments from live Smart Split form values.
 * Never fabricates percentages when bill amount is zero or negative.
 */
export function computeProportionalAllocation(input: {
  totalAmount: number;
  myShare: number;
  participants: Array<{ id: string; name: string; share: number }>;
}): {
  segments: AllocationSegment[];
  allocatedTotal: number;
  recoverableTotal: number;
  unallocatedAmount: number;
  isExactMatch: boolean;
  hasValidTotal: boolean;
} {
  const totalPaise = Math.round(Math.max(0, Number(input.totalAmount) || 0) * 100);
  const myPaise = Math.round(Math.max(0, Number(input.myShare) || 0) * 100);
  const participantPaiseList = input.participants.map((p) =>
    Math.round(Math.max(0, Number(p.share) || 0) * 100)
  );
  const recoverablePaise = participantPaiseList.reduce((acc, v) => acc + v, 0);
  const allocatedPaise = myPaise + recoverablePaise;
  const diffPaise = totalPaise - allocatedPaise;
  const hasValidTotal = totalPaise > 0;

  const segments: AllocationSegment[] = [];
  if (hasValidTotal) {
    if (myPaise > 0) {
      segments.push({
        id: 'self',
        label: 'Your Share',
        amount: myPaise / 100,
        percentage: (myPaise / totalPaise) * 100,
        isSelf: true,
        toneVar: 'var(--color-positive)',
      });
    }
    input.participants.forEach((p, idx) => {
      const paise = participantPaiseList[idx];
      if (paise > 0) {
        segments.push({
          id: p.id,
          label: p.name.trim() || `Participant ${idx + 1}`,
          amount: paise / 100,
          percentage: (paise / totalPaise) * 100,
          isSelf: false,
          toneVar: PARTICIPANT_TONES[idx % PARTICIPANT_TONES.length],
        });
      }
    });
  }

  return {
    segments,
    allocatedTotal: allocatedPaise / 100,
    recoverableTotal: recoverablePaise / 100,
    unallocatedAmount: diffPaise / 100,
    isExactMatch: hasValidTotal && diffPaise === 0,
    hasValidTotal,
  };
}

export type EntryRelationshipKind =
  | 'Smart Split Reimbursement'
  | 'Money Lent'
  | 'Borrowed / Payable';

export function getEntryRelationshipKind(entry: Partial<KhatabookEntry>): EntryRelationshipKind {
  const type = normalizeKhatabookType(entry.entryType || entry.type);
  if (type === 'PAYABLE') return 'Borrowed / Payable';
  if (entry.isSmartSplit || entry.cashflowTransactionId) {
    return 'Smart Split Reimbursement';
  }
  return 'Money Lent';
}

export interface KhatabookStatusDisplayMeta {
  key: 'ARCHIVED' | 'PAID' | 'OVERDUE' | 'DUE_SOON' | 'PARTIALLY_PAID' | 'OPEN';
  label: string;
  detailText: string;
  colorVar: string;
  softVar: string;
  borderVar: string;
}

export function getKhatabookStatusMeta(entry: Partial<KhatabookEntry>): KhatabookStatusDisplayMeta {
  const isArchived = (entry.status || '').toString().toUpperCase() === 'ARCHIVED';
  if (isArchived) {
    return {
      key: 'ARCHIVED',
      label: 'Archived',
      detailText: 'Excluded from active totals',
      colorVar: 'var(--color-text-muted)',
      softVar: 'var(--color-bg-subtle)',
      borderVar: 'var(--color-border-subtle)',
    };
  }

  const status = getKhatabookStatus(entry);
  const dueInfo = getKhatabookDueInfo(entry);

  if (status === 'PAID') {
    return {
      key: 'PAID',
      label: 'Fully Settled',
      detailText: 'Zero balance remaining',
      colorVar: 'var(--color-positive)',
      softVar: 'var(--color-positive-soft)',
      borderVar: 'var(--color-positive-border)',
    };
  }
  if (status === 'OVERDUE') {
    return {
      key: 'OVERDUE',
      label: 'Overdue',
      detailText: dueInfo.displayText,
      colorVar: 'var(--color-negative)',
      softVar: 'var(--color-negative-soft)',
      borderVar: 'var(--color-negative-border)',
    };
  }
  if (dueInfo.isDueSoon) {
    return {
      key: 'DUE_SOON',
      label: dueInfo.isDueToday ? 'Due Today' : 'Due Soon',
      detailText: dueInfo.displayText,
      colorVar: 'var(--color-warning)',
      softVar: 'var(--color-warning-soft)',
      borderVar: 'var(--color-warning-border)',
    };
  }
  if (status === 'PARTIALLY_PAID') {
    const orig = getKhatabookOriginalAmount(entry);
    const paid = getKhatabookPaidAmount(entry);
    const pct = orig > 0 ? Math.round((paid / orig) * 100) : 0;
    return {
      key: 'PARTIALLY_PAID',
      label: 'Partially Settled',
      detailText: `${pct}% settled`,
      colorVar: 'var(--color-info)',
      softVar: 'var(--color-info-soft)',
      borderVar: 'var(--color-info-border)',
    };
  }
  return {
    key: 'OPEN',
    label: 'Outstanding',
    detailText: dueInfo.displayText,
    colorVar: 'var(--color-accent-primary)',
    softVar: 'var(--color-accent-primary-soft)',
    borderVar: 'var(--color-border-strong)',
  };
}

export interface SettlementValidationResult {
  valid: boolean;
  reason?: string;
}

export function validateSettlementAmount(
  amount: number,
  remaining: number
): SettlementValidationResult {
  const remPaise = Math.round(Math.max(0, Number(remaining) || 0) * 100);
  if (remPaise <= 0) {
    return { valid: false, reason: 'This entry is already fully settled.' };
  }
  const amtNum = Number(amount);
  if (!Number.isFinite(amtNum) || amtNum <= 0) {
    return { valid: false, reason: 'Settlement amount must be greater than ₹0.' };
  }
  const amtPaise = Math.round(amtNum * 100);
  if (amtPaise <= 0) {
    return { valid: false, reason: 'Settlement amount must be at least ₹0.01.' };
  }
  if (amtPaise > remPaise) {
    return {
      valid: false,
      reason: `Settlement cannot exceed remaining ₹${(remPaise / 100).toLocaleString('en-IN')}.`,
    };
  }
  return { valid: true };
}

export interface SettlementPreviewResult {
  remainingAfter: number;
  paidAfter: number;
  isFullSettlement: boolean;
  accountAfter: number | null;
  netWorthDelta: number;
  isInsufficientFunds: boolean;
}

export function computeSettlementPreview(input: {
  original: number;
  paid: number;
  remaining: number;
  settlementAmount: number;
  accountBalance?: number;
  isReceivable: boolean;
  hasAccount: boolean;
}): SettlementPreviewResult {
  const settlePaise = Math.round(Math.max(0, Number(input.settlementAmount) || 0) * 100);
  const remPaise = Math.round(Math.max(0, Number(input.remaining) || 0) * 100);
  const paidPaise = Math.round(Math.max(0, Number(input.paid) || 0) * 100);

  const remainingAfter = Math.max(0, remPaise - settlePaise) / 100;
  const paidAfter = (paidPaise + settlePaise) / 100;
  const isFullSettlement = remPaise > 0 && settlePaise >= remPaise;

  let accountAfter: number | null = null;
  let isInsufficientFunds = false;

  if (input.hasAccount && typeof input.accountBalance === 'number') {
    const balPaise = Math.round(input.accountBalance * 100);
    const nextBalPaise = input.isReceivable ? balPaise + settlePaise : balPaise - settlePaise;
    accountAfter = nextBalPaise / 100;
    isInsufficientFunds = !input.isReceivable && settlePaise > balPaise;
  }

  return {
    remainingAfter: roundPaise(remainingAfter),
    paidAfter: roundPaise(paidAfter),
    isFullSettlement,
    accountAfter: accountAfter !== null ? roundPaise(accountAfter) : null,
    netWorthDelta: 0, // Strictly neutral asset-to-asset or asset-to-liability settlement
    isInsufficientFunds,
  };
}

export interface RelationshipTimelineItem {
  id: string;
  kind: 'entry_created' | 'settlement';
  timestamp: number;
  dateLabel: string;
  personName: string;
  isReceivable: boolean;
  amount: number;
  subtitle: string;
  notes?: string;
  entryId: string;
  previousBalance?: number;
  newBalance?: number;
  accountLabel?: string;
}

/**
 * Merges real Khatabook entries, balance history settlement transitions, and linked transfers
 * chronologically without fabricating missing transitions.
 */
export function buildRelationshipTimeline(
  entries: KhatabookEntry[],
  balanceHistory: BalanceHistoryRecord[],
  transfers?: InternalTransferRecord[]
): RelationshipTimelineItem[] {
  const entryMap = new Map<string, KhatabookEntry>();
  entries.forEach((e) => entryMap.set(e.id, e));

  const items: RelationshipTimelineItem[] = [];

  entries.forEach((entry) => {
    const type = normalizeKhatabookType(entry.entryType || entry.type);
    const rawDate = entry.date || entry.createdAt || '';
    const ts = rawDate ? new Date(rawDate).getTime() : 0;
    items.push({
      id: `entry-${entry.id}`,
      kind: 'entry_created',
      timestamp: Number.isFinite(ts) ? ts : 0,
      dateLabel: rawDate,
      personName: entry.personName,
      isReceivable: type === 'RECEIVABLE',
      amount: getKhatabookOriginalAmount(entry),
      subtitle: getEntryRelationshipKind(entry),
      notes: entry.notes || entry.reason,
      entryId: entry.id,
    });
  });

  (balanceHistory || []).forEach((hist) => {
    if (hist.entityType !== 'khatabook') return;
    const entry = entryMap.get(hist.entityId);
    if (!entry) return;
    const type = normalizeKhatabookType(entry.entryType || entry.type);
    const ts = hist.timestamp ? new Date(hist.timestamp).getTime() : 0;
    const linkedTransfer = (transfers || []).find(
      (t) =>
        t.notes?.includes(entry.id) &&
        Math.abs(new Date(t.timestamp || 0).getTime() - ts) < 60_000
    );
    items.push({
      id: `settle-${hist.id}`,
      kind: 'settlement',
      timestamp: Number.isFinite(ts) ? ts : 0,
      dateLabel: hist.timestamp,
      personName: entry.personName,
      isReceivable: type === 'RECEIVABLE',
      amount: roundPaise(Math.abs(hist.changeAmount || 0)),
      subtitle: type === 'RECEIVABLE' ? 'Received Settlement' : 'Paid Settlement',
      notes: hist.notes,
      entryId: entry.id,
      previousBalance: hist.previousBalance,
      newBalance: hist.newBalance,
      accountLabel: linkedTransfer
        ? type === 'RECEIVABLE'
          ? linkedTransfer.toEntityName
          : linkedTransfer.fromEntityName
        : undefined,
    });
  });

  items.sort((a, b) => b.timestamp - a.timestamp);
  return items;
}
