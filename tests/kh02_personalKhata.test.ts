/**
 * AFINITY — KH 02 Permanent Regression Suite
 * Person-wise Personal Khata: Contact CRUD, duplicate phone warning, protected deletion,
 * Indian & international phone normalization, official WhatsApp wa.me & native SMS URI builders,
 * EN/HI/BN templates, Privacy Mode masking, COMPOSER_OPENED logging, gross vs net ledger separation,
 * person-wise statement (text & formula-safe CSV), and RESET 01 wipe compatibility.
 */

import 'fake-indexeddb/auto';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { db } from '../src/services/db';
import type { KhatabookEntry, UserSettings } from '../src/types';
import {
  normalizePhoneNumber,
  maskPhoneNumber,
  buildWhatsAppUrl,
  buildSmsUri,
  findDuplicateContactsByPhone,
  buildPersonWiseLedgers,
  composeKhataReminderMessage,
  buildPersonStatement,
  formatPersonStatementText,
  formatPersonStatementCsv,
  saveKhataContact,
  getKhataContacts,
  deleteKhataContactSafely,
  archiveOrRestoreKhataContact,
  logKhataReminderActivity,
  getKhataReminderLogs,
} from '../src/services/personalKhataService';
import { reconstructStartFreshSettings, reconstructFactoryResetSettings } from '../src/services/vaultResetService';

async function resetDbForTest() {
  await Promise.all(db.tables.map((t) => t.clear()));
  const baseSettings = {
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
  } as unknown as UserSettings;
  await db.settings.put(baseSettings);
}

describe('KH 02 — Personal Khata, Phone Normalization, Reminders & Statements', () => {
  beforeEach(async () => {
    await resetDbForTest();
  });

  it('normalizes Indian and international phone numbers accurately', () => {
    const inLocal = normalizePhoneNumber('98765 43210');
    assert.equal(inLocal.isValid, true);
    assert.equal(inLocal.e164, '+919876543210');
    assert.equal(inLocal.waDigits, '919876543210');

    const inPrefix = normalizePhoneNumber('098765-43210');
    assert.equal(inPrefix.isValid, true);
    assert.equal(inPrefix.e164, '+919876543210');

    const usIntl = normalizePhoneNumber('+1 (415) 555-2671');
    assert.equal(usIntl.isValid, true);
    assert.equal(usIntl.e164, '+14155552671');
    assert.equal(usIntl.waDigits, '14155552671');

    const ukIntl = normalizePhoneNumber('+44 7911 123456');
    assert.equal(ukIntl.isValid, true);
    assert.equal(ukIntl.e164, '+447911123456');

    const invalid = normalizePhoneNumber('123');
    assert.equal(invalid.isValid, false);
  });

  it('masks phone numbers under Privacy Mode', () => {
    assert.equal(maskPhoneNumber('+919876543210', false), '+919876543210');
    const masked = maskPhoneNumber('+919876543210', true);
    assert.ok(!masked.includes('987654'), 'Middle digits must be masked');
    assert.ok(masked.endsWith('3210') || masked.includes('••••'));
  });

  it('builds official wa.me and native sms: URIs with proper URL encoding', () => {
    const msg = 'Hello Priya! Balance ₹2,500 due & note: lunch';
    const waRes = buildWhatsAppUrl('+91 98765 43210', msg);
    assert.ok(waRes.url && waRes.url.startsWith('https://wa.me/919876543210?text='));
    assert.ok(waRes.url!.includes(encodeURIComponent('₹2,500')));
    assert.ok(waRes.url!.includes(encodeURIComponent('&')));

    const smsAndroid = buildSmsUri('+91 98765 43210', msg, '+91', 'android');
    assert.ok(smsAndroid.uri && smsAndroid.uri.startsWith('sms:+919876543210?body='));

    const smsIos = buildSmsUri('+91 98765 43210', msg, '+91', 'ios');
    assert.ok(smsIos.uri && smsIos.uri.startsWith('sms:+919876543210&body='));
  });

  it('handles Contact CRUD, duplicate phone detection, archive/restore, and protected deletion', async () => {
    const c1 = await saveKhataContact({
      name: 'Rahul Test',
      phone: '9876543210',
      countryCode: '+91',
      status: 'active',
    });
    assert.ok(c1.id);

    const contactsAfterAdd = await getKhataContacts();
    assert.equal(contactsAfterAdd.length, 1);

    const dups = findDuplicateContactsByPhone(contactsAfterAdd, '+91 98765 43210');
    assert.equal(dups.length, 1);
    assert.equal(dups[0].id, c1.id);

    const dupsExcludeSelf = findDuplicateContactsByPhone(contactsAfterAdd, '+919876543210', '+91', c1.id);
    assert.equal(dupsExcludeSelf.length, 0);

    await db.khatabookEntries.put({
      id: 'kb_link_1',
      name: 'Rahul Test',
      personName: 'Rahul Test',
      contactId: c1.id,
      type: 'receivable',
      entryType: 'RECEIVABLE',
      amount: 1500,
      remainingAmount: 1500,
      description: 'Dinner split',
      date: '2026-04-10',
      isSettled: false,
      status: 'active',
      createdAt: '2026-04-10T10:00:00.000Z',
      updatedAt: '2026-04-10T10:00:00.000Z',
    } as unknown as KhatabookEntry);

    await assert.rejects(() => deleteKhataContactSafely(c1.id), /history|linked|archive/i);

    await archiveOrRestoreKhataContact(c1.id, 'archived');
    let loaded = await getKhataContacts();
    assert.equal(loaded[0].status, 'archived');
    await archiveOrRestoreKhataContact(c1.id, 'active');
    loaded = await getKhataContacts();
    assert.equal(loaded[0].status, 'active');

    const c2 = await saveKhataContact({
      name: 'Unused Person',
      phone: '9123456789',
      countryCode: '+91',
      status: 'active',
    });
    await deleteKhataContactSafely(c2.id);
    loaded = await getKhataContacts();
    assert.equal(loaded.length, 1);
  });

  it('keeps gross receivable and gross payable strictly separate per person', () => {
    const entries = [
      {
        id: 'e1',
        name: 'Amit Sample',
        personName: 'Amit Sample',
        type: 'receivable',
        entryType: 'RECEIVABLE',
        amount: 5000,
        remainingAmount: 5000,
        description: 'Flight',
        date: '2026-04-01',
        isSettled: false,
        status: 'active',
        createdAt: '2026-04-01T10:00:00.000Z',
        updatedAt: '2026-04-01T10:00:00.000Z',
      },
      {
        id: 'e2',
        name: 'Amit Sample',
        personName: 'Amit Sample',
        type: 'payable',
        entryType: 'PAYABLE',
        amount: 2000,
        remainingAmount: 2000,
        description: 'Hotel',
        date: '2026-04-02',
        isSettled: false,
        status: 'active',
        createdAt: '2026-04-02T10:00:00.000Z',
        updatedAt: '2026-04-02T10:00:00.000Z',
      },
    ] as unknown as KhatabookEntry[];

    const ledgers = buildPersonWiseLedgers(entries, []);
    assert.equal(ledgers.length, 1);
    assert.equal(ledgers[0].totalReceivable, 5000);
    assert.equal(ledgers[0].totalPayable, 2000);
    assert.equal(ledgers[0].netPosition, 3000);
  });

  it('composes EN, HI, BN reminder messages and respects Privacy Mode masking', () => {
    const enMsg = composeKhataReminderMessage({
      personName: 'Priya',
      direction: 'RECEIVABLE',
      amount: 2500,
      templateId: 'friendly',
      language: 'en',
      privacyMode: false,
    });
    assert.ok(enMsg.includes('Priya'));
    assert.ok(enMsg.includes('2,500'));

    const hiMsg = composeKhataReminderMessage({
      personName: 'प्रिया',
      direction: 'RECEIVABLE',
      amount: 2500,
      templateId: 'friendly',
      language: 'hi',
    });
    assert.ok(hiMsg.length > 10);

    const bnMsg = composeKhataReminderMessage({
      personName: 'প্রিয়া',
      direction: 'RECEIVABLE',
      amount: 2500,
      templateId: 'friendly',
      language: 'bn',
    });
    assert.ok(bnMsg.length > 10);

    const maskedMsg = composeKhataReminderMessage({
      personName: 'Priya',
      direction: 'RECEIVABLE',
      amount: 2500,
      templateId: 'short',
      language: 'en',
      privacyMode: true,
    });
    assert.ok(!maskedMsg.includes('2,500'));
    assert.ok(maskedMsg.includes('•'));
  });

  it('logs reminder composer opens truthfully (never SENT/DELIVERED)', async () => {
    await logKhataReminderActivity({
      personId: 'contact_priya',
      channel: 'whatsapp',
      status: 'COMPOSER_OPENED',
      language: 'en',
      templateId: 'friendly',
    });
    const logs = await getKhataReminderLogs();
    assert.equal(logs.length, 1);
    assert.equal(logs[0].status, 'COMPOSER_OPENED');
    assert.notEqual(logs[0].status as string, 'SENT');
    assert.notEqual(logs[0].status as string, 'DELIVERED');
  });

  it('builds person-wise statements and neutralizes CSV formula injection', () => {
    const entries = [
      {
        id: 's1',
        name: 'Ravi',
        personName: 'Ravi',
        type: 'receivable',
        entryType: 'RECEIVABLE',
        amount: 3000,
        remainingAmount: 3000,
        notes: '=CMD("calc")',
        description: '=CMD("calc")',
        date: '2026-04-05',
        isSettled: false,
        status: 'active',
        createdAt: '2026-04-05T10:00:00.000Z',
        updatedAt: '2026-04-05T10:00:00.000Z',
      },
    ] as unknown as KhatabookEntry[];
    const stmt = buildPersonStatement('Ravi', entries, '2026-04-01', '2026-04-30');
    assert.equal(stmt.newReceivables, 3000);
    assert.equal(stmt.closingReceivable, 3000);

    const txt = formatPersonStatementText(stmt, false);
    assert.ok(txt.includes('Ravi'));
    const csv = formatPersonStatementCsv(stmt, false);
    assert.ok(csv.includes("'=CMD"), 'Formula injection payload must be escaped with leading apostrophe');
    const maskedCsv = formatPersonStatementCsv(stmt, true);
    assert.ok(!maskedCsv.includes('3000'));
  });

  it('clears contacts and reminder logs on RESET 01 Start Fresh and Factory Reset', () => {
    const existing = {
      id: 'user_settings',
      currency: 'INR',
      khatabookContacts: [{ id: 'c1', name: 'A', phone: '+919999999999', countryCode: '+91', status: 'active', createdAt: '', updatedAt: '' }],
      khatabookReminderLogs: [{ id: 'l1' }],
      customCardDesigns: [{ id: 'd1' }],
    } as unknown as UserSettings;

    const fresh = reconstructStartFreshSettings(existing, 2, '2026-05-01T00:00:00.000Z');
    assert.deepEqual(fresh.khatabookContacts, []);
    assert.deepEqual(fresh.khatabookReminderLogs, []);
    assert.deepEqual(fresh.customCardDesigns, []);

    const factory = reconstructFactoryResetSettings(existing, 3, { resetSecurity: false, nowIso: '2026-05-01T00:00:00.000Z' });
    assert.deepEqual(factory.khatabookContacts, []);
    assert.deepEqual(factory.khatabookReminderLogs, []);
    assert.deepEqual(factory.customCardDesigns, []);
  });
});
