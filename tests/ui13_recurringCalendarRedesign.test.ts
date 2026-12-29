import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  generateScheduledOccurrences,
  isOccurrenceAlreadyRecorded,
} from '../src/services/recurringCommitmentsService';
import {
  bucketOccurrencesByHorizon,
  buildCalendarMonthGrid,
  buildWeeklyAgenda,
  computeNextCommitmentOccurrence,
  diffLocalDays,
  evaluateAggregateFundingSafety,
  getCommitmentHistory,
  getMonthEndPolicyNote,
  getNormalizedEquivalents,
  parseLocalDateKey,
  sanitizeHorizonDisplayMode,
  summarizeHorizonMetrics,
  toLocalDateKey,
} from '../src/utils/financialHorizon';
import { formatRupee, setGlobalDisplayPreferences } from '../src/utils/formatters';
import type {
  BankAccount,
  CashflowTransaction,
  CreditCard,
  RecurringCommitment,
  SIPRecord,
} from '../src/types';

function makeBank(overrides: Partial<BankAccount> = {}): BankAccount {
  return {
    id: 'bank_hdfc',
    name: 'HDFC Salary',
    displayName: 'HDFC Salary Account',
    institutionName: 'HDFC Bank',
    balance: 10000,
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  } as BankAccount;
}

function makeCard(overrides: Partial<CreditCard> = {}): CreditCard {
  return {
    id: 'card_1',
    cardName: 'HDFC Regalia',
    displayName: 'HDFC Regalia',
    issuer: 'HDFC Bank',
    creditLimit: 100000,
    outstanding: 7000,
    outstandingBalance: 7000,
    dueDate: '2026-05-15',
    billingDate: 25,
    paymentDueDay: 15,
    autoPay: true,
    isAutoPayEnabled: true,
    paymentBankAccountId: 'bank_hdfc',
    paymentBankName: 'HDFC Salary Account',
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  } as CreditCard;
}

function makeSip(overrides: Partial<SIPRecord> = {}): SIPRecord {
  return {
    id: 'sip_alpha_01',
    fundName: 'Parag Parikh Flexi Cap',
    amount: 5000,
    deductionDay: 10,
    frequency: 'monthly',
    status: 'active',
    sipStatus: 'active',
    bankAccountId: 'bank_hdfc',
    bankName: 'HDFC Salary Account',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  } as SIPRecord;
}

describe('UI 13 — Financial Horizon, Recurring Commitments & Calendar', () => {
  it('handles Jan 31, Feb 28 (non-leap), Feb 29 (leap year), Apr 30, and year transitions cleanly', () => {
    const rule31: RecurringCommitment = {
      id: 'rc_31',
      name: 'Month-End Rent',
      type: 'EXPENSE',
      amount: 12000,
      frequency: 'MONTHLY',
      dayOfMonth: 31,
      status: 'ACTIVE',
      sourceType: 'bank',
      sourceId: 'bank_hdfc',
    };

    const nonLeap = generateScheduledOccurrences({
      commitments: [rule31],
      startDate: '2025-01-01',
      endDate: '2025-04-30',
      refDate: new Date(2025, 0, 1),
    });
    assert.deepEqual(
      nonLeap.map((o) => o.date),
      ['2025-01-31', '2025-02-28', '2025-03-31', '2025-04-30']
    );

    const leap = generateScheduledOccurrences({
      commitments: [rule31],
      startDate: '2024-01-01',
      endDate: '2024-04-30',
      refDate: new Date(2024, 0, 1),
    });
    assert.deepEqual(
      leap.map((o) => o.date),
      ['2024-01-31', '2024-02-29', '2024-03-31', '2024-04-30']
    );

    // Year boundary transition (Dec 2025 -> Jan 2026)
    const yearCross = generateScheduledOccurrences({
      commitments: [rule31],
      startDate: '2025-12-01',
      endDate: '2026-01-31',
      refDate: new Date(2025, 11, 15),
    });
    assert.deepEqual(
      yearCross.map((o) => o.date),
      ['2025-12-31', '2026-01-31']
    );

    // Preview & policy note
    const policy31 = getMonthEndPolicyNote(31, 'MONTHLY');
    assert.ok(policy31 && policy31.includes('29th in leap years'));
    const nextPreview = computeNextCommitmentOccurrence(
      { frequency: 'MONTHLY', dayOfMonth: 31 },
      new Date(2024, 1, 1) // Feb 1, 2024 (leap)
    );
    assert.equal(nextPreview.nextDateKey, '2024-02-29');
  });

  it('supports WEEKLY, BIWEEKLY, QUARTERLY, YEARLY, and DAILY frequencies deterministically', () => {
    const weekly: RecurringCommitment = {
      id: 'rc_w',
      name: 'Weekly Groceries',
      type: 'EXPENSE',
      amount: 1500,
      frequency: 'WEEKLY',
      startDate: '2026-05-01',
      status: 'ACTIVE',
    };
    const biweekly: RecurringCommitment = {
      id: 'rc_bw',
      name: 'Biweekly Maid',
      type: 'EXPENSE',
      amount: 2000,
      frequency: 'BIWEEKLY',
      startDate: '2026-05-01',
      status: 'ACTIVE',
    };
    const quarterly: RecurringCommitment = {
      id: 'rc_q',
      name: 'Quarterly Maintenance',
      type: 'EXPENSE',
      amount: 6000,
      frequency: 'QUARTERLY',
      dayOfMonth: 15,
      startDate: '2026-01-15',
      status: 'ACTIVE',
    };
    const yearly: RecurringCommitment = {
      id: 'rc_y',
      name: 'Annual Insurance',
      type: 'EXPENSE',
      amount: 18000,
      frequency: 'YEARLY',
      dayOfMonth: 29,
      startDate: '2024-02-29',
      status: 'ACTIVE',
    };

    const occW = generateScheduledOccurrences({
      commitments: [weekly],
      startDate: '2026-05-01',
      endDate: '2026-05-31',
      refDate: new Date(2026, 4, 1),
    });
    assert.deepEqual(
      occW.map((o) => o.date),
      ['2026-05-01', '2026-05-08', '2026-05-15', '2026-05-22', '2026-05-29']
    );

    const occBw = generateScheduledOccurrences({
      commitments: [biweekly],
      startDate: '2026-05-01',
      endDate: '2026-05-31',
      refDate: new Date(2026, 4, 1),
    });
    assert.deepEqual(
      occBw.map((o) => o.date),
      ['2026-05-01', '2026-05-15', '2026-05-29']
    );

    const occQ = generateScheduledOccurrences({
      commitments: [quarterly],
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      refDate: new Date(2026, 0, 1),
    });
    assert.deepEqual(
      occQ.map((o) => o.date),
      ['2026-01-15', '2026-04-15', '2026-07-15', '2026-10-15']
    );

    const occY = generateScheduledOccurrences({
      commitments: [yearly],
      startDate: '2025-01-01',
      endDate: '2028-12-31',
      refDate: new Date(2025, 0, 1),
    });
    assert.deepEqual(
      occY.map((o) => o.date),
      ['2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29']
    );
  });

  it('prevents duplicate recording and strictly isolates TRACKING_ONLY transactions', () => {
    const rent: RecurringCommitment = {
      id: 'rc_rent',
      name: 'House Rent',
      type: 'EXPENSE',
      amount: 8000,
      frequency: 'MONTHLY',
      dayOfMonth: 7,
      status: 'ACTIVE',
    };

    const trackingOnlyTx = {
      id: 'tx_track_1',
      type: 'EXPENSE',
      amount: 8000,
      date: '2026-05-07',
      occurrenceDate: '2026-05-07',
      recurringCommitmentId: 'rc_rent',
      scheduledEventId: 'rc_rent_2026-05-07',
      balanceImpactMode: 'TRACKING_ONLY',
    } as CashflowTransaction;

    const occTracking = generateScheduledOccurrences({
      commitments: [rent],
      cashflowTransactions: [trackingOnlyTx],
      startDate: '2026-05-01',
      endDate: '2026-05-31',
      refDate: new Date(2026, 4, 1),
    });
    assert.equal(occTracking[0].status, 'UPCOMING');
    assert.equal(isOccurrenceAlreadyRecorded(occTracking[0], [trackingOnlyTx]), false);

    const linkedTx: CashflowTransaction = {
      ...trackingOnlyTx,
      id: 'tx_linked_1',
      balanceImpactMode: 'LINKED_ACCOUNTING',
    };

    const occLinked = generateScheduledOccurrences({
      commitments: [rent],
      cashflowTransactions: [linkedTx],
      startDate: '2026-05-01',
      endDate: '2026-05-31',
      refDate: new Date(2026, 4, 1),
    });
    assert.equal(occLinked[0].status, 'RECORDED');
    assert.equal(occLinked[0].linkedTransactionId, 'tx_linked_1');
    assert.equal(isOccurrenceAlreadyRecorded(occLinked[0], [linkedTx]), true);
  });

  it('supports skip/unskip neutrality across standard commitments, SIPs, and credit cards, and ignores PAUSED rules', () => {
    const pausedRule: RecurringCommitment = {
      id: 'rc_paused',
      name: 'Paused Gym',
      type: 'EXPENSE',
      amount: 2000,
      frequency: 'MONTHLY',
      dayOfMonth: 5,
      status: 'PAUSED',
    };
    const activeRule: RecurringCommitment = {
      id: 'rc_bill',
      name: 'Internet Bill',
      type: 'EXPENSE',
      amount: 999,
      frequency: 'MONTHLY',
      dayOfMonth: 5,
      status: 'ACTIVE',
      sourceType: 'bank',
      sourceId: 'bank_hdfc',
    };
    const sip = makeSip();
    const card = makeCard({ dueDate: '2026-05-15' });

    const skippedMap = {
      'rc_bill_2026-05-05': { skippedAt: '2026-05-01T00:00:00Z', reason: 'Paid via partner' },
      'rc_sip_sip_alpha_01_2026-05-10': { skippedAt: '2026-05-01T00:00:00Z', reason: 'One-month pause' },
    };

    const occs = generateScheduledOccurrences({
      commitments: [pausedRule, activeRule],
      sips: [sip],
      creditCards: [card],
      bankAccounts: [makeBank()],
      skippedOccurrences: skippedMap,
      startDate: '2026-05-01',
      endDate: '2026-05-31',
      refDate: new Date(2026, 4, 1),
    });

    assert.equal(occs.some((o) => o.commitmentId === 'rc_paused'), false);
    assert.equal(occs.find((o) => o.commitmentId === 'rc_bill')?.status, 'SKIPPED');
    assert.equal(occs.find((o) => o.commitmentId === 'rc_sip_sip_alpha_01')?.status, 'SKIPPED');

    // Unskipped regenerates cleanly as UPCOMING with no historical replay
    const unskipped = generateScheduledOccurrences({
      commitments: [activeRule],
      sips: [sip],
      skippedOccurrences: {},
      startDate: '2026-05-01',
      endDate: '2026-05-31',
      refDate: new Date(2026, 4, 1),
    });
    assert.equal(unskipped.find((o) => o.commitmentId === 'rc_bill')?.status, 'UPCOMING');
    assert.equal(unskipped.find((o) => o.commitmentId === 'rc_sip_sip_alpha_01')?.status, 'UPCOMING');
  });

  it('computes aggregate funding shortfall across card + SIP + bills on same account and excludes expected income', () => {
    const bank = makeBank({ balance: 10000 });
    const card = makeCard({ outstanding: 7000, outstandingBalance: 7000, dueDate: '2026-05-15' });
    const sip = makeSip({ amount: 5000, deductionDay: 10 });
    const salary: RecurringCommitment = {
      id: 'rc_salary',
      name: 'Salary',
      type: 'INCOME',
      amount: 80000,
      frequency: 'MONTHLY',
      dayOfMonth: 2,
      destinationType: 'bank',
      destinationId: 'bank_hdfc',
      status: 'ACTIVE',
    };
    const unassignedBill: RecurringCommitment = {
      id: 'rc_unassigned',
      name: 'Unlinked Utility',
      type: 'EXPENSE',
      amount: 1500,
      frequency: 'MONTHLY',
      dayOfMonth: 12,
      status: 'ACTIVE',
    };

    const occs = generateScheduledOccurrences({
      commitments: [salary, unassignedBill],
      sips: [sip],
      creditCards: [card],
      bankAccounts: [bank],
      startDate: '2026-05-01',
      endDate: '2026-05-31',
      refDate: new Date(2026, 4, 1),
    });

    const report = evaluateAggregateFundingSafety({
      occurrences: occs,
      bankAccounts: [bank],
      creditCards: [card],
      sips: [sip],
      refDate: new Date(2026, 4, 1),
    });

    assert.equal(report.hasShortfall, true);
    assert.equal(report.shortfallAccountCount, 1);
    const hdfc = report.accounts[0];
    assert.equal(hdfc.availableBalance, 10000);
    assert.equal(hdfc.cardTotal, 7000);
    assert.equal(hdfc.sipTotal, 5000);
    assert.equal(hdfc.totalRequired, 12000);
    assert.equal(hdfc.shortfall, 2000); // ₹10k - ₹7k - ₹5k = ₹2k shortfall (₹80k salary IGNORED!)
    assert.equal(hdfc.riskOrigin, 'COMBINED');
    assert.equal(hdfc.timeline.length, 2);
    assert.equal(hdfc.timeline[0].projectedBalanceAfter, 5000);
    assert.equal(hdfc.timeline[1].projectedBalanceAfter, -2000);
    assert.equal(hdfc.timeline[1].causesShortfall, true);

    assert.equal(report.unassignedObligations.length, 1);
    assert.equal(report.totalUnassignedAmount, 1500);
  });

  it('prevents double counting of shared credit limit pools', () => {
    const cardA = makeCard({
      id: 'c_a',
      displayName: 'HDFC Regalia',
      creditLimit: 200000,
      outstanding: 30000,
      outstandingBalance: 30000,
      creditLimitGroupId: 'grp_hdfc_shared',
    });
    const cardB = makeCard({
      id: 'c_b',
      displayName: 'HDFC Swiggy',
      creditLimit: 200000,
      outstanding: 20000,
      outstandingBalance: 20000,
      creditLimitGroupId: 'grp_hdfc_shared',
    });
    const report = evaluateAggregateFundingSafety({
      occurrences: [],
      bankAccounts: [makeBank()],
      creditCards: [cardA, cardB],
      refDate: new Date(2026, 4, 1),
    });
    assert.equal(report.sharedLimitGroups.length, 1);
    assert.equal(report.sharedLimitGroups[0].sharedLimit, 200000);
    assert.equal(report.sharedLimitGroups[0].combinedOutstanding, 50000);
    assert.equal(report.sharedLimitGroups[0].availableLimit, 150000);
    assert.equal(report.sharedLimitGroups[0].utilizationPercent, 25);
  });

  it('buckets occurrences without double counting and separates outflow categories accurately', () => {
    const todayKey = '2026-05-10';
    const occs = [
      { id: '1', commitmentId: 'a', name: 'Overdue Rent', type: 'EXPENSE', amount: 8000, date: '2026-05-05', status: 'DUE', relativeLabel: '5d overdue', daysRemaining: -5, isDue: true, isOverdue: true, frequency: 'MONTHLY' },
      { id: '2', commitmentId: 'b', name: 'Card Due Today', type: 'CARD_PAYMENT', amount: 5000, date: '2026-05-10', status: 'DUE', relativeLabel: 'Due Today', daysRemaining: 0, isDue: true, isOverdue: false, frequency: 'MONTHLY' },
      { id: '3', commitmentId: 'c', name: 'SIP Tomorrow', type: 'SIP', amount: 4000, date: '2026-05-11', status: 'UPCOMING', relativeLabel: 'Tomorrow', daysRemaining: 1, isDue: false, isOverdue: false, frequency: 'MONTHLY' },
      { id: '4', commitmentId: 'd', name: 'Broadband 7d', type: 'EXPENSE', amount: 1000, date: '2026-05-15', status: 'UPCOMING', relativeLabel: 'In 5 days', daysRemaining: 5, isDue: false, isOverdue: false, frequency: 'MONTHLY' },
      { id: '5', commitmentId: 'e', name: 'Salary 20d', type: 'INCOME', amount: 50000, date: '2026-05-30', status: 'UPCOMING', relativeLabel: 'In 20 days', daysRemaining: 20, isDue: false, isOverdue: false, frequency: 'MONTHLY' },
      { id: '6', commitmentId: 'f', name: 'Transfer', type: 'TRANSFER', amount: 2000, date: '2026-06-20', status: 'UPCOMING', relativeLabel: 'In 41 days', daysRemaining: 41, isDue: false, isOverdue: false, frequency: 'MONTHLY' },
    ] as any[];

    const buckets = bucketOccurrencesByHorizon(occs, todayKey);
    const totalBucketed = buckets.reduce((sum, b) => sum + b.items.length, 0);
    assert.equal(totalBucketed, occs.length);
    assert.equal(buckets.find((b) => b.key === 'overdue')?.items.length, 1);
    assert.equal(buckets.find((b) => b.key === 'today')?.items.length, 1);
    assert.equal(buckets.find((b) => b.key === 'tomorrow')?.items.length, 1);
    assert.equal(buckets.find((b) => b.key === 'next_7')?.items.length, 1);
    assert.equal(buckets.find((b) => b.key === 'days_8_30')?.items.length, 1);
    assert.equal(buckets.find((b) => b.key === 'beyond_30')?.items.length, 1);

    const summary = summarizeHorizonMetrics(occs, todayKey);
    assert.equal(summary.consumptionExpenses, 9000);
    assert.equal(summary.cardRepayments, 5000);
    assert.equal(summary.investmentContributions, 4000);
    assert.equal(summary.internalTransfers, 2000);
    assert.equal(summary.totalUpcomingOutflows, 18000);
    assert.equal(summary.expectedInflows, 50000);
    assert.equal(summary.overdueAmount, 8000);
    assert.equal(summary.next7DaysOutflows, 10000);
    assert.equal(summary.next30DaysOutflows, 10000);

    // Calendar grid & Weekly agenda sanity
    const grid = buildCalendarMonthGrid(2026, 4, occs, todayKey);
    assert.ok(grid.length >= 28 && grid.length % 7 === 0);
    assert.equal(grid.find((c) => c.dateKey === '2026-05-10')?.isToday, true);
    assert.equal(grid.find((c) => c.dateKey === '2026-05-05')?.hasOverdue, true);

    const week = buildWeeklyAgenda(todayKey, occs, todayKey);
    assert.equal(week.length, 7);
    assert.equal(week[0].dateKey, todayKey);
  });

  it('computes normalized monthly/annual equivalents and real occurrence history without fabrication', () => {
    const q = getNormalizedEquivalents(9000, 'QUARTERLY');
    assert.equal(q.monthlyEquivalent, 3000);
    assert.equal(q.annualEquivalent, 36000);
    assert.equal(q.isNormalized, true);

    const y = getNormalizedEquivalents(12000, 'YEARLY');
    assert.equal(y.monthlyEquivalent, 1000);
    assert.equal(y.annualEquivalent, 12000);

    const history = getCommitmentHistory({
      commitmentId: 'rc_rent',
      cashflowTransactions: [
        {
          id: 'tx_1',
          type: 'EXPENSE',
          amount: 8000,
          date: '2026-04-07',
          recurringCommitmentId: 'rc_rent',
          merchant: 'Landlord',
          balanceImpactMode: 'LINKED_ACCOUNTING',
        } as unknown as CashflowTransaction,
        {
          id: 'tx_track',
          type: 'EXPENSE',
          amount: 8000,
          date: '2026-03-07',
          recurringCommitmentId: 'rc_rent',
          balanceImpactMode: 'TRACKING_ONLY',
        } as CashflowTransaction,
      ],
      skippedOccurrences: {
        'rc_rent_2026-02-07': { skippedAt: '2026-02-07T00:00:00Z', reason: 'Waived' },
      },
      windowOccurrences: [],
    });

    assert.equal(history.length, 2); // LINKED + SKIPPED only; TRACKING_ONLY excluded
    assert.equal(history[0].status, 'RECORDED');
    assert.equal(history[1].status, 'SKIPPED');
  });

  it('sanitizes display mode persistence, respects Privacy Mode, and keeps local date parsing exact', () => {
    assert.equal(sanitizeHorizonDisplayMode('calendar'), 'calendar');
    assert.equal(sanitizeHorizonDisplayMode('ledger'), 'ledger');
    assert.equal(sanitizeHorizonDisplayMode('invalid_mode'), 'horizon');
    assert.equal(sanitizeHorizonDisplayMode(null), 'horizon');

    const d = parseLocalDateKey('2026-02-28');
    assert.ok(d);
    assert.equal(toLocalDateKey(d), '2026-02-28');
    assert.equal(parseLocalDateKey('2025-02-29'), null); // invalid leap day rejected
    assert.equal(diffLocalDays('2026-05-10', '2026-05-05'), 5);

    setGlobalDisplayPreferences({ privacyMode: true });
    assert.equal(formatRupee(125000), '₹•••••');
    setGlobalDisplayPreferences({ privacyMode: false });
  });

  it('preserves PERF 01 lazy loading, zero native dialogs, and zero undefined CSS tokens in UI 13 files', () => {
    const root = process.cwd();
    const cashflowPage = fs.readFileSync(path.join(root, 'src/pages/Cashflow/CashflowPage.tsx'), 'utf8');
    assert.match(cashflowPage, /const CashflowUpcomingView = lazy\(/);
    assert.match(cashflowPage, /const ManageRecurringCommitmentsModal = lazy\(/);

    const ui13Files = [
      'src/components/cashflow/CashflowUpcomingView.tsx',
      'src/components/cashflow/ManageRecurringCommitmentsModal.tsx',
      'src/components/cashflow/horizon/HorizonHero.tsx',
      'src/components/cashflow/horizon/HorizonCalendarPanel.tsx',
      'src/components/cashflow/horizon/HorizonTimelinePanel.tsx',
      'src/components/cashflow/horizon/HorizonFundingSafetyPanel.tsx',
      'src/components/cashflow/horizon/HorizonDossiersPanel.tsx',
      'src/components/cashflow/horizon/HorizonOccurrenceRow.tsx',
    ];

    for (const rel of ui13Files) {
      const src = fs.readFileSync(path.join(root, rel), 'utf8');
      assert.doesNotMatch(src, /\b(window\.)?(alert|confirm|prompt)\s*\(/, `${rel} must not use native dialogs`);
      assert.doesNotMatch(src, /--color-bg-app|--color-accent-soft|--color-accent-contrast/, `${rel} must not use undefined CSS tokens`);
      assert.doesNotMatch(src, /border-l-[24]\b/, `${rel} must not use thick left accent borders`);
      assert.doesNotMatch(src, /animate-pulse/, `${rel} must not use decorative pulsing`);
    }

    // Quick Copy never copies occurrence settlement identifiers
    const copyFnStart = cashflowPage.indexOf('const handleCopyTransaction =');
    const copyFnEnd = cashflowPage.indexOf('const handleExportCsv =');
    const copyFnBody = cashflowPage.slice(copyFnStart, copyFnEnd);
    assert.doesNotMatch(copyFnBody, /scheduledEventId|recurringCommitmentId|occurrenceDate/);
  });
});
