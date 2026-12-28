import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeftRight,
  ArrowUpDown,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import { BalanceImpactMode } from '../../types';
import { formatRupee } from '../../utils/formatters';
import { createAsyncSubmitGuard } from '../../utils/appSafety';
import {
  computeTransferImpactPreview,
  formatMaskedInstrumentId,
  getLocalTodayDate,
  roundPaise,
} from '../../utils/transactionStudio';
import {
  StudioAccountOption,
  StudioAccountSelector,
  StudioAccountingModeBar,
  StudioAmountHero,
  StudioDateTimeRow,
  StudioDiscardBanner,
  StudioImpactSummary,
  StudioSuccessReceipt,
  StudioSuccessState,
  useStudioUnsavedGuard,
} from './studio';

export interface InitialTransferValues {
  fromEntityType?: 'bank' | 'cash' | 'wallet';
  fromEntityId?: string;
  toEntityType?: 'bank' | 'cash' | 'wallet';
  toEntityId?: string;
  amount?: number;
  date?: string;
  notes?: string;
  recurringCommitmentId?: string;
  financialCalendarEventId?: string;
  scheduledEventId?: string;
  occurrenceDate?: string;
  balanceImpactMode?: BalanceImpactMode;
}

interface TransferMoneyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (message: string) => void;
  initialValues?: InitialTransferValues | null;
}

export const TransferMoneyModal: React.FC<TransferMoneyModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialValues,
}) => {
  const {
    bankAccounts,
    cashHoldings,
    wallets,
    executeCashflowTransfer,
    settings,
  } = useFinancialData();

  const submitGuardRef = useRef(createAsyncSubmitGuard());

  const activeBanks = useMemo(
    () => (bankAccounts || []).filter((b) => b.status === 'active' || b.status === 'ACTIVE'),
    [bankAccounts]
  );
  const activeCashVaults = useMemo(
    () => (cashHoldings || []).filter((c) => c.status === 'active' || c.status === 'ACTIVE'),
    [cashHoldings]
  );
  const activeWallets = useMemo(
    () => (wallets || []).filter((w) => w.status === 'active' || w.status === 'ACTIVE'),
    [wallets]
  );

  const accountOptions = useMemo<Array<StudioAccountOption & { overdraftLimit?: number; allowNegativeBalance?: boolean }>>(() => {
    const list: Array<StudioAccountOption & { overdraftLimit?: number; allowNegativeBalance?: boolean }> = [];
    activeBanks.forEach((b) =>
      list.push({
        key: `bank:${b.id}`,
        type: 'bank',
        id: b.id,
        name: b.displayName || b.name,
        subtitle: formatMaskedInstrumentId(b.last4) || (b.accountType ? b.accountType.toUpperCase() : 'Bank Account'),
        amount: Number(b.balance || 0),
        overdraftLimit: Number(b.overdraftLimit || 0),
        allowNegativeBalance: Boolean(b.allowNegativeBalance),
      })
    );
    activeCashVaults.forEach((c) =>
      list.push({
        key: `cash:${c.id}`,
        type: 'cash',
        id: c.id,
        name: c.displayName || c.name,
        subtitle: c.location || 'Physical Cash Vault',
        amount: Number(c.balance || 0),
      })
    );
    activeWallets.forEach((w) =>
      list.push({
        key: `wallet:${w.id}`,
        type: 'wallet',
        id: w.id,
        name: w.displayName || w.name,
        subtitle: w.provider ? w.provider.toUpperCase() : 'Digital Wallet',
        amount: Number(w.balance || 0),
      })
    );
    return list;
  }, [activeBanks, activeCashVaults, activeWallets]);

  const [sourceKey, setSourceKey] = useState<string>('');
  const [destKey, setDestKey] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [date, setDate] = useState<string>(() => getLocalTodayDate());
  const [notes, setNotes] = useState<string>('');
  const [balanceImpactMode, setBalanceImpactMode] = useState<BalanceImpactMode>('TRACKING_ONLY');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [nestedPickerOpen, setNestedPickerOpen] = useState<boolean>(false);
  const [successReceipt, setSuccessReceipt] = useState<StudioSuccessReceipt | null>(null);
  const prevIsOpenRef = useRef<boolean>(false);

  const defaultMode: BalanceImpactMode =
    initialValues?.balanceImpactMode ?? settings?.defaultCashflowRecordingMode ?? 'TRACKING_ONLY';

  useEffect(() => {
    const justOpened = isOpen && !prevIsOpenRef.current;
    prevIsOpenRef.current = isOpen;
    if (!justOpened) return;
    setSuccessReceipt(null);
    setErrorMessage(null);
    setIsSubmitting(false);

    if (initialValues?.fromEntityType && initialValues?.fromEntityId) {
      setSourceKey(`${initialValues.fromEntityType}:${initialValues.fromEntityId}`);
    } else if (accountOptions.length >= 1) {
      setSourceKey(accountOptions[0].key);
    } else {
      setSourceKey('');
    }

    if (initialValues?.toEntityType && initialValues?.toEntityId) {
      setDestKey(`${initialValues.toEntityType}:${initialValues.toEntityId}`);
    } else if (accountOptions.length >= 2) {
      setDestKey(accountOptions[1].key);
    } else {
      setDestKey('');
    }

    setAmount(initialValues?.amount ? String(initialValues.amount) : '');
    setDate(initialValues?.date || getLocalTodayDate());
    setNotes(initialValues?.notes || '');
    setBalanceImpactMode(defaultMode);
  }, [isOpen, initialValues, accountOptions, defaultMode]);

  const isDirty = Boolean(isOpen && !successReceipt && (amount.trim() !== '' || notes.trim() !== ''));

  const { showDiscardConfirm, requestClose, confirmDiscard, cancelDiscard } =
    useStudioUnsavedGuard({
      formId: 'transfer-money-modal',
      isOpen,
      isDirty,
      isBusy: isSubmitting,
      onConfirmClose: onClose,
    });

  const sourceAccount = useMemo(
    () => accountOptions.find((a) => a.key === sourceKey) || null,
    [accountOptions, sourceKey]
  );
  const destAccount = useMemo(
    () => accountOptions.find((a) => a.key === destKey) || null,
    [accountOptions, destKey]
  );

  const sourceSelectOptions = useMemo(
    () =>
      accountOptions.map((acc) => ({
        ...acc,
        disabled: acc.key === destKey,
        disabledReason: 'Selected as destination',
      })),
    [accountOptions, destKey]
  );
  const destSelectOptions = useMemo(
    () =>
      accountOptions.map((acc) => ({
        ...acc,
        disabled: acc.key === sourceKey,
        disabledReason: 'Selected as source',
      })),
    [accountOptions, sourceKey]
  );

  const numAmount = roundPaise(parseFloat(amount) || 0);

  const availableSourceBalance = useMemo(() => {
    if (!sourceAccount) return 0;
    if (sourceAccount.type === 'bank') {
      const od = sourceAccount.overdraftLimit || 0;
      return sourceAccount.allowNegativeBalance ? sourceAccount.amount + od : sourceAccount.amount;
    }
    return Math.max(0, sourceAccount.amount);
  }, [sourceAccount]);

  const validation = useMemo(() => {
    if (!sourceKey || !sourceAccount) return { valid: false, error: 'Please select a source account.' };
    if (!destKey || !destAccount) return { valid: false, error: 'Please select a destination account.' };
    if (sourceKey === destKey) {
      return { valid: false, error: 'Source and destination accounts cannot be identical.' };
    }
    if (numAmount <= 0) {
      return { valid: false, error: 'Please enter a transfer amount greater than ₹0.' };
    }
    if (balanceImpactMode === 'LINKED_ACCOUNTING' && numAmount > availableSourceBalance) {
      return {
        valid: false,
        error: `Insufficient funds in ${sourceAccount.name}. Available: ${formatRupee(availableSourceBalance)}`,
      };
    }
    return { valid: true, error: null };
  }, [sourceKey, sourceAccount, destKey, destAccount, numAmount, balanceImpactMode, availableSourceBalance]);

  const handleSwapAccounts = () => {
    if (!sourceKey || !destKey) return;
    const prev = sourceKey;
    setSourceKey(destKey);
    setDestKey(prev);
  };

  const impactPreview = useMemo(() => {
    if (!sourceAccount || !destAccount || sourceKey === destKey || numAmount <= 0) return null;
    return computeTransferImpactPreview({
      mode: balanceImpactMode,
      amount: numAmount,
      sourceName: sourceAccount.name,
      sourceBalance: sourceAccount.amount,
      destName: destAccount.name,
      destBalance: destAccount.amount,
    });
  }, [sourceAccount, destAccount, sourceKey, destKey, numAmount, balanceImpactMode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!validation.valid || !sourceAccount || !destAccount) {
      setErrorMessage(validation.error || 'Please correct the transfer details.');
      return;
    }

    const res = await submitGuardRef.current.run(async () => {
      setIsSubmitting(true);
      try {
        await executeCashflowTransfer({
          fromEntityType: sourceAccount.type as 'bank' | 'cash' | 'wallet',
          fromEntityId: sourceAccount.id,
          toEntityType: destAccount.type as 'bank' | 'cash' | 'wallet',
          toEntityId: destAccount.id,
          amount: numAmount,
          date,
          notes: notes.trim() || undefined,
          recurringCommitmentId: initialValues?.recurringCommitmentId,
          financialCalendarEventId: initialValues?.financialCalendarEventId,
          scheduledEventId: initialValues?.scheduledEventId,
          occurrenceDate: initialValues?.occurrenceDate,
          balanceImpactMode,
        });

        onSuccess?.(`Transferred ${formatRupee(numAmount)} from ${sourceAccount.name} to ${destAccount.name}`);
        setSuccessReceipt({
          title: 'Transfer Complete',
          typeLabel: 'Transfer Studio · Net Worth ₹0',
          amount: numAmount,
          tone: 'neutral',
          accountLabel: `${sourceAccount.name} → ${destAccount.name}`,
          modeLabel: balanceImpactMode === 'TRACKING_ONLY' ? 'Tracking Only' : 'Linked Accounting',
          date,
          referenceNote: notes.trim() || undefined,
        });
      } catch (err: unknown) {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to execute transfer.');
      } finally {
        setIsSubmitting(false);
      }
    });

    if (!res.executed) return;
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={requestClose}
      closeOnEscape={!nestedPickerOpen && !isSubmitting}
      closeOnBackdrop={!isSubmitting}
      disableClose={isSubmitting}
      title={successReceipt ? 'Transfer Saved' : 'Transfer Studio'}
      subtitle={
        successReceipt
          ? 'Internal movement recorded with ₹0 net worth impact'
          : 'Move money between Bank, Cash Vault, and Digital Wallet'
      }
      maxWidth="max-w-lg"
      id="cashflow-transfer-modal"
    >
      {successReceipt ? (
        <StudioSuccessState
          receipt={successReceipt}
          onDone={onClose}
          onAddAnother={() => {
            setAmount('');
            setNotes('');
            setSuccessReceipt(null);
            setErrorMessage(null);
          }}
          addAnotherLabel="New Transfer"
        />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 pt-1" data-ui-v2="true">
          <StudioDiscardBanner
            visible={showDiscardConfirm}
            onKeepEditing={cancelDiscard}
            onDiscard={confirmDiscard}
          />

          {errorMessage && (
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
              <span className="font-medium text-[var(--color-text-primary)]">{errorMessage}</span>
            </div>
          )}

          {/* 1. Source -> Direction -> Destination Instrument Flow */}
          <div className="p-4 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-3">
            <StudioAccountSelector
              id="transfer-source-select"
              label="From (Source Account) *"
              options={sourceSelectOptions}
              value={sourceKey}
              onChange={setSourceKey}
              disabled={isSubmitting}
              onPickerOpenChange={setNestedPickerOpen}
            />

            <div className="flex items-center gap-3 py-0.5">
              <div className="flex-1 h-px bg-[var(--color-divider)]" />
              <button
                type="button"
                id="transfer-swap-btn"
                onClick={handleSwapAccounts}
                disabled={!sourceKey || !destKey || isSubmitting}
                className="af-btn-secondary min-h-[36px] px-3 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                title="Swap source and destination accounts"
              >
                <ArrowDown className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                <span>Swap</span>
                <ArrowUpDown className="w-3 h-3 opacity-70" />
              </button>
              <div className="flex-1 h-px bg-[var(--color-divider)]" />
            </div>

            <StudioAccountSelector
              id="transfer-dest-select"
              label="To (Destination Account) *"
              options={destSelectOptions}
              value={destKey}
              onChange={setDestKey}
              disabled={isSubmitting}
              onPickerOpenChange={setNestedPickerOpen}
            />
          </div>

          {/* 2. Amount Hero */}
          <StudioAmountHero
            id="transfer-amount-input"
            label="Transfer Amount"
            value={amount}
            onChange={setAmount}
            tone="neutral"
            presets={[500, 1000, 2500, 5000]}
            presetMode="set"
            disabled={isSubmitting}
            rightSlot={
              sourceAccount && availableSourceBalance > 0 ? (
                <button
                  type="button"
                  onClick={() => setAmount(String(roundPaise(availableSourceBalance)))}
                  className="text-[11px] font-semibold text-[var(--color-accent-primary)] hover:underline cursor-pointer whitespace-nowrap"
                >
                  Use Full
                </button>
              ) : undefined
            }
          />

          {/* 3. Date & Notes */}
          <StudioDateTimeRow
            id="transfer-date-input"
            label="Transfer Date"
            value={date}
            onChange={setDate}
            disabled={isSubmitting}
            rightElement={
              <input
                type="text"
                id="transfer-notes-input"
                placeholder="Notes (e.g. ATM withdrawal)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-base sm:text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)]"
              />
            }
          />

          {/* 4. Accounting Mode */}
          <StudioAccountingModeBar
            idPrefix="transfer-mode"
            mode={balanceImpactMode}
            onChange={setBalanceImpactMode}
            disabled={isSubmitting}
          />

          {/* 5. Read-Only Transfer Impact Preview */}
          {impactPreview && <StudioImpactSummary preview={impactPreview} />}

          {/* 6. Actions */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-3 border-t border-[var(--color-divider)]">
            <button
              type="button"
              onClick={requestClose}
              disabled={isSubmitting}
              className="af-btn-secondary min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              id="confirm-transfer-btn"
              disabled={isSubmitting || !validation.valid}
              className="af-btn-primary min-h-[44px] px-5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <ArrowLeftRight className="w-4 h-4" />
              <span>
                {isSubmitting ? 'Transferring...' : 'Confirm Transfer'}
              </span>
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};
