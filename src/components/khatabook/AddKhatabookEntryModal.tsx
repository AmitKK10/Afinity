import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Info,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import { KhatabookType } from '../../types';
import { formatRupee } from '../../utils/formatters';
import { createAsyncSubmitGuard } from '../../utils/appSafety';
import { getLocalTodayDate, roundPaise } from '../../utils/transactionStudio';
import {
  StudioAmountHero,
  StudioDateTimeRow,
  StudioDiscardBanner,
  useStudioUnsavedGuard,
} from '../cashflow/studio';
import { cn } from '../../utils/cn';

interface AddKhatabookEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (msg: string) => void;
  initialPersonName?: string;
  initialType?: KhatabookType;
}

export const AddKhatabookEntryModal: React.FC<AddKhatabookEntryModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialPersonName = '',
  initialType = 'receivable',
}) => {
  const { addKhatabookEntry, khatabookEntries } = useFinancialData();

  const [personName, setPersonName] = useState(initialPersonName);
  const [entryType, setEntryType] = useState<KhatabookType>(initialType);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => getLocalTodayDate());
  const [dueDate, setDueDate] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [includeInNetWorth, setIncludeInNetWorth] = useState(true);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const submitGuardRef = useRef(createAsyncSubmitGuard());
  const prevIsOpenRef = useRef(false);

  // Sync only on open transition so context refreshes don't clobber in-progress input
  useEffect(() => {
    const justOpened = isOpen && !prevIsOpenRef.current;
    prevIsOpenRef.current = isOpen;
    if (justOpened) {
      setPersonName(initialPersonName || '');
      setEntryType(initialType || 'receivable');
      setAmount('');
      setDate(getLocalTodayDate());
      setDueDate('');
      setPhone('');
      setNotes('');
      setIncludeInNetWorth(true);
      setErrorMessage(null);
    }
  }, [isOpen, initialPersonName, initialType]);

  const isDirty = Boolean(
    isOpen &&
      (amount.trim() !== '' ||
        (personName.trim() !== '' && personName.trim() !== initialPersonName.trim()) ||
        notes.trim() !== '')
  );

  const { showDiscardConfirm, requestClose, confirmDiscard, cancelDiscard } =
    useStudioUnsavedGuard({
      formId: 'add-khatabook-entry-modal',
      isOpen,
      isDirty,
      isBusy: isSubmitting,
      onConfirmClose: onClose,
    });

  const existingNames = useMemo(() => {
    const set = new Set<string>();
    khatabookEntries.forEach((e) => {
      if (e.personName) set.add(e.personName.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [khatabookEntries]);

  const isReceivable = entryType.toLowerCase() === 'receivable';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedName = personName.trim();
    if (!trimmedName) {
      setErrorMessage('Person or entity name is required.');
      return;
    }

    const parsedAmount = roundPaise(parseFloat(amount) || 0);
    if (parsedAmount <= 0) {
      setErrorMessage('Please enter a valid positive amount greater than ₹0.');
      return;
    }

    await submitGuardRef.current.run(async () => {
      setIsSubmitting(true);
      try {
        const entryDate = date || getLocalTodayDate();
        await addKhatabookEntry({
          name: trimmedName,
          displayName: trimmedName,
          personName: trimmedName,
          entryType: isReceivable ? 'RECEIVABLE' : 'PAYABLE',
          type: isReceivable ? 'receivable' : 'payable',
          originalAmount: parsedAmount,
          paidAmount: 0,
          remainingAmount: parsedAmount,
          amount: parsedAmount,
          date: entryDate,
          dueDate: dueDate || undefined,
          phone: phone.trim() || undefined,
          contactNumber: phone.trim() || undefined,
          notes: notes.trim() || undefined,
          reason: notes.trim() || undefined,
          includeInNetWorth,
          status: 'OPEN',
          isSettled: false,
        });

        const typeLabel = isReceivable ? 'Receivable' : 'Payable';
        onSuccess?.(`Added ${formatRupee(parsedAmount)} ${typeLabel} with ${trimmedName}`);
        onClose();
      } catch (err: unknown) {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to create record');
      } finally {
        setIsSubmitting(false);
      }
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={requestClose}
      id="add-khatabook-entry-modal"
      title={isReceivable ? 'Add Receivable' : 'Add Payable'}
      subtitle="Record a personal lending or borrowing obligation"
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

        {/* Direction Switch */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-[var(--color-bg-subtle)] rounded-xl border border-[var(--color-border-subtle)]">
          <button
            type="button"
            id="add-entry-type-receivable"
            onClick={() => setEntryType('receivable')}
            className={cn(
              'min-h-[44px] px-3 rounded-lg font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5',
              isReceivable
                ? 'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border border-[var(--color-positive-border)]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-transparent'
            )}
          >
            <ArrowDownLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>You Will Receive</span>
          </button>
          <button
            type="button"
            id="add-entry-type-payable"
            onClick={() => setEntryType('payable')}
            className={cn(
              'min-h-[44px] px-3 rounded-lg font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5',
              !isReceivable
                ? 'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border border-[var(--color-negative-border)]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-transparent'
            )}
          >
            <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>You Owe</span>
          </button>
        </div>

        {/* Amount Hero */}
        <StudioAmountHero
          id="khatabook-amount-input"
          label={isReceivable ? 'Receivable Amount' : 'Payable Amount'}
          value={amount}
          onChange={setAmount}
          tone={isReceivable ? 'income' : 'expense'}
          presets={[500, 1000, 2000, 5000]}
          presetMode="set"
        />

        {/* Person Name */}
        <div className="space-y-1.5">
          <label
            htmlFor="khatabook-person-name-input"
            className="af-editorial-eyebrow text-[var(--color-text-muted)] block"
          >
            Person / Entity Name *
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-[var(--color-text-dim)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="text"
              required
              id="khatabook-person-name-input"
              list="khatabook-person-suggestions"
              placeholder="e.g. Rohan Kulkarni, Society Office"
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
              maxLength={80}
              className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-base sm:text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)]"
            />
            <datalist id="khatabook-person-suggestions">
              {existingNames.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>
          {existingNames.length > 0 && !personName.trim() && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {existingNames.slice(0, 5).map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setPersonName(name)}
                  className="min-h-[30px] px-2.5 rounded-lg bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] text-[11px] text-[var(--color-text-secondary)] cursor-pointer"
                >
                  {name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Date & Optional Due Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
          <StudioDateTimeRow
            id="khatabook-entry-date-input"
            label="Entry Date"
            value={date}
            onChange={setDate}
          />
          <div className="space-y-1.5">
            <label
              htmlFor="khatabook-due-date-input"
              className="af-editorial-eyebrow text-[var(--color-text-muted)] block"
            >
              Due Date (Optional)
            </label>
            <input
              type="date"
              id="khatabook-due-date-input"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              aria-label="Expected due date (optional)"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-base sm:text-sm text-[var(--color-text-primary)] af-tabular-num"
            />
          </div>
        </div>

        {/* Phone & Notes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="khatabook-phone-input"
              className="af-editorial-eyebrow text-[var(--color-text-muted)] block"
            >
              Contact Phone (Optional)
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-[var(--color-text-dim)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                type="tel"
                id="khatabook-phone-input"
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
              htmlFor="khatabook-notes-input"
              className="af-editorial-eyebrow text-[var(--color-text-muted)] block"
            >
              Notes / Reason (Optional)
            </label>
            <input
              type="text"
              id="khatabook-notes-input"
              placeholder="e.g. Weekend trip advance"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={200}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-base sm:text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)]"
            />
          </div>
        </div>

        {/* Accounting Honesty Note */}
        <div className="p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-start gap-2.5 text-[11px] text-[var(--color-text-secondary)]">
          <Info className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            Records a <strong className="text-[var(--color-text-primary)]">personal obligation</strong> only. Bank, Cash, and Wallet balances are not changed until you record a settlement.
          </p>
        </div>

        {/* Net Worth Inclusion Toggle */}
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-primary)]">
              <ShieldCheck className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" aria-hidden="true" />
              <span>Include in Net Worth</span>
            </div>
            <p className="text-[11px] text-[var(--color-text-muted)]">
              {isReceivable
                ? 'Counts remaining amount as a liquid receivable asset.'
                : 'Counts remaining amount as a personal liability.'}
            </p>
          </div>

          <button
            type="button"
            id="khatabook-include-networth-checkbox"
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
          id="khatabook-submit-add-btn"
          disabled={isSubmitting}
          className="af-btn-primary w-full min-h-[48px] px-4 rounded-xl font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45"
        >
          <span>{isSubmitting ? 'Saving...' : isReceivable ? 'Add Receivable' : 'Add Payable'}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>
    </Modal>
  );
};
