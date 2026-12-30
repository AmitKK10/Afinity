import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { CashflowTransaction } from '../src/types';
import {
  CASHFLOW_DISPLAY_MODE_KEY,
  CASHFLOW_RECENT_SEARCHES_KEY,
  clearRecentCashflowSearches,
  computeCashflowOverview,
  computeDailyTotalsMap,
  filterCashflowTransactions,
  findSimilarTransactions,
  formatDayHeading,
  formatTransactionAmountText,
  formatTransactionSummaryText,
  getAvailableCashflowYears,
  groupTransactionsByDay,
  loadCashflowDisplayMode,
  loadRecentCashflowSearches,
  sanitizeCashflowDisplayMode,
  saveCashflowDisplayMode,
  saveRecentCashflowSearch,
  tokenizeSearchQuery,
} from '../src/utils/cashflowDisplayPrefs';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

function makeTx(overrides: Partial<CashflowTransaction> = {}): CashflowTransaction {
  return {
    id: overrides.id || 'tx_1',
    type: overrides.type || 'EXPENSE',
    amount: overrides.amount ?? 100,
    date: overrides.date || '2026-08-30',
    paymentSourceType: overrides.paymentSourceType || 'bank',
    paymentSourceId: overrides.paymentSourceId || 'acc_1',
    paymentSourceName: overrides.paymentSourceName || 'HDFC Savings',
    categoryId: overrides.categoryId || 'cat_food',
    categoryName: overrides.categoryName || 'Food',
    subcategoryId: overrides.subcategoryId || 'sub_dining',
    subcategoryName: overrides.subcategoryName || 'Dining Out',
    description: overrides.description ?? 'Evening coffee',
    createdAt: overrides.createdAt || '2026-08-30T18:30:00',
    updatedAt: overrides.updatedAt || '2026-08-30T18:30:00',
    ...overrides,
  };
}

function withMockWindow<T>(fn: (storage: Storage) => T): T {
  const prevWindow = (globalThis as any).window;
  const storage = createMemoryStorage();
  (globalThis as any).window = { localStorage: storage };
  try {
    return fn(storage);
  } finally {
    if (prevWindow === undefined) delete (globalThis as any).window;
    else (globalThis as any).window = prevWindow;
  }
}

test('CF 01: loadCashflowDisplayMode defaults to Daily Journal for fresh preferences and preserves saved choice', () => {
  withMockWindow((storage) => {
    assert.equal(storage.getItem(CASHFLOW_DISPLAY_MODE_KEY), null);
    assert.equal(loadCashflowDisplayMode(), 'journal');

    saveCashflowDisplayMode('terminal');
    assert.equal(loadCashflowDisplayMode(), 'terminal');

    saveCashflowDisplayMode('editorial');
    assert.equal(loadCashflowDisplayMode(), 'editorial');

    assert.equal(sanitizeCashflowDisplayMode('invalid_mode'), 'editorial');
  });
});

test('CF 01: formatDayHeading produces full local date, weekday, and Today/Yesterday tags without UTC shift', () => {
  const refDate = new Date(2026, 7, 30, 23, 55, 0); // 30 Aug 2026 local late night
  const today = formatDayHeading('2026-08-30', refDate);
  assert.equal(today.title, '30 August 2026');
  assert.equal(today.relativeTag, 'Today');
  assert.equal(today.weekday, 'Sunday');

  const yesterday = formatDayHeading('2026-08-29', refDate);
  assert.equal(yesterday.title, '29 August 2026');
  assert.equal(yesterday.relativeTag, 'Yesterday');
  assert.equal(yesterday.weekday, 'Saturday');

  const earlier = formatDayHeading('2026-08-15', refDate);
  assert.equal(earlier.title, '15 August 2026');
  assert.equal(earlier.relativeTag, undefined);
});

test('CF 01: computeDailyTotalsMap stays accurate across pagination boundaries', () => {
  const txs: CashflowTransaction[] = [];
  // 30 expenses on 2026-08-30 (so PAGE_SIZE = 25 splits the day)
  for (let i = 0; i < 30; i++) {
    txs.push(makeTx({ id: `tx_d_${i}`, date: '2026-08-30', amount: 100 }));
  }
  txs.push(makeTx({ id: 'tx_inc', type: 'INCOME', date: '2026-08-30', amount: 5000 }));
  txs.push(makeTx({ id: 'tx_trf', type: 'TRANSFER', date: '2026-08-30', amount: 1200 }));

  const totalsMap = computeDailyTotalsMap(txs);
  const day = totalsMap.get('2026-08-30');
  assert.ok(day);
  assert.equal(day.count, 32);
  assert.equal(day.expenseTotal, 3000);
  assert.equal(day.incomeTotal, 5000);
  assert.equal(day.netCashflow, 2000);
  assert.equal(day.transferTotal, 1200);

  // Even when only 25 rows are displayed, the grouped day should differ from full totals
  const pagedGroups = groupTransactionsByDay(txs.slice(0, 25));
  assert.equal(pagedGroups[0].count, 25);
  assert.equal(day.count, 32);
});

test('CF 01: Multi-word AND search matches description, category, subcategory, account, month, amount, and type', () => {
  const sample = [
    makeTx({
      id: 't1',
      date: '2026-08-14',
      description: 'Swiggy Biryani',
      categoryName: 'Food',
      subcategoryName: 'Delivery',
      sourceAccountName: 'ICICI Amazon Pay',
      amount: 459.5,
      source: 'MONEY_MANAGER',
      balanceImpactMode: 'TRACKING_ONLY',
    }),
    makeTx({
      id: 't2',
      date: '2026-09-02',
      description: 'Metro Recharge',
      categoryName: 'Transport',
      subcategoryName: 'Transit',
      paymentSourceName: 'Paytm Wallet',
      amount: 500,
    }),
    makeTx({
      id: 't3',
      date: '2026-08-20',
      type: 'CARD_PAYMENT',
      description: 'HDFC Millennia Bill',
      categoryName: 'Bills',
      amount: 12500,
    }),
  ];

  assert.deepEqual(tokenizeSearchQuery('  August   Food  ICICI '), ['august', 'food', 'icici']);

  const r1 = filterCashflowTransactions(sample, {
    sourceFilter: 'ALL',
    typeFilter: 'ALL',
    categoryFilter: 'ALL',
    subcategoryFilter: 'ALL',
    accountFilter: 'ALL',
    batchFilter: 'ALL',
    searchQuery: 'august delivery icici 459.50',
  });
  assert.deepEqual(r1.map((t) => t.id), ['t1']);

  const r2 = filterCashflowTransactions(sample, {
    sourceFilter: 'ALL',
    typeFilter: 'ALL',
    categoryFilter: 'ALL',
    subcategoryFilter: 'ALL',
    accountFilter: 'ALL',
    batchFilter: 'ALL',
    searchQuery: 'money manager tracking',
  });
  assert.deepEqual(r2.map((t) => t.id), ['t1']);

  const r3 = filterCashflowTransactions(sample, {
    sourceFilter: 'ALL',
    typeFilter: 'ALL',
    categoryFilter: 'ALL',
    subcategoryFilter: 'ALL',
    accountFilter: 'ALL',
    batchFilter: 'ALL',
    searchQuery: 'credit bill 12500',
  });
  assert.deepEqual(r3.map((t) => t.id), ['t3']);

  const rOverview = computeCashflowOverview(r1);
  assert.equal(rOverview.expenseTotal, 459.5);
  assert.equal(rOverview.incomeTotal, 0);
  assert.equal(rOverview.netCashflow, -459.5);
});

test('CF 01: Recent search history respects Privacy Mode and never persists sensitive queries when enabled', () => {
  withMockWindow((storage) => {
    clearRecentCashflowSearches();
    const blocked = saveRecentCashflowSearch('Salary Bonus', true);
    assert.equal(blocked.length, 0);
    assert.equal(storage.getItem(CASHFLOW_RECENT_SEARCHES_KEY), null);

    const saved = saveRecentCashflowSearch('Groceries', false);
    assert.deepEqual(saved, ['Groceries']);
    assert.deepEqual(loadRecentCashflowSearches(), ['Groceries']);

    const deduped = saveRecentCashflowSearch('groceries', false);
    assert.deepEqual(deduped, ['groceries']);
    clearRecentCashflowSearches();
    assert.deepEqual(loadRecentCashflowSearches(), []);
  });
});

test('CF 01: Copy Details & Copy Amount respect Privacy Mode and never mutate source transaction', () => {
  const tx = makeTx({
    id: 'copy_tx_1',
    description: 'Private Medical Consultation',
    amount: 2450.75,
    notes: 'Confidential prescription note',
    date: '2026-08-18',
    sourceTime: '14:25:00',
    source: 'MONEY_MANAGER',
    balanceImpactMode: 'TRACKING_ONLY',
  });
  const snapshot = JSON.stringify(tx);

  const visibleSummary = formatTransactionSummaryText(tx, { privacyMode: false });
  assert.ok(visibleSummary.includes('Private Medical Consultation'));
  assert.ok(visibleSummary.includes('2,450.75'));
  assert.ok(visibleSummary.includes('Confidential prescription note'));
  assert.ok(visibleSummary.includes('Tracking Only'));
  assert.equal(formatTransactionAmountText(tx, { privacyMode: false }), '₹2,450.75');

  const maskedSummary = formatTransactionSummaryText(tx, { privacyMode: true });
  assert.ok(!maskedSummary.includes('Private Medical Consultation'));
  assert.ok(!maskedSummary.includes('2,450.75'));
  assert.ok(!maskedSummary.includes('Confidential prescription note'));
  assert.ok(maskedSummary.includes('Privacy Mode'));
  assert.equal(formatTransactionAmountText(tx, { privacyMode: true }), '₹•••••');

  assert.equal(JSON.stringify(tx), snapshot);
});

test('CF 01: findSimilarTransactions is strictly read-only and matches related entries', () => {
  const target = makeTx({
    id: 's1',
    description: 'Blue Tokai Coffee',
    categoryName: 'Food',
    subcategoryName: 'Coffee',
    paymentSourceName: 'HDFC Savings',
  });
  const sameDesc = makeTx({
    id: 's2',
    description: 'Blue Tokai Coffee',
    categoryName: 'Dining',
    subcategoryName: 'Cafe',
    paymentSourceName: 'Cash',
  });
  const sameCatSub = makeTx({
    id: 's3',
    description: 'Third Wave',
    categoryName: 'Food',
    subcategoryName: 'Coffee',
    paymentSourceName: 'Axis Card',
  });
  const unrelated = makeTx({
    id: 's4',
    description: 'Electricity Bill',
    categoryName: 'Utilities',
    subcategoryName: 'Power',
    paymentSourceName: 'ICICI',
  });

  const before = JSON.stringify([target, sameDesc, sameCatSub, unrelated]);
  const res = findSimilarTransactions(target, [target, sameDesc, sameCatSub, unrelated]);
  assert.deepEqual(
    res.matches.map((m) => m.id).sort(),
    ['s2', 's3']
  );
  assert.equal(JSON.stringify([target, sameDesc, sameCatSub, unrelated]), before);
});

test('CF 01: getAvailableCashflowYears collects transaction years descending with adjacent ref years', () => {
  const years = getAvailableCashflowYears(
    [makeTx({ date: '2022-03-01' }), makeTx({ date: '2024-11-12' })],
    2026
  );
  assert.deepEqual(years, [2027, 2026, 2025, 2024, 2022]);
});

test('CF 01: Static hygiene & security checks across updated Cashflow files', () => {
  const files = [
    'src/components/cashflow/CashflowHero.tsx',
    'src/components/cashflow/CashflowTransactionLedger.tsx',
    'src/components/cashflow/CashflowFilterSheet.tsx',
    'src/components/cashflow/TransactionAuditInspectorModal.tsx',
    'src/components/cashflow/CashflowAnalyticsView.tsx',
    'src/pages/Cashflow/CashflowPage.tsx',
    'src/utils/cashflowDisplayPrefs.ts',
  ];
  const forbidden = [
    'dangerouslySetInnerHTML',
    'window.confirm(',
    'bg-[#090f',
    'bg-[#0b13',
    'bg-slate-900',
    'border-slate-800',
    'from-blue-600',
    'animate-pulse',
    'animate-bounce',
    '💳',
    '📈',
    '🎯',
  ];
  for (const rel of files) {
    const content = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
    for (const token of forbidden) {
      assert.equal(content.includes(token), false, `Forbidden token "${token}" found in ${rel}`);
    }
  }
});

test('CF 01: Tracking-Only edit preserves original provenance and blocks LINKED_ACCOUNTING edits', () => {
  const repoContent = fs.readFileSync(path.join(process.cwd(), 'src/services/repository.ts'), 'utf8');
  const start = repoContent.indexOf('async updateTrackingOnlyTransaction(');
  assert.ok(start !== -1, 'updateTrackingOnlyTransaction must exist');
  const snippet = repoContent.slice(start, start + 1400);
  assert.ok(snippet.includes("existing.balanceImpactMode !== 'TRACKING_ONLY'"));
  assert.ok(snippet.includes('...existing,'));
  assert.ok(snippet.includes("balanceImpactMode: 'TRACKING_ONLY'"));
  assert.ok(!snippet.includes('sourceTransactionId: undefined'));
  assert.ok(!snippet.includes('importBatchId: undefined'));
  assert.ok(!snippet.includes('source: undefined'));
});

