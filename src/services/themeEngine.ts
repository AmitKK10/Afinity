/**
 * Afinity Authoritative Theme & Appearance Engine (Task 20.6)
 *
 * Single source of truth for:
 * - Typed theme registry (9 presets + System Appearance)
 * - Legacy theme identifier mapping ('dark', 'light', 'titanium', 'midnight_dark', 'light_contrast')
 * - Versioned & strictly validated AppearancePreferences
 * - Custom accent color validation, safe shade derivation & WCAG contrast checks
 * - CSS custom property generation & DOM application
 * - Portable vs device-local persistence boundary for Backup/Restore
 */

export const APPEARANCE_SCHEMA_VERSION = 1;
export const THEME_STORAGE_KEY = 'afinity_theme';
export const APPEARANCE_STORAGE_KEY = 'afinity_appearance';
export const PRIVACY_STORAGE_KEY = 'afinity_privacy_mode';
export const THEME_CHANGE_EVENT = 'afinity-theme-change';
export const APPEARANCE_CHANGE_EVENT = 'afinity-appearance-change';

export type ThemePresetId =
  | 'titanium_dark'
  | 'midnight_amoled'
  | 'royal_sapphire'
  | 'emerald_wealth'
  | 'luxury_gold'
  | 'pearl_light'
  | 'high_contrast_light'
  | 'graphite_silver'
  | 'aurora_violet';

export type ThemeId = ThemePresetId | 'system';

export type ThemeColorMode = 'dark' | 'light';

export type AccentPresetId =
  | 'theme_default'
  | 'cyan'
  | 'sapphire'
  | 'violet'
  | 'emerald'
  | 'gold'
  | 'rose'
  | 'silver'
  | 'custom';

export type FontFamilyId = 'outfit_jakarta' | 'jakarta' | 'inter' | 'system';
export type FontScaleId = 'small' | 'standard' | 'large';
export type DisplayDensityId = 'compact' | 'comfortable' | 'spacious';
export type CardStyleId = 'flat' | 'elevated' | 'outlined' | 'gradient';
export type CardRadiusId = 'sharp' | 'rounded' | 'soft';
export type NumberDisplayMode = 'exact' | 'compact';
export type NumberingSystemMode = 'indian' | 'international';
export type ChartPaletteMode = 'theme' | 'semantic';
export type AnimationPreferenceId = 'standard' | 'reduced' | 'disabled';

/** Portable appearance settings (safe to include in backups after strict validation) */
export interface PortableAppearancePreferences {
  version: number;
  themeId: ThemeId;
  accentPreset: AccentPresetId;
  customAccentHex: string | null;
  fontFamily: FontFamilyId;
  fontScale: FontScaleId;
  density: DisplayDensityId;
  cardStyle: CardStyleId;
  cardRadius: CardRadiusId;
  numberDisplayMode: NumberDisplayMode;
  numberingSystem: NumberingSystemMode;
  numberDecimals: 0 | 2;
  showChartGrid: boolean;
  showChartLegend: boolean;
  chartPaletteMode: ChartPaletteMode;
  animations: AnimationPreferenceId;
}

/** Full runtime appearance preferences including device-local privacy mode */
export interface AppearancePreferences extends PortableAppearancePreferences {
  privacyMode: boolean;
}

export interface ThemeTokens {
  bgBase: string;
  bgSurface: string;
  bgElevated: string;
  bgCard: string;
  bgCardSecondary: string;
  bgModal: string;
  bgSidebar: string;
  bgHeader: string;
  bgInput: string;
  bgSubtle: string;
  bgPill: string;
  bgHover: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textDim: string;
  textInverse: string;
  borderSubtle: string;
  borderDefault: string;
  borderStrong: string;
  borderCard: string;
  borderFocus: string;
  accentPrimary: string;
  accentPrimaryHover: string;
  accentPrimarySoft: string;
  accentContrastText: string;
  positive: string;
  positiveSoft: string;
  positiveBorder: string;
  negative: string;
  negativeSoft: string;
  negativeBorder: string;
  warning: string;
  warningSoft: string;
  warningBorder: string;
  info: string;
  infoSoft: string;
  infoBorder: string;
  focusRing: string;
  chart1: string;
  chart2: string;
  chart3: string;
  chart4: string;
  chart5: string;
  chart6: string;
  chartGrid: string;
  chartAxis: string;
  chartTooltipBg: string;
  chartTooltipBorder: string;
  chartTooltipText: string;
  cardShadow: string;
  cardShadowElevated: string;
  gradientHero: string;
  gradientSurface: string;
  gradientCta: string;
  scrollbarTrack: string;
  scrollbarThumb: string;
  scrollbarThumbHover: string;
}

export interface ThemeDefinition {
  id: ThemePresetId;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  mode: ThemeColorMode;
  colorScheme: 'dark' | 'light';
  metaThemeColor: string;
  swatches: [string, string, string, string];
  tokens: ThemeTokens;
}

export const DEFAULT_APPEARANCE_PREFERENCES: AppearancePreferences = {
  version: APPEARANCE_SCHEMA_VERSION,
  themeId: 'titanium_dark',
  accentPreset: 'theme_default',
  customAccentHex: null,
  fontFamily: 'outfit_jakarta',
  fontScale: 'standard',
  density: 'comfortable',
  cardStyle: 'elevated',
  cardRadius: 'rounded',
  numberDisplayMode: 'exact',
  numberingSystem: 'indian',
  numberDecimals: 0,
  showChartGrid: true,
  showChartLegend: true,
  chartPaletteMode: 'theme',
  animations: 'standard',
  privacyMode: false,
};

export const FONT_FAMILY_OPTIONS: ReadonlyArray<{
  id: FontFamilyId;
  label: string;
  description: string;
  headingStack: string;
  bodyStack: string;
  offlineNote: string;
}> = [
  {
    id: 'outfit_jakarta',
    label: 'Outfit + Plus Jakarta Sans',
    description: 'Default editorial fintech pairing',
    headingStack: "'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    bodyStack: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    offlineNote: 'Falls back cleanly to system UI when offline without cached fonts.',
  },
  {
    id: 'jakarta',
    label: 'Plus Jakarta Sans',
    description: 'Unified geometric clarity everywhere',
    headingStack: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    bodyStack: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    offlineNote: 'Uses already-loaded font with safe system fallback.',
  },
  {
    id: 'inter',
    label: 'Inter Stack (System Fallback)',
    description: 'Crisp high-density tabular sans',
    headingStack: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    bodyStack: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    offlineNote: 'Uses installed Inter or OS sans-serif; zero extra font download.',
  },
  {
    id: 'system',
    label: 'System Native UI',
    description: 'Zero-latency platform typography',
    headingStack: "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    bodyStack: "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    offlineNote: '100% offline native rendering.',
  },
];

export const ACCENT_PRESETS: ReadonlyArray<{
  id: Exclude<AccentPresetId, 'custom'>;
  label: string;
  darkHex: string;
  lightHex: string;
}> = [
  { id: 'theme_default', label: 'Theme Default', darkHex: '#0ea5e9', lightHex: '#0284c7' },
  { id: 'cyan', label: 'Cyan', darkHex: '#0891b2', lightHex: '#0e7490' },
  { id: 'sapphire', label: 'Sapphire', darkHex: '#3b82f6', lightHex: '#1d4ed8' },
  { id: 'violet', label: 'Violet', darkHex: '#8b5cf6', lightHex: '#6d28d9' },
  { id: 'emerald', label: 'Emerald', darkHex: '#10b981', lightHex: '#047857' },
  { id: 'gold', label: 'Gold', darkHex: '#d97706', lightHex: '#b45309' },
  { id: 'rose', label: 'Rose', darkHex: '#e11d48', lightHex: '#be123c' },
  { id: 'silver', label: 'Silver', darkHex: '#94a3b8', lightHex: '#475569' },
];

export const THEME_REGISTRY: Record<ThemePresetId, ThemeDefinition> = {
  titanium_dark: {
    id: 'titanium_dark',
    name: 'Titanium Dark',
    shortName: 'Titanium',
    tagline: 'Signature deep navy & cyan',
    description: 'Deep navy and slate surfaces tuned for calm contrast and long reading sessions.',
    mode: 'dark',
    colorScheme: 'dark',
    metaThemeColor: '#070b14',
    swatches: ['#070b14', '#141e35', '#0ea5e9', '#34d399'],
    tokens: {
      bgBase: '#070b14',
      bgSurface: '#0e1526',
      bgElevated: '#141e35',
      bgCard: '#0e1526',
      bgCardSecondary: '#111a2e',
      bgModal: '#0e1629',
      bgSidebar: '#090e1a',
      bgHeader: 'rgba(7, 11, 20, 0.90)',
      bgInput: '#0a1020',
      bgSubtle: 'rgba(20, 30, 53, 0.58)',
      bgPill: 'rgba(30, 41, 59, 0.68)',
      bgHover: 'rgba(30, 41, 59, 0.48)',
      textPrimary: '#f4f7fb',
      textSecondary: '#b2bfd2',
      textMuted: '#8a9bb3',
      textDim: '#64758e',
      textInverse: '#070b14',
      borderSubtle: 'rgba(148, 163, 184, 0.12)',
      borderDefault: 'rgba(148, 163, 184, 0.18)',
      borderStrong: 'rgba(148, 163, 184, 0.30)',
      borderCard: 'rgba(148, 163, 184, 0.15)',
      borderFocus: '#38bdf8',
      accentPrimary: '#0369a1',
      accentPrimaryHover: '#0284c7',
      accentPrimarySoft: 'rgba(14, 165, 233, 0.14)',
      accentContrastText: '#ffffff',
      positive: '#34d399',
      positiveSoft: 'rgba(16, 185, 129, 0.13)',
      positiveBorder: 'rgba(16, 185, 129, 0.28)',
      negative: '#fb7185',
      negativeSoft: 'rgba(244, 63, 94, 0.13)',
      negativeBorder: 'rgba(244, 63, 94, 0.28)',
      warning: '#fbbf24',
      warningSoft: 'rgba(245, 158, 11, 0.13)',
      warningBorder: 'rgba(245, 158, 11, 0.28)',
      info: '#38bdf8',
      infoSoft: 'rgba(14, 165, 233, 0.13)',
      infoBorder: 'rgba(14, 165, 233, 0.28)',
      focusRing: '#38bdf8',
      chart1: '#38bdf8',
      chart2: '#34d399',
      chart3: '#fbbf24',
      chart4: '#fb7185',
      chart5: '#a78bfa',
      chart6: '#94a3b8',
      chartGrid: 'rgba(148, 163, 184, 0.14)',
      chartAxis: '#8a9bb3',
      chartTooltipBg: '#0e1629',
      chartTooltipBorder: 'rgba(148, 163, 184, 0.24)',
      chartTooltipText: '#f4f7fb',
      cardShadow: '0 4px 20px -4px rgba(0, 0, 0, 0.38)',
      cardShadowElevated: '0 16px 40px -12px rgba(0, 0, 0, 0.54)',
      gradientHero: 'linear-gradient(155deg, #121c33 0%, #0d1527 52%, #090e1a 100%)',
      gradientSurface: 'linear-gradient(180deg, rgba(20, 30, 53, 0.55) 0%, rgba(14, 21, 38, 0.92) 100%)',
      gradientCta: 'linear-gradient(135deg, #2563eb 0%, #0284c7 100%)',
      scrollbarTrack: 'rgba(14, 21, 38, 0.5)',
      scrollbarThumb: 'rgba(100, 116, 139, 0.45)',
      scrollbarThumbHover: 'rgba(148, 163, 184, 0.65)',
    },
  },

  midnight_amoled: {
    id: 'midnight_amoled',
    name: 'Midnight AMOLED',
    shortName: 'AMOLED',
    tagline: 'True black battery saver',
    description: 'Pure #000000 canvas with neutral graphite elevations designed for OLED displays.',
    mode: 'dark',
    colorScheme: 'dark',
    metaThemeColor: '#000000',
    swatches: ['#000000', '#121214', '#38bdf8', '#34d399'],
    tokens: {
      bgBase: '#000000',
      bgSurface: '#0a0a0b',
      bgElevated: '#141416',
      bgCard: '#0c0c0e',
      bgCardSecondary: '#111114',
      bgModal: '#0d0d0f',
      bgSidebar: '#050506',
      bgHeader: 'rgba(0, 0, 0, 0.92)',
      bgInput: '#09090b',
      bgSubtle: 'rgba(24, 24, 27, 0.85)',
      bgPill: 'rgba(39, 39, 42, 0.85)',
      bgHover: 'rgba(39, 39, 42, 0.55)',
      textPrimary: '#fafafa',
      textSecondary: '#c4c4cc',
      textMuted: '#9898a3',
      textDim: '#71717a',
      textInverse: '#000000',
      borderSubtle: 'rgba(255, 255, 255, 0.08)',
      borderDefault: 'rgba(255, 255, 255, 0.14)',
      borderStrong: 'rgba(255, 255, 255, 0.24)',
      borderCard: 'rgba(255, 255, 255, 0.12)',
      borderFocus: '#38bdf8',
      accentPrimary: '#0369a1',
      accentPrimaryHover: '#0284c7',
      accentPrimarySoft: 'rgba(56, 189, 248, 0.14)',
      accentContrastText: '#ffffff',
      positive: '#34d399',
      positiveSoft: 'rgba(52, 211, 153, 0.14)',
      positiveBorder: 'rgba(52, 211, 153, 0.28)',
      negative: '#fb7185',
      negativeSoft: 'rgba(251, 113, 133, 0.14)',
      negativeBorder: 'rgba(251, 113, 133, 0.28)',
      warning: '#fbbf24',
      warningSoft: 'rgba(251, 191, 36, 0.14)',
      warningBorder: 'rgba(251, 191, 36, 0.28)',
      info: '#38bdf8',
      infoSoft: 'rgba(56, 189, 248, 0.14)',
      infoBorder: 'rgba(56, 189, 248, 0.28)',
      focusRing: '#38bdf8',
      chart1: '#38bdf8',
      chart2: '#34d399',
      chart3: '#fbbf24',
      chart4: '#fb7185',
      chart5: '#c084fc',
      chart6: '#a1a1aa',
      chartGrid: 'rgba(255, 255, 255, 0.09)',
      chartAxis: '#9898a3',
      chartTooltipBg: '#111114',
      chartTooltipBorder: 'rgba(255, 255, 255, 0.2)',
      chartTooltipText: '#fafafa',
      cardShadow: '0 2px 12px rgba(0, 0, 0, 0.7)',
      cardShadowElevated: '0 10px 30px rgba(0, 0, 0, 0.9)',
      gradientHero: 'linear-gradient(160deg, #121215 0%, #09090b 60%, #000000 100%)',
      gradientSurface: 'linear-gradient(180deg, #111114 0%, #09090b 100%)',
      gradientCta: 'linear-gradient(135deg, #0284c7 0%, #2563eb 100%)',
      scrollbarTrack: '#050506',
      scrollbarThumb: '#3f3f46',
      scrollbarThumbHover: '#52525b',
    },
  },

  royal_sapphire: {
    id: 'royal_sapphire',
    name: 'Royal Sapphire',
    shortName: 'Sapphire',
    tagline: 'Private banking deep blue',
    description: 'Executive sapphire surfaces with crisp cobalt accents inspired by private wealth desks.',
    mode: 'dark',
    colorScheme: 'dark',
    metaThemeColor: '#060c1f',
    swatches: ['#060c1f', '#132247', '#3b82f6', '#34d399'],
    tokens: {
      bgBase: '#060c1f',
      bgSurface: '#0d1733',
      bgElevated: '#132247',
      bgCard: '#0e1938',
      bgCardSecondary: '#111e42',
      bgModal: '#0d1836',
      bgSidebar: '#081028',
      bgHeader: 'rgba(6, 12, 31, 0.90)',
      bgInput: '#091229',
      bgSubtle: 'rgba(23, 40, 82, 0.62)',
      bgPill: 'rgba(30, 58, 138, 0.42)',
      bgHover: 'rgba(30, 58, 138, 0.34)',
      textPrimary: '#f1f5ff',
      textSecondary: '#b4c6eb',
      textMuted: '#8ba4d6',
      textDim: '#647db2',
      textInverse: '#060c1f',
      borderSubtle: 'rgba(147, 197, 253, 0.12)',
      borderDefault: 'rgba(147, 197, 253, 0.20)',
      borderStrong: 'rgba(147, 197, 253, 0.34)',
      borderCard: 'rgba(147, 197, 253, 0.16)',
      borderFocus: '#60a5fa',
      accentPrimary: '#2563eb',
      accentPrimaryHover: '#3b82f6',
      accentPrimarySoft: 'rgba(59, 130, 246, 0.16)',
      accentContrastText: '#ffffff',
      positive: '#34d399',
      positiveSoft: 'rgba(16, 185, 129, 0.14)',
      positiveBorder: 'rgba(16, 185, 129, 0.28)',
      negative: '#fb7185',
      negativeSoft: 'rgba(244, 63, 94, 0.14)',
      negativeBorder: 'rgba(244, 63, 94, 0.28)',
      warning: '#fbbf24',
      warningSoft: 'rgba(245, 158, 11, 0.14)',
      warningBorder: 'rgba(245, 158, 11, 0.28)',
      info: '#60a5fa',
      infoSoft: 'rgba(59, 130, 246, 0.14)',
      infoBorder: 'rgba(59, 130, 246, 0.28)',
      focusRing: '#60a5fa',
      chart1: '#60a5fa',
      chart2: '#34d399',
      chart3: '#fbbf24',
      chart4: '#fb7185',
      chart5: '#a78bfa',
      chart6: '#93c5fd',
      chartGrid: 'rgba(147, 197, 253, 0.13)',
      chartAxis: '#8ba4d6',
      chartTooltipBg: '#0d1836',
      chartTooltipBorder: 'rgba(147, 197, 253, 0.25)',
      chartTooltipText: '#f1f5ff',
      cardShadow: '0 4px 22px -4px rgba(2, 6, 23, 0.48)',
      cardShadowElevated: '0 16px 40px -12px rgba(2, 6, 23, 0.62)',
      gradientHero: 'linear-gradient(155deg, #162854 0%, #0e1a3a 55%, #081028 100%)',
      gradientSurface: 'linear-gradient(180deg, rgba(19, 34, 71, 0.65) 0%, rgba(13, 23, 51, 0.94) 100%)',
      gradientCta: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
      scrollbarTrack: '#081028',
      scrollbarThumb: '#284587',
      scrollbarThumbHover: '#3b82f6',
    },
  },

  emerald_wealth: {
    id: 'emerald_wealth',
    name: 'Emerald Wealth',
    shortName: 'Emerald',
    tagline: 'Refined deep forest & jade',
    description: 'Composed emerald-slate surfaces with distinct teal-mint income and warm amber warnings.',
    mode: 'dark',
    colorScheme: 'dark',
    metaThemeColor: '#05110d',
    swatches: ['#05110d', '#112a22', '#10b981', '#fbbf24'],
    tokens: {
      bgBase: '#05110d',
      bgSurface: '#0b1d17',
      bgElevated: '#122b23',
      bgCard: '#0c1f19',
      bgCardSecondary: '#10261f',
      bgModal: '#0c2019',
      bgSidebar: '#071510',
      bgHeader: 'rgba(5, 17, 13, 0.90)',
      bgInput: '#081611',
      bgSubtle: 'rgba(18, 43, 35, 0.68)',
      bgPill: 'rgba(6, 78, 59, 0.45)',
      bgHover: 'rgba(6, 95, 70, 0.35)',
      textPrimary: '#f0fdf8',
      textSecondary: '#b2d5c8',
      textMuted: '#88b3a4',
      textDim: '#5c8a7a',
      textInverse: '#05110d',
      borderSubtle: 'rgba(110, 231, 183, 0.11)',
      borderDefault: 'rgba(110, 231, 183, 0.18)',
      borderStrong: 'rgba(110, 231, 183, 0.32)',
      borderCard: 'rgba(110, 231, 183, 0.15)',
      borderFocus: '#34d399',
      accentPrimary: '#047857',
      accentPrimaryHover: '#059669',
      accentPrimarySoft: 'rgba(16, 185, 129, 0.15)',
      accentContrastText: '#ffffff',
      positive: '#2dd4bf', // Kept visually distinct from primary emerald accent
      positiveSoft: 'rgba(45, 212, 191, 0.13)',
      positiveBorder: 'rgba(45, 212, 191, 0.28)',
      negative: '#fb7185',
      negativeSoft: 'rgba(244, 63, 94, 0.14)',
      negativeBorder: 'rgba(244, 63, 94, 0.30)',
      warning: '#fbbf24',
      warningSoft: 'rgba(245, 158, 11, 0.14)',
      warningBorder: 'rgba(245, 158, 11, 0.30)',
      info: '#38bdf8',
      infoSoft: 'rgba(14, 165, 233, 0.14)',
      infoBorder: 'rgba(14, 165, 233, 0.28)',
      focusRing: '#34d399',
      chart1: '#2dd4bf',
      chart2: '#38bdf8',
      chart3: '#fbbf24',
      chart4: '#fb7185',
      chart5: '#a78bfa',
      chart6: '#94a3b8',
      chartGrid: 'rgba(110, 231, 183, 0.12)',
      chartAxis: '#88b3a4',
      chartTooltipBg: '#0c2019',
      chartTooltipBorder: 'rgba(110, 231, 183, 0.24)',
      chartTooltipText: '#f0fdf8',
      cardShadow: '0 4px 20px -4px rgba(0, 0, 0, 0.45)',
      cardShadowElevated: '0 16px 40px -12px rgba(0, 0, 0, 0.58)',
      gradientHero: 'linear-gradient(155deg, #133127 0%, #0b2019 55%, #071510 100%)',
      gradientSurface: 'linear-gradient(180deg, rgba(18, 43, 35, 0.6) 0%, rgba(11, 29, 23, 0.94) 100%)',
      gradientCta: 'linear-gradient(135deg, #059669 0%, #0d9488 100%)',
      scrollbarTrack: '#071510',
      scrollbarThumb: '#1e4d3d',
      scrollbarThumbHover: '#10b981',
    },
  },

  luxury_gold: {
    id: 'luxury_gold',
    name: 'Luxury Gold',
    shortName: 'Gold',
    tagline: 'Charcoal & restrained bronze',
    description: 'Obsidian charcoal and warm bronze surfaces accented with understated champagne gold.',
    mode: 'dark',
    colorScheme: 'dark',
    metaThemeColor: '#0e0c0a',
    swatches: ['#0e0c0a', '#241f18', '#d97706', '#34d399'],
    tokens: {
      bgBase: '#0e0c0a',
      bgSurface: '#181511',
      bgElevated: '#231e17',
      bgCard: '#191612',
      bgCardSecondary: '#1f1b15',
      bgModal: '#191511',
      bgSidebar: '#120f0c',
      bgHeader: 'rgba(14, 12, 10, 0.90)',
      bgInput: '#13100d',
      bgSubtle: 'rgba(38, 33, 25, 0.72)',
      bgPill: 'rgba(68, 56, 36, 0.55)',
      bgHover: 'rgba(68, 56, 36, 0.40)',
      textPrimary: '#faf6ef',
      textSecondary: '#d1c4ae',
      textMuted: '#a69882',
      textDim: '#7a6e5c',
      textInverse: '#0e0c0a',
      borderSubtle: 'rgba(217, 179, 108, 0.12)',
      borderDefault: 'rgba(217, 179, 108, 0.20)',
      borderStrong: 'rgba(217, 179, 108, 0.34)',
      borderCard: 'rgba(217, 179, 108, 0.16)',
      borderFocus: '#f59e0b',
      accentPrimary: '#b45309',
      accentPrimaryHover: '#d97706',
      accentPrimarySoft: 'rgba(217, 119, 6, 0.15)',
      accentContrastText: '#ffffff',
      positive: '#34d399',
      positiveSoft: 'rgba(16, 185, 129, 0.13)',
      positiveBorder: 'rgba(16, 185, 129, 0.28)',
      negative: '#fb7185',
      negativeSoft: 'rgba(244, 63, 94, 0.13)',
      negativeBorder: 'rgba(244, 63, 94, 0.28)',
      warning: '#fbbf24',
      warningSoft: 'rgba(245, 158, 11, 0.14)',
      warningBorder: 'rgba(245, 158, 11, 0.30)',
      info: '#38bdf8',
      infoSoft: 'rgba(56, 189, 248, 0.13)',
      infoBorder: 'rgba(56, 189, 248, 0.28)',
      focusRing: '#f59e0b',
      chart1: '#e0a952',
      chart2: '#34d399',
      chart3: '#38bdf8',
      chart4: '#fb7185',
      chart5: '#c084fc',
      chart6: '#a69882',
      chartGrid: 'rgba(217, 179, 108, 0.12)',
      chartAxis: '#a69882',
      chartTooltipBg: '#1d1914',
      chartTooltipBorder: 'rgba(217, 179, 108, 0.28)',
      chartTooltipText: '#faf6ef',
      cardShadow: '0 4px 20px -4px rgba(0, 0, 0, 0.48)',
      cardShadowElevated: '0 16px 40px -12px rgba(0, 0, 0, 0.62)',
      gradientHero: 'linear-gradient(155deg, #272118 0%, #1a1611 56%, #120f0c 100%)',
      gradientSurface: 'linear-gradient(180deg, rgba(35, 30, 23, 0.65) 0%, rgba(24, 21, 17, 0.94) 100%)',
      gradientCta: 'linear-gradient(135deg, #b45309 0%, #92400e 100%)',
      scrollbarTrack: '#120f0c',
      scrollbarThumb: '#4a3d2b',
      scrollbarThumbHover: '#b45309',
    },
  },

  pearl_light: {
    id: 'pearl_light',
    name: 'Pearl Light',
    shortName: 'Pearl',
    tagline: 'Soft porcelain & slate blue',
    description: 'Warm porcelain surfaces with readable charcoal ink and restrained sapphire accents.',
    mode: 'light',
    colorScheme: 'light',
    metaThemeColor: '#f5f7fb',
    swatches: ['#f5f7fb', '#ffffff', '#2563eb', '#047857'],
    tokens: {
      bgBase: '#f5f7fb',
      bgSurface: '#ffffff',
      bgElevated: '#ffffff',
      bgCard: '#ffffff',
      bgCardSecondary: '#f8fafc',
      bgModal: '#ffffff',
      bgSidebar: '#fafbfe',
      bgHeader: 'rgba(255, 255, 255, 0.92)',
      bgInput: '#f8fafc',
      bgSubtle: '#f1f5f9',
      bgPill: '#e6edf6',
      bgHover: '#edf2f7',
      textPrimary: '#0f172a',
      textSecondary: '#334155',
      textMuted: '#475569',
      textDim: '#64748b',
      textInverse: '#ffffff',
      borderSubtle: '#e9eef5',
      borderDefault: '#d5deeb',
      borderStrong: '#b5c2d6',
      borderCard: '#e2e8f0',
      borderFocus: '#2563eb',
      accentPrimary: '#2563eb',
      accentPrimaryHover: '#1d4ed8',
      accentPrimarySoft: '#eff6ff',
      accentContrastText: '#ffffff',
      positive: '#047857',
      positiveSoft: '#ecfdf5',
      positiveBorder: '#a7f3d0',
      negative: '#be123c',
      negativeSoft: '#fff1f2',
      negativeBorder: '#fecdd3',
      warning: '#b45309',
      warningSoft: '#fffbeb',
      warningBorder: '#fde68a',
      info: '#1d4ed8',
      infoSoft: '#eff6ff',
      infoBorder: '#bfdbfe',
      focusRing: '#2563eb',
      chart1: '#2563eb',
      chart2: '#059669',
      chart3: '#d97706',
      chart4: '#e11d48',
      chart5: '#7c3aed',
      chart6: '#64748b',
      chartGrid: 'rgba(15, 23, 42, 0.08)',
      chartAxis: '#475569',
      chartTooltipBg: '#ffffff',
      chartTooltipBorder: '#d5deeb',
      chartTooltipText: '#0f172a',
      cardShadow: '0 2px 12px -2px rgba(15, 23, 42, 0.06), 0 1px 3px rgba(15, 23, 42, 0.04)',
      cardShadowElevated: '0 12px 30px -10px rgba(15, 23, 42, 0.12)',
      gradientHero: 'linear-gradient(155deg, #ffffff 0%, #f6f9fe 58%, #eef3fa 100%)',
      gradientSurface: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)',
      gradientCta: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
      scrollbarTrack: '#eef2f7',
      scrollbarThumb: '#cbd5e1',
      scrollbarThumbHover: '#94a3b8',
    },
  },

  high_contrast_light: {
    id: 'high_contrast_light',
    name: 'High-Contrast Light',
    shortName: 'HC Light',
    tagline: 'Crisp ink & strong borders',
    description: 'Retained daylight theme with maximum border clarity and deep slate typography.',
    mode: 'light',
    colorScheme: 'light',
    metaThemeColor: '#f1f5f9',
    swatches: ['#f1f5f9', '#ffffff', '#0369a1', '#047857'],
    tokens: {
      bgBase: '#f1f5f9',
      bgSurface: '#ffffff',
      bgElevated: '#ffffff',
      bgCard: '#ffffff',
      bgCardSecondary: '#f8fafc',
      bgModal: '#ffffff',
      bgSidebar: '#ffffff',
      bgHeader: 'rgba(255, 255, 255, 0.96)',
      bgInput: '#ffffff',
      bgSubtle: '#e9eef5',
      bgPill: '#dde6f0',
      bgHover: '#e2e8f0',
      textPrimary: '#020617',
      textSecondary: '#1e293b',
      textMuted: '#334155',
      textDim: '#475569',
      textInverse: '#ffffff',
      borderSubtle: '#cbd5e1',
      borderDefault: '#94a3b8',
      borderStrong: '#64748b',
      borderCard: '#cbd5e1',
      borderFocus: '#0369a1',
      accentPrimary: '#0369a1',
      accentPrimaryHover: '#075985',
      accentPrimarySoft: '#e0f2fe',
      accentContrastText: '#ffffff',
      positive: '#065f46',
      positiveSoft: '#d1fae5',
      positiveBorder: '#6ee7b7',
      negative: '#9f1239',
      negativeSoft: '#ffe4e6',
      negativeBorder: '#fda4af',
      warning: '#92400e',
      warningSoft: '#fef3c7',
      warningBorder: '#fcd34d',
      info: '#075985',
      infoSoft: '#e0f2fe',
      infoBorder: '#7dd3fc',
      focusRing: '#0369a1',
      chart1: '#0369a1',
      chart2: '#047857',
      chart3: '#b45309',
      chart4: '#be123c',
      chart5: '#6d28d9',
      chart6: '#475569',
      chartGrid: 'rgba(15, 23, 42, 0.14)',
      chartAxis: '#334155',
      chartTooltipBg: '#ffffff',
      chartTooltipBorder: '#64748b',
      chartTooltipText: '#020617',
      cardShadow: '0 2px 8px rgba(15, 23, 42, 0.08)',
      cardShadowElevated: '0 10px 26px -6px rgba(15, 23, 42, 0.16)',
      gradientHero: 'linear-gradient(155deg, #ffffff 0%, #f1f5f9 100%)',
      gradientSurface: 'linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%)',
      gradientCta: 'linear-gradient(135deg, #0369a1 0%, #075985 100%)',
      scrollbarTrack: '#e2e8f0',
      scrollbarThumb: '#94a3b8',
      scrollbarThumbHover: '#64748b',
    },
  },

  graphite_silver: {
    id: 'graphite_silver',
    name: 'Graphite Silver',
    shortName: 'Graphite',
    tagline: 'Minimal monochrome neutral',
    description: 'Neutral architectural graphite surfaces with brushed silver accents and calm contrast.',
    mode: 'dark',
    colorScheme: 'dark',
    metaThemeColor: '#111214',
    swatches: ['#111214', '#23252a', '#cbd5e1', '#34d399'],
    tokens: {
      bgBase: '#111214',
      bgSurface: '#181a1e',
      bgElevated: '#23252a',
      bgCard: '#191b1f',
      bgCardSecondary: '#1f2126',
      bgModal: '#1a1c20',
      bgSidebar: '#141518',
      bgHeader: 'rgba(17, 18, 20, 0.90)',
      bgInput: '#141619',
      bgSubtle: 'rgba(42, 45, 52, 0.65)',
      bgPill: 'rgba(63, 68, 78, 0.62)',
      bgHover: 'rgba(63, 68, 78, 0.45)',
      textPrimary: '#f3f4f6',
      textSecondary: '#c1c5cc',
      textMuted: '#969ca6',
      textDim: '#6d737e',
      textInverse: '#111214',
      borderSubtle: 'rgba(209, 213, 219, 0.10)',
      borderDefault: 'rgba(209, 213, 219, 0.16)',
      borderStrong: 'rgba(209, 213, 219, 0.28)',
      borderCard: 'rgba(209, 213, 219, 0.14)',
      borderFocus: '#d1d5db',
      accentPrimary: '#cbd5e1',
      accentPrimaryHover: '#e2e8f0',
      accentPrimarySoft: 'rgba(203, 213, 225, 0.13)',
      accentContrastText: '#0f172a',
      positive: '#34d399',
      positiveSoft: 'rgba(16, 185, 129, 0.13)',
      positiveBorder: 'rgba(16, 185, 129, 0.28)',
      negative: '#fb7185',
      negativeSoft: 'rgba(244, 63, 94, 0.13)',
      negativeBorder: 'rgba(244, 63, 94, 0.28)',
      warning: '#fbbf24',
      warningSoft: 'rgba(245, 158, 11, 0.13)',
      warningBorder: 'rgba(245, 158, 11, 0.28)',
      info: '#93c5fd',
      infoSoft: 'rgba(147, 197, 253, 0.13)',
      infoBorder: 'rgba(147, 197, 253, 0.28)',
      focusRing: '#e2e8f0',
      chart1: '#cbd5e1',
      chart2: '#34d399',
      chart3: '#fbbf24',
      chart4: '#fb7185',
      chart5: '#a78bfa',
      chart6: '#6b7280',
      chartGrid: 'rgba(209, 213, 219, 0.11)',
      chartAxis: '#969ca6',
      chartTooltipBg: '#202227',
      chartTooltipBorder: 'rgba(209, 213, 219, 0.22)',
      chartTooltipText: '#f3f4f6',
      cardShadow: '0 4px 20px -4px rgba(0, 0, 0, 0.42)',
      cardShadowElevated: '0 16px 40px -12px rgba(0, 0, 0, 0.56)',
      gradientHero: 'linear-gradient(155deg, #24272d 0%, #191b1f 55%, #121417 100%)',
      gradientSurface: 'linear-gradient(180deg, rgba(35, 37, 42, 0.65) 0%, rgba(24, 26, 30, 0.94) 100%)',
      gradientCta: 'linear-gradient(135deg, #e2e8f0 0%, #cbd5e1 100%)',
      scrollbarTrack: '#141518',
      scrollbarThumb: '#4b505a',
      scrollbarThumbHover: '#6b7280',
    },
  },

  aurora_violet: {
    id: 'aurora_violet',
    name: 'Aurora Violet',
    shortName: 'Aurora',
    tagline: 'Deep twilight & lavender',
    description: 'Deep aubergine-indigo surfaces paired with refined violet and soft lavender accents.',
    mode: 'dark',
    colorScheme: 'dark',
    metaThemeColor: '#0e091a',
    swatches: ['#0e091a', '#21163b', '#8b5cf6', '#34d399'],
    tokens: {
      bgBase: '#0e091a',
      bgSurface: '#160f29',
      bgElevated: '#21163b',
      bgCard: '#17102b',
      bgCardSecondary: '#1c1333',
      bgModal: '#17102b',
      bgSidebar: '#100b1f',
      bgHeader: 'rgba(14, 9, 26, 0.90)',
      bgInput: '#110c21',
      bgSubtle: 'rgba(38, 25, 69, 0.68)',
      bgPill: 'rgba(76, 29, 149, 0.42)',
      bgHover: 'rgba(91, 33, 182, 0.34)',
      textPrimary: '#f5f2ff',
      textSecondary: '#cbc0e6',
      textMuted: '#a294c4',
      textDim: '#776899',
      textInverse: '#0e091a',
      borderSubtle: 'rgba(196, 181, 253, 0.12)',
      borderDefault: 'rgba(196, 181, 253, 0.20)',
      borderStrong: 'rgba(196, 181, 253, 0.34)',
      borderCard: 'rgba(196, 181, 253, 0.16)',
      borderFocus: '#a78bfa',
      accentPrimary: '#7c3aed',
      accentPrimaryHover: '#a78bfa',
      accentPrimarySoft: 'rgba(139, 92, 246, 0.16)',
      accentContrastText: '#ffffff',
      positive: '#34d399',
      positiveSoft: 'rgba(16, 185, 129, 0.13)',
      positiveBorder: 'rgba(16, 185, 129, 0.28)',
      negative: '#fb7185',
      negativeSoft: 'rgba(244, 63, 94, 0.13)',
      negativeBorder: 'rgba(244, 63, 94, 0.28)',
      warning: '#fbbf24',
      warningSoft: 'rgba(245, 158, 11, 0.13)',
      warningBorder: 'rgba(245, 158, 11, 0.28)',
      info: '#38bdf8',
      infoSoft: 'rgba(56, 189, 248, 0.13)',
      infoBorder: 'rgba(56, 189, 248, 0.28)',
      focusRing: '#a78bfa',
      chart1: '#a78bfa',
      chart2: '#34d399',
      chart3: '#38bdf8',
      chart4: '#fb7185',
      chart5: '#fbbf24',
      chart6: '#a294c4',
      chartGrid: 'rgba(196, 181, 253, 0.13)',
      chartAxis: '#a294c4',
      chartTooltipBg: '#1c1333',
      chartTooltipBorder: 'rgba(196, 181, 253, 0.26)',
      chartTooltipText: '#f5f2ff',
      cardShadow: '0 4px 22px -4px rgba(8, 3, 18, 0.50)',
      cardShadowElevated: '0 16px 40px -12px rgba(8, 3, 18, 0.65)',
      gradientHero: 'linear-gradient(155deg, #271a47 0%, #19102e 55%, #100b1f 100%)',
      gradientSurface: 'linear-gradient(180deg, rgba(33, 22, 59, 0.65) 0%, rgba(22, 15, 41, 0.94) 100%)',
      gradientCta: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
      scrollbarTrack: '#100b1f',
      scrollbarThumb: '#412d6b',
      scrollbarThumbHover: '#7c3aed',
    },
  },
};

export const THEME_PRESET_LIST: ReadonlyArray<ThemeDefinition> = [
  THEME_REGISTRY.titanium_dark,
  THEME_REGISTRY.midnight_amoled,
  THEME_REGISTRY.royal_sapphire,
  THEME_REGISTRY.emerald_wealth,
  THEME_REGISTRY.luxury_gold,
  THEME_REGISTRY.graphite_silver,
  THEME_REGISTRY.aurora_violet,
  THEME_REGISTRY.pearl_light,
  THEME_REGISTRY.high_contrast_light,
];

const VALID_THEME_PRESET_IDS = new Set<string>(Object.keys(THEME_REGISTRY));
const VALID_ACCENT_IDS = new Set<string>([
  'theme_default',
  'cyan',
  'sapphire',
  'violet',
  'emerald',
  'gold',
  'rose',
  'silver',
  'custom',
]);
const VALID_FONT_FAMILIES = new Set<string>(['outfit_jakarta', 'jakarta', 'inter', 'system']);
const VALID_FONT_SCALES = new Set<string>(['small', 'standard', 'large']);
const VALID_DENSITIES = new Set<string>(['compact', 'comfortable', 'spacious']);
const VALID_CARD_STYLES = new Set<string>(['flat', 'elevated', 'outlined', 'gradient']);
const VALID_CARD_RADII = new Set<string>(['sharp', 'rounded', 'soft']);
const VALID_NUMBER_MODES = new Set<string>(['exact', 'compact']);
const VALID_NUMBERING_SYSTEMS = new Set<string>(['indian', 'international']);
const VALID_CHART_PALETTE_MODES = new Set<string>(['theme', 'semantic']);
const VALID_ANIMATIONS = new Set<string>(['standard', 'reduced', 'disabled']);

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/** Strictly validates a 6-digit hex color string (never accepts arbitrary CSS). */
export function isValidHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR_RE.test(value.trim());
}

/** Normalizes any valid hex color to lowercase `#rrggbb` or returns null. */
export function sanitizeHexColor(value: unknown): string | null {
  if (!isValidHexColor(value)) return null;
  return value.trim().toLowerCase();
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

function adjustBrightness(hex: string, delta: number): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r + delta, g + delta, b + delta);
}

function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  const safeAlpha = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${safeAlpha})`;
}

/** WCAG 2.2 relative luminance (0..1) for a `#rrggbb` color. */
export function getRelativeLuminance(hex: string): number {
  if (!isValidHexColor(hex)) return 0;
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.2 contrast ratio (1..21) between two `#rrggbb` colors. */
export function getContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = getRelativeLuminance(fgHex);
  const l2 = getRelativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

/** Picks the higher-contrast foreground ink (`#ffffff` or `#070b14`) for any button/chip background. */
export function pickAccessibleTextColor(bgHex: string): '#ffffff' | '#070b14' {
  if (!isValidHexColor(bgHex)) return '#ffffff';
  const whiteContrast = getContrastRatio('#ffffff', bgHex);
  const darkContrast = getContrastRatio('#070b14', bgHex);
  return whiteContrast >= darkContrast ? '#ffffff' : '#070b14';
}

export interface ThemeContrastAudit {
  themeId: ThemePresetId;
  normalTextOnCard: number;
  secondaryTextOnCard: number;
  mutedTextOnCard: number;
  accentButtonText: number;
  positiveOnCard: number;
  negativeOnCard: number;
  warningOnCard: number;
  axisOnBase: number;
  passesCoreAA: boolean;
}

/** Computes WCAG 2.2 contrast ratios for a predefined theme token set. */
export function auditThemeContrast(theme: ThemeDefinition): ThemeContrastAudit {
  const t = theme.tokens;
  const normalTextOnCard = getContrastRatio(t.textPrimary, t.bgCard);
  const secondaryTextOnCard = getContrastRatio(t.textSecondary, t.bgCard);
  const mutedTextOnCard = getContrastRatio(t.textMuted, t.bgCard);
  const accentButtonText = getContrastRatio(t.accentContrastText, t.accentPrimary);
  const positiveOnCard = getContrastRatio(t.positive, t.bgCard);
  const negativeOnCard = getContrastRatio(t.negative, t.bgCard);
  const warningOnCard = getContrastRatio(t.warning, t.bgCard);
  const axisOnBase = getContrastRatio(t.chartAxis, t.bgBase);

  return {
    themeId: theme.id,
    normalTextOnCard,
    secondaryTextOnCard,
    mutedTextOnCard,
    accentButtonText,
    positiveOnCard,
    negativeOnCard,
    warningOnCard,
    axisOnBase,
    passesCoreAA:
      normalTextOnCard >= 4.5 &&
      secondaryTextOnCard >= 4.5 &&
      mutedTextOnCard >= 4.5 &&
      accentButtonText >= 4.5 &&
      positiveOnCard >= 4.5 &&
      negativeOnCard >= 4.5 &&
      warningOnCard >= 4.5 &&
      axisOnBase >= 3.0,
  };
}

/**
 * Safely maps legacy or unknown stored theme identifiers onto canonical ThemeId.
 * Ensures existing dark/titanium/midnight users stay on Titanium Dark and
 * light_contrast users keep High-Contrast Light.
 */
export function normalizeThemeId(raw: unknown): ThemeId {
  if (typeof raw !== 'string') return 'titanium_dark';
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === 'system') return 'system';
  if (VALID_THEME_PRESET_IDS.has(cleaned)) return cleaned as ThemePresetId;

  switch (cleaned) {
    case 'dark':
    case 'titanium':
    case 'midnight':
    case 'midnight_dark':
    case 'default':
      return 'titanium_dark';
    case 'amoled':
      return 'midnight_amoled';
    case 'sapphire':
      return 'royal_sapphire';
    case 'emerald':
      return 'emerald_wealth';
    case 'gold':
    case 'luxury':
      return 'luxury_gold';
    case 'graphite':
    case 'silver':
      return 'graphite_silver';
    case 'aurora':
    case 'violet':
      return 'aurora_violet';
    case 'light':
    case 'pearl':
      return 'pearl_light';
    case 'light_contrast':
    case 'high_contrast':
      return 'high_contrast_light';
    default:
      return 'titanium_dark';
  }
}

/** Resolves `'system'` into a concrete ThemePresetId using OS preference. */
export function resolveEffectiveThemeId(
  themeId: ThemeId,
  systemPref: ThemeColorMode = 'dark'
): ThemePresetId {
  if (themeId === 'system') {
    return systemPref === 'light' ? 'pearl_light' : 'titanium_dark';
  }
  return VALID_THEME_PRESET_IDS.has(themeId) ? themeId : 'titanium_dark';
}

export function getThemeDefinition(
  themeId: ThemeId,
  systemPref: ThemeColorMode = 'dark'
): ThemeDefinition {
  const resolved = resolveEffectiveThemeId(themeId, systemPref);
  return THEME_REGISTRY[resolved];
}

/** Maps a ThemeId back to a legacy `'dark' | 'light'` token when required by legacy consumers. */
export function getLegacyThemeMode(
  themeId: ThemeId,
  systemPref: ThemeColorMode = 'dark'
): ThemeColorMode {
  return getThemeDefinition(themeId, systemPref).mode;
}

/**
 * Strictly validates and normalizes an untrusted appearance object (e.g., from
 * localStorage or an imported JSON backup). Rejects invalid enums, invalid hex
 * values, or dangerous keys; falls back field-by-field to safe defaults.
 */
export function sanitizeAppearancePreferences(
  raw: unknown,
  options?: { fallbackTheme?: unknown; fallbackNumberingSystem?: unknown; preservePrivacy?: boolean }
): AppearancePreferences {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};

  const hasOwn = (k: string) => Object.prototype.hasOwnProperty.call(obj, k);

  const themeId = hasOwn('themeId')
    ? normalizeThemeId(obj.themeId)
    : options?.fallbackTheme !== undefined
    ? normalizeThemeId(options.fallbackTheme)
    : DEFAULT_APPEARANCE_PREFERENCES.themeId;

  const accentPreset: AccentPresetId =
    hasOwn('accentPreset') && typeof obj.accentPreset === 'string' && VALID_ACCENT_IDS.has(obj.accentPreset)
      ? (obj.accentPreset as AccentPresetId)
      : DEFAULT_APPEARANCE_PREFERENCES.accentPreset;

  const customAccentHex = hasOwn('customAccentHex') ? sanitizeHexColor(obj.customAccentHex) : null;
  const resolvedAccentPreset: AccentPresetId =
    accentPreset === 'custom' && !customAccentHex ? 'theme_default' : accentPreset;

  const fontFamily: FontFamilyId =
    hasOwn('fontFamily') && typeof obj.fontFamily === 'string' && VALID_FONT_FAMILIES.has(obj.fontFamily)
      ? (obj.fontFamily as FontFamilyId)
      : DEFAULT_APPEARANCE_PREFERENCES.fontFamily;

  const fontScale: FontScaleId =
    hasOwn('fontScale') && typeof obj.fontScale === 'string' && VALID_FONT_SCALES.has(obj.fontScale)
      ? (obj.fontScale as FontScaleId)
      : DEFAULT_APPEARANCE_PREFERENCES.fontScale;

  const density: DisplayDensityId =
    hasOwn('density') && typeof obj.density === 'string' && VALID_DENSITIES.has(obj.density)
      ? (obj.density as DisplayDensityId)
      : DEFAULT_APPEARANCE_PREFERENCES.density;

  const cardStyle: CardStyleId =
    hasOwn('cardStyle') && typeof obj.cardStyle === 'string' && VALID_CARD_STYLES.has(obj.cardStyle)
      ? (obj.cardStyle as CardStyleId)
      : DEFAULT_APPEARANCE_PREFERENCES.cardStyle;

  const cardRadius: CardRadiusId =
    hasOwn('cardRadius') && typeof obj.cardRadius === 'string' && VALID_CARD_RADII.has(obj.cardRadius)
      ? (obj.cardRadius as CardRadiusId)
      : DEFAULT_APPEARANCE_PREFERENCES.cardRadius;

  const numberDisplayMode: NumberDisplayMode =
    hasOwn('numberDisplayMode') && typeof obj.numberDisplayMode === 'string' && VALID_NUMBER_MODES.has(obj.numberDisplayMode)
      ? (obj.numberDisplayMode as NumberDisplayMode)
      : DEFAULT_APPEARANCE_PREFERENCES.numberDisplayMode;

  const numberingSystem: NumberingSystemMode =
    hasOwn('numberingSystem') && typeof obj.numberingSystem === 'string' && VALID_NUMBERING_SYSTEMS.has(obj.numberingSystem)
      ? (obj.numberingSystem as NumberingSystemMode)
      : options?.fallbackNumberingSystem === 'international'
      ? 'international'
      : DEFAULT_APPEARANCE_PREFERENCES.numberingSystem;

  const numberDecimals: 0 | 2 =
    hasOwn('numberDecimals') && (obj.numberDecimals === 2 || obj.numberDecimals === 0)
      ? obj.numberDecimals
      : DEFAULT_APPEARANCE_PREFERENCES.numberDecimals;

  const showChartGrid =
    hasOwn('showChartGrid') && typeof obj.showChartGrid === 'boolean'
      ? obj.showChartGrid
      : DEFAULT_APPEARANCE_PREFERENCES.showChartGrid;

  const showChartLegend =
    hasOwn('showChartLegend') && typeof obj.showChartLegend === 'boolean'
      ? obj.showChartLegend
      : DEFAULT_APPEARANCE_PREFERENCES.showChartLegend;

  const chartPaletteMode: ChartPaletteMode =
    hasOwn('chartPaletteMode') && typeof obj.chartPaletteMode === 'string' && VALID_CHART_PALETTE_MODES.has(obj.chartPaletteMode)
      ? (obj.chartPaletteMode as ChartPaletteMode)
      : DEFAULT_APPEARANCE_PREFERENCES.chartPaletteMode;

  const animations: AnimationPreferenceId =
    hasOwn('animations') && typeof obj.animations === 'string' && VALID_ANIMATIONS.has(obj.animations)
      ? (obj.animations as AnimationPreferenceId)
      : DEFAULT_APPEARANCE_PREFERENCES.animations;

  const privacyMode =
    options?.preservePrivacy === false
      ? false
      : hasOwn('privacyMode') && typeof obj.privacyMode === 'boolean'
      ? obj.privacyMode
      : false;

  return {
    version: APPEARANCE_SCHEMA_VERSION,
    themeId,
    accentPreset: resolvedAccentPreset,
    customAccentHex: resolvedAccentPreset === 'custom' ? customAccentHex : null,
    fontFamily,
    fontScale,
    density,
    cardStyle,
    cardRadius,
    numberDisplayMode,
    numberingSystem,
    numberDecimals,
    showChartGrid,
    showChartLegend,
    chartPaletteMode,
    animations,
    privacyMode,
  };
}

/** Strips device-local privacy state before storing in portable backups/settings. */
export function extractPortableAppearance(prefs: AppearancePreferences): PortableAppearancePreferences {
  const clean = sanitizeAppearancePreferences(prefs, { preservePrivacy: false });
  const { privacyMode: _ignored, ...portable } = clean;
  return portable;
}

/** Resolves effective accent colors while guaranteeing readable button text & preserving status semantics. */
export function resolveAccentColors(
  prefs: Pick<AppearancePreferences, 'accentPreset' | 'customAccentHex'>,
  theme: ThemeDefinition
): {
  primary: string;
  hover: string;
  soft: string;
  contrastText: string;
  gradientCta: string;
  focusRing: string;
} {
  if (prefs.accentPreset === 'theme_default') {
    return {
      primary: theme.tokens.accentPrimary,
      hover: theme.tokens.accentPrimaryHover,
      soft: theme.tokens.accentPrimarySoft,
      contrastText: theme.tokens.accentContrastText,
      gradientCta: theme.tokens.gradientCta,
      focusRing: theme.tokens.focusRing,
    };
  }

  let baseHex: string;
  if (prefs.accentPreset === 'custom' && sanitizeHexColor(prefs.customAccentHex)) {
    baseHex = sanitizeHexColor(prefs.customAccentHex)!;
  } else {
    const preset = ACCENT_PRESETS.find((p) => p.id === prefs.accentPreset);
    baseHex = preset
      ? theme.mode === 'light'
        ? preset.lightHex
        : preset.darkHex
      : theme.tokens.accentPrimary;
  }

  // Ensure accessible contrast on the active surface for focus ring / text accents
  const hover = adjustBrightness(baseHex, theme.mode === 'light' ? -22 : 26);
  const darker = adjustBrightness(baseHex, theme.mode === 'light' ? -18 : -20);
  const contrastText = pickAccessibleTextColor(baseHex);
  const soft = hexToRgba(baseHex, theme.mode === 'light' ? 0.12 : 0.16);

  return {
    primary: baseHex,
    hover,
    soft,
    contrastText,
    gradientCta: `linear-gradient(135deg, ${baseHex} 0%, ${darker} 100%)`,
    focusRing: getContrastRatio(baseHex, theme.tokens.bgBase) >= 3.0 ? baseHex : theme.tokens.focusRing,
  };
}

/** Builds the complete map of CSS custom properties for the active appearance preferences. */
export function buildThemeCssVariables(
  prefs: AppearancePreferences,
  systemPref: ThemeColorMode = 'dark'
): Record<string, string> {
  const theme = getThemeDefinition(prefs.themeId, systemPref);
  const t = theme.tokens;
  const accent = resolveAccentColors(prefs, theme);
  const font = FONT_FAMILY_OPTIONS.find((f) => f.id === prefs.fontFamily) || FONT_FAMILY_OPTIONS[0];

  const radiusMap: Record<CardRadiusId, [string, string, string]> = {
    sharp: ['0.5rem', '0.75rem', '0.5rem'],
    rounded: ['1rem', '1.5rem', '0.75rem'],
    soft: ['1.375rem', '1.75rem', '0.95rem'],
  };
  const [radiusCard, radiusCardLg, radiusControl] = radiusMap[prefs.cardRadius] || radiusMap.rounded;

  const isSemanticChart = prefs.chartPaletteMode === 'semantic';

  return {
    '--font-heading': font.headingStack,
    '--font-sans': font.bodyStack,
    '--color-bg-base': t.bgBase,
    '--color-bg-surface': t.bgSurface,
    '--color-bg-elevated': t.bgElevated,
    '--color-bg-card': t.bgCard,
    '--color-bg-card-secondary': t.bgCardSecondary,
    '--color-bg-modal': t.bgModal,
    '--color-bg-sidebar': t.bgSidebar,
    '--color-bg-header': t.bgHeader,
    '--color-bg-input': t.bgInput,
    '--color-bg-subtle': t.bgSubtle,
    '--color-bg-pill': t.bgPill,
    '--color-bg-hover': t.bgHover,
    '--color-text-primary': t.textPrimary,
    '--color-text-secondary': t.textSecondary,
    '--color-text-muted': t.textMuted,
    '--color-text-dim': t.textDim,
    '--color-text-inverse': t.textInverse,
    '--color-border-subtle': t.borderSubtle,
    '--color-border-default': t.borderDefault,
    '--color-border-strong': t.borderStrong,
    '--color-border-card': t.borderCard,
    '--color-border-focus': accent.focusRing,
    '--color-accent-primary': accent.primary,
    '--color-accent-primary-hover': accent.hover,
    '--color-accent-primary-soft': accent.soft,
    '--color-accent-contrast': accent.contrastText,
    '--color-positive': t.positive,
    '--color-positive-soft': t.positiveSoft,
    '--color-positive-border': t.positiveBorder,
    '--color-negative': t.negative,
    '--color-negative-soft': t.negativeSoft,
    '--color-negative-border': t.negativeBorder,
    '--color-warning': t.warning,
    '--color-warning-soft': t.warningSoft,
    '--color-warning-border': t.warningBorder,
    '--color-info': t.info,
    '--color-info-soft': t.infoSoft,
    '--color-info-border': t.infoBorder,
    '--focus-ring': accent.focusRing,
    '--chart-1': isSemanticChart ? t.info : accent.primary,
    '--chart-2': isSemanticChart ? t.positive : t.chart2,
    '--chart-3': isSemanticChart ? t.warning : t.chart3,
    '--chart-4': isSemanticChart ? t.negative : t.chart4,
    '--chart-5': t.chart5,
    '--chart-6': t.chart6,
    '--chart-grid': prefs.showChartGrid ? t.chartGrid : 'transparent',
    '--chart-axis': t.chartAxis,
    '--chart-tooltip-bg': t.chartTooltipBg,
    '--chart-tooltip-border': t.chartTooltipBorder,
    '--chart-tooltip-text': t.chartTooltipText,
    '--card-shadow': t.cardShadow,
    '--card-shadow-elevated': t.cardShadowElevated,
    '--gradient-hero': t.gradientHero,
    '--gradient-surface': t.gradientSurface,
    '--gradient-cta': accent.gradientCta,
    '--radius-card': radiusCard,
    '--radius-card-lg': radiusCardLg,
    '--radius-control': radiusControl,
    '--radius-input': radiusControl,
    '--scrollbar-track': t.scrollbarTrack,
    '--scrollbar-thumb': t.scrollbarThumb,
    '--scrollbar-thumb-hover': t.scrollbarThumbHover,
  };
}

/** Applies the full validated appearance state onto `document.documentElement`. */
export function applyAppearanceToDocument(
  prefs: AppearancePreferences,
  systemPref: ThemeColorMode = 'dark'
): ThemeDefinition {
  const safe = sanitizeAppearancePreferences(prefs);
  const theme = getThemeDefinition(safe.themeId, systemPref);

  if (typeof document === 'undefined') return theme;

  const root = document.documentElement;
  const isLight = theme.mode === 'light';

  root.classList.toggle('dark', !isLight);
  root.classList.toggle('light', isLight);
  root.classList.toggle('theme-light', isLight);
  root.classList.toggle('af-privacy', Boolean(safe.privacyMode));

  root.setAttribute('data-theme', theme.id);
  root.setAttribute('data-theme-mode', theme.mode);
  root.setAttribute('data-theme-selection', safe.themeId);
  root.setAttribute('data-density', safe.density);
  root.setAttribute('data-card-style', safe.cardStyle);
  root.setAttribute('data-card-radius', safe.cardRadius);
  root.setAttribute('data-font-scale', safe.fontScale);
  root.setAttribute('data-animations', safe.animations);
  root.style.colorScheme = theme.colorScheme;

  const vars = buildThemeCssVariables(safe, systemPref);
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value);
  }

  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', theme.metaThemeColor);
  }

  return theme;
}

/** Returns clean default appearance preferences (never modifies financial data). */
export function resetAppearancePreferences(options?: { preservePrivacy?: boolean; currentPrivacy?: boolean }): AppearancePreferences {
  return {
    ...DEFAULT_APPEARANCE_PREFERENCES,
    privacyMode: options?.preservePrivacy ? Boolean(options.currentPrivacy) : false,
  };
}

/** Reads and validates stored appearance preferences from localStorage safely. */
export function readStoredAppearance(fallbackTheme?: unknown): AppearancePreferences {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_APPEARANCE_PREFERENCES };
  }
  try {
    const rawJson = localStorage.getItem(APPEARANCE_STORAGE_KEY);
    const legacyTheme = localStorage.getItem(THEME_STORAGE_KEY);
    const privacyRaw = localStorage.getItem(PRIVACY_STORAGE_KEY);
    const privacyMode = privacyRaw === '1' || privacyRaw === 'true';

    if (rawJson) {
      const parsed = JSON.parse(rawJson);
      return {
        ...sanitizeAppearancePreferences(parsed, {
          fallbackTheme: fallbackTheme ?? legacyTheme ?? 'titanium_dark',
          preservePrivacy: false,
        }),
        privacyMode,
      };
    }

    if (legacyTheme) {
      return {
        ...DEFAULT_APPEARANCE_PREFERENCES,
        themeId: normalizeThemeId(legacyTheme),
        privacyMode,
      };
    }

    if (fallbackTheme) {
      return {
        ...DEFAULT_APPEARANCE_PREFERENCES,
        themeId: normalizeThemeId(fallbackTheme),
        privacyMode,
      };
    }
  } catch {
    // Ignore storage/parse errors and return defaults
  }
  return { ...DEFAULT_APPEARANCE_PREFERENCES };
}

/** Writes appearance preferences to localStorage (keeping legacy `afinity_theme` synced). */
export function persistAppearanceToStorage(prefs: AppearancePreferences): void {
  if (typeof window === 'undefined') return;
  const safe = sanitizeAppearancePreferences(prefs);
  const portable = extractPortableAppearance(safe);
  try {
    localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(portable));
    localStorage.setItem(PRIVACY_STORAGE_KEY, safe.privacyMode ? '1' : '0');
    // Keep afinity_theme compatible with legacy listeners & zero-flash bootstrap
    if (safe.themeId === 'system') {
      localStorage.setItem(THEME_STORAGE_KEY, 'system');
    } else if (safe.themeId === 'high_contrast_light') {
      localStorage.setItem(THEME_STORAGE_KEY, 'light_contrast');
    } else if (safe.themeId === 'pearl_light') {
      localStorage.setItem(THEME_STORAGE_KEY, 'light');
    } else {
      localStorage.setItem(THEME_STORAGE_KEY, safe.themeId);
    }
  } catch {
    // Ignore storage quota / private mode failures
  }
}
