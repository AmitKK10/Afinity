import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Plus,
  Target,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import {
  BalanceImpactMode,
  CreateIncomeTransactionInput,
  GoalContributionDetails,
  TransactionCategory,
} from '../../types';
import { formatRupee } from '../../utils/formatters';
import { createAsyncSubmitGuard } from '../../utils/appSafety';
import {
  computeIncomeImpactPreview,
  extractRecentAccountKeys,
  extractRecentCategoryIds,
  extractRecentMerchants,
  formatMaskedInstrumentId,
  getLocalTodayDate,
  roundPaise,
} from '../../utils/transactionStudio';
import {
  StudioAccountOption,
  StudioAccountSelector,
  StudioAccountingModeBar,
  StudioAmountHero,
  StudioCategorySelector,
  StudioDateTimeRow,
  StudioDiscardBanner,
  StudioImpactSummary,
  StudioSuccessReceipt,
  StudioSuccessState,
  useStudioUnsavedGuard,
} from './studio';
import { cn } from '../../utils/cn';

export interface InitialIncomeValues {
  categoryId?: string;
  subcategoryId?: string;
  amount?: number;
  date?: string;
  paymentSourceType?: 'bank' | 'cash' | 'wallet';
  paymentSourceId?: string;
  description?: string;
  notes?: string;
  recurringCommitmentId?: string;
  financialCalendarEventId?: string;
  scheduledEventId?: string;
  occurrenceDate?: string;
  goalContributionDetails?: GoalContributionDetails;
  balanceImpactMode?: BalanceImpactMode;
}

interface AddIncomeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (message: string) => void;
  initialValues?: InitialIncomeValues | null;
}

export const AddIncomeModal: React.FC<AddIncomeModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialValues,
}) => {
  const {
    incomeCategories,
    bankAccounts,
    cashHoldings,
    wallets,
    cashflowTransactions,
    addIncomeTransaction,
    financialGoals,
    settings,
  } = useFinancialData();

  const submitGuardRef = useRef(createAsyncSubmitGuard());

  const activeGoals = useMemo(
    () => (financialGoals || []).filter((g) => g.status === 'ACTIVE'),
    [financialGoals]
  );

  const activeIncomeCategories = useMemo(
    () =>
      (incomeCategories || [])
        .filter((c) => c.status === 'active' || c.status === 'ACTIVE')
        .sort((a, b) => (a.order ?? 999) - (b.order ?? 999)),
    [incomeCategories]
  );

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
    return list;
  }, [bankAccounts, cashHoldings, wallets]);

  const recentCategoryIds = useMemo(() => {
    const activeSet = new Set(activeIncomeCategories.map((c) => c.id));
    return extractRecentCategoryIds(cashflowTransactions, 'INCOME', activeSet, 5);
  }, [cashflowTransactions, activeIncomeCategories]);

  const recentAccountKeys = useMemo(() => {
    const activeSet = new Set(destinationOptions.map((o) => o.key));
    return extractRecentAccountKeys(cashflowTransactions, 'INCOME', activeSet, 4);
  }, [cashflowTransactions, destinationOptions]);

  const recentSources = useMemo(
    () => extractRecentMerchants(cashflowTransactions, 'INCOME', 6),
    [cashflowTransactions]
  );

  // Form State
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [date, setDate] = useState<string>(() => getLocalTodayDate());
  const [destinationKey, setDestinationKey] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [balanceImpactMode, setBalanceImpactMode] = useState<BalanceImpactMode>('TRACKING_ONLY');
  const [detailsExpanded, setDetailsExpanded] = useState<boolean>(false);

  // Goal Allocation State
  const [isGoalAllocationEnabled, setIsGoalAllocationEnabled] = useState<boolean>(false);
  const [selectedGoalId, setSelectedGoalId] = useState<string>('');
  const [goalContributionAmount, setGoalContributionAmount] = useState<string>('');
  const [goalContributionNotes, setGoalContributionNotes] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [nestedPickerOpen, setNestedPickerOpen] = useState<boolean>(false);
  const [successReceipt, setSuccessReceipt] = useState<StudioSuccessReceipt | null>(null);
  const prevIsOpenRef = useRef<boolean>(false);

  const defaultMode: BalanceImpactMode =
    initialValues?.balanceImpactMode ?? settings?.defaultCashflowRecordingMode ?? 'TRACKING_ONLY';

  const resetForFreshEntry = () => {
    setAmount('');
    setDescription('');
    setNotes('');
    setIsGoalAllocationEnabled(false);
    setGoalContributionAmount('');
    setGoalContributionNotes('');
    setErrorMessage(null);
    setSuccessReceipt(null);
  };

  useEffect(() => {
    const justOpened = isOpen && !prevIsOpenRef.current;
    prevIsOpenRef.current = isOpen;
    if (!justOpened) return;
    setSuccessReceipt(null);
    setErrorMessage(null);
    setIsSubmitting(false);

    setAmount(initialValues?.amount ? String(initialValues.amount) : '');
    setDate(initialValues?.date || getLocalTodayDate());
    setDescription(initialValues?.description || '');
    setNotes(initialValues?.notes || '');
    setDetailsExpanded(Boolean(initialValues?.description || initialValues?.notes));
    setBalanceImpactMode(defaultMode);

    if (initialValues?.goalContributionDetails) {
      setIsGoalAllocationEnabled(true);
      setSelectedGoalId(initialValues.goalContributionDetails.goalId);
      setGoalContributionAmount(String(initialValues.goalContributionDetails.contributionAmount));
      setGoalContributionNotes(initialValues.goalContributionDetails.notes || '');
    } else {
      setIsGoalAllocationEnabled(false);
      setSelectedGoalId(activeGoals[0]?.id || '');
      setGoalContributionAmount('');
      setGoalContributionNotes('');
    }

    if (initialValues?.categoryId) {
      setSelectedCategoryId(initialValues.categoryId);
      setSelectedSubcategoryId(initialValues.subcategoryId || '');
    } else if (activeIncomeCategories.length > 0) {
      const firstCat = activeIncomeCategories[0];
      setSelectedCategoryId(firstCat.id);
      const firstSubs = (firstCat.subcategories || []).filter(
        (s) => s.status === 'active' || s.status === 'ACTIVE'
      );
      setSelectedSubcategoryId(firstSubs[0]?.id || '');
    } else {
      setSelectedCategoryId('');
      setSelectedSubcategoryId('');
    }

    if (initialValues?.paymentSourceType && initialValues?.paymentSourceId) {
      setDestinationKey(`${initialValues.paymentSourceType}:${initialValues.paymentSourceId}`);
    } else if (destinationOptions.length > 0) {
      setDestinationKey(destinationOptions[0].key);
    } else {
      setDestinationKey('');
    }
  }, [isOpen, initialValues, defaultMode, activeIncomeCategories, destinationOptions, activeGoals]);

  const isDirty = Boolean(
    isOpen &&
      !successReceipt &&
      (amount.trim() !== '' ||
        description.trim() !== '' ||
        notes.trim() !== '' ||
        goalContributionAmount.trim() !== '' ||
        goalContributionNotes.trim() !== '')
  );

  const { showDiscardConfirm, requestClose, confirmDiscard, cancelDiscard } =
    useStudioUnsavedGuard({
      formId: 'add-income-modal',
      isOpen,
      isDirty,
      isBusy: isSubmitting,
      onConfirmClose: onClose,
    });

  const selectedCategory = useMemo<TransactionCategory | null>(
    () => activeIncomeCategories.find((c) => c.id === selectedCategoryId) || null,
    [activeIncomeCategories, selectedCategoryId]
  );
  const selectedSubcategoryName = useMemo(() => {
    const sub = (selectedCategory?.subcategories || []).find((s) => s.id === selectedSubcategoryId);
    return sub?.name || '';
  }, [selectedCategory, selectedSubcategoryId]);

  const selectedDestinationAccount = useMemo(
    () => destinationOptions.find((o) => o.key === destinationKey) || null,
    [destinationOptions, destinationKey]
  );

  const parsedAmount = roundPaise(parseFloat(amount) || 0);
  const parsedGoalContrib = roundPaise(parseFloat(goalContributionAmount) || 0);
  const selectedGoal = useMemo(
    () => activeGoals.find((g) => g.id === selectedGoalId) || null,
    [activeGoals, selectedGoalId]
  );

  const toggleGoalAllocation = (enabled: boolean) => {
    setIsGoalAllocationEnabled(enabled);
    if (enabled) {
      if (!selectedGoalId && activeGoals.length > 0) {
        setSelectedGoalId(activeGoals[0].id);
      }
      if (!goalContributionAmount && amount) {
        setGoalContributionAmount(amount);
      }
    }
  };

  const impactPreview = useMemo(() => {
    if (!selectedDestinationAccount || parsedAmount <= 0) return null;
    return computeIncomeImpactPreview({
      mode: balanceImpactMode,
      amount: parsedAmount,
      destinationName: selectedDestinationAccount.name,
      currentBalance: selectedDestinationAccount.amount,
      goalName:
        isGoalAllocationEnabled && balanceImpactMode !== 'TRACKING_ONLY'
          ? selectedGoal?.name
          : undefined,
      goalContribution:
        isGoalAllocationEnabled && balanceImpactMode !== 'TRACKING_ONLY'
          ? parsedGoalContrib
          : 0,
    });
  }, [
    selectedDestinationAccount,
    parsedAmount,
    balanceImpactMode,
    isGoalAllocationEnabled,
    selectedGoal,
    parsedGoalContrib,
  ]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (parsedAmount <= 0) {
      setErrorMessage('Please enter an income amount greater than ₹0.');
      return;
    }
    if (!selectedCategoryId) {
      setErrorMessage('Please select an income category.');
      return;
    }
    if (!selectedSubcategoryId) {
      setErrorMessage('Please select a subcategory.');
      return;
    }
    if (!date) {
      setErrorMessage('Please select a transaction date.');
      return;
    }
    if (!destinationKey || !selectedDestinationAccount) {
      setErrorMessage('Please select a valid account to receive income.');
      return;
    }

    let goalContributionDetails: GoalContributionDetails | undefined;
    if (isGoalAllocationEnabled && balanceImpactMode !== 'TRACKING_ONLY') {
      if (!selectedGoal) {
        setErrorMessage('Please select an active financial goal.');
        return;
      }
      if (parsedGoalContrib <= 0) {
        setErrorMessage('Goal contribution amount must be greater than ₹0.');
        return;
      }
      if (parsedGoalContrib > parsedAmount) {
        setErrorMessage(
          `Goal contribution (${formatRupee(parsedGoalContrib)}) cannot exceed total income (${formatRupee(parsedAmount)}).`
        );
        return;
      }
      goalContributionDetails = {
        goalId: selectedGoal.id,
        goalName: selectedGoal.name,
        contributionAmount: parsedGoalContrib,
        notes: goalContributionNotes.trim() || undefined,
      };
    }

    const res = await submitGuardRef.current.run(async () => {
      setIsSubmitting(true);
      try {
        const [sourceType, sourceId] = destinationKey.split(':') as ['bank' | 'cash' | 'wallet', string];
        const input: CreateIncomeTransactionInput = {
          categoryId: selectedCategoryId,
          subcategoryId: selectedSubcategoryId,
          amount: parsedAmount,
          date,
          paymentSourceType: sourceType,
          paymentSourceId: sourceId,
          description: description.trim() || undefined,
          notes: notes.trim() || undefined,
          recurringCommitmentId: initialValues?.recurringCommitmentId,
          financialCalendarEventId: initialValues?.financialCalendarEventId,
          scheduledEventId: initialValues?.scheduledEventId,
          occurrenceDate: initialValues?.occurrenceDate,
          goalContributionDetails,
          balanceImpactMode,
        };

        await addIncomeTransaction(input);

        onSuccess?.(
          `Recorded ${formatRupee(parsedAmount)} income into ${selectedDestinationAccount.name}${
            goalContributionDetails ? ` (${formatRupee(goalContributionDetails.contributionAmount)} attributed to ${goalContributionDetails.goalName})` : ''
          }`
        );

        setSuccessReceipt({
          title: 'Income Recorded',
          typeLabel: 'Income Studio',
          amount: parsedAmount,
          tone: 'positive',
          categoryLabel: `${selectedCategory?.name || ''}${selectedSubcategoryName ? ` › ${selectedSubcategoryName}` : ''}`,
          accountLabel: selectedDestinationAccount.name,
          modeLabel: balanceImpactMode === 'TRACKING_ONLY' ? 'Tracking Only' : 'Linked Accounting',
          date,
          referenceNote: goalContributionDetails
            ? `Goal: ${goalContributionDetails.goalName}`
            : description.trim() || notes.trim() || undefined,
        });
      } catch (err: unknown) {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to save income. Please try again.');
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
      title={successReceipt ? 'Entry Saved' : 'Income Studio'}
      subtitle={
        successReceipt
          ? 'Inflow recorded securely in your local ledger'
          : 'Record inflows with optional goal attribution'
      }
      maxWidth="max-w-lg"
      id="cashflow-add-income-modal"
    >
      {successReceipt ? (
        <StudioSuccessState
          receipt={successReceipt}
          onDone={onClose}
          onAddAnother={resetForFreshEntry}
          addAnotherLabel="Save & Add Another"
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

          {/* 1. Distinct Positive Income Hero */}
          <StudioAmountHero
            id="income-amount-input"
            label="Income Amount"
            value={amount}
            onChange={setAmount}
            tone="income"
            presets={[500, 1000, 5000, 10000, 25000]}
            presetMode="add"
            calculatorToggleId="income-calculator-toggle"
            disabled={isSubmitting}
          />

          {/* 2. Category & Subcategory (CF 04 inline creation & favorites) */}
          <StudioCategorySelector
            idPrefix="income-category"
            categories={activeIncomeCategories}
            allCategories={incomeCategories}
            categoryId={selectedCategoryId}
            subcategoryId={selectedSubcategoryId}
            onChange={(catId, subId) => {
              setSelectedCategoryId(catId);
              setSelectedSubcategoryId(subId);
            }}
            recentCategoryIds={recentCategoryIds}
            tone="income"
            disabled={isSubmitting}
            onPickerOpenChange={setNestedPickerOpen}
          />

          {/* BANK 01 compatibility notice when copying a historical tx with an inactive/closed account */}
          {destinationKey && !selectedDestinationAccount && balanceImpactMode !== 'TRACKING_ONLY' && (
            <div
              role="alert"
              className="p-2.5 rounded-xl bg-[var(--color-warning-soft)] border border-[var(--color-warning-border)] text-xs text-[var(--color-warning)] flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="text-[var(--color-text-primary)]">
                The original destination account is inactive or closed. Select an active account before saving as Linked Accounting.
              </span>
            </div>
          )}

          {/* 3. Destination Account (Assets Only — NO Credit Cards) */}
          <StudioAccountSelector
            id="income-destination-select"
            label="Received Into *"
            options={destinationOptions}
            value={destinationKey}
            onChange={setDestinationKey}
            recentKeys={recentAccountKeys}
            disabled={isSubmitting}
            onPickerOpenChange={setNestedPickerOpen}
          />

          {/* 4. Local Date Row */}
          <StudioDateTimeRow
            id="income-date-input"
            label="Transaction Date"
            value={date}
            onChange={setDate}
            disabled={isSubmitting}
          />

          {/* 5. Accounting Mode Bar */}
          <StudioAccountingModeBar
            idPrefix="income-mode"
            mode={balanceImpactMode}
            onChange={setBalanceImpactMode}
            disabled={isSubmitting}
          />

          {/* 6. Source & Notes (Progressive Disclosure) */}
          <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] overflow-hidden">
            <button
              type="button"
              onClick={() => setDetailsExpanded((v) => !v)}
              className="w-full min-h-[44px] px-3.5 flex items-center justify-between gap-2 text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
            >
              <span>
                Source &amp; Notes
                {(description.trim() || notes.trim()) && (
                  <span className="ml-2 font-normal text-[var(--color-text-muted)]">
                    · {description.trim() || notes.trim()}
                  </span>
                )}
              </span>
              {detailsExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {detailsExpanded && (
              <div className="px-3.5 pb-3.5 pt-1 space-y-3 border-t border-[var(--color-divider)]">
                <div className="space-y-1.5">
                  <label htmlFor="income-description-input" className="text-[11px] font-semibold text-[var(--color-text-muted)]">
                    Income Source / Description
                  </label>
                  <input
                    type="text"
                    id="income-description-input"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g. Monthly Salary, Freelance Client, Dividend..."
                    maxLength={100}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-base sm:text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)]"
                  />
                  {recentSources.length > 0 && !description.trim() && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      {recentSources.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setDescription(s)}
                          className="min-h-[28px] px-2 rounded-md bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] text-[11px] text-[var(--color-text-secondary)] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="income-notes-input" className="text-[11px] font-semibold text-[var(--color-text-muted)]">
                    Notes (Optional)
                  </label>
                  <input
                    type="text"
                    id="income-notes-input"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional payout or reference notes..."
                    maxLength={250}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-base sm:text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 7. Optional Financial Goal Attribution */}
          <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-9 h-9 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] flex items-center justify-center shrink-0"
                  style={{ color: 'var(--color-positive)' }}
                >
                  <Target className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <label htmlFor="allocate-to-goal-toggle" className="text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer block">
                    Allocate to Financial Goal
                  </label>
                  <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                    {balanceImpactMode === 'TRACKING_ONLY'
                      ? 'Disabled for Tracking Only entries'
                      : 'Attribute progress without double-counting income'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                id="allocate-to-goal-toggle"
                role="switch"
                disabled={balanceImpactMode === 'TRACKING_ONLY'}
                aria-checked={isGoalAllocationEnabled && balanceImpactMode !== 'TRACKING_ONLY'}
                onClick={() => toggleGoalAllocation(!isGoalAllocationEnabled)}
                className={cn(
                  'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors disabled:opacity-40 disabled:cursor-not-allowed',
                  isGoalAllocationEnabled && balanceImpactMode !== 'TRACKING_ONLY'
                    ? 'bg-[var(--color-positive)]'
                    : 'bg-[var(--color-border-strong)]'
                )}
              >
                <span
                  className={cn(
                    'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
                    isGoalAllocationEnabled && balanceImpactMode !== 'TRACKING_ONLY'
                      ? 'translate-x-5'
                      : 'translate-x-0'
                  )}
                />
              </button>
            </div>

            {isGoalAllocationEnabled && balanceImpactMode !== 'TRACKING_ONLY' && (
              <div className="pt-3 border-t border-[var(--color-divider)] space-y-3">
                {activeGoals.length === 0 ? (
                  <p className="text-xs text-[var(--color-warning)]">
                    No active financial goals found. Create or activate a goal first.
                  </p>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <label htmlFor="goal-selector" className="text-[11px] font-semibold text-[var(--color-text-muted)]">
                        Target Goal *
                      </label>
                      <select
                        id="goal-selector"
                        value={selectedGoalId}
                        onChange={(e) => setSelectedGoalId(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] text-base sm:text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-primary)] cursor-pointer"
                      >
                        {activeGoals.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name} (Target: {formatRupee(g.targetAmount)})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label htmlFor="goal-contribution-amount-input" className="text-[11px] font-semibold text-[var(--color-text-muted)]">
                          Allocated Amount (₹) *
                        </label>
                        <input
                          type="number"
                          inputMode="decimal"
                          id="goal-contribution-amount-input"
                          step="any"
                          min="0.01"
                          value={goalContributionAmount}
                          onChange={(e) => setGoalContributionAmount(e.target.value)}
                          placeholder="0.00"
                          className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] text-base sm:text-sm font-semibold af-tabular-num text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                        />
                        {parsedAmount > 0 && (
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => setGoalContributionAmount(String(parsedAmount))}
                              className="min-h-[28px] px-2 rounded-md bg-[var(--color-bg-card)] text-[11px] font-semibold text-[var(--color-positive)] cursor-pointer"
                            >
                              100%
                            </button>
                            <button
                              type="button"
                              onClick={() => setGoalContributionAmount(String(roundPaise(parsedAmount / 2)))}
                              className="min-h-[28px] px-2 rounded-md bg-[var(--color-bg-card)] text-[11px] font-semibold text-[var(--color-text-secondary)] cursor-pointer"
                            >
                              50%
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="p-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] text-xs space-y-1 af-tabular-num flex flex-col justify-center">
                        <div className="flex justify-between text-[var(--color-text-muted)]">
                          <span>Allocated</span>
                          <span style={{ color: 'var(--color-positive)' }} className="font-semibold">
                            {formatRupee(parsedGoalContrib)}
                          </span>
                        </div>
                        <div className="flex justify-between pt-1 border-t border-[var(--color-divider)] font-semibold">
                          <span className="text-[var(--color-text-secondary)]">Unallocated</span>
                          <span
                            style={{
                              color:
                                parsedGoalContrib > parsedAmount
                                  ? 'var(--color-negative)'
                                  : 'var(--color-text-primary)',
                            }}
                          >
                            {formatRupee(Math.max(0, roundPaise(parsedAmount - parsedGoalContrib)))}
                          </span>
                        </div>
                      </div>
                    </div>

                    <input
                      type="text"
                      id="goal-contribution-notes-input"
                      value={goalContributionNotes}
                      onChange={(e) => setGoalContributionNotes(e.target.value)}
                      placeholder="Optional goal allocation note..."
                      maxLength={150}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] text-base sm:text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                    />
                  </>
                )}
              </div>
            )}
          </div>

          {/* 8. Read-Only Impact Preview */}
          {impactPreview && <StudioImpactSummary preview={impactPreview} />}

          {/* 9. Actions */}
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
              id="save-income-btn"
              disabled={isSubmitting || parsedAmount <= 0}
              className="min-h-[44px] px-5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed"
              style={{
                backgroundColor: 'var(--color-positive)',
                color: 'var(--color-text-inverse)',
              }}
            >
              <Plus className="w-4 h-4" />
              <span>{isSubmitting ? 'Saving Income...' : 'Save Income'}</span>
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};
