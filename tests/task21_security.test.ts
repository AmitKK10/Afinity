/**
 * Afinity Task 21 — Security, Cryptography, Privacy & Export Safety Suite
 * Never touches user browser data or live network endpoints.
 */

import 'fake-indexeddb/auto';
import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  generateSalt,
  hashPasscode,
  verifyPasscode,
  isPbkdf2Hash,
  needsPasscodeHashUpgrade,
  constantTimeEqual,
} from '../src/utils/security';
import {
  formatRupee,
  formatExactRupee,
  setGlobalDisplayPreferences,
  PRIVACY_MASK,
} from '../src/utils/formatters';
import { runDataIntegrityReconciliation } from '../src/services/dataIntegrityService';
import { auditFinancialDataIntegrity } from '../src/services/reconciliationService';
import { escapeCsvField, generateRepositoryCsvs } from '../src/utils/csvExporter';
import { formatPdfCurrency } from '../src/utils/pdfExporter';
import { stripDeviceSecuritySettings } from '../src/services/backupRestoreService';
import type { ExportedBackupData, UserSettings } from '../src/types';

afterEach(() => {
  setGlobalDisplayPreferences({
    numberingSystem: 'indian',
    numberDisplayMode: 'exact',
    decimals: 0,
    privacyMode: false,
  });
});

describe('Task 21 — Security, Privacy & Export Boundary Audit', () => {
  it('1. generateSalt produces unique hex salts and fails closed without CSPRNG', () => {
    const s1 = generateSalt(16);
    const s2 = generateSalt(16);
    assert.match(s1, /^[0-9a-f]{32}$/);
    assert.match(s2, /^[0-9a-f]{32}$/);
    assert.notEqual(s1, s2);
    assert.throws(() => generateSalt(4), /Invalid salt length/);

    const desc = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
    Object.defineProperty(globalThis, 'crypto', {
      value: undefined,
      configurable: true,
    });
    try {
      assert.throws(() => generateSalt(16), /Cryptographically secure random/);
    } finally {
      if (desc) {
        Object.defineProperty(globalThis, 'crypto', desc);
      }
    }
  });

  it('2. hashPasscode uses versioned PBKDF2-SHA256 and verifies correctly', async () => {
    const salt = generateSalt(16);
    const hash = await hashPasscode('246810', salt);
    assert.ok(isPbkdf2Hash(hash), `Expected PBKDF2 prefix, got: ${hash.slice(0, 24)}`);
    assert.equal(needsPasscodeHashUpgrade(hash), false);

    assert.equal(await verifyPasscode('246810', salt, hash), true);
    assert.equal(await verifyPasscode('246811', salt, hash), false);
    assert.equal(await verifyPasscode('246810', generateSalt(16), hash), false);
    assert.equal(await verifyPasscode('246810', salt, 'pbkdf2-sha256:v1:500:deadbeef'), false);
  });

  it('3. verifyPasscode remains backward-compatible with legacy single-round SHA-256 hashes and flags upgrade', async () => {
    const salt = '0123456789abcdef0123456789abcdef';
    const encoder = new TextEncoder();
    const digest = await globalThis.crypto.subtle.digest(
      'SHA-256',
      encoder.encode(`1234::afinity_salt::${salt}`)
    );
    const legacyHash = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    assert.equal(isPbkdf2Hash(legacyHash), false);
    assert.equal(needsPasscodeHashUpgrade(legacyHash), true);
    assert.equal(await verifyPasscode('1234', salt, legacyHash), true);
    assert.equal(await verifyPasscode('9999', salt, legacyHash), false);
    assert.equal(constantTimeEqual('abc', 'abc'), true);
    assert.equal(constantTimeEqual('abc', 'abd'), false);
    assert.equal(constantTimeEqual('abc', 'abcd'), false);
  });

  it('4. formatExactRupee and exact:true bypass privacy mode and compact rounding while preserving paise', () => {
    setGlobalDisplayPreferences({
      numberingSystem: 'indian',
      numberDisplayMode: 'compact',
      decimals: 0,
      privacyMode: true,
    });

    assert.equal(formatRupee(50000), `₹${PRIVACY_MASK}`);
    assert.equal(formatExactRupee(50000), '₹50,000');
    assert.equal(formatExactRupee(1234.56), '₹1,234.56');
    assert.equal(formatRupee(1234.56, { exact: true }), '₹1,234.56');
    assert.equal(formatPdfCurrency(123456.78, 'INR'), 'INR 1,23,456.78');
  });

  it('5. dataIntegrityService and reconciliationService NEVER mask or compact values under Privacy Mode', () => {
    setGlobalDisplayPreferences({
      numberingSystem: 'indian',
      numberDisplayMode: 'compact',
      decimals: 0,
      privacyMode: true,
    });

    const integrity = runDataIntegrityReconciliation({
      bankAccounts: [
        {
          id: 'b1',
          name: 'Test Bank',
          category: 'bank',
          bankName: 'HDFC',
          accountType: 'savings',
          balance: 123456,
          currency: 'INR',
          status: 'active',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          lastUpdated: '2026-01-01T00:00:00.000Z',
        },
      ],
      fixedDeposits: [],
      cashHoldings: [],
      wallets: [],
      investments: [],
      creditCards: [],
      khatabookEntries: [],
      sips: [],
      snapshots: [],
      cashflowTransactions: [],
      transactionCategories: [],
      recurringCommitments: [],
      categoryBudgets: [],
      financialGoals: [],
      auditEvents: [],
      netWorth: 999999,
      totalAssets: 123456,
      totalLiabilities: 0,
      liquidAssets: 123456,
    });
    const serializedIntegrity = JSON.stringify(integrity.checks);
    assert.ok(!serializedIntegrity.includes(PRIVACY_MASK), 'Integrity audit must never mask amounts');
    assert.ok(serializedIntegrity.includes('1,23,456'), 'Integrity audit must report exact unrounded values');

    const reconciliation = auditFinancialDataIntegrity({
      bankAccounts: [],
      fixedDeposits: [],
      cashHoldings: [],
      wallets: [],
      creditCards: [],
      investments: [],
      sips: [],
      khatabookEntries: [],
      totalAssets: 250000,
      totalLiabilities: 50000,
      netWorth: 180000,
    });
    const serializedRec = JSON.stringify(reconciliation.checks);
    assert.ok(!serializedRec.includes(PRIVACY_MASK), 'Reconciliation report must never mask amounts');
    assert.ok(serializedRec.includes('2,00,000'), 'Reconciliation report must show exact expected Net Worth');
  });

  it('6. CSV export neutralizes formula injection and ignores privacy/compact display preferences', () => {
    setGlobalDisplayPreferences({
      numberDisplayMode: 'compact',
      privacyMode: true,
    });

    assert.equal(escapeCsvField('=CMD|"/C calc"!A0'), `"'=CMD|""/C calc""!A0"`);
    assert.equal(escapeCsvField('+1+2'), `"'+1+2"`);
    assert.equal(escapeCsvField(123456.78), '123456.78');

    const backup: ExportedBackupData = {
      version: 2,
      dataVersion: 2,
      exportedAt: '2026-06-15T00:00:00.000Z',
      banks: [],
      bankAccounts: [
        {
          id: 'b_csv',
          name: '=HYPERLINK("https://evil.example")',
          category: 'bank',
          bankName: 'HDFC',
          accountType: 'savings',
          balance: 123456.78,
          currency: 'INR',
          status: 'active',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          lastUpdated: '2026-01-01T00:00:00.000Z',
        },
      ],
      fixedDeposits: [],
      cashHoldings: [],
      wallets: [],
      walletTransactions: [],
      creditCards: [],
      creditLimitGroups: [],
      creditCardPayments: [],
      investmentHoldings: [],
      ipoApplications: [],
      khatabookEntries: [],
      sips: [],
      transfers: [],
      snapshots: [],
      balanceHistory: [],
      auditEvents: [],
      settings: {
        id: 'user_settings',
        currency: 'INR',
        theme: 'midnight',
        numberingSystem: 'indian',
        biometricLock: false,
        dataVersion: 2,
      },
      transactionCategories: [],
      cashflowTransactions: [],
    };
    const { masterCsv } = generateRepositoryCsvs(backup);
    assert.ok(masterCsv.includes('123456.78'));
    assert.ok(!masterCsv.includes(PRIVACY_MASK));
    assert.ok(masterCsv.includes(`"'=HYPERLINK`));
  });

  it('7. stripDeviceSecuritySettings removes all credentials and keeps portable appearance', () => {
    const raw: UserSettings = {
      id: 'user_settings',
      currency: 'INR',
      theme: 'midnight',
      numberingSystem: 'indian',
      biometricLock: true,
      dataVersion: 2,
      passcodeEnabled: true,
      passcodeHash: 'pbkdf2-sha256:v1:120000:secret',
      passcodeSalt: 'secretsalt',
      passcodeLength: 6,
      biometricEnabled: true,
      biometricCredentialId: 'cred-123',
      lockOnBackground: true,
      lockTimeoutSeconds: 30,
    };
    const stripped = stripDeviceSecuritySettings(raw) as unknown as Record<string, unknown>;
    for (const secretKey of [
      'passcodeEnabled',
      'passcodeHash',
      'passcodeSalt',
      'passcodeLength',
      'biometricEnabled',
      'biometricCredentialId',
      'lockOnBackground',
      'lockTimeoutSeconds',
    ]) {
      assert.equal(secretKey in stripped, false, `Expected ${secretKey} to be stripped`);
    }
    assert.equal(stripped.currency, 'INR');
  });
});
