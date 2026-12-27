import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  THEME_PRESET_LIST,
  FONT_FAMILY_OPTIONS,
  auditThemeContrast,
  getRelativeLuminance,
} from '../src/services/themeEngine.ts';
import { DEFAULT_DASHBOARD_ORDER } from '../src/services/dashboardConfig.ts';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('Afinity Premium V3 — Visual Identity Reinvention', () => {
  it('bundles local variable fonts (Fraunces + Manrope) with zero Google Fonts CDN links', () => {
    const mainTsx = read('src/main.tsx');
    const indexHtml = read('index.html');

    assert.match(mainTsx, /@fontsource-variable\/fraunces/);
    assert.match(mainTsx, /@fontsource-variable\/manrope/);
    assert.doesNotMatch(indexHtml, /fonts\.googleapis\.com/i);
    assert.doesNotMatch(indexHtml, /fonts\.gstatic\.com/i);

    const defaultFont = FONT_FAMILY_OPTIONS.find((f) => f.id === 'outfit_jakarta');
    assert.ok(defaultFont, 'Default font preset ID must be preserved');
    assert.match(defaultFont.headingStack, /Fraunces Variable/);
    assert.match(defaultFont.bodyStack, /Manrope Variable/);
  });

  it('defines 9 distinct V3 theme personalities with full WCAG AA contrast and true light surfaces', () => {
    assert.equal(THEME_PRESET_LIST.length, 9);

    const bgSet = new Set<string>();
    const pairSet = new Set<string>();

    for (const theme of THEME_PRESET_LIST) {
      bgSet.add(theme.tokens.bgBase.toLowerCase());
      pairSet.add(`${theme.tokens.bgBase.toLowerCase()}|${theme.tokens.accentPrimary.toLowerCase()}`);

      const audit = auditThemeContrast(theme);
      assert.equal(
        audit.passesCoreAA,
        true,
        `Theme ${theme.id} failed core AA: ${JSON.stringify(audit)}`
      );
      assert.ok(
        audit.normalTextOnModal >= 4.5,
        `Theme ${theme.id} modal text contrast ${audit.normalTextOnModal} < 4.5`
      );
      assert.ok(
        audit.normalTextOnInput >= 4.5,
        `Theme ${theme.id} input text contrast ${audit.normalTextOnInput} < 4.5`
      );

      if (theme.mode === 'light') {
        const bgLum = getRelativeLuminance(theme.tokens.bgBase);
        const cardLum = getRelativeLuminance(theme.tokens.bgCard);
        assert.ok(bgLum > 0.7, `Light theme ${theme.id} bgBase luminance too dark: ${bgLum}`);
        assert.ok(cardLum > 0.7, `Light theme ${theme.id} bgCard luminance too dark: ${cardLum}`);
      }
    }

    assert.equal(bgSet.size, 9, 'All 9 themes must have distinct bgBase values');
    assert.equal(pairSet.size, 9, 'All 9 themes must have distinct bgBase|accentPrimary pairs');
  });

  it('preserves all 20 Home Dashboard cards', () => {
    assert.equal(DEFAULT_DASHBOARD_ORDER.length, 20);
  });

  it('uses an asymmetric floating BottomNav dock without grid-cols-6 and a solid AfinityLogo wordmark', () => {
    const bottomNav = read('src/components/navigation/BottomNav.tsx');
    const logo = read('src/components/brand/AfinityLogo.tsx');

    assert.doesNotMatch(bottomNav, /grid-cols-6/);
    assert.match(bottomNav, /id="bottom-nav-quick-update-btn"/);
    assert.match(bottomNav, /data-ui-v2/);

    assert.doesNotMatch(logo, /bg-clip-text\s+text-transparent/);
    assert.match(logo, /<svg/);
  });

  it('removes fabricated fallback metrics from NetWorthHero, AssetLiabilityGrid, NetWorthTrendChart, and HomePage', () => {
    const hero = read('src/components/financial/NetWorthHero.tsx');
    const grid = read('src/components/financial/AssetLiabilityGrid.tsx');
    const chart = read('src/components/financial/NetWorthTrendChart.tsx');
    const home = read('src/pages/Home/HomePage.tsx');

    for (const forbidden of ['137450', '68475', '56800', 'cashflowChangeAmount = 6800']) {
      assert.ok(!hero.includes(forbidden), `Fabricated fallback "${forbidden}" still in NetWorthHero`);
    }
    for (const forbidden of ['3 Accounts + 1 FD', '2 People', '4 Active Cards', '11.8% Avg Util', 'Due Aug 28', '+4.8% MTD']) {
      assert.ok(!grid.includes(forbidden), `Fabricated static copy "${forbidden}" still in AssetLiabilityGrid`);
    }
    assert.ok(!chart.includes('482875'), 'Hardcoded 482875 fallback still in NetWorthTrendChart');
    assert.ok(!home.includes('estimatedBaseSalary = 125000'), 'Fabricated salary fallback still in HomePage');
  });

  it('eliminates hardcoded dark surface classes across all V3 Home Dashboard & financial widgets', () => {
    const v3Files = [
      'src/components/financial/NetWorthHero.tsx',
      'src/components/financial/NetWorthMiniTrendSparkline.tsx',
      'src/components/financial/AssetLiabilityGrid.tsx',
      'src/components/financial/PortfolioDistributionDonut.tsx',
      'src/components/financial/NetWorthTrendChart.tsx',
      'src/components/financial/AccountCard.tsx',
      'src/components/khatabook/KhatabookHomeWidget.tsx',
      'src/components/dashboard/DailyMoneyOverviewCard.tsx',
      'src/components/dashboard/UpcomingCommitmentsTimeline.tsx',
      'src/components/dashboard/DataHealthIndicator.tsx',
      'src/components/dashboard/FinancialHealthSummary.tsx',
      'src/components/dashboard/ActionRequiredAlerts.tsx',
      'src/components/dashboard/AvailableCashCommitmentsCard.tsx',
      'src/components/dashboard/LiquiditySnapshotCard.tsx',
      'src/components/dashboard/MonthlyCashflowCommandCard.tsx',
      'src/components/dashboard/BudgetHealthHomeCard.tsx',
      'src/components/dashboard/FinancialGoalsHomeCard.tsx',
      'src/components/dashboard/RecentActivityHomeCard.tsx',
      'src/components/dashboard/QuickFinancialSnapshot.tsx',
      'src/pages/Home/HomePage.tsx',
    ];

    const forbiddenPatterns = [
      /\bbg-\[#0/,
      /\bbg-\[#1/,
      /\bfrom-\[#0/,
      /\bfrom-\[#1/,
      /\bbg-slate-950\b/,
      /\bbg-slate-900\b/,
      /\bbg-slate-800\b/,
    ];

    for (const rel of v3Files) {
      const content = read(rel);
      assert.match(content, /data-ui-v2/, `${rel} must opt into data-ui-v2`);
      for (const re of forbiddenPatterns) {
        assert.doesNotMatch(content, re, `${rel} contains forbidden hardcoded dark class matching ${re}`);
      }
    }
  });
});
