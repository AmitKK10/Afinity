import 'fake-indexeddb/auto';
import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { db } from '../src/services/db';
import { validateBackupPayload } from '../src/services/backupRestoreService';
import {
  buildCashflowExportCsv,
  buildCashflowExportJson,
  CASHFLOW_BACKUP_FORMAT_ID,
  computeCashflowDataInventory,
  computeImportBatchSummaries,
  createCashflowBackup,
  ERASE_CASHFLOW_CONFIRM_PHRASE,
  executeCashflowRestore,
  executeProtectedCashflowDeletion,
  exportDiscrepancyDiagnosticsCsv,
  filterCashflowForExport,
  parseStructuredCashflowCsvText,
  previewCashflowDeletion,
  reconcileSourceAgainstStored,
  recoverMissingSourceRecords,
  validateCashflowBackupPayload,
} from '../src/services/cashflowDataManagementService';
import type { CashflowTransaction, TransactionCategory } from '../src/types';

function makeTx(overrides: Partial<CashflowTransaction> & { id: string; date: string; amount: number; type: CashflowTransaction['type'] }): CashflowTransaction {
  return {
    description: overrides.merchant || overrides.categoryName || 'Entry',
    categoryId: overrides.categoryId || 'cat_food',
    categoryName: overrides.categoryName ?? 'Food',
    paymentSourceType: overrides.paymentSourceType || 'bank',
    paymentSourceName: overrides.paymentSourceName || 'Synthetic Bank',
    balanceImpactMode: overrides.balanceImpactMode || 'TRACKING_ONLY',
    source: overrides.source || 'MONEY_MANAGER',
    createdAt: `${overrides.date}T09:00:00.000Z`,
    updatedAt: `${overrides.date}T09:00:00.000Z`,
    ...overrides,
  } as CashflowTransaction;
}

const SAMPLE_CAT: TransactionCategory = {
  id: 'cat_food',
  name: 'Food',
  type: 'EXPENSE',
  subcategories: [
    {
      id: 'sub_groc',
      name: 'Groceries',
      categoryId: 'cat_food',
      categoryType: 'EXPENSE',
      status: 'active',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ],
  isSystemDefault: false,
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

beforeEach(async () => {
  await db.open();
  await Promise.all(db.tables.map((t) => t.clear()));
  // Seed unrelated vault balances to prove exact financial-state neutrality
  await db.bankAccounts.put({
    id: 'bank_1',
    bankId: 'inst_1',
    name: 'Synthetic Bank',
    accountType: 'savings',
    balance: 150000,
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  } as any);
  await db.creditCards.put({
    id: 'cc_1',
    name: 'Synthetic Card',
    creditLimit: 200000,
    outstandingBalance: 12000,
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  } as any);
  await db.transactionCategories.put(SAMPLE_CAT);
  await db.settings.put({
    id: 'user_settings',
    currency: 'INR',
    passcodeEnabled: true,
    passcodeHash: 'SECRET_HASH_MUST_NEVER_LEAK',
    passcodeSalt: 'SECRET_SALT_MUST_NEVER_LEAK',
    moneyManagerImportBatches: [
      {
        batchId: 'batch_mm_1',
        fileName: 'mm_synthetic.csv',
        importedAt: '2026-04-01T10:00:00.000Z',
        recordCount: 2,
        incomeCount: 1,
        expenseCount: 1,
        transferCount: 0,
        skippedCount: 0,
        duplicateCount: 1,
        incomeTotal: 50000,
        expenseTotal: 2500,
        transferTotal: 0,
        netCashflow: 47500,
        dateRange: { start: '2026-03-01', end: '2026-03-10' },
        sourceAccounts: ['Synthetic Bank'],
        createdCategoriesCount: 0,
        createdSubcategoriesCount: 0,
        balanceVerified: true,
      },
    ],
  } as any);
  await db.cashflowTransactions.bulkPut([
    makeTx({ id: 't_track_1', date: '2026-03-01', type: 'INCOME', amount: 50000, categoryId: 'cat_sal', categoryName: 'Salary', importBatchId: 'batch_mm_1', sourceFingerprint: 'fp_1', sourceTransactionId: 'src_1' }),
    makeTx({ id: 't_track_2', date: '2026-03-10', type: 'EXPENSE', amount: 2500, categoryId: 'cat_food', categoryName: 'Food', importBatchId: 'batch_mm_1', sourceFingerprint: 'fp_2', sourceTransactionId: 'src_2' }),
    makeTx({ id: 't_native_track', date: '2026-04-05', type: 'EXPENSE', amount: 800, categoryId: 'cat_food', categoryName: 'Food', source: 'AFINITY_NATIVE', balanceImpactMode: 'TRACKING_ONLY' }),
    makeTx({ id: 't_linked_1', date: '2026-04-12', type: 'EXPENSE', amount: 4200, categoryId: 'cat_food', categoryName: 'Food', source: 'AFINITY_NATIVE', balanceImpactMode: 'LINKED_ACCOUNTING' }),
  ]);
});

describe('CF 03 — Independent Cashflow Data Management, Backup, Restore & Protected Erase', () => {
  it('computes live database inventory accurately without hardcoded counts', async () => {
    const txs = await db.cashflowTransactions.toArray();
    const inv = computeCashflowDataInventory(txs, [{ batchId: 'batch_mm_1' } as any]);
    assert.equal(inv.totalTransactions, 4);
    assert.equal(inv.incomeCount, 1);
    assert.equal(inv.expenseCount, 3);
    assert.equal(inv.trackingOnlyCount, 3);
    assert.equal(inv.linkedAccountingCount, 1);
    assert.equal(inv.moneyManagerCount, 2);
    assert.equal(inv.nativeAfinityCount, 2);
    assert.equal(inv.recordedIncome, 50000);
    assert.equal(inv.recordedExpenses, 7500);
    assert.equal(inv.earliestDate, '2026-03-01');
    assert.equal(inv.latestDate, '2026-04-12');
  });

  it('creates independent AFINITY_CASHFLOW_BACKUP excluding vault balances & secrets, and rejects cross-format restores', async () => {
    const { backup, json } = await createCashflowBackup({ knownAccountNames: ['Synthetic Bank'] });
    assert.equal(backup.format, CASHFLOW_BACKUP_FORMAT_ID);
    assert.equal(backup.encrypted, false);
    assert.ok(backup.checksum.length >= 8);
    assert.ok(!json.includes('SECRET_HASH_MUST_NEVER_LEAK'), 'must exclude passcodeHash');
    assert.ok(!json.includes('SECRET_SALT_MUST_NEVER_LEAK'), 'must exclude passcodeSalt');
    assert.ok(!json.includes('150000'), 'must exclude bank account balances');
    assert.ok(!json.includes('200000'), 'must exclude credit limits');

    // Full vault backup validator must reject Cashflow-only backup
    const fullCheck = await validateBackupPayload(backup);
    assert.equal(fullCheck.isValid, false);
    assert.ok(fullCheck.errors[0].includes('AFINITY_CASHFLOW_BACKUP'));

    // Cashflow backup validator must reject CF 02 analytical report JSON
    const reportJson = buildCashflowExportJson([], 'test');
    const reportCheck = await validateCashflowBackupPayload(reportJson, []);
    assert.equal(reportCheck.isValid, false);

    // Cashflow backup validator must reject tampered checksum
    const tampered = structuredClone(backup);
    tampered.data.transactions[0].amount = 999999;
    const tamperedCheck = await validateCashflowBackupPayload(tampered, []);
    assert.equal(tamperedCheck.isValid, false);
    assert.equal(tamperedCheck.checksumVerified, false);

    // Reject malformed JSON & prototype pollution
    const badJson = await validateCashflowBackupPayload('{not valid', []);
    assert.equal(badJson.isValid, false);
    const protoCheck = await validateCashflowBackupPayload('{"__proto__":{"polluted":true}}', []);
    assert.equal(protoCheck.isValid, false);

    // Reject forbidden vault fields injected inside backup
    const injected = structuredClone(backup) as any;
    injected.bankAccounts = [{ id: 'x', balance: 1 }];
    const injCheck = await validateCashflowBackupPayload(injected, []);
    assert.equal(injCheck.isValid, false);
    assert.ok(injCheck.forbiddenFieldsDetected.length > 0);
  });

  it('supports Merge, Replace Tracking Only, and Restore as Reporting History while preserving Linked Accounting & balances', async () => {
    const { backup } = await createCashflowBackup({ knownAccountNames: ['Synthetic Bank'] });
    // Wipe tracking-only rows manually to test restoration
    await db.cashflowTransactions.bulkDelete(['t_track_1', 't_track_2', 't_native_track']);
    assert.equal(await db.cashflowTransactions.count(), 1); // only t_linked_1 remains

    // Merge adds missing Tracking Only rows & skips Linked Accounting row safely
    const mergeRes = await executeCashflowRestore(backup, { mode: 'merge' });
    assert.equal(mergeRes.addedCount, 3);
    assert.equal(mergeRes.protectedLinkedSkippedCount, 1);
    assert.equal(mergeRes.balanceComparison.identical, true);
    assert.equal(await db.cashflowTransactions.count(), 4);

    // Replace Tracking Only preserves Linked Accounting & exact bank balance
    const replaceRes = await executeCashflowRestore(backup, { mode: 'replace_tracking_only' });
    assert.equal(replaceRes.replacedCount, 3);
    assert.equal(replaceRes.addedCount, 3);
    assert.equal(replaceRes.balanceComparison.identical, true);
    const linkedAfter = await db.cashflowTransactions.get('t_linked_1');
    assert.equal(linkedAfter?.balanceImpactMode, 'LINKED_ACCOUNTING');

    // Restore as Reporting History coerces new Linked row to TRACKING_ONLY with provenance note
    await db.cashflowTransactions.delete('t_linked_1');
    const histRes = await executeCashflowRestore(backup, { mode: 'restore_as_reporting_history' });
    assert.equal(histRes.addedCount, 1);
    const restoredLinked = await db.cashflowTransactions.get('t_linked_1');
    assert.equal(restoredLinked?.balanceImpactMode, 'TRACKING_ONLY');
    assert.ok(restoredLinked?.notes?.includes('original mode: Linked Accounting'));
    assert.equal((await db.bankAccounts.get('bank_1'))?.balance, 150000);
  });

  it('rolls back restore atomically when a mid-transaction failure is injected', async () => {
    const { backup } = await createCashflowBackup();
    await db.cashflowTransactions.bulkDelete(['t_track_1', 't_track_2', 't_native_track']);
    const beforeCount = await db.cashflowTransactions.count();

    await assert.rejects(
      () => executeCashflowRestore(backup, { mode: 'merge', __injectFailAfterCount: 1 }),
      /INJECTED_RESTORE_FAILURE/
    );

    const afterCount = await db.cashflowTransactions.count();
    assert.equal(afterCount, beforeCount, 'partial restore must be rolled back completely');
    assert.equal((await db.bankAccounts.get('bank_1'))?.balance, 150000);
  });

  it('filters scoped exports accurately, neutralizes CSV formulas, and masks values in Privacy Mode', async () => {
    const txs = await db.cashflowTransactions.toArray();
    const mar = filterCashflowForExport(txs, { scope: 'month', monthKey: '2026-03' });
    assert.equal(mar.length, 2);
    const fy = filterCashflowForExport(txs, { scope: 'indian_fy', year: 2026 });
    assert.equal(fy.length, 2); // April 2026 entries are in FY 2026-27
    const mm = filterCashflowForExport(txs, { scope: 'all', source: 'MONEY_MANAGER' });
    assert.equal(mm.length, 2);

    const evilTx = makeTx({ id: 'evil', date: '2026-04-01', type: 'EXPENSE', amount: 100, merchant: '=SUM(A1:A5)' });
    const csv = buildCashflowExportCsv([evilTx]);
    assert.ok(csv.includes("'=SUM(A1:A5)"), 'formula cell must be single-quote neutralized');

    const maskedCsv = buildCashflowExportCsv(mar, { maskValues: true });
    assert.ok(!maskedCsv.includes('50000.00'));
  });

  it('protects Linked Accounting during scoped deletion, enforces phrase & backup confirmation, preserves categories & rolls back on error', async () => {
    const txs = await db.cashflowTransactions.toArray();

    // Complete inspect flags Linked Accounting protection
    const fullPreview = previewCashflowDeletion(txs, { scope: 'complete_inspect' });
    assert.equal(fullPreview.eligibleCount, 3);
    assert.equal(fullPreview.protectedCount, 1);
    assert.equal(fullPreview.completeResetBlocked, true);

    // Must block without backup confirmation or exact phrase
    await assert.rejects(
      () => executeProtectedCashflowDeletion({ scope: 'month', monthKey: '2026-03' }, { confirmationPhrase: ERASE_CASHFLOW_CONFIRM_PHRASE, backupPreparedConfirmed: false }),
      /backup/i
    );
    await assert.rejects(
      () => executeProtectedCashflowDeletion({ scope: 'month', monthKey: '2026-03' }, { confirmationPhrase: 'WRONG', backupPreparedConfirmed: true }),
      /confirmation phrase/i
    );

    // Mid-transaction failure injection rolls back deletion atomically
    await assert.rejects(
      () =>
        executeProtectedCashflowDeletion(
          { scope: 'all_tracking_only' },
          { confirmationPhrase: ERASE_CASHFLOW_CONFIRM_PHRASE, backupPreparedConfirmed: true, __injectFailAfterCount: 1 }
        ),
      /INJECTED_DELETE_FAILURE/
    );
    assert.equal(await db.cashflowTransactions.count(), 4, 'partial deletion must roll back completely');

    // Execute valid erase of all Tracking Only records
    const res = await executeProtectedCashflowDeletion(
      { scope: 'all_tracking_only' },
      { confirmationPhrase: ERASE_CASHFLOW_CONFIRM_PHRASE, backupPreparedConfirmed: true }
    );
    assert.equal(res.removedCount, 3);
    assert.equal(res.balanceComparison.identical, true);
    assert.equal(await db.cashflowTransactions.count(), 1);
    assert.ok(await db.cashflowTransactions.get('t_linked_1'), 'Linked Accounting row must survive');
    assert.ok(await db.transactionCategories.get('cat_food'), 'Category definition must survive');
    assert.equal((await db.bankAccounts.get('bank_1'))?.balance, 150000);
    assert.equal((await db.creditCards.get('cc_1'))?.outstandingBalance, 12000);
  });

  it('reconciles uploaded source rows, detects discrepancies honestly, recovers missing rows as Tracking Only & summarizes batches', async () => {
    const csv = [
      'Date,Type,Amount,Category,Subcategory,Account,Note',
      '2026-03-01,Income,50000,Salary,,Synthetic Bank,March Salary',
      '2026-03-18,Expense,1450,Food,Groceries,Synthetic Bank,Missing Grocery Entry',
      'bad-date,Expense,100,Food,,Synthetic Bank,Broken Date',
    ].join('\n');

    const { parseResult, rejectedRows } = parseStructuredCashflowCsvText(csv, 'mm_reconcile.csv');
    assert.equal(parseResult.validRows.length, 2);
    assert.equal(rejectedRows.length, 1);

    const stored = await db.cashflowTransactions.toArray();
    const rec = reconcileSourceAgainstStored(parseResult.validRows, stored, []);
    assert.equal(rec.sourceCount, 2);
    assert.equal(rec.missingCount, 1); // no prior delete audit -> Unknown reason
    const missingRow = rec.rows.find((r) => r.status === 'missing');
    assert.ok(missingRow?.reason.startsWith('Unknown'));

    // Diagnostics CSV is formula-safe
    const diagCsv = exportDiscrepancyDiagnosticsCsv(rec.rows, { maskValues: true });
    assert.ok(!diagCsv.includes('1450.00'));

    // Recover verified missing row strictly as TRACKING_ONLY with zero balance impact
    const recov = await recoverMissingSourceRecords([missingRow!], 'mm_reconcile.csv');
    assert.equal(recov.recoveredCount, 1);
    assert.equal(recov.balanceComparison.identical, true);
    assert.equal((await db.bankAccounts.get('bank_1'))?.balance, 150000);

    // Enriched batch summary reflects live remaining count (newest-first, so find batch_mm_1 explicitly)
    const batches = computeImportBatchSummaries(await db.cashflowTransactions.toArray(), [
      { batchId: 'batch_mm_1', fileName: 'mm_synthetic.csv', importedAt: '2026-04-01T10:00:00.000Z', recordCount: 2, duplicateCount: 1, skippedCount: 0 } as any,
    ]);
    const mmBatch = batches.find((b) => b.batchId === 'batch_mm_1');
    const recBatch = batches.find((b) => b.batchId === recov.batchId);
    assert.ok(mmBatch);
    assert.equal(mmBatch.currentRemainingCount, 2);
    assert.equal(mmBatch.canUndo, true);
    assert.ok(recBatch);
    assert.equal(recBatch.currentRemainingCount, 1);
  });

  it('passes static hygiene & safety checks (never calls .clear() on cashflowTransactions)', () => {
    const files = [
      'src/services/cashflowDataManagementService.ts',
      'src/components/cashflow/data-management/CashflowDataManagementPage.tsx',
      'src/components/cashflow/data-management/Cf03ImportWizardPanel.tsx',
      'src/components/cashflow/data-management/Cf03ExportPanel.tsx',
      'src/components/cashflow/data-management/Cf03BackupRestorePanel.tsx',
      'src/components/cashflow/data-management/Cf03BatchesPanel.tsx',
      'src/components/cashflow/data-management/Cf03ReconciliationPanel.tsx',
      'src/components/cashflow/data-management/Cf03ProtectedErasePanel.tsx',
    ];
    const forbidden = [
      'cfTable.clear()',
      'cashflowTransactions.clear()',
      'dangerouslySetInnerHTML',
      'window.confirm(',
      'window.alert(',
      'bg-[#090f',
      'bg-[#0b13',
      'bg-slate-900',
      'border-slate-800',
      'from-blue-600',
      'animate-pulse',
      'animate-bounce',
    ];
    for (const rel of files) {
      const src = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
      for (const token of forbidden) {
        if (rel.endsWith('cashflowDataManagementService.ts') && token.endsWith('.clear()')) {
          // Allow comment mentioning never calling it, forbid actual invocation outside comment
          const codeOnly = src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
          assert.ok(!codeOnly.includes(token), `${rel} must not invoke ${token}`);
        } else {
          assert.ok(!src.includes(token), `${rel} must not contain "${token}"`);
        }
      }
    }
  });
});
