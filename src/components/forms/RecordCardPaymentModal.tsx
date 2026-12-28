/**
 * RecordCardPaymentModal.tsx — Premium V3 Atomic Credit Card Payment Modal
 * Settles dues atomically from Bank Accounts, Cash Vaults, Digital Wallets, or Other sources.
 * Preserves net-worth neutrality, duplicate-submit guard, and Privacy Mode masking on read-only previews.
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Building2,
  Wallet,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  TrendingDown,
  Sparkles,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { SelectField } from '../ui/SelectionSheet';
import { BankBrandBadge } from '../brand/BankBrandBadge';
import { useFinancialData } from '../../context/FinancialDataContext';
import { CreditCard, CreditCardPaymentMethod } from '../../types';
import { formatRupee } from '../../utils/formatters';

export interface InitialCardPaymentValues {
  cardId?: string;
  amount?: number;
  paymentDate?: string;
  paymentMethod?: CreditCardPaymentMethod;
  sourceAccountId?: string;
  notes?: string;
  recurringCommitmentId?: string;
  financialCalendarEventId?: string;
  scheduledEventId?: string;
  occurrenceDate?: string;
}

interface RecordCardPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  card: CreditCard | null;
  onSuccess?: (msg: string) => void;
  initialValues?: InitialCardPaymentValues | null;
}

export const RecordCardPaymentModal: React.FC<RecordCardPaymentModalProps> = ({
  isOpen,
  onClose,
  card: initialCard,
  onSuccess,
  initialValues,
}) => {
  const {
    creditCards,
    bankAccounts,
    cashHoldings,
    wallets,
    recordCreditCardPayment,
  } = useFinancialData();

  const activeCards = useMemo(
    () => creditCards.filter((c) => c.status === 'active'),
    [creditCards]
  );
  const activeBanks = useMemo(
    () => bankAccounts.filter((b) => b.status === 'active'),
    [bankAccounts]
  );
  const activeCashVaults = useMemo(
    () => cashHoldings.filter((c) => c.status === 'active'),
    [cashHoldings]
  );
  const activeWallets = useMemo(
    () => wallets.filter((w) => w.status === 'active'),
    [wallets]
  );

  const [selectedCardId, setSelectedCardId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [paymentDate, setPaymentDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [paymentMethod, setPaymentMethod] = useState<CreditCardPaymentMethod>('bank_account');
  const [selectedBankId, setSelectedBankId] = useState<string>('');
  const [selectedCashId, setSelectedCashId] = useState<string>('');
  const [selectedWalletId, setSelectedWalletId] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const card =
        (initialValues?.cardId ? activeCards.find((c) => c.id === initialValues.cardId) : null) ||
        initialCard ||
        activeCards[0] ||
        null;

      if (card) {
        setSelectedCardId(card.id);
        const cardOutstanding = Number(
          card.outstanding !== undefined ? card.outstanding : card.outstandingBalance || 0
        );

        if (initialValues?.amount !== undefined) {
          setAmount(String(initialValues.amount));
        } else if (cardOutstanding > 0) {
          setAmount(String(cardOutstanding));
        } else {
          setAmount('');
        }
      }

      setPaymentDate(initialValues?.paymentDate || new Date().toISOString().split('T')[0]);
      setPaymentMethod(initialValues?.paymentMethod || 'bank_account');

      if (initialValues?.sourceAccountId) {
        setSelectedBankId(initialValues.sourceAccountId);
        setSelectedCashId(initialValues.sourceAccountId);
        setSelectedWalletId(initialValues.sourceAccountId);
      } else {
        if (activeBanks.length > 0) {
          setSelectedBankId(card?.paymentBankAccountId && activeBanks.some((b) => b.id === card.paymentBankAccountId) ? card.paymentBankAccountId : activeBanks[0].id);
        }
        if (activeCashVaults.length > 0) setSelectedCashId(activeCashVaults[0].id);
        if (activeWallets.length > 0) setSelectedWalletId(activeWallets[0].id);
      }

      setNotes(initialValues?.notes || '');
      setErrorMessage(null);
    }
  }, [isOpen, initialCard, initialValues, activeCards, activeBanks, activeCashVaults, activeWallets]);

  const currentCard = useMemo(
    () => creditCards.find((c) => c.id === selectedCardId) || initialCard || null,
    [creditCards, selectedCardId, initialCard]
  );

  const selectedBank = useMemo(
    () => bankAccounts.find((b) => b.id === selectedBankId) || null,
    [bankAccounts, selectedBankId]
  );

  const selectedCash = useMemo(
    () => cashHoldings.find((c) => c.id === selectedCashId) || null,
    [cashHoldings, selectedCashId]
  );

  const selectedWallet = useMemo(
    () => wallets.find((w) => w.id === selectedWalletId) || null,
    [wallets, selectedWalletId]
  );

  const numAmount = parseFloat(amount) || 0;
  const currentOutstanding = currentCard
    ? Number(currentCard.outstanding !== undefined ? currentCard.outstanding : currentCard.outstandingBalance || 0)
    : 0;

  const newOutstanding = Math.round((currentOutstanding - numAmount) * 100) / 100;

  const sourceValidation = useMemo(() => {
    if (paymentMethod === 'bank_account' && selectedBank) {
      const bankBal = Number(selectedBank.balance || 0);
      const odLimit = Number(selectedBank.overdraftLimit || 0);
      const available = bankBal + odLimit;
      if (!selectedBank.allowNegativeBalance && numAmount > available) {
        return {
          valid: false,
          error: `Insufficient funds in ${selectedBank.name}. Available: ${formatRupee(available)}`,
        };
      }
    } else if (paymentMethod === 'cash' && selectedCash) {
      const cashBal = Number(selectedCash.balance || 0);
      if (numAmount > cashBal) {
        return {
          valid: false,
          error: `Insufficient cash in ${selectedCash.name}. Available: ${formatRupee(cashBal)}`,
        };
      }
    } else if (paymentMethod === 'wallet' && selectedWallet) {
      const walletBal = Number(selectedWallet.balance || 0);
      if (numAmount > walletBal) {
        return {
          valid: false,
          error: `Insufficient funds in wallet ${selectedWallet.name}. Available: ${formatRupee(walletBal)}`,
        };
      }
    }
    return { valid: true, error: null };
  }, [paymentMethod, selectedBank, selectedCash, selectedWallet, numAmount]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage(null);

    if (!currentCard) {
      setErrorMessage('Please select a valid credit card');
      return;
    }

    if (!numAmount || numAmount <= 0) {
      setErrorMessage('Please enter a payment amount greater than ₹0');
      return;
    }

    if (!sourceValidation.valid) {
      setErrorMessage(sourceValidation.error);
      return;
    }

    let sourceAccountId: string | undefined;
    if (paymentMethod === 'bank_account') sourceAccountId = selectedBankId || undefined;
    else if (paymentMethod === 'cash') sourceAccountId = selectedCashId || undefined;
    else if (paymentMethod === 'wallet') sourceAccountId = selectedWalletId || undefined;

    setIsSubmitting(true);
    try {
      await recordCreditCardPayment({
        cardId: currentCard.id,
        amount: numAmount,
        paymentDate,
        paymentMethod,
        sourceAccountId,
        notes: notes.trim() || undefined,
        recurringCommitmentId: initialValues?.recurringCommitmentId,
        financialCalendarEventId: initialValues?.financialCalendarEventId,
        scheduledEventId: initialValues?.scheduledEventId,
        occurrenceDate: initialValues?.occurrenceDate,
      });

      onSuccess?.(
        `Recorded ${formatRupee(numAmount, { exact: true })} payment for ${currentCard.displayName || currentCard.cardName}`
      );
      onClose();
    } catch (err: unknown) {
      console.error('Failed to record credit card payment:', err);
      setErrorMessage(err instanceof Error ? err.message : 'Failed to record card payment. Transaction rolled back.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const inputClass =
    'w-full p-2.5 rounded-xl bg-[var(--color-bg-input,var(--color-bg-subtle))] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Record Card Bill Payment"
      subtitle="Settle dues atomically across bank, cash, wallet, and card records"
      id="record-card-payment-modal"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {errorMessage && (
          <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="font-medium">{errorMessage}</span>
          </div>
        )}

        {/* 1. Select Card */}
        <div>
          <SelectField
            label="Credit Card to Pay"
            required
            value={selectedCardId}
            onChange={(val) => {
              setSelectedCardId(val);
              const card = creditCards.find((c) => c.id === val);
              if (card) {
                const out = Number(card.outstanding !== undefined ? card.outstanding : card.outstandingBalance || 0);
                if (out > 0) setAmount(String(out));
              }
            }}
            showSearch={true}
            searchPlaceholder="Search credit card..."
            options={activeCards.map((c) => {
              const out = Number(c.outstanding !== undefined ? c.outstanding : c.outstandingBalance || 0);
              return {
                value: c.id,
                label: `${c.issuer || c.bankName} · ${c.displayName || c.cardName}`,
                sublabel: `•••• ${c.lastFourDigits ? String(c.lastFourDigits).slice(-4) : '••••'}`,
                badge: out > 0 ? formatRupee(out) : out < 0 ? `${formatRupee(Math.abs(out))} Cr` : 'Settled',
                badgeColor: out > 0 ? 'rose' : out < 0 ? 'emerald' : 'slate',
                icon: <BankBrandBadge bankName={c.issuer || c.bankName || ''} size="sm" showIconOnly={true} />,
              };
            })}
          />
        </div>

        {/* 2. Outstanding Balance & Quick Chips */}
        {currentCard && (
          <div className="p-3.5 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[11px] text-[var(--color-text-muted)] block font-medium">
                Current Outstanding
              </span>
              <span
                className="text-base font-bold font-heading tabular-nums"
                style={{ color: currentOutstanding < 0 ? 'var(--color-positive)' : 'var(--color-text-primary)' }}
              >
                {currentOutstanding < 0
                  ? `${formatRupee(Math.abs(currentOutstanding))} Credit Balance`
                  : formatRupee(currentOutstanding)}
              </span>
            </div>

            {currentOutstanding > 0 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAmount(String(currentOutstanding))}
                  className="af-btn-secondary px-2.5 min-h-[34px] rounded-lg text-[11px] font-semibold cursor-pointer font-heading"
                >
                  Pay Full
                </button>
                <button
                  type="button"
                  onClick={() => setAmount(String(Math.round(currentOutstanding / 2)))}
                  className="af-btn-secondary px-2.5 min-h-[34px] rounded-lg text-[11px] font-semibold cursor-pointer font-heading"
                >
                  50%
                </button>
              </div>
            )}
          </div>
        )}

        {/* 3. Amount & Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="block text-[var(--color-text-secondary)] font-semibold font-heading">
              Payment Amount (₹) *
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] font-bold text-sm">
                ₹
              </span>
              <input
                id="input-card-payment-amount"
                type="number"
                min="1"
                step="any"
                placeholder="15000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={`${inputClass} pl-7 font-mono text-sm font-semibold`}
                required
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-[var(--color-text-secondary)] font-semibold font-heading">
              Payment Date *
            </label>
            <input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className={`${inputClass} font-mono`}
              required
            />
          </div>
        </div>

        {/* 4. Payment Method */}
        <div className="space-y-2">
          <label className="block text-[var(--color-text-secondary)] font-semibold font-heading">
            Paid From (Source) *
          </label>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { key: 'bank_account' as const, label: 'Bank', icon: Building2 },
              { key: 'cash' as const, label: 'Cash', icon: Wallet },
              { key: 'wallet' as const, label: 'Wallet', icon: Wallet },
              { key: 'other' as const, label: 'External', icon: Sparkles },
            ].map((m) => {
              const Icon = m.icon;
              const isSelected = paymentMethod === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setPaymentMethod(m.key)}
                  className={`p-2.5 min-h-[48px] rounded-xl border flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--color-bg-card)] border-[var(--color-accent-primary)] text-[var(--color-text-primary)] font-semibold'
                      : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                  }`}
                >
                  <Icon
                    className="w-4 h-4"
                    style={{ color: isSelected ? 'var(--color-accent-primary)' : undefined }}
                  />
                  <span className="text-[11px] font-heading">{m.label}</span>
                </button>
              );
            })}
          </div>

          {paymentMethod === 'bank_account' && (
            <div className="pt-1">
              {activeBanks.length === 0 ? (
                <p className="text-[var(--color-warning)] text-[11px]">No active bank accounts found. Balance will not be deducted.</p>
              ) : (
                <SelectField
                  label="Bank Account to Deduct"
                  required
                  value={selectedBankId}
                  onChange={(val) => setSelectedBankId(val)}
                  showSearch={true}
                  searchPlaceholder="Search bank account..."
                  options={activeBanks.map((b) => ({
                    value: b.id,
                    label: b.displayName || b.bankName || b.name,
                    sublabel: b.accountType.toUpperCase(),
                    badge: formatRupee(Number(b.balance || 0)),
                    badgeColor: 'emerald' as const,
                    icon: <BankBrandBadge bankName={b.bankName || b.name} size="sm" showIconOnly={true} />,
                  }))}
                />
              )}
            </div>
          )}

          {paymentMethod === 'cash' && (
            <div className="pt-1">
              {activeCashVaults.length === 0 ? (
                <p className="text-[var(--color-warning)] text-[11px]">No active cash vaults found.</p>
              ) : (
                <SelectField
                  label="Cash Vault to Deduct"
                  required
                  value={selectedCashId}
                  onChange={(val) => setSelectedCashId(val)}
                  options={activeCashVaults.map((c) => ({
                    value: c.id,
                    label: c.displayName || c.name,
                    sublabel: 'Cash Holding',
                    badge: formatRupee(Number(c.balance || 0)),
                    badgeColor: 'emerald' as const,
                    icon: <Wallet className="w-4 h-4 text-[var(--color-warning)]" />,
                  }))}
                />
              )}
            </div>
          )}

          {paymentMethod === 'wallet' && (
            <div className="pt-1">
              {activeWallets.length === 0 ? (
                <p className="text-[var(--color-warning)] text-[11px]">No active digital wallets found.</p>
              ) : (
                <SelectField
                  label="Digital Wallet to Deduct"
                  required
                  value={selectedWalletId}
                  onChange={(val) => setSelectedWalletId(val)}
                  options={activeWallets.map((w) => ({
                    value: w.id,
                    label: w.displayName || w.name,
                    sublabel: w.provider ? w.provider.toUpperCase() : 'Digital Wallet',
                    badge: formatRupee(Number(w.balance || 0)),
                    badgeColor: 'emerald' as const,
                    icon: <Wallet className="w-4 h-4 text-[var(--color-accent-primary)]" />,
                  }))}
                />
              )}
            </div>
          )}

          {paymentMethod === 'other' && (
            <p className="text-[var(--color-text-muted)] text-[11px] bg-[var(--color-bg-subtle)] p-2.5 rounded-xl border border-[var(--color-border-subtle)]">
              No local asset accounts will be deducted. Card outstanding liability will be reduced directly.
            </p>
          )}
        </div>

        {/* 5. Notes */}
        <div className="space-y-1">
          <label className="block text-[var(--color-text-secondary)] font-semibold font-heading">
            Notes / Reference (Optional)
          </label>
          <input
            type="text"
            placeholder="e.g. Monthly bill payment ref #84920"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={inputClass}
          />
        </div>

        {/* 6. Live Atomic Preview (Net Worth Neutrality) */}
        {numAmount > 0 && currentCard && (
          <div className="p-3.5 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-2">
            <div className="text-[11px] font-semibold text-[var(--color-text-primary)] flex items-center gap-1.5 font-heading">
              <CheckCircle2 className="w-3.5 h-3.5 text-[var(--color-positive)]" />
              <span>Atomic Settlement Preview</span>
            </div>

            <div className="flex items-center justify-between text-[11px] gap-2">
              <span className="text-[var(--color-text-muted)]">Card Liability:</span>
              <div className="flex items-center gap-1.5 tabular-nums font-heading">
                <span className="text-[var(--color-text-secondary)]">{formatRupee(currentOutstanding)}</span>
                <ArrowRight className="w-3 h-3 text-[var(--color-text-dim)]" />
                <span
                  className="font-semibold"
                  style={{ color: newOutstanding <= 0 ? 'var(--color-positive)' : 'var(--color-text-primary)' }}
                >
                  {newOutstanding < 0
                    ? `${formatRupee(Math.abs(newOutstanding))} Cr`
                    : formatRupee(newOutstanding)}
                </span>
              </div>
            </div>

            {paymentMethod === 'bank_account' && selectedBank && (
              <div className="flex items-center justify-between text-[11px] gap-2">
                <span className="text-[var(--color-text-muted)] truncate">Bank ({selectedBank.displayName || selectedBank.name}):</span>
                <div className="flex items-center gap-1.5 tabular-nums font-heading shrink-0">
                  <span className="text-[var(--color-text-secondary)]">{formatRupee(Number(selectedBank.balance || 0))}</span>
                  <ArrowRight className="w-3 h-3 text-[var(--color-text-dim)]" />
                  <span className="font-semibold text-[var(--color-text-primary)]">
                    {formatRupee(Number(selectedBank.balance || 0) - numAmount)}
                  </span>
                </div>
              </div>
            )}

            {paymentMethod === 'cash' && selectedCash && (
              <div className="flex items-center justify-between text-[11px] gap-2">
                <span className="text-[var(--color-text-muted)] truncate">Cash ({selectedCash.name}):</span>
                <div className="flex items-center gap-1.5 tabular-nums font-heading shrink-0">
                  <span className="text-[var(--color-text-secondary)]">{formatRupee(Number(selectedCash.balance || 0))}</span>
                  <ArrowRight className="w-3 h-3 text-[var(--color-text-dim)]" />
                  <span className="font-semibold text-[var(--color-text-primary)]">
                    {formatRupee(Number(selectedCash.balance || 0) - numAmount)}
                  </span>
                </div>
              </div>
            )}

            {paymentMethod === 'wallet' && selectedWallet && (
              <div className="flex items-center justify-between text-[11px] gap-2">
                <span className="text-[var(--color-text-muted)] truncate">Wallet ({selectedWallet.name}):</span>
                <div className="flex items-center gap-1.5 tabular-nums font-heading shrink-0">
                  <span className="text-[var(--color-text-secondary)]">{formatRupee(Number(selectedWallet.balance || 0))}</span>
                  <ArrowRight className="w-3 h-3 text-[var(--color-text-dim)]" />
                  <span className="font-semibold text-[var(--color-text-primary)]">
                    {formatRupee(Number(selectedWallet.balance || 0) - numAmount)}
                  </span>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-[var(--color-border-subtle)] flex items-center justify-between text-[10px] text-[var(--color-text-muted)]">
              <span>Net Worth Impact:</span>
              <span className="text-[var(--color-text-primary)] font-semibold tabular-nums">
                {formatRupee(0)} (liability settlement is net-worth neutral)
              </span>
            </div>
          </div>
        )}

        {/* 7. Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="af-btn-secondary px-4 min-h-[44px] rounded-xl font-semibold text-xs cursor-pointer font-heading"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || !numAmount || numAmount <= 0 || !sourceValidation.valid}
            className="af-btn-primary px-5 min-h-[44px] rounded-xl font-semibold text-xs cursor-pointer font-heading disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
          >
            <TrendingDown className="w-4 h-4" />
            <span>
              {isSubmitting
                ? 'Recording...'
                : `Record Payment${numAmount > 0 ? ` (${formatRupee(numAmount)})` : ''}`}
            </span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
