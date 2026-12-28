import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Divide,
  Gift,
  Minus,
  Plus,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import {
  BalanceImpactMode,
  CashflowPaymentSourceType,
  CreateExpenseTransactionInput,
  TransactionCategory,
} from '../../types';
import { formatRupee } from '../../utils/formatters';
import { createAsyncSubmitGuard } from '../../utils/appSafety';
import {
  computeExpenseImpactPreview,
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

export interface InitialExpenseParticipant {
  personName: string;
  share: number;
}

export interface InitialExpenseValues {
  amount?: number;
  date?: string;
  categoryId?: string;
  subcategoryId?: string;
  paymentSourceType?: CashflowPaymentSourceType;
  paymentSourceId?: string;
  merchant?: string;
  notes?: string;
  isSplit?: boolean;
  totalAmount?: number;
  myShare?: number;
  participants?: InitialExpenseParticipant[];
  recurringCommitmentId?: string;
  financialCalendarEventId?: string;
  scheduledEventId?: string;
  occurrenceDate?: string;
  copiedFromTransactionId?: string;
  balanceImpactMode?: BalanceImpactMode;
}

interface AddExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (message: string) => void;
  initialValues?: InitialExpenseValues | null;
}

interface FormParticipant {
  id: string;
  personName: string;
  share: string;
}

export const AddExpenseModal: React.FC<AddExpenseModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialValues,
}) => {
  const {
    expenseCategories,
    bankAccounts,
    cashHoldings,
    wallets,
    creditCards,
    khatabookEntries,
    cashflowTransactions,
    addExpenseTransaction,
    settings,
  } = useFinancialData();

  const submitGuardRef = useRef(createAsyncSubmitGuard());

  const activeExpenseCategories = useMemo(
    () =>
      (expenseCategories || [])
        .filter((c) => c.status === 'active' || c.status === 'ACTIVE')
        .sort((a, b) => (a.order ?? 999) - (b.order ?? 999)),
    [expenseCategories]
  );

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
  const activeCards = useMemo(
    () => (creditCards || []).filter((c) => c.status === 'active' || c.status === 'ACTIVE'),
    [creditCards]
  );

  const paymentSourceOptions = useMemo<StudioAccountOption[]>(() => {
    const list: StudioAccountOption[] = [];
    activeBanks.forEach((b) =>
      list.push({
        key: `bank:${b.id}`,
        type: 'bank',
        id: b.id,
        name: b.displayName || b.name,
        subtitle: formatMaskedInstrumentId(b.last4) || b.bankName || 'Bank Account',
        amount: Number(b.balance || 0),
        isCredit: false,
      })
    );
    activeCashVaults.forEach((c) =>
      list.push({
        key: `cash:${c.id}`,
        type: 'cash',
        id: c.id,
        name: c.displayName || c.name,
        subtitle: c.location || 'Physical Cash',
        amount: Number(c.balance || 0),
        isCredit: false,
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
        isCredit: false,
      })
    );
    activeCards.forEach((card) => {
      const out = Number(card.outstanding !== undefined ? card.outstanding : card.outstandingBalance || 0);
      list.push({
        key: `credit_card:${card.id}`,
        type: 'credit_card',
        id: card.id,
        name: card.cardNickname || card.cardName,
        subtitle: formatMaskedInstrumentId(card.lastFourDigits) || card.issuer || 'Credit Card',
        amount: out,
        isCredit: true,
        creditLimit: Number(card.creditLimit || 0),
      });
    });
    return list;
  }, [activeBanks, activeCashVaults, activeWallets, activeCards]);

  const liquidDestinationOptions = useMemo<StudioAccountOption[]>(
    () => paymentSourceOptions.filter((o) => !o.isCredit),
    [paymentSourceOptions]
  );

  const recentCategoryIds = useMemo(() => {
    const activeSet = new Set(activeExpenseCategories.map((c) => c.id));
    return extractRecentCategoryIds(cashflowTransactions, 'EXPENSE', activeSet, 5);
  }, [cashflowTransactions, activeExpenseCategories]);

  const recentAccountKeys = useMemo(() => {
    const activeSet = new Set(paymentSourceOptions.map((o) => o.key));
    return extractRecentAccountKeys(cashflowTransactions, 'EXPENSE', activeSet, 4);
  }, [cashflowTransactions, paymentSourceOptions]);

  const recentMerchants = useMemo(
    () => extractRecentMerchants(cashflowTransactions, 'EXPENSE', 6),
    [cashflowTransactions]
  );

  const existingPeople = useMemo(() => {
    const set = new Set<string>();
    (khatabookEntries || []).forEach((e) => {
      if (e.personName && e.personName.trim()) {
        set.add(e.personName.trim());
      }
    });
    return Array.from(set).sort();
  }, [khatabookEntries]);

  // Form State
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [date, setDate] = useState<string>(() => getLocalTodayDate());
  const [paymentSourceKey, setPaymentSourceKey] = useState<string>('');
  const [merchant, setMerchant] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [balanceImpactMode, setBalanceImpactMode] = useState<BalanceImpactMode>('TRACKING_ONLY');
  const [detailsExpanded, setDetailsExpanded] = useState<boolean>(false);

  // Smart Split V2 State
  const [isSplit, setIsSplit] = useState<boolean>(false);
  const [myShare, setMyShare] = useState<string>('');
  const [participants, setParticipants] = useState<FormParticipant[]>([
    { id: 'p-1', personName: '', share: '' },
  ]);

  // Cashback / Reward State
  const [isCashbackEnabled, setIsCashbackEnabled] = useState<boolean>(false);
  const [cashbackAmount, setCashbackAmount] = useState<string>('');
  const [cashbackDestinationKey, setCashbackDestinationKey] = useState<string>('');
  const [cashbackNotes, setCashbackNotes] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [nestedPickerOpen, setNestedPickerOpen] = useState<boolean>(false);
  const [successReceipt, setSuccessReceipt] = useState<StudioSuccessReceipt | null>(null);
  const prevIsOpenRef = useRef<boolean>(false);

  const defaultMode: BalanceImpactMode =
    initialValues?.balanceImpactMode ?? settings?.defaultCashflowRecordingMode ?? 'TRACKING_ONLY';

  const resetForFreshEntry = (preservePrefs = false) => {
    setAmount('');
    setMerchant('');
    setNotes('');
    setIsSplit(false);
    setMyShare('');
    setParticipants([{ id: 'p-1', personName: '', share: '' }]);
    setIsCashbackEnabled(false);
    setCashbackAmount('');
    setCashbackNotes('');
    setErrorMessage(null);
    setSuccessReceipt(null);
    if (!preservePrefs) {
      setDate(getLocalTodayDate());
      setBalanceImpactMode(defaultMode);
      setDetailsExpanded(false);
    }
  };

  useEffect(() => {
    const justOpened = isOpen && !prevIsOpenRef.current;
    prevIsOpenRef.current = isOpen;
    if (!justOpened) return;
    setSuccessReceipt(null);
    setErrorMessage(null);
    setIsSubmitting(false);

    const initialAmountStr =
      initialValues?.totalAmount !== undefined
        ? String(initialValues.totalAmount)
        : initialValues?.amount !== undefined
        ? String(initialValues.amount)
        : '';
    setAmount(initialAmountStr);
    setDate(initialValues?.date || getLocalTodayDate());
    setMerchant(initialValues?.merchant || '');
    setNotes(initialValues?.notes || '');
    setDetailsExpanded(Boolean(initialValues?.merchant || initialValues?.notes));
    setBalanceImpactMode(defaultMode);

    if (initialValues?.isSplit) {
      setIsSplit(true);
      setMyShare(initialValues.myShare !== undefined ? String(initialValues.myShare) : '');
      if (initialValues.participants && initialValues.participants.length > 0) {
        setParticipants(
          initialValues.participants.map((p, idx) => ({
            id: `p-${idx + 1}-${Date.now()}`,
            personName: p.personName,
            share: String(p.share),
          }))
        );
      } else {
        setParticipants([{ id: 'p-1', personName: '', share: '' }]);
      }
    } else {
      setIsSplit(false);
      setMyShare('');
      setParticipants([{ id: 'p-1', personName: '', share: '' }]);
    }

    setIsCashbackEnabled(false);
    setCashbackAmount('');
    setCashbackNotes('');

    if (liquidDestinationOptions.length > 0) {
      setCashbackDestinationKey(liquidDestinationOptions[0].key);
    } else {
      setCashbackDestinationKey('');
    }

    if (initialValues?.categoryId) {
      setSelectedCategoryId(initialValues.categoryId);
      setSelectedSubcategoryId(initialValues.subcategoryId || '');
    } else if (activeExpenseCategories.length > 0) {
      const firstCat = activeExpenseCategories[0];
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
      setPaymentSourceKey(`${initialValues.paymentSourceType}:${initialValues.paymentSourceId}`);
    } else if (paymentSourceOptions.length > 0) {
      setPaymentSourceKey(paymentSourceOptions[0].key);
    } else {
      setPaymentSourceKey('');
    }
  }, [
    isOpen,
    initialValues,
    defaultMode,
    activeExpenseCategories,
    paymentSourceOptions,
    liquidDestinationOptions,
  ]);

  const isDirty = Boolean(
    isOpen &&
      !successReceipt &&
      (amount.trim() !== '' || merchant.trim() !== '' || notes.trim() !== '' || cashbackAmount.trim() !== '')
  );

  const { showDiscardConfirm, requestClose, confirmDiscard, cancelDiscard } =
    useStudioUnsavedGuard({
      formId: 'add-expense-modal',
      isOpen,
      isDirty,
      isBusy: isSubmitting,
      onConfirmClose: onClose,
    });

  const selectedCategory = useMemo<TransactionCategory | null>(
    () => activeExpenseCategories.find((c) => c.id === selectedCategoryId) || null,
    [activeExpenseCategories, selectedCategoryId]
  );

  const selectedSubcategoryName = useMemo(() => {
    const sub = (selectedCategory?.subcategories || []).find((s) => s.id === selectedSubcategoryId);
    return sub?.name || '';
  }, [selectedCategory, selectedSubcategoryId]);

  const selectedPaymentSource = useMemo(
    () => paymentSourceOptions.find((o) => o.key === paymentSourceKey) || null,
    [paymentSourceOptions, paymentSourceKey]
  );

  const selectedCashbackDestination = useMemo(
    () => liquidDestinationOptions.find((o) => o.key === cashbackDestinationKey) || null,
    [liquidDestinationOptions, cashbackDestinationKey]
  );

  const parsedAmount = roundPaise(parseFloat(amount) || 0);
  const parsedMyShare = roundPaise(parseFloat(myShare) || 0);
  const parsedCashback = isCashbackEnabled ? roundPaise(parseFloat(cashbackAmount) || 0) : 0;

  const parsedParticipants = useMemo(
    () =>
      participants.map((p) => ({
        ...p,
        numericShare: roundPaise(parseFloat(p.share) || 0),
        trimmedName: p.personName.trim(),
      })),
    [participants]
  );

  const totalOtherShares = useMemo(
    () => roundPaise(parsedParticipants.reduce((sum, p) => sum + p.numericShare, 0)),
    [parsedParticipants]
  );
  const totalAllocated = useMemo(
    () => roundPaise(parsedMyShare + totalOtherShares),
    [parsedMyShare, totalOtherShares]
  );
  const remainingBalance = useMemo(
    () => roundPaise(parsedAmount - totalAllocated),
    [parsedAmount, totalAllocated]
  );
  const isSplitBalanced = !isSplit || (Math.abs(remainingBalance) <= 0.01 && parsedAmount > 0);

  const duplicateParticipantNames = useMemo(() => {
    const counts = new Map<string, number>();
    parsedParticipants.forEach((p) => {
      if (p.trimmedName) {
        const lower = p.trimmedName.toLowerCase();
        counts.set(lower, (counts.get(lower) || 0) + 1);
      }
    });
    const duplicates: string[] = [];
    counts.forEach((count, name) => {
      if (count > 1) duplicates.push(name);
    });
    return duplicates;
  }, [parsedParticipants]);

  const hasSelfAsParticipant = useMemo(
    () => parsedParticipants.some((p) => ['me', 'you', 'self'].includes(p.trimmedName.toLowerCase())),
    [parsedParticipants]
  );
  const hasEmptyParticipantName = useMemo(
    () => parsedParticipants.some((p) => !p.trimmedName),
    [parsedParticipants]
  );
  const hasInvalidParticipantShare = useMemo(
    () => parsedParticipants.some((p) => p.numericShare <= 0),
    [parsedParticipants]
  );

  const isSplitValid =
    !isSplit ||
    (parsedAmount > 0 &&
      parsedMyShare >= 0 &&
      parsedParticipants.length > 0 &&
      !hasEmptyParticipantName &&
      duplicateParticipantNames.length === 0 &&
      !hasSelfAsParticipant &&
      !hasInvalidParticipantShare &&
      isSplitBalanced);

  const distributeEqually = (total: number, participantCount: number) => {
    const totalPeople = 1 + participantCount;
    const eachShare = Math.floor((total / totalPeople) * 100) / 100;
    const remainder = roundPaise(total - eachShare * totalPeople);
    setMyShare(String(roundPaise(eachShare + remainder)));
    setParticipants((prev) => prev.map((p) => ({ ...p, share: String(eachShare) })));
  };

  const handleAmountChange = (nextVal: string) => {
    setAmount(nextVal);
    const val = roundPaise(parseFloat(nextVal) || 0);
    if (isSplit && val > 0 && participants.length > 0) {
      distributeEqually(val, participants.length);
    }
  };

  const handleToggleSplit = (checked: boolean) => {
    setIsSplit(checked);
    if (checked && parsedAmount > 0) {
      distributeEqually(parsedAmount, Math.max(1, participants.length));
    }
  };

  const handleAddParticipant = () => {
    const newId = `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const suggested = remainingBalance > 0 ? String(remainingBalance) : '';
    setParticipants((prev) => [...prev, { id: newId, personName: '', share: suggested }]);
  };

  const handleRemoveParticipant = (id: string) => {
    if (participants.length <= 1) return;
    setParticipants((prev) => prev.filter((p) => p.id !== id));
  };

  const handleParticipantNameChange = (id: string, name: string) => {
    setParticipants((prev) => prev.map((p) => (p.id === id ? { ...p, personName: name } : p)));
  };

  const handleParticipantShareChange = (id: string, shareVal: string) => {
    setParticipants((prev) => prev.map((p) => (p.id === id ? { ...p, share: shareVal } : p)));
    if (participants.length === 1 && parsedAmount > 0) {
      const num = parseFloat(shareVal);
      if (Number.isFinite(num)) {
        setMyShare(String(Math.max(0, roundPaise(parsedAmount - num))));
      }
    }
  };

  const handleMyShareChange = (val: string) => {
    setMyShare(val);
    if (participants.length === 1 && parsedAmount > 0) {
      const num = parseFloat(val);
      if (Number.isFinite(num)) {
        const rem = Math.max(0, roundPaise(parsedAmount - num));
        setParticipants((prev) => prev.map((p, idx) => (idx === 0 ? { ...p, share: String(rem) } : p)));
      }
    }
  };

  const impactPreview = useMemo(() => {
    if (!selectedPaymentSource || parsedAmount <= 0) return null;
    return computeExpenseImpactPreview({
      mode: balanceImpactMode,
      amount: parsedAmount,
      sourceName: selectedPaymentSource.name,
      isCreditCard: Boolean(selectedPaymentSource.isCredit),
      currentBalanceOrOutstanding: selectedPaymentSource.amount,
      creditLimit: selectedPaymentSource.creditLimit,
      isSplit,
      myShare: parsedMyShare,
      otherReceivablesTotal: totalOtherShares,
      cashbackAmount: parsedCashback,
      cashbackDestName: selectedCashbackDestination?.name,
    });
  }, [
    selectedPaymentSource,
    parsedAmount,
    balanceImpactMode,
    isSplit,
    parsedMyShare,
    totalOtherShares,
    parsedCashback,
    selectedCashbackDestination,
  ]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (parsedAmount <= 0) {
      setErrorMessage('Please enter an expense amount greater than ₹0.');
      return;
    }
    if (!selectedCategoryId) {
      setErrorMessage('Please select an expense category.');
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
    if (!paymentSourceKey || !selectedPaymentSource) {
      setErrorMessage('Please select a valid payment account.');
      return;
    }
    if (isSplit && !isSplitValid) {
      setErrorMessage(
        hasEmptyParticipantName
          ? 'Please enter a name for every split participant.'
          : duplicateParticipantNames.length > 0
          ? `Duplicate participant "${duplicateParticipantNames[0]}" found.`
          : hasSelfAsParticipant
          ? 'External participant cannot be "Me" or "You".'
          : hasInvalidParticipantShare
          ? 'Every participant share must be greater than ₹0.'
          : `Split allocation must equal the total bill (${formatRupee(parsedAmount)}).`
      );
      return;
    }
    if (isCashbackEnabled) {
      if (parsedCashback <= 0) {
        setErrorMessage('Please enter a cashback amount greater than ₹0.');
        return;
      }
      if (parsedCashback > parsedAmount) {
        setErrorMessage(`Cashback cannot exceed the total purchase amount (${formatRupee(parsedAmount)}).`);
        return;
      }
      if (!cashbackDestinationKey || !selectedCashbackDestination) {
        setErrorMessage('Please select a receiving account for cashback.');
        return;
      }
    }

    const res = await submitGuardRef.current.run(async () => {
      setIsSubmitting(true);
      try {
        const [sourceType, sourceId] = paymentSourceKey.split(':') as [CashflowPaymentSourceType, string];
        const [destType, destId] = cashbackDestinationKey.split(':') as ['bank' | 'cash' | 'wallet', string];
        const cleanParticipants = parsedParticipants.map((p) => ({
          personName: p.trimmedName,
          share: p.numericShare,
        }));

        const input: CreateExpenseTransactionInput = {
          categoryId: selectedCategoryId,
          subcategoryId: selectedSubcategoryId,
          amount: isSplit ? parsedMyShare : parsedAmount,
          date,
          paymentSourceType: sourceType,
          paymentSourceId: sourceId,
          merchant: merchant.trim() || undefined,
          notes: notes.trim() || undefined,
          isSplit,
          splitDetails: isSplit
            ? {
                totalAmount: parsedAmount,
                myShare: parsedMyShare,
                theirShare: cleanParticipants.length === 1 ? cleanParticipants[0].share : totalOtherShares,
                personName: cleanParticipants.map((p) => p.personName).join(', '),
                participants: cleanParticipants,
              }
            : undefined,
          cashbackDetails:
            isCashbackEnabled && parsedCashback > 0
              ? {
                  enabled: true,
                  amount: parsedCashback,
                  destinationType: destType,
                  destinationId: destId,
                  notes: cashbackNotes.trim() || undefined,
                }
              : undefined,
          recurringCommitmentId: initialValues?.recurringCommitmentId,
          financialCalendarEventId: initialValues?.financialCalendarEventId,
          scheduledEventId: initialValues?.scheduledEventId,
          occurrenceDate: initialValues?.occurrenceDate,
          copiedFromTransactionId: initialValues?.copiedFromTransactionId,
          balanceImpactMode,
        };

        await addExpenseTransaction(input);

        const toastText = isSplit
          ? `Recorded ${formatRupee(parsedAmount)} split expense (You ${formatRupee(parsedMyShare)})`
          : `Recorded ${formatRupee(parsedAmount)} expense in ${selectedCategory?.name || 'Cashflow'}`;

        onSuccess?.(toastText);
        setSuccessReceipt({
          title: isSplit ? 'Split Expense Recorded' : 'Expense Recorded',
          typeLabel: initialValues?.copiedFromTransactionId ? 'Quick Copy · Expense' : 'Expense Studio',
          amount: isSplit ? parsedMyShare : parsedAmount,
          tone: 'negative',
          categoryLabel: `${selectedCategory?.name || ''}${selectedSubcategoryName ? ` › ${selectedSubcategoryName}` : ''}`,
          accountLabel: selectedPaymentSource.name,
          modeLabel: balanceImpactMode === 'TRACKING_ONLY' ? 'Tracking Only' : 'Linked Accounting',
          date,
          referenceNote: merchant.trim() || notes.trim() || undefined,
        });
      } catch (err: unknown) {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to save expense. Please try again.');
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
      title={successReceipt ? 'Entry Saved' : initialValues?.copiedFromTransactionId ? 'Copy Expense' : 'Expense Studio'}
      subtitle={
        successReceipt
          ? 'Recorded securely in your local ledger'
          : isSplit
          ? 'Split a shared bill with automatic dues tracking'
          : 'Fast, precise outflow entry with live impact preview'
      }
      maxWidth="max-w-lg"
      id="cashflow-add-expense-modal"
    >
      {successReceipt ? (
        <StudioSuccessState
          receipt={successReceipt}
          onDone={onClose}
          onAddAnother={() => resetForFreshEntry(true)}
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

          {/* 1. Flagship Amount-First Hero */}
          <StudioAmountHero
            id="expense-amount-input"
            label={isSplit ? 'Total Bill Amount' : 'Expense Amount'}
            value={amount}
            onChange={handleAmountChange}
            tone="expense"
            presets={[100, 250, 500, 1000, 2000]}
            presetMode="add"
            calculatorToggleId="expense-calculator-toggle"
            disabled={isSubmitting}
          />

          {/* 2. Category & Subcategory Selector */}
          <StudioCategorySelector
            idPrefix="expense-category"
            categories={activeExpenseCategories}
            categoryId={selectedCategoryId}
            subcategoryId={selectedSubcategoryId}
            onChange={(catId, subId) => {
              setSelectedCategoryId(catId);
              setSelectedSubcategoryId(subId);
            }}
            recentCategoryIds={recentCategoryIds}
            tone="expense"
            disabled={isSubmitting}
            onPickerOpenChange={setNestedPickerOpen}
          />

          {/* 3. Payment Source Account Selector */}
          <StudioAccountSelector
            id="expense-payment-source-select"
            label="Paid From *"
            options={paymentSourceOptions}
            value={paymentSourceKey}
            onChange={setPaymentSourceKey}
            recentKeys={recentAccountKeys}
            disabled={isSubmitting}
            onPickerOpenChange={setNestedPickerOpen}
          />

          {/* 4. Local-Calendar Date Row */}
          <StudioDateTimeRow
            id="expense-date-input"
            label="Transaction Date"
            value={date}
            onChange={setDate}
            disabled={isSubmitting}
          />

          {/* 5. Accounting Mode Bar */}
          <StudioAccountingModeBar
            idPrefix="expense-mode"
            mode={balanceImpactMode}
            onChange={setBalanceImpactMode}
            disabled={isSubmitting}
          />

          {/* 6. Merchant & Notes (Progressive Disclosure) */}
          <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] overflow-hidden">
            <button
              type="button"
              id="expense-details-toggle"
              onClick={() => setDetailsExpanded((v) => !v)}
              className="w-full min-h-[44px] px-3.5 flex items-center justify-between gap-2 text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
            >
              <span>
                Merchant &amp; Notes
                {(merchant.trim() || notes.trim()) && (
                  <span className="ml-2 font-normal text-[var(--color-text-muted)]">
                    · {merchant.trim() || notes.trim()}
                  </span>
                )}
              </span>
              {detailsExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {detailsExpanded && (
              <div className="px-3.5 pb-3.5 pt-1 space-y-3 border-t border-[var(--color-divider)]">
                <div className="space-y-1.5">
                  <label htmlFor="expense-merchant-input" className="text-[11px] font-semibold text-[var(--color-text-muted)]">
                    Merchant / Description
                  </label>
                  <input
                    type="text"
                    id="expense-merchant-input"
                    value={merchant}
                    onChange={(e) => setMerchant(e.target.value)}
                    placeholder="e.g. Starbucks, Swiggy, DMart..."
                    maxLength={100}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-base sm:text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)]"
                  />
                  {recentMerchants.length > 0 && !merchant.trim() && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      {recentMerchants.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setMerchant(m)}
                          className="min-h-[28px] px-2 rounded-md bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] text-[11px] text-[var(--color-text-secondary)] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="expense-notes-input" className="text-[11px] font-semibold text-[var(--color-text-muted)]">
                    Notes (Optional)
                  </label>
                  <input
                    type="text"
                    id="expense-notes-input"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional memo or receipt context..."
                    maxLength={250}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-base sm:text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 7. Smart Split V2 Section */}
          <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-9 h-9 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] flex items-center justify-center shrink-0"
                  style={{ color: 'var(--color-warning)' }}
                >
                  <Users className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <label htmlFor="split-expense-toggle" className="text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer block">
                    Split this expense
                  </label>
                  <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                    Track shared bills &amp; receivables automatically
                  </p>
                </div>
              </div>

              <button
                type="button"
                id="split-expense-toggle"
                role="switch"
                aria-checked={isSplit}
                onClick={() => handleToggleSplit(!isSplit)}
                className={cn(
                  'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
                  isSplit ? 'bg-[var(--color-accent-primary)]' : 'bg-[var(--color-border-strong)]'
                )}
              >
                <span
                  className={cn(
                    'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
                    isSplit ? 'translate-x-5' : 'translate-x-0'
                  )}
                />
              </button>
            </div>

            {isSplit && (
              <div className="pt-3 border-t border-[var(--color-divider)] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    id="split-equally-btn"
                    onClick={() => parsedAmount > 0 && distributeEqually(parsedAmount, participants.length)}
                    disabled={parsedAmount <= 0}
                    className="af-btn-secondary min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                  >
                    <Divide className="w-3.5 h-3.5" />
                    <span>Split Equally</span>
                  </button>
                  <span className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                    {1 + participants.length} people
                  </span>
                </div>

                {/* Me Row */}
                <div className="p-2.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <User className="w-4 h-4 shrink-0" style={{ color: 'var(--color-negative)' }} />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--color-text-primary)]">Me (You)</div>
                      <div className="text-[10.5px] text-[var(--color-text-muted)]">Personal share</div>
                    </div>
                  </div>
                  <div className="relative w-32 shrink-0">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] text-xs font-semibold">₹</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="0"
                      id="split-my-share-input"
                      value={myShare}
                      onChange={(e) => handleMyShareChange(e.target.value)}
                      placeholder="0.00"
                      className="w-full min-h-[40px] pl-6 pr-2.5 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-base sm:text-xs font-semibold af-tabular-num text-right text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                    />
                  </div>
                </div>

                {/* Participants */}
                <div className="space-y-2">
                  {participants.map((p, index) => {
                    const trimmedName = p.personName.trim();
                    const isDup = Boolean(trimmedName) && duplicateParticipantNames.includes(trimmedName.toLowerCase());
                    const isSelf = ['me', 'you', 'self'].includes(trimmedName.toLowerCase());
                    return (
                      <div
                        key={p.id}
                        className="p-2.5 rounded-xl bg-[var(--color-bg-card)] border space-y-2"
                        style={{
                          borderColor: isDup || isSelf ? 'var(--color-negative-border)' : 'var(--color-border-subtle)',
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            id={`split-person-input-${index}`}
                            value={p.personName}
                            onChange={(e) => handleParticipantNameChange(p.id, e.target.value)}
                            placeholder={`Person ${index + 1}`}
                            list="khatabook-people-datalist"
                            maxLength={60}
                            className="flex-1 min-w-0 min-h-[40px] px-2.5 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-base sm:text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                          />
                          <div className="relative w-28 shrink-0">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] text-xs font-semibold">₹</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              step="any"
                              min="0.01"
                              id={`split-person-share-${index}`}
                              value={p.share}
                              onChange={(e) => handleParticipantShareChange(p.id, e.target.value)}
                              placeholder="0.00"
                              className="w-full min-h-[40px] pl-6 pr-2 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-base sm:text-xs font-semibold af-tabular-num text-right text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                            />
                          </div>
                          {participants.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveParticipant(p.id)}
                              aria-label="Remove participant"
                              className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-negative)] cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        {!trimmedName && existingPeople.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {existingPeople
                              .filter(
                                (person) =>
                                  !parsedParticipants.some(
                                    (other) => other.id !== p.id && other.trimmedName.toLowerCase() === person.toLowerCase()
                                  )
                              )
                              .slice(0, 5)
                              .map((person) => (
                                <button
                                  key={person}
                                  type="button"
                                  onClick={() => handleParticipantNameChange(p.id, person)}
                                  className="min-h-[26px] px-2 rounded-md bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] text-[10.5px] text-[var(--color-text-secondary)] cursor-pointer"
                                >
                                  {person}
                                </button>
                              ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <datalist id="khatabook-people-datalist">
                  {existingPeople.map((person) => (
                    <option key={person} value={person} />
                  ))}
                </datalist>

                <button
                  type="button"
                  id="split-add-person-btn"
                  onClick={handleAddParticipant}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-dashed border-[var(--color-border-strong)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Person</span>
                </button>

                {/* Live split balance strip */}
                <div
                  id="split-live-summary-card"
                  className="p-3 rounded-xl border text-xs space-y-2 af-tabular-num"
                  style={{
                    backgroundColor: isSplitValid ? 'var(--color-positive-soft)' : 'var(--color-bg-card)',
                    borderColor: isSplitValid ? 'var(--color-positive-border)' : 'var(--color-border-subtle)',
                  }}
                >
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div>
                      <div className="text-[10.5px] text-[var(--color-text-muted)]">Bill</div>
                      <div className="font-semibold text-[var(--color-text-primary)]">{formatRupee(parsedAmount)}</div>
                    </div>
                    <div>
                      <div className="text-[10.5px] text-[var(--color-text-muted)]">Allocated</div>
                      <div className="font-semibold text-[var(--color-text-primary)]">{formatRupee(totalAllocated)}</div>
                    </div>
                    <div>
                      <div className="text-[10.5px] text-[var(--color-text-muted)]">
                        {remainingBalance < 0 ? 'Excess' : 'Remaining'}
                      </div>
                      <div
                        className="font-semibold"
                        style={{
                          color: isSplitBalanced
                            ? 'var(--color-positive)'
                            : remainingBalance < 0
                            ? 'var(--color-negative)'
                            : 'var(--color-warning)',
                        }}
                      >
                        {formatRupee(Math.abs(remainingBalance))}
                      </div>
                    </div>
                  </div>
                  <div className="text-[11px] font-medium flex items-center gap-1.5 pt-1 border-t border-[var(--color-divider)]">
                    {isSplitValid ? (
                      <span style={{ color: 'var(--color-positive)' }} className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Split balances total bill</span>
                      </span>
                    ) : (
                      <span style={{ color: 'var(--color-negative)' }} className="inline-flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>
                          {parsedAmount <= 0
                            ? 'Enter total bill amount first'
                            : hasEmptyParticipantName
                            ? 'Enter a name for every participant'
                            : duplicateParticipantNames.length > 0
                            ? `Duplicate participant "${duplicateParticipantNames[0]}"`
                            : hasSelfAsParticipant
                            ? 'External participant cannot be "Me" or "You"'
                            : hasInvalidParticipantShare
                            ? 'Participant share must exceed ₹0'
                            : remainingBalance > 0
                            ? `Under-allocated by ${formatRupee(remainingBalance)}`
                            : `Over-allocated by ${formatRupee(Math.abs(remainingBalance))}`}
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 8. Cashback / Reward Section */}
          <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-9 h-9 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] flex items-center justify-center shrink-0"
                  style={{ color: 'var(--color-accent-primary)' }}
                >
                  <Gift className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <label htmlFor="cashback-reward-toggle" className="text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer block">
                    Cashback / Reward
                  </label>
                  <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                    Credit instant rewards without inflating income
                  </p>
                </div>
              </div>

              <button
                type="button"
                id="cashback-reward-toggle"
                role="switch"
                aria-checked={isCashbackEnabled}
                onClick={() => setIsCashbackEnabled((v) => !v)}
                className={cn(
                  'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
                  isCashbackEnabled ? 'bg-[var(--color-accent-primary)]' : 'bg-[var(--color-border-strong)]'
                )}
              >
                <span
                  className={cn(
                    'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
                    isCashbackEnabled ? 'translate-x-5' : 'translate-x-0'
                  )}
                />
              </button>
            </div>

            {isCashbackEnabled && (
              <div className="pt-3 border-t border-[var(--color-divider)] space-y-3">
                <div className="space-y-1.5">
                  <label htmlFor="cashback-amount-input" className="text-[11px] font-semibold text-[var(--color-text-muted)]">
                    Cashback Amount (₹) *
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0.01"
                    id="cashback-amount-input"
                    value={cashbackAmount}
                    onChange={(e) => setCashbackAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] text-base sm:text-sm font-semibold af-tabular-num text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                  />
                </div>

                <StudioAccountSelector
                  id="cashback-destination-select"
                  label="Cashback Received Into *"
                  options={liquidDestinationOptions}
                  value={cashbackDestinationKey}
                  onChange={setCashbackDestinationKey}
                  onPickerOpenChange={setNestedPickerOpen}
                />

                <input
                  type="text"
                  id="cashback-notes-input"
                  value={cashbackNotes}
                  onChange={(e) => setCashbackNotes(e.target.value)}
                  placeholder="Optional reward note (e.g. 5% card cashback)"
                  maxLength={100}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] text-base sm:text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                />
              </div>
            )}
          </div>

          {/* 9. Read-Only Financial Impact Preview */}
          {impactPreview && <StudioImpactSummary preview={impactPreview} />}

          {/* 10. Actions */}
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
              id="save-expense-btn"
              disabled={
                isSubmitting ||
                parsedAmount <= 0 ||
                (isSplit && !isSplitValid) ||
                (isCashbackEnabled && (parsedCashback <= 0 || parsedCashback > parsedAmount || !selectedCashbackDestination))
              }
              className="min-h-[44px] px-5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed"
              style={{
                backgroundColor: 'var(--color-negative)',
                color: 'var(--color-text-inverse)',
              }}
            >
              <Minus className="w-4 h-4" />
              <span>
                {isSubmitting ? 'Saving Expense...' : isSplit ? 'Save Split Expense' : 'Save Expense'}
              </span>
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};
