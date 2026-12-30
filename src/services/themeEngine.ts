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
export type NavigationStyleId = 'classic' | 'floating' | 'elevated' | 'compact';
export type LaunchModeId = 'cinematic' | 'signature' | 'minimal' | 'instant';

export type PrimaryNavDestKey = 'home' | 'accounts' | 'investments' | 'credit' | 'cashflow';
export type QuickActionTabKey = 'cash' | 'bank' | 'card' | 'investment' | 'khatabook';
export type DefaultReportingPeriodId = '1M' | '3M' | '6M' | '1Y' | 'ALL';

export const DEFAULT_PRIMARY_NAV_DESTINATIONS: ReadonlyArray<PrimaryNavDestKey> = [
  'home',
  'accounts',
  'investments',
  'credit',
  'cashflow',
];

export const DEFAULT_QUICK_ACTION_ORDER: ReadonlyArray<QuickActionTabKey> = [
  'cash',
  'bank',
  'card',
  'investment',
  'khatabook',
];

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
  navigationStyle?: NavigationStyleId;
  showNavLabels?: boolean;
  primaryNavDestinations?: PrimaryNavDestKey[];
  quickActionOrder?: QuickActionTabKey[];
  defaultReportingPeriod?: DefaultReportingPeriodId;
  launchMode?: LaunchModeId;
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

export const NAVIGATION_STYLE_OPTIONS: ReadonlyArray<{
  id: NavigationStyleId;
  label: string;
  description: string;
}> = [
  {
    id: 'classic',
    label: 'Classic',
    description: 'Docked edge-to-edge bottom bar with crisp divider.',
  },
  {
    id: 'floating',
    label: 'Floating Glass',
    description: 'Rounded translucent dock lifted above gesture area.',
  },
  {
    id: 'elevated',
    label: 'Elevated',
    description: 'Solid high-contrast floating bar with deeper shadow.',
  },
  {
    id: 'compact',
    label: 'Compact',
    description: 'Slimmer floating bar maximizing screen space.',
  },
];

export const LAUNCH_MODE_OPTIONS: ReadonlyArray<{
  id: LaunchModeId;
  label: string;
  durationLabel: string;
  minDurationMs: number;
  description: string;
}> = [
  {
    id: 'cinematic',
    label: 'Cinematic Launch',
    durationLabel: '~4s',
    minDurationMs: 4000,
    description: 'Complete diamond crest stroke reveal, metallic shimmer, editorial wordmark, and developer attribution.',
  },
  {
    id: 'signature',
    label: 'Signature Launch',
    durationLabel: '~3s',
    minDurationMs: 3000,
    description: 'Refined logo reveal, wordmark entrance, and developer attribution with brisk transition.',
  },
  {
    id: 'minimal',
    label: 'Minimal Launch',
    durationLabel: '~1s',
    minDurationMs: 1000,
    description: 'Clean static crest and developer attribution with a brief settle once ready.',
  },
  {
    id: 'instant',
    label: 'Instant Launch',
    durationLabel: '0s min',
    minDurationMs: 0,
    description: 'No artificial minimum duration. Dismisses immediately when the vault finishes initializing.',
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
  navigationStyle: 'floating',
  showNavLabels: true,
  primaryNavDestinations: [...DEFAULT_PRIMARY_NAV_DESTINATIONS],
  quickActionOrder: [...DEFAULT_QUICK_ACTION_ORDER],
  defaultReportingPeriod: '6M',
  launchMode: 'cinematic',
  privacyMode: false,
};

export interface AppearancePresetDefinition {
  id: string;
  label: string;
  tagline: string;
  summary: string;
  swatches: [string, string, string];
  changes: Partial<PortableAppearancePreferences>;
}

/** Curated luxury V3 Appearance Presets strictly built from supported token fields. */
export const APPEARANCE_PRESETS: ReadonlyArray<AppearancePresetDefinition> = [
  {
    id: 'private_banking_editorial',
    label: 'Private Banking Editorial',
    tagline: 'Signature obsidian & bronze',
    summary: 'Private Obsidian, Fraunces + Manrope, Comfortable density, Elevated cards, Balanced depth.',
    swatches: ['#110f0d', '#221e19', '#8a5d2e'],
    changes: {
      themeId: 'titanium_dark',
      accentPreset: 'theme_default',
      customAccentHex: null,
      fontFamily: 'outfit_jakarta',
      fontScale: 'standard',
      density: 'comfortable',
      cardStyle: 'elevated',
      cardRadius: 'rounded',
      effectIntensity: 'balanced',
      animations: 'standard',
      navigationStyle: 'floating',
      showNavLabels: true,
    },
  },
  {
    id: 'minimal_finance',
    label: 'Minimal Finance',
    tagline: 'Architectural monochrome clarity',
    summary: 'Obsidian Signature, Manrope sans, Outlined surfaces, Sharp corners, Minimal effects.',
    swatches: ['#121316', '#24272f', '#d4d8df'],
    changes: {
      themeId: 'graphite_silver',
      accentPreset: 'theme_default',
      customAccentHex: null,
      fontFamily: 'jakarta',
      fontScale: 'standard',
      density: 'comfortable',
      cardStyle: 'outlined',
      cardRadius: 'sharp',
      effectIntensity: 'minimal',
      animations: 'reduced',
      navigationStyle: 'classic',
      showNavLabels: true,
    },
  },
  {
    id: 'compact_terminal',
    label: 'Compact Terminal',
    tagline: 'Dense institutional readout',
    summary: 'Midnight Sovereign, Editorial Compact sans, Compact density, Flat surfaces, Minimal effects.',
    swatches: ['#090e1a', '#172138', '#2c5282'],
    changes: {
      themeId: 'royal_sapphire',
      accentPreset: 'theme_default',
      customAccentHex: null,
      fontFamily: 'inter',
      fontScale: 'small',
      density: 'compact',
      cardStyle: 'flat',
      cardRadius: 'sharp',
      effectIntensity: 'minimal',
      animations: 'reduced',
      navigationStyle: 'compact',
      showNavLabels: false,
    },
  },
  {
    id: 'refined_light',
    label: 'Refined Light',
    tagline: 'Alabaster private stationery',
    summary: 'Alabaster Ivory, Fraunces + Manrope, Comfortable density, Elevated paper, Balanced depth.',
    swatches: ['#f6f3ed', '#fffefb', '#7a5026'],
    changes: {
      themeId: 'pearl_light',
      accentPreset: 'theme_default',
      customAccentHex: null,
      fontFamily: 'outfit_jakarta',
      fontScale: 'standard',
      density: 'comfortable',
      cardStyle: 'elevated',
      cardRadius: 'rounded',
      effectIntensity: 'balanced',
      animations: 'standard',
      navigationStyle: 'floating',
      showNavLabels: true,
    },
  },
  {
    id: 'amoled_night',
    label: 'AMOLED Night',
    tagline: 'True black OLED sanctuary',
    summary: 'Noir AMOLED, Manrope sans, Outlined hairlines, Rounded frames, Balanced depth.',
    swatches: ['#000000', '#131215', '#c9b896'],
    changes: {
      themeId: 'midnight_amoled',
      accentPreset: 'theme_default',
      customAccentHex: null,
      fontFamily: 'jakarta',
      fontScale: 'standard',
      density: 'comfortable',
      cardStyle: 'outlined',
      cardRadius: 'rounded',
      effectIntensity: 'balanced',
      animations: 'standard',
      navigationStyle: 'elevated',
      showNavLabels: true,
    },
  },
  {
    id: 'luxury_reserve',
    label: 'Luxury Reserve',
    tagline: 'Walnut espresso & bullion gold',
    summary: 'Reserve Gold, Fraunces + Manrope, Spacious cadence, Gradient cards, Premium glass.',
    swatches: ['#140f0a', '#291f15', '#d4a653'],
    changes: {
      themeId: 'luxury_gold',
      accentPreset: 'theme_default',
      customAccentHex: null,
      fontFamily: 'outfit_jakarta',
      fontScale: 'standard',
      density: 'spacious',
      cardStyle: 'gradient',
      cardRadius: 'soft',
      effectIntensity: 'premium',
      animations: 'standard',
      navigationStyle: 'floating',
      showNavLabels: true,
    },
  },
];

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
    label: 'Fraunces + Manrope',
    description: 'Editorial private-banking serif & crisp sans',
    headingStack: "'Fraunces Variable', 'Fraunces', Georgia, 'Times New Roman', serif",
    bodyStack: "'Manrope Variable', 'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    offlineNote: 'Bundled locally for 100% offline rendering.',
  },
  {
    id: 'jakarta',
    label: 'Manrope Architectural',
    description: 'Unified contemporary sans everywhere',
    headingStack: "'Manrope Variable', 'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    bodyStack: "'Manrope Variable', 'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    offlineNote: 'Bundled locally for 100% offline rendering.',
  },
  {
    id: 'inter',
    label: 'Editorial Compact',
    description: 'High-density tabular pairing',
    headingStack: "'Manrope Variable', 'Manrope', ui-sans-serif, system-ui, sans-serif",
    bodyStack: "'Manrope Variable', 'Manrope', ui-sans-serif, system-ui, sans-serif",
    offlineNote: 'Bundled locally with system fallback.',
  },
  {
    id: 'system',
    label: 'System Native UI',
    description: 'Zero-latency platform typography',
    headingStack: "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    bodyStack: "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    offlineNote: '100% offline native rendering.',
  },
];

export const ACCENT_PRESETS: ReadonlyArray<{
  id: Exclude<AccentPresetId, 'custom'>;
  label: string;
  darkHex: string;
  lightHex: string;
}> = [
  { id: 'theme_default', label: 'Theme Default', darkHex: '#8a5d2e', lightHex: '#7a5026' },
  { id: 'cyan', label: 'Slate Blue', darkHex: '#2c5282', lightHex: '#1e426e' },
  { id: 'sapphire', label: 'Sovereign', darkHex: '#284a8c', lightHex: '#1d3c78' },
  { id: 'violet', label: 'Imperial', darkHex: '#6d458a', lightHex: '#5a3575' },
  { id: 'emerald', label: 'Pine', darkHex: '#146c50', lightHex: '#125e45' },
  { id: 'gold', label: 'Bronze', darkHex: '#8a5d2e', lightHex: '#7a5026' },
  { id: 'rose', label: 'Burgundy', darkHex: '#8f2d3e', lightHex: '#7d1e2f' },
  { id: 'silver', label: 'Platinum', darkHex: '#d4d8df', lightHex: '#3f4550' },
];

export const THEME_REGISTRY: Record<ThemePresetId, ThemeDefinition> = {
  /* 1. Titanium Dark — Private Obsidian (Warm espresso-obsidian & burnished bronze) */
  titanium_dark: {
    id: 'titanium_dark',
    name: 'Private Obsidian',
    shortName: 'Obsidian',
    tagline: 'Espresso charcoal & burnished bronze',
    description: 'Signature V3 dark canvas pairing warm obsidian charcoal with champagne-bronze highlights and porcelain ivory ink.',
    mode: 'dark',
    colorScheme: 'dark',
    metaThemeColor: '#110f0d',
    swatches: ['#110f0d', '#221e19', '#8a5d2e', '#d4a96a'],
    tokens: {
      bgBase: '#110f0d',
      bgSurface: '#181512',
      bgElevated: '#221e19',
      bgGlass: 'rgba(26, 23, 20, 0.78)',
      bgGlassStrong: 'rgba(31, 27, 23, 0.92)',
      bgCard: '#1a1714',
      bgCardSecondary: '#201c18',
      bgModal: '#191613',
      bgOverlay: 'rgba(10, 8, 6, 0.72)',
      bgSidebar: '#14110f',
      bgHeader: 'rgba(17, 15, 13, 0.88)',
      bgNav: 'rgba(20, 17, 15, 0.94)',
      bgInput: '#141210',
      bgSubtle: 'rgba(245, 240, 232, 0.05)',
      bgPill: 'rgba(245, 240, 232, 0.08)',
      bgHover: 'rgba(245, 240, 232, 0.09)',
      textPrimary: '#f5f0e8',
      textSecondary: '#cdc4b5',
      textMuted: '#a59b8c',
      textDim: '#7f7669',
      textInverse: '#110f0d',
      borderSubtle: 'rgba(212, 169, 106, 0.10)',
      borderDefault: 'rgba(212, 169, 106, 0.17)',
      borderStrong: 'rgba(212, 169, 106, 0.30)',
      borderCard: 'rgba(245, 240, 232, 0.09)',
      borderGlass: 'rgba(212, 169, 106, 0.20)',
      borderHighlight: 'rgba(212, 169, 106, 0.42)',
      borderFocus: '#d4a96a',
      divider: 'rgba(245, 240, 232, 0.08)',
      accentPrimary: '#8a5d2e',
      accentPrimaryHover: '#d4a96a',
      accentPrimarySoft: 'rgba(212, 169, 106, 0.14)',
      accentContrastText: '#ffffff',
      gradientAccent: 'linear-gradient(135deg, #d4a96a 0%, #8a5d2e 100%)',
      positive: '#52b788',
      positiveSoft: 'rgba(82, 183, 136, 0.14)',
      positiveBorder: 'rgba(82, 183, 136, 0.28)',
      negative: '#e07a7a',
      negativeSoft: 'rgba(224, 122, 122, 0.14)',
      negativeBorder: 'rgba(224, 122, 122, 0.28)',
      warning: '#e2b05a',
      warningSoft: 'rgba(226, 176, 90, 0.14)',
      warningBorder: 'rgba(226, 176, 90, 0.28)',
      info: '#8ab4d0',
      infoSoft: 'rgba(138, 180, 208, 0.14)',
      infoBorder: 'rgba(138, 180, 208, 0.28)',
      focusRing: '#d4a96a',
      chart1: '#d4a96a',
      chart2: '#52b788',
      chart3: '#8ab4d0',
      chart4: '#e07a7a',
      chart5: '#c5b4a0',
      chart6: '#a896c8',
      chartGrid: 'rgba(245, 240, 232, 0.08)',
      chartAxis: '#a59b8c',
      chartTooltipBg: '#1c1815',
      chartTooltipBorder: 'rgba(212, 169, 106, 0.30)',
      chartTooltipText: '#f5f0e8',
      shadowSm: '0 2px 8px -2px rgba(0, 0, 0, 0.44)',
      cardShadow: '0 10px 28px -12px rgba(0, 0, 0, 0.54), inset 0 1px 0 rgba(245, 240, 232, 0.05)',
      cardShadowElevated: '0 22px 48px -16px rgba(0, 0, 0, 0.68), inset 0 1px 0 rgba(212, 169, 106, 0.10)',
      shadowGlow: '0 0 28px -8px rgba(212, 169, 106, 0.28)',
      gradientHero: 'linear-gradient(148deg, #251f19 0%, #1a1714 54%, #13100d 100%)',
      gradientSurface: 'linear-gradient(180deg, rgba(36, 31, 25, 0.78) 0%, rgba(24, 21, 18, 0.96) 100%)',
      gradientCta: 'linear-gradient(135deg, #9a6935 0%, #734b22 100%)',
      meshGradient: 'radial-gradient(at 14% 10%, rgba(212, 169, 106, 0.12) 0px, transparent 52%), radial-gradient(at 88% 24%, rgba(82, 183, 136, 0.06) 0px, transparent 48%), radial-gradient(at 52% 96%, rgba(138, 93, 46, 0.09) 0px, transparent 55%)',
      ambientGlow: 'rgba(212, 169, 106, 0.16)',
      metallicHighlight: 'linear-gradient(125deg, rgba(245, 240, 232, 0.08) 0%, rgba(212, 169, 106, 0.03) 38%, transparent 62%)',
      decorativeOrb1: 'rgba(212, 169, 106, 0.18)',
      decorativeOrb2: 'rgba(82, 183, 136, 0.10)',
      scrollbarTrack: '#14110f',
      scrollbarThumb: '#3d352d',
      scrollbarThumbHover: '#d4a96a',
    },
  },

  /* 2. Midnight AMOLED — Noir OLED (Pure black & champagne platinum) */
  midnight_amoled: {
    id: 'midnight_amoled',
    name: 'Noir AMOLED',
    shortName: 'Noir',
    tagline: 'Pure black & champagne platinum',
    description: 'True #000000 OLED canvas framed with quiet hairline rules and muted champagne-platinum accents.',
    mode: 'dark',
    colorScheme: 'dark',
    metaThemeColor: '#000000',
    swatches: ['#000000', '#161418', '#c9b896', '#f2eadb'],
    tokens: {
      bgBase: '#000000',
      bgSurface: '#08080a',
      bgElevated: '#131215',
      bgGlass: 'rgba(14, 13, 16, 0.80)',
      bgGlassStrong: 'rgba(19, 18, 22, 0.94)',
      bgCard: '#0c0b0e',
      bgCardSecondary: '#111014',
      bgModal: '#0d0c10',
      bgOverlay: 'rgba(0, 0, 0, 0.82)',
      bgSidebar: '#040405',
      bgHeader: 'rgba(0, 0, 0, 0.92)',
      bgNav: 'rgba(8, 8, 10, 0.96)',
      bgInput: '#08080a',
      bgSubtle: 'rgba(248, 247, 244, 0.05)',
      bgPill: 'rgba(201, 184, 150, 0.12)',
      bgHover: 'rgba(248, 247, 244, 0.09)',
      textPrimary: '#f8f7f4',
      textSecondary: '#cac7c0',
      textMuted: '#a29e96',
      textDim: '#78756e',
      textInverse: '#000000',
      borderSubtle: 'rgba(201, 184, 150, 0.10)',
      borderDefault: 'rgba(201, 184, 150, 0.18)',
      borderStrong: 'rgba(201, 184, 150, 0.30)',
      borderCard: 'rgba(248, 247, 244, 0.09)',
      borderGlass: 'rgba(201, 184, 150, 0.22)',
      borderHighlight: 'rgba(201, 184, 150, 0.44)',
      borderFocus: '#c9b896',
      divider: 'rgba(248, 247, 244, 0.09)',
      accentPrimary: '#c9b896',
      accentPrimaryHover: '#e6d8be',
      accentPrimarySoft: 'rgba(201, 184, 150, 0.14)',
      accentContrastText: '#0b0a08',
      gradientAccent: 'linear-gradient(135deg, #e6d8be 0%, #a9956f 100%)',
      positive: '#56c596',
      positiveSoft: 'rgba(86, 197, 150, 0.14)',
      positiveBorder: 'rgba(86, 197, 150, 0.28)',
      negative: '#e57c84',
      negativeSoft: 'rgba(229, 124, 132, 0.14)',
      negativeBorder: 'rgba(229, 124, 132, 0.28)',
      warning: '#e6b865',
      warningSoft: 'rgba(230, 184, 101, 0.14)',
      warningBorder: 'rgba(230, 184, 101, 0.28)',
      info: '#9db8d4',
      infoSoft: 'rgba(157, 184, 212, 0.14)',
      infoBorder: 'rgba(157, 184, 212, 0.28)',
      focusRing: '#c9b896',
      chart1: '#c9b896',
      chart2: '#56c596',
      chart3: '#9db8d4',
      chart4: '#e57c84',
      chart5: '#d8cfc0',
      chart6: '#b09ec9',
      chartGrid: 'rgba(248, 247, 244, 0.09)',
      chartAxis: '#a29e96',
      chartTooltipBg: '#121116',
      chartTooltipBorder: 'rgba(201, 184, 150, 0.30)',
      chartTooltipText: '#f8f7f4',
      shadowSm: '0 2px 10px rgba(0, 0, 0, 0.80)',
      cardShadow: '0 8px 24px rgba(0, 0, 0, 0.88), inset 0 1px 0 rgba(248, 247, 244, 0.05)',
      cardShadowElevated: '0 18px 42px rgba(0, 0, 0, 0.94), inset 0 1px 0 rgba(201, 184, 150, 0.10)',
      shadowGlow: '0 0 28px -8px rgba(201, 184, 150, 0.28)',
      gradientHero: 'linear-gradient(150deg, #161418 0%, #0b0a0d 56%, #000000 100%)',
      gradientSurface: 'linear-gradient(180deg, rgba(22, 20, 24, 0.86) 0%, rgba(8, 8, 10, 0.98) 100%)',
      gradientCta: 'linear-gradient(135deg, #d7c7a6 0%, #b5a17b 100%)',
      meshGradient: 'radial-gradient(at 80% 10%, rgba(201, 184, 150, 0.11) 0px, transparent 50%), radial-gradient(at 15% 88%, rgba(157, 184, 212, 0.06) 0px, transparent 48%)',
      ambientGlow: 'rgba(201, 184, 150, 0.14)',
      metallicHighlight: 'linear-gradient(125deg, rgba(248, 247, 244, 0.08) 0%, transparent 45%)',
      decorativeOrb1: 'rgba(201, 184, 150, 0.16)',
      decorativeOrb2: 'rgba(157, 184, 212, 0.10)',
      scrollbarTrack: '#050506',
      scrollbarThumb: '#36332e',
      scrollbarThumbHover: '#c9b896',
    },
  },

  /* 3. Royal Sapphire — Midnight Sovereign (Deep ink indigo & brushed silver) */
  royal_sapphire: {
    id: 'royal_sapphire',
    name: 'Midnight Sovereign',
    shortName: 'Sovereign',
    tagline: 'Deep sovereign indigo & antique silver',
    description: 'Private-office midnight indigo framed by brushed silver-blue accents and calm contrast.',
    mode: 'dark',
    colorScheme: 'dark',
    metaThemeColor: '#090e1a',
    swatches: ['#090e1a', '#162138', '#2c5282', '#9fb8d9'],
    tokens: {
      bgBase: '#090e1a',
      bgSurface: '#0f1626',
      bgElevated: '#172138',
      bgGlass: 'rgba(17, 24, 41, 0.78)',
      bgGlassStrong: 'rgba(21, 30, 50, 0.92)',
      bgCard: '#111829',
      bgCardSecondary: '#151e33',
      bgModal: '#101726',
      bgOverlay: 'rgba(5, 8, 16, 0.76)',
      bgSidebar: '#0b1120',
      bgHeader: 'rgba(9, 14, 26, 0.90)',
      bgNav: 'rgba(12, 18, 32, 0.94)',
      bgInput: '#0c1220',
      bgSubtle: 'rgba(159, 184, 217, 0.06)',
      bgPill: 'rgba(159, 184, 217, 0.11)',
      bgHover: 'rgba(159, 184, 217, 0.12)',
      textPrimary: '#f1f3f8',
      textSecondary: '#bcc5d6',
      textMuted: '#92a0b8',
      textDim: '#6d7b94',
      textInverse: '#090e1a',
      borderSubtle: 'rgba(159, 184, 217, 0.11)',
      borderDefault: 'rgba(159, 184, 217, 0.18)',
      borderStrong: 'rgba(159, 184, 217, 0.30)',
      borderCard: 'rgba(159, 184, 217, 0.12)',
      borderGlass: 'rgba(159, 184, 217, 0.22)',
      borderHighlight: 'rgba(122, 162, 212, 0.44)',
      borderFocus: '#7aa2d4',
      divider: 'rgba(159, 184, 217, 0.10)',
      accentPrimary: '#2c5282',
      accentPrimaryHover: '#7aa2d4',
      accentPrimarySoft: 'rgba(122, 162, 212, 0.15)',
      accentContrastText: '#ffffff',
      gradientAccent: 'linear-gradient(135deg, #9fb8d9 0%, #2c5282 100%)',
      positive: '#52b788',
      positiveSoft: 'rgba(82, 183, 136, 0.14)',
      positiveBorder: 'rgba(82, 183, 136, 0.28)',
      negative: '#e07a83',
      negativeSoft: 'rgba(224, 122, 131, 0.14)',
      negativeBorder: 'rgba(224, 122, 131, 0.28)',
      warning: '#e2b563',
      warningSoft: 'rgba(226, 181, 99, 0.14)',
      warningBorder: 'rgba(226, 181, 99, 0.28)',
      info: '#8ab4e0',
      infoSoft: 'rgba(138, 180, 224, 0.14)',
      infoBorder: 'rgba(138, 180, 224, 0.28)',
      focusRing: '#7aa2d4',
      chart1: '#9fb8d9',
      chart2: '#52b788',
      chart3: '#d4b483',
      chart4: '#e07a83',
      chart5: '#849cc7',
      chart6: '#b0a8d4',
      chartGrid: 'rgba(159, 184, 217, 0.10)',
      chartAxis: '#92a0b8',
      chartTooltipBg: '#121a2d',
      chartTooltipBorder: 'rgba(159, 184, 217, 0.28)',
      chartTooltipText: '#f1f3f8',
      shadowSm: '0 2px 10px -2px rgba(4, 8, 18, 0.50)',
      cardShadow: '0 10px 26px -10px rgba(4, 8, 18, 0.58), inset 0 1px 0 rgba(199, 214, 235, 0.06)',
      cardShadowElevated: '0 22px 48px -14px rgba(4, 8, 18, 0.72), inset 0 1px 0 rgba(199, 214, 235, 0.09)',
      shadowGlow: '0 0 28px -8px rgba(122, 162, 212, 0.30)',
      gradientHero: 'linear-gradient(148deg, #1b2844 0%, #121a2d 52%, #0b1120 100%)',
      gradientSurface: 'linear-gradient(180deg, rgba(24, 34, 58, 0.76) 0%, rgba(14, 20, 36, 0.96) 100%)',
      gradientCta: 'linear-gradient(135deg, #345f96 0%, #244570 100%)',
      meshGradient: 'radial-gradient(at 14% 12%, rgba(122, 162, 212, 0.14) 0px, transparent 52%), radial-gradient(at 88% 82%, rgba(44, 82, 130, 0.12) 0px, transparent 50%)',
      ambientGlow: 'rgba(122, 162, 212, 0.16)',
      metallicHighlight: 'linear-gradient(125deg, rgba(226, 234, 245, 0.09) 0%, transparent 48%)',
      decorativeOrb1: 'rgba(122, 162, 212, 0.20)',
      decorativeOrb2: 'rgba(159, 184, 217, 0.12)',
      scrollbarTrack: '#0b1120',
      scrollbarThumb: '#2a3854',
      scrollbarThumbHover: '#7aa2d4',
    },
  },

  /* 4. Emerald Wealth — Botanical Pine (Heritage racing green & antique brass) */
  emerald_wealth: {
    id: 'emerald_wealth',
    name: 'Botanical Pine',
    shortName: 'Pine',
    tagline: 'Heritage pine green & antique brass',
    description: 'Deep private-club botanical green surfaces paired with restrained antique brass and warm ivory text.',
    mode: 'dark',
    colorScheme: 'dark',
    metaThemeColor: '#08110e',
    swatches: ['#08110e', '#142620', '#146c50', '#c8a96b'],
    tokens: {
      bgBase: '#08110e',
      bgSurface: '#0d1915',
      bgElevated: '#142620',
      bgGlass: 'rgba(16, 30, 25, 0.78)',
      bgGlassStrong: 'rgba(20, 38, 32, 0.92)',
      bgCard: '#101e19',
      bgCardSecondary: '#14251f',
      bgModal: '#0f1c17',
      bgOverlay: 'rgba(4, 9, 7, 0.76)',
      bgSidebar: '#0a1410',
      bgHeader: 'rgba(8, 17, 14, 0.90)',
      bgNav: 'rgba(11, 22, 18, 0.94)',
      bgInput: '#0b1612',
      bgSubtle: 'rgba(200, 169, 107, 0.05)',
      bgPill: 'rgba(20, 108, 80, 0.28)',
      bgHover: 'rgba(82, 183, 136, 0.12)',
      textPrimary: '#f1f6f3',
      textSecondary: '#bbd0c6',
      textMuted: '#91aba0',
      textDim: '#698278',
      textInverse: '#08110e',
      borderSubtle: 'rgba(145, 171, 160, 0.11)',
      borderDefault: 'rgba(145, 171, 160, 0.18)',
      borderStrong: 'rgba(200, 169, 107, 0.30)',
      borderCard: 'rgba(145, 171, 160, 0.13)',
      borderGlass: 'rgba(145, 171, 160, 0.20)',
      borderHighlight: 'rgba(200, 169, 107, 0.42)',
      borderFocus: '#52b788',
      divider: 'rgba(145, 171, 160, 0.10)',
      accentPrimary: '#146c50',
      accentPrimaryHover: '#52b788',
      accentPrimarySoft: 'rgba(82, 183, 136, 0.14)',
      accentContrastText: '#ffffff',
      gradientAccent: 'linear-gradient(135deg, #c8a96b 0%, #146c50 100%)',
      positive: '#56c596',
      positiveSoft: 'rgba(86, 197, 150, 0.14)',
      positiveBorder: 'rgba(86, 197, 150, 0.28)',
      negative: '#e07a7a',
      negativeSoft: 'rgba(224, 122, 122, 0.14)',
      negativeBorder: 'rgba(224, 122, 122, 0.28)',
      warning: '#dfc07c',
      warningSoft: 'rgba(223, 192, 124, 0.14)',
      warningBorder: 'rgba(223, 192, 124, 0.28)',
      info: '#80b6c9',
      infoSoft: 'rgba(128, 182, 201, 0.14)',
      infoBorder: 'rgba(128, 182, 201, 0.28)',
      focusRing: '#52b788',
      chart1: '#52b788',
      chart2: '#c8a96b',
      chart3: '#80b6c9',
      chart4: '#e07a7a',
      chart5: '#8fc5a8',
      chart6: '#b0a695',
      chartGrid: 'rgba(145, 171, 160, 0.10)',
      chartAxis: '#91aba0',
      chartTooltipBg: '#12221c',
      chartTooltipBorder: 'rgba(200, 169, 107, 0.30)',
      chartTooltipText: '#f1f6f3',
      shadowSm: '0 2px 10px -2px rgba(0, 0, 0, 0.48)',
      cardShadow: '0 10px 26px -10px rgba(0, 0, 0, 0.56), inset 0 1px 0 rgba(200, 169, 107, 0.06)',
      cardShadowElevated: '0 22px 46px -14px rgba(0, 0, 0, 0.70), inset 0 1px 0 rgba(200, 169, 107, 0.09)',
      shadowGlow: '0 0 28px -8px rgba(82, 183, 136, 0.28)',
      gradientHero: 'linear-gradient(148deg, #193128 0%, #101f19 52%, #0a1410 100%)',
      gradientSurface: 'linear-gradient(180deg, rgba(22, 42, 35, 0.78) 0%, rgba(13, 25, 21, 0.96) 100%)',
      gradientCta: 'linear-gradient(135deg, #1a7c5c 0%, #115942 100%)',
      meshGradient: 'radial-gradient(at 18% 12%, rgba(82, 183, 136, 0.12) 0px, transparent 52%), radial-gradient(at 86% 85%, rgba(200, 169, 107, 0.08) 0px, transparent 50%)',
      ambientGlow: 'rgba(82, 183, 136, 0.15)',
      metallicHighlight: 'linear-gradient(125deg, rgba(241, 246, 243, 0.07) 0%, transparent 46%)',
      decorativeOrb1: 'rgba(82, 183, 136, 0.18)',
      decorativeOrb2: 'rgba(200, 169, 107, 0.12)',
      scrollbarTrack: '#0a1410',
      scrollbarThumb: '#264238',
      scrollbarThumbHover: '#c8a96b',
    },
  },

  /* 5. Luxury Gold — Reserve Gold (Rich walnut-espresso & bullion gold) */
  luxury_gold: {
    id: 'luxury_gold',
    name: 'Reserve Gold',
    shortName: 'Gold',
    tagline: 'Walnut espresso & bullion gold',
    description: 'Deep walnut-espresso ledger surfaces adorned with refined brushed bullion champagne gold.',
    mode: 'dark',
    colorScheme: 'dark',
    metaThemeColor: '#140f0a',
    swatches: ['#140f0a', '#291f15', '#d4a653', '#f0d8a0'],
    tokens: {
      bgBase: '#140f0a',
      bgSurface: '#1b150f',
      bgElevated: '#291f15',
      bgGlass: 'rgba(31, 24, 17, 0.78)',
      bgGlassStrong: 'rgba(36, 28, 20, 0.92)',
      bgCard: '#1f1811',
      bgCardSecondary: '#251d14',
      bgModal: '#1c160f',
      bgOverlay: 'rgba(10, 7, 4, 0.76)',
      bgSidebar: '#16110c',
      bgHeader: 'rgba(20, 15, 10, 0.90)',
      bgNav: 'rgba(23, 18, 12, 0.94)',
      bgInput: '#17120c',
      bgSubtle: 'rgba(212, 166, 83, 0.06)',
      bgPill: 'rgba(212, 166, 83, 0.14)',
      bgHover: 'rgba(212, 166, 83, 0.12)',
      textPrimary: '#faf4e8',
      textSecondary: '#d8cbb5',
      textMuted: '#b2a288',
      textDim: '#887a64',
      textInverse: '#140f0a',
      borderSubtle: 'rgba(212, 166, 83, 0.11)',
      borderDefault: 'rgba(212, 166, 83, 0.20)',
      borderStrong: 'rgba(212, 166, 83, 0.34)',
      borderCard: 'rgba(212, 166, 83, 0.14)',
      borderGlass: 'rgba(212, 166, 83, 0.24)',
      borderHighlight: 'rgba(240, 216, 160, 0.44)',
      borderFocus: '#e8c47a',
      divider: 'rgba(212, 166, 83, 0.10)',
      accentPrimary: '#d4a653',
      accentPrimaryHover: '#e8c47a',
      accentPrimarySoft: 'rgba(212, 166, 83, 0.15)',
      accentContrastText: '#120d08',
      gradientAccent: 'linear-gradient(135deg, #f0d8a0 0%, #c1903e 100%)',
      positive: '#56c596',
      positiveSoft: 'rgba(86, 197, 150, 0.13)',
      positiveBorder: 'rgba(86, 197, 150, 0.28)',
      negative: '#e57c7c',
      negativeSoft: 'rgba(229, 124, 124, 0.13)',
      negativeBorder: 'rgba(229, 124, 124, 0.28)',
      warning: '#f0c86e',
      warningSoft: 'rgba(240, 200, 110, 0.14)',
      warningBorder: 'rgba(240, 200, 110, 0.28)',
      info: '#8fb4cf',
      infoSoft: 'rgba(143, 180, 207, 0.13)',
      infoBorder: 'rgba(143, 180, 207, 0.28)',
      focusRing: '#e8c47a',
      chart1: '#e8c47a',
      chart2: '#56c596',
      chart3: '#c29e67',
      chart4: '#e57c7c',
      chart5: '#8fb4cf',
      chart6: '#b69ec7',
      chartGrid: 'rgba(212, 166, 83, 0.10)',
      chartAxis: '#b2a288',
      chartTooltipBg: '#231b13',
      chartTooltipBorder: 'rgba(212, 166, 83, 0.34)',
      chartTooltipText: '#faf4e8',
      shadowSm: '0 2px 10px -2px rgba(0, 0, 0, 0.50)',
      cardShadow: '0 10px 28px -10px rgba(0, 0, 0, 0.58), inset 0 1px 0 rgba(240, 216, 160, 0.08)',
      cardShadowElevated: '0 22px 48px -14px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(240, 216, 160, 0.12)',
      shadowGlow: '0 0 28px -8px rgba(212, 166, 83, 0.28)',
      gradientHero: 'linear-gradient(148deg, #312518 0%, #211910 54%, #140f0a 100%)',
      gradientSurface: 'linear-gradient(180deg, rgba(44, 34, 23, 0.78) 0%, rgba(27, 21, 15, 0.96) 100%)',
      gradientCta: 'linear-gradient(135deg, #e0b668 0%, #be8d3b 100%)',
      meshGradient: 'radial-gradient(at 84% 12%, rgba(212, 166, 83, 0.13) 0px, transparent 50%), radial-gradient(at 14% 88%, rgba(160, 108, 42, 0.10) 0px, transparent 50%)',
      ambientGlow: 'rgba(212, 166, 83, 0.16)',
      metallicHighlight: 'linear-gradient(125deg, rgba(240, 216, 160, 0.12) 0%, rgba(212, 166, 83, 0.03) 36%, transparent 62%)',
      decorativeOrb1: 'rgba(212, 166, 83, 0.20)',
      decorativeOrb2: 'rgba(193, 144, 62, 0.14)',
      scrollbarTrack: '#16110c',
      scrollbarThumb: '#4c3e2c',
      scrollbarThumbHover: '#e8c47a',
    },
  },

  /* 6. Graphite Silver — Obsidian Signature (Architectural monochrome & brushed platinum) */
  graphite_silver: {
    id: 'graphite_silver',
    name: 'Obsidian Signature',
    shortName: 'Platinum',
    tagline: 'Architectural charcoal & brushed platinum',
    description: 'Direction B monochrome sanctuary with disciplined hairline structure and cool brushed platinum accents.',
    mode: 'dark',
    colorScheme: 'dark',
    metaThemeColor: '#121316',
    swatches: ['#121316', '#252830', '#d4d8df', '#eef0f3'],
    tokens: {
      bgBase: '#121316',
      bgSurface: '#181a1f',
      bgElevated: '#24272f',
      bgGlass: 'rgba(27, 29, 34, 0.78)',
      bgGlassStrong: 'rgba(32, 35, 42, 0.92)',
      bgCard: '#1b1d22',
      bgCardSecondary: '#21242b',
      bgModal: '#1a1c21',
      bgOverlay: 'rgba(7, 8, 10, 0.74)',
      bgSidebar: '#141519',
      bgHeader: 'rgba(18, 19, 22, 0.90)',
      bgNav: 'rgba(21, 23, 27, 0.94)',
      bgInput: '#15171b',
      bgSubtle: 'rgba(212, 216, 223, 0.06)',
      bgPill: 'rgba(212, 216, 223, 0.11)',
      bgHover: 'rgba(212, 216, 223, 0.11)',
      textPrimary: '#f4f5f7',
      textSecondary: '#c5c8cf',
      textMuted: '#9da2ac',
      textDim: '#737882',
      textInverse: '#121316',
      borderSubtle: 'rgba(212, 216, 223, 0.10)',
      borderDefault: 'rgba(212, 216, 223, 0.17)',
      borderStrong: 'rgba(212, 216, 223, 0.30)',
      borderCard: 'rgba(212, 216, 223, 0.12)',
      borderGlass: 'rgba(212, 216, 223, 0.20)',
      borderHighlight: 'rgba(238, 240, 243, 0.40)',
      borderFocus: '#eef0f3',
      divider: 'rgba(212, 216, 223, 0.09)',
      accentPrimary: '#d4d8df',
      accentPrimaryHover: '#eef0f3',
      accentPrimarySoft: 'rgba(212, 216, 223, 0.14)',
      accentContrastText: '#121316',
      gradientAccent: 'linear-gradient(135deg, #f4f5f7 0%, #9fa5b0 100%)',
      positive: '#5ec299',
      positiveSoft: 'rgba(94, 194, 153, 0.13)',
      positiveBorder: 'rgba(94, 194, 153, 0.28)',
      negative: '#e07a83',
      negativeSoft: 'rgba(224, 122, 131, 0.13)',
      negativeBorder: 'rgba(224, 122, 131, 0.28)',
      warning: '#e0b868',
      warningSoft: 'rgba(224, 184, 104, 0.13)',
      warningBorder: 'rgba(224, 184, 104, 0.28)',
      info: '#9db8d4',
      infoSoft: 'rgba(157, 184, 212, 0.14)',
      infoBorder: 'rgba(157, 184, 212, 0.28)',
      focusRing: '#eef0f3',
      chart1: '#e6e9ef',
      chart2: '#5ec299',
      chart3: '#9da2ac',
      chart4: '#e07a83',
      chart5: '#9db8d4',
      chart6: '#e0b868',
      chartGrid: 'rgba(212, 216, 223, 0.10)',
      chartAxis: '#9da2ac',
      chartTooltipBg: '#20232a',
      chartTooltipBorder: 'rgba(212, 216, 223, 0.26)',
      chartTooltipText: '#f4f5f7',
      shadowSm: '0 2px 8px -2px rgba(0, 0, 0, 0.44)',
      cardShadow: '0 10px 26px -10px rgba(0, 0, 0, 0.50), inset 0 1px 0 rgba(255, 255, 255, 0.07)',
      cardShadowElevated: '0 22px 44px -14px rgba(0, 0, 0, 0.66), inset 0 1px 0 rgba(255, 255, 255, 0.11)',
      shadowGlow: '0 0 26px -8px rgba(212, 216, 223, 0.22)',
      gradientHero: 'linear-gradient(148deg, #282b33 0%, #1d1f25 54%, #14161a 100%)',
      gradientSurface: 'linear-gradient(180deg, rgba(38, 41, 49, 0.74) 0%, rgba(24, 26, 31, 0.96) 100%)',
      gradientCta: 'linear-gradient(135deg, #eef0f3 0%, #c6cbd4 100%)',
      meshGradient: 'radial-gradient(at 20% 10%, rgba(212, 216, 223, 0.09) 0px, transparent 50%), radial-gradient(at 85% 82%, rgba(157, 184, 212, 0.06) 0px, transparent 50%)',
      ambientGlow: 'rgba(212, 216, 223, 0.12)',
      metallicHighlight: 'linear-gradient(125deg, rgba(255, 255, 255, 0.12) 0%, rgba(255, 255, 255, 0.02) 40%, transparent 65%)',
      decorativeOrb1: 'rgba(212, 216, 223, 0.13)',
      decorativeOrb2: 'rgba(157, 184, 212, 0.09)',
      scrollbarTrack: '#141519',
      scrollbarThumb: '#4a4e57',
      scrollbarThumbHover: '#d4d8df',
    },
  },

  /* 7. Aurora Violet — Imperial Plum (Deep aubergine-charcoal & muted amethyst) */
  aurora_violet: {
    id: 'aurora_violet',
    name: 'Imperial Plum',
    shortName: 'Plum',
    tagline: 'Aubergine charcoal & muted amethyst',
    description: 'Tailored velvet aubergine-charcoal accented with restrained imperial amethyst and warm alabaster ink.',
    mode: 'dark',
    colorScheme: 'dark',
    metaThemeColor: '#110c16',
    swatches: ['#110c16', '#251a30', '#6d458a', '#c3a2db'],
    tokens: {
      bgBase: '#110c16',
      bgSurface: '#181120',
      bgElevated: '#251a30',
      bgGlass: 'rgba(27, 19, 34, 0.78)',
      bgGlassStrong: 'rgba(32, 23, 41, 0.92)',
      bgCard: '#1b1322',
      bgCardSecondary: '#22182b',
      bgModal: '#1a1220',
      bgOverlay: 'rgba(8, 5, 11, 0.76)',
      bgSidebar: '#130d19',
      bgHeader: 'rgba(17, 12, 22, 0.90)',
      bgNav: 'rgba(20, 14, 26, 0.94)',
      bgInput: '#150e1a',
      bgSubtle: 'rgba(195, 162, 219, 0.06)',
      bgPill: 'rgba(109, 69, 138, 0.28)',
      bgHover: 'rgba(195, 162, 219, 0.12)',
      textPrimary: '#f6f2f8',
      textSecondary: '#cfc3d6',
      textMuted: '#a698b0',
      textDim: '#7f708a',
      textInverse: '#110c16',
      borderSubtle: 'rgba(195, 162, 219, 0.11)',
      borderDefault: 'rgba(195, 162, 219, 0.19)',
      borderStrong: 'rgba(195, 162, 219, 0.32)',
      borderCard: 'rgba(195, 162, 219, 0.13)',
      borderGlass: 'rgba(195, 162, 219, 0.22)',
      borderHighlight: 'rgba(195, 162, 219, 0.44)',
      borderFocus: '#c3a2db',
      divider: 'rgba(195, 162, 219, 0.10)',
      accentPrimary: '#6d458a',
      accentPrimaryHover: '#c3a2db',
      accentPrimarySoft: 'rgba(195, 162, 219, 0.15)',
      accentContrastText: '#ffffff',
      gradientAccent: 'linear-gradient(135deg, #c3a2db 0%, #6d458a 100%)',
      positive: '#5cc299',
      positiveSoft: 'rgba(92, 194, 153, 0.13)',
      positiveBorder: 'rgba(92, 194, 153, 0.28)',
      negative: '#e0808f',
      negativeSoft: 'rgba(224, 128, 143, 0.13)',
      negativeBorder: 'rgba(224, 128, 143, 0.28)',
      warning: '#e0b872',
      warningSoft: 'rgba(224, 184, 114, 0.13)',
      warningBorder: 'rgba(224, 184, 114, 0.28)',
      info: '#9db4db',
      infoSoft: 'rgba(157, 180, 219, 0.14)',
      infoBorder: 'rgba(157, 180, 219, 0.28)',
      focusRing: '#c3a2db',
      chart1: '#c3a2db',
      chart2: '#5cc299',
      chart3: '#9db4db',
      chart4: '#e0808f',
      chart5: '#d6b685',
      chart6: '#9e8cae',
      chartGrid: 'rgba(195, 162, 219, 0.10)',
      chartAxis: '#a698b0',
      chartTooltipBg: '#201629',
      chartTooltipBorder: 'rgba(195, 162, 219, 0.30)',
      chartTooltipText: '#f6f2f8',
      shadowSm: '0 2px 10px -2px rgba(8, 4, 12, 0.54)',
      cardShadow: '0 10px 26px -10px rgba(8, 4, 12, 0.58), inset 0 1px 0 rgba(195, 162, 219, 0.08)',
      cardShadowElevated: '0 22px 46px -14px rgba(8, 4, 12, 0.72), inset 0 1px 0 rgba(195, 162, 219, 0.11)',
      shadowGlow: '0 0 30px -8px rgba(195, 162, 219, 0.28)',
      gradientHero: 'linear-gradient(148deg, #2b1e38 0%, #1d1426 52%, #130d19 100%)',
      gradientSurface: 'linear-gradient(180deg, rgba(37, 26, 48, 0.76) 0%, rgba(24, 17, 32, 0.96) 100%)',
      gradientCta: 'linear-gradient(135deg, #7d529d 0%, #5a3575 100%)',
      meshGradient: 'radial-gradient(at 15% 15%, rgba(195, 162, 219, 0.14) 0px, transparent 50%), radial-gradient(at 85% 20%, rgba(157, 180, 219, 0.08) 0px, transparent 48%), radial-gradient(at 55% 90%, rgba(109, 69, 138, 0.11) 0px, transparent 50%)',
      ambientGlow: 'rgba(195, 162, 219, 0.16)',
      metallicHighlight: 'linear-gradient(125deg, rgba(246, 242, 248, 0.09) 0%, transparent 60%)',
      decorativeOrb1: 'rgba(195, 162, 219, 0.20)',
      decorativeOrb2: 'rgba(157, 180, 219, 0.12)',
      scrollbarTrack: '#130d19',
      scrollbarThumb: '#413250',
      scrollbarThumbHover: '#c3a2db',
    },
  },

  /* 8. Pearl Light — Alabaster Ivory (Direction A Signature Light) */
  pearl_light: {
    id: 'pearl_light',
    name: 'Alabaster Ivory',
    shortName: 'Ivory',
    tagline: 'Warm alabaster paper & burnished bronze',
    description: 'Signature V3 light theme inspired by private banking stationery: porcelain alabaster, espresso ink, and burnished bronze.',
    mode: 'light',
    colorScheme: 'light',
    metaThemeColor: '#f6f3ed',
    swatches: ['#f6f3ed', '#fffefb', '#7a5026', '#165e41'],
    tokens: {
      bgBase: '#f6f3ed',
      bgSurface: '#fbf9f5',
      bgElevated: '#ffffff',
      bgGlass: 'rgba(255, 254, 251, 0.82)',
      bgGlassStrong: 'rgba(255, 254, 251, 0.94)',
      bgCard: '#fffefb',
      bgCardSecondary: '#f3efe7',
      bgModal: '#fffefb',
      bgOverlay: 'rgba(26, 23, 20, 0.40)',
      bgSidebar: '#faf7f2',
      bgHeader: 'rgba(246, 243, 237, 0.88)',
      bgNav: 'rgba(255, 254, 251, 0.94)',
      bgInput: '#f3efe7',
      bgSubtle: '#eee9df',
      bgPill: '#e7e0d4',
      bgHover: '#eae4d9',
      textPrimary: '#1a1714',
      textSecondary: '#433c34',
      textMuted: '#635a4f',
      textDim: '#7a7064',
      textInverse: '#fffefb',
      borderSubtle: '#e8e2d7',
      borderDefault: '#d7cfc2',
      borderStrong: '#bcae9d',
      borderCard: '#e5dfd3',
      borderGlass: 'rgba(122, 80, 38, 0.14)',
      borderHighlight: 'rgba(122, 80, 38, 0.38)',
      borderFocus: '#7a5026',
      divider: '#e7e1d6',
      accentPrimary: '#7a5026',
      accentPrimaryHover: '#5e3c1b',
      accentPrimarySoft: '#f2e8da',
      accentContrastText: '#ffffff',
      gradientAccent: 'linear-gradient(135deg, #9a6935 0%, #6b451f 100%)',
      positive: '#165e41',
      positiveSoft: '#e8f3ed',
      positiveBorder: '#b2d6c4',
      negative: '#8c2633',
      negativeSoft: '#f8ebed',
      negativeBorder: '#e2bac0',
      warning: '#8a540e',
      warningSoft: '#f9f0e0',
      warningBorder: '#e5cca0',
      info: '#234d70',
      infoSoft: '#eaf0f5',
      infoBorder: '#b7cde0',
      focusRing: '#7a5026',
      chart1: '#7a5026',
      chart2: '#165e41',
      chart3: '#234d70',
      chart4: '#8c2633',
      chart5: '#b88b58',
      chart6: '#6b635b',
      chartGrid: 'rgba(26, 23, 20, 0.08)',
      chartAxis: '#595047',
      chartTooltipBg: '#fffefb',
      chartTooltipBorder: '#d7cfc2',
      chartTooltipText: '#1a1714',
      shadowSm: '0 1px 4px rgba(26, 23, 20, 0.05)',
      cardShadow: '0 6px 20px -8px rgba(26, 23, 20, 0.08), 0 1px 3px rgba(26, 23, 20, 0.04)',
      cardShadowElevated: '0 18px 38px -14px rgba(26, 23, 20, 0.14), 0 4px 12px rgba(26, 23, 20, 0.05)',
      shadowGlow: '0 0 26px -10px rgba(122, 80, 38, 0.24)',
      gradientHero: 'linear-gradient(152deg, #fffefb 0%, #f8f4ec 58%, #f1eadf 100%)',
      gradientSurface: 'linear-gradient(180deg, #fffefb 0%, #f7f3ec 100%)',
      gradientCta: 'linear-gradient(135deg, #8c5c2d 0%, #6b451f 100%)',
      meshGradient: 'radial-gradient(at 14% 12%, rgba(122, 80, 38, 0.08) 0px, transparent 52%), radial-gradient(at 88% 82%, rgba(22, 94, 65, 0.06) 0px, transparent 50%), radial-gradient(at 72% 14%, rgba(35, 77, 112, 0.04) 0px, transparent 48%)',
      ambientGlow: 'rgba(122, 80, 38, 0.10)',
      metallicHighlight: 'linear-gradient(125deg, rgba(255, 255, 255, 0.85) 0%, rgba(255, 255, 255, 0.18) 42%, transparent 70%)',
      decorativeOrb1: 'rgba(122, 80, 38, 0.11)',
      decorativeOrb2: 'rgba(22, 94, 65, 0.08)',
      scrollbarTrack: '#ece7dd',
      scrollbarThumb: '#c6bcb0',
      scrollbarThumbHover: '#7a5026',
    },
  },

  /* 9. High-Contrast Light — Archival White (Crisp daylight ledger & forest ink) */
  high_contrast_light: {
    id: 'high_contrast_light',
    name: 'Archival White',
    shortName: 'Archival',
    tagline: 'Crisp archival white & deep forest ink',
    description: 'Maximum daylight legibility built with crisp white paper, deep forest green accents, and defined hairline borders.',
    mode: 'light',
    colorScheme: 'light',
    metaThemeColor: '#f3f4f2',
    swatches: ['#f3f4f2', '#ffffff', '#164636', '#8f1d2c'],
    tokens: {
      bgBase: '#f3f4f2',
      bgSurface: '#ffffff',
      bgElevated: '#ffffff',
      bgGlass: 'rgba(255, 255, 255, 0.92)',
      bgGlassStrong: 'rgba(255, 255, 255, 0.98)',
      bgCard: '#ffffff',
      bgCardSecondary: '#f7f8f6',
      bgModal: '#ffffff',
      bgOverlay: 'rgba(15, 20, 17, 0.48)',
      bgSidebar: '#ffffff',
      bgHeader: 'rgba(255, 255, 255, 0.96)',
      bgNav: 'rgba(255, 255, 255, 0.98)',
      bgInput: '#fafbfa',
      bgSubtle: '#eaede9',
      bgPill: '#e0e5df',
      bgHover: '#e4e8e3',
      textPrimary: '#0f1411',
      textSecondary: '#252e29',
      textMuted: '#414c45',
      textDim: '#59665e',
      textInverse: '#ffffff',
      borderSubtle: '#cfd5cf',
      borderDefault: '#9ea8a0',
      borderStrong: '#69756d',
      borderCard: '#cbd2cc',
      borderGlass: '#cbd2cc',
      borderHighlight: '#164636',
      borderFocus: '#164636',
      divider: '#cfd5cf',
      accentPrimary: '#164636',
      accentPrimaryHover: '#0f3327',
      accentPrimarySoft: '#e4efe9',
      accentContrastText: '#ffffff',
      gradientAccent: 'linear-gradient(135deg, #1d5a46 0%, #0f3327 100%)',
      positive: '#115e43',
      positiveSoft: '#ddf0e8',
      positiveBorder: '#7cc2a8',
      negative: '#8f1d2c',
      negativeSoft: '#f9e3e6',
      negativeBorder: '#de9ba4',
      warning: '#854d0e',
      warningSoft: '#fbf0d9',
      warningBorder: '#e3be76',
      info: '#0c4a6e',
      infoSoft: '#e1eff7',
      infoBorder: '#84b8d6',
      focusRing: '#164636',
      chart1: '#164636',
      chart2: '#854d0e',
      chart3: '#0c4a6e',
      chart4: '#8f1d2c',
      chart5: '#4a5d52',
      chart6: '#5c4b75',
      chartGrid: 'rgba(15, 20, 17, 0.13)',
      chartAxis: '#414c45',
      chartTooltipBg: '#ffffff',
      chartTooltipBorder: '#59665e',
      chartTooltipText: '#0f1411',
      shadowSm: '0 1px 3px rgba(15, 20, 17, 0.08)',
      cardShadow: '0 3px 12px rgba(15, 20, 17, 0.08)',
      cardShadowElevated: '0 14px 28px -8px rgba(15, 20, 17, 0.16)',
      shadowGlow: '0 0 20px -8px rgba(22, 70, 54, 0.25)',
      gradientHero: 'linear-gradient(155deg, #ffffff 0%, #eef2ef 100%)',
      gradientSurface: 'linear-gradient(180deg, #ffffff 0%, #f4f6f4 100%)',
      gradientCta: 'linear-gradient(135deg, #1a5441 0%, #10382b 100%)',
      meshGradient: 'radial-gradient(at 15% 10%, rgba(22, 70, 54, 0.06) 0px, transparent 50%), radial-gradient(at 88% 85%, rgba(133, 77, 14, 0.04) 0px, transparent 48%)',
      ambientGlow: 'rgba(22, 70, 54, 0.08)',
      metallicHighlight: 'linear-gradient(125deg, rgba(255, 255, 255, 0.92) 0%, transparent 60%)',
      decorativeOrb1: 'rgba(22, 70, 54, 0.09)',
      decorativeOrb2: 'rgba(133, 77, 14, 0.06)',
      scrollbarTrack: '#e2e6e2',
      scrollbarThumb: '#69756d',
      scrollbarThumbHover: '#252e29',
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
const VALID_NAVIGATION_STYLES = new Set<string>(['classic', 'floating', 'elevated', 'compact']);
const VALID_PRIMARY_NAV_DESTS = new Set<string>(DEFAULT_PRIMARY_NAV_DESTINATIONS);
const VALID_QUICK_ACTION_TABS = new Set<string>(DEFAULT_QUICK_ACTION_ORDER);
const VALID_REPORTING_PERIODS = new Set<string>(['1M', '3M', '6M', '1Y', 'ALL']);
const VALID_LAUNCH_MODES = new Set<string>(['cinematic', 'signature', 'minimal', 'instant']);
const FORBIDDEN_PROTO_KEYS = new Set<string>(['__proto__', 'constructor', 'prototype']);

/** Sanitizes mobile primary dock destinations: always preserves 'home' & 'cashflow', no duplicates. */
export function sanitizePrimaryNavDestinations(raw: unknown): PrimaryNavDestKey[] {
  if (!Array.isArray(raw)) return [...DEFAULT_PRIMARY_NAV_DESTINATIONS];
  const deduped: PrimaryNavDestKey[] = [];
  for (const entry of raw) {
    if (
      typeof entry === 'string' &&
      VALID_PRIMARY_NAV_DESTS.has(entry) &&
      !deduped.includes(entry as PrimaryNavDestKey)
    ) {
      deduped.push(entry as PrimaryNavDestKey);
    }
  }
  if (!deduped.includes('home')) deduped.unshift('home');
  if (!deduped.includes('cashflow')) deduped.push('cashflow');
  return deduped.length >= 2 ? deduped : [...DEFAULT_PRIMARY_NAV_DESTINATIONS];
}

/** Sanitizes Quick Update tab ordering: ensures all 5 tabs appear exactly once. */
export function sanitizeQuickActionOrder(raw: unknown): QuickActionTabKey[] {
  if (!Array.isArray(raw)) return [...DEFAULT_QUICK_ACTION_ORDER];
  const ordered: QuickActionTabKey[] = [];
  for (const entry of raw) {
    if (
      typeof entry === 'string' &&
      VALID_QUICK_ACTION_TABS.has(entry) &&
      !ordered.includes(entry as QuickActionTabKey)
    ) {
      ordered.push(entry as QuickActionTabKey);
    }
  }
  for (const fallback of DEFAULT_QUICK_ACTION_ORDER) {
    if (!ordered.includes(fallback)) ordered.push(fallback);
  }
  return ordered;
}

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

  const navigationStyle: NavigationStyleId =
    hasOwn('navigationStyle') &&
    typeof obj.navigationStyle === 'string' &&
    VALID_NAVIGATION_STYLES.has(obj.navigationStyle)
      ? (obj.navigationStyle as NavigationStyleId)
      : (DEFAULT_APPEARANCE_PREFERENCES.navigationStyle as NavigationStyleId);

  const showNavLabels =
    hasOwn('showNavLabels') && typeof obj.showNavLabels === 'boolean'
      ? obj.showNavLabels
      : Boolean(DEFAULT_APPEARANCE_PREFERENCES.showNavLabels);

  const primaryNavDestinations = hasOwn('primaryNavDestinations')
    ? sanitizePrimaryNavDestinations(obj.primaryNavDestinations)
    : [...DEFAULT_PRIMARY_NAV_DESTINATIONS];

  const quickActionOrder = hasOwn('quickActionOrder')
    ? sanitizeQuickActionOrder(obj.quickActionOrder)
    : [...DEFAULT_QUICK_ACTION_ORDER];

  const defaultReportingPeriod: DefaultReportingPeriodId =
    hasOwn('defaultReportingPeriod') &&
    typeof obj.defaultReportingPeriod === 'string' &&
    VALID_REPORTING_PERIODS.has(obj.defaultReportingPeriod)
      ? (obj.defaultReportingPeriod as DefaultReportingPeriodId)
      : '6M';

  const launchMode: LaunchModeId =
    hasOwn('launchMode') &&
    typeof obj.launchMode === 'string' &&
    VALID_LAUNCH_MODES.has(obj.launchMode)
      ? (obj.launchMode as LaunchModeId)
      : 'cinematic';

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
    navigationStyle,
    showNavLabels,
    primaryNavDestinations,
    quickActionOrder,
    defaultReportingPeriod,
    launchMode,
    privacyMode,
  };
}

/** Strips device-local privacy state before storing in portable backups/settings. */
export function extractPortableAppearance(prefs: AppearancePreferences): PortableAppearancePreferences {
  const clean = sanitizeAppearancePreferences(prefs, { preservePrivacy: false });
  const { privacyMode: _ignored, ...portable } = clean;
  return portable;
}

export interface CustomAccentAuditResult {
  valid: boolean;
  normalizedHex: string | null;
  buttonInk: '#ffffff' | '#070b14';
  buttonContrast: number;
  surfaceContrast: number;
  baseContrast: number;
  passesButtonAA: boolean;
  passesSurfaceUI: boolean;
  warnings: string[];
}

/**
 * Evaluates a custom accent hex against the active theme surfaces for WCAG readability,
 * extreme lightness/darkness, and high saturation without altering status semantics.
 */
export function auditCustomAccent(rawHex: string, theme: ThemeDefinition): CustomAccentAuditResult {
  const normalizedHex = sanitizeHexColor(rawHex);
  if (!normalizedHex) {
    return {
      valid: false,
      normalizedHex: null,
      buttonInk: '#ffffff',
      buttonContrast: 0,
      surfaceContrast: 0,
      baseContrast: 0,
      passesButtonAA: false,
      passesSurfaceUI: false,
      warnings: ['Enter a valid 6-digit hex color such as #8a5d2e or #2c5282.'],
    };
  }

  const buttonInk = pickAccessibleTextColor(normalizedHex);
  const buttonContrast = getContrastRatio(buttonInk, normalizedHex);
  const surfaceContrast = getContrastRatio(normalizedHex, theme.tokens.bgCard);
  const baseContrast = getContrastRatio(normalizedHex, theme.tokens.bgBase);
  const [r, g, b] = hexToRgb(normalizedHex);
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const delta = max - min;
  const l = (max + min) / 2;
  const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));

  const warnings: string[] = [];
  if (l > 0.88) {
    warnings.push('Very light accent: dark button ink is auto-selected for legibility.');
  } else if (l < 0.14) {
    warnings.push('Very dark accent: subtle borders and focus rings will fall back to the theme highlight on dark surfaces.');
  }
  if (saturation > 0.9 && l > 0.35 && l < 0.72) {
    warnings.push('High saturation: positive/negative status indicators remain locked to semantic tokens for financial clarity.');
  }
  if (surfaceContrast < 3.0) {
    warnings.push(`Low contrast (${surfaceContrast.toFixed(2)}:1) against card surface; focus ring uses a high-contrast fallback.`);
  }

  return {
    valid: true,
    normalizedHex,
    buttonInk,
    buttonContrast,
    surfaceContrast,
    baseContrast,
    passesButtonAA: buttonContrast >= 4.5,
    passesSurfaceUI: surfaceContrast >= 3.0,
    warnings,
  };
}

/**
 * Serializes a strictly allowlisted portable appearance preferences JSON file.
 * Excludes device-local privacyMode, financial records, and all security credentials.
 */
export function exportPortableAppearanceJson(prefs: AppearancePreferences): string {
  const portable = extractPortableAppearance(prefs);
  return JSON.stringify(
    {
      format: 'afinity-appearance-preferences',
      schemaVersion: APPEARANCE_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      preferences: portable,
    },
    null,
    2
  );
}

/**
 * Validates an untrusted imported appearance JSON string against a strict allowlist.
 * Rejects malformed JSON, prototype pollution keys, and non-preference payloads.
 */
export function importPortableAppearanceJson(
  rawJson: string
): { ok: true; preferences: PortableAppearancePreferences; warnings: string[] } | { ok: false; error: string } {
  if (typeof rawJson !== 'string' || !rawJson.trim()) {
    return { ok: false, error: 'Appearance file is empty.' };
  }
  if (rawJson.length > 64_000) {
    return { ok: false, error: 'Appearance file exceeds the 64 KB safety limit.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson, (key, value) => {
      if (FORBIDDEN_PROTO_KEYS.has(key)) {
        throw new Error(`Unsafe key "${key}" rejected.`);
      }
      return value;
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON syntax.';
    return { ok: false, error: `Could not parse appearance JSON: ${msg}` };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Appearance payload must be a JSON object.' };
  }

  const envelope = parsed as Record<string, unknown>;
  const rawPrefs =
    Object.prototype.hasOwnProperty.call(envelope, 'preferences') &&
    envelope.preferences &&
    typeof envelope.preferences === 'object' &&
    !Array.isArray(envelope.preferences)
      ? (envelope.preferences as Record<string, unknown>)
      : envelope;

  // Require at least one recognized appearance key so arbitrary JSON is rejected
  const recognizedKeys = new Set<string>([
    'themeId',
    'accentPreset',
    'customAccentHex',
    'fontFamily',
    'fontScale',
    'density',
    'cardStyle',
    'cardRadius',
    'numberDisplayMode',
    'numberingSystem',
    'numberDecimals',
    'showChartGrid',
    'showChartLegend',
    'chartPaletteMode',
    'animations',
    'effectIntensity',
    'navigationStyle',
    'showNavLabels',
    'primaryNavDestinations',
    'quickActionOrder',
    'defaultReportingPeriod',
  ]);

  const foundKeys = Object.keys(rawPrefs).filter((k) => recognizedKeys.has(k));
  if (foundKeys.length === 0) {
    return { ok: false, error: 'No recognized Afinity appearance preferences found in this file.' };
  }

  const warnings: string[] = [];
  const ignoredSecretOrLocal = Object.keys(rawPrefs).filter((k) => !recognizedKeys.has(k) && k !== 'version');
  if (ignoredSecretOrLocal.length > 0) {
    warnings.push(`Ignored unsupported or device-local fields: ${ignoredSecretOrLocal.slice(0, 5).join(', ')}.`);
  }

  const clean = sanitizeAppearancePreferences(rawPrefs, { preservePrivacy: false });
  return {
    ok: true,
    preferences: extractPortableAppearance(clean),
    warnings,
  };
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
  root.setAttribute('data-nav-style', safe.navigationStyle || 'floating');
  root.setAttribute('data-nav-labels', safe.showNavLabels === false ? 'hidden' : 'visible');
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

/** Returns clean default appearance preferences (preserving navigation & reporting prefs). */
export function resetAppearancePreferences(options?: {
  preservePrivacy?: boolean;
  currentPrivacy?: boolean;
  current?: AppearancePreferences;
}): AppearancePreferences {
  const base = options?.current;
  return {
    ...DEFAULT_APPEARANCE_PREFERENCES,
    navigationStyle: base?.navigationStyle ?? DEFAULT_APPEARANCE_PREFERENCES.navigationStyle,
    showNavLabels: base?.showNavLabels ?? DEFAULT_APPEARANCE_PREFERENCES.showNavLabels,
    primaryNavDestinations: base?.primaryNavDestinations
      ? sanitizePrimaryNavDestinations(base.primaryNavDestinations)
      : [...DEFAULT_PRIMARY_NAV_DESTINATIONS],
    quickActionOrder: base?.quickActionOrder
      ? sanitizeQuickActionOrder(base.quickActionOrder)
      : [...DEFAULT_QUICK_ACTION_ORDER],
    defaultReportingPeriod: base?.defaultReportingPeriod ?? DEFAULT_APPEARANCE_PREFERENCES.defaultReportingPeriod,
    privacyMode: options?.preservePrivacy ? Boolean(options.currentPrivacy) : false,
  };
}

/** Resets ONLY navigation style, dock labels, destination visibility, and quick-action order. */
export function resetNavigationPreferences(current: AppearancePreferences): AppearancePreferences {
  return {
    ...current,
    navigationStyle: DEFAULT_APPEARANCE_PREFERENCES.navigationStyle,
    showNavLabels: DEFAULT_APPEARANCE_PREFERENCES.showNavLabels,
    primaryNavDestinations: [...DEFAULT_PRIMARY_NAV_DESTINATIONS],
    quickActionOrder: [...DEFAULT_QUICK_ACTION_ORDER],
  };
}

/** Resets all supported non-financial settings (appearance + navigation + reporting prefs). */
export function resetSupportedSettingsOnly(options?: {
  preservePrivacy?: boolean;
  currentPrivacy?: boolean;
}): AppearancePreferences {
  return {
    ...DEFAULT_APPEARANCE_PREFERENCES,
    primaryNavDestinations: [...DEFAULT_PRIMARY_NAV_DESTINATIONS],
    quickActionOrder: [...DEFAULT_QUICK_ACTION_ORDER],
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
