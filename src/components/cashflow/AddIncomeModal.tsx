import React, { useState, useEffect, useMemo, useRef } from 'react';
import { setUnsavedFormState } from '../../utils/appSafety';
import {
  Plus,
  Calendar,
  Building2,
  Wallet,
  Banknote,
  Tags,
  Store,
  FileText,
  AlertCircle,
  ChevronDown,
  Sparkles,
  ArrowDownLeft,
  Target,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import {
  CreateIncomeTransactionInput,
  TransactionCategory,
  TransactionSubcategory,
  GoalContributionDetails,
} from '../../types';
import { formatRupee } from '../../utils/formatters';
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
  balanceImpactMode?: 'TRACKING_ONLY' | 'LINKED_ACCOUNTING';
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
    addIncomeTransaction,
    financialGoals,
    settings,
  } = useFinancialData();

  // Active financial goals for allocation (Task 13)
  const activeGoals = useMemo(
    () => (financialGoals || []).filter((g) => g.status === 'ACTIVE'),
    [financialGoals]
  );

  // Active income categories only (Task 1 & Task 4 requirements)
  const activeIncomeCategories = useMemo(
    () =>
      (incomeCategories || [])
        .filter((c) => c.status === 'active' || c.status === 'ACTIVE')
        .sort((a, b) => (a.order ?? 999) - (b.order ?? 999)),
    [incomeCategories]
  );

  // Active eligible destination accounts only (Banks, Cash, Wallets — NO Credit Cards)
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

  // Form State
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [date, setDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [destinationKey, setDestinationKey] = useState<string>(''); // format: "type:id"
  const [description, setDescription] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  // Financial Goal Allocation State (Task 13)
  const [isGoalAllocationEnabled, setIsGoalAllocationEnabled] = useState<boolean>(false);
  const [selectedGoalId, setSelectedGoalId] = useState<string>('');
  const [goalContributionAmount, setGoalContributionAmount] = useState<string>('');
  const [goalContributionNotes, setGoalContributionNotes] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const isSubmittingRef = useRef<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Derive selected category object
  const selectedCategory = useMemo<TransactionCategory | null>(() => {
    return activeIncomeCategories.find((c) => c.id === selectedCategoryId) || null;
  }, [activeIncomeCategories, selectedCategoryId]);

  // Derive active subcategories for the selected category
  const activeSubcategories = useMemo<TransactionSubcategory[]>(() => {
    if (!selectedCategory) return [];
    return (selectedCategory.subcategories || [])
      .filter((s) => s.status === 'active' || s.status === 'ACTIVE')
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  }, [selectedCategory]);

  // Report unsaved form state so SW update prompt won't reload over user input
  useEffect(() => {
    const isDirty =
      isOpen &&
      (amount.trim().length > 0 ||
        description.trim().length > 0 ||
        notes.trim().length > 0 ||
        goalContributionAmount.trim().length > 0 ||
        goalContributionNotes.trim().length > 0);
    setUnsavedFormState('add-income-modal', isDirty);
    return () => {
      setUnsavedFormState('add-income-modal', false);
    };
  }, [isOpen, amount, description, notes, goalContributionAmount, goalContributionNotes]);

  // Reset or pre-fill form when modal opens
  useEffect(() => {
    if (isOpen) {
      setAmount(initialValues?.amount ? String(initialValues.amount) : '');
      setDate(initialValues?.date || new Date().toISOString().split('T')[0]);
      setDescription(initialValues?.description || '');
      setNotes(initialValues?.notes || '');
      setErrorMessage(null);
      setIsSubmitting(false);

      // Financial Goal Allocation initial setup (Task 13)
      if (initialValues?.goalContributionDetails) {
        setIsGoalAllocationEnabled(true);
        setSelectedGoalId(initialValues.goalContributionDetails.goalId);
        setGoalContributionAmount(String(initialValues.goalContributionDetails.contributionAmount));
        setGoalContributionNotes(initialValues.goalContributionDetails.notes || '');
      } else {
        setIsGoalAllocationEnabled(false);
        setSelectedGoalId(activeGoals.length > 0 ? activeGoals[0].id : '');
        setGoalContributionAmount('');
        setGoalContributionNotes('');
      }

      // Prepopulate category if specified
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

      // Prepopulate destination if specified
      if (initialValues?.paymentSourceType && initialValues?.paymentSourceId) {
        setDestinationKey(`${initialValues.paymentSourceType}:${initialValues.paymentSourceId}`);
      } else if (activeBanks.length > 0) {
        setDestinationKey(`bank:${activeBanks[0].id}`);
      } else if (activeCashVaults.length > 0) {
        setDestinationKey(`cash:${activeCashVaults[0].id}`);
      } else if (activeWallets.length > 0) {
        setDestinationKey(`wallet:${activeWallets[0].id}`);
      } else {
        setDestinationKey('');
      }
    }
  }, [isOpen, initialValues, activeIncomeCategories, activeBanks, activeCashVaults, activeWallets]);

  // Handle category change: update subcategory options and auto-select first subcategory
  const handleCategoryChange = (catId: string) => {
    setSelectedCategoryId(catId);
    const cat = activeIncomeCategories.find((c) => c.id === catId);
    if (cat) {
      const subs = (cat.subcategories || []).filter(
        (s) => s.status === 'active' || s.status === 'ACTIVE'
      );
      setSelectedSubcategoryId(subs[0]?.id || '');
    } else {
      setSelectedSubcategoryId('');
    }
  };

  // Parse destination account
  const selectedDestinationAccount = useMemo(() => {
    if (!destinationKey) return null;
    const [type, id] = destinationKey.split(':') as ['bank' | 'cash' | 'wallet', string];
    if (type === 'bank') {
      const b = activeBanks.find((item) => item.id === id);
      return b
        ? {
            type,
            id,
            name: b.displayName || b.name,
            details: b.last4 ? `•••• ${b.last4}` : b.bankName || '',
            currentBalance: Number(b.balance || 0),
          }
        : null;
    }
    if (type === 'cash') {
      const c = activeCashVaults.find((item) => item.id === id);
      return c
        ? {
            type,
            id,
            name: c.displayName || c.name,
            details: c.location || 'Physical Cash',
            currentBalance: Number(c.balance || 0),
          }
        : null;
    }
    if (type === 'wallet') {
      const w = activeWallets.find((item) => item.id === id);
      return w
        ? {
            type,
            id,
            name: w.displayName || w.name,
            details: w.provider?.toUpperCase() || 'Wallet',
            currentBalance: Number(w.balance || 0),
          }
        : null;
    }
    return null;
  }, [destinationKey, activeBanks, activeCashVaults, activeWallets]);

  // Quick Amount presets for Income
  const handlePresetAmount = (preset: number) => {
    const current = Number(amount) || 0;
    setAmount(String(current + preset));
  };

  // Toggle goal allocation section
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

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || isSubmitting) return;
    setErrorMessage(null);

    const numericAmount = parseFloat(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      setErrorMessage('Please enter an income amount greater than ₹0');
      return;
    }

    if (!selectedCategoryId) {
      setErrorMessage('Please select an income category');
      return;
    }

    if (!selectedSubcategoryId) {
      setErrorMessage('Please select a subcategory');
      return;
    }

    if (!date) {
      setErrorMessage('Please select a transaction date');
      return;
    }

    if (!destinationKey || !selectedDestinationAccount) {
      setErrorMessage('Please select a valid account to receive income');
      return;
    }

    const [sourceType, sourceId] = destinationKey.split(':') as ['bank' | 'cash' | 'wallet', string];

    // Validate Financial Goal Allocation (Task 13)
    let goalContributionDetails: GoalContributionDetails | undefined = undefined;
    if (isGoalAllocationEnabled) {
      if (!selectedGoalId) {
        setErrorMessage('Please select a financial goal to allocate funds toward');
        return;
      }
      const goalObj = activeGoals.find((g) => g.id === selectedGoalId);
      if (!goalObj) {
        setErrorMessage('Selected financial goal is invalid or no longer active');
        return;
      }
      const parsedContrib = parseFloat(goalContributionAmount);
      if (isNaN(parsedContrib) || parsedContrib <= 0) {
        setErrorMessage('Goal contribution amount must be greater than ₹0');
        return;
      }
      if (parsedContrib > numericAmount) {
        setErrorMessage(
          `Goal contribution (${formatRupee(parsedContrib)}) cannot exceed total income (${formatRupee(numericAmount)})`
        );
        return;
      }
      goalContributionDetails = {
        goalId: goalObj.id,
        goalName: goalObj.name,
        contributionAmount: parsedContrib,
        notes: goalContributionNotes.trim() || undefined,
      };
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      const input: CreateIncomeTransactionInput = {
        categoryId: selectedCategoryId,
        subcategoryId: selectedSubcategoryId,
        amount: numericAmount,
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
        balanceImpactMode:
          initialValues?.balanceImpactMode ??
          settings?.defaultCashflowRecordingMode ??
          'TRACKING_ONLY',
      };

      await addIncomeTransaction(input);

      onSuccess?.(
        `Recorded ${formatRupee(numericAmount)} income into ${selectedDestinationAccount.name}${
          goalContributionDetails
            ? ` (${formatRupee(goalContributionDetails.contributionAmount)} allocated to ${goalContributionDetails.goalName})`
            : ''
        }`
      );
      onClose();
    } catch (err: any) {
      console.error('Failed to save income transaction:', err);
      setErrorMessage(err.message || 'Failed to save income transaction. Please try again.');
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const parsedAmount = parseFloat(amount) || 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Income"
      subtitle="Record an inflow transaction received into your accounts"
      maxWidth="max-w-lg"
      id="cashflow-add-income-modal"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        {/* Error Alert */}
        {errorMessage && (
          <div className="p-3 rounded-2xl bg-rose-950/80 border border-rose-800/80 text-rose-200 text-xs flex items-center gap-2 animate-in fade-in duration-150">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="flex-1 font-medium">{errorMessage}</span>
          </div>
        )}

        {/* 1. Category & Subcategory Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Income Category */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 font-heading">
              <Tags className="w-3.5 h-3.5 text-emerald-400" />
              <span>Category *</span>
            </label>
            <div className="relative">
              <select
                id="income-category-select"
                value={selectedCategoryId}
                onChange={(e) => handleCategoryChange(e.target.value)}
                required
                className="w-full py-2.5 px-3 pr-8 rounded-xl bg-slate-900/90 border border-slate-700/90 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/50 text-white text-xs sm:text-sm font-medium appearance-none cursor-pointer transition-all"
              >
                {activeIncomeCategories.length === 0 ? (
                  <option value="" disabled>No active income categories</option>
                ) : (
                  activeIncomeCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))
                )}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Subcategory */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 font-heading">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span>Subcategory *</span>
            </label>
            <div className="relative">
              <select
                id="income-subcategory-select"
                value={selectedSubcategoryId}
                onChange={(e) => setSelectedSubcategoryId(e.target.value)}
                required
                disabled={activeSubcategories.length === 0}
                className={cn(
                  'w-full py-2.5 px-3 pr-8 rounded-xl bg-slate-900/90 border border-slate-700/90 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/50 text-white text-xs sm:text-sm font-medium appearance-none cursor-pointer transition-all',
                  activeSubcategories.length === 0 && 'opacity-60 cursor-not-allowed'
                )}
              >
                {activeSubcategories.length === 0 ? (
                  <option value="" disabled>Select category first</option>
                ) : (
                  activeSubcategories.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))
                )}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* 2. Amount Input & Preset Chips */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-300 flex items-center justify-between font-heading">
            <span className="flex items-center gap-1.5">
              <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-400" />
              <span>Amount (₹) *</span>
            </span>
            {parsedAmount > 0 && (
              <span className="text-[11px] font-mono text-emerald-400 font-semibold">
                +{formatRupee(parsedAmount)}
              </span>
            )}
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-base font-bold select-none">
              ₹
            </span>
            <input
              type="number"
              step="any"
              min="0.01"
              id="income-amount-input"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              required
              className="w-full py-2.5 pl-8 pr-3 rounded-xl bg-slate-900/90 border border-slate-700/90 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/50 text-white text-lg font-black font-mono placeholder:text-slate-600 transition-all"
            />
          </div>

          {/* Quick preset chips */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {[500, 1000, 2000, 5000, 10000].map((preset) => (
              <button
                type="button"
                key={preset}
                onClick={() => handlePresetAmount(preset)}
                className="py-1 px-2.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-750 text-slate-300 hover:text-white text-[11px] font-mono font-medium transition-all cursor-pointer"
              >
                +₹{formatRupee(preset, { includeSymbol: false })}
              </button>
            ))}
            {parsedAmount > 0 && (
              <button
                type="button"
                onClick={() => setAmount('')}
                className="py-1 px-2 rounded-lg bg-emerald-950/40 hover:bg-emerald-900/60 border border-emerald-800/40 text-emerald-300 text-[11px] font-mono transition-all cursor-pointer ml-auto"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* 3. Transaction Date */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 font-heading">
            <Calendar className="w-3.5 h-3.5 text-cyan-400" />
            <span>Transaction Date *</span>
          </label>
          <input
            type="date"
            id="income-date-input"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
            className="w-full py-2.5 px-3 rounded-xl bg-slate-900/90 border border-slate-700/90 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/50 text-white text-xs sm:text-sm font-mono cursor-pointer transition-all"
          />
        </div>

        {/* 4. Received Into (Account Selector - Banks, Cash, Wallets) */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-300 flex items-center justify-between font-heading">
            <span className="flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Received Into (Account) *</span>
            </span>
            <span className="text-[10px] text-slate-400 font-mono">
              Live balances linked
            </span>
          </label>

          <div className="relative">
            <select
              id="income-destination-select"
              value={destinationKey}
              onChange={(e) => setDestinationKey(e.target.value)}
              required
              className="w-full py-2.5 px-3 pr-8 rounded-xl bg-slate-900/90 border border-slate-700/90 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/50 text-white text-xs sm:text-sm font-medium appearance-none cursor-pointer transition-all"
            >
              {/* Group: Bank Accounts */}
              {activeBanks.length > 0 && (
                <optgroup label="── Bank Accounts ──">
                  {activeBanks.map((b) => (
                    <option key={`bank:${b.id}`} value={`bank:${b.id}`}>
                      {b.displayName || b.name} {b.last4 ? `(•••• ${b.last4})` : ''} — Bal: {formatRupee(b.balance)}
                    </option>
                  ))}
                </optgroup>
              )}

              {/* Group: Cash Vaults */}
              {activeCashVaults.length > 0 && (
                <optgroup label="── Physical Cash ──">
                  {activeCashVaults.map((c) => (
                    <option key={`cash:${c.id}`} value={`cash:${c.id}`}>
                      {c.displayName || c.name} {c.location ? `(${c.location})` : ''} — Bal: {formatRupee(c.balance)}
                    </option>
                  ))}
                </optgroup>
              )}

              {/* Group: Digital Wallets */}
              {activeWallets.length > 0 && (
                <optgroup label="── Digital Wallets ──">
                  {activeWallets.map((w) => (
                    <option key={`wallet:${w.id}`} value={`wallet:${w.id}`}>
                      {w.displayName || w.name} — Bal: {formatRupee(w.balance)}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* 5. Description / Source (Optional) */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 font-heading">
            <Store className="w-3.5 h-3.5 text-slate-400" />
            <span>Description / Source (Optional)</span>
          </label>
          <input
            type="text"
            id="income-description-input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Monthly Salary, Freelance project, Client payout, Bonus..."
            maxLength={100}
            className="w-full py-2.5 px-3 rounded-xl bg-slate-900/90 border border-slate-700/90 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/50 text-white text-xs sm:text-sm font-medium placeholder:text-slate-600 transition-all"
          />
        </div>

        {/* 6. Notes (Optional) */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 font-heading">
            <FileText className="w-3.5 h-3.5 text-slate-400" />
            <span>Notes (Optional)</span>
          </label>
          <input
            type="text"
            id="income-notes-input"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. September payout, direct deposit..."
            maxLength={250}
            className="w-full py-2 px-3 rounded-xl bg-slate-900/90 border border-slate-700/90 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/50 text-white text-xs sm:text-sm font-medium placeholder:text-slate-600 transition-all"
          />
        </div>

        {/* 7. Allocate to Financial Goal (Task 13) */}
        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-emerald-500/20 flex items-center justify-center text-emerald-400">
                <Target className="w-3.5 h-3.5 stroke-[2.5]" />
              </div>
              <div>
                <div className="text-xs font-bold text-white font-heading">
                  Allocate to Goal
                </div>
                <div className="text-[10.5px] text-slate-400">
                  Optional goal progress attribution (Default: None)
                </div>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                id="allocate-to-goal-toggle"
                checked={isGoalAllocationEnabled}
                onChange={(e) => toggleGoalAllocation(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
            </label>
          </div>

          {isGoalAllocationEnabled && (
            <div className="space-y-3 pt-2.5 border-t border-slate-800/80 animate-in fade-in duration-150">
              {activeGoals.length === 0 ? (
                <div className="text-xs text-amber-400 p-2.5 rounded-xl bg-amber-950/30 border border-amber-900/50">
                  No active financial goals found. Please add or activate a goal first.
                </div>
              ) : (
                <>
                  {/* Goal Selector */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300 font-heading">
                      Select Goal *
                    </label>
                    <div className="relative">
                      <select
                        id="goal-selector"
                        value={selectedGoalId}
                        onChange={(e) => setSelectedGoalId(e.target.value)}
                        className="w-full py-2 px-3 pr-8 rounded-xl bg-slate-950 border border-slate-700/90 focus:border-emerald-500 text-white text-xs font-medium appearance-none cursor-pointer"
                      >
                        {activeGoals.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name} (Target: {formatRupee(g.targetAmount)})
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  {/* Contribution Amount & Unallocated Remainder */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-300 font-heading">
                        Contribution Amount *
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-mono text-xs">
                          ₹
                        </span>
                        <input
                          type="number"
                          id="goal-contribution-amount-input"
                          step="any"
                          min="0.01"
                          max={amount || undefined}
                          value={goalContributionAmount}
                          onChange={(e) => setGoalContributionAmount(e.target.value)}
                          placeholder="0.00"
                          className="w-full py-2 pl-7 pr-3 rounded-xl bg-slate-950 border border-slate-700/90 focus:border-emerald-500 text-white text-xs font-mono font-bold"
                        />
                      </div>
                      {parsedAmount > 0 && (
                        <div className="flex gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => setGoalContributionAmount(String(parsedAmount))}
                            className="text-[10px] px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-800/60 text-emerald-300 font-mono"
                          >
                            100% (All)
                          </button>
                          {parsedAmount >= 2 && (
                            <button
                              type="button"
                              onClick={() => setGoalContributionAmount(String(Math.round(parsedAmount / 2)))}
                              className="text-[10px] px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 font-mono"
                            >
                              50% (Half)
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Remainder Math Display */}
                    <div className="space-y-1 flex flex-col justify-end">
                      <div className="p-2.5 rounded-xl bg-slate-950/90 border border-slate-800/80 text-[11px] font-mono space-y-1">
                        <div className="flex justify-between text-slate-400">
                          <span>Total Inflow:</span>
                          <span className="text-white font-semibold">{formatRupee(parsedAmount)}</span>
                        </div>
                        <div className="flex justify-between text-emerald-400">
                          <span>Goal Allocation:</span>
                          <span className="font-bold">
                            {formatRupee(parseFloat(goalContributionAmount) || 0)}
                          </span>
                        </div>
                        <div className="flex justify-between text-slate-300 pt-1 border-t border-slate-800 font-bold">
                          <span>Unallocated:</span>
                          <span
                            className={cn(
                              (parseFloat(goalContributionAmount) || 0) > parsedAmount
                                ? 'text-rose-400'
                                : 'text-slate-300'
                            )}
                          >
                            {formatRupee(Math.max(0, parsedAmount - (parseFloat(goalContributionAmount) || 0)))}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Goal Allocation Notes */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-400 font-heading">
                      Allocation Notes (Optional)
                    </label>
                    <input
                      type="text"
                      id="goal-contribution-notes-input"
                      value={goalContributionNotes}
                      onChange={(e) => setGoalContributionNotes(e.target.value)}
                      placeholder="e.g. Monthly salary savings portion, bonus deposit..."
                      maxLength={150}
                      className="w-full py-1.5 px-3 rounded-xl bg-slate-950 border border-slate-700/80 text-white text-xs placeholder:text-slate-600"
                    />
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* 7. Live Accounting Effect Preview */}
        {selectedDestinationAccount && parsedAmount > 0 && (
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#071f1a] via-[#091722] to-[#080d1a] border border-emerald-800/40 text-xs space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-emerald-400 font-heading">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Accounting Effect</span>
              </span>
              <span className="font-mono text-emerald-400">Atomic</span>
            </div>

            <div className="space-y-1 text-slate-300 font-mono text-[11px]">
              <div className="flex justify-between items-center">
                <span className="text-slate-400">{selectedDestinationAccount.name} Balance:</span>
                <span className="text-emerald-400 font-bold">
                  {formatRupee(selectedDestinationAccount.currentBalance)} → {formatRupee(selectedDestinationAccount.currentBalance + parsedAmount)} (+{formatRupee(parsedAmount)})
                </span>
              </div>
              <div className="flex justify-between items-center pt-1 border-t border-slate-800">
                <span className="text-slate-400">Net Worth Effect:</span>
                <span className="text-emerald-400 font-bold">+{formatRupee(parsedAmount)}</span>
              </div>
            </div>
          </div>
        )}

        {/* 8. Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs sm:text-sm font-bold transition-all cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            id="save-income-btn"
            disabled={isSubmitting || parsedAmount <= 0}
            className="py-2.5 px-5 rounded-xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs sm:text-sm font-bold shadow-lg shadow-emerald-900/30 flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed font-heading"
          >
            {isSubmitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Saving Income...</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Save Income</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};
