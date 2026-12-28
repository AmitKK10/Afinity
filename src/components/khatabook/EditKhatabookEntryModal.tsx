import React, { useState, useEffect, useRef } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Info,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import { KhatabookEntry } from '../../types';
import { formatRupee } from '../../utils/formatters';
import { createAsyncSubmitGuard } from '../../utils/appSafety';
import { roundPaise } from '../../utils/transactionStudio';
import {
  StudioAmountHero,
  StudioDateTimeRow,
  StudioDiscardBanner,
  useStudioUnsavedGuard,
} from '../cashflow/studio';
import {
  getKhatabookOriginalAmount,
  getKhatabookPaidAmount,
} from '../../services/calculations';
import { cn } from '../../utils/cn';

interface EditKhatabookEntryModalProps {
  isOpen: boolean;
  entry: KhatabookEntry | null;
  onClose: () => void;
  onSuccess?: (msg: string) => void;
}

export const EditKhatabookEntryModal: React.FC<EditKhatabookEntryModalProps> = ({
  isOpen,
  entry,
  onClose,
  onSuccess,
}) => {
  const { updateKhatabookEntry } = useFinancialData();

  const [personName, setPersonName] = useState('');
  const [amount, setAmount] = useState('');
  const [phone, setPhone] = useState('');
  const [date, setDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [includeInNetWorth, setIncludeInNetWorth] = useState(true);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const submitGuardRef = useRef(createAsyncSubmitGuard());
  const prevIsOpenRef = useRef(false);
  const prevEntryIdRef = useRef<string | null>(null);
  const snapshotRef = useRef('');

  useEffect(() => {
    const justOpened = isOpen && !prevIsOpenRef.current;
    const entryChanged = isOpen && entry?.id && entry.id !== prevEntryIdRef.current;
    prevIsOpenRef.current = isOpen;
    prevEntryIdRef.current = isOpen ? entry?.id ?? null : null;

    if ((justOpened || entryChanged) && entry) {
      const orig = getKhatabookOriginalAmount(entry);
      const nextName = entry.personName || '';
      const nextAmt = orig ? String(roundPaise(orig)) : '';
      const nextPhone = entry.phone || entry.contactNumber || '';
      const nextDate = entry.date || (entry.createdAt ? entry.createdAt.split('T')[0] : '');
      const nextDue = entry.dueDate || '';
      const nextNotes = entry.notes || entry.reason || '';
      const nextNW = entry.includeInNetWorth !== false;

      setPersonName(nextName);
      setAmount(nextAmt);
      setPhone(nextPhone);
      setDate(nextDate);
      setDueDate(nextDue);
      setNotes(nextNotes);
      setIncludeInNetWorth(nextNW);
      setErrorMessage(null);
      snapshotRef.current = JSON.stringify([nextName, nextAmt, nextPhone, nextDate, nextDue, nextNotes, nextNW]);
    }
  }, [entry, isOpen]);

  const currentSnapshot = JSON.stringify([
    personName,
    amount,
    phone,
    date,
    dueDate,
    notes,
    includeInNetWorth,
  ]);
  const isDirty = Boolean(isOpen && entry && currentSnapshot !== snapshotRef.current);

  const { showDiscardConfirm, requestClose, confirmDiscard, cancelDiscard } =
    useStudioUnsavedGuard({
      formId: 'edit-khatabook-entry-modal',
      isOpen,
      isDirty,
      isBusy: isSubmitting,
      onConfirmClose: onClose,
    });

  if (!entry) return null;

  const currentPaid = getKhatabookPaidAmount(entry);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedName = personName.trim();
    if (!trimmedName) {
      setErrorMessage('Person name is required.');
      return;
    }

    const parsedAmount = roundPaise(parseFloat(amount) || 0);
    if (parsedAmount <= 0) {
      setErrorMessage('Please enter a valid positive original amount.');
      return;
    }

    if (parsedAmount < roundPaise(currentPaid)) {
      setErrorMessage(
        `Original amount cannot be lower than ${formatRupee(currentPaid)} already settled.`
      );
      return;
    }

    await submitGuardRef.current.run(async () => {
      setIsSubmitting(true);
      try {
        const newRemaining = Math.max(0, roundPaise(parsedAmount - currentPaid));
        const newStatus =
          newRemaining === 0
            ? 'PAID'
            : currentPaid > 0
            ? 'PARTIALLY_PAID'
            : 'OPEN';

        await updateKhatabookEntry(entry.id, {
          name: trimmedName,
          displayName: trimmedName,
          personName: trimmedName,
          originalAmount: parsedAmount,
          remainingAmount: newRemaining,
          amount: newRemaining,
          phone: phone.trim() || undefined,
          contactNumber: phone.trim() || undefined,
          date: date || undefined,
          dueDate: dueDate || undefined,
          notes: notes.trim() || undefined,
          reason: notes.trim() || undefined,
          includeInNetWorth,
          status: newStatus,
          isSettled: newRemaining === 0,
        });

        onSuccess?.(`Updated record for ${trimmedName}`);
        onClose();
      } catch (err: unknown) {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to update entry');
      } finally {
        setIsSubmitting(false);
      }
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={requestClose}
      id="edit-khatabook-entry-modal"
      title="Edit Relationship Entry"
      subtitle={`Updating record for ${entry.personName}`}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs" data-ui-v2="true">
        <StudioDiscardBanner
          visible={showDiscardConfirm}
          onKeepEditing={cancelDiscard}
          onDiscard={confirmDiscard}
        />

        {errorMessage && (
          <div
            role="alert"
            className="p-3 rounded-xl border text-xs font-medium flex items-start gap-2"
            style={{
              backgroundColor: 'var(--color-negative-soft)',
              borderColor: 'var(--color-negative-border)',
              color: 'var(--color-negative)',
            }}
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Settlement History Protection Callout */}
        {currentPaid > 0 && (
          <div
            className="p-3 rounded-xl border flex items-start gap-2.5 text-[11px]"
            style={{
              backgroundColor: 'var(--color-info-soft)',
              borderColor: 'var(--color-info-border)',
            }}
          >
            <Info className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--color-info)' }} aria-hidden="true" />
            <div className="leading-relaxed text-[var(--color-text-secondary)]">
              <strong className="text-[var(--color-text-primary)]">Settlement History Protected:</strong>{' '}
              {formatRupee(currentPaid)} has already been settled. Original amount cannot be reduced below this value, and remaining balance adjusts automatically.
            </div>
          </div>
        )}

        {/* Original Amount Hero */}
        <StudioAmountHero
          id="edit-khatabook-amount-input"
          label="Original Amount"
          value={amount}
          onChange={setAmount}
          tone="neutral"
          enableCalculator={false}
        />

        {/* Person Name */}
        <div className="space-y-1.5">
          <label
            htmlFor="edit-khatabook-person-input"
            className="af-editorial-eyebrow text-[var(--color-text-muted)] block"
          >
            Person / Entity Name *
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-[var(--color-text-dim)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="text"
              required
              id="edit-khatabook-person-input"
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
              maxLength={80}
              className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-base sm:text-sm text-[var(--color-text-primary)]"
            />
          </div>
        </div>

        {/* Date & Due Date */}
        <StudioDateTimeRow
          id="edit-khatabook-date-input"
          label="Transaction Date"
          value={date}
          onChange={setDate}
          required={false}
          rightElement={
            <input
              type="date"
              id="edit-khatabook-duedate-input"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              aria-label="Expected due date (optional)"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-base sm:text-sm text-[var(--color-text-primary)] af-tabular-num"
            />
          }
        />

        {/* Phone & Notes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="edit-khatabook-phone-input"
              className="af-editorial-eyebrow text-[var(--color-text-muted)] block"
            >
              Contact Phone (Optional)
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-[var(--color-text-dim)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                type="tel"
                id="edit-khatabook-phone-input"
                placeholder="+91 98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={24}
                className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-base sm:text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="edit-khatabook-notes-input"
              className="af-editorial-eyebrow text-[var(--color-text-muted)] block"
            >
              Notes / Reason (Optional)
            </label>
            <input
              type="text"
              id="edit-khatabook-notes-input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={200}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-base sm:text-sm text-[var(--color-text-primary)]"
            />
          </div>
        </div>

        {/* Net Worth Toggle */}
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-primary)]">
              <ShieldCheck className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" aria-hidden="true" />
              <span>Include in Net Worth</span>
            </div>
            <p className="text-[11px] text-[var(--color-text-muted)]">
              Active remaining balance counts toward net worth when enabled.
            </p>
          </div>

          <button
            type="button"
            id="edit-khatabook-include-networth-checkbox"
            role="switch"
            aria-checked={includeInNetWorth}
            aria-label="Include in Net Worth"
            onClick={() => setIncludeInNetWorth((v) => !v)}
            className={cn(
              'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
              includeInNetWorth ? 'bg-[var(--color-accent-primary)]' : 'bg-[var(--color-border-strong)]'
            )}
          >
            <span
              className={cn(
                'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-[var(--color-bg-elevated)] shadow transition-transform',
                includeInNetWorth ? 'translate-x-5' : 'translate-x-0'
              )}
            />
          </button>
        </div>

        {/* Submit */}
        <button
          type="submit"
          id="edit-khatabook-submit-btn"
          disabled={isSubmitting}
          className="af-btn-primary w-full min-h-[48px] px-4 rounded-xl font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45"
        >
          <span>{isSubmitting ? 'Saving...' : 'Save Changes'}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>
    </Modal>
  );
};
