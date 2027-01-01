/**
 * Centralized Credit Card Physical Artwork Design Types (CC 01)
 * Kept strictly decoupled from financial balances, limits, and accounting logic.
 */

export type CardNetworkId = 'visa' | 'mastercard' | 'rupay' | 'amex' | 'diners' | 'priority_pass' | 'none';

export type CardOrientation = 'horizontal' | 'vertical';

export type CardArtworkTier =
  | 'official_asset'      // Level A: exact permitted official raster/vector asset
  | 'high_fidelity'       // Level B: product-specific vector/CSS skin verified against references
  | 'product_inspired'    // Level C: recognizable product-inspired approximation
  | 'generic_fallback';   // Level D: safe neutral fallback when product cannot be verified

export type CardArtworkOverlayMode =
  | 'original_front'      // Maximum fidelity to physical front face (no extra overlays)
  | 'front_masked_last4'  // Clean physical face + subtle masked last 4 digits
  | 'informational';      // Shows cardholder/product label subtly when preferred

export type CardKind = 'credit' | 'non_credit_reference';

export type CardSurfaceFinish = 'matte' | 'gloss' | 'metallic' | 'brushed_metal' | 'satin' | 'carbon';

export type CardPatternId =
  | 'amazon_pay_matte'
  | 'amazon_pay_classic'
  | 'swiggy_fine_lines'
  | 'sapphiro_facets'
  | 'sapphiro_rupay_prisms'
  | 'sapphiro_amex_cobalt'
  | 'coral_planet_orbit'
  | 'rubyx_facets'
  | 'icici_hpcl_ribbon'
  | 'icici_emeralde_gem'
  | 'icici_platinum_slate'
  | 'icici_mmt_horizon'
  | 'sbi_cashback_yellow_arc'
  | 'sbi_cashback_silver_gen1'
  | 'sbi_simplyclick_grid'
  | 'sbi_simplysave_crimson'
  | 'sbi_bpcl_fuel'
  | 'sbi_prime_gold'
  | 'sbi_elite_obsidian'
  | 'sbi_aurum_metal'
  | 'phonepe_select_black_vert'
  | 'phonepe_purple_vert'
  | 'hdfc_moneyback_plus_geo'
  | 'hdfc_freedom_mosaic'
  | 'hdfc_tata_neu_infinity_wave'
  | 'hdfc_tata_neu_plus_arc'
  | 'hdfc_millennia_prism'
  | 'hdfc_regalia_gold_crest'
  | 'hdfc_infinia_brushed'
  | 'hdfc_diners_black_metal'
  | 'hdfc_diners_privilege'
  | 'hdfc_pixel_play'
  | 'hdfc_pixel_go'
  | 'axis_rewards_chevron'
  | 'axis_magnus_burgundy'
  | 'axis_atlas_globe'
  | 'axis_flipkart_split'
  | 'axis_airtel_wave'
  | 'axis_ace_grid'
  | 'axis_neo_angles'
  | 'axis_myzone_pop'
  | 'axis_select_lines'
  | 'bandhan_ignite_rays'
  | 'yes_finbooster_bars'
  | 'yes_marquee_brushed'
  | 'yes_reserv_facets'
  | 'rbl_savemax_shield'
  | 'rbl_world_safari_map'
  | 'rbl_shoprite_stripes'
  | 'rbl_play_spot'
  | 'idfc_wealth_indigo'
  | 'idfc_select_violet'
  | 'idfc_millennia_prism'
  | 'idfc_classic_duo'
  | 'idfc_swyp_wave'
  | 'kotak_811_slash'
  | 'kotak_white_ceramic'
  | 'kotak_league_geo'
  | 'kotak_mojo_grid'
  | 'indusind_legend_weave'
  | 'indusind_pinnacle_gold'
  | 'indusind_tiger_stripes'
  | 'indusind_nexxt_pulse'
  | 'federal_scapia_wave'
  | 'federal_celesta_crest'
  | 'onecard_metal_minimal'
  | 'pnb_rupay_maroon_frame'
  | 'roarbank_volt_slash'
  | 'sbm_zet_shard'
  | 'au_lit_horizon'
  | 'au_zenith_plus_obsidian'
  | 'hsbc_live_plus_hex'
  | 'sc_smart_prism'
  | 'amex_platinum_centurion'
  | 'amex_platinum_travel'
  | 'amex_mrcc_gold_frame'
  | 'amex_gold_charge'
  | 'amex_smartearn_navy'
  | 'bob_eterna_burst'
  | 'canara_platinum_blue'
  | 'union_select_royal'
  | 'fi_debit_emerald'
  | 'priority_pass_gold_line'
  | 'generic_clean';

export interface CardColorPalette {
  base: string;
  secondary: string;
  tertiary?: string;
  accent: string;
  text: string;
  subtext: string;
  chipFinish: 'gold' | 'silver' | 'dark_gold' | 'black' | 'none';
  contactlessColor?: string;
  borderTint?: string;
  gradientAngle?: string;
}

export interface CardLayoutSpec {
  /** Position of issuer logo lockup */
  issuerPosition: 'top-left' | 'top-right' | 'bottom-left' | 'top-center' | 'hidden';
  /** Position of product wordmark / co-brand identity */
  productPosition: 'top-right' | 'center-left' | 'center' | 'bottom-left' | 'top-left' | 'vertical-mid';
  /** Position of EMV chip (percent-relative CSS layout zone) */
  chipPosition: 'mid-left' | 'upper-left' | 'center-top' | 'none';
  /** Contactless waves placement relative to chip or corner */
  contactlessPosition: 'beside-chip' | 'top-right' | 'mid-right' | 'none';
  /** Network emblem corner */
  networkPosition: 'bottom-right' | 'bottom-left' | 'top-right' | 'bottom-center' | 'none';
  /** Real physical card prints 16-digit number/expiry on back */
  numberlessFront: boolean;
  /** Whether to show subtle embossed/printed wordmark override */
  productWordmark?: string;
  /** Optional small sub-wordmark (e.g. "World", "Select", "Plus", "Infinity") */
  tierWordmark?: string;
  /** Optional issuer emblem key */
  issuerEmblem:
    | 'icici'
    | 'hdfc'
    | 'sbi'
    | 'axis'
    | 'kotak'
    | 'idfc'
    | 'indusind'
    | 'rbl'
    | 'yes'
    | 'bandhan'
    | 'federal'
    | 'onecard'
    | 'scapia'
    | 'au'
    | 'hsbc'
    | 'sc'
    | 'amex'
    | 'pnb'
    | 'bob'
    | 'canara'
    | 'union'
    | 'sbm'
    | 'roar'
    | 'fi'
    | 'priority_pass'
    | 'generic';
  /** Optional co-brand partner mark */
  coBrandMark?:
    | 'amazon_pay'
    | 'swiggy'
    | 'tata_neu'
    | 'phonepe'
    | 'hpcl'
    | 'bpcl'
    | 'flipkart'
    | 'airtel'
    | 'makemytrip'
    | 'bankbazaar'
    | 'zet'
    | 'pixel'
    | 'none';
  /** Optional finish surface physics */
  finish: CardSurfaceFinish;
  /** Avoid rendering issuer text when brand mark already carries it */
  hideIssuerText?: boolean;
  /** Network badge color tone */
  networkTone: 'light' | 'dark';
}

export interface CardDesignDefinition {
  id: string;
  issuerId: string;
  issuerName: string;
  productId: string;
  productName: string;
  displayLabel: string;
  aliases: string[];
  network: CardNetworkId;
  supportedNetworks: CardNetworkId[];
  generation: 'current' | 'classic' | 'gen1' | 'gen2' | 'vertical_refresh';
  generationLabel: string;
  orientation: CardOrientation;
  artworkTier: CardArtworkTier;
  palette: CardColorPalette;
  patternId: CardPatternId;
  layout: CardLayoutSpec;
  coBrandPartner?: string;
  category: 'cashback' | 'rewards' | 'travel' | 'super_premium' | 'fuel' | 'shopping' | 'lifestyle' | 'reference' | 'generic';
  isPriorityUserCollection: boolean;
  cardKind: CardKind;
  colorFamily: 'black' | 'blue' | 'orange' | 'red' | 'purple' | 'green' | 'silver' | 'gold' | 'multicolor';
  /** Real verified official or reputable reference URL — never fabricated */
  referenceUrl: string | null;
  referenceNote: string;
  usageNote: string;
  fallbackDesignId: string;
}

export interface CardArtworkMatchResult {
  design: CardDesignDefinition;
  confidence: 'manual_override' | 'exact_product_network' | 'exact_product' | 'legacy_preset' | 'alias_match' | 'issuer_fallback' | 'generic_fallback';
  isAmbiguous: boolean;
  ambiguousCandidates: CardDesignDefinition[];
  reason: string;
}
