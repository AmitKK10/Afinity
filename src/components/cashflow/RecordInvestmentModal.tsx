import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Coins,
  TrendingUp,
  Building2,
  Wallet,
  Banknote,
  Calendar,
  AlertCircle,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  Info,
  Layers,
} from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import {
  RecordInvestmentContributionInput,
  InvestmentAssetType,
  SIPRecord,
  InvestmentHolding,
} from '../../types';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

export interface InitialInvestmentContributionValues {
  sourceType?: 'bank' | 'cash' | 'wallet';
  sourceId?: string;
  sipId?: string;
  investmentId?: string;
  investmentName?: string;
  investmentType?: InvestmentAssetType | string;
  amount?: number;
  date?: string;
  notes?: string;
  recurringCommitmentId?: string;
  financialCalendarEventId?: string;
  scheduledEventId?: string;
  occurrenceDate?: string;
}

interface RecordInvestmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialValues?: InitialInvestmentContributionValues | null;
  onSuccess?: (details: { investmentName: string; amount: number; sourceName: string }) => void;
}

export const RecordInvestmentModal: React.FC<RecordInvestmentModalProps> = ({
  isOpen,
  onClose,
  initialValues,
  onSuccess,
}) => {
  const {
    bankAccounts,
    cashHoldings,
    wallets,
    investments: investmentHoldings,
    sips,
    recordInvestmentContribution,
  } = useFinancialData();

  // Mode: 'sip' or 'portfolio'
  const [mode, setMode] = useState<'sip' | 'portfolio'>('sip');

  // Form Fields
  const [selectedSIPId, setSelectedSIPId] = useState<string>('');
  const [selectedHoldingId, setSelectedHoldingId] = useState<string>('');
  const [customInvestmentName, setCustomInvestmentName] = useState<string>('');
  const [customAssetType, setCustomAssetType] = useState<InvestmentAssetType>('MUTUAL_FUND');

  const [sourceType, setSourceType] = useState<'bank' | 'cash' | 'wallet'>('bank');
  const [sourceId, setSourceId] = useState<string>('');

  const [amount, setAmount] = useState<string>('');
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState<string>('');

  // Unit economics
  const [trackUnits, setTrackUnits] = useState<boolean>(false);
  const [purchaseNav, setPurchaseNav] = useState<string>('');
  const [unitsPurchased, setUnitsPurchased] = useState<string>('');

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const isSubmittingRef = useRef<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Active eligible payment source accounts
  const activeBankAccounts = useMemo(() => {
    return (bankAccounts || []).filter((b) => {
      const s = (b.status || 'active').toLowerCase();
      return s !== 'archived' && s !== 'closed';
    });
  }, [bankAccounts]);

  const activeWallets = useMemo(() => {
    return (wallets || []).filter((w) => {
      const s = (w.status || 'active').toLowerCase();
      return s !== 'archived' && s !== 'closed';
    });
  }, [wallets]);

  const activeCashHoldings = useMemo(() => {
    return (cashHoldings || []).filter((c) => {
      const s = (c.status || 'active').toLowerCase();
      return s !== 'archived' && s !== 'closed';
    });
  }, [cashHoldings]);

  // Active SIPs list
  const activeSIPs = useMemo(() => {
    return (sips || []).filter((s) => s.status === 'active' || s.sipStatus === 'active');
  }, [sips]);

  // Active holdings list
  const activeHoldings = useMemo(() => {
    return (investmentHoldings || []).filter((h) => h.status !== 'archived' && h.status !== 'closed');
  }, [investmentHoldings]);

  const isSourceAccountEligible = (
    type: 'bank' | 'cash' | 'wallet',
    id: string
  ): boolean => {
    if (type === 'bank') return activeBankAccounts.some((b) => b.id === id);
    if (type === 'wallet') return activeWallets.some((w) => w.id === id);
    return activeCashHoldings.some((c) => c.id === id);
  };

  // Initialize or reset form values
  useEffect(() => {
    if (!isOpen) {
      setErrorMessage(null);
      return;
    }

    setErrorMessage(null);
    const todayStr = new Date().toISOString().split('T')[0];
    setDate(initialValues?.date || initialValues?.occurrenceDate || todayStr);

    if (initialValues?.sipId) {
      setMode('sip');
      setSelectedSIPId(initialValues.sipId);
      const foundSIP = (sips || []).find((s) => s.id === initialValues.sipId);
      if (foundSIP) {
        setAmount(String(initialValues.amount || foundSIP.amount || ''));
        if (foundSIP.bankAccountId && isSourceAccountEligible('bank', foundSIP.bankAccountId)) {
          setSourceType('bank');
          setSourceId(foundSIP.bankAccountId);
        } else {
          setSourceType('bank');
          setSourceId(activeBankAccounts[0]?.id || '');
        }
      } else {
        if (initialValues.amount) setAmount(String(initialValues.amount));
      }
    } else if (initialValues?.investmentId) {
      setMode('portfolio');
      setSelectedHoldingId(initialValues.investmentId);
      if (initialValues.amount) setAmount(String(initialValues.amount));
    } else if (initialValues?.investmentName) {
      setMode('portfolio');
      setSelectedHoldingId('NEW');
      setCustomInvestmentName(initialValues.investmentName);
      if (initialValues.investmentType) setCustomAssetType(initialValues.investmentType as InvestmentAssetType);
      if (initialValues.amount) setAmount(String(initialValues.amount));
    } else {
      // Default initial state
      if (activeSIPs.length > 0) {
        setMode('sip');
        const firstSIP = activeSIPs[0];
        setSelectedSIPId(firstSIP.id);
        setAmount(String(firstSIP.amount));
        if (firstSIP.bankAccountId && isSourceAccountEligible('bank', firstSIP.bankAccountId)) {
          setSourceType('bank');
          setSourceId(firstSIP.bankAccountId);
        } else if (activeBankAccounts.length > 0) {
          setSourceType('bank');
          setSourceId(activeBankAccounts[0].id);
        }
      } else if (activeHoldings.length > 0) {
        setMode('portfolio');
        setSelectedHoldingId(activeHoldings[0].id);
        setAmount('');
        if (activeBankAccounts.length > 0) {
          setSourceType('bank');
          setSourceId(activeBankAccounts[0].id);
        }
      } else {
        setMode('portfolio');
        setSelectedHoldingId('NEW');
        if (activeBankAccounts.length > 0) {
          setSourceType('bank');
          setSourceId(activeBankAccounts[0].id);
        }
      }
    }

    if (
      initialValues?.sourceType &&
      initialValues?.sourceId &&
      isSourceAccountEligible(initialValues.sourceType, initialValues.sourceId)
    ) {
      setSourceType(initialValues.sourceType);
      setSourceId(initialValues.sourceId);
    }

    if (initialValues?.notes) {
      setNotes(initialValues.notes);
    }
  }, [isOpen, initialValues, activeSIPs, activeHoldings, activeBankAccounts, activeWallets, activeCashHoldings, sips]);

  // When SIP changes in 'sip' mode, auto-fill amount & linked bank
  const handleSIPSelection = (sipIdVal: string) => {
    setSelectedSIPId(sipIdVal);
    const sip = activeSIPs.find((s) => s.id === sipIdVal);
    if (sip) {
      setAmount(String(sip.amount));
      if (sip.bankAccountId) {
        const linked = activeBankAccounts.find((b) => b.id === sip.bankAccountId);
        if (linked) {
          setSourceType('bank');
          setSourceId(linked.id);
        }
      }
    }
  };

  // When NAV changes, update units
  useEffect(() => {
    const numAmt = parseFloat(amount);
    const numNav = parseFloat(purchaseNav);
    if (!isNaN(numAmt) && numAmt > 0 && !isNaN(numNav) && numNav > 0) {
      const calcUnits = Math.round((numAmt / numNav) * 1000) / 1000;
      setUnitsPurchased(String(calcUnits));
    }
  }, [amount, purchaseNav]);

  // Current selected source entity info & available balance
  const sourceAccountInfo = useMemo(() => {
    if (sourceType === 'bank') {
      const bank = bankAccounts.find((b) => b.id === sourceId);
      if (!bank) return { name: 'Select Bank', balance: 0, maxAllowed: 0 };
      const bal = Number(bank.balance || 0);
      const od = Number(bank.overdraftLimit || 0);
      return {
        name: bank.displayName || bank.name,
        balance: bal,
        maxAllowed: bank.allowNegativeBalance ? Infinity : bal + od,
        overdraft: od,
      };
    } else if (sourceType === 'cash') {
      const cash = cashHoldings.find((c) => c.id === sourceId);
      if (!cash) return { name: 'Select Cash Vault', balance: 0, maxAllowed: 0 };
      const bal = Number(cash.balance || 0);
      return {
        name: cash.name,
        balance: bal,
        maxAllowed: bal,
        overdraft: 0,
      };
    } else {
      const wallet = wallets.find((w) => w.id === sourceId);
      if (!wallet) return { name: 'Select Wallet', balance: 0, maxAllowed: 0 };
      const bal = Number(wallet.balance || 0);
      return {
        name: wallet.displayName || wallet.name,
        balance: bal,
        maxAllowed: bal,
        overdraft: 0,
      };
    }
  }, [sourceType, sourceId, bankAccounts, cashHoldings, wallets]);

  const numAmount = parseFloat(amount) || 0;
  const isInsufficient = numAmount > 0 && numAmount > sourceAccountInfo.maxAllowed;

  // Selected target investment display name
  const resolvedTargetName = useMemo(() => {
    if (mode === 'sip') {
      const sip = activeSIPs.find((s) => s.id === selectedSIPId);
      return sip ? sip.fundName : 'Systematic Investment Plan';
    } else {
      if (selectedHoldingId === 'NEW') {
        return customInvestmentName.trim() || 'New Investment Holding';
      }
      const holding = activeHoldings.find((h) => h.id === selectedHoldingId);
      return holding ? holding.name : 'Investment Portfolio';
    }
  }, [mode, selectedSIPId, selectedHoldingId, customInvestmentName, activeSIPs, activeHoldings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || isSubmitting) return;
    setErrorMessage(null);

    if (!numAmount || numAmount <= 0) {
      setErrorMessage('Please enter a valid contribution amount greater than ₹0.');
      return;
    }

    if (!sourceId) {
      setErrorMessage('Please select a payment source account.');
      return;
    }

    if (isInsufficient) {
      setErrorMessage(
        `Insufficient funds in ${sourceAccountInfo.name}. Available balance: ${formatRupee(sourceAccountInfo.maxAllowed)}`
      );
      return;
    }

    if (mode === 'sip' && !selectedSIPId) {
      setErrorMessage('Please select an active SIP mandate.');
      return;
    }

    if (mode === 'portfolio' && selectedHoldingId === 'NEW' && !customInvestmentName.trim()) {
      setErrorMessage('Please enter the name of the new investment holding.');
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      const input: RecordInvestmentContributionInput = {
        sourceType,
        sourceId,
        amount: numAmount,
        date,
        notes: notes.trim() || undefined,
        recurringCommitmentId: initialValues?.recurringCommitmentId,
        financialCalendarEventId: initialValues?.financialCalendarEventId,
        scheduledEventId: initialValues?.scheduledEventId,
        occurrenceDate: initialValues?.occurrenceDate || date,
      };

      if (mode === 'sip') {
        input.sipId = selectedSIPId;
        const sip = activeSIPs.find((s) => s.id === selectedSIPId);
        if (sip) {
          input.investmentName = sip.fundName;
          input.investmentId = sip.holdingId;
        }
      } else {
        if (selectedHoldingId === 'NEW') {
          input.investmentName = customInvestmentName.trim();
          input.investmentType = customAssetType;
        } else {
          input.investmentId = selectedHoldingId;
          const holding = activeHoldings.find((h) => h.id === selectedHoldingId);
          if (holding) {
            input.investmentName = holding.name;
            input.investmentType = holding.assetType;
          }
        }
      }

      if (trackUnits) {
        if (purchaseNav && parseFloat(purchaseNav) > 0) {
          input.purchaseNav = parseFloat(purchaseNav);
        }
        if (unitsPurchased && parseFloat(unitsPurchased) > 0) {
          input.unitsPurchased = parseFloat(unitsPurchased);
        }
      }

      await recordInvestmentContribution(input);

      onSuccess?.({
        investmentName: resolvedTargetName,
        amount: numAmount,
        sourceName: sourceAccountInfo.name,
      });

      onClose();
    } catch (err: any) {
      console.error('Failed to record investment contribution:', err);
      setErrorMessage(err?.message || 'Failed to record investment contribution. Please verify input balances.');
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div
        id="record-investment-contribution-modal"
        className="w-full max-w-xl max-h-[92vh] flex flex-col rounded-3xl bg-slate-900 border border-slate-700/80 shadow-2xl overflow-hidden"
      >
        {/* Modal Header */}
        <div className="p-5 sm:p-6 bg-gradient-to-r from-[#0d162d] via-[#101b38] to-[#0a1124] border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
              <Coins className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold text-white font-heading tracking-tight">
                  Record Investment / SIP
                </h2>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  Asset Transfer
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Capital allocation to investment holdings. ₹0 Expense • Net Worth Neutral.
              </p>
            </div>
          </div>

          <button
            type="button"
            id="close-record-investment-modal-btn"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {errorMessage && (
            <div className="p-3.5 rounded-2xl bg-rose-950/40 border border-rose-800/50 text-rose-300 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Mode Switcher: SIP Mandate vs Portfolio Holding */}
          <div className="flex p-1 rounded-2xl bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => setMode('sip')}
              className={cn(
                'flex-1 py-2 px-3 rounded-xl text-xs font-bold font-heading flex items-center justify-center gap-2 transition-all cursor-pointer',
                mode === 'sip'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-900/40'
                  : 'text-slate-400 hover:text-white'
              )}
            >
              <Coins className="w-3.5 h-3.5" />
              <span>SIP Installment ({activeSIPs.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('portfolio')}
              className={cn(
                'flex-1 py-2 px-3 rounded-xl text-xs font-bold font-heading flex items-center justify-center gap-2 transition-all cursor-pointer',
                mode === 'portfolio'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-900/40'
                  : 'text-slate-400 hover:text-white'
              )}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Portfolio Holding / Lump Sum</span>
            </button>
          </div>

          {/* Section 1: Target Investment Destination */}
          <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider font-heading flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-indigo-400" />
                <span>Destination Investment</span>
              </label>
              <span className="text-[10px] text-slate-400 font-mono">Cost Basis Accrual</span>
            </div>

            {mode === 'sip' ? (
              activeSIPs.length > 0 ? (
                <div className="space-y-2">
                  <select
                    id="select-sip-mandate"
                    value={selectedSIPId}
                    onChange={(e) => handleSIPSelection(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs font-medium focus:border-indigo-500 focus:outline-none cursor-pointer"
                  >
                    {activeSIPs.map((sip) => (
                      <option key={sip.id} value={sip.id}>
                        {sip.fundName} — {formatRupee(sip.amount)}/mo (Day {sip.deductionDay})
                      </option>
                    ))}
                  </select>

                  {/* Selected SIP details preview */}
                  {selectedSIPId && (
                    <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 text-[11px] text-slate-300 flex items-center justify-between flex-wrap gap-2">
                      <span className="text-slate-400">
                        Platform: <strong className="text-white">{activeSIPs.find(s => s.id === selectedSIPId)?.platform || 'Groww / Direct'}</strong>
                      </span>
                      <span className="text-slate-400">
                        Default Bank: <strong className="text-white">{activeSIPs.find(s => s.id === selectedSIPId)?.bankName || 'Linked Bank'}</strong>
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-400 text-center">
                  No active SIP mandates found. Switch to "Portfolio Holding" to contribute directly.
                </div>
              )
            ) : (
              <div className="space-y-3">
                <select
                  id="select-investment-holding"
                  value={selectedHoldingId}
                  onChange={(e) => setSelectedHoldingId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs font-medium focus:border-indigo-500 focus:outline-none cursor-pointer"
                >
                  <option value="NEW">+ Create / Specify New Holding</option>
                  {activeHoldings.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.assetType || 'HOLDING'}) — Current Val: {formatRupee(h.currentValue)}
                    </option>
                  ))}
                </select>

                {selectedHoldingId === 'NEW' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-400 mb-1 block">
                        Holding Name *
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Parag Parikh Flexi Cap Fund"
                        value={customInvestmentName}
                        onChange={(e) => setCustomInvestmentName(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-400 mb-1 block">
                        Asset Class
                      </label>
                      <select
                        value={customAssetType}
                        onChange={(e) => setCustomAssetType(e.target.value as any)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:border-indigo-500 focus:outline-none cursor-pointer"
                      >
                        <option value="MUTUAL_FUND">Mutual Fund</option>
                        <option value="STOCK">Direct Stock</option>
                        <option value="ETF">ETF</option>
                        <option value="GOLD_SGB">Gold / SGB</option>
                        <option value="OTHER">Other Investment</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Section 2: Source Account Selector */}
          <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider font-heading flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-cyan-400" />
                <span>Payment Source Account</span>
              </label>
              <span className="text-[10px] text-slate-400 font-mono">Deduction Source</span>
            </div>

            {/* Source Type Pills */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setSourceType('bank');
                  if (bankAccounts.length > 0) setSourceId(bankAccounts[0].id);
                }}
                className={cn(
                  'py-2 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer',
                  sourceType === 'bank'
                    ? 'bg-blue-600/20 border-blue-500/60 text-blue-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                )}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Bank Account</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSourceType('wallet');
                  if (wallets.length > 0) setSourceId(wallets[0].id);
                }}
                className={cn(
                  'py-2 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer',
                  sourceType === 'wallet'
                    ? 'bg-purple-600/20 border-purple-500/60 text-purple-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                )}
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>Groww / Wallet</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSourceType('cash');
                  if (cashHoldings.length > 0) setSourceId(cashHoldings[0].id);
                }}
                className={cn(
                  'py-2 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer',
                  sourceType === 'cash'
                    ? 'bg-emerald-600/20 border-emerald-500/60 text-emerald-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                )}
              >
                <Banknote className="w-3.5 h-3.5" />
                <span>Cash Vault</span>
              </button>
            </div>

            {/* Account dropdown */}
            <div>
              {sourceType === 'bank' && (
                <select
                  id="select-source-bank-account"
                  value={sourceId}
                  onChange={(e) => setSourceId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs font-medium focus:border-cyan-500 focus:outline-none cursor-pointer"
                >
                  {activeBankAccounts.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.displayName || b.name} ({b.accountNumberMasked || `••••${b.last4 || '0000'}`}) — Available: {formatRupee(Number(b.balance || 0) + Number(b.overdraftLimit || 0))}
                    </option>
                  ))}
                </select>
              )}

              {sourceType === 'wallet' && (
                <select
                  id="select-source-wallet-account"
                  value={sourceId}
                  onChange={(e) => setSourceId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs font-medium focus:border-purple-500 focus:outline-none cursor-pointer"
                >
                  {activeWallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.displayName || w.name} ({w.provider || 'Wallet'}) — Balance: {formatRupee(w.balance || 0)}
                    </option>
                  ))}
                </select>
              )}

              {sourceType === 'cash' && (
                <select
                  id="select-source-cash-account"
                  value={sourceId}
                  onChange={(e) => setSourceId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs font-medium focus:border-emerald-500 focus:outline-none cursor-pointer"
                >
                  {activeCashHoldings.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} — Balance: {formatRupee(c.balance || 0)}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Source Balance Live Status */}
            <div className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-slate-900/60 border border-slate-800">
              <span className="text-slate-400">Available to Deduct:</span>
              <span className={cn('font-mono font-bold', isInsufficient ? 'text-rose-400' : 'text-emerald-400')}>
                {formatRupee(sourceAccountInfo.maxAllowed)}
                {sourceAccountInfo.overdraft > 0 && (
                  <span className="text-[10px] text-slate-500 ml-1 font-normal">
                    (incl. {formatRupee(sourceAccountInfo.overdraft)} OD)
                  </span>
                )}
              </span>
            </div>
          </div>

          {/* Section 3: Amount & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider font-heading mb-1.5 block">
                Contribution Amount (₹) *
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 text-slate-400 font-mono font-bold">₹</span>
                <input
                  type="number"
                  step="any"
                  id="investment-contribution-amount"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className={cn(
                    'w-full pl-8 pr-4 py-2.5 rounded-xl bg-slate-950 border font-mono font-bold text-sm text-white focus:outline-none transition-colors',
                    isInsufficient
                      ? 'border-rose-500 text-rose-300'
                      : 'border-slate-700 focus:border-indigo-500'
                  )}
                />
              </div>

              {/* Quick amount chips */}
              <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                {[1000, 2500, 5000, 10000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmount(String(preset))}
                    className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10.5px] font-mono font-semibold transition-colors cursor-pointer"
                  >
                    +{formatRupee(preset)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider font-heading mb-1.5 block">
                Contribution Date
              </label>
              <div className="relative">
                <input
                  type="date"
                  id="investment-contribution-date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-mono focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Optional Unit Economics */}
          <div className="p-3.5 rounded-2xl bg-slate-950/40 border border-slate-800/60 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="toggle-unit-economics"
                  checked={trackUnits}
                  onChange={(e) => setTrackUnits(e.target.checked)}
                  className="w-4 h-4 rounded text-indigo-600 bg-slate-900 border-slate-700 focus:ring-0 cursor-pointer"
                />
                <label htmlFor="toggle-unit-economics" className="text-xs font-bold text-slate-300 cursor-pointer select-none">
                  Record NAV / Unit Economics (Optional)
                </label>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">Mutual Fund / Stock Units</span>
            </div>

            {trackUnits && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 animate-in fade-in duration-150">
                <div>
                  <label className="text-[11px] font-semibold text-slate-400 mb-1 block">
                    Purchase NAV / Price (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="e.g. 125.40"
                    value={purchaseNav}
                    onChange={(e) => setPurchaseNav(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs font-mono focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-400 mb-1 block">
                    Units Allotted
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="e.g. 39.87"
                    value={unitsPurchased}
                    onChange={(e) => setUnitsPurchased(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs font-mono focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Section 5: Notes */}
          <div>
            <label className="text-xs font-bold text-slate-300 uppercase tracking-wider font-heading mb-1.5 block">
              Notes / Transaction Reference
            </label>
            <input
              type="text"
              placeholder="e.g. Monthly SIP via auto-debit, Folio 10293847"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {/* Section 6: Accounting Invariance & Safety Reassurance Box */}
          <div className="p-4 rounded-2xl bg-indigo-950/20 border border-indigo-800/40 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-300 uppercase tracking-wider font-heading">
              <ShieldCheck className="w-4 h-4 text-indigo-400" />
              <span>Double-Entry Accounting Guarantees</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-300 font-mono">
              <div className="p-2 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400">Expense Impact:</span>
                <span className="text-emerald-400 font-bold">₹0 (Zero Spending)</span>
              </div>
              <div className="p-2 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400">Net Worth Impact:</span>
                <span className="text-cyan-400 font-bold">₹0 Change (Neutral)</span>
              </div>
              <div className="p-2 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400">Source Account:</span>
                <span className="text-rose-400 font-bold">−{formatRupee(numAmount)}</span>
              </div>
              <div className="p-2 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400">Investment Asset:</span>
                <span className="text-indigo-400 font-bold">+{formatRupee(numAmount)}</span>
              </div>
            </div>
            <p className="text-[10.5px] text-slate-400 leading-relaxed pt-1">
              Your money is converted from liquid cash to investment assets. It is completely isolated from Living Expenses, Budgets, and Net Cashflow.
            </p>
          </div>
        </form>

        {/* Modal Footer */}
        <div className="p-4 sm:p-5 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            id="submit-record-investment-btn"
            onClick={handleSubmit}
            disabled={isSubmitting || !numAmount || numAmount <= 0 || isInsufficient}
            className={cn(
              'px-5 py-2.5 rounded-xl text-xs font-bold font-heading flex items-center gap-2 transition-all cursor-pointer shadow-lg',
              isSubmitting || !numAmount || numAmount <= 0 || isInsufficient
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                : 'bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white shadow-indigo-900/40'
            )}
          >
            {isSubmitting ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                <span>Recording...</span>
              </>
            ) : (
              <>
                <Coins className="w-4 h-4" />
                <span>Record Investment Contribution ({formatRupee(numAmount)})</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
