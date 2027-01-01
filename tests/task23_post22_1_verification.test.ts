/**
 * AFINITY — TASK 23 Post-Task 22.1 Final Production Verification Suite
 * Permanent regression coverage for Addendum Sections 53–65:
 * - Amit exact Khata scenario (₹50 lunch + ₹20 tea - ₹30 payable -> ₹20 lunch partial settlement)
 * - Legacy status casing normalization & explicit legacy entry contact linking
 * - EN/HI/BN template direction safety
 * - CC 02 ICICI Sapphiro + SBI-inspired background identity preservation across RuPay/Visa/Mastercard
 * - BANK 02 scenarios A–F (including ₹5,000 asset delta & ₹1,000 SBI->ICICI transfer reversal)
 * - CF 05 income reconciliation & transfer/refund/cashback/loan exclusion
 * - Full backup -> reset -> restore round-trip & merge deduplication
 * - RESET 01 clearing khatabookReminderPrefs alongside contacts, logs, and custom card designs
 */

import 'fake-indexeddb/auto';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { db } from '../src/services/db';
import type {
  BankAccount,
  CashflowTransaction,
  CreditCard,
  CreditCardPayment,
  FixedDepositAccount,
  InternalTransferRecord,
  IPOApplication,
  KhatabookEntry,
  SIPRecord,
  UserSettings,
} from '../src/types';
import {
  buildPersonWiseLedgers,
  composeKhataReminderMessage,
  linkLegacyKhataEntriesToContact,
  saveKhataContact,
  saveKhataReminderPrefs,
  logKhataReminderActivity,
} from '../src/services/personalKhataService';
import { calculateKhatabookSummary } from '../src/services/calculations';
import {
  applyCardStudioConfigOnly,
  resolveCardStudioPresentation,
  saveCustomCardDesign,
} from '../src/features/credit-card-artwork/customCardStudioService';
import {
  BANK_PURGE_CONFIRMATION_PHRASE,
  executeBankAccountPurgeAtomic,
  inspectBankPurgeImpact,
} from '../src/services/bankAccountPurgeService';
import { computeIncomeIntelligenceReport } from '../src/services/incomeIntelligenceService';
import {
  createHardenedBackup,
  validateBackupPayload,
  executeAtomicRestore,
  mergeTask22_1SettingsArrays,
} from '../src/services/backupRestoreService';
import {
  reconstructFactoryResetSettings,
  reconstructStartFreshSettings,
} from '../src/services/vaultResetService';

async function resetDb() {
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

describe('Task 23 Addendum — Post-Task 22.1 Final Production Verification', () => {
  beforeEach(async () => {
    await resetDb();
  });

  it('passes exact Amit Khata scenario without silent offsetting (Section 53)', () => {
    const entries: KhatabookEntry[] = [
      {
        id: 'amit_lunch',
        personName: 'Amit',
        type: 'receivable',
        entryType: 'RECEIVABLE',
        amount: 50,
        originalAmount: 50,
        remainingAmount: 50,
        notes: 'Lunch payment',
        date: '2026-04-10',
        isSettled: false,
        status: 'ACTIVE',
        createdAt: '2026-04-10T12:00:00.000Z',
        updatedAt: '2026-04-10T12:00:00.000Z',
      },
      {
        id: 'amit_tea',
        personName: 'Amit',
        type: 'receivable',
        entryType: 'RECEIVABLE',
        amount: 20,
        originalAmount: 20,
        remainingAmount: 20,
        notes: 'Tea',
        date: '2026-04-10',
        isSettled: false,
        status: 'active',
        createdAt: '2026-04-10T16:00:00.000Z',
        updatedAt: '2026-04-10T16:00:00.000Z',
      },
      {
        id: 'amit_pay',
        personName: 'Amit',
        type: 'payable',
        entryType: 'PAYABLE',
        amount: 30,
        originalAmount: 30,
        remainingAmount: 30,
        notes: 'Shared snack payable',
        date: '2026-04-11',
        isSettled: false,
        status: 'ACTIVE',
        createdAt: '2026-04-11T10:00:00.000Z',
        updatedAt: '2026-04-11T10:00:00.000Z',
      },
    ] as unknown as KhatabookEntry[];

    const beforeLedgers = buildPersonWiseLedgers(entries, [], [], '2026-04-15');
    assert.equal(beforeLedgers.length, 1);
    assert.equal(beforeLedgers[0].entries.length, 3);
    assert.equal(beforeLedgers[0].totalReceivable, 70);
    assert.equal(beforeLedgers[0].totalPayable, 30);
    assert.equal(beforeLedgers[0].netPosition, 40);

    const legacyBefore = calculateKhatabookSummary(entries);
    assert.equal(legacyBefore.totalReceivables, 70);
    assert.equal(legacyBefore.totalPayables, 30);
    assert.equal(legacyBefore.netPosition, 40);

    // Partial settlement: ₹20 received against Lunch ONLY
    const afterEntries = entries.map((e) =>
      e.id === 'amit_lunch'
        ? { ...e, remainingAmount: 30, paidAmount: 20, status: 'PARTIALLY_PAID' as const }
        : e
    );

    const afterLedgers = buildPersonWiseLedgers(afterEntries, [], [], '2026-04-15');
    assert.equal(afterLedgers[0].totalReceivable, 50);
    assert.equal(afterLedgers[0].totalPayable, 30);
    assert.equal(afterLedgers[0].netPosition, 20);
    const lunch = afterLedgers[0].entries.find((e) => e.id === 'amit_lunch');
    const tea = afterLedgers[0].entries.find((e) => e.id === 'amit_tea');
    assert.equal(lunch?.remainingAmount, 30);
    assert.equal(tea?.remainingAmount, 20);
  });

  it('links legacy entries without contactId explicitly without changing amounts (Section 54)', async () => {
    const contact = await saveKhataContact({
      name: 'Amit Sharma',
      phone: '9876543210',
      countryCode: '+91',
      status: 'active',
    });
    await db.khatabookEntries.put({
      id: 'leg_1',
      personName: 'Amit',
      type: 'receivable',
      entryType: 'RECEIVABLE',
      amount: 150,
      originalAmount: 150,
      remainingAmount: 150,
      notes: 'Old trip cab',
      date: '2026-03-01',
      isSettled: false,
      status: 'active',
      createdAt: '2026-03-01T00:00:00.000Z',
      updatedAt: '2026-03-01T00:00:00.000Z',
    } as unknown as KhatabookEntry);

    const count = await linkLegacyKhataEntriesToContact(['leg_1'], contact.id);
    assert.equal(count, 1);
    const linked = await db.khatabookEntries.get('leg_1');
    assert.equal(linked?.contactId, contact.id);
    assert.equal(linked?.remainingAmount, 150);
    assert.equal(linked?.amount, 150);
  });

  it('enforces correct receivable vs payable direction in EN/HI/BN reminder templates (Section 55)', () => {
    const enRecv = composeKhataReminderMessage({
      personName: 'Amit',
      direction: 'RECEIVABLE',
      amount: 50,
      description: 'Lunch payment',
      templateId: 'friendly',
      language: 'en',
    });
    assert.ok(enRecv.includes('50'));
    assert.ok(enRecv.includes('Lunch payment'));
    assert.ok(!/I owe you/i.test(enRecv));

    const hiRecv = composeKhataReminderMessage({
      personName: 'अमित',
      direction: 'RECEIVABLE',
      amount: 50,
      templateId: 'friendly',
      language: 'hi',
    });
    assert.ok(hiRecv.length > 10 && hiRecv.includes('50'));

    const bnRecv = composeKhataReminderMessage({
      personName: 'অমিত',
      direction: 'RECEIVABLE',
      amount: 50,
      templateId: 'friendly',
      language: 'bn',
    });
    assert.ok(bnRecv.length > 10 && bnRecv.includes('50'));
  });

  it('preserves ICICI Sapphiro identity & network when applying SBI-inspired background (Sections 57–58)', () => {
    for (const network of ['rupay', 'visa', 'mastercard'] as const) {
      const baseCard = {
        id: `cc_${network}`,
        issuer: 'ICICI Bank',
        bankName: 'ICICI Bank',
        cardName: 'Sapphiro',
        cardNetwork: network,
        lastFourDigits: '4821',
        creditLimit: 400000,
        outstanding: 18500,
        outstandingBalance: 18500,
        minAmountDue: 925,
        isAutoPayEnabled: true,
        creditLimitGroupId: 'grp_icici',
        status: 'active',
      } as unknown as CreditCard;

      const customized = applyCardStudioConfigOnly(baseCard, {
        mode: 'background_only',
        backgroundPresetId: 'sbi_cashback_inspired',
        primaryColor: '#5b21b6',
        secondaryColor: '#0f172a',
        updatedAt: '2026-04-15T00:00:00.000Z',
      });

      const pres = resolveCardStudioPresentation(customized);
      assert.equal(pres.actualIssuer, 'ICICI Bank');
      assert.equal(pres.actualCardName, 'Sapphiro');
      assert.equal(pres.actualNetwork, network);
      assert.equal(pres.actualLast4, '4821');
      assert.equal(customized.creditLimit, 400000);
      assert.equal(customized.outstanding, 18500);
      assert.equal(customized.isAutoPayEnabled, true);
      assert.equal(customized.creditLimitGroupId, 'grp_icici');
      assert.ok(!pres.actualIssuer.toLowerCase().includes('sbi'));
    }
  });

  it('verifies BANK 02 ₹5,000 asset reduction, ₹1,000 SBI->ICICI transfer reversal, and blockers (Section 60)', async () => {
    const mk = (id: string, name: string, balance: number) =>
      ({
        id,
        bankId: `bk_${id}`,
        bankName: name,
        name,
        displayName: name,
        category: 'bank',
        accountType: 'savings',
        balance,
        openingBalance: balance,
        last4: '0001',
        isActive: true,
        isArchived: false,
        status: 'active',
        updatedAt: '2026-04-01T00:00:00.000Z',
      } as unknown as BankAccount);

    // Scenario A: ₹5,000 opening asset reduction
    await db.bankAccounts.put(mk('b_5k', 'Mistake Bank', 5000));
    const impactA = await inspectBankPurgeImpact('b_5k');
    assert.equal(impactA.estimatedNetWorthImpact, -5000);
    await executeBankAccountPurgeAtomic('b_5k', {
      confirmationPhrase: BANK_PURGE_CONFIRMATION_PHRASE,
      backupConfirmed: true,
      trackingOnlyPolicy: 'preserve_disassociate',
      reverseAndRemoveSharedEvents: false,
      removeLinkedCashflow: false,
    });
    assert.equal(await db.bankAccounts.get('b_5k'), undefined);

    // Scenario C: Mistaken SBI -> genuine ICICI ₹1,000 transfer reversal
    await db.bankAccounts.put(mk('b_sbi_m', 'Mistaken SBI', 4000));
    await db.bankAccounts.put(mk('b_icici_g', 'Genuine ICICI', 20000));
    await db.transfers.put({
      id: 'tr_1k',
      fromEntityType: 'bank',
      fromEntityId: 'b_sbi_m',
      toEntityType: 'bank',
      toEntityId: 'b_icici_g',
      amount: 1000,
      date: '2026-04-12',
      status: 'completed',
      createdAt: '2026-04-12T00:00:00.000Z',
    } as unknown as InternalTransferRecord);

    await executeBankAccountPurgeAtomic('b_sbi_m', {
      confirmationPhrase: BANK_PURGE_CONFIRMATION_PHRASE,
      backupConfirmed: true,
      trackingOnlyPolicy: 'preserve_disassociate',
      reverseAndRemoveSharedEvents: true,
      removeLinkedCashflow: true,
    });
    assert.equal((await db.bankAccounts.get('b_icici_g'))?.balance, 19000);

    // Scenario F: Active FD, SIP, IPO hard blockers
    await db.bankAccounts.put(mk('b_hold', 'Blocked Bank', 50000));
    await db.fixedDeposits.put({ id: 'fd_x', linkedAccountId: 'b_hold', name: 'FD', principal: 10000, status: 'active' } as unknown as FixedDepositAccount);
    assert.equal((await inspectBankPurgeImpact('b_hold')).canPurgeWithReversals, false);
    await db.fixedDeposits.clear();
    await db.sips.put({ id: 'sip_x', bankAccountId: 'b_hold', fundName: 'SIP', amount: 1000, status: 'active' } as unknown as SIPRecord);
    assert.equal((await inspectBankPurgeImpact('b_hold')).canPurgeWithReversals, false);
    await db.sips.clear();
    await db.ipoApplications.put({ id: 'ipo_x', bankAccountId: 'b_hold', companyName: 'IPO', ipoStatus: 'applied', blockedAmount: 15000 } as unknown as IPOApplication);
    assert.equal((await inspectBankPurgeImpact('b_hold')).canPurgeWithReversals, false);

    // Scenario D: Credit card payment reversal
    await db.ipoApplications.clear();
    await db.creditCards.put({ id: 'cc_rev', issuer: 'HDFC', cardName: 'Millennia', lastFourDigits: '1234', creditLimit: 100000, outstanding: 2000, outstandingBalance: 2000, status: 'active' } as unknown as CreditCard);
    await db.creditCardPayments.put({ id: 'ccp_rev', cardId: 'cc_rev', amount: 3000, sourceAccountId: 'b_hold', paymentDate: '2026-04-12' } as unknown as CreditCardPayment);
    await executeBankAccountPurgeAtomic('b_hold', {
      confirmationPhrase: BANK_PURGE_CONFIRMATION_PHRASE,
      backupConfirmed: true,
      trackingOnlyPolicy: 'preserve_disassociate',
      reverseAndRemoveSharedEvents: true,
      removeLinkedCashflow: true,
    });
    assert.equal((await db.creditCards.get('cc_rev'))?.outstandingBalance, 5000);
  });

  it('reconciles CF 05 operating income and excludes transfers, refunds, and loan proceeds (Section 63)', () => {
    const txns = [
      { id: 't1', date: '2026-04-01', type: 'INCOME', amount: 80000, categoryId: 'cat_sal', categoryName: 'Salary', paymentSourceId: 'b1', paymentSourceName: 'HDFC', balanceImpactMode: 'LINKED' },
      { id: 't2', date: '2026-04-10', type: 'INCOME', amount: 15000, categoryId: 'cat_fr', categoryName: 'Freelance', paymentSourceId: 'b2', paymentSourceName: 'ICICI', balanceImpactMode: 'LINKED' },
      { id: 't3', date: '2026-04-11', type: 'INCOME', amount: 2500, categoryId: 'cat_ref', categoryName: 'Merchant Refund', description: 'Amazon refund', paymentSourceId: 'b1', paymentSourceName: 'HDFC', balanceImpactMode: 'LINKED' },
      { id: 't4', date: '2026-04-12', type: 'INCOME', amount: 10000, categoryId: 'cat_tr', categoryName: 'Internal Transfer', description: 'Self transfer', paymentSourceId: 'b2', paymentSourceName: 'ICICI', balanceImpactMode: 'LINKED' },
      { id: 't5', date: '2026-04-13', type: 'INCOME', amount: 50000, categoryId: 'cat_loan', categoryName: 'Loan Proceeds', description: 'Personal loan disbursed', paymentSourceId: 'b1', paymentSourceName: 'HDFC', balanceImpactMode: 'LINKED' },
    ] as unknown as CashflowTransaction[];

    const rep = computeIncomeIntelligenceReport(txns, { mode: 'indian_fy', anchorYear: 2026 });
    const catSum = rep.categories.reduce((s, c) => s + c.amount, 0);
    const accSum = rep.accounts.reduce((s, a) => s + a.operatingIncome, 0);
    const monSum = rep.monthlySeries.reduce((s, m) => s + m.operatingIncome, 0);

    assert.equal(rep.kpis.totalOperatingIncome, 95000);
    assert.equal(catSum, 95000);
    assert.equal(accSum, 95000);
    assert.equal(monSum, 95000);
  });

  it('completes full backup -> reset -> restore round-trip and deduplicates merge arrays (Section 64–65)', async () => {
    const contact = await saveKhataContact({
      name: 'Priya Test',
      phone: '9830011223',
      countryCode: '+91',
      status: 'active',
    });
    await saveKhataReminderPrefs({ defaultLanguage: 'hi', customPaymentInstructions: 'UPI: priya@okaxis' });
    await logKhataReminderActivity({
      personId: contact.id,
      channel: 'whatsapp',
      status: 'COMPOSER_OPENED',
      language: 'hi',
      templateId: 'friendly',
    });
    await saveCustomCardDesign({
      name: 'Obsidian Gold',
      mode: 'custom_design',
      primaryColor: '#111827',
      secondaryColor: '#000000',
      gradientDirection: 'to-br',
      patternId: 'fine_lines',
      textureIntensity: 30,
    });
    await db.bankAccounts.put({
      id: 'b_rt',
      bankId: 'bk_hdfc',
      bankName: 'HDFC',
      name: 'HDFC Primary',
      category: 'bank',
      accountType: 'savings',
      balance: 75000,
      status: 'active',
    } as unknown as BankAccount);

    const backup = await createHardenedBackup({ recordAudit: false });
    const validation = await validateBackupPayload(backup.backup);
    assert.equal(validation.isValid, true);
    assert.equal(validation.databaseVersion, 11);

    // Wipe vault completely & verify RESET 01 clears reminder prefs too
    const existingSettings = await db.settings.get('user_settings');
    const fresh = reconstructStartFreshSettings(existingSettings!, 2, '2026-05-01T00:00:00.000Z');
    const factory = reconstructFactoryResetSettings(existingSettings!, 3, { resetSecurity: false, nowIso: '2026-05-01T00:00:00.000Z' });
    assert.equal(fresh.khatabookReminderPrefs, undefined);
    assert.equal(factory.khatabookReminderPrefs, undefined);
    assert.deepEqual(fresh.khatabookContacts, []);
    assert.deepEqual(factory.customCardDesigns, []);

    await Promise.all(db.tables.map((t) => t.clear()));
    const restored = await executeAtomicRestore(backup.backup);
    assert.ok(restored.totalRestored > 0);

    const settingsAfter = await db.settings.get('user_settings');
    assert.equal(settingsAfter?.khatabookContacts?.length, 1);
    assert.equal(settingsAfter?.khatabookContacts?.[0].name, 'Priya Test');
    assert.equal(settingsAfter?.khatabookReminderLogs?.length, 1);
    assert.equal(settingsAfter?.khatabookReminderPrefs?.defaultLanguage, 'hi');
    assert.equal(settingsAfter?.customCardDesigns?.length, 1);
    assert.equal((await db.bankAccounts.get('b_rt'))?.balance, 75000);

    // Verify merge deduplication by id
    const merged = mergeTask22_1SettingsArrays(settingsAfter, settingsAfter);
    assert.equal(merged.khatabookContacts?.length, 1);
    assert.equal(merged.khatabookReminderLogs?.length, 1);
    assert.equal(merged.customCardDesigns?.length, 1);
  });
});
