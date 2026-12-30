import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  APPEARANCE_STORAGE_KEY,
  THEME_PRESET_LIST,
  DEFAULT_APPEARANCE_PREFERENCES,
  auditThemeContrast,
  auditCustomAccent,
  buildThemeCssVariables,
  getContrastRatio,
  resolveEffectiveThemeId,
  sanitizeAppearancePreferences,
} from '../src/services/themeEngine.ts';

const ROOT = process.cwd();
const readSource = (relPath: string): string =>
  fs.readFileSync(path.join(ROOT, relPath), 'utf8');

const LEGACY_DARK_PATTERNS: ReadonlyArray<{ label: string; regex: RegExp }> = [
  { label: 'hardcoded dark hex bg-[#0...]', regex: /\bbg-\[#0[0-9a-fA-F]{3,5}/ },
  { label: 'hardcoded dark hex gradient from-[#0...]', regex: /\b(?:from|via|to)-\[#0[0-9a-fA-F]{3,5}/ },
  { label: 'legacy bg-slate-900/950', regex: /\bbg-slate-9(?:00|50)\b/ },
  { label: 'legacy bg-slate-800', regex: /\bbg-slate-800\b/ },
  { label: 'legacy border-slate-700/800', regex: /\bborder-slate-(?:700|800)\b/ },
  { label: 'legacy text-[#110f0d]', regex: /text-\[#110f0d\]/ },
];

describe('UI 18 — Final Visual Quality Audit, Theme Correction & Mobile Refinement', () => {
  it('uses canonical appearance storage key afinity_appearance', () => {
    assert.equal(APPEARANCE_STORAGE_KEY, 'afinity_appearance');
  });

  it('keeps zero legacy hardcoded dark/slate/cyan/low-contrast classes in CashflowAnalyticsView (Fix A)', () => {
    const src = readSource('src/components/cashflow/CashflowAnalyticsView.tsx');
    for (const check of LEGACY_DARK_PATTERNS) {
      assert.equal(
        check.regex.test(src),
        false,
        `CashflowAnalyticsView.tsx should not contain ${check.label}`
      );
    }
    assert.match(src, /CartesianGrid/, 'CashflowAnalyticsView should render themed Recharts CartesianGrid');
    assert.match(src, /var\(--color-bg-card\)/, 'CashflowAnalyticsView should use V3 card surface tokens');
    assert.match(src, /pb-28 sm:pb-12/, 'CashflowAnalyticsView should reserve bottom dock clearance');
  });

  it('preserves clean tokens, bottom clearance, and high-contrast action buttons in CategoryLibraryWorkspace (Fix B)', () => {
    const src = readSource('src/components/categories/CategoryLibraryWorkspace.tsx');
    assert.equal(/text-\[#110f0d\]/.test(src), false, 'CategoryLibraryWorkspace must not hardcode dark ink on warning buttons');
    assert.match(src, /text-\[var\(--color-text-inverse\)\]/, 'Warning action button should use --color-text-inverse');
    assert.match(src, /pb-24 sm:pb-8/, 'CategoryLibraryWorkspace should reserve floating bottom dock clearance');
    assert.equal(/\+\s*<Plus\b/.test(src), false, 'CategoryLibraryWorkspace must not duplicate + with Plus icon');
    assert.match(src, /min-w-\[36px\] min-h-\[36px\]/, 'Subcategory row controls should have accessible touch targets');
  });

  it('keeps live security, onboarding, account creation, and settings files free of legacy dark surfaces', () => {
    const filesToAudit = [
      'src/components/security/PasscodeLockScreen.tsx',
      'src/components/security/PasscodeSetupModal.tsx',
      'src/components/forms/AddAccountModal.tsx',
      'src/components/onboarding/OnboardingModal.tsx',
      'src/components/settings/AppearanceAtelierPanel.tsx',
      'src/components/settings/DashboardComposerPanel.tsx',
      'src/components/settings/NavigationStudioPanel.tsx',
      'src/components/settings/SettingsSectionPanels.tsx',
      'src/components/settings/PersonalizationAtelierHub.tsx',
      'src/pages/Widgets/WidgetsPage.tsx',
    ];

    for (const rel of filesToAudit) {
      const src = readSource(rel);
      for (const check of LEGACY_DARK_PATTERNS) {
        assert.equal(
          check.regex.test(src),
          false,
          `${rel} should not contain ${check.label}`
        );
      }
    }
  });

  it('guards light-theme hydration and preserves user appearance across reload, reset, and clear', () => {
    const ctxSrc = readSource('src/context/FinancialDataContext.tsx');
    assert.match(ctxSrc, /hasLoadedSettingsRef/, 'FinancialDataContext must guard initial persistence before Dexie load');
    assert.match(ctxSrc, /lastAppliedDbAppearanceJsonRef/, 'FinancialDataContext must avoid clobbering local appearance with unchanged DB value');
    assert.match(ctxSrc, /readStoredAppearance\(/, 'FinancialDataContext must initialize theme from stored appearance');

    const repoSrc = readSource('src/services/repository.ts');
    assert.match(repoSrc, /preservedSecurityAndPrefs/, 'repository.ts must preserve user theme/appearance/numbering preferences during reset/clear');
    const appearancePreserveMatches = repoSrc.match(/existingSettings\.appearance\s*\?\s*\{\s*appearance:\s*existingSettings\.appearance\s*\}/g) ?? [];
    assert.ok(appearancePreserveMatches.length >= 2, 'Both clearAllData and resetToDemoData must preserve appearance');
    const spreadMatches = repoSrc.match(/\.\.\.preservedSecurityAndPrefs/g) ?? [];
    assert.ok(spreadMatches.length >= 2, 'Both clearAllData and resetToDemoData must merge preservedSecurityAndPrefs back into settings');
  });

  it('keeps App route aliases, BottomNav safe-area clearance, and CSS data-nav-labels selector synchronized', () => {
    const appSrc = readSource('src/App.tsx');
    assert.match(appSrc, /path="\/cashflow\/analytics"/);
    assert.match(appSrc, /path="\/categories\/money-categories"/);
    assert.match(appSrc, /env\(safe-area-inset-bottom,0px\)/, 'Main scroll container must include safe-area-inset-bottom clearance');

    const cssSrc = readSource('src/index.css');
    assert.match(cssSrc, /html\[data-nav-labels="hidden"\]\s*\.af-nav-label/, 'CSS selector must match themeEngine data-nav-labels="hidden"');
    assert.equal(cssSrc.includes('html[data-nav-labels="false"]'), false, 'Stale data-nav-labels="false" selector must be removed');

    const bottomNavSrc = readSource('src/components/navigation/BottomNav.tsx');
    assert.match(bottomNavSrc, /af-btn-primary/, 'Quick Update CTA must use themed af-btn-primary');
    assert.match(bottomNavSrc, /text-\[9\.5px\] min-\[390px\]:text-\[10px\]/, 'BottomNav labels should remain crisp across small mobile widths');
  });

  it('resolves all 9 canonical themes + System mode with accessible text/warning contrast', () => {
    assert.equal(THEME_PRESET_LIST.length, 9, 'Expected exactly 9 canonical themes');

    const lightEffective = resolveEffectiveThemeId('system', 'light');
    const darkEffective = resolveEffectiveThemeId('system', 'dark');
    assert.equal(lightEffective, 'pearl_light');
    assert.notEqual(darkEffective, 'pearl_light');

    for (const theme of THEME_PRESET_LIST) {
      const audit = auditThemeContrast(theme);
      assert.ok(audit.normalTextOnCard >= 4.5, `${theme.id} primary text contrast should be >= 4.5 (got ${audit.normalTextOnCard})`);

      const warningButtonContrast = getContrastRatio(theme.tokens.textInverse, theme.tokens.warning);
      assert.ok(
        warningButtonContrast >= 4.5,
        `${theme.id} warning button (textInverse on warning) contrast should be >= 4.5 (got ${warningButtonContrast.toFixed(2)})`
      );

      const vars = buildThemeCssVariables({
        ...DEFAULT_APPEARANCE_PREFERENCES,
        themeId: theme.id,
      });
      assert.ok(vars['--color-bg-card'], `${theme.id} must define --color-bg-card`);
      assert.ok(vars['--color-text-primary'], `${theme.id} must define --color-text-primary`);
      assert.ok(vars['--color-text-inverse'], `${theme.id} must define --color-text-inverse`);
    }
  });

  it('audits custom red accent contrast safely on both pearl_light and titanium_dark', () => {
    const lightTheme = THEME_PRESET_LIST.find((t) => t.id === 'pearl_light');
    const darkTheme = THEME_PRESET_LIST.find((t) => t.id === 'titanium_dark');
    assert.ok(lightTheme && darkTheme);

    const sanitized = sanitizeAppearancePreferences({
      ...DEFAULT_APPEARANCE_PREFERENCES,
      themeId: 'pearl_light',
      accentPreset: 'custom',
      customAccentHex: '#dc2626',
    });
    assert.equal(sanitized.customAccentHex, '#dc2626');

    const lightAudit = auditCustomAccent('#dc2626', lightTheme);
    const darkAudit = auditCustomAccent('#dc2626', darkTheme);
    assert.ok(lightAudit.buttonContrast >= 4.5, `Custom red accent button text contrast on pearl_light should be >= 4.5 (got ${lightAudit.buttonContrast})`);
    assert.ok(darkAudit.buttonContrast >= 4.5, `Custom red accent button text contrast on titanium_dark should be >= 4.5 (got ${darkAudit.buttonContrast})`);
  });
});
