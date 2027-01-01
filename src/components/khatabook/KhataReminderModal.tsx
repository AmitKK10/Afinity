import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  MessageCircle,
  MessageSquare,
  Copy,
  Check,
  Eye,
  EyeOff,
  AlertCircle,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import type {
  KhatabookContact,
  KhatabookEntry,
  KhataReminderLanguage,
  KhataReminderTemplateId,
} from '../../types';
import {
  buildSmsUri,
  buildWhatsAppUrl,
  composeKhataReminderMessage,
  detectMobilePlatform,
  getKhataEntryRemaining,
  getKhataReminderPrefs,
  logKhataReminderActivity,
  maskPhoneNumber,
} from '../../services/personalKhataService';
import { copyTextSafely } from '../../utils/cashflowDisplayPrefs';
import { getGlobalDisplayPreferences } from '../../utils/formatters';

interface KhataReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  contact: KhatabookContact;
  direction: 'RECEIVABLE' | 'PAYABLE' | 'SETTLEMENT' | 'STATEMENT';
  amount: number;
  remainingBalance?: number;
  description?: string;
  date?: string;
  dueDate?: string;
  relatedEntryId?: string;
  multipleItems?: KhatabookEntry[];
  onLogged?: () => void;
  onToast?: (msg: string) => void;
}

const LANGUAGES: Array<{ id: KhataReminderLanguage; label: string }> = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
  { id: 'bn', label: 'বাংলা' },
];

const TEMPLATES: Array<{ id: KhataReminderTemplateId; label: string }> = [
  { id: 'friendly', label: 'Friendly' },
  { id: 'short', label: 'Short' },
  { id: 'formal', label: 'Formal' },
  { id: 'acknowledgement', label: 'Receipt' },
  { id: 'statement', label: 'Statement' },
  { id: 'custom', label: 'Custom' },
];

export const KhataReminderModal: React.FC<KhataReminderModalProps> = ({
  isOpen,
  onClose,
  contact,
  direction,
  amount,
  remainingBalance,
  description,
  date,
  dueDate,
  relatedEntryId,
  multipleItems = [],
  onLogged,
  onToast,
}) => {
  const globalPrivacy = Boolean(getGlobalDisplayPreferences().privacyMode);
  const [unmasked, setUnmasked] = useState(!globalPrivacy);
  const [phone, setPhone] = useState(contact.phone || '');
  const [language, setLanguage] = useState<KhataReminderLanguage>('en');
  const [templateId, setTemplateId] = useState<KhataReminderTemplateId>(
    direction === 'SETTLEMENT' ? 'acknowledgement' : 'friendly'
  );
  const [includePersonName, setIncludePersonName] = useState(true);
  const [includeAmount, setIncludeAmount] = useState(true);
  const [includeDescription, setIncludeDescription] = useState(true);
  const [includeDate, setIncludeDate] = useState(false);
  const [includeDueDate, setIncludeDueDate] = useState(true);
  const [includeMultipleItems, setIncludeMultipleItems] = useState(multipleItems.length > 1);
  const [paymentInstructions, setPaymentInstructions] = useState('');
  const [customDraft, setCustomDraft] = useState('');
  const [isEdited, setIsEdited] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setUnmasked(!globalPrivacy);
    setPhone(contact.phone || '');
    setIsEdited(false);
    setCopied(false);
    setFeedback('');
    setTemplateId(direction === 'SETTLEMENT' ? 'acknowledgement' : direction === 'STATEMENT' ? 'statement' : 'friendly');
    setIncludeMultipleItems(multipleItems.length > 1);
    getKhataReminderPrefs()
      .then((p) => {
        setLanguage(p.defaultLanguage);
        setIncludePersonName(p.includePersonName);
        setIncludeAmount(p.includeAmount);
        setIncludeDescription(p.includeDescription);
        setIncludeDate(p.includeDate);
        setIncludeDueDate(p.includeDueDate);
        setPaymentInstructions(p.customPaymentInstructions || '');
      })
      .catch(() => {});
  }, [isOpen, contact, direction, globalPrivacy, multipleItems.length]);

  const generatedMessage = useMemo(
    () =>
      composeKhataReminderMessage({
        personName: contact.name,
        direction,
        amount,
        remainingBalance,
        description,
        date,
        dueDate,
        multipleItems: multipleItems.map((e) => ({
          description: e.notes || e.reason || 'Pending entry',
          remaining: getKhataEntryRemaining(e),
          date: e.date,
        })),
        templateId,
        language,
        includePersonName,
        includeAmount,
        includeDescription,
        includeDate,
        includeDueDate,
        includeMultipleItems,
        customPaymentInstructions: paymentInstructions,
        privacyMode: !unmasked,
      }),
    [
      contact.name,
      direction,
      amount,
      remainingBalance,
      description,
      date,
      dueDate,
      multipleItems,
      templateId,
      language,
      includePersonName,
      includeAmount,
      includeDescription,
      includeDate,
      includeDueDate,
      includeMultipleItems,
      paymentInstructions,
      unmasked,
    ]
  );

  const activeMessage = isEdited ? customDraft : generatedMessage;

  const waBuild = useMemo(
    () => buildWhatsAppUrl(phone, activeMessage, contact.countryCode || '+91'),
    [phone, activeMessage, contact.countryCode]
  );

  const smsBuild = useMemo(
    () => buildSmsUri(phone, activeMessage, contact.countryCode || '+91', detectMobilePlatform()),
    [phone, activeMessage, contact.countryCode]
  );

  if (!isOpen) return null;

  const handleCopy = async () => {
    const ok = await copyTextSafely(activeMessage);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      await logKhataReminderActivity({
        personId: contact.id,
        relatedEntryId,
        channel: 'copy',
        status: 'MESSAGE_COPIED',
        language,
        templateId,
      }).catch(() => {});
      setFeedback('Message copied (logged as MESSAGE_COPIED).');
      onLogged?.();
      onToast?.('Reminder message copied to clipboard.');
    }
  };

  const handleOpenWhatsApp = async () => {
    if (!waBuild.url) {
      setFeedback(waBuild.error || 'Enter a valid mobile number to open WhatsApp.');
      return;
    }
    if (globalPrivacy && !unmasked) {
      setFeedback('Tap "Reveal Preview" first to confirm unmasked message before opening WhatsApp.');
      return;
    }
    await logKhataReminderActivity({
      personId: contact.id,
      relatedEntryId,
      channel: 'whatsapp',
      status: 'COMPOSER_OPENED',
      language,
      templateId,
    }).catch(() => {});
    onLogged?.();
    const anchor = document.createElement('a');
    anchor.href = waBuild.url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setFeedback('WhatsApp composer requested (logged as COMPOSER_OPENED — not marked sent/delivered).');
  };

  const handleOpenSms = async () => {
    if (!smsBuild.uri) {
      setFeedback(smsBuild.error || 'Enter a valid mobile number to open SMS.');
      return;
    }
    if (globalPrivacy && !unmasked) {
      setFeedback('Tap "Reveal Preview" first to confirm unmasked message before opening SMS.');
      return;
    }
    await logKhataReminderActivity({
      personId: contact.id,
      relatedEntryId,
      channel: 'sms',
      status: 'COMPOSER_OPENED',
      language,
      templateId,
    }).catch(() => {});
    onLogged?.();
    const anchor = document.createElement('a');
    anchor.href = smsBuild.uri;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setFeedback('SMS composer requested (logged as COMPOSER_OPENED — carrier SMS charges may apply).');
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Send Khata Reminder"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--color-border-strong)] bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)] shadow-[var(--card-shadow-elevated)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b border-[var(--color-border-subtle)] bg-[var(--color-bg-elevated)]">
          <div>
            <h2 className="text-base font-heading font-semibold">
              {direction === 'SETTLEMENT' ? 'Share Settlement Receipt' : 'Reminder Composer'}
            </h2>
            <p className="text-[11px] text-[var(--color-text-muted)]">
              {contact.name} · {maskPhoneNumber(phone, !unmasked) || 'No number saved'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reminder dialog"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--color-text-muted)] hover:bg-[var(--color-bg-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {globalPrivacy && (
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />
                <span className="truncate">
                  {unmasked ? 'Unmasked preview active for this message' : 'Privacy Mode masking phone & amount'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUnmasked((v) => !v);
                  setIsEdited(false);
                }}
                className="h-8 px-2.5 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-bg-elevated)] text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                {unmasked ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {unmasked ? 'Mask' : 'Reveal Preview'}
              </button>
            </div>
          )}

          {/* Recipient Number */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] mb-1">
              Recipient Number (with country code support)
            </label>
            <input
              type={unmasked ? 'tel' : 'password'}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={`e.g., 9876543210 or +44... (default ${contact.countryCode || '+91'})`}
              className="w-full h-10 px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
            />
          </div>

          {/* Language & Template */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {LANGUAGES.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    setLanguage(l.id);
                    setIsEdited(false);
                  }}
                  className={`h-8 px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
                    language === l.id
                      ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] border-[var(--color-accent-primary)]'
                      : 'border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    if (t.id === 'custom' && !isEdited) setCustomDraft(activeMessage);
                    setTemplateId(t.id);
                    setIsEdited(t.id === 'custom');
                  }}
                  className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    templateId === t.id
                      ? 'bg-[var(--color-bg-subtle)] border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
                      : 'border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Field toggles */}
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-[var(--color-text-secondary)]">
            {[
              { label: 'Name', checked: includePersonName, set: setIncludePersonName },
              { label: 'Amount', checked: includeAmount, set: setIncludeAmount },
              { label: 'Description', checked: includeDescription, set: setIncludeDescription },
              { label: 'Date', checked: includeDate, set: setIncludeDate },
              { label: 'Due date', checked: includeDueDate, set: setIncludeDueDate },
              ...(multipleItems.length > 1
                ? [{ label: 'All pending items', checked: includeMultipleItems, set: setIncludeMultipleItems }]
                : []),
            ].map((f) => (
              <label key={f.label} className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={f.checked}
                  onChange={(e) => {
                    f.set(e.target.checked);
                    setIsEdited(false);
                  }}
                  className="accent-[var(--color-accent-primary)]"
                />
                {f.label}
              </label>
            ))}
          </div>

          {/* Optional user-entered payment note */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] mb-1">
              Optional Payment Instructions (never auto-includes bank details)
            </label>
            <input
              type="text"
              value={paymentInstructions}
              onChange={(e) => {
                setPaymentInstructions(e.target.value);
                setIsEdited(false);
              }}
              placeholder="e.g., Pay via UPI when free"
              className="w-full h-9 px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs focus:outline-none focus:border-[var(--color-accent-primary)]"
            />
          </div>

          {/* Editable message preview */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                Message Preview (editable)
              </label>
              {isEdited && (
                <button
                  type="button"
                  onClick={() => setIsEdited(false)}
                  className="text-[11px] font-semibold text-[var(--color-accent-primary)] cursor-pointer"
                >
                  Reset template
                </button>
              )}
            </div>
            <textarea
              rows={6}
              value={activeMessage}
              onChange={(e) => {
                setCustomDraft(e.target.value);
                setIsEdited(true);
              }}
              data-testid="khata-reminder-preview-textarea"
              className="w-full p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-strong)] text-xs leading-relaxed focus:outline-none focus:border-[var(--color-accent-primary)]"
            />
          </div>

          {feedback && (
            <div className="p-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[11px] text-[var(--color-text-secondary)] flex items-start gap-2">
              <Clock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--color-accent-primary)]" />
              <span>{feedback}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={handleOpenWhatsApp}
              data-testid="khata-open-whatsapp-btn"
              className="h-11 px-4 rounded-xl bg-[#16a34a] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 hover:opacity-95 cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" /> WhatsApp
            </button>
            <button
              type="button"
              onClick={handleOpenSms}
              data-testid="khata-open-sms-btn"
              className="h-11 px-4 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center justify-center gap-2 hover:opacity-95 cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" /> SMS App
            </button>
            <button
              type="button"
              onClick={handleCopy}
              data-testid="khata-copy-reminder-btn"
              className="h-11 px-4 rounded-xl border border-[var(--color-border-strong)] text-xs font-semibold inline-flex items-center justify-center gap-2 hover:bg-[var(--color-bg-subtle)] cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-[var(--color-positive)]" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied' : 'Copy Message'}
            </button>
          </div>

          <div className="flex items-start gap-2 text-[10px] text-[var(--color-text-dim)] leading-relaxed pt-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              Messages are never sent automatically. Opening WhatsApp or SMS only launches your device composer (carrier SMS charges may apply). Activity is logged locally as <strong>COMPOSER_OPENED</strong> or <strong>MESSAGE_COPIED</strong> — never as sent or delivered.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
