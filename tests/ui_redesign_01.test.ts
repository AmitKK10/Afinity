import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_APPEARANCE_PREFERENCES,
  EFFECT_INTENSITY_OPTIONS,
  THEME_PRESET_LIST,
  auditThemeContrast,
  buildThemeCssVariables,
  extractPortableAppearance,
  resolveAccentColors,
  sanitizeAppearancePreferences,
} from '../src/services/themeEngine';
import {
  mergePortableWithDeviceSecuritySettings,
  stripDeviceSecuritySettings,
} from '../src/services/backupRestoreService';
import type { UserSettings } from '../src/types';

const REQUIRED_V2_TOKENS = [
  'bgGlass',
  'bgGlassStrong',
  'bgOverlay',
  'bgNav',
  'borderGlass',
  'borderHighlight',
  'divider',
  'gradientAccent',
  'shadowSm',
  'shadowGlow',
  'meshGradient',
  'ambientGlow',
  'metallicHighlight',
  'decorativeOrb1',
  'decorativeOrb2',
] as const;

describe('UI Redesign 01 — Mobile Design Foundation & Theme Reconstruction V2', () => {
  it('populates complete V2 surface, glass, ambient, and gradient tokens for all 9 themes', () => {
    assert.equal(THEME_PRESET_LIST.length, 9);
    for (const theme of THEME_PRESET_LIST) {
      for (const token of REQUIRED_V2_TOKENS) {
        const value = theme.tokens[token];
        assert.ok(
          typeof value === 'string' && value.trim().length > 0,
          `Theme ${theme.id} missing V2 token ${token}`
        );
      }

      const vars = buildThemeCssVariables(
        { ...DEFAULT_APPEARANCE_PREFERENCES, themeId: theme.id },
        theme.mode
      );
      assert.ok(vars['--color-bg-glass'], `${theme.id} missing --color-bg-glass`);
      assert.ok(vars['--color-bg-overlay'], `${theme.id} missing --color-bg-overlay`);
      assert.ok(vars['--gradient-accent'], `${theme.id} missing --gradient-accent`);
      assert.ok(vars['--mesh-gradient'], `${theme.id} missing --mesh-gradient`);
      assert.ok(vars['--ambient-glow'], `${theme.id} missing --ambient-glow`);
      assert.ok(vars['--metallic-highlight'], `${theme.id} missing --metallic-highlight`);
      assert.ok(vars['--decorative-orb-1'], `${theme.id} missing --decorative-orb-1`);
      assert.ok(vars['--decorative-orb-2'], `${theme.id} missing --decorative-orb-2`);
    }
  });

  it('gives all 9 theme presets distinct base and accent visual identities', () => {
    const baseColors = new Set(THEME_PRESET_LIST.map((t) => t.tokens.bgBase.toLowerCase()));
    assert.equal(
      baseColors.size,
      THEME_PRESET_LIST.length,
      'Each of the 9 themes must have a distinct bgBase canvas color'
    );

    const signatures = new Set(
      THEME_PRESET_LIST.map(
        (t) => `${t.tokens.bgBase.toLowerCase()}|${t.tokens.accentPrimary.toLowerCase()}`
      )
    );
    assert.equal(signatures.size, THEME_PRESET_LIST.length);
  });

  it('passes WCAG 2.2 AA contrast across cards, modals, inputs, and CTAs for all 9 themes', () => {
    for (const theme of THEME_PRESET_LIST) {
      const audit = auditThemeContrast(theme);
      assert.equal(
        audit.passesCoreAA,
        true,
        `Core AA failed for ${theme.id}: ${JSON.stringify(audit)}`
      );
      assert.ok(
        audit.normalTextOnModal >= 4.5,
        `${theme.id} modal text contrast ${audit.normalTextOnModal} < 4.5`
      );
      assert.ok(
        audit.normalTextOnInput >= 4.5,
        `${theme.id} input text contrast ${audit.normalTextOnInput} < 4.5`
      );

      const accent = resolveAccentColors(
        { accentPreset: 'theme_default', customAccentHex: null },
        theme
      );
      assert.ok(accent.gradientAccent.length > 0);
      assert.ok(accent.shadowGlow.length > 0);
    }
  });

  it('validates, sanitizes, and preserves effectIntensity across portable backup/restore', () => {
    assert.deepEqual(
      EFFECT_INTENSITY_OPTIONS.map((o) => o.id),
      ['minimal', 'balanced', 'premium', 'cinematic']
    );
    assert.equal(DEFAULT_APPEARANCE_PREFERENCES.effectIntensity, 'balanced');

    for (const mode of ['minimal', 'balanced', 'premium', 'cinematic'] as const) {
      const clean = sanitizeAppearancePreferences({ effectIntensity: mode });
      assert.equal(clean.effectIntensity, mode);
      assert.equal(extractPortableAppearance(clean).effectIntensity, mode);
    }

    const poisoned = sanitizeAppearancePreferences({
      effectIntensity: 'ultra_neon_hax',
    });
    assert.equal(poisoned.effectIntensity, 'balanced');

    const device: UserSettings = {
      id: 'user_settings',
      currency: 'INR',
      theme: 'dark',
      numberingSystem: 'indian',
      biometricLock: false,
      dataVersion: 1,
      passcodeEnabled: true,
      passcodeHash: 'KEEP_HASH',
      passcodeSalt: 'KEEP_SALT',
      appearance: extractPortableAppearance(DEFAULT_APPEARANCE_PREFERENCES),
    };

    const imported: UserSettings = {
      id: 'user_settings',
      currency: 'INR',
      theme: 'light',
      numberingSystem: 'indian',
      biometricLock: false,
      dataVersion: 1,
      appearance: {
        ...extractPortableAppearance(DEFAULT_APPEARANCE_PREFERENCES),
        themeId: 'aurora_violet',
        effectIntensity: 'cinematic',
      },
    };

    const exported = stripDeviceSecuritySettings(imported);
    assert.equal(exported.appearance?.effectIntensity, 'cinematic');

    const merged = mergePortableWithDeviceSecuritySettings(imported, device);
    assert.equal(merged.passcodeHash, 'KEEP_HASH');
    assert.equal(merged.appearance?.themeId, 'aurora_violet');
    assert.equal(merged.appearance?.effectIntensity, 'cinematic');
  });

  it('keeps DesignShowcasePage isolated from vault services and gated behind import.meta.env.DEV', () => {
    const showcasePath = path.resolve('src/pages/DesignShowcase/DesignShowcasePage.tsx');
    const showcaseSrc = fs.readFileSync(showcasePath, 'utf8');
    assert.ok(!showcaseSrc.includes('services/db'), 'Showcase must not import db');
    assert.ok(!showcaseSrc.includes('services/repository'), 'Showcase must not import repository');
    assert.ok(!showcaseSrc.includes('services/calculations'), 'Showcase must not import calculations');

    const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
    assert.ok(
      appSrc.includes('import.meta.env.DEV'),
      'DesignShowcase route must be gated behind import.meta.env.DEV'
    );
    assert.ok(
      appSrc.includes('DesignShowcasePage'),
      'App.tsx must register dev-only DesignShowcasePage'
    );
  });

  it('removes hardcoded dark-only backgrounds from reconstructed shared UI primitives', () => {
    const filesToAudit = [
      'src/components/ui/SelectionSheet.tsx',
      'src/components/ui/Skeleton.tsx',
      'src/components/ui/QuickAction.tsx',
      'src/components/ui/MoneyDisplay.tsx',
      'src/components/ui/PageState.tsx',
      'src/components/ui/Badge.tsx',
      'src/components/ui/MetricCard.tsx',
      'src/components/ui/FinancialCard.tsx',
      'src/components/ui/Modal.tsx',
      'src/components/ui/BottomSheet.tsx',
      'src/components/ui/ProgressBar.tsx',
      'src/components/ui/EmptyState.tsx',
    ];

    const forbiddenDarkRegex = /\b(?:bg-\[#0|bg-\[#1|bg-slate-950|bg-slate-900|bg-slate-800|from-\[#1|to-\[#0|dark:from-\[#1)/;

    for (const relPath of filesToAudit) {
      const content = fs.readFileSync(path.resolve(relPath), 'utf8');
      assert.equal(
        forbiddenDarkRegex.test(content),
        false,
        `Found hardcoded dark background class in ${relPath}`
      );
      assert.ok(
        content.includes('data-ui-v2') || content.includes('<FinancialCard'),
        `${relPath} should opt into V2 styling via data-ui-v2 or FinancialCard`
      );
    }
  });
});
