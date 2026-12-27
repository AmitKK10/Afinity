import React, { useState, useEffect } from 'react';
import {
  X,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  ShieldAlert,
  Tag,
} from 'lucide-react';
import { DigitalWallet } from '../../types';
import { FinancialAmountInput } from '../ui/FinancialAmountInput';
import { SelectField } from '../ui/SelectionSheet';
import { formatRupee } from '../../utils/formatters';

interface UpdateWalletBalanceModalProps {
  isOpen: boolean;
  wallet: DigitalWallet | null;
  onClose: () => void;
  onUpdateBalance: (id: string, newBalance: number, reason?: string) => Promise<DigitalWallet>;
}

export const UpdateWalletBalanceModal: React.FC<UpdateWalletBalanceModalProps> = ({
  isOpen,
  wallet,
  onClose,
  onUpdateBalance,
}) => {
  const [newBalance, setNewBalance] = useState<string>('');
  const [reasonCategory, setReasonCategory] = useState<string>('Balance Correction');
  const [customReason, setCustomReason] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (wallet) {
      setNewBalance(wallet.balance.toString());
      setReasonCategory('Balance Correction');
      setCustomReason('');
      setError(null);
    }
  }, [wallet]);

  if (!isOpen || !wallet) return null;

  const currentBalance = Number(wallet.balance || 0);
  const rawEntered = newBalance.trim();
  const enteredBalance = rawEntered === '' || rawEntered === '-' ? 0 : parseFloat(rawEntered);
  const isValidNumber = !isNaN(enteredBalance) && rawEntered !== '-';
  const diff = isValidNumber ? enteredBalance - currentBalance : 0;
  const isNegativeEntered = isValidNumber && enteredBalance < 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidNumber && rawEntered !== '') {
      setError('Please enter a valid numeric balance amount');
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      const finalReason = customReason.trim()
        ? `${reasonCategory}: ${customReason.trim()}`
        : reasonCategory;

      await onUpdateBalance(wallet.id, enteredBalance, finalReason);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to update balance');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      data-ui-v2=""
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[var(--color-bg-overlay)] backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        id={`update-balance-modal-${wallet.id}`}
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[92vh] flex flex-col rounded-t-[1.5rem] sm:rounded-[1.5rem] bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] text-[var(--color-text-primary)] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-divider)] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-info-soft)] text-[var(--color-info)] border border-[var(--color-info-border)] flex items-center justify-center shrink-0">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg text-[var(--color-text-primary)] leading-tight truncate">
                Update Wallet Balance
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] truncate">
                {wallet.displayName || wallet.name}
              </p>
            </div>
          </div>
          <button
            id="close-update-balance-modal-btn"
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[40px] min-h-[40px] rounded-xl text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-5 overflow-y-auto flex-1 space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Current Balance Hairline Summary */}
            <div className="pb-3 border-b border-[var(--color-divider)] flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">
                Current Stored
              </span>
              <span
                className={`font-display text-xl tabular-nums ${
                  currentBalance < 0 ? 'text-[var(--color-negative)]' : 'text-[var(--color-text-primary)]'
                }`}
              >
                {formatRupee(currentBalance)}
              </span>
            </div>

            {/* New Balance Input */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] mb-1.5">
                New Reconciled Balance (₹) *
              </label>
              <FinancialAmountInput
                id="input-new-wallet-balance"
                value={newBalance}
                onChange={(val) => {
                  setNewBalance(val);
                  if (error) setError(null);
                }}
                allowNegative={true}
                currencySymbol="₹"
                placeholder="0.00"
                inputClassName="text-lg font-display"
              />
            </div>

            {/* Delta Preview */}
            {isValidNumber && diff !== 0 && (
              <div
                className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                  diff > 0
                    ? 'bg-[var(--color-positive-soft)] border-[var(--color-positive-border)] text-[var(--color-positive)]'
                    : 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)] text-[var(--color-negative)]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  {diff > 0 ? (
                    <TrendingUp className="w-4 h-4" />
                  ) : (
                    <TrendingDown className="w-4 h-4" />
                  )}
                  Net Adjustment
                </span>
                <strong className="tabular-nums font-display text-sm">
                  {formatRupee(diff, { showSign: true })}
                </strong>
              </div>
            )}

            {isNegativeEntered && (
              <div className="p-3 rounded-xl bg-[var(--color-warning-soft)] border border-[var(--color-warning-border)] text-[var(--color-warning)] text-xs flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Negative balance will be recorded as an overdraft liability in Net Worth.
                </span>
              </div>
            )}

            {/* Reason Category */}
            <SelectField
              label="Reason Category"
              value={reasonCategory}
              onChange={(val) => setReasonCategory(val)}
              options={[
                { value: 'Balance Correction', label: 'Balance Correction', sublabel: 'Align stored figure with app balance' },
                { value: 'Cashback Credit', label: 'Cashback Credit', sublabel: 'Earned promo or reward adjustment' },
                { value: 'Wallet Spend', label: 'Wallet Spend', sublabel: 'Offline / unlogged redemption' },
                { value: 'Refund / Reversal', label: 'Refund / Reversal', sublabel: 'Merchant order cancellation refund' },
                { value: 'Manual Audit', label: 'Manual Audit', sublabel: 'Periodic reconciliation' },
              ]}
            />

            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] mb-1.5 flex items-center gap-1">
                <Tag className="w-3 h-3" /> Additional Note (Optional)
              </label>
              <input
                type="text"
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="e.g. Verified against app statement"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs focus:outline-none focus:border-[var(--color-border-focus)] placeholder:text-[var(--color-text-dim)]"
              />
            </div>
          </div>

          <div className="px-5 py-3.5 border-t border-[var(--color-divider)] flex items-center justify-end gap-2.5 shrink-0 bg-[var(--color-bg-modal)]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)] text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              id="submit-update-balance-btn"
              disabled={isSubmitting}
              className="min-h-[42px] px-5 rounded-xl bg-[var(--color-accent-primary)] hover:opacity-95 disabled:opacity-45 text-[var(--color-accent-contrast)] text-xs font-semibold shadow-sm transition-all cursor-pointer"
            >
              {isSubmitting ? 'Updating...' : 'Save Balance'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
