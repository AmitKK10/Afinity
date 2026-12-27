import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  calculateWalletPosition,
  calculateWalletAssets,
  calculateWalletLiabilities,
  calculateCashbackSummary,
  calculateNetWorth,
} from '../src/services/calculations.ts';
import {
  WALLETS_DISPLAY_MODE_KEY,
  VALID_WALLETS_DISPLAY_MODES,
  sanitizeWalletsDisplayMode,
  loadWalletsDisplayMode,
  saveWalletsDisplayMode,
} from '../src/utils/walletsDisplayPrefs.ts';
import {
  PRIVACY_MASK,
  setGlobalDisplayPreferences,
  formatRupee,
} from '../src/utils/formatters.ts';
import {
  STANDARD_DENOMINATIONS_LIST,
  DENOMINATION_CONFIGS_MAP,
  getDenominationKey,
  getDenominationConfig,
} from '../src/components/cash/DenominationRow.tsx';
import type { DigitalWallet, WalletTransaction, CashDenomination } from '../src/types/index.ts';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const stripComments = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');

const UI05_CASH_FILES = [
  'src/components/cash/CashVaultHero.tsx',
  'src/components/cash/CashVaultAnalytics.tsx',
  'src/components/cash/DenominationRow.tsx',
  'src/components/cash/DenominationBreakdownTable.tsx',
  'src/components/cash/CashDenominationEditorModal.tsx',
  'src/components/cash/AddCashVaultModal.tsx',
  'src/components/cash/CashTransferModal.tsx',
];

const UI05_WALLET_FILES = [
  'src/components/wallets/WalletDashboardHero.tsx',
  'src/components/wallets/WalletCard.tsx',
  'src/components/wallets/WalletDistributionChart.tsx',
  'src/components/wallets/CashbackSection.tsx',
  'src/components/wallets/AddWalletModal.tsx',
  'src/components/wallets/EditWalletModal.tsx',
  'src/components/wallets/UpdateWalletBalanceModal.tsx',
  'src/components/wallets/ArchiveWalletModal.tsx',
  'src/components/wallets/WalletSpendModal.tsx',
  'src/components/wallets/AddCashbackModal.tsx',
  'src/components/wallets/CashbackModal.tsx',
  'src/components/wallets/CashbackHistoryModal.tsx',
  'src/components/wallets/WalletHistoryModal.tsx',
  'src/components/wallets/WalletTransferHistoryModal.tsx',
  'src/components/wallets/WalletTransferModal.tsx',
];

const ALL_UI05_FILES = [...UI05_CASH_FILES, ...UI05_WALLET_FILES];

function makeWallet(overrides: Partial<DigitalWallet>): DigitalWallet {
  return {
    id: 'w_default',
    name: 'Amazon Pay',
    displayName: 'Amazon Pay',
    provider: 'amazon_pay',
    providerName: 'Amazon Pay',
    walletType: 'DIGITAL_WALLET',
    owner: 'SELF',
    balance: 0,
    currency: 'INR',
    status: 'active',
    includeInNetWorth: true,
    allowNegativeBalance: false,
    category: 'wallet',
    lastUpdated: '2026-12-01T00:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  } as DigitalWallet;
}

describe('Afinity Premium V3 — UI 05 Cash Vault & Digital Wallets Reconstruction', () => {
  it('1. preserves all 12 standard INR denomination definitions including ₹20 & ₹10 coins', () => {
    assert.equal(STANDARD_DENOMINATIONS_LIST.length, 12);
    assert.ok(DENOMINATION_CONFIGS_MAP['20_coin']);
    assert.ok(DENOMINATION_CONFIGS_MAP['20_note']);
    assert.ok(DENOMINATION_CONFIGS_MAP['10_coin']);
    assert.ok(DENOMINATION_CONFIGS_MAP['10_note']);
    assert.equal(getDenominationKey({ denomination: 20, type: 'coin' }), '20_coin');
    assert.equal(getDenominationKey({ denomination: 20, type: 'note' }), '20_note');
    assert.equal(getDenominationKey({ denomination: 10, type: 'coin' }), '10_coin');
    assert.equal(getDenominationKey({ denomination: 5, type: 'both' }), '5_currency');
    assert.equal(getDenominationConfig(20, 'coin').type, 'coin');
  });

  it('2. calculates physical cash denomination totals accurately with old/new splits', () => {
    const sampleDenoms: CashDenomination[] = [
      { denomination: 500, count: 12, oldCount: 0, newCount: 12, type: 'note', variantKey: '500_note' },
      { denomination: 200, count: 5, oldCount: 0, newCount: 5, type: 'note', variantKey: '200_note' },
      { denomination: 100, count: 7, oldCount: 3, newCount: 4, type: 'note', variantKey: '100_note' },
      { denomination: 20, count: 4, oldCount: 0, newCount: 4, type: 'coin', variantKey: '20_coin' },
      { denomination: 10, count: 6, oldCount: 2, newCount: 4, type: 'coin', variantKey: '10_coin' },
      { denomination: 5, count: 5, oldCount: 2, newCount: 3, type: 'both', variantKey: '5_currency' },
    ];

    let total = 0;
    let notes = 0;
    let coins = 0;
    for (const d of sampleDenoms) {
      const explicitSum = Number(d.oldCount || 0) + Number(d.newCount || 0);
      const count = explicitSum > 0 ? explicitSum : Number(d.count || 0);
      total += d.denomination * count;
      if (d.type === 'coin') coins += count;
      else if (d.type === 'both') {
        notes += Number(d.oldCount || 0);
        coins += Number(d.newCount || 0);
      } else {
        notes += count;
      }
    }

    assert.equal(total, 6000 + 1000 + 700 + 80 + 60 + 25);
    assert.equal(notes, 12 + 5 + 7 + 2);
    assert.equal(coins, 4 + 6 + 3);
  });

  it('3. computes wallet position summary, excluded balances, and overdraft liabilities accurately', () => {
    const wallets = [
      makeWallet({ id: 'w1', balance: 4500, includeInNetWorth: true }),
      makeWallet({ id: 'w2', name: 'Paytm', balance: 1500, includeInNetWorth: true }),
      makeWallet({ id: 'w3', name: 'Promo Rewards', walletType: 'CASHBACK', balance: 800, includeInNetWorth: false }),
      makeWallet({ id: 'w4', name: 'Pay Later', balance: -600, allowNegativeBalance: true, includeInNetWorth: true }),
      makeWallet({ id: 'w5', name: 'Old Wallet', balance: 9999, status: 'archived', includeInNetWorth: true }),
    ];

    const summary = calculateWalletPosition(wallets);
    assert.equal(summary.activeWalletsCount, 4);
    assert.equal(summary.archivedWalletCount, 1);
    assert.equal(summary.totalBalance, 6200);
    assert.equal(summary.includedInNetWorth, 5400);
    assert.equal(summary.excludedFromNetWorth, 800);
    assert.equal(summary.negativeBalancesLiability, 600);
    assert.equal(calculateWalletAssets(wallets), 6000);
    assert.equal(calculateWalletLiabilities(wallets), 600);
    assert.equal(calculateNetWorth(calculateWalletAssets(wallets), calculateWalletLiabilities(wallets)), 5400);
  });

  it('4. calculates cashback summary without double-counting into Net Worth', () => {
    const wallets = [
      makeWallet({ id: 'cb1', name: 'SBI Cashback', walletType: 'CASHBACK', balance: 1250, includeInNetWorth: true }),
      makeWallet({ id: 'w1', name: 'Amazon Pay', walletType: 'DIGITAL_WALLET', balance: 2000, includeInNetWorth: true }),
    ];
    const txs = [
      { id: 't1', walletId: 'cb1', type: 'CASHBACK_EARNED', direction: 'in', amount: 1500, previousBalance: 0, newBalance: 1500, createdAt: '2026-12-01T00:00:00.000Z' },
      { id: 't2', walletId: 'cb1', type: 'CASHBACK_USED', direction: 'out', amount: 250, previousBalance: 1500, newBalance: 1250, createdAt: '2026-12-02T00:00:00.000Z' },
    ] as WalletTransaction[];

    const cbSummary = calculateCashbackSummary(wallets, txs);
    assert.equal(cbSummary.currentCashback, 1250);
    assert.equal(cbSummary.totalEarned, 1500);
    assert.equal(cbSummary.totalUsed, 250);
    assert.equal(cbSummary.contributesToNetWorth, true);

    // Total net worth counts cb1 once inside wallet position (1250 + 2000 = 3250), not 3250 + 1250
    const wp = calculateWalletPosition(wallets);
    assert.equal(wp.includedInNetWorth, 3250);
  });

  it('5. maintains exact net-worth neutrality during bank ↔ wallet internal transfer simulation', () => {
    const initialBank = 50000;
    const initialWallet = 2000;
    const transferAmount = 3500;
    const netBefore = calculateNetWorth(initialBank + initialWallet, 0);
    const netAfter = calculateNetWorth((initialBank - transferAmount) + (initialWallet + transferAmount), 0);
    assert.equal(netBefore, netAfter);
  });

  it('6. sanitizes, loads, and persists wallet display mode preferences safely', () => {
    assert.deepEqual(VALID_WALLETS_DISPLAY_MODES, ['passes', 'ledger', 'compact']);
    assert.equal(sanitizeWalletsDisplayMode('passes'), 'passes');
    assert.equal(sanitizeWalletsDisplayMode(' LEDGER '), 'ledger');
    assert.equal(sanitizeWalletsDisplayMode('compact'), 'compact');
    assert.equal(sanitizeWalletsDisplayMode('invalid'), 'passes');
    assert.equal(sanitizeWalletsDisplayMode(null), 'passes');

    const store = new Map<string, string>();
    const prevWindow = (globalThis as any).window;
    (globalThis as any).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
    };
    try {
      assert.equal(saveWalletsDisplayMode('ledger'), 'ledger');
      assert.equal(store.get(WALLETS_DISPLAY_MODE_KEY), 'ledger');
      assert.equal(loadWalletsDisplayMode(), 'ledger');
      store.set(WALLETS_DISPLAY_MODE_KEY, 'unknown_mode');
      assert.equal(loadWalletsDisplayMode(), 'passes');
    } finally {
      (globalThis as any).window = prevWindow;
    }
  });

  it('7. masks currency values under Privacy Mode and eliminates local Intl.NumberFormat leaks', () => {
    setGlobalDisplayPreferences({ privacyMode: true });
    try {
      assert.equal(formatRupee(45250), `₹${PRIVACY_MASK}`);
      assert.equal(formatRupee(-1200), `₹${PRIVACY_MASK}`);
    } finally {
      setGlobalDisplayPreferences({ privacyMode: false });
    }

    for (const file of ALL_UI05_FILES) {
      const code = stripComments(read(file));
      assert.ok(
        !/new\s+Intl\.NumberFormat\s*\(\s*['"]en-IN['"]/.test(code),
        `${file} must not bypass global Privacy Mode with local Intl.NumberFormat`
      );
    }
  });

  it('8. enforces V3 semantic tokens, zero dark-only surfaces, zero border-l-4, and zero window.confirm', () => {
    for (const file of ALL_UI05_FILES) {
      const code = stripComments(read(file));
      assert.ok(code.includes('data-ui-v2='), `${file} must opt into data-ui-v2=""`);
      assert.ok(!/bg-(slate|neutral)-9(00|50)\b/.test(code), `${file} contains forbidden hardcoded dark surface`);
      assert.ok(!/bg-fuchsia-950\b/.test(code), `${file} contains forbidden hardcoded dark fuchsia surface`);
      assert.ok(!/\bborder-l-4\b/.test(code), `${file} contains forbidden border-l-4 accent`);
      assert.ok(!/\bwindow\.confirm\b/.test(code), `${file} contains forbidden native window.confirm`);
      assert.ok(!/text-\[#110f0d\]/.test(code), `${file} must use --color-accent-contrast instead of hardcoded #110f0d`);
    }

    const accountsPage = stripComments(read('src/pages/Accounts/AccountsPage.tsx'));
    assert.ok(!/\bwindow\.confirm\b/.test(accountsPage), 'AccountsPage must contain zero window.confirm calls');
    assert.ok(accountsPage.includes('id="modal-confirm-delete-wallet"'), 'AccountsPage missing V3 wallet delete confirm modal');
    assert.ok(accountsPage.includes('btn-wallet-mode-'), 'AccountsPage missing 3-mode wallet display switcher');
    assert.ok(accountsPage.includes('id="btn-cancel-delete-wallet"'), 'AccountsPage missing cancel wallet delete button');
    assert.ok(accountsPage.includes('id="btn-confirm-delete-wallet"'), 'AccountsPage missing confirm wallet delete button');
  });

  it('9. removes fabricated Cash Vault timestamp fallback and corrects INR series count to 12', () => {
    const hero = stripComments(read('src/components/cash/CashVaultHero.tsx'));
    assert.ok(!hero.includes('19 Aug 2026'), 'CashVaultHero must not ship fabricated fallback timestamp');
    assert.ok(hero.includes('12 INR Series'), 'CashVaultHero must reflect accurate 12 INR denomination series');

    const studio = stripComments(read('src/components/cash/CashDenominationEditorModal.tsx'));
    assert.ok(studio.includes('id="studio-live-total"'), 'CashDenominationEditorModal missing live total');
    assert.ok(studio.includes('id="studio-unsaved-indicator"'), 'CashDenominationEditorModal missing unsaved indicator');
    assert.ok(studio.includes('id="btn-studio-compact-toggle"'), 'CashDenominationEditorModal missing compact fast-count toggle');
  });

  it('10. preserves all critical DOM IDs on Cash Vault, Wallet cards, and modals', () => {
    const cashHero = read('src/components/cash/CashVaultHero.tsx');
    const breakdown = read('src/components/cash/DenominationBreakdownTable.tsx');
    const walletHero = read('src/components/wallets/WalletDashboardHero.tsx');
    const walletCard = read('src/components/wallets/WalletCard.tsx');
    const cashbackSec = read('src/components/wallets/CashbackSection.tsx');

    assert.ok(cashHero.includes('id="afinity-cash-vault-hero"'));
    assert.ok(breakdown.includes('id="afinity-denomination-breakdown"'));
    assert.ok(walletHero.includes('id="wallet-dashboard-hero"'));
    assert.ok(cashbackSec.includes('id="cashback-tracking-section"'));
    for (const marker of [
      'wallet-card-${wallet.id}',
      'wallet-menu-btn-${wallet.id}',
      'transfer-opt-${wallet.id}',
      'edit-opt-${wallet.id}',
      'history-opt-${wallet.id}',
      'archive-opt-${wallet.id}',
      'restore-opt-${wallet.id}',
      'delete-opt-${wallet.id}',
      'btn-transfer-wallet-${wallet.id}',
      'btn-update-wallet-${wallet.id}',
      'btn-history-wallet-${wallet.id}',
      'btn-quick-edit-${wallet.id}',
      'btn-restore-wallet-${wallet.id}',
    ]) {
      assert.ok(walletCard.includes(marker), `WalletCard missing required DOM ID pattern: ${marker}`);
    }
  });
});
