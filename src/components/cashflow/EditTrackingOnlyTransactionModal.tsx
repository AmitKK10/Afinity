import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, Eye, Pencil } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import { repository } from '../../services/repository';
import type { CashflowTransaction, TransactionCategory } from '../../types';
import { createAsyncSubmitGuard } from '../../utils/appSafety';
import { diffTrackingOnlyChanges, roundPaise } from '../../utils/transactionStudio';
import { formatRupee } from '../../utils/formatters';
import {
  StudioAmountHero,
  StudioCategorySelector,
  StudioDateTimeRow,
  StudioDiscardBanner,
  StudioSuccessReceipt,
  StudioSuccessState,
  useStudioUnsavedGuard,
} from './studio';

interface EditTrackingOnlyTransactionModalProps {
  isOpen: boolean;
  transaction: CashflowTransaction | null;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

/**
 * Safe, balance-neutral editor exclusively for TRACKING_ONLY Cashflow transactions.
 * Strictly refuses LINKED_ACCOUNTING records and shows an explicit Original -> Modified diff.
 */
export const EditTrackingOnlyTransactionModal: React.FC<EditTrackingOnlyTransactionModalProps> = ({
  isOpen,
  transaction,
  onClose,
  onSuccess,
}) => {
  const { expenseCategories, incomeCategories, refreshAllData } = useFinancialData();
  const submitGuardRef = useRef(createAsyncSubmitGuard());
  const prevIsOpenRef = useRef(false);

  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [merchant, setMerchant] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [nestedPickerOpen, setNestedPickerOpen] = useState(false);
  const [successReceipt, setSuccessReceipt] = useState<StudioSuccessReceipt | null>(null);

  const isTrackingOnly = transaction?.balanceImpactMode === 'TRACKING_ONLY';
  const isIncome = transaction?.type === 'INCOME';

  const activeCategories = useMemo<TransactionCategory[]>(() => {
    const source = isIncome ? incomeCategories : expenseCategories;
    return (source || [])
      .filter((c) => c.status === 'active' || c.status === 'ACTIVE')
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  }, [isIncome, incomeCategories, expenseCategories]);

  useEffect(() => {
    if (!isOpen) {
      prevIsOpenRef.current = false;
      return;
    }
    if (!transaction) return;
    const justOpened = !prevIsOpenRef.current;
    prevIsOpenRef.current = true;
    if (!justOpened) return;
    setSuccessReceipt(null);
    setErrorMessage(null);
    setIsSubmitting(false);
    setAmount(String(transaction.amount));
    setDate(transaction.date || '');
    setCategoryId(transaction.categoryId || '');
    setSubcategoryId(transaction.subcategoryId || '');
    setMerchant(transaction.merchant || transaction.description || '');
    setNotes(transaction.notes || '');
  }, [isOpen, transaction]);

  const selectedCategory = useMemo(
    () => activeCategories.find((c) => c.id === categoryId) || null,
    [activeCategories, categoryId]
  );
  const selectedSubcategory = useMemo(
    () => (selectedCategory?.subcategories || []).find((s) => s.id === subcategoryId) || null,
    [selectedCategory, subcategoryId]
  );

  const parsedAmount = roundPaise(parseFloat(amount) || 0);

  const diffs = useMemo(() => {
    if (!transaction) return [];
    return diffTrackingOnlyChanges(transaction, {
      amount: parsedAmount,
      date,
      categoryName: selectedCategory?.name ?? transaction.categoryName,
      subcategoryName: selectedSubcategory?.name ?? transaction.subcategoryName,
      merchant: isIncome ? undefined : merchant,
      description: isIncome ? merchant : undefined,
      notes,
    });
  }, [transaction, parsedAmount, date, selectedCategory, selectedSubcategory, merchant, notes, isIncome]);

  const isDirty = Boolean(isOpen && !successReceipt && diffs.length > 0);
  const { showDiscardConfirm, requestClose, confirmDiscard, cancelDiscard } =
    useStudioUnsavedGuard({
      formId: 'edit-tracking-only-modal',
      isOpen,
      isDirty,
      isBusy: isSubmitting,
      onConfirmClose: onClose,
    });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!transaction) return;
    if (!isTrackingOnly) {
      setErrorMessage('Linked Accounting transactions cannot be edited directly without balance reversal.');
      return;
    }
    if (parsedAmount <= 0) {
      setErrorMessage('Please enter an amount greater than ₹0.');
      return;
    }
    if (!date) {
      setErrorMessage('Please select a valid date.');
      return;
    }
    if (diffs.length === 0) {
      onClose();
      return;
    }

    const res = await submitGuardRef.current.run(async () => {
      setIsSubmitting(true);
      try {
        await repository.updateTrackingOnlyTransaction(transaction.id, {
          amount: parsedAmount,
          date,
          categoryId: categoryId || transaction.categoryId,
          categoryName: selectedCategory?.name ?? transaction.categoryName,
          subcategoryId: subcategoryId || transaction.subcategoryId,
          subcategoryName: selectedSubcategory?.name ?? transaction.subcategoryName,
          merchant: isIncome ? transaction.merchant : merchant.trim() || undefined,
          description: isIncome ? merchant.trim() || undefined : transaction.description,
          notes: notes.trim() || undefined,
        });

        await refreshAllData();
        onSuccess?.(`Updated tracking-only entry (${formatRupee(parsedAmount)} · ₹0 balance impact).`);

        setSuccessReceipt({
          title: 'Entry Updated',
          typeLabel: 'Tracking-Only Safe Edit',
          amount: parsedAmount,
          tone: isIncome ? 'positive' : 'negative',
          categoryLabel: `${selectedCategory?.name || transaction.categoryName || ''}${
            selectedSubcategory?.name || transaction.subcategoryName
              ? ` › ${selectedSubcategory?.name || transaction.subcategoryName}`
              : ''
          }`,
          accountLabel: transaction.sourceAccountName || transaction.paymentSourceName || 'Historical Entry',
          modeLabel: 'Tracking Only (₹0 balance impact)',
          date,
          referenceNote: merchant.trim() || notes.trim() || undefined,
        });
      } catch (err: unknown) {
        setErrorMessage(err instanceof Error ? err.message : 'Unable to update tracking-only transaction.');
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
      title={successReceipt ? 'Update Saved' : 'Edit Tracking-Only Entry'}
      subtitle="Safe balance-neutral edit · Live account balances stay untouched"
      maxWidth="max-w-lg"
      id="edit-tracking-only-modal"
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

          <div
            className="p-3 rounded-xl border text-xs flex items-start gap-2.5"
            style={{
              backgroundColor: 'var(--color-warning-soft)',
              borderColor: 'var(--color-warning-border)',
            }}
          >
            <Eye className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--color-warning)' }} />
            <span className="text-[var(--color-text-primary)] leading-relaxed">
              This entry is <strong>Tracking Only</strong>. Saving changes preserves an audit event and has <strong>₹0 impact</strong> on live bank, cash, wallet, or credit card balances.
            </span>
          </div>

          {(!isTrackingOnly || errorMessage) && (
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
                {errorMessage || 'Only Tracking-Only transactions can be edited without balance reversal.'}
              </span>
            </div>
          )}

          {isTrackingOnly && (
            <>
              <StudioAmountHero
                id="edit-tracking-amount-input"
                label="Amount"
                value={amount}
                onChange={setAmount}
                tone={isIncome ? 'income' : 'expense'}
                disabled={isSubmitting}
              />

              {(transaction.type === 'EXPENSE' || transaction.type === 'INCOME') && (
                <StudioCategorySelector
                  idPrefix="edit-tracking-category"
                  categories={activeCategories}
                  allCategories={isIncome ? incomeCategories : expenseCategories}
                  categoryId={categoryId}
                  subcategoryId={subcategoryId}
                  onChange={(catId, subId) => {
                    setCategoryId(catId);
                    setSubcategoryId(subId);
                  }}
                  tone={isIncome ? 'income' : 'expense'}
                  disabled={isSubmitting}
                  onPickerOpenChange={setNestedPickerOpen}
                />
              )}

              <StudioDateTimeRow
                id="edit-tracking-date-input"
                label="Transaction Date"
                value={date}
                onChange={setDate}
                disabled={isSubmitting}
              />

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label htmlFor="edit-tracking-merchant-input" className="af-editorial-eyebrow text-[var(--color-text-muted)]">
                    {isIncome ? 'Source / Description' : 'Merchant / Title'}
                  </label>
                  <input
                    id="edit-tracking-merchant-input"
                    type="text"
                    value={merchant}
                    onChange={(e) => setMerchant(e.target.value)}
                    maxLength={100}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-base sm:text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="edit-tracking-notes-input" className="af-editorial-eyebrow text-[var(--color-text-muted)]">
                    Notes
                  </label>
                  <input
                    id="edit-tracking-notes-input"
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    maxLength={250}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-base sm:text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                  />
                </div>
              </div>

              {/* Original vs Modified Diff */}
              {diffs.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-2 text-xs">
                  <div className="af-editorial-eyebrow text-[var(--color-text-secondary)]">
                    Pending Changes ({diffs.length})
                  </div>
                  <div className="space-y-1.5 divide-y divide-[var(--color-divider)] af-tabular-num">
                    {diffs.map((d) => (
                      <div key={d.field} className="pt-1.5 first:pt-0 flex items-center justify-between gap-2">
                        <span className="text-[var(--color-text-muted)]">{d.label}</span>
                        <span className="inline-flex items-center gap-1.5 text-right min-w-0">
                          <span className="text-[var(--color-text-dim)] line-through truncate max-w-[100px]">{d.from}</span>
                          <ArrowRight className="w-3 h-3 text-[var(--color-text-dim)] shrink-0" />
                          <span className="font-semibold text-[var(--color-text-primary)] truncate max-w-[120px]">{d.to}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-3 border-t border-[var(--color-divider)]">
            <button
              type="button"
              onClick={requestClose}
              disabled={isSubmitting}
              className="af-btn-secondary min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            {isTrackingOnly && (
              <button
                type="submit"
                id="save-tracking-edit-btn"
                disabled={isSubmitting || parsedAmount <= 0 || diffs.length === 0}
                className="af-btn-primary min-h-[44px] px-5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{isSubmitting ? 'Saving...' : 'Save Changes'}</span>
              </button>
            )}
          </div>
        </form>
      )}
    </Modal>
  );
};
