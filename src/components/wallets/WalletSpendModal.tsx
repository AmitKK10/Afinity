import React, { useState, useEffect } from 'react';
import {
  X,
  ShoppingBag,
  ArrowRight,
  AlertCircle,
  Wallet,
} from 'lucide-react';
import { DigitalWallet } from '../../types';
import { SelectField } from '../ui/SelectionSheet';
import { formatRupee } from '../../utils/formatters';

interface WalletSpendModalProps {
  isOpen: boolean;
  wallets: DigitalWallet[];
  preselectedWalletId?: string;
  onClose: () => void;
  onSpend: (walletId: string, amount: number, reason?: string) => Promise<DigitalWallet>;
}

const SPEND_PURPOSES = [
  'Amazon Online Shopping',
  'Food Delivery (Swiggy / Zomato)',
  'Electricity / Utility Bill',
  'Mobile / DTH Recharge',
  'Cab / Travel Booking',
  'Offline Store Merchant Scan',
  'Subscription Renewal',
];

export const WalletSpendModal: React.FC<WalletSpendModalProps> = ({
  isOpen,
  wallets,
  preselectedWalletId,
  onClose,
  onSpend,
}) => {
  const activeWallets = wallets.filter((w) => w.status !== 'archived' && w.status !== 'closed');
  const [selectedWalletId, setSelectedWalletId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [purpose, setPurpose] = useState<string>('Amazon Online Shopping');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedWalletId) {
      setSelectedWalletId(preselectedWalletId);
    } else if (activeWallets.length > 0 && !selectedWalletId) {
      setSelectedWalletId(activeWallets[0].id);
    }
  }, [preselectedWalletId, activeWallets, selectedWalletId]);

  if (!isOpen) return null;

  const currentWallet = activeWallets.find((w) => w.id === selectedWalletId);
  const currentBalance = currentWallet ? Number(currentWallet.balance || 0) : 0;
  const parsedAmount = parseFloat(amount);
  const isValidAmount = !isNaN(parsedAmount) && parsedAmount > 0;
  const newBalance = isValidAmount ? currentBalance - parsedAmount : currentBalance;
  const isOverdraft = newBalance < 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWalletId) {
      setError('Please select a wallet');
      return;
    }
    if (!isValidAmount) {
      setError('Please enter a valid spend amount greater than 0');
      return;
    }
    if (isOverdraft && !currentWallet?.allowNegativeBalance) {
      setError(
        `Insufficient wallet balance. Available: ${formatRupee(currentBalance)}`
      );
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      await onSpend(selectedWalletId, parsedAmount, purpose.trim() || undefined);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to record wallet spend');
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
        id="wallet-spend-modal"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[92vh] flex flex-col rounded-t-[1.5rem] sm:rounded-[1.5rem] bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] text-[var(--color-text-primary)] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-divider)] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-warning-soft)] text-[var(--color-warning)] border border-[var(--color-warning-border)] flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg text-[var(--color-text-primary)] leading-tight truncate">
                Spend / Redeem Balance
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] truncate">
                Record purchases from stored wallet funds
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[40px] min-h-[40px] rounded-xl text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <SelectField
            label="Source Wallet *"
            value={selectedWalletId}
            onChange={(val) => setSelectedWalletId(val)}
            options={activeWallets.map((w) => ({
              value: w.id,
              label: w.displayName || w.name,
              sublabel: w.providerName || w.provider || 'Digital Wallet',
              badge: formatRupee(Number(w.balance || 0)),
              badgeColor: 'blue' as const,
              icon: <Wallet className="w-4 h-4 text-[var(--color-info)]" />,
            }))}
          />

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] mb-1.5">
              Spend Amount (₹) *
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
              placeholder="e.g. 499"
              className="w-full min-h-[46px] px-4 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-display text-xl tabular-nums focus:outline-none focus:border-[var(--color-border-focus)]"
            />
          </div>

          {currentWallet && (
            <div
              className={`p-3.5 rounded-2xl border flex items-center justify-between gap-2 ${
                isOverdraft
                  ? 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)]'
                  : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)]'
              }`}
            >
              <div>
                <span className="text-[10px] uppercase font-semibold tracking-wider text-[var(--color-text-dim)] block">
                  Current
                </span>
                <span className="font-display text-base tabular-nums text-[var(--color-text-primary)]">
                  {formatRupee(currentBalance)}
                </span>
              </div>
              <ArrowRight className="w-4 h-4 text-[var(--color-text-dim)] shrink-0" />
              <div className="text-right">
                <span className="text-[10px] uppercase font-semibold tracking-wider text-[var(--color-text-dim)] block">
                  After Spend
                </span>
                <span
                  className={`font-display text-base tabular-nums ${
                    isOverdraft ? 'text-[var(--color-negative)]' : 'text-[var(--color-text-primary)]'
                  }`}
                >
                  {formatRupee(newBalance)}
                </span>
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] mb-1.5">
              Purpose / Merchant
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {SPEND_PURPOSES.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPurpose(p)}
                  className={`min-h-[32px] text-[11px] px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                    purpose === p
                      ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-accent-primary-hover)] font-semibold'
                      : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="e.g. Monthly broadband bill"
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
              {isSubmitting ? 'Recording...' : 'Record Spend'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
