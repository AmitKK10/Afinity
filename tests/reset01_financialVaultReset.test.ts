/**
 * AFINITY — RESET 01 Permanent Regression Suite
 * Complete Financial Vault Reset (Start Fresh), Factory Reset, Selective Allowlist,
 * Mandatory Backup Validation, Failure-Injection Rollback, Cross-Tab / Async Invalidation,
 * Zero-State Verification, No Demo Seeding, 1,254-tx Reimport + Duplicate Protection,
 * and Full Backup Restoration.
 */

import 'fake-indexeddb/auto';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { db } from '../src/services/db';
import { repository } from '../src/services/repository';
import {
  START_FRESH_CONFIRMATION_PHRASE,
  FACTORY_RESET_CONFIRMATION_PHRASE,
  FINANCIAL_STORES_TO_CLEAR,
  computeResetImpactPreview,
  generateAndValidatePreResetBackup,
  executeStartFreshReset,
  executeFactoryReset,
  verifyZeroFinancialState,
  cleanupCachesAfterReset,
  initializeDefaultCategoryTemplates,
  reconstructStartFreshSettings,
  reconstructFactoryResetSettings,
} from '../src/services/vaultResetService';
import { executeAtomicRestore, validateBackupPayload } from '../src/services/backupRestoreService';
import { getEffectiveRecurringCommitments } from '../src/services/recurringCommitmentsService';
import { getEffectiveCategoryBudgets } from '../src/services/budgetService';
import { getEffectiveFinancialGoals } from '../src/services/goalService';
import { hashPasscode, generateSalt } from '../src/utils/security';
import {
  bumpVaultResetGeneration,
  getVaultResetGeneration,
  isVaultGenerationCurrent,
  runWithVaultMutationLock,
} from '../src/utils/appSafety';
import { parseMoneyManagerWorkbook, parseMoneyManagerSheet } from '../src/services/moneyManagerParser';
import { executeMoneyManagerImport } from '../src/services/moneyManagerImportService';
import type { UserSettings } from '../src/types';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    get length() {
      return store.size;
    },
  };
}

function buildSyntheticMoneyManagerCsv(count: number): string {
  const header = 'Date,Account,Category,Subcategory,Note,INR,Income/Expense,Description,Amount,Currency,Account.1';
  const rows: string[] = [header];
  for (let i = 0; i < count; i++) {
    const day = String((i % 28) + 1).padStart(2, '0');
    const month = String((Math.floor(i / 28) % 12) + 1).padStart(2, '0');
    const isIncome = i % 15 === 0;
    const amt = isIncome ? 5000 + (i % 7) * 500 : 120 + (i % 25) * 35;
    rows.push(
      `${day}/${month}/2026 10:15:00,Synthetic Bank,${isIncome ? 'Salary' : 'Food'},${isIncome ? 'Bonus' : 'Lunch'},Entry ${i + 1},${amt},${isIncome ? 'Income' : 'Expense'},Synthetic note ${i + 1},${amt},INR,`
    );
  }
  return rows.join('\n');
}

async function seedSyntheticVault(withPasscode = false) {
  const now = '2026-12-30T10:00:00.000Z';
  const salt = withPasscode ? generateSalt() : undefined;
  const hash = withPasscode && salt ? await hashPasscode('2580', salt) : undefined;

  await db.banks.add({ id: 'bank_1', name: 'HDFC Bank', shortCode: 'HDFC', status: 'active', createdAt: now, updatedAt: now });
  await db.bankAccounts.add({
    id: 'bacc_1',
    bankId: 'bank_1',
    name: 'Primary Savings',
    bankName: 'HDFC Bank',
    category: 'bank',
    accountType: 'savings',
    balance: 125000,
    currency: 'INR',
    status: 'active',
    createdAt: now,
    updatedAt: now,
    lastUpdated: now,
  });
  await db.fixedDeposits.add({
    id: 'fd_1',
    bankId: 'bank_1',
    name: '1Y FD',
    bankName: 'HDFC Bank',
    category: 'fd',
    currency: 'INR',
    principal: 50000,
    balance: 50000,
    interestRate: 7.1,
    interestType: 'compound_quarterly',
    startDate: '2026-01-01',
    maturityDate: '2027-01-01',
    maturityAmount: 53650,
    status: 'active',
    createdAt: now,
    updatedAt: now,
    lastUpdated: now,
  });
  await db.cashHoldings.add({
    id: 'cash_1',
    name: 'Wallet Cash',
    category: 'cash',
    balance: 8000,
    currency: 'INR',
    denominations: [],
    status: 'active',
    createdAt: now,
    updatedAt: now,
    lastUpdated: now,
  });
  await db.wallets.add({
    id: 'wal_1',
    name: 'Paytm Wallet',
    provider: 'Paytm',
    category: 'wallet',
    walletType: 'upi_wallet',
    balance: 2000,
    currency: 'INR',
    includeInNetWorth: true,
    status: 'active',
    createdAt: now,
    updatedAt: now,
    lastUpdated: now,
  });
  await db.creditLimitGroups.add({
    id: 'grp_1',
    name: 'HDFC Shared Pool',
    issuer: 'HDFC',
    bankName: 'HDFC Bank',
    totalLimit: 200000,
    sharedLimit: 200000,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  });
  await db.creditCards.add({
    id: 'cc_1',
    name: 'Swiggy HDFC',
    cardName: 'Swiggy HDFC',
    bankName: 'HDFC Bank',
    issuer: 'HDFC',
    owner: 'Me',
    lastFourDigits: '4192',
    creditLimit: 200000,
    outstanding: 15000,
    outstandingBalance: 15000,
    sharedLimitGroupId: 'grp_1',
    creditLimitGroupId: 'grp_1',
    billingCycleDate: 15,
    dueDay: 5,
    includeInNetWorth: true,
    status: 'active',
    createdAt: now,
    updatedAt: now,
    lastUpdated: now,
  });
  await db.investmentHoldings.add({
    id: 'inv_1',
    name: 'TCS Limited',
    symbol: 'TCS',
    exchange: 'NSE',
    type: 'stock',
    assetType: 'STOCK',
    broker: 'Zerodha',
    quantity: 10,
    averageBuyPrice: 2500,
    currentPrice: 3000,
    investedAmount: 25000,
    currentValue: 30000,
    unrealizedProfitLoss: 5000,
    unrealizedProfitLossPercentage: 20,
    includeInNetWorth: true,
    status: 'active',
    createdAt: now,
    updatedAt: now,
    lastUpdated: now,
  });
  await db.sips.add({
    id: 'sip_1',
    name: 'PPFAS Direct',
    fundName: 'Parag Parikh Flexi Cap',
    schemeCode: '122639',
    amount: 5000,
    deductionDay: 10,
    frequency: 'monthly',
    bankAccountId: 'bacc_1',
    sipStatus: 'active',
    status: 'active',
    startDate: '2026-01-10',
    createdAt: now,
    updatedAt: now,
  });
  await db.transactionCategories.add({
    id: 'cat_food',
    name: 'Food',
    type: 'EXPENSE',
    subcategories: [
      {
        id: 'sub_lunch',
        name: 'Lunch',
        categoryId: 'cat_food',
        categoryType: 'EXPENSE',
        status: 'active',
        createdAt: now,
        updatedAt: now,
      },
    ],
    order: 1,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  });
  await db.cashflowTransactions.add({
    id: 'cf_1',
    type: 'EXPENSE',
    amount: 500,
    date: '2026-12-20',
    categoryId: 'cat_food',
    categoryName: 'Food',
    subcategoryId: 'sub_lunch',
    subcategoryName: 'Lunch',
    paymentSourceType: 'bank',
    paymentSourceId: 'bacc_1',
    balanceImpactMode: 'LINKED_ACCOUNTING',
    notes: 'Synthetic lunch',
    createdAt: now,
    updatedAt: now,
  });
  await db.snapshots.add({
    id: 'snap_1',
    timestamp: now,
    date: '2026-12-30',
    dateString: '2026-12-30',
    label: 'Monthly',
    snapshotType: 'monthly',
    netWorth: 200000,
    totalAssets: 215000,
    totalLiabilities: 15000,
    totalBankBalance: 125000,
    totalFixedDeposits: 50000,
    totalCash: 8000,
    totalWalletBalance: 2000,
    totalInvestments: 30000,
    totalReceivables: 0,
    totalCreditCardDue: 15000,
    totalPayables: 0,
    totalOverdraftLiabilities: 0,
    totalIPOBlocked: 0,
    createdAt: now,
  });
  await db.auditEvents.add({
    id: 'audit_user_1',
    type: 'ACCOUNT_CREATED',
    entityType: 'bank',
    entityId: 'bacc_1',
    entityName: 'Primary Savings',
    timestamp: now,
  });

  await db.settings.put({
    id: 'user_settings',
    currency: 'INR',
    theme: 'emerald_obsidian',
    numberingSystem: 'international',
    biometricLock: withPasscode,
    passcodeEnabled: withPasscode,
    passcodeHash: hash,
    passcodeSalt: salt,
    passcodeLength: withPasscode ? 4 : undefined,
    priceRefreshFrequency: 'once_daily',
    dashboardPreset: 'minimal',
    dataVersion: 2,
    vaultInitialized: true,
    vaultResetState: 'initialized',
    categoryBudgets: [
      { id: 'b_1', categoryId: 'cat_food', categoryName: 'Food', amount: 8000, period: 'MONTHLY', alertThreshold: 80, status: 'ACTIVE', createdAt: now, updatedAt: now },
    ],
    financialGoals: [
      { id: 'g_1', name: 'Emergency Fund', targetAmount: 100000, baselineAmount: 25000, targetDate: '2027-06-01', category: 'EMERGENCY', status: 'ACTIVE', createdAt: now, updatedAt: now },
    ],
    recurringCommitments: [
      { id: 'r_1', name: 'Rent', type: 'EXPENSE', amount: 15000, frequency: 'MONTHLY', dueDay: 5, startDate: '2026-01-05', status: 'ACTIVE', createdAt: now, updatedAt: now },
    ],
    moneyManagerImportBatches: [
      {
        id: 'mm_batch_1',
        sourceType: 'CSV',
        fileName: 'old.csv',
        importedAt: now,
        totalRows: 10,
        importedCount: 10,
        skippedDuplicates: 0,
        totalIncome: 0,
        totalExpense: 500,
      } as any,
    ],
    moneyManagerAccountMappings: { 'Synthetic Bank': { targetAccountId: 'bacc_1', targetType: 'bank' } as any },
    lastMarketPriceFailureAt: now,
    lastMarketPriceError: 'old error',
    ...({ unexpectedSecretField: 'must-be-dropped' } as any),
  });
}

describe('RESET 01 — Complete Financial Vault Reset & Factory Reset', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
    (globalThis as any).localStorage = createMemoryStorage();
    (globalThis as any).sessionStorage = createMemoryStorage();
  });

  it('Start Fresh erases all 19 financial stores, preserves explicit allowlist & security, and blocks unknown keys', async () => {
    await seedSyntheticVault(true);
    const preview = await computeResetImpactPreview();
    assert.equal(preview.isVaultEmpty, false);
    assert.equal(preview.financials.netWorth, 200000);
    assert.equal(preview.counts.bankAccounts, 1);
    assert.equal(preview.counts.budgets, 1);
    assert.equal(preview.counts.goals, 1);
    assert.equal(preview.counts.recurringCommitments, 1);
    assert.equal(preview.counts.importBatches, 1);

    const backup = await generateAndValidatePreResetBackup();
    assert.equal(backup.validation.isValid, true);

    // Wrong confirmation phrase must fail without deleting anything
    await assert.rejects(() =>
      executeStartFreshReset({
        confirmationPhrase: 'WRONG PHRASE',
        backupConfirmedSaved: true,
        validatedBackupReport: backup.validation,
        passcode: '2580',
      })
    );
    assert.equal(await db.bankAccounts.count(), 1);

    // Wrong passcode must fail without deleting anything
    await assert.rejects(() =>
      executeStartFreshReset({
        confirmationPhrase: START_FRESH_CONFIRMATION_PHRASE,
        backupConfirmedSaved: true,
        validatedBackupReport: backup.validation,
        passcode: '9999',
      })
    );
    assert.equal(await db.bankAccounts.count(), 1);

    // Missing backup confirmation must fail
    await assert.rejects(() =>
      executeStartFreshReset({
        confirmationPhrase: START_FRESH_CONFIRMATION_PHRASE,
        backupConfirmedSaved: false,
        validatedBackupReport: backup.validation,
        passcode: '2580',
      })
    );

    // Execute real Start Fresh
    const result = await executeStartFreshReset({
      confirmationPhrase: START_FRESH_CONFIRMATION_PHRASE,
      backupConfirmedSaved: true,
      validatedBackupReport: backup.validation,
      passcode: '2580',
    });

    assert.equal(result.success, true);
    assert.equal(result.committedToDatabase, true);
    assert.equal(result.zeroState.isZeroState, true);
    assert.equal(result.zeroState.netWorth, 0);
    assert.equal(result.zeroState.totalAssets, 0);
    assert.equal(result.zeroState.totalLiabilities, 0);

    // Every financial store count is 0 (system reset lifecycle event permitted in auditEvents)
    for (const store of FINANCIAL_STORES_TO_CLEAR) {
      if (store === 'auditEvents') {
        const events = await db.auditEvents.toArray();
        assert.equal(events.filter((e) => e.entityType !== 'system').length, 0);
        // Ensure zero leaked names/balances in reset event
        const serialized = JSON.stringify(events);
        assert.equal(/Primary Savings|Swiggy HDFC|Synthetic lunch|125000/.test(serialized), false);
      } else {
        assert.equal(await db.table(store).count(), 0, `${store} should be empty`);
      }
    }

    // Verify selective allowlist & dropped financial/unknown settings
    const s = (await db.settings.get('user_settings')) as UserSettings & Record<string, unknown>;
    assert.equal(s.theme, 'emerald_obsidian');
    assert.equal(s.numberingSystem, 'international');
    assert.equal(s.priceRefreshFrequency, 'once_daily');
    assert.equal(s.dashboardPreset, 'minimal');
    assert.equal(s.passcodeEnabled, true);
    assert.ok(s.passcodeHash);
    assert.equal(s.vaultResetState, 'empty_reset');
    assert.equal(s.lastMarketPriceFailureAt, undefined);
    assert.equal(s.unexpectedSecretField, undefined);
    assert.deepEqual(s.categoryBudgets, []);
    assert.deepEqual(s.financialGoals, []);
    assert.deepEqual(s.recurringCommitments, []);
    assert.deepEqual(s.moneyManagerImportBatches, []);
    assert.deepEqual(s.moneyManagerAccountMappings, {});

    // Verify effective getters NEVER resurrect demo budgets/goals/recurring after reset
    assert.deepEqual(getEffectiveRecurringCommitments(s), []);
    assert.deepEqual(getEffectiveCategoryBudgets(s), []);
    assert.deepEqual(getEffectiveFinancialGoals(s), []);

    // Verify initDatabase() NEVER re-seeds demo data on reload
    const reseeded = await repository.initDatabase();
    assert.equal(reseeded, false);
    assert.equal(await db.bankAccounts.count(), 0);
    assert.equal(await db.cashflowTransactions.count(), 0);
    assert.equal(await db.transactionCategories.count(), 0);
    assert.equal(await db.sips.count(), 0);
    assert.equal(await db.snapshots.count(), 0);
  });

  it('Factory Reset restores defaults and resets security only when explicitly requested after auth', async () => {
    await seedSyntheticVault(true);
    const backup = await generateAndValidatePreResetBackup();
    localStorage.setItem('afinity_theme', 'emerald_obsidian');
    localStorage.setItem('afinity_cashflow_recent_searches', '["rent"]');
    localStorage.setItem('unrelated_site_key', 'keep_me');

    const res = await executeFactoryReset({
      confirmationPhrase: FACTORY_RESET_CONFIRMATION_PHRASE,
      backupConfirmedSaved: true,
      validatedBackupReport: backup.validation,
      passcode: '2580',
      resetSecurityOnFactoryReset: true,
    });

    assert.equal(res.success, true);
    const s = await db.settings.get('user_settings');
    assert.equal(s?.theme, 'midnight_dark');
    assert.equal(s?.numberingSystem, 'indian');
    assert.equal(s?.passcodeEnabled, undefined);
    assert.equal(s?.passcodeHash, undefined);
    assert.equal(s?.vaultResetState, 'empty_reset');
    assert.equal(localStorage.getItem('afinity_cashflow_recent_searches'), null);
    assert.equal(localStorage.getItem('unrelated_site_key'), 'keep_me');
    const widgetSnap = JSON.parse(localStorage.getItem('afinity_widget_snapshot') || '{}');
    assert.equal(widgetSnap.netWorth, 0);
    assert.equal(widgetSnap.isEmptyVault, true);

    // Pure helper sanity check: keeping security when resetSecurity=false
    const kept = reconstructFactoryResetSettings(
      { id: 'user_settings', currency: 'INR', theme: 'emerald_obsidian', numberingSystem: 'indian', biometricLock: true, passcodeEnabled: true, passcodeHash: 'h', passcodeSalt: 's', dataVersion: 2 },
      3,
      { resetSecurity: false }
    );
    assert.equal(kept.theme, 'midnight_dark');
    assert.equal(kept.passcodeEnabled, true);
    assert.equal(kept.passcodeHash, 'h');

    // Pure allowlist drops unknown keys
    const sf = reconstructStartFreshSettings(
      { id: 'user_settings', currency: 'INR', theme: 'cobalt_night', numberingSystem: 'indian', biometricLock: false, dataVersion: 2, ...({ rogue: 123 } as any) },
      4
    );
    assert.equal(sf.theme, 'cobalt_night');
    assert.equal((sf as any).rogue, undefined);
  });

  it('rolls back atomically on pre-commit failures and reports commit honestly on post-commit failures', async () => {
    await seedSyntheticVault(false);
    const backup = await generateAndValidatePreResetBackup();

    // Transactional rollback after clearing stores
    await assert.rejects(() =>
      executeStartFreshReset({
        confirmationPhrase: START_FRESH_CONFIRMATION_PHRASE,
        backupConfirmedSaved: true,
        validatedBackupReport: backup.validation,
        failureInjection: { stage: 'after_clearing_stores' },
      })
    );
    assert.equal(await db.bankAccounts.count(), 1);
    assert.equal(await db.cashflowTransactions.count(), 1);

    // Transactional rollback during settings reconstruction
    await assert.rejects(() =>
      executeStartFreshReset({
        confirmationPhrase: START_FRESH_CONFIRMATION_PHRASE,
        backupConfirmedSaved: true,
        validatedBackupReport: backup.validation,
        failureInjection: { stage: 'during_settings_reconstruction' },
      })
    );
    assert.equal(await db.bankAccounts.count(), 1);

    // Post-commit verification failure MUST report committedToDatabase: true (never claim rollback)
    const postCommitRes = await executeStartFreshReset({
      confirmationPhrase: START_FRESH_CONFIRMATION_PHRASE,
      backupConfirmedSaved: true,
      validatedBackupReport: backup.validation,
      failureInjection: { stage: 'during_verification' },
    });
    assert.equal(postCommitRes.committedToDatabase, true);
    assert.equal(postCommitRes.success, false);
    assert.ok(postCommitRes.postCommitWarning);
    assert.equal(await db.bankAccounts.count(), 0);
  });

  it('blocks concurrent reset while vault mutation lock is active and invalidates stale generation tokens', async () => {
    await seedSyntheticVault(false);
    const backup = await generateAndValidatePreResetBackup();

    const genBefore = getVaultResetGeneration();
    bumpVaultResetGeneration();
    assert.equal(isVaultGenerationCurrent(genBefore), false);

    await runWithVaultMutationLock('Simulated concurrent write', async () => {
      await assert.rejects(
        () =>
          executeStartFreshReset({
            confirmationPhrase: START_FRESH_CONFIRMATION_PHRASE,
            backupConfirmedSaved: true,
            validatedBackupReport: backup.validation,
          }),
        /Another database operation/i
      );
    });
    assert.equal(await db.bankAccounts.count(), 1);
  });

  it('round-trips full backup restoration after Start Fresh with exact balances, Net Worth, budgets, goals & preferences', async () => {
    await seedSyntheticVault(false);
    const prePreview = await computeResetImpactPreview();
    const backup = await generateAndValidatePreResetBackup();

    // Reset to zero
    const resetRes = await executeStartFreshReset({
      confirmationPhrase: START_FRESH_CONFIRMATION_PHRASE,
      backupConfirmedSaved: true,
      validatedBackupReport: backup.validation,
    });
    assert.equal(resetRes.zeroState.isZeroState, true);

    // Validate & restore full backup
    const parsedBackup = JSON.parse(backup.jsonString);
    const validated = await validateBackupPayload(parsedBackup, { requireCompleteBackup: true });
    assert.equal(validated.isValid, true);
    const restoreRes = await executeAtomicRestore(parsedBackup);
    assert.equal(restoreRes.success, true);

    const postPreview = await computeResetImpactPreview();
    assert.equal(postPreview.financials.netWorth, prePreview.financials.netWorth);
    assert.equal(postPreview.financials.totalAssets, prePreview.financials.totalAssets);
    assert.equal(postPreview.financials.totalLiabilities, prePreview.financials.totalLiabilities);
    assert.equal(postPreview.counts.bankAccounts, prePreview.counts.bankAccounts);
    assert.equal(postPreview.counts.creditCards, prePreview.counts.creditCards);
    assert.equal(postPreview.counts.investmentHoldings, prePreview.counts.investmentHoldings);
    assert.equal(postPreview.counts.cashflowTransactions, prePreview.counts.cashflowTransactions);
    assert.equal(postPreview.counts.budgets, 1);
    assert.equal(postPreview.counts.goals, 1);
    assert.equal(postPreview.counts.recurringCommitments, 1);
  });

  it('supports clean 1,254-tx synthetic Cashflow import -> Start Fresh -> eligible reimport with ₹0 Net Worth -> duplicate detection', async () => {
    const csv = buildSyntheticMoneyManagerCsv(1254);
    const csvBytes = new TextEncoder().encode(csv);
    const workbook = parseMoneyManagerWorkbook(csvBytes, 'synthetic_1254.csv', csvBytes.byteLength);
    const parseResult = parseMoneyManagerSheet(workbook, workbook.recommendedSheetIndex);
    assert.equal(parseResult.validRows.length, 1254);

    // First import into clean vault
    const first = await executeMoneyManagerImport({ parseResult });
    assert.equal(first.importedTransactions.length, 1254);

    // Start Fresh reset
    const backup = await generateAndValidatePreResetBackup();
    const resetRes = await executeStartFreshReset({
      confirmationPhrase: START_FRESH_CONFIRMATION_PHRASE,
      backupConfirmedSaved: true,
      validatedBackupReport: backup.validation,
    });
    assert.equal(resetRes.zeroState.isZeroState, true);

    // Reimport SAME 1,254 source records after reset -> must be fully eligible!
    const reimport = await executeMoneyManagerImport({ parseResult });
    assert.equal(reimport.importedTransactions.length, 1254);

    // Net Worth MUST remain ₹0 because imported Cashflow defaults to TRACKING_ONLY
    const afterReimport = await computeResetImpactPreview();
    assert.equal(afterReimport.counts.cashflowTransactions, 1254);
    assert.equal(afterReimport.financials.netWorth, 0);
    assert.equal(afterReimport.counts.bankAccounts, 0);

    // Second repeated import WITHOUT reset -> must detect duplicates (0 new records)
    const repeat = await executeMoneyManagerImport({ parseResult });
    assert.equal(repeat.importedTransactions.length, 0);
    assert.equal(repeat.skippedDuplicateCount, 1254);
    assert.equal(await db.cashflowTransactions.count(), 1254);
  });

  it('allows explicit default category template initialization without creating transactions', async () => {
    await seedSyntheticVault(false);
    const backup = await generateAndValidatePreResetBackup();
    await executeStartFreshReset({
      confirmationPhrase: START_FRESH_CONFIRMATION_PHRASE,
      backupConfirmedSaved: true,
      validatedBackupReport: backup.validation,
    });

    const added = await initializeDefaultCategoryTemplates();
    assert.ok(added > 0);
    assert.equal(await db.cashflowTransactions.count(), 0);
    assert.equal(await db.bankAccounts.count(), 0);

    // Zero-state check helper cleanly reports empty vault before category load
    await db.transactionCategories.clear();
    const z = await verifyZeroFinancialState();
    assert.equal(z.isZeroState, true);

    // Selective cache cleanup preserves unrelated storage keys
    localStorage.setItem('afinity_widget_snapshot', '{"netWorth":999}');
    localStorage.setItem('my_other_app', 'safe');
    const clean = cleanupCachesAfterReset('start_fresh', false);
    assert.equal(clean.widgetInvalidated, true);
    assert.equal(localStorage.getItem('my_other_app'), 'safe');
  });
});
