import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { CashflowTransaction } from '../src/types';
import {
  buildCashflowReportJson,
  buildCashflowStatementCsv,
  computeAccountWiseCashflow,
  computeAnnualOverview,
  computeCashflowSummary,
  computeCategoryComparison,
  computeCategoryDistribution,
  computeDailyDashboard,
  computeMonthlyComparison,
  computeMonthlySeries,
  generateFactualInsights,
  getStableCategoryColor,
  resolveIntelligencePeriod,
  sanitizeCf02Prefs,
  sanitizeSpreadsheetCell,
} from '../src/services/cashflowIntelligenceService';
import {
  buildCashflowReportPdf,
  CASHFLOW_REPORT_TYPES,
} from '../src/services/cashflowPdfReportService';

function makeTx(overrides: Partial<CashflowTransaction> & { id: string; date: string; amount: number; type: CashflowTransaction['type'] }): CashflowTransaction {
  return {
    description: overrides.merchant || overrides.categoryName || 'Sample Entry',
    categoryId: overrides.categoryId || (overrides.categoryName || 'cat_general').toLowerCase().replace(/\s+/g, '_'),
    categoryName: overrides.categoryName ?? 'General',
    paymentSourceType: overrides.paymentSourceType || 'BANK',
    paymentSourceName: overrides.paymentSourceName || 'Synthetic Bank',
    balanceImpactMode: overrides.balanceImpactMode || 'LINKED_ACCOUNTING',
    createdAt: `${overrides.date}T10:00:00.000Z`,
    updatedAt: `${overrides.date}T10:00:00.000Z`,
    ...overrides,
  } as CashflowTransaction;
}

const SAMPLE_TXS: CashflowTransaction[] = [
  // March 2026
  makeTx({ id: 'm1', date: '2026-03-02', type: 'INCOME', amount: 85000, categoryName: 'Salary', paymentSourceName: 'Synthetic Bank' }),
  makeTx({ id: 'm2', date: '2026-03-05', type: 'EXPENSE', amount: 18000, categoryName: 'Housing', subcategoryName: 'Rent', paymentSourceName: 'Synthetic Bank' }),
  makeTx({ id: 'm3', date: '2026-03-08', type: 'EXPENSE', amount: 3200, categoryName: 'Food', subcategoryName: 'Groceries', paymentSourceName: 'Synthetic Card' }),
  makeTx({ id: 'm4', date: '2026-03-10', type: 'EXPENSE', amount: 1500, categoryName: 'Transport', paymentSourceName: 'Cash Wallet', balanceImpactMode: 'TRACKING_ONLY', source: 'MONEY_MANAGER' }),
  makeTx({ id: 'm5', date: '2026-03-15', type: 'TRANSFER', amount: 12000, categoryName: 'Transfer', paymentSourceName: 'Synthetic Bank', destinationName: 'Savings Vault' }),
  makeTx({ id: 'm6', date: '2026-03-18', type: 'CARD_PAYMENT', amount: 3200, categoryName: 'Card Bill', paymentSourceName: 'Synthetic Bank', destinationName: 'Synthetic Card' }),
  makeTx({ id: 'm7', date: '2026-03-20', type: 'INVESTMENT', amount: 15000, categoryName: 'SIP', paymentSourceName: 'Synthetic Bank' }),
  // April 2026 (Indian FY 2026-27 starts here)
  makeTx({ id: 'a1', date: '2026-04-01', type: 'INCOME', amount: 90000, categoryName: 'Salary', paymentSourceName: 'Synthetic Bank' }),
  makeTx({ id: 'a2', date: '2026-04-04', type: 'EXPENSE', amount: 18000, categoryName: 'Housing', subcategoryName: 'Rent', paymentSourceName: 'Synthetic Bank' }),
  makeTx({ id: 'a3', date: '2026-04-06', type: 'EXPENSE', amount: 5000, categoryName: 'Food', subcategoryName: 'Dining', paymentSourceName: 'Synthetic Card', refundDetails: { totalRefunded: 500, refunds: [] } as any, cashbackDetails: { enabled: true, amount: 250 } as any }),
  makeTx({ id: 'a4', date: '2026-04-09', type: 'EXPENSE', amount: 900, categoryName: '', merchant: 'Mystery Merchant', paymentSourceName: 'External Legacy Wallet', balanceImpactMode: 'TRACKING_ONLY', source: 'MONEY_MANAGER' }),
  // Same month previous year (April 2025)
  makeTx({ id: 'y1', date: '2025-04-02', type: 'INCOME', amount: 75000, categoryName: 'Salary', paymentSourceName: 'Synthetic Bank' }),
  makeTx({ id: 'y2', date: '2025-04-05', type: 'EXPENSE', amount: 16000, categoryName: 'Housing', paymentSourceName: 'Synthetic Bank' }),
];

describe('CF 02 — Cashflow Graphical Intelligence & Financial Reports', () => {
  it('resolves all 10 reporting period presets using local calendar dates incl. Indian FY', () => {
    const refNow = new Date(2026, 3, 15); // 15 Apr 2026 (local)
    const presets = [
      'today',
      'this_week',
      'this_month',
      'previous_month',
      'last_3_months',
      'last_6_months',
      'calendar_year',
      'indian_fy',
      'all_time',
      'custom',
    ] as const;

    for (const p of presets) {
      const r = resolveIntelligencePeriod(p, refNow, '2026-03-01', '2026-03-31', refNow);
      assert.match(r.startDate, /^\d{4}-\d{2}-\d{2}$/, `${p} startDate format`);
      assert.match(r.endDate, /^\d{4}-\d{2}-\d{2}$/, `${p} endDate format`);
      assert.ok(r.startDate <= r.endDate, `${p} start <= end`);
    }

    const fy = resolveIntelligencePeriod('indian_fy', refNow, '', '', refNow);
    assert.equal(fy.startDate, '2026-04-01');
    assert.equal(fy.endDate, '2027-03-31');

    const prevMonth = resolveIntelligencePeriod('previous_month', refNow, '', '', refNow);
    assert.equal(prevMonth.startDate, '2026-03-01');
    assert.equal(prevMonth.endDate, '2026-03-31');

    const janRef = new Date(2026, 0, 10); // Jan 2026 is FY 2025-26
    const fyJan = resolveIntelligencePeriod('indian_fy', janRef, '', '', janRef);
    assert.equal(fyJan.startDate, '2025-04-01');
    assert.equal(fyJan.endDate, '2026-03-31');
  });

  it('computes operating cashflow summary excluding transfers, card payments & investments', () => {
    const marTxs = SAMPLE_TXS.filter((t) => t.date.startsWith('2026-03'));
    const s = computeCashflowSummary(marTxs, 31);
    assert.equal(s.totalIncome, 85000);
    assert.equal(s.grossExpenses, 22700); // 18000 + 3200 + 1500
    assert.equal(s.transferCount, 1);
    assert.equal(s.transferTotal, 12000);
    assert.equal(s.cardPaymentCount, 1);
    assert.equal(s.cardPaymentTotal, 3200);
    assert.equal(s.investmentCount, 1);
    assert.equal(s.investmentTotal, 15000);
    assert.equal(s.netOperatingCashflow, 62300);
    assert.equal(s.activeSpendDays, 3);
    assert.equal(s.trackingOnlyCount, 1);
    assert.equal(s.avgDailySpendingActive, Math.round((22700 / 3) * 100) / 100);
    assert.equal(s.avgDailySpendingCalendar, Math.round((22700 / 31) * 100) / 100);
    assert.ok(s.savingsRate !== null && s.savingsRate > 70);
  });

  it('marks months without recorded entries as hasData: false with zero interpolation', () => {
    const series = computeMonthlySeries(SAMPLE_TXS, ['2026-02', '2026-03', '2026-04', '2026-05']);
    assert.equal(series[0].hasData, false);
    assert.equal(series[0].income, 0);
    assert.equal(series[0].expenses, 0);
    assert.equal(series[1].hasData, true);
    assert.equal(series[2].hasData, true);
    assert.equal(series[3].hasData, false);
  });

  it('handles MoM, YoY, historical avg, MTD elapsed-days, zero & negative baselines honestly', () => {
    const mtd = computeMonthlyComparison(SAMPLE_TXS, '2026-04', 'previous_month', {
      matchElapsedDays: true,
      refNow: new Date(2026, 3, 10),
    });
    assert.equal(mtd.isElapsedDaysComparison, true);
    assert.equal(mtd.elapsedDayCutoff, 10);
    // Apr 1..10 expenses: 18000+5000+900 = 23900; Mar 1..10 expenses: 18000+3200+1500 = 22700
    assert.equal(mtd.primarySummary.grossExpenses, 23900);
    assert.equal(mtd.baselineSummary.grossExpenses, 22700);

    const yoy = computeMonthlyComparison(SAMPLE_TXS, '2026-04', 'same_month_last_year', {
      refNow: new Date(2026, 4, 10),
    });
    assert.equal(yoy.hasBaselineData, true);
    assert.equal(yoy.baselineSummary.totalIncome, 75000);

    const emptyBaseline = computeMonthlyComparison(SAMPLE_TXS, '2026-03', 'same_month_last_year', {
      refNow: new Date(2026, 4, 10),
    });
    assert.equal(emptyBaseline.hasBaselineData, false);
    const incDelta = emptyBaseline.metrics.find((m) => m.key === 'income');
    assert.equal(incDelta?.pctDelta, null);

    const hist = computeMonthlyComparison(SAMPLE_TXS, '2026-04', 'historical_avg', {
      refNow: new Date(2026, 4, 10),
    });
    assert.equal(hist.hasBaselineData, true);
    assert.ok(hist.baselineLabel.includes('2 other months'));

    // Zero baseline & negative baseline check
    const negTx = [
      makeTx({ id: 'n1', date: '2026-01-05', type: 'EXPENSE', amount: 5000, categoryName: 'Food' }),
      makeTx({ id: 'n2', date: '2026-02-05', type: 'INCOME', amount: 1000, categoryName: 'Bonus' }),
    ];
    const negComp = computeMonthlyComparison(negTx, '2026-02', 'previous_month', {
      refNow: new Date(2026, 3, 1),
    });
    const surplusDelta = negComp.metrics.find((m) => m.key === 'net_surplus');
    assert.equal(surplusDelta?.pctDelta, null);
  });

  it('computes stable category colors, unresolved classification detection & subcategory shares', () => {
    const color1 = getStableCategoryColor('Food');
    const color2 = getStableCategoryColor('Food');
    assert.equal(color1, color2);

    const aprTxs = SAMPLE_TXS.filter((t) => t.date.startsWith('2026-04'));
    const dist = computeCategoryDistribution(aprTxs, 'EXPENSE');
    assert.equal(dist.total, 23900);
    assert.equal(dist.unresolvedCount, 1);
    assert.equal(dist.unresolvedAmount, 900);

    const marTxs = SAMPLE_TXS.filter((t) => t.date.startsWith('2026-03'));
    const comp = computeCategoryComparison(aprTxs, marTxs);
    assert.equal(comp.highestIncrease?.categoryName, 'Food');
    assert.equal(comp.highestDecrease?.categoryName, 'Transport');
  });

  it('preserves CF 01 fix: excludes income-only ₹0 expense days from lowestSpendingDay', () => {
    const aprTxs = SAMPLE_TXS.filter((t) => t.date.startsWith('2026-04'));
    const daily = computeDailyDashboard(aprTxs, 30);
    assert.equal(daily.rows.some((r) => r.date === '2026-04-01' && r.expenses === 0), true);
    assert.equal(daily.lowestSpendingDay?.date, '2026-04-09');
    assert.equal(daily.lowestSpendingDay?.expenses, 900);
    assert.equal(daily.peakSpendingDay?.date, '2026-04-04');
    assert.equal(daily.activeSpendDayCount, 3);
    assert.equal(daily.activeDayAverage, Math.round((23900 / 3) * 100) / 100);
  });

  it('computes Annual Overview for Calendar Year and Indian FY (Apr–Mar)', () => {
    const fy = computeAnnualOverview(SAMPLE_TXS, 2026, 'indian_fy');
    assert.equal(fy.months.length, 12);
    assert.equal(fy.months[0].monthKey, '2026-04');
    assert.equal(fy.months[11].monthKey, '2027-03');
    assert.equal(fy.recordedMonthCount, 1);
    assert.equal(fy.missingMonthCount, 11);
    assert.equal(fy.totalIncome, 90000);
    assert.equal(fy.totalExpenses, 23900);
    assert.equal(fy.avgMonthlyIncome, 90000);

    const cal = computeAnnualOverview(SAMPLE_TXS, 2026, 'calendar');
    assert.equal(cal.months[0].monthKey, '2026-01');
    assert.equal(cal.recordedMonthCount, 2); // Mar + Apr
    assert.equal(cal.totalIncome, 175000);
  });

  it('computes account-wise cashflow origin badges and factual masked insights', () => {
    const aprTxs = SAMPLE_TXS.filter((t) => t.date.startsWith('2026-04'));
    const accounts = computeAccountWiseCashflow(aprTxs, ['Synthetic Bank']);
    const bank = accounts.find((a) => a.accountName === 'Synthetic Bank');
    const ext = accounts.find((a) => a.accountName === 'External Legacy Wallet');
    assert.equal(bank?.origin, 'linked');
    assert.equal(ext?.origin, 'external');

    const summary = computeCashflowSummary(aprTxs, 30);
    const dist = computeCategoryDistribution(aprTxs, 'EXPENSE');
    const maskedInsights = generateFactualInsights(summary, dist.items, null, true);
    const joined = maskedInsights.map((i) => i.text).join(' ');
    assert.ok(!joined.includes('90,000'), 'masked insights must hide exact income');
    assert.ok(!joined.includes('18,000'), 'masked insights must hide exact category amount');
  });

  it('sanitizes formula-injection payloads in CSV and marks JSON exports as non-restorable', () => {
    assert.equal(sanitizeSpreadsheetCell('=SUM(A1:A2)'), '"\'=SUM(A1:A2)"');
    assert.equal(sanitizeSpreadsheetCell('+123'), '"\'+123"');
    assert.equal(sanitizeSpreadsheetCell('@cmd'), '"\'@cmd"');
    assert.equal(sanitizeSpreadsheetCell('-500'), '"\'-500"');

    const riskyTx = makeTx({
      id: 'evil1',
      date: '2026-04-01',
      type: 'EXPENSE',
      amount: 100,
      merchant: '=HYPERLINK("http://example.com","click")',
      categoryName: 'Food',
    });
    const csv = buildCashflowStatementCsv([riskyTx], { includeSourceMeta: true });
    assert.ok(csv.includes('"\'=HYPERLINK(""http://example.com"",""click"")"'));

    const maskedCsv = buildCashflowStatementCsv(SAMPLE_TXS.slice(0, 2), { maskValues: true });
    assert.ok(!maskedCsv.includes('85000.00'));
    assert.ok(maskedCsv.includes('[Masked]'));

    const summary = computeCashflowSummary(SAMPLE_TXS, 30);
    const jsonStr = buildCashflowReportJson({
      reportTitle: 'Test Report',
      reportType: 'monthly_report',
      periodLabel: 'Apr 2026',
      generatedAt: '2026-04-15T00:00:00.000Z',
      maskValues: true,
      summary,
      categories: [],
      accounts: [],
      transactions: SAMPLE_TXS.slice(0, 2),
    });
    const parsed = JSON.parse(jsonStr);
    assert.equal(parsed.exportKind, 'REPORT_EXPORT_NOT_RESTORABLE_BACKUP');
    assert.equal(parsed.privacyMasked, true);
    assert.ok(!jsonStr.includes('85000'));
  });

  it('generates valid multi-page searchable PDF reports with ASCII INR prefix & full Privacy Mode masking', () => {
    assert.equal(CASHFLOW_REPORT_TYPES.length, 10);
    const manyTxs: CashflowTransaction[] = Array.from({ length: 65 }, (_, idx) =>
      makeTx({
        id: `tx_${idx}`,
        date: `2026-04-${String((idx % 28) + 1).padStart(2, '0')}`,
        type: idx % 5 === 0 ? 'INCOME' : 'EXPENSE',
        amount: 1234 + idx * 10,
        categoryName: idx % 2 === 0 ? 'Food' : 'Housing',
        merchant: `SyntheticMerchant${idx}`,
        paymentSourceName: 'Synthetic Bank',
      })
    );
    const summary = computeCashflowSummary(manyTxs, 30);
    const cats = computeCategoryDistribution(manyTxs, 'EXPENSE').items;
    const accts = computeAccountWiseCashflow(manyTxs, ['Synthetic Bank']);
    const daily = computeDailyDashboard(manyTxs, 30).rows;
    const series = computeMonthlySeries(manyTxs, ['2026-02', '2026-03', '2026-04']);

    const doc = buildCashflowReportPdf({
      reportType: 'complete_statement',
      periodLabel: 'April 2026',
      style: 'private_banking_editorial',
      orientation: 'portrait',
      currencyPrefix: 'INR',
      maskValues: false,
      includeCharts: true,
      includeSummary: true,
      includeDailyBreakdown: true,
      includeMonthlyBreakdown: true,
      includeCategoryBreakdown: true,
      includeAccountBreakdown: true,
      includeLedger: true,
      includeReconciliationInfo: true,
      summary,
      monthlySeries: series,
      categories: cats,
      accounts: accts,
      dailyRows: daily,
      transactions: manyTxs,
    });
    const raw = doc.output('arraybuffer');
    const bytes = new Uint8Array(raw);
    const header = String.fromCharCode(...bytes.slice(0, 5));
    assert.equal(header, '%PDF-');
    assert.ok(doc.getNumberOfPages() >= 2, 'large statement should span multiple pages');

    const maskedDoc = buildCashflowReportPdf({
      reportType: 'monthly_report',
      periodLabel: 'April 2026',
      style: 'minimal_statement',
      currencyPrefix: 'INR',
      maskValues: true,
      includeCharts: true,
      includeSummary: true,
      includeCategoryBreakdown: true,
      includeAccountBreakdown: true,
      includeLedger: true,
      summary,
      monthlySeries: series,
      categories: cats,
      accounts: accts,
      transactions: manyTxs.slice(0, 10),
    });
    const maskedRaw = new TextDecoder('latin1').decode(maskedDoc.output('arraybuffer'));
    assert.ok(!maskedRaw.includes('SyntheticMerchant0'), 'masked PDF must not leak merchant names');
  });

  it('sanitizes persisted CF 02 preferences safely', () => {
    const clean = sanitizeCf02Prefs({
      displayMode: 'invalid_mode',
      periodPreset: 'indian_fy',
      density: 'compact',
      trendChartType: 'line',
      sectionOrder: ['summary', 'bogus_section'],
      hiddenSections: ['heatmap', 'unknown'],
    });
    assert.equal(clean.displayMode, 'overview');
    assert.equal(clean.periodPreset, 'indian_fy');
    assert.equal(clean.density, 'compact');
    assert.equal(clean.trendChartType, 'line');
    assert.ok(clean.sectionOrder.includes('summary'));
    assert.ok(!clean.sectionOrder.includes('bogus_section' as any));
    assert.deepEqual(clean.hiddenSections, ['heatmap']);
  });

  it('passes static UI & security hygiene checks across all CF 02 modules', () => {
    const files = [
      'src/services/cashflowIntelligenceService.ts',
      'src/services/cashflowPdfReportService.ts',
      'src/components/cashflow/intelligence/Cf02Charts.tsx',
      'src/components/cashflow/intelligence/Cf02CustomizationDrawer.tsx',
      'src/components/cashflow/intelligence/CashflowReportStudio.tsx',
      'src/components/cashflow/intelligence/CashflowIntelligenceView.tsx',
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
    ];
    for (const rel of files) {
      const content = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
      for (const token of forbidden) {
        assert.ok(!content.includes(token), `${rel} must not contain forbidden token "${token}"`);
      }
    }
  });
});
