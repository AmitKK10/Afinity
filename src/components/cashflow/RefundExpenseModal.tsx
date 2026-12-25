import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  RotateCcw,
  ArrowDownLeft,
  Building2,
  Wallet,
  Banknote,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Sparkles,
  ChevronDown,
  Users,
  Tag,
  Info,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import { CashflowTransaction, RecordExpenseRefundInput } from '../../types';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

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

  // Active accounts only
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

  // Form states
  const [refundAmount, setRefundAmount] = useState<string>('');
  const [destinationKey, setDestinationKey] = useState<string>(''); // format: "type:id"
  const [refundDate, setRefundDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState<string>('');
  const [myRefundShare, setMyRefundShare] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const isSubmittingRef = useRef<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Computed transaction limits
  const totalBill = useMemo(() => {
    if (!transaction) return 0;
    return Number(transaction.totalAmount || transaction.amount || 0);
  }, [transaction]);

  const alreadyRefunded = useMemo(() => {
    if (!transaction?.refundDetails) return 0;
    return Number(transaction.refundDetails.totalRefunded || 0);
  }, [transaction]);

  const remainingRefundable = useMemo(() => {
    return Math.max(0, Math.round((totalBill - alreadyRefunded) * 100) / 100);
  }, [totalBill, alreadyRefunded]);

  const isSplit = Boolean(transaction?.isSplit);
  const personalExpense = useMemo(() => {
    if (!transaction) return 0;
    return Number(transaction.splitDetails?.myShare || transaction.amount || 0);
  }, [transaction]);

  const myAlreadyRefunded = useMemo(() => {
    if (!transaction?.refundDetails) return 0;
    return Number(transaction.refundDetails.myTotalRefundShare || 0);
  }, [transaction]);

  const remainingMyShare = useMemo(() => {
    return Math.max(0, Math.round((personalExpense - myAlreadyRefunded) * 100) / 100);
  }, [personalExpense, myAlreadyRefunded]);

  // Reset form when modal opens with a new transaction
  useEffect(() => {
    if (isOpen && transaction) {
      const remaining = Math.max(0, Math.round(((Number(transaction.totalAmount || transaction.amount || 0)) - Number(transaction.refundDetails?.totalRefunded || 0)) * 100) / 100);
      setRefundAmount(remaining > 0 ? String(remaining) : '');
      setRefundDate(new Date().toISOString().split('T')[0]);
      setNotes('');
      setErrorMessage(null);

      // Smart Split: default personal refund share
      if (transaction.isSplit) {
        const myPersonal = Number(transaction.splitDetails?.myShare || transaction.amount || 0);
        const myPrev = Number(transaction.refundDetails?.myTotalRefundShare || 0);
        const remMy = Math.max(0, Math.round((myPersonal - myPrev) * 100) / 100);
        setMyRefundShare(String(Math.min(remaining, remMy)));
      } else {
        setMyRefundShare('');
      }

      // Default destination to first available real asset account (Bank > Wallet > Cash)
      if (activeBanks.length > 0) {
        setDestinationKey(`bank:${activeBanks[0].id}`);
      } else if (activeWallets.length > 0) {
        setDestinationKey(`wallet:${activeWallets[0].id}`);
      } else if (activeCashVaults.length > 0) {
        setDestinationKey(`cash:${activeCashVaults[0].id}`);
      } else {
        setDestinationKey('');
      }
    }
  }, [isOpen, transaction, activeBanks, activeWallets, activeCashVaults]);

  // Selected destination account
  const selectedDestination = useMemo(() => {
    if (!destinationKey) return null;
    const [type, id] = destinationKey.split(':') as ['bank' | 'cash' | 'wallet', string];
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
  }, [destinationKey, activeBanks, activeCashVaults, activeWallets]);

  const parsedAmount = parseFloat(refundAmount) || 0;
  const parsedMyShare = isSplit ? (parseFloat(myRefundShare) || 0) : parsedAmount;

  // Sync myRefundShare when refundAmount changes if split
  const handleRefundAmountChange = (val: string) => {
    setRefundAmount(val);
    if (isSplit) {
      const num = parseFloat(val) || 0;
      const suggested = Math.min(num, remainingMyShare);
      setMyRefundShare(String(Math.round(suggested * 100) / 100));
    }
  };

  // Quick preset handlers
  const handleSetPreset = (fraction: number) => {
    const val = Math.round((remainingRefundable * fraction) * 100) / 100;
    handleRefundAmountChange(String(val));
  };

  // Validation
  const isOverpayment = parsedAmount > remainingRefundable;
  const isInvalidAmount = parsedAmount <= 0 || isNaN(parsedAmount);
  const isMyShareInvalid = isSplit && (parsedMyShare < 0 || parsedMyShare > parsedAmount || parsedMyShare > remainingMyShare);

  const canSubmit =
    !isSubmitting &&
    !isInvalidAmount &&
    !isOverpayment &&
    !isMyShareInvalid &&
    Boolean(selectedDestination) &&
    Boolean(refundDate);

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || isSubmitting) return;
    setErrorMessage(null);

    if (!transaction) return;

    if (parsedAmount <= 0) {
      setErrorMessage('Please enter a refund amount greater than ₹0');
      return;
    }

    if (parsedAmount > remainingRefundable) {
      setErrorMessage(
        `Refund cannot exceed remaining refundable amount of ${formatRupee(remainingRefundable)}`
      );
      return;
    }

    if (isSplit && isMyShareInvalid) {
      if (parsedMyShare > parsedAmount) {
        setErrorMessage('Your refund share cannot exceed the total refund amount');
        return;
      }
      if (parsedMyShare > remainingMyShare) {
        setErrorMessage(`Your refund share cannot exceed your remaining personal expense share of ${formatRupee(remainingMyShare)}`);
        return;
      }
    }

    if (!destinationKey || !selectedDestination) {
      setErrorMessage('Please select a valid receiving destination account (Bank, Cash, or Digital Wallet)');
      return;
    }

    const [destType, destId] = destinationKey.split(':') as ['bank' | 'cash' | 'wallet', string];

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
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
        `Recorded ${formatRupee(parsedAmount)} refund into ${selectedDestination.name} for ${transaction.merchant || transaction.subcategoryName || 'Expense'}`
      );
      onClose();
    } catch (err: any) {
      console.error('Failed to record expense refund:', err);
      setErrorMessage(err.message || 'Failed to record refund. Please try again.');
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  if (!transaction) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Record Refund"
      subtitle="Receive a full or partial refund for a previous expense"
      maxWidth="max-w-lg"
      id="cashflow-refund-expense-modal"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        {/* Error Alert */}
        {errorMessage && (
          <div className="p-3 rounded-2xl bg-rose-950/80 border border-rose-800/80 text-rose-200 text-xs flex items-center gap-2 animate-in fade-in duration-150">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="flex-1 font-medium">{errorMessage}</span>
          </div>
        )}

        {/* 1. Original Expense Summary Card */}
        <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-cyan-950/80 border border-cyan-800/60 text-cyan-400 flex items-center justify-center shrink-0">
                <RotateCcw className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-bold text-white text-xs sm:text-sm truncate font-heading">
                  {transaction.merchant || transaction.description || transaction.subcategoryName || 'Expense'}
                </div>
                <div className="text-[11px] text-slate-400 flex items-center gap-1.5 font-mono">
                  <span>{transaction.paymentSourceName}</span>
                  <span>•</span>
                  <span>{transaction.date}</span>
                </div>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="text-xs sm:text-sm font-bold text-rose-400 font-mono">
                {formatRupee(totalBill)}
              </div>
              <div className="text-[10px] text-slate-400 uppercase font-mono tracking-wider">
                Original Bill
              </div>
            </div>
          </div>

          {/* Refund Progress & Limits */}
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 text-center font-mono">
            <div className="p-2 rounded-xl bg-slate-950/70 border border-slate-850">
              <div className="text-[10px] text-slate-400 uppercase tracking-wider font-heading">Original</div>
              <div className="text-xs font-bold text-slate-200 mt-0.5">{formatRupee(totalBill)}</div>
            </div>
            <div className="p-2 rounded-xl bg-slate-950/70 border border-slate-850">
              <div className="text-[10px] text-amber-400 uppercase tracking-wider font-heading">Already Refunded</div>
              <div className="text-xs font-bold text-amber-300 mt-0.5">{formatRupee(alreadyRefunded)}</div>
            </div>
            <div className="p-2 rounded-xl bg-slate-950/70 border border-slate-850">
              <div className="text-[10px] text-emerald-400 uppercase tracking-wider font-heading">Refundable</div>
              <div className="text-xs font-bold text-emerald-300 mt-0.5">{formatRupee(remainingRefundable)}</div>
            </div>
          </div>

          {/* If Smart Split: show participants notice */}
          {isSplit && transaction.splitDetails && (
            <div className="p-2 rounded-xl bg-amber-950/30 border border-amber-800/40 text-[11px] text-amber-300 space-y-1">
              <div className="flex items-center gap-1 font-semibold">
                <Users className="w-3.5 h-3.5" />
                <span>Smart Split Transaction</span>
              </div>
              <div className="text-slate-300 flex items-center justify-between font-mono text-[10.5px]">
                <span>Your personal share: {formatRupee(personalExpense)} ({myAlreadyRefunded > 0 ? `${formatRupee(remainingMyShare)} left` : 'Unrefunded'})</span>
                <span className="text-slate-400">{transaction.splitDetails.participants?.length || 1} others</span>
              </div>
            </div>
          )}
        </div>

        {/* 2. Refund Amount Input & Quick Chips */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-300 flex items-center justify-between font-heading">
            <span className="flex items-center gap-1.5">
              <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-400" />
              <span>Refund Amount (₹) *</span>
            </span>
            {parsedAmount > 0 && (
              <span className="text-[11px] font-mono text-emerald-400 font-semibold">
                +{formatRupee(parsedAmount)}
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
              max={remainingRefundable}
              id="refund-amount-input"
              value={refundAmount}
              onChange={(e) => handleRefundAmountChange(e.target.value)}
              placeholder="0.00"
              required
              className={cn(
                "w-full py-2.5 pl-7 pr-3 rounded-xl bg-slate-900/90 border text-white font-mono text-sm font-bold transition-all",
                isOverpayment
                  ? "border-rose-500 focus:border-rose-500 focus:ring-1 focus:ring-rose-500/50"
                  : "border-slate-700/90 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/50"
              )}
            />
          </div>

          {/* Quick presets */}
          <div className="flex items-center gap-2 pt-1 flex-wrap">
            <span className="text-[11px] text-slate-400 font-mono">Quick:</span>
            <button
              type="button"
              onClick={() => handleSetPreset(1)}
              disabled={remainingRefundable <= 0}
              className="py-1 px-2.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-mono font-medium transition-all cursor-pointer disabled:opacity-50"
            >
              Full Remaining ({formatRupee(remainingRefundable)})
            </button>
            {remainingRefundable > 10 && (
              <button
                type="button"
                onClick={() => handleSetPreset(0.5)}
                className="py-1 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-mono font-medium transition-all cursor-pointer"
              >
                50% ({formatRupee(Math.round((remainingRefundable * 0.5) * 100) / 100)})
              </button>
            )}
          </div>

          {/* Overpayment Warning */}
          {isOverpayment && (
            <div className="p-2.5 rounded-xl bg-rose-950/80 border border-rose-800 text-rose-300 text-xs flex items-center gap-2 font-mono animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>Settlement cannot exceed remaining refundable {formatRupee(remainingRefundable)}</span>
            </div>
          )}
        </div>

        {/* 3. If Smart Split: User's personal refund share allocation */}
        {isSplit && (
          <div className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-300 flex items-center gap-1.5 font-heading">
                <Users className="w-3.5 h-3.5 text-amber-400" />
                <span>Your Share of Refund (₹)</span>
              </span>
              <span className="text-[11px] text-slate-400 font-mono">
                Remaining my expense: {formatRupee(remainingMyShare)}
              </span>
            </div>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-xs font-bold">
                ₹
              </span>
              <input
                type="number"
                step="any"
                min="0"
                max={Math.min(parsedAmount, remainingMyShare)}
                id="refund-my-share-input"
                value={myRefundShare}
                onChange={(e) => setMyRefundShare(e.target.value)}
                placeholder="0.00"
                className="w-full py-2 pl-7 pr-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 text-white font-mono text-xs font-bold"
              />
            </div>
            <p className="text-[10.5px] text-slate-400">
              Allocates {formatRupee(parsedMyShare)} of this refund to lower your personal expense from {formatRupee(personalExpense)}.
            </p>
          </div>
        )}

        {/* 4. Refund Destination (Real Bank, Physical Cash, Digital Wallet - NO Credit Card) */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 font-heading">
            <Building2 className="w-3.5 h-3.5 text-cyan-400" />
            <span>Refund Into Account *</span>
          </label>
          <div className="relative">
            <select
              id="refund-destination-select"
              value={destinationKey}
              onChange={(e) => setDestinationKey(e.target.value)}
              required
              className="w-full py-2.5 px-3 pr-8 rounded-xl bg-slate-900/90 border border-slate-700/90 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/50 text-white text-xs sm:text-sm font-medium appearance-none cursor-pointer transition-all"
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
          <p className="text-[10.5px] text-slate-400 flex items-center gap-1 font-mono">
            <Info className="w-3 h-3 text-cyan-400" />
            <span>Credit cards are excluded. Refund credits directly to your liquid asset accounts.</span>
          </p>
        </div>

        {/* 5. Date & Notes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 font-heading">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>Refund Date *</span>
            </label>
            <input
              type="date"
              id="refund-date-input"
              value={refundDate}
              onChange={(e) => setRefundDate(e.target.value)}
              required
              className="w-full py-2.5 px-3 rounded-xl bg-slate-900/90 border border-slate-700/90 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/50 text-white text-xs sm:text-sm font-medium transition-all"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 font-heading">
              <Tag className="w-3.5 h-3.5 text-slate-400" />
              <span>Reason / Notes</span>
            </label>
            <input
              type="text"
              id="refund-notes-input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Returned item, order cancelled"
              maxLength={100}
              className="w-full py-2.5 px-3 rounded-xl bg-slate-900/90 border border-slate-700/90 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/50 text-white text-xs sm:text-sm font-medium placeholder:text-slate-500 transition-all"
            />
          </div>
        </div>

        {/* 6. Live Accounting Effect Preview */}
        {selectedDestination && parsedAmount > 0 && !isOverpayment && (
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#0d1f1c] via-[#0b1a18] to-[#091414] border border-emerald-800/40 text-xs space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-emerald-400 font-heading">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Accounting & Net Worth Effect</span>
              </span>
              <span className="font-mono text-emerald-400">Atomic</span>
            </div>

            <div className="space-y-1.5 text-slate-300 font-mono text-[11px]">
              <div className="flex justify-between items-center">
                <span className="text-slate-400">{selectedDestination.name} Balance:</span>
                <span className="text-emerald-400 font-bold">
                  {formatRupee(selectedDestination.currentBalance || 0)} → {formatRupee((selectedDestination.currentBalance || 0) + parsedAmount)} (+{formatRupee(parsedAmount)})
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-400">Original Transaction:</span>
                <span className="text-slate-300 font-semibold">
                  Remains {formatRupee(totalBill)} (Unmodified)
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-400">Total Refunded to Date:</span>
                <span className="text-amber-300 font-semibold">
                  {formatRupee(alreadyRefunded + parsedAmount)} of {formatRupee(totalBill)}
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-400">Net Economic Expense:</span>
                <span className="text-rose-400 font-semibold">
                  {formatRupee(Math.max(0, totalBill - (alreadyRefunded + parsedAmount)))}
                </span>
              </div>

              <div className="flex justify-between items-center pt-1 border-t border-emerald-900/60">
                <span className="text-slate-400">Net Worth Effect:</span>
                <span className="text-emerald-400 font-bold">
                  +{formatRupee(parsedAmount)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* 7. Action Buttons */}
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
            id="save-refund-btn"
            disabled={!canSubmit}
            className={cn(
              "py-2.5 px-5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2",
              canSubmit
                ? "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-lg shadow-emerald-900/30 cursor-pointer"
                : "bg-slate-800 text-slate-500 border border-slate-700/50 cursor-not-allowed"
            )}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isSubmitting ? 'Recording Refund...' : 'Save Refund'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
