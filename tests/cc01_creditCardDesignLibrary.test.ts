/**
 * CC 01 — Authentic Physical Credit Card Skins, Artwork Library & Visual Fidelity Tests
 * Verifies deterministic matching, network/generation differentiation, safe fallbacks,
 * non-credit exclusion, custom artwork validation, financial/shared-limit neutrality,
 * and strict static security hygiene.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CARD_DESIGN_CATALOG,
  CARD_DESIGN_MAP,
  getCardDesignStats,
  getDesignsForProduct,
  getCatalogIssuers,
} from '../src/features/credit-card-artwork/cardDesignCatalog';
import {
  LEGACY_PRESET_TO_SKIN,
  resolveCardArtworkMatch,
  searchCardDesigns,
} from '../src/features/credit-card-artwork/artworkMatcher';
import {
  validateCustomArtworkFile,
  isSafeCustomArtworkDataUrl,
  CUSTOM_ARTWORK_SECURITY_WARNING,
} from '../src/features/credit-card-artwork/customArtworkUtils';
import {
  calculateCreditLimitGroupOutstanding,
  calculateCreditLimitGroupAvailableCredit,
  calculateCreditLimitGroupUtilization,
} from '../src/services/calculations';
import type { CreditCard, CreditLimitGroup } from '../src/types';

test('CC 01 — catalog integrity: unique stable IDs, valid fallbacks, honest official_asset count', () => {
  const seenIds = new Set<string>();
  const stats = getCardDesignStats();

  assert.ok(stats.totalDesigns >= 50, `Expected substantial Indian card library, got ${stats.totalDesigns}`);
  assert.equal(stats.byTier.official_asset, 0, 'Must never claim Level A official asset for vector recreations');
  assert.ok(stats.byTier.high_fidelity >= 15, `Expected >= 15 high-fidelity priority skins, got ${stats.byTier.high_fidelity}`);
  assert.ok(stats.nonCreditReferences >= 2, 'Expected non-credit reference items separated cleanly');
  assert.ok(stats.byTier.generic_fallback >= 4, 'Expected safe generic fallback skins');

  for (const d of CARD_DESIGN_CATALOG) {
    assert.ok(!seenIds.has(d.id), `Duplicate skin ID: ${d.id}`);
    seenIds.add(d.id);
    assert.ok(CARD_DESIGN_MAP[d.fallbackDesignId], `Missing fallback ${d.fallbackDesignId} for ${d.id}`);
    if (d.referenceUrl !== null) {
      assert.match(d.referenceUrl, /^https:\/\//, `Reference URL must be https for ${d.id}`);
    }
    assert.ok(d.palette.base && d.palette.secondary && d.palette.text, `Incomplete palette on ${d.id}`);
  }

  const issuers = getCatalogIssuers();
  assert.ok(issuers.length >= 10, 'Expected broad Indian bank issuer coverage');
});

test('CC 01 — priority collection skins resolve accurately by product and network', () => {
  const amazon = resolveCardArtworkMatch({ issuer: 'ICICI Bank', cardName: 'Amazon Pay ICICI', cardNetwork: 'visa' });
  assert.equal(amazon.design.id, 'icici_amazon_pay_current');
  assert.equal(amazon.design.palette.base.toLowerCase(), '#121316');

  const swiggy = resolveCardArtworkMatch({ issuer: 'HDFC Bank', cardName: 'Swiggy HDFC', cardNetwork: 'mastercard' });
  assert.equal(swiggy.design.id, 'hdfc_swiggy_mastercard_world');
  assert.equal(swiggy.design.patternId, 'swiggy_fine_lines');

  const sapphiroMc = resolveCardArtworkMatch({ issuer: 'ICICI Bank', cardName: 'Sapphiro', cardNetwork: 'mastercard' });
  const sapphiroAmex = resolveCardArtworkMatch({ issuer: 'ICICI Bank', cardName: 'Sapphiro', cardNetwork: 'amex' });
  const sapphiroRupay = resolveCardArtworkMatch({ issuer: 'ICICI Bank', cardName: 'Sapphiro', cardNetwork: 'rupay' });
  assert.equal(sapphiroMc.design.id, 'icici_sapphiro_mastercard');
  assert.equal(sapphiroAmex.design.id, 'icici_sapphiro_amex');
  assert.equal(sapphiroRupay.design.id, 'icici_sapphiro_rupay');
  assert.notEqual(sapphiroMc.design.patternId, sapphiroRupay.design.patternId);

  const coralRupay = resolveCardArtworkMatch({ issuer: 'ICICI Bank', cardName: 'Coral', cardNetwork: 'rupay' });
  assert.equal(coralRupay.design.id, 'icici_coral_rupay');

  const rubyxAmex = resolveCardArtworkMatch({ issuer: 'ICICI Bank', cardName: 'Rubyx', cardNetwork: 'amex' });
  assert.equal(rubyxAmex.design.id, 'icici_rubyx_amex');

  const sbiCashback = resolveCardArtworkMatch({ issuer: 'SBI Card', cardName: 'Cashback SBI Card', cardNetwork: 'visa' });
  assert.equal(sbiCashback.design.id, 'sbi_cashback_visa');
  assert.equal(sbiCashback.design.patternId, 'sbi_cashback_yellow_arc');

  const moneybackRupay = resolveCardArtworkMatch({ issuer: 'HDFC Bank', cardName: 'MoneyBack+', cardNetwork: 'rupay' });
  assert.equal(moneybackRupay.design.id, 'hdfc_moneyback_plus_rupay');

  const tataNeu = resolveCardArtworkMatch({ issuer: 'HDFC Bank', cardName: 'Tata Neu Infinity', cardNetwork: 'rupay' });
  assert.equal(tataNeu.design.id, 'hdfc_tata_neu_infinity_rupay');

  const phonepeBlack = resolveCardArtworkMatch({ issuer: 'SBI Card', cardName: 'PhonePe SBI Select Black', cardNetwork: 'rupay' });
  assert.equal(phonepeBlack.design.id, 'sbi_phonepe_select_black');
  assert.equal(phonepeBlack.design.orientation, 'vertical', 'PhonePe SBI Select Black must render vertical');

  const phonepePurple = resolveCardArtworkMatch({ issuer: 'SBI Card', cardName: 'PhonePe SBI Purple', cardNetwork: 'rupay' });
  assert.equal(phonepePurple.design.id, 'sbi_phonepe_purple');
  assert.equal(phonepePurple.design.orientation, 'vertical', 'PhonePe SBI Purple must render vertical');

  const bandhan = resolveCardArtworkMatch({ issuer: 'Bandhan Bank', cardName: 'Ignite' });
  assert.equal(bandhan.design.id, 'bandhan_ignite');

  const yesBb = resolveCardArtworkMatch({ issuer: 'YES Bank', cardName: 'BankBazaar FinBooster' });
  assert.equal(yesBb.design.id, 'yes_bankbazaar_finbooster');
});

test('CC 01 — generation & ambiguity handling + manual override + unknown fallback', () => {
  const sapphiroNoNet = resolveCardArtworkMatch({ issuer: 'ICICI Bank', cardName: 'Sapphiro' });
  assert.equal(sapphiroNoNet.isAmbiguous, true);
  assert.ok(sapphiroNoNet.ambiguousCandidates.length >= 2);

  const amazonSibs = getDesignsForProduct('amazon_pay_icici');
  assert.ok(amazonSibs.some((d) => d.id === 'icici_amazon_pay_current'));
  assert.ok(amazonSibs.some((d) => d.id === 'icici_amazon_pay_classic'));

  const sbiSibs = getDesignsForProduct('sbi_cashback');
  assert.ok(sbiSibs.some((d) => d.generation === 'current'));
  assert.ok(sbiSibs.some((d) => d.generation === 'gen1'));

  // Manual override wins even when product name suggests another card
  const overridden = resolveCardArtworkMatch({
    issuer: 'HDFC Bank',
    cardName: 'MoneyBack+',
    cardSkinId: 'icici_amazon_pay_current',
    cardSkinAutoMatch: false,
  });
  assert.equal(overridden.confidence, 'manual_override');
  assert.equal(overridden.design.id, 'icici_amazon_pay_current');

  // Unknown manual skin ID falls back safely instead of throwing
  const unknownManual = resolveCardArtworkMatch({
    issuer: 'ICICI Bank',
    cardName: 'Unknown Future Card',
    cardSkinId: 'does_not_exist_999',
    cardSkinAutoMatch: false,
  });
  assert.equal(unknownManual.confidence, 'generic_fallback');
  assert.equal(unknownManual.design.artworkTier, 'generic_fallback');
});

test('CC 01 — legacy cardVariant presets upgrade cleanly with network refinement', () => {
  for (const [legacy, skinId] of Object.entries(LEGACY_PRESET_TO_SKIN)) {
    assert.ok(CARD_DESIGN_MAP[skinId], `Legacy preset ${legacy} points to missing skin ${skinId}`);
  }
  const upgraded = resolveCardArtworkMatch({ cardVariant: 'icici_sapphiro', cardNetwork: 'rupay' });
  assert.equal(upgraded.design.id, 'icici_sapphiro_rupay');
});

test('CC 01 — non-credit references never auto-match unrelated credit cards and stay segregated in gallery', () => {
  const randomCredit = resolveCardArtworkMatch({ issuer: 'Federal Bank', cardName: 'Signet Credit Card' });
  assert.equal(randomCredit.design.cardKind, 'credit');

  const allCreditBrowse = searchCardDesigns('', { collection: 'all' });
  assert.ok(allCreditBrowse.every((d) => d.cardKind === 'credit'));

  const refTab = searchCardDesigns('', { collection: 'non_credit' });
  assert.ok(refTab.length >= 2);
  assert.ok(refTab.every((d) => d.cardKind === 'non_credit_reference'));
});

test('CC 01 — custom artwork validation rejects SVG, oversized files, and remote URLs', () => {
  assert.equal(validateCustomArtworkFile({ type: 'image/png', size: 120_000 }).ok, true);
  assert.equal(validateCustomArtworkFile({ type: 'image/jpeg', size: 500_000 }).ok, true);
  assert.equal(validateCustomArtworkFile({ type: 'image/webp', size: 250_000 }).ok, true);
  assert.equal(validateCustomArtworkFile({ type: 'image/svg+xml', size: 4_000 }).ok, false);
  assert.equal(validateCustomArtworkFile({ type: 'image/png', size: 6 * 1024 * 1024 }).ok, false);
  assert.equal(validateCustomArtworkFile({ type: 'image/png', size: 0 }).ok, false);

  assert.equal(isSafeCustomArtworkDataUrl('https://evil.example/card.png'), false);
  assert.equal(isSafeCustomArtworkDataUrl('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='), false);
  assert.equal(isSafeCustomArtworkDataUrl('javascript:alert(1)'), false);
  assert.equal(
    isSafeCustomArtworkDataUrl('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='),
    true
  );
  assert.match(CUSTOM_ARTWORK_SECURITY_WARNING, /Never upload/i);
});

test('CC 01 — changing card skin is strictly appearance-neutral for balances and shared limits', () => {
  const baseCardA: CreditCard = {
    id: 'cc-a',
    name: 'ICICI Amazon Pay',
    issuer: 'ICICI Bank',
    cardName: 'Amazon Pay ICICI',
    lastFourDigits: '4821',
    creditLimit: 200000,
    outstanding: 35000,
    outstandingBalance: 35000,
    minAmountDue: 1750,
    utilizationPercentage: 17.5,
    owner: 'SELF',
    status: 'active',
    creditLimitGroupId: 'grp-icici',
    includeInNetWorth: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
  const baseCardB: CreditCard = {
    ...baseCardA,
    id: 'cc-b',
    name: 'ICICI Sapphiro',
    cardName: 'Sapphiro',
    cardNetwork: 'rupay',
    outstanding: 15000,
    outstandingBalance: 15000,
  };
  const grp: CreditLimitGroup = {
    id: 'grp-icici',
    name: 'ICICI Shared Pool',
    issuer: 'ICICI Bank',
    totalLimit: 200000,
    cardIds: ['cc-a', 'cc-b'],
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  const beforeOut = calculateCreditLimitGroupOutstanding(grp, [baseCardA, baseCardB]);
  const beforeAvail = calculateCreditLimitGroupAvailableCredit(grp, [baseCardA, baseCardB]);
  const beforeUtil = calculateCreditLimitGroupUtilization(grp, [baseCardA, baseCardB]);

  const skinnedA: CreditCard = {
    ...baseCardA,
    cardSkinId: 'icici_amazon_pay_classic',
    cardSkinAutoMatch: false,
    cardArtworkMode: 'front_masked_last4',
  };
  const skinnedB: CreditCard = {
    ...baseCardB,
    cardSkinId: 'icici_sapphiro_rupay',
    cardSkinAutoMatch: false,
  };

  assert.equal(calculateCreditLimitGroupOutstanding(grp, [skinnedA, skinnedB]), beforeOut);
  assert.equal(calculateCreditLimitGroupAvailableCredit(grp, [skinnedA, skinnedB]), beforeAvail);
  assert.equal(calculateCreditLimitGroupUtilization(grp, [skinnedA, skinnedB]), beforeUtil);
  assert.equal(beforeOut, 50000);
  assert.equal(beforeAvail, 150000);
});

test('CC 01 — static hygiene: zero external image hotlinks, dangerouslySetInnerHTML, or native alerts in CC 01 modules', () => {
  const files = [
    'src/features/credit-card-artwork/types.ts',
    'src/features/credit-card-artwork/cardDesignCatalog.ts',
    'src/features/credit-card-artwork/artworkMatcher.ts',
    'src/features/credit-card-artwork/customArtworkUtils.ts',
    'src/features/credit-card-artwork/cardDesignPrefs.ts',
    'src/components/credit/CardSurfaceArtwork.tsx',
    'src/components/credit/CardArtworkRenderer.tsx',
    'src/components/credit/CardDesignGalleryModal.tsx',
    'src/components/financial/CreditCardVisual.tsx',
  ];

  for (const rel of files) {
    const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    assert.ok(!/dangerouslySetInnerHTML/.test(content), `Found dangerouslySetInnerHTML in ${rel}`);
    assert.ok(!/window\.(alert|confirm|prompt)\s*\(/.test(content), `Found native dialog in ${rel}`);
    assert.ok(!/<img[^>]+src=["']https?:/i.test(content), `Found external hotlinked <img> in ${rel}`);
  }
});
