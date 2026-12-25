/**
 * Afinity Task 21 — Concurrency Coordination, Input Validation & Market Identity Integrity Suite
 * Runs strictly against an isolated in-memory fake-indexeddb.
 */

import 'fake-indexeddb/auto';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { db } from '../src/services/db';
import { repository } from '../src/services/repository';
import {
  runWithVaultMutationLock,
  isVaultMutationInProgress,
  assertVaultWritable,
} from '../src/utils/appSafety';
import { MarketPriceService } from '../src/services/marketPrice/marketPriceService';
import type { InvestmentHolding } from '../src/types';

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

describe('Task 21 — Concurrency, Validation & Market Identity Integrity', () => {
  it('1. Ordinary repository mutations are blocked while restore/import lock is held and recover cleanly', async () => {
    await runWithVaultMutationLock('simulated atomic restore', async () => {
      assert.equal(isVaultMutationInProgress(), true);
      assert.throws(() => assertVaultWritable('test write'), /backup restore or import/);

      await assert.rejects(
        () =>
          repository.createBankAccount({
            name: 'Race Bank',
            category: 'bank',
            bankName: 'HDFC',
            accountType: 'savings',
            balance: 1000,
            currency: 'INR',
            status: 'active',
          }),
        /backup restore or import/
      );

      await assert.rejects(
        () => repository.updateSettings({ currency: 'USD' }),
        /backup restore or import/
      );

      await assert.rejects(
        () => repository.resetToDemoData(),
        /backup restore or import/
      );
    });

    assert.equal(isVaultMutationInProgress(), false);
    const created = await repository.createBankAccount({
      name: 'Post-Lock Bank',
      category: 'bank',
      bankName: 'HDFC',
      accountType: 'savings',
      balance: 2500,
      currency: 'INR',
      status: 'active',
    });
    assert.equal(created.balance, 2500);
  });

  it('2. Rejects Infinity, -Infinity, NaN, zero, and negative financial mutation amounts', async () => {
    for (const bad of [0, -100, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      await assert.rejects(
        () =>
          repository.addCashflowExpense({
            categoryId: 'cat_1',
            subcategoryId: 'sub_1',
            amount: bad,
            date: '2026-06-15',
            paymentSourceType: 'bank',
            paymentSourceId: 'b_1',
          }),
        /greater than/
      );
      await assert.rejects(
        () =>
          repository.addCashflowIncome({
            categoryId: 'cat_1',
            subcategoryId: 'sub_1',
            amount: bad,
            date: '2026-06-15',
            paymentSourceType: 'bank',
            paymentSourceId: 'b_1',
          }),
        /greater than/
      );
      await assert.rejects(
        () =>
          repository.recordCreditCardPayment({
            cardId: 'cc_1',
            amount: bad,
            paymentMethod: 'BANK_TRANSFER',
          }),
        /greater than/
      );
    }
  });

  it('3. resetToDemoData and clearAllData preserve device-local passcode credentials', async () => {
    await db.settings.put({
      id: 'user_settings',
      currency: 'INR',
      theme: 'midnight',
      numberingSystem: 'indian',
      biometricLock: true,
      passcodeEnabled: true,
      passcodeHash: 'pbkdf2-sha256:v1:120000:abcdef',
      passcodeSalt: 'mysalt1234',
      passcodeLength: 6,
      biometricEnabled: true,
      biometricCredentialId: 'bio-id-99',
      dataVersion: 2,
    });

    await repository.clearAllData();
    const afterClear = await db.settings.get('user_settings');
    assert.equal(afterClear?.passcodeEnabled, true);
    assert.equal(afterClear?.passcodeHash, 'pbkdf2-sha256:v1:120000:abcdef');
    assert.equal(afterClear?.passcodeSalt, 'mysalt1234');
    assert.equal(afterClear?.biometricCredentialId, 'bio-id-99');

    await repository.resetToDemoData();
    const afterReset = await db.settings.get('user_settings');
    assert.equal(afterReset?.passcodeEnabled, true);
    assert.equal(afterReset?.passcodeHash, 'pbkdf2-sha256:v1:120000:abcdef');
  });

  it('4. MarketPriceService rejects mismatched tickers, unlisted public quotes, and invalid prices', () => {
    const svc = new MarketPriceService();
    const baseTime = '2026-06-15T00:00:00.000Z';

    const sbiAmc: InvestmentHolding = {
      id: 'h_unlisted',
      name: 'SBI Funds Management Limited',
      symbol: 'SBIFML',
      assetType: 'UNLISTED_EQUITY',
      type: 'stock',
      quantity: 10,
      averageBuyPrice: 1200,
      investedAmount: 12000,
      currentPrice: 1500,
      currentValue: 15000,
      platform: 'Manual',
      status: 'active',
      createdAt: baseTime,
      updatedAt: baseTime,
      lastUpdated: baseTime,
    };
    assert.equal(
      svc.validateSecurityPriceResult(sbiAmc, {
        symbolOrIdentifier: 'SBIN',
        price: 850,
        currency: 'INR',
        source: 'NSE',
        timestamp: baseTime,
        isSuccess: true,
      }).isValid,
      false
    );

    const stock: InvestmentHolding = {
      ...sbiAmc,
      id: 'h_tcs',
      name: 'Tata Consultancy Services',
      symbol: 'TCS',
      assetType: 'STOCK',
    };
    // Reject wrong ticker
    assert.equal(
      svc.validateSecurityPriceResult(stock, {
        symbolOrIdentifier: 'INFY',
        price: 1500,
        currency: 'INR',
        source: 'NSE',
        timestamp: baseTime,
        isSuccess: true,
      }).isValid,
      false
    );
    // Reject AMFI NAV for a stock
    assert.equal(
      svc.validateSecurityPriceResult(stock, {
        symbolOrIdentifier: 'TCS',
        price: 4000,
        currency: 'INR',
        source: 'AMFI',
        timestamp: baseTime,
        isSuccess: true,
      }).isValid,
      false
    );
    // Reject non-positive / NaN / Infinity
    for (const badPrice of [0, -10, Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.equal(
        svc.validateSecurityPriceResult(stock, {
          symbolOrIdentifier: 'TCS',
          price: badPrice,
          currency: 'INR',
          source: 'NSE',
          timestamp: baseTime,
          isSuccess: true,
        }).isValid,
        false
      );
    }
    // Accept exact valid quote
    assert.equal(
      svc.validateSecurityPriceResult(stock, {
        symbolOrIdentifier: 'TCS.NS',
        price: 3980.5,
        currency: 'INR',
        source: 'NSE',
        timestamp: baseTime,
        isSuccess: true,
      }).isValid,
      true
    );
  });
});
