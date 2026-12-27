import React, { useState, useEffect } from 'react';
import {
  X,
  ArrowRight,
  CreditCard as CardIcon,
  ShoppingBag,
  Building2,
  Wallet as WalletIcon,
  Tag,
  AlertCircle,
  MinusCircle,
  PlusCircle,
  RotateCcw,
} from 'lucide-react';
import { DigitalWallet, CashbackSource } from '../../types';
import { SelectField } from '../ui/SelectionSheet';
import { formatRupee } from '../../utils/formatters';

export type CashbackModalMode = 'earn' | 'use' | 'adjust';

interface CashbackModalProps {
  isOpen: boolean;
  initialMode?: CashbackModalMode;
  wallets: DigitalWallet[];
  preselectedWalletId?: string;
  onClose: () => void;
  onRecordEarned: (
    walletId: string,
    amount: number,
    source: CashbackSource | string,
    date?: string,
    description?: string
  ) => Promise<unknown>;
  onRecordUsed: (
    walletId: string,
    amount: number,
    source: CashbackSource | string,
    date?: string,
    description?: string
  ) => Promise<unknown>;
  onRecordAdjustment: (
    walletId: string,
    newBalance: number,
    source: CashbackSource | string,
    date?: string,
    description?: string
  ) => Promise<unknown>;
}

const CASHBACK_SOURCES: { label: CashbackSource; icon: React.FC<{ className?: string }> }[] = [
  { label: 'Credit Card', icon: CardIcon },
  { label: 'Shopping', icon: ShoppingBag },
  { label: 'Bank', icon: Building2 },
  { label: 'Wallet', icon: WalletIcon },
  { label: 'Other', icon: Tag },
];

const SOURCE_PRESETS: Record<CashbackSource, string[]> = {
  'Credit Card': [
    'Credit Card 5% Statement Cashback',
    'Amazon ICICI 5% Shopping Reward',
    'Axis Ace 2% Bill Payment Cashback',
    'SBI Cashback 5% Online Spend',
  ],
  Shopping: [
    'Amazon Pay Promo Reward',
    'Flipkart SuperCoin Conversion',
    'Swiggy / Zomato Dining Cashback',
    'Myntra / Brand Purchase Promo',
  ],
  Bank: [
    'Bank Debit Card Spend Promo',
    'Netbanking UPI Transaction Reward',
    'Salary Account Monthly Cashback',
    'Fixed Deposit Opening Incentive',
  ],
  Wallet: [
    'Paytm Scratch Card Win',
    'PhonePe Merchant Reward',
    'GPay UPI Scratch Reward',
    'MobiKwik SuperCash Redemption',
  ],
  Other: [
    'Friend Referral Bonus',
    'Survey / Review Incentive',
    'Loyalty Redemption',
    'Manual Correction / Top-up',
  ],
};

export const CashbackModal: React.FC<CashbackModalProps> = ({
  isOpen,
  initialMode = 'earn',
  wallets,
  preselectedWalletId,
  onClose,
  onRecordEarned,
  onRecordUsed,
  onRecordAdjustment,
}) => {
  const activeWallets = wallets.filter((w) => w.status !== 'archived' && w.status !== 'closed');
  const [mode, setMode] = useState<CashbackModalMode>(initialMode);
  const [selectedWalletId, setSelectedWalletId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [source, setSource] = useState<CashbackSource>('Credit Card');
  const [description, setDescription] = useState<string>('');
  const [txDate, setTxDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setError(null);
      setAmount('');
      setDescription('');
      setTxDate(new Date().toISOString().split('T')[0]);

      if (preselectedWalletId) {
        setSelectedWalletId(preselectedWalletId);
      } else if (activeWallets.length > 0) {
        const cbWallet = activeWallets.find(
          (w) =>
            w.walletType === 'CASHBACK' ||
            w.walletType === 'cashback' ||
            w.walletType === 'reward' ||
            w.name.toLowerCase().includes('cashback')
        );
        setSelectedWalletId(cbWallet ? cbWallet.id : activeWallets[0].id);
      }
    }
  }, [isOpen, initialMode, preselectedWalletId, activeWallets.length]);

  if (!isOpen) return null;

  const currentWallet = activeWallets.find((w) => w.id === selectedWalletId);
  const currentBalance = currentWallet ? Number(currentWallet.balance || 0) : 0;
  const parsedAmount = parseFloat(amount);
  const isValidAmount =
    !isNaN(parsedAmount) && (mode === 'adjust' ? parsedAmount >= 0 : parsedAmount > 0);

  let projectedNewBalance = currentBalance;
  if (isValidAmount) {
    if (mode === 'earn') {
      projectedNewBalance = Math.round((currentBalance + parsedAmount) * 100) / 100;
    } else if (mode === 'use') {
      projectedNewBalance = Math.round((currentBalance - parsedAmount) * 100) / 100;
    } else {
      projectedNewBalance = Math.round(parsedAmount * 100) / 100;
    }
  }

  const isOverdrawn =
    mode === 'use' &&
    isValidAmount &&
    projectedNewBalance < 0 &&
    !currentWallet?.allowNegativeBalance;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWalletId) {
      setError('Please select a target wallet or cashback account');
      return;
    }
    if (!isValidAmount) {
      setError(
        mode === 'adjust'
          ? 'Please enter a valid balance amount (0 or greater)'
          : 'Please enter a valid amount greater than 0'
      );
      return;
    }
    if (isOverdrawn) {
      setError(
        `Insufficient balance. Available: ${formatRupee(currentBalance)}, Requested: ${formatRupee(parsedAmount)}`
      );
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      const desc = description.trim() || undefined;

      if (mode === 'earn') {
        await onRecordEarned(selectedWalletId, parsedAmount, source, txDate, desc);
      } else if (mode === 'use') {
        await onRecordUsed(selectedWalletId, parsedAmount, source, txDate, desc);
      } else {
        await onRecordAdjustment(selectedWalletId, parsedAmount, source, txDate, desc);
      }

      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to record cashback operation');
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
        id="cashback-modal"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[92vh] flex flex-col rounded-t-[1.5rem] sm:rounded-[1.5rem] bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] text-[var(--color-text-primary)] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-divider)] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                mode === 'earn'
                  ? 'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]'
                  : mode === 'use'
                  ? 'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]'
                  : 'bg-[var(--color-info-soft)] text-[var(--color-info)] border-[var(--color-info-border)]'
              }`}
            >
              {mode === 'earn' ? (
                <PlusCircle className="w-5 h-5" />
              ) : mode === 'use' ? (
                <MinusCircle className="w-5 h-5" />
              ) : (
                <RotateCcw className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg text-[var(--color-text-primary)] leading-tight truncate">
                {mode === 'earn'
                  ? 'Record Cashback Earned'
                  : mode === 'use'
                  ? 'Redeem / Use Cashback'
                  : 'Adjust Reward Balance'}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] truncate">
                Cards, shopping, banks & UPI rewards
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

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-5 overflow-y-auto flex-1 space-y-4">
            {/* Mode Switcher */}
            <div className="p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex gap-1">
              <button
                type="button"
                id="tab-mode-earn"
                onClick={() => {
                  setMode('earn');
                  setError(null);
                }}
                className={`flex-1 min-h-[38px] px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  mode === 'earn'
                    ? 'bg-[var(--color-positive)] text-white shadow-sm'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Earn</span>
              </button>

              <button
                type="button"
                id="tab-mode-use"
                onClick={() => {
                  setMode('use');
                  setError(null);
                }}
                className={`flex-1 min-h-[38px] px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  mode === 'use'
                    ? 'bg-[var(--color-negative)] text-white shadow-sm'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                <MinusCircle className="w-3.5 h-3.5" />
                <span>Use</span>
              </button>

              <button
                type="button"
                id="tab-mode-adjust"
                onClick={() => {
                  setMode('adjust');
                  setError(null);
                }}
                className={`flex-1 min-h-[38px] px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  mode === 'adjust'
                    ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] shadow-sm'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Adjust</span>
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <SelectField
              label="Wallet / Cashback Account *"
              value={selectedWalletId}
              onChange={(val) => setSelectedWalletId(val)}
              options={activeWallets.map((w) => ({
                value: w.id,
                label: w.displayName || w.name,
                sublabel: w.providerName || w.provider || 'Digital Wallet',
                badge: formatRupee(Number(w.balance || 0)),
                badgeColor: w.walletType === 'CASHBACK' || w.walletType === 'cashback' ? ('amber' as const) : ('purple' as const),
                icon: <WalletIcon className="w-4 h-4 text-[var(--color-info)]" />,
              }))}
            />

            <div>
              <div className="flex items-center justify-between mb-1.5 gap-2">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                  {mode === 'earn'
                    ? 'Amount Earned (₹) *'
                    : mode === 'use'
                    ? 'Amount Used (₹) *'
                    : 'New Reconciled Balance (₹) *'}
                </label>
                <span className="text-[11px] text-[var(--color-text-dim)] tabular-nums">
                  Current: <strong className="text-[var(--color-text-primary)]">{formatRupee(currentBalance)}</strong>
                </span>
              </div>
              <input
                id="cashback-amount-input"
                type="number"
                step="any"
                min={mode === 'adjust' ? '0' : '0.01'}
                required
                autoFocus
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 250"
                className={`w-full min-h-[46px] px-4 rounded-xl bg-[var(--color-bg-input)] border font-display text-xl tabular-nums focus:outline-none ${
                  isOverdrawn
                    ? 'border-[var(--color-negative)] text-[var(--color-negative)]'
                    : 'border-[var(--color-border-default)] text-[var(--color-text-primary)] focus:border-[var(--color-border-focus)]'
                }`}
              />
            </div>

            {currentWallet && isValidAmount && (
              <div
                className={`p-3.5 rounded-2xl border flex items-center justify-between gap-2 ${
                  isOverdrawn
                    ? 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)]'
                    : mode === 'earn'
                    ? 'bg-[var(--color-positive-soft)] border-[var(--color-positive-border)]'
                    : 'bg-[var(--color-info-soft)] border-[var(--color-info-border)]'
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
                    Projected New Balance
                  </span>
                  <span
                    className={`font-display text-base tabular-nums ${
                      isOverdrawn
                        ? 'text-[var(--color-negative)]'
                        : mode === 'earn'
                        ? 'text-[var(--color-positive)]'
                        : 'text-[var(--color-info)]'
                    }`}
                  >
                    {formatRupee(projectedNewBalance)}
                  </span>
                </div>
              </div>
            )}

            {/* Cashback Source Selector */}
            <div className="space-y-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                Cashback Source
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {CASHBACK_SOURCES.map(({ label, icon: Icon }) => (
                  <button
                    key={label}
                    type="button"
                    id={`source-btn-${label.toLowerCase().replace(' ', '-')}`}
                    onClick={() => {
                      setSource(label);
                      if (!description) {
                        setDescription(SOURCE_PRESETS[label][0]);
                      }
                    }}
                    className={`min-h-[48px] px-1 py-2 rounded-xl border text-center flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                      source === label
                        ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-accent-primary-hover)] font-semibold'
                        : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="text-[10px] leading-tight truncate w-full">{label}</span>
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {SOURCE_PRESETS[source].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setDescription(p)}
                    className={`min-h-[30px] text-[11px] px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                      description === p
                        ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-accent-primary-hover)] font-semibold'
                        : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>

              <input
                id="cashback-description-input"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. HDFC 5% cashback on grocery bill"
                className="w-full min-h-[40px] px-3.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs focus:outline-none focus:border-[var(--color-border-focus)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] mb-1.5">
                Transaction Date
              </label>
              <input
                id="cashback-date-input"
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="w-full min-h-[40px] px-3.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs focus:outline-none focus:border-[var(--color-border-focus)]"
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
              id="btn-submit-cashback"
              disabled={isSubmitting || !isValidAmount || isOverdrawn}
              className="min-h-[42px] px-5 rounded-xl bg-[var(--color-accent-primary)] hover:opacity-95 disabled:opacity-45 text-[var(--color-accent-contrast)] text-xs font-semibold shadow-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isSubmitting
                ? 'Processing...'
                : mode === 'earn'
                ? `Credit ${isValidAmount ? formatRupee(parsedAmount) : ''}`
                : mode === 'use'
                ? `Use ${isValidAmount ? formatRupee(parsedAmount) : ''}`
                : 'Update Balance'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
