/**
 * AFINITY — BANK 02 Permanent Regression Suite
 */

import 'fake-indexeddb/auto';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { db } from '../src/services/db';
import type {
  Bank,
  BankAccount,
  CashflowTransaction,
  CreditCard,
  CreditCardPayment,
  FixedDepositAccount,
  IPOApplication,
  SIPRecord,
  InternalTransferRecord,
  UserSettings,
} from '../src/types';
import {
  BANK_PURGE_CONFIRMATION_PHRASE,
  executeBankAccountPurgeAtomic,
  inspectBankPurgeImpact,
} from '../src/services/bankAccountPurgeService';

async function seedBaseDb() {
  await Promise.all(db.tables.map((t) => t.clear()));
  await db.settings.put({
    id: 'user_settings',
    currency: 'INR',
    theme: 'titanium_dark',
    numberingSystem: 'indian',
    biometricLock: false,
    dataVersion: 2,
    privacyMode: false,
    darkMode: true,
    passcodeEnabled: false,
    resetGeneration: 1,
    updatedAt: '2026-04-01T00:00:00.000Z',
  } as unknown as UserSettings);
}

function makeBankAcc(overrides: Partial<BankAccount> & { id: string; bankId: string; bankName: string; name: string }): BankAccount {
  return {
    category: 'bank',
    displayName: overrides.name,
    institutionName: overrides.bankName,
    accountType: 'savings',
    balance: 0,
    openingBalance: 0,
    last4: '1234',
    isActive: true,
    isArchived: false,
    status: 'active',
    updatedAt: '2026-04-01T00:00:00.000Z',
    ...overrides,
  } as unknown as BankAccount;
}

describe('BANK 02 — Protected Permanent Bank Account Purge', () => {
  beforeEach(async () => {
    await seedBaseDb();
  });

  it('purges an unused ₹0 account and rejects wrong phrase or missing backup confirmation', async () => {
    await db.bankAccounts.put(makeBankAcc({ id: 'b_zero', bankId: 'bk_hdfc', bankName: 'HDFC Bank', name: 'Unused HDFC', balance: 0 }));

    await assert.rejects(
      () =>
        executeBankAccountPurgeAtomic('b_zero', {
          confirmationPhrase: 'WRONG',
          backupConfirmed: true,
          trackingOnlyPolicy: 'preserve_disassociate',
          reverseAndRemoveSharedEvents: false,
          removeLinkedCashflow: false,
        }),
      /phrase|PURGE BANK ACCOUNT/i
    );

    await assert.rejects(
      () =>
        executeBankAccountPurgeAtomic('b_zero', {
          confirmationPhrase: BANK_PURGE_CONFIRMATION_PHRASE,
          backupConfirmed: false,
          trackingOnlyPolicy: 'preserve_disassociate',
          reverseAndRemoveSharedEvents: false,
          removeLinkedCashflow: false,
        }),
      /backup/i
    );

    const res = await executeBankAccountPurgeAtomic('b_zero', {
      confirmationPhrase: BANK_PURGE_CONFIRMATION_PHRASE,
      backupConfirmed: true,
      trackingOnlyPolicy: 'preserve_disassociate',
      reverseAndRemoveSharedEvents: false,
      removeLinkedCashflow: false,
    });

    assert.equal(res.purgedAccountId, 'b_zero');
    assert.equal(await db.bankAccounts.get('b_zero'), undefined);
    const audits = await db.auditEvents.toArray();
    assert.ok(audits.some((a) => a.type === 'BANK_ACCOUNT_PURGED'));
  });

  it('handles Tracking Only preserve_disassociate vs remove policies accurately', async () => {
    await db.bankAccounts.put(makeBankAcc({ id: 'b_t1', bankId: 'bk_icici', bankName: 'ICICI Bank', name: 'Temp ICICI', balance: 5000 }));
    await db.cashflowTransactions.put({
      id: 'cf_t1',
      date: '2026-04-02',
      type: 'EXPENSE',
      amount: 450,
      categoryId: 'cat_food',
      subcategoryId: 'sub_gen',
      categoryName: 'Food',
      paymentSourceType: 'bank',
      paymentSourceId: 'b_t1',
      paymentSourceName: 'Temp ICICI',
      balanceImpactMode: 'TRACKING_ONLY',
      createdAt: '2026-04-02T00:00:00.000Z',
      updatedAt: '2026-04-02T00:00:00.000Z',
    } as unknown as CashflowTransaction);

    await executeBankAccountPurgeAtomic('b_t1', {
      confirmationPhrase: BANK_PURGE_CONFIRMATION_PHRASE,
      backupConfirmed: true,
      trackingOnlyPolicy: 'preserve_disassociate',
      reverseAndRemoveSharedEvents: false,
      removeLinkedCashflow: false,
    });

    assert.equal(await db.bankAccounts.get('b_t1'), undefined);
    const preserved = await db.cashflowTransactions.get('cf_t1');
    assert.ok(preserved, 'Tracking Only record must be preserved when policy=preserve_disassociate');
    assert.equal(preserved?.paymentSourceId, undefined);

    await db.bankAccounts.put(makeBankAcc({ id: 'b_t2', bankId: 'bk_icici', bankName: 'ICICI Bank', name: 'Temp ICICI 2', balance: 0 }));
    await db.cashflowTransactions.put({
      id: 'cf_t2',
      date: '2026-04-03',
      type: 'EXPENSE',
      amount: 200,
      categoryId: 'cat_trv',
      subcategoryId: 'sub_gen',
      categoryName: 'Travel',
      paymentSourceType: 'bank',
      paymentSourceId: 'b_t2',
      paymentSourceName: 'Temp ICICI 2',
      balanceImpactMode: 'TRACKING_ONLY',
      createdAt: '2026-04-03T00:00:00.000Z',
      updatedAt: '2026-04-03T00:00:00.000Z',
    } as unknown as CashflowTransaction);

    await executeBankAccountPurgeAtomic('b_t2', {
      confirmationPhrase: BANK_PURGE_CONFIRMATION_PHRASE,
      backupConfirmed: true,
      trackingOnlyPolicy: 'remove',
      reverseAndRemoveSharedEvents: false,
      removeLinkedCashflow: false,
    });
    assert.equal(await db.cashflowTransactions.get('cf_t2'), undefined);
  });

  it('reverses SBI -> ICICI transfer and restores exact counterparty balance', async () => {
    await db.bankAccounts.put(makeBankAcc({ id: 'b_sbi', bankId: 'bk_sbi', bankName: 'SBI', name: 'SBI Erroneous', balance: 40000 }));
    await db.bankAccounts.put(makeBankAcc({ id: 'b_icici', bankId: 'bk_icici', bankName: 'ICICI', name: 'ICICI Real', balance: 60000 }));
    await db.transfers.put({
      id: 'tr_1',
      fromEntityType: 'bank',
      fromEntityId: 'b_sbi',
      fromEntityName: 'SBI Erroneous',
      toEntityType: 'bank',
      toEntityId: 'b_icici',
      toEntityName: 'ICICI Real',
      amount: 10000,
      date: '2026-04-04',
      status: 'completed',
      createdAt: '2026-04-04T00:00:00.000Z',
    } as unknown as InternalTransferRecord);

    const preview = await inspectBankPurgeImpact('b_sbi');
    assert.equal(preview.canPurgeWithReversals, true);
    assert.equal(preview.counts.transfers, 1);
    assert.equal(preview.counterpartyAdjustments.length, 1);
    assert.equal(preview.counterpartyAdjustments[0].delta, -10000);

    await executeBankAccountPurgeAtomic('b_sbi', {
      confirmationPhrase: BANK_PURGE_CONFIRMATION_PHRASE,
      backupConfirmed: true,
      trackingOnlyPolicy: 'preserve_disassociate',
      reverseAndRemoveSharedEvents: true,
      removeLinkedCashflow: true,
    });

    assert.equal(await db.bankAccounts.get('b_sbi'), undefined);
    const iciciAfter = await db.bankAccounts.get('b_icici');
    assert.equal(iciciAfter?.balance, 50000, 'ICICI balance must revert cleanly by -10000');
    assert.equal(await db.transfers.get('tr_1'), undefined);
  });

  it('reverses credit card payment and restores exact card outstanding balance', async () => {
    await db.bankAccounts.put(makeBankAcc({ id: 'b_pay', bankId: 'bk_axis', bankName: 'Axis', name: 'Axis Test', balance: 25000 }));
    await db.creditCards.put({
      id: 'cc_1',
      issuer: 'HDFC',
      bankName: 'HDFC',
      cardName: 'Regalia',
      cardNetwork: 'Visa',
      lastFourDigits: '9999',
      creditLimit: 200000,
      outstandingBalance: 5000,
      status: 'active',
      updatedAt: '2026-04-01T00:00:00.000Z',
    } as unknown as CreditCard);
    await db.creditCardPayments.put({
      id: 'ccp_1',
      cardId: 'cc_1',
      cardName: 'Regalia',
      amount: 8000,
      paymentDate: '2026-04-05',
      paymentMethod: 'net_banking',
      sourceAccountId: 'b_pay',
      sourceAccountName: 'Axis Test',
      previousOutstanding: 13000,
      newOutstanding: 5000,
      createdAt: '2026-04-05T00:00:00.000Z',
    } as unknown as CreditCardPayment);

    await executeBankAccountPurgeAtomic('b_pay', {
      confirmationPhrase: BANK_PURGE_CONFIRMATION_PHRASE,
      backupConfirmed: true,
      trackingOnlyPolicy: 'preserve_disassociate',
      reverseAndRemoveSharedEvents: true,
      removeLinkedCashflow: true,
    });

    const cardAfter = await db.creditCards.get('cc_1');
    assert.equal(cardAfter?.outstandingBalance, 13000, 'Card outstanding must revert +8000');
    assert.equal(await db.creditCardPayments.get('ccp_1'), undefined);
  });

  it('blocks purge when active FD, SIP, or pending IPO ASBA lien exists', async () => {
    await db.bankAccounts.put(makeBankAcc({ id: 'b_blk', bankId: 'bk_kotak', bankName: 'Kotak', name: 'Kotak Locked', balance: 50000 }));
    await db.fixedDeposits.put({
      id: 'fd_1',
      linkedAccountId: 'b_blk',
      bankName: 'Kotak',
      name: 'Tax Saver FD',
      principal: 100000,
      interestRate: 7,
      status: 'active',
    } as unknown as FixedDepositAccount);

    let impact = await inspectBankPurgeImpact('b_blk');
    assert.equal(impact.canPurgeWithReversals, false);
    assert.ok(impact.hardBlockers.length >= 1);

    await db.fixedDeposits.clear();
    await db.sips.put({
      id: 'sip_1',
      fundName: 'Index Fund',
      amount: 5000,
      bankAccountId: 'b_blk',
      status: 'active',
    } as unknown as SIPRecord);
    impact = await inspectBankPurgeImpact('b_blk');
    assert.equal(impact.canPurgeWithReversals, false);

    await db.sips.clear();
    await db.ipoApplications.put({
      id: 'ipo_1',
      companyName: 'Test Corp',
      bankAccountId: 'b_blk',
      ipoStatus: 'applied',
      blockedAmount: 15000,
    } as unknown as IPOApplication);
    impact = await inspectBankPurgeImpact('b_blk');
    assert.equal(impact.canPurgeWithReversals, false);
  });

  it('preserves bank institution when another account exists under the same bank', async () => {
    await db.banks.put({ id: 'bk_custom', name: 'Custom Co-op Bank' } as unknown as Bank);
    await db.bankAccounts.put(makeBankAcc({ id: 'b_1', bankId: 'bk_custom', bankName: 'Custom Co-op Bank', name: 'Acct 1', balance: 0 }));
    await db.bankAccounts.put(makeBankAcc({ id: 'b_2', bankId: 'bk_custom', bankName: 'Custom Co-op Bank', name: 'Acct 2', balance: 1000 }));

    const preview = await inspectBankPurgeImpact('b_1');
    assert.equal(preview.isLastAccountForBank, false);
    assert.equal(preview.canCleanupUnusedBankInstitution, false);

    await executeBankAccountPurgeAtomic('b_1', {
      confirmationPhrase: BANK_PURGE_CONFIRMATION_PHRASE,
      backupConfirmed: true,
      trackingOnlyPolicy: 'preserve_disassociate',
      reverseAndRemoveSharedEvents: false,
      removeLinkedCashflow: false,
      cleanupUnusedBankInstitution: true,
    });

    assert.ok(await db.banks.get('bk_custom'), 'Institution must remain because Acct 2 still uses it');
    assert.ok(await db.bankAccounts.get('b_2'));
  });
});
