import React, { useState, useEffect, useMemo, useRef } from 'react';
import { setUnsavedFormState } from '../../utils/appSafety';
import {
  Minus,
  Calendar,
  Building2,
  Wallet,
  CreditCard as CreditCardIcon,
  Banknote,
  Tags,
  Store,
  FileText,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Sparkles,
  Users,
  Plus,
  Trash2,
  Divide,
  User,
  Gift,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import {
  CashflowPaymentSourceType,
  CreateExpenseTransactionInput,
  TransactionCategory,
  TransactionSubcategory,
} from '../../types';
import { formatRupee } from '../../utils/formatters';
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
  balanceImpactMode?: 'TRACKING_ONLY' | 'LINKED_ACCOUNTING';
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
    addExpenseTransaction,
    settings,
  } = useFinancialData();

  // Active expense categories only (Task 1 & Task 3 requirements)
  const activeExpenseCategories = useMemo(
    () =>
      (expenseCategories || [])
        .filter((c) => c.status === 'active' || c.status === 'ACTIVE')
        .sort((a, b) => (a.order ?? 999) - (b.order ?? 999)),
    [expenseCategories]
  );

  // Active payment source accounts only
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

  // Unique list of existing people/contacts from Khatabook for auto-suggestions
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
  const [date, setDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [paymentSourceKey, setPaymentSourceKey] = useState<string>(''); // format: "type:id"
  const [merchant, setMerchant] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  // Smart Split V2 State: Multiple participants support
  const [isSplit, setIsSplit] = useState<boolean>(false);
  const [myShare, setMyShare] = useState<string>('');
  const [participants, setParticipants] = useState<FormParticipant[]>([
    { id: 'p-1', personName: '', share: '' },
  ]);

  // Cashback / Reward State (Task 8)
  const [isCashbackEnabled, setIsCashbackEnabled] = useState<boolean>(false);
  const [cashbackAmount, setCashbackAmount] = useState<string>('');
  const [cashbackDestinationKey, setCashbackDestinationKey] = useState<string>('');
  const [cashbackNotes, setCashbackNotes] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const isSubmittingRef = useRef<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const dirty = Boolean(isOpen && (amount.trim() !== '' || merchant.trim() !== '' || notes.trim() !== ''));
    setUnsavedFormState('add-expense-modal', dirty);
    return () => setUnsavedFormState('add-expense-modal', false);
  }, [isOpen, amount, merchant, notes]);

  // Derive selected category object
  const selectedCategory = useMemo<TransactionCategory | null>(() => {
    return activeExpenseCategories.find((c) => c.id === selectedCategoryId) || null;
  }, [activeExpenseCategories, selectedCategoryId]);

  // Derive active subcategories for the selected category
  const activeSubcategories = useMemo<TransactionSubcategory[]>(() => {
    if (!selectedCategory) return [];
    return (selectedCategory.subcategories || [])
      .filter((s) => s.status === 'active' || s.status === 'ACTIVE')
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  }, [selectedCategory]);

  // Reset or pre-fill form when modal opens
  useEffect(() => {
    if (isOpen) {
      const initialAmountStr =
        initialValues?.totalAmount !== undefined
          ? String(initialValues.totalAmount)
          : initialValues?.amount !== undefined
          ? String(initialValues.amount)
          : '';
      setAmount(initialAmountStr);
      setDate(initialValues?.date || new Date().toISOString().split('T')[0]);
      setMerchant(initialValues?.merchant || '');
      setNotes(initialValues?.notes || '');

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

      // Fresh transaction starts with cashback disabled (Task 18 Cashback safety)
      setIsCashbackEnabled(false);
      setCashbackAmount('');
      setCashbackNotes('');
      setErrorMessage(null);
      setIsSubmitting(false);

      // Default cashback destination to first liquid asset account (Bank > Wallet > Cash)
      if (activeBanks.length > 0) {
        setCashbackDestinationKey(`bank:${activeBanks[0].id}`);
      } else if (activeWallets.length > 0) {
        setCashbackDestinationKey(`wallet:${activeWallets[0].id}`);
      } else if (activeCashVaults.length > 0) {
        setCashbackDestinationKey(`cash:${activeCashVaults[0].id}`);
      } else {
        setCashbackDestinationKey('');
      }

      // Prepopulate category if specified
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

      // Prepopulate payment source if specified
      if (initialValues?.paymentSourceType && initialValues?.paymentSourceId) {
        setPaymentSourceKey(`${initialValues.paymentSourceType}:${initialValues.paymentSourceId}`);
      } else if (activeBanks.length > 0) {
        setPaymentSourceKey(`bank:${activeBanks[0].id}`);
      } else if (activeCashVaults.length > 0) {
        setPaymentSourceKey(`cash:${activeCashVaults[0].id}`);
      } else if (activeWallets.length > 0) {
        setPaymentSourceKey(`wallet:${activeWallets[0].id}`);
      } else if (activeCards.length > 0) {
        setPaymentSourceKey(`credit_card:${activeCards[0].id}`);
      } else {
        setPaymentSourceKey('');
      }
    }
  }, [isOpen, initialValues, activeExpenseCategories, activeBanks, activeCashVaults, activeWallets, activeCards]);

  // Handle category change: update subcategory options and auto-select first subcategory
  const handleCategoryChange = (catId: string) => {
    setSelectedCategoryId(catId);
    const cat = activeExpenseCategories.find((c) => c.id === catId);
    if (cat) {
      const subs = (cat.subcategories || []).filter(
        (s) => s.status === 'active' || s.status === 'ACTIVE'
      );
      setSelectedSubcategoryId(subs[0]?.id || '');
    } else {
      setSelectedSubcategoryId('');
    }
  };

  // Parse payment source
  const selectedPaymentSource = useMemo(() => {
    if (!paymentSourceKey) return null;
    const [type, id] = paymentSourceKey.split(':') as [CashflowPaymentSourceType, string];
    if (type === 'bank') {
      const b = activeBanks.find((item) => item.id === id);
      return b ? { type, id, name: b.displayName || b.name, details: b.last4 ? `•••• ${b.last4}` : b.bankName || '', currentBalance: b.balance, isCredit: false } : null;
    }
    if (type === 'cash') {
      const c = activeCashVaults.find((item) => item.id === id);
      return c ? { type, id, name: c.displayName || c.name, details: c.location || 'Physical Cash', currentBalance: c.balance, isCredit: false } : null;
    }
    if (type === 'wallet') {
      const w = activeWallets.find((item) => item.id === id);
      return w ? { type, id, name: w.displayName || w.name, details: w.provider?.toUpperCase() || 'Wallet', currentBalance: w.balance, isCredit: false } : null;
    }
    if (type === 'credit_card') {
      const card = activeCards.find((item) => item.id === id);
      const out = Number(card?.outstanding !== undefined ? card.outstanding : card?.outstandingBalance || 0);
      return card ? { type, id, name: card.cardNickname || card.cardName, details: card.lastFourDigits ? `•••• ${card.lastFourDigits}` : card.issuer || 'Credit Card', currentOutstanding: out, creditLimit: card.creditLimit, isCredit: true } : null;
    }
    return null;
  }, [paymentSourceKey, activeBanks, activeCashVaults, activeWallets, activeCards]);

  const parsedAmount = parseFloat(amount) || 0;
  const parsedMyShare = parseFloat(myShare) || 0;
  const parsedCashback = isCashbackEnabled ? (parseFloat(cashbackAmount) || 0) : 0;

  // Selected cashback destination
  const selectedCashbackDestination = useMemo(() => {
    if (!cashbackDestinationKey) return null;
    const [type, id] = cashbackDestinationKey.split(':') as ['bank' | 'cash' | 'wallet', string];
    if (type === 'bank') {
      const b = activeBanks.find((item) => item.id === id);
      return b ? { type, id, name: b.displayName || b.name, details: b.last4 ? `•••• ${b.last4}` : b.bankName || '', currentBalance: b.balance } : null;
    }
    if (type === 'cash') {
      const c = activeCashVaults.find((item) => item.id === id);
      return c ? { type, id, name: c.displayName || c.name, details: c.location || 'Physical Cash', currentBalance: c.balance } : null;
    }
    if (type === 'wallet') {
      const w = activeWallets.find((item) => item.id === id);
      return w ? { type, id, name: w.displayName || w.name, details: w.provider?.toUpperCase() || 'Digital Wallet', currentBalance: w.balance } : null;
    }
    return null;
  }, [cashbackDestinationKey, activeBanks, activeCashVaults, activeWallets]);

  const parsedParticipants = useMemo(() => {
    return participants.map((p) => ({
      ...p,
      numericShare: parseFloat(p.share) || 0,
      trimmedName: p.personName.trim(),
    }));
  }, [participants]);

  const totalOtherShares = useMemo(() => {
    return Math.round(parsedParticipants.reduce((sum, p) => sum + p.numericShare, 0) * 100) / 100;
  }, [parsedParticipants]);

  const totalAllocated = useMemo(() => {
    return Math.round((parsedMyShare + totalOtherShares) * 100) / 100;
  }, [parsedMyShare, totalOtherShares]);

  const remainingBalance = useMemo(() => {
    return Math.round((parsedAmount - totalAllocated) * 100) / 100;
  }, [parsedAmount, totalAllocated]);

  const isSplitBalanced = useMemo(() => {
    if (!isSplit) return true;
    return Math.abs(remainingBalance) <= 0.01 && parsedAmount > 0;
  }, [isSplit, remainingBalance, parsedAmount]);

  // Validation: duplicate participant names check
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

  const hasSelfAsParticipant = useMemo(() => {
    return parsedParticipants.some((p) => {
      const lower = p.trimmedName.toLowerCase();
      return lower === 'me' || lower === 'you' || lower === 'self';
    });
  }, [parsedParticipants]);

  const hasEmptyParticipantName = useMemo(() => {
    return parsedParticipants.some((p) => !p.trimmedName);
  }, [parsedParticipants]);

  const hasInvalidParticipantShare = useMemo(() => {
    return parsedParticipants.some((p) => p.numericShare <= 0);
  }, [parsedParticipants]);

  // Overall Smart Split Validation
  const isSplitValid = useMemo(() => {
    if (!isSplit) return true;
    if (parsedAmount <= 0) return false;
    if (parsedMyShare < 0) return false;
    if (parsedParticipants.length === 0) return false;
    if (hasEmptyParticipantName) return false;
    if (duplicateParticipantNames.length > 0) return false;
    if (hasSelfAsParticipant) return false;
    if (hasInvalidParticipantShare) return false;
    return isSplitBalanced;
  }, [
    isSplit,
    parsedAmount,
    parsedMyShare,
    parsedParticipants.length,
    hasEmptyParticipantName,
    duplicateParticipantNames.length,
    hasSelfAsParticipant,
    hasInvalidParticipantShare,
    isSplitBalanced,
  ]);

  // Quick Amount presets
  const handlePresetAmount = (preset: number) => {
    const current = Number(amount) || 0;
    const newTotal = current + preset;
    setAmount(String(newTotal));
    if (isSplit && participants.length > 0) {
      const totalPeople = 1 + participants.length;
      const eachShare = Math.floor((newTotal / totalPeople) * 100) / 100;
      const remainder = Math.round((newTotal - (eachShare * totalPeople)) * 100) / 100;
      setMyShare(String(Math.round((eachShare + remainder) * 100) / 100));
      setParticipants((prev) =>
        prev.map((p) => ({ ...p, share: String(eachShare) }))
      );
    }
  };

  // Toggle Smart Split
  const handleToggleSplit = (checked: boolean) => {
    setIsSplit(checked);
    if (checked && parsedAmount > 0) {
      const totalPeople = 1 + (participants.length > 0 ? participants.length : 1);
      const eachShare = Math.floor((parsedAmount / totalPeople) * 100) / 100;
      const remainder = Math.round((parsedAmount - (eachShare * totalPeople)) * 100) / 100;
      setMyShare(String(Math.round((eachShare + remainder) * 100) / 100));
      setParticipants((prev) => {
        const list = prev.length > 0 ? prev : [{ id: 'p-1', personName: '', share: '' }];
        return list.map((p) => ({ ...p, share: String(eachShare) }));
      });
    }
  };

  // Equal Split calculation (Mode B)
  const handleSplitEqually = () => {
    if (parsedAmount > 0) {
      const totalPeople = 1 + participants.length;
      const eachShare = Math.floor((parsedAmount / totalPeople) * 100) / 100;
      const remainder = Math.round((parsedAmount - (eachShare * totalPeople)) * 100) / 100;
      setMyShare(String(Math.round((eachShare + remainder) * 100) / 100));
      setParticipants((prev) =>
        prev.map((p) => ({ ...p, share: String(eachShare) }))
      );
    }
  };

  // Add a participant row
  const handleAddParticipant = () => {
    const newId = `p-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    // If there is a positive remaining amount, auto-suggest it as the share
    const suggestedShare = remainingBalance > 0 ? String(remainingBalance) : '';
    setParticipants((prev) => [...prev, { id: newId, personName: '', share: suggestedShare }]);
  };

  // Remove a participant row
  const handleRemoveParticipant = (id: string) => {
    if (participants.length <= 1) return; // Must have at least 1 participant
    setParticipants((prev) => prev.filter((p) => p.id !== id));
  };

  // Update participant name
  const handleParticipantNameChange = (id: string, name: string) => {
    setParticipants((prev) =>
      prev.map((p) => (p.id === id ? { ...p, personName: name } : p))
    );
  };

  // Update participant share
  const handleParticipantShareChange = (id: string, shareVal: string) => {
    setParticipants((prev) =>
      prev.map((p) => (p.id === id ? { ...p, share: shareVal } : p))
    );

    // If only 1 participant, automatically update myShare to balance if applicable
    if (participants.length === 1 && parsedAmount > 0) {
      const num = parseFloat(shareVal);
      if (!isNaN(num)) {
        const rem = Math.max(0, Math.round((parsedAmount - num) * 100) / 100);
        setMyShare(String(rem));
      }
    }
  };

  // Update My Share
  const handleMyShareChange = (val: string) => {
    setMyShare(val);
    // If only 1 participant, automatically balance their share
    if (participants.length === 1 && parsedAmount > 0) {
      const num = parseFloat(val);
      if (!isNaN(num)) {
        const rem = Math.max(0, Math.round((parsedAmount - num) * 100) / 100);
        setParticipants((prev) =>
          prev.map((p, idx) => (idx === 0 ? { ...p, share: String(rem) } : p))
        );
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
      setErrorMessage('Please enter an expense amount greater than ₹0');
      return;
    }

    if (!selectedCategoryId) {
      setErrorMessage('Please select an expense category');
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

    if (!paymentSourceKey || !selectedPaymentSource) {
      setErrorMessage('Please select a valid payment account');
      return;
    }

    if (isSplit) {
      if (parsedAmount <= 0) {
        setErrorMessage('Total bill amount must be greater than ₹0');
        return;
      }
      if (parsedMyShare < 0) {
        setErrorMessage('My share cannot be negative');
        return;
      }
      if (participants.length === 0) {
        setErrorMessage('At least one external participant is required for Smart Split');
        return;
      }
      if (hasEmptyParticipantName) {
        setErrorMessage('Please enter a name for every participant');
        return;
      }
      if (duplicateParticipantNames.length > 0) {
        setErrorMessage(`Duplicate participant "${duplicateParticipantNames[0]}" found in split`);
        return;
      }
      if (hasSelfAsParticipant) {
        setErrorMessage('External participant cannot be "Me" or "You"');
        return;
      }
      if (hasInvalidParticipantShare) {
        setErrorMessage('Every participant share must be greater than ₹0');
        return;
      }
      if (!isSplitBalanced) {
        setErrorMessage(`Split amount must equal total bill (Allocated: ₹${totalAllocated}, Bill: ₹${numericAmount})`);
        return;
      }
    }

    if (isCashbackEnabled) {
      if (parsedCashback <= 0) {
        setErrorMessage('Please enter a cashback amount greater than ₹0');
        return;
      }
      if (parsedCashback > numericAmount) {
        setErrorMessage(`Cashback amount cannot exceed total purchase amount of ${formatRupee(numericAmount)}`);
        return;
      }
      if (!cashbackDestinationKey || !selectedCashbackDestination) {
        setErrorMessage('Please select a valid receiving destination for cashback (Bank, Cash, or Digital Wallet)');
        return;
      }
    }

    const [sourceType, sourceId] = paymentSourceKey.split(':') as [CashflowPaymentSourceType, string];

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      const cleanParticipants = parsedParticipants.map((p) => ({
        personName: p.trimmedName,
        share: p.numericShare,
      }));

      const [destType, destId] = cashbackDestinationKey.split(':') as ['bank' | 'cash' | 'wallet', string];

      const input: CreateExpenseTransactionInput = {
        categoryId: selectedCategoryId,
        subcategoryId: selectedSubcategoryId,
        amount: isSplit ? parsedMyShare : numericAmount,
        date,
        paymentSourceType: sourceType,
        paymentSourceId: sourceId,
        merchant: merchant.trim() || undefined,
        notes: notes.trim() || undefined,
        isSplit,
        splitDetails: isSplit
          ? {
              totalAmount: numericAmount,
              myShare: parsedMyShare,
              theirShare: cleanParticipants.length === 1 ? cleanParticipants[0].share : totalOtherShares,
              personName: cleanParticipants.map((p) => p.personName).join(', '),
              participants: cleanParticipants,
            }
          : undefined,
        cashbackDetails: isCashbackEnabled && parsedCashback > 0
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
        balanceImpactMode:
          initialValues?.balanceImpactMode ??
          settings?.defaultCashflowRecordingMode ??
          'TRACKING_ONLY',
      };

      await addExpenseTransaction(input);

      if (isSplit) {
        const partsSummary = cleanParticipants
          .map((p) => `${p.personName} ₹${formatRupee(p.share, { includeSymbol: false })}`)
          .join(', ');
        onSuccess?.(
          `Recorded ${formatRupee(numericAmount)} expense (Split: You ₹${formatRupee(parsedMyShare, { includeSymbol: false })} • ${partsSummary})`
        );
      } else {
        onSuccess?.(`Recorded ${formatRupee(numericAmount)} expense in ${selectedCategory?.name || 'Cashflow'}`);
      }
      onClose();
    } catch (err: any) {
      console.error('Failed to save expense transaction:', err);
      setErrorMessage(err.message || 'Failed to save expense transaction. Please try again.');
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Expense"
      subtitle="Record an outflow transaction linked to your accounts"
      maxWidth="max-w-lg"
      id="cashflow-add-expense-modal"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        {/* Error Alert */}
        {errorMessage && (
          <div className="p-3 rounded-2xl bg-rose-950/80 border border-rose-800/80 text-rose-200 text-xs flex items-center gap-2 animate-in fade-in duration-150">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="flex-1 font-medium">{errorMessage}</span>
          </div>
        )}

        {/* 1. Category & Subcategory Selectors (Side-by-Side) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Category */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 font-heading">
              <Tags className="w-3.5 h-3.5 text-rose-400" />
              <span>Category *</span>
            </label>
            <div className="relative">
              <select
                id="expense-category-select"
                value={selectedCategoryId}
                onChange={(e) => handleCategoryChange(e.target.value)}
                required
                className="w-full py-2.5 px-3 pr-8 rounded-xl bg-slate-900/90 border border-slate-700/90 focus:border-rose-500 focus:ring-1 focus:ring-rose-500/50 text-white text-xs sm:text-sm font-medium appearance-none cursor-pointer transition-all"
              >
                {activeExpenseCategories.length === 0 ? (
                  <option value="" disabled>No active categories</option>
                ) : (
                  activeExpenseCategories.map((cat) => (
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
                id="expense-subcategory-select"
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
              <Minus className="w-3.5 h-3.5 text-rose-400" />
              <span>Total Bill Amount (₹) *</span>
            </span>
            {parsedAmount > 0 && (
              <span className="text-[11px] font-mono text-rose-400 font-semibold">
                −{formatRupee(parsedAmount)}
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
              id="expense-amount-input"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                const val = parseFloat(e.target.value) || 0;
                if (isSplit && val > 0 && participants.length > 0) {
                  const totalPeople = 1 + participants.length;
                  const eachShare = Math.floor((val / totalPeople) * 100) / 100;
                  const rem = Math.round((val - (eachShare * totalPeople)) * 100) / 100;
                  setMyShare(String(Math.round((eachShare + rem) * 100) / 100));
                  setParticipants((prev) =>
                    prev.map((p) => ({ ...p, share: String(eachShare) }))
                  );
                }
              }}
              placeholder="0.00"
              required
              className="w-full py-2.5 pl-8 pr-3 rounded-xl bg-slate-900/90 border border-slate-700/90 focus:border-rose-500 focus:ring-1 focus:ring-rose-500/50 text-white text-lg font-black font-mono placeholder:text-slate-600 transition-all"
            />
          </div>

          {/* Quick preset chips */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {[100, 200, 500, 1000, 2000].map((preset) => (
              <button
                type="button"
                key={preset}
                onClick={() => handlePresetAmount(preset)}
                className="py-1 px-2.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-750 text-slate-300 hover:text-white text-[11px] font-mono font-medium transition-all cursor-pointer"
              >
                +₹{preset}
              </button>
            ))}
            {parsedAmount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setAmount('');
                  setMyShare('');
                  setParticipants((prev) => prev.map((p) => ({ ...p, share: '' })));
                }}
                className="py-1 px-2 rounded-lg bg-rose-950/40 hover:bg-rose-900/60 border border-rose-800/40 text-rose-300 text-[11px] font-mono transition-all cursor-pointer ml-auto"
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
            id="expense-date-input"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
            className="w-full py-2.5 px-3 rounded-xl bg-slate-900/90 border border-slate-700/90 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/50 text-white text-xs sm:text-sm font-mono cursor-pointer transition-all"
          />
        </div>

        {/* 4. Payment Source (Paid From) */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-300 flex items-center justify-between font-heading">
            <span className="flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-cyan-400" />
              <span>Paid From (Account) *</span>
            </span>
            <span className="text-[10px] text-slate-400 font-mono">
              Live balances linked
            </span>
          </label>

          <div className="relative">
            <select
              id="expense-payment-source-select"
              value={paymentSourceKey}
              onChange={(e) => setPaymentSourceKey(e.target.value)}
              required
              className="w-full py-2.5 px-3 pr-8 rounded-xl bg-slate-900/90 border border-slate-700/90 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/50 text-white text-xs sm:text-sm font-medium appearance-none cursor-pointer transition-all"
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

              {/* Group: Credit Cards */}
              {activeCards.length > 0 && (
                <optgroup label="── Credit Cards ──">
                  {activeCards.map((card) => {
                    const out = Number(card.outstanding !== undefined ? card.outstanding : card.outstandingBalance || 0);
                    return (
                      <option key={`credit_card:${card.id}`} value={`credit_card:${card.id}`}>
                        {card.cardNickname || card.cardName} {card.lastFourDigits ? `(•••• ${card.lastFourDigits})` : ''} — Due: {formatRupee(out)}
                      </option>
                    );
                  })}
                </optgroup>
              )}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* 5. Merchant / Description (Optional) */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 font-heading">
            <Store className="w-3.5 h-3.5 text-slate-400" />
            <span>Merchant / Description (Optional)</span>
          </label>
          <input
            type="text"
            id="expense-merchant-input"
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
            placeholder="e.g. Starbucks, Swiggy, DMart, Restaurant, Team Lunch..."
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
            id="expense-notes-input"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Lunch with friends, project celebration..."
            maxLength={250}
            className="w-full py-2 px-3 rounded-xl bg-slate-900/90 border border-slate-700/90 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/50 text-white text-xs sm:text-sm font-medium placeholder:text-slate-600 transition-all"
          />
        </div>

        {/* 7. Smart Split V2 Section (Multiple People / Custom Shares) */}
        <div className="p-3.5 rounded-2xl bg-[#080f1e]/90 border border-slate-800 shadow-inner space-y-3">
          {/* Header with Toggle Switch */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <Users className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div>
                <label
                  htmlFor="split-expense-toggle"
                  className="text-xs font-bold text-white font-heading cursor-pointer flex items-center gap-1.5"
                >
                  <span>Split this expense?</span>
                  <span className="text-[9.5px] px-1.5 py-0.2 rounded bg-amber-950/70 border border-amber-800/60 text-amber-300 font-mono">
                    Smart Split V2
                  </span>
                </label>
                <p className="text-[10.5px] text-slate-400">
                  Split between You and multiple people • Auto-creates Dues &amp; Receivables
                </p>
              </div>
            </div>

            {/* Accessible Toggle Switch */}
            <button
              type="button"
              id="split-expense-toggle"
              role="switch"
              aria-checked={isSplit}
              onClick={() => handleToggleSplit(!isSplit)}
              className={cn(
                "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-slate-900",
                isSplit ? "bg-amber-500" : "bg-slate-700"
              )}
            >
              <span
                className={cn(
                  "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out",
                  isSplit ? "translate-x-5" : "translate-x-0"
                )}
              />
            </button>
          </div>

          {/* Smart Split V2 Form Controls (when ON) */}
          {isSplit && (
            <div className="pt-2.5 border-t border-slate-800/80 space-y-3 animate-in fade-in slide-in-from-top-2 duration-150">
              {/* Quick Split / Equal Split Action */}
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  id="split-equally-btn"
                  onClick={handleSplitEqually}
                  disabled={parsedAmount <= 0}
                  className="py-1 px-3 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-mono font-medium flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Divide className="w-3 h-3 stroke-[2.5]" />
                  <span>Split Equally</span>
                </button>

                <div className="text-[11px] font-mono text-slate-400">
                  <span>{1 + participants.length} participants</span>
                </div>
              </div>

              {/* Participants List */}
              <div className="space-y-2.5">
                {/* 1. "Me" Row (Always first) */}
                <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6 h-6 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 shrink-0">
                      <User className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white font-heading">
                        Me (You)
                      </div>
                      <div className="text-[10px] text-rose-400 font-mono">
                        Personal Expense
                      </div>
                    </div>
                  </div>

                  <div className="relative w-32 shrink-0">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-xs font-bold">
                      ₹
                    </span>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      id="split-my-share-input"
                      value={myShare}
                      onChange={(e) => handleMyShareChange(e.target.value)}
                      placeholder="0.00"
                      required={isSplit}
                      className="w-full py-1.5 pl-6 pr-2.5 rounded-lg bg-slate-950 border border-slate-700 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 text-white font-mono text-xs font-bold text-right"
                    />
                  </div>
                </div>

                {/* 2. External Participants Rows */}
                {participants.map((p, index) => {
                  const trimmedName = p.personName.trim();
                  const isDup = duplicateParticipantNames.includes(trimmedName.toLowerCase());
                  const isSelf = ['me', 'you', 'self'].includes(trimmedName.toLowerCase());

                  return (
                    <div
                      key={p.id}
                      className={cn(
                        "p-2.5 rounded-xl bg-slate-900/70 border transition-all space-y-2",
                        isDup || isSelf
                          ? "border-rose-500/50 bg-rose-950/20"
                          : "border-slate-800 hover:border-slate-755"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        {/* Person Selection / Input */}
                        <div className="relative flex-1 min-w-0">
                          <input
                            type="text"
                            id={`split-person-input-${index}`}
                            value={p.personName}
                            onChange={(e) => handleParticipantNameChange(p.id, e.target.value)}
                            placeholder={`Person ${index + 1} (e.g. Soumik, Rahul...)`}
                            list="khatabook-people-datalist"
                            maxLength={60}
                            required={isSplit}
                            className="w-full py-1.5 px-2.5 rounded-lg bg-slate-950 border border-slate-750 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 text-white text-xs font-medium placeholder:text-slate-500 transition-all"
                          />
                        </div>

                        {/* Share input */}
                        <div className="relative w-28 shrink-0">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-xs font-bold">
                            ₹
                          </span>
                          <input
                            type="number"
                            step="any"
                            min="0.01"
                            id={`split-person-share-${index}`}
                            value={p.share}
                            onChange={(e) => handleParticipantShareChange(p.id, e.target.value)}
                            placeholder="0.00"
                            required={isSplit}
                            className="w-full py-1.5 pl-6 pr-2 rounded-lg bg-slate-950 border border-slate-700 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 text-emerald-400 font-mono text-xs font-bold text-right"
                          />
                        </div>

                        {/* Remove participant button (enabled if more than 1 participant) */}
                        {participants.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveParticipant(p.id)}
                            title="Remove participant"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 transition-colors shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* In-row validation warnings */}
                      {isDup && (
                        <p className="text-[10px] text-rose-400 font-medium flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" />
                          <span>Duplicate participant: &ldquo;{trimmedName}&rdquo; is already added</span>
                        </p>
                      )}
                      {isSelf && (
                        <p className="text-[10px] text-rose-400 font-medium flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" />
                          <span>External participant cannot be &ldquo;{trimmedName}&rdquo;</span>
                        </p>
                      )}

                      {/* Quick contacts chips for this row if name is empty */}
                      {!trimmedName && existingPeople.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                          <span className="text-[9.5px] text-slate-400">Suggest:</span>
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
                                type="button"
                                key={person}
                                onClick={() => handleParticipantNameChange(p.id, person)}
                                className="py-0.2 px-1.5 rounded bg-slate-800 hover:bg-slate-750 border border-slate-700 text-slate-300 hover:text-white text-[10px] font-medium transition-all cursor-pointer"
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

              {/* Datalist for Contact Suggestions */}
              <datalist id="khatabook-people-datalist">
                {existingPeople.map((person) => (
                  <option key={person} value={person} />
                ))}
              </datalist>

              {/* + Add Person Button */}
              <button
                type="button"
                id="split-add-person-btn"
                onClick={handleAddParticipant}
                className="w-full py-2 px-3 rounded-xl border border-dashed border-slate-700 hover:border-amber-500/70 hover:bg-amber-500/5 text-slate-300 hover:text-amber-300 text-xs font-heading font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Add Person</span>
              </button>

              {/* Live Totals & Validation Card */}
              <div
                id="split-live-summary-card"
                className={cn(
                  "p-3 rounded-xl border space-y-2 transition-all font-mono text-xs",
                  isSplitValid
                    ? "bg-emerald-950/40 border-emerald-800/40 text-emerald-300"
                    : "bg-slate-900 border-slate-800 text-slate-300"
                )}
              >
                <div className="grid grid-cols-3 gap-2 text-center border-b border-slate-800/80 pb-2">
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase tracking-wider font-heading">
                      Bill
                    </div>
                    <div className="font-bold text-white text-xs sm:text-sm">
                      ₹{formatRupee(parsedAmount, { includeSymbol: false })}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase tracking-wider font-heading">
                      Allocated
                    </div>
                    <div
                      className={cn(
                        "font-bold text-xs sm:text-sm",
                        isSplitBalanced ? "text-emerald-400" : "text-amber-400"
                      )}
                    >
                      ₹{formatRupee(totalAllocated, { includeSymbol: false })}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase tracking-wider font-heading">
                      {remainingBalance < 0 ? 'Excess' : 'Remaining'}
                    </div>
                    <div
                      className={cn(
                        "font-bold text-xs sm:text-sm",
                        isSplitBalanced
                          ? "text-emerald-400"
                          : remainingBalance < 0
                          ? "text-rose-400"
                          : "text-amber-400"
                      )}
                    >
                      {remainingBalance < 0
                        ? `+₹${formatRupee(Math.abs(remainingBalance), { includeSymbol: false })}`
                        : `₹${formatRupee(remainingBalance, { includeSymbol: false })}`}
                    </div>
                  </div>
                </div>

                {/* Validation Message */}
                <div className="flex items-center justify-between pt-0.5 text-xs">
                  {isSplitValid ? (
                    <div className="flex items-center gap-1.5 text-emerald-400">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span className="font-sans font-medium text-[11px]">
                        Split amount balances total bill ✓
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-rose-400">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span className="font-sans font-medium text-[11px]">
                        {parsedAmount <= 0
                          ? 'Enter total bill amount first'
                          : hasEmptyParticipantName
                          ? 'Enter name for every participant'
                          : duplicateParticipantNames.length > 0
                          ? `Duplicate participant "${duplicateParticipantNames[0]}"`
                          : hasSelfAsParticipant
                          ? 'Participant cannot be "Me" or "You"'
                          : hasInvalidParticipantShare
                          ? 'Participant share must be greater than ₹0'
                          : remainingBalance > 0
                          ? `Under-allocated: ₹${formatRupee(remainingBalance, { includeSymbol: false })} remaining`
                          : remainingBalance < 0
                          ? `Over-allocated: exceeds bill by ₹${formatRupee(Math.abs(remainingBalance), { includeSymbol: false })}`
                          : 'Split amount must equal total bill'}
                      </span>
                    </div>
                  )}

                  {isSplitValid && (
                    <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-emerald-900/60 text-emerald-200 font-bold uppercase shrink-0">
                      Balanced
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 7. Cashback / Reward Section (Task 8) */}
        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
                <Gift className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-white font-heading">
                  Cashback / Reward
                </h4>
                <p className="text-[11px] text-slate-400">
                  Record cashback or rewards received for this purchase
                </p>
              </div>
            </div>

            {/* Accessible Toggle Switch */}
            <button
              type="button"
              id="cashback-reward-toggle"
              role="switch"
              aria-checked={isCashbackEnabled}
              onClick={() => setIsCashbackEnabled(!isCashbackEnabled)}
              className={cn(
                "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 focus:ring-offset-slate-900",
                isCashbackEnabled ? "bg-purple-500" : "bg-slate-700"
              )}
            >
              <span
                className={cn(
                  "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out",
                  isCashbackEnabled ? "translate-x-5" : "translate-x-0"
                )}
              />
            </button>
          </div>

          {/* Cashback Form Fields (when ON) */}
          {isCashbackEnabled && (
            <div className="pt-2.5 border-t border-slate-800/80 space-y-3 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Cashback Amount */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 flex items-center justify-between font-heading">
                    <span className="flex items-center gap-1.5">
                      <Gift className="w-3.5 h-3.5 text-purple-400" />
                      <span>Cashback Amount (₹) *</span>
                    </span>
                    {parsedCashback > 0 && (
                      <span className="text-[11px] font-mono text-purple-400 font-semibold">
                        +{formatRupee(parsedCashback)}
                      </span>
                    )}
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-sm font-bold">
                      ₹
                    </span>
                    <input
                      type="number"
                      step="any"
                      min="0.01"
                      max={parsedAmount > 0 ? parsedAmount : undefined}
                      id="cashback-amount-input"
                      value={cashbackAmount}
                      onChange={(e) => setCashbackAmount(e.target.value)}
                      placeholder="0.00"
                      required={isCashbackEnabled}
                      className={cn(
                        "w-full py-2.5 pl-7 pr-3 rounded-xl bg-slate-900/90 border font-mono text-sm font-bold transition-all text-white",
                        isCashbackEnabled && parsedCashback > parsedAmount && parsedAmount > 0
                          ? "border-rose-500 focus:border-rose-500 focus:ring-1 focus:ring-rose-500"
                          : "border-slate-700/90 focus:border-purple-500 focus:ring-1 focus:ring-purple-500/50"
                      )}
                    />
                  </div>
                </div>

                {/* Received Into Destination (Real Bank, Cash, Digital Wallet - NO Credit Cards) */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 font-heading">
                    <Building2 className="w-3.5 h-3.5 text-blue-400" />
                    <span>Received Into *</span>
                  </label>
                  <div className="relative">
                    <select
                      id="cashback-destination-select"
                      value={cashbackDestinationKey}
                      onChange={(e) => setCashbackDestinationKey(e.target.value)}
                      required={isCashbackEnabled}
                      className="w-full py-2.5 px-3 pr-8 rounded-xl bg-slate-900/90 border border-slate-700/90 focus:border-purple-500 focus:ring-1 focus:ring-purple-500/50 text-white text-xs sm:text-sm font-medium appearance-none cursor-pointer transition-all"
                    >
                      {activeBanks.length > 0 && (
                        <optgroup label="Bank Accounts">
                          {activeBanks.map((b) => (
                            <option key={`bank:${b.id}`} value={`bank:${b.id}`}>
                              {b.displayName || b.name} (Bal: {formatRupee(b.balance)})
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {activeWallets.length > 0 && (
                        <optgroup label="Digital Wallets">
                          {activeWallets.map((w) => (
                            <option key={`wallet:${w.id}`} value={`wallet:${w.id}`}>
                              {w.displayName || w.name} (Bal: {formatRupee(w.balance)})
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {activeCashVaults.length > 0 && (
                        <optgroup label="Physical Cash">
                          {activeCashVaults.map((c) => (
                            <option key={`cash:${c.id}`} value={`cash:${c.id}`}>
                              {c.displayName || c.name} (Bal: {formatRupee(c.balance)})
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* Optional Cashback Notes */}
              <div className="space-y-1">
                <input
                  type="text"
                  id="cashback-notes-input"
                  value={cashbackNotes}
                  onChange={(e) => setCashbackNotes(e.target.value)}
                  placeholder="Optional reward notes (e.g. 5% card reward, Amazon Pay voucher)"
                  maxLength={100}
                  className="w-full py-1.5 px-2.5 rounded-lg bg-slate-950 border border-slate-800 focus:border-purple-500 focus:ring-1 focus:ring-purple-500 text-white text-xs font-medium placeholder:text-slate-500 transition-all"
                />
              </div>

              {/* Validation Warning */}
              {isCashbackEnabled && parsedCashback > parsedAmount && parsedAmount > 0 && (
                <div className="text-[11px] text-rose-400 flex items-center gap-1 font-mono">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>Cashback cannot exceed total purchase amount ({formatRupee(parsedAmount)})</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 8. Live Accounting Effect Preview */}
        {selectedPaymentSource && parsedAmount > 0 && (
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#0d1629] via-[#091122] to-[#080d1a] border border-cyan-800/40 text-xs space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-cyan-400 font-heading">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Accounting Effect {isSplit && '(Smart Split V2)'}</span>
              </span>
              <span className="font-mono text-emerald-400">Atomic</span>
            </div>

            <div className="space-y-1.5 text-slate-300 font-mono text-[11px]">
              {selectedPaymentSource.isCredit ? (
                <>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">{selectedPaymentSource.name} Outstanding:</span>
                    <span className="text-rose-400 font-bold">
                      {formatRupee(selectedPaymentSource.currentOutstanding || 0)} → {formatRupee((selectedPaymentSource.currentOutstanding || 0) + parsedAmount)} (+{formatRupee(parsedAmount)})
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Available Credit:</span>
                    <span className="text-amber-400">
                      −{formatRupee(parsedAmount)}
                    </span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">{selectedPaymentSource.name} Balance:</span>
                  <span className="text-rose-400 font-bold">
                    {formatRupee(selectedPaymentSource.currentBalance || 0)} → {formatRupee((selectedPaymentSource.currentBalance || 0) - parsedAmount)} (−{formatRupee(parsedAmount)})
                  </span>
                </div>
              )}

              {/* If Smart Split is ON: Detail Personal Expense vs Receivables */}
              {isSplit && (
                <>
                  <div className="flex justify-between items-center pt-1 border-t border-slate-800/80">
                    <span className="text-slate-400">Your Personal Expense:</span>
                    <span className="text-rose-400 font-bold">{formatRupee(parsedMyShare)}</span>
                  </div>

                  {parsedParticipants.map((p, idx) => (
                    <div key={p.id || idx} className="flex justify-between items-center">
                      <span className="text-slate-400 truncate max-w-[200px]">
                        {p.trimmedName || `Participant ${idx + 1}`} Receivable:
                      </span>
                      <span className="text-emerald-400 font-bold">
                        +{formatRupee(p.numericShare)}
                      </span>
                    </div>
                  ))}
                </>
              )}

              {/* If Cashback is Enabled */}
              {isCashbackEnabled && parsedCashback > 0 && selectedCashbackDestination && (
                <div className="flex justify-between items-center pt-1 border-t border-slate-800/80">
                  <span className="text-slate-400 flex items-center gap-1">
                    <Gift className="w-3 h-3 text-purple-400" />
                    <span>{selectedCashbackDestination.name}:</span>
                  </span>
                  <span className="text-purple-400 font-bold">
                    +{formatRupee(parsedCashback)}
                  </span>
                </div>
              )}

              {/* Net Worth Effect */}
              {(() => {
                const netWorthImpact = Math.round(
                  ((isCashbackEnabled ? parsedCashback : 0) - (isSplit ? parsedMyShare : parsedAmount)) * 100
                ) / 100;
                return (
                  <div className="flex justify-between items-center pt-1 border-t border-slate-800">
                    <span className="text-slate-400">Net Worth Effect:</span>
                    <span
                      className={cn(
                        "font-bold",
                        netWorthImpact < 0
                          ? "text-rose-400"
                          : netWorthImpact > 0
                          ? "text-emerald-400"
                          : "text-slate-300"
                      )}
                    >
                      {netWorthImpact < 0
                        ? `−${formatRupee(Math.abs(netWorthImpact))}`
                        : netWorthImpact > 0
                        ? `+${formatRupee(netWorthImpact)}`
                        : '₹0'}
                    </span>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* 9. Action Buttons */}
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
            id="save-expense-btn"
            disabled={
              isSubmitting ||
              parsedAmount <= 0 ||
              (isSplit && !isSplitValid) ||
              (isCashbackEnabled && (parsedCashback <= 0 || parsedCashback > parsedAmount || !selectedCashbackDestination))
            }
            className="py-2.5 px-5 rounded-xl bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white text-xs sm:text-sm font-bold shadow-lg shadow-rose-900/30 flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed font-heading"
          >
            {isSubmitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Saving Expense...</span>
              </>
            ) : (
              <>
                <Minus className="w-4 h-4 stroke-[2.5]" />
                <span>{isSplit ? 'Save Split Expense' : 'Save Expense'}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};


