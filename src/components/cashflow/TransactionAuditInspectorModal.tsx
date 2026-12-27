import React, { useState } from 'react';
import {
  ShieldCheck,
  Calendar,
  Clock,
  ArrowLeftRight,
  ArrowDownLeft,
  ArrowUpRight,
  CreditCard as CreditCardIcon,
  Building2,
  Wallet,
  Banknote,
  Users,
  Gift,
  RotateCcw,
  CheckCircle2,
  Copy,
  Check,
  FileText,
  Scale,
  Sparkles,
  Info,
  ChevronDown,
  ChevronUp,
  Target,
  Coins,
  TrendingUp,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { CashflowTransaction, BalanceHistoryRecord, AuditEvent, KhatabookEntry } from '../../types';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface TransactionAuditInspectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  transaction: CashflowTransaction | null;
  auditEvents?: AuditEvent[];
  balanceHistory?: BalanceHistoryRecord[];
  khatabookEntries?: KhatabookEntry[];
  onCopyTransaction?: (tx: CashflowTransaction) => void;
}

export const TransactionAuditInspectorModal: React.FC<TransactionAuditInspectorModalProps> = ({
  isOpen,
  onClose,
  transaction,
  auditEvents = [],
  balanceHistory = [],
  khatabookEntries = [],
  onCopyTransaction,
}) => {
  const [copiedJson, setCopiedJson] = useState(false);
  const [isRawJsonExpanded, setIsRawJsonExpanded] = useState(false);

  if (!transaction) return null;

  // Find linked balance history records
  const linkedBalanceHistories = balanceHistory.filter((bh) => {
    // Match by entity ID and approximate timestamp or notes
    const isSource = bh.entityId === transaction.paymentSourceId;
    const isDest = transaction.destinationId && bh.entityId === transaction.destinationId;
    const dateMatch = bh.timestamp.startsWith(transaction.date) || bh.timestamp.startsWith(transaction.createdAt.slice(0, 10));
    return (isSource || isDest) && dateMatch;
  });

  // Find linked audit events
  const linkedAuditEvents = auditEvents.filter((ae) => {
    const isEntity = ae.entityId === transaction.id ||
      ae.entityId === transaction.paymentSourceId ||
      (transaction.destinationId && ae.entityId === transaction.destinationId) ||
      (transaction.linkedTransferId && ae.entityId === transaction.linkedTransferId) ||
      (transaction.linkedPaymentId && ae.entityId === transaction.linkedPaymentId);
    
    const metaMatch = ae.metadata && (
      ae.metadata.cashflowTransactionId === transaction.id ||
      ae.metadata.transactionId === transaction.id ||
      ae.metadata.transferId === transaction.linkedTransferId
    );

    return isEntity || metaMatch;
  });

  // Compute Net Worth impact
  const getNetWorthImpact = () => {
    if (transaction.balanceImpactMode === 'TRACKING_ONLY') {
      return {
        amount: 0,
        label: '₹0 (Tracking Only)',
        desc:
          transaction.source === 'MONEY_MANAGER'
            ? 'Historical Money Manager import recorded in Tracking-Only mode. Included in Cashflow analytics with zero impact on existing account balances or Net Worth.'
            : 'Recorded in Tracking-Only mode. Included in Cashflow analytics with zero impact on live account balances or Net Worth.',
        color: 'text-amber-400',
        bg: 'bg-amber-950/35 border-amber-700/50',
      };
    }
    switch (transaction.type) {
      case 'TRANSFER':
        return {
          amount: 0,
          label: '₹0 Change',
          desc: 'Internal money movement between own accounts (Asset to Asset).',
          color: 'text-cyan-400',
          bg: 'bg-cyan-950/60 border-cyan-800/60',
        };
      case 'CARD_PAYMENT':
        return {
          amount: 0,
          label: '₹0 Change',
          desc: 'Liability reduction offset by liquid asset reduction (Assets −₹X, Liabilities −₹X).',
          color: 'text-purple-400',
          bg: 'bg-purple-950/60 border-purple-800/60',
        };
      case 'INVESTMENT':
        return {
          amount: 0,
          label: '₹0 Change (Neutral)',
          desc: 'Asset-to-Asset capital conversion (Liquid cash converted into Portfolio holdings). Zero net worth impact and zero expense consumption.',
          color: 'text-indigo-400',
          bg: 'bg-indigo-950/60 border-indigo-800/60',
        };
      case 'INCOME':
        return {
          amount: transaction.amount,
          label: `+${formatRupee(transaction.amount)}`,
          desc: 'Liquid asset increase resulting in direct Net Worth expansion.',
          color: 'text-emerald-400',
          bg: 'bg-emerald-950/60 border-emerald-800/60',
        };
      case 'EXPENSE':
      default:
        return {
          amount: -transaction.amount,
          label: `−${formatRupee(transaction.amount)}`,
          desc: transaction.isSplit
            ? `Personal expense share (−${formatRupee(transaction.amount)}). Friend share recorded as receivable asset in Khatabook.`
            : 'Outflow reducing account asset or increasing card liability.',
          color: 'text-rose-400',
          bg: 'bg-rose-950/60 border-rose-800/60',
        };
    }
  };

  const netWorthImpact = getNetWorthImpact();

  const handleCopyJson = () => {
    const payload = {
      transaction,
      netWorthImpact,
      linkedAuditEvents,
      linkedBalanceHistories,
    };
    navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2000);
  };

  const renderSourceIcon = (type?: string) => {
    switch (type) {
      case 'bank':
        return <Building2 className="w-3.5 h-3.5 text-blue-400" />;
      case 'cash':
        return <Banknote className="w-3.5 h-3.5 text-emerald-400" />;
      case 'wallet':
        return <Wallet className="w-3.5 h-3.5 text-amber-400" />;
      case 'credit_card':
        return <CreditCardIcon className="w-3.5 h-3.5 text-rose-400" />;
      default:
        return <Building2 className="w-3.5 h-3.5 text-slate-400" />;
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-cyan-950/90 border border-cyan-800/80 flex items-center justify-center text-cyan-400">
            <ShieldCheck className="w-4 h-4 stroke-[2.5]" />
          </div>
          <div>
            <h3 className="text-base font-black text-white font-heading tracking-tight">
              Transaction Audit Inspector
            </h3>
            <p className="text-[11px] text-slate-400 font-mono">
              Traceability &amp; Financial Ledger Verification
            </p>
          </div>
        </div>
      }
      size="lg"
    >
      <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
        {/* 1. Transaction Header Badge Card */}
        <div className="p-4 rounded-2xl bg-[#090f1e] border border-slate-800 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={cn(
                  'text-[10px] uppercase font-bold tracking-wider font-heading px-2 py-0.5 rounded-full border',
                  transaction.type === 'INCOME'
                    ? 'text-emerald-300 bg-emerald-950/80 border-emerald-800/60'
                    : transaction.type === 'TRANSFER'
                    ? 'text-cyan-300 bg-cyan-950/80 border-cyan-800/60'
                    : transaction.type === 'CARD_PAYMENT'
                    ? 'text-purple-300 bg-purple-950/80 border-purple-800/60'
                    : transaction.type === 'INVESTMENT'
                    ? 'text-indigo-300 bg-indigo-950/80 border-indigo-800/60'
                    : 'text-rose-300 bg-rose-950/80 border-rose-800/60'
                )}
              >
                {transaction.type === 'CARD_PAYMENT'
                  ? 'Credit Card Payment'
                  : transaction.type === 'INVESTMENT'
                  ? 'Investment / SIP'
                  : transaction.type}
              </span>
              {transaction.categoryName && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300">
                  {transaction.categoryName}
                  {transaction.subcategoryName && ` • ${transaction.subcategoryName}`}
                </span>
              )}
              {transaction.isSplit && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-950/80 border border-amber-800/60 text-amber-300 font-mono">
                  Smart Split
                </span>
              )}
              {transaction.source === 'MONEY_MANAGER' && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-950/80 border border-indigo-700/60 text-indigo-300 font-mono">
                  Imported • Money Manager
                </span>
              )}
              {transaction.balanceImpactMode === 'TRACKING_ONLY' && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-950/80 border border-amber-700/60 text-amber-300 font-mono">
                  Tracking Only
                </span>
              )}
            </div>
            <div className="text-sm font-bold text-white">
              {transaction.merchant || transaction.description || 'Transaction Record'}
            </div>
            <div className="text-[11px] text-slate-400 font-mono flex items-center gap-3">
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3 text-cyan-400" />
                <span>Date: {transaction.date}</span>
              </span>
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3 text-slate-500" />
                <span>Recorded: {new Date(transaction.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
              </span>
            </div>
          </div>

          <div className="text-left sm:text-right shrink-0">
            <div
              className={cn(
                'text-2xl font-black font-mono',
                transaction.type === 'INCOME'
                  ? 'text-emerald-400'
                  : transaction.type === 'TRANSFER'
                  ? 'text-cyan-300'
                  : transaction.type === 'CARD_PAYMENT'
                  ? 'text-purple-300'
                  : transaction.type === 'INVESTMENT'
                  ? 'text-indigo-400'
                  : 'text-rose-400'
              )}
            >
              {transaction.type === 'INCOME'
                ? `+${formatRupee(transaction.amount)}`
                : transaction.type === 'TRANSFER'
                ? `↔ ${formatRupee(transaction.amount)}`
                : transaction.type === 'CARD_PAYMENT'
                ? `${formatRupee(transaction.amount)}`
                : transaction.type === 'INVESTMENT'
                ? `${formatRupee(transaction.amount)}`
                : `−${formatRupee(transaction.amount)}`}
            </div>
            {transaction.isSplit && transaction.totalAmount && (
              <div className="text-[10.5px] text-slate-400 font-mono">
                Total bill: {formatRupee(transaction.totalAmount)}
              </div>
            )}
            {onCopyTransaction && (
              <div className="mt-2.5 flex justify-start sm:justify-end">
                <button
                  type="button"
                  id="inspector-top-copy-btn"
                  onClick={() => {
                    onClose();
                    onCopyTransaction(transaction);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-blue-950/90 hover:bg-blue-900 border border-blue-700/60 text-blue-300 hover:text-white text-xs font-bold font-sans flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
                  title="Copy this transaction as a new prefilled entry for today"
                >
                  <Copy className="w-3.5 h-3.5 text-blue-400" />
                  <span>Copy</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 2. Net Worth Impact Analysis */}
        <div className={cn('p-4 rounded-2xl border shadow-inner flex items-start gap-3', netWorthImpact.bg)}>
          <div className="p-2 rounded-xl bg-slate-900/60 shrink-0">
            <Scale className={cn('w-4 h-4', netWorthImpact.color)} />
          </div>
          <div className="space-y-0.5 flex-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider font-heading">
                Net Worth Impact
              </span>
              <span className={cn('text-sm font-black font-mono', netWorthImpact.color)}>
                {netWorthImpact.label}
              </span>
            </div>
            <p className="text-[11.5px] text-slate-300 leading-relaxed">
              {netWorthImpact.desc}
            </p>
          </div>
        </div>

        {/* 2b. MM-01 Source Provenance Card */}
        {(transaction.source === 'MONEY_MANAGER' || transaction.balanceImpactMode === 'TRACKING_ONLY') && (
          <div className="p-4 rounded-2xl bg-indigo-950/20 border border-indigo-800/40 space-y-2 text-xs font-mono">
            <div className="flex items-center justify-between">
              <span className="font-bold text-indigo-300 uppercase tracking-wider font-heading flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                <span>Source Provenance</span>
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-950/80 border border-amber-700/50 text-amber-300 font-bold">
                Balance Impact: ₹0
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-slate-300">
              <div>Source: <span className="text-white font-semibold">{transaction.source === 'MONEY_MANAGER' ? 'Money Manager Excel/CSV' : 'Afinity Manual'}</span></div>
              {transaction.sourceAccountName && (
                <div>Original Account: <span className="text-white font-semibold">{transaction.sourceAccountName}</span></div>
              )}
              {transaction.sourceCategoryName && (
                <div>Original Category: <span className="text-white font-semibold">{transaction.sourceCategoryName}{transaction.sourceSubcategoryName ? ` • ${transaction.sourceSubcategoryName}` : ''}</span></div>
              )}
              {transaction.sourceTransactionType && (
                <div>Source Type: <span className="text-white font-semibold">{transaction.sourceTransactionType}</span></div>
              )}
              {transaction.sourceTime && (
                <div>Original Time: <span className="text-white font-semibold">{transaction.sourceTime}</span></div>
              )}
              {transaction.importBatchId && (
                <div className="truncate">Batch ID: <span className="text-indigo-300">{transaction.importBatchId}</span></div>
              )}
              {transaction.sourceFingerprint && (
                <div className="sm:col-span-2 truncate">Fingerprint: <span className="text-slate-400">{transaction.sourceFingerprint}</span></div>
              )}
            </div>
          </div>
        )}

        {/* 3. Account Money Flow Breakdown */}
        <div className="p-4 rounded-2xl bg-[#0b1325] border border-slate-800 space-y-3">
          <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-heading flex items-center gap-2">
            <ArrowLeftRight className="w-3.5 h-3.5 text-cyan-400" />
            <span>Account Movement Trace</span>
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {/* Source Account */}
            <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1.5">
              <div className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 font-heading">
                {renderSourceIcon(transaction.paymentSourceType)}
                <span>Source: {transaction.paymentSourceType.toUpperCase()}</span>
              </div>
              <div className="font-bold text-white text-sm">
                {transaction.paymentSourceName || 'Unknown Source'}
              </div>
              <div className="text-[11px] font-mono text-rose-400">
                Outflow: −{formatRupee(transaction.totalAmount || transaction.amount)}
              </div>
              <div className="text-[10px] font-mono text-slate-500 truncate">
                ID: {transaction.paymentSourceId}
              </div>
            </div>

            {/* Destination Account (if transfer, card payment, cashback or refund) */}
            {transaction.destinationId ? (
              <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1.5">
                <div className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 font-heading">
                  {renderSourceIcon(transaction.destinationType)}
                  <span>Destination: {(transaction.destinationType || 'target').toUpperCase()}</span>
                </div>
                <div className="font-bold text-white text-sm">
                  {transaction.destinationName || 'Target Account'}
                </div>
                <div className="text-[11px] font-mono text-emerald-400">
                  {transaction.type === 'CARD_PAYMENT' ? 'Outstanding Reduced: −' : 'Inflow: +'}{formatRupee(transaction.amount)}
                </div>
                <div className="text-[10px] font-mono text-slate-500 truncate">
                  ID: {transaction.destinationId}
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1.5 flex flex-col justify-center">
                <div className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider font-heading">
                  Target Entity
                </div>
                <div className="font-bold text-slate-300 text-sm">
                  {transaction.merchant || 'External Party / Vendor'}
                </div>
                <div className="text-[10.5px] text-slate-500">
                  Direct merchant outflow
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 4. Smart Split Participant Audit (if split) */}
        {transaction.isSplit && transaction.splitDetails && (
          <div className="p-4 rounded-2xl bg-amber-950/20 border border-amber-800/40 space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-amber-300 uppercase tracking-wider font-heading flex items-center gap-2">
                <Users className="w-3.5 h-3.5 text-amber-400" />
                <span>Smart Split Ledger Trace</span>
              </h4>
              <span className="text-[10px] font-mono text-amber-400 font-semibold">
                Total Bill: {formatRupee(transaction.splitDetails.totalAmount)}
              </span>
            </div>

            <div className="space-y-1.5 text-xs font-mono">
              <div className="flex items-center justify-between p-2 rounded-xl bg-slate-900/60 border border-slate-800">
                <span className="text-slate-300 font-bold">Your Personal Expense Share:</span>
                <span className="text-rose-400 font-bold">{formatRupee(transaction.splitDetails.myShare)}</span>
              </div>

              {transaction.splitDetails.participants && transaction.splitDetails.participants.length > 0 ? (
                transaction.splitDetails.participants.map((p, idx) => {
                  const linkedKb = khatabookEntries.find(
                    (k) =>
                      (p.khatabookEntryId && k.id === p.khatabookEntryId) ||
                      (k.cashflowTransactionId === transaction.id &&
                        k.personName.trim().toLowerCase() === p.personName.trim().toLowerCase())
                  );
                  const isSettled = Boolean(p.isSettled || linkedKb?.isSettled);

                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2 rounded-xl bg-slate-900/40 border border-slate-800/80"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-white font-medium">{p.personName}</span>
                        {isSettled ? (
                          <span className="text-[9.5px] px-1.5 py-0.2 rounded bg-emerald-950 border border-emerald-800 text-emerald-300">
                            ✓ Settled
                          </span>
                        ) : (
                          <span className="text-[9.5px] px-1.5 py-0.2 rounded bg-amber-950 border border-amber-800 text-amber-300">
                            Receivable
                          </span>
                        )}
                      </div>
                      <span className="text-emerald-300 font-bold">{formatRupee(p.share)}</span>
                    </div>
                  );
                })
              ) : (
                <div className="flex items-center justify-between p-2 rounded-xl bg-slate-900/40 border border-slate-800/80">
                  <span className="text-white">{transaction.splitDetails.personName || 'Peer'}</span>
                  <span className="text-emerald-300 font-bold">{formatRupee(transaction.splitDetails.theirShare || 0)}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 5. Cashback Details Audit (if enabled) */}
        {transaction.cashbackDetails?.enabled && (
          <div className="p-4 rounded-2xl bg-purple-950/20 border border-purple-800/40 space-y-2">
            <h4 className="text-xs font-bold text-purple-300 uppercase tracking-wider font-heading flex items-center gap-2">
              <Gift className="w-3.5 h-3.5 text-purple-400" />
              <span>Cashback Credit Verification</span>
            </h4>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900/60 border border-slate-800 text-xs font-mono">
              <span className="text-slate-300">Amount Credited:</span>
              <span className="text-purple-300 font-black">+{formatRupee(transaction.cashbackDetails.amount)}</span>
            </div>
            <div className="text-[11px] text-slate-400 font-mono">
              Destination: {transaction.cashbackDetails.destinationName} ({transaction.cashbackDetails.destinationType})
            </div>
          </div>
        )}

        {/* 6. Refund Details Audit (if refunded) */}
        {transaction.refundDetails && transaction.refundDetails.totalRefunded > 0 && (
          <div className="p-4 rounded-2xl bg-teal-950/20 border border-teal-800/40 space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-teal-300 uppercase tracking-wider font-heading flex items-center gap-2">
                <RotateCcw className="w-3.5 h-3.5 text-teal-400" />
                <span>Refund Records Trace</span>
              </h4>
              <span className="text-[10px] font-mono text-teal-300 font-bold">
                Total Refunded: {formatRupee(transaction.refundDetails.totalRefunded)}
              </span>
            </div>
            <div className="space-y-1 text-xs font-mono">
              {transaction.refundDetails.refunds?.map((ref, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2 rounded-xl bg-slate-900/60 border border-slate-800"
                >
                  <span className="text-slate-300">{ref.date} → {ref.destinationName}</span>
                  <span className="text-teal-300 font-bold">+{formatRupee(ref.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 7. Scheduled Commitment & Occurrence Trace (Task 11) */}
        {(transaction.recurringCommitmentId || transaction.scheduledEventId || transaction.financialCalendarEventId) && (
          <div className="p-4 rounded-2xl bg-cyan-950/20 border border-cyan-800/40 space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-cyan-300 uppercase tracking-wider font-heading flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                <span>Scheduled Commitment Trace</span>
              </h4>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-cyan-950/90 border border-cyan-700/60 text-cyan-300">
                Originating Occurrence
              </span>
            </div>
            <div className="space-y-1.5 text-xs font-mono text-slate-300 p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
              {transaction.recurringCommitmentId && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Commitment ID:</span>
                  <span className="text-cyan-300 font-semibold">{transaction.recurringCommitmentId}</span>
                </div>
              )}
              {transaction.scheduledEventId && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Scheduled Event ID:</span>
                  <span className="text-slate-200">{transaction.scheduledEventId}</span>
                </div>
              )}
              {transaction.occurrenceDate && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Scheduled Occurrence Date:</span>
                  <span className="text-amber-300 font-semibold">{transaction.occurrenceDate}</span>
                </div>
              )}
              {transaction.financialCalendarEventId && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Financial Calendar ID:</span>
                  <span className="text-slate-200">{transaction.financialCalendarEventId}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 8. Financial Goal Contribution Trace (Task 13) */}
        {transaction.goalContributionDetails && (
          <div className="p-4 rounded-2xl bg-emerald-950/20 border border-emerald-800/40 space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-emerald-300 uppercase tracking-wider font-heading flex items-center gap-2">
                <Target className="w-3.5 h-3.5 text-emerald-400 stroke-[2.5]" />
                <span>Financial Goal Allocation Trace</span>
              </h4>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-950/90 border border-emerald-700/60 text-emerald-300">
                Goal Linkage
              </span>
            </div>

            <div className="space-y-1.5 text-xs font-mono text-slate-300 p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Target Goal:</span>
                <span className="text-emerald-300 font-bold">{transaction.goalContributionDetails.goalName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Goal Reference ID:</span>
                <span className="text-slate-300 font-semibold">{transaction.goalContributionDetails.goalId}</span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-slate-800">
                <span className="text-slate-400">Attributed Contribution:</span>
                <span className="text-emerald-400 font-black">+{formatRupee(transaction.goalContributionDetails.contributionAmount)}</span>
              </div>
              {transaction.amount > transaction.goalContributionDetails.contributionAmount && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Unallocated Income Remainder:</span>
                  <span className="text-slate-300 font-bold">
                    {formatRupee(transaction.amount - transaction.goalContributionDetails.contributionAmount)}
                  </span>
                </div>
              )}
              {transaction.goalContributionDetails.notes && (
                <div className="flex items-start justify-between pt-1 border-t border-slate-800 text-[11px]">
                  <span className="text-slate-400">Notes:</span>
                  <span className="text-slate-300 text-right">{transaction.goalContributionDetails.notes}</span>
                </div>
              )}
            </div>

            <div className="p-2.5 rounded-xl bg-slate-900/50 border border-slate-800 text-[11px] text-slate-400 flex items-start gap-2">
              <Info className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong>Accounting Safety:</strong> Goal allocation is metadata progress attribution. Real money movement is recorded once (+{formatRupee(transaction.amount)} to {transaction.paymentSourceName || 'Account'}). Net Worth is governed by Cashflow ledger with zero duplicate transactions.
              </span>
            </div>
          </div>
        )}

        {/* 9. Investment & SIP Contribution Trace (Task 14) */}
        {(transaction.type === 'INVESTMENT' || transaction.investmentDetails) && (
          <div className="p-4 rounded-2xl bg-indigo-950/20 border border-indigo-800/40 space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-indigo-300 uppercase tracking-wider font-heading flex items-center gap-2">
                <Coins className="w-3.5 h-3.5 text-indigo-400 stroke-[2.5]" />
                <span>Investment &amp; SIP Contribution Trace</span>
              </h4>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-indigo-950/90 border border-indigo-700/60 text-indigo-300">
                Asset Allocation
              </span>
            </div>

            <div className="space-y-1.5 text-xs font-mono text-slate-300 p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Destination Holding:</span>
                <span className="text-indigo-300 font-bold">
                  {transaction.investmentDetails?.investmentName || transaction.destinationName || 'Investment Holding'}
                </span>
              </div>
              {transaction.investmentDetails?.investmentId && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Holding ID:</span>
                  <span className="text-slate-300 font-semibold">{transaction.investmentDetails.investmentId}</span>
                </div>
              )}
              {transaction.investmentDetails?.investmentType && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Asset Class:</span>
                  <span className="text-slate-200 uppercase">{transaction.investmentDetails.investmentType}</span>
                </div>
              )}
              {transaction.investmentDetails?.sipId && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Linked SIP Mandate:</span>
                  <span className="text-cyan-300 font-bold">SIP #{transaction.investmentDetails.sipId}</span>
                </div>
              )}
              <div className="flex items-center justify-between pt-1 border-t border-slate-800">
                <span className="text-slate-400">Contribution Capital:</span>
                <span className="text-indigo-400 font-black">{formatRupee(transaction.investmentDetails?.amount || transaction.amount)}</span>
              </div>
              {transaction.investmentDetails?.purchaseNav && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Recorded NAV:</span>
                  <span className="text-slate-300">₹{transaction.investmentDetails.purchaseNav}</span>
                </div>
              )}
              {transaction.investmentDetails?.unitsPurchased && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Units Allotted:</span>
                  <span className="text-cyan-300">{transaction.investmentDetails.unitsPurchased} units</span>
                </div>
              )}
            </div>

            <div className="p-2.5 rounded-xl bg-slate-900/50 border border-slate-800 text-[11px] text-slate-300 flex items-start gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
              <span>
                <strong>Double-Entry Invariance Proof:</strong> Source account balance reduced (−{formatRupee(transaction.amount)}) and investment portfolio cost basis increased (+{formatRupee(transaction.amount)}). Net Worth is strictly invariant (₹0 change) and operating expense impact is ₹0.
              </span>
            </div>
          </div>
        )}

        {/* 10. Balance History Changes Trace */}
        {linkedBalanceHistories.length > 0 && (
          <div className="p-4 rounded-2xl bg-[#090f1e] border border-slate-800 space-y-2.5">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-heading flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-cyan-400" />
              <span>Balance History Snapshots ({linkedBalanceHistories.length})</span>
            </h4>
            <div className="space-y-1.5 font-mono text-xs">
              {linkedBalanceHistories.map((bh, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-white font-semibold flex items-center gap-1.5">
                      <span>{bh.entityName}</span>
                      <span className="text-[10px] text-slate-500 uppercase">({bh.entityType})</span>
                    </div>
                    <div className="text-[10.5px] text-slate-400">
                      Previous: {formatRupee(bh.previousBalance)} → New: {formatRupee(bh.newBalance)}
                    </div>
                  </div>
                  <div
                    className={cn(
                      'text-sm font-bold',
                      bh.changeAmount >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    )}
                  >
                    {bh.changeAmount >= 0 ? `+${formatRupee(bh.changeAmount)}` : `−${formatRupee(Math.abs(bh.changeAmount))}`}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 8. Raw Audit Payload Inspector (Collapsible) */}
        <div className="rounded-2xl border border-slate-800 bg-[#080d19] overflow-hidden">
          <button
            type="button"
            onClick={() => setIsRawJsonExpanded(!isRawJsonExpanded)}
            className="w-full p-3.5 flex items-center justify-between text-xs font-bold text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <FileText className="w-3.5 h-3.5 text-cyan-400" />
              <span className="font-heading">Raw Audit JSON Payload</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono text-slate-500">
                {isRawJsonExpanded ? 'Hide' : 'Expand'}
              </span>
              {isRawJsonExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </div>
          </button>

          {isRawJsonExpanded && (
            <div className="p-3 border-t border-slate-800 bg-[#050913] relative">
              <button
                type="button"
                onClick={handleCopyJson}
                className="absolute top-4 right-4 py-1 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-mono flex items-center gap-1 cursor-pointer transition-colors"
              >
                {copiedJson ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedJson ? 'Copied' : 'Copy JSON'}</span>
              </button>
              <pre className="text-[10px] font-mono text-slate-300 max-h-56 overflow-auto leading-relaxed">
                {JSON.stringify(
                  {
                    id: transaction.id,
                    type: transaction.type,
                    amount: transaction.amount,
                    date: transaction.date,
                    paymentSourceType: transaction.paymentSourceType,
                    paymentSourceId: transaction.paymentSourceId,
                    destinationType: transaction.destinationType,
                    destinationId: transaction.destinationId,
                    splitDetails: transaction.splitDetails,
                    cashbackDetails: transaction.cashbackDetails,
                    refundDetails: transaction.refundDetails,
                    linkedTransferId: transaction.linkedTransferId,
                    linkedPaymentId: transaction.linkedPaymentId,
                    recurringCommitmentId: transaction.recurringCommitmentId,
                    scheduledEventId: transaction.scheduledEventId,
                    occurrenceDate: transaction.occurrenceDate,
                    financialCalendarEventId: transaction.financialCalendarEventId,
                    goalContributionDetails: transaction.goalContributionDetails,
                    createdAt: transaction.createdAt,
                    linkedAuditEventsCount: linkedAuditEvents.length,
                    linkedBalanceHistoriesCount: linkedBalanceHistories.length,
                  },
                  null,
                  2
                )}
              </pre>
            </div>
          )}
        </div>

        {/* Close & Copy Action Buttons */}
        <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
          {onCopyTransaction && (
            <button
              type="button"
              id="inspector-footer-copy-btn"
              onClick={() => {
                onClose();
                onCopyTransaction(transaction);
              }}
              className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer font-heading shadow-md"
              title="Copy this transaction as a new prefilled entry for today"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Transaction</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className={cn(
              "py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition-colors cursor-pointer font-heading",
              onCopyTransaction ? "flex-1" : "w-full"
            )}
          >
            Close Inspector
          </button>
        </div>
      </div>
    </Modal>
  );
};
