import 'fake-indexeddb/auto';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { db } from '../src/services/db';
import { repository } from '../src/services/repository';
import {
  buildSyntheticXlsxBuffer,
  parseMoneyManagerWorkbook,
  parseMoneyManagerSheet,
  parseMoneyManagerDate,
  parseMoneyManagerAmount,
  excelSerialToDateTime,
  classifyMoneyManagerType,
} from '../src/services/moneyManagerParser';
import {
  captureFinancialStateSnapshot,
  compareFinancialStateSnapshots,
  buildMoneyManagerImportPreview,
  executeMoneyManagerImport,
  undoMoneyManagerImportBatch,
  buildReconciliationReport,
  exportReconciliationReportCsv,
  csvSafeCell,
} from '../src/services/moneyManagerImportService';
import { calculateGoalProgress } from '../src/services/goalService';
import { isOccurrenceAlreadyRecorded } from '../src/services/recurringCommitmentsService';
import { runDataIntegrityReconciliation } from '../src/services/dataIntegrityService';
import { createHardenedBackup, validateBackupPayload } from '../src/services/backupRestoreService';
import type { TransactionCategory } from '../src/types';

async function seedCleanVault() {
  await db.delete();
  await db.open();
  const now = '2026-12-27T00:00:00.000Z';

  await db.bankAccounts.bulkPut([
    {
      id: 'bank_hdfc',
      bankId: 'bank_inst_hdfc',
      bankName: 'HDFC Bank',
      name: 'HDFC Savings',
      displayName: 'HDFC Savings',
      institutionName: 'HDFC Bank',
      category: 'bank',
      accountType: 'savings',
      accountNumberMasked: '•••• 1234',
      last4: '1234',
      balance: 125000.5,
      openingBalance: 100000,
      openingDate: '2025-01-01',
      currency: 'INR',
      status: 'active',
      hasDebitCard: true,
      createdAt: now,
      updatedAt: now,
      lastUpdated: now,
    },
    {
      id: 'bank_icici',
      bankId: 'bank_inst_icici',
      bankName: 'ICICI Bank',
      name: 'ICICI Salary',
      displayName: 'ICICI Salary',
      institutionName: 'ICICI Bank',
      category: 'bank',
      accountType: 'salary',
      accountNumberMasked: '•••• 5678',
      last4: '5678',
      balance: 48200.25,
      openingBalance: 40000,
      openingDate: '2025-01-01',
      currency: 'INR',
      status: 'active',
      hasDebitCard: true,
      createdAt: now,
      updatedAt: now,
      lastUpdated: now,
    },
  ]);

  await db.cashHoldings.put({
    id: 'cash_wallet',
    name: 'Cash Wallet',
    displayName: 'Cash Wallet',
    category: 'cash',
    balance: 4500,
    currency: 'INR',
    status: 'active',
    location: 'Pocket',
    denominations: [],
    createdAt: now,
    updatedAt: now,
    lastUpdated: now,
  });

  await db.wallets.put({
    id: 'wal_paytm',
    category: 'wallet',
    name: 'Paytm Wallet',
    displayName: 'Paytm Wallet',
    provider: 'paytm',
    walletType: 'DIGITAL_WALLET',
    balance: 1200.75,
    owner: 'Self',
    status: 'active',
    currency: 'INR',
    includeInNetWorth: true,
    createdAt: now,
    updatedAt: now,
    lastUpdated: now,
  });

  await db.creditCards.put({
    id: 'cc_millennia',
    name: 'Millennia Card',
    cardName: 'Millennia Card',
    displayName: 'Millennia Card',
    bankName: 'HDFC Bank',
    issuer: 'HDFC Bank',
    lastFourDigits: '4321',
    creditLimit: 100000,
    outstanding: 15000.4,
    availableLimit: 84999.6,
    cardNetwork: 'visa',
    cardType: 'CREDIT_CARD',
    owner: 'Self',
    status: 'active',
    billingCycleDate: 15,
    statementDay: 5,
    includeInNetWorth: true,
    createdAt: now,
    updatedAt: now,
    lastUpdated: now,
  });

  await db.fixedDeposits.put({
    id: 'fd_1',
    bankId: 'bank_inst_hdfc',
    bankName: 'HDFC Bank',
    name: 'HDFC Tax Saver FD',
    displayName: 'HDFC Tax Saver FD',
    category: 'fd',
    principal: 100000,
    balance: 100000,
    interestRate: 7.1,
    startDate: '2025-04-01',
    maturityDate: '2030-04-01',
    maturityAmount: 141000,
    interestType: 'cumulative',
    autoRenew: false,
    fdStatus: 'active',
    status: 'active',
    currency: 'INR',
    createdAt: now,
    updatedAt: now,
    lastUpdated: now,
  });

  await db.investmentHoldings.put({
    id: 'inv_nifty',
    name: 'Nifty 50 Index Fund',
    symbol: 'NIFTY50',
    assetType: 'mutual_fund',
    type: 'mutual_fund',
    quantity: 100,
    averageBuyPrice: 200,
    currentPrice: 250,
    investedAmount: 20000,
    currentValue: 25000,
    unrealizedProfitLoss: 5000,
    unrealizedProfitLossPercentage: 25,
    broker: 'Groww',
    platform: 'Groww',
    status: 'active',
    includeInNetWorth: true,
    createdAt: now,
    updatedAt: now,
    lastUpdated: now,
  });

  await db.khatabookEntries.bulkPut([
    {
      id: 'kb_rec',
      name: 'Alex',
      personName: 'Alex',
      entryType: 'RECEIVABLE',
      type: 'RECEIVABLE',
      originalAmount: 5000,
      paidAmount: 0,
      remainingAmount: 5000,
      amount: 5000,
      status: 'OPEN',
      isSettled: false,
      includeInNetWorth: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'kb_pay',
      name: 'Sam',
      personName: 'Sam',
      entryType: 'PAYABLE',
      type: 'PAYABLE',
      originalAmount: 2000,
      paidAmount: 0,
      remainingAmount: 2000,
      amount: 2000,
      status: 'OPEN',
      isSettled: false,
      includeInNetWorth: true,
      createdAt: now,
      updatedAt: now,
    },
  ]);

  await db.snapshots.put({
    id: 'snap_1',
    timestamp: now,
    date: '2026-12-01',
    dateString: '01 Dec 2026',
    totalAssets: 303901.5,
    totalLiabilities: 17000.4,
    netWorth: 286901.1,
    totalCash: 4500,
    totalBankBalance: 173200.75,
    totalFixedDeposits: 100000,
    totalWalletBalance: 1200.75,
    totalInvestments: 25000,
    totalReceivables: 5000,
    totalPayables: 2000,
    totalCreditCardDue: 15000.4,
    totalOverdraftLiabilities: 0,
    totalIPOBlocked: 0,
    createdAt: now,
  });

  const cats: TransactionCategory[] = [
    {
      id: 'cat_exp_food',
      name: 'Food',
      displayName: 'Food',
      type: 'EXPENSE',
      status: 'active',
      createdAt: now,
      updatedAt: now,
      subcategories: [
        {
          id: 'sub_exp_lunch',
          name: 'Lunch',
          categoryId: 'cat_exp_food',
          categoryType: 'EXPENSE',
          status: 'active',
          createdAt: now,
          updatedAt: now,
        },
      ],
    },
    {
      id: 'cat_inc_salary',
      name: 'Salary',
      displayName: 'Salary',
      type: 'INCOME',
      status: 'active',
      createdAt: now,
      updatedAt: now,
      subcategories: [
        {
          id: 'sub_inc_monthly',
          name: 'Monthly',
          categoryId: 'cat_inc_salary',
          categoryType: 'INCOME',
          status: 'active',
          createdAt: now,
          updatedAt: now,
        },
      ],
    },
  ];
  await db.transactionCategories.bulkPut(cats);

  await db.settings.put({
    id: 'user_settings',
    currency: 'INR',
    theme: 'titanium_dark',
    numberingSystem: 'indian',
    biometricLock: false,
    dataVersion: 2,
    financialGoals: [
      {
        id: 'goal_emergency',
        name: 'Emergency Fund',
        targetAmount: 300000,
        baselineAmount: 50000,
        category: 'EMERGENCY',
        status: 'ACTIVE',
        createdAt: now,
        updatedAt: now,
      },
    ],
  });
}

describe('MM-01 Money Manager Historical Import & Tracking-Only Mode', () => {
  beforeEach(async () => {
    await seedCleanVault();
  });

  it('1. Parses synthetic .xlsx workbook, detects headers, dates, amounts, and preserves paise precision', () => {
    const buf = buildSyntheticXlsxBuffer([
      { name: 'Readme', rows: [['Synthetic Export'], ['Generated for tests']] },
      {
        name: 'Transactions',
        rows: [
          ['Date', 'Account', 'Category', 'Subcategory', 'Note', 'INR', 'Income/Expense', 'Description'],
          ['2026-11-15', 'Demo Bank', 'Food', 'Lunch', 'Cafe Meal', 245.5, 'Expense', 'Team lunch'],
          ['16/11/2026', 'Demo Bank', 'Salary', 'Monthly', 'November Pay', '₹45,000.75', 'Income', 'Payroll'],
          ['2026-11-17', 'Demo Bank', 'Transfer', 'Wallet', 'Topup', 1000, 'Transfer-Out', 'Self transfer'],
          ['2026-11-18', 'Demo Cash', 'Misc', 'Other', 'Unknown row', 50, 'WeirdType', 'Needs review'],
          ['bad-date', 'Demo Cash', 'Food', 'Tea', 'Broken', 10, 'Expense', 'Invalid'],
        ],
      },
    ]);

    const wb = parseMoneyManagerWorkbook(buf, 'synthetic_mm.xlsx');
    assert.equal(wb.format, 'xlsx');
    assert.equal(wb.sheets.length, 2);
    assert.equal(wb.recommendedSheetIndex, 1);

    const parsed = parseMoneyManagerSheet(wb, 1);
    assert.equal(parsed.incomeCount, 1);
    assert.equal(parsed.expenseCount, 1);
    assert.equal(parsed.transferCount, 1);
    assert.equal(parsed.ambiguousRows.length, 1);
    assert.equal(parsed.invalidRows.length, 1);
    assert.equal(parsed.incomeTotal, 45000.75);
    assert.equal(parsed.expenseTotal, 245.5);
    assert.equal(parsed.netCashflow, 44755.25);
    assert.equal(parsed.validRows[0].date, '2026-11-15');
    assert.equal(parsed.validRows[1].date, '2026-11-16');
  });

  it('2. Parses CSV with BOM, quotes, and Excel serial dates without UTC shift', () => {
    const serial = excelSerialToDateTime(46022); // 2025-12-31
    assert.ok(serial);
    assert.equal(serial!.date, '2025-12-31');

    const dt = parseMoneyManagerDate('05/03/2026 09:30 PM');
    assert.deepEqual(dt, { date: '2026-03-05', time: '21:30:00' });
    assert.equal(parseMoneyManagerAmount('₹1,23,456.50'), 123456.5);
    assert.equal(parseMoneyManagerAmount('(500.25)'), -500.25);

    const csv = '\uFEFFDate,Account,Category,Subcategory,Type,Amount,Description\n2026-10-01,SynthBank,Food,Snacks,0,1500.50,"Refund, partial"\n2026-10-02,SynthBank,Travel,Metro,1,45.25,Daily commute';
    const wb = parseMoneyManagerWorkbook(new TextEncoder().encode(csv), 'export.csv');
    const parsed = parseMoneyManagerSheet(wb, 0);
    assert.equal(parsed.incomeCount, 1);
    assert.equal(parsed.expenseCount, 1);
    assert.equal(parsed.validRows[0].classificationFlag, 'refund_like');
    assert.equal(parsed.incomeTotal, 1500.5);
    assert.equal(parsed.expenseTotal, 45.25);
  });

  it('3. Imports 1,254 synthetic records atomically with ZERO changes to every individual balance', async () => {
    const before = await captureFinancialStateSnapshot();

    // Build synthetic 1,254-row workbook matching the structural scale (455 DO_TYPE 0, 799 DO_TYPE 1)
    const rows: Array<Array<string | number>> = [
      ['Date', 'Account', 'Category', 'Subcategory', 'Type', 'Amount', 'Description'],
    ];
    for (let i = 0; i < 455; i++) {
      const m = String((i % 12) + 1).padStart(2, '0');
      const d = String((i % 28) + 1).padStart(2, '0');
      rows.push([`2026-${m}-${d}`, 'Synth Bank', 'IncomeCat', `IncSub${i % 4}`, 'DO_TYPE_0', 100.25, `Synthetic Inc #${i}`]);
    }
    for (let i = 0; i < 799; i++) {
      const m = String((i % 12) + 1).padStart(2, '0');
      const d = String((i % 28) + 1).padStart(2, '0');
      rows.push([`2026-${m}-${d}`, i % 2 === 0 ? 'Synth Cash' : 'Synth Card', 'ExpCat', `ExpSub${i % 6}`, 'DO_TYPE_1', 50.5, `Synthetic Exp #${i}`]);
    }

    const buf = buildSyntheticXlsxBuffer([{ name: 'History', rows }]);
    const wb = parseMoneyManagerWorkbook(buf, 'synthetic_1254.xlsx');
    const parsed = parseMoneyManagerSheet(wb, 0);
    assert.equal(parsed.validRows.length, 1254);

    const result = await executeMoneyManagerImport({ parseResult: parsed });
    assert.equal(result.success, true);
    assert.equal(result.batch.recordCount, 1254);
    assert.equal(result.batch.incomeCount, 455);
    assert.equal(result.batch.expenseCount, 799);
    assert.equal(result.batch.balanceVerified, true);
    assert.equal(result.balanceComparison.identical, true);
    assert.equal(result.balanceComparison.entityDifferences.length, 0);
    assert.equal(result.balanceComparison.totalAssetsDiff, 0);
    assert.equal(result.balanceComparison.totalLiabilitiesDiff, 0);
    assert.equal(result.balanceComparison.netWorthDiff, 0);
    assert.equal(result.balanceComparison.snapshotsChanged, false);
    assert.equal(result.balanceComparison.balanceHistoryChanged, false);

    // Every single imported transaction must be TRACKING_ONLY & MONEY_MANAGER
    const allTx = await db.cashflowTransactions.toArray();
    assert.equal(allTx.length, 1254);
    assert.ok(allTx.every((t) => t.balanceImpactMode === 'TRACKING_ONLY'));
    assert.ok(allTx.every((t) => t.source === 'MONEY_MANAGER'));

    // Re-importing the exact same file skips ALL 1,254 duplicates cleanly
    const secondPreview = buildMoneyManagerImportPreview(
      parsed,
      allTx,
      await db.transactionCategories.toArray()
    );
    assert.equal(secondPreview.readyRows.length, 0);
    assert.equal(secondPreview.skippedDuplicates.length, 1254);

    // Reconciliation report matches 100%
    const report = buildReconciliationReport(parsed, allTx, {
      balanceComparison: result.balanceComparison,
    });
    assert.equal(report.summary.isFullyReconciled, true);
    assert.equal(report.summary.totalDiff, 0);
    assert.equal(report.summary.incomeTotalDiff, 0);
    assert.equal(report.summary.expenseTotalDiff, 0);
    assert.equal(report.summary.netCashflowDiff, 0);

    // Double-check exact snapshot equality
    const after = await captureFinancialStateSnapshot();
    assert.equal(compareFinancialStateSnapshots(before, after).identical, true);

    // Formula-safe CSV export check
    const csv = exportReconciliationReportCsv(report);
    assert.ok(csv.includes('SUMMARY'));
    assert.equal(csvSafeCell('=CMD("calc")'), `"'=CMD(""calc"")"`);
  });

  it('4. Preserves legitimate identical same-day repeat purchases while blocking re-import duplicates', async () => {
    const csv = [
      'Date,Account,Category,Subcategory,Type,Amount,Description',
      '2026-12-01,Synth Cash,Food,Tea,Expense,20,Chai',
      '2026-12-01,Synth Cash,Food,Tea,Expense,20,Chai',
    ].join('\n');
    const wb = parseMoneyManagerWorkbook(new TextEncoder().encode(csv), 'repeats.csv');
    const parsed = parseMoneyManagerSheet(wb, 0);
    assert.equal(parsed.validRows.length, 2);
    assert.notEqual(parsed.validRows[0].sourceFingerprint, parsed.validRows[1].sourceFingerprint);

    const first = await executeMoneyManagerImport({ parseResult: parsed });
    assert.equal(first.batch.recordCount, 2);

    const second = await executeMoneyManagerImport({ parseResult: parsed });
    assert.equal(second.batch.recordCount, 0);
    assert.equal(second.skippedDuplicateCount, 2);
  });

  it('5. Enforces TRACKING_ONLY for manual expenses, income, transfers, edit, delete, and blocks refunds', async () => {
    const before = await captureFinancialStateSnapshot();

    const exp = await repository.addCashflowExpense({
      categoryId: 'cat_exp_food',
      subcategoryId: 'sub_exp_lunch',
      amount: 320.5,
      date: '2026-12-20',
      paymentSourceType: 'bank',
      paymentSourceId: 'bank_hdfc',
      merchant: 'Tracking Lunch',
      balanceImpactMode: 'TRACKING_ONLY',
    });
    assert.equal(exp.balanceImpactMode, 'TRACKING_ONLY');

    const inc = await repository.addCashflowIncome({
      categoryId: 'cat_inc_salary',
      subcategoryId: 'sub_inc_monthly',
      amount: 10000,
      date: '2026-12-21',
      paymentSourceType: 'bank',
      paymentSourceId: 'bank_hdfc',
      description: 'Tracking Bonus',
      balanceImpactMode: 'TRACKING_ONLY',
    });
    assert.equal(inc.balanceImpactMode, 'TRACKING_ONLY');

    const trf = await repository.executeCashflowTransfer({
      fromEntityType: 'bank',
      fromEntityId: 'bank_hdfc',
      toEntityType: 'cash',
      toEntityId: 'cash_wallet',
      amount: 2000,
      date: '2026-12-22',
      balanceImpactMode: 'TRACKING_ONLY',
    });
    assert.equal(trf.cashflowTransaction.balanceImpactMode, 'TRACKING_ONLY');

    // Refund MUST be blocked on tracking-only expenses
    await assert.rejects(
      () =>
        repository.recordExpenseRefund({
          transactionId: exp.id,
          amount: 100,
          destinationType: 'bank',
          destinationId: 'bank_hdfc',
          date: '2026-12-23',
        }),
      /Tracking-Only/i
    );

    // Edit & Delete tracking-only transaction safely
    const edited = await repository.updateTrackingOnlyTransaction(exp.id, { amount: 400.25 });
    assert.equal(edited.amount, 400.25);
    await repository.deleteTrackingOnlyTransaction(exp.id);

    const after = await captureFinancialStateSnapshot();
    assert.equal(compareFinancialStateSnapshots(before, after).identical, true);
  });

  it('6. Undoes a single import batch without touching native transactions or balances', async () => {
    const before = await captureFinancialStateSnapshot();
    const csv = 'Date,Account,Category,Subcategory,Type,Amount,Description\n2026-12-05,Synth,Food,Lunch,Expense,500,Batch Item';
    const wb = parseMoneyManagerWorkbook(new TextEncoder().encode(csv), 'batch1.csv');
    const parsed = parseMoneyManagerSheet(wb, 0);
    const imp = await executeMoneyManagerImport({ parseResult: parsed });

    // Add a native tracking transaction
    const nativeTx = await repository.addCashflowExpense({
      categoryId: 'cat_exp_food',
      subcategoryId: 'sub_exp_lunch',
      amount: 150,
      date: '2026-12-06',
      paymentSourceType: 'cash',
      paymentSourceId: 'cash_wallet',
      merchant: 'Keep Me',
      balanceImpactMode: 'TRACKING_ONLY',
    });

    const undoRes = await undoMoneyManagerImportBatch(imp.batch.batchId);
    assert.equal(undoRes.removedCount, 1);
    assert.equal(undoRes.balanceComparison.identical, true);

    const remaining = await db.cashflowTransactions.toArray();
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].id, nativeTx.id);

    const after = await captureFinancialStateSnapshot();
    assert.equal(compareFinancialStateSnapshots(before, after).identical, true);
  });

  it('7. Excludes TRACKING_ONLY records from goals, recurring completion, integrity false positives, and survives backup/restore validation', async () => {
    const csv = 'Date,Account,Category,Subcategory,Type,Amount,Description\n2026-12-10,Unmapped Old Bank,Food,Dinner,Expense,750,Old Dinner';
    const wb = parseMoneyManagerWorkbook(new TextEncoder().encode(csv), 'old.csv');
    const parsed = parseMoneyManagerSheet(wb, 0);
    await executeMoneyManagerImport({ parseResult: parsed });

    const allTx = await db.cashflowTransactions.toArray();
    assert.equal(allTx.length, 1);
    const mmTx = allTx[0];

    // Goals unaffected even if goalContributionDetails hypothetically attached
    const goalProgress = calculateGoalProgress(
      {
        id: 'goal_1',
        name: 'Test Goal',
        targetAmount: 10000,
        baselineAmount: 1000,
        category: 'SAVINGS',
        status: 'ACTIVE',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      [
        {
          ...mmTx,
          goalContributionDetails: {
            goalId: 'goal_1',
            goalName: 'Test Goal',
            contributionAmount: 5000,
          },
        },
      ]
    );
    assert.equal(goalProgress.cashflowContributionsTotal, 0);
    assert.equal(goalProgress.totalProgress, 1000);

    // Recurring commitments unaffected
    const alreadyRecorded = isOccurrenceAlreadyRecorded(
      {
        id: 'occ_1',
        commitmentId: 'rc_1',
        name: 'Rent',
        type: 'EXPENSE',
        amount: 750,
        date: '2026-12-10',
        relativeLabel: 'Today',
        daysRemaining: 0,
        isDue: true,
        isOverdue: false,
        status: 'DUE',
        frequency: 'MONTHLY',
      },
      [{ ...mmTx, scheduledEventId: 'occ_1', recurringCommitmentId: 'rc_1' }]
    );
    assert.equal(alreadyRecorded, false);

    // Data Integrity Audit emits zero missing-source errors for TRACKING_ONLY external accounts
    const integrity = runDataIntegrityReconciliation({
      bankAccounts: await db.bankAccounts.toArray(),
      fixedDeposits: await db.fixedDeposits.toArray(),
      cashHoldings: await db.cashHoldings.toArray(),
      wallets: await db.wallets.toArray(),
      creditCards: await db.creditCards.toArray(),
      creditLimitGroups: await db.creditLimitGroups.toArray(),
      investments: await db.investmentHoldings.toArray(),
      khatabookEntries: await db.khatabookEntries.toArray(),
      sips: await db.sips.toArray(),
      transfers: await db.transfers.toArray(),
      cashflowTransactions: allTx,
      transactionCategories: await db.transactionCategories.toArray(),
      recurringCommitments: [],
      categoryBudgets: [],
      financialGoals: [],
      snapshots: await db.snapshots.toArray(),
      auditEvents: await db.auditEvents.toArray(),
      netWorth: 286901.1,
      totalAssets: 303901.5,
      totalLiabilities: 17000.4,
      liquidAssets: 178901.5,
    });
    const sourceErrors = integrity.checks.filter((c) => c.id.startsWith('chk1_') && c.status === 'ERROR');
    assert.equal(sourceErrors.length, 0);

    // Backup & Validate round-trip accepts external TRACKING_ONLY transactions
    const backup = await createHardenedBackup({ recordAudit: false });
    const validation = await validateBackupPayload(backup.backup);
    assert.equal(validation.isValid, true);
    assert.equal(validation.errors.length, 0);
  });

  it('8. Reuses existing category case-insensitively and flags ambiguous rows without guessing', () => {
    const c = classifyMoneyManagerType('UNKNOWN_XYZ', 'Other', 'Misc', 'Mystery');
    assert.equal(c.resolvedType, 'AMBIGUOUS');
    assert.equal(c.classificationFlag, 'ambiguous');

    const csv = 'Date,Account,Category,Subcategory,Type,Amount\n2026-12-01,Cash,food,lunch,Expense,120';
    const wb = parseMoneyManagerWorkbook(new TextEncoder().encode(csv), 'case.csv');
    const parsed = parseMoneyManagerSheet(wb, 0);
    const preview = buildMoneyManagerImportPreview(
      parsed,
      [],
      [
        {
          id: 'cat_exp_food',
          name: 'Food',
          displayName: 'Food',
          type: 'EXPENSE',
          status: 'active',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          subcategories: [
            {
              id: 'sub_lunch',
              name: 'Lunch',
              categoryId: 'cat_exp_food',
              categoryType: 'EXPENSE',
              status: 'active',
              createdAt: '2026-01-01T00:00:00.000Z',
              updatedAt: '2026-01-01T00:00:00.000Z',
            },
          ],
        },
      ]
    );
    assert.equal(preview.categoryPlan.length, 1);
    assert.equal(preview.categoryPlan[0].action, 'reuse');
    assert.equal(preview.categoryPlan[0].existingCategoryId, 'cat_exp_food');
  });
});
