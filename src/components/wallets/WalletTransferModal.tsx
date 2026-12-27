import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  ArrowLeftRight,
  Wallet,
  Building2,
  Banknote,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import {
  DigitalWallet,
  BankAccount,
  CashHoldingAccount,
} from '../../types';
import { SelectField, SelectOption } from '../ui/SelectionSheet';
import { BankBrandBadge } from '../brand/BankBrandBadge';
import { formatRupee } from '../../utils/formatters';

type TransferMode =
  | 'bank_to_wallet'
  | 'wallet_to_bank'
  | 'wallet_to_wallet'
  | 'cash_to_wallet'
  | 'wallet_to_cash';

interface WalletTransferModalProps {
  isOpen: boolean;
  wallets: DigitalWallet[];
  bankAccounts: BankAccount[];
  cashHoldings: CashHoldingAccount[];
  initialWalletId?: string;
  initialMode?: TransferMode;
  onClose: () => void;
  onTransferBankToWallet: (bankId: string, walletId: string, amount: number, notes?: string) => Promise<any>;
  onTransferWalletToBank: (walletId: string, bankId: string, amount: number, notes?: string) => Promise<any>;
  onTransferWalletToWallet: (fromId: string, toId: string, amount: number, notes?: string) => Promise<any>;
  onTransferCashToWallet: (cashId: string, walletId: string, amount: number, notes?: string) => Promise<any>;
  onTransferWalletToCash: (walletId: string, cashId: string, amount: number, notes?: string) => Promise<any>;
}

const MODE_TABS: { key: TransferMode; label: string; icon: React.FC<{ className?: string }> }[] = [
  { key: 'bank_to_wallet', label: 'Bank → Wallet', icon: Building2 },
  { key: 'wallet_to_bank', label: 'Wallet → Bank', icon: Wallet },
  { key: 'cash_to_wallet', label: 'Cash → Wallet', icon: Banknote },
  { key: 'wallet_to_cash', label: 'Wallet → Cash', icon: Banknote },
  { key: 'wallet_to_wallet', label: 'Wallet → Wallet', icon: Wallet },
];

export const WalletTransferModal: React.FC<WalletTransferModalProps> = ({
  isOpen,
  wallets,
  bankAccounts,
  cashHoldings,
  initialWalletId,
  initialMode = 'bank_to_wallet',
  onClose,
  onTransferBankToWallet,
  onTransferWalletToBank,
  onTransferWalletToWallet,
  onTransferCashToWallet,
  onTransferWalletToCash,
}) => {
  const activeWallets = useMemo(
    () => wallets.filter((w) => w.status !== 'archived' && w.status !== 'closed'),
    [wallets]
  );
  const activeBanks = useMemo(
    () => bankAccounts.filter((b) => b.status !== 'archived' && b.status !== 'closed'),
    [bankAccounts]
  );
  const activeCash = useMemo(
    () => cashHoldings.filter((c) => c.status !== 'archived' && c.status !== 'closed'),
    [cashHoldings]
  );

  const [mode, setMode] = useState<TransferMode>(initialMode);
  const [sourceId, setSourceId] = useState<string>('');
  const [destId, setDestId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && initialMode) setMode(initialMode);
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (mode === 'bank_to_wallet') {
      if (activeBanks.length > 0) setSourceId(activeBanks[0].id);
      if (initialWalletId) setDestId(initialWalletId);
      else if (activeWallets.length > 0) setDestId(activeWallets[0].id);
    } else if (mode === 'wallet_to_bank') {
      if (initialWalletId) setSourceId(initialWalletId);
      else if (activeWallets.length > 0) setSourceId(activeWallets[0].id);
      if (activeBanks.length > 0) setDestId(activeBanks[0].id);
    } else if (mode === 'wallet_to_wallet') {
      if (initialWalletId) {
        setSourceId(initialWalletId);
        const other = activeWallets.find((w) => w.id !== initialWalletId);
        if (other) setDestId(other.id);
      } else if (activeWallets.length >= 2) {
        setSourceId(activeWallets[0].id);
        setDestId(activeWallets[1].id);
      }
    } else if (mode === 'cash_to_wallet') {
      if (activeCash.length > 0) setSourceId(activeCash[0].id);
      if (initialWalletId) setDestId(initialWalletId);
      else if (activeWallets.length > 0) setDestId(activeWallets[0].id);
    } else if (mode === 'wallet_to_cash') {
      if (initialWalletId) setSourceId(initialWalletId);
      else if (activeWallets.length > 0) setSourceId(activeWallets[0].id);
      if (activeCash.length > 0) setDestId(activeCash[0].id);
    }
  }, [isOpen, mode, initialWalletId, activeWallets.length, activeBanks.length, activeCash.length]);

  const sourceOptions = useMemo<SelectOption<string>[]>(() => {
    if (mode === 'bank_to_wallet') {
      return activeBanks.map((b) => ({
        value: b.id,
        label: b.institutionName || b.bankName || b.name,
        sublabel: b.displayName || b.name,
        badge: formatRupee(Number(b.balance || 0)),
        badgeColor: 'blue' as const,
        icon: (
          <BankBrandBadge
            bankName={b.institutionName || b.bankName || b.name}
            size="sm"
            showIconOnly={true}
          />
        ),
      }));
    }
    if (mode === 'cash_to_wallet') {
      return activeCash.map((c) => ({
        value: c.id,
        label: c.displayName || c.name,
        sublabel: c.location || 'Physical Cash',
        badge: formatRupee(Number(c.balance || 0)),
        badgeColor: 'emerald' as const,
        icon: <Banknote className="w-4 h-4 text-[var(--color-positive)]" />,
      }));
    }
    return activeWallets.map((w) => ({
      value: w.id,
      label: w.displayName || w.name,
      sublabel: w.providerName || w.provider || 'Digital Wallet',
      badge: formatRupee(Number(w.balance || 0)),
      badgeColor: 'purple' as const,
      icon: <Wallet className="w-4 h-4 text-[var(--color-info)]" />,
    }));
  }, [mode, activeBanks, activeCash, activeWallets]);

  const destOptions = useMemo<SelectOption<string>[]>(() => {
    if (mode === 'wallet_to_bank') {
      return activeBanks.map((b) => ({
        value: b.id,
        label: b.institutionName || b.bankName || b.name,
        sublabel: b.displayName || b.name,
        badge: formatRupee(Number(b.balance || 0)),
        badgeColor: 'blue' as const,
        icon: (
          <BankBrandBadge
            bankName={b.institutionName || b.bankName || b.name}
            size="sm"
            showIconOnly={true}
          />
        ),
      }));
    }
    if (mode === 'wallet_to_cash') {
      return activeCash.map((c) => ({
        value: c.id,
        label: c.displayName || c.name,
        sublabel: c.location || 'Physical Cash',
        badge: formatRupee(Number(c.balance || 0)),
        badgeColor: 'emerald' as const,
        icon: <Banknote className="w-4 h-4 text-[var(--color-positive)]" />,
      }));
    }
    return activeWallets
      .filter((w) => mode !== 'wallet_to_wallet' || w.id !== sourceId)
      .map((w) => ({
        value: w.id,
        label: w.displayName || w.name,
        sublabel: w.providerName || w.provider || 'Digital Wallet',
        badge: formatRupee(Number(w.balance || 0)),
        badgeColor: 'purple' as const,
        icon: <Wallet className="w-4 h-4 text-[var(--color-info)]" />,
      }));
  }, [mode, activeBanks, activeCash, activeWallets, sourceId]);

  if (!isOpen) return null;

  const sourceEntity =
    mode === 'bank_to_wallet'
      ? activeBanks.find((b) => b.id === sourceId)
      : mode === 'cash_to_wallet'
      ? activeCash.find((c) => c.id === sourceId)
      : activeWallets.find((w) => w.id === sourceId);

  const destEntity =
    mode === 'wallet_to_bank'
      ? activeBanks.find((b) => b.id === destId)
      : mode === 'wallet_to_cash'
      ? activeCash.find((c) => c.id === destId)
      : activeWallets.find((w) => w.id === destId);

  const sourceBalance = sourceEntity ? Number(sourceEntity.balance || 0) : 0;
  const destBalance = destEntity ? Number(destEntity.balance || 0) : 0;
  const parsedAmount = parseFloat(amount);
  const isValidAmount = !isNaN(parsedAmount) && parsedAmount > 0;
  const sourceRemaining = isValidAmount ? sourceBalance - parsedAmount : sourceBalance;
  const destNewBalance = isValidAmount ? destBalance + parsedAmount : destBalance;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceId || !destId) {
      setError('Please select both source and destination accounts');
      return;
    }
    if (sourceId === destId && mode === 'wallet_to_wallet') {
      setError('Source and destination wallets must be different');
      return;
    }
    if (!isValidAmount) {
      setError('Please enter a valid transfer amount greater than 0');
      return;
    }

    if (mode === 'bank_to_wallet') {
      const bank = activeBanks.find((b) => b.id === sourceId);
      if (bank) {
        const bal = Number(bank.balance || 0);
        if (bank.accountType === 'overdraft') {
          const limit = Number(bank.overdraftLimit || 0);
          if (bal - parsedAmount < -limit) {
            setError(
              `Transfer exceeds overdraft limit. Available limit: ${formatRupee(bal + limit)}`
            );
            return;
          }
        } else if (bal - parsedAmount < 0) {
          setError(`Insufficient bank balance. Available: ${formatRupee(bal)}`);
          return;
        }
      }
    } else if (mode === 'cash_to_wallet') {
      const cash = activeCash.find((c) => c.id === sourceId);
      if (cash && Number(cash.balance || 0) - parsedAmount < 0) {
        setError(
          `Insufficient cash in vault. Available: ${formatRupee(Number(cash.balance || 0))}`
        );
        return;
      }
    } else {
      const wallet = activeWallets.find((w) => w.id === sourceId);
      if (wallet && !wallet.allowNegativeBalance && Number(wallet.balance || 0) - parsedAmount < 0) {
        setError(
          `Wallet does not allow negative balance. Available: ${formatRupee(Number(wallet.balance || 0))}`
        );
        return;
      }
    }

    try {
      setIsSubmitting(true);
      setError(null);
      const cleanNotes = notes.trim() || undefined;

      if (mode === 'bank_to_wallet') {
        await onTransferBankToWallet(sourceId, destId, parsedAmount, cleanNotes);
      } else if (mode === 'wallet_to_bank') {
        await onTransferWalletToBank(sourceId, destId, parsedAmount, cleanNotes);
      } else if (mode === 'wallet_to_wallet') {
        await onTransferWalletToWallet(sourceId, destId, parsedAmount, cleanNotes);
      } else if (mode === 'cash_to_wallet') {
        await onTransferCashToWallet(sourceId, destId, parsedAmount, cleanNotes);
      } else {
        await onTransferWalletToCash(sourceId, destId, parsedAmount, cleanNotes);
      }
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Transfer failed');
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
        id="wallet-transfer-modal"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[92vh] flex flex-col rounded-t-[1.5rem] sm:rounded-[1.5rem] bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] text-[var(--color-text-primary)] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-divider)] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border border-[var(--color-border-highlight)] flex items-center justify-center shrink-0">
              <ArrowLeftRight className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg text-[var(--color-text-primary)] leading-tight truncate">
                Transfer & Top-up
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] truncate">
                Move funds between banks, wallets & cash vaults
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
            {/* 5-Mode Tab Strip */}
            <div className="flex gap-1 p-1 bg-[var(--color-bg-subtle)] rounded-xl border border-[var(--color-border-subtle)] overflow-x-auto no-scrollbar">
              {MODE_TABS.map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setMode(key);
                    setError(null);
                  }}
                  className={`flex-1 min-h-[38px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-all flex items-center justify-center gap-1 cursor-pointer ${
                    mode === key
                      ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] shadow-sm'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <SelectField
              label={`Source Account (${mode.split('_')[0]})`}
              value={sourceId}
              onChange={(val) => setSourceId(val)}
              options={sourceOptions}
              showSearch={sourceOptions.length > 4}
              searchPlaceholder="Search source account..."
            />

            <SelectField
              label={`Destination Account (${mode.split('_to_')[1]})`}
              value={destId}
              onChange={(val) => setDestId(val)}
              options={destOptions}
              showSearch={destOptions.length > 4}
              searchPlaceholder="Search destination account..."
            />

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] mb-1.5">
                Transfer Amount (₹) *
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
                placeholder="e.g. 1000"
                className="w-full min-h-[46px] px-4 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-display text-xl tabular-nums focus:outline-none focus:border-[var(--color-border-focus)]"
              />
            </div>

            {sourceEntity && destEntity && isValidAmount && (
              <div className="p-3.5 rounded-2xl bg-[var(--color-bg-card-secondary)]/70 border border-[var(--color-border-subtle)] space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--color-text-muted)] truncate">
                    {sourceEntity.displayName || sourceEntity.name}
                  </span>
                  <span className="tabular-nums text-[var(--color-negative)] font-semibold shrink-0">
                    {formatRupee(sourceBalance)} → {formatRupee(sourceRemaining)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--color-text-muted)] truncate">
                    {destEntity.displayName || destEntity.name}
                  </span>
                  <span className="tabular-nums text-[var(--color-positive)] font-semibold shrink-0">
                    {formatRupee(destBalance)} → {formatRupee(destNewBalance)}
                  </span>
                </div>
              </div>
            )}

            <div className="p-3 rounded-xl bg-[var(--color-info-soft)] border border-[var(--color-info-border)] flex items-start gap-2.5 text-[11px] text-[var(--color-info)]">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Internal movement: Transfers funds between your own accounts and does NOT change total net worth.
              </span>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] mb-1.5">
                Transfer Note / Reference (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Amazon shopping reload"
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
              id="btn-submit-wallet-transfer"
              disabled={isSubmitting || !isValidAmount}
              className="min-h-[42px] px-5 rounded-xl bg-[var(--color-accent-primary)] hover:opacity-95 disabled:opacity-45 text-[var(--color-accent-contrast)] text-xs font-semibold shadow-sm cursor-pointer"
            >
              {isSubmitting ? 'Transferring...' : 'Execute Transfer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
