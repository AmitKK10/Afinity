import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  calculateTotalInvestmentValue,
  calculateTotalInvestedAmount,
  calculateTotalInvestmentProfitLoss,
  calculateInvestmentAllocation,
  calculateInvestmentReturnPercentage,
  categorizeHolding,
  getHoldingCategoryCounts,
} from '../src/services/calculations';
import {
  formatRupee,
  formatPercentage,
  setGlobalDisplayPreferences,
  PRIVACY_MASK,
} from '../src/utils/formatters';
import {
  INVESTMENTS_DISPLAY_MODE_KEY,
  VALID_INVESTMENTS_DISPLAY_MODES,
  sanitizeInvestmentsDisplayMode,
  loadInvestmentsDisplayMode,
  saveInvestmentsDisplayMode,
} from '../src/utils/investmentsDisplayPrefs';
import type { InvestmentHolding } from '../src/types';

const ROOT = process.cwd();

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function makeHolding(overrides: Partial<InvestmentHolding>): InvestmentHolding {
  const qty = overrides.quantity ?? overrides.unitsHeld ?? 10;
  const avg = overrides.averageBuyPrice ?? 100;
  const curr = overrides.currentPrice ?? 120;
  return {
    id: overrides.id || 'h-test',
    name: overrides.name || 'Test Holding',
    type: overrides.type || 'stock',
    unitsHeld: qty,
    quantity: qty,
    averageBuyPrice: avg,
    currentPrice: curr,
    investedAmount: overrides.investedAmount ?? qty * avg,
    currentValue: overrides.currentValue ?? qty * curr,
    includeInNetWorth: overrides.includeInNetWorth ?? true,
    status: overrides.status || 'active',
    lastUpdated: new Date().toISOString(),
    createdAt: overrides.createdAt || new Date().toISOString(),
    updatedAt: overrides.updatedAt || new Date().toISOString(),
    ...overrides,
  };
}

const UI06_FILES = [
  'src/pages/Investments/InvestmentsPage.tsx',
  'src/components/financial/InvestmentPortfolioHero.tsx',
  'src/components/financial/InvestmentHoldingCard.tsx',
  'src/components/financial/InvestmentAllocationCard.tsx',
  'src/components/financial/InvestmentPerformanceSection.tsx',
  'src/components/financial/InvestmentTrendChart.tsx',
  'src/components/financial/InvestmentDetailModal.tsx',
  'src/components/financial/PriceRefreshSettingsModal.tsx',
  'src/components/financial/PriceRefreshSummaryModal.tsx',
  'src/components/financial/GrowwBalanceCard.tsx',
  'src/components/forms/AddInvestmentModal.tsx',
  'src/components/forms/EditInvestmentModal.tsx',
  'src/components/forms/UpdateInvestmentPriceModal.tsx',
  'src/components/forms/InvestmentPriceHistoryModal.tsx',
];

describe('UI 06 — Investments & Portfolio Reconstruction', () => {
  afterEach(() => {
    setGlobalDisplayPreferences({
      privacyMode: false,
      numberDisplayMode: 'exact',
      decimals: 0,
      numberingSystem: 'indian',
    });
  });

  it('reconciles portfolio value, invested capital, gain/loss and return percentage', () => {
    const holdings: InvestmentHolding[] = [
      makeHolding({
        id: 'stk-gain',
        name: 'TCS',
        symbol: 'TCS',
        assetType: 'STOCK',
        quantity: 10,
        averageBuyPrice: 3000,
        currentPrice: 3600,
        investedAmount: 30000,
        currentValue: 36000,
      }),
      makeHolding({
        id: 'stk-loss',
        name: 'Infosys',
        symbol: 'INFY',
        assetType: 'STOCK',
        quantity: 20,
        averageBuyPrice: 1800,
        currentPrice: 1500,
        investedAmount: 36000,
        currentValue: 30000,
      }),
      makeHolding({
        id: 'mf-1',
        name: 'Parag Parikh Flexi Cap',
        type: 'mutual_fund',
        assetType: 'MUTUAL_FUND',
        quantity: 100,
        averageBuyPrice: 60,
        currentPrice: 80,
        investedAmount: 6000,
        currentValue: 8000,
      }),
      makeHolding({
        id: 'arch-1',
        name: 'Archived Stock',
        assetType: 'STOCK',
        status: 'archived',
        investedAmount: 50000,
        currentValue: 90000,
      }),
    ];

    const active = holdings.filter((h) => h.status === 'active');
    assert.equal(calculateTotalInvestedAmount(active), 72000);
    assert.equal(calculateTotalInvestmentValue(active), 74000);

    const summary = calculateTotalInvestmentProfitLoss(active);
    assert.equal(summary.profitLoss, 2000);
    assert.ok(Math.abs(summary.returnPercentage - (2000 / 72000) * 100) < 0.01);
  });

  it('handles zero cost basis and unpriced holdings without NaN or Infinity', () => {
    assert.equal(calculateInvestmentReturnPercentage(0, 10000), 0);
    assert.equal(calculateInvestmentReturnPercentage(0, 0), 0);
    assert.ok(Number.isFinite(calculateInvestmentReturnPercentage(1000, 0)));
    assert.equal(calculateInvestmentReturnPercentage(1000, 0), -100);
  });

  it('categorizes Stock, ETF, Mutual Fund, Physical Gold, SGB, Unlisted and Other cleanly', () => {
    const holdings: InvestmentHolding[] = [
      makeHolding({ id: '1', name: 'Reliance', assetType: 'STOCK', symbol: 'RELIANCE' }),
      makeHolding({ id: '2', name: 'Nippon Nifty BeES', type: 'etf', assetType: 'ETF', symbol: 'NIFTYBEES' }),
      makeHolding({ id: '3', name: 'PPFAS Flexi Cap', type: 'mutual_fund', assetType: 'MUTUAL_FUND', schemeCode: '122639' }),
      makeHolding({ id: '4', name: '24K Gold Coins', type: 'gold', assetType: 'GOLD', unit: 'GRAM' }),
      makeHolding({ id: '5', name: 'Sovereign Gold Bond 2028', type: 'gold', assetType: 'SGB', symbol: 'SGB2028' }),
      makeHolding({ id: '6', name: 'SBI Funds Management', type: 'other', assetType: 'UNLISTED_EQUITY', symbol: 'SBIFML' }),
    ];

    assert.equal(categorizeHolding(holdings[0]), 'STOCK');
    assert.equal(categorizeHolding(holdings[1]), 'ETF');
    assert.equal(categorizeHolding(holdings[2]), 'MUTUAL_FUND');
    assert.equal(categorizeHolding(holdings[3]), 'GOLD');
    assert.equal(categorizeHolding(holdings[4]), 'SGB');
    assert.equal(categorizeHolding(holdings[5]), 'UNLISTED_EQUITY');

    const counts = getHoldingCategoryCounts(holdings);
    assert.equal(counts.stocksCount, 1);
    assert.equal(counts.etfCount, 1);
    assert.equal(counts.mfCount, 1);
    assert.equal(counts.goldCount, 2); // GOLD + SGB bucket
    assert.equal(counts.unlistedCount, 1);
  });

  it('computes allocation percentages reconciling to 100% across asset classes and brokers', () => {
    const holdings: InvestmentHolding[] = [
      makeHolding({ id: '1', name: 'TCS', assetType: 'STOCK', broker: 'Groww', currentValue: 50000, investedAmount: 40000 }),
      makeHolding({ id: '2', name: 'NIFTYBEES', assetType: 'ETF', broker: 'Zerodha', currentValue: 30000, investedAmount: 25000 }),
      makeHolding({ id: '3', name: 'Gold Coins', assetType: 'GOLD', broker: 'Direct', currentValue: 20000, investedAmount: 18000 }),
    ];

    const alloc = calculateInvestmentAllocation(holdings);
    assert.equal(alloc.totalValue, 100000);
    const typeSum = alloc.assetTypeList.reduce((acc, item) => acc + item.percentage, 0);
    assert.ok(Math.abs(typeSum - 100) < 0.01);
    const brokerSum = alloc.brokerList.reduce((acc, item) => acc + item.percentage, 0);
    assert.ok(Math.abs(brokerSum - 100) < 0.01);
  });

  it('sanitizes and persists all four Investment Display Modes', () => {
    assert.deepEqual(
      [...VALID_INVESTMENTS_DISPLAY_MODES],
      ['portfolio', 'ledger', 'terminal', 'groups']
    );
    assert.equal(sanitizeInvestmentsDisplayMode('ledger'), 'ledger');
    assert.equal(sanitizeInvestmentsDisplayMode('terminal'), 'terminal');
    assert.equal(sanitizeInvestmentsDisplayMode('groups'), 'groups');
    assert.equal(sanitizeInvestmentsDisplayMode('portfolio'), 'portfolio');
    assert.equal(sanitizeInvestmentsDisplayMode('invalid'), 'portfolio');
    assert.equal(sanitizeInvestmentsDisplayMode(null), 'portfolio');

    const store = new Map<string, string>();
    const prevWindow = (globalThis as any).window;
    (globalThis as any).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
    };
    try {
      saveInvestmentsDisplayMode('terminal');
      assert.equal(store.get(INVESTMENTS_DISPLAY_MODE_KEY), 'terminal');
      assert.equal(loadInvestmentsDisplayMode(), 'terminal');
      store.set(INVESTMENTS_DISPLAY_MODE_KEY, 'corrupt');
      assert.equal(loadInvestmentsDisplayMode(), 'portfolio');
    } finally {
      (globalThis as any).window = prevWindow;
    }
  });

  it('formats signed percentages without double plus signs and masks values in Privacy Mode', () => {
    assert.equal(formatPercentage(12.5, true), '+12.50%');
    assert.equal(formatPercentage(-4.25, true), '-4.25%');
    assert.equal(formatPercentage(0, true), '0.00%');
    assert.ok(!formatPercentage(12.5, true).includes('++'));

    assert.equal(formatRupee(2500, { showSign: true }), '+₹2,500');
    assert.equal(formatRupee(-2500, { showSign: true }), '-₹2,500');

    setGlobalDisplayPreferences({ privacyMode: true });
    assert.equal(formatRupee(125000), `₹${PRIVACY_MASK}`);
    assert.equal(formatRupee(125000, { compact: true }), `₹${PRIVACY_MASK}`);
  });

  it('contains zero hardcoded dark-only surfaces, border-l-4, animate-pulse, or window.confirm calls', () => {
    for (const rel of UI06_FILES) {
      const content = readSrc(rel);
      assert.ok(!/bg-slate-9[05]0/.test(content), `${rel} must not use bg-slate-900/950`);
      assert.ok(!/bg-\[#0[0-9a-fA-F]{5}/.test(content), `${rel} must not use hardcoded dark hex backgrounds`);
      assert.ok(!/from-blue-600|from-cyan-500/.test(content), `${rel} must not use legacy blue/cyan gradients`);
      assert.ok(!/border-l-4/.test(content), `${rel} must not use border-l-4`);
      assert.ok(!/animate-pulse/.test(content), `${rel} must not use decorative animate-pulse`);
      assert.ok(!/window\.confirm\s*\(/.test(content), `${rel} must not call window.confirm()`);
    }
  });

  it('eliminates double-plus formatting and raw rupee template leaks across UI 06 modules', () => {
    for (const rel of UI06_FILES) {
      const content = readSrc(rel);
      assert.ok(
        !/\+\{formatPercentage\(/.test(content) &&
          !/'\+' : ''\}\{formatPercentage\(/.test(content),
        `${rel} must not prepend '+' before formatPercentage(..., true)`
      );
      assert.ok(!/₹\$\{/.test(content), `${rel} must use formatRupee instead of raw ₹\${...}`);
    }
  });

  it('replaces misleading CAGR sort label with honest Return % label', () => {
    const pageSrc = readSrc('src/pages/Investments/InvestmentsPage.tsx');
    assert.ok(!pageSrc.includes("badge: 'CAGR'"), 'Sort option must not claim CAGR without annualized math');
    assert.ok(pageSrc.includes("badge: 'Return %'"), 'Sort option must use honest Return % badge');
  });

  it('preserves critical DOM IDs and adds all four display mode switcher IDs + delete modal', () => {
    const pageSrc = readSrc('src/pages/Investments/InvestmentsPage.tsx');
    const heroSrc = readSrc('src/components/financial/InvestmentPortfolioHero.tsx');
    const cardSrc = readSrc('src/components/financial/InvestmentHoldingCard.tsx');
    const allocSrc = readSrc('src/components/financial/InvestmentAllocationCard.tsx');
    const perfSrc = readSrc('src/components/financial/InvestmentPerformanceSection.tsx');
    const trendSrc = readSrc('src/components/financial/InvestmentTrendChart.tsx');
    const detailSrc = readSrc('src/components/financial/InvestmentDetailModal.tsx');
    const growwSrc = readSrc('src/components/financial/GrowwBalanceCard.tsx');

    for (const id of [
      'investments-page-root',
      'nav-tab-${tab.key}',
      'cat-${cat.key}',
      'btn-refresh-market-prices',
      'btn-price-settings',
      'btn-view-price-report',
      'btn-inv-mode-${m.id}',
      'modal-confirm-delete-investment',
      'btn-cancel-delete-investment',
      'btn-confirm-delete-investment',
    ]) {
      assert.ok(pageSrc.includes(id), `InvestmentsPage must retain ${id}`);
    }

    for (const id of [
      'investment-portfolio-hero',
      'btn-hero-add-holding',
      'btn-hero-record-investment',
      'btn-hero-add-sip',
      'btn-hero-track-ipo',
    ]) {
      assert.ok(heroSrc.includes(id), `InvestmentPortfolioHero must retain ${id}`);
    }

    assert.ok(cardSrc.includes('holding-card-${holding.id}'));
    assert.ok(cardSrc.includes('holding-quick-edit-${holding.id}'));
    assert.ok(cardSrc.includes('holding-menu-btn-${holding.id}'));
    assert.ok(allocSrc.includes('investment-allocation-card'));
    assert.ok(perfSrc.includes('investment-performance-section'));
    assert.ok(trendSrc.includes('investment-portfolio-trend-card'));
    assert.ok(trendSrc.includes('trend-period-${period}'));
    assert.ok(detailSrc.includes('investment-detail-modal'));
    assert.ok(growwSrc.includes('groww-account-summary-card'));
  });

  it('preserves EditInvestmentModal SGB/Jewellery type integrity and TrendChart honesty', () => {
    const editSrc = readSrc('src/components/forms/EditInvestmentModal.tsx');
    assert.ok(editSrc.includes("'SGB'"), 'EditInvestmentModal must preserve SGB assetType');
    assert.ok(editSrc.includes("'JEWELLERY'"), 'EditInvestmentModal must preserve JEWELLERY assetType');

    const trendSrc = readSrc('src/components/financial/InvestmentTrendChart.tsx');
    assert.ok(trendSrc.includes('hasEnoughHistory = chartData.length >= 2'));
    assert.ok(trendSrc.includes('never fabricates historical curves'));
  });

  it('keeps UI 07+ scope boundaries intact (SIP/IPO cards exist)', () => {
    assert.ok(fs.existsSync(path.join(ROOT, 'src/components/financial/IPOHoldingCard.tsx')));
    assert.ok(fs.existsSync(path.join(ROOT, 'src/components/forms/AddIPOModal.tsx')));
    assert.ok(fs.existsSync(path.join(ROOT, 'src/components/investments/SIPSafetyDashboard.tsx')));
  });
});
