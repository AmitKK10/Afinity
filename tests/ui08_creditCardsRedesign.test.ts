/**
 * ui08_creditCardsRedesign.test.ts — Automated Verification Suite for UI 08 Credit Card Command Center
 * Covers:
 *  - Display preference sanitization & localStorage safety
 *  - Semantic utilization tones (zero, missing, healthy, moderate, high, critical, over-limit)
 *  - Shared credit limit deduplication & pool utilization calculations
 *  - Negative/refund credit balances and archived card exclusion
 *  - Billing cycle date math across month-end, February, and leap years
 *  - Payment safety & aggregate SIP + Credit Card funding shortfall checks
 *  - Local-only auto-pay non-deduction guarantee
 *  - Privacy Mode masking of read-only currency formatting
 *  - Static hygiene checks across all UI 08 files (no window.confirm, no animate-pulse/bounce, no raw dark-only surfaces)
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  sanitizeCreditDisplayMode,
  getUtilizationSemanticTone,
  VALID_CREDIT_DISPLAY_MODES,
  CREDIT_DISPLAY_MODE_KEY,
} from '../src/utils/creditCardsDisplayPrefs';
import {
  calculateTotalCreditLimit,
  calculateCreditLiabilities,
  calculateTotalAvailableCredit,
  calculateTotalCreditUtilization,
  calculateCreditLimitGroupOutstanding,
  calculateCreditLimitGroupAvailableCredit,
  calculateCreditLimitGroupUtilization,
  calculateCardBillingCycle,
} from '../src/services/calculations';
import { creditSafetyService } from '../src/services/creditSafetyService';
import { formatRupee, setGlobalDisplayPreferences } from '../src/utils/formatters';
import type { BankAccount, CreditCard, CreditLimitGroup, SIPRecord } from '../src/types';

function makeCard(overrides: Partial<CreditCard> = {}): CreditCard {
  const now = new Date().toISOString();
  return {
    id: overrides.id || 'cc-1',
    name: overrides.name || 'HDFC Regalia Gold',
    displayName: overrides.displayName || 'Regalia Gold',
    cardName: overrides.cardName || 'Regalia Gold',
    issuer: overrides.issuer || 'HDFC Bank',
    bankName: overrides.bankName || 'HDFC Bank',
    lastFourDigits: overrides.lastFourDigits || '4192',
    cardNetwork: overrides.cardNetwork || 'visa',
    creditLimit: overrides.creditLimit ?? 200000,
    outstanding: overrides.outstanding ?? 40000,
    outstandingBalance: overrides.outstandingBalance ?? overrides.outstanding ?? 40000,
    owner: overrides.owner || 'SELF',
    managedBy: overrides.managedBy || 'ME',
    includeInNetWorth: overrides.includeInNetWorth ?? true,
    status: overrides.status || 'active',
    createdAt: overrides.createdAt || now,
    updatedAt: overrides.updatedAt || now,
    ...overrides,
  } as CreditCard;
}

function makeBank(overrides: Partial<BankAccount> = {}): BankAccount {
  const now = new Date().toISOString();
  return {
    id: overrides.id || 'bank-1',
    name: overrides.name || 'HDFC Salary',
    displayName: overrides.displayName || 'HDFC Salary',
    institutionName: overrides.institutionName || 'HDFC Bank',
    bankName: overrides.bankName || 'HDFC Bank',
    accountType: overrides.accountType || 'savings',
    balance: overrides.balance ?? 50000,
    status: overrides.status || 'active',
    lastUpdated: overrides.lastUpdated || now,
    createdAt: overrides.createdAt || now,
    updatedAt: overrides.updatedAt || now,
    ...overrides,
  } as BankAccount;
}

function makeSIP(overrides: Partial<SIPRecord> = {}): SIPRecord {
  const now = new Date().toISOString();
  return {
    id: overrides.id || 'sip-1',
    name: overrides.name || 'Nifty 50 Index',
    fundName: overrides.fundName || 'UTI Nifty 50 Index Fund',
    amount: overrides.amount ?? 20000,
    frequency: overrides.frequency || 'monthly',
    deductionDay: overrides.deductionDay ?? 10,
    bankAccountId: overrides.bankAccountId || 'bank-1',
    bankName: overrides.bankName ?? 'HDFC Bank',
    sipStatus: overrides.sipStatus || 'active',
    status: overrides.status || 'active',
    createdAt: overrides.createdAt || now,
    updatedAt: overrides.updatedAt || now,
    ...overrides,
  } as SIPRecord;
}

test('UI 08: display mode sanitization handles invalid, null, and valid modes', () => {
  assert.equal(CREDIT_DISPLAY_MODE_KEY, 'afinity_credit_display_mode');
  assert.deepEqual([...VALID_CREDIT_DISPLAY_MODES], ['signature', 'ledger', 'terminal', 'groups']);
  for (const mode of VALID_CREDIT_DISPLAY_MODES) {
    assert.equal(sanitizeCreditDisplayMode(mode), mode);
  }
  assert.equal(sanitizeCreditDisplayMode('invalid'), 'signature');
  assert.equal(sanitizeCreditDisplayMode(null), 'signature');
  assert.equal(sanitizeCreditDisplayMode(123), 'signature');
  assert.equal(sanitizeCreditDisplayMode(''), 'signature');
});

test('UI 08: semantic utilization tone covers healthy, moderate, high, critical, over-limit, and missing limits', () => {
  assert.equal(getUtilizationSemanticTone(12, { creditLimit: 100000, outstanding: 12000 }).level, 'healthy');
  assert.equal(getUtilizationSemanticTone(35, { creditLimit: 100000, outstanding: 35000 }).level, 'moderate');
  assert.equal(getUtilizationSemanticTone(60, { creditLimit: 100000, outstanding: 60000 }).level, 'high');
  assert.equal(getUtilizationSemanticTone(85, { creditLimit: 100000, outstanding: 85000 }).level, 'critical');
  assert.equal(getUtilizationSemanticTone(120, { creditLimit: 100000, outstanding: 120000 }).level, 'overlimit');
  assert.equal(getUtilizationSemanticTone(0, { creditLimit: 0, outstanding: 0 }).level, 'unavailable');
  assert.equal(getUtilizationSemanticTone(0, { creditLimit: 0, outstanding: 5000 }).level, 'overlimit');
  // Every tone must map to CSS variables (no dark-only tailwind pastels)
  const healthy = getUtilizationSemanticTone(10, { creditLimit: 100000, outstanding: 10000 });
  assert.ok(healthy.text.startsWith('var(--'));
  assert.ok(healthy.bg.startsWith('var(--'));
  assert.ok(healthy.border.startsWith('var(--'));
});

test('UI 08: shared credit limit pool deduplicates limit and aggregates dues across member cards', () => {
  const pool: CreditLimitGroup = {
    id: 'pool-icici',
    name: 'ICICI Shared Pool',
    issuer: 'ICICI Bank',
    totalLimit: 300000,
    sharedLimit: 300000,
    cardIds: ['cc-a', 'cc-b'],
    status: 'active',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  } as CreditLimitGroup;

  const cardA = makeCard({ id: 'cc-a', creditLimit: 300000, outstanding: 60000, creditLimitGroupId: pool.id });
  const cardB = makeCard({ id: 'cc-b', creditLimit: 300000, outstanding: 30000, creditLimitGroupId: pool.id });
  const standalone = makeCard({ id: 'cc-c', creditLimit: 100000, outstanding: 10000 });
  const archived = makeCard({ id: 'cc-arch', creditLimit: 500000, outstanding: 99999, status: 'archived' });

  const all = [cardA, cardB, standalone, archived];

  assert.equal(calculateCreditLimitGroupOutstanding(pool, all), 90000);
  assert.equal(calculateCreditLimitGroupAvailableCredit(pool, all), 210000);
  assert.equal(calculateCreditLimitGroupUtilization(pool, all), 30);

  // Deduplicated total limit must be 300,000 + 100,000 = 400,000 (NOT 700,000 or 1,200,000)
  assert.equal(calculateTotalCreditLimit(all, [pool]), 400000);
  assert.equal(calculateCreditLiabilities(all), 100000);
  assert.equal(calculateTotalAvailableCredit(all, [pool]), 300000);
  assert.equal(calculateTotalCreditUtilization(all, [pool]), 25);
});

test('UI 08: negative refund credit balance never inflates liability', () => {
  const refundCard = makeCard({ id: 'cc-refund', creditLimit: 100000, outstanding: -5000, outstandingBalance: -5000 });
  const regularCard = makeCard({ id: 'cc-reg', creditLimit: 100000, outstanding: 20000, outstandingBalance: 20000 });

  assert.equal(calculateCreditLiabilities([refundCard, regularCard]), 20000);
  assert.equal(calculateCreditLiabilities([refundCard]), 0);
});

test('UI 08: billing cycle handles month-end, February, and leap year safely without invalid dates', () => {
  const card = makeCard({ statementDay: 31, dueDateType: 'DAYS_AFTER_STATEMENT', daysAfterStatement: 20 });

  const febNonLeap = calculateCardBillingCycle(card, new Date(2025, 1, 15));
  assert.ok(febNonLeap.currentDueDate && !isNaN(new Date(febNonLeap.currentDueDate).getTime()));

  const febLeap = calculateCardBillingCycle(card, new Date(2024, 1, 29));
  assert.ok(febLeap.currentDueDate && !isNaN(new Date(febLeap.currentDueDate).getTime()));

  const janEnd = calculateCardBillingCycle(card, new Date(2026, 0, 31));
  assert.ok(janEnd.currentDueDate && !isNaN(new Date(janEnd.currentDueDate).getTime()));
});

test('UI 08: combined SIP + Credit Card safety detects aggregate shortfall without mutating balances', () => {
  const bank = makeBank({ id: 'bank-hdfc', balance: 45000 });
  const sip = makeSIP({ id: 'sip-1', bankAccountId: 'bank-hdfc', amount: 25000 });
  const card = makeCard({
    id: 'cc-hdfc',
    outstanding: 30000,
    outstandingBalance: 30000,
    paymentBankAccountId: 'bank-hdfc',
    autoPay: true,
    isAutoPayEnabled: true,
  });

  // Individually both 25k <= 45k and 30k <= 45k, combined 55k > 45k -> shortfall 10k!
  const report = creditSafetyService.evaluateCombinedPaymentSafety([sip], [card], [bank]);
  assert.equal(report.hasRisk, true);
  assert.equal(report.riskBankCount, 1);
  assert.equal(report.totalShortfall, 10000);
  assert.equal(report.bankEvaluations[0].riskSource, 'COMBINED');

  // Verify non-destructive guarantee: bank balance & card outstanding remain untouched
  assert.equal(bank.balance, 45000);
  assert.equal(card.outstanding, 30000);
});

test('UI 08: Privacy Mode masks read-only formatRupee output and preserves exact mode for explicit confirmations', () => {
  try {
    setGlobalDisplayPreferences({ privacyMode: true });
    const masked = formatRupee(42500);
    assert.ok(!masked.includes('42,500'), `Expected masked output, got: ${masked}`);
    const exact = formatRupee(42500, { exact: true });
    assert.ok(exact.includes('42,500'), `Expected exact output, got: ${exact}`);
  } finally {
    setGlobalDisplayPreferences({ privacyMode: false });
  }
});

test('UI 08: static hygiene audit confirms zero window.confirm, zero animate-pulse/bounce, zero hardcoded dark surfaces', () => {
  const ui08Files = [
    'src/pages/Credit/CreditPage.tsx',
    'src/components/financial/CreditDashboardHero.tsx',
    'src/components/financial/CreditCardItem.tsx',
    'src/components/financial/CreditCardDetailModal.tsx',
    'src/components/financial/CreditConfirmModal.tsx',
    'src/components/financial/SharedLimitSection.tsx',
    'src/components/financial/SharedLimitGroupCard.tsx',
    'src/components/financial/CreditBillingSummaryView.tsx',
    'src/components/financial/CreditUpcomingQueue.tsx',
    'src/components/financial/CreditPaymentSafetySection.tsx',
    'src/components/financial/CreditBreakdownSection.tsx',
    'src/components/financial/CreditHistoricalUtilization.tsx',
    'src/components/forms/AddCreditCardModal.tsx',
    'src/components/forms/EditCreditCardModal.tsx',
    'src/components/forms/UpdateOutstandingModal.tsx',
    'src/components/forms/RecordCardPaymentModal.tsx',
    'src/components/forms/CardHistoryModal.tsx',
    'src/components/forms/ManageSharedGroupModal.tsx',
  ];

  const bannedPatterns = [
    { name: 'window.confirm', re: /window\.confirm\s*\(/ },
    { name: 'window.alert', re: /window\.alert\s*\(/ },
    { name: 'animate-pulse', re: /animate-pulse/ },
    { name: 'animate-bounce', re: /animate-bounce/ },
    { name: 'hardcoded bg-slate-900', re: /bg-slate-900/ },
    { name: 'hardcoded bg-slate-950', re: /bg-slate-950/ },
    { name: 'hardcoded #0f1d35', re: /#0f1d35/i },
    { name: 'hardcoded from-rose-600', re: /from-rose-600/ },
    { name: 'fabricated 30d ago Baseline', re: /30d ago Baseline/i },
    { name: 'raw toLocaleString in UI', re: /\.toLocaleString\s*\(\s*['"]en-IN['"]/ },
  ];

  const violations: string[] = [];
  for (const rel of ui08Files) {
    const abs = path.resolve(process.cwd(), rel);
    const raw = fs.readFileSync(abs, 'utf8');
    // Strip block and single-line comments so JSDoc explanations of removed patterns don't false-positive
    const content = raw
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|\s)\/\/.*$/gm, '$1');
    for (const bp of bannedPatterns) {
      if (bp.re.test(content)) {
        violations.push(`${rel}: matched banned pattern "${bp.name}"`);
      }
    }
  }

  assert.deepEqual(violations, [], `Static hygiene violations found:\n${violations.join('\n')}`);
});
