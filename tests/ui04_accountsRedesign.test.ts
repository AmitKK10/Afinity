import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  calculateBankPosition,
  calculateFDEstimatedMaturity,
  calculateAccruedFDValue,
  getDaysToMaturity,
} from '../src/services/calculations.ts';
import {
  ACCOUNTS_DISPLAY_MODE_KEY,
  VALID_ACCOUNTS_DISPLAY_MODES,
  sanitizeAccountsDisplayMode,
  loadAccountsDisplayMode,
  saveAccountsDisplayMode,
} from '../src/utils/accountsDisplayPrefs.ts';
import {
  PRIVACY_MASK,
  setGlobalDisplayPreferences,
  formatRupee,
  formatExactRupee,
} from '../src/utils/formatters.ts';
import type { BankAccount, FixedDepositAccount } from '../src/types/index.ts';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const UI04_RECONSTRUCTED_FILES = [
  'src/components/banks/BankDashboardHero.tsx',
  'src/components/banks/BankAccountCard.tsx',
  'src/components/banks/FixedDepositCard.tsx',
  'src/components/banks/BankCardGroup.tsx',
  'src/components/banks/BankSelector.tsx',
  'src/components/banks/BankAccountSelectField.tsx',
  'src/components/banks/UpdateBankBalanceModal.tsx',
  'src/components/banks/CloseBankAccountModal.tsx',
  'src/components/banks/BankTransferHistoryModal.tsx',
  'src/components/banks/BankTransferModal.tsx',
  'src/components/banks/AddBankAccountModal.tsx',
  'src/components/banks/EditBankAccountModal.tsx',
  'src/components/banks/BankAccountDetailModal.tsx',
  'src/components/banks/AddFixedDepositModal.tsx',
  'src/components/banks/EditFixedDepositModal.tsx',
  'src/components/banks/FDActionModal.tsx',
];

function makeBankAccount(overrides: Partial<BankAccount>): BankAccount {
  return {
    id: 'ba_default',
    institutionName: 'HDFC Bank',
    name: 'Primary Savings',
    accountType: 'savings',
    balance: 0,
    status: 'active',
    lastUpdated: '2026-12-01T00:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  } as BankAccount;
}

function makeFD(overrides: Partial<FixedDepositAccount>): FixedDepositAccount {
  return {
    id: 'fd_default',
    institutionName: 'HDFC Bank',
    name: 'Tax Saver FD',
    principal: 100000,
    balance: 100000,
    interestRate: 7.25,
    status: 'active',
    startDate: '2025-12-01',
    maturityDate: '2027-12-01',
    createdAt: '2025-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  } as FixedDepositAccount;
}

describe('Afinity Premium V3 — UI 04 Accounts, Banking & Fixed Deposits Reconstruction', () => {
  it('1. preserves core bank & FD features, modal triggers, and stable DOM IDs', () => {
    const accountsPage = read('src/pages/Accounts/AccountsPage.tsx');
    const hero = read('src/components/banks/BankDashboardHero.tsx');
    const detail = read('src/components/banks/BankAccountDetailModal.tsx');
    const edit = read('src/components/banks/EditBankAccountModal.tsx');

    for (const id of [
      'id="afinity-accounts-page"',
      'id="afinity-accounts-overview-banner"',
      'id="input-bank-search"',
      'id="btn-bank-transfer-logs"',
      'id="modal-confirm-delete-banking"',
      'btn-display-mode-',
      'btn-bank-filter-',
      'tab-vault-',
      'BankTransferModal',
      'UpdateBankBalanceModal',
      'CloseBankAccountModal',
      'BankTransferHistoryModal',
      'AddBankAccountModal',
      'EditBankAccountModal',
      'BankAccountDetailModal',
      'AddFixedDepositModal',
      'EditFixedDepositModal',
      'FDActionModal',
    ]) {
      assert.ok(accountsPage.includes(id), `AccountsPage missing required marker: ${id}`);
    }

    for (const id of [
      'id="afinity-bank-dashboard-hero"',
      'id="btn-bank-transfer"',
      'id="btn-add-account"',
      'id="btn-add-fd"',
      'id="btn-bank-export-pdf"',
    ]) {
      assert.ok(hero.includes(id), `BankDashboardHero missing required ID: ${id}`);
    }

    for (const id of [
      'id="modal-bank-account-detail"',
      'id="tab-btn-overview"',
      'id="tab-btn-log-average"',
      'id="tab-btn-history"',
      'id="tab-btn-settings"',
      'id="input-log-average-amount"',
      'id="btn-submit-log-average"',
      'id="btn-footer-transfer"',
      'id="btn-footer-update-balance"',
      'id="btn-footer-edit-account"',
    ]) {
      assert.ok(detail.includes(id), `BankAccountDetailModal missing required ID: ${id}`);
    }

    for (const id of [
      'id="modal-edit-bank-account"',
      'id="input-edit-bank-balance"',
      'id="checkbox-edit-has-debit-card"',
      'id="btn-edit-toggle-status"',
      'id="btn-toggle-zero-balance"',
      'id="input-edit-required-avg-balance"',
      'id="input-edit-bank-notes"',
      'id="btn-save-edit-bank"',
    ]) {
      assert.ok(edit.includes(id), `EditBankAccountModal missing required ID: ${id}`);
    }
  });

  it('2. calculates positive bank balances, FDs, weighted avg rate, and combined net position accurately', () => {
    const accounts: BankAccount[] = [
      makeBankAccount({ id: 'b1', balance: 125000.5, accountType: 'salary' }),
      makeBankAccount({ id: 'b2', balance: 45000.25, accountType: 'savings' }),
      makeBankAccount({ id: 'b3', balance: 99999, status: 'archived' }),
    ];
    const fds: FixedDepositAccount[] = [
      makeFD({ id: 'f1', principal: 100000, interestRate: 7.0, estimatedCurrentValue: 103500 }),
      makeFD({ id: 'f2', principal: 200000, interestRate: 8.5, estimatedCurrentValue: 208000 }),
      makeFD({ id: 'f3', principal: 50000, interestRate: 6.0, status: 'archived' }),
    ];

    const pos = calculateBankPosition(accounts, fds);
    assert.equal(pos.totalPositiveAssets, 170000.75);
    assert.equal(pos.totalOverdraftLiabilities, 0);
    assert.equal(pos.netBankBalance, 170000.75);
    assert.equal(pos.totalFDs, 311500);
    assert.equal(pos.totalBankNetPosition, 481500.75);
    assert.equal(pos.activeAccountsCount, 2);
    assert.equal(pos.archivedAccountsCount, 1);
    assert.equal(pos.activeFDCount, 2);
    // Weighted avg = (100000*7.0 + 200000*8.5) / 300000 = 2400000 / 300000 = 8
    assert.equal(pos.weightedAvgFDRate, 8);
  });

  it('3. classifies negative bank balances explicitly as overdraft liabilities', () => {
    const accounts: BankAccount[] = [
      makeBankAccount({ id: 'b1', balance: 50000, accountType: 'savings' }),
      makeBankAccount({ id: 'b2', balance: -18500, accountType: 'overdraft' }),
    ];
    const pos = calculateBankPosition(accounts, []);
    assert.equal(pos.totalPositiveAssets, 50000);
    assert.equal(pos.totalOverdraftLiabilities, 18500);
    assert.equal(pos.netBankBalance, 31500);
    assert.equal(pos.totalBankNetPosition, 31500);
  });

  it('4. preserves authoritative FD math and removes fabricated * 1.1 fallback from FixedDepositCard', () => {
    const fdCardSource = read('src/components/banks/FixedDepositCard.tsx');
    const fdCardCodeOnly = fdCardSource
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(fdCardCodeOnly, /\*\s*1\.1\b/, 'Fabricated * 1.1 FD maturity fallback must be removed');
    assert.match(fdCardSource, /calculateFDEstimatedMaturity/);
    assert.match(fdCardSource, /calculateAccruedFDValue/);
    assert.match(fdCardSource, /getDaysToMaturity/);

    const simple = calculateFDEstimatedMaturity(100000, 8, 1, 'simple');
    assert.equal(simple.maturityAmount, 108000);
    assert.equal(simple.estimatedInterest, 8000);

    const quarterly = calculateFDEstimatedMaturity(100000, 8, 1, 'compound_quarterly');
    // 100000 * (1 + 0.02)^4 = 108243.216 -> 108243
    assert.equal(quarterly.maturityAmount, 108243);
    assert.equal(quarterly.estimatedInterest, 8243);

    const zero = calculateFDEstimatedMaturity(100000, 0, 1, 'compound_quarterly');
    assert.equal(zero.maturityAmount, 100000);
    assert.equal(zero.estimatedInterest, 0);

    const maturedVal = calculateAccruedFDValue(100000, 8, '2020-01-01', '2021-01-01', 'simple');
    assert.ok(maturedVal >= 107990 && maturedVal <= 108030, `Expected matured value near 108000, got ${maturedVal}`);

    const pastMaturity = getDaysToMaturity('2020-01-01');
    assert.equal(pastMaturity.isMatured, true);
  });

  it('5. persists and sanitizes all 4 Accounts display modes safely without side effects', () => {
    assert.deepEqual(VALID_ACCOUNTS_DISPLAY_MODES, ['groups', 'cards', 'ledger', 'compact']);
    assert.equal(ACCOUNTS_DISPLAY_MODE_KEY, 'afinity_accounts_display_mode');

    assert.equal(sanitizeAccountsDisplayMode('cards'), 'cards');
    assert.equal(sanitizeAccountsDisplayMode('  LEDGER '), 'ledger');
    assert.equal(sanitizeAccountsDisplayMode('compact'), 'compact');
    assert.equal(sanitizeAccountsDisplayMode('groups'), 'groups');
    assert.equal(sanitizeAccountsDisplayMode('invalid'), 'groups');
    assert.equal(sanitizeAccountsDisplayMode(null), 'groups');
    assert.equal(sanitizeAccountsDisplayMode(123), 'groups');

    const storage = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window: unknown }).window = {
      localStorage: {
        getItem: (k: string) => storage.get(k) ?? null,
        setItem: (k: string, v: string) => storage.set(k, v),
      },
    };

    try {
      assert.equal(loadAccountsDisplayMode(), 'groups');
      assert.equal(saveAccountsDisplayMode('ledger'), 'ledger');
      assert.equal(storage.get(ACCOUNTS_DISPLAY_MODE_KEY), 'ledger');
      assert.equal(loadAccountsDisplayMode(), 'ledger');
      assert.equal(saveAccountsDisplayMode('bogus' as never), 'groups');
      assert.equal(loadAccountsDisplayMode(), 'groups');
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }
  });

  it('6. masks banking balances under Privacy Mode while keeping formatExactRupee unmasked', () => {
    try {
      setGlobalDisplayPreferences({ privacyMode: true });
      const maskedPos = formatRupee(245000);
      const maskedNeg = formatRupee(-18500);
      assert.ok(maskedPos.includes(PRIVACY_MASK), `Expected privacy mask in ${maskedPos}`);
      assert.doesNotMatch(maskedPos, /\d/, 'Masked positive value must not leak digits');
      assert.ok(maskedNeg.includes(PRIVACY_MASK), `Expected privacy mask in ${maskedNeg}`);
      assert.doesNotMatch(maskedNeg, /\d/, 'Masked negative value must not leak digits');
      const exact = formatExactRupee(245000);
      assert.ok(!exact.includes(PRIVACY_MASK));
      assert.ok(exact.includes('2,45,000'), `Expected unmasked Indian format, got ${exact}`);
    } finally {
      setGlobalDisplayPreferences({ privacyMode: false });
    }
    assert.ok(formatRupee(245000).includes('2,45,000'));
  });

  it('7. preserves /accounts route compatibility and all 5 vault tab keys', () => {
    const accountsPage = read('src/pages/Accounts/AccountsPage.tsx');
    for (const tab of ['all', 'banks', 'cash', 'wallets', 'khatabook']) {
      assert.ok(accountsPage.includes(`'${tab}'`), `Missing vault tab key: ${tab}`);
    }
    assert.match(accountsPage, /initialTab\?:\s*'all' \| 'banks' \| 'cash' \| 'wallets' \| 'khatabook'/);
    assert.match(accountsPage, /searchParams\.get\('tab'\)/);
  });

  it('8. preserves valuation snapshots and balance history audit entries with honest empty states', () => {
    const accountsPage = read('src/pages/Accounts/AccountsPage.tsx');
    assert.match(accountsPage, /snapshots\.length === 0/);
    assert.match(accountsPage, /No valuation snapshots recorded yet/);
    assert.match(accountsPage, /balanceHistory\.length === 0/);
    assert.match(accountsPage, /No balance changes recorded yet/);
    assert.match(accountsPage, /rec\.previousBalance/);
    assert.match(accountsPage, /rec\.newBalance/);
    assert.match(accountsPage, /id="bank-history-section"/);
  });

  it('9. keeps banking calculations isolated from tracking-only transactions', () => {
    const calcSource = read('src/services/calculations.ts');
    const bankFnStart = calcSource.indexOf('export function calculateBankPosition(');
    const bankFnEnd = calcSource.indexOf('export function calculateFDEstimatedMaturity(');
    assert.ok(bankFnStart > 0 && bankFnEnd > bankFnStart);
    const bankFnBody = calcSource.slice(bankFnStart, bankFnEnd);
    assert.doesNotMatch(bankFnBody, /cashflow|transactions|trackingOnly|isHistoricalImport/i);
  });

  it('10. enforces V3 semantic tokens across all reconstructed UI 04 files with zero dark-only hardcodes or forbidden patterns', () => {
    const forbiddenTokens = [
      '#0b1222',
      '#0a101f',
      '#0b1329',
      '#0c1427',
      '#0d1629',
      '#111c34',
      '#0f1d35',
      'bg-slate-900',
      'bg-slate-950',
      'border-l-4',
    ];

    for (const rel of UI04_RECONSTRUCTED_FILES) {
      const content = read(rel);
      assert.match(content, /data-ui-v2/, `${rel} must opt into data-ui-v2`);
      for (const token of forbiddenTokens) {
        assert.ok(!content.includes(token), `Forbidden hardcoded token "${token}" found in ${rel}`);
      }
    }

    const accountsPage = read('src/pages/Accounts/AccountsPage.tsx');
    const banksSectionStart = accountsPage.indexOf('id="afinity-accounts-overview-banner"');
    const cashSectionStart = accountsPage.indexOf('2. PHYSICAL CASH VAULT HERO');
    assert.ok(banksSectionStart > 0 && cashSectionStart > banksSectionStart);
    const banksSection = accountsPage.slice(banksSectionStart, cashSectionStart);

    for (const token of forbiddenTokens) {
      assert.ok(!banksSection.includes(token), `Forbidden hardcoded token "${token}" found in AccountsPage Banks section`);
    }
    assert.doesNotMatch(banksSection, /window\.confirm/, 'Banks section must use V3 confirmation modal instead of window.confirm');
  });
});
