/**
 * Task 21.1 Permanent Regression Tests — Release Safety
 * Covers:
 * - Cross-tab Web Lock coordination (simulated LockManager) & in-process serialization
 * - PDF calculation parity with authoritative calculations.ts (incl. overdrafts, excluded wallets, IPO ASBA, archived exclusion)
 * - Privacy Mode widget snapshot masking & tooltip redaction
 * - Demo vault detection via authoritative auditEvents
 * - Missing historical value formatting vs legitimate zero
 * - Full IPO ASBA lifecycle (applied -> partial allotment -> no duplicate holding -> refund/cancel)
 * - Passcode hash migration failure never locks out existing legacy users
 */

import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../src/services/db';
import { repository } from '../src/services/repository';
import {
  calculateTotalAssets,
  calculateTotalLiabilities,
  calculateNetWorth,
  generatePortfolioSummary,
  calculateCreditPositionSummary,
  calculateBankPosition,
} from '../src/services/calculations';
import { computePdfFinancialTotals, formatPdfCurrency } from '../src/utils/pdfExporter';
import {
  formatOptionalRupee,
  setGlobalDisplayPreferences,
  PRIVACY_MASK,
} from '../src/utils/formatters';
import {
  generateLiveWidgetSnapshot,
  inferIsDemoVault,
  maskWidgetSnapshot,
} from '../src/services/widgetDataService';
import {
  VAULT_MUTATION_LOCK_NAME,
  runWithVaultMutationLock,
  runWithVaultWriteLock,
  getVaultMutationLockCapabilities,
} from '../src/utils/appSafety';
import {
  generateSalt,
  hashPasscode,
  verifyPasscode,
  needsPasscodeHashUpgrade,
} from '../src/utils/security';
import { DEFAULT_USER_SETTINGS } from '../src/data/demoData';
import type { ExportedBackupData, AuditEvent } from '../src/types';

async function resetDb() {
  await db.delete();
  await db.open();
}

test('Shared vault lock coordinates exclusive restore vs queued writes (simulated Web Locks)', async () => {
  const originalNavigator = globalThis.navigator;
  const events: string[] = [];
  let lockHeld = false;
  const waiters: Array<() => void> = [];

  const mockLocks = {
    request: async <R>(
      name: string,
      options: { mode: 'exclusive'; ifAvailable?: boolean },
      cb: (lock: unknown) => Promise<R>
    ): Promise<R> => {
      assert.equal(name, VAULT_MUTATION_LOCK_NAME);
      if (lockHeld) {
        if (options.ifAvailable) {
          return await cb(null);
        }
        await new Promise<void>((resolve) => waiters.push(resolve));
      }
      lockHeld = true;
      try {
        return await cb({ name, mode: options.mode });
      } finally {
        lockHeld = false;
        const next = waiters.shift();
        if (next) next();
      }
    },
  };

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { locks: mockLocks },
  });

  try {
    const caps = getVaultMutationLockCapabilities();
    assert.equal(caps.crossTabWebLocks, true);
    assert.equal(caps.coordinationMode, 'web-locks-and-in-process');

    // Two concurrent writes serialize strictly via the shared lock
    const p1 = runWithVaultWriteLock('write-1', async () => {
      events.push('w1-start');
      await new Promise((r) => setTimeout(r, 25));
      events.push('w1-end');
    });
    const p2 = runWithVaultWriteLock('write-2', async () => {
      events.push('w2-start');
      events.push('w2-end');
    });
    await Promise.all([p1, p2]);
    assert.deepEqual(events, ['w1-start', 'w1-end', 'w2-start', 'w2-end']);

    // Exclusive restore blocks ordinary repository writes while active
    await runWithVaultMutationLock('simulated-restore', async () => {
      await assert.rejects(
        () => repository.updateSettings({ currency: 'INR' }),
        /backup restore or import is currently in progress/i
      );
    });
  } finally {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: originalNavigator,
    });
  }
});

test('PDF financial totals match authoritative calculations.ts exactly', () => {
  const now = '2026-12-25T00:00:00.000Z';
  const fixture: ExportedBackupData = {
    version: 2.1,
    dataVersion: 11,
    exportedAt: now,
    appVersion: '1.0.0',
    creditLimitGroups: [],
    snapshots: [],
    balanceHistory: [],
    auditEvents: [],
    settings: DEFAULT_USER_SETTINGS,
    bankAccounts: [
      {
        id: 'b1',
        name: 'Primary Savings',
        bankName: 'HDFC',
        accountType: 'savings',
        category: 'bank',
        currency: 'INR',
        balance: 50000.75,
        status: 'active',
        lastUpdated: now,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'b2',
        name: 'Overdraft Account',
        bankName: 'ICICI',
        accountType: 'current',
        category: 'bank',
        currency: 'INR',
        balance: -4250.25,
        status: 'active',
        lastUpdated: now,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'b3',
        name: 'Closed Account',
        bankName: 'SBI',
        accountType: 'savings',
        category: 'bank',
        currency: 'INR',
        balance: 999999,
        status: 'closed',
        lastUpdated: now,
        createdAt: now,
        updatedAt: now,
      },
    ],
    fixedDeposits: [
      {
        id: 'fd1',
        name: 'FD 1',
        bankName: 'SBI',
        category: 'fd',
        currency: 'INR',
        principal: 100000,
        estimatedCurrentValue: 104500.5,
        maturityAmount: 115000,
        balance: 104500.5,
        interestRate: 7.1,
        startDate: '2025-01-01',
        maturityDate: '2027-01-01',
        status: 'active',
        lastUpdated: now,
        createdAt: now,
        updatedAt: now,
      },
    ],
    cashHoldings: [
      {
        id: 'c1',
        name: 'Home Cash',
        category: 'cash',
        currency: 'INR',
        location: 'Safe',
        balance: 15000,
        denominations: [],
        lastUpdated: now,
        status: 'active',
        createdAt: now,
        updatedAt: now,
      },
    ],
    wallets: [
      {
        id: 'w1',
        name: 'Paytm Wallet',
        category: 'wallet',
        provider: 'Paytm',
        providerName: 'Paytm',
        walletType: 'PREPAID',
        currency: 'INR',
        balance: 2500.5,
        includeInNetWorth: true,
        status: 'active',
        lastUpdated: now,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'w2',
        name: 'Excluded Voucher',
        category: 'wallet',
        provider: 'Amazon',
        providerName: 'Amazon',
        walletType: 'GIFT_VOUCHER',
        currency: 'INR',
        balance: 8000,
        includeInNetWorth: false,
        status: 'active',
        lastUpdated: now,
        createdAt: now,
        updatedAt: now,
      },
    ],
    creditCards: [
      {
        id: 'cc1',
        name: 'Regalia',
        cardName: 'Regalia',
        issuer: 'HDFC',
        owner: 'Self',
        lastFourDigits: '1234',
        creditLimit: 200000,
        outstanding: 25000.25,
        status: 'active',
        createdAt: now,
        updatedAt: now,
      },
    ],
    investmentHoldings: [
      {
        id: 'inv1',
        name: 'TCS',
        type: 'stock',
        assetType: 'STOCK',
        broker: 'Zerodha',
        quantity: 10,
        averageBuyPrice: 3500,
        currentPrice: 4000,
        investedAmount: 35000,
        currentValue: 40000,
        unrealizedProfitLoss: 5000,
        unrealizedProfitLossPercentage: 14.29,
        includeInNetWorth: true,
        status: 'active',
        createdAt: now,
        updatedAt: now,
      },
    ],
    ipoApplications: [
      {
        id: 'ipo1',
        name: 'ABC IPO',
        companyName: 'ABC Ltd',
        symbol: 'ABC',
        lotsApplied: 1,
        sharesPerLot: 15,
        bidPrice: 1000,
        blockedAmount: 15000,
        applicationDate: '2026-12-20',
        allotmentDate: '2026-12-24',
        bankUsed: 'HDFC',
        ipoStatus: 'applied',
        status: 'active',
        createdAt: now,
        updatedAt: now,
      },
    ],
    khatabookEntries: [
      {
        id: 'k1',
        name: 'Rohan Receivable',
        personName: 'Rohan',
        type: 'RECEIVABLE',
        amount: 6000,
        originalAmount: 6000,
        paidAmount: 0,
        remainingAmount: 6000,
        date: '2026-12-01',
        status: 'active',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'k2',
        name: 'Meera Payable',
        personName: 'Meera',
        type: 'PAYABLE',
        amount: 2000,
        originalAmount: 2000,
        paidAmount: 0,
        remainingAmount: 2000,
        date: '2026-12-01',
        status: 'active',
        createdAt: now,
        updatedAt: now,
      },
    ],
  };

  const calcInput = {
    bankAccounts: fixture.bankAccounts!.filter((b) => b.status === 'active'),
    fixedDeposits: fixture.fixedDeposits!,
    cashHoldings: fixture.cashHoldings!,
    wallets: fixture.wallets!,
    investments: fixture.investmentHoldings!,
    creditCards: fixture.creditCards!,
    creditLimitGroups: [],
    khatabookEntries: fixture.khatabookEntries!,
    ipoApplications: fixture.ipoApplications!,
  };

  const authAssets = calculateTotalAssets(calcInput);
  const authLiabs = calculateTotalLiabilities(calcInput);
  const authNetWorth = calculateNetWorth(authAssets, authLiabs);

  const pdfTotals = computePdfFinancialTotals(fixture);
  assert.equal(pdfTotals.totalAssets, authAssets);
  assert.equal(pdfTotals.totalLiabilities, authLiabs);
  assert.equal(pdfTotals.netWorth, authNetWorth);
  assert.equal(pdfTotals.totalIPOBlocked, 15000);
  assert.equal(pdfTotals.totalOverdraftLiab, 4250.25);
  assert.equal(pdfTotals.totalWalletBal, 2500.5);

  // Missing vs legitimate zero formatting
  assert.equal(formatPdfCurrency(null), 'Not available');
  assert.equal(formatPdfCurrency(undefined), 'Not available');
  assert.equal(formatPdfCurrency(Number.NaN), 'Not available');
  assert.equal(formatPdfCurrency(0), 'INR 0.00');
  assert.equal(formatPdfCurrency(12345.67, 'INR', false, true), `INR ${PRIVACY_MASK}`);
});

test('Missing historical values are distinct from legitimate zero amounts', () => {
  setGlobalDisplayPreferences({ privacyMode: false, numberDisplayMode: 'exact', decimals: 0 });
  assert.equal(formatOptionalRupee(null), 'Not available');
  assert.equal(formatOptionalRupee(undefined, 'No historical data'), 'No historical data');
  assert.equal(formatOptionalRupee(Number.NaN), 'Not available');
  assert.equal(formatOptionalRupee(Number.POSITIVE_INFINITY), 'Not available');
  assert.equal(formatOptionalRupee(0), '₹0');
  assert.equal(formatOptionalRupee(1250), '₹1,250');
});

test('Privacy Mode masks live widget snapshots and tooltip descriptions', () => {
  setGlobalDisplayPreferences({ privacyMode: true, numberDisplayMode: 'exact', decimals: 0 });
  try {
    const emptyInput = {
      bankAccounts: [],
      fixedDeposits: [],
      cashHoldings: [],
      wallets: [],
      investments: [],
      creditCards: [],
      creditLimitGroups: [],
      khatabookEntries: [],
      ipoApplications: [],
    };
    const snap = generateLiveWidgetSnapshot({
      netWorth: 500000,
      totalAssets: 600000,
      totalLiabilities: 100000,
      bankAccounts: [],
      creditCards: [],
      sips: [],
      portfolioSummary: generatePortfolioSummary(emptyInput),
      creditPosition: calculateCreditPositionSummary([], []),
      bankPosition: calculateBankPosition([], []),
      isDemoData: true,
    });

    assert.equal(snap.isPrivacyMasked, true);
    assert.equal(snap.isDemoData, true);
    assert.equal(snap.formattedNetWorth, `₹${PRIVACY_MASK}`);
    assert.equal(snap.formattedBankBalance, `₹${PRIVACY_MASK}`);
    assert.equal(snap.formattedCreditOutstanding, `₹${PRIVACY_MASK}`);
    assert.equal(snap.netWorth, 0);
    assert.doesNotMatch(snap.paymentSafety.description, /₹\d/);

    const maskedAgain = maskWidgetSnapshot(snap);
    assert.equal(maskedAgain.isPrivacyMasked, true);
  } finally {
    setGlobalDisplayPreferences({ privacyMode: false });
  }
});

test('inferIsDemoVault derives demo state from authoritative auditEvents', () => {
  const seedOnly: AuditEvent[] = [
    {
      id: 'a1',
      type: 'DATA_RESET',
      entityType: 'system',
      entityId: 'vault',
      entityName: 'Initial Seed Data',
      timestamp: '2026-12-01T00:00:00.000Z',
      metadata: { source: 'first_launch_seed' },
    },
  ];
  assert.equal(inferIsDemoVault(seedOnly), true);

  const afterUserEdit: AuditEvent[] = [
    ...seedOnly,
    {
      id: 'a2',
      type: 'ACCOUNT_CREATED',
      entityType: 'bank',
      entityId: 'b1',
      entityName: 'Real Bank',
      timestamp: '2026-12-02T00:00:00.000Z',
    },
  ];
  assert.equal(inferIsDemoVault(afterUserEdit), false);

  const emptyVaultReset: AuditEvent[] = [
    {
      id: 'a3',
      type: 'DATA_RESET',
      entityType: 'system',
      entityId: 'vault',
      entityName: 'Vault Cleared (Empty Start)',
      timestamp: '2026-12-03T00:00:00.000Z',
      metadata: { action: 'start_fresh_empty_vault' },
    },
  ];
  assert.equal(inferIsDemoVault(emptyVaultReset), false);
});

test('IPO ASBA full lifecycle preserves Net Worth and prevents duplicate holdings', async () => {
  await resetDb();
  const bank = await repository.createBankAccount({
    name: 'HDFC Savings',
    bankName: 'HDFC',
    accountType: 'savings',
    category: 'bank',
    currency: 'INR',
    balance: 100000,
    status: 'active',
  });

  // 1. Apply for 2 lots x 15 shares @ ₹1,000 = ₹30,000 blocked
  const ipo = await repository.createIPOApplication({
    name: 'Nova Tech IPO',
    companyName: 'Nova Tech',
    symbol: 'NOVATECH',
    lotsApplied: 2,
    sharesPerLot: 15,
    bidPrice: 1000,
    blockedAmount: 30000,
    applicationDate: '2026-12-20',
    allotmentDate: '2026-12-25',
    bankAccountId: bank.id,
    bankUsed: bank.name,
    ipoStatus: 'applied',
    status: 'active',
  });
  assert.equal(ipo.blockedAmount, 30000);
  assert.equal(ipo.isDeductedFromBank, true);

  let bankNow = await db.bankAccounts.get(bank.id);
  assert.equal(bankNow?.balance, 70000);

  // Net worth invariant while pending allotment (70k avail + 30k blocked = 100k)
  let assets = calculateTotalAssets({
    bankAccounts: [bankNow!],
    fixedDeposits: [],
    cashHoldings: [],
    wallets: [],
    investments: [],
    creditCards: [],
    khatabookEntries: [],
    ipoApplications: [ipo],
  });
  assert.equal(assets, 100000);

  // 2. Partial allotment (1 of 2 lots = 15 shares @ ₹1,000 = ₹15,000 allotted, ₹15,000 refunded)
  const allotted = await repository.updateIPOApplication(ipo.id, {
    ipoStatus: 'allotted',
    allottedLots: 1,
    allottedPrice: 1000,
  });
  assert.equal(allotted.blockedAmount, 0);
  assert.equal(allotted.refundAmount, 15000);
  assert.ok(allotted.convertedHoldingId);

  // Second update to allotted must NOT create duplicate holding
  await repository.updateIPOApplication(ipo.id, { ipoStatus: 'allotted' });
  const holdings = await db.investmentHoldings.toArray();
  assert.equal(holdings.length, 1);
  assert.equal(holdings[0].quantity, 15);

  bankNow = await db.bankAccounts.get(bank.id);
  assert.equal(bankNow?.balance, 85000);

  assets = calculateTotalAssets({
    bankAccounts: [bankNow!],
    fixedDeposits: [],
    cashHoldings: [],
    wallets: [],
    investments: holdings,
    creditCards: [],
    khatabookEntries: [],
    ipoApplications: [allotted],
  });
  assert.equal(assets, 100000);

  // 3. Cancellation / no-allotment lifecycle unblocks full funds
  const ipo2 = await repository.createIPOApplication({
    name: 'Beta IPO',
    companyName: 'Beta Ltd',
    symbol: 'BETA',
    lotsApplied: 1,
    sharesPerLot: 10,
    bidPrice: 1500,
    blockedAmount: 15000,
    applicationDate: '2026-12-21',
    allotmentDate: '2026-12-26',
    bankAccountId: bank.id,
    bankUsed: bank.name,
    ipoStatus: 'applied',
    status: 'active',
  });
  assert.equal((await db.bankAccounts.get(bank.id))?.balance, 70000);

  const cancelled = await repository.updateIPOApplication(ipo2.id, { ipoStatus: 'cancelled' });
  assert.equal(cancelled.blockedAmount, 0);
  assert.equal((await db.bankAccounts.get(bank.id))?.balance, 85000);
});

test('Legacy passcode hash remains valid and PBKDF2 upgrade produces verifiable credential', async () => {
  const salt = generateSalt(16);
  const pin = '482916';
  const encoder = new TextEncoder();
  const legacyBuf = await globalThis.crypto.subtle.digest(
    'SHA-256',
    encoder.encode(`${pin}::afinity_salt::${salt}`)
  );
  const legacyHash = Array.from(new Uint8Array(legacyBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  assert.equal(needsPasscodeHashUpgrade(legacyHash), true);
  assert.equal(await verifyPasscode(pin, salt, legacyHash), true);
  assert.equal(await verifyPasscode('000000', salt, legacyHash), false);

  const upgraded = await hashPasscode(pin, salt);
  assert.equal(needsPasscodeHashUpgrade(upgraded), false);
  assert.equal(await verifyPasscode(pin, salt, upgraded), true);
});
