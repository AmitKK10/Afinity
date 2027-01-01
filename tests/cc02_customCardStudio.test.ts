/**
 * AFINITY — CC 02 Permanent Regression Suite
 */

import 'fake-indexeddb/auto';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { db } from '../src/services/db';
import type { CreditCard, UserSettings } from '../src/types';
import {
  BRAND_FREE_BACKGROUNDS,
  applyCardStudioConfigOnly,
  deleteCustomCardDesignSafely,
  duplicateCustomCardDesign,
  getContrastRatio,
  getSavedCustomCardDesigns,
  pickReadableCardTextColor,
  resolveCardStudioPresentation,
  saveCustomCardDesign,
} from '../src/features/credit-card-artwork/customCardStudioService';
import { reconstructStartFreshSettings, reconstructFactoryResetSettings } from '../src/services/vaultResetService';

async function resetDbForTest() {
  await Promise.all(db.tables.map((t) => t.clear()));
  await db.settings.put({
    id: 'user_settings',
    currency: 'INR',
    theme: 'titanium_dark',
    numberingSystem: 'indian',
    biometricLock: false,
    dataVersion: 2,
    privacyMode: false,
    darkMode: true,
    passcodeEnabled: false,
    updatedAt: new Date().toISOString(),
  } as unknown as UserSettings);
}

const SAMPLE_ICICI_SAPPHIRO = {
  id: 'cc_icici_sapphiro',
  issuer: 'ICICI Bank',
  bankName: 'ICICI Bank',
  cardName: 'Sapphiro',
  cardNetwork: 'Mastercard',
  lastFourDigits: '4821',
  last4: '4821',
  creditLimit: 400000,
  outstanding: 18500,
  outstandingBalance: 18500,
  minAmountDue: 1200,
  billingCycleDate: 15,
  dueDay: 3,
  isAutoPayEnabled: true,
  creditLimitGroupId: 'grp_icici',
  status: 'active',
  updatedAt: '2026-04-01T00:00:00.000Z',
} as unknown as CreditCard;

describe('CC 02 — Independent Custom Credit Card Design Studio', () => {
  beforeEach(async () => {
    await resetDbForTest();
  });

  it('preserves actual card identity when applying a cross-issuer background palette', () => {
    const decorated = applyCardStudioConfigOnly(SAMPLE_ICICI_SAPPHIRO, {
      mode: 'background_only',
      backgroundPresetId: 'sbi_cashback_inspired',
      primaryColor: '#5b21b6',
      secondaryColor: '#0f172a',
      gradientDirection: 'to-br',
      patternId: 'waves',
      textureIntensity: 45,
      textColor: '#ffffff',
      showIssuerBranding: true,
      showProductName: true,
      showNetworkLogo: true,
      showMaskedNumber: true,
      orientation: 'horizontal',
      cornerRadius: 'rounded',
      updatedAt: '2026-04-10T00:00:00.000Z',
    });

    const pres = resolveCardStudioPresentation(decorated);
    assert.equal(pres.mode, 'background_only');
    assert.equal(pres.actualIssuer, 'ICICI Bank');
    assert.equal(pres.actualCardName, 'Sapphiro');
    assert.equal(pres.actualNetwork, 'mastercard');
    assert.equal(pres.actualLast4, '4821');
    assert.ok(!pres.actualIssuer.toLowerCase().includes('sbi'));
  });

  it('supports all 4 studio modes cleanly', () => {
    const modes = ['original_product', 'background_only', 'custom_design', 'minimal_card'] as const;
    for (const mode of modes) {
      const updated = applyCardStudioConfigOnly(SAMPLE_ICICI_SAPPHIRO, {
        mode,
        primaryColor: '#1e293b',
        secondaryColor: '#0f172a',
        updatedAt: '2026-04-10T00:00:00.000Z',
      });
      const pres = resolveCardStudioPresentation(updated);
      assert.equal(pres.mode, mode);
      assert.equal(pres.actualIssuer, 'ICICI Bank');
    }
  });

  it('never alters financial fields when applying studio customization', () => {
    const updated = applyCardStudioConfigOnly(SAMPLE_ICICI_SAPPHIRO, {
      mode: 'custom_design',
      primaryColor: '#0b3b2e',
      secondaryColor: '#14532d',
      patternId: 'facets',
      updatedAt: '2026-04-11T00:00:00.000Z',
    });

    assert.equal(updated.creditLimit, SAMPLE_ICICI_SAPPHIRO.creditLimit);
    assert.equal(updated.outstanding, SAMPLE_ICICI_SAPPHIRO.outstanding);
    assert.equal(updated.outstandingBalance, SAMPLE_ICICI_SAPPHIRO.outstandingBalance);
    assert.equal(updated.minAmountDue, SAMPLE_ICICI_SAPPHIRO.minAmountDue);
    assert.equal(updated.isAutoPayEnabled, SAMPLE_ICICI_SAPPHIRO.isAutoPayEnabled);
    assert.equal(updated.creditLimitGroupId, SAMPLE_ICICI_SAPPHIRO.creditLimitGroupId);
    assert.equal(updated.issuer, SAMPLE_ICICI_SAPPHIRO.issuer);
    assert.equal(updated.cardName, SAMPLE_ICICI_SAPPHIRO.cardName);
    assert.equal(updated.lastFourDigits, SAMPLE_ICICI_SAPPHIRO.lastFourDigits);
  });

  it('provides brand-free background presets and readable WCAG contrast colors', () => {
    assert.ok(BRAND_FREE_BACKGROUNDS.length >= 8);
    assert.ok(getContrastRatio('#000000', '#ffffff') >= 20);
    assert.equal(pickReadableCardTextColor('#0b1120', '#1e293b'), '#ffffff');
    assert.equal(pickReadableCardTextColor('#f8fafc', '#e2e8f0'), '#0f172a');
  });

  it('supports saved custom preset CRUD, duplication, and deletion', async () => {
    const saved = await saveCustomCardDesign({
      name: 'Emerald Studio Theme',
      mode: 'custom_design',
      primaryColor: '#064e3b',
      secondaryColor: '#022c22',
      gradientDirection: 'to-br',
      patternId: 'metallic_brush',
      textureIntensity: 35,
    });
    assert.ok(saved.id);

    const dup = await duplicateCustomCardDesign(saved.id);
    assert.notEqual(dup.id, saved.id);
    assert.ok(dup.name.toLowerCase().includes('copy'));

    let list = await getSavedCustomCardDesigns();
    assert.equal(list.length, 2);

    await deleteCustomCardDesignSafely(saved.id);
    list = await getSavedCustomCardDesigns();
    assert.equal(list.length, 1);
    assert.equal(list[0].id, dup.id);
  });

  it('clears saved personal card designs on RESET 01 Start Fresh and Factory Reset', () => {
    const settings = {
      id: 'user_settings',
      customCardDesigns: [{ id: 'p1', name: 'Personal' }],
    } as unknown as UserSettings;

    const fresh = reconstructStartFreshSettings(settings, 1, '2026-05-01T00:00:00.000Z');
    assert.deepEqual(fresh.customCardDesigns, []);

    const factory = reconstructFactoryResetSettings(settings, 2, { resetSecurity: false, nowIso: '2026-05-01T00:00:00.000Z' });
    assert.deepEqual(factory.customCardDesigns, []);
  });
});
