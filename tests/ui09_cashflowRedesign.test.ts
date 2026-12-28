import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { CashflowTransaction } from '../src/types';
import { formatPercentage, formatRupee, setGlobalDisplayPreferences } from '../src/utils/formatters';
import {
  computeCashflowOverview,
  computeCategorySpendingDistribution,
  exportCashflowTransactionsCsv,
  filterCashflowTransactions,
  groupTransactionsByCategory,
  groupTransactionsByDay,
  parseLocalDateKey,
  resolvePeriodDateRange,
  sanitizeCashflowDisplayMode,
  sortCashflowTransactions,
  toLocalDateKey,
} from '../src/utils/cashflowDisplayPrefs';

function makeTx(overrides: Partial<CashflowTransaction> & { id: string }): CashflowTransaction {
  return {
    type: 'EXPENSE',
    categoryId: 'cat_food',
    categoryName: 'Food & Dining',
    subcategoryId: 'sub_dining',
    subcategoryName: 'Restaurant',
    amount: 500,
    date: '2026-12-15',
    paymentSourceType: 'bank',
    paymentSourceId: 'bank_1',
    paymentSourceName: 'HDFC Savings',
    createdAt: '2026-12-15T10:00:00.000Z',
    updatedAt: '2026-12-15T10:00:00.000Z',
    ...overrides,
  };
}

describe('UI 09 — Cashflow & Transaction Management Reconstruction', () => {
  it('regression: HomePage does not duplicate ++ sign before formatPercentage or P&L', () => {
    const formatted = formatPercentage(22.58, true);
    assert.equal(formatted, '+22.58%');
    assert.ok(!formatted.startsWith('++'), 'formatPercentage must never emit ++');

    const homeSrc = fs.readFileSync(path.resolve('src/pages/Home/HomePage.tsx'), 'utf8');
    assert.ok(
      !homeSrc.includes("{investmentValuation.isPositive ? '+' : ''}\n                        {formatPercentage(") &&
        !homeSrc.includes("{investmentValuation.isPositive ? '+' : ''}{formatPercentage("),
      'HomePage must not prepend + manually before formatPercentage'
    );
    assert.ok(
      homeSrc.includes('formatRupee(investmentValuation.totalPnl, { showSign: true })'),
      'HomePage P&L must use formatRupee showSign for Privacy Mode safety'
    );
  });

  it('sanitizes persisted Cashflow display modes safely', () => {
    assert.equal(sanitizeCashflowDisplayMode('editorial'), 'editorial');
    assert.equal(sanitizeCashflowDisplayMode('journal'), 'journal');
    assert.equal(sanitizeCashflowDisplayMode('terminal'), 'terminal');
    assert.equal(sanitizeCashflowDisplayMode('category_groups'), 'category_groups');
    assert.equal(sanitizeCashflowDisplayMode('unknown_mode'), 'editorial');
    assert.equal(sanitizeCashflowDisplayMode(null), 'editorial');
    assert.equal(sanitizeCashflowDisplayMode(42), 'editorial');
  });

  it('resolves period date ranges using local calendar semantics without UTC shift', () => {
    const ref = new Date(2026, 11, 20, 0, 5, 0); // Dec 20, 2026 00:05 local
    assert.equal(toLocalDateKey(ref), '2026-12-20');
    const parsed = parseLocalDateKey('2026-12-20');
    assert.ok(parsed);
    assert.equal(parsed!.getFullYear(), 2026);
    assert.equal(parsed!.getMonth(), 11);
    assert.equal(parsed!.getDate(), 20);

    const todayRange = resolvePeriodDateRange('today', ref, '', '', ref);
    assert.equal(todayRange.startDate, '2026-12-20');
    assert.equal(todayRange.endDate, '2026-12-20');

    const prevMonthRange = resolvePeriodDateRange('prev_month', ref, '', '', ref);
    assert.equal(prevMonthRange.startDate, '2026-11-01');
    assert.equal(prevMonthRange.endDate, '2026-11-30');

    const thisMonthRange = resolvePeriodDateRange('this_month', ref, '', '', ref);
    assert.equal(thisMonthRange.startDate, '2026-12-01');
    assert.equal(thisMonthRange.endDate, '2026-12-31');
    assert.equal(thisMonthRange.isIncompleteCurrentMonth, true);

    const allTimeRange = resolvePeriodDateRange('all_time', ref, '', '', ref);
    assert.equal(allTimeRange.startDate, '');
    assert.equal(allTimeRange.endDate, '');
  });

  it('excludes transfers, card payments, and investments from income/expense/net cashflow totals', () => {
    const txs: CashflowTransaction[] = [
      makeTx({ id: 'i1', type: 'INCOME', amount: 85000, categoryName: 'Salary' }),
      makeTx({ id: 'e1', type: 'EXPENSE', amount: 12000.5, categoryName: 'Rent' }),
      makeTx({ id: 't1', type: 'TRANSFER', amount: 25000, destinationName: 'ICICI Savings' }),
      makeTx({ id: 'c1', type: 'CARD_PAYMENT', amount: 15000, destinationName: 'Regalia Gold' }),
      makeTx({ id: 'v1', type: 'INVESTMENT', amount: 10000, investmentDetails: { investmentName: 'Nifty 50 Index' } as any }),
    ];
    const overview = computeCashflowOverview(txs);
    assert.equal(overview.incomeTotal, 85000);
    assert.equal(overview.expenseTotal, 12000.5);
    assert.equal(overview.netCashflow, 72999.5);
    assert.equal(overview.transferTotal, 25000);
    assert.equal(overview.cardPaymentTotal, 15000);
    assert.equal(overview.investmentTotal, 10000);
    assert.equal(overview.totalCount, 5);
    assert.equal(overview.leadingCategory?.name, 'Rent');
  });

  it('computes net spending accurately with refunds (myShare-aware) and cashback', () => {
    const txs: CashflowTransaction[] = [
      makeTx({
        id: 'e_refund',
        type: 'EXPENSE',
        amount: 4000,
        categoryId: 'cat_shopping',
        categoryName: 'Shopping',
        refundDetails: {
          totalRefunded: 1500,
          myTotalRefundShare: 1500,
          remainingRefundable: 2500,
          refunds: [],
        },
      }),
      makeTx({
        id: 'e_cb',
        type: 'EXPENSE',
        amount: 2000,
        categoryId: 'cat_shopping',
        categoryName: 'Shopping',
        cashbackDetails: {
          enabled: true,
          amount: 200,
          destinationType: 'bank',
          destinationId: 'bank_1',
          destinationName: 'HDFC',
        } as any,
      }),
      makeTx({
        id: 'e_split_refund',
        type: 'EXPENSE',
        amount: 1000, // myShare
        isSplit: true,
        categoryId: 'cat_dining',
        categoryName: 'Dining',
        refundDetails: {
          totalRefunded: 800,
          myTotalRefundShare: 400, // only my share reduces my net spend
          remainingRefundable: 1200,
          refunds: [],
        },
      }),
    ];

    const overview = computeCashflowOverview(txs);
    assert.equal(overview.expenseTotal, 7000);
    assert.equal(overview.refundTotal, 1900);
    assert.equal(overview.cashbackTotal, 200);
    assert.equal(overview.netSpending, 4900);

    const dist = computeCategorySpendingDistribution(txs);
    assert.equal(dist[0].name, 'Shopping');
    assert.equal(dist[0].netAmount, 4300);
    assert.equal(dist[1].name, 'Dining');
    assert.equal(dist[1].netAmount, 600);
  });

  it('groups daily and category views cleanly without double-counting transfers', () => {
    const txs: CashflowTransaction[] = [
      makeTx({ id: 'a', date: '2026-12-15', type: 'INCOME', amount: 5000, categoryName: 'Freelance' }),
      makeTx({ id: 'b', date: '2026-12-15', type: 'EXPENSE', amount: 1200, categoryName: 'Food' }),
      makeTx({ id: 'c', date: '2026-12-15', type: 'TRANSFER', amount: 10000 }),
      makeTx({ id: 'd', date: '2026-12-14', type: 'EXPENSE', amount: 300, categoryName: 'Food' }),
    ];

    const days = groupTransactionsByDay(txs);
    assert.equal(days.length, 2);
    assert.equal(days[0].dateKey, '2026-12-15');
    assert.equal(days[0].incomeTotal, 5000);
    assert.equal(days[0].expenseTotal, 1200);
    assert.equal(days[0].netCashflow, 3800);
    assert.equal(days[0].transferTotal, 10000);

    const cats = groupTransactionsByCategory(txs);
    const food = cats.find((c) => c.categoryName === 'Food');
    assert.ok(food);
    assert.equal(food!.expenseTotal, 1500);
    assert.equal(food!.count, 2);
  });

  it('filters by source, mode, type, batch, amount range, and search query', () => {
    const txs: CashflowTransaction[] = [
      makeTx({
        id: 'mm1',
        source: 'MONEY_MANAGER',
        balanceImpactMode: 'TRACKING_ONLY',
        importBatchId: 'batch_1',
        merchant: 'Swiggy Instamart',
        amount: 642.5,
        categoryName: 'Groceries',
        subcategoryName: 'Online',
      }),
      makeTx({
        id: 'nat1',
        source: 'AFINITY_NATIVE',
        balanceImpactMode: 'LINKED_ACCOUNTING',
        merchant: 'Blue Tokai Coffee',
        amount: 320,
        categoryName: 'Food',
        isSplit: true,
      }),
    ];

    const byMm = filterCashflowTransactions(txs, {
      sourceFilter: 'MONEY_MANAGER',
      typeFilter: 'ALL',
      categoryFilter: 'ALL',
      subcategoryFilter: 'ALL',
      accountFilter: 'ALL',
      batchFilter: 'batch_1',
      minAmount: '500',
      maxAmount: '700',
      searchQuery: 'instamart',
    });
    assert.equal(byMm.length, 1);
    assert.equal(byMm[0].id, 'mm1');

    const bySplit = filterCashflowTransactions(txs, {
      sourceFilter: 'LINKED_ACCOUNTING',
      typeFilter: 'SMART_SPLIT',
      categoryFilter: 'ALL',
      subcategoryFilter: 'ALL',
      accountFilter: 'ALL',
      batchFilter: 'ALL',
      searchQuery: '',
    });
    assert.equal(bySplit.length, 1);
    assert.equal(bySplit[0].id, 'nat1');
  });

  it('sorts deterministically across all sort modes', () => {
    const txs: CashflowTransaction[] = [
      makeTx({ id: '1', date: '2026-12-10', amount: 300, categoryName: 'Utilities' }),
      makeTx({ id: '2', date: '2026-12-15', amount: 1500, categoryName: 'Dining' }),
      makeTx({ id: '3', date: '2026-12-12', amount: 50, categoryName: 'Coffee' }),
    ];
    assert.deepEqual(sortCashflowTransactions(txs, 'newest').map((t) => t.id), ['2', '3', '1']);
    assert.deepEqual(sortCashflowTransactions(txs, 'oldest').map((t) => t.id), ['1', '3', '2']);
    assert.deepEqual(sortCashflowTransactions(txs, 'highest').map((t) => t.id), ['2', '1', '3']);
    assert.deepEqual(sortCashflowTransactions(txs, 'lowest').map((t) => t.id), ['3', '1', '2']);
    assert.deepEqual(sortCashflowTransactions(txs, 'category').map((t) => t.id), ['3', '2', '1']);
  });

  it('neutralizes CSV formula injection and preserves exact paise values', () => {
    const txs: CashflowTransaction[] = [
      makeTx({
        id: 'csv1',
        amount: 1234.56,
        merchant: '=HYPERLINK("http://evil")',
        notes: '+SUM(A1:A2)',
      }),
    ];
    const csv = exportCashflowTransactionsCsv(txs);
    assert.ok(csv.includes('1234.56'), 'CSV must preserve exact paise');
    assert.ok(csv.includes("'=HYPERLINK"), 'CSV must neutralize = formula injection');
    assert.ok(csv.includes("'+SUM"), 'CSV must neutralize + formula injection');
  });

  it('respects Privacy Mode masking cleanly without stray leading signs', () => {
    setGlobalDisplayPreferences({ privacyMode: true });
    try {
      assert.equal(formatRupee(54321, { showSign: true }), '₹•••••');
      assert.equal(formatRupee(-1234, { showSign: true }), '₹•••••');
    } finally {
      setGlobalDisplayPreferences({ privacyMode: false });
    }
  });

  it('static hygiene: reconstructed Cashflow core files contain zero hardcoded dark colors, emojis, animate-pulse, or native confirm()', () => {
    const files = [
      'src/pages/Cashflow/CashflowPage.tsx',
      'src/components/cashflow/CashflowHero.tsx',
      'src/components/cashflow/CashflowMonthlyOverview.tsx',
      'src/components/cashflow/CashflowTransactionLedger.tsx',
      'src/components/cashflow/CashflowSpendingCard.tsx',
      'src/components/cashflow/CashflowFilterSheet.tsx',
      'src/components/cashflow/CashflowConfirmModal.tsx',
      'src/components/cashflow/TransactionAuditInspectorModal.tsx',
      'src/components/cashflow/BudgetProgressCard.tsx',
      'src/components/cashflow/FinancialGoalsCard.tsx',
      'src/components/cashflow/MoneyManagerReconciliationModal.tsx',
    ];
    const forbidden = [
      'bg-[#090f',
      'bg-[#0b13',
      'bg-slate-900',
      'border-slate-800',
      'from-blue-600',
      'animate-pulse',
      'animate-bounce',
      'window.confirm(',
      '💳',
      '📈',
      '🎯',
    ];
    for (const file of files) {
      const content = fs.readFileSync(path.resolve(file), 'utf8');
      for (const token of forbidden) {
        assert.ok(!content.includes(token), `${file} contains forbidden token: ${token}`);
      }
    }
  });
});
