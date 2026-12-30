import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  Monitor,
  Palette,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Type,
  Undo2,
  AlertTriangle,
} from 'lucide-react';
import {
  ACCENT_PRESETS,
  APPEARANCE_PRESETS,
  AccentPresetId,
  AnimationPreferenceId,
  AppearancePreferences,
  CardRadiusId,
  CardStyleId,
  ChartPaletteMode,
  DisplayDensityId,
  EFFECT_INTENSITY_OPTIONS,
  EffectIntensityId,
  FONT_FAMILY_OPTIONS,
  FontFamilyId,
  FontScaleId,
  NumberDisplayMode,
  NumberingSystemMode,
  THEME_PRESET_LIST,
  ThemeId,
  auditCustomAccent,
  getThemeDefinition,
  resetAppearancePreferences,
} from '../../services/themeEngine';
import { useSystemThemeSync } from '../../hooks/useSystemThemeSync';
import { useFinancialData } from '../../context/FinancialDataContext';
import { formatRupee } from '../../utils/formatters';
import { AtelierLivePreview } from './AtelierLivePreview';
import { cn } from '../../utils/cn';

interface AppearanceAtelierPanelProps {
  onSuccessToast: (msg: string) => void;
}

type AtelierTab = 'themes' | 'style' | 'display' | 'privacy';

/**
 * Flagship V3 Appearance Atelier.
 * Reconstructs AppearanceStudio with curated presets, 9-theme miniature previews,
 * custom accent WCAG contrast auditing, Fraunces/Manrope typography studio,
 * interface density specimen, surface/radius controls, all 4 effect intensities,
 * Preview/Apply/Cancel staging, and Appearance-only Reset.
 */
export const AppearanceAtelierPanel: React.FC<AppearanceAtelierPanelProps> = ({
  onSuccessToast,
}) => {
  const { appearance, systemPreference, updateAppearance } = useSystemThemeSync();
  const { updateUserSettings } = useFinancialData();

  const [activeTab, setActiveTab] = useState<AtelierTab>('themes');
  const [stageMode, setStageMode] = useState(false);
  const [stagedPrefs, setStagedPrefs] = useState<AppearancePreferences | null>(null);
  const sessionInitialRef = useRef<AppearancePreferences>(appearance);

  const [customHexInput, setCustomHexInput] = useState(
    appearance.customAccentHex || '#8a5d2e'
  );
  const [hexError, setHexError] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const effectivePrefs = stageMode && stagedPrefs ? stagedPrefs : appearance;
  const activeTheme = useMemo(
    () => getThemeDefinition(effectivePrefs.themeId, systemPreference),
    [effectivePrefs.themeId, systemPreference]
  );

  const osReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const isDirtyFromSession = useMemo(() => {
    const a = stageMode && stagedPrefs ? stagedPrefs : appearance;
    const b = sessionInitialRef.current;
    return JSON.stringify(a) !== JSON.stringify(b);
  }, [appearance, stageMode, stagedPrefs]);

  const accentAudit = useMemo(
    () => auditCustomAccent(customHexInput, activeTheme),
    [customHexInput, activeTheme]
  );

  const persistPortableToDb = async (next: AppearancePreferences) => {
    try {
      const legacyTheme =
        next.themeId === 'system'
          ? 'system'
          : next.themeId === 'pearl_light'
          ? 'light'
          : next.themeId === 'high_contrast_light'
          ? 'light_contrast'
          : next.themeId;
      await updateUserSettings({
        theme: legacyTheme,
        numberingSystem: next.numberingSystem,
        appearance: {
          version: next.version,
          themeId: next.themeId,
          accentPreset: next.accentPreset,
          customAccentHex: next.customAccentHex,
          fontFamily: next.fontFamily,
          fontScale: next.fontScale,
          density: next.density,
          cardStyle: next.cardStyle,
          cardRadius: next.cardRadius,
          numberDisplayMode: next.numberDisplayMode,
          numberingSystem: next.numberingSystem,
          numberDecimals: next.numberDecimals,
          showChartGrid: next.showChartGrid,
          showChartLegend: next.showChartLegend,
          chartPaletteMode: next.chartPaletteMode,
          animations: next.animations,
          effectIntensity: next.effectIntensity,
          navigationStyle: next.navigationStyle,
          showNavLabels: next.showNavLabels,
          primaryNavDestinations: next.primaryNavDestinations,
          quickActionOrder: next.quickActionOrder,
          defaultReportingPeriod: next.defaultReportingPeriod,
        },
      });
    } catch {
      // Keep local runtime state responsive if IndexedDB write fails
    }
  };

  const applyChange = (patch: Partial<AppearancePreferences>, toastMessage?: string) => {
    if (stageMode) {
      const base = stagedPrefs ?? appearance;
      setStagedPrefs({ ...base, ...patch });
      return;
    }
    const next = updateAppearance(patch);
    void persistPortableToDb(next);
    if (toastMessage) onSuccessToast(toastMessage);
  };

  const handleToggleStageMode = () => {
    if (!stageMode) {
      setStagedPrefs({ ...appearance });
      setStageMode(true);
      onSuccessToast('Preview staging ON — changes stay inside the preview until Applied');
    } else {
      setStagedPrefs(null);
      setStageMode(false);
    }
  };

  const handleCommitStaged = () => {
    if (!stagedPrefs) return;
    const next = updateAppearance(stagedPrefs);
    void persistPortableToDb(next);
    setStageMode(false);
    setStagedPrefs(null);
    sessionInitialRef.current = next;
    onSuccessToast('✓ Appearance changes applied across Afinity');
  };

  const handleCancelStagedOrRevert = () => {
    if (stageMode) {
      setStagedPrefs(null);
      setStageMode(false);
      onSuccessToast('Staged preview discarded');
      return;
    }
    const reverted = updateAppearance(sessionInitialRef.current);
    void persistPortableToDb(reverted);
    setCustomHexInput(reverted.customAccentHex || '#8a5d2e');
    setHexError(null);
    onSuccessToast('Reverted appearance changes from this session');
  };

  const handleApplyCustomHex = () => {
    const audit = auditCustomAccent(customHexInput, activeTheme);
    if (!audit.valid || !audit.normalizedHex) {
      setHexError(audit.warnings[0] || 'Enter a valid 6-digit hex color (e.g. #8a5d2e).');
      return;
    }
    setHexError(null);
    setCustomHexInput(audit.normalizedHex);
    applyChange(
      { accentPreset: 'custom', customAccentHex: audit.normalizedHex },
      `✓ Custom accent ${audit.normalizedHex.toUpperCase()} applied`
    );
  };

  const handleConfirmResetAppearance = () => {
    const fresh = resetAppearancePreferences({
      preservePrivacy: true,
      currentPrivacy: effectivePrefs.privacyMode,
      current: effectivePrefs,
    });
    if (stageMode) {
      setStagedPrefs(fresh);
    } else {
      const next = updateAppearance(fresh);
      void persistPortableToDb(next);
    }
    setCustomHexInput('#8a5d2e');
    setHexError(null);
    setShowResetConfirm(false);
    onSuccessToast('✓ Appearance reset to Private Obsidian defaults (navigation & data preserved)');
  };

  const getThemeBtnId = (id: ThemeId) => {
    if (id === 'titanium_dark') return 'settings-theme-dark-btn';
    if (id === 'pearl_light') return 'settings-theme-light-btn';
    return `settings-theme-${id}-btn`;
  };

  const sampleExact = formatRupee(1245678.5, {
    numberingSystem: effectivePrefs.numberingSystem,
    compact: false,
    decimals: effectivePrefs.numberDecimals,
    maskIfPrivate: effectivePrefs.privacyMode,
  });

  const sampleCompact = formatRupee(1245678.5, {
    numberingSystem: effectivePrefs.numberingSystem,
    compact: true,
    decimals: effectivePrefs.numberDecimals,
    maskIfPrivate: effectivePrefs.privacyMode,
  });

  const tabs: ReadonlyArray<{ id: AtelierTab; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'themes', label: 'Themes & Presets', icon: Palette },
    { id: 'style', label: 'Accent & Type', icon: Type },
    { id: 'display', label: 'Depth & Density', icon: SlidersHorizontal },
    { id: 'privacy', label: 'Numbers & Privacy', icon: Eye },
  ];

  return (
    <div id="appearance-studio" data-ui-v2="" className="space-y-5">
      {/* Live / Staged Preview */}
      <AtelierLivePreview
        preferences={effectivePrefs}
        systemPreference={systemPreference}
        isStagedPreview={stageMode}
      />

      {/* Preview / Apply / Cancel Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)]">
        <button
          type="button"
          onClick={handleToggleStageMode}
          aria-pressed={stageMode}
          className={cn(
            'min-h-[38px] px-3 rounded-lg text-xs font-semibold cursor-pointer border transition-colors inline-flex items-center gap-1.5',
            stageMode
              ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-accent-primary-hover)]'
              : 'bg-[var(--color-bg-card)] border-[var(--color-border-default)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
          )}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{stageMode ? 'Staging Preview ON' : 'Preview Before Applying'}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {(stageMode || isDirtyFromSession) && (
            <button
              type="button"
              id="appearance-cancel-btn"
              onClick={handleCancelStagedOrRevert}
              className="min-h-[38px] px-3 rounded-lg text-xs font-semibold cursor-pointer border border-[var(--color-border-default)] bg-[var(--color-bg-card)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] inline-flex items-center gap-1.5"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>{stageMode ? 'Discard' : 'Revert Session'}</span>
            </button>
          )}
          {stageMode && (
            <button
              type="button"
              id="appearance-apply-staged-btn"
              onClick={handleCommitStaged}
              className="min-h-[38px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Apply Changes</span>
            </button>
          )}
        </div>
      </div>

      {/* Editorial Underline Sub-Navigation */}
      <div
        role="tablist"
        aria-label="Appearance Atelier sections"
        className="flex overflow-x-auto no-scrollbar border-b border-[var(--color-border-subtle)] gap-1"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`appearance-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'relative shrink-0 min-h-[44px] px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap border-b-2',
                active
                  ? 'border-[var(--color-accent-primary-hover)] text-[var(--color-text-primary)]'
                  : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]'
              )}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Themes & Curated Presets */}
      {activeTab === 'themes' && (
        <div className="space-y-6">
          {/* Curated Appearance Presets */}
          <div className="space-y-2.5">
            <div>
              <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
                Curated Atelier Presets
              </h4>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                Cohesive combinations of theme, font pairing, density, surface style, and motion.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {APPEARANCE_PRESETS.map((preset) => {
                const isMatch =
                  effectivePrefs.themeId === preset.changes.themeId &&
                  effectivePrefs.fontFamily === preset.changes.fontFamily &&
                  effectivePrefs.density === preset.changes.density &&
                  effectivePrefs.cardStyle === preset.changes.cardStyle &&
                  effectivePrefs.effectIntensity === preset.changes.effectIntensity;
                return (
                  <button
                    key={preset.id}
                    id={`appearance-preset-${preset.id}`}
                    type="button"
                    onClick={() =>
                      applyChange(preset.changes, `✓ Applied preset: ${preset.label}`)
                    }
                    className={cn(
                      'text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-2 min-h-[44px]',
                      isMatch
                        ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)]'
                        : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)]'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {preset.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="w-3.5 h-3.5 rounded-full border border-white/15"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      {isMatch && (
                        <Check className="w-3.5 h-3.5 text-[var(--color-accent-primary-hover)] shrink-0" />
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-semibold font-heading text-[var(--color-text-primary)]">
                        {preset.label}
                      </p>
                      <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5 leading-snug">
                        {preset.summary}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* System Auto-Sync */}
          <div className="space-y-2.5">
            <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
              Color Themes
            </h4>
            <button
              id="settings-theme-system-btn"
              type="button"
              onClick={() => applyChange({ themeId: 'system' }, '✓ Following device appearance')}
              aria-pressed={effectivePrefs.themeId === 'system'}
              className={cn(
                'w-full text-left p-3.5 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-colors min-h-[52px]',
                effectivePrefs.themeId === 'system'
                  ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)]'
                  : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)]'
              )}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Monitor className="w-4 h-4 text-[var(--color-info)] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--color-text-primary)] font-heading">
                    Follow Device System Appearance
                  </p>
                  <p className="text-[11px] text-[var(--color-text-muted)]">
                    Currently resolved to{' '}
                    <span className="font-semibold text-[var(--color-text-secondary)]">
                      {systemPreference === 'light' ? 'Alabaster Ivory (Light)' : 'Private Obsidian (Dark)'}
                    </span>
                  </p>
                </div>
              </div>
              {effectivePrefs.themeId === 'system' && (
                <Check className="w-4 h-4 text-[var(--color-accent-primary-hover)] shrink-0" />
              )}
            </button>

            {/* 9 Canonical Theme Miniature Preview Cards */}
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {THEME_PRESET_LIST.map((theme) => {
                const isSelected = effectivePrefs.themeId === theme.id;
                const btnId = getThemeBtnId(theme.id);
                return (
                  <button
                    key={theme.id}
                    id={btnId}
                    type="button"
                    onClick={() =>
                      applyChange(
                        { themeId: theme.id, accentPreset: 'theme_default', customAccentHex: null },
                        `✓ Theme switched to ${theme.name}`
                      )
                    }
                    aria-pressed={isSelected}
                    className={cn(
                      'text-left rounded-xl border overflow-hidden cursor-pointer transition-colors min-h-[44px]',
                      isSelected
                        ? 'border-[var(--color-border-highlight)] ring-1 ring-[var(--color-border-highlight)]'
                        : 'border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)]'
                    )}
                    style={{ backgroundColor: 'var(--color-bg-card)' }}
                  >
                    {/* Miniature interface swatch */}
                    <div
                      className="p-2.5 border-b"
                      style={{
                        backgroundColor: theme.tokens.bgBase,
                        borderColor: theme.tokens.borderSubtle,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span
                          className="h-1.5 w-10 rounded-full"
                          style={{ backgroundColor: theme.tokens.textPrimary, opacity: 0.78 }}
                        />
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: theme.tokens.accentPrimary }}
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <div
                          className="col-span-2 h-6 rounded-md p-1 flex items-end"
                          style={{
                            backgroundColor: theme.tokens.bgCard,
                            border: `1px solid ${theme.tokens.borderCard}`,
                          }}
                        >
                          <span
                            className="h-1.5 w-8 rounded-sm"
                            style={{ backgroundColor: theme.tokens.positive }}
                          />
                        </div>
                        <div
                          className="h-6 rounded-md"
                          style={{ backgroundColor: theme.tokens.accentPrimary }}
                        />
                      </div>
                    </div>

                    <div className="p-3 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold font-heading text-[var(--color-text-primary)] truncate">
                          {theme.name}
                        </p>
                        <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5 line-clamp-1">
                          {theme.tagline}
                        </p>
                      </div>
                      <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-dim)] shrink-0 mt-0.5">
                        {theme.mode}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Accent Color Studio & Typography Studio */}
      {activeTab === 'style' && (
        <div className="space-y-6">
          {/* Accent Studio */}
          <div className="space-y-3">
            <div>
              <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
                Accent Color Studio
              </h4>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                Customizes buttons, active tabs, and focus rings. Profit, loss, warning, and error colors remain locked to semantic tokens.
              </p>
            </div>

            <div className="grid grid-cols-2 min-[420px]:grid-cols-4 gap-2">
              {ACCENT_PRESETS.map((preset) => {
                const isSelected = effectivePrefs.accentPreset === preset.id;
                const displayHex =
                  preset.id === 'theme_default'
                    ? activeTheme.tokens.accentPrimary
                    : activeTheme.mode === 'light'
                    ? preset.lightHex
                    : preset.darkHex;
                return (
                  <button
                    key={preset.id}
                    id={`accent-preset-${preset.id}`}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setHexError(null);
                      applyChange(
                        { accentPreset: preset.id as AccentPresetId, customAccentHex: null },
                        `✓ Accent set to ${preset.label}`
                      );
                    }}
                    className={cn(
                      'min-h-[44px] px-3 py-2 rounded-xl border flex items-center gap-2 text-xs font-medium cursor-pointer transition-colors',
                      isSelected
                        ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                        : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)]'
                    )}
                  >
                    <span
                      className="w-4 h-4 rounded-full shrink-0 border border-black/15"
                      style={{ backgroundColor: displayHex }}
                    />
                    <span className="truncate">{preset.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Custom Hex Input + Contrast Audit */}
            <div className="p-3.5 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="color"
                  aria-label="Pick custom accent color"
                  value={accentAudit.normalizedHex || '#8a5d2e'}
                  onChange={(e) => {
                    setCustomHexInput(e.target.value);
                    setHexError(null);
                  }}
                  className="w-11 h-11 rounded-lg border border-[var(--color-border-default)] bg-transparent cursor-pointer shrink-0 p-0.5"
                />
                <input
                  id="appearance-custom-accent-input"
                  type="text"
                  value={customHexInput}
                  onChange={(e) => {
                    setCustomHexInput(e.target.value);
                    setHexError(null);
                  }}
                  placeholder="#8a5d2e"
                  aria-label="Custom accent hex color"
                  className="flex-1 min-w-[140px] min-h-[44px] px-3 rounded-lg border border-[var(--color-border-default)] bg-[var(--color-bg-input)] text-sm font-mono text-[var(--color-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                />
                <button
                  id="appearance-apply-accent-btn"
                  type="button"
                  onClick={handleApplyCustomHex}
                  className="min-h-[44px] px-4 rounded-lg text-xs font-semibold cursor-pointer bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]"
                >
                  Apply Hex
                </button>
              </div>

              {hexError && (
                <p role="alert" className="text-xs text-[var(--color-negative)] flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{hexError}</span>
                </p>
              )}

              {accentAudit.valid && accentAudit.normalizedHex && (
                <div className="space-y-2 pt-2 border-t border-[var(--color-border-subtle)] text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="px-2.5 py-1 rounded-md text-[11px] font-semibold"
                        style={{
                          backgroundColor: accentAudit.normalizedHex,
                          color: accentAudit.buttonInk,
                        }}
                      >
                        Sample Button
                      </span>
                      <span className="text-[var(--color-text-muted)] tabular-nums">
                        Button contrast: <strong className="text-[var(--color-text-primary)]">{accentAudit.buttonContrast.toFixed(2)}:1</strong>
                        {' · '}
                        Surface: <strong className="text-[var(--color-text-primary)]">{accentAudit.surfaceContrast.toFixed(2)}:1</strong>
                      </span>
                    </div>
                    <span className={accentAudit.passesButtonAA ? 'text-[var(--color-positive)] font-semibold' : 'text-[var(--color-warning)] font-semibold'}>
                      {accentAudit.passesButtonAA ? 'WCAG AA ink' : 'Adjusted ink'}
                    </span>
                  </div>
                  {accentAudit.warnings.map((w, i) => (
                    <p key={i} className="text-[11px] text-[var(--color-warning)] leading-relaxed">
                      {w}
                    </p>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Typography Studio */}
          <div className="space-y-3 pt-4 border-t border-[var(--color-border-subtle)]">
            <div>
              <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
                Typography Studio
              </h4>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                Fraunces and Manrope are bundled locally inside Afinity for 100% offline rendering.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {FONT_FAMILY_OPTIONS.map((font) => {
                const isSelected = effectivePrefs.fontFamily === font.id;
                return (
                  <button
                    key={font.id}
                    id={`font-family-${font.id}`}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() =>
                      applyChange({ fontFamily: font.id as FontFamilyId }, `✓ Typography set to ${font.label}`)
                    }
                    className={cn(
                      'text-left p-3.5 rounded-xl border cursor-pointer transition-colors space-y-1.5 min-h-[44px]',
                      isSelected
                        ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)]'
                        : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)]'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-base font-semibold text-[var(--color-text-primary)]"
                        style={{ fontFamily: font.headingStack }}
                      >
                        ₹12,45,678
                      </span>
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-[var(--color-accent-primary-hover)] shrink-0" />
                      )}
                    </div>
                    <p className="text-xs font-semibold text-[var(--color-text-primary)]">{font.label}</p>
                    <p className="text-[11px] text-[var(--color-text-muted)]">{font.description}</p>
                  </button>
                );
              })}
            </div>

            {/* Font Scale */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              {(
                [
                  { id: 'small', label: 'Refined Small', note: '92% scale' },
                  { id: 'standard', label: 'Standard', note: '100% scale' },
                  { id: 'large', label: 'Accessible Large', note: '108% scale' },
                ] as ReadonlyArray<{ id: FontScaleId; label: string; note: string }>
              ).map((scale) => {
                const isSelected = effectivePrefs.fontScale === scale.id;
                return (
                  <button
                    key={scale.id}
                    id={`font-scale-${scale.id}`}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() =>
                      applyChange({ fontScale: scale.id }, `✓ Font scale set to ${scale.label}`)
                    }
                    className={cn(
                      'min-h-[48px] px-3 py-2 rounded-xl border text-center cursor-pointer transition-colors',
                      isSelected
                        ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                        : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)]'
                    )}
                  >
                    <span className="text-xs font-semibold block">{scale.label}</span>
                    <span className="text-[10px] text-[var(--color-text-muted)] block">{scale.note}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Density, Surfaces, Radius, Effect Intensity & Motion */}
      {activeTab === 'display' && (
        <div className="space-y-6">
          {/* Interface Density */}
          <div className="space-y-2.5">
            <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
              Interface Density
            </h4>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'compact', label: 'Compact', desc: 'More rows visible' },
                  { id: 'comfortable', label: 'Comfortable', desc: 'Balanced editorial' },
                  { id: 'spacious', label: 'Spacious', desc: 'Generous breathing room' },
                ] as ReadonlyArray<{ id: DisplayDensityId; label: string; desc: string }>
              ).map((d) => {
                const isSelected = effectivePrefs.density === d.id;
                return (
                  <button
                    key={d.id}
                    id={`density-${d.id}`}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => applyChange({ density: d.id }, `✓ Density set to ${d.label}`)}
                    className={cn(
                      'min-h-[52px] px-3 py-2.5 rounded-xl border text-center cursor-pointer transition-colors',
                      isSelected
                        ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                        : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)]'
                    )}
                  >
                    <span className="text-xs font-semibold block">{d.label}</span>
                    <span className="text-[10px] text-[var(--color-text-muted)] block">{d.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Card Surface & Corner Radius */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-[var(--color-border-subtle)]">
            <div className="space-y-2.5">
              <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
                Surface Style
              </h4>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'flat', label: 'Flat' },
                    { id: 'elevated', label: 'Elevated' },
                    { id: 'outlined', label: 'Outlined' },
                    { id: 'gradient', label: 'Gradient' },
                  ] as ReadonlyArray<{ id: CardStyleId; label: string }>
                ).map((s) => {
                  const isSelected = effectivePrefs.cardStyle === s.id;
                  return (
                    <button
                      key={s.id}
                      id={`card-style-${s.id}`}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => applyChange({ cardStyle: s.id }, `✓ Surface style: ${s.label}`)}
                      className={cn(
                        'min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors',
                        isSelected
                          ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                          : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
                      )}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
                Corner Radius
              </h4>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'sharp', label: 'Sharp' },
                    { id: 'rounded', label: 'Rounded' },
                    { id: 'soft', label: 'Soft' },
                  ] as ReadonlyArray<{ id: CardRadiusId; label: string }>
                ).map((r) => {
                  const isSelected = effectivePrefs.cardRadius === r.id;
                  return (
                    <button
                      key={r.id}
                      id={`card-radius-${r.id}`}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => applyChange({ cardRadius: r.id }, `✓ Corners: ${r.label}`)}
                      className={cn(
                        'min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors',
                        isSelected
                          ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                          : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
                      )}
                    >
                      {r.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Effect Intensity Studio (All 4 canonical levels) */}
          <div className="space-y-2.5 pt-4 border-t border-[var(--color-border-subtle)]">
            <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
              Effect Intensity Studio
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {EFFECT_INTENSITY_OPTIONS.map((opt) => {
                const isSelected = effectivePrefs.effectIntensity === opt.id;
                return (
                  <button
                    key={opt.id}
                    id={`effect-intensity-${opt.id}`}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() =>
                      applyChange(
                        { effectIntensity: opt.id as EffectIntensityId },
                        `✓ Effect intensity set to ${opt.label}`
                      )
                    }
                    className={cn(
                      'text-left p-3.5 rounded-xl border cursor-pointer transition-colors min-h-[44px]',
                      isSelected
                        ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)]'
                        : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)]'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold font-heading text-[var(--color-text-primary)]">
                        {opt.label}
                      </span>
                      <span className="text-[10px] text-[var(--color-text-muted)]">{opt.tagline}</span>
                    </div>
                    <p className="text-[11px] text-[var(--color-text-muted)] mt-1 leading-relaxed">
                      {opt.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Motion Preference */}
          <div className="space-y-2.5 pt-4 border-t border-[var(--color-border-subtle)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
                Animation &amp; Motion
              </h4>
              {osReducedMotion && (
                <span className="text-[11px] text-[var(--color-warning)] font-medium">
                  OS reduced-motion preference active
                </span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'standard', label: 'Standard' },
                  { id: 'reduced', label: 'Reduced' },
                  { id: 'disabled', label: 'Disabled' },
                ] as ReadonlyArray<{ id: AnimationPreferenceId; label: string }>
              ).map((anim) => {
                const isSelected = effectivePrefs.animations === anim.id;
                return (
                  <button
                    key={anim.id}
                    id={`animations-${anim.id}`}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => applyChange({ animations: anim.id }, `✓ Motion set to ${anim.label}`)}
                    className={cn(
                      'min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors',
                      isSelected
                        ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                        : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
                    )}
                  >
                    {anim.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Number Formatting, Charts & Privacy Mode */}
      {activeTab === 'privacy' && (
        <div className="space-y-6">
          {/* Privacy Mode */}
          <div className="p-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                {effectivePrefs.privacyMode ? (
                  <EyeOff className="w-4 h-4 text-[var(--color-warning)] mt-0.5 shrink-0" />
                ) : (
                  <Eye className="w-4 h-4 text-[var(--color-info)] mt-0.5 shrink-0" />
                )}
                <div>
                  <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
                    Privacy Mode (Shoulder-Surfing Mask)
                  </h4>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5 leading-relaxed">
                    Masks sensitive balances visually across dashboards and reports on this device only. Not included in portable backups and does not encrypt IndexedDB storage.
                  </p>
                </div>
              </div>
              <button
                id="settings-privacy-mode-toggle"
                type="button"
                role="switch"
                aria-checked={effectivePrefs.privacyMode}
                aria-label="Toggle Privacy Mode"
                onClick={() =>
                  applyChange(
                    { privacyMode: !effectivePrefs.privacyMode },
                    !effectivePrefs.privacyMode ? '✓ Privacy Mode enabled' : '✓ Privacy Mode disabled'
                  )
                }
                className={cn(
                  'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer',
                  effectivePrefs.privacyMode
                    ? 'bg-[var(--color-accent-primary)] border-[var(--color-border-highlight)]'
                    : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-strong)]'
                )}
              >
                <span
                  className={cn(
                    'inline-block h-5 w-5 rounded-full bg-white shadow transition-transform',
                    effectivePrefs.privacyMode ? 'translate-x-6' : 'translate-x-1'
                  )}
                />
              </button>
            </div>
            <p className="text-[11px] text-[var(--color-text-muted)] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--color-info)] shrink-0" />
              <span>Exact ledger math and reconciliation audits continue running unchanged beneath masked views.</span>
            </p>
          </div>

          {/* Number Display & System */}
          <div className="space-y-3 pt-2 border-t border-[var(--color-border-subtle)]">
            <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
              Number Formatting
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-[var(--color-text-muted)] block">Display Mode</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['exact', 'compact'] as NumberDisplayMode[]).map((mode) => (
                    <button
                      key={mode}
                      id={`number-mode-${mode}`}
                      type="button"
                      onClick={() => applyChange({ numberDisplayMode: mode })}
                      className={cn(
                        'min-h-[44px] px-2.5 rounded-lg border text-xs font-semibold capitalize cursor-pointer',
                        effectivePrefs.numberDisplayMode === mode
                          ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                          : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
                      )}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-[var(--color-text-muted)] block">Numbering System</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['indian', 'international'] as NumberingSystemMode[]).map((sys) => (
                    <button
                      key={sys}
                      id={`numbering-${sys}`}
                      type="button"
                      onClick={() => applyChange({ numberingSystem: sys })}
                      className={cn(
                        'min-h-[44px] px-2.5 rounded-lg border text-xs font-semibold capitalize cursor-pointer',
                        effectivePrefs.numberingSystem === sys
                          ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                          : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
                      )}
                    >
                      {sys === 'indian' ? 'Indian' : 'Intl'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-[var(--color-text-muted)] block">Decimals</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {([0, 2] as ReadonlyArray<0 | 2>).map((dec) => (
                    <button
                      key={dec}
                      id={`number-decimals-${dec}`}
                      type="button"
                      onClick={() => applyChange({ numberDecimals: dec })}
                      className={cn(
                        'min-h-[44px] px-2.5 rounded-lg border text-xs font-semibold cursor-pointer tabular-nums',
                        effectivePrefs.numberDecimals === dec
                          ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                          : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
                      )}
                    >
                      {dec === 0 ? 'Whole' : '.00'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="p-3 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
              <span className="text-[var(--color-text-muted)]">Exact specimen: <strong className="text-[var(--color-text-primary)]">{sampleExact}</strong></span>
              <span className="text-[var(--color-text-muted)]">Compact specimen: <strong className="text-[var(--color-text-primary)]">{sampleCompact}</strong></span>
            </div>
          </div>

          {/* Chart Presentation */}
          <div className="space-y-2.5 pt-2 border-t border-[var(--color-border-subtle)]">
            <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
              Chart Display
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                id="chart-grid-toggle"
                onClick={() => applyChange({ showChartGrid: !effectivePrefs.showChartGrid })}
                className={cn(
                  'min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer',
                  effectivePrefs.showChartGrid
                    ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                    : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
                )}
              >
                Gridlines: {effectivePrefs.showChartGrid ? 'Shown' : 'Hidden'}
              </button>
              <button
                type="button"
                id="chart-legend-toggle"
                onClick={() => applyChange({ showChartLegend: !effectivePrefs.showChartLegend })}
                className={cn(
                  'min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer',
                  effectivePrefs.showChartLegend
                    ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                    : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
                )}
              >
                Legends: {effectivePrefs.showChartLegend ? 'Shown' : 'Hidden'}
              </button>
              <button
                type="button"
                id="chart-palette-mode-toggle"
                onClick={() =>
                  applyChange({
                    chartPaletteMode:
                      effectivePrefs.chartPaletteMode === 'theme' ? 'semantic' : ('theme' as ChartPaletteMode),
                  })
                }
                className="min-h-[44px] px-3 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer capitalize"
              >
                Palette: {effectivePrefs.chartPaletteMode}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Scoped Appearance-Only Reset */}
      <div className="pt-4 border-t border-[var(--color-border-subtle)] flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[var(--color-text-primary)]">Reset Appearance Only</p>
          <p className="text-[11px] text-[var(--color-text-muted)]">
            Restores Private Obsidian theme, typography, surface, and motion defaults. Keeps navigation, dashboard layout, and financial records untouched.
          </p>
        </div>
        {!showResetConfirm ? (
          <button
            id="appearance-reset-btn"
            type="button"
            onClick={() => setShowResetConfirm(true)}
            className="min-h-[44px] px-3.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] hover:border-[var(--color-border-strong)] text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Appearance</span>
          </button>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowResetConfirm(false)}
              className="min-h-[44px] px-3 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] text-xs font-semibold text-[var(--color-text-secondary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              id="appearance-reset-confirm-btn"
              type="button"
              onClick={handleConfirmResetAppearance}
              className="min-h-[44px] px-3.5 rounded-xl bg-[var(--color-warning)] text-[var(--color-text-inverse)] text-xs font-semibold cursor-pointer"
            >
              Confirm Reset
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
