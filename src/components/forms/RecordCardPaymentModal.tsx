/**
 * RecordCardPaymentModal.tsx — Premium V3 Atomic Credit Card Payment Studio
 * Settles dues atomically from Bank Accounts, Cash Vaults, Digital Wallets, or External sources.
 * Preserves UI 08 BankBrandBadge visuals, net-worth neutrality, async submit guard,
 * unsaved-change protection, local dates, and Privacy Mode masking on previews.
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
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
import { createAsyncSubmitGuard } from '../../utils/appSafety';
import { getLocalTodayDate, roundPaise } from '../../utils/transactionStudio';
import {
  StudioAmountHero,
  StudioDateTimeRow,
  StudioDiscardBanner,
  StudioSuccessReceipt,
  StudioSuccessState,
  useStudioUnsavedGuard,
} from '../cashflow/studio';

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

  const submitGuardRef = useRef(createAsyncSubmitGuard());
  const prevIsOpenRef = useRef(false);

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
  const [paymentDate, setPaymentDate] = useState<string>(() => getLocalTodayDate());
  const [paymentMethod, setPaymentMethod] = useState<CreditCardPaymentMethod>('bank_account');
  const [selectedBankId, setSelectedBankId] = useState<string>('');
  const [selectedCashId, setSelectedCashId] = useState<string>('');
  const [selectedWalletId, setSelectedWalletId] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successReceipt, setSuccessReceipt] = useState<StudioSuccessReceipt | null>(null);

  useEffect(() => {
    const justOpened = isOpen && !prevIsOpenRef.current;
    prevIsOpenRef.current = isOpen;
    if (!justOpened) return;
    setSuccessReceipt(null);
    setErrorMessage(null);
    setIsSubmitting(false);

    const card =
      (initialValues?.cardId ? activeCards.find((c) => c.id === initialValues.cardId) : null) ||
      initialCard ||
      activeCards[0] ||
      null;

    if (card) {
      setSelectedCardId(card.id);
      const cardOutstanding = roundPaise(
        Number(card.outstanding !== undefined ? card.outstanding : card.outstandingBalance || 0)
      );

      if (initialValues?.amount !== undefined) {
        setAmount(String(initialValues.amount));
      } else if (cardOutstanding > 0) {
        setAmount(String(cardOutstanding));
      } else {
        setAmount('');
      }
    }

    setPaymentDate(initialValues?.paymentDate || getLocalTodayDate());
    setPaymentMethod(initialValues?.paymentMethod || 'bank_account');

    if (initialValues?.sourceAccountId) {
      setSelectedBankId(initialValues.sourceAccountId);
      setSelectedCashId(initialValues.sourceAccountId);
      setSelectedWalletId(initialValues.sourceAccountId);
    } else {
      if (activeBanks.length > 0) {
        setSelectedBankId(
          card?.paymentBankAccountId && activeBanks.some((b) => b.id === card.paymentBankAccountId)
            ? card.paymentBankAccountId
            : activeBanks[0].id
        );
      }
      if (activeCashVaults.length > 0) setSelectedCashId(activeCashVaults[0].id);
      if (activeWallets.length > 0) setSelectedWalletId(activeWallets[0].id);
    }

    setNotes(initialValues?.notes || '');
  }, [isOpen, initialCard, initialValues, activeCards, activeBanks, activeCashVaults, activeWallets]);

  const isDirty = Boolean(isOpen && !successReceipt && notes.trim() !== '');
  const { showDiscardConfirm, requestClose, confirmDiscard, cancelDiscard } =
    useStudioUnsavedGuard({
      formId: 'record-card-payment-modal',
      isOpen,
      isDirty,
      isBusy: isSubmitting,
      onConfirmClose: onClose,
    });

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

  const numAmount = roundPaise(parseFloat(amount) || 0);
  const currentOutstanding = currentCard
    ? roundPaise(Number(currentCard.outstanding !== undefined ? currentCard.outstanding : currentCard.outstandingBalance || 0))
    : 0;
  const minDue = roundPaise(Number(currentCard?.minAmountDue ?? currentCard?.minimumDue ?? 0));
  const newOutstanding = roundPaise(currentOutstanding - numAmount);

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
    setErrorMessage(null);

    if (!currentCard) {
      setErrorMessage('Please select a valid credit card.');
      return;
    }
    if (!numAmount || numAmount <= 0) {
      setErrorMessage('Please enter a payment amount greater than ₹0.');
      return;
    }
    if (!sourceValidation.valid) {
      setErrorMessage(sourceValidation.error);
      return;
    }

    const res = await submitGuardRef.current.run(async () => {
      let sourceAccountId: string | undefined;
      let sourceLabel = 'External source';
      if (paymentMethod === 'bank_account') {
        sourceAccountId = selectedBankId || undefined;
        sourceLabel = selectedBank?.displayName || selectedBank?.name || 'Bank Account';
      } else if (paymentMethod === 'cash') {
        sourceAccountId = selectedCashId || undefined;
        sourceLabel = selectedCash?.displayName || selectedCash?.name || 'Cash Vault';
      } else if (paymentMethod === 'wallet') {
        sourceAccountId = selectedWalletId || undefined;
        sourceLabel = selectedWallet?.displayName || selectedWallet?.name || 'Digital Wallet';
      }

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

        const cardLabel = currentCard.displayName || currentCard.cardName;
        onSuccess?.(`Recorded ${formatRupee(numAmount)} payment for ${cardLabel}`);
        setSuccessReceipt({
          title: 'Payment Recorded',
          typeLabel: 'Card Settlement · Net Worth ₹0',
          amount: numAmount,
          tone: 'neutral',
          categoryLabel: cardLabel,
          accountLabel: sourceLabel,
          modeLabel: paymentMethod === 'other' ? 'External Settlement' : 'Linked Accounting',
          date: paymentDate,
          referenceNote: notes.trim() || undefined,
        });
      } catch (err: unknown) {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to record card payment. Transaction rolled back.');
      } finally {
        setIsSubmitting(false);
      }
    });

    if (!res.executed) return;
  };

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={requestClose}
      closeOnEscape={!isSubmitting}
      closeOnBackdrop={!isSubmitting}
      disableClose={isSubmitting}
      title={successReceipt ? 'Settlement Saved' : 'Card Payment Studio'}
      subtitle="Settle dues atomically across bank, cash, wallet, and card records"
      id="record-card-payment-modal"
    >
      {successReceipt ? (
        <StudioSuccessState receipt={successReceipt} onDone={onClose} />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 text-xs" data-ui-v2="true">
          <StudioDiscardBanner
            visible={showDiscardConfirm}
            onKeepEditing={cancelDiscard}
            onDiscard={confirmDiscard}
          />

          {errorMessage && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="font-medium text-[var(--color-text-primary)]">{errorMessage}</span>
            </div>
          )}

          {/* 1. Select Card (Preserves UI 08 BankBrandBadge identity) */}
          <div>
            <SelectField
              label="Credit Card to Pay"
              required
              value={selectedCardId}
              onChange={(val) => {
                setSelectedCardId(val);
                const card = creditCards.find((c) => c.id === val);
                if (card) {
                  const out = roundPaise(Number(card.outstanding !== undefined ? card.outstanding : card.outstandingBalance || 0));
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

          {/* 2. Outstanding Summary & Quick Due Selectors */}
          {currentCard && (
            <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] text-[var(--color-text-muted)] block font-medium">
                    Current Outstanding
                  </span>
                  <span
                    className="text-base font-bold font-heading af-tabular-num"
                    style={{ color: currentOutstanding < 0 ? 'var(--color-positive)' : 'var(--color-text-primary)' }}
                  >
                    {currentOutstanding < 0
                      ? `${formatRupee(Math.abs(currentOutstanding))} Credit Balance`
                      : formatRupee(currentOutstanding)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {currentOutstanding > 0 && (
                    <button
                      type="button"
                      onClick={() => setAmount(String(currentOutstanding))}
                      className="af-btn-secondary px-2.5 min-h-[34px] rounded-lg text-[11px] font-semibold cursor-pointer font-heading"
                    >
                      Pay Full
                    </button>
                  )}
                  {minDue > 0 && (
                    <button
                      type="button"
                      onClick={() => setAmount(String(minDue))}
                      className="af-btn-secondary px-2.5 min-h-[34px] rounded-lg text-[11px] font-semibold cursor-pointer font-heading"
                    >
                      Min Due
                    </button>
                  )}
                  {currentOutstanding > 0 && (
                    <button
                      type="button"
                      onClick={() => setAmount(String(roundPaise(currentOutstanding / 2)))}
                      className="af-btn-secondary px-2.5 min-h-[34px] rounded-lg text-[11px] font-semibold cursor-pointer font-heading"
                    >
                      50%
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 3. Flagship Amount Hero */}
          <StudioAmountHero
            id="input-card-payment-amount"
            label="Payment Amount"
            value={amount}
            onChange={setAmount}
            tone="neutral"
            disabled={isSubmitting}
          />

          {/* 4. Payment Date & Notes */}
          <StudioDateTimeRow
            id="card-payment-date-input"
            label="Payment Date"
            value={paymentDate}
            onChange={setPaymentDate}
            disabled={isSubmitting}
            rightElement={
              <input
                type="text"
                placeholder="Reference / notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-base sm:text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]"
              />
            }
          />

          {/* 5. Payment Method */}
          <div className="space-y-2">
            <label className="af-editorial-eyebrow text-[var(--color-text-muted)] block">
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

          {/* 6. Live Atomic Preview (Net Worth Neutrality) */}
          {numAmount > 0 && currentCard && (
            <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-2">
              <div className="text-[11px] font-semibold text-[var(--color-text-primary)] flex items-center gap-1.5 font-heading">
                <CheckCircle2 className="w-3.5 h-3.5 text-[var(--color-positive)]" />
                <span>Atomic Settlement Preview</span>
              </div>

              <div className="flex items-center justify-between text-[11px] gap-2">
                <span className="text-[var(--color-text-muted)]">Card Liability:</span>
                <div className="flex items-center gap-1.5 af-tabular-num font-heading">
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
                  <span className="text-[var(--color-text-muted)] truncate">
                    Bank ({selectedBank.displayName || selectedBank.name}):
                  </span>
                  <div className="flex items-center gap-1.5 af-tabular-num font-heading shrink-0">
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
                  <div className="flex items-center gap-1.5 af-tabular-num font-heading shrink-0">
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
                  <div className="flex items-center gap-1.5 af-tabular-num font-heading shrink-0">
                    <span className="text-[var(--color-text-secondary)]">{formatRupee(Number(selectedWallet.balance || 0))}</span>
                    <ArrowRight className="w-3 h-3 text-[var(--color-text-dim)]" />
                    <span className="font-semibold text-[var(--color-text-primary)]">
                      {formatRupee(Number(selectedWallet.balance || 0) - numAmount)}
                    </span>
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-[var(--color-divider)] flex items-center justify-between text-[11px] text-[var(--color-text-muted)]">
                <span>Net Worth Impact:</span>
                <span className="text-[var(--color-text-primary)] font-semibold af-tabular-num">
                  {formatRupee(0)} (liability settlement is neutral)
                </span>
              </div>
            </div>
          )}

          {/* 7. Actions */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2 border-t border-[var(--color-divider)]">
            <button
              type="button"
              onClick={requestClose}
              disabled={isSubmitting}
              className="af-btn-secondary px-4 min-h-[44px] rounded-xl font-semibold text-xs cursor-pointer font-heading disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !numAmount || numAmount <= 0 || !sourceValidation.valid}
              className="af-btn-primary px-5 min-h-[44px] rounded-xl font-semibold text-xs cursor-pointer font-heading disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5"
            >
              <TrendingDown className="w-4 h-4" />
              <span>
                {isSubmitting ? 'Recording...' : 'Record Payment'}
              </span>
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};
