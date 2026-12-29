import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  APPEARANCE_PRESETS,
  DEFAULT_APPEARANCE_PREFERENCES,
  DEFAULT_PRIMARY_NAV_DESTINATIONS,
  DEFAULT_QUICK_ACTION_ORDER,
  THEME_PRESET_LIST,
  THEME_REGISTRY,
  auditCustomAccent,
  auditThemeContrast,
  buildThemeCssVariables,
  exportPortableAppearanceJson,
  importPortableAppearanceJson,
  normalizeThemeId,
  resetAppearancePreferences,
  resetNavigationPreferences,
  resetSupportedSettingsOnly,
  resolveEffectiveThemeId,
  sanitizeAppearancePreferences,
  sanitizePrimaryNavDestinations,
  sanitizeQuickActionOrder,
} from '../src/services/themeEngine';
import { ALL_DASHBOARD_CARDS, DASHBOARD_PRESETS } from '../src/services/dashboardConfig';
import { ALL_SUPPORTED_ROUTES, getPageMeta } from '../src/utils/navigationConfig';
import {
  formatReconciliationMetric,
  isCountReconciliationCheck,
} from '../src/utils/reconciliationDisplay';

const ROOT = process.cwd();

function readRel(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

describe('UI 16 — Personalization Atelier, Settings & Preliminary Fixes', () => {
  it('preserves all 9 canonical theme IDs with exact luxury display titles and AA contrast', () => {
    assert.equal(THEME_PRESET_LIST.length, 9);
    const expected: Record<string, string> = {
      titanium_dark: 'Private Obsidian',
      midnight_amoled: 'Noir AMOLED',
      royal_sapphire: 'Midnight Sovereign',
      emerald_wealth: 'Botanical Pine',
      luxury_gold: 'Reserve Gold',
      graphite_silver: 'Obsidian Signature',
      aurora_violet: 'Imperial Plum',
      pearl_light: 'Alabaster Ivory',
      high_contrast_light: 'Archival White',
    };
    for (const [id, title] of Object.entries(expected)) {
      const def = THEME_REGISTRY[id as keyof typeof THEME_REGISTRY];
      assert.ok(def, `Missing theme ${id}`);
      assert.equal(def.name, title);
      const audit = auditThemeContrast(def);
      assert.ok(audit.accentButtonText >= 4.5, `${id} accent button contrast ${audit.accentButtonText} < 4.5`);
    }
    assert.equal(resolveEffectiveThemeId('system', 'dark'), 'titanium_dark');
    assert.equal(resolveEffectiveThemeId('system', 'light'), 'pearl_light');
  });

  it('migrates legacy theme IDs safely and validates all 6 curated Atelier presets', () => {
    assert.equal(normalizeThemeId('dark'), 'titanium_dark');
    assert.equal(normalizeThemeId('light'), 'pearl_light');
    assert.equal(normalizeThemeId('light_contrast'), 'high_contrast_light');
    assert.equal(normalizeThemeId('unknown_junk'), 'titanium_dark');

    assert.equal(APPEARANCE_PRESETS.length, 6);
    for (const preset of APPEARANCE_PRESETS) {
      const merged = sanitizeAppearancePreferences({ ...DEFAULT_APPEARANCE_PREFERENCES, ...preset.changes });
      assert.equal(merged.themeId, preset.changes.themeId);
      assert.equal(merged.effectIntensity, preset.changes.effectIntensity);
    }
  });

  it('audits custom accents for very light, very dark, high-saturation, and invalid hex values without altering status semantics', () => {
    const dark = THEME_REGISTRY.titanium_dark;
    const invalid = auditCustomAccent('not-a-hex', dark);
    assert.equal(invalid.valid, false);

    const veryLight = auditCustomAccent('#f8f8f0', dark);
    assert.equal(veryLight.valid, true);
    assert.equal(veryLight.buttonInk, '#070b14');
    assert.ok(veryLight.warnings.length > 0);

    const veryDark = auditCustomAccent('#08080c', dark);
    assert.equal(veryDark.valid, true);
    assert.equal(veryDark.buttonInk, '#ffffff');
    assert.ok(veryDark.warnings.length > 0);

    const vivid = auditCustomAccent('#ff00aa', dark);
    assert.equal(vivid.valid, true);
    assert.ok(vivid.warnings.some((w) => w.toLowerCase().includes('saturation')));

    const baseVars = buildThemeCssVariables(DEFAULT_APPEARANCE_PREFERENCES, 'dark');
    const customVars = buildThemeCssVariables(
      { ...DEFAULT_APPEARANCE_PREFERENCES, accentPreset: 'custom', customAccentHex: '#ff00aa' },
      'dark'
    );
    assert.equal(customVars['--color-positive'], baseVars['--color-positive']);
    assert.equal(customVars['--color-negative'], baseVars['--color-negative']);
    assert.equal(customVars['--color-warning'], baseVars['--color-warning']);
  });

  it('validates navigation destinations and Quick Update action ordering safely', () => {
    assert.deepEqual(
      sanitizePrimaryNavDestinations(['credit', 'invalid', 'credit']),
      ['home', 'credit', 'cashflow']
    );
    assert.deepEqual(
      sanitizePrimaryNavDestinations('bad'),
      [...DEFAULT_PRIMARY_NAV_DESTINATIONS]
    );
    assert.deepEqual(
      sanitizeQuickActionOrder(['investment', 'bogus', 'investment']),
      ['investment', 'cash', 'bank', 'card', 'khatabook']
    );
    assert.deepEqual(
      sanitizeQuickActionOrder(null),
      [...DEFAULT_QUICK_ACTION_ORDER]
    );
  });

  it('isolates Appearance, Navigation, and Supported resets cleanly', () => {
    const custom = sanitizeAppearancePreferences({
      ...DEFAULT_APPEARANCE_PREFERENCES,
      themeId: 'luxury_gold',
      fontFamily: 'jakarta',
      effectIntensity: 'cinematic',
      navigationStyle: 'compact',
      showNavLabels: false,
      primaryNavDestinations: ['home', 'investments', 'cashflow'],
      quickActionOrder: ['investment', 'cash', 'bank', 'card', 'khatabook'],
      defaultReportingPeriod: '1Y',
      privacyMode: true,
    });

    const appReset = resetAppearancePreferences({
      preservePrivacy: true,
      currentPrivacy: true,
      current: custom,
    });
    assert.equal(appReset.themeId, 'titanium_dark');
    assert.equal(appReset.navigationStyle, 'compact');
    assert.equal(appReset.showNavLabels, false);
    assert.deepEqual(appReset.primaryNavDestinations, ['home', 'investments', 'cashflow']);
    assert.equal(appReset.privacyMode, true);

    const navReset = resetNavigationPreferences(custom);
    assert.equal(navReset.themeId, 'luxury_gold');
    assert.equal(navReset.navigationStyle, 'floating');
    assert.equal(navReset.showNavLabels, true);
    assert.deepEqual(navReset.primaryNavDestinations, [...DEFAULT_PRIMARY_NAV_DESTINATIONS]);
    assert.deepEqual(navReset.quickActionOrder, [...DEFAULT_QUICK_ACTION_ORDER]);

    const supportedReset = resetSupportedSettingsOnly({
      preservePrivacy: false,
    });
    assert.equal(supportedReset.themeId, 'titanium_dark');
    assert.equal(supportedReset.navigationStyle, 'floating');
    assert.equal(supportedReset.defaultReportingPeriod, '6M');
    assert.equal(supportedReset.privacyMode, false);
  });

  it('enforces strict allowlist and prototype-pollution protection on portable appearance import/export', () => {
    const exported = exportPortableAppearanceJson({
      ...DEFAULT_APPEARANCE_PREFERENCES,
      themeId: 'royal_sapphire',
      density: 'compact',
      privacyMode: true,
    });
    const parsedExport = JSON.parse(exported);
    assert.equal(parsedExport.format, 'afinity-appearance-preferences');
    assert.equal('privacyMode' in parsedExport.preferences, false);

    const imported = importPortableAppearanceJson(exported);
    assert.equal(imported.ok, true);
    if (imported.ok) {
      assert.equal(imported.preferences.themeId, 'royal_sapphire');
      assert.equal(imported.preferences.density, 'compact');
      assert.equal('privacyMode' in imported.preferences, false);
    }

    const withSecrets = importPortableAppearanceJson(
      JSON.stringify({
        themeId: 'emerald_wealth',
        passcodeHash: 'secret',
        passcodeSalt: 'salt',
        biometricCredentialId: 'cred',
        privacyMode: true,
      })
    );
    assert.equal(withSecrets.ok, true);
    if (withSecrets.ok) {
      assert.equal(withSecrets.preferences.themeId, 'emerald_wealth');
      assert.equal('passcodeHash' in withSecrets.preferences, false);
      assert.equal('privacyMode' in withSecrets.preferences, false);
      assert.ok(withSecrets.warnings.length > 0);
    }

    const protoPolluted = importPortableAppearanceJson('{"__proto__":{"polluted":true},"themeId":"pearl_light"}');
    assert.equal(protoPolluted.ok, false);

    const malformed = importPortableAppearanceJson('{broken-json');
    assert.equal(malformed.ok, false);

    const unrelated = importPortableAppearanceJson('{"foo":"bar"}');
    assert.equal(unrelated.ok, false);
  });

  it('preserves all 20 Dashboard Composer cards, 4 presets, and settings deep-link routes', () => {
    assert.equal(ALL_DASHBOARD_CARDS.length, 20);
    assert.equal(DASHBOARD_PRESETS.length, 4);
    assert.ok(DASHBOARD_PRESETS.some((p) => p.key === 'balanced'));
    assert.ok(ALL_SUPPORTED_ROUTES.includes('/settings'));
    assert.ok(ALL_SUPPORTED_ROUTES.includes('/appearance'));
    assert.ok(ALL_SUPPORTED_ROUTES.includes('/personalization'));
    assert.equal(getPageMeta('/settings').shortTitle, 'Settings');
  });

  it('Fix A: formats Reconciliation Check 6 holding counts as plain integers (8, not ₹8) without modifying exact rupee contracts', () => {
    const countCheck = { id: 'holding-counts-audit', category: 'HOLDING_CLASSIFICATION' as const };
    assert.equal(isCountReconciliationCheck(countCheck), true);
    assert.equal(formatReconciliationMetric(countCheck, 8), '8');
    assert.equal(formatReconciliationMetric(countCheck, 0, { showSign: true }), '0');
    assert.equal(formatReconciliationMetric(countCheck, 2, { showSign: true }), '+2');

    const moneyCheck = { id: 'net-worth-parity', category: 'NET_WORTH' as const };
    assert.equal(isCountReconciliationCheck(moneyCheck), false);
    assert.ok(formatReconciliationMetric(moneyCheck, 8).includes('₹'));

    const reconSvc = readRel('src/services/reconciliationService.ts');
    assert.ok(reconSvc.includes('formatExactRupee'), 'Task 21 exact rupee contract must remain in reconciliationService.ts');
  });

  it('Fix B & C: wires semantic Recharts hover cursor tokens and explicit passed/warning/error verdict text', () => {
    const chartTheme = readRel('src/components/ui/ChartTheme.tsx');
    assert.ok(chartTheme.includes('cursorFill'));
    assert.ok(chartTheme.includes('cursorStroke'));

    const overviewPanel = readRel('src/components/analysis/intelligence/IntelligenceOverviewPanel.tsx');
    assert.ok(overviewPanel.includes('cursor={{ fill: chart.cursorFill'));

    const cashflowPanel = readRel('src/components/analysis/intelligence/IntelligenceCashflowPanel.tsx');
    assert.ok(cashflowPanel.includes('cursor={{ fill: chart.cursorFill'));

    const integrityHero = readRel('src/components/integrity/IntegrityHero.tsx');
    assert.ok(integrityHero.includes('passed ·'));
    assert.ok(integrityHero.includes('warning'));
    assert.ok(integrityHero.includes('error'));
  });

  it('keeps all reconstructed UI 16 Settings & Personalization Atelier files free of hardcoded dark-only slate/cyan utilities', () => {
    const files = [
      'src/components/settings/AtelierLivePreview.tsx',
      'src/components/settings/AppearanceAtelierPanel.tsx',
      'src/components/settings/NavigationStudioPanel.tsx',
      'src/components/settings/DashboardComposerPanel.tsx',
      'src/components/settings/SettingsSectionPanels.tsx',
      'src/components/settings/PersonalizationAtelierHub.tsx',
      'src/components/settings/SettingsModal.tsx',
      'src/components/dashboard/DashboardCustomizationModal.tsx',
      'src/pages/Settings/SettingsPage.tsx',
    ];
    for (const rel of files) {
      const src = readRel(rel);
      assert.doesNotMatch(
        src,
        /bg-slate-|text-slate-|border-slate-|bg-cyan-|text-cyan-|border-l-4|animate-pulse/,
        `${rel} contains prohibited hardcoded dark-only/legacy styling`
      );
    }
  });
});
