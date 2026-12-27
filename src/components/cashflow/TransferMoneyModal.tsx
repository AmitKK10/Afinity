import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  ArrowUpDown,
  Building2,
  Wallet,
  Banknote,
  Calendar,
  FileText,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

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
  balanceImpactMode?: 'TRACKING_ONLY' | 'LINKED_ACCOUNTING';
}

interface TransferMoneyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (message: string) => void;
  initialValues?: InitialTransferValues | null;
}

interface AccountOption {
  key: string; // "type:id"
  type: 'bank' | 'cash' | 'wallet';
  id: string;
  name: string;
  balance: number;
  sublabel: string;
  overdraftLimit?: number;
  allowNegativeBalance?: boolean;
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

  // Active accounts only (Credit Cards are strictly excluded per financial rules)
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

  // Consolidated account list for selectors
  const accountOptions = useMemo<AccountOption[]>(() => {
    const list: AccountOption[] = [];

    activeBanks.forEach((b) => {
      list.push({
        key: `bank:${b.id}`,
        type: 'bank',
        id: b.id,
        name: b.name,
        balance: Number(b.balance || 0),
        sublabel: b.accountType ? b.accountType.toUpperCase() : 'BANK ACCOUNT',
        overdraftLimit: Number(b.overdraftLimit || 0),
        allowNegativeBalance: Boolean(b.allowNegativeBalance),
      });
    });

    activeCashVaults.forEach((c) => {
      list.push({
        key: `cash:${c.id}`,
        type: 'cash',
        id: c.id,
        name: c.displayName || c.name,
        balance: Number(c.balance || 0),
        sublabel: 'PHYSICAL CASH VAULT',
      });
    });

    activeWallets.forEach((w) => {
      list.push({
        key: `wallet:${w.id}`,
        type: 'wallet',
        id: w.id,
        name: w.displayName || w.name,
        balance: Number(w.balance || 0),
        sublabel: w.provider ? w.provider.toUpperCase() : 'DIGITAL WALLET',
      });
    });

    return list;
  }, [activeBanks, activeCashVaults, activeWallets]);

  // Form State
  const [sourceKey, setSourceKey] = useState<string>('');
  const [destKey, setDestKey] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [date, setDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const isSubmittingRef = useRef<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Initialize source and destination accounts when modal opens
  useEffect(() => {
    if (isOpen) {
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
      setDate(initialValues?.date || new Date().toISOString().split('T')[0]);
      setNotes(initialValues?.notes || '');
      setErrorMessage(null);
      setIsSubmitting(false);
    }
  }, [isOpen, initialValues, accountOptions]);

  // Resolved source & destination objects
  const sourceAccount = useMemo(
    () => accountOptions.find((a) => a.key === sourceKey) || null,
    [accountOptions, sourceKey]
  );

  const destAccount = useMemo(
    () => accountOptions.find((a) => a.key === destKey) || null,
    [accountOptions, destKey]
  );

  const numAmount = parseFloat(amount) || 0;

  // Available balance at source
  const availableSourceBalance = useMemo(() => {
    if (!sourceAccount) return 0;
    if (sourceAccount.type === 'bank') {
      const od = sourceAccount.overdraftLimit || 0;
      return sourceAccount.allowNegativeBalance ? sourceAccount.balance + od : sourceAccount.balance;
    }
    return Math.max(0, sourceAccount.balance);
  }, [sourceAccount]);

  // Validation
  const validation = useMemo(() => {
    if (!sourceKey || !sourceAccount) {
      return { valid: false, error: 'Please select a source account.' };
    }
    if (!destKey || !destAccount) {
      return { valid: false, error: 'Please select a destination account.' };
    }
    if (sourceKey === destKey) {
      return { valid: false, error: 'Source and destination accounts cannot be identical.' };
    }
    if (!numAmount || isNaN(numAmount) || numAmount <= 0) {
      return { valid: false, error: 'Please enter a valid transfer amount greater than ₹0.' };
    }
    if (numAmount > availableSourceBalance) {
      return {
        valid: false,
        error: `Insufficient funds in ${sourceAccount.name}. Available: ₹${availableSourceBalance.toLocaleString('en-IN')}`,
      };
    }
    return { valid: true, error: null };
  }, [sourceKey, sourceAccount, destKey, destAccount, numAmount, availableSourceBalance]);

  // Swap Source and Destination
  const handleSwapAccounts = () => {
    if (sourceKey && destKey) {
      const prevSource = sourceKey;
      setSourceKey(destKey);
      setDestKey(prevSource);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || isSubmitting) return;
    setErrorMessage(null);

    if (!validation.valid || !sourceAccount || !destAccount) {
      setErrorMessage(validation.error || 'Please correct the form fields.');
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      await executeCashflowTransfer({
        fromEntityType: sourceAccount.type,
        fromEntityId: sourceAccount.id,
        toEntityType: destAccount.type,
        toEntityId: destAccount.id,
        amount: numAmount,
        date,
        notes: notes.trim() || undefined,
        recurringCommitmentId: initialValues?.recurringCommitmentId,
        financialCalendarEventId: initialValues?.financialCalendarEventId,
        scheduledEventId: initialValues?.scheduledEventId,
        occurrenceDate: initialValues?.occurrenceDate,
        balanceImpactMode:
          initialValues?.balanceImpactMode ??
          settings?.defaultCashflowRecordingMode ??
          'TRACKING_ONLY',
      });

      onSuccess?.(`✓ Transferred ${formatRupee(numAmount)} from ${sourceAccount.name} to ${destAccount.name}`);
      onClose();
    } catch (err: any) {
      console.error('Transfer failed:', err);
      setErrorMessage(err.message || 'Failed to execute transfer. Please try again.');
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const renderAccountIcon = (type: string) => {
    switch (type) {
      case 'bank':
        return <Building2 className="w-4 h-4 text-blue-400" />;
      case 'cash':
        return <Banknote className="w-4 h-4 text-emerald-400" />;
      case 'wallet':
        return <Wallet className="w-4 h-4 text-amber-400" />;
      default:
        return <Building2 className="w-4 h-4 text-slate-400" />;
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Transfer Money"
      subtitle="Move money between your own Bank Accounts, Cash Vault, and Digital Wallets atomically"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Error Alert */}
        {errorMessage && (
          <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-300 flex items-start gap-2 animate-in fade-in">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span className="font-medium">{errorMessage}</span>
          </div>
        )}

        {/* 1. Account Movement: Source -> Destination with Swap */}
        <div className="space-y-3 p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800/80">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider font-heading flex items-center gap-1.5">
              <ArrowLeftRight className="w-3.5 h-3.5 text-cyan-400" />
              <span>Money Movement</span>
            </span>
            <button
              type="button"
              onClick={handleSwapAccounts}
              disabled={!sourceKey || !destKey}
              className="text-[11px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-semibold px-2 py-0.5 rounded-lg bg-cyan-950/50 border border-cyan-800/40 hover:bg-cyan-900/60 transition-colors cursor-pointer disabled:opacity-40"
              title="Swap From and To accounts"
            >
              <ArrowUpDown className="w-3 h-3" />
              <span>Swap</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            {/* From Account */}
            <div className="space-y-1">
              <label className="block text-[11px] text-slate-400 font-semibold font-heading">
                From (Source Account) <span className="text-rose-400">*</span>
              </label>
              <select
                id="transfer-source-select"
                value={sourceKey}
                onChange={(e) => setSourceKey(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700/80 text-white font-medium text-xs focus:outline-none focus:border-cyan-500"
                required
              >
                <option value="" disabled>Select source account...</option>
                {accountOptions.map((acc) => (
                  <option key={`src-${acc.key}`} value={acc.key} disabled={acc.key === destKey}>
                    [{acc.sublabel}] {acc.name} — {formatRupee(acc.balance)}
                  </option>
                ))}
              </select>
              {sourceAccount && (
                <div className="flex items-center justify-between text-[10.5px] text-slate-400 px-1 pt-0.5 font-mono">
                  <span>Available:</span>
                  <span className="text-cyan-300 font-bold">{formatRupee(availableSourceBalance)}</span>
                </div>
              )}
            </div>

            {/* To Account */}
            <div className="space-y-1">
              <label className="block text-[11px] text-slate-400 font-semibold font-heading">
                To (Destination Account) <span className="text-rose-400">*</span>
              </label>
              <select
                id="transfer-dest-select"
                value={destKey}
                onChange={(e) => setDestKey(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700/80 text-white font-medium text-xs focus:outline-none focus:border-cyan-500"
                required
              >
                <option value="" disabled>Select destination account...</option>
                {accountOptions.map((acc) => (
                  <option key={`dst-${acc.key}`} value={acc.key} disabled={acc.key === sourceKey}>
                    [{acc.sublabel}] {acc.name} — {formatRupee(acc.balance)}
                  </option>
                ))}
              </select>
              {destAccount && (
                <div className="flex items-center justify-between text-[10.5px] text-slate-400 px-1 pt-0.5 font-mono">
                  <span>Current:</span>
                  <span className="text-emerald-300 font-bold">{formatRupee(destAccount.balance)}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 2. Amount & Quick Chips */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="block text-slate-300 font-semibold font-heading">
              Transfer Amount <span className="text-rose-400">*</span>
            </label>
            {sourceAccount && availableSourceBalance > 0 && (
              <button
                type="button"
                onClick={() => setAmount(String(availableSourceBalance))}
                className="text-[10.5px] font-bold text-cyan-400 hover:text-cyan-300 cursor-pointer font-mono hover:underline"
              >
                Use Full Available ({formatRupee(availableSourceBalance)})
              </button>
            )}
          </div>

          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold font-mono text-base">
              ₹
            </span>
            <input
              id="transfer-amount-input"
              type="number"
              step="any"
              min="0.01"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full pl-9 pr-3.5 py-3 rounded-xl bg-slate-900 border border-slate-700/80 text-white font-mono text-base font-bold focus:outline-none focus:border-cyan-500"
              required
            />
          </div>

          {/* Quick preset amount chips */}
          <div className="flex items-center gap-1.5 flex-wrap pt-1">
            {[500, 1000, 2000, 5000].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmount(String(preset))}
                className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-slate-300 font-mono text-[11px] cursor-pointer transition-colors"
              >
                +₹{preset.toLocaleString('en-IN')}
              </button>
            ))}
          </div>
        </div>

        {/* 3. Date & Notes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="block text-slate-300 font-semibold font-heading flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-cyan-400" />
              <span>Transfer Date</span> <span className="text-rose-400">*</span>
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white font-mono text-xs focus:outline-none focus:border-cyan-500"
              required
            />
          </div>

          <div className="space-y-1">
            <label className="block text-slate-300 font-semibold font-heading flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-cyan-400" />
              <span>Reference / Notes (Optional)</span>
            </label>
            <input
              type="text"
              placeholder="e.g. ATM withdrawal / Wallet topup"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 text-xs focus:outline-none focus:border-cyan-500"
            />
          </div>
        </div>

        {/* 4. Live Accounting Preview */}
        {numAmount > 0 && sourceAccount && destAccount && sourceKey !== destKey && (
          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-slate-950 to-slate-900 border border-slate-800 space-y-2.5 animate-in fade-in">
            <div className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5 font-heading">
              <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />
              <span>Live Accounting Preview</span>
            </div>

            {/* Source deduction */}
            <div className="flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-1.5 text-slate-400 truncate max-w-[200px]">
                {renderAccountIcon(sourceAccount.type)}
                <span className="truncate">{sourceAccount.name}:</span>
              </div>
              <div className="flex items-center gap-1.5 font-mono">
                <span className="text-slate-400">{formatRupee(sourceAccount.balance)}</span>
                <ArrowRight className="w-3 h-3 text-slate-600" />
                <span className="text-rose-300 font-bold">
                  {formatRupee(sourceAccount.balance - numAmount)} (−{formatRupee(numAmount)})
                </span>
              </div>
            </div>

            {/* Destination addition */}
            <div className="flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-1.5 text-slate-400 truncate max-w-[200px]">
                {renderAccountIcon(destAccount.type)}
                <span className="truncate">{destAccount.name}:</span>
              </div>
              <div className="flex items-center gap-1.5 font-mono">
                <span className="text-slate-400">{formatRupee(destAccount.balance)}</span>
                <ArrowRight className="w-3 h-3 text-slate-600" />
                <span className="text-emerald-300 font-bold">
                  {formatRupee(destAccount.balance + numAmount)} (+{formatRupee(numAmount)})
                </span>
              </div>
            </div>

            {/* Net Worth Effect */}
            <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10.5px]">
              <span className="text-slate-400 font-medium">Net Worth Change:</span>
              <span className="text-cyan-300 font-bold font-mono">
                ₹0 (Internal money movement — Net worth unchanged)
              </span>
            </div>
          </div>
        )}

        {/* 5. Action Buttons */}
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer font-heading"
          >
            Cancel
          </button>
          <button
            type="submit"
            id="confirm-transfer-btn"
            disabled={isSubmitting || !validation.valid}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold text-xs shadow-lg shadow-cyan-950/40 cursor-pointer font-heading disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
          >
            <ArrowLeftRight className={`w-4 h-4 ${isSubmitting ? 'animate-spin' : ''}`} />
            <span>
              {isSubmitting
                ? 'Transferring...'
                : `Transfer Money ${numAmount > 0 ? `(${formatRupee(numAmount)})` : ''}`}
            </span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
