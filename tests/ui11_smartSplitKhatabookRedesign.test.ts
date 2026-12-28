import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildRelationshipTimeline,
  computeEqualSplitPaise,
  computeProportionalAllocation,
  computeSettlementPreview,
  getEntryRelationshipKind,
  getKhatabookStatusMeta,
  getPersonMonogram,
  sanitizeKhatabookDisplayMode,
  validateSettlementAmount,
} from '../src/utils/khatabookStudio';
import type { BalanceHistoryRecord, InternalTransferRecord, KhatabookEntry } from '../src/types';

const UI11_FILES = [
  'src/utils/khatabookStudio.ts',
  'src/components/khatabook/KhatabookDashboardHero.tsx',
  'src/components/khatabook/KhatabookPersonCard.tsx',
  'src/components/khatabook/KhatabookEntryCard.tsx',
  'src/components/khatabook/KhatabookPersonDetailModal.tsx',
  'src/components/khatabook/KhatabookHistoryModal.tsx',
  'src/components/khatabook/KhatabookCommandCenter.tsx',
  'src/components/khatabook/KhatabookSettlementModal.tsx',
  'src/components/khatabook/AddKhatabookEntryModal.tsx',
  'src/components/khatabook/EditKhatabookEntryModal.tsx',
  'src/components/forms/AddKhatabookModal.tsx',
  'src/components/cashflow/studio/SmartSplitStudio.tsx',
  'src/components/cashflow/AddExpenseModal.tsx',
  'src/components/cashflow/TransactionAuditInspectorModal.tsx',
];

describe('UI 11 — Smart Split Studio & Khatabook Personal Relationship Ledger', () => {
  it('computes equal split with exact integer-paise remainder assigned to personal share', () => {
    const res3 = computeEqualSplitPaise(1000, 2); // 3 people
    assert.equal(res3.totalPeople, 3);
    assert.equal(res3.baseShare, 333.33);
    assert.equal(res3.roundingAdjustmentPaise, 1);
    assert.equal(res3.myShare, 333.34);
    assert.deepEqual(res3.shares, [333.33, 333.33]);
    const sum3 = Math.round((res3.myShare + res3.shares.reduce((a, b) => a + b, 0)) * 100);
    assert.equal(sum3, 100000);

    const res4 = computeEqualSplitPaise(2400, 3); // 4 people exact
    assert.equal(res4.roundingAdjustmentPaise, 0);
    assert.equal(res4.myShare, 600);
    assert.deepEqual(res4.shares, [600, 600, 600]);

    const resZero = computeEqualSplitPaise(0, 2);
    assert.equal(resZero.myShare, 0);
    assert.deepEqual(resZero.shares, [0, 0]);
  });

  it('computes proportional allocation segments accurately and never fabricates percentages at zero', () => {
    const zero = computeProportionalAllocation({
      totalAmount: 0,
      myShare: 0,
      participants: [{ id: 'p1', name: 'Aarav', share: 0 }],
    });
    assert.equal(zero.hasValidTotal, false);
    assert.equal(zero.segments.length, 0);
    assert.equal(zero.isExactMatch, false);

    const custom = computeProportionalAllocation({
      totalAmount: 3000,
      myShare: 1200,
      participants: [
        { id: 'p1', name: 'Aarav Mehta', share: 1000 },
        { id: 'p2', name: 'Priya Nair', share: 800 },
      ],
    });
    assert.equal(custom.hasValidTotal, true);
    assert.equal(custom.isExactMatch, true);
    assert.equal(custom.allocatedTotal, 3000);
    assert.equal(custom.recoverableTotal, 1800);
    assert.equal(custom.unallocatedAmount, 0);
    assert.equal(custom.segments.length, 3);
    assert.equal(custom.segments[0].percentage, 40);

    const mismatched = computeProportionalAllocation({
      totalAmount: 3000,
      myShare: 1000,
      participants: [{ id: 'p1', name: 'Aarav', share: 1200 }],
    });
    assert.equal(mismatched.isExactMatch, false);
    assert.equal(mismatched.unallocatedAmount, 800);
  });

  it('validates settlement amounts strictly (partial, full, over, zero, negative, already-settled)', () => {
    assert.equal(validateSettlementAmount(500, 1000).valid, true);
    assert.equal(validateSettlementAmount(1000, 1000).valid, true);
    assert.equal(validateSettlementAmount(1000.01, 1000).valid, false);
    assert.equal(validateSettlementAmount(0, 1000).valid, false);
    assert.equal(validateSettlementAmount(-250, 1000).valid, false);
    assert.equal(validateSettlementAmount(100, 0).valid, false);
    assert.equal(validateSettlementAmount(Number.NaN, 1000).valid, false);
  });

  it('computes net-worth-neutral settlement previews for receivables and payables', () => {
    const recPartial = computeSettlementPreview({
      original: 2000,
      paid: 0,
      remaining: 2000,
      settlementAmount: 750,
      accountBalance: 10000,
      isReceivable: true,
      hasAccount: true,
    });
    assert.equal(recPartial.remainingAfter, 1250);
    assert.equal(recPartial.paidAfter, 750);
    assert.equal(recPartial.isFullSettlement, false);
    assert.equal(recPartial.accountAfter, 10750);
    assert.equal(recPartial.netWorthDelta, 0);
    assert.equal(recPartial.isInsufficientFunds, false);

    const payFull = computeSettlementPreview({
      original: 1500,
      paid: 500,
      remaining: 1000,
      settlementAmount: 1000,
      accountBalance: 800,
      isReceivable: false,
      hasAccount: true,
    });
    assert.equal(payFull.remainingAfter, 0);
    assert.equal(payFull.paidAfter, 1500);
    assert.equal(payFull.isFullSettlement, true);
    assert.equal(payFull.accountAfter, -200);
    assert.equal(payFull.netWorthDelta, 0);
    assert.equal(payFull.isInsufficientFunds, true);
  });

  it('generates monograms, relationship kinds, status labels, and sanitizes display modes', () => {
    assert.equal(getPersonMonogram('Rohan Kulkarni'), 'RK');
    assert.equal(getPersonMonogram('Ananya'), 'AN');
    assert.equal(getPersonMonogram(''), '?');

    assert.equal(
      getEntryRelationshipKind({ entryType: 'RECEIVABLE', isSmartSplit: true }),
      'Smart Split Reimbursement'
    );
    assert.equal(getEntryRelationshipKind({ entryType: 'RECEIVABLE' }), 'Money Lent');
    assert.equal(getEntryRelationshipKind({ entryType: 'PAYABLE' }), 'Borrowed / Payable');

    const archived = getKhatabookStatusMeta({ status: 'ARCHIVED', originalAmount: 500, remainingAmount: 500 });
    assert.equal(archived.key, 'ARCHIVED');
    assert.equal(archived.label, 'Archived');

    const settled = getKhatabookStatusMeta({ status: 'PAID', isSettled: true, originalAmount: 500, paidAmount: 500, remainingAmount: 0 });
    assert.equal(settled.key, 'PAID');
    assert.equal(settled.label, 'Fully Settled');

    assert.equal(sanitizeKhatabookDisplayMode('dossiers'), 'dossiers');
    assert.equal(sanitizeKhatabookDisplayMode('ledger'), 'ledger');
    assert.equal(sanitizeKhatabookDisplayMode('timeline'), 'timeline');
    assert.equal(sanitizeKhatabookDisplayMode('grouped'), 'grouped');
    assert.equal(sanitizeKhatabookDisplayMode('invalid-mode'), 'dossiers');
    assert.equal(sanitizeKhatabookDisplayMode(null), 'dossiers');
  });

  it('builds chronological relationship timeline from entries, balance history, and linked transfers', () => {
    const entries: KhatabookEntry[] = [
      {
        id: 'kb-1',
        name: 'Vikram Rao',
        displayName: 'Vikram Rao',
        personName: 'Vikram Rao',
        entryType: 'RECEIVABLE',
        type: 'receivable',
        originalAmount: 2000,
        paidAmount: 500,
        remainingAmount: 1500,
        amount: 1500,
        date: '2026-12-01',
        status: 'PARTIALLY_PAID',
        isSettled: false,
        createdAt: '2026-12-01T10:00:00.000Z',
        updatedAt: '2026-12-05T10:00:00.000Z',
      },
    ];
    const history: BalanceHistoryRecord[] = [
      {
        id: 'bh-1',
        entityType: 'khatabook',
        entityId: 'kb-1',
        entityName: 'Vikram Rao',
        previousBalance: 2000,
        newBalance: 1500,
        changeAmount: -500,
        notes: 'Settlement',
        timestamp: '2026-12-05T10:00:00.000Z',
      },
    ];
    const transfers: InternalTransferRecord[] = [
      {
        id: 'tr-1',
        fromEntityType: 'khatabook',
        fromEntityId: 'kb-1',
        fromEntityName: 'Vikram Rao',
        toEntityType: 'bank',
        toEntityId: 'bank-1',
        toEntityName: 'HDFC Savings',
        amount: 500,
        transferType: 'cash_to_bank',
        timestamp: '2026-12-05T10:00:05.000Z',
        notes: 'Settlement for kb-1',
      },
    ];

    const timeline = buildRelationshipTimeline(entries, history, transfers);
    assert.equal(timeline.length, 2);
    assert.equal(timeline[0].kind, 'settlement');
    assert.equal(timeline[0].accountLabel, 'HDFC Savings');
    assert.equal(timeline[0].amount, 500);
    assert.equal(timeline[1].kind, 'entry_created');
    assert.equal(timeline[1].amount, 2000);
  });

  it('enforces Premium V3 static hygiene across all UI 11 reconstructed files', () => {
    const forbiddenPatterns: Array<{ label: string; regex: RegExp }> = [
      { label: 'bg-slate-900', regex: /\bbg-slate-900\b/ },
      { label: 'border-slate-800', regex: /\bborder-slate-800\b/ },
      { label: 'from-cyan-600', regex: /\bfrom-cyan-600\b/ },
      { label: 'from-rose-600', regex: /\bfrom-rose-600\b/ },
      { label: 'bg-rose-950', regex: /\bbg-rose-950\b/ },
      { label: 'bg-emerald-950', regex: /\bbg-emerald-950\b/ },
      { label: 'animate-pulse', regex: /\banimate-pulse\b/ },
      { label: 'animate-bounce', regex: /\banimate-bounce\b/ },
      { label: 'undefined --color-bg-app', regex: /--color-bg-app\b/ },
      { label: 'undefined --color-accent-soft', regex: /--color-accent-soft\b/ },
      { label: 'native window.alert/confirm', regex: /\b(?:window\.)?(?:alert|confirm)\s*\(/ },
      { label: 'legacy obsidian_emerald typo', regex: /obsidian_emerald/ },
    ];

    for (const rel of UI11_FILES) {
      const fullPath = path.resolve(process.cwd(), rel);
      assert.equal(fs.existsSync(fullPath), true, `Missing expected file: ${rel}`);
      const content = fs.readFileSync(fullPath, 'utf8');
      for (const rule of forbiddenPatterns) {
        assert.equal(
          rule.regex.test(content),
          false,
          `Forbidden pattern "${rule.label}" found in ${rel}`
        );
      }
    }
  });
});
