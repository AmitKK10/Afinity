/**
 * UpdateOutstandingModal.tsx — Premium V3 Quick Outstanding Balance Updater
 * Logs balance adjustments with live delta preview and full Privacy Mode masking on read-only values.
 */

import React, { useState, useEffect } from 'react';
import { TrendingDown, TrendingUp, ArrowRight, AlertCircle } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { FinancialAmountInput } from '../ui/FinancialAmountInput';
import { SelectField } from '../ui/SelectionSheet';
import { useFinancialData } from '../../context/FinancialDataContext';
import { CreditCard } from '../../types';
import { formatRupee } from '../../utils/formatters';

interface UpdateOutstandingModalProps {
  isOpen: boolean;
  onClose: () => void;
  card: CreditCard | null;
  onSuccess?: (msg: string) => void;
}

export const UpdateOutstandingModal: React.FC<UpdateOutstandingModalProps> = ({
  isOpen,
  onClose,
  card,
  onSuccess,
}) => {
  const { updateCreditCardOutstanding } = useFinancialData();

  const [newOutstanding, setNewOutstanding] = useState('');
  const [reason, setReason] = useState<string>('Payment / Bill Settlement');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (card) {
      const current = Number(card.outstanding !== undefined ? card.outstanding : card.outstandingBalance || 0);
      setNewOutstanding(String(current));
      setReason('Payment / Bill Settlement');
      setNotes('');
      setErrorMessage(null);
    }
  }, [card]);

  if (!card) return null;

  const currentOutstanding = Number(card.outstanding !== undefined ? card.outstanding : card.outstandingBalance || 0);
  const rawParsed = newOutstanding.trim();
  const parsedNew = rawParsed === '' || rawParsed === '-' ? 0 : parseFloat(rawParsed);
  const isValidNumber = !isNaN(parsedNew) && rawParsed !== '-';
  const diff = isValidNumber ? parsedNew - currentOutstanding : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!isValidNumber && rawParsed !== '') {
      setErrorMessage('Please enter a valid numeric outstanding amount');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const combinedReason = notes.trim() ? `${reason} - ${notes.trim()}` : reason;
      await updateCreditCardOutstanding(card.id, parsedNew, combinedReason);

      onSuccess?.(`Updated outstanding for ${card.displayName || card.cardName} to ${formatRupee(parsedNew, { exact: true })}`);
      onClose();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update balance');
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    'w-full p-2.5 rounded-xl bg-[var(--color-bg-input,var(--color-bg-subtle))] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Update Outstanding Dues"
      subtitle={`${card.issuer || card.bankName} · ${card.cardName || card.displayName} (•••• ${card.lastFourDigits ? String(card.lastFourDigits).slice(-4) : '••••'})`}
      id="update-outstanding-modal"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {errorMessage && (
          <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Current Balance Display */}
        <div className="p-3.5 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] text-[var(--color-text-muted)] block font-medium">Current Balance on Record</span>
            <span className="text-base font-bold text-[var(--color-text-primary)] tabular-nums font-heading">
              {currentOutstanding < 0
                ? `${formatRupee(Math.abs(currentOutstanding))} Credit Balance`
                : formatRupee(currentOutstanding)}
            </span>
          </div>
          <div className="text-right">
            <span className="text-[11px] text-[var(--color-text-muted)] block font-medium">Credit Limit</span>
            <span className="text-sm font-semibold text-[var(--color-text-secondary)] tabular-nums font-heading">
              {Number(card.creditLimit || 0) > 0 ? formatRupee(card.creditLimit) : 'Not set'}
            </span>
          </div>
        </div>

        {/* New Outstanding Input (Editable field remains numeric) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[var(--color-text-secondary)] font-semibold">New Outstanding Balance (₹) *</label>
            <span className="text-[10px] text-[var(--color-accent-primary)]">Negative = refund credit</span>
          </div>
          <FinancialAmountInput
            id="input-new-outstanding"
            value={newOutstanding}
            onChange={setNewOutstanding}
            allowNegative={true}
            currencySymbol={null}
            autoFocus
            placeholder="0"
            inputClassName="p-3 rounded-xl bg-[var(--color-bg-input,var(--color-bg-subtle))] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-mono text-base font-bold focus:outline-none focus:border-[var(--color-accent-primary)]"
          />
        </div>

        {/* Live Computed Difference */}
        {isValidNumber && (
          <div
            className="p-3 rounded-xl border flex items-center justify-between gap-2"
            style={
              diff < 0
                ? {
                    backgroundColor: 'var(--color-positive-soft)',
                    borderColor: 'var(--color-positive-border)',
                    color: 'var(--color-positive)',
                  }
                : diff > 0
                ? {
                    backgroundColor: 'var(--color-negative-soft)',
                    borderColor: 'var(--color-negative-border)',
                    color: 'var(--color-negative)',
                  }
                : {
                    backgroundColor: 'var(--color-bg-subtle)',
                    borderColor: 'var(--color-border-subtle)',
                    color: 'var(--color-text-muted)',
                  }
            }
          >
            <div className="flex items-center gap-2">
              {diff < 0 ? (
                <TrendingDown className="w-4 h-4 shrink-0" />
              ) : diff > 0 ? (
                <TrendingUp className="w-4 h-4 shrink-0" />
              ) : (
                <span className="w-2 h-2 rounded-full bg-[var(--color-text-dim)]" />
              )}
              <span className="font-semibold tabular-nums">
                {diff < 0
                  ? `Reduction: -${formatRupee(Math.abs(diff))}`
                  : diff > 0
                  ? `Increase: +${formatRupee(diff)}`
                  : 'No Change in Balance'}
              </span>
            </div>
            {parsedNew < 0 && (
              <span className="text-[10px] font-semibold uppercase tracking-wide">
                Refund Credit
              </span>
            )}
          </div>
        )}

        {/* Reason */}
        <div>
          <SelectField
            label="Reason for Update *"
            value={reason}
            onChange={(val) => setReason(val)}
            options={[
              { value: 'Payment / Bill Settlement', label: 'Payment / Bill Settlement', sublabel: 'Bill paid or auto-debit executed', badge: 'Settlement', badgeColor: 'emerald' },
              { value: 'Purchase / Daily Spend', label: 'Purchase / Daily Spend', sublabel: 'New expense or retail transaction', badge: 'Spend', badgeColor: 'rose' },
              { value: 'Refund / Merchant Credit', label: 'Refund / Merchant Credit', sublabel: 'Returned item or reversal credit', badge: 'Refund', badgeColor: 'blue' },
              { value: 'Cashback / Reward Credit', label: 'Cashback / Reward Credit', sublabel: 'Statement cashbacks or perks', badge: 'Reward', badgeColor: 'amber' },
              { value: 'Statement Balance Reconciliation', label: 'Statement Balance Reconciliation', sublabel: 'Syncing with monthly bank statement', badge: 'Sync', badgeColor: 'purple' },
              { value: 'Correction / Manual Adjustment', label: 'Correction / Manual Adjustment', sublabel: 'Fix typo or manual correction', badge: 'Fix', badgeColor: 'slate' },
              { value: 'Other', label: 'Other', sublabel: 'Custom ledger entry' },
            ]}
          />
        </div>

        {/* Notes */}
        <div>
          <label className="text-[var(--color-text-secondary)] font-semibold block mb-1">Notes (Optional)</label>
          <input
            type="text"
            placeholder="e.g. Synced with monthly statement"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={inputClass}
          />
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="af-btn-secondary w-1/3 min-h-[44px] rounded-xl font-semibold text-xs cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="af-btn-primary w-2/3 min-h-[44px] rounded-xl font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer font-heading disabled:opacity-50"
          >
            <span>{isSubmitting ? 'Saving...' : 'Update Dues'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>
    </Modal>
  );
};
