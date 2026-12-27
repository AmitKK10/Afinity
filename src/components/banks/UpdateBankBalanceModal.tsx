import React, { useState } from 'react';
import { X, ArrowRight, AlertTriangle } from 'lucide-react';
import { BankAccount } from '../../types';
import { useFinancialData } from '../../context/FinancialDataContext';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { FinancialAmountInput } from '../ui/FinancialAmountInput';
import { formatRupee } from '../../utils/formatters';

interface UpdateBankBalanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  account: BankAccount | null;
}

export const UpdateBankBalanceModal: React.FC<UpdateBankBalanceModalProps> = ({
  isOpen,
  onClose,
  account,
}) => {
  const { updateBankAccountBalance } = useFinancialData();

  const [newBalance, setNewBalance] = useState<string>('');
  const [reason, setReason] = useState<string>('Periodic reconciliation');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (account) {
      setNewBalance((account.balance || 0).toString());
    }
  }, [account]);

  if (!isOpen || !account) return null;

  const currentBalance = Number(account.balance || 0);
  const rawTarget = newBalance.trim();
  const targetBalance = rawTarget === '' || rawTarget === '-' ? 0 : parseFloat(rawTarget);
  const delta = Number.isFinite(targetBalance) ? targetBalance - currentBalance : 0;
  const isOverdrawn = targetBalance < 0 || newBalance.startsWith('-');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const rawBal = newBalance.trim();
    const numBal = rawBal === '' || rawBal === '-' ? 0 : parseFloat(rawBal);
    if (isNaN(numBal)) {
      setError('Please enter a valid numeric balance');
      return;
    }

    setIsSubmitting(true);
    try {
      await updateBankAccountBalance(account.id, numBal, reason.trim() || undefined);
      onClose();
    } catch (err: any) {
      console.error('Failed to update bank balance:', err);
      setError(err?.message || 'Failed to update balance');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      id="modal-update-bank-balance"
      data-ui-v2=""
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm overflow-y-auto"
    >
      <div className="relative w-full max-w-md rounded-t-2xl sm:rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] overflow-hidden">
        <div className="p-5 sm:p-6 pb-4 border-b border-[var(--color-divider)] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-accent-primary)]">
              Balance Reconciliation
            </span>
            <h2 className="text-xl font-semibold text-[var(--color-text-primary)] font-serif mt-0.5">
              Adjust Balance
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

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-xs text-[var(--color-negative)]">
              {error}
            </div>
          )}

          {/* Hairline Current → Delta comparison */}
          <div className="py-3.5 px-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-divider)] flex items-center justify-between gap-3">
            <div>
              <span className="text-[10px] uppercase tracking-[0.12em] text-[var(--color-text-muted)] block">
                Current
              </span>
              <MoneyDisplay
                amount={currentBalance}
                size="md"
                className={
                  currentBalance < 0
                    ? 'text-[var(--color-negative)] af-tabular-num'
                    : 'text-[var(--color-text-primary)] af-tabular-num'
                }
              />
            </div>
            <ArrowRight className="w-4 h-4 text-[var(--color-text-dim)] shrink-0" />
            <div className="text-right">
              <span className="text-[10px] uppercase tracking-[0.12em] text-[var(--color-text-muted)] block">
                Net Change
              </span>
              <span
                className={`text-sm font-semibold font-mono tabular-nums ${
                  delta > 0
                    ? 'text-[var(--color-positive)]'
                    : delta < 0
                    ? 'text-[var(--color-negative)]'
                    : 'text-[var(--color-text-muted)]'
                }`}
              >
                {delta > 0
                  ? `+${formatRupee(delta)}`
                  : delta < 0
                  ? `-${formatRupee(Math.abs(delta))}`
                  : '₹0'}
              </span>
            </div>
          </div>

          {/* New Balance Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                New Bank Balance (₹)
              </label>
              {isOverdrawn && (
                <span className="text-[11px] text-[var(--color-negative)] inline-flex items-center gap-1 font-medium">
                  <AlertTriangle className="w-3.5 h-3.5" /> Overdraft Liability
                </span>
              )}
            </div>
            <FinancialAmountInput
              id="input-update-bank-balance"
              value={newBalance}
              onChange={setNewBalance}
              allowNegative={true}
              autoFocus
              currencySymbol="₹"
              placeholder="0"
              inputClassName={`text-lg font-semibold ${
                isOverdrawn
                  ? 'border-[var(--color-negative)] text-[var(--color-negative)]'
                  : 'border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)]'
              }`}
            />
          </div>

          {/* Preset Quick Adjustments */}
          <div className="space-y-1.5">
            <span className="text-[11px] text-[var(--color-text-muted)] block">Quick step</span>
            <div className="flex flex-wrap gap-1.5">
              {[+500, +1000, +5000, -500, -1000, -5000].map((adj) => (
                <button
                  type="button"
                  key={adj}
                  onClick={() => setNewBalance((targetBalance + adj).toString())}
                  className="px-2.5 min-h-[34px] rounded-lg bg-[var(--color-bg-subtle)] hover:border-[var(--color-border-strong)] border border-[var(--color-border-default)] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] tabular-nums transition-colors cursor-pointer"
                >
                  {adj > 0 ? `+${formatRupee(adj)}` : `-${formatRupee(Math.abs(adj))}`}
                </button>
              ))}
            </div>
          </div>

          {/* Audit Reason */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
              Audit Note / Reason
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Salary credited, statement sync"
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
              className="af-btn-primary px-5 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : 'Save Balance'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
