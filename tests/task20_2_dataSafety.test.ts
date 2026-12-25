/**
 * Afinity Task 20.2 — Automated Isolated Data Safety, Security & Recovery Tests
 * Runs exclusively against an in-memory `fake-indexeddb` database; never touches user browser data.
 *
 * Run with:
 *   npx tsx --test tests/task20_2_dataSafety.test.ts
 */

import 'fake-indexeddb/auto';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { db } from '../src/services/db';
import {
  DEVICE_LOCAL_SECURITY_SETTING_KEYS,
  MAX_BACKUP_FILE_SIZE_BYTES,
  createHardenedBackup,
  validateBackupPayload,
  executeAtomicRestore,
  extractBackupStores,
  calculateBackupChecksumWithAlgorithm,
} from '../src/services/backupRestoreService';
import {
  parseAndValidateImportFile,
  executeImport,
} from '../src/services/importService';
import { escapeCsvField } from '../src/utils/csvExporter';
import {
  calculateTotalAssets,
  calculateTotalLiabilities,
  calculateNetWorth,
  calculateWalletPosition,
  calculateCreditPositionSummary,
} from '../src/services/calculations';
import { calculateBudgetVsActual } from '../src/services/budgetService';

const ALL_TABLES = [
  db.banks,
  db.bankAccounts,
  db.fixedDeposits,
  db.cashHoldings,
  db.wallets,
  db.walletTransactions,
  db.creditCards,
  db.creditLimitGroups,
  db.creditCardPayments,
  db.investmentHoldings,
  db.ipoApplications,
  db.khatabookEntries,
  db.sips,
  db.transfers,
  db.snapshots,
  db.balanceHistory,
  db.auditEvents,
  db.settings,
  db.transactionCategories,
  db.cashflowTransactions,
];

const NOW = '2026-06-15T10:00:00.000Z';
const TODAY = '2026-06-15';

async function clearDb() {
  await db.transaction('rw', ALL_TABLES, async () => {
    await Promise.all(ALL_TABLES.map((t) => t.clear()));
  });
}

async function seedFull20StoreVault() {
  await clearDb();
  await db.banks.bulkPut([
    {
      id: 'bank_hdfc',
      name: 'HDFC Bank',
      displayName: 'HDFC Bank',
      shortCode: 'HDFC',
      status: 'active',
      colorTheme: 'from-blue-700 to-indigo-900',
      createdAt: NOW,
      updatedAt: NOW,
    },
  ]);

  await db.bankAccounts.bulkPut([
    {
      id: 'acc_hdfc_1',
      bankId: 'bank_hdfc',
      bankName: 'HDFC Bank',
      name: 'HDFC Savings',
      displayName: 'HDFC Savings',
      institutionName: 'HDFC Bank',
      category: 'bank',
      accountType: 'savings',
      accountNumberMasked: '•••• 1234',
      last4: '1234',
      balance: 250000,
      openingBalance: 200000,
      openingDate: '2026-01-01',
      currency: 'INR',
      status: 'active',
      createdAt: NOW,
      updatedAt: NOW,
      lastUpdated: NOW,
    },
  ]);

  await db.fixedDeposits.bulkPut([
    {
      id: 'fd_1',
      bankId: 'bank_hdfc',
      bankName: 'HDFC Bank',
      name: 'Emergency FD',
      displayName: 'Emergency FD',
      category: 'fd',
      principal: 100000,
      balance: 100000,
      interestRate: 7.25,
      startDate: '2026-01-01',
      maturityDate: '2027-01-01',
      maturityAmount: 107250,
      interestType: 'cumulative',
      autoRenew: true,
      fdStatus: 'active',
      status: 'active',
      currency: 'INR',
      createdAt: NOW,
      updatedAt: NOW,
      lastUpdated: NOW,
    },
  ]);

  await db.cashHoldings.bulkPut([
    {
      id: 'cash_home',
      name: 'Home Safe',
      displayName: 'Home Safe',
      category: 'cash',
      balance: 15000,
      currency: 'INR',
      status: 'active',
      location: 'Home Locker',
      denominations: [
        { denomination: 500, count: 30, oldCount: 0, newCount: 30, type: 'note', variantKey: '500_note' },
      ],
      createdAt: NOW,
      updatedAt: NOW,
      lastUpdated: NOW,
    },
  ]);

  await db.wallets.bulkPut([
    {
      id: 'wal_apay',
      category: 'wallet',
      name: 'Amazon Pay',
      displayName: 'Amazon Pay',
      provider: 'amazon_pay',
      walletType: 'DIGITAL_WALLET',
      balance: 3000,
      owner: 'Self',
      status: 'active',
      currency: 'INR',
      includeInNetWorth: true,
      createdAt: NOW,
      updatedAt: NOW,
      lastUpdated: NOW,
    },
  ]);

  await db.walletTransactions.bulkPut([
    {
      id: 'wtx_1',
      walletId: 'wal_apay',
      type: 'CASHBACK_EARNED',
      amount: 500,
      direction: 'in',
      previousBalance: 0,
      newBalance: 500,
      date: TODAY,
      reason: 'Cashback reward',
      createdAt: NOW,
    },
  ]);

  await db.creditLimitGroups.bulkPut([
    {
      id: 'grp_hdfc',
      name: 'HDFC Shared Limit',
      issuer: 'HDFC Bank',
      bankName: 'HDFC Bank',
      totalLimit: 300000,
      sharedLimit: 300000,
      status: 'active',
      createdAt: NOW,
      updatedAt: NOW,
    },
  ]);

  await db.creditCards.bulkPut([
    {
      id: 'cc_hdfc_1',
      name: 'HDFC Regalia',
      cardName: 'HDFC Regalia',
      displayName: 'HDFC Regalia',
      bankName: 'HDFC Bank',
      issuer: 'HDFC Bank',
      lastFourDigits: '9999',
      creditLimit: 300000,
      outstanding: 25000,
      availableLimit: 275000,
      cardNetwork: 'visa',
      cardType: 'CREDIT_CARD',
      owner: 'Self',
      status: 'active',
      billingCycleDate: 15,
      statementDay: 5,
      creditLimitGroupId: 'grp_hdfc',
      sharedLimitGroupId: 'grp_hdfc',
      includeInNetWorth: true,
      createdAt: NOW,
      updatedAt: NOW,
      lastUpdated: NOW,
    },
  ]);

  await db.creditCardPayments.bulkPut([
    {
      id: 'ccp_1',
      cardId: 'cc_hdfc_1',
      amount: 5000,
      paymentDate: TODAY,
      paymentMethod: 'bank_transfer',
      sourceAccountId: 'acc_hdfc_1',
      createdAt: NOW,
    } as any,
  ]);

  await db.investmentHoldings.bulkPut([
    {
      id: 'inv_1',
      name: 'Nifty 50 Index Fund',
      symbol: 'NIFTY50',
      schemeCode: '120716',
      assetType: 'mutual_fund',
      type: 'mutual_fund',
      quantity: 100,
      averageBuyPrice: 150,
      currentPrice: 200,
      investedAmount: 15000,
      currentValue: 20000,
      unrealizedProfitLoss: 5000,
      unrealizedProfitLossPercentage: 33.33,
      broker: 'Groww',
      platform: 'Groww',
      status: 'active',
      includeInNetWorth: true,
      createdAt: NOW,
      updatedAt: NOW,
      lastUpdated: NOW,
    },
  ]);

  await db.ipoApplications.bulkPut([
    {
      id: 'ipo_1',
      name: 'Acme Tech IPO',
      companyName: 'Acme Tech IPO',
      symbol: 'ACME',
      lotsApplied: 1,
      sharesPerLot: 100,
      bidPrice: 150,
      blockedAmount: 15000,
      ipoStatus: 'applied',
      includeInNetWorth: false,
      applicationDate: TODAY,
      allotmentDate: '2026-06-22',
      bankUsed: 'HDFC Savings',
      status: 'active',
      createdAt: NOW,
      updatedAt: NOW,
    },
  ]);

  await db.khatabookEntries.bulkPut([
    {
      id: 'kb_1',
      name: 'Rahul',
      personName: 'Rahul',
      entryType: 'RECEIVABLE',
      type: 'RECEIVABLE',
      originalAmount: 4000,
      paidAmount: 0,
      remainingAmount: 4000,
      amount: 4000,
      status: 'OPEN',
      isSettled: false,
      notes: 'Dinner split',
      includeInNetWorth: true,
      createdAt: NOW,
      updatedAt: NOW,
    },
  ]);

  await db.sips.bulkPut([
    {
      id: 'sip_1',
      fundName: 'Nifty 50 Index Fund',
      amount: 5000,
      sipDay: 10,
      sipStatus: 'active',
      status: 'active',
      bankAccountId: 'acc_hdfc_1',
      holdingId: 'inv_1',
      platform: 'Groww',
      createdAt: NOW,
      updatedAt: NOW,
    } as any,
  ]);

  await db.transfers.bulkPut([
    {
      id: 'trf_1',
      fromType: 'bank',
      fromId: 'acc_hdfc_1',
      toType: 'wallet',
      toId: 'wal_apay',
      amount: 3000,
      date: TODAY,
      timestamp: NOW,
      notes: 'Top up',
      createdAt: NOW,
    } as any,
  ]);

  await db.transactionCategories.bulkPut([
    {
      id: 'cat_food',
      name: 'Food & Dining',
      type: 'EXPENSE',
      icon: 'Utensils',
      color: 'amber',
      order: 1,
      status: 'active',
      subcategories: [],
      createdAt: NOW,
      updatedAt: NOW,
    } as any,
  ]);

  await db.cashflowTransactions.bulkPut([
    {
      id: 'ctx_1',
      type: 'EXPENSE',
      categoryId: 'cat_food',
      categoryName: 'Food & Dining',
      amount: 6000,
      date: TODAY,
      paymentSourceType: 'bank',
      paymentSourceId: 'acc_hdfc_1',
      paymentSourceName: 'HDFC Savings',
      description: 'Group dinner',
      isSplit: true,
      splitDetails: {
        totalBill: 6000,
        userShare: 2000,
        participants: [
          {
            personName: 'Rahul',
            shareAmount: 4000,
            khatabookEntryId: 'kb_1',
          },
        ],
      },
      createdAt: NOW,
      updatedAt: NOW,
    } as any,
  ]);

  await db.snapshots.bulkPut([
    {
      id: 'snap_1',
      timestamp: NOW,
      date: TODAY,
      dateString: TODAY,
      netWorth: 372000,
      totalNetWorth: 372000,
      totalAssets: 397000,
      totalLiabilities: 25000,
      totalCash: 15000,
      totalBankBalance: 250000,
      totalFixedDeposits: 100000,
      totalWalletBalance: 3000,
      totalInvestments: 20000,
      totalReceivables: 4000,
      totalCreditCardDue: 25000,
      totalPayables: 0,
      totalOverdraftLiabilities: 0,
      totalIPOBlocked: 15000,
      label: 'Daily',
      snapshotType: 'daily',
      createdAt: NOW,
    },
  ]);

  await db.balanceHistory.bulkPut([
    {
      id: 'hist_1',
      entityType: 'bank',
      entityId: 'acc_hdfc_1',
      entityName: 'HDFC Savings',
      previousBalance: 256000,
      newBalance: 250000,
      changeAmount: -6000,
      timestamp: NOW,
      notes: 'Group dinner',
    },
  ]);

  await db.auditEvents.bulkPut([
    {
      id: 'audit_seed_1',
      type: 'TRANSACTION_RECORDED',
      entityType: 'bank',
      entityId: 'acc_hdfc_1',
      entityName: 'HDFC Savings',
      timestamp: NOW,
    } as any,
  ]);

  await db.settings.put({
    id: 'user_settings',
    currency: 'INR',
    theme: 'dark',
    numberingSystem: 'indian',
    biometricLock: true,
    biometricEnabled: true,
    biometricCredentialId: 'device_bio_cred_secret_123',
    passcodeEnabled: true,
    passcodeHash: 'device_hash_secret_abc',
    passcodeSalt: 'device_salt_secret_xyz',
    passcodeLength: 6,
    lockOnBackground: true,
    lockTimeoutSeconds: 30,
    passcodeHint: 'Birth year',
    dataVersion: 2,
    categoryBudgets: [
      {
        id: 'bud_food',
        categoryId: 'cat_food',
        categoryName: 'Food & Dining',
        monthlyLimit: 10000,
        alertThresholdPct: 80,
        isEnabled: true,
        createdAt: NOW,
        updatedAt: NOW,
      } as any,
    ],
    financialGoals: [
      {
        id: 'goal_emerg',
        name: 'Emergency Fund',
        targetAmount: 500000,
        currentAmount: 350000,
        targetDate: '2027-12-31',
        status: 'active',
        createdAt: NOW,
        updatedAt: NOW,
      } as any,
    ],
    recurringCommitments: [
      {
        id: 'rc_sip_1',
        title: 'Nifty 50 SIP',
        type: 'SIP',
        amount: 5000,
        frequency: 'monthly',
        nextDueDate: '2026-07-10',
        isActive: true,
        createdAt: NOW,
        updatedAt: NOW,
      } as any,
    ],
    skippedOccurrences: {
      rc_old_2026_05: { skippedAt: NOW, reason: 'Paid early' },
    },
  });
}

async function readCalculationSnapshot() {
  const [
    bankAccounts,
    fixedDeposits,
    cashHoldings,
    wallets,
    investments,
    creditCards,
    creditLimitGroups,
    khatabookEntries,
    ipoApplications,
    cashflowTransactions,
    settings,
  ] = await Promise.all([
    db.bankAccounts.toArray(),
    db.fixedDeposits.toArray(),
    db.cashHoldings.toArray(),
    db.wallets.toArray(),
    db.investmentHoldings.toArray(),
    db.creditCards.toArray(),
    db.creditLimitGroups.toArray(),
    db.khatabookEntries.toArray(),
    db.ipoApplications.toArray(),
    db.cashflowTransactions.toArray(),
    db.settings.get('user_settings'),
  ]);

  const input = {
    bankAccounts,
    fixedDeposits,
    cashHoldings,
    wallets,
    investments,
    creditCards,
    creditLimitGroups,
    khatabookEntries,
    ipoApplications,
  };

  const totalAssets = calculateTotalAssets(input);
  const totalLiabilities = calculateTotalLiabilities(input);
  const netWorth = calculateNetWorth(totalAssets, totalLiabilities);
  const walletPosition = calculateWalletPosition(wallets);
  const creditPosition = calculateCreditPositionSummary(creditCards, creditLimitGroups);
  const budgets = settings?.categoryBudgets || [];
  const budgetVsActual = calculateBudgetVsActual({
    budgets: budgets as any,
    cashflowTransactions,
    startDate: '2026-06-01',
    endDate: '2026-06-30',
    periodLabel: 'June 2026',
  });

  return {
    totalAssets,
    totalLiabilities,
    netWorth,
    walletPosition,
    creditPosition,
    budgetVsActual,
  };
}

describe('Task 20.2 — Backup, Restore, Import & Data Safety', () => {
  beforeEach(async () => {
    await clearDb();
  });

  it('A & F: full 20-store backup round-trip preserves all records, settings-based plans, and authoritative accounting metrics', async () => {
    await seedFull20StoreVault();
    const beforeMetrics = await readCalculationSnapshot();

    const { backup, checksumAlgorithm, summary } = await createHardenedBackup();
    assert.equal(summary.isValid, true);
    assert.equal(checksumAlgorithm, 'sha256');
    assert.equal(summary.storeCounts.settings, 1);
    assert.equal(Object.keys(summary.storeCounts).length, 20);

    // Every single device-local security key must be excluded from exported backup
    for (const key of DEVICE_LOCAL_SECURITY_SETTING_KEYS) {
      assert.equal(
        Object.prototype.hasOwnProperty.call(backup.data?.settings || {}, key),
        false,
        `Exported backup must exclude security key: ${key}`
      );
      assert.equal(
        Object.prototype.hasOwnProperty.call(backup.settings || {}, key),
        false,
        `Top-level backup settings must exclude security key: ${key}`
      );
    }

    // Wipe DB and restore into a fresh empty state
    await clearDb();
    const restoreResult = await executeAtomicRestore(backup);
    assert.equal(restoreResult.success, true);
    assert.equal(restoreResult.netWorthReconciled, true);
    assert.equal(restoreResult.preCommitNetWorth, restoreResult.postCommitNetWorth);

    // Verify all 20 stores restored accurately
    const countsAfter = {
      banks: await db.banks.count(),
      bankAccounts: await db.bankAccounts.count(),
      fixedDeposits: await db.fixedDeposits.count(),
      cashHoldings: await db.cashHoldings.count(),
      wallets: await db.wallets.count(),
      walletTransactions: await db.walletTransactions.count(),
      creditCards: await db.creditCards.count(),
      creditLimitGroups: await db.creditLimitGroups.count(),
      creditCardPayments: await db.creditCardPayments.count(),
      investmentHoldings: await db.investmentHoldings.count(),
      ipoApplications: await db.ipoApplications.count(),
      khatabookEntries: await db.khatabookEntries.count(),
      sips: await db.sips.count(),
      transfers: await db.transfers.count(),
      snapshots: await db.snapshots.count(),
      balanceHistory: await db.balanceHistory.count(),
      auditEvents: await db.auditEvents.count(),
      settings: await db.settings.count(),
      transactionCategories: await db.transactionCategories.count(),
      cashflowTransactions: await db.cashflowTransactions.count(),
    };
    assert.equal(countsAfter.banks, 1);
    assert.equal(countsAfter.bankAccounts, 1);
    assert.equal(countsAfter.fixedDeposits, 1);
    assert.equal(countsAfter.cashHoldings, 1);
    assert.equal(countsAfter.wallets, 1);
    assert.equal(countsAfter.walletTransactions, 1);
    assert.equal(countsAfter.creditCards, 1);
    assert.equal(countsAfter.creditLimitGroups, 1);
    assert.equal(countsAfter.creditCardPayments, 1);
    assert.equal(countsAfter.investmentHoldings, 1);
    assert.equal(countsAfter.ipoApplications, 1);
    assert.equal(countsAfter.khatabookEntries, 1);
    assert.equal(countsAfter.sips, 1);
    assert.equal(countsAfter.transfers, 1);
    assert.equal(countsAfter.snapshots, 1);
    assert.equal(countsAfter.balanceHistory, 1);
    assert.ok(countsAfter.auditEvents >= 2);
    assert.equal(countsAfter.settings, 1);
    assert.equal(countsAfter.transactionCategories, 1);
    assert.equal(countsAfter.cashflowTransactions, 1);

    const restoredSettings = await db.settings.get('user_settings');
    assert.equal(restoredSettings?.categoryBudgets?.length, 1);
    assert.equal(restoredSettings?.financialGoals?.length, 1);
    assert.equal(restoredSettings?.recurringCommitments?.length, 1);
    assert.ok(restoredSettings?.skippedOccurrences?.rc_old_2026_05);

    // Authoritative accounting reconciliation
    const afterMetrics = await readCalculationSnapshot();
    assert.equal(afterMetrics.totalAssets, beforeMetrics.totalAssets);
    assert.equal(afterMetrics.totalLiabilities, beforeMetrics.totalLiabilities);
    assert.equal(afterMetrics.netWorth, beforeMetrics.netWorth);
    assert.deepEqual(afterMetrics.walletPosition, beforeMetrics.walletPosition);
    assert.deepEqual(afterMetrics.creditPosition, beforeMetrics.creditPosition);
    assert.deepEqual(afterMetrics.budgetVsActual, beforeMetrics.budgetVsActual);
  });

  it('B: preserves destination passcode/biometrics on restore & blocks credential injection from untrusted backups', async () => {
    await seedFull20StoreVault();
    const { backup: cleanBackup } = await createHardenedBackup();

    // Case 1: Restore onto a device with passcode + biometrics -> existing credentials preserved verbatim
    const res1 = await executeAtomicRestore(cleanBackup);
    assert.equal(res1.success, true);
    const settingsAfter1 = await db.settings.get('user_settings');
    assert.equal(settingsAfter1?.passcodeEnabled, true);
    assert.equal(settingsAfter1?.passcodeHash, 'device_hash_secret_abc');
    assert.equal(settingsAfter1?.passcodeSalt, 'device_salt_secret_xyz');
    assert.equal(settingsAfter1?.passcodeLength, 6);
    assert.equal(settingsAfter1?.lockOnBackground, true);
    assert.equal(settingsAfter1?.lockTimeoutSeconds, 30);
    assert.equal(settingsAfter1?.biometricEnabled, true);
    assert.equal(settingsAfter1?.biometricCredentialId, 'device_bio_cred_secret_123');
    assert.equal(settingsAfter1?.passcodeHint, 'Birth year');

    // Case 2: Clean device (no credentials) restores a backup trying to inject attacker credentials
    await clearDb();
    await db.settings.put({
      id: 'user_settings',
      currency: 'INR',
      theme: 'dark',
      numberingSystem: 'indian',
      biometricLock: false,
      dataVersion: 2,
    });

    const poisonedData = JSON.parse(JSON.stringify(cleanBackup.data));
    poisonedData.settings = {
      ...poisonedData.settings,
      passcodeEnabled: true,
      passcodeHash: 'evil_hash',
      passcodeSalt: 'evil_salt',
      biometricEnabled: true,
      biometricCredentialId: 'evil_bio_id',
      passcodeHint: 'pwned',
    };
    const { checksum: poisonedChecksum } = await calculateBackupChecksumWithAlgorithm(
      JSON.stringify(poisonedData)
    );
    const poisonedBackup = {
      ...cleanBackup,
      checksum: poisonedChecksum,
      metadata: { ...cleanBackup.metadata!, checksum: poisonedChecksum, checksumAlgorithm: 'sha256' as const },
      data: poisonedData,
      ...poisonedData,
    };

    const validation = await validateBackupPayload(poisonedBackup);
    assert.equal(validation.isValid, true);
    assert.equal(validation.hasSecurityFieldsInFile, true);

    const res2 = await executeAtomicRestore(poisonedBackup);
    assert.equal(res2.success, true);
    const settingsAfter2 = await db.settings.get('user_settings');
    assert.equal(settingsAfter2?.passcodeEnabled, undefined);
    assert.equal(settingsAfter2?.passcodeHash, undefined);
    assert.equal(settingsAfter2?.passcodeSalt, undefined);
    assert.equal(settingsAfter2?.biometricCredentialId, undefined);
    assert.equal(settingsAfter2?.passcodeHint, undefined);

    // Case 3: Merge import of poisoned legacy backup preserves existing device credentials
    await db.settings.put({
      id: 'user_settings',
      currency: 'INR',
      theme: 'dark',
      numberingSystem: 'indian',
      biometricLock: false,
      passcodeEnabled: true,
      passcodeHash: 'victim_hash',
      passcodeSalt: 'victim_salt',
      dataVersion: 2,
    });
    const parsedPoisoned = await parseAndValidateImportFile(
      JSON.stringify(poisonedBackup),
      'poisoned.json',
      1000
    );
    assert.equal(parsedPoisoned.isValid, true);
    const mergeRes = await executeImport(parsedPoisoned, 'merge');
    assert.equal(mergeRes.success, true);
    const settingsAfter3 = await db.settings.get('user_settings');
    assert.equal(settingsAfter3?.passcodeHash, 'victim_hash');
    assert.equal(settingsAfter3?.passcodeSalt, 'victim_salt');
    assert.equal(settingsAfter3?.passcodeEnabled, true);
  });

  it('C: validation rejects checksum tampering, top-level override attacks, prototype pollution, forward-incompatible DBs, bad dates/enums/FKs, partial replace, and CSV formula injection', async () => {
    await seedFull20StoreVault();
    const { backup } = await createHardenedBackup();

    // 1. Valid backup passes
    const ok = await validateBackupPayload(backup);
    assert.equal(ok.isValid, true);
    assert.equal(ok.checksumValid, true);
    assert.equal(ok.checksumAlgorithm, 'sha256');

    // 2. Legacy backup (no backupVersion, no checksum) passes with explicit unverified warning
    const legacyBackup = {
      version: 1,
      dataVersion: 1,
      exportedAt: NOW,
      bankAccounts: backup.bankAccounts,
      fixedDeposits: [],
      cashHoldings: [],
      wallets: [],
      creditCards: [],
      creditLimitGroups: [],
      investmentHoldings: [],
      ipoApplications: [],
      khatabookEntries: [],
      snapshots: [],
      balanceHistory: [],
      auditEvents: [],
      settings: { id: 'user_settings', currency: 'INR', theme: 'dark', numberingSystem: 'indian', biometricLock: false, dataVersion: 1 },
    };
    const legacyRes = await validateBackupPayload(legacyBackup);
    assert.equal(legacyRes.isValid, true);
    assert.equal(legacyRes.checksumValid, undefined);
    assert.equal(legacyRes.checksumAlgorithm, 'none');
    assert.ok(legacyRes.warnings.some((w) => w.toLowerCase().includes('unverified integrity')));

    // 3. Corrupted checksum is FATAL (blocks restore)
    const tampered = JSON.parse(JSON.stringify(backup));
    tampered.data.bankAccounts[0].balance = 999999999;
    const tamperedRes = await validateBackupPayload(tampered);
    assert.equal(tamperedRes.isValid, false);
    assert.equal(tamperedRes.checksumValid, false);
    await assert.rejects(() => executeAtomicRestore(tampered));

    // Also blocked through importService (even for merge!)
    const parsedTampered = await parseAndValidateImportFile(
      JSON.stringify(tampered),
      'tampered.json',
      1000
    );
    assert.equal(parsedTampered.isValid, false);
    const importTampered = await executeImport(parsedTampered, 'merge');
    assert.equal(importTampered.success, false);

    // 4. Top-level override tampering attack: nested `.data` wins (no checksum bypass!)
    const topOverride = JSON.parse(JSON.stringify(backup));
    topOverride.bankAccounts[0].balance = 123456789;
    const extracted = extractBackupStores(topOverride);
    assert.equal(extracted.bankAccounts[0].balance, 250000);

    // 5. Malformed JSON rejected
    const badJson = await parseAndValidateImportFile('{ not valid json', 'bad.json', 20);
    assert.equal(badJson.isValid, false);

    // 6. Future DB version rejected
    const futureBackup = JSON.parse(JSON.stringify(backup));
    futureBackup.databaseVersion = 99;
    const futureRes = await validateBackupPayload(futureBackup);
    assert.equal(futureRes.isValid, false);
    assert.equal(futureRes.isForwardIncompatible, true);

    // 7. Non-finite number (Infinity) rejected
    const infBackup = JSON.parse(JSON.stringify(backup));
    infBackup.data.bankAccounts[0].balance = Number.POSITIVE_INFINITY;
    const infRes = await validateBackupPayload(infBackup);
    assert.equal(infRes.isValid, false);

    // 8. Duplicate ID in previously unvalidated store (walletTransactions) rejected
    const dupBackup = JSON.parse(JSON.stringify(backup));
    dupBackup.data.walletTransactions.push({ ...dupBackup.data.walletTransactions[0] });
    const dupRes = await validateBackupPayload(dupBackup);
    assert.equal(dupRes.isValid, false);
    assert.ok(dupRes.errors.some((e) => e.includes('Duplicate ID')));

    // 9. Invalid date rejected
    const badDateBackup = JSON.parse(JSON.stringify(backup));
    badDateBackup.data.cashflowTransactions[0].date = 'not-a-date';
    const badDateRes = await validateBackupPayload(badDateBackup);
    assert.equal(badDateRes.isValid, false);
    assert.ok(badDateRes.errors.some((e) => e.toLowerCase().includes('invalid date')));

    // 10. Unsupported CashflowTransactionType rejected
    const badEnumBackup = JSON.parse(JSON.stringify(backup));
    badEnumBackup.data.cashflowTransactions[0].type = 'CRYPTO_AIRDROP';
    const badEnumRes = await validateBackupPayload(badEnumBackup);
    assert.equal(badEnumRes.isValid, false);
    assert.ok(badEnumRes.errors.some((e) => e.includes('unsupported transaction type')));

    // 11. Broken required FK rejected
    const badFkBackup = JSON.parse(JSON.stringify(backup));
    badFkBackup.data.cashflowTransactions[0].paymentSourceId = 'nonexistent_bank';
    const badFkRes = await validateBackupPayload(badFkBackup);
    assert.equal(badFkRes.isValid, false);

    // 12. Partial modern backup missing required stores blocked for full replace
    const partialModern = {
      backupVersion: '2.1',
      databaseVersion: 11,
      bankAccounts: backup.bankAccounts,
    };
    const partialRes = await validateBackupPayload(partialModern, { requireCompleteBackup: true });
    assert.equal(partialRes.isValid, false);
    assert.equal(partialRes.isPartialBackup, true);

    // 13. CSV import blocked from full replace
    const csvContent = 'Account Name,Bank Name,Balance\nTest Account,HDFC Bank,5000';
    const parsedCsv = await parseAndValidateImportFile(csvContent, 'accounts.csv', csvContent.length);
    assert.equal(parsedCsv.isValid, true);
    assert.equal(parsedCsv.canFullReplace, false);
    const csvReplaceRes = await executeImport(parsedCsv, 'replace');
    assert.equal(csvReplaceRes.success, false);

    // 14. Prototype pollution rejected
    const protoPayload = '{"__proto__":{"polluted":true},"backupVersion":"2.1","bankAccounts":[]}';
    const protoParsed = await parseAndValidateImportFile(protoPayload, 'proto.json', protoPayload.length);
    assert.equal(protoParsed.isValid, false);
    assert.ok(protoParsed.validationErrors.some((e) => e.toLowerCase().includes('prohibited')));
    assert.equal(({} as any).polluted, undefined);

    // 15. Oversized file rejected safely
    const hugeRes = await parseAndValidateImportFile('{}', 'huge.json', MAX_BACKUP_FILE_SIZE_BYTES + 10);
    assert.equal(hugeRes.isValid, false);

    // 16. CSV formula injection neutralized on strings, numeric values untouched
    assert.equal(escapeCsvField('=cmd|\'/C calc\'!A0'), `"'=cmd|'/C calc'!A0"`);
    assert.equal(escapeCsvField('+SUM(A1:A2)'), `"'+SUM(A1:A2)"`);
    assert.equal(escapeCsvField('-2+3'), `"'-2+3"`);
    assert.equal(escapeCsvField('@SUM(1,2)'), `"'@SUM(1,2)"`);
    assert.equal(escapeCsvField(-500.25), '-500.25');
    assert.equal(escapeCsvField(12500), '12500');
  });

  it('D: injected transaction failure rolls back atomically with zero data loss and no false BACKUP_RESTORED audit event', async () => {
    await seedFull20StoreVault();
    const { backup: restoreSource } = await createHardenedBackup();

    // Modify live DB so we can prove rollback preserved the LIVE DB state, not the restore source
    await db.bankAccounts.update('acc_hdfc_1', { balance: 777777 });
    await db.settings.update('user_settings', { passcodeHash: 'live_hash_keep_me' });
    const auditCountBefore = await db.auditEvents.count();

    const originalBulkPut = db.cashflowTransactions.bulkPut.bind(db.cashflowTransactions);
    (db.cashflowTransactions as any).bulkPut = async () => {
      throw new Error('Injected storage write failure');
    };

    try {
      await assert.rejects(() => executeAtomicRestore(restoreSource));
    } finally {
      (db.cashflowTransactions as any).bulkPut = originalBulkPut;
    }

    // Live DB must be completely intact
    const liveAcc = await db.bankAccounts.get('acc_hdfc_1');
    assert.equal(liveAcc?.balance, 777777);
    const liveSettings = await db.settings.get('user_settings');
    assert.equal(liveSettings?.passcodeHash, 'live_hash_keep_me');
    const auditCountAfter = await db.auditEvents.count();
    assert.equal(auditCountAfter, auditCountBefore);
    const restoredAudits = await db.auditEvents.where('type').equals('BACKUP_RESTORED').toArray();
    assert.equal(restoredAudits.length, 0);
  });

  it('D2: concurrent restore attempts are rejected by the mutex lock', async () => {
    await seedFull20StoreVault();
    const { backup } = await createHardenedBackup();

    const [first, second] = await Promise.allSettled([
      executeAtomicRestore(backup),
      executeAtomicRestore(backup),
    ]);

    const successes = [first, second].filter((r) => r.status === 'fulfilled');
    const rejections = [first, second].filter((r) => r.status === 'rejected');
    assert.equal(successes.length, 1);
    assert.equal(rejections.length, 1);
  });

  it('E: repeated merge and add_only imports create zero duplicate records and preserve unrelated data', async () => {
    await seedFull20StoreVault();
    const { backup } = await createHardenedBackup();

    // Add an unrelated local record that is NOT in the backup
    await db.bankAccounts.put({
      id: 'acc_unrelated_local',
      bankId: 'bank_hdfc',
      bankName: 'HDFC Bank',
      name: 'Local Only Account',
      displayName: 'Local Only Account',
      institutionName: 'HDFC Bank',
      category: 'bank',
      accountType: 'savings',
      accountNumberMasked: '•••• 4321',
      last4: '4321',
      balance: 99000,
      openingBalance: 99000,
      openingDate: TODAY,
      currency: 'INR',
      status: 'active',
      createdAt: NOW,
      updatedAt: NOW,
      lastUpdated: NOW,
    });

    const jsonStr = JSON.stringify(backup);
    const parsed1 = await parseAndValidateImportFile(jsonStr, 'backup.json', jsonStr.length);
    const res1 = await executeImport(parsed1, 'merge');
    assert.equal(res1.success, true);

    const parsed2 = await parseAndValidateImportFile(jsonStr, 'backup.json', jsonStr.length);
    const res2 = await executeImport(parsed2, 'add_only');
    assert.equal(res2.success, true);

    assert.equal(await db.bankAccounts.count(), 2); // original + unrelated local
    assert.ok(await db.bankAccounts.get('acc_unrelated_local'));
    assert.equal(await db.cashflowTransactions.count(), 1);
    assert.equal(await db.walletTransactions.count(), 1);
    assert.equal(await db.creditCardPayments.count(), 1);
    assert.equal(await db.khatabookEntries.count(), 1);
    assert.equal(await db.sips.count(), 1);
    assert.equal(await db.transfers.count(), 1);
    assert.equal(await db.balanceHistory.count(), 1);
  });
});
