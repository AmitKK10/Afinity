import React, { useEffect, useMemo, useState } from 'react';
import { X, UserPlus, AlertTriangle, Archive, RotateCcw, Trash2, Phone, Mail, Users, StickyNote } from 'lucide-react';
import type { KhatabookContact } from '../../types';
import {
  archiveOrRestoreKhataContact,
  deleteKhataContactSafely,
  findDuplicateContactsByPhone,
  normalizePhoneNumber,
  saveKhataContact,
} from '../../services/personalKhataService';

interface KhataContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingContacts: KhatabookContact[];
  editingContact?: KhatabookContact | null;
  hasFinancialHistory?: boolean;
  onSaved: (contact: KhatabookContact) => void;
  onDeleted?: (contactId: string) => void;
  onStatusChanged?: () => void;
}

const COUNTRY_CODES = ['+91', '+1', '+44', '+971', '+65', '+61', '+49', '+33', '+81', '+880'];

export const KhataContactModal: React.FC<KhataContactModalProps> = ({
  isOpen,
  onClose,
  existingContacts,
  editingContact,
  hasFinancialHistory = false,
  onSaved,
  onDeleted,
  onStatusChanged,
}) => {
  const [name, setName] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [phone, setPhone] = useState('');
  const [secondaryPhone, setSecondaryPhone] = useState('');
  const [email, setEmail] = useState('');
  const [nickname, setNickname] = useState('');
  const [relationship, setRelationship] = useState('');
  const [group, setGroup] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingContact) {
      setName(editingContact.name || '');
      setCountryCode(editingContact.countryCode || '+91');
      setPhone(editingContact.phone || '');
      setSecondaryPhone(editingContact.secondaryPhone || '');
      setEmail(editingContact.email || '');
      setNickname(editingContact.nickname || '');
      setRelationship(editingContact.relationship || '');
      setGroup(editingContact.group || '');
      setNotes(editingContact.notes || '');
    } else {
      setName('');
      setCountryCode('+91');
      setPhone('');
      setSecondaryPhone('');
      setEmail('');
      setNickname('');
      setRelationship('');
      setGroup('');
      setNotes('');
    }
    setError('');
  }, [isOpen, editingContact]);

  const duplicates = useMemo(() => {
    if (!phone.trim()) return [];
    return findDuplicateContactsByPhone(existingContacts, phone, countryCode, editingContact?.id);
  }, [existingContacts, phone, countryCode, editingContact?.id]);

  const phonePreview = useMemo(() => {
    if (!phone.trim()) return null;
    return normalizePhoneNumber(phone, countryCode);
  }, [phone, countryCode]);

  if (!isOpen) return null;

  const handleSave = async () => {
    setError('');
    if (!name.trim()) {
      setError('Person name is required.');
      return;
    }
    if (phone.trim() && phonePreview && !phonePreview.isValid) {
      setError(phonePreview.error || 'Please enter a valid mobile number or leave it blank.');
      return;
    }

    setSaving(true);
    try {
      const saved = await saveKhataContact({
        id: editingContact?.id,
        name: name.trim(),
        countryCode,
        phone: phone.trim() || undefined,
        secondaryPhone: secondaryPhone.trim() || undefined,
        email: email.trim() || undefined,
        nickname: nickname.trim() || undefined,
        relationship: relationship.trim() || undefined,
        group: group.trim() || undefined,
        notes: notes.trim() || undefined,
        status: editingContact?.status || 'active',
      });
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save contact.');
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveToggle = async () => {
    if (!editingContact) return;
    setSaving(true);
    setError('');
    try {
      const next = editingContact.status === 'archived' ? 'active' : 'archived';
      await archiveOrRestoreKhataContact(editingContact.id, next);
      onStatusChanged?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update contact status.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingContact) return;
    setSaving(true);
    setError('');
    try {
      await deleteKhataContactSafely(editingContact.id);
      onDeleted?.(editingContact.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete contact.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editingContact ? 'Edit Personal Khata Contact' : 'Add Personal Khata Contact'}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--color-border-strong)] bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)] shadow-[var(--card-shadow-elevated)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b border-[var(--color-border-subtle)] bg-[var(--color-bg-elevated)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--color-accent-primary-soft)] flex items-center justify-center shrink-0">
              <UserPlus className="w-4 h-4 text-[var(--color-accent-primary)]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-heading font-semibold truncate">
                {editingContact ? 'Edit Person Profile' : 'Add Person to Khata'}
              </h2>
              <p className="text-[11px] text-[var(--color-text-muted)]">Stored locally · never uploaded</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close contact dialog"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--color-text-muted)] hover:bg-[var(--color-bg-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl border border-[var(--color-negative)]/40 bg-[var(--color-negative-soft)] text-xs text-[var(--color-negative)] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] mb-1.5">
              Full Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Amit Sharma"
              className="w-full h-11 px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-[96px_1fr] gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] mb-1.5">
                Code
              </label>
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="w-full h-11 px-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
              >
                {COUNTRY_CODES.map((code) => (
                  <option key={code} value={code}>{code}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] mb-1.5">
                <Phone className="w-3 h-3" /> Mobile Number (Optional)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="98765 43210 or +44..."
                className="w-full h-11 px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
              />
            </div>
          </div>

          {phonePreview?.isValid && (
            <p className="text-[11px] text-[var(--color-positive)] -mt-2">
              Normalized for WhatsApp/SMS: {phonePreview.display}
            </p>
          )}

          {duplicates.length > 0 && (
            <div className="p-3 rounded-xl border border-[var(--color-warning)]/40 bg-[var(--color-warning-soft)] text-xs text-[var(--color-warning)] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Duplicate phone warning: this number is already saved under{' '}
                <strong>{duplicates.map((d) => d.name).join(', ')}</strong>. Contacts are never merged automatically.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] mb-1.5">
                Secondary Phone
              </label>
              <input
                type="tel"
                value={secondaryPhone}
                onChange={(e) => setSecondaryPhone(e.target.value)}
                placeholder="Optional"
                className="w-full h-10 px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
              />
            </div>
            <div>
              <label className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] mb-1.5">
                <Mail className="w-3 h-3" /> Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Optional"
                className="w-full h-10 px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] mb-1.5">
                Nickname
              </label>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="e.g., College Amit"
                className="w-full h-10 px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
              />
            </div>
            <div>
              <label className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] mb-1.5">
                <Users className="w-3 h-3" /> Group / Relationship
              </label>
              <input
                type="text"
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                placeholder="Friend, Family, Colleague..."
                className="w-full h-10 px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
              />
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] mb-1.5">
              <StickyNote className="w-3 h-3" /> Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional context (never uploaded)"
              className="w-full px-3 py-2 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-sm resize-none focus:outline-none focus:border-[var(--color-accent-primary)]"
            />
          </div>

          {editingContact && (
            <div className="pt-2 border-t border-[var(--color-border-subtle)] flex flex-wrap gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={handleArchiveToggle}
                className="h-9 px-3 rounded-xl border border-[var(--color-border-subtle)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--color-bg-subtle)] cursor-pointer"
              >
                {editingContact.status === 'archived' ? (
                  <>
                    <RotateCcw className="w-3.5 h-3.5 text-[var(--color-positive)]" /> Restore Contact
                  </>
                ) : (
                  <>
                    <Archive className="w-3.5 h-3.5 text-[var(--color-warning)]" /> Archive Contact
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={saving || hasFinancialHistory}
                onClick={handleDelete}
                title={hasFinancialHistory ? 'Archive instead — contact has financial history' : 'Delete unused contact'}
                className="h-9 px-3 rounded-xl border border-[var(--color-negative)]/30 text-xs font-semibold text-[var(--color-negative)] inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {hasFinancialHistory ? 'Protected (Has History)' : 'Delete Unused'}
              </button>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-4 rounded-xl border border-[var(--color-border-subtle)] text-sm font-semibold text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              data-testid="khata-save-contact-btn"
              className="h-11 px-5 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-sm font-semibold hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving…' : editingContact ? 'Save Changes' : 'Add Person'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
