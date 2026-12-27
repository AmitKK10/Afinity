import React, { useState, useEffect } from 'react';
import {
  X,
  ArrowRightLeft,
  Landmark,
  Banknote,
  Smartphone,
  ShieldCheck,
} from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import { SelectField } from '../ui/SelectionSheet';
import { BankBrandBadge } from '../brand/BankBrandBadge';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface BankTransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultSourceBankId?: string;
  defaultDestinationBankId?: string;
  defaultMode?: 'bank_to_bank' | 'bank_to_cash' | 'cash_to_bank' | 'bank_to_wallet';
}

export const BankTransferModal: React.FC<BankTransferModalProps> = ({
  isOpen,
  onClose,
  defaultSourceBankId,
  defaultDestinationBankId,
  defaultMode = 'bank_to_bank',
}) => {
  const {
    bankAccounts,
    cashHoldings,
    wallets,
    transferBankToBank,
    withdrawBankToCash,
    transferCashToBank,
    transferBankToWallet,
  } = useFinancialData();

  const [mode, setMode] = useState<'bank_to_bank' | 'bank_to_cash' | 'cash_to_bank' | 'bank_to_wallet'>(defaultMode);
  const [sourceId, setSourceId] = useState<string>('');
  const [destinationId, setDestinationId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const activeBanks = bankAccounts.filter((b) => b.status === 'active');
  const activeCash = cashHoldings.filter((c) => c.status === 'active');
  const activeWallets = wallets.filter((w) => w.status === 'active');

  useEffect(() => {
    if (!isOpen) return;

    if (mode === 'bank_to_bank') {
      if (defaultDestinationBankId) {
        const dest = defaultDestinationBankId;
        const candidates = activeBanks
          .filter((b) => b.id !== dest)
          .sort((a, b) => (b.balance || 0) - (a.balance || 0));
        const src = candidates[0]?.id || activeBanks.find((b) => b.id !== dest)?.id || '';
        setSourceId(src);
        setDestinationId(dest);
      } else {
        const src = defaultSourceBankId || activeBanks[0]?.id || '';
        const dest = activeBanks.find((b) => b.id !== src)?.id || '';
        setSourceId(src);
        setDestinationId(dest);
      }
    } else if (mode === 'bank_to_cash') {
      setSourceId(defaultSourceBankId || activeBanks[0]?.id || '');
      setDestinationId(activeCash[0]?.id || '');
    } else if (mode === 'cash_to_bank') {
      setSourceId(activeCash[0]?.id || '');
      setDestinationId(defaultDestinationBankId || defaultSourceBankId || activeBanks[0]?.id || '');
    } else if (mode === 'bank_to_wallet') {
      setSourceId(defaultSourceBankId || activeBanks[0]?.id || '');
      setDestinationId(activeWallets[0]?.id || '');
    }
  }, [isOpen, mode, defaultSourceBankId, defaultDestinationBankId]);

  if (!isOpen) return null;

  let sourceBalance = 0;
  if (mode === 'bank_to_bank' || mode === 'bank_to_cash' || mode === 'bank_to_wallet') {
    const b = activeBanks.find((a) => a.id === sourceId);
    sourceBalance = Number(b?.balance || 0);
  } else if (mode === 'cash_to_bank') {
    const c = activeCash.find((a) => a.id === sourceId);
    sourceBalance = Number(c?.balance || 0);
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setError('Please enter a valid transfer amount greater than zero');
      return;
    }

    if (!sourceId || !destinationId) {
      setError('Please select both source and destination accounts');
      return;
    }

    if (sourceId === destinationId && mode === 'bank_to_bank') {
      setError('Source and destination bank accounts cannot be identical');
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'bank_to_bank') {
        await transferBankToBank(sourceId, destinationId, numAmount, notes);
      } else if (mode === 'bank_to_cash') {
        await withdrawBankToCash(sourceId, destinationId, numAmount, notes);
      } else if (mode === 'cash_to_bank') {
        await transferCashToBank(sourceId, destinationId, numAmount, notes);
      } else if (mode === 'bank_to_wallet') {
        await transferBankToWallet(sourceId, destinationId, numAmount, notes);
      }
      onClose();
    } catch (err: any) {
      console.error('Transfer failed:', err);
      setError(err?.message || 'Transfer failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const modes: Array<{
    id: 'bank_to_bank' | 'bank_to_cash' | 'cash_to_bank' | 'bank_to_wallet';
    label: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { id: 'bank_to_bank', label: 'Bank → Bank', icon: Landmark },
    { id: 'bank_to_cash', label: 'ATM / Cash', icon: Banknote },
    { id: 'cash_to_bank', label: 'Cash Deposit', icon: Landmark },
    { id: 'bank_to_wallet', label: 'Topup Wallet', icon: Smartphone },
  ];

  return (
    <div
      id="modal-bank-transfer"
      data-ui-v2=""
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm overflow-y-auto"
    >
      <div className="relative w-full max-w-lg rounded-t-2xl sm:rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] max-h-[90vh] flex flex-col overflow-hidden">
        <div className="p-5 sm:p-6 pb-4 border-b border-[var(--color-divider)] flex items-start justify-between gap-3 shrink-0">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-accent-primary)]">
              Double-Entry Movement
            </span>
            <h2 className="text-xl font-semibold text-[var(--color-text-primary)] font-serif mt-0.5">
              Internal Transfer
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              Reallocate funds across accounts without altering Net Worth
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

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-xs text-[var(--color-negative)]">
              {error}
            </div>
          )}

          {/* Mode Selector */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
              Transfer Type
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)]">
              {modes.map((m) => {
                const Icon = m.icon;
                const isActive = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={cn(
                      'py-2 px-2 rounded-lg text-[11px] font-semibold transition-all flex flex-col items-center gap-1 cursor-pointer whitespace-nowrap',
                      isActive
                        ? 'bg-[var(--color-bg-card)] text-[var(--color-accent-primary)] border border-[var(--color-border-highlight)] shadow-sm'
                        : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-transparent'
                    )}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Source & Destination */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              {mode === 'cash_to_bank' ? (
                <SelectField
                  label="From (Source Vault)"
                  required
                  value={sourceId}
                  onChange={(val) => setSourceId(val)}
                  options={activeCash.map((c) => ({
                    value: c.id,
                    label: c.displayName || c.name,
                    sublabel: 'Cash Holding',
                    badge: formatRupee(c.balance),
                    badgeColor: 'emerald' as const,
                    icon: <Banknote className="w-4 h-4 text-[var(--color-positive)]" />,
                  }))}
                />
              ) : (
                <SelectField
                  label="From (Source Bank)"
                  required
                  value={sourceId}
                  onChange={(val) => setSourceId(val)}
                  showSearch={true}
                  searchPlaceholder="Search bank..."
                  options={activeBanks.map((b) => ({
                    value: b.id,
                    label: b.institutionName || b.bankName || b.name,
                    sublabel: b.displayName || b.name,
                    badge: formatRupee(b.balance),
                    badgeColor: 'emerald' as const,
                    icon: (
                      <BankBrandBadge
                        bankName={b.institutionName || b.bankName || b.name}
                        size="sm"
                        showIconOnly={true}
                      />
                    ),
                  }))}
                />
              )}
            </div>

            <div>
              {mode === 'bank_to_bank' && (
                <SelectField
                  label="To (Destination Bank)"
                  required
                  value={destinationId}
                  onChange={(val) => setDestinationId(val)}
                  showSearch={true}
                  searchPlaceholder="Search destination..."
                  options={activeBanks
                    .filter((b) => b.id !== sourceId)
                    .map((b) => ({
                      value: b.id,
                      label: b.institutionName || b.bankName || b.name,
                      sublabel: b.displayName || b.name,
                      badge: formatRupee(b.balance),
                      badgeColor: 'emerald' as const,
                      icon: (
                        <BankBrandBadge
                          bankName={b.institutionName || b.bankName || b.name}
                          size="sm"
                          showIconOnly={true}
                        />
                      ),
                    }))}
                />
              )}

              {mode === 'bank_to_cash' && (
                <SelectField
                  label="To (Destination Vault)"
                  required
                  value={destinationId}
                  onChange={(val) => setDestinationId(val)}
                  options={activeCash.map((c) => ({
                    value: c.id,
                    label: c.displayName || c.name,
                    sublabel: 'Cash Holding',
                    badge: formatRupee(c.balance),
                    badgeColor: 'emerald' as const,
                    icon: <Banknote className="w-4 h-4 text-[var(--color-accent-primary)]" />,
                  }))}
                />
              )}

              {mode === 'cash_to_bank' && (
                <SelectField
                  label="To (Destination Bank)"
                  required
                  value={destinationId}
                  onChange={(val) => setDestinationId(val)}
                  showSearch={true}
                  searchPlaceholder="Search destination..."
                  options={activeBanks.map((b) => ({
                    value: b.id,
                    label: b.institutionName || b.bankName || b.name,
                    sublabel: b.displayName || b.name,
                    badge: formatRupee(b.balance),
                    badgeColor: 'emerald' as const,
                    icon: (
                      <BankBrandBadge
                        bankName={b.institutionName || b.bankName || b.name}
                        size="sm"
                        showIconOnly={true}
                      />
                    ),
                  }))}
                />
              )}

              {mode === 'bank_to_wallet' && (
                <SelectField
                  label="To (Destination Wallet)"
                  required
                  value={destinationId}
                  onChange={(val) => setDestinationId(val)}
                  options={activeWallets.map((w) => ({
                    value: w.id,
                    label: w.displayName || w.name,
                    sublabel: w.walletType?.toUpperCase() || 'DIGITAL WALLET',
                    badge: formatRupee(w.balance),
                    badgeColor: 'purple' as const,
                    icon: <Smartphone className="w-4 h-4 text-[var(--color-accent-primary)]" />,
                  }))}
                />
              )}
            </div>
          </div>

          {/* Amount Input */}
          <div className="space-y-2">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
              Transfer Amount (₹)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] font-serif text-lg">
                ₹
              </span>
              <input
                type="number"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="w-full pl-9 pr-4 py-3 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-mono text-lg font-semibold tabular-nums focus:outline-none focus:border-[var(--color-accent-primary)]"
                required
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[1000, 2000, 5000, 10000, 25000].map((val) => (
                <button
                  type="button"
                  key={val}
                  onClick={() => setAmount(val.toString())}
                  className="px-2.5 min-h-[34px] rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] hover:border-[var(--color-border-strong)] text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] font-medium tabular-nums cursor-pointer"
                >
                  {formatRupee(val)}
                </button>
              ))}
              {sourceBalance > 0 && (
                <button
                  type="button"
                  onClick={() => setAmount(sourceBalance.toString())}
                  className="px-2.5 min-h-[34px] rounded-lg bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)] text-xs text-[var(--color-accent-primary)] font-semibold tabular-nums cursor-pointer"
                >
                  Full ({formatRupee(sourceBalance)})
                </button>
              )}
            </div>
          </div>

          {/* Note */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
              Transfer Note (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Monthly savings sweep"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
            />
          </div>

          {/* Accounting Safeguard */}
          <div className="p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-divider)] flex items-start gap-2.5 text-xs text-[var(--color-text-secondary)]">
            <ShieldCheck className="w-4 h-4 text-[var(--color-positive)] shrink-0 mt-0.5" />
            <span>
              <strong className="text-[var(--color-text-primary)]">Double-entry transfer:</strong>{' '}
              Debits source and credits destination simultaneously. Total Net Worth remains unchanged.
            </span>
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
              className="af-btn-primary px-5 min-h-[42px] rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Processing...' : 'Confirm Transfer'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
