import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  Eye,
  EyeOff,
  Hash,
  LayoutGrid,
  Monitor,
  Palette,
  PanelBottom,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Square,
  Type,
  Zap,
} from 'lucide-react';
import {
  ACCENT_PRESETS,
  AppearancePreferences,
  AnimationPreferenceId,
  CardRadiusId,
  CardStyleId,
  ChartPaletteMode,
  DisplayDensityId,
  EFFECT_INTENSITY_OPTIONS,
  EffectIntensityId,
  FONT_FAMILY_OPTIONS,
  FontFamilyId,
  FontScaleId,
  NAVIGATION_STYLE_OPTIONS,
  NavigationStyleId,
  NumberDisplayMode,
  NumberingSystemMode,
  THEME_PRESET_LIST,
  ThemeId,
  auditThemeContrast,
  extractPortableAppearance,
  getContrastRatio,
  getThemeDefinition,
  isValidHexColor,
  pickAccessibleTextColor,
  resetAppearancePreferences,
  sanitizeHexColor,
} from '../../services/themeEngine';
import {
  getSystemThemePreference,
  useSystemThemeSync,
} from '../../hooks/useSystemThemeSync';
import { useFinancialData } from '../../context/FinancialDataContext';
import { DASHBOARD_PRESETS } from '../../services/dashboardConfig';
import { formatRupee } from '../../utils/formatters';
import { ThemePreviewCard } from './ThemePreviewCard';

type StudioTab = 'themes' | 'style' | 'display' | 'privacy';

interface AppearanceStudioProps {
  onOpenDashboardCustomizer: () => void;
  onSuccessToast: (msg: string) => void;
}

export const AppearanceStudio: React.FC<AppearanceStudioProps> = ({
  onOpenDashboardCustomizer,
  onSuccessToast,
}) => {
  const { settings, updateUserSettings } = useFinancialData();
  const { appearance, systemPreference, updateAppearance } = useSystemThemeSync();

  const [activeTab, setActiveTab] = useState<StudioTab>('themes');
  const [customHexDraft, setCustomHexDraft] = useState<string>(
    appearance.customAccentHex || '#0ea5e9'
  );
  const [hexError, setHexError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);

  const activeThemeDef = useMemo(
    () => getThemeDefinition(appearance.themeId, systemPreference),
    [appearance.themeId, systemPreference]
  );

  const contrastAudit = useMemo(
    () => auditThemeContrast(activeThemeDef),
    [activeThemeDef]
  );

  const customHexContrast = useMemo(() => {
    const clean = sanitizeHexColor(customHexDraft);
    if (!clean) return null;
    const textInk = pickAccessibleTextColor(clean);
    return {
      onButton: getContrastRatio(textInk, clean),
      onSurface: getContrastRatio(clean, activeThemeDef.tokens.bgBase),
      ink: textInk,
    };
  }, [customHexDraft, activeThemeDef]);

  const applyAndPersist = async (
    patch: Partial<AppearancePreferences>,
    toastMsg?: string
  ) => {
    try {
      const next = updateAppearance(patch);
      const portable = extractPortableAppearance(next);
      const sysPref = getSystemThemePreference();
      const legacyTheme =
        next.themeId === 'high_contrast_light'
          ? 'light_contrast'
          : next.themeId === 'pearl_light'
          ? 'light'
          : next.themeId === 'system'
          ? sysPref
          : next.themeId;

      await updateUserSettings({
        theme: legacyTheme,
        numberingSystem: next.numberingSystem,
        appearance: portable,
      });
      if (toastMsg) onSuccessToast(toastMsg);
    } catch {
      onSuccessToast('Unable to save appearance preference');
    }
  };

  const handleSelectTheme = (themeId: ThemeId, label: string) => {
    void applyAndPersist({ themeId }, `✓ ${label} theme applied`);
  };

  const handleApplyCustomHex = () => {
    if (!isValidHexColor(customHexDraft)) {
      setHexError('Enter a valid 6-digit hex color (e.g. #0ea5e9).');
      return;
    }
    setHexError(null);
    const clean = sanitizeHexColor(customHexDraft)!;
    void applyAndPersist(
      { accentPreset: 'custom', customAccentHex: clean },
      `✓ Custom accent ${clean} applied`
    );
  };

  const handleResetAppearance = () => {
    const defaults = resetAppearancePreferences();
    setCustomHexDraft('#0ea5e9');
    setHexError(null);
    setConfirmReset(false);
    void applyAndPersist(defaults, '✓ Appearance reset to defaults (financial data untouched)');
  };

  const tabs: Array<{ id: StudioTab; label: string }> = [
    { id: 'themes', label: 'Themes' },
    { id: 'style', label: 'Style & Type' },
    { id: 'display', label: 'Layout & Charts' },
    { id: 'privacy', label: 'Numbers & Privacy' },
  ];

  return (
    <div id="appearance-studio" className="space-y-3.5">
      {/* Section Header */}
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-semibold text-[var(--color-text-secondary)] font-heading flex items-center gap-1.5">
          <Palette className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
          <span>Appearance Studio</span>
        </h4>
        <span className="text-[11px] font-medium text-[var(--color-text-muted)]">
          {appearance.themeId === 'system'
            ? `System (${activeThemeDef.shortName})`
            : activeThemeDef.name}
        </span>
      </div>

      {/* Live Preview */}
      <ThemePreviewCard
        preferences={appearance}
        systemPreference={systemPreference}
      />

      {/* Category Tabs */}
      <div
        role="tablist"
        aria-label="Appearance Studio sections"
        className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              id={`appearance-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)] border border-[var(--color-border-default)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: THEME PRESETS + SYSTEM */}
      {activeTab === 'themes' && (
        <div className="space-y-3" role="tabpanel" aria-labelledby="appearance-tab-themes">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {/* System Appearance */}
            <button
              type="button"
              id="settings-theme-system-btn"
              onClick={() => handleSelectTheme('system', 'System Appearance')}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex flex-col gap-2 min-h-[44px] ${
                appearance.themeId === 'system'
                  ? 'bg-[var(--color-bg-elevated)] border-[var(--color-accent-primary)] ring-1 ring-[var(--color-accent-primary)]/30'
                  : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[var(--color-bg-card)] border border-[var(--color-border-default)] flex items-center justify-center text-[var(--color-accent-primary)] shrink-0">
                    <Monitor className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-[var(--color-text-primary)] block truncate font-heading">
                      System Appearance
                    </span>
                    <span className="text-[11px] text-[var(--color-text-muted)] block truncate">
                      Follows OS ({systemPreference})
                    </span>
                  </div>
                </div>
                {appearance.themeId === 'system' && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--color-accent-primary)] bg-[var(--color-accent-primary-soft)] border border-[var(--color-info-border)] px-1.5 py-0.5 rounded-md shrink-0">
                    <Check className="w-3 h-3" />
                    Active
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1" aria-hidden="true">
                <span className="w-5 h-2 rounded-sm bg-[#070b14] border border-slate-600" />
                <span className="w-5 h-2 rounded-sm bg-[#f5f7fb] border border-slate-300" />
                <span className="w-5 h-2 rounded-sm bg-[#0ea5e9]" />
                <span className="w-5 h-2 rounded-sm bg-[#10b981]" />
              </div>
            </button>

            {/* All 9 curated presets */}
            {THEME_PRESET_LIST.map((preset) => {
              const isSelected = appearance.themeId === preset.id;
              const legacyBtnId =
                preset.id === 'titanium_dark'
                  ? 'settings-theme-dark-btn'
                  : preset.id === 'pearl_light'
                  ? 'settings-theme-light-btn'
                  : `settings-theme-${preset.id}-btn`;

              return (
                <button
                  key={preset.id}
                  type="button"
                  id={legacyBtnId}
                  onClick={() => handleSelectTheme(preset.id, preset.name)}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex flex-col gap-2 min-h-[44px] ${
                    isSelected
                      ? 'bg-[var(--color-bg-elevated)] border-[var(--color-accent-primary)] ring-1 ring-[var(--color-accent-primary)]/30'
                      : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-[var(--color-text-primary)] block truncate font-heading">
                        {preset.name}
                      </span>
                      <span className="text-[11px] text-[var(--color-text-muted)] block truncate">
                        {preset.tagline}
                      </span>
                    </div>
                    {isSelected && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--color-accent-primary)] bg-[var(--color-accent-primary-soft)] border border-[var(--color-info-border)] px-1.5 py-0.5 rounded-md shrink-0">
                        <Check className="w-3 h-3" />
                        Active
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1" aria-hidden="true">
                      {preset.swatches.map((hex, i) => (
                        <span
                          key={i}
                          className="w-5 h-2 rounded-sm border border-black/15"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <span className="text-[10px] font-medium text-[var(--color-text-dim)] capitalize">
                      {preset.mode}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <p className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
            Contrast check ({activeThemeDef.name}): Text {contrastAudit.normalTextOnCard}:1 · Muted {contrastAudit.mutedTextOnCard}:1 · Button {contrastAudit.accentButtonText}:1
          </p>
        </div>
      )}

      {/* TAB 2: ACCENTS, TYPOGRAPHY, CARD STYLE */}
      {activeTab === 'style' && (
        <div className="space-y-4" role="tabpanel" aria-labelledby="appearance-tab-style">
          {/* 2. Accent Colors */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--color-text-primary)]">
                Accent Color
              </span>
              {appearance.accentPreset !== 'theme_default' && (
                <button
                  type="button"
                  onClick={() =>
                    void applyAndPersist(
                      { accentPreset: 'theme_default', customAccentHex: null },
                      '✓ Accent reset to theme default'
                    )
                  }
                  className="text-[11px] font-medium text-[var(--color-accent-primary)] hover:underline cursor-pointer"
                >
                  Reset accent
                </button>
              )}
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
              {ACCENT_PRESETS.map((preset) => {
                const selected = appearance.accentPreset === preset.id;
                const swatch = activeThemeDef.mode === 'light' ? preset.lightHex : preset.darkHex;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    id={`accent-preset-${preset.id}`}
                    title={preset.label}
                    aria-label={`Accent ${preset.label}`}
                    onClick={() =>
                      void applyAndPersist(
                        { accentPreset: preset.id, customAccentHex: null },
                        `✓ Accent set to ${preset.label}`
                      )
                    }
                    className={`min-h-[40px] rounded-lg border flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                      selected
                        ? 'border-[var(--color-accent-primary)] bg-[var(--color-bg-elevated)] ring-1 ring-[var(--color-accent-primary)]/40'
                        : 'border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] hover:border-[var(--color-border-strong)]'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-white/20"
                      style={{ backgroundColor: swatch }}
                    />
                    <span className="text-[9px] font-medium text-[var(--color-text-muted)] truncate max-w-full px-0.5">
                      {preset.id === 'theme_default' ? 'Auto' : preset.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Custom Hex Accent */}
            <div className="flex items-center gap-2 pt-1">
              <input
                type="color"
                aria-label="Pick custom accent color"
                value={isValidHexColor(customHexDraft) ? customHexDraft : '#0ea5e9'}
                onChange={(e) => {
                  setCustomHexDraft(e.target.value);
                  setHexError(null);
                }}
                className="w-10 h-10 rounded-lg border border-[var(--color-border-default)] bg-transparent cursor-pointer shrink-0 p-0.5"
              />
              <input
                type="text"
                id="appearance-custom-accent-input"
                aria-label="Custom accent hex code"
                value={customHexDraft}
                maxLength={7}
                onChange={(e) => {
                  setCustomHexDraft(e.target.value);
                  setHexError(null);
                }}
                placeholder="#0ea5e9"
                className="af-input flex-1 px-3 py-2 text-xs font-mono min-h-[40px]"
              />
              <button
                type="button"
                id="appearance-apply-accent-btn"
                onClick={handleApplyCustomHex}
                className="af-btn-primary px-3 py-2 text-xs font-semibold min-h-[40px] cursor-pointer shrink-0"
              >
                Apply
              </button>
            </div>
            {hexError && (
              <p className="text-[11px] text-[var(--color-negative)]">{hexError}</p>
            )}
            {customHexContrast && !hexError && (
              <p className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                Button text contrast: {customHexContrast.onButton}:1 · Surface contrast: {customHexContrast.onSurface}:1 (status colors stay protected)
              </p>
            )}
          </div>

          {/* 3. Typography */}
          <div className="space-y-2 pt-2 border-t border-[var(--color-border-subtle)]">
            <span className="text-xs font-semibold text-[var(--color-text-primary)] flex items-center gap-1.5">
              <Type className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              Typography
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {FONT_FAMILY_OPTIONS.map((font) => {
                const selected = appearance.fontFamily === font.id;
                return (
                  <button
                    key={font.id}
                    type="button"
                    id={`font-family-${font.id}`}
                    onClick={() =>
                      void applyAndPersist({ fontFamily: font.id as FontFamilyId })
                    }
                    className={`p-2.5 rounded-xl border text-left cursor-pointer min-h-[44px] ${
                      selected
                        ? 'bg-[var(--color-bg-elevated)] border-[var(--color-accent-primary)]'
                        : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)]'
                    }`}
                  >
                    <span className="text-xs font-semibold text-[var(--color-text-primary)] block">
                      {font.label}
                    </span>
                    <span className="text-[10px] text-[var(--color-text-muted)] block">
                      {font.description}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'small', label: 'Small' },
                  { id: 'standard', label: 'Standard' },
                  { id: 'large', label: 'Large' },
                ] as Array<{ id: FontScaleId; label: string }>
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  id={`font-scale-${s.id}`}
                  onClick={() => void applyAndPersist({ fontScale: s.id })}
                  className={`min-h-[40px] rounded-lg border text-xs font-semibold cursor-pointer ${
                    appearance.fontScale === s.id
                      ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
                      : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* 5. Card Appearance */}
          <div className="space-y-2 pt-2 border-t border-[var(--color-border-subtle)]">
            <span className="text-xs font-semibold text-[var(--color-text-primary)] flex items-center gap-1.5">
              <Square className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              Card Style &amp; Corners
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'flat', label: 'Flat' },
                  { id: 'elevated', label: 'Elevated' },
                  { id: 'outlined', label: 'Outlined' },
                  { id: 'gradient', label: 'Subtle Gradient' },
                ] as Array<{ id: CardStyleId; label: string }>
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  id={`card-style-${st.id}`}
                  onClick={() => void applyAndPersist({ cardStyle: st.id })}
                  className={`min-h-[40px] px-2 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                    appearance.cardStyle === st.id
                      ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
                      : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'sharp', label: 'Sharp' },
                  { id: 'rounded', label: 'Rounded' },
                  { id: 'soft', label: 'Soft' },
                ] as Array<{ id: CardRadiusId; label: string }>
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  id={`card-radius-${r.id}`}
                  onClick={() => void applyAndPersist({ cardRadius: r.id })}
                  className={`min-h-[38px] rounded-lg border text-xs font-semibold cursor-pointer ${
                    appearance.cardRadius === r.id
                      ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
                      : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* 6. Effect Intensity (V2 Theme Reconstruction) */}
          <div className="space-y-2 pt-2 border-t border-[var(--color-border-subtle)]">
            <span className="text-xs font-semibold text-[var(--color-text-primary)] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              Effect Intensity
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {EFFECT_INTENSITY_OPTIONS.map((opt) => {
                const selected = appearance.effectIntensity === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    id={`effect-intensity-${opt.id}`}
                    aria-pressed={selected}
                    onClick={() =>
                      void applyAndPersist(
                        { effectIntensity: opt.id as EffectIntensityId },
                        `✓ Effect intensity set to ${opt.label}`
                      )
                    }
                    className={`min-h-[48px] px-2.5 py-2 rounded-xl border text-left cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
                        : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:border-[var(--color-border-strong)]'
                    }`}
                  >
                    <span className="text-[11px] font-semibold block font-heading">
                      {opt.label}
                    </span>
                    <span className="text-[10px] text-[var(--color-text-muted)] block leading-tight mt-0.5">
                      {opt.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 7. Navigation Style & Labels (UI Redesign 02) */}
          <div className="space-y-2.5 pt-2 border-t border-[var(--color-border-subtle)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--color-text-primary)] flex items-center gap-1.5">
                <PanelBottom className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                Mobile Navigation Bar
              </span>
              <span className="text-[10px] font-medium text-[var(--color-text-muted)]">
                Instant preview
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {NAVIGATION_STYLE_OPTIONS.map((opt) => {
                const selected = (appearance.navigationStyle ?? 'floating') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    id={`nav-style-${opt.id}`}
                    aria-pressed={selected}
                    onClick={() =>
                      void applyAndPersist(
                        { navigationStyle: opt.id as NavigationStyleId },
                        `✓ Navigation bar set to ${opt.label}`
                      )
                    }
                    className={`min-h-[48px] px-2.5 py-2 rounded-xl border text-left cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
                        : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:border-[var(--color-border-strong)]'
                    }`}
                  >
                    <span className="text-[11px] font-semibold block font-heading">
                      {opt.label}
                    </span>
                    <span className="text-[10px] text-[var(--color-text-muted)] block leading-tight mt-0.5">
                      {opt.description}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="p-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-xs font-semibold text-[var(--color-text-primary)] block">
                  Show Navigation Labels
                </span>
                <span className="text-[10px] text-[var(--color-text-muted)] block leading-snug">
                  Turn off for an ultra-minimal icon dock (accessible labels stay active).
                </span>
              </div>
              <button
                type="button"
                id="nav-labels-toggle"
                role="switch"
                aria-checked={appearance.showNavLabels !== false}
                aria-label="Toggle navigation bar text labels"
                onClick={() => {
                  const next = appearance.showNavLabels === false;
                  void applyAndPersist(
                    { showNavLabels: next },
                    next ? '✓ Navigation labels visible' : '✓ Compact icon-only navigation enabled'
                  );
                }}
                className={`relative inline-flex h-6 w-11 items-center rounded-full border transition-colors cursor-pointer shrink-0 ${
                  appearance.showNavLabels !== false
                    ? 'bg-[var(--color-accent-primary)] border-[var(--color-accent-primary)]'
                    : 'bg-[var(--color-bg-pill)] border-[var(--color-border-strong)]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                    appearance.showNavLabels !== false ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: DENSITY, DASHBOARD, CHARTS, ANIMATIONS */}
      {activeTab === 'display' && (
        <div className="space-y-4" role="tabpanel" aria-labelledby="appearance-tab-display">
          {/* Display Density */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-[var(--color-text-primary)]">
              Display Density
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'compact', label: 'Compact' },
                  { id: 'comfortable', label: 'Comfortable' },
                  { id: 'spacious', label: 'Spacious' },
                ] as Array<{ id: DisplayDensityId; label: string }>
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  id={`density-${d.id}`}
                  onClick={() => void applyAndPersist({ density: d.id })}
                  className={`min-h-[40px] rounded-lg border text-xs font-semibold cursor-pointer ${
                    appearance.density === d.id
                      ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
                      : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {/* Dashboard Customization (reuses existing presets & modal) */}
          <div className="space-y-2 pt-2 border-t border-[var(--color-border-subtle)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--color-text-primary)] flex items-center gap-1.5">
                <LayoutGrid className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                Dashboard Personalization
              </span>
              <button
                type="button"
                id="settings-open-dashboard-customizer-btn"
                onClick={onOpenDashboardCustomizer}
                className="text-[11px] font-semibold text-[var(--color-accent-primary)] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>Customize Order</span>
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {DASHBOARD_PRESETS.map((preset) => {
                const isSelected = (settings.dashboardPreset || 'balanced') === preset.key;
                return (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={async () => {
                      try {
                        await updateUserSettings({
                          dashboardPreset: preset.key,
                          dashboardCardOrder: [...preset.cardOrder],
                          hiddenDashboardCards: [...preset.hiddenCards],
                        });
                        onSuccessToast(`✓ Dashboard layout updated to "${preset.label}"`);
                      } catch {
                        onSuccessToast('Failed to update dashboard preset');
                      }
                    }}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer flex flex-col justify-between gap-1 ${
                      isSelected
                        ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
                        : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:border-[var(--color-border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-semibold font-heading truncate">{preset.label}</span>
                      {isSelected && <Check className="w-3 h-3 text-[var(--color-accent-primary)] shrink-0" />}
                    </div>
                    <span className="text-[10px] text-[var(--color-text-dim)]">
                      {preset.cardOrder.length - preset.hiddenCards.length} visible
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chart Appearance */}
          <div className="space-y-2 pt-2 border-t border-[var(--color-border-subtle)]">
            <span className="text-xs font-semibold text-[var(--color-text-primary)] flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              Chart Appearance
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void applyAndPersist({ showChartGrid: !appearance.showChartGrid })}
                className={`min-h-[40px] px-3 rounded-lg border text-xs font-semibold flex items-center justify-between cursor-pointer ${
                  appearance.showChartGrid
                    ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
                    : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                }`}
              >
                <span>Grid lines</span>
                <span>{appearance.showChartGrid ? 'On' : 'Off'}</span>
              </button>
              <button
                type="button"
                onClick={() => void applyAndPersist({ showChartLegend: !appearance.showChartLegend })}
                className={`min-h-[40px] px-3 rounded-lg border text-xs font-semibold flex items-center justify-between cursor-pointer ${
                  appearance.showChartLegend
                    ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
                    : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                }`}
              >
                <span>Legends</span>
                <span>{appearance.showChartLegend ? 'On' : 'Off'}</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'theme', label: 'Theme Palette' },
                  { id: 'semantic', label: 'Semantic Palette' },
                ] as Array<{ id: ChartPaletteMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => void applyAndPersist({ chartPaletteMode: m.id })}
                  className={`min-h-[38px] rounded-lg border text-xs font-semibold cursor-pointer ${
                    appearance.chartPaletteMode === m.id
                      ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
                      : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Animation Preferences */}
          <div className="space-y-2 pt-2 border-t border-[var(--color-border-subtle)]">
            <span className="text-xs font-semibold text-[var(--color-text-primary)] flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              Motion &amp; Animations
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'standard', label: 'Standard' },
                  { id: 'reduced', label: 'Reduced' },
                  { id: 'disabled', label: 'Disabled' },
                ] as Array<{ id: AnimationPreferenceId; label: string }>
              ).map((a) => (
                <button
                  key={a.id}
                  type="button"
                  id={`animations-${a.id}`}
                  onClick={() => void applyAndPersist({ animations: a.id })}
                  className={`min-h-[40px] rounded-lg border text-xs font-semibold cursor-pointer ${
                    appearance.animations === a.id
                      ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
                      : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                  }`}
                >
                  {a.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-[var(--color-text-muted)]">
              Functional loading spinners remain visible while decorative motion is reduced or disabled.
            </p>
          </div>
        </div>
      )}

      {/* TAB 4: FINANCIAL NUMBERS & PRIVACY */}
      {activeTab === 'privacy' && (
        <div className="space-y-4" role="tabpanel" aria-labelledby="appearance-tab-privacy">
          {/* Number Display */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-[var(--color-text-primary)] flex items-center gap-1.5">
              <Hash className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              Financial Number Display
            </span>
            <div className="p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-2">
              <span className="text-[11px] text-[var(--color-text-muted)]">Live specimen</span>
              <span className="text-sm font-bold tabular-nums text-[var(--color-text-primary)] font-heading">
                {formatRupee(1245678.5, {
                  numberingSystem: appearance.numberingSystem,
                  compact: appearance.numberDisplayMode === 'compact',
                  decimals: appearance.numberDecimals,
                  maskIfPrivate: appearance.privacyMode,
                })}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'exact', label: 'Exact Amounts' },
                  { id: 'compact', label: 'Compact (L/Cr/M)' },
                ] as Array<{ id: NumberDisplayMode; label: string }>
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  id={`number-mode-${mode.id}`}
                  onClick={() => void applyAndPersist({ numberDisplayMode: mode.id })}
                  className={`min-h-[40px] rounded-lg border text-xs font-semibold cursor-pointer ${
                    appearance.numberDisplayMode === mode.id
                      ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
                      : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'indian', label: 'Indian (12,45,678)' },
                  { id: 'international', label: 'International (1,245,678)' },
                ] as Array<{ id: NumberingSystemMode; label: string }>
              ).map((sys) => (
                <button
                  key={sys.id}
                  type="button"
                  id={`numbering-${sys.id}`}
                  onClick={() => void applyAndPersist({ numberingSystem: sys.id })}
                  className={`min-h-[40px] px-2 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                    appearance.numberingSystem === sys.id
                      ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
                      : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                  }`}
                >
                  {sys.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {([0, 2] as const).map((dec) => (
                <button
                  key={dec}
                  type="button"
                  id={`number-decimals-${dec}`}
                  onClick={() => void applyAndPersist({ numberDecimals: dec })}
                  className={`min-h-[38px] rounded-lg border text-xs font-semibold cursor-pointer ${
                    appearance.numberDecimals === dec
                      ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
                      : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                  }`}
                >
                  {dec === 0 ? 'Whole Rupees (₹1,000)' : 'Two Decimals (₹1,000.00)'}
                </button>
              ))}
            </div>
          </div>

          {/* Privacy Mode */}
          <div className="space-y-2 pt-2 border-t border-[var(--color-border-subtle)]">
            <div className="p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="p-2 rounded-lg bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)] shrink-0">
                  {appearance.privacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-[var(--color-text-primary)] block">
                    Privacy Mode (Mask Balances)
                  </span>
                  <span className="text-[11px] text-[var(--color-text-muted)] block leading-snug">
                    Hides financial amounts across dashboards, summaries, and previews on this device.
                  </span>
                </div>
              </div>
              <button
                type="button"
                id="settings-privacy-mode-toggle"
                role="switch"
                aria-checked={appearance.privacyMode}
                aria-label="Toggle privacy mode"
                onClick={() =>
                  void applyAndPersist(
                    { privacyMode: !appearance.privacyMode },
                    !appearance.privacyMode
                      ? '✓ Privacy Mode enabled (visual masking only)'
                      : '✓ Privacy Mode disabled'
                  )
                }
                className={`relative inline-flex h-6 w-11 items-center rounded-full border transition-colors cursor-pointer shrink-0 ${
                  appearance.privacyMode
                    ? 'bg-[var(--color-accent-primary)] border-[var(--color-accent-primary)]'
                    : 'bg-[var(--color-bg-pill)] border-[var(--color-border-strong)]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                    appearance.privacyMode ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
            <p className="text-[11px] text-[var(--color-text-muted)] flex items-start gap-1.5 leading-snug">
              <ShieldAlert className="w-3.5 h-3.5 text-[var(--color-warning)] shrink-0 mt-0.5" />
              <span>
                Privacy Mode is visual masking only — it is not encryption. Use Passcode Lock below to secure vault access. Editing forms and exports always preserve exact stored values.
              </span>
            </p>
          </div>
        </div>
      )}

      {/* Reset Appearance Only */}
      <div className="pt-2 border-t border-[var(--color-border-subtle)] flex items-center justify-between gap-2">
        {!confirmReset ? (
          <>
            <span className="text-[11px] text-[var(--color-text-muted)]">
              Appearance changes never modify balances or records.
            </span>
            <button
              type="button"
              id="appearance-reset-btn"
              onClick={() => setConfirmReset(true)}
              className="af-btn-secondary px-2.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Appearance</span>
            </button>
          </>
        ) : (
          <div className="w-full flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--color-warning-soft)] border border-[var(--color-warning-border)]">
            <span className="text-[11px] font-medium text-[var(--color-text-primary)]">
              Reset theme, accent, layout &amp; display settings?
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="af-btn-secondary px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                id="appearance-reset-confirm-btn"
                onClick={handleResetAppearance}
                className="af-btn-primary px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
