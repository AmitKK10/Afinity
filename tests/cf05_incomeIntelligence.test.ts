/**
 * AFINITY — CF 05 Permanent Regression Suite
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import type { CashflowTransaction } from '../src/types';
import {
  buildIncomeIntelligenceCsv,
  classifyIncomeTransaction,
  computeIncomeIntelligenceReport,
} from '../src/services/incomeIntelligenceService';

const SAMPLE_TXS = [
  {
    id: 'inc_1',
    date: '2026-04-01',
    type: 'INCOME',
    amount: 100000,
    categoryId: 'cat_sal',
    subcategoryId: 'sub_sal',
    categoryName: 'Salary',
    subcategoryName: 'Monthly Pay',
    merchant: 'Acme Corp Salary',
    paymentSourceType: 'bank',
    paymentSourceId: 'b_hdfc',
    paymentSourceName: 'HDFC Salary',
    balanceImpactMode: 'LINKED_ACCOUNTING',
    source: 'NATIVE',
  },
  {
    id: 'inc_2',
    date: '2026-05-01',
    type: 'INCOME',
    amount: 100000,
    categoryId: 'cat_sal',
    subcategoryId: 'sub_sal',
    categoryName: 'Salary',
    subcategoryName: 'Monthly Pay',
    merchant: 'Acme Corp Salary',
    paymentSourceType: 'bank',
    paymentSourceId: 'b_hdfc',
    paymentSourceName: 'HDFC Salary',
    balanceImpactMode: 'LINKED_ACCOUNTING',
    source: 'NATIVE',
  },
  {
    id: 'inc_3',
    date: '2026-05-10',
    type: 'INCOME',
    amount: 15000,
    categoryId: 'cat_free',
    subcategoryId: 'sub_gen',
    categoryName: 'Freelance',
    merchant: '=DANGEROUS_FORMULA',
    paymentSourceType: 'bank',
    paymentSourceId: 'b_icici',
    paymentSourceName: 'ICICI Savings',
    balanceImpactMode: 'TRACKING_ONLY',
    source: 'MONEY_MANAGER',
  },
  {
    id: 'inc_ref',
    date: '2026-05-12',
    type: 'INCOME',
    amount: 2500,
    categoryId: 'cat_shop',
    subcategoryId: 'sub_gen',
    categoryName: 'Shopping',
    merchant: 'Amazon Refund',
    paymentSourceType: 'bank',
    paymentSourceId: 'b_icici',
    paymentSourceName: 'ICICI Savings',
    balanceImpactMode: 'LINKED_ACCOUNTING',
  },
  {
    id: 'inc_cb',
    date: '2026-05-14',
    type: 'INCOME',
    amount: 500,
    categoryId: 'cat_rew',
    subcategoryId: 'sub_gen',
    categoryName: 'Rewards',
    merchant: 'Card Cashback Credit',
    paymentSourceType: 'bank',
    paymentSourceId: 'b_icici',
    paymentSourceName: 'ICICI Savings',
    balanceImpactMode: 'LINKED_ACCOUNTING',
  },
  {
    id: 'inc_redeem',
    date: '2026-05-16',
    type: 'INCOME',
    amount: 50000,
    categoryId: 'cat_inv',
    subcategoryId: 'sub_gen',
    categoryName: 'Investments',
    merchant: 'Mutual Fund Sale Redemption',
    paymentSourceType: 'bank',
    paymentSourceId: 'b_hdfc',
    paymentSourceName: 'HDFC Salary',
    balanceImpactMode: 'LINKED_ACCOUNTING',
  },
  {
    id: 'inc_khata',
    date: '2026-05-18',
    type: 'INCOME',
    amount: 3000,
    categoryId: 'cat_pers',
    subcategoryId: 'sub_gen',
    categoryName: 'Personal',
    merchant: 'Khata Settlement Rahul',
    paymentSourceType: 'bank',
    paymentSourceId: 'b_hdfc',
    paymentSourceName: 'HDFC Salary',
    balanceImpactMode: 'LINKED_ACCOUNTING',
  },
  {
    id: 'tr_1',
    date: '2026-05-19',
    type: 'TRANSFER',
    amount: 25000,
    categoryId: 'cat_tr',
    subcategoryId: 'sub_gen',
    categoryName: 'Self Transfer',
    paymentSourceType: 'bank',
    paymentSourceId: 'b_hdfc',
    paymentSourceName: 'HDFC Salary',
  },
  {
    id: 'exp_1',
    date: '2026-05-20',
    type: 'EXPENSE',
    amount: 40000,
    categoryId: 'cat_rent',
    subcategoryId: 'sub_gen',
    categoryName: 'Rent',
    paymentSourceType: 'bank',
    paymentSourceId: 'b_hdfc',
    paymentSourceName: 'HDFC Salary',
  },
  {
    id: 'inc_prev_fy',
    date: '2026-02-01',
    type: 'INCOME',
    amount: 90000,
    categoryId: 'cat_sal',
    subcategoryId: 'sub_sal',
    categoryName: 'Salary',
    merchant: 'Acme Corp Salary',
    paymentSourceType: 'bank',
    paymentSourceId: 'b_hdfc',
    paymentSourceName: 'HDFC Salary',
  },
] as unknown as CashflowTransaction[];

describe('CF 05 — Monthly & Annual Income Intelligence', () => {
  it('classifies operating vs non-operating inflows accurately without mutating source provenance', () => {
    const beforeJson = JSON.stringify(SAMPLE_TXS);

    assert.equal(classifyIncomeTransaction(SAMPLE_TXS[0])?.classification, 'operating_income');
    assert.equal(classifyIncomeTransaction(SAMPLE_TXS[3])?.classification, 'refund');
    assert.equal(classifyIncomeTransaction(SAMPLE_TXS[4])?.classification, 'cashback');
    assert.equal(classifyIncomeTransaction(SAMPLE_TXS[5])?.classification, 'investment_redemption');
    assert.equal(classifyIncomeTransaction(SAMPLE_TXS[6])?.classification, 'receivable_settlement');
    assert.equal(classifyIncomeTransaction(SAMPLE_TXS[7])?.classification, 'internal_transfer');
    assert.equal(classifyIncomeTransaction(SAMPLE_TXS[8]), null, 'Expenses must not classify as income');

    assert.equal(JSON.stringify(SAMPLE_TXS), beforeJson, 'Classification must be strictly read-only');
  });

  it('computes Indian FY (Apr–Mar) separately from Calendar Year (Jan–Dec)', () => {
    const fy26 = computeIncomeIntelligenceReport(SAMPLE_TXS, {
      mode: 'indian_fy',
      anchorYear: 2026,
    });
    assert.equal(fy26.startDate, '2026-04-01');
    assert.equal(fy26.endDate, '2027-03-31');
    assert.equal(fy26.monthlySeries.length, 12);
    assert.equal(fy26.monthlySeries[0].monthKey, '2026-04');
    assert.equal(fy26.monthlySeries[11].monthKey, '2027-03');
    assert.equal(fy26.kpis.totalOperatingIncome, 215000);
    assert.equal(fy26.kpis.nonOperatingInflows, 56000);
    assert.equal(fy26.kpis.excludedInternalTransfers, 25000);

    const cal26 = computeIncomeIntelligenceReport(SAMPLE_TXS, {
      mode: 'calendar',
      anchorYear: 2026,
    });
    assert.equal(cal26.startDate, '2026-01-01');
    assert.equal(cal26.endDate, '2026-12-31');
    assert.equal(cal26.kpis.totalOperatingIncome, 305000);
  });

  it('prevents double counting across accounts and distinguishes origin kinds', () => {
    const fy26 = computeIncomeIntelligenceReport(SAMPLE_TXS, {
      mode: 'indian_fy',
      anchorYear: 2026,
    });
    const sumAccountsOp = fy26.accounts.reduce((s, a) => s + a.operatingIncome, 0);
    assert.equal(sumAccountsOp, fy26.kpis.totalOperatingIncome);

    const icici = fy26.accounts.find((a) => a.accountName === 'ICICI Savings');
    assert.ok(icici);
    assert.equal(icici?.importedCount, 1);
    assert.equal(icici?.linkedCount, 2);
  });

  it('handles zero-expense & zero-baseline safely (never Infinity or NaN)', () => {
    const zeroExpReport = computeIncomeIntelligenceReport(
      [SAMPLE_TXS[0]],
      { mode: 'monthly', anchorYear: 2026, anchorMonthIdx: 3 }
    );
    assert.equal(zeroExpReport.kpis.expenseCoverageRatio, null, 'Coverage must be null when expenses=0');
    assert.ok(Number.isFinite(zeroExpReport.kpis.totalOperatingIncome));

    for (const m of zeroExpReport.comparisonMetrics) {
      if (m.pctDelta !== null) assert.ok(Number.isFinite(m.pctDelta));
      if (m.absDelta !== null) assert.ok(Number.isFinite(m.absDelta));
    }
  });

  it('tracks recurring salary received vs historical median without fabrication', () => {
    const mayReport = computeIncomeIntelligenceReport(SAMPLE_TXS, {
      mode: 'monthly',
      anchorYear: 2026,
      anchorMonthIdx: 4,
    });
    assert.ok(mayReport.recurringTracker.length >= 1);
    const salary = mayReport.recurringTracker[0];
    assert.equal(salary.expectedMonthlyAmount, 100000);
    assert.equal(salary.receivedInPeriod, 100000);
    assert.equal(salary.status, 'received');
  });

  it('exports formula-safe CSV respecting Privacy Mode', () => {
    const fy26 = computeIncomeIntelligenceReport(SAMPLE_TXS, {
      mode: 'indian_fy',
      anchorYear: 2026,
    });
    const csv = buildIncomeIntelligenceCsv(fy26.allClassifiedRecords, { maskValues: false });
    assert.ok(csv.includes("'=DANGEROUS_FORMULA"), 'Formula payload must be neutralized');
    assert.ok(!csv.includes('Self Transfer'), 'Internal transfers must be excluded from income CSV');

    const maskedCsv = buildIncomeIntelligenceCsv(fy26.allClassifiedRecords, { maskValues: true });
    assert.ok(!maskedCsv.includes('100000'));
    assert.ok(maskedCsv.includes('[Masked]'));
  });
});
