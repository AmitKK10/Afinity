import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import 'fake-indexeddb/auto';

import {
  sanitizeIPODisplayMode,
  sanitizeSIPDisplayMode,
  VALID_IPO_DISPLAY_MODES,
  VALID_SIP_DISPLAY_MODES,
} from '../src/utils/ipoSipDisplayPrefs';
import { sipSafetyService } from '../src/services/sipSafetyService';
import { formatRupee, setGlobalDisplayPreferences } from '../src/utils/formatters';
import { db } from '../src/services/db';
import { repository } from '../src/services/repository';
import type { BankAccount, SIPRecord } from '../src/types';

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
}

function makeBank(overrides: Partial<BankAccount> = {}): BankAccount {
  const now = new Date().toISOString();
  return {
    id: overrides.id || 'bank-test-1',
    name: overrides.name || 'Test Bank',
    displayName: overrides.displayName || 'HDFC Savings',
    bankName: overrides.bankName || 'HDFC Bank',
    institutionName: overrides.institutionName || 'HDFC Bank',
    accountType: overrides.accountType || 'savings',
    balance: overrides.balance ?? 50000,
    currency: 'INR',
    last4: overrides.last4 || '4321',
    accountNumberMasked: overrides.accountNumberMasked || '•••• 4321',
    status: overrides.status || 'active',
    category: overrides.category || 'bank',
    lastUpdated: overrides.lastUpdated || now,
    createdAt: now,
    updatedAt: now,
  };
}

function makeSIP(overrides: Partial<SIPRecord> = {}): SIPRecord {
  const now = new Date().toISOString();
  return {
    id: overrides.id || 'sip-test-1',
    name: overrides.name || overrides.fundName || 'Test Index Fund',
    fundName: overrides.fundName || 'Test Index Fund',
    amount: overrides.amount ?? 5000,
    deductionDay: overrides.deductionDay ?? 10,
    frequency: overrides.frequency || 'monthly',
    bankAccountId: overrides.bankAccountId ?? 'bank-test-1',
    bankName: overrides.bankName ?? 'HDFC Bank',
    sipStatus: overrides.sipStatus || 'active',
    status: overrides.status || 'active',
    createdAt: now,
    updatedAt: now,
  };
}

test('UI 07 — IPO & SIP display preference sanitizers reject invalid inputs safely', () => {
  assert.deepEqual([...VALID_IPO_DISPLAY_MODES], ['dossiers', 'timeline', 'ledger']);
  assert.deepEqual([...VALID_SIP_DISPLAY_MODES], ['planner', 'schedule', 'bank_safety']);

  assert.equal(sanitizeIPODisplayMode('dossiers'), 'dossiers');
  assert.equal(sanitizeIPODisplayMode('timeline'), 'timeline');
  assert.equal(sanitizeIPODisplayMode('ledger'), 'ledger');
  assert.equal(sanitizeIPODisplayMode('invalid'), 'dossiers');
  assert.equal(sanitizeIPODisplayMode(null), 'dossiers');
  assert.equal(sanitizeIPODisplayMode(123), 'dossiers');

  assert.equal(sanitizeSIPDisplayMode('planner'), 'planner');
  assert.equal(sanitizeSIPDisplayMode('schedule'), 'schedule');
  assert.equal(sanitizeSIPDisplayMode('bank_safety'), 'bank_safety');
  assert.equal(sanitizeSIPDisplayMode('cards'), 'planner');
  assert.equal(sanitizeSIPDisplayMode(undefined), 'planner');
});

test('UI 07 — IPO ASBA create blocks bank funds, excludes from net worth, and delete releases lien', async () => {
  await db.bankAccounts.clear();
  await db.ipoApplications.clear();
  await db.investmentHoldings.clear();

  const bank = makeBank({ id: 'bank-ipo-1', balance: 50000, displayName: 'ASBA Bank' });
  await db.bankAccounts.add(bank);

  const created = await repository.createIPOApplication({
    name: 'Acme Energy IPO',
    companyName: 'Acme Energy Ltd',
    symbol: 'ACME',
    bidPrice: 100,
    lotsApplied: 2,
    sharesPerLot: 50,
    blockedAmount: 10000,
    applicationAmount: 10000,
    ipoStatus: 'applied',
    applicationDate: '2026-12-20',
    allotmentDate: '2026-12-28',
    bankUsed: 'ASBA Bank',
    bankAccountId: bank.id,
    status: 'active',
    includeInNetWorth: false,
  });

  assert.equal(created.includeInNetWorth, false);
  assert.equal(created.isDeductedFromBank, true);
  const bankAfterApply = await db.bankAccounts.get(bank.id);
  assert.equal(bankAfterApply?.balance, 40000);

  await repository.deleteIPOApplication(created.id);
  const bankAfterDelete = await db.bankAccounts.get(bank.id);
  assert.equal(bankAfterDelete?.balance, 50000);
});

test('UI 07 — IPO partial allotment refunds unallotted funds and prevents duplicate holding conversion', async () => {
  await db.bankAccounts.clear();
  await db.ipoApplications.clear();
  await db.investmentHoldings.clear();

  const bank = makeBank({ id: 'bank-ipo-2', balance: 60000, displayName: 'ICICI ASBA' });
  await db.bankAccounts.add(bank);

  const ipo = await repository.createIPOApplication({
    name: 'Nova Tech IPO',
    companyName: 'Nova Tech Ltd',
    symbol: 'NOVATECH',
    bidPrice: 200,
    lotsApplied: 2,
    sharesPerLot: 50,
    blockedAmount: 20000,
    applicationAmount: 20000,
    ipoStatus: 'applied',
    applicationDate: '2026-12-18',
    allotmentDate: '2026-12-25',
    bankUsed: 'ICICI ASBA',
    bankAccountId: bank.id,
    status: 'active',
  });

  assert.equal((await db.bankAccounts.get(bank.id))?.balance, 40000);

  // Partial allotment: 1 lot (50 shares @ 200 = 10,000), refund 10,000
  const updated = await repository.updateIPOApplication(ipo.id, {
    ipoStatus: 'allotted',
    allottedLots: 1,
    allottedQuantity: 50,
    allottedPrice: 200,
    allottedAmount: 10000,
  });

  assert.equal(updated.blockedAmount, 0);
  assert.equal(updated.refundAmount, 10000);
  assert.equal(updated.allottedQuantity, 50);
  assert.ok(updated.convertedHoldingId, 'Should create a linked holding on allotment');
  assert.equal((await db.bankAccounts.get(bank.id))?.balance, 50000);

  const holdingsAfterFirst = await db.investmentHoldings.toArray();
  assert.equal(holdingsAfterFirst.length, 1);
  assert.equal(holdingsAfterFirst[0].investedAmount, 10000);

  // Update status to listed -> must NOT create a duplicate holding or double refund
  await repository.updateIPOApplication(ipo.id, {
    ipoStatus: 'listed',
    listingDate: '2026-12-29',
  });

  const holdingsAfterSecond = await db.investmentHoldings.toArray();
  assert.equal(holdingsAfterSecond.length, 1);
  assert.equal((await db.bankAccounts.get(bank.id))?.balance, 50000);
});

test('UI 07 — IPO non-allotted / refunded releases full blocked amount exactly once', async () => {
  await db.bankAccounts.clear();
  await db.ipoApplications.clear();

  const bank = makeBank({ id: 'bank-ipo-3', balance: 30000, displayName: 'Axis ASBA' });
  await db.bankAccounts.add(bank);

  const ipo = await repository.createIPOApplication({
    name: 'Zenith Infra IPO',
    companyName: 'Zenith Infra Ltd',
    symbol: 'ZENITH',
    bidPrice: 150,
    lotsApplied: 1,
    sharesPerLot: 100,
    blockedAmount: 15000,
    applicationAmount: 15000,
    ipoStatus: 'applied',
    applicationDate: '2026-12-10',
    allotmentDate: '2026-12-15',
    bankUsed: 'Axis ASBA',
    bankAccountId: bank.id,
    status: 'active',
  });

  assert.equal((await db.bankAccounts.get(bank.id))?.balance, 15000);

  await repository.updateIPOApplication(ipo.id, { ipoStatus: 'not_allotted' });
  assert.equal((await db.bankAccounts.get(bank.id))?.balance, 30000);

  // Repeated transition to refunded must NOT double-refund
  await repository.updateIPOApplication(ipo.id, { ipoStatus: 'refunded' });
  assert.equal((await db.bankAccounts.get(bank.id))?.balance, 30000);
});

test('UI 07 — SIP safety evaluator detects funded, low-buffer, critical shortfall, paused, and unlinked states accurately', () => {
  const refDate = new Date('2026-12-10T00:00:00Z');
  const banks: BankAccount[] = [
    makeBank({ id: 'b-rich', balance: 50000, displayName: 'HDFC Primary' }),
    makeBank({ id: 'b-tight', balance: 5500, displayName: 'ICICI Tight' }),
    makeBank({ id: 'b-low', balance: 2000, displayName: 'SBI Short' }),
  ];

  const sips: SIPRecord[] = [
    makeSIP({ id: 's-safe', fundName: 'Safe Index Fund', amount: 5000, bankAccountId: 'b-rich', deductionDay: 12 }),
    makeSIP({ id: 's-tight', fundName: 'Low Buffer Fund', amount: 5000, bankAccountId: 'b-tight', deductionDay: 15 }),
    makeSIP({ id: 's-short', fundName: 'Shortfall Midcap', amount: 5000, bankAccountId: 'b-low', deductionDay: 11 }),
    makeSIP({ id: 's-paused', fundName: 'Paused Smallcap', amount: 10000, bankAccountId: 'b-low', sipStatus: 'stopped', deductionDay: 14 }),
    makeSIP({ id: 's-unlinked', fundName: 'Unlinked Fund', amount: 3000, bankAccountId: '', bankName: '', deductionDay: 18 }),
  ];

  const report = sipSafetyService.evaluatePaymentSafety(sips, banks, refDate);
  const byId = new Map(report.sipEvaluations.map((e) => [e.sipId, e]));

  assert.equal(byId.get('s-safe')?.safetyStatus, 'SAFE');
  assert.equal(byId.get('s-tight')?.safetyStatus, 'AT_RISK');
  assert.equal(byId.get('s-short')?.safetyStatus, 'CRITICAL_INSUFFICIENT');
  assert.equal(byId.get('s-short')?.shortfall, 3000);
  assert.equal(byId.get('s-paused')?.safetyStatus, 'STOPPED');
  assert.equal(byId.get('s-unlinked')?.safetyStatus, 'NO_BANK_LINKED');

  assert.equal(report.totalActiveSIPs, 4);
  assert.equal(report.totalStoppedSIPs, 1);
  assert.equal(report.hasInsufficientBalance, true);
  assert.equal(report.totalDueNext7Days, 15000); // s-short (1d, 5k) + s-safe (2d, 5k) + s-tight (5d, 5k)
});

test('UI 07 — Privacy Mode masks rupee figures across IPO/SIP helpers', () => {
  setGlobalDisplayPreferences({ privacyMode: true });
  try {
    const masked = formatRupee(150000);
    assert.ok(!masked.includes('1,50,000') && !masked.includes('150000'), `Expected masked value, got: ${masked}`);
  } finally {
    setGlobalDisplayPreferences({ privacyMode: false });
  }
  assert.ok(formatRupee(150000).includes('1,50,000'));
});

test('UI 07 — Static hygiene: zero hardcoded dark cards, pulse dots, fake banks, or window.confirm in UI 07 files', () => {
  const files = [
    'src/components/financial/IPOIntelligenceHero.tsx',
    'src/components/financial/IPOHoldingCard.tsx',
    'src/components/financial/IPOActivityLedger.tsx',
    'src/components/forms/AddIPOModal.tsx',
    'src/components/investments/SIPSafetyDashboard.tsx',
    'src/components/investments/SIPCard.tsx',
    'src/components/investments/UpcomingSIPTimeline.tsx',
    'src/components/investments/PaymentSafetySection.tsx',
    'src/components/investments/SIPAnalyticsBreakdown.tsx',
    'src/components/investments/SIPSafetyAlertBanner.tsx',
    'src/components/investments/UpcomingPaymentRisksSection.tsx',
    'src/components/investments/SIPModal.tsx',
    'src/components/investments/SIPDetailModal.tsx',
    'src/components/investments/DeleteSIPModal.tsx',
    'src/components/cashflow/RecordInvestmentModal.tsx',
  ];

  const bannedPatterns = [
    /bg-slate-900/,
    /bg-slate-950/,
    /bg-\[#0/,
    /from-blue-600/,
    /from-cyan-500/,
    /from-indigo-600/,
    /border-l-4/,
    /animate-pulse/,
    /animate-bounce/,
    /window\.confirm\(/,
    /HDFC Bank \(₹50,000 avail\)/,
    /₹\$\{/,
  ];

  for (const rel of files) {
    const src = readProjectFile(rel);
    for (const pat of bannedPatterns) {
      assert.ok(!pat.test(src), `Banned pattern ${pat} found in ${rel}`);
    }
  }

  // Ensure InvestmentsPage exposes required IPO switcher & hero wiring
  const pageSrc = readProjectFile('src/pages/Investments/InvestmentsPage.tsx');
  assert.ok(pageSrc.includes('IPOIntelligenceHero'));
  assert.ok(pageSrc.includes('IPOActivityLedger'));
  assert.ok(pageSrc.includes('loadIPODisplayMode'));

  // Ensure IPO hero exposes expected control IDs
  const heroSrc = readProjectFile('src/components/financial/IPOIntelligenceHero.tsx');
  assert.ok(heroSrc.includes('btn-ipo-add'));
  assert.ok(heroSrc.includes('btn-ipo-mode-'));
});
