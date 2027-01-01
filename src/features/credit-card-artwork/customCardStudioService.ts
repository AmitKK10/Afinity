/**
 * AFINITY — CC 02: Independent Custom Credit Card Design Studio Service
 *
 * Strictly separates:
 * 1. Actual financial card identity (issuer, cardName, network, limits, balances, group, settlement bank)
 * 2. Decorative visual background artwork & custom studio settings
 *
 * Applying an SBI-inspired background to an ICICI Sapphiro card NEVER overwrites
 * the ICICI issuer, Sapphiro name, network, or any financial metadata, and NEVER leaks SBI branding.
 */

import { db } from '../../services/db';
import type { CreditCard, SavedCustomCardDesign } from '../../types';
import type { CardDesignDefinition, CardNetworkId } from './types';
import { CARD_DESIGN_CATALOG } from './cardDesignCatalog';
import { resolveCardArtworkMatch } from './artworkMatcher';

export type CardStudioMode = 'original_product' | 'background_only' | 'custom_design' | 'minimal_card';
export type CardStudioConfig = NonNullable<CreditCard['cardStudioConfig']>;
export type StudioPatternId = NonNullable<CardStudioConfig['patternId']>;

const LOCAL_PRESETS_KEY = 'afinity_custom_card_designs';

export const STUDIO_PATTERNS: Array<{ id: StudioPatternId; label: string }> = [
  { id: 'none', label: 'Solid / Clean' },
  { id: 'fine_lines', label: 'Fine Lines' },
  { id: 'facets', label: 'Crystal Facets' },
  { id: 'diagonal', label: 'Diagonal Sheen' },
  { id: 'dots', label: 'Micro Dots' },
  { id: 'grid', label: 'Architectural Grid' },
  { id: 'waves', label: 'Fluid Waves' },
  { id: 'orbit', label: 'Orbit Rings' },
  { id: 'metallic_brush', label: 'Brushed Metal' },
];

export const STUDIO_GRADIENTS: Array<{ id: NonNullable<CardStudioConfig['gradientDirection']>; label: string; css: string }> = [
  { id: 'to-br', label: '↘ Diag', css: '135deg' },
  { id: 'to-tr', label: '↗ Rise', css: '45deg' },
  { id: 'to-r', label: '→ Horiz', css: '90deg' },
  { id: 'to-b', label: '↓ Vert', css: '180deg' },
  { id: 'radial', label: '◉ Radial', css: 'radial' },
];

/** Clean brand-free background library presets + AMOLED / Metallic / Editorial swatches */
export interface BrandFreeBackgroundPreset {
  id: string;
  name: string;
  category: 'solid' | 'gradient' | 'metallic' | 'geometric' | 'minimal' | 'amoled';
  colorFamily: 'black' | 'blue' | 'orange' | 'red' | 'purple' | 'green' | 'silver' | 'gold' | 'multicolor';
  primaryColor: string;
  secondaryColor: string;
  gradientDirection: NonNullable<CardStudioConfig['gradientDirection']>;
  patternId: StudioPatternId;
  textColor: string;
  orientation: 'horizontal' | 'vertical';
  inspiredByIssuer?: string;
}

export const BRAND_FREE_BACKGROUNDS: BrandFreeBackgroundPreset[] = [
  {
    id: 'bf_amoled_obsidian',
    name: 'AMOLED Obsidian',
    category: 'amoled',
    colorFamily: 'black',
    primaryColor: '#000000',
    secondaryColor: '#121212',
    gradientDirection: 'to-br',
    patternId: 'metallic_brush',
    textColor: '#f8fafc',
    orientation: 'horizontal',
  },
  {
    id: 'bf_titanium_bronze',
    name: 'Titanium Bronze',
    category: 'metallic',
    colorFamily: 'gold',
    primaryColor: '#1b1713',
    secondaryColor: '#3a2c1e',
    gradientDirection: 'to-br',
    patternId: 'fine_lines',
    textColor: '#f5eadb',
    orientation: 'horizontal',
  },
  {
    id: 'bf_sapphire_cobalt_facets',
    name: 'Sapphire Facets (Brand-Free)',
    category: 'geometric',
    colorFamily: 'blue',
    primaryColor: '#0b2559',
    secondaryColor: '#1d4ed8',
    gradientDirection: 'to-br',
    patternId: 'facets',
    textColor: '#ffffff',
    orientation: 'horizontal',
    inspiredByIssuer: 'ICICI',
  },
  {
    id: 'bf_royal_electric_blue',
    name: 'Electric Cashback Blue (Brand-Free)',
    category: 'gradient',
    colorFamily: 'blue',
    primaryColor: '#0f2b6d',
    secondaryColor: '#2563eb',
    gradientDirection: 'to-tr',
    patternId: 'orbit',
    textColor: '#ffffff',
    orientation: 'horizontal',
    inspiredByIssuer: 'SBI Card',
  },
  {
    id: 'bf_sunset_ember_violet',
    name: 'Ember to Violet (Brand-Free)',
    category: 'gradient',
    colorFamily: 'orange',
    primaryColor: '#e85d04',
    secondaryColor: '#5b21b6',
    gradientDirection: 'to-br',
    patternId: 'fine_lines',
    textColor: '#ffffff',
    orientation: 'horizontal',
    inspiredByIssuer: 'HDFC',
  },
  {
    id: 'bf_burgundy_velvet',
    name: 'Burgundy Reserve',
    category: 'metallic',
    colorFamily: 'red',
    primaryColor: '#3b0a1a',
    secondaryColor: '#7f1d3a',
    gradientDirection: 'to-br',
    patternId: 'diagonal',
    textColor: '#fef2f2',
    orientation: 'horizontal',
    inspiredByIssuer: 'Axis Bank',
  },
  {
    id: 'bf_emerald_private',
    name: 'Emerald Private Wealth',
    category: 'gradient',
    colorFamily: 'green',
    primaryColor: '#064e3b',
    secondaryColor: '#0f766e',
    gradientDirection: 'to-br',
    patternId: 'waves',
    textColor: '#ecfdf5',
    orientation: 'horizontal',
  },
  {
    id: 'bf_platinum_silver',
    name: 'Brushed Platinum',
    category: 'metallic',
    colorFamily: 'silver',
    primaryColor: '#cbd5e1',
    secondaryColor: '#f1f5f9',
    gradientDirection: 'to-tr',
    patternId: 'metallic_brush',
    textColor: '#0f172a',
    orientation: 'horizontal',
  },
  {
    id: 'bf_midnight_plum_vertical',
    name: 'Midnight Plum Vertical',
    category: 'gradient',
    colorFamily: 'purple',
    primaryColor: '#1e1038',
    secondaryColor: '#4c1d95',
    gradientDirection: 'to-b',
    patternId: 'dots',
    textColor: '#f5f3ff',
    orientation: 'vertical',
  },
  {
    id: 'bf_minimal_ivory',
    name: 'Minimal Alabaster',
    category: 'minimal',
    colorFamily: 'silver',
    primaryColor: '#f6f3ed',
    secondaryColor: '#e7e0d2',
    gradientDirection: 'to-br',
    patternId: 'none',
    textColor: '#1f1a16',
    orientation: 'horizontal',
  },
  {
    id: 'bf_graphite_solid',
    name: 'Matte Graphite',
    category: 'solid',
    colorFamily: 'black',
    primaryColor: '#1f2328',
    secondaryColor: '#1f2328',
    gradientDirection: 'to-br',
    patternId: 'grid',
    textColor: '#f3f4f6',
    orientation: 'horizontal',
  },
];

// ── Relative Luminance & Accessible Contrast ──────────────────────────────────

function hexToRgb(hex: string): [number, number, number] | null {
  const m = (hex || '').trim().match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
  if (!m) return null;
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
}

export function getRelativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0.1;
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = getRelativeLuminance(hexA);
  const l2 = getRelativeLuminance(hexB);
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

export function pickReadableCardTextColor(primaryHex: string, secondaryHex?: string): '#ffffff' | '#0f172a' {
  const l1 = getRelativeLuminance(primaryHex);
  const l2 = secondaryHex ? getRelativeLuminance(secondaryHex) : l1;
  const avg = (l1 + l2) / 2;
  return avg > 0.45 ? '#0f172a' : '#ffffff';
}

export function buildCardBackgroundStyle(config?: CardStudioConfig | null, fallbackPrimary = '#1b1713', fallbackSecondary = '#3a2c1e'): string {
  const p = config?.primaryColor || fallbackPrimary;
  const s = config?.secondaryColor || fallbackSecondary;
  const dir = config?.gradientDirection || 'to-br';
  if (dir === 'radial') {
    return `radial-gradient(circle at 25% 20%, ${s} 0%, ${p} 78%)`;
  }
  const angle = STUDIO_GRADIENTS.find((g) => g.id === dir)?.css || '135deg';
  return `linear-gradient(${angle}, ${p} 0%, ${s} 100%)`;
}

export function buildPatternOverlayCss(patternId: StudioPatternId | undefined, intensity = 40, isLightText = true): string {
  const alpha = Math.max(0, Math.min(100, intensity)) / 100;
  if (!patternId || patternId === 'none' || alpha <= 0) return 'none';
  const stroke = isLightText ? `rgba(255,255,255,${(alpha * 0.22).toFixed(3)})` : `rgba(15,23,42,${(alpha * 0.16).toFixed(3)})`;
  switch (patternId) {
    case 'fine_lines':
      return `repeating-linear-gradient(125deg, ${stroke} 0px, ${stroke} 1px, transparent 1px, transparent 10px)`;
    case 'diagonal':
      return `repeating-linear-gradient(-45deg, ${stroke} 0px, ${stroke} 6px, transparent 6px, transparent 18px)`;
    case 'dots':
      return `radial-gradient(${stroke} 1.2px, transparent 1.2px)`;
    case 'grid':
      return `linear-gradient(${stroke} 1px, transparent 1px), linear-gradient(90deg, ${stroke} 1px, transparent 1px)`;
    case 'facets':
      return `linear-gradient(115deg, ${stroke} 25%, transparent 25%), linear-gradient(245deg, ${stroke} 25%, transparent 25%)`;
    case 'waves':
      return `radial-gradient(ellipse at 20% 100%, ${stroke} 0%, transparent 55%), radial-gradient(ellipse at 85% 0%, ${stroke} 0%, transparent 50%)`;
    case 'orbit':
      return `radial-gradient(circle at 82% 28%, transparent 18%, ${stroke} 19%, transparent 20%, transparent 32%, ${stroke} 33%, transparent 34%)`;
    case 'metallic_brush':
      return `repeating-linear-gradient(90deg, ${stroke} 0px, transparent 1px, transparent 3px)`;
    default:
      return 'none';
  }
}

/**
 * Identity-preserving studio resolution:
 * Returns BOTH the resolved decorative artwork AND the untouched financial card identity.
 */
export interface ResolvedStudioCardPresentation {
  mode: CardStudioMode;
  /** Real financial identity — NEVER mutated by background presets */
  actualIssuer: string;
  actualCardName: string;
  actualNetwork: CardNetworkId;
  actualLast4: string;
  /** Original CC 01 matched design (when in original_product mode) */
  originalDesign: CardDesignDefinition;
  /** Optional borrowed background design (colors/gradient ONLY — issuer branding stripped!) */
  borrowedBackgroundPalette?: {
    primaryColor: string;
    secondaryColor: string;
    textColor: string;
    patternId: StudioPatternId;
    gradientDirection: NonNullable<CardStudioConfig['gradientDirection']>;
    sourceName: string;
  };
  effectiveConfig: CardStudioConfig;
}

function normalizeNetwork(raw?: string): CardNetworkId {
  const n = (raw || '').toLowerCase();
  if (n.includes('master')) return 'mastercard';
  if (n.includes('rupay')) return 'rupay';
  if (n.includes('amex') || n.includes('american')) return 'amex';
  if (n.includes('diner')) return 'diners';
  if (n.includes('visa')) return 'visa';
  return 'none';
}

export function resolveCardStudioPresentation(
  card: Pick<
    CreditCard,
    | 'issuer'
    | 'bankName'
    | 'cardName'
    | 'cardNetwork'
    | 'lastFourDigits'
    | 'last4'
    | 'cardSkinId'
    | 'cardVariant'
    | 'cardStudioConfig'
  >
): ResolvedStudioCardPresentation {
  const actualIssuer = card.issuer || card.bankName || 'Credit Card';
  const actualCardName = card.cardName || 'Card';
  const actualNetwork = normalizeNetwork(card.cardNetwork);
  const actualLast4 = (card.lastFourDigits || card.last4 || '').slice(-4);

  const match = resolveCardArtworkMatch({
    issuer: actualIssuer,
    bankName: card.bankName,
    cardName: actualCardName,
    cardNetwork: card.cardNetwork,
    cardSkinId: card.cardSkinId,
    cardVariant: card.cardVariant,
  });

  const cfg = card.cardStudioConfig;
  const mode: CardStudioMode = cfg?.mode || 'original_product';

  let borrowedBackgroundPalette: ResolvedStudioCardPresentation['borrowedBackgroundPalette'];

  if (mode === 'background_only' && cfg?.backgroundPresetId) {
    const bf = BRAND_FREE_BACKGROUNDS.find((p) => p.id === cfg.backgroundPresetId);
    if (bf) {
      borrowedBackgroundPalette = {
        primaryColor: bf.primaryColor,
        secondaryColor: bf.secondaryColor,
        textColor: bf.textColor,
        patternId: bf.patternId,
        gradientDirection: bf.gradientDirection,
        sourceName: bf.name,
      };
    } else {
      const cat = CARD_DESIGN_CATALOG.find((d) => d.id === cfg.backgroundPresetId);
      if (cat) {
        // Borrow ONLY color/palette from the chosen card — NEVER its issuer name or logo!
        borrowedBackgroundPalette = {
          primaryColor: cat.palette.base,
          secondaryColor: cat.palette.secondary,
          textColor: pickReadableCardTextColor(cat.palette.base, cat.palette.secondary),
          patternId: 'facets',
          gradientDirection: 'to-br',
          sourceName: `${cat.displayLabel} (palette only)`,
        };
      }
    }
  }

  return {
    mode,
    actualIssuer,
    actualCardName,
    actualNetwork,
    actualLast4,
    originalDesign: match.design,
    borrowedBackgroundPalette,
    effectiveConfig: {
      mode,
      showIssuerBranding: cfg?.showIssuerBranding ?? true,
      showProductName: cfg?.showProductName ?? true,
      showNetworkLogo: cfg?.showNetworkLogo ?? true,
      showChip: cfg?.showChip ?? true,
      showContactless: cfg?.showContactless ?? true,
      showMaskedNumber: cfg?.showMaskedNumber ?? true,
      orientation: cfg?.orientation || 'horizontal',
      cornerRadius: cfg?.cornerRadius || 'rounded',
      textureIntensity: cfg?.textureIntensity ?? 38,
      ...cfg,
    },
  };
}

// ── Saved Custom Presets CRUD (UserSettings + localStorage fallback) ──────────

function readLocalPresets(): SavedCustomCardDesign[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(LOCAL_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalPresets(list: SavedCustomCardDesign[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(LOCAL_PRESETS_KEY, JSON.stringify(list));
  } catch {
    // ignore quota error
  }
}

export async function getSavedCustomCardDesigns(): Promise<SavedCustomCardDesign[]> {
  try {
    const settings = await db.settings.get('user_settings');
    if (settings?.customCardDesigns) return settings.customCardDesigns;
  } catch {
    // fallback below
  }
  return readLocalPresets();
}

export async function saveCustomCardDesign(
  preset: Omit<SavedCustomCardDesign, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<SavedCustomCardDesign> {
  const now = new Date().toISOString();
  const cleanName = (preset.name || '').trim();
  if (!cleanName) throw new Error('Design preset name is required.');

  const list = [...(await getSavedCustomCardDesigns())];
  const idx = preset.id ? list.findIndex((p) => p.id === preset.id) : -1;
  const saved: SavedCustomCardDesign =
    idx >= 0
      ? { ...list[idx], ...preset, name: cleanName, updatedAt: now }
      : {
          ...preset,
          id: preset.id || `custom_card_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          name: cleanName,
          createdAt: now,
          updatedAt: now,
        };

  if (idx >= 0) list[idx] = saved;
  else list.unshift(saved);

  writeLocalPresets(list);
  const settings = await db.settings.get('user_settings');
  if (settings) {
    await db.settings.put({ ...settings, customCardDesigns: list });
  }
  return saved;
}

export async function duplicateCustomCardDesign(id: string): Promise<SavedCustomCardDesign> {
  const list = await getSavedCustomCardDesigns();
  const src = list.find((p) => p.id === id);
  if (!src) throw new Error('Preset not found.');
  return saveCustomCardDesign({
    ...src,
    id: undefined,
    name: `${src.name} (Copy)`,
  });
}

export async function deleteCustomCardDesignSafely(id: string): Promise<void> {
  const allCards = await db.creditCards.toArray();
  const inUse = allCards.some((c) => c.cardStudioConfig?.savedDesignId === id);
  if (inUse) {
    throw new Error('This custom design is currently used by a card. Restore that card’s artwork before deleting the preset.');
  }
  const next = (await getSavedCustomCardDesigns()).filter((p) => p.id !== id);
  writeLocalPresets(next);
  const settings = await db.settings.get('user_settings');
  if (settings) {
    await db.settings.put({ ...settings, customCardDesigns: next });
  }
}

/**
 * Pure helper proving financial identity fields are untouched when applying visual studio settings.
 */
export function applyCardStudioConfigOnly(
  card: CreditCard,
  studioConfig: CardStudioConfig | undefined,
  customArtwork?: { dataUrl?: string; fit?: 'cover' | 'contain'; bg?: string }
): CreditCard {
  return {
    ...card,
    // Financial identity explicitly preserved
    issuer: card.issuer,
    bankName: card.bankName,
    cardName: card.cardName,
    cardNetwork: card.cardNetwork,
    creditLimit: card.creditLimit,
    outstanding: card.outstanding,
    outstandingBalance: card.outstandingBalance,
    creditLimitGroupId: card.creditLimitGroupId,
    sharedLimitGroupId: card.sharedLimitGroupId,
    paymentBankAccountId: card.paymentBankAccountId,
    autoPay: card.autoPay,
    isAutoPayEnabled: card.isAutoPayEnabled,
    // Only visual studio fields change
    cardStudioConfig: studioConfig ? { ...studioConfig, updatedAt: new Date().toISOString() } : undefined,
    customArtworkDataUrl: customArtwork !== undefined ? customArtwork.dataUrl : card.customArtworkDataUrl,
    customArtworkFit: customArtwork !== undefined ? customArtwork.fit : card.customArtworkFit,
    customArtworkBg: customArtwork !== undefined ? customArtwork.bg : card.customArtworkBg,
  };
}
