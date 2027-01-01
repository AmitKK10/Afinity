/**
 * AFINITY — KH 02: Person-Wise Personal Khata Service
 *
 * Extends the existing authoritative `khatabookEntries` engine without creating a parallel accounting ledger.
 * Zero DB schema migration: contacts, reminder logs, and reminder preferences live on `UserSettings`
 * (`id: 'user_settings'`), automatically backed up/restored and cleared by RESET 01.
 *
 * Security & Honesty Guarantees:
 * - Zero automatic WhatsApp or SMS sending
 * - Zero third-party contact uploads
 * - Never claims SENT or DELIVERED status (only COMPOSER_OPENED / MESSAGE_COPIED)
 * - Never automatically includes bank account numbers or sensitive financial details
 * - Privacy Mode masks phone numbers and monetary amounts
 */

import { db } from './db';
import type {
  KhatabookContact,
  KhatabookEntry,
  KhatabookReminderLog,
  KhatabookReminderPreferences,
  KhataReminderChannel,
  KhataReminderLanguage,
  KhataReminderStatus,
  KhataReminderTemplateId,
} from '../types';
import { formatRupee, PRIVACY_MASK } from '../utils/formatters';

function csvSafeCell(value: unknown): string {
  const str = String(value ?? '');
  const needsPrefix = /^[=+\-@\t\r]/.test(str);
  const safe = needsPrefix ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export const DEFAULT_REMINDER_PREFS: KhatabookReminderPreferences = {
  defaultLanguage: 'en',
  defaultTemplate: 'friendly',
  includePersonName: true,
  includeAmount: true,
  includeDescription: true,
  includeDate: false,
  includeDueDate: true,
  includeMultipleItems: true,
  customPaymentInstructions: '',
};

const AVATAR_COLORS = ['#8a5d2e', '#1e40af', '#047857', '#7c2d12', '#6d28d9', '#0f766e', '#be185d', '#334155'];

export function generateKhataId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function computeInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function pickAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

// ── Phone Normalization & Privacy Masking ─────────────────────────────────────

export interface NormalizedPhone {
  /** Digits only WITH country calling code (safe for wa.me/{digits}) */
  waDigits: string;
  /** E.164 format (+{digits}) safe for sms: */
  e164: string;
  /** Human-readable display format */
  display: string;
  /** Country calling code with leading + */
  countryCode: string;
  /** Local subscriber digits */
  localDigits: string;
  isValid: boolean;
  error?: string;
}

export function normalizePhoneNumber(
  rawPhone?: string | null,
  defaultCountryCode = '+91'
): NormalizedPhone {
  const cleaned = (rawPhone || '').toString().trim();
  const safeCC = normalizeCountryCode(defaultCountryCode);

  if (!cleaned) {
    return {
      waDigits: '',
      e164: '',
      display: '',
      countryCode: safeCC,
      localDigits: '',
      isValid: false,
      error: 'Phone number is empty.',
    };
  }

  const hasExplicitPlus = cleaned.startsWith('+');
  const hasDoubleZero = !hasExplicitPlus && cleaned.startsWith('00');
  const rawDigits = cleaned.replace(/\D/g, '');

  if (rawDigits.length < 7 || rawDigits.length > 15) {
    return {
      waDigits: '',
      e164: '',
      display: cleaned,
      countryCode: safeCC,
      localDigits: rawDigits,
      isValid: false,
      error: 'Enter a valid phone number (7–15 digits).',
    };
  }

  if (hasExplicitPlus || hasDoubleZero) {
    const intlDigits = hasDoubleZero ? rawDigits.slice(2) : rawDigits;
    if (intlDigits.length < 8 || intlDigits.length > 15) {
      return {
        waDigits: '',
        e164: '',
        display: cleaned,
        countryCode: safeCC,
        localDigits: intlDigits,
        isValid: false,
        error: 'Enter a valid international phone number.',
      };
    }
    // Preserve explicit international calling code (do NOT prepend +91!)
    const detectedCC = intlDigits.startsWith('91') && intlDigits.length === 12
      ? '+91'
      : intlDigits.startsWith('1') && intlDigits.length === 11
      ? '+1'
      : intlDigits.startsWith('44') && intlDigits.length === 12
      ? '+44'
      : `+${intlDigits.slice(0, Math.min(3, intlDigits.length - 7))}`;
    const local = intlDigits.slice(detectedCC.length - 1);
    return {
      waDigits: intlDigits,
      e164: `+${intlDigits}`,
      display: `${detectedCC} ${local}`,
      countryCode: detectedCC,
      localDigits: local,
      isValid: true,
    };
  }

  const ccDigits = safeCC.replace(/\D/g, '');
  let local = rawDigits;
  // Strip single leading trunk 0 for Indian 11-digit numbers (09876543210)
  if (ccDigits === '91' && local.length === 11 && local.startsWith('0')) {
    local = local.slice(1);
  }
  // If user already typed 91XXXXXXXXXX (12 digits) without +, keep as India +91
  if (ccDigits === '91' && local.length === 12 && local.startsWith('91')) {
    local = local.slice(2);
  }

  if (ccDigits === '91' && local.length !== 10) {
    return {
      waDigits: '',
      e164: '',
      display: cleaned,
      countryCode: safeCC,
      localDigits: local,
      isValid: false,
      error: 'Indian mobile numbers should have 10 digits.',
    };
  }

  const fullDigits = `${ccDigits}${local}`;
  if (fullDigits.length < 8 || fullDigits.length > 15) {
    return {
      waDigits: '',
      e164: '',
      display: cleaned,
      countryCode: safeCC,
      localDigits: local,
      isValid: false,
      error: 'Enter a valid phone number.',
    };
  }

  return {
    waDigits: fullDigits,
    e164: `+${fullDigits}`,
    display: `${safeCC} ${local}`,
    countryCode: safeCC,
    localDigits: local,
    isValid: true,
  };
}

export function normalizeCountryCode(cc?: string | null): string {
  const digits = (cc || '+91').replace(/\D/g, '');
  if (!digits) return '+91';
  return `+${digits.slice(0, 4)}`;
}

export function maskPhoneNumber(rawPhone?: string | null, privacyMode = false): string {
  const cleaned = (rawPhone || '').trim();
  if (!cleaned) return '';
  if (!privacyMode) return cleaned;
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length <= 4) return '••••';
  return `••••••${digits.slice(-4)}`;
}

// ── WhatsApp Click-to-Chat & Native SMS URI Builders ──────────────────────────

export function buildWhatsAppUrl(
  rawPhone: string,
  message: string,
  defaultCountryCode = '+91'
): { url: string | null; normalized: NormalizedPhone; error?: string } {
  const normalized = normalizePhoneNumber(rawPhone, defaultCountryCode);
  if (!normalized.isValid) {
    return { url: null, normalized, error: normalized.error || 'Invalid phone number.' };
  }
  const encoded = encodeURIComponent(message.trim());
  const url = `https://wa.me/${normalized.waDigits}?text=${encoded}`;
  return { url, normalized };
}

export function buildSmsUri(
  rawPhone: string,
  message: string,
  defaultCountryCode = '+91',
  platform: 'android' | 'ios' | 'other' = 'other'
): { uri: string | null; normalized: NormalizedPhone; error?: string } {
  const normalized = normalizePhoneNumber(rawPhone, defaultCountryCode);
  if (!normalized.isValid) {
    return { uri: null, normalized, error: normalized.error || 'Invalid phone number.' };
  }
  const encoded = encodeURIComponent(message.trim());
  const sep = platform === 'ios' ? '&' : '?';
  const uri = `sms:${normalized.e164}${sep}body=${encoded}`;
  return { uri, normalized };
}

export function detectMobilePlatform(): 'android' | 'ios' | 'other' {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'other';
}

// ── Entry Normalization Helpers ───────────────────────────────────────────────

export function getKhataEntryType(entry: KhatabookEntry): 'RECEIVABLE' | 'PAYABLE' {
  const t = String(entry.entryType || entry.type || 'RECEIVABLE').toUpperCase();
  return t === 'PAYABLE' ? 'PAYABLE' : 'RECEIVABLE';
}

export function getKhataEntryRemaining(entry: KhatabookEntry): number {
  if (entry.isSettled || String(entry.status).toUpperCase() === 'PAID') return 0;
  if (entry.remainingAmount !== undefined && Number.isFinite(Number(entry.remainingAmount))) {
    return Math.max(0, Number(entry.remainingAmount));
  }
  if (entry.originalAmount !== undefined && entry.paidAmount !== undefined) {
    return Math.max(0, Number(entry.originalAmount) - Number(entry.paidAmount));
  }
  return Math.max(0, Number(entry.amount || 0));
}

export function getKhataEntryOriginal(entry: KhatabookEntry): number {
  if (entry.originalAmount !== undefined && Number(entry.originalAmount) > 0) {
    return Number(entry.originalAmount);
  }
  return Math.max(Number(entry.amount || 0), getKhataEntryRemaining(entry) + Number(entry.paidAmount || 0));
}

export function isKhataEntryTrackingOnly(entry: KhatabookEntry): boolean {
  return entry.accountingMode === 'tracking_only' || entry.includeInNetWorth === false;
}

export function isKhataEntryArchived(entry: KhatabookEntry): boolean {
  const s = String(entry.status || '').toUpperCase();
  return s === 'ARCHIVED' || s === 'CANCELLED';
}

export function isKhataEntryOverdue(entry: KhatabookEntry, todayIso = new Date().toISOString().slice(0, 10)): boolean {
  if (isKhataEntryArchived(entry)) return false;
  if (getKhataEntryRemaining(entry) <= 0.004) return false;
  if (!entry.dueDate) return false;
  return entry.dueDate.slice(0, 10) < todayIso;
}

// ── Duplicate Phone Detection & Person-Wise Aggregation ───────────────────────

export function findDuplicateContactsByPhone(
  contacts: KhatabookContact[],
  rawPhone: string,
  countryCode = '+91',
  excludeContactId?: string
): KhatabookContact[] {
  const norm = normalizePhoneNumber(rawPhone, countryCode);
  if (!norm.isValid) return [];
  return contacts.filter((c) => {
    if (excludeContactId && c.id === excludeContactId) return false;
    if (!c.phone) return false;
    const cn = normalizePhoneNumber(c.phone, c.countryCode || '+91');
    return cn.isValid && cn.waDigits === norm.waDigits;
  });
}

export interface PersonLedgerSummary {
  contactId: string;
  isVirtualContact: boolean;
  contact: KhatabookContact;
  entries: KhatabookEntry[];
  /** Gross pending amount you will receive (never silently offset by payables) */
  totalReceivable: number;
  /** Gross pending amount you need to pay (never silently offset by receivables) */
  totalPayable: number;
  /** Explicit signed net position = totalReceivable - totalPayable */
  netPosition: number;
  pendingCount: number;
  overdueCount: number;
  settledCount: number;
  trackingOnlyCount: number;
  lastTransactionDate?: string;
  lastReminderAt?: string;
}

export function buildPersonWiseLedgers(
  entries: KhatabookEntry[],
  contacts: KhatabookContact[] = [],
  reminderLogs: KhatabookReminderLog[] = [],
  todayIso = new Date().toISOString().slice(0, 10)
): PersonLedgerSummary[] {
  const contactById = new Map<string, KhatabookContact>();
  for (const c of contacts) {
    contactById.set(c.id, c);
  }

  const lastReminderByPerson = new Map<string, string>();
  for (const log of reminderLogs) {
    const prev = lastReminderByPerson.get(log.personId);
    if (!prev || log.timestamp > prev) {
      lastReminderByPerson.set(log.personId, log.timestamp);
    }
  }

  const buckets = new Map<string, { contact: KhatabookContact; isVirtual: boolean; entries: KhatabookEntry[] }>();

  // Seed all stored contacts so empty/newly created contacts appear immediately
  for (const c of contacts) {
    buckets.set(c.id, { contact: c, isVirtual: false, entries: [] });
  }

  // Group entries strictly by stable contactId first; fallback to distinct legacy key (never auto-merge different names!)
  for (const entry of entries || []) {
    if (!entry) continue;
    if (entry.contactId && contactById.has(entry.contactId)) {
      buckets.get(entry.contactId)!.entries.push(entry);
      continue;
    }
    const rawName = (entry.personName || 'Unknown').trim();
    const rawPhone = (entry.phone || entry.contactNumber || '').trim();
    // Separate legacy entries with same name but different phone numbers
    const legacyKey = `legacy:${rawName.toLowerCase()}::${rawPhone.replace(/\D/g, '')}`;
    if (!buckets.has(legacyKey)) {
      buckets.set(legacyKey, {
        isVirtual: true,
        entries: [],
        contact: {
          id: legacyKey,
          name: rawName,
          phone: rawPhone || undefined,
          countryCode: entry.countryCode || '+91',
          initials: computeInitials(rawName),
          avatarColor: pickAvatarColor(legacyKey),
          status: isKhataEntryArchived(entry) ? 'archived' : 'active',
          createdAt: entry.createdAt || new Date().toISOString(),
          updatedAt: entry.updatedAt || entry.createdAt || new Date().toISOString(),
        },
      });
    }
    buckets.get(legacyKey)!.entries.push(entry);
  }

  const summaries: PersonLedgerSummary[] = [];
  for (const [contactId, bucket] of buckets.entries()) {
    let totalReceivable = 0;
    let totalPayable = 0;
    let pendingCount = 0;
    let overdueCount = 0;
    let settledCount = 0;
    let trackingOnlyCount = 0;
    let lastTransactionDate: string | undefined;

    for (const e of bucket.entries) {
      const archived = isKhataEntryArchived(e);
      if (isKhataEntryTrackingOnly(e)) trackingOnlyCount++;
      const d = (e.date || e.createdAt || '').slice(0, 10);
      if (d && (!lastTransactionDate || d > lastTransactionDate)) {
        lastTransactionDate = d;
      }
      if (archived) continue;

      const rem = getKhataEntryRemaining(e);
      if (rem <= 0.004) {
        settledCount++;
        continue;
      }
      pendingCount++;
      if (isKhataEntryOverdue(e, todayIso)) overdueCount++;

      // Do NOT silently offset separate receivables and payables
      if (getKhataEntryType(e) === 'RECEIVABLE') {
        totalReceivable += rem;
      } else {
        totalPayable += rem;
      }
    }

    totalReceivable = Math.round(totalReceivable * 100) / 100;
    totalPayable = Math.round(totalPayable * 100) / 100;

    summaries.push({
      contactId,
      isVirtualContact: bucket.isVirtual,
      contact: bucket.contact,
      entries: [...bucket.entries].sort((a, b) => (b.date || b.createdAt || '').localeCompare(a.date || a.createdAt || '')),
      totalReceivable,
      totalPayable,
      netPosition: Math.round((totalReceivable - totalPayable) * 100) / 100,
      pendingCount,
      overdueCount,
      settledCount,
      trackingOnlyCount,
      lastTransactionDate,
      lastReminderAt: lastReminderByPerson.get(contactId),
    });
  }

  return summaries.sort((a, b) => {
    const aActive = Math.max(a.totalReceivable, a.totalPayable);
    const bActive = Math.max(b.totalReceivable, b.totalPayable);
    if (bActive !== aActive) return bActive - aActive;
    return a.contact.name.localeCompare(b.contact.name);
  });
}

// ── Multi-Language Reminder Message Templates (EN / HI / BN) ──────────────────

export interface ReminderComposeOptions {
  personName: string;
  direction: 'RECEIVABLE' | 'PAYABLE' | 'SETTLEMENT' | 'STATEMENT';
  amount: number;
  remainingBalance?: number;
  description?: string;
  date?: string;
  dueDate?: string;
  multipleItems?: Array<{ description: string; remaining: number; date?: string }>;
  templateId: KhataReminderTemplateId;
  language: KhataReminderLanguage;
  includePersonName?: boolean;
  includeAmount?: boolean;
  includeDescription?: boolean;
  includeDate?: boolean;
  includeDueDate?: boolean;
  includeMultipleItems?: boolean;
  customPaymentInstructions?: string;
  customMessage?: string;
  privacyMode?: boolean;
}

export function composeKhataReminderMessage(opts: ReminderComposeOptions): string {
  if (opts.templateId === 'custom' && opts.customMessage !== undefined) {
    return opts.customMessage;
  }

  const mask = Boolean(opts.privacyMode);
  const name = opts.includePersonName !== false ? (opts.personName || 'Friend').trim() : '';
  const amtText = opts.includeAmount !== false ? (mask ? `₹${PRIVACY_MASK}` : formatRupee(opts.amount, { maskIfPrivate: false })) : '';
  const remText =
    opts.remainingBalance !== undefined
      ? mask
        ? `₹${PRIVACY_MASK}`
        : formatRupee(opts.remainingBalance, { maskIfPrivate: false })
      : '';
  const desc = opts.includeDescription !== false && opts.description ? opts.description.trim() : '';
  const datePart = opts.includeDate && opts.date ? ` (${opts.date.slice(0, 10)})` : '';
  const duePart = opts.includeDueDate && opts.dueDate ? opts.dueDate.slice(0, 10) : '';
  const instructions = opts.customPaymentInstructions?.trim() || '';

  const lang = opts.language || 'en';
  const greeting =
    lang === 'hi'
      ? name ? `नमस्ते ${name},` : 'नमस्ते,'
      : lang === 'bn'
      ? name ? `নমস্কার ${name},` : 'নমস্কার,'
      : name ? `Hi ${name},` : 'Hi,';

  const lines: string[] = [greeting, ''];

  if (opts.direction === 'SETTLEMENT' || opts.templateId === 'acknowledgement') {
    if (lang === 'hi') {
      lines.push(
        `${desc ? `${desc} के लिए ` : ''}${amtText || 'भुगतान'} प्राप्त हुआ।${remText ? ` शेष बकाया राशि ${remText} है।` : ''}`
      );
      lines.push('', 'धन्यवाद!');
    } else if (lang === 'bn') {
      lines.push(
        `${desc ? `${desc}-এর জন্য ` : ''}${amtText || 'পেমেন্ট'} পাওয়া গেছে।${remText ? ` বাকি বকেয়া পরিমাণ ${remText}।` : ''}`
      );
      lines.push('', 'ধন্যবাদ!');
    } else {
      lines.push(
        `Received ${amtText || 'payment'}${desc ? ` towards ${desc}` : ''}.${remText ? ` Your remaining outstanding balance is ${remText}.` : ''}`
      );
      lines.push('', 'Thank you!');
    }
    return lines.join('\n');
  }

  if (opts.direction === 'PAYABLE') {
    if (lang === 'hi') {
      lines.push(
        `मेरी ओर से आपको ${amtText || 'एक राशि'}${desc ? ` (${desc}${datePart})` : datePart} देना बाकी है।${duePart ? ` नियत तिथि: ${duePart}।` : ''}`
      );
      lines.push('', 'धन्यवाद!');
    } else if (lang === 'bn') {
      lines.push(
        `আমার পক্ষ থেকে আপনাকে ${amtText || 'একটি পরিমাণ'}${desc ? ` (${desc}${datePart})` : datePart} দেওয়া বাকি আছে।${duePart ? ` নির্ধারিত তারিখ: ${duePart}।` : ''}`
      );
      lines.push('', 'ধন্যবাদ!');
    } else {
      lines.push(
        `I have ${amtText || 'a payment'} pending to pay you${desc ? ` towards ${desc}${datePart}` : datePart}.${duePart ? ` Due date: ${duePart}.` : ''}`
      );
      lines.push('', 'Thank you!');
    }
    return lines.join('\n');
  }

  // RECEIVABLE or STATEMENT
  if (opts.templateId === 'short') {
    if (lang === 'hi') {
      lines.push(`स्मरण: ${amtText}${desc ? ` (${desc})` : ''} बकाया है। कृपया सुविधा अनुसार भुगतान करें।`);
    } else if (lang === 'bn') {
      lines.push(`মনে করিয়ে দিচ্ছি: ${amtText}${desc ? ` (${desc})` : ''} বাকি আছে। সুবিধামতো পরিশোধ করুন।`);
    } else {
      lines.push(`Quick reminder: ${amtText}${desc ? ` for ${desc}` : ''} is pending. Please settle when convenient.`);
    }
  } else if (opts.templateId === 'formal') {
    if (lang === 'hi') {
      lines.push(
        `यह एक विनम्र स्मरण है कि${desc ? ` ${desc}${datePart} के संबंध में` : ''} ${amtText} की राशि बकाया है।${duePart ? ` नियत तिथि: ${duePart}।` : ''}`
      );
      lines.push('कृपया सुविधा अनुसार भुगतान करें।');
    } else if (lang === 'bn') {
      lines.push(
        `এটি একটি বিনীত অনুস্মারক যে${desc ? ` ${desc}${datePart} বাবদ` : ''} ${amtText} বকেয়া রয়েছে।${duePart ? ` নির্ধারিত তারিখ: ${duePart}।` : ''}`
      );
      lines.push('সুবিধামতো পরিশোধ করার অনুরোধ রইল।');
    } else {
      lines.push(
        `This is a polite reminder that a balance of ${amtText}${desc ? ` regarding ${desc}${datePart}` : datePart} remains pending.${duePart ? ` Due date: ${duePart}.` : ''}`
      );
      lines.push('Kindly arrange settlement at your convenience.');
    }
  } else {
    // friendly or statement
    if (lang === 'hi') {
      lines.push(
        `${desc ? `${desc}${datePart} के लिए ` : ''}आपकी ओर से ${amtText || 'एक भुगतान'} बकाया है।${duePart ? ` नियत तिथि: ${duePart}।` : ''}`
      );
      lines.push('कृपया सुविधा होने पर इसका निपटान करें।');
    } else if (lang === 'bn') {
      lines.push(
        `${desc ? `${desc}${datePart}-এর জন্য ` : ''}আপনার পক্ষ থেকে ${amtText || 'একটি পেমেন্ট'} বাকি আছে।${duePart ? ` নির্ধারিত তারিখ: ${duePart}।` : ''}`
      );
      lines.push('সুবিধামতো এটি পরিশোধ করে দেবেন।');
    } else {
      lines.push(
        `A payment of ${amtText || 'an amount'} is pending from your side${desc ? ` towards ${desc}${datePart}` : datePart}.${duePart ? ` Due date: ${duePart}.` : ''}`
      );
      lines.push('Please settle it when convenient.');
    }
  }

  if (opts.includeMultipleItems && opts.multipleItems && opts.multipleItems.length > 1) {
    lines.push('');
    lines.push(lang === 'hi' ? 'बकाया विवरण:' : lang === 'bn' ? 'বকেয়া তালিকা:' : 'Pending items:');
    for (const item of opts.multipleItems.slice(0, 12)) {
      const iAmt = mask ? `₹${PRIVACY_MASK}` : formatRupee(item.remaining, { maskIfPrivate: false });
      lines.push(`• ${item.description}: ${iAmt}${item.date ? ` (${item.date.slice(0, 10)})` : ''}`);
    }
  }

  if (instructions) {
    lines.push('');
    lines.push(instructions);
  }

  lines.push('');
  lines.push(lang === 'hi' ? 'धन्यवाद!' : lang === 'bn' ? 'ধন্যবাদ!' : 'Thank you!');
  return lines.join('\n');
}

// ── Person-Wise Statement Builder (Text & Formula-Safe CSV) ───────────────────

export interface PersonStatementResult {
  personName: string;
  startDate: string;
  endDate: string;
  openingReceivable: number;
  openingPayable: number;
  newReceivables: number;
  newPayables: number;
  settlementsReceived: number;
  settlementsPaid: number;
  closingReceivable: number;
  closingPayable: number;
  netClosing: number;
  entries: KhatabookEntry[];
}

export function buildPersonStatement(
  personName: string,
  entries: KhatabookEntry[],
  startDate: string,
  endDate: string
): PersonStatementResult {
  let openingReceivable = 0;
  let openingPayable = 0;
  let newReceivables = 0;
  let newPayables = 0;
  let settlementsReceived = 0;
  let settlementsPaid = 0;
  const periodEntries: KhatabookEntry[] = [];

  for (const e of entries) {
    if (isKhataEntryArchived(e)) continue;
    const txDate = (e.date || e.createdAt || '').slice(0, 10);
    const type = getKhataEntryType(e);
    const orig = getKhataEntryOriginal(e);
    const paid = Number(e.paidAmount || (e.isSettled ? orig : 0));

    if (startDate && txDate < startDate) {
      const rem = Math.max(0, orig - paid);
      if (type === 'RECEIVABLE') openingReceivable += rem;
      else openingPayable += rem;
      continue;
    }

    if (endDate && txDate > endDate) continue;

    periodEntries.push(e);
    if (type === 'RECEIVABLE') {
      newReceivables += orig;
      settlementsReceived += paid;
    } else {
      newPayables += orig;
      settlementsPaid += paid;
    }
  }

  const closingReceivable = Math.max(0, openingReceivable + newReceivables - settlementsReceived);
  const closingPayable = Math.max(0, openingPayable + newPayables - settlementsPaid);

  return {
    personName,
    startDate: startDate || 'All Time',
    endDate: endDate || new Date().toISOString().slice(0, 10),
    openingReceivable: Math.round(openingReceivable * 100) / 100,
    openingPayable: Math.round(openingPayable * 100) / 100,
    newReceivables: Math.round(newReceivables * 100) / 100,
    newPayables: Math.round(newPayables * 100) / 100,
    settlementsReceived: Math.round(settlementsReceived * 100) / 100,
    settlementsPaid: Math.round(settlementsPaid * 100) / 100,
    closingReceivable: Math.round(closingReceivable * 100) / 100,
    closingPayable: Math.round(closingPayable * 100) / 100,
    netClosing: Math.round((closingReceivable - closingPayable) * 100) / 100,
    entries: periodEntries.sort((a, b) => (a.date || '').localeCompare(b.date || '')),
  };
}

export function formatPersonStatementText(stmt: PersonStatementResult, privacyMode = false): string {
  const f = (v: number) => (privacyMode ? `₹${PRIVACY_MASK}` : formatRupee(v, { maskIfPrivate: false }));
  const lines = [
    `Personal Khata Statement — ${stmt.personName}`,
    `Period: ${stmt.startDate} to ${stmt.endDate}`,
    `----------------------------------------`,
    `Opening Receivable: ${f(stmt.openingReceivable)}`,
    `Opening Payable: ${f(stmt.openingPayable)}`,
    `New Receivables: ${f(stmt.newReceivables)}`,
    `New Payables: ${f(stmt.newPayables)}`,
    `Settlements Received: ${f(stmt.settlementsReceived)}`,
    `Settlements Paid: ${f(stmt.settlementsPaid)}`,
    `Closing Receivable: ${f(stmt.closingReceivable)}`,
    `Closing Payable: ${f(stmt.closingPayable)}`,
    `Net Closing Position: ${f(stmt.netClosing)}`,
  ];
  if (stmt.entries.length > 0) {
    lines.push('', 'Transactions:');
    for (const e of stmt.entries) {
      const type = getKhataEntryType(e);
      const rem = getKhataEntryRemaining(e);
      lines.push(
        `• ${(e.date || '').slice(0, 10)} | ${type} | ${e.notes || e.reason || 'Entry'} | Orig: ${f(getKhataEntryOriginal(e))} | Rem: ${f(rem)}`
      );
    }
  }
  return lines.join('\n');
}

export function formatPersonStatementCsv(stmt: PersonStatementResult, privacyMode = false): string {
  const rows = [
    ['Date', 'Type', 'Description', 'Accounting Mode', 'Original Amount', 'Settled Amount', 'Remaining Amount', 'Due Date', 'Status'].map(csvSafeCell).join(','),
  ];
  for (const e of stmt.entries) {
    const orig = getKhataEntryOriginal(e);
    const rem = getKhataEntryRemaining(e);
    const paid = Math.max(0, orig - rem);
    rows.push(
      [
        (e.date || '').slice(0, 10),
        getKhataEntryType(e),
        e.notes || e.reason || '',
        e.accountingMode || (e.includeInNetWorth === false ? 'tracking_only' : 'opening'),
        privacyMode ? PRIVACY_MASK : orig.toFixed(2),
        privacyMode ? PRIVACY_MASK : paid.toFixed(2),
        privacyMode ? PRIVACY_MASK : rem.toFixed(2),
        e.dueDate ? e.dueDate.slice(0, 10) : '',
        e.status || '',
      ]
        .map(csvSafeCell)
        .join(',')
    );
  }
  return rows.join('\n');
}

// ── IndexedDB Persistence Helpers (stored on UserSettings, zero migration) ────

export async function getKhataContacts(): Promise<KhatabookContact[]> {
  const settings = await db.settings.get('user_settings');
  return settings?.khatabookContacts || [];
}

export async function saveKhataContact(
  input: Omit<KhatabookContact, 'id' | 'createdAt' | 'updatedAt' | 'initials' | 'avatarColor'> & { id?: string }
): Promise<KhatabookContact> {
  const now = new Date().toISOString();
  const name = input.name.trim();
  if (!name) throw new Error('Contact name is required.');

  const settings = (await db.settings.get('user_settings')) || {
    id: 'user_settings',
    currency: 'INR' as const,
    theme: 'titanium_dark',
    numberingSystem: 'indian' as const,
    biometricLock: false,
    dataVersion: 2,
  };

  const existingList = [...(settings.khatabookContacts || [])];
  const existingIdx = input.id ? existingList.findIndex((c) => c.id === input.id) : -1;

  const saved: KhatabookContact =
    existingIdx >= 0
      ? {
          ...existingList[existingIdx],
          ...input,
          name,
          countryCode: normalizeCountryCode(input.countryCode || existingList[existingIdx].countryCode),
          initials: computeInitials(name),
          updatedAt: now,
        }
      : {
          ...input,
          id: input.id || generateKhataId('contact'),
          name,
          countryCode: normalizeCountryCode(input.countryCode),
          initials: computeInitials(name),
          avatarColor: pickAvatarColor(`${name}_${now}`),
          status: input.status || 'active',
          createdAt: now,
          updatedAt: now,
        };

  if (existingIdx >= 0) existingList[existingIdx] = saved;
  else existingList.unshift(saved);

  await db.settings.put({ ...settings, khatabookContacts: existingList });
  return saved;
}

export async function deleteKhataContactSafely(contactId: string): Promise<void> {
  const allEntries = await db.khatabookEntries.toArray();
  const hasFinancialHistory = allEntries.some((e) => e.contactId === contactId);
  if (hasFinancialHistory) {
    throw new Error('Cannot delete a contact with existing financial history. Archive the contact instead to preserve accounting records.');
  }
  const settings = await db.settings.get('user_settings');
  if (!settings) return;
  const next = (settings.khatabookContacts || []).filter((c) => c.id !== contactId);
  await db.settings.put({ ...settings, khatabookContacts: next });
}

export async function archiveOrRestoreKhataContact(
  contactId: string,
  status: 'active' | 'archived'
): Promise<void> {
  const settings = await db.settings.get('user_settings');
  if (!settings) return;
  const now = new Date().toISOString();
  const next = (settings.khatabookContacts || []).map((c) =>
    c.id === contactId ? { ...c, status, updatedAt: now } : c
  );
  await db.settings.put({ ...settings, khatabookContacts: next });
}

export async function logKhataReminderActivity(params: {
  personId: string;
  relatedEntryId?: string;
  channel: KhataReminderChannel;
  status: KhataReminderStatus;
  language: KhataReminderLanguage;
  templateId: KhataReminderTemplateId;
}): Promise<KhatabookReminderLog> {
  const entry: KhatabookReminderLog = {
    id: generateKhataId('rem'),
    personId: params.personId,
    relatedEntryId: params.relatedEntryId,
    channel: params.channel,
    status: params.status,
    language: params.language,
    templateId: params.templateId,
    timestamp: new Date().toISOString(),
  };
  const settings = await db.settings.get('user_settings');
  if (settings) {
    const existing = settings.khatabookReminderLogs || [];
    // Keep bounded local log (latest 500 entries)
    await db.settings.put({ ...settings, khatabookReminderLogs: [entry, ...existing].slice(0, 500) });
  }
  return entry;
}

export async function getKhataReminderLogs(): Promise<KhatabookReminderLog[]> {
  const settings = await db.settings.get('user_settings');
  return settings?.khatabookReminderLogs || [];
}

export async function getKhataReminderPrefs(): Promise<KhatabookReminderPreferences> {
  const settings = await db.settings.get('user_settings');
  return { ...DEFAULT_REMINDER_PREFS, ...(settings?.khatabookReminderPrefs || {}) };
}

export async function saveKhataReminderPrefs(prefs: Partial<KhatabookReminderPreferences>): Promise<KhatabookReminderPreferences> {
  const settings = await db.settings.get('user_settings');
  const merged = { ...DEFAULT_REMINDER_PREFS, ...(settings?.khatabookReminderPrefs || {}), ...prefs };
  if (settings) {
    await db.settings.put({ ...settings, khatabookReminderPrefs: merged });
  }
  return merged;
}

/**
 * Explicitly associates historical Khatabook entries lacking a `contactId` with an existing contact.
 * Runs inside a single atomic Dexie `rw` transaction and never alters financial amounts or balances.
 */
export async function linkLegacyKhataEntriesToContact(
  entryIds: string[],
  contactId: string
): Promise<number> {
  if (!entryIds.length || !contactId) return 0;
  let linkedCount = 0;
  await db.transaction('rw', [db.settings, db.khatabookEntries], async () => {
    const settings = await db.settings.get('user_settings');
    const contact = (settings?.khatabookContacts || []).find((c) => c.id === contactId);
    if (!contact) {
      throw new Error('Selected contact was not found.');
    }
    const now = new Date().toISOString();
    for (const id of entryIds) {
      const entry = await db.khatabookEntries.get(id);
      if (!entry) continue;
      if (entry.contactId === contactId) continue;
      await db.khatabookEntries.put({
        ...entry,
        contactId: contact.id,
        personName: contact.name,
        phone: entry.phone || contact.phone,
        countryCode: entry.countryCode || contact.countryCode,
        updatedAt: now,
      });
      linkedCount += 1;
    }
  });
  return linkedCount;
}

