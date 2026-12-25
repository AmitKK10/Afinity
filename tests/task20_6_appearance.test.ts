import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  THEME_PRESET_LIST,
  THEME_REGISTRY,
  DEFAULT_APPEARANCE_PREFERENCES,
  auditThemeContrast,
  buildThemeCssVariables,
  extractPortableAppearance,
  getContrastRatio,
  isValidHexColor,
  normalizeThemeId,
  pickAccessibleTextColor,
  resetAppearancePreferences,
  resolveAccentColors,
  resolveEffectiveThemeId,
  sanitizeAppearancePreferences,
  sanitizeHexColor,
} from '../src/services/themeEngine';
import {
  stripDeviceSecuritySettings,
  mergePortableWithDeviceSecuritySettings,
} from '../src/services/backupRestoreService';
import {
  formatRupee,
  getGlobalDisplayPreferences,
  setGlobalDisplayPreferences,
  PRIVACY_MASK,
} from '../src/utils/formatters';
import type { UserSettings } from '../src/types';

describe('Task 20.6 — Theme Engine, Appearance Studio & Personalization', () => {
  it('defines all 9 required theme presets with complete semantic token contracts', () => {
    const expectedIds = [
      'titanium_dark',
      'midnight_amoled',
      'royal_sapphire',
      'emerald_wealth',
      'luxury_gold',
      'graphite_silver',
      'aurora_violet',
      'pearl_light',
      'high_contrast_light',
    ];
    assert.equal(THEME_PRESET_LIST.length, 9);
    for (const id of expectedIds) {
      assert.ok(id in THEME_REGISTRY, `Missing theme preset: ${id}`);
      const def = THEME_REGISTRY[id as keyof typeof THEME_REGISTRY];
      assert.ok(def.name.length > 0);
      assert.ok(isValidHexColor(def.metaThemeColor), `Invalid metaThemeColor on ${id}`);
      assert.equal(def.swatches.length, 4);
      assert.ok(def.tokens.bgBase);
      assert.ok(def.tokens.bgCard);
      assert.ok(def.tokens.bgModal);
      assert.ok(def.tokens.textPrimary);
      assert.ok(def.tokens.textSecondary);
      assert.ok(def.tokens.textMuted);
      assert.ok(def.tokens.accentPrimary);
      assert.ok(def.tokens.accentContrastText);
      assert.ok(def.tokens.positive);
      assert.ok(def.tokens.negative);
      assert.ok(def.tokens.warning);
      assert.ok(def.tokens.info);
      assert.ok(def.tokens.focusRing);
      assert.ok(def.tokens.chartTooltipBg);
      assert.ok(def.tokens.chartTooltipText);
    }
  });

  it('maps legacy theme identifiers safely and falls back on invalid identifiers', () => {
    assert.equal(normalizeThemeId('dark'), 'titanium_dark');
    assert.equal(normalizeThemeId('titanium'), 'titanium_dark');
    assert.equal(normalizeThemeId('midnight_dark'), 'titanium_dark');
    assert.equal(normalizeThemeId('midnight'), 'titanium_dark');
    assert.equal(normalizeThemeId('light'), 'pearl_light');
    assert.equal(normalizeThemeId('light_contrast'), 'high_contrast_light');
    assert.equal(normalizeThemeId('system'), 'system');
    assert.equal(normalizeThemeId('__proto__'), 'titanium_dark');
    assert.equal(normalizeThemeId('non_existent_theme'), 'titanium_dark');
    assert.equal(normalizeThemeId(null), 'titanium_dark');
    assert.equal(normalizeThemeId(undefined), 'titanium_dark');
    assert.equal(normalizeThemeId(123), 'titanium_dark');
  });

  it('resolves System Appearance according to OS color scheme', () => {
    assert.equal(resolveEffectiveThemeId('system', 'dark'), 'titanium_dark');
    assert.equal(resolveEffectiveThemeId('system', 'light'), 'pearl_light');
    assert.equal(resolveEffectiveThemeId('midnight_amoled', 'light'), 'midnight_amoled');
    assert.equal(resolveEffectiveThemeId('high_contrast_light', 'dark'), 'high_contrast_light');
  });

  it('passes WCAG 2.2 AA core contrast ratios for all 9 theme presets', () => {
    for (const theme of THEME_PRESET_LIST) {
      const audit = auditThemeContrast(theme);
      assert.equal(
        audit.passesCoreAA,
        true,
        `Contrast audit failed for ${theme.id}: ${JSON.stringify(audit)}`
      );
      assert.ok(audit.normalTextOnCard >= 4.5, `${theme.id} normal text < 4.5`);
      assert.ok(audit.mutedTextOnCard >= 4.5, `${theme.id} muted text < 4.5`);
      assert.ok(audit.accentButtonText >= 4.5, `${theme.id} accent button text < 4.5`);
      assert.ok(audit.positiveOnCard >= 4.5, `${theme.id} positive text < 4.5`);
      assert.ok(audit.negativeOnCard >= 4.5, `${theme.id} negative text < 4.5`);
      assert.ok(audit.warningOnCard >= 4.5, `${theme.id} warning text < 4.5`);
      assert.ok(audit.axisOnBase >= 3.0, `${theme.id} chart axis < 3.0`);
    }
  });

  it('strictly validates custom accent hex colors and blocks arbitrary CSS injection', () => {
    assert.equal(isValidHexColor('#0ea5e9'), true);
    assert.equal(isValidHexColor('#ABCDEF'), true);
    assert.equal(isValidHexColor('red'), false);
    assert.equal(isValidHexColor('#fff'), false);
    assert.equal(isValidHexColor('#0ea5e9; background:url(evil)'), false);
    assert.equal(isValidHexColor('var(--evil)'), false);
    assert.equal(sanitizeHexColor('  #0EA5E9  '), '#0ea5e9');
    assert.equal(sanitizeHexColor('javascript:alert(1)'), null);

    const sanitized = sanitizeAppearancePreferences({
      accentPreset: 'custom',
      customAccentHex: '#000;background:red',
    });
    assert.equal(sanitized.accentPreset, 'theme_default');
    assert.equal(sanitized.customAccentHex, null);

    const darkInk = pickAccessibleTextColor('#e2e8f0');
    const lightInk = pickAccessibleTextColor('#0f172a');
    assert.equal(darkInk, '#070b14');
    assert.equal(lightInk, '#ffffff');
    assert.ok(getContrastRatio(darkInk, '#e2e8f0') >= 10);
    assert.ok(getContrastRatio(lightInk, '#0f172a') >= 15);
  });

  it('ensures accent customization never overrides semantic financial status tokens', () => {
    const theme = THEME_REGISTRY.titanium_dark;
    const vars = buildThemeCssVariables(
      sanitizeAppearancePreferences({
        themeId: 'titanium_dark',
        accentPreset: 'custom',
        customAccentHex: '#ec4899',
      }),
      'dark'
    );
    assert.equal(vars['--color-accent-primary'], '#ec4899');
    assert.equal(vars['--color-positive'], theme.tokens.positive);
    assert.equal(vars['--color-negative'], theme.tokens.negative);
    assert.equal(vars['--color-warning'], theme.tokens.warning);

    const accent = resolveAccentColors(
      { accentPreset: 'custom', customAccentHex: '#facc15' },
      theme
    );
    assert.equal(accent.contrastText, '#070b14');
  });

  it('sanitizes malformed appearance payloads, strips unknown keys, and resets cleanly', () => {
    const poisoned = {
      themeId: 'luxury_gold',
      density: 'huge',
      fontScale: 'giant',
      cardStyle: 'glass_neon',
      cardRadius: 'circle',
      numberDecimals: 9,
      numberingSystem: 'mars',
      animations: 'disco',
      privacyMode: true,
      __proto__: { polluted: true },
      extraSecret: 'leak',
    };
    const clean = sanitizeAppearancePreferences(poisoned);
    assert.equal(clean.themeId, 'luxury_gold');
    assert.equal(clean.density, DEFAULT_APPEARANCE_PREFERENCES.density);
    assert.equal(clean.fontScale, DEFAULT_APPEARANCE_PREFERENCES.fontScale);
    assert.equal(clean.cardStyle, DEFAULT_APPEARANCE_PREFERENCES.cardStyle);
    assert.equal(clean.cardRadius, DEFAULT_APPEARANCE_PREFERENCES.cardRadius);
    assert.equal(clean.numberDecimals, 0);
    assert.equal(clean.numberingSystem, 'indian');
    assert.equal(clean.animations, 'standard');
    assert.equal(clean.privacyMode, true);
    assert.equal('extraSecret' in clean, false);

    const portable = extractPortableAppearance(clean);
    assert.equal('privacyMode' in portable, false);
    assert.equal(portable.themeId, 'luxury_gold');

    const reset = resetAppearancePreferences();
    assert.deepEqual(reset, DEFAULT_APPEARANCE_PREFERENCES);
  });

  it('preserves unrelated financial settings and isolates device credentials across backup sanitization', () => {
    const existingDevice: UserSettings = {
      id: 'user_settings',
      currency: 'INR',
      theme: 'dark',
      numberingSystem: 'indian',
      biometricLock: true,
      dataVersion: 1,
      passcodeEnabled: true,
      passcodeHash: 'REAL_HASH',
      passcodeSalt: 'REAL_SALT',
      biometricCredentialId: 'REAL_CRED',
      budgetAlertThresholdDefault: 80,
      appearance: extractPortableAppearance({
        ...DEFAULT_APPEARANCE_PREFERENCES,
        themeId: 'titanium_dark',
      }),
    };

    const untrustedImport: UserSettings = {
      id: 'user_settings',
      currency: 'INR',
      theme: 'light',
      numberingSystem: 'international',
      biometricLock: false,
      dataVersion: 1,
      passcodeEnabled: false,
      passcodeHash: 'EVIL_HASH',
      appearance: {
        version: 1,
        themeId: 'royal_sapphire',
        accentPreset: 'custom',
        customAccentHex: 'invalid-css' as unknown as null,
        fontFamily: 'jakarta',
        fontScale: 'large',
        density: 'spacious',
        cardStyle: 'outlined',
        cardRadius: 'soft',
        numberDisplayMode: 'compact',
        numberingSystem: 'international',
        numberDecimals: 2,
        showChartGrid: false,
        showChartLegend: true,
        chartPaletteMode: 'semantic',
        animations: 'reduced',
        effectIntensity: 'balanced',
        privacyMode: true,
      } as UserSettings['appearance'],
    };

    const exported = stripDeviceSecuritySettings(untrustedImport);
    assert.equal('passcodeHash' in exported, false);
    assert.equal(exported.appearance?.themeId, 'royal_sapphire');
    assert.equal(exported.appearance?.accentPreset, 'theme_default');
    assert.equal(exported.appearance?.customAccentHex, null);
    assert.equal('privacyMode' in (exported.appearance || {}), false);

    const merged = mergePortableWithDeviceSecuritySettings(untrustedImport, existingDevice);
    assert.equal(merged.passcodeHash, 'REAL_HASH');
    assert.equal(merged.passcodeSalt, 'REAL_SALT');
    assert.equal(merged.biometricCredentialId, 'REAL_CRED');
    assert.equal(merged.budgetAlertThresholdDefault, 80);
    assert.equal(merged.appearance?.themeId, 'royal_sapphire');
    assert.equal(merged.appearance?.fontFamily, 'jakarta');
    assert.equal('privacyMode' in (merged.appearance || {}), false);
  });

  it('formats Indian/international, exact/compact, decimals, privacy masking, and guards non-finite values', () => {
    const prev = getGlobalDisplayPreferences();
    try {
      setGlobalDisplayPreferences({
        numberingSystem: 'indian',
        numberDisplayMode: 'exact',
        decimals: 0,
        privacyMode: false,
      });
      assert.equal(formatRupee(1245678), '₹12,45,678');
      assert.equal(formatRupee(Number.NaN), '₹0');
      assert.equal(formatRupee(Infinity), '₹0');
      assert.equal(formatRupee(-5000), '-₹5,000');

      setGlobalDisplayPreferences({ numberingSystem: 'international', numberDisplayMode: 'compact' });
      assert.equal(formatRupee(1500000), '₹1.5 M');
      assert.equal(formatRupee(1245678, { exact: true, numberingSystem: 'international' }), '₹1,245,678');

      setGlobalDisplayPreferences({ numberDisplayMode: 'exact', privacyMode: true });
      assert.equal(formatRupee(50000), `₹${PRIVACY_MASK}`);
      assert.equal(formatRupee(50000, { exact: true }), '₹50,000');
      assert.equal(formatRupee(50000, { maskIfPrivate: false }), '₹50,000');
    } finally {
      setGlobalDisplayPreferences(prev);
    }
  });

  it('keeps ThemePreviewCard isolated from IndexedDB, repository, and accounting services', () => {
    const previewPath = path.resolve('src/components/settings/ThemePreviewCard.tsx');
    const source = fs.readFileSync(previewPath, 'utf8');
    assert.ok(!source.includes('services/db'), 'Preview must not import Dexie db');
    assert.ok(!source.includes('services/repository'), 'Preview must not import repository');
    assert.ok(!source.includes('services/calculations'), 'Preview must not import accounting engine');
    assert.ok(source.includes('illustrative only'), 'Preview must label synthetic data explicitly');
  });
});
