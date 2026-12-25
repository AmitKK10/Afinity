/**
 * Afinity Authoritative Theme & Appearance Engine V2 (UI Redesign 01)
 *
 * Single source of truth for:
 * - 9 richly distinct curated theme presets + System Appearance
 * - Complete V2 semantic tokens (surfaces, glass, mesh gradients, ambient glow,
 *   metallic highlights, navigation, overlays, inputs, charts, status, shadows)
 * - Legacy theme identifier mapping ('dark', 'light', 'titanium', 'midnight_dark', 'light_contrast')
 * - Versioned & strictly validated AppearancePreferences incl. Effect Intensity
 *   ('minimal' | 'balanced' | 'premium' | 'cinematic')
 * - Custom accent color validation, safe shade derivation & WCAG 2.2 contrast checks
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
export type EffectIntensityId = 'minimal' | 'balanced' | 'premium' | 'cinematic';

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
  effectIntensity: EffectIntensityId;
}

/** Full runtime appearance preferences including device-local privacy mode */
export interface AppearancePreferences extends PortableAppearancePreferences {
  privacyMode: boolean;
}

export interface ThemeTokens {
  /* Core surfaces */
  bgBase: string;
  bgSurface: string;
  bgElevated: string;
  bgGlass: string;
  bgGlassStrong: string;
  bgCard: string;
  bgCardSecondary: string;
  bgModal: string;
  bgOverlay: string;
  bgSidebar: string;
  bgHeader: string;
  bgNav: string;
  bgInput: string;
  bgSubtle: string;
  bgPill: string;
  bgHover: string;

  /* Typography */
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textDim: string;
  textInverse: string;

  /* Borders & dividers */
  borderSubtle: string;
  borderDefault: string;
  borderStrong: string;
  borderCard: string;
  borderGlass: string;
  borderHighlight: string;
  borderFocus: string;
  divider: string;

  /* Brand accents */
  accentPrimary: string;
  accentPrimaryHover: string;
  accentPrimarySoft: string;
  accentContrastText: string;
  gradientAccent: string;

  /* Semantic financial statuses */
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

  /* Data visualization */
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

  /* Elevation & shadows */
  shadowSm: string;
  cardShadow: string;
  cardShadowElevated: string;
  shadowGlow: string;

  /* Atmospheric gradients & decorative highlights */
  gradientHero: string;
  gradientSurface: string;
  gradientCta: string;
  meshGradient: string;
  ambientGlow: string;
  metallicHighlight: string;
  decorativeOrb1: string;
  decorativeOrb2: string;

  /* Scrollbars */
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

export const EFFECT_INTENSITY_OPTIONS: ReadonlyArray<{
  id: EffectIntensityId;
  label: string;
  tagline: string;
  description: string;
}> = [
  {
    id: 'minimal',
    label: 'Minimal',
    tagline: 'Clean & crisp',
    description: 'Flat surfaces, zero decorative blur, restrained motion for maximum clarity and battery life.',
  },
  {
    id: 'balanced',
    label: 'Balanced',
    tagline: 'Refined depth',
    description: 'Soft gradients, subtle elevation shadows, and smooth standard transitions.',
  },
  {
    id: 'premium',
    label: 'Premium',
    tagline: 'Glass & glow',
    description: 'Frosted glass layers, ambient lighting, metallic highlights, and staggered card entrances.',
  },
  {
    id: 'cinematic',
    label: 'Cinematic',
    tagline: 'Expressive richness',
    description: 'Luminous mesh gradients, deeper atmospheric orbs, sheen accents, and expressive motion.',
  },
];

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
  effectIntensity: 'balanced',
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
  { id: 'theme_default', label: 'Theme Default', darkHex: '#0891b2', lightHex: '#4f46e5' },
  { id: 'cyan', label: 'Cyan', darkHex: '#0891b2', lightHex: '#0e7490' },
  { id: 'sapphire', label: 'Sapphire', darkHex: '#2563eb', lightHex: '#1d4ed8' },
  { id: 'violet', label: 'Violet', darkHex: '#7c3aed', lightHex: '#6d28d9' },
  { id: 'emerald', label: 'Emerald', darkHex: '#059669', lightHex: '#047857' },
  { id: 'gold', label: 'Gold', darkHex: '#b45309', lightHex: '#92400e' },
  { id: 'rose', label: 'Rose', darkHex: '#e11d48', lightHex: '#be123c' },
  { id: 'silver', label: 'Silver', darkHex: '#cbd5e1', lightHex: '#475569' },
];

export const THEME_REGISTRY: Record<ThemePresetId, ThemeDefinition> = {
  /* 1. Titanium Dark — Metallic graphite & electric cyan */
  titanium_dark: {
    id: 'titanium_dark',
    name: 'Titanium Dark',
    shortName: 'Titanium',
    tagline: 'Metallic graphite & electric cyan',
    description: 'Precision brushed graphite surfaces energized by electric cyan illumination.',
    mode: 'dark',
    colorScheme: 'dark',
    metaThemeColor: '#090c10',
    swatches: ['#090c10', '#181e28', '#0891b2', '#22d3ee'],
    tokens: {
      bgBase: '#090c10',
      bgSurface: '#10141b',
      bgElevated: '#181e28',
      bgGlass: 'rgba(18, 23, 32, 0.72)',
      bgGlassStrong: 'rgba(22, 28, 39, 0.88)',
      bgCard: '#121720',
      bgCardSecondary: '#161c27',
      bgModal: '#11161f',
      bgOverlay: 'rgba(4, 7, 12, 0.72)',
      bgSidebar: '#0c1016',
      bgHeader: 'rgba(9, 12, 16, 0.86)',
      bgNav: 'rgba(11, 15, 22, 0.90)',
      bgInput: '#0d1118',
      bgSubtle: 'rgba(30, 38, 52, 0.56)',
      bgPill: 'rgba(42, 53, 71, 0.62)',
      bgHover: 'rgba(46, 59, 80, 0.48)',
      textPrimary: '#f2f6fa',
      textSecondary: '#b7c4d6',
      textMuted: '#8e9eb4',
      textDim: '#68788f',
      textInverse: '#090c10',
      borderSubtle: 'rgba(186, 204, 226, 0.10)',
      borderDefault: 'rgba(186, 204, 226, 0.16)',
      borderStrong: 'rgba(186, 204, 226, 0.28)',
      borderCard: 'rgba(186, 204, 226, 0.13)',
      borderGlass: 'rgba(186, 214, 236, 0.18)',
      borderHighlight: 'rgba(34, 211, 238, 0.34)',
      borderFocus: '#22d3ee',
      divider: 'rgba(186, 204, 226, 0.10)',
      accentPrimary: '#0e7490',
      accentPrimaryHover: '#22d3ee',
      accentPrimarySoft: 'rgba(34, 211, 238, 0.14)',
      accentContrastText: '#ffffff',
      gradientAccent: 'linear-gradient(135deg, #22d3ee 0%, #0284c7 100%)',
      positive: '#34d399',
      positiveSoft: 'rgba(16, 185, 129, 0.14)',
      positiveBorder: 'rgba(52, 211, 153, 0.28)',
      negative: '#fb7185',
      negativeSoft: 'rgba(244, 63, 94, 0.14)',
      negativeBorder: 'rgba(251, 113, 133, 0.28)',
      warning: '#fbbf24',
      warningSoft: 'rgba(245, 158, 11, 0.14)',
      warningBorder: 'rgba(251, 191, 36, 0.28)',
      info: '#22d3ee',
      infoSoft: 'rgba(34, 211, 238, 0.14)',
      infoBorder: 'rgba(34, 211, 238, 0.28)',
      focusRing: '#22d3ee',
      chart1: '#22d3ee',
      chart2: '#34d399',
      chart3: '#94a3b8',
      chart4: '#fb7185',
      chart5: '#38bdf8',
      chart6: '#fbbf24',
      chartGrid: 'rgba(186, 204, 226, 0.11)',
      chartAxis: '#8e9eb4',
      chartTooltipBg: '#121822',
      chartTooltipBorder: 'rgba(34, 211, 238, 0.28)',
      chartTooltipText: '#f2f6fa',
      shadowSm: '0 2px 8px -2px rgba(0, 0, 0, 0.45)',
      cardShadow: '0 8px 24px -8px rgba(0, 0, 0, 0.50), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
      cardShadowElevated: '0 20px 44px -16px rgba(0, 0, 0, 0.68), inset 0 1px 0 rgba(255, 255, 255, 0.07)',
      shadowGlow: '0 0 28px -8px rgba(34, 211, 238, 0.32)',
      gradientHero: 'linear-gradient(145deg, #1b2432 0%, #121822 48%, #0b0f15 100%)',
      gradientSurface: 'linear-gradient(180deg, rgba(28, 35, 48, 0.72) 0%, rgba(16, 20, 27, 0.94) 100%)',
      gradientCta: 'linear-gradient(135deg, #0891b2 0%, #0369a1 100%)',
      meshGradient: 'radial-gradient(at 15% 10%, rgba(34, 211, 238, 0.14) 0px, transparent 52%), radial-gradient(at 88% 20%, rgba(148, 163, 184, 0.10) 0px, transparent 48%), radial-gradient(at 50% 95%, rgba(14, 116, 144, 0.10) 0px, transparent 55%)',
      ambientGlow: 'rgba(34, 211, 238, 0.18)',
      metallicHighlight: 'linear-gradient(125deg, rgba(255, 255, 255, 0.10) 0%, rgba(255, 255, 255, 0.02) 38%, transparent 62%)',
      decorativeOrb1: 'rgba(34, 211, 238, 0.22)',
      decorativeOrb2: 'rgba(148, 163, 184, 0.14)',
      scrollbarTrack: '#0c1016',
      scrollbarThumb: '#334155',
      scrollbarThumbHover: '#22d3ee',
    },
  },

  /* 2. Midnight AMOLED — True black & electric violet */
  midnight_amoled: {
    id: 'midnight_amoled',
    name: 'Midnight AMOLED',
    shortName: 'AMOLED',
    tagline: 'True black & electric violet',
    description: 'Pure #000000 OLED canvas accented with crisp electric violet luminescence.',
    mode: 'dark',
    colorScheme: 'dark',
    metaThemeColor: '#000000',
    swatches: ['#000000', '#120f1c', '#7c3aed', '#a78bfa'],
    tokens: {
      bgBase: '#000000',
      bgSurface: '#09080d',
      bgElevated: '#13111c',
      bgGlass: 'rgba(13, 11, 20, 0.78)',
      bgGlassStrong: 'rgba(17, 14, 26, 0.92)',
      bgCard: '#0c0a12',
      bgCardSecondary: '#110e19',
      bgModal: '#0d0b14',
      bgOverlay: 'rgba(0, 0, 0, 0.80)',
      bgSidebar: '#040407',
      bgHeader: 'rgba(0, 0, 0, 0.92)',
      bgNav: 'rgba(6, 5, 10, 0.94)',
      bgInput: '#08070c',
      bgSubtle: 'rgba(28, 24, 42, 0.72)',
      bgPill: 'rgba(46, 36, 72, 0.62)',
      bgHover: 'rgba(54, 42, 84, 0.48)',
      textPrimary: '#fafafa',
      textSecondary: '#cbc5dd',
      textMuted: '#a098b8',
      textDim: '#766e8e',
      textInverse: '#000000',
      borderSubtle: 'rgba(196, 181, 253, 0.09)',
      borderDefault: 'rgba(196, 181, 253, 0.16)',
      borderStrong: 'rgba(196, 181, 253, 0.28)',
      borderCard: 'rgba(196, 181, 253, 0.12)',
      borderGlass: 'rgba(167, 139, 250, 0.20)',
      borderHighlight: 'rgba(167, 139, 250, 0.40)',
      borderFocus: '#a78bfa',
      divider: 'rgba(196, 181, 253, 0.09)',
      accentPrimary: '#7c3aed',
      accentPrimaryHover: '#a78bfa',
      accentPrimarySoft: 'rgba(139, 92, 246, 0.18)',
      accentContrastText: '#ffffff',
      gradientAccent: 'linear-gradient(135deg, #a78bfa 0%, #6d28d9 100%)',
      positive: '#34d399',
      positiveSoft: 'rgba(52, 211, 153, 0.14)',
      positiveBorder: 'rgba(52, 211, 153, 0.28)',
      negative: '#fb7185',
      negativeSoft: 'rgba(251, 113, 133, 0.14)',
      negativeBorder: 'rgba(251, 113, 133, 0.28)',
      warning: '#fbbf24',
      warningSoft: 'rgba(251, 191, 36, 0.14)',
      warningBorder: 'rgba(251, 191, 36, 0.28)',
      info: '#a78bfa',
      infoSoft: 'rgba(167, 139, 250, 0.16)',
      infoBorder: 'rgba(167, 139, 250, 0.30)',
      focusRing: '#a78bfa',
      chart1: '#a78bfa',
      chart2: '#34d399',
      chart3: '#f472b6',
      chart4: '#fb7185',
      chart5: '#38bdf8',
      chart6: '#fbbf24',
      chartGrid: 'rgba(196, 181, 253, 0.10)',
      chartAxis: '#a098b8',
      chartTooltipBg: '#120f1c',
      chartTooltipBorder: 'rgba(167, 139, 250, 0.32)',
      chartTooltipText: '#fafafa',
      shadowSm: '0 2px 10px rgba(0, 0, 0, 0.78)',
      cardShadow: '0 6px 20px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(196, 181, 253, 0.06)',
      cardShadowElevated: '0 16px 40px rgba(0, 0, 0, 0.94), inset 0 1px 0 rgba(196, 181, 253, 0.09)',
      shadowGlow: '0 0 32px -8px rgba(139, 92, 246, 0.42)',
      gradientHero: 'linear-gradient(150deg, #19132a 0%, #0d0a16 54%, #000000 100%)',
      gradientSurface: 'linear-gradient(180deg, rgba(24, 19, 38, 0.84) 0%, rgba(9, 8, 13, 0.96) 100%)',
      gradientCta: 'linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%)',
      meshGradient: 'radial-gradient(at 80% 8%, rgba(139, 92, 246, 0.18) 0px, transparent 50%), radial-gradient(at 15% 88%, rgba(109, 40, 217, 0.12) 0px, transparent 48%)',
      ambientGlow: 'rgba(139, 92, 246, 0.24)',
      metallicHighlight: 'linear-gradient(125deg, rgba(196, 181, 253, 0.10) 0%, transparent 45%)',
      decorativeOrb1: 'rgba(139, 92, 246, 0.26)',
      decorativeOrb2: 'rgba(192, 132, 252, 0.14)',
      scrollbarTrack: '#050408',
      scrollbarThumb: '#3b2e5c',
      scrollbarThumbHover: '#7c3aed',
    },
  },

  /* 3. Royal Sapphire — Deep navy & luminous royal blue */
  royal_sapphire: {
    id: 'royal_sapphire',
    name: 'Royal Sapphire',
    shortName: 'Sapphire',
    tagline: 'Deep navy & luminous royal blue',
    description: 'Executive private-banking navy surfaces illuminated with cobalt and sapphire light.',
    mode: 'dark',
    colorScheme: 'dark',
    metaThemeColor: '#050b1c',
    swatches: ['#050b1c', '#12224c', '#2563eb', '#60a5fa'],
    tokens: {
      bgBase: '#050b1c',
      bgSurface: '#0b1530',
      bgElevated: '#12224c',
      bgGlass: 'rgba(14, 26, 58, 0.72)',
      bgGlassStrong: 'rgba(16, 31, 68, 0.88)',
      bgCard: '#0d1838',
      bgCardSecondary: '#112046',
      bgModal: '#0d193a',
      bgOverlay: 'rgba(2, 6, 18, 0.74)',
      bgSidebar: '#070f26',
      bgHeader: 'rgba(5, 11, 28, 0.86)',
      bgNav: 'rgba(8, 16, 38, 0.92)',
      bgInput: '#091229',
      bgSubtle: 'rgba(24, 43, 92, 0.58)',
      bgPill: 'rgba(37, 68, 148, 0.44)',
      bgHover: 'rgba(37, 74, 162, 0.36)',
      textPrimary: '#f2f6ff',
      textSecondary: '#b9ccf0',
      textMuted: '#8ea8dc',
      textDim: '#6782b8',
      textInverse: '#050b1c',
      borderSubtle: 'rgba(147, 197, 253, 0.12)',
      borderDefault: 'rgba(147, 197, 253, 0.20)',
      borderStrong: 'rgba(147, 197, 253, 0.34)',
      borderCard: 'rgba(147, 197, 253, 0.16)',
      borderGlass: 'rgba(96, 165, 250, 0.24)',
      borderHighlight: 'rgba(96, 165, 250, 0.44)',
      borderFocus: '#60a5fa',
      divider: 'rgba(147, 197, 253, 0.11)',
      accentPrimary: '#2563eb',
      accentPrimaryHover: '#60a5fa',
      accentPrimarySoft: 'rgba(59, 130, 246, 0.18)',
      accentContrastText: '#ffffff',
      gradientAccent: 'linear-gradient(135deg, #60a5fa 0%, #2563eb 100%)',
      positive: '#34d399',
      positiveSoft: 'rgba(16, 185, 129, 0.14)',
      positiveBorder: 'rgba(52, 211, 153, 0.28)',
      negative: '#fb7185',
      negativeSoft: 'rgba(244, 63, 94, 0.14)',
      negativeBorder: 'rgba(251, 113, 133, 0.28)',
      warning: '#fbbf24',
      warningSoft: 'rgba(245, 158, 11, 0.14)',
      warningBorder: 'rgba(251, 191, 36, 0.28)',
      info: '#60a5fa',
      infoSoft: 'rgba(59, 130, 246, 0.16)',
      infoBorder: 'rgba(96, 165, 250, 0.30)',
      focusRing: '#60a5fa',
      chart1: '#60a5fa',
      chart2: '#34d399',
      chart3: '#93c5fd',
      chart4: '#fb7185',
      chart5: '#a78bfa',
      chart6: '#fbbf24',
      chartGrid: 'rgba(147, 197, 253, 0.13)',
      chartAxis: '#8ea8dc',
      chartTooltipBg: '#0d193a',
      chartTooltipBorder: 'rgba(96, 165, 250, 0.32)',
      chartTooltipText: '#f2f6ff',
      shadowSm: '0 2px 10px -2px rgba(2, 6, 23, 0.52)',
      cardShadow: '0 8px 26px -8px rgba(2, 6, 23, 0.56), inset 0 1px 0 rgba(147, 197, 253, 0.08)',
      cardShadowElevated: '0 20px 46px -14px rgba(2, 6, 23, 0.72), inset 0 1px 0 rgba(147, 197, 253, 0.10)',
      shadowGlow: '0 0 32px -8px rgba(59, 130, 246, 0.38)',
      gradientHero: 'linear-gradient(145deg, #1b3472 0%, #101f48 52%, #070f26 100%)',
      gradientSurface: 'linear-gradient(180deg, rgba(22, 42, 92, 0.72) 0%, rgba(12, 23, 54, 0.94) 100%)',
      gradientCta: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
      meshGradient: 'radial-gradient(at 12% 14%, rgba(59, 130, 246, 0.20) 0px, transparent 52%), radial-gradient(at 88% 78%, rgba(29, 78, 216, 0.16) 0px, transparent 50%)',
      ambientGlow: 'rgba(59, 130, 246, 0.22)',
      metallicHighlight: 'linear-gradient(125deg, rgba(191, 219, 254, 0.12) 0%, transparent 48%)',
      decorativeOrb1: 'rgba(59, 130, 246, 0.28)',
      decorativeOrb2: 'rgba(99, 102, 241, 0.18)',
      scrollbarTrack: '#070f26',
      scrollbarThumb: '#284587',
      scrollbarThumbHover: '#60a5fa',
    },
  },

  /* 4. Emerald Wealth — Forest green & jade */
  emerald_wealth: {
    id: 'emerald_wealth',
    name: 'Emerald Wealth',
    shortName: 'Emerald',
    tagline: 'Forest green & luminous jade',
    description: 'Calm botanical forest-green surfaces paired with jade highlights and crisp mint signals.',
    mode: 'dark',
    colorScheme: 'dark',
    metaThemeColor: '#04100c',
    swatches: ['#04100c', '#102e23', '#059669', '#34d399'],
    tokens: {
      bgBase: '#04100c',
      bgSurface: '#0a1c16',
      bgElevated: '#102e23',
      bgGlass: 'rgba(12, 33, 25, 0.74)',
      bgGlassStrong: 'rgba(15, 42, 32, 0.88)',
      bgCard: '#0c2019',
      bgCardSecondary: '#102a21',
      bgModal: '#0b211a',
      bgOverlay: 'rgba(2, 10, 7, 0.74)',
      bgSidebar: '#061510',
      bgHeader: 'rgba(4, 16, 12, 0.88)',
      bgNav: 'rgba(7, 21, 16, 0.92)',
      bgInput: '#071711',
      bgSubtle: 'rgba(18, 49, 38, 0.64)',
      bgPill: 'rgba(6, 78, 59, 0.48)',
      bgHover: 'rgba(6, 95, 70, 0.36)',
      textPrimary: '#f0fdf8',
      textSecondary: '#b7dccf',
      textMuted: '#8ebba9',
      textDim: '#608f7e',
      textInverse: '#04100c',
      borderSubtle: 'rgba(110, 231, 183, 0.11)',
      borderDefault: 'rgba(110, 231, 183, 0.18)',
      borderStrong: 'rgba(110, 231, 183, 0.32)',
      borderCard: 'rgba(110, 231, 183, 0.15)',
      borderGlass: 'rgba(52, 211, 153, 0.22)',
      borderHighlight: 'rgba(52, 211, 153, 0.40)',
      borderFocus: '#34d399',
      divider: 'rgba(110, 231, 183, 0.11)',
      accentPrimary: '#047857',
      accentPrimaryHover: '#34d399',
      accentPrimarySoft: 'rgba(16, 185, 129, 0.16)',
      accentContrastText: '#ffffff',
      gradientAccent: 'linear-gradient(135deg, #34d399 0%, #059669 100%)',
      positive: '#2dd4bf',
      positiveSoft: 'rgba(45, 212, 191, 0.14)',
      positiveBorder: 'rgba(45, 212, 191, 0.28)',
      negative: '#fb7185',
      negativeSoft: 'rgba(244, 63, 94, 0.14)',
      negativeBorder: 'rgba(251, 113, 133, 0.30)',
      warning: '#fbbf24',
      warningSoft: 'rgba(245, 158, 11, 0.14)',
      warningBorder: 'rgba(251, 191, 36, 0.30)',
      info: '#38bdf8',
      infoSoft: 'rgba(14, 165, 233, 0.14)',
      infoBorder: 'rgba(56, 189, 248, 0.28)',
      focusRing: '#34d399',
      chart1: '#34d399',
      chart2: '#2dd4bf',
      chart3: '#fbbf24',
      chart4: '#fb7185',
      chart5: '#38bdf8',
      chart6: '#94a3b8',
      chartGrid: 'rgba(110, 231, 183, 0.12)',
      chartAxis: '#8ebba9',
      chartTooltipBg: '#0b211a',
      chartTooltipBorder: 'rgba(52, 211, 153, 0.30)',
      chartTooltipText: '#f0fdf8',
      shadowSm: '0 2px 10px -2px rgba(0, 0, 0, 0.48)',
      cardShadow: '0 8px 24px -8px rgba(0, 0, 0, 0.54), inset 0 1px 0 rgba(167, 243, 208, 0.06)',
      cardShadowElevated: '0 20px 44px -14px rgba(0, 0, 0, 0.68), inset 0 1px 0 rgba(167, 243, 208, 0.08)',
      shadowGlow: '0 0 30px -8px rgba(16, 185, 129, 0.34)',
      gradientHero: 'linear-gradient(148deg, #163b2e 0%, #0d261d 52%, #061510 100%)',
      gradientSurface: 'linear-gradient(180deg, rgba(18, 46, 36, 0.72) 0%, rgba(10, 28, 22, 0.94) 100%)',
      gradientCta: 'linear-gradient(135deg, #059669 0%, #0f766e 100%)',
      meshGradient: 'radial-gradient(at 18% 12%, rgba(16, 185, 129, 0.17) 0px, transparent 52%), radial-gradient(at 86% 85%, rgba(20, 184, 166, 0.13) 0px, transparent 50%)',
      ambientGlow: 'rgba(16, 185, 129, 0.20)',
      metallicHighlight: 'linear-gradient(125deg, rgba(167, 243, 208, 0.10) 0%, transparent 46%)',
      decorativeOrb1: 'rgba(16, 185, 129, 0.25)',
      decorativeOrb2: 'rgba(45, 212, 191, 0.15)',
      scrollbarTrack: '#061510',
      scrollbarThumb: '#1e4d3d',
      scrollbarThumbHover: '#34d399',
    },
  },

  /* 5. Luxury Gold — Obsidian & champagne gold */
  luxury_gold: {
    id: 'luxury_gold',
    name: 'Luxury Gold',
    shortName: 'Gold',
    tagline: 'Obsidian & champagne gold',
    description: 'Deep obsidian charcoal enriched with subtle brushed champagne gold highlights.',
    mode: 'dark',
    colorScheme: 'dark',
    metaThemeColor: '#0c0a08',
    swatches: ['#0c0a08', '#251f16', '#b45309', '#e5b869'],
    tokens: {
      bgBase: '#0c0a08',
      bgSurface: '#16130f',
      bgElevated: '#231d16',
      bgGlass: 'rgba(26, 22, 16, 0.76)',
      bgGlassStrong: 'rgba(32, 27, 20, 0.90)',
      bgCard: '#181511',
      bgCardSecondary: '#1f1a14',
      bgModal: '#17130f',
      bgOverlay: 'rgba(6, 5, 3, 0.76)',
      bgSidebar: '#100d0a',
      bgHeader: 'rgba(12, 10, 8, 0.88)',
      bgNav: 'rgba(16, 13, 10, 0.92)',
      bgInput: '#110f0b',
      bgSubtle: 'rgba(42, 35, 25, 0.68)',
      bgPill: 'rgba(74, 59, 36, 0.56)',
      bgHover: 'rgba(84, 67, 40, 0.42)',
      textPrimary: '#fbf7f0',
      textSecondary: '#d6c8b0',
      textMuted: '#af9f86',
      textDim: '#7f725f',
      textInverse: '#0c0a08',
      borderSubtle: 'rgba(229, 184, 105, 0.12)',
      borderDefault: 'rgba(229, 184, 105, 0.22)',
      borderStrong: 'rgba(229, 184, 105, 0.36)',
      borderCard: 'rgba(229, 184, 105, 0.16)',
      borderGlass: 'rgba(229, 184, 105, 0.24)',
      borderHighlight: 'rgba(229, 184, 105, 0.48)',
      borderFocus: '#e5b869',
      divider: 'rgba(229, 184, 105, 0.12)',
      accentPrimary: '#b45309',
      accentPrimaryHover: '#e5b869',
      accentPrimarySoft: 'rgba(229, 184, 105, 0.15)',
      accentContrastText: '#ffffff',
      gradientAccent: 'linear-gradient(135deg, #f0d08a 0%, #b45309 100%)',
      positive: '#34d399',
      positiveSoft: 'rgba(16, 185, 129, 0.13)',
      positiveBorder: 'rgba(52, 211, 153, 0.28)',
      negative: '#fb7185',
      negativeSoft: 'rgba(244, 63, 94, 0.13)',
      negativeBorder: 'rgba(251, 113, 133, 0.28)',
      warning: '#fbbf24',
      warningSoft: 'rgba(245, 158, 11, 0.14)',
      warningBorder: 'rgba(251, 191, 36, 0.30)',
      info: '#38bdf8',
      infoSoft: 'rgba(56, 189, 248, 0.13)',
      infoBorder: 'rgba(56, 189, 248, 0.28)',
      focusRing: '#e5b869',
      chart1: '#e5b869',
      chart2: '#34d399',
      chart3: '#b99c6b',
      chart4: '#fb7185',
      chart5: '#38bdf8',
      chart6: '#c084fc',
      chartGrid: 'rgba(229, 184, 105, 0.12)',
      chartAxis: '#af9f86',
      chartTooltipBg: '#1c1712',
      chartTooltipBorder: 'rgba(229, 184, 105, 0.34)',
      chartTooltipText: '#fbf7f0',
      shadowSm: '0 2px 10px -2px rgba(0, 0, 0, 0.52)',
      cardShadow: '0 8px 26px -8px rgba(0, 0, 0, 0.58), inset 0 1px 0 rgba(240, 208, 138, 0.08)',
      cardShadowElevated: '0 20px 48px -14px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(240, 208, 138, 0.12)',
      shadowGlow: '0 0 30px -8px rgba(229, 184, 105, 0.30)',
      gradientHero: 'linear-gradient(148deg, #2b2318 0%, #1b1610 54%, #100d0a 100%)',
      gradientSurface: 'linear-gradient(180deg, rgba(38, 31, 22, 0.72) 0%, rgba(22, 18, 13, 0.94) 100%)',
      gradientCta: 'linear-gradient(135deg, #c27816 0%, #92400e 100%)',
      meshGradient: 'radial-gradient(at 84% 12%, rgba(229, 184, 105, 0.15) 0px, transparent 50%), radial-gradient(at 14% 88%, rgba(180, 83, 9, 0.12) 0px, transparent 50%)',
      ambientGlow: 'rgba(229, 184, 105, 0.18)',
      metallicHighlight: 'linear-gradient(125deg, rgba(245, 222, 170, 0.14) 0%, rgba(229, 184, 105, 0.03) 36%, transparent 62%)',
      decorativeOrb1: 'rgba(229, 184, 105, 0.22)',
      decorativeOrb2: 'rgba(180, 83, 9, 0.16)',
      scrollbarTrack: '#100d0a',
      scrollbarThumb: '#4a3d2b',
      scrollbarThumbHover: '#e5b869',
    },
  },

  /* 6. Graphite Silver — Industrial graphite & platinum */
  graphite_silver: {
    id: 'graphite_silver',
    name: 'Graphite Silver',
    shortName: 'Graphite',
    tagline: 'Industrial graphite & platinum',
    description: 'Architectural monochrome graphite with cool brushed platinum controls and calm contrast.',
    mode: 'dark',
    colorScheme: 'dark',
    metaThemeColor: '#101114',
    swatches: ['#101114', '#24272f', '#cbd5e1', '#f1f5f9'],
    tokens: {
      bgBase: '#101114',
      bgSurface: '#181a1f',
      bgElevated: '#24272f',
      bgGlass: 'rgba(26, 29, 35, 0.74)',
      bgGlassStrong: 'rgba(32, 35, 42, 0.88)',
      bgCard: '#191b20',
      bgCardSecondary: '#202229',
      bgModal: '#191b21',
      bgOverlay: 'rgba(6, 7, 10, 0.74)',
      bgSidebar: '#131519',
      bgHeader: 'rgba(16, 17, 20, 0.88)',
      bgNav: 'rgba(19, 21, 25, 0.92)',
      bgInput: '#14161a',
      bgSubtle: 'rgba(46, 50, 58, 0.62)',
      bgPill: 'rgba(68, 73, 84, 0.58)',
      bgHover: 'rgba(78, 84, 96, 0.44)',
      textPrimary: '#f5f6f8',
      textSecondary: '#c7cbd3',
      textMuted: '#9aa1ad',
      textDim: '#717885',
      textInverse: '#101114',
      borderSubtle: 'rgba(226, 232, 240, 0.10)',
      borderDefault: 'rgba(226, 232, 240, 0.17)',
      borderStrong: 'rgba(226, 232, 240, 0.30)',
      borderCard: 'rgba(226, 232, 240, 0.14)',
      borderGlass: 'rgba(226, 232, 240, 0.22)',
      borderHighlight: 'rgba(226, 232, 240, 0.42)',
      borderFocus: '#e2e8f0',
      divider: 'rgba(226, 232, 240, 0.10)',
      accentPrimary: '#cbd5e1',
      accentPrimaryHover: '#f1f5f9',
      accentPrimarySoft: 'rgba(203, 213, 225, 0.14)',
      accentContrastText: '#0f172a',
      gradientAccent: 'linear-gradient(135deg, #f1f5f9 0%, #94a3b8 100%)',
      positive: '#34d399',
      positiveSoft: 'rgba(16, 185, 129, 0.13)',
      positiveBorder: 'rgba(52, 211, 153, 0.28)',
      negative: '#fb7185',
      negativeSoft: 'rgba(244, 63, 94, 0.13)',
      negativeBorder: 'rgba(251, 113, 133, 0.28)',
      warning: '#fbbf24',
      warningSoft: 'rgba(245, 158, 11, 0.13)',
      warningBorder: 'rgba(251, 191, 36, 0.28)',
      info: '#93c5fd',
      infoSoft: 'rgba(147, 197, 253, 0.14)',
      infoBorder: 'rgba(147, 197, 253, 0.28)',
      focusRing: '#e2e8f0',
      chart1: '#e2e8f0',
      chart2: '#34d399',
      chart3: '#94a3b8',
      chart4: '#fb7185',
      chart5: '#93c5fd',
      chart6: '#fbbf24',
      chartGrid: 'rgba(226, 232, 240, 0.11)',
      chartAxis: '#9aa1ad',
      chartTooltipBg: '#21242b',
      chartTooltipBorder: 'rgba(226, 232, 240, 0.26)',
      chartTooltipText: '#f5f6f8',
      shadowSm: '0 2px 8px -2px rgba(0, 0, 0, 0.44)',
      cardShadow: '0 8px 24px -8px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
      cardShadowElevated: '0 20px 44px -14px rgba(0, 0, 0, 0.64), inset 0 1px 0 rgba(255, 255, 255, 0.12)',
      shadowGlow: '0 0 26px -8px rgba(226, 232, 240, 0.24)',
      gradientHero: 'linear-gradient(148deg, #2a2e37 0%, #1b1e24 54%, #121418 100%)',
      gradientSurface: 'linear-gradient(180deg, rgba(38, 41, 49, 0.72) 0%, rgba(24, 26, 31, 0.94) 100%)',
      gradientCta: 'linear-gradient(135deg, #f1f5f9 0%, #cbd5e1 100%)',
      meshGradient: 'radial-gradient(at 20% 10%, rgba(226, 232, 240, 0.10) 0px, transparent 50%), radial-gradient(at 85% 82%, rgba(148, 163, 184, 0.08) 0px, transparent 50%)',
      ambientGlow: 'rgba(226, 232, 240, 0.12)',
      metallicHighlight: 'linear-gradient(125deg, rgba(255, 255, 255, 0.14) 0%, rgba(255, 255, 255, 0.03) 40%, transparent 65%)',
      decorativeOrb1: 'rgba(226, 232, 240, 0.14)',
      decorativeOrb2: 'rgba(148, 163, 184, 0.10)',
      scrollbarTrack: '#131519',
      scrollbarThumb: '#4b505a',
      scrollbarThumbHover: '#cbd5e1',
    },
  },

  /* 7. Aurora Violet — Deep purple & aurora gradients */
  aurora_violet: {
    id: 'aurora_violet',
    name: 'Aurora Violet',
    shortName: 'Aurora',
    tagline: 'Deep purple & aurora gradients',
    description: 'Twilight plum-indigo surfaces washed in soft violet, magenta, and cyan aurora tones.',
    mode: 'dark',
    colorScheme: 'dark',
    metaThemeColor: '#0c0718',
    swatches: ['#0c0718', '#231642', '#7c3aed', '#c084fc'],
    tokens: {
      bgBase: '#0c0718',
      bgSurface: '#140d27',
      bgElevated: '#231642',
      bgGlass: 'rgba(24, 15, 48, 0.74)',
      bgGlassStrong: 'rgba(30, 19, 58, 0.88)',
      bgCard: '#170f2e',
      bgCardSecondary: '#1e1439',
      bgModal: '#160e2c',
      bgOverlay: 'rgba(6, 3, 15, 0.74)',
      bgSidebar: '#0f0920',
      bgHeader: 'rgba(12, 7, 24, 0.86)',
      bgNav: 'rgba(15, 9, 31, 0.92)',
      bgInput: '#100a21',
      bgSubtle: 'rgba(42, 27, 78, 0.62)',
      bgPill: 'rgba(82, 34, 158, 0.44)',
      bgHover: 'rgba(98, 40, 188, 0.34)',
      textPrimary: '#f7f3ff',
      textSecondary: '#d1c5eb',
      textMuted: '#a899cc',
      textDim: '#7c6ca1',
      textInverse: '#0c0718',
      borderSubtle: 'rgba(216, 180, 254, 0.12)',
      borderDefault: 'rgba(216, 180, 254, 0.20)',
      borderStrong: 'rgba(216, 180, 254, 0.34)',
      borderCard: 'rgba(216, 180, 254, 0.16)',
      borderGlass: 'rgba(192, 132, 252, 0.26)',
      borderHighlight: 'rgba(192, 132, 252, 0.46)',
      borderFocus: '#c084fc',
      divider: 'rgba(216, 180, 254, 0.11)',
      accentPrimary: '#7c3aed',
      accentPrimaryHover: '#c084fc',
      accentPrimarySoft: 'rgba(168, 85, 247, 0.18)',
      accentContrastText: '#ffffff',
      gradientAccent: 'linear-gradient(135deg, #c084fc 0%, #7c3aed 55%, #38bdf8 100%)',
      positive: '#34d399',
      positiveSoft: 'rgba(16, 185, 129, 0.13)',
      positiveBorder: 'rgba(52, 211, 153, 0.28)',
      negative: '#fb7185',
      negativeSoft: 'rgba(244, 63, 94, 0.13)',
      negativeBorder: 'rgba(251, 113, 133, 0.28)',
      warning: '#fbbf24',
      warningSoft: 'rgba(245, 158, 11, 0.13)',
      warningBorder: 'rgba(251, 191, 36, 0.28)',
      info: '#38bdf8',
      infoSoft: 'rgba(56, 189, 248, 0.14)',
      infoBorder: 'rgba(56, 189, 248, 0.28)',
      focusRing: '#c084fc',
      chart1: '#c084fc',
      chart2: '#38bdf8',
      chart3: '#f472b6',
      chart4: '#fb7185',
      chart5: '#34d399',
      chart6: '#fbbf24',
      chartGrid: 'rgba(216, 180, 254, 0.13)',
      chartAxis: '#a899cc',
      chartTooltipBg: '#1c1238',
      chartTooltipBorder: 'rgba(192, 132, 252, 0.34)',
      chartTooltipText: '#f7f3ff',
      shadowSm: '0 2px 10px -2px rgba(8, 3, 18, 0.54)',
      cardShadow: '0 8px 26px -8px rgba(8, 3, 18, 0.58), inset 0 1px 0 rgba(216, 180, 254, 0.08)',
      cardShadowElevated: '0 20px 48px -14px rgba(8, 3, 18, 0.72), inset 0 1px 0 rgba(216, 180, 254, 0.11)',
      shadowGlow: '0 0 34px -8px rgba(168, 85, 247, 0.40)',
      gradientHero: 'linear-gradient(145deg, #2d1b57 0%, #1a1036 52%, #0f0920 100%)',
      gradientSurface: 'linear-gradient(180deg, rgba(35, 22, 66, 0.72) 0%, rgba(20, 13, 39, 0.94) 100%)',
      gradientCta: 'linear-gradient(135deg, #9333ea 0%, #6d28d9 100%)',
      meshGradient: 'radial-gradient(at 15% 15%, rgba(168, 85, 247, 0.22) 0px, transparent 50%), radial-gradient(at 85% 20%, rgba(56, 189, 248, 0.14) 0px, transparent 48%), radial-gradient(at 55% 90%, rgba(244, 114, 182, 0.12) 0px, transparent 50%)',
      ambientGlow: 'rgba(168, 85, 247, 0.24)',
      metallicHighlight: 'linear-gradient(125deg, rgba(233, 213, 255, 0.12) 0%, rgba(56, 189, 248, 0.04) 40%, transparent 65%)',
      decorativeOrb1: 'rgba(168, 85, 247, 0.28)',
      decorativeOrb2: 'rgba(56, 189, 248, 0.18)',
      scrollbarTrack: '#0f0920',
      scrollbarThumb: '#412d6b',
      scrollbarThumbHover: '#c084fc',
    },
  },

  /* 8. Pearl Light — Porcelain white & soft indigo */
  pearl_light: {
    id: 'pearl_light',
    name: 'Pearl Light',
    shortName: 'Pearl',
    tagline: 'Porcelain white & soft indigo',
    description: 'Airy porcelain canvas with crisp slate ink, refined soft indigo accents, and gentle shadows.',
    mode: 'light',
    colorScheme: 'light',
    metaThemeColor: '#f4f5fa',
    swatches: ['#f4f5fa', '#ffffff', '#4f46e5', '#047857'],
    tokens: {
      bgBase: '#f4f5fa',
      bgSurface: '#fafbfe',
      bgElevated: '#ffffff',
      bgGlass: 'rgba(255, 255, 255, 0.78)',
      bgGlassStrong: 'rgba(255, 255, 255, 0.92)',
      bgCard: '#ffffff',
      bgCardSecondary: '#f7f8fc',
      bgModal: '#ffffff',
      bgOverlay: 'rgba(15, 23, 42, 0.36)',
      bgSidebar: '#fafbfe',
      bgHeader: 'rgba(248, 249, 253, 0.88)',
      bgNav: 'rgba(255, 255, 255, 0.92)',
      bgInput: '#f8f9fc',
      bgSubtle: '#eff1f8',
      bgPill: '#e6eaf5',
      bgHover: '#ebeef7',
      textPrimary: '#111827',
      textSecondary: '#374151',
      textMuted: '#4b5563',
      textDim: '#6b7280',
      textInverse: '#ffffff',
      borderSubtle: '#e8ebf4',
      borderDefault: '#d5dbe9',
      borderStrong: '#b6bfd4',
      borderCard: '#e2e6f1',
      borderGlass: 'rgba(255, 255, 255, 0.72)',
      borderHighlight: 'rgba(79, 70, 229, 0.34)',
      borderFocus: '#4f46e5',
      divider: '#e8ebf4',
      accentPrimary: '#4f46e5',
      accentPrimaryHover: '#4338ca',
      accentPrimarySoft: '#eef2ff',
      accentContrastText: '#ffffff',
      gradientAccent: 'linear-gradient(135deg, #6366f1 0%, #4338ca 100%)',
      positive: '#047857',
      positiveSoft: '#ecfdf5',
      positiveBorder: '#a7f3d0',
      negative: '#be123c',
      negativeSoft: '#fff1f2',
      negativeBorder: '#fecdd3',
      warning: '#b45309',
      warningSoft: '#fffbeb',
      warningBorder: '#fde68a',
      info: '#4338ca',
      infoSoft: '#eef2ff',
      infoBorder: '#c7d2fe',
      focusRing: '#4f46e5',
      chart1: '#4f46e5',
      chart2: '#059669',
      chart3: '#d97706',
      chart4: '#e11d48',
      chart5: '#0284c7',
      chart6: '#64748b',
      chartGrid: 'rgba(17, 24, 39, 0.07)',
      chartAxis: '#4b5563',
      chartTooltipBg: '#ffffff',
      chartTooltipBorder: '#d5dbe9',
      chartTooltipText: '#111827',
      shadowSm: '0 1px 4px rgba(17, 24, 39, 0.05)',
      cardShadow: '0 4px 18px -4px rgba(17, 24, 39, 0.07), 0 1px 3px rgba(17, 24, 39, 0.04)',
      cardShadowElevated: '0 16px 36px -12px rgba(79, 70, 229, 0.14), 0 4px 12px rgba(17, 24, 39, 0.05)',
      shadowGlow: '0 0 28px -10px rgba(79, 70, 229, 0.28)',
      gradientHero: 'linear-gradient(150deg, #ffffff 0%, #f5f6fd 56%, #eceffd 100%)',
      gradientSurface: 'linear-gradient(180deg, #ffffff 0%, #f7f8fd 100%)',
      gradientCta: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
      meshGradient: 'radial-gradient(at 14% 12%, rgba(99, 102, 241, 0.10) 0px, transparent 52%), radial-gradient(at 88% 82%, rgba(16, 185, 129, 0.07) 0px, transparent 50%), radial-gradient(at 72% 14%, rgba(14, 165, 233, 0.06) 0px, transparent 48%)',
      ambientGlow: 'rgba(79, 70, 229, 0.12)',
      metallicHighlight: 'linear-gradient(125deg, rgba(255, 255, 255, 0.85) 0%, rgba(255, 255, 255, 0.15) 42%, transparent 70%)',
      decorativeOrb1: 'rgba(99, 102, 241, 0.14)',
      decorativeOrb2: 'rgba(14, 165, 233, 0.10)',
      scrollbarTrack: '#eceff6',
      scrollbarThumb: '#c6cde0',
      scrollbarThumbHover: '#8b96b4',
    },
  },

  /* 9. High-Contrast Light — Clean white & deep blue */
  high_contrast_light: {
    id: 'high_contrast_light',
    name: 'High-Contrast Light',
    shortName: 'HC Light',
    tagline: 'Clean white & deep blue',
    description: 'Maximum daylight clarity with crisp white surfaces, authoritative deep blue, and defined borders.',
    mode: 'light',
    colorScheme: 'light',
    metaThemeColor: '#f1f5f9',
    swatches: ['#f1f5f9', '#ffffff', '#075985', '#065f46'],
    tokens: {
      bgBase: '#f1f5f9',
      bgSurface: '#ffffff',
      bgElevated: '#ffffff',
      bgGlass: 'rgba(255, 255, 255, 0.90)',
      bgGlassStrong: 'rgba(255, 255, 255, 0.97)',
      bgCard: '#ffffff',
      bgCardSecondary: '#f8fafc',
      bgModal: '#ffffff',
      bgOverlay: 'rgba(2, 6, 23, 0.46)',
      bgSidebar: '#ffffff',
      bgHeader: 'rgba(255, 255, 255, 0.96)',
      bgNav: 'rgba(255, 255, 255, 0.98)',
      bgInput: '#ffffff',
      bgSubtle: '#e8eef5',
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
      borderGlass: '#cbd5e1',
      borderHighlight: '#075985',
      borderFocus: '#075985',
      divider: '#cbd5e1',
      accentPrimary: '#075985',
      accentPrimaryHover: '#0c4a6e',
      accentPrimarySoft: '#e0f2fe',
      accentContrastText: '#ffffff',
      gradientAccent: 'linear-gradient(135deg, #0369a1 0%, #0c4a6e 100%)',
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
      focusRing: '#075985',
      chart1: '#075985',
      chart2: '#065f46',
      chart3: '#92400e',
      chart4: '#9f1239',
      chart5: '#5b21b6',
      chart6: '#334155',
      chartGrid: 'rgba(2, 6, 23, 0.14)',
      chartAxis: '#334155',
      chartTooltipBg: '#ffffff',
      chartTooltipBorder: '#475569',
      chartTooltipText: '#020617',
      shadowSm: '0 1px 3px rgba(2, 6, 23, 0.08)',
      cardShadow: '0 2px 10px rgba(2, 6, 23, 0.08)',
      cardShadowElevated: '0 12px 28px -6px rgba(2, 6, 23, 0.18)',
      shadowGlow: '0 0 20px -8px rgba(7, 89, 133, 0.28)',
      gradientHero: 'linear-gradient(155deg, #ffffff 0%, #eef4f9 100%)',
      gradientSurface: 'linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%)',
      gradientCta: 'linear-gradient(135deg, #0369a1 0%, #075985 100%)',
      meshGradient: 'radial-gradient(at 15% 10%, rgba(3, 105, 161, 0.06) 0px, transparent 50%), radial-gradient(at 88% 85%, rgba(6, 95, 70, 0.04) 0px, transparent 48%)',
      ambientGlow: 'rgba(7, 89, 133, 0.08)',
      metallicHighlight: 'linear-gradient(125deg, rgba(255, 255, 255, 0.9) 0%, transparent 60%)',
      decorativeOrb1: 'rgba(3, 105, 161, 0.09)',
      decorativeOrb2: 'rgba(6, 95, 70, 0.06)',
      scrollbarTrack: '#e2e8f0',
      scrollbarThumb: '#64748b',
      scrollbarThumbHover: '#334155',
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
const VALID_EFFECT_INTENSITIES = new Set<string>(['minimal', 'balanced', 'premium', 'cinematic']);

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
  normalTextOnModal: number;
  normalTextOnInput: number;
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
  const normalTextOnModal = getContrastRatio(t.textPrimary, t.bgModal);
  const normalTextOnInput = getContrastRatio(t.textPrimary, t.bgInput);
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
    normalTextOnModal,
    normalTextOnInput,
    accentButtonText,
    positiveOnCard,
    negativeOnCard,
    warningOnCard,
    axisOnBase,
    passesCoreAA:
      normalTextOnCard >= 4.5 &&
      secondaryTextOnCard >= 4.5 &&
      mutedTextOnCard >= 4.5 &&
      normalTextOnModal >= 4.5 &&
      normalTextOnInput >= 4.5 &&
      accentButtonText >= 4.5 &&
      positiveOnCard >= 4.5 &&
      negativeOnCard >= 4.5 &&
      warningOnCard >= 4.5 &&
      axisOnBase >= 3.0,
  };
}

/**
 * Safely maps legacy or unknown stored theme identifiers onto canonical ThemeId.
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

  const effectIntensity: EffectIntensityId =
    hasOwn('effectIntensity') &&
    typeof obj.effectIntensity === 'string' &&
    VALID_EFFECT_INTENSITIES.has(obj.effectIntensity)
      ? (obj.effectIntensity as EffectIntensityId)
      : DEFAULT_APPEARANCE_PREFERENCES.effectIntensity;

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
    effectIntensity,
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
  gradientAccent: string;
  focusRing: string;
  shadowGlow: string;
} {
  if (prefs.accentPreset === 'theme_default') {
    return {
      primary: theme.tokens.accentPrimary,
      hover: theme.tokens.accentPrimaryHover,
      soft: theme.tokens.accentPrimarySoft,
      contrastText: theme.tokens.accentContrastText,
      gradientCta: theme.tokens.gradientCta,
      gradientAccent: theme.tokens.gradientAccent,
      focusRing: theme.tokens.focusRing,
      shadowGlow: theme.tokens.shadowGlow,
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

  const hover = adjustBrightness(baseHex, theme.mode === 'light' ? -22 : 26);
  const darker = adjustBrightness(baseHex, theme.mode === 'light' ? -18 : -24);
  const lighter = adjustBrightness(baseHex, theme.mode === 'light' ? 28 : 34);
  const contrastText = pickAccessibleTextColor(baseHex);
  const soft = hexToRgba(baseHex, theme.mode === 'light' ? 0.12 : 0.16);

  return {
    primary: baseHex,
    hover,
    soft,
    contrastText,
    gradientCta: `linear-gradient(135deg, ${baseHex} 0%, ${darker} 100%)`,
    gradientAccent: `linear-gradient(135deg, ${lighter} 0%, ${baseHex} 100%)`,
    focusRing: getContrastRatio(baseHex, theme.tokens.bgBase) >= 3.0 ? baseHex : theme.tokens.focusRing,
    shadowGlow: `0 0 28px -8px ${hexToRgba(baseHex, theme.mode === 'light' ? 0.28 : 0.36)}`,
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
    sharp: ['0.625rem', '0.875rem', '0.5rem'],
    rounded: ['1rem', '1.5rem', '0.75rem'],
    soft: ['1.375rem', '1.875rem', '1rem'],
  };
  const [radiusCard, radiusCardLg, radiusControl] = radiusMap[prefs.cardRadius] || radiusMap.rounded;

  const isSemanticChart = prefs.chartPaletteMode === 'semantic';

  return {
    '--font-heading': font.headingStack,
    '--font-sans': font.bodyStack,
    '--color-bg-base': t.bgBase,
    '--color-bg-surface': t.bgSurface,
    '--color-bg-elevated': t.bgElevated,
    '--color-bg-glass': t.bgGlass,
    '--color-bg-glass-strong': t.bgGlassStrong,
    '--color-bg-card': t.bgCard,
    '--color-bg-card-secondary': t.bgCardSecondary,
    '--color-bg-modal': t.bgModal,
    '--color-bg-overlay': t.bgOverlay,
    '--color-bg-sidebar': t.bgSidebar,
    '--color-bg-header': t.bgHeader,
    '--color-bg-nav': t.bgNav,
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
    '--color-border-glass': t.borderGlass,
    '--color-border-highlight': t.borderHighlight,
    '--color-border-focus': accent.focusRing,
    '--color-divider': t.divider,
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
    '--shadow-sm': t.shadowSm,
    '--card-shadow': t.cardShadow,
    '--card-shadow-elevated': t.cardShadowElevated,
    '--shadow-glow': accent.shadowGlow,
    '--gradient-hero': t.gradientHero,
    '--gradient-surface': t.gradientSurface,
    '--gradient-cta': accent.gradientCta,
    '--gradient-accent': accent.gradientAccent,
    '--mesh-gradient': t.meshGradient,
    '--ambient-glow': t.ambientGlow,
    '--metallic-highlight': t.metallicHighlight,
    '--decorative-orb-1': t.decorativeOrb1,
    '--decorative-orb-2': t.decorativeOrb2,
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
  root.setAttribute('data-effect-intensity', safe.effectIntensity);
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
