/**
 * Deterministic Credit Card Artwork Auto-Matcher (CC 01)
 * Resolves existing CreditCard records to authentic physical card skins
 * WITHOUT mutating financial records, limits, balances, or IDs.
 */

import type { CreditCard } from '../../types';
import { CARD_DESIGN_CATALOG, CARD_DESIGN_MAP } from './cardDesignCatalog';
import type { CardArtworkMatchResult, CardDesignDefinition, CardNetworkId } from './types';

/** Backward-compatible mapping from legacy `cardVariant` preset IDs to CC 01 skin IDs */
export const LEGACY_PRESET_TO_SKIN: Record<string, string> = {
  amazon_pay_icici: 'icici_amazon_pay_current',
  icici_sapphiro: 'icici_sapphiro_mastercard',
  icici_sapphiro_rupay: 'icici_sapphiro_rupay',
  icici_rubyx: 'icici_rubyx_mastercard',
  icici_rubyx_mastercard: 'icici_rubyx_mastercard',
  icici_rubyx_amex: 'icici_rubyx_amex',
  icici_coral: 'icici_coral_classic',
  icici_coral_rupay: 'icici_coral_rupay',
  icici_hpcl_super_saver: 'icici_hpcl_super_saver',
  icici_emeralde: 'icici_emeralde',
  icici_platinum: 'icici_platinum_chip',
  icici_makemytrip: 'icici_makemytrip_signature',
  hdfc_swiggy: 'hdfc_swiggy_mastercard_world',
  hdfc_moneyback: 'hdfc_moneyback_plus_rupay',
  hdfc_moneyback_plus: 'hdfc_moneyback_plus_rupay',
  hdfc_freedom: 'hdfc_freedom',
  hdfc_tata_neu_infinity: 'hdfc_tata_neu_infinity_rupay',
  hdfc_tata_neu_plus: 'hdfc_tata_neu_plus_rupay',
  hdfc_infinia: 'hdfc_infinia_metal',
  hdfc_regalia_gold: 'hdfc_regalia_gold',
  hdfc_millennia: 'hdfc_millennia',
  hdfc_diners_black: 'hdfc_diners_club_black',
  sbi_cashback: 'sbi_cashback_visa',
  sbi_simplyclick: 'sbi_simplyclick_visa',
  sbi_simplysave: 'sbi_simplysave_rupay',
  sbi_bpcl_octane: 'sbi_bpcl_octane',
  sbi_prime: 'sbi_prime',
  sbi_elite: 'sbi_elite',
  sbi_aurum: 'sbi_aurum',
  sbi_phonepe_black: 'sbi_phonepe_select_black',
  sbi_phonepe_purple: 'sbi_phonepe_purple',
  axis_airtel: 'axis_airtel',
  axis_magnus: 'axis_magnus_burgundy',
  axis_atlas: 'axis_atlas',
  axis_flipkart: 'axis_flipkart',
  axis_ace: 'axis_ace',
  axis_neo: 'axis_neo',
  axis_myzone: 'axis_myzone',
  axis_select: 'axis_select',
  axis_rewards: 'axis_rewards',
  kotak_white: 'kotak_white_reserve',
  kotak_league: 'kotak_league_platinum',
  kotak_mojo: 'kotak_mojo_platinum',
  kotak_811: 'kotak_811_dream_different',
  idfc_first_wealth: 'idfc_first_wealth',
  idfc_first_select: 'idfc_first_select',
  idfc_first_millennia: 'idfc_first_millennia',
  idfc_first_classic: 'idfc_first_classic',
  idfc_first_swyp: 'idfc_first_swyp',
  indusind_legend: 'indusind_legend',
  indusind_pinnacle: 'indusind_pinnacle',
  indusind_tiger: 'indusind_tiger',
  indusind_nexxt: 'indusind_nexxt',
  rbl_world_safari: 'rbl_world_safari',
  rbl_shoprite: 'rbl_shoprite',
  rbl_play: 'rbl_play',
  rbl_bankbazaar_savemax_pro: 'rbl_bankbazaar_savemax_pro',
  federal_celesta: 'federal_celesta',
  federal_scapia: 'federal_scapia',
  federal_fi: 'ref_fi_visa_debit',
  onecard_metal: 'federal_onecard_metal',
  yes_marquee: 'yes_marquee',
  yes_reserv: 'yes_reserv',
  yes_bankbazaar_finbooster: 'yes_bankbazaar_finbooster',
  amex_platinum_metal: 'amex_platinum_metal',
  amex_platinum_travel: 'amex_platinum_travel',
  amex_mrcc: 'amex_mrcc',
  amex_smartearn: 'amex_smartearn_navy',
  amex_gold: 'amex_gold_charge',
};

function normalize(s?: string | null): string {
  return (s || '')
    .toLowerCase()
    .replace(/[^a-z0-9+]+/g, ' ')
    .trim();
}

function normalizeNetwork(net?: string | null): CardNetworkId | null {
  const n = normalize(net);
  if (!n) return null;
  if (n.includes('amex') || n.includes('american express')) return 'amex';
  if (n.includes('master')) return 'mastercard';
  if (n.includes('rupay')) return 'rupay';
  if (n.includes('diners')) return 'diners';
  if (n.includes('visa')) return 'visa';
  return null;
}

const GENERIC_FALLBACK = CARD_DESIGN_MAP.generic_obsidian;

function safeFallbackForIssuer(issuerText: string): CardDesignDefinition {
  const i = normalize(issuerText);
  if (i.includes('icici') || i.includes('axis') || i.includes('kotak') || i.includes('hsbc') || i.includes('pnb')) {
    return CARD_DESIGN_MAP.generic_burgundy || GENERIC_FALLBACK;
  }
  if (i.includes('hdfc') || i.includes('sbi') || i.includes('bandhan') || i.includes('yes') || i.includes('rbl') || i.includes('canara') || i.includes('union')) {
    return CARD_DESIGN_MAP.generic_sapphire || GENERIC_FALLBACK;
  }
  if (i.includes('scapia') || i.includes('stanchart') || i.includes('standard chartered')) {
    return CARD_DESIGN_MAP.generic_emerald || GENERIC_FALLBACK;
  }
  return GENERIC_FALLBACK;
}

export function resolveCardArtworkMatch(card: Partial<CreditCard>): CardArtworkMatchResult {
  // 1. Explicit manual override (appearance-only)
  if (card.cardSkinAutoMatch === false && card.cardSkinId) {
    const manual = CARD_DESIGN_MAP[card.cardSkinId];
    if (manual) {
      return {
        design: manual,
        confidence: 'manual_override',
        isAmbiguous: false,
        ambiguousCandidates: [],
        reason: `Manual skin override: ${manual.displayLabel}`,
      };
    }
    const fallback = safeFallbackForIssuer(card.issuer || card.bankName || '');
    return {
      design: fallback,
      confidence: 'generic_fallback',
      isAmbiguous: false,
      ambiguousCandidates: [],
      reason: `Unknown skin ID "${card.cardSkinId}" resolved safely to ${fallback.displayLabel}`,
    };
  }

  // If explicit cardSkinId is set and valid (even without explicit false flag)
  if (card.cardSkinId && CARD_DESIGN_MAP[card.cardSkinId] && card.cardSkinAutoMatch !== true) {
    const manual = CARD_DESIGN_MAP[card.cardSkinId];
    return {
      design: manual,
      confidence: 'manual_override',
      isAmbiguous: false,
      ambiguousCandidates: [],
      reason: `Selected skin: ${manual.displayLabel}`,
    };
  }

  const net = normalizeNetwork(card.cardNetwork);
  const issuerNorm = normalize(card.issuer || card.bankName);
  const nameNorm = normalize(`${card.cardName || ''} ${card.displayName || ''} ${card.name || ''}`);
  const combined = `${issuerNorm} ${nameNorm}`.trim();

  // 2. Network-aware scoring over credit catalog entries (never auto-select non_credit_reference unless explicitly named)
  const creditDesigns = CARD_DESIGN_CATALOG.filter(
    (d) => d.artworkTier !== 'generic_fallback'
  );

  // Score every candidate
  const scored: Array<{ design: CardDesignDefinition; score: number }> = [];
  for (const d of creditDesigns) {
    if (d.cardKind === 'non_credit_reference') {
      // Only match non-credit reference if user literally typed "priority pass" or "fi visa debit"
      const exactRef = d.aliases.some((a) => normalize(a).length >= 5 && nameNorm.includes(normalize(a)));
      if (!exactRef) continue;
    }

    let score = 0;
    const dIssuer = normalize(d.issuerName);
    const issuerHit =
      Boolean(issuerNorm) &&
      (issuerNorm.includes(d.issuerId) ||
        dIssuer.includes(issuerNorm) ||
        issuerNorm.includes(dIssuer.split(' ')[0]));

    if (issuerHit) score += 20;

    // Exact product name match
    const prodNorm = normalize(d.productName);
    if (prodNorm && (nameNorm === prodNorm || combined.includes(prodNorm))) {
      score += 55;
    }

    // Alias hit (prefer longest alias)
    let bestAliasLen = 0;
    for (const alias of d.aliases) {
      const aNorm = normalize(alias);
      if (aNorm.length >= 3 && combined.includes(aNorm)) {
        if (aNorm.length > bestAliasLen) bestAliasLen = aNorm.length;
      }
    }
    if (bestAliasLen > 0) {
      score += 35 + Math.min(25, bestAliasLen);
    }

    if (score >= 35) {
      // Track base score so network refinement never drops a valid product match to generic fallback
      let adjusted = score;
      if (net) {
        if (d.network === net) adjusted += 28;
        else if (d.supportedNetworks.includes(net)) adjusted += 10;
        else adjusted -= 4;
      }
      // Prefer current generation slightly when tied
      if (d.generation === 'current' || d.generation === 'vertical_refresh') adjusted += 4;
      // Prefer high_fidelity over product_inspired when tied
      if (d.artworkTier === 'high_fidelity') adjusted += 3;
      scored.push({ design: d, score: adjusted });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  if (scored.length > 0 && scored[0].score >= 55) {
    let topDesign = scored[0].design;
    const allProductSiblings = CARD_DESIGN_CATALOG.filter(
      (d) =>
        d.productId === topDesign.productId &&
        d.artworkTier !== 'generic_fallback' &&
        d.cardKind === topDesign.cardKind
    );

    // If user specified a network, always promote the exact-network sibling for this product
    if (net && topDesign.network !== net) {
      const exactSibling = allProductSiblings.find((d) => d.network === net);
      if (exactSibling) {
        topDesign = exactSibling;
      }
    }

    const hasExplicitNetworkOrGen =
      Boolean(net) ||
      /\b(classic|gen\s*1|gen\s*2|silver|old|new|current|amex|rupay|visa|mastercard|mc|diners|upi)\b/.test(
        nameNorm
      );

    const exactNetworkHit = Boolean(net && topDesign.network === net);
    const closeDiff = scored.length > 1 && scored[0].score - scored[1].score <= 8;
    const isAmbiguous =
      !exactNetworkHit &&
      ((allProductSiblings.length > 1 && !hasExplicitNetworkOrGen) ||
        (closeDiff && allProductSiblings.length > 1));

    return {
      design: topDesign,
      confidence: exactNetworkHit ? 'exact_product_network' : scored[0].score >= 75 ? 'exact_product' : 'alias_match',
      isAmbiguous,
      ambiguousCandidates: isAmbiguous ? allProductSiblings : [],
      reason: isAmbiguous
        ? `Matched ${topDesign.productName} with ${allProductSiblings.length} available artwork variants`
        : `Matched ${topDesign.displayLabel}${exactNetworkHit ? ` (${net?.toUpperCase()})` : ''}`,
    };
  }

  // 3. Legacy `cardVariant` direct lookup (with network refinement)
  if (card.cardVariant) {
    const mappedId = LEGACY_PRESET_TO_SKIN[card.cardVariant];
    if (mappedId && CARD_DESIGN_MAP[mappedId]) {
      const baseDesign = CARD_DESIGN_MAP[mappedId];
      // If user also specified a network, try switching to the sibling matching that network
      if (net && baseDesign.network !== net) {
        const netSibling = CARD_DESIGN_CATALOG.find(
          (d) => d.productId === baseDesign.productId && d.network === net
        );
        if (netSibling) {
          return {
            design: netSibling,
            confidence: 'exact_product_network',
            isAmbiguous: false,
            ambiguousCandidates: [],
            reason: `Upgraded legacy preset "${card.cardVariant}" to ${netSibling.displayLabel}`,
          };
        }
      }
      return {
        design: baseDesign,
        confidence: 'legacy_preset',
        isAmbiguous: false,
        ambiguousCandidates: [],
        reason: `Upgraded legacy preset "${card.cardVariant}" to ${baseDesign.displayLabel}`,
      };
    }
  }

  // 4. Safe generic fallback tuned to issuer brand tone
  const fallback = safeFallbackForIssuer(issuerNorm || nameNorm);
  return {
    design: fallback,
    confidence: issuerNorm ? 'issuer_fallback' : 'generic_fallback',
    isAmbiguous: false,
    ambiguousCandidates: [],
    reason: issuerNorm
      ? `No verified product skin found for "${card.cardName || card.issuer}" — using ${fallback.displayLabel}`
      : 'Using safe generic fallback skin',
  };
}

/** Convenience helper returning the resolved design definition directly */
export function resolveCardDesign(card: Partial<CreditCard>): CardDesignDefinition {
  return resolveCardArtworkMatch(card).design;
}

/** Search helper for Card Design Gallery */
export function searchCardDesigns(
  query: string,
  filters: {
    issuerId?: string;
    network?: string;
    tier?: string;
    orientation?: string;
    colorFamily?: string;
    collection?: 'all' | 'priority' | 'favorites' | 'recent' | 'non_credit' | 'generic';
    favoriteIds?: string[];
    recentIds?: string[];
  } = {}
): CardDesignDefinition[] {
  const q = normalize(query);
  const favSet = new Set(filters.favoriteIds || []);
  const recList = filters.recentIds || [];

  let items = CARD_DESIGN_CATALOG.filter((d) => {
    if (filters.collection === 'priority' && !d.isPriorityUserCollection) return false;
    if (filters.collection === 'favorites' && !favSet.has(d.id)) return false;
    if (filters.collection === 'recent' && !recList.includes(d.id)) return false;
    if (filters.collection === 'non_credit' && d.cardKind !== 'non_credit_reference') return false;
    if (filters.collection === 'generic' && d.artworkTier !== 'generic_fallback') return false;
    if (filters.collection === 'all' && d.cardKind === 'non_credit_reference') {
      // Keep non-credit refs accessible via "Non-Credit Refs" tab or direct search
      if (!q) return false;
    }

    if (filters.issuerId && filters.issuerId !== 'ALL' && d.issuerId !== filters.issuerId) return false;
    if (filters.network && filters.network !== 'ALL') {
      const n = filters.network.toLowerCase();
      if (d.network !== n && !d.supportedNetworks.includes(n as CardNetworkId)) return false;
    }
    if (filters.tier && filters.tier !== 'ALL' && d.artworkTier !== filters.tier) return false;
    if (filters.orientation && filters.orientation !== 'ALL' && d.orientation !== filters.orientation) return false;
    if (filters.colorFamily && filters.colorFamily !== 'ALL' && d.colorFamily !== filters.colorFamily) return false;

    if (q) {
      const hay = normalize(
        `${d.displayLabel} ${d.productName} ${d.issuerName} ${d.coBrandPartner || ''} ${d.network} ${d.generationLabel} ${d.aliases.join(' ')}`
      );
      return q.split(' ').every((tok) => hay.includes(tok));
    }
    return true;
  });

  if (filters.collection === 'recent') {
    const idx = new Map(recList.map((id, i) => [id, i]));
    items = items.sort((a, b) => (idx.get(a.id) ?? 999) - (idx.get(b.id) ?? 999));
  }
  return items;
}
