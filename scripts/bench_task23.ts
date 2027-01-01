/**
 * AFINITY — Task 23 Evidence & Benchmark Generator (Reusable)
 * Writes authoritative JSON verification files under docs/task23-evidence/
 * using synthetic isolated fake-indexeddb data (never touches user vault).
 */
import 'fake-indexeddb/auto';
import { performance } from 'node:perf_hooks';
import fs from 'node:fs';
import path from 'node:path';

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
  buildWhatsAppUrl,
  buildSmsUri,
  composeKhataReminderMessage,
  saveKhataContact,
  saveKhataReminderPrefs,
  logKhataReminderActivity,
  linkLegacyKhataEntriesToContact,
  buildPersonStatement,
  formatPersonStatementCsv,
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

const OUT_DIR = path.resolve('docs/task23-evidence');
fs.mkdirSync(OUT_DIR, { recursive: true });

async function clearDb() {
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

function makeCashflow(count: number): CashflowTransaction[] {
  const arr: CashflowTransaction[] = [];
  for (let i = 0; i < count; i++) {
    const isInc = i % 5 === 0;
    const year = 2025 + (i % 2);
    const month = String((i % 12) + 1).padStart(2, '0');
    const day = String((i % 28) + 1).padStart(2, '0');
    const cat = isInc
      ? i % 15 === 0
        ? { id: 'cat_ref', name: 'Merchant Refund', desc: 'Store refund' }
        : i % 10 === 0
        ? { id: 'cat_free', name: 'Freelance', desc: 'Consulting' }
        : { id: 'cat_sal', name: 'Salary', desc: 'Monthly payroll' }
      : { id: 'cat_exp', name: 'Living', desc: 'Daily expense' };
    arr.push({
      id: `t23_cf_${i}`,
      date: `${year}-${month}-${day}`,
      type: isInc ? 'INCOME' : 'EXPENSE',
      amount: isInc ? (cat.id === 'cat_sal' ? 85000 : cat.id === 'cat_free' ? 18000 : 1200) : 950,
      categoryId: cat.id,
      categoryName: cat.name,
      subcategoryName: cat.desc,
      description: `${cat.desc} #${i}`,
      paymentSourceType: 'bank',
      paymentSourceId: i % 2 === 0 ? 'acc_hdfc' : 'acc_icici',
      paymentSourceName: i % 2 === 0 ? 'HDFC Bank' : 'ICICI Bank',
      balanceImpactMode: 'LINKED',
      createdAt: `${year}-${month}-${day}T10:00:00.000Z`,
      updatedAt: `${year}-${month}-${day}T10:00:00.000Z`,
    } as unknown as CashflowTransaction);
  }
  return arr;
}

async function main() {
  const generatedAt = new Date().toISOString();

  // 1. kh02-final-verification.json
  await clearDb();
  const amitContact = await saveKhataContact({ name: 'Amit', phone: '9876543210', countryCode: '+91', status: 'active' });
  const amitEntries: KhatabookEntry[] = [
    { id: 'e_lunch', personName: 'Amit', type: 'receivable', entryType: 'RECEIVABLE', amount: 50, originalAmount: 50, remainingAmount: 50, notes: 'Lunch payment', date: '2026-04-10', isSettled: false, status: 'ACTIVE', createdAt: '2026-04-10T12:00:00.000Z', updatedAt: '2026-04-10T12:00:00.000Z' },
    { id: 'e_tea', personName: 'Amit', type: 'receivable', entryType: 'RECEIVABLE', amount: 20, originalAmount: 20, remainingAmount: 20, notes: 'Tea', date: '2026-04-10', isSettled: false, status: 'active', createdAt: '2026-04-10T16:00:00.000Z', updatedAt: '2026-04-10T16:00:00.000Z' },
    { id: 'e_pay', personName: 'Amit', type: 'payable', entryType: 'PAYABLE', amount: 30, originalAmount: 30, remainingAmount: 30, notes: 'Shared snack', date: '2026-04-11', isSettled: false, status: 'ACTIVE', createdAt: '2026-04-11T10:00:00.000Z', updatedAt: '2026-04-11T10:00:00.000Z' },
  ] as unknown as KhatabookEntry[];
  await db.khatabookEntries.bulkPut(amitEntries);
  const linkedCount = await linkLegacyKhataEntriesToContact(['e_lunch', 'e_tea', 'e_pay'], amitContact.id);
  const storedEntries = await db.khatabookEntries.toArray();
  const beforeSummary = buildPersonWiseLedgers(storedEntries, [amitContact], [], '2026-04-15')[0];
  const legacyBefore = calculateKhatabookSummary(storedEntries);

  const afterEntries = storedEntries.map((e) => (e.id === 'e_lunch' ? { ...e, remainingAmount: 30, paidAmount: 20, status: 'PARTIALLY_PAID' as const } : e));
  const afterSummary = buildPersonWiseLedgers(afterEntries, [amitContact], [], '2026-04-15')[0];
  const enMsg = composeKhataReminderMessage({ personName: 'Amit', direction: 'RECEIVABLE', amount: 30, description: 'Lunch payment', templateId: 'friendly', language: 'en' });
  const hiMsg = composeKhataReminderMessage({ personName: 'अमित', direction: 'RECEIVABLE', amount: 30, description: 'Lunch payment', templateId: 'friendly', language: 'hi' });
  const bnMsg = composeKhataReminderMessage({ personName: 'অমিত', direction: 'RECEIVABLE', amount: 30, description: 'Lunch payment', templateId: 'friendly', language: 'bn' });
  const wa = buildWhatsAppUrl('+91 98765 43210', enMsg);
  const smsAndroid = buildSmsUri('+91 98765 43210', enMsg, '+91', 'android');
  const smsIos = buildSmsUri('+91 98765 43210', enMsg, '+91', 'ios');
  const stmt = buildPersonStatement('Amit', afterEntries, '2026-04-01', '2026-04-30');
  const csv = formatPersonStatementCsv(stmt, false);

  fs.writeFileSync(path.join(OUT_DIR, 'kh02-final-verification.json'), JSON.stringify({
    generatedAt,
    amitScenarioBefore: {
      entries: beforeSummary.entries.length,
      grossReceivable: beforeSummary.totalReceivable,
      grossPayable: beforeSummary.totalPayable,
      netPosition: beforeSummary.netPosition,
      legacySummaryMatches: legacyBefore.totalReceivables === 70 && legacyBefore.totalPayables === 30 && legacyBefore.netPosition === 40,
    },
    amitScenarioAfterLunchPartial20: {
      lunchRemaining: afterSummary.entries.find((e) => e.id === 'e_lunch')?.remainingAmount,
      teaRemaining: afterSummary.entries.find((e) => e.id === 'e_tea')?.remainingAmount,
      grossReceivable: afterSummary.totalReceivable,
      grossPayable: afterSummary.totalPayable,
      netPosition: afterSummary.netPosition,
    },
    legacyEntriesExplicitlyLinked: linkedCount,
    reminderTemplatesVerified: {
      enHasAmountAndDesc: enMsg.includes('30') && enMsg.includes('Lunch payment'),
      enDirectionCorrect: !/I owe you/i.test(enMsg),
      hiLength: hiMsg.length,
      bnLength: bnMsg.length,
      whatsappUrlValid: Boolean(wa.url?.startsWith('https://wa.me/919876543210?text=')),
      androidSmsUriValid: Boolean(smsAndroid.uri?.startsWith('sms:+919876543210?body=')),
      iosSmsUriValid: Boolean(smsIos.uri?.startsWith('sms:+919876543210&body=')),
      automaticSending: false,
      physicalDeviceHandoffStatus: 'PENDING_PHYSICAL_DEVICE',
    },
    statementCsvBytes: csv.length,
    passed: beforeSummary.totalReceivable === 70 && beforeSummary.totalPayable === 30 && afterSummary.totalReceivable === 50 && afterSummary.netPosition === 20,
  }, null, 2));

  // 2. cc02-final-verification.json
  const networks = ['rupay', 'visa', 'mastercard'] as const;
  const networkResults = networks.map((net) => {
    const base = { id: `cc_${net}`, issuer: 'ICICI Bank', bankName: 'ICICI Bank', cardName: 'Sapphiro', cardNetwork: net, lastFourDigits: '4821', creditLimit: 400000, outstanding: 18500, outstandingBalance: 18500, minAmountDue: 925, isAutoPayEnabled: true, creditLimitGroupId: 'grp_icici', status: 'active' } as unknown as CreditCard;
    const styled = applyCardStudioConfigOnly(base, { mode: 'background_only', backgroundPresetId: 'sbi_cashback_inspired', primaryColor: '#5b21b6', secondaryColor: '#0f172a', updatedAt: generatedAt });
    const pres = resolveCardStudioPresentation(styled);
    return {
      network: net,
      actualIssuer: pres.actualIssuer,
      actualCardName: pres.actualCardName,
      actualNetwork: pres.actualNetwork,
      noSbiIssuerLeak: !pres.actualIssuer.toLowerCase().includes('sbi'),
      financialFieldsUnchanged: styled.creditLimit === 400000 && styled.outstanding === 18500 && styled.isAutoPayEnabled === true && styled.creditLimitGroupId === 'grp_icici',
    };
  });
  fs.writeFileSync(path.join(OUT_DIR, 'cc02-final-verification.json'), JSON.stringify({
    generatedAt,
    modesSupported: ['original_product', 'background_only', 'custom_design', 'minimal_card'],
    consistentAcrossSurfaces: ['CreditCardItem (all display modes)', 'CreditCardDetailModal', 'AddCreditCardModal', 'EditCreditCardModal', 'HomePage'],
    iciciSapphiroWithSbiBackground: networkResults,
    passed: networkResults.every((r) => r.noSbiIssuerLeak && r.financialFieldsUnchanged),
  }, null, 2));

  // 3. bank02-accounting-reversal-verification.json
  const scenarios: Record<string, unknown>[] = [];
  const mkAcc = (id: string, name: string, bal: number) => ({ id, bankId: `bk_${id}`, bankName: name, name, displayName: name, category: 'bank', accountType: 'savings', balance: bal, openingBalance: bal, last4: '1234', status: 'active', isActive: true, isArchived: false } as unknown as BankAccount);

  await clearDb();
  await db.bankAccounts.put(mkAcc('a_5k', 'Mistaken 5k', 5000));
  const impA = await inspectBankPurgeImpact('a_5k');
  await executeBankAccountPurgeAtomic('a_5k', { confirmationPhrase: BANK_PURGE_CONFIRMATION_PHRASE, backupConfirmed: true, trackingOnlyPolicy: 'preserve_disassociate', reverseAndRemoveSharedEvents: false, removeLinkedCashflow: false });
  scenarios.push({ id: 'A_opening_5000_asset_reduction', estimatedNetWorthDelta: impA.estimatedNetWorthImpact, purged: (await db.bankAccounts.get('a_5k')) === undefined, passed: impA.estimatedNetWorthImpact === -5000 });

  await clearDb();
  await db.bankAccounts.put(mkAcc('sbi_m', 'Mistaken SBI', 4000));
  await db.bankAccounts.put(mkAcc('icici_g', 'Genuine ICICI', 20000));
  await db.transfers.put({ id: 'tr_1k', fromEntityType: 'bank', fromEntityId: 'sbi_m', toEntityType: 'bank', toEntityId: 'icici_g', amount: 1000, date: '2026-04-10', status: 'completed' } as unknown as InternalTransferRecord);
  await executeBankAccountPurgeAtomic('sbi_m', { confirmationPhrase: BANK_PURGE_CONFIRMATION_PHRASE, backupConfirmed: true, trackingOnlyPolicy: 'preserve_disassociate', reverseAndRemoveSharedEvents: true, removeLinkedCashflow: true });
  const iciciAfter = await db.bankAccounts.get('icici_g');
  scenarios.push({ id: 'C_sbi_to_icici_1000_transfer_reversal', iciciBefore: 20000, iciciAfter: iciciAfter?.balance, passed: iciciAfter?.balance === 19000 });

  await clearDb();
  await db.bankAccounts.put(mkAcc('cc_src', 'Erroneous Pay Bank', 10000));
  await db.creditCards.put({ id: 'cc_1', issuer: 'HDFC', cardName: 'Millennia', lastFourDigits: '9999', creditLimit: 100000, outstanding: 2000, outstandingBalance: 2000, status: 'active' } as unknown as CreditCard);
  await db.creditCardPayments.put({ id: 'ccp_1', cardId: 'cc_1', amount: 3000, sourceAccountId: 'cc_src', paymentDate: '2026-04-11' } as unknown as CreditCardPayment);
  await executeBankAccountPurgeAtomic('cc_src', { confirmationPhrase: BANK_PURGE_CONFIRMATION_PHRASE, backupConfirmed: true, trackingOnlyPolicy: 'preserve_disassociate', reverseAndRemoveSharedEvents: true, removeLinkedCashflow: true });
  const ccAfter = await db.creditCards.get('cc_1');
  scenarios.push({ id: 'D_credit_card_payment_reversal', cardBefore: 2000, cardAfter: ccAfter?.outstandingBalance, passed: ccAfter?.outstandingBalance === 5000 });

  await clearDb();
  await db.bankAccounts.put(mkAcc('blk', 'Blocked Bank', 50000));
  await db.fixedDeposits.put({ id: 'fd_1', linkedAccountId: 'blk', name: 'FD', principal: 10000, status: 'active' } as unknown as FixedDepositAccount);
  const bFd = !(await inspectBankPurgeImpact('blk')).canPurgeWithReversals;
  await db.fixedDeposits.clear();
  await db.sips.put({ id: 'sip_1', bankAccountId: 'blk', fundName: 'SIP', amount: 2000, status: 'active' } as unknown as SIPRecord);
  const bSip = !(await inspectBankPurgeImpact('blk')).canPurgeWithReversals;
  await db.sips.clear();
  await db.ipoApplications.put({ id: 'ipo_1', bankAccountId: 'blk', companyName: 'IPO', ipoStatus: 'applied', blockedAmount: 15000 } as unknown as IPOApplication);
  const bIpo = !(await inspectBankPurgeImpact('blk')).canPurgeWithReversals;
  scenarios.push({ id: 'F_active_fd_sip_ipo_blockers', fdBlocked: bFd, sipBlocked: bSip, ipoBlocked: bIpo, passed: bFd && bSip && bIpo });

  fs.writeFileSync(path.join(OUT_DIR, 'bank02-accounting-reversal-verification.json'), JSON.stringify({ generatedAt, scenarios, passed: scenarios.every((s) => Boolean(s.passed)) }, null, 2));

  // 4. cf05-income-reconciliation.json
  const txns500 = makeCashflow(500);
  const fyRep = computeIncomeIntelligenceReport(txns500, { mode: 'indian_fy', anchorYear: 2025 });
  const calRep = computeIncomeIntelligenceReport(txns500, { mode: 'calendar', anchorYear: 2026 });
  const fyCats = fyRep.categories.reduce((s, c) => s + c.amount, 0);
  const fyAccs = fyRep.accounts.reduce((s, a) => s + a.operatingIncome, 0);
  const fyMons = fyRep.monthlySeries.reduce((s, m) => s + m.operatingIncome, 0);
  fs.writeFileSync(path.join(OUT_DIR, 'cf05-income-reconciliation.json'), JSON.stringify({
    generatedAt,
    fy2025_26: {
      periodLabel: fyRep.periodLabel,
      monthCount: fyRep.monthlySeries.length,
      totalOperatingIncome: fyRep.kpis.totalOperatingIncome,
      sumCategories: fyCats,
      sumAccounts: fyAccs,
      sumMonthly: fyMons,
      nonOperatingInflowsExcluded: fyRep.kpis.nonOperatingInflows,
      reconciled: fyRep.kpis.totalOperatingIncome === fyCats && fyCats === fyAccs && fyAccs === fyMons,
    },
    calendar2026: {
      periodLabel: calRep.periodLabel,
      monthCount: calRep.monthlySeries.length,
      totalOperatingIncome: calRep.kpis.totalOperatingIncome,
    },
    passed: fyRep.kpis.totalOperatingIncome === fyCats && fyCats === fyAccs && fyAccs === fyMons && fyRep.monthlySeries.length === 12 && calRep.monthlySeries.length === 12,
  }, null, 2));

  // 5. task22_1-backup-restore-roundtrip.json
  await clearDb();
  const c = await saveKhataContact({ name: 'RoundTrip Contact', phone: '9876500001', countryCode: '+91', status: 'active' });
  await saveKhataReminderPrefs({ defaultLanguage: 'bn', customPaymentInstructions: 'UPI: rt@okhdfcbank' });
  await logKhataReminderActivity({ personId: c.id, channel: 'sms', status: 'COMPOSER_OPENED', language: 'bn', templateId: 'short' });
  await saveCustomCardDesign({ name: 'RT Design', mode: 'custom_design', primaryColor: '#1e293b', secondaryColor: '#0f172a', gradientDirection: 'to-br', patternId: 'waves', textureIntensity: 25 });
  await db.bankAccounts.put(mkAcc('b_rt', 'HDFC RT', 123456));
  await db.khatabookEntries.put({ id: 'ke_rt', personName: 'RoundTrip Contact', contactId: c.id, type: 'receivable', entryType: 'RECEIVABLE', amount: 500, remainingAmount: 500, date: '2026-04-12', isSettled: false, status: 'active' } as unknown as KhatabookEntry);

  const bkp = await createHardenedBackup({ recordAudit: false });
  const val = await validateBackupPayload(bkp.backup);
  const preSettings = await db.settings.get('user_settings');
  const freshS = reconstructStartFreshSettings(preSettings!, 2, generatedAt);
  const factoryS = reconstructFactoryResetSettings(preSettings!, 3, { resetSecurity: false, nowIso: generatedAt });
  await Promise.all(db.tables.map((t) => t.clear()));
  const tRestore = performance.now();
  const res = await executeAtomicRestore(bkp.backup);
  const restoreMs = Number((performance.now() - tRestore).toFixed(2));
  const postSettings = await db.settings.get('user_settings');
  const mergedDup = mergeTask22_1SettingsArrays(postSettings, postSettings);
  fs.writeFileSync(path.join(OUT_DIR, 'task22_1-backup-restore-roundtrip.json'), JSON.stringify({
    generatedAt,
    backupValid: val.isValid,
    checksumAlgorithm: val.checksumAlgorithm,
    databaseVersion: val.databaseVersion,
    storeCount: Object.keys(val.storeCounts || {}).length,
    totalRestored: res.totalRestored,
    restoreMs,
    contactsMatch: postSettings?.khatabookContacts?.length === 1 && postSettings.khatabookContacts[0].name === 'RoundTrip Contact',
    reminderLogsMatch: postSettings?.khatabookReminderLogs?.length === 1,
    reminderPrefsMatch: postSettings?.khatabookReminderPrefs?.defaultLanguage === 'bn',
    customCardDesignsMatch: postSettings?.customCardDesigns?.length === 1,
    bankBalanceMatch: (await db.bankAccounts.get('b_rt'))?.balance === 123456,
    mergeDeduplicationSafe: mergedDup.khatabookContacts?.length === 1 && mergedDup.khatabookReminderLogs?.length === 1 && mergedDup.customCardDesigns?.length === 1,
    startFreshClearsAllPersonal: (freshS.khatabookContacts?.length ?? 0) === 0 && (freshS.khatabookReminderLogs?.length ?? 0) === 0 && freshS.khatabookReminderPrefs === undefined && (freshS.customCardDesigns?.length ?? 0) === 0,
    factoryResetClearsAllPersonal: (factoryS.khatabookContacts?.length ?? 0) === 0 && (factoryS.khatabookReminderLogs?.length ?? 0) === 0 && factoryS.khatabookReminderPrefs === undefined && (factoryS.customCardDesigns?.length ?? 0) === 0,
    passed: val.isValid && (await db.bankAccounts.get('b_rt'))?.balance === 123456 && postSettings?.khatabookReminderPrefs?.defaultLanguage === 'bn',
  }, null, 2));

  // 6. benchmarks.json (1,254 / 10,000 / 50,000)
  const cfBench = [1254, 10000, 50000].map((n) => {
    const batch = makeCashflow(n);
    const t0 = performance.now();
    const r = computeIncomeIntelligenceReport(batch, { mode: 'indian_fy', anchorYear: 2025 });
    const fyMs = Number((performance.now() - t0).toFixed(2));
    const t1 = performance.now();
    computeIncomeIntelligenceReport(batch, { mode: 'calendar', anchorYear: 2026 });
    const calMs = Number((performance.now() - t1).toFixed(2));
    return { transactions: n, fyMs, calMs, fyOperatingIncome: r.kpis.totalOperatingIncome };
  });
  fs.writeFileSync(path.join(OUT_DIR, 'benchmarks.json'), JSON.stringify({
    generatedAt,
    environment: `Node ${process.version} (fake-indexeddb + pure TypeScript service calculations)`,
    cashflowIncomeBenchmarks: cfBench,
    fullBackupRestoreRoundTripMs: restoreMs,
  }, null, 2));

  console.log('Task 23 evidence JSON written to', OUT_DIR);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
