import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  computeCashflowOverview,
  extractCashflowFacets,
  filterCashflowTransactions,
} from '../src/utils/cashflowDisplayPrefs';
import {
  __resetRoutePreloadForTests,
  preloadRouteChunk,
  resolveRouteKeyFromPath,
  shouldAllowIdlePreload,
} from '../src/utils/routePreload';
import { generateScheduledOccurrences } from '../src/services/recurringCommitmentsService';
import type { CashflowTransaction, RecurringCommitment } from '../src/types';

function makeTx(i: number): CashflowTransaction {
  const isTransfer = i % 17 === 0;
  const isIncome = !isTransfer && i % 5 === 0;
  const isMm = i % 3 === 0;
  return {
    id: `tx_${i}`,
    type: isTransfer ? 'TRANSFER' : isIncome ? 'INCOME' : 'EXPENSE',
    categoryId: isIncome ? 'cat_inc_salary' : 'cat_exp_food',
    categoryName: isTransfer ? 'Internal Transfer' : isIncome ? 'Salary' : i % 2 === 0 ? 'Food & Dining' : 'Transport',
    subcategoryName: isTransfer ? '' : isIncome ? 'Monthly Salary' : i % 2 === 0 ? 'Groceries' : 'Fuel',
    amount: isIncome ? 10000 : 250 + (i % 20) * 10,
    date: `2026-12-${String((i % 28) + 1).padStart(2, '0')}`,
    paymentSourceType: 'bank',
    paymentSourceId: 'bank_hdfc',
    paymentSourceName: i % 2 === 0 ? 'HDFC Salary' : 'ICICI Savings',
    sourceAccountName: i % 2 === 0 ? 'HDFC Salary' : 'ICICI Savings',
    ...(isTransfer
      ? { destinationType: 'cash', destinationName: 'Home Safe', sourceToAccountName: 'Home Safe' }
      : {}),
    merchant: `Merchant ${i}`,
    description: `Desc ${i}`,
    source: isMm ? 'MONEY_MANAGER' : 'AFINITY_NATIVE',
    balanceImpactMode: isMm ? 'TRACKING_ONLY' : 'LINKED_ACCOUNTING',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  } as CashflowTransaction;
}

describe('PERF 01 — Navigation, Lazy Loading & Cashflow Optimization', () => {
  it('shouldAllowIdlePreload respects lock state, offline state, Save-Data, and slow connections', () => {
    assert.equal(shouldAllowIdlePreload({ isLocked: true, isOffline: false, connection: { effectiveType: '4g' } }), false);
    assert.equal(shouldAllowIdlePreload({ isLocked: false, isOffline: true, connection: { effectiveType: '4g' } }), false);
    assert.equal(shouldAllowIdlePreload({ isLocked: false, isOffline: false, connection: { saveData: true, effectiveType: '4g' } }), false);
    assert.equal(shouldAllowIdlePreload({ isLocked: false, isOffline: false, connection: { effectiveType: '2g' } }), false);
    assert.equal(shouldAllowIdlePreload({ isLocked: false, isOffline: false, connection: { effectiveType: 'slow-2g' } }), false);
    assert.equal(shouldAllowIdlePreload({ isLocked: false, isOffline: false, connection: { saveData: false, effectiveType: '4g' } }), true);
    assert.equal(shouldAllowIdlePreload({ isLocked: false, isOffline: false, connection: null }), true);
  });

  it('resolveRouteKeyFromPath maps primary routes and aliases cleanly', () => {
    assert.equal(resolveRouteKeyFromPath('/cashflow'), 'cashflow');
    assert.equal(resolveRouteKeyFromPath('/cashflow/analytics'), 'cashflow');
    assert.equal(resolveRouteKeyFromPath('/cashflow/upcoming'), 'cashflow');
    assert.equal(resolveRouteKeyFromPath('/accounts'), 'accounts');
    assert.equal(resolveRouteKeyFromPath('/dues-receivables'), 'accounts');
    assert.equal(resolveRouteKeyFromPath('/khatabook'), 'accounts');
    assert.equal(resolveRouteKeyFromPath('/investments?tab=sips'), 'investments');
    assert.equal(resolveRouteKeyFromPath('/ipo-tracker'), 'investments');
    assert.equal(resolveRouteKeyFromPath('/credit-cards'), 'credit');
    assert.equal(resolveRouteKeyFromPath('/financial-health'), 'health');
    assert.equal(resolveRouteKeyFromPath('/reconciliation'), 'integrity');
    assert.equal(resolveRouteKeyFromPath('/snapshots'), 'analysis');
    assert.equal(resolveRouteKeyFromPath('/'), null);
  });

  it('preloadRouteChunk deduplicates concurrent/repeated loads and retries after failure', async () => {
    __resetRoutePreloadForTests();
    let calls = 0;
    const okLoader = async () => {
      calls += 1;
    };
    const first = await preloadRouteChunk('cashflow', okLoader);
    const second = await preloadRouteChunk('cashflow', okLoader);
    assert.equal(first, true);
    assert.equal(second, false);
    assert.equal(calls, 1);

    let failCalls = 0;
    const failingLoader = async () => {
      failCalls += 1;
      throw new Error('transient');
    };
    const failResult = await preloadRouteChunk('credit', failingLoader);
    assert.equal(failResult, false);
    const retryResult = await preloadRouteChunk('credit', okLoader);
    assert.equal(retryResult, true);
    assert.equal(failCalls, 1);
    assert.equal(calls, 2);
    __resetRoutePreloadForTests();
  });

  it('extractCashflowFacets matches legacy multi-pass results and skips dropdown sets when deferred', () => {
    const txs = Array.from({ length: 500 }, (_, i) => makeTx(i));
    const full = extractCashflowFacets(txs, 'ALL', true);
    const filtered = extractCashflowFacets(txs, 'Food & Dining', true);
    const countOnly = extractCashflowFacets(txs, 'ALL', false);

    const legacyCats = Array.from(new Set(txs.map((t) => t.categoryName).filter(Boolean) as string[])).sort((a, b) => a.localeCompare(b));
    const legacySubs = Array.from(
      new Set(
        txs
          .filter((t) => (t.categoryName || 'Uncategorized') === 'Food & Dining')
          .map((t) => t.subcategoryName)
          .filter(Boolean) as string[]
      )
    ).sort((a, b) => a.localeCompare(b));
    const legacyMmCount = txs.filter((t) => t.source === 'MONEY_MANAGER').length;

    assert.deepEqual(full.availableCategories, legacyCats);
    assert.deepEqual(filtered.availableSubcategories, legacySubs);
    assert.equal(full.mmImportedCount, legacyMmCount);
    assert.equal(countOnly.mmImportedCount, legacyMmCount);
    assert.equal(countOnly.availableCategories.length, 0);
    assert.equal(countOnly.availableAccounts.length, 0);
  });

  it('generateScheduledOccurrences pre-indexed matching preserves exact LINKED vs TRACKING_ONLY rules at 10k tx', () => {
    const txs = Array.from({ length: 10000 }, (_, i) => makeTx(i));
    // Add one TRACKING_ONLY entry that matches commitment ID — must NOT mark occurrence RECORDED
    txs.push({
      ...makeTx(10001),
      id: 'tx_tracking_rent',
      recurringCommitmentId: 'rc_rent_perf',
      occurrenceDate: '2026-12-07',
      date: '2026-12-07',
      balanceImpactMode: 'TRACKING_ONLY',
    });
    // Add one LINKED_ACCOUNTING entry matching salary commitment — MUST mark occurrence RECORDED
    txs.push({
      ...makeTx(10002),
      id: 'tx_linked_salary',
      type: 'INCOME',
      recurringCommitmentId: 'rc_salary_perf',
      occurrenceDate: '2026-12-01',
      date: '2026-12-01',
      balanceImpactMode: 'LINKED_ACCOUNTING',
    });

    const commitments: RecurringCommitment[] = [
      {
        id: 'rc_rent_perf',
        name: 'House Rent',
        type: 'EXPENSE',
        amount: 8000,
        frequency: 'MONTHLY',
        dayOfMonth: 7,
        status: 'ACTIVE',
      },
      {
        id: 'rc_salary_perf',
        name: 'Salary',
        type: 'INCOME',
        amount: 50000,
        frequency: 'MONTHLY',
        dayOfMonth: 1,
        status: 'ACTIVE',
      },
    ];

    const t0 = performance.now();
    const occs = generateScheduledOccurrences({
      commitments,
      cashflowTransactions: txs,
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      refDate: new Date(2026, 11, 5),
    });
    const elapsed = performance.now() - t0;

    const rentOcc = occs.find((o) => o.commitmentId === 'rc_rent_perf');
    const salaryOcc = occs.find((o) => o.commitmentId === 'rc_salary_perf');
    assert.ok(rentOcc);
    assert.ok(salaryOcc);
    assert.notEqual(rentOcc.status, 'RECORDED');
    assert.equal(salaryOcc.status, 'RECORDED');
    assert.equal(salaryOcc.linkedTransactionId, 'tx_linked_salary');
    assert.ok(elapsed < 250, `Expected pre-indexed occurrence check <250ms on 10k tx, got ${elapsed.toFixed(1)}ms`);
  });

  it('Cashflow accounting overview excludes transfers and remains exact on 10,000 synthetic transactions', () => {
    const txs = Array.from({ length: 10000 }, (_, i) => makeTx(i));
    const overview = computeCashflowOverview(txs);
    const transfers = txs.filter((t) => t.type === 'TRANSFER');
    const filteredTransfers = filterCashflowTransactions(txs, {
      sourceFilter: 'ALL',
      typeFilter: 'TRANSFER',
      categoryFilter: 'ALL',
      subcategoryFilter: 'ALL',
      accountFilter: 'ALL',
      batchFilter: 'ALL',
      searchQuery: '',
    });
    assert.equal(overview.transferCount, transfers.length);
    assert.equal(filteredTransfers.length, transfers.length);
    assert.equal(overview.netCashflow, Math.round((overview.incomeTotal - overview.expenseTotal) * 100) / 100);
  });

  it('Static guards: CashflowPage lazy-loads heavy modals/views and sw.js caches hashed assets cache-first', () => {
    const cashflowSrc = fs.readFileSync(path.resolve('src/pages/Cashflow/CashflowPage.tsx'), 'utf8');
    assert.match(cashflowSrc, /const CashflowAnalyticsView = lazy\(/);
    assert.match(cashflowSrc, /const CashflowUpcomingView = lazy\(/);
    assert.match(cashflowSrc, /const BudgetCommandCenterModal = lazy\(/);
    assert.match(cashflowSrc, /const FinancialGoalsHubModal = lazy\(/);
    assert.match(cashflowSrc, /\{isBudgetCommandCenterOpen && \(/);
    assert.match(cashflowSrc, /\{isFinancialGoalsHubOpen && \(/);
    assert.match(cashflowSrc, /useDeferredValue\(searchQuery\)/);
    assert.ok(!cashflowSrc.includes('--color-accent-contrast'), 'CashflowPage must not use undefined --color-accent-contrast');

    const ledgerSrc = fs.readFileSync(path.resolve('src/components/cashflow/CashflowTransactionLedger.tsx'), 'utf8');
    assert.ok(!ledgerSrc.includes('--color-accent-contrast'), 'CashflowTransactionLedger must not use undefined --color-accent-contrast');
    assert.match(ledgerSrc, /khatabookLookup/);

    const swSrc = fs.readFileSync(path.resolve('public/sw.js'), 'utf8');
    assert.match(swSrc, /isImmutableHashedAsset/);
    assert.match(swSrc, /\$\{CACHE_PREFIX\}v(?:[5-9]|\d{2,})/);

    const goalsCardSrc = fs.readFileSync(path.resolve('src/components/cashflow/FinancialGoalsCard.tsx'), 'utf8');
    assert.ok(!goalsCardSrc.includes('FinancialGoalFormModal'), 'FinancialGoalsCard must not eagerly import FinancialGoalFormModal');

    const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
    assert.ok(!appSrc.includes('--color-accent-contrast'), 'App.tsx must not use undefined --color-accent-contrast');
    assert.match(appSrc, /scheduleIdleRoutePreload/);
  });
});
