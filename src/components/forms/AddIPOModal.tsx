import React, { useState, useEffect, useMemo } from 'react';
import { X, Building2, AlertCircle, Lock, Info, CheckCircle2 } from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import { IPOApplication, IPOStatus } from '../../types';
import { FinancialAmountInput } from '../ui/FinancialAmountInput';
import { SelectField } from '../ui/SelectionSheet';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface AddIPOModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Omit<IPOApplication, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onSuccess?: (message: string) => void;
  initialData?: IPOApplication | null;
}

export const AddIPOModal: React.FC<AddIPOModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onSuccess,
  initialData,
}) => {
  const { bankAccounts } = useFinancialData();
  const isEditing = !!initialData;

  const activeBankAccounts = useMemo(
    () =>
      bankAccounts.filter(
        (b) => (b.status || 'active') !== 'archived' && (b.status || 'active') !== 'closed'
      ),
    [bankAccounts]
  );

  const [companyName, setCompanyName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [bidPrice, setBidPrice] = useState('');
  const [lotsApplied, setLotsApplied] = useState('1');
  const [sharesPerLot, setSharesPerLot] = useState('');
  const [ipoStatus, setIpoStatus] = useState<IPOStatus>('applied');
  const [applicationDate, setApplicationDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [allotmentDate, setAllotmentDate] = useState('');
  const [listingDate, setListingDate] = useState('');
  const [bankAccountId, setBankAccountId] = useState('');
  const [bankUsed, setBankUsed] = useState('');
  const [applicationNumber, setApplicationNumber] = useState('');
  const [allottedLots, setAllottedLots] = useState('1');
  const [allottedPrice, setAllottedPrice] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setCompanyName(initialData.companyName || initialData.name || '');
        setSymbol(initialData.symbol || '');
        setBidPrice(String(initialData.bidPrice || ''));
        setLotsApplied(String(initialData.lotsApplied || '1'));
        setSharesPerLot(String(initialData.sharesPerLot || ''));
        setIpoStatus(initialData.ipoStatus || 'applied');
        setApplicationDate(
          initialData.applicationDate || new Date().toISOString().split('T')[0]
        );
        setAllotmentDate(initialData.allotmentDate || '');
        setListingDate(initialData.listingDate || '');
        setBankAccountId(initialData.bankAccountId || '');
        setBankUsed(initialData.bankUsed || '');
        setApplicationNumber(initialData.applicationNumber || '');
        const resolvedAllottedLots =
          initialData.allottedLots !== undefined
            ? initialData.allottedLots
            : initialData.allottedQuantity !== undefined && initialData.sharesPerLot
            ? Math.max(1, Math.round(initialData.allottedQuantity / initialData.sharesPerLot))
            : initialData.lotsApplied || 1;
        setAllottedLots(String(resolvedAllottedLots));
        setAllottedPrice(String(initialData.allottedPrice || initialData.bidPrice || ''));
      } else {
        setCompanyName('');
        setSymbol('');
        setBidPrice('');
        setLotsApplied('1');
        setSharesPerLot('');
        setIpoStatus('applied');
        setApplicationDate(new Date().toISOString().split('T')[0]);
        setAllotmentDate('');
        setListingDate('');
        const firstBank = activeBankAccounts[0];
        if (firstBank) {
          setBankAccountId(firstBank.id);
          setBankUsed(firstBank.displayName || firstBank.name || '');
        } else {
          setBankAccountId('');
          setBankUsed('');
        }
        setApplicationNumber('');
        setAllottedLots('1');
        setAllottedPrice('');
      }
      setError(null);
    }
  }, [isOpen, initialData, activeBankAccounts]);

  const parsedLots = Math.max(1, parseInt(lotsApplied, 10) || 1);
  const parsedSharesPerLot = Math.max(0, parseInt(sharesPerLot, 10) || 0);
  const parsedBidPrice = Math.max(0, parseFloat(bidPrice) || 0);
  const blockedAmount = useMemo(
    () => Math.round(parsedLots * parsedSharesPerLot * parsedBidPrice * 100) / 100,
    [parsedLots, parsedSharesPerLot, parsedBidPrice]
  );

  const selectedBank = useMemo(() => {
    if (bankAccountId) {
      return activeBankAccounts.find((b) => b.id === bankAccountId) || null;
    }
    if (bankUsed) {
      return (
        activeBankAccounts.find(
          (b) =>
            (b.displayName || b.name || '').toLowerCase() === bankUsed.toLowerCase() ||
            (b.bankName || '').toLowerCase() === bankUsed.toLowerCase()
        ) || null
      );
    }
    return null;
  }, [bankAccountId, bankUsed, activeBankAccounts]);

  const statusLower = (ipoStatus || 'applied').toLowerCase();
  const isAppliedOrBlocked = statusLower === 'applied' || statusLower === 'blocked';
  const isAllottedOrListed = statusLower === 'allotted' || statusLower === 'listed';

  // Task 21.1 accurate ASBA available vs total-including-lien preview
  const isExistingBlocked =
    !!initialData &&
    ((initialData.ipoStatus || '').toLowerCase() === 'applied' ||
      (initialData.ipoStatus || '').toLowerCase() === 'blocked') &&
    initialData.bankAccountId === selectedBank?.id;

  const existingBlockedOnBank = isExistingBlocked ? Number(initialData?.blockedAmount || 0) : 0;
  const currentAvailable = selectedBank ? Number(selectedBank.balance || 0) : 0;
  const postLienAvailable = selectedBank
    ? Math.round(
        (currentAvailable + existingBlockedOnBank - (isAppliedOrBlocked ? blockedAmount : 0)) * 100
      ) / 100
    : 0;
  const totalIncludingLien = selectedBank
    ? Math.round((currentAvailable + existingBlockedOnBank) * 100) / 100
    : 0;

  const parsedAllottedLots = Math.max(
    1,
    Math.min(parsedLots, parseInt(allottedLots, 10) || parsedLots)
  );
  const parsedAllottedPrice = parseFloat(allottedPrice) || parsedBidPrice;
  const allottedShares = parsedAllottedLots * parsedSharesPerLot;
  const allottedAmount = Math.round(allottedShares * parsedAllottedPrice * 100) / 100;
  const refundAmountOnAllotment = Math.max(
    0,
    Math.round((blockedAmount - allottedAmount) * 100) / 100
  );

  const bankOptions = useMemo(
    () =>
      activeBankAccounts.map((b) => ({
        value: b.id,
        label: `${b.displayName || b.name} (${formatRupee(b.balance)} avail)`,
      })),
    [activeBankAccounts]
  );

  const statusOptions = [
    { value: 'applied', label: 'Applied (ASBA Lien Held)' },
    { value: 'blocked', label: 'ASBA Blocked' },
    { value: 'allotted', label: 'Allotted (Full or Partial)' },
    { value: 'listed', label: 'Listed on Exchange' },
    { value: 'not_allotted', label: 'Not Allotted (Full Refund)' },
    { value: 'refunded', label: 'Refunded / Released' },
    { value: 'cancelled', label: 'Cancelled' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!companyName.trim()) {
      setError('Company name is required.');
      return;
    }
    if (parsedBidPrice <= 0) {
      setError('Bid price must be greater than zero.');
      return;
    }
    if (parsedSharesPerLot <= 0) {
      setError('Shares per lot must be at least 1.');
      return;
    }
    if (isAppliedOrBlocked && selectedBank && postLienAvailable < 0) {
      setError(
        `Insufficient available balance in ${selectedBank.displayName || selectedBank.name}. Shortfall: ${formatRupee(
          Math.abs(postLienAvailable)
        )}.`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: Omit<IPOApplication, 'id' | 'createdAt' | 'updatedAt'> = {
        name: companyName.trim(),
        companyName: companyName.trim(),
        symbol: symbol.trim().toUpperCase(),
        bidPrice: parsedBidPrice,
        lotsApplied: parsedLots,
        sharesPerLot: parsedSharesPerLot,
        blockedAmount: isAppliedOrBlocked ? blockedAmount : 0,
        applicationAmount: blockedAmount,
        ipoStatus,
        applicationDate: applicationDate || new Date().toISOString().split('T')[0],
        allotmentDate: allotmentDate || '',
        listingDate: listingDate || undefined,
        bankAccountId: selectedBank?.id || bankAccountId || undefined,
        bankUsed: selectedBank
          ? selectedBank.displayName || selectedBank.name || ''
          : bankUsed.trim(),
        applicationNumber: applicationNumber.trim() || undefined,
        status: initialData?.status || 'active',
        includeInNetWorth: false,
      };

      if (isAllottedOrListed) {
        payload.allottedLots = parsedAllottedLots;
        payload.allottedQuantity = allottedShares;
        payload.allottedPrice = parsedAllottedPrice;
        payload.allottedAmount = allottedAmount;
        payload.refundAmount = refundAmountOnAllotment;
      }

      await onSave(payload);
      onSuccess?.(
        isEditing
          ? `Updated IPO application for ${companyName.trim()}`
          : `Added IPO bid for ${companyName.trim()}`
      );
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save IPO application.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[var(--color-bg-overlay)] backdrop-blur-sm"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        id="modal-add-ipo"
        role="dialog"
        aria-modal="true"
        aria-label={isEditing ? 'Update IPO Application' : 'Track IPO Application'}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[92vh] flex flex-col rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 sm:px-6 border-b border-[var(--color-divider)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-strong)] flex items-center justify-center text-[var(--color-accent-primary-hover)] shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-display font-medium text-[var(--color-text-primary)] leading-tight truncate">
                {isEditing ? 'Update IPO Dossier' : 'Track New IPO Bid'}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5 truncate">
                ASBA lien accounting · excluded from Net Worth to prevent double counting
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[40px] min-w-[40px] rounded-xl text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-5 sm:px-6 space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Company & Symbol */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2 space-y-1.5">
              <label
                htmlFor="ipo-company-name"
                className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block"
              >
                Company / Issuer Name *
              </label>
              <input
                id="ipo-company-name"
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Bajaj Housing Finance Ltd"
                className="w-full px-3.5 min-h-[44px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-border-focus)]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="ipo-symbol"
                className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block"
              >
                Ticker Symbol
              </label>
              <input
                id="ipo-symbol"
                type="text"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                placeholder="e.g. BAJAJHFL"
                className="w-full px-3.5 min-h-[44px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-sm uppercase text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-border-focus)]"
              />
            </div>
          </div>

          {/* Bid Price, Lots, Shares/Lot */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="ipo-bid-price"
                className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block"
              >
                Bid Price (₹) *
              </label>
              <FinancialAmountInput
                id="ipo-bid-price"
                ariaLabel="Bid Price in rupees"
                value={bidPrice}
                onChange={setBidPrice}
                placeholder="0"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="ipo-lots-applied"
                className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block"
              >
                Lots Applied *
              </label>
              <input
                id="ipo-lots-applied"
                type="number"
                min="1"
                step="1"
                required
                value={lotsApplied}
                onChange={(e) => setLotsApplied(e.target.value)}
                className="w-full px-3.5 min-h-[44px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-sm font-semibold tabular-nums text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-border-focus)]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="ipo-shares-per-lot"
                className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block"
              >
                Shares / Lot *
              </label>
              <input
                id="ipo-shares-per-lot"
                type="number"
                min="1"
                step="1"
                required
                value={sharesPerLot}
                onChange={(e) => setSharesPerLot(e.target.value)}
                placeholder="e.g. 214"
                className="w-full px-3.5 min-h-[44px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-sm font-semibold tabular-nums text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-border-focus)]"
              />
            </div>
          </div>

          {/* Live Application Total */}
          <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] flex items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-text-dim)] block">
                Total Application Value
              </span>
              <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                {parsedLots} lot{parsedLots === 1 ? '' : 's'} × {parsedSharesPerLot} shares ={' '}
                {parsedLots * parsedSharesPerLot} shares
              </span>
            </div>
            <div className="text-right">
              <span className="text-xl font-display font-medium text-[var(--color-text-primary)] tabular-nums">
                {formatRupee(blockedAmount)}
              </span>
            </div>
          </div>

          {/* Status & ASBA Bank */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block">
                Lifecycle Status
              </label>
              <SelectField
                value={ipoStatus}
                onChange={(val) => setIpoStatus(val as IPOStatus)}
                options={statusOptions}
                triggerClassName="min-h-[44px] rounded-xl bg-[var(--color-bg-input)] border-[var(--color-border-default)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block">
                ASBA Bank Account
              </label>
              {activeBankAccounts.length > 0 ? (
                <SelectField
                  value={bankAccountId}
                  onChange={(id) => {
                    setBankAccountId(id);
                    const match = activeBankAccounts.find((b) => b.id === id);
                    if (match) setBankUsed(match.displayName || match.name || '');
                  }}
                  options={bankOptions}
                  placeholder="Select bank account"
                  triggerClassName="min-h-[44px] rounded-xl bg-[var(--color-bg-input)] border-[var(--color-border-default)]"
                />
              ) : (
                <input
                  type="text"
                  value={bankUsed}
                  onChange={(e) => setBankUsed(e.target.value)}
                  placeholder="Bank name (no active account linked)"
                  className="w-full px-3.5 min-h-[44px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-border-focus)]"
                />
              )}
            </div>
          </div>

          {/* Honest Empty Bank Notice */}
          {activeBankAccounts.length === 0 && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[var(--color-warning-soft)] border border-[var(--color-warning-border)] text-[11px] text-[var(--color-warning)] flex items-start gap-2">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                No active bank account is linked in Afinity yet. You can record this IPO bid for
                tracking, and ASBA bank lien adjustment will not alter any balance.
              </span>
            </div>
          )}

          {/* Task 21.1 ASBA Balance Representation Preview */}
          {selectedBank && isAppliedOrBlocked && blockedAmount > 0 && (
            <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-strong)] space-y-2.5">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-warning)]">
                <Lock className="w-3.5 h-3.5" />
                <span>ASBA Lien Balance Preview</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                <div>
                  <span className="text-[10px] text-[var(--color-text-dim)] block">
                    Current Available
                  </span>
                  <span className="font-semibold text-[var(--color-text-primary)]">
                    {formatRupee(currentAvailable)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-[var(--color-text-dim)] block">
                    Post-Lien Available
                  </span>
                  <span
                    className={cn(
                      'font-semibold',
                      postLienAvailable < 0
                        ? 'text-[var(--color-negative)]'
                        : 'text-[var(--color-positive)]'
                    )}
                  >
                    {formatRupee(postLienAvailable)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-[var(--color-text-dim)] block">
                    Total (incl. Lien)
                  </span>
                  <span className="font-semibold text-[var(--color-text-secondary)]">
                    {formatRupee(totalIncludingLien)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Allotment & Partial Allotment Details (shown for both allotted & listed) */}
          {isAllottedOrListed && (
            <div className="p-4 rounded-xl bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] space-y-3">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-positive)]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Allotment & Refund Breakdown</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] block">
                    Allotted Lots (max {parsedLots})
                  </label>
                  <input
                    id="ipo-allotted-lots"
                    type="number"
                    min="1"
                    max={parsedLots}
                    value={allottedLots}
                    onChange={(e) => setAllottedLots(e.target.value)}
                    className="w-full px-3 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-sm font-semibold tabular-nums text-[var(--color-text-primary)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] block">
                    Allotted Price / Share (₹)
                  </label>
                  <input
                    id="ipo-allotted-price"
                    type="number"
                    step="any"
                    min="0"
                    value={allottedPrice}
                    onChange={(e) => setAllottedPrice(e.target.value)}
                    placeholder={String(parsedBidPrice || '')}
                    className="w-full px-3 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-sm font-semibold tabular-nums text-[var(--color-text-primary)]"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums pt-2 border-t border-[var(--color-positive-border)]">
                <span className="text-[var(--color-text-secondary)]">
                  Allotted: <strong>{allottedShares} sh</strong> ({formatRupee(allottedAmount)})
                </span>
                <span className="text-[var(--color-text-secondary)]">
                  Refund Released: <strong>{formatRupee(refundAmountOnAllotment)}</strong>
                </span>
              </div>
              {!initialData?.convertedHoldingId && (
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  Saving as Allotted / Listed converts these shares into a portfolio holding once
                  (duplicate conversion guarded).
                </p>
              )}
            </div>
          )}

          {/* Dates & Application Number */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block">
                Application Date
              </label>
              <input
                type="date"
                value={applicationDate}
                onChange={(e) => setApplicationDate(e.target.value)}
                className="w-full px-3 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block">
                Allotment Date
              </label>
              <input
                type="date"
                value={allotmentDate}
                onChange={(e) => setAllotmentDate(e.target.value)}
                className="w-full px-3 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block">
                Listing Date
              </label>
              <input
                type="date"
                value={listingDate}
                onChange={(e) => setListingDate(e.target.value)}
                className="w-full px-3 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="ipo-app-number"
              className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block"
            >
              Application / UPI Ref Number (Optional)
            </label>
            <input
              id="ipo-app-number"
              type="text"
              value={applicationNumber}
              onChange={(e) => setApplicationNumber(e.target.value)}
              placeholder="e.g. ASBA-2026-00412"
              className="w-full px-3.5 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-border-focus)]"
            />
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--color-divider)]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 min-h-[44px] rounded-xl border border-[var(--color-border-default)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] text-xs font-medium transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              id="btn-save-ipo"
              disabled={isSubmitting}
              className="px-5 min-h-[44px] rounded-xl bg-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-hover)] text-[var(--color-accent-contrast)] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSubmitting
                ? 'Saving…'
                : isEditing
                ? 'Save IPO Update'
                : 'Add IPO Bid'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
