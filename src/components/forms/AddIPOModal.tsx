import React, { useState, useEffect } from 'react';
import { Layers, ArrowRight, Building2, Lock, ShieldCheck, CheckCircle2, RotateCcw } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { SelectField } from '../ui/SelectionSheet';
import { IPOApplication } from '../../types';
import { formatRupee } from '../../utils/formatters';
import { useFinancialData } from '../../context/FinancialDataContext';

interface AddIPOModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: any) => Promise<any>;
  initialData?: IPOApplication | null;
  onSuccess?: (msg: string) => void;
}

export const AddIPOModal: React.FC<AddIPOModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialData,
  onSuccess,
}) => {
  const { bankAccounts } = useFinancialData();
  const activeBankAccounts = bankAccounts.filter((b) => b.status === 'active');

  const [companyName, setCompanyName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [lotsApplied, setLotsApplied] = useState('1');
  const [sharesPerLot, setSharesPerLot] = useState('14');
  const [bidPrice, setBidPrice] = useState('1050');
  const [bankAccountId, setBankAccountId] = useState('');
  const [bankUsed, setBankUsed] = useState('HDFC Bank');
  const [applicationDate, setApplicationDate] = useState(new Date().toISOString().slice(0, 10));
  const [allotmentDate, setAllotmentDate] = useState('');
  const [listingDate, setListingDate] = useState('');
  const [ipoStatus, setIpoStatus] = useState<'applied' | 'allotted' | 'listed' | 'refunded' | 'cancelled'>('applied');
  const [applicationNumber, setApplicationNumber] = useState('');

  // Allotment specific controls
  const [allottedLots, setAllottedLots] = useState('1');
  const [allottedPrice, setAllottedPrice] = useState('1050');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) {
      setCompanyName(initialData.companyName || initialData.name || '');
      setSymbol(initialData.symbol || '');
      const lots = (initialData.lotsApplied || 1).toString();
      const perLot = (initialData.sharesPerLot || 14).toString();
      const bPrice = (initialData.bidPrice || 1000).toString();
      setLotsApplied(lots);
      setSharesPerLot(perLot);
      setBidPrice(bPrice);
      setAllottedLots((initialData.allottedLots || initialData.lotsApplied || 1).toString());
      setAllottedPrice((initialData.allottedPrice || initialData.bidPrice || 1000).toString());

      const matchedBank = initialData.bankAccountId
        ? activeBankAccounts.find((b) => b.id === initialData.bankAccountId)
        : activeBankAccounts.find(
            (b) =>
              (b.displayName && initialData.bankUsed?.toLowerCase().includes(b.displayName.toLowerCase())) ||
              (b.name && initialData.bankUsed?.toLowerCase().includes(b.name.toLowerCase())) ||
              (b.institutionName && initialData.bankUsed?.toLowerCase().includes(b.institutionName.toLowerCase()))
          );

      setBankAccountId(matchedBank?.id || initialData.bankAccountId || activeBankAccounts[0]?.id || '');
      setBankUsed(matchedBank?.displayName || matchedBank?.name || initialData.bankUsed || 'HDFC Bank');
      setApplicationDate(initialData.applicationDate || new Date().toISOString().slice(0, 10));
      setAllotmentDate(initialData.allotmentDate || '');
      setListingDate(initialData.listingDate || '');
      setIpoStatus((initialData.ipoStatus as any) || 'applied');
      setApplicationNumber(initialData.applicationNumber || '');
      setError(null);
    } else {
      setCompanyName('');
      setSymbol('');
      setLotsApplied('1');
      setSharesPerLot('14');
      setBidPrice('1050');
      setAllottedLots('1');
      setAllottedPrice('1050');
      const defaultBank = activeBankAccounts[0];
      setBankAccountId(defaultBank?.id || '');
      setBankUsed(defaultBank ? defaultBank.displayName || defaultBank.name || 'HDFC Bank' : 'HDFC Bank');
      setApplicationDate(new Date().toISOString().slice(0, 10));
      setAllotmentDate('');
      setListingDate('');
      setIpoStatus('applied');
      setApplicationNumber('');
      setError(null);
    }
  }, [initialData, isOpen]);

  const parsedLots = parseInt(lotsApplied, 10) || 1;
  const parsedSharesPerLot = parseInt(sharesPerLot, 10) || 1;
  const parsedBidPrice = parseFloat(bidPrice) || 0;
  const totalShares = parsedLots * parsedSharesPerLot;
  const blockedAmount = Math.round(totalShares * parsedBidPrice * 100) / 100;

  const parsedAllottedLots = parseInt(allottedLots, 10) || 0;
  const parsedAllottedPrice = parseFloat(allottedPrice) || parsedBidPrice;
  const totalAllottedShares = parsedAllottedLots * parsedSharesPerLot;
  const allottedAmount = Math.round(totalAllottedShares * parsedAllottedPrice * 100) / 100;
  const refundAmountOnAllotment = Math.max(0, Math.round((blockedAmount - allottedAmount) * 100) / 100);

  const selectedBank = activeBankAccounts.find((b) => b.id === bankAccountId) || activeBankAccounts[0];

  const bankOptions =
    activeBankAccounts.length > 0
      ? activeBankAccounts.map((b) => ({
          value: b.id,
          label: `${b.displayName || b.name} (${formatRupee(b.balance)} avail)`,
          sublabel: `${b.institutionName || b.bankName || 'Bank'}${b.last4 ? ` •••• ${b.last4}` : ''}`,
          badge: (b.institutionName || b.bankName || 'Bank').slice(0, 4).toUpperCase(),
          badgeColor: 'blue' as const,
        }))
      : [
          { value: 'default_hdfc', label: 'HDFC Bank (₹50,000 avail)', badge: 'HDFC', badgeColor: 'blue' as const },
          { value: 'default_sbi', label: 'State Bank of India (₹35,000 avail)', badge: 'SBI', badgeColor: 'blue' as const },
          { value: 'default_icici', label: 'ICICI Bank (₹25,000 avail)', badge: 'ICICI', badgeColor: 'amber' as const },
        ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) {
      setError('Company name is required');
      return;
    }
    if (blockedAmount <= 0) {
      setError('Please enter valid lots, shares per lot, and bid price');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      const isAllotted = ipoStatus === 'allotted' || ipoStatus === 'listed';
      const isRefunded = ipoStatus === 'refunded' || ipoStatus === 'cancelled';

      await onSave({
        companyName: companyName.trim(),
        name: companyName.trim(),
        symbol: symbol.toUpperCase().trim() || undefined,
        lotsApplied: parsedLots,
        sharesPerLot: parsedSharesPerLot,
        bidPrice: parsedBidPrice,
        applicationAmount: blockedAmount,
        blockedAmount: isAllotted || isRefunded ? 0 : blockedAmount,
        bankAccountId: selectedBank?.id || bankAccountId || undefined,
        bankUsed: selectedBank ? selectedBank.displayName || selectedBank.name || selectedBank.bankName || bankUsed : bankUsed,
        allottedLots: isAllotted ? parsedAllottedLots : undefined,
        allottedQuantity: isAllotted ? totalAllottedShares : undefined,
        allottedPrice: isAllotted ? parsedAllottedPrice : undefined,
        allottedAmount: isAllotted ? allottedAmount : undefined,
        refundAmount: isAllotted ? refundAmountOnAllotment : isRefunded ? blockedAmount : undefined,
        applicationDate,
        allotmentDate: allotmentDate || undefined,
        listingDate: listingDate || undefined,
        ipoStatus,
        status: 'active',
        applicationNumber: applicationNumber.trim() || undefined,
        notes: `ASBA bid via ${selectedBank ? selectedBank.displayName || selectedBank.name : bankUsed}`,
      });

      onSuccess?.(`✓ Recorded IPO application: ${companyName}`);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save IPO');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialData ? 'Edit IPO Application' : 'Track New IPO Bid'}
      subtitle="Record ASBA IPO applications and monitor blocked bank capital"
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
        {error && (
          <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800/60 text-rose-300 font-medium">
            {error}
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <label className="text-slate-300 font-semibold block mb-1">Company / Issue Name *</label>
            <input
              type="text"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g. Swiggy Limited or Bajaj Housing"
              className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div>
            <label className="text-slate-300 font-semibold block mb-1">Ticker / Symbol</label>
            <input
              type="text"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              placeholder="e.g. SWIGGY"
              className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono uppercase focus:outline-none focus:border-cyan-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="text-slate-300 font-semibold block mb-1">Lots Applied *</label>
            <input
              type="number"
              min="1"
              required
              value={lotsApplied}
              onChange={(e) => {
                setLotsApplied(e.target.value);
                if (ipoStatus !== 'allotted') {
                  setAllottedLots(e.target.value);
                }
              }}
              className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div>
            <label className="text-slate-300 font-semibold block mb-1">Shares Per Lot *</label>
            <input
              type="number"
              min="1"
              required
              value={sharesPerLot}
              onChange={(e) => setSharesPerLot(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div>
            <label className="text-slate-300 font-semibold block mb-1">Cut-off / Bid Price (₹) *</label>
            <input
              type="number"
              step="any"
              min="1"
              required
              value={bidPrice}
              onChange={(e) => {
                setBidPrice(e.target.value);
                if (ipoStatus !== 'allotted') {
                  setAllottedPrice(e.target.value);
                }
              }}
              className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono focus:outline-none focus:border-cyan-500"
            />
          </div>
        </div>

        {/* Live Blocked Amount & ASBA Balance Treatment Preview */}
        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[#0c1f30] to-[#07111b] border border-cyan-500/30 space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] text-slate-400 block">Blocked ASBA Capital</span>
              <span className="text-base font-bold font-mono text-cyan-300">
                {formatRupee(blockedAmount)}
              </span>
            </div>
            <div className="text-right text-[11px] text-slate-400">
              <span>{totalShares} total shares</span>
              <span className="block text-slate-300 font-semibold">
                Held via {selectedBank ? selectedBank.displayName || selectedBank.name : bankUsed}
              </span>
            </div>
          </div>
          {selectedBank && ipoStatus === 'applied' && (
            <div className="pt-2 border-t border-cyan-500/20 grid grid-cols-3 gap-2 text-[10px]">
              <div>
                <span className="text-slate-400 block">Current Available</span>
                <span className="font-mono font-semibold text-slate-200">
                  {formatRupee(selectedBank.balance)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Post-Lien Available</span>
                <span className="font-mono font-semibold text-amber-300">
                  {formatRupee(
                    initialData && (initialData.ipoStatus === 'applied' || initialData.ipoStatus === 'blocked')
                      ? Number(selectedBank.balance || 0) + Number(initialData.blockedAmount || 0) - blockedAmount
                      : Number(selectedBank.balance || 0) - blockedAmount
                  )}
                </span>
              </div>
              <div className="text-right">
                <span className="text-slate-400 block">Total Funds (incl. Lien)</span>
                <span className="font-mono font-semibold text-emerald-300">
                  {formatRupee(
                    initialData && (initialData.ipoStatus === 'applied' || initialData.ipoStatus === 'blocked')
                      ? Number(selectedBank.balance || 0) + Number(initialData.blockedAmount || 0)
                      : Number(selectedBank.balance || 0)
                  )}
                </span>
              </div>
              <p className="col-span-3 text-[10px] text-slate-400 leading-snug">
                ASBA funds are deducted once from available bank balance and tracked separately in Total Assets under Blocked ASBA Funds — Net Worth stays unchanged. Do not manually subtract the lien from your bank balance.
              </p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <SelectField
              label="Bank Account for ASBA Blocking *"
              value={bankAccountId || bankOptions[0]?.value}
              onChange={(val) => {
                setBankAccountId(val);
                const b = activeBankAccounts.find((acc) => acc.id === val);
                if (b) {
                  setBankUsed(b.displayName || b.name || b.bankName || 'Bank');
                }
              }}
              options={bankOptions}
              triggerClassName="p-2.5 rounded-xl bg-slate-900 border-slate-700 text-xs"
            />
          </div>

          <div>
            <SelectField
              label="Application Status"
              value={ipoStatus}
              onChange={(val) => setIpoStatus(val as any)}
              options={[
                { value: 'applied', label: 'Applied (Funds Blocked)', sublabel: 'ASBA blocked in bank', badge: 'Applied', badgeColor: 'amber' },
                { value: 'allotted', label: 'Allotted (Shares Received)', sublabel: 'Convert to stock holding', badge: 'Allotted', badgeColor: 'emerald' },
                { value: 'listed', label: 'Listed (Traded on Exchange)', sublabel: 'Secondary trading active', badge: 'Listed', badgeColor: 'blue' },
                { value: 'refunded', label: 'Refunded / Not Allotted', sublabel: 'Amount released to bank', badge: 'Refunded', badgeColor: 'slate' },
                { value: 'cancelled', label: 'Cancelled', sublabel: 'Funds unblocked in bank', badge: 'Cancelled', badgeColor: 'rose' },
              ]}
              triggerClassName="p-2.5 rounded-xl bg-slate-900 border-slate-700 text-xs"
            />
          </div>
        </div>

        {/* Allotment specific inputs & breakdown */}
        {ipoStatus === 'allotted' && (
          <div className="p-3 rounded-2xl bg-emerald-950/40 border border-emerald-500/30 space-y-2.5">
            <div className="flex items-center gap-1.5 text-emerald-300 font-bold text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Allotment Details & Bank Fund Release</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-slate-300 font-semibold block mb-1">Allotted Lots</label>
                <input
                  type="number"
                  min="1"
                  max={parsedLots}
                  value={allottedLots}
                  onChange={(e) => setAllottedLots(e.target.value)}
                  className="w-full p-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-slate-300 font-semibold block mb-1">Allotment Price (₹)</label>
                <input
                  type="number"
                  step="any"
                  min="1"
                  value={allottedPrice}
                  onChange={(e) => setAllottedPrice(e.target.value)}
                  className="w-full p-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-emerald-900/60 text-[11px]">
              <div>
                <span className="text-slate-400 block">Stock Investment</span>
                <span className="text-emerald-300 font-bold font-mono">
                  {formatRupee(allottedAmount)} ({totalAllottedShares} shares)
                </span>
              </div>
              <div className="text-right">
                <span className="text-slate-400 block">Released back to Bank</span>
                <span className="text-cyan-300 font-bold font-mono">
                  {formatRupee(refundAmountOnAllotment)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Refund / Not Allotted Notice */}
        {(ipoStatus === 'refunded' || ipoStatus === 'cancelled') && (
          <div className="p-3 rounded-2xl bg-slate-900/80 border border-slate-700/60 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-slate-300">
              <RotateCcw className="w-4 h-4 text-cyan-400" />
              <span>Full {formatRupee(blockedAmount)} released back to bank available balance</span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="text-slate-300 font-semibold block mb-1">Applied Date</label>
            <input
              type="date"
              value={applicationDate}
              onChange={(e) => setApplicationDate(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div>
            <label className="text-slate-300 font-semibold block mb-1">Allotment Date</label>
            <input
              type="date"
              value={allotmentDate}
              onChange={(e) => setAllotmentDate(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div>
            <label className="text-slate-300 font-semibold block mb-1">Listing Date</label>
            <input
              type="date"
              value={listingDate}
              onChange={(e) => setListingDate(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-500"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold text-xs shadow-lg shadow-cyan-900/30 flex items-center justify-center gap-2 cursor-pointer font-heading mt-2"
        >
          <Building2 className="w-4 h-4" />
          <span>{isSubmitting ? 'Saving...' : initialData ? 'Update IPO Application' : '+ Record IPO Application'}</span>
        </button>
      </form>
    </Modal>
  );
};
