import React, { useState } from 'react';
import { Banknote, MapPin, Check, AlertCircle } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import { formatRupee } from '../../utils/formatters';

interface AddCashVaultModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export const AddCashVaultModal: React.FC<AddCashVaultModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { addCashHolding } = useFinancialData();
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [startingBalance, setStartingBalance] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a name for this cash vault.');
      return;
    }

    const parsed = startingBalance.trim() === '' ? 0 : parseFloat(startingBalance);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setError('Opening balance must be zero or a positive amount.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await addCashHolding({
        name: name.trim(),
        displayName: name.trim(),
        category: 'cash',
        balance: parsed,
        currency: 'INR',
        status: 'active',
        location: location.trim() || 'Physical Cash Storage',
        notes: notes.trim() || undefined,
        denominations: [
          { denomination: 500, count: Math.floor(parsed / 500), type: 'note', variantKey: '500_note' },
          { denomination: 100, count: Math.floor((parsed % 500) / 100), type: 'note', variantKey: '100_note' },
        ],
      });

      onSuccess?.(`✓ Created new Cash Vault: ${name.trim()}`);
      setName('');
      setLocation('');
      setStartingBalance('');
      setNotes('');
      onClose();
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Could not create cash vault. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create New Cash Vault"
      subtitle="Track physical cash stored in a distinct safe, wallet, or pocket"
    >
      <form id="add-cash-vault-form" data-ui-v2="" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] block mb-1.5">
            Vault / Pocket Name *
          </label>
          <input
            id="input-vault-name"
            type="text"
            required
            placeholder="e.g. Office Desk Locker, Travel Cash Pouch"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] text-xs focus:outline-none focus:border-[var(--color-border-focus)]"
          />
        </div>

        <div>
          <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] block mb-1.5">
            Physical Location
          </label>
          <div className="relative">
            <MapPin className="w-4 h-4 text-[var(--color-text-dim)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="input-vault-location"
              type="text"
              placeholder="e.g. Home Safe, Bedroom Drawer, Personal Wallet"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full min-h-[42px] pl-9 pr-3.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] text-xs focus:outline-none focus:border-[var(--color-border-focus)]"
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] block mb-1.5">
            Opening Balance (₹)
          </label>
          <div className="relative">
            <Banknote className="w-4 h-4 text-[var(--color-accent-primary-hover)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="input-vault-balance"
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              placeholder="0"
              value={startingBalance}
              onChange={(e) => setStartingBalance(e.target.value)}
              className="w-full min-h-[44px] pl-9 pr-3.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] text-sm font-semibold tabular-nums focus:outline-none focus:border-[var(--color-border-focus)]"
            />
          </div>
          {parseFloat(startingBalance) > 0 && (
            <p className="mt-1.5 text-[11px] text-[var(--color-text-muted)] tabular-nums">
              Opening balance: {formatRupee(parseFloat(startingBalance))} (you can fine-tune exact notes in the Denomination Studio)
            </p>
          )}
        </div>

        <div>
          <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] block mb-1.5">
            Notes (Optional)
          </label>
          <textarea
            rows={2}
            placeholder="e.g. Emergency cash reserve, petty household expenses"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] text-xs focus:outline-none focus:border-[var(--color-border-focus)] resize-none"
          />
        </div>

        <div className="pt-3 border-t border-[var(--color-divider)] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)] text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            id="btn-submit-new-vault"
            disabled={isSubmitting || !name.trim()}
            className="min-h-[42px] px-5 rounded-xl bg-[var(--color-accent-primary)] hover:opacity-95 disabled:opacity-45 text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition-all active:scale-[0.98] cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{isSubmitting ? 'Creating...' : 'Create Vault'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
