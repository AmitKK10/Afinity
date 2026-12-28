import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildQuickCopyMeta,
  computeExpenseImpactPreview,
  computeIncomeImpactPreview,
  computeTransferImpactPreview,
  diffTrackingOnlyChanges,
  evaluateAmountExpression,
  extractRecentAccountKeys,
  extractRecentCategoryIds,
  extractRecentMerchants,
  formatMaskedInstrumentId,
  getLocalDateOffset,
  getLocalTodayDate,
  getLocalYesterdayDate,
  getRefundEligibility,
  roundPaise,
  validatePositiveAmount,
} from '../src/utils/transactionStudio';
import {
  clearAllUnsavedFormsForTest,
  createAsyncSubmitGuard,
  hasUnsavedForms,
  setUnsavedFormState,
} from '../src/utils/appSafety';
import type { CashflowTransaction } from '../src/types';

const makeTx = (overrides: Partial<CashflowTransaction> = {}): CashflowTransaction => ({
  id: 'tx-1',
  type: 'EXPENSE',
  categoryId: 'cat_food',
  categoryName: 'Food',
  subcategoryId: 'sub_dining',
  subcategoryName: 'Dining',
  amount: 450,
  date: '2026-04-10',
  paymentSourceType: 'bank',
  paymentSourceId: 'bank-1',
  paymentSourceName: 'HDFC Savings',
  merchant: 'Starbucks',
  createdAt: '2026-04-10T10:00:00.000Z',
  updatedAt: '2026-04-10T10:00:00.000Z',
  ...overrides,
});

describe('UI 10 — Financial Forms & Transaction Studio', () => {
  it('evaluates safe arithmetic expressions accurately to exact paise without eval', () => {
    const sum = evaluateAmountExpression('250 + 120 + 80');
    assert.equal(sum.ok, true);
    if (sum.ok) {
      assert.equal(sum.value, 450);
      assert.equal(sum.hasOperators, true);
    }

    const complex = evaluateAmountExpression('(500 * 2) - 150.25');
    assert.equal(complex.ok, true);
    if (complex.ok) assert.equal(complex.value, 849.75);

    const div = evaluateAmountExpression('1000 / 3');
    assert.equal(div.ok, true);
    if (div.ok) assert.equal(div.value, 333.33);

    const typographic = evaluateAmountExpression('₹1,200 × 2 ÷ 4');
    assert.equal(typographic.ok, true);
    if (typographic.ok) assert.equal(typographic.value, 600);

    assert.equal(evaluateAmountExpression('100 / 0').ok, false);
    assert.equal(evaluateAmountExpression('-50').ok, false);
    assert.equal(evaluateAmountExpression('0').ok, false);
    assert.equal(evaluateAmountExpression('(100 + 50').ok, false);
    assert.equal(evaluateAmountExpression('alert(1)').ok, false);
    assert.equal(evaluateAmountExpression('2 + ; 3').ok, false);
    assert.equal(evaluateAmountExpression('9999999999999').ok, false);
  });

  it('validates positive exact paise amounts cleanly', () => {
    const ok = validatePositiveAmount('₹1,234.56');
    assert.equal(ok.ok, true);
    if (ok.ok) assert.equal(ok.value, 1234.56);

    assert.equal(validatePositiveAmount('').ok, false);
    assert.equal(validatePositiveAmount('0').ok, false);
    assert.equal(validatePositiveAmount('-10').ok, false);
    assert.equal(validatePositiveAmount('abc').ok, false);
    assert.equal(roundPaise(0.1 + 0.2), 0.3);
  });

  it('produces local calendar dates without UTC drift', () => {
    const ref = new Date(2026, 3, 15, 0, 5, 0); // 15 Apr 2026 00:05 local
    assert.equal(getLocalTodayDate(ref), '2026-04-15');
    assert.equal(getLocalYesterdayDate(ref), '2026-04-14');
    assert.equal(getLocalDateOffset(2, ref), '2026-04-17');
  });

  it('masks instrument identifiers safely to last 4 digits only', () => {
    assert.equal(formatMaskedInstrumentId('4111111111117842'), '•••• 7842');
    assert.equal(formatMaskedInstrumentId('7842'), '•••• 7842');
    assert.equal(formatMaskedInstrumentId(''), '');
  });

  it('extracts real recent merchants, categories, and accounts without fabrication', () => {
    const txs: CashflowTransaction[] = [
      makeTx({ id: '1', merchant: 'Swiggy', categoryId: 'cat_food', paymentSourceId: 'bank-1', date: '2026-04-12' }),
      makeTx({ id: '2', merchant: 'Swiggy', categoryId: 'cat_food', paymentSourceId: 'bank-1', date: '2026-04-10' }),
      makeTx({ id: '3', merchant: 'DMart', categoryId: 'cat_grocery', paymentSourceId: 'wallet-1', paymentSourceType: 'wallet', date: '2026-04-11' }),
      makeTx({ id: '4', type: 'INCOME', merchant: undefined, description: 'Salary', categoryId: 'cat_salary', destinationType: 'bank', destinationId: 'bank-2' }),
    ];

    const merchants = extractRecentMerchants(txs, 'EXPENSE', 5);
    assert.deepEqual(merchants, ['Swiggy', 'DMart']);

    const cats = extractRecentCategoryIds(txs, 'EXPENSE', new Set(['cat_food']), 5);
    assert.deepEqual(cats, ['cat_food']);

    const accts = extractRecentAccountKeys(txs, 'EXPENSE', new Set(['bank:bank-1', 'wallet:wallet-1']), 4);
    assert.deepEqual(accts, ['bank:bank-1', 'wallet:wallet-1']);
  });

  it('computes accurate read-only financial impact previews for Expense, Income, and Transfer', () => {
    const expTracking = computeExpenseImpactPreview({
      mode: 'TRACKING_ONLY',
      amount: 500,
      sourceName: 'HDFC',
      isCreditCard: false,
      currentBalanceOrOutstanding: 10000,
    });
    assert.equal(expTracking.netWorthDelta, 0);
    assert.equal(expTracking.netWorthLabel, '₹0 (Tracking Only)');

    const expSplitCashback = computeExpenseImpactPreview({
      mode: 'LINKED_ACCOUNTING',
      amount: 1000,
      sourceName: 'HDFC Card',
      isCreditCard: true,
      currentBalanceOrOutstanding: 5000,
      isSplit: true,
      myShare: 400,
      otherReceivablesTotal: 600,
      cashbackAmount: 50,
      cashbackDestName: 'HDFC Savings',
    });
    assert.equal(expSplitCashback.lines[0].after, 6000);
    assert.equal(expSplitCashback.netWorthDelta, -350);

    const incLinked = computeIncomeImpactPreview({
      mode: 'LINKED_ACCOUNTING',
      amount: 50000,
      destinationName: 'HDFC Savings',
      currentBalance: 20000,
      goalName: 'Emergency Fund',
      goalContribution: 15000,
    });
    assert.equal(incLinked.netWorthDelta, 50000);
    assert.equal(incLinked.lines[0].after, 70000);

    const xfer = computeTransferImpactPreview({
      mode: 'LINKED_ACCOUNTING',
      amount: 2500,
      sourceName: 'HDFC Savings',
      sourceBalance: 20000,
      destName: 'Cash Vault',
      destBalance: 1000,
    });
    assert.equal(xfer.netWorthDelta, 0);
    assert.equal(xfer.lines[0].after, 17500);
    assert.equal(xfer.lines[1].after, 3500);
  });

  it('enforces refund eligibility and blocks Tracking-Only and over-refunded entries', () => {
    const tracking = makeTx({ balanceImpactMode: 'TRACKING_ONLY', amount: 500 });
    assert.equal(getRefundEligibility(tracking).eligible, false);

    const income = makeTx({ type: 'INCOME', balanceImpactMode: 'LINKED_ACCOUNTING' });
    assert.equal(getRefundEligibility(income).eligible, false);

    const fullyRefunded = makeTx({
      balanceImpactMode: 'LINKED_ACCOUNTING',
      amount: 500,
      refundDetails: { totalRefunded: 500, remainingRefundable: 0, refunds: [] },
    });
    assert.equal(getRefundEligibility(fullyRefunded).eligible, false);

    const partial = makeTx({
      balanceImpactMode: 'LINKED_ACCOUNTING',
      amount: 500,
      refundDetails: { totalRefunded: 150, remainingRefundable: 350, refunds: [] },
    });
    const res = getRefundEligibility(partial);
    assert.equal(res.eligible, true);
    assert.equal(res.remainingRefundable, 350);
  });

  it('computes safe Quick Copy metadata and Tracking-Only diffs', () => {
    const original = makeTx({ id: 'orig-99', balanceImpactMode: 'TRACKING_ONLY' });
    const copyMeta = buildQuickCopyMeta(original, '2026-04-20');
    assert.equal(copyMeta.copiedFromTransactionId, 'orig-99');
    assert.equal(copyMeta.preservedBalanceImpactMode, 'TRACKING_ONLY');
    assert.equal(copyMeta.suggestedDate, '2026-04-20');

    const diffs = diffTrackingOnlyChanges(original, {
      amount: 525,
      date: '2026-04-11',
      categoryName: 'Food',
      subcategoryName: 'Dining',
      merchant: 'Blue Tokai',
      notes: 'Coffee meeting',
    });
    assert.equal(diffs.length, 4);
    assert.deepEqual(diffs.map((d) => d.field), ['amount', 'date', 'merchant', 'notes']);
  });

  it('prevents duplicate submissions via createAsyncSubmitGuard and tracks unsaved form state', async () => {
    const guard = createAsyncSubmitGuard();
    let calls = 0;
    const slowFn = async () => {
      calls++;
      await new Promise((r) => setTimeout(r, 15));
      return 'done';
    };

    const [a, b] = await Promise.all([guard.run(slowFn), guard.run(slowFn)]);
    assert.equal(calls, 1);
    assert.equal(a.executed, true);
    assert.equal(b.executed, false);

    clearAllUnsavedFormsForTest();
    assert.equal(hasUnsavedForms(), false);
    setUnsavedFormState('add-expense-modal', true);
    assert.equal(hasUnsavedForms(), true);
    setUnsavedFormState('add-expense-modal', false);
    assert.equal(hasUnsavedForms(), false);
  });

  it('passes static hygiene checks across all reconstructed Transaction Studio modules', () => {
    const files = [
      'src/utils/transactionStudio.ts',
      'src/components/cashflow/AddExpenseModal.tsx',
      'src/components/cashflow/AddIncomeModal.tsx',
      'src/components/cashflow/TransferMoneyModal.tsx',
      'src/components/cashflow/RefundExpenseModal.tsx',
      'src/components/cashflow/RecordInvestmentModal.tsx',
      'src/components/cashflow/EditTrackingOnlyTransactionModal.tsx',
      'src/components/forms/RecordCardPaymentModal.tsx',
      'src/components/cashflow/studio/StudioAmountHero.tsx',
      'src/components/cashflow/studio/StudioAccountingModeBar.tsx',
      'src/components/cashflow/studio/StudioDateTimeRow.tsx',
      'src/components/cashflow/studio/StudioAccountSelector.tsx',
      'src/components/cashflow/studio/StudioCategorySelector.tsx',
      'src/components/cashflow/studio/StudioImpactSummary.tsx',
      'src/components/cashflow/studio/StudioOverlays.tsx',
      'src/components/cashflow/studio/useStudioUnsavedGuard.ts',
    ];

    const forbidden = [
      /\beval\s*\(/,
      /new\s+Function\s*\(/,
      /bg-\[#090f/i,
      /bg-\[#080f/i,
      /bg-slate-900/,
      /border-slate-800/,
      /from-cyan-600/,
      /from-rose-600/,
      /from-emerald-600/,
      /animate-pulse/,
      /animate-bounce/,
      /window\.confirm\s*\(/,
      /window\.alert\s*\(/,
      /[💳📈🎯]/,
    ];

    for (const rel of files) {
      const fullPath = path.resolve(process.cwd(), rel);
      const content = fs.readFileSync(fullPath, 'utf8');
      for (const rx of forbidden) {
        assert.equal(rx.test(content), false, `${rel} matched forbidden pattern ${rx}`);
      }
    }
  });
});
