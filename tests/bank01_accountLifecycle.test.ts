/**
 * AFINITY — BANK 01 Permanent Regression Suite
 * Complete Bank Account Lifecycle (Active / Inactive / Closed),
 * Dependency Protection (FDs, Credit Cards, Payments, SIPs, Recurring, IPO/ASBA, Cashflow, Transfers),
 * Zero-Balance Closure, Protected Permanent Deletion, Accounting Invariants (Examples A–D),
 * Backup & Restore Round-Trip, RESET 01 Compatibility, and Legacy Status Normalization.
 */

import 'fake-indexeddb/auto';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { db } from '../src/services/db';
import { repository } from '../src/services/repository';
import {
  normalizeBankStatus,
  isBankAccountNetWorthEligible,
  isBankAccountOperational,
  inspectBankAccountDependencies,
  deactivateBankAccountAtomic,
  reactivateOrReopenBankAccountAtomic,
  closeBankAccountAtomic,
  deleteBankAccountAtomic,
  assertBankAccountOperational,
} from '../src/services/bankAccountLifecycleService';
import {
  calculateTotalAssets,
  calculateTotalLiabilities,
  calculateNetWorth,
  calculateLiquidAssets,
  calculateBankPosition,
} from '../src/services/calculations';
import { createHardenedBackup, executeAtomicRestore, validateBackupPayload } from '../src/services/backupRestoreService';
import {
  START_FRESH_CONFIRMATION_PHRASE,
  generateAndValidatePreResetBackup,
  executeStartFreshReset,
} from '../src/services/vaultResetService';
import { runWithVaultMutationLock } from '../src/utils/appSafety';
import type { BankAccount } from '../src/types';

const NOW = '2026-12-30T10:00:00.000Z';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => store.set(k, String(v)),
    removeItem: (k: string) => store.delete(k),
    clear: () => store.clear(),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    get length() {
      return store.size;
    },
  };
}

function makeBank(id: string, name: string, balance: number, status: BankAccount['status'] = 'active'): BankAccount {
  return {
    id,
    bankId: 'bank_1',
    name,
    displayName: name,
    bankName: 'HDFC Bank',
    institutionName: 'HDFC Bank',
    category: 'bank',
    accountType: 'savings',
    accountNumberMasked: '•••• 4192',
    last4: '4192',
    balance,
    currency: 'INR',
    status,
    createdAt: NOW,
    updatedAt: NOW,
    lastUpdated: NOW,
  };
}

async function computeVaultTotals() {
  const input = {
    bankAccounts: await db.bankAccounts.toArray(),
    fixedDeposits: await db.fixedDeposits.toArray(),
    cashHoldings: await db.cashHoldings.toArray(),
    wallets: await db.wallets.toArray(),
    investments: await db.investmentHoldings.toArray(),
    creditCards: await db.creditCards.toArray(),
    creditLimitGroups: await db.creditLimitGroups.toArray(),
    khatabookEntries: await db.khatabookEntries.toArray(),
    ipoApplications: await db.ipoApplications.toArray(),
  };
  const assets = calculateTotalAssets(input);
  const liabilities = calculateTotalLiabilities(input);
  const netWorth = calculateNetWorth(assets, liabilities);
  const liquid = calculateLiquidAssets(input);
  return { assets, liabilities, netWorth, liquid };
}

describe('BANK 01 — Bank Account Lifecycle & Protected Deletion', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
    (globalThis as any).localStorage = createMemoryStorage();
    (globalThis as any).sessionStorage = createMemoryStorage();
    await db.banks.add({ id: 'bank_1', name: 'HDFC Bank', shortCode: 'HDFC', status: 'active', createdAt: NOW, updatedAt: NOW });
    await db.settings.put({
      id: 'user_settings',
      currency: 'INR',
      theme: 'midnight_dark',
      numberingSystem: 'indian',
      biometricLock: false,
      dataVersion: 2,
      vaultInitialized: true,
      vaultResetState: 'initialized',
      categoryBudgets: [],
      financialGoals: [],
      recurringCommitments: [],
      moneyManagerImportBatches: [],
      moneyManagerAccountMappings: {},
    });
  });

  it('normalizes legacy and canonical lifecycle statuses accurately', () => {
    assert.equal(normalizeBankStatus(undefined), 'active');
    assert.equal(normalizeBankStatus('ACTIVE'), 'active');
    assert.equal(normalizeBankStatus('active'), 'active');
    assert.equal(normalizeBankStatus('inactive'), 'inactive');
    assert.equal(normalizeBankStatus('INACTIVE'), 'inactive');
    assert.equal(normalizeBankStatus('archived'), 'closed');
    assert.equal(normalizeBankStatus('ARCHIVED'), 'closed');
    assert.equal(normalizeBankStatus('closed'), 'closed');
    assert.equal(normalizeBankStatus('CLOSED'), 'closed');

    const active = makeBank('a', 'A', 1000, 'active');
    const inactive = makeBank('b', 'B', 1000, 'inactive');
    const closed = makeBank('c', 'C', 0, 'closed');
    assert.equal(isBankAccountNetWorthEligible(active), true);
    assert.equal(isBankAccountNetWorthEligible(inactive), true);
    assert.equal(isBankAccountNetWorthEligible(closed), false);
    assert.equal(isBankAccountOperational(active), true);
    assert.equal(isBankAccountOperational(inactive), false);
    assert.equal(isBankAccountOperational(closed), false);
  });

  it('Example A: Deactivate preserves ID, balance & Net Worth while excluding from available liquidity and blocking new tx', async () => {
    await db.bankAccounts.add(makeBank('acc_a', 'Salary Savings', 25000, 'active'));
    const before = await computeVaultTotals();
    assert.equal(before.netWorth, 25000);
    assert.equal(before.liquid, 25000);

    const { account } = await deactivateBankAccountAtomic('acc_a', 'Paused temporarily');
    assert.equal(account.id, 'acc_a');
    assert.equal(account.status, 'inactive');
    assert.equal(account.balance, 25000);

    const after = await computeVaultTotals();
    assert.equal(after.assets, before.assets);
    assert.equal(after.netWorth, before.netWorth);
    assert.equal(after.liquid, 0); // NOT counted as immediately available funding

    const pos = calculateBankPosition(await db.bankAccounts.toArray(), []);
    assert.equal(pos.netBankBalance, 25000);
    assert.equal(pos.availableLiquidBalance, 0);
    assert.equal(pos.inactiveBalance, 25000);
    assert.equal(pos.inactiveAccountsCount, 1);

    await assert.rejects(() => assertBankAccountOperational('acc_a', 'expense'), /inactive/i);

    // Reactivate restores operational availability without altering balance
    const reactivated = await reactivateOrReopenBankAccountAtomic('acc_a', 'reactivate');
    assert.equal(reactivated.account.status, 'active');
    assert.equal(reactivated.account.balance, 25000);
    const afterReact = await computeVaultTotals();
    assert.equal(afterReact.liquid, 25000);
  });

  it('Example B: Non-zero closure blocked -> Transfer ₹10,000 -> Zero-balance close preserves Net Worth & history', async () => {
    await db.bankAccounts.add(makeBank('acc_1', 'Bank A', 10000, 'active'));
    await db.bankAccounts.add(makeBank('acc_2', 'Bank B', 20000, 'active'));
    const before = await computeVaultTotals();
    assert.equal(before.netWorth, 30000);

    // Closing non-zero balance MUST be rejected
    await assert.rejects(() => closeBankAccountAtomic('acc_1', '2026-12-30', 'Try close'), /positive balance/i);
    await assert.rejects(() => repository.closeBankAccount('acc_1', '2026-12-30', 0, 'Silent wipe'), /transferred or settled/i);

    // Authoritative internal transfer Bank A -> Bank B
    await repository.transferBankToBank('acc_1', 'acc_2', 10000, 'Closing settlement');
    const aAfter = await db.bankAccounts.get('acc_1');
    const bAfter = await db.bankAccounts.get('acc_2');
    assert.equal(aAfter?.balance, 0);
    assert.equal(bAfter?.balance, 30000);

    // Close Bank A cleanly
    const { account: closedA } = await closeBankAccountAtomic('acc_1', '2026-12-30', 'Consolidated into Bank B');
    assert.equal(closedA.status, 'closed');
    assert.equal(closedA.balance, 0);
    assert.equal(closedA.closureDate, '2026-12-30');

    const after = await computeVaultTotals();
    assert.equal(after.assets, before.assets);
    assert.equal(after.netWorth, before.netWorth);
    assert.equal(await db.transfers.count(), 1);
    assert.equal(await db.cashflowTransactions.count(), 0); // No artificial income/expense!
  });

  it('Example C: Deletes unused ₹0 balance account cleanly without affecting unrelated records', async () => {
    await db.bankAccounts.add(makeBank('acc_keep', 'Keep Me', 50000, 'active'));
    await db.bankAccounts.add(makeBank('acc_unused', 'Unused Zero', 0, 'active'));

    const report = await inspectBankAccountDependencies('acc_unused');
    assert.equal(report.canDelete, true);

    const res = await deleteBankAccountAtomic('acc_unused');
    assert.equal(res.deletedId, 'acc_unused');
    assert.equal(await db.bankAccounts.get('acc_unused'), undefined);
    assert.equal((await db.bankAccounts.get('acc_keep'))?.balance, 50000);
    const totals = await computeVaultTotals();
    assert.equal(totals.netWorth, 50000);
  });

  it('Example D: Blocks deletion of ₹0 account with historical Cashflow reference & recommends closure', async () => {
    await db.bankAccounts.add(makeBank('acc_hist', 'Historic Zero', 0, 'active'));
    await db.cashflowTransactions.add({
      id: 'cf_1',
      type: 'EXPENSE',
      categoryId: 'cat_food',
      categoryName: 'Food',
      subcategoryId: 'sub_1',
      amount: 500,
      date: '2026-12-10',
      paymentSourceType: 'bank',
      paymentSourceId: 'acc_hist',
      balanceImpactMode: 'LINKED_ACCOUNTING',
      createdAt: NOW,
      updatedAt: NOW,
    });

    const report = await inspectBankAccountDependencies('acc_hist');
    assert.equal(report.canDelete, false);
    assert.equal(report.counts.cashflowTotal, 1);
    assert.equal(report.recommendedAction, 'close');

    await assert.rejects(() => deleteBankAccountAtomic('acc_hist'), /Cashflow transaction/i);
    assert.equal(await db.cashflowTransactions.count(), 1);
    assert.ok(await db.bankAccounts.get('acc_hist'));
  });

  it('blocks deactivation/closure/deletion when active FD, credit card auto-pay, SIP, recurring, or IPO ASBA depends on account', async () => {
    // 1. Active Credit Card auto-pay
    await db.bankAccounts.add(makeBank('acc_cc', 'Card Pay Bank', 0, 'active'));
    await db.creditCards.add({
      id: 'cc_1',
      name: 'HDFC Regalia',
      cardName: 'HDFC Regalia',
      issuer: 'HDFC',
      owner: 'Me',
      lastFourDigits: '1234',
      creditLimit: 200000,
      outstanding: 5000,
      paymentBankAccountId: 'acc_cc',
      autoPay: true,
      status: 'active',
      createdAt: NOW,
      updatedAt: NOW,
    });
    const ccReport = await inspectBankAccountDependencies('acc_cc');
    assert.equal(ccReport.canDeactivate, false);
    assert.equal(ccReport.canClose, false);
    assert.equal(ccReport.canDelete, false);
    assert.equal(ccReport.counts.creditCardsAutoPayActive, 1);
    await assert.rejects(() => deactivateBankAccountAtomic('acc_cc'), /auto-pay/i);

    // 2. Active SIP
    await db.bankAccounts.add(makeBank('acc_sip', 'SIP Bank', 0, 'active'));
    await db.sips.add({
      id: 'sip_1',
      name: 'PPFAS',
      fundName: 'PPFAS Flexi Cap',
      amount: 5000,
      deductionDay: 10,
      frequency: 'monthly',
      bankAccountId: 'acc_sip',
      sipStatus: 'active',
      status: 'active',
      startDate: '2026-01-10',
      createdAt: NOW,
      updatedAt: NOW,
    });
    await assert.rejects(() => deactivateBankAccountAtomic('acc_sip'), /SIP/i);

    // 3. Active IPO ASBA Lien
    await db.bankAccounts.add(makeBank('acc_ipo', 'ASBA Bank', 0, 'active'));
    await db.ipoApplications.add({
      id: 'ipo_1',
      companyName: 'Acme Corp IPO',
      bankAccountId: 'acc_ipo',
      lotsApplied: 1,
      sharesPerLot: 10,
      bidPrice: 1500,
      blockedAmount: 15000,
      ipoStatus: 'blocked',
      status: 'active',
      createdAt: NOW,
      updatedAt: NOW,
    } as any);
    await assert.rejects(() => deactivateBankAccountAtomic('acc_ipo'), /ASBA/i);

    // 4. Active Fixed Deposit
    await db.bankAccounts.add(makeBank('acc_fd', 'FD Bank', 0, 'active'));
    await db.fixedDeposits.add({
      id: 'fd_1',
      bankId: 'bank_1',
      linkedAccountId: 'acc_fd',
      name: '1Y FD',
      bankName: 'HDFC Bank',
      category: 'fd',
      currency: 'INR',
      principal: 50000,
      balance: 50000,
      interestRate: 7,
      interestType: 'compound_quarterly',
      maturityDate: '2027-12-30',
      maturityAmount: 53500,
      status: 'active',
      fdStatus: 'active',
      createdAt: NOW,
      updatedAt: NOW,
      lastUpdated: NOW,
    });
    const fdReport = await inspectBankAccountDependencies('acc_fd');
    assert.equal(fdReport.canClose, false);
    assert.equal(fdReport.canDelete, false);
    assert.equal(fdReport.counts.fixedDepositsActive, 1);

    // 5. Active Recurring Commitment
    await db.bankAccounts.add(makeBank('acc_rec', 'Rec Bank', 0, 'active'));
    await db.settings.update('user_settings', {
      recurringCommitments: [
        {
          id: 'rec_1',
          name: 'Rent',
          type: 'EXPENSE',
          amount: 18000,
          frequency: 'MONTHLY',
          dueDay: 5,
          startDate: '2026-01-05',
          paymentSourceType: 'bank',
          paymentSourceId: 'acc_rec',
          status: 'ACTIVE',
          createdAt: NOW,
          updatedAt: NOW,
        } as any,
      ],
    });
    await assert.rejects(() => deactivateBankAccountAtomic('acc_rec'), /recurring/i);
  });

  it('blocks negative balance overdraft closure and preserves overdraft liability when deactivated', async () => {
    await db.bankAccounts.add(makeBank('acc_od', 'Overdraft Account', -12000, 'active'));
    const before = await computeVaultTotals();
    assert.equal(before.liabilities, 12000);
    assert.equal(before.netWorth, -12000);

    // Closure blocked while overdrawn
    await assert.rejects(() => closeBankAccountAtomic('acc_od', '2026-12-30'), /overdraft|negative/i);

    // Deactivation preserves overdraft liability in Net Worth
    await deactivateBankAccountAtomic('acc_od', 'Paused OD');
    const after = await computeVaultTotals();
    assert.equal(after.liabilities, 12000);
    assert.equal(after.netWorth, -12000);
  });

  it('rejects concurrent mutation while vault mutation lock is active', async () => {
    await db.bankAccounts.add(makeBank('acc_lock', 'Locked Zero', 0, 'active'));
    await runWithVaultMutationLock('Simulated concurrent write', async () => {
      await assert.rejects(() => deleteBankAccountAtomic('acc_lock'), /Another database operation/i);
    });
    assert.ok(await db.bankAccounts.get('acc_lock'));
  });

  it('preserves active, inactive, and closed statuses through backup/restore and wipes all on RESET 01', async () => {
    await db.bankAccounts.bulkAdd([
      makeBank('acc_act', 'Active One', 15000, 'active'),
      makeBank('acc_ina', 'Inactive One', 5000, 'inactive'),
      makeBank('acc_cls', 'Closed One', 0, 'closed'),
    ]);

    const created = await createHardenedBackup({ recordAudit: false });
    const parsed = JSON.parse(created.jsonString);
    const val = await validateBackupPayload(parsed, { requireCompleteBackup: true });
    assert.equal(val.isValid, true);

    // RESET 01 Start Fresh must remove ALL 3 regardless of lifecycle status
    const backup = await generateAndValidatePreResetBackup();
    const resetRes = await executeStartFreshReset({
      confirmationPhrase: START_FRESH_CONFIRMATION_PHRASE,
      backupConfirmedSaved: true,
      validatedBackupReport: backup.validation,
    });
    assert.equal(resetRes.zeroState.isZeroState, true);
    assert.equal(await db.bankAccounts.count(), 0);

    // Restore must preserve exact lifecycle states without auto-reactivating closed/inactive!
    const restoreRes = await executeAtomicRestore(parsed);
    assert.equal(restoreRes.success, true);
    assert.equal((await db.bankAccounts.get('acc_act'))?.status, 'active');
    assert.equal((await db.bankAccounts.get('acc_ina'))?.status, 'inactive');
    assert.equal((await db.bankAccounts.get('acc_cls'))?.status, 'closed');
    const totals = await computeVaultTotals();
    assert.equal(totals.netWorth, 20000);
  });

  it('executes deactivate, reactivate, close, reopen, and delete cleanly through repository Proxy without lock deadlock', async () => {
    await db.bankAccounts.add(makeBank('acc_proxy', 'Proxy Lifecycle Test', 0, 'active'));

    const deactivated = await repository.deactivateBankAccount('acc_proxy', 'Temporary pause via repository');
    assert.equal(deactivated.status, 'inactive');

    const reactivated = await repository.reactivateBankAccount('acc_proxy');
    assert.equal(reactivated.account.status, 'active');

    const closed = await repository.closeBankAccount('acc_proxy', '2026-12-31', 0, 'Closed via repository');
    assert.equal(closed.status, 'closed');

    const reopened = await repository.reopenBankAccount('acc_proxy');
    assert.equal(reopened.account.status, 'active');

    await repository.deleteBankAccount('acc_proxy');
    assert.equal(await db.bankAccounts.get('acc_proxy'), undefined);
  });
});
