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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[var(--color-bg-overlay)] backdrop-blur-sm">
      <div
        id="record-investment-contribution-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Record Investment or SIP Contribution"
        className="w-full max-w-xl max-h-[92vh] flex flex-col rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-2xl overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-5 py-4 sm:px-6 border-b border-[var(--color-divider)] flex items-center justify-between shrink-0 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-strong)] flex items-center justify-center text-[var(--color-accent-primary-hover)] shrink-0">
              <Coins className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-display font-medium text-[var(--color-text-primary)] tracking-tight">
                  Record Investment / SIP
                </h2>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border border-[var(--color-border-subtle)] uppercase tracking-wider">
                  Asset Transfer
                </span>
              </div>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                Capital allocation to investment holdings · {formatRupee(0)} expense · Net worth neutral
              </p>
            </div>
          </div>

          <button
            type="button"
            id="close-record-investment-modal-btn"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[40px] min-w-[40px] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] rounded-xl hover:bg-[var(--color-bg-hover)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Mode Switcher: SIP Mandate vs Portfolio Holding */}
          <div className="flex p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)]">
            <button
              type="button"
              onClick={() => setMode('sip')}
              className={cn(
                'flex-1 min-h-[40px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer',
                mode === 'sip'
                  ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              )}
            >
              <Coins className="w-3.5 h-3.5" />
              <span>SIP Installment ({activeSIPs.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('portfolio')}
              className={cn(
                'flex-1 min-h-[40px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer',
                mode === 'portfolio'
                  ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              )}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Portfolio / Lump Sum</span>
            </button>
          </div>

          {/* Section 1: Target Investment Destination */}
          <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold text-[var(--color-text-dim)] uppercase tracking-[0.12em] flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-[var(--color-accent-primary-hover)]" />
                <span>Destination Investment</span>
              </label>
              <span className="text-[10px] text-[var(--color-text-dim)]">Cost Basis Accrual</span>
            </div>

            {mode === 'sip' ? (
              activeSIPs.length > 0 ? (
                <div className="space-y-2">
                  <select
                    id="select-sip-mandate"
                    value={selectedSIPId}
                    onChange={(e) => handleSIPSelection(e.target.value)}
                    className="w-full px-3.5 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-medium focus:border-[var(--color-border-focus)] focus:outline-none cursor-pointer"
                  >
                    {activeSIPs.map((sip) => (
                      <option key={sip.id} value={sip.id}>
                        {sip.fundName} — {formatRupee(sip.amount)}/mo (Day {sip.deductionDay})
                      </option>
                    ))}
                  </select>

                  {selectedSIPId && (
                    <div className="p-2.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] text-[11px] text-[var(--color-text-muted)] flex items-center justify-between flex-wrap gap-2">
                      <span>
                        Platform: <strong className="text-[var(--color-text-primary)]">{activeSIPs.find(s => s.id === selectedSIPId)?.platform || 'Direct'}</strong>
                      </span>
                      <span>
                        Bank: <strong className="text-[var(--color-text-primary)]">{activeSIPs.find(s => s.id === selectedSIPId)?.bankName || 'Linked Bank'}</strong>
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-muted)] text-center">
                  No active SIP plans found. Switch to "Portfolio / Lump Sum" to contribute directly.
                </div>
              )
            ) : (
              <div className="space-y-3">
                <select
                  id="select-investment-holding"
                  value={selectedHoldingId}
                  onChange={(e) => setSelectedHoldingId(e.target.value)}
                  className="w-full px-3.5 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-medium focus:border-[var(--color-border-focus)] focus:outline-none cursor-pointer"
                >
                  <option value="NEW">Create / Specify New Holding</option>
                  {activeHoldings.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.assetType || 'HOLDING'}) — Current Val: {formatRupee(h.currentValue)}
                    </option>
                  ))}
                </select>

                {selectedHoldingId === 'NEW' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <div>
                      <label className="text-[11px] font-medium text-[var(--color-text-muted)] mb-1 block">
                        Holding Name *
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Parag Parikh Flexi Cap Fund"
                        value={customInvestmentName}
                        onChange={(e) => setCustomInvestmentName(e.target.value)}
                        className="w-full px-3 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs focus:border-[var(--color-border-focus)] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-[var(--color-text-muted)] mb-1 block">
                        Asset Class
                      </label>
                      <select
                        value={customAssetType}
                        onChange={(e) => setCustomAssetType(e.target.value as any)}
                        className="w-full px-3 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs focus:border-[var(--color-border-focus)] focus:outline-none cursor-pointer"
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
          <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold text-[var(--color-text-dim)] uppercase tracking-[0.12em] flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[var(--color-accent-primary-hover)]" />
                <span>Payment Source Account</span>
              </label>
              <span className="text-[10px] text-[var(--color-text-dim)]">Deduction Source</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setSourceType('bank');
                  if (bankAccounts.length > 0) setSourceId(bankAccounts[0].id);
                }}
                className={cn(
                  'min-h-[40px] px-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer',
                  sourceType === 'bank'
                    ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-strong)] text-[var(--color-accent-primary-hover)] font-semibold'
                    : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                )}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Bank</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSourceType('wallet');
                  if (wallets.length > 0) setSourceId(wallets[0].id);
                }}
                className={cn(
                  'min-h-[40px] px-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer',
                  sourceType === 'wallet'
                    ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-strong)] text-[var(--color-accent-primary-hover)] font-semibold'
                    : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                )}
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>Wallet</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSourceType('cash');
                  if (cashHoldings.length > 0) setSourceId(cashHoldings[0].id);
                }}
                className={cn(
                  'min-h-[40px] px-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer',
                  sourceType === 'cash'
                    ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-strong)] text-[var(--color-accent-primary-hover)] font-semibold'
                    : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                )}
              >
                <Banknote className="w-3.5 h-3.5" />
                <span>Cash</span>
              </button>
            </div>

            <div>
              {sourceType === 'bank' && (
                <select
                  id="select-source-bank-account"
                  value={sourceId}
                  onChange={(e) => setSourceId(e.target.value)}
                  className="w-full px-3.5 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-medium focus:border-[var(--color-border-focus)] focus:outline-none cursor-pointer"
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
                  className="w-full px-3.5 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-medium focus:border-[var(--color-border-focus)] focus:outline-none cursor-pointer"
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
                  className="w-full px-3.5 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-medium focus:border-[var(--color-border-focus)] focus:outline-none cursor-pointer"
                >
                  {activeCashHoldings.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} — Balance: {formatRupee(c.balance || 0)}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] tabular-nums">
              <span className="text-[var(--color-text-muted)]">Available to Deduct</span>
              <span className={cn('font-semibold', isInsufficient ? 'text-[var(--color-negative)]' : 'text-[var(--color-positive)]')}>
                {formatRupee(sourceAccountInfo.maxAllowed)}
                {sourceAccountInfo.overdraft > 0 && (
                  <span className="text-[10px] text-[var(--color-text-dim)] ml-1 font-normal">
                    (incl. {formatRupee(sourceAccountInfo.overdraft)} OD)
                  </span>
                )}
              </span>
            </div>
          </div>

          {/* Section 3: Amount & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="text-[11px] font-semibold text-[var(--color-text-dim)] uppercase tracking-[0.12em] mb-1.5 block">
                Contribution Amount (₹) *
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] font-semibold">₹</span>
                <input
                  type="number"
                  step="any"
                  id="investment-contribution-amount"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className={cn(
                    'w-full pl-8 pr-4 min-h-[44px] rounded-xl bg-[var(--color-bg-input)] border font-semibold tabular-nums text-sm text-[var(--color-text-primary)] focus:outline-none transition-colors',
                    isInsufficient
                      ? 'border-[var(--color-negative)] text-[var(--color-negative)]'
                      : 'border-[var(--color-border-default)] focus:border-[var(--color-border-focus)]'
                  )}
                />
              </div>

              <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                {[1000, 2500, 5000, 10000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmount(String(preset))}
                    className="px-2.5 py-1 rounded-lg bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] text-[10px] font-medium tabular-nums cursor-pointer"
                  >
                    {formatRupee(preset, { compact: true })}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-[var(--color-text-dim)] uppercase tracking-[0.12em] mb-1.5 block">
                Contribution Date
              </label>
              <input
                type="date"
                id="investment-contribution-date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 min-h-[44px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs focus:border-[var(--color-border-focus)] focus:outline-none"
              />
            </div>
          </div>

          {/* Section 4: Optional Unit Economics */}
          <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="toggle-unit-economics"
                  checked={trackUnits}
                  onChange={(e) => setTrackUnits(e.target.checked)}
                  className="w-4 h-4 rounded accent-[var(--color-accent-primary)] cursor-pointer"
                />
                <label htmlFor="toggle-unit-economics" className="text-xs font-medium text-[var(--color-text-primary)] cursor-pointer select-none">
                  Record NAV / Unit Economics (Optional)
                </label>
              </div>
            </div>

            {trackUnits && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-[11px] font-medium text-[var(--color-text-muted)] mb-1 block">
                    Purchase NAV / Price (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="e.g. 125.40"
                    value={purchaseNav}
                    onChange={(e) => setPurchaseNav(e.target.value)}
                    className="w-full px-3 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs tabular-nums focus:border-[var(--color-border-focus)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[var(--color-text-muted)] mb-1 block">
                    Units Allotted
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="e.g. 39.87"
                    value={unitsPurchased}
                    onChange={(e) => setUnitsPurchased(e.target.value)}
                    className="w-full px-3 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs tabular-nums focus:border-[var(--color-border-focus)] focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Section 5: Notes */}
          <div>
            <label className="text-[11px] font-semibold text-[var(--color-text-dim)] uppercase tracking-[0.12em] mb-1.5 block">
              Notes / Reference
            </label>
            <input
              type="text"
              placeholder="e.g. Monthly SIP contribution, Folio 10293847"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs focus:border-[var(--color-border-focus)] focus:outline-none"
            />
          </div>

          {/* Section 6: Accounting Invariance Box */}
          <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] space-y-2.5">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-[0.12em]">
              <ShieldCheck className="w-4 h-4 text-[var(--color-positive)]" />
              <span>Double-Entry Accounting Preview</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] tabular-nums">
              <div className="p-2.5 rounded-lg bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] flex items-center justify-between">
                <span className="text-[var(--color-text-muted)]">Expense Impact</span>
                <span className="text-[var(--color-positive)] font-semibold">{formatRupee(0)}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] flex items-center justify-between">
                <span className="text-[var(--color-text-muted)]">Net Worth Impact</span>
                <span className="text-[var(--color-text-primary)] font-semibold">{formatRupee(0)} (Neutral)</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] flex items-center justify-between">
                <span className="text-[var(--color-text-muted)]">Source Account</span>
                <span className="text-[var(--color-negative)] font-semibold">−{formatRupee(numAmount)}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] flex items-center justify-between">
                <span className="text-[var(--color-text-muted)]">Investment Asset</span>
                <span className="text-[var(--color-positive)] font-semibold">+{formatRupee(numAmount)}</span>
              </div>
            </div>
          </div>
        </form>

        {/* Modal Footer */}
        <div className="px-5 py-4 border-t border-[var(--color-divider)] flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 min-h-[44px] rounded-xl border border-[var(--color-border-default)] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            id="submit-record-investment-btn"
            onClick={handleSubmit}
            disabled={isSubmitting || !numAmount || numAmount <= 0 || isInsufficient}
            className={cn(
              'px-5 min-h-[44px] rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer',
              isSubmitting || !numAmount || numAmount <= 0 || isInsufficient
                ? 'bg-[var(--color-bg-subtle)] text-[var(--color-text-dim)] cursor-not-allowed border border-[var(--color-border-subtle)]'
                : 'bg-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-hover)] text-[var(--color-accent-contrast)]'
            )}
          >
            <Coins className="w-4 h-4" />
            <span>
              {isSubmitting ? 'Recording…' : `Record Contribution (${formatRupee(numAmount)})`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
