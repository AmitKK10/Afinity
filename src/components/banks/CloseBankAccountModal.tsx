import React, { useState } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import { BankAccount } from '../../types';
import { useFinancialData } from '../../context/FinancialDataContext';
import { FinancialAmountInput } from '../ui/FinancialAmountInput';

interface CloseBankAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  account: BankAccount | null;
}

export const CloseBankAccountModal: React.FC<CloseBankAccountModalProps> = ({
  isOpen,
  onClose,
  account,
}) => {
  const { closeBankAccount } = useFinancialData();

  const [closureDate, setClosureDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [finalBalance, setFinalBalance] = useState<string>('0');
  const [closureNote, setClosureNote] = useState<string>('Account closed with bank');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !account) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const rawBal = finalBalance.trim();
    const numBal = rawBal === '' || rawBal === '-' ? 0 : parseFloat(rawBal);
    if (isNaN(numBal)) {
      setError('Please enter a valid final balance');
      return;
    }

    setIsSubmitting(true);
    try {
      await closeBankAccount(account.id, closureDate, numBal, closureNote.trim());
      onClose();
    } catch (err: any) {
      console.error('Failed to close bank account:', err);
      setError(err?.message || 'Failed to close bank account');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      id="modal-close-bank-account"
      data-ui-v2=""
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm overflow-y-auto"
    >
      <div className="relative w-full max-w-md rounded-t-2xl sm:rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] overflow-hidden">
        <div className="p-5 sm:p-6 pb-4 border-b border-[var(--color-divider)] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-negative)]">
              Lifecycle Action
            </span>
            <h2 className="text-xl font-semibold text-[var(--color-text-primary)] font-serif mt-0.5">
              Close Bank Account
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] truncate mt-0.5">
              {account.displayName || account.name} ·{' '}
              <span className="font-mono tabular-nums">{account.accountNumberMasked || '••••'}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-xs text-[var(--color-negative)]">
              {error}
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-[var(--color-warning-soft)] border border-[var(--color-warning-border)] text-xs text-[var(--color-warning)] flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="text-[var(--color-text-secondary)] leading-relaxed">
              Closing this account archives it from active balances. All historical balance records and audit entries remain preserved permanently.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
              Closure Date
            </label>
            <input
              type="date"
              value={closureDate}
              onChange={(e) => setClosureDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
              Settlement / Final Balance (₹)
            </label>
            <FinancialAmountInput
              id="input-close-bank-final-balance"
              value={finalBalance}
              onChange={setFinalBalance}
              allowNegative={true}
              currencySymbol="₹"
              placeholder="0"
              inputClassName="text-base font-semibold border-[var(--color-border-default)] focus:border-[var(--color-negative)]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
              Closure Note
            </label>
            <input
              type="text"
              value={closureNote}
              onChange={(e) => setClosureNote(e.target.value)}
              placeholder="e.g. Consolidated primary accounts"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
            />
          </div>

          <div className="pt-4 border-t border-[var(--color-divider)] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="af-btn-secondary px-4 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 min-h-[42px] rounded-xl bg-[var(--color-negative)] text-white text-xs font-semibold hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Closing...' : 'Confirm Closure'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
