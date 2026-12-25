/**
 * Afinity Task 21 — Financial Accounting, Lifecycle & Market Safety Audit Suite
 * Runs strictly against an isolated in-memory fake-indexeddb.
 */

import 'fake-indexeddb/auto';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { db } from '../src/services/db';
import { repository } from '../src/services/repository';
import {
  calculateTotalAssets,
  calculateTotalLiabilities,
  calculateNetWorth,
  calculateLiquidAssets,
  calculateTotalIPOBlockedFunds,
  calculateKhatabookSummary,
} from '../src/services/calculations';
import { runDataIntegrityReconciliation } from '../src/services/dataIntegrityService';
import { auditFinancialDataIntegrity } from '../src/services/reconciliationService';
import { GoldPriceProvider } from '../src/services/marketPrice/marketPriceProvider';
import type {
  BankAccount,
  CashHoldingAccount,
  CreditCard,
  DigitalWallet,
  FixedDepositAccount,
  InvestmentHolding,
  IPOApplication,
  KhatabookEntry,
} from '../src/types';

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

beforeEach(async () => {
  if (!db.isOpen()) await db.open();
  await db.transaction('rw', ALL_TABLES, async () => {
    for (const table of ALL_TABLES) {
      await table.clear();
    }
  });
});

function computeNetWorth(input: {
  bankAccounts: BankAccount[];
  fixedDeposits: FixedDepositAccount[];
  cashHoldings: CashHoldingAccount[];
  wallets: DigitalWallet[];
  investments: InvestmentHolding[];
  creditCards: CreditCard[];
  khatabookEntries: KhatabookEntry[];
  ipoApplications?: IPOApplication[];
}): number {
  const assets = calculateTotalAssets(input);
  const liabilities = calculateTotalLiabilities(input);
  return calculateNetWorth(assets, liabilities);
}

describe('Task 21 — Financial Audit, Lifecycles & Market Safety', () => {
  it('1. Preserves AfinityDB schema v11 with all 20 persistent stores', () => {
    assert.equal(db.verno, 11);
    assert.equal(db.tables.length, 20);
    const names = new Set(db.tables.map((t) => t.name));
    for (const required of [
      'banks',
      'bankAccounts',
      'fixedDeposits',
      'cashHoldings',
      'wallets',
      'walletTransactions',
      'creditCards',
      'creditLimitGroups',
      'creditCardPayments',
      'investmentHoldings',
      'ipoApplications',
      'khatabookEntries',
      'sips',
      'transfers',
      'snapshots',
      'balanceHistory',
      'auditEvents',
      'settings',
      'transactionCategories',
      'cashflowTransactions',
    ]) {
      assert.ok(names.has(required), `Missing required store: ${required}`);
    }
  });

  it('2. initDatabase() upgrades legacy dataVersion < 2 non-destructively without wiping user data', async () => {
    await db.settings.put({
      id: 'user_settings',
      currency: 'INR',
      theme: 'midnight',
      numberingSystem: 'indian',
      biometricLock: false,
      dataVersion: 1,
    });
    const bank = await repository.createBankAccount({
      name: 'User Real Savings',
      category: 'bank',
      bankName: 'HDFC Bank',
      accountType: 'savings',
      balance: 245000,
      currency: 'INR',
      status: 'active',
    });

    await repository.initDatabase();

    const reloadedBank = await db.bankAccounts.get(bank.id);
    const updatedSettings = await db.settings.get('user_settings');
    assert.ok(reloadedBank, 'User bank account must NOT be wiped on dataVersion upgrade');
    assert.equal(reloadedBank.balance, 245000);
    assert.equal(updatedSettings?.dataVersion, 2);
  });

  it('3. IPO ASBA lifecycle does not double-count bank balance across APPLIED -> ALLOTTED -> NOT_ALLOTTED', () => {
    const bank: BankAccount = {
      id: 'b_ipo',
      name: 'Primary Bank',
      category: 'bank',
      bankName: 'ICICI Bank',
      accountType: 'savings',
      balance: 100000,
      currency: 'INR',
      status: 'active',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      lastUpdated: '2026-01-01T00:00:00.000Z',
    };

    const appliedIpo: IPOApplication = {
      id: 'ipo_1',
      name: 'Test Tech Ltd IPO',
      companyName: 'Test Tech Ltd',
      symbol: 'TESTTECH',
      bidPrice: 500,
      lotsApplied: 1,
      sharesPerLot: 30,
      blockedAmount: 15000,
      status: 'active',
      ipoStatus: 'APPLIED',
      applicationDate: '2026-06-01',
      allotmentDate: '2026-06-05',
      bankUsed: 'ICICI Bank',
      createdAt: '2026-06-01T00:00:00.000Z',
      updatedAt: '2026-06-01T00:00:00.000Z',
    };

    const bankAvailableAfterBlock: BankAccount = { ...bank, balance: 85000 };

    assert.equal(calculateTotalIPOBlockedFunds([appliedIpo]), 15000);
    const nwApplied = computeNetWorth({
      bankAccounts: [bankAvailableAfterBlock],
      fixedDeposits: [],
      cashHoldings: [],
      wallets: [],
      investments: [],
      creditCards: [],
      khatabookEntries: [],
      ipoApplications: [appliedIpo],
    });
    assert.equal(
      nwApplied,
      100000,
      'ASBA lien model: available bank balance (85,000) + blocked ASBA funds (15,000) must equal original 1,00,000 Net Worth'
    );

    const allottedIpo: IPOApplication = { ...appliedIpo, ipoStatus: 'ALLOTTED' };
    assert.equal(calculateTotalIPOBlockedFunds([allottedIpo]), 0);

    const notAllottedIpo: IPOApplication = { ...appliedIpo, ipoStatus: 'NOT_ALLOTTED' };
    assert.equal(calculateTotalIPOBlockedFunds([notAllottedIpo]), 0);
    const nwUnblocked = computeNetWorth({
      bankAccounts: [bank],
      fixedDeposits: [],
      cashHoldings: [],
      wallets: [],
      investments: [],
      creditCards: [],
      khatabookEntries: [],
      ipoApplications: [notAllottedIpo],
    });
    assert.equal(nwUnblocked, 100000, 'Releasing ASBA lien restores 1,00,000 available bank balance with unchanged Net Worth');
  });

  it('4. Multi-participant Smart Split V2 with partial and full settlement preserves Net Worth exactly', async () => {
    await db.transactionCategories.put({
      id: 'cat_food',
      name: 'Food & Dining',
      type: 'EXPENSE',
      icon: 'utensils',
      color: '#f59e0b',
      status: 'active',
      order: 1,
      subcategories: [
        {
          id: 'sub_rest',
          categoryId: 'cat_food',
          categoryType: 'EXPENSE',
          name: 'Restaurant',
          status: 'active',
          order: 1,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });

    const bank = await repository.createBankAccount({
      name: 'Main Checking',
      category: 'bank',
      bankName: 'ICICI Bank',
      accountType: 'current',
      balance: 10000,
      currency: 'INR',
      status: 'active',
    });

    const splitTx = await repository.addCashflowExpense({
      categoryId: 'cat_food',
      subcategoryId: 'sub_rest',
      amount: 1000,
      date: '2026-06-15',
      paymentSourceType: 'bank',
      paymentSourceId: bank.id,
      merchant: 'Bistro',
      isSplit: true,
      splitDetails: {
        totalAmount: 1000,
        myShare: 400,
        participants: [
          { personName: 'Soumik', share: 300 },
          { personName: 'Rahul', share: 200 },
          { personName: 'Amit', share: 100 },
        ],
      },
    });

    assert.ok(splitTx.id);
    const bankAfterSplit = await db.bankAccounts.get(bank.id);
    assert.equal(bankAfterSplit?.balance, 9000);

    const receivables = await db.khatabookEntries.toArray();
    assert.equal(receivables.length, 3);
    const kbSummaryBefore = calculateKhatabookSummary(receivables);
    assert.equal(kbSummaryBefore.totalReceivables, 600);

    const nwAfterSplit = computeNetWorth({
      bankAccounts: [bankAfterSplit!],
      fixedDeposits: [],
      cashHoldings: [],
      wallets: [],
      investments: [],
      creditCards: [],
      khatabookEntries: receivables,
    });
    assert.equal(nwAfterSplit, 9600, 'Net Worth drop must equal personal share (400), not full bill (1000)');

    // Partial settlement on Rahul (₹120 of ₹200)
    const rahulEntry = receivables.find((r) => r.personName === 'Rahul')!;
    await repository.settleKhatabookEntry({
      entryId: rahulEntry.id,
      amount: 120,
      sourceOrDestinationType: 'bank',
      sourceOrDestinationAccountId: bank.id,
    });

    // Full settlement on Soumik (₹300 of ₹300)
    const soumikEntry = receivables.find((r) => r.personName === 'Soumik')!;
    await repository.settleKhatabookEntry({
      entryId: soumikEntry.id,
      amount: 300,
      sourceOrDestinationType: 'bank',
      sourceOrDestinationAccountId: bank.id,
    });

    const bankAfterSettle = await db.bankAccounts.get(bank.id);
    const receivablesAfterSettle = await db.khatabookEntries.toArray();
    assert.equal(bankAfterSettle?.balance, 9420);

    const nwAfterSettle = computeNetWorth({
      bankAccounts: [bankAfterSettle!],
      fixedDeposits: [],
      cashHoldings: [],
      wallets: [],
      investments: [],
      creditCards: [],
      khatabookEntries: receivablesAfterSettle,
    });
    assert.equal(nwAfterSettle, 9600, 'Settlements are internal balance conversions and must preserve Net Worth');
  });

  it('5. Wallet cashback earned and used updates wallet balance and creates wallet transactions', async () => {
    const wallet = await repository.createWallet({
      name: 'Amazon Pay',
      category: 'wallet',
      provider: 'amazon_pay',
      balance: 1000,
      currency: 'INR',
      walletType: 'DIGITAL_WALLET',
      owner: 'SELF',
      includeInNetWorth: true,
      status: 'active',
    });

    await repository.recordCashbackEarned(wallet.id, 150, 'Shopping', '2026-06-15', 'Promo cashback');
    const afterEarn = await db.wallets.get(wallet.id);
    assert.equal(afterEarn?.balance, 1150);

    await repository.recordCashbackUsed(wallet.id, 50, 'Shopping', '2026-06-16', 'Bill payment discount');
    const afterUse = await db.wallets.get(wallet.id);
    assert.equal(afterUse?.balance, 1100);

    const wtxs = await db.walletTransactions.where('walletId').equals(wallet.id).toArray();
    const types = wtxs.map((t) => t.type);
    assert.ok(types.includes('CASHBACK_EARNED'), 'Expected CASHBACK_EARNED transaction');
    assert.ok(types.includes('CASHBACK_USED'), 'Expected CASHBACK_USED transaction');
  });

  it('6. Full fixture reconciles across calculations, dataIntegrityService, and reconciliationService', () => {
    const banks: BankAccount[] = [
      {
        id: 'b1',
        name: 'Savings',
        category: 'bank',
        bankName: 'HDFC',
        accountType: 'savings',
        balance: 150000,
        currency: 'INR',
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        lastUpdated: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'b2',
        name: 'Overdraft',
        category: 'bank',
        bankName: 'ICICI',
        accountType: 'current',
        balance: -10000,
        currency: 'INR',
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        lastUpdated: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'b3',
        name: 'Archived Old',
        category: 'bank',
        bankName: 'SBI',
        accountType: 'savings',
        balance: 999999,
        currency: 'INR',
        status: 'archived',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        lastUpdated: '2026-01-01T00:00:00.000Z',
      },
    ];
    const fds: FixedDepositAccount[] = [
      {
        id: 'fd1',
        name: 'FD 1',
        category: 'fd',
        bankName: 'HDFC',
        principal: 50000,
        balance: 50000,
        estimatedCurrentValue: 52000,
        interestRate: 7,
        startDate: '2025-06-01',
        maturityDate: '2027-06-01',
        maturityAmount: 57000,
        status: 'active',
        currency: 'INR',
        createdAt: '2025-06-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        lastUpdated: '2026-01-01T00:00:00.000Z',
      },
    ];
    const cash: CashHoldingAccount[] = [
      {
        id: 'c1',
        name: 'Home Safe',
        category: 'cash',
        location: 'Home',
        balance: 5000,
        denominations: [{ denomination: 500, count: 10 }],
        status: 'active',
        currency: 'INR',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        lastUpdated: '2026-01-01T00:00:00.000Z',
      },
    ];
    const wallets: DigitalWallet[] = [
      {
        id: 'w1',
        name: 'Wallet 1',
        category: 'wallet',
        provider: 'paytm',
        balance: 2500,
        walletType: 'DIGITAL_WALLET',
        owner: 'SELF',
        includeInNetWorth: true,
        status: 'active',
        currency: 'INR',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        lastUpdated: '2026-01-01T00:00:00.000Z',
      },
    ];
    const investments: InvestmentHolding[] = [
      {
        id: 'inv1',
        name: 'TCS',
        symbol: 'TCS',
        assetType: 'STOCK',
        type: 'stock',
        quantity: 10,
        averageBuyPrice: 3500,
        investedAmount: 35000,
        currentPrice: 4000,
        currentValue: 40000,
        platform: 'Groww',
        status: 'active',
        includeInNetWorth: true,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        lastUpdated: '2026-01-01T00:00:00.000Z',
      },
    ];
    const creditCards: CreditCard[] = [
      {
        id: 'cc1',
        name: 'Regalia',
        cardName: 'Regalia',
        issuer: 'HDFC',
        bankName: 'HDFC',
        lastFourDigits: '4242',
        creditLimit: 200000,
        outstanding: 25000,
        availableLimit: 175000,
        owner: 'SELF',
        iPayThisCard: true,
        includeInNetWorth: true,
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        lastUpdated: '2026-01-01T00:00:00.000Z',
      },
    ];
    const khatabook: KhatabookEntry[] = [
      {
        id: 'kb1',
        name: 'Friend A',
        personName: 'Friend A',
        entryType: 'RECEIVABLE',
        type: 'receivable',
        originalAmount: 8000,
        paidAmount: 3000,
        remainingAmount: 5000,
        amount: 5000,
        isSettled: false,
        status: 'PARTIALLY_PAID',
        includeInNetWorth: true,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        lastUpdated: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'kb2',
        name: 'Friend B',
        personName: 'Friend B',
        entryType: 'PAYABLE',
        type: 'payable',
        originalAmount: 4000,
        paidAmount: 0,
        remainingAmount: 4000,
        amount: 4000,
        isSettled: false,
        status: 'OPEN',
        includeInNetWorth: true,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        lastUpdated: '2026-01-01T00:00:00.000Z',
      },
    ];

    const input = {
      bankAccounts: banks,
      fixedDeposits: fds,
      cashHoldings: cash,
      wallets,
      investments,
      creditCards,
      khatabookEntries: khatabook,
    };

    const totalAssets = calculateTotalAssets(input);
    const totalLiabilities = calculateTotalLiabilities(input);
    const netWorth = calculateNetWorth(totalAssets, totalLiabilities);
    const liquidAssets = calculateLiquidAssets(input);

    assert.equal(totalAssets - totalLiabilities, netWorth);
    assert.equal(totalLiabilities, 39000, 'Liabilities must sum CC (25k) + Overdraft (10k) + Payable (4k)');

    const integrity = runDataIntegrityReconciliation({
      ...input,
      sips: [],
      snapshots: [],
      cashflowTransactions: [],
      transactionCategories: [],
      recurringCommitments: [],
      categoryBudgets: [],
      financialGoals: [],
      auditEvents: [],
      netWorth,
      totalAssets,
      totalLiabilities,
      liquidAssets,
    });
    assert.equal(integrity.criticalCount, 0, 'Expected zero critical integrity discrepancies on balanced fixture');

    const reconciliation = auditFinancialDataIntegrity({
      bankAccounts: banks,
      fixedDeposits: fds,
      cashHoldings: cash,
      wallets,
      creditCards,
      investments,
      sips: [],
      khatabookEntries: khatabook,
      totalAssets,
      totalLiabilities,
      netWorth,
    });
    assert.equal(reconciliation.discrepancyCount, 0);
  });

  it('7. GoldPriceProvider fails explicitly when GOLDBEES quote is unavailable (no fabricated 8650 price)', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => {
      throw new Error('Network offline');
    };
    try {
      const provider = new GoldPriceProvider();
      const result = await provider.getGoldPrice('GRAM');
      assert.equal(result.isSuccess, false);
      assert.equal(result.price, 0);
      assert.equal(result.source, 'MANUAL');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
