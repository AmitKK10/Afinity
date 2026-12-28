import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  Users,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import { CashflowTransaction, RecordExpenseRefundInput } from '../../types';
import { formatRupee } from '../../utils/formatters';
import { createAsyncSubmitGuard } from '../../utils/appSafety';
import {
  formatMaskedInstrumentId,
  getLocalTodayDate,
  getRefundEligibility,
  roundPaise,
} from '../../utils/transactionStudio';
import {
  StudioAccountOption,
  StudioAccountSelector,
  StudioAmountHero,
  StudioDateTimeRow,
  StudioDiscardBanner,
  StudioImpactSummary,
  StudioSuccessReceipt,
  StudioSuccessState,
  useStudioUnsavedGuard,
} from './studio';

interface RefundExpenseModalProps {
  isOpen: boolean;
  transaction: CashflowTransaction | null;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export const RefundExpenseModal: React.FC<RefundExpenseModalProps> = ({
  isOpen,
  transaction,
  onClose,
  onSuccess,
}) => {
  const { bankAccounts, cashHoldings, wallets, recordExpenseRefund } = useFinancialData();
  const submitGuardRef = useRef(createAsyncSubmitGuard());

  const destinationOptions = useMemo<StudioAccountOption[]>(() => {
    const list: StudioAccountOption[] = [];
    (bankAccounts || [])
      .filter((b) => b.status === 'active' || b.status === 'ACTIVE')
      .forEach((b) =>
        list.push({
          key: `bank:${b.id}`,
          type: 'bank',
          id: b.id,
          name: b.displayName || b.name,
          subtitle: formatMaskedInstrumentId(b.last4) || b.bankName || 'Bank Account',
          amount: Number(b.balance || 0),
        })
      );
    (wallets || [])
      .filter((w) => w.status === 'active' || w.status === 'ACTIVE')
      .forEach((w) =>
        list.push({
          key: `wallet:${w.id}`,
          type: 'wallet',
          id: w.id,
          name: w.displayName || w.name,
          subtitle: w.provider ? w.provider.toUpperCase() : 'Digital Wallet',
          amount: Number(w.balance || 0),
        })
      );
    (cashHoldings || [])
      .filter((c) => c.status === 'active' || c.status === 'ACTIVE')
      .forEach((c) =>
        list.push({
          key: `cash:${c.id}`,
          type: 'cash',
          id: c.id,
          name: c.displayName || c.name,
          subtitle: c.location || 'Physical Cash',
          amount: Number(c.balance || 0),
        })
      );
    return list;
  }, [bankAccounts, wallets, cashHoldings]);

  const [refundAmount, setRefundAmount] = useState<string>('');
  const [destinationKey, setDestinationKey] = useState<string>('');
  const [refundDate, setRefundDate] = useState<string>(() => getLocalTodayDate());
  const [notes, setNotes] = useState<string>('');
  const [myRefundShare, setMyRefundShare] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [nestedPickerOpen, setNestedPickerOpen] = useState<boolean>(false);
  const [successReceipt, setSuccessReceipt] = useState<StudioSuccessReceipt | null>(null);
  const prevIsOpenRef = useRef<boolean>(false);

  const eligibility = useMemo(() => getRefundEligibility(transaction), [transaction]);
  const totalBill = transaction ? roundPaise(Number(transaction.totalAmount || transaction.amount || 0)) : 0;
  const alreadyRefunded = transaction ? roundPaise(Number(transaction.refundDetails?.totalRefunded || 0)) : 0;
  const remainingRefundable = eligibility.remainingRefundable;

  const isSplit = Boolean(transaction?.isSplit);
  const personalExpense = transaction
    ? roundPaise(Number(transaction.splitDetails?.myShare ?? transaction.amount ?? 0))
    : 0;
  const myAlreadyRefunded = transaction
    ? roundPaise(Number(transaction.refundDetails?.myTotalRefundShare || 0))
    : 0;
  const remainingMyShare = Math.max(0, roundPaise(personalExpense - myAlreadyRefunded));

  useEffect(() => {
    const justOpened = isOpen && !prevIsOpenRef.current;
    prevIsOpenRef.current = isOpen;
    if (!justOpened || !transaction) return;
    setSuccessReceipt(null);
    setErrorMessage(null);
    setIsSubmitting(false);

    const elig = getRefundEligibility(transaction);
    setRefundAmount(elig.remainingRefundable > 0 ? String(elig.remainingRefundable) : '');
    setRefundDate(getLocalTodayDate());
    setNotes('');

    if (transaction.isSplit) {
      const myPersonal = roundPaise(Number(transaction.splitDetails?.myShare ?? transaction.amount ?? 0));
      const myPrev = roundPaise(Number(transaction.refundDetails?.myTotalRefundShare || 0));
      const remMy = Math.max(0, roundPaise(myPersonal - myPrev));
      setMyRefundShare(String(Math.min(elig.remainingRefundable, remMy)));
    } else {
      setMyRefundShare('');
    }

    if (destinationOptions.length > 0) {
      setDestinationKey(destinationOptions[0].key);
    } else {
      setDestinationKey('');
    }
  }, [isOpen, transaction, destinationOptions]);

  const isDirty = Boolean(isOpen && !successReceipt && notes.trim() !== '');
  const { showDiscardConfirm, requestClose, confirmDiscard, cancelDiscard } =
    useStudioUnsavedGuard({
      formId: 'refund-expense-modal',
      isOpen,
      isDirty,
      isBusy: isSubmitting,
      onConfirmClose: onClose,
    });

  const selectedDestination = useMemo(
    () => destinationOptions.find((o) => o.key === destinationKey) || null,
    [destinationOptions, destinationKey]
  );

  const parsedAmount = roundPaise(parseFloat(refundAmount) || 0);
  const parsedMyShare = isSplit ? roundPaise(parseFloat(myRefundShare) || 0) : parsedAmount;
  const isOverpayment = parsedAmount > remainingRefundable;
  const isMyShareInvalid =
    isSplit && (parsedMyShare < 0 || parsedMyShare > parsedAmount || parsedMyShare > remainingMyShare);

  const canSubmit =
    eligibility.eligible &&
    !isSubmitting &&
    parsedAmount > 0 &&
    !isOverpayment &&
    !isMyShareInvalid &&
    Boolean(selectedDestination) &&
    Boolean(refundDate);

  const handleRefundAmountChange = (val: string) => {
    setRefundAmount(val);
    if (isSplit) {
      const num = roundPaise(parseFloat(val) || 0);
      setMyRefundShare(String(Math.min(num, remainingMyShare)));
    }
  };

  const handleSetPreset = (fraction: number) => {
    handleRefundAmountChange(String(roundPaise(remainingRefundable * fraction)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!transaction) return;

    if (!eligibility.eligible) {
      setErrorMessage(eligibility.reason || 'This transaction cannot be refunded.');
      return;
    }
    if (parsedAmount <= 0) {
      setErrorMessage('Please enter a refund amount greater than ₹0.');
      return;
    }
    if (isOverpayment) {
      setErrorMessage(`Refund cannot exceed remaining refundable amount (${formatRupee(remainingRefundable)}).`);
      return;
    }
    if (isSplit && isMyShareInvalid) {
      setErrorMessage(
        parsedMyShare > parsedAmount
          ? 'Your refund share cannot exceed the total refund amount.'
          : `Your refund share cannot exceed your remaining share (${formatRupee(remainingMyShare)}).`
      );
      return;
    }
    if (!destinationKey || !selectedDestination) {
      setErrorMessage('Please select a liquid destination account.');
      return;
    }

    const res = await submitGuardRef.current.run(async () => {
      setIsSubmitting(true);
      try {
        const [destType, destId] = destinationKey.split(':') as ['bank' | 'cash' | 'wallet', string];
        const input: RecordExpenseRefundInput = {
          transactionId: transaction.id,
          amount: parsedAmount,
          myRefundShare: isSplit ? parsedMyShare : undefined,
          destinationType: destType,
          destinationId: destId,
          date: refundDate,
          notes: notes.trim() || undefined,
        };

        await recordExpenseRefund(input);

        onSuccess?.(
          `Recorded ${formatRupee(parsedAmount)} refund into ${selectedDestination.name}`
        );
        setSuccessReceipt({
          title: 'Refund Recorded',
          typeLabel: 'Refund Studio',
          amount: parsedAmount,
          tone: 'positive',
          categoryLabel: transaction.merchant || transaction.subcategoryName || transaction.categoryName,
          accountLabel: selectedDestination.name,
          modeLabel: 'Linked Accounting',
          date: refundDate,
          referenceNote: notes.trim() || undefined,
        });
      } catch (err: unknown) {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to record refund.');
      } finally {
        setIsSubmitting(false);
      }
    });

    if (!res.executed) return;
  };

  if (!transaction) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={requestClose}
      closeOnEscape={!nestedPickerOpen && !isSubmitting}
      closeOnBackdrop={!isSubmitting}
      disableClose={isSubmitting}
      title={successReceipt ? 'Refund Saved' : 'Refund Studio'}
      subtitle="Full or partial refund preserving the original expense record"
      maxWidth="max-w-lg"
      id="cashflow-refund-expense-modal"
    >
      {successReceipt ? (
        <StudioSuccessState receipt={successReceipt} onDone={onClose} />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 pt-1" data-ui-v2="true">
          <StudioDiscardBanner
            visible={showDiscardConfirm}
            onKeepEditing={cancelDiscard}
            onDiscard={confirmDiscard}
          />

          {(!eligibility.eligible || errorMessage) && (
            <div
              role="alert"
              className="p-3 rounded-xl border text-xs flex items-start gap-2"
              style={{
                backgroundColor: 'var(--color-negative-soft)',
                borderColor: 'var(--color-negative-border)',
                color: 'var(--color-negative)',
              }}
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="font-medium text-[var(--color-text-primary)]">
                {errorMessage || eligibility.reason}
              </span>
            </div>
          )}

          {/* 1. Original Expense Summary */}
          <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] flex items-center justify-center text-[var(--color-accent-primary)] shrink-0">
                  <RotateCcw className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-heading text-sm font-semibold text-[var(--color-text-primary)] truncate">
                    {transaction.merchant || transaction.description || transaction.subcategoryName || 'Expense'}
                  </div>
                  <div className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                    {transaction.paymentSourceName} · {transaction.date}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0 af-tabular-num">
                <div className="text-[10.5px] uppercase tracking-wider text-[var(--color-text-dim)]">Original</div>
                <div className="font-heading text-sm font-semibold text-[var(--color-text-primary)]">
                  {formatRupee(totalBill)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-[var(--color-divider)] text-center af-tabular-num">
              <div>
                <div className="text-[10.5px] text-[var(--color-text-muted)]">Original</div>
                <div className="text-xs font-semibold text-[var(--color-text-primary)]">{formatRupee(totalBill)}</div>
              </div>
              <div>
                <div className="text-[10.5px] text-[var(--color-text-muted)]">Refunded</div>
                <div className="text-xs font-semibold" style={{ color: 'var(--color-warning)' }}>
                  {formatRupee(alreadyRefunded)}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] text-[var(--color-text-muted)]">Remaining</div>
                <div className="text-xs font-semibold" style={{ color: 'var(--color-positive)' }}>
                  {formatRupee(remainingRefundable)}
                </div>
              </div>
            </div>
          </div>

          {eligibility.eligible && (
            <>
              {/* 2. Refund Amount Hero */}
              <StudioAmountHero
                id="refund-amount-input"
                label="Refund Amount"
                value={refundAmount}
                onChange={handleRefundAmountChange}
                tone="income"
                disabled={isSubmitting}
                error={
                  isOverpayment
                    ? `Refund cannot exceed remaining refundable ${formatRupee(remainingRefundable)}.`
                    : null
                }
                rightSlot={
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleSetPreset(1)}
                      className="min-h-[28px] px-2 rounded-md text-[11px] font-semibold text-[var(--color-positive)] hover:bg-[var(--color-bg-card)] cursor-pointer"
                    >
                      Full
                    </button>
                    {remainingRefundable > 10 && (
                      <button
                        type="button"
                        onClick={() => handleSetPreset(0.5)}
                        className="min-h-[28px] px-2 rounded-md text-[11px] font-semibold text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-card)] cursor-pointer"
                      >
                        50%
                      </button>
                    )}
                  </div>
                }
              />

              {/* 3. Smart Split Personal Refund Share */}
              {isSplit && (
                <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" style={{ color: 'var(--color-warning)' }} />
                      <span>Your Share of Refund (₹)</span>
                    </span>
                    <span className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                      Remaining: {formatRupee(remainingMyShare)}
                    </span>
                  </div>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    id="refund-my-share-input"
                    value={myRefundShare}
                    onChange={(e) => setMyRefundShare(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] text-base sm:text-sm font-semibold af-tabular-num text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                  />
                </div>
              )}

              {/* 4. Receiving Account (Liquid Assets Only) */}
              <StudioAccountSelector
                id="refund-destination-select"
                label="Refund Into Account *"
                options={destinationOptions}
                value={destinationKey}
                onChange={setDestinationKey}
                disabled={isSubmitting}
                onPickerOpenChange={setNestedPickerOpen}
              />

              {/* 5. Date & Reason */}
              <StudioDateTimeRow
                id="refund-date-input"
                label="Refund Date"
                value={refundDate}
                onChange={setRefundDate}
                disabled={isSubmitting}
                rightElement={
                  <input
                    type="text"
                    id="refund-notes-input"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Reason (e.g. Returned item)"
                    maxLength={100}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-base sm:text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)]"
                  />
                }
              />

              {/* 6. Impact Summary */}
              {selectedDestination && parsedAmount > 0 && !isOverpayment && (
                <StudioImpactSummary
                  preview={{
                    title: 'Refund Accounting Impact',
                    mode: 'LINKED_ACCOUNTING',
                    netWorthDelta: parsedAmount,
                    netWorthLabel: '',
                    lines: [
                      {
                        label: `${selectedDestination.name} Balance`,
                        before: roundPaise(selectedDestination.amount),
                        after: roundPaise(selectedDestination.amount + parsedAmount),
                        tone: 'positive',
                      },
                      {
                        label: 'Original Expense Record',
                        formattedValue: `Unmodified (${formatRupee(totalBill)})`,
                        tone: 'neutral',
                      },
                      {
                        label: 'Net Economic Expense',
                        formattedValue: formatRupee(Math.max(0, roundPaise(totalBill - (alreadyRefunded + parsedAmount)))),
                        tone: 'negative',
                      },
                    ],
                  }}
                />
              )}
            </>
          )}

          {/* 7. Actions */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-3 border-t border-[var(--color-divider)]">
            <button
              type="button"
              onClick={requestClose}
              disabled={isSubmitting}
              className="af-btn-secondary min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {eligibility.eligible ? 'Cancel' : 'Close'}
            </button>
            {eligibility.eligible && (
              <button
                type="submit"
                id="save-refund-btn"
                disabled={!canSubmit}
                className="min-h-[44px] px-5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed"
                style={{
                  backgroundColor: 'var(--color-positive)',
                  color: 'var(--color-text-inverse)',
                }}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isSubmitting ? 'Recording Refund...' : 'Save Refund'}</span>
              </button>
            )}
          </div>
        </form>
      )}
    </Modal>
  );
};
