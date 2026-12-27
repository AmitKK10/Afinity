import React, { useState, useEffect } from 'react';
import { X, Gift, ArrowRight, Wallet, AlertCircle } from 'lucide-react';
import { DigitalWallet } from '../../types';
import { SelectField } from '../ui/SelectionSheet';
import { formatRupee } from '../../utils/formatters';

interface AddCashbackModalProps {
  isOpen: boolean;
  wallets: DigitalWallet[];
  preselectedWalletId?: string;
  onClose: () => void;
  onAddCashback: (walletId: string, amount: number, reason?: string) => Promise<DigitalWallet>;
}

const CASHBACK_SOURCES = [
  'Amazon Pay Rewards (Shopping)',
  'Credit Card 5% Cashback',
  'UPI Scratch Card Reward',
  'Merchant Promo Cashback',
  'Utility Bill Payment Reward',
  'Loyalty Referral Bonus',
  'SuperCoins / Points Conversion',
];

export const AddCashbackModal: React.FC<AddCashbackModalProps> = ({
  isOpen,
  wallets,
  preselectedWalletId,
  onClose,
  onAddCashback,
}) => {
  const activeWallets = wallets.filter((w) => w.status !== 'archived' && w.status !== 'closed');
  const [selectedWalletId, setSelectedWalletId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [source, setSource] = useState<string>('Amazon Pay Rewards (Shopping)');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedWalletId) {
      setSelectedWalletId(preselectedWalletId);
    } else if (activeWallets.length > 0 && !selectedWalletId) {
      const cashbackWallet = activeWallets.find(
        (w) => w.walletType === 'cashback' || w.walletType === 'reward' || w.walletType === 'CASHBACK'
      );
      setSelectedWalletId(cashbackWallet ? cashbackWallet.id : activeWallets[0].id);
    }
  }, [preselectedWalletId, activeWallets, selectedWalletId]);

  if (!isOpen) return null;

  const currentWallet = activeWallets.find((w) => w.id === selectedWalletId);
  const currentBalance = currentWallet ? Number(currentWallet.balance || 0) : 0;
  const parsedAmount = parseFloat(amount);
  const isValidAmount = !isNaN(parsedAmount) && parsedAmount > 0;
  const newBalance = isValidAmount ? currentBalance + parsedAmount : currentBalance;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWalletId) {
      setError('Please select a target wallet');
      return;
    }
    if (!isValidAmount) {
      setError('Please enter a valid cashback amount greater than 0');
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      await onAddCashback(selectedWalletId, parsedAmount, source.trim() || undefined);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to credit cashback');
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
        id="add-cashback-modal"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[92vh] flex flex-col rounded-t-[1.5rem] sm:rounded-[1.5rem] bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] text-[var(--color-text-primary)] overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-divider)] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-positive-soft)] text-[var(--color-positive)] border border-[var(--color-positive-border)] flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg text-[var(--color-text-primary)] leading-tight truncate">
                Credit Cashback / Reward
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] truncate">
                Log earned cashbacks, scratch cards & vouchers
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[40px] min-h-[40px] rounded-xl text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <SelectField
            label="Destination Wallet *"
            value={selectedWalletId}
            onChange={(val) => setSelectedWalletId(val)}
            options={activeWallets.map((w) => ({
              value: w.id,
              label: w.displayName || w.name,
              sublabel: w.providerName || w.provider || 'Digital Wallet',
              badge: formatRupee(Number(w.balance || 0)),
              badgeColor: w.walletType === 'cashback' || w.walletType === 'CASHBACK' ? ('emerald' as const) : ('blue' as const),
              icon: <Wallet className="w-4 h-4 text-[var(--color-positive)]" />,
            }))}
          />

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] mb-1.5">
              Cashback Earned (₹) *
            </label>
            <input
              type="number"
              step="any"
              min="0.01"
              required
              autoFocus
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 150"
              className="w-full min-h-[46px] px-4 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-display text-xl tabular-nums focus:outline-none focus:border-[var(--color-border-focus)]"
            />
          </div>

          {currentWallet && (
            <div className="p-3.5 rounded-2xl bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] flex items-center justify-between gap-2">
              <div>
                <span className="text-[10px] uppercase font-semibold tracking-wider text-[var(--color-text-dim)] block">
                  Current
                </span>
                <span className="font-display text-base tabular-nums text-[var(--color-text-primary)]">
                  {formatRupee(currentBalance)}
                </span>
              </div>
              <ArrowRight className="w-4 h-4 text-[var(--color-positive)] shrink-0" />
              <div className="text-right">
                <span className="text-[10px] uppercase font-semibold tracking-wider text-[var(--color-positive)] block">
                  New Balance
                </span>
                <span className="font-display text-base tabular-nums text-[var(--color-positive)]">
                  {formatRupee(newBalance)}
                </span>
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] mb-1.5">
              Reward Campaign / Source
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {CASHBACK_SOURCES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSource(s)}
                  className={`min-h-[32px] text-[11px] px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                    source === s
                      ? 'bg-[var(--color-positive-soft)] border-[var(--color-positive-border)] text-[var(--color-positive)] font-semibold'
                      : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="e.g. Amazon Pay promo credit"
              className="w-full min-h-[40px] px-3 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs focus:outline-none focus:border-[var(--color-border-focus)]"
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
              disabled={isSubmitting || !isValidAmount}
              className="min-h-[42px] px-5 rounded-xl bg-[var(--color-accent-primary)] hover:opacity-95 disabled:opacity-45 text-[var(--color-accent-contrast)] text-xs font-semibold shadow-sm cursor-pointer"
            >
              {isSubmitting ? 'Crediting...' : 'Credit Cashback'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
