import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  Coins,
  Copy,
  Gift,
  Hash,
  Pencil,
  RotateCcw,
  SearchCode,
  ShieldCheck,
  Target,
  Trash2,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import type {
  AuditEvent,
  BalanceHistoryRecord,
  CashflowTransaction,
  KhatabookEntry,
} from '../../types';
import { formatExactRupee, formatRupee } from '../../utils/formatters';
import { getTransactionVisualMeta } from '../../utils/cashflowDisplayPrefs';
import { computeProportionalAllocation, getPersonMonogram } from '../../utils/khatabookStudio';

interface TransactionAuditInspectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  transaction: CashflowTransaction | null;
  auditEvents?: AuditEvent[];
  balanceHistory?: BalanceHistoryRecord[];
  khatabookEntries?: KhatabookEntry[];
  onCopyTransaction?: (tx: CashflowTransaction) => void;
  onCopyDetails?: (tx: CashflowTransaction) => void;
  onCopyAmount?: (tx: CashflowTransaction) => void;
  onFindSimilar?: (tx: CashflowTransaction) => void;
  onRefundTransaction?: (tx: CashflowTransaction) => void;
  onEditTrackingOnly?: (tx: CashflowTransaction) => void;
  onDeleteTrackingOnly?: (tx: CashflowTransaction) => void;
}

export const TransactionAuditInspectorModal: React.FC<TransactionAuditInspectorModalProps> = ({
  isOpen,
  onClose,
  transaction,
  auditEvents = [],
  balanceHistory = [],
  khatabookEntries = [],
  onCopyTransaction,
  onCopyDetails,
  onCopyAmount,
  onFindSimilar,
  onRefundTransaction,
  onEditTrackingOnly,
  onDeleteTrackingOnly,
}) => {
  const [copiedJson, setCopiedJson] = useState(false);
  const [isRawJsonExpanded, setIsRawJsonExpanded] = useState(false);

  if (!transaction) return null;

  const meta = getTransactionVisualMeta(transaction);
  const isTrackingOnly = transaction.balanceImpactMode === 'TRACKING_ONLY';
  const canRefund =
    transaction.type === 'EXPENSE' &&
    !isTrackingOnly &&
    (transaction.refundDetails ? transaction.refundDetails.remainingRefundable > 0 : true);

  const linkedBalanceHistories = balanceHistory.filter((bh) => {
    const isSource = bh.entityId === transaction.paymentSourceId;
    const isDest = transaction.destinationId && bh.entityId === transaction.destinationId;
    const dateMatch =
      bh.timestamp.startsWith(transaction.date) ||
      bh.timestamp.startsWith((transaction.createdAt || '').slice(0, 10));
    return (isSource || isDest) && dateMatch;
  });

  const linkedAuditEvents = auditEvents.filter((ae) => {
    const isEntity =
      ae.entityId === transaction.id ||
      ae.entityId === transaction.paymentSourceId ||
      (transaction.destinationId && ae.entityId === transaction.destinationId) ||
      (transaction.linkedTransferId && ae.entityId === transaction.linkedTransferId) ||
      (transaction.linkedPaymentId && ae.entityId === transaction.linkedPaymentId);

    const metaMatch =
      ae.metadata &&
      (ae.metadata.cashflowTransactionId === transaction.id ||
        ae.metadata.transactionId === transaction.id ||
        ae.metadata.transferId === transaction.linkedTransferId);

    return isEntity || metaMatch;
  });

  const linkedSplitEntries = transaction.isSplit
    ? khatabookEntries.filter((k) => k.cashflowTransactionId === transaction.id)
    : [];

  const getNetWorthImpact = () => {
    if (isTrackingOnly) {
      return {
        label: '₹0 (Tracking Only)',
        desc:
          transaction.source === 'MONEY_MANAGER'
            ? 'Historical Money Manager import recorded in Tracking-Only mode. Included in Cashflow reports with zero impact on existing account balances or Net Worth.'
            : 'Recorded in Tracking-Only mode. Included in Cashflow reports with zero impact on live account balances or Net Worth.',
        color: 'var(--color-warning)',
        soft: 'var(--color-warning-soft)',
        border: 'var(--color-warning-border)',
      };
    }
    switch (transaction.type) {
      case 'TRANSFER':
        return {
          label: '₹0 Change',
          desc: 'Internal money movement between own accounts (Asset to Asset).',
          color: 'var(--color-accent-primary)',
          soft: 'var(--color-accent-primary-soft)',
          border: 'var(--color-border-strong)',
        };
      case 'CARD_PAYMENT':
        return {
          label: '₹0 Change',
          desc: 'Credit card liability reduction offset by liquid asset reduction.',
          color: 'var(--color-accent-primary)',
          soft: 'var(--color-accent-primary-soft)',
          border: 'var(--color-border-strong)',
        };
      case 'INVESTMENT':
        return {
          label: '₹0 Change (Neutral)',
          desc: 'Asset-to-Asset capital conversion into portfolio holdings. Excluded from living expenses.',
          color: 'var(--color-accent-primary)',
          soft: 'var(--color-accent-primary-soft)',
          border: 'var(--color-border-strong)',
        };
      case 'INCOME':
        return {
          label: formatRupee(transaction.amount, { showSign: true }),
          desc: 'Liquid asset increase resulting in direct Net Worth expansion.',
          color: 'var(--color-positive)',
          soft: 'var(--color-positive-soft)',
          border: 'var(--color-positive-border)',
        };
      case 'EXPENSE':
      default:
        return {
          label: formatRupee(-transaction.amount, { showSign: true }),
          desc: transaction.isSplit
            ? `Your personal expense share (${formatRupee(transaction.amount)}). Participant shares tracked separately as receivables.`
            : 'Outflow reducing account asset or increasing credit card liability.',
          color: 'var(--color-negative)',
          soft: 'var(--color-negative-soft)',
          border: 'var(--color-negative-border)',
        };
    }
  };

  const impact = getNetWorthImpact();

  const handleCopyJson = () => {
    const payload = {
      transaction,
      netWorthImpact: impact,
      linkedAuditEvents,
      linkedBalanceHistories,
    };
    navigator.clipboard?.writeText(JSON.stringify(payload, null, 2));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2000);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2.5" data-ui-v2="true">
          <div className="w-9 h-9 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-center text-[var(--color-accent-primary)] shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-[var(--color-text-primary)] font-heading leading-tight">
              Transaction Receipt &amp; Audit
            </h3>
            <p className="text-[11px] text-[var(--color-text-muted)]">
              Traceability, provenance &amp; ledger impact
            </p>
          </div>
        </div>
      }
      size="lg"
    >
      <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1" data-ui-v2="true">
        {/* Editorial Receipt Header */}
        <div className="p-5 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium">
                <span style={{ color: meta.colorVar }} className="uppercase tracking-wider">
                  {meta.label}
                </span>
                {transaction.categoryName && (
                  <>
                    <span className="text-[var(--color-text-dim)]">·</span>
                    <span className="text-[var(--color-text-secondary)]">
                      {transaction.categoryName}
                      {transaction.subcategoryName ? ` › ${transaction.subcategoryName}` : ''}
                    </span>
                  </>
                )}
                {isTrackingOnly && (
                  <>
                    <span className="text-[var(--color-text-dim)]">·</span>
                    <span style={{ color: 'var(--color-warning)' }}>Tracking Only</span>
                  </>
                )}
                {transaction.source === 'MONEY_MANAGER' && (
                  <>
                    <span className="text-[var(--color-text-dim)]">·</span>
                    <span className="text-[var(--color-accent-primary)]">Money Manager</span>
                  </>
                )}
              </div>
              <h4 className="font-heading text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] break-words">
                {transaction.merchant || transaction.description || transaction.subcategoryName || transaction.categoryName || 'Transaction Record'}
              </h4>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--color-text-muted)] af-tabular-num">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{transaction.date}</span>
                </span>
                {transaction.sourceTime && <span>{transaction.sourceTime}</span>}
                <span className="truncate max-w-[200px] font-mono text-[11px]">ID: {transaction.id}</span>
              </div>
            </div>

            <div className="sm:text-right shrink-0">
              <div className="text-[11px] uppercase tracking-wider text-[var(--color-text-dim)] font-medium">
                Amount
              </div>
              <div
                className="font-heading text-2xl sm:text-3xl font-semibold af-tabular-num mt-0.5"
                style={{ color: meta.colorVar }}
              >
                {meta.signPrefix}
                {formatRupee(transaction.amount)}
              </div>
            </div>
          </div>

          {/* Account Flow */}
          <div className="pt-3 border-t border-[var(--color-divider)] flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-secondary)]">
            <span className="font-medium text-[var(--color-text-primary)]">
              {transaction.sourceAccountName || transaction.paymentSourceName || 'Unknown source'}
            </span>
            {(transaction.destinationName || transaction.sourceToAccountName) && (
              <>
                <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--color-text-dim)]" />
                <span className="font-medium text-[var(--color-text-primary)]">
                  {transaction.sourceToAccountName || transaction.destinationName}
                </span>
              </>
            )}
          </div>

          {(transaction.notes || transaction.sourceNote) && (
            <div className="pt-3 border-t border-[var(--color-divider)] text-xs text-[var(--color-text-secondary)]">
              <span className="text-[var(--color-text-dim)] font-medium mr-1.5">Notes:</span>
              <span>{transaction.notes || transaction.sourceNote}</span>
            </div>
          )}
        </div>

        {/* Net Worth Impact Callout */}
        <div
          className="p-4 rounded-xl border space-y-1"
          style={{
            backgroundColor: impact.soft,
            borderColor: impact.border,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
              Net Worth Impact
            </span>
            <span className="font-heading text-sm font-semibold af-tabular-num" style={{ color: impact.color }}>
              {impact.label}
            </span>
          </div>
          <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">{impact.desc}</p>
        </div>

        {/* Contextual Actions Row */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-2">
            {onCopyDetails && (
              <button
                type="button"
                id="inspector-copy-details-btn"
                onClick={() => onCopyDetails(transaction)}
                className="af-btn-secondary min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ClipboardCopy className="w-3.5 h-3.5" />
                <span>Copy Details</span>
              </button>
            )}
            {onCopyAmount && (
              <button
                type="button"
                id="inspector-copy-amount-btn"
                onClick={() => onCopyAmount(transaction)}
                className="af-btn-secondary min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Hash className="w-3.5 h-3.5" />
                <span>Copy Amount</span>
              </button>
            )}
            {onFindSimilar && (
              <button
                type="button"
                id="inspector-find-similar-btn"
                onClick={() => {
                  onClose();
                  onFindSimilar(transaction);
                }}
                className="af-btn-secondary min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <SearchCode className="w-3.5 h-3.5" />
                <span>Find Similar</span>
              </button>
            )}
            {onCopyTransaction && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onCopyTransaction(transaction);
                }}
                className="af-btn-secondary min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Duplicate</span>
              </button>
            )}
            {canRefund && onRefundTransaction && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRefundTransaction(transaction);
                }}
                className="af-btn-secondary min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" style={{ color: 'var(--color-positive)' }} />
                <span>Record Refund</span>
              </button>
            )}
            {isTrackingOnly && onEditTrackingOnly && (
              <button
                type="button"
                id="inspector-edit-tracking-btn"
                onClick={() => {
                  onClose();
                  onEditTrackingOnly(transaction);
                }}
                className="af-btn-secondary min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                <span>Edit Transaction</span>
              </button>
            )}
            {isTrackingOnly && onDeleteTrackingOnly && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onDeleteTrackingOnly(transaction);
                }}
                className="min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-negative-soft)',
                  borderColor: 'var(--color-negative-border)',
                  color: 'var(--color-negative)',
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            )}
          </div>
          {!isTrackingOnly && (
            <p className="text-[11px] text-[var(--color-text-muted)] leading-relaxed">
              Direct field editing is restricted on Linked Accounting records to protect live bank, wallet, and credit card balances.
              {canRefund ? ' Use Record Refund to adjust this outflow safely.' : ' Use authoritative reversal workflows if adjustments are required.'}
            </p>
          )}
        </div>

        {/* Money Manager Provenance */}
        {transaction.source === 'MONEY_MANAGER' && (
          <div className="p-4 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] space-y-2 text-xs">
            <h5 className="af-editorial-eyebrow text-[var(--color-accent-primary)]">
              Money Manager Provenance
            </h5>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 af-tabular-num">
              {transaction.importBatchId && (
                <div>
                  <dt className="text-[11px] text-[var(--color-text-dim)]">Import Batch ID</dt>
                  <dd className="font-mono text-[11px] text-[var(--color-text-primary)] truncate">{transaction.importBatchId}</dd>
                </div>
              )}
              {transaction.sourceTransactionType && (
                <div>
                  <dt className="text-[11px] text-[var(--color-text-dim)]">Original Type</dt>
                  <dd className="text-[var(--color-text-primary)]">{transaction.sourceTransactionType}</dd>
                </div>
              )}
              {transaction.sourceCategoryName && (
                <div>
                  <dt className="text-[11px] text-[var(--color-text-dim)]">Original Category</dt>
                  <dd className="text-[var(--color-text-primary)]">
                    {transaction.sourceCategoryName}
                    {transaction.sourceSubcategoryName ? ` › ${transaction.sourceSubcategoryName}` : ''}
                  </dd>
                </div>
              )}
              {transaction.sourceAccountName && (
                <div>
                  <dt className="text-[11px] text-[var(--color-text-dim)]">Original Account</dt>
                  <dd className="text-[var(--color-text-primary)]">{transaction.sourceAccountName}</dd>
                </div>
              )}
              {transaction.sourceFingerprint && (
                <div className="sm:col-span-2">
                  <dt className="text-[11px] text-[var(--color-text-dim)]">Duplicate Protection Fingerprint</dt>
                  <dd className="font-mono text-[10.5px] text-[var(--color-text-muted)] break-all">
                    {transaction.sourceFingerprint}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        )}

        {/* Smart Split Visual Receipt (UI 11) */}
        {transaction.isSplit && transaction.splitDetails && (() => {
          const totalBill = transaction.splitDetails.totalAmount || 0;
          const myShare = transaction.splitDetails.myShare || 0;
          const allocation = computeProportionalAllocation({
            totalAmount: totalBill,
            myShare,
            participants: linkedSplitEntries.map((kb) => ({
              id: kb.id,
              name: kb.personName,
              share: kb.originalAmount || 0,
            })),
          });
          const totalRecovered = linkedSplitEntries.reduce(
            (sum, kb) => sum + Math.max(0, (kb.paidAmount ?? (kb.originalAmount - kb.remainingAmount)) || 0),
            0
          );
          const totalRemaining = linkedSplitEntries.reduce(
            (sum, kb) => sum + Math.max(0, kb.remainingAmount || 0),
            0
          );
          return (
            <div className="p-4 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h5 className="af-editorial-eyebrow text-[var(--color-text-muted)]">
                  Smart Split Breakdown
                </h5>
                <span className="text-[11px] af-tabular-num text-[var(--color-text-secondary)]">
                  Bill: <strong className="text-[var(--color-text-primary)]">{formatRupee(totalBill)}</strong>
                </span>
              </div>

              {allocation.hasValidTotal && allocation.segments.length > 0 && (
                <div className="space-y-1.5">
                  <div
                    className="w-full h-2.5 rounded-full overflow-hidden flex bg-[var(--color-bg-subtle)]"
                    role="img"
                    aria-label="Shared expense allocation bar"
                  >
                    {allocation.segments.map((seg) => (
                      <div
                        key={seg.id}
                        className="h-full first:rounded-l-full last:rounded-r-full"
                        style={{
                          width: `${Math.max(2, Math.min(100, seg.percentage))}%`,
                          backgroundColor: seg.toneVar,
                        }}
                        title={`${seg.label}: ${formatRupee(seg.amount)} (${seg.percentage.toFixed(1)}%)`}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap justify-between gap-2 text-[10.5px] af-tabular-num text-[var(--color-text-muted)]">
                    <span>
                      Your Share: <strong style={{ color: 'var(--color-positive)' }}>{formatRupee(myShare)}</strong>
                    </span>
                    {linkedSplitEntries.length > 0 && (
                      <span>
                        Recovered: <strong style={{ color: 'var(--color-positive)' }}>{formatRupee(totalRecovered)}</strong> · Due: <strong style={{ color: totalRemaining > 0 ? 'var(--color-warning)' : 'var(--color-positive)' }}>{formatRupee(totalRemaining)}</strong>
                      </span>
                    )}
                  </div>
                </div>
              )}

              {linkedSplitEntries.length > 0 && (
                <div className="divide-y divide-[var(--color-divider)] pt-1">
                  {linkedSplitEntries.map((kb) => {
                    const orig = kb.originalAmount || 0;
                    const paid = Math.max(0, kb.paidAmount ?? (orig - (kb.remainingAmount || 0)));
                    const rem = Math.max(0, kb.remainingAmount || 0);
                    const pct = orig > 0 ? Math.min(100, Math.round((paid / orig) * 100)) : 0;
                    return (
                      <div key={kb.id} className="py-2 space-y-1.5 af-tabular-num">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-6 h-6 rounded-full bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-center text-[10px] font-bold text-[var(--color-accent-primary)] shrink-0"
                              aria-hidden="true"
                            >
                              {getPersonMonogram(kb.personName)}
                            </span>
                            <span className="text-[var(--color-text-primary)] font-medium truncate">
                              {kb.personName}
                            </span>
                          </div>
                          <span
                            className="shrink-0 font-medium"
                            style={{ color: kb.isSettled || rem === 0 ? 'var(--color-positive)' : 'var(--color-warning)' }}
                          >
                            {formatRupee(orig)} · {kb.isSettled || rem === 0 ? 'Settled' : `${formatRupee(rem)} due`}
                          </span>
                        </div>
                        <div className="h-1 w-full rounded-full bg-[var(--color-bg-subtle)] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: pct >= 100 ? 'var(--color-positive)' : 'var(--color-info)',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {/* Cashback Section */}
        {transaction.cashbackDetails?.enabled && transaction.cashbackDetails.amount > 0 && (
          <div className="p-4 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Gift className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />
              <span className="text-[var(--color-text-primary)] font-medium truncate">
                Cashback credited to {transaction.cashbackDetails.destinationName || 'account'}
              </span>
            </div>
            <span className="font-semibold af-tabular-num shrink-0" style={{ color: 'var(--color-positive)' }}>
              +{formatRupee(transaction.cashbackDetails.amount)}
            </span>
          </div>
        )}

        {/* Refund Section */}
        {transaction.refundDetails && transaction.refundDetails.totalRefunded > 0 && (
          <div className="p-4 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="af-editorial-eyebrow text-[var(--color-text-muted)]">Refund History</span>
              <span className="font-semibold af-tabular-num" style={{ color: 'var(--color-positive)' }}>
                {formatRupee(transaction.refundDetails.totalRefunded)} refunded · {formatRupee(transaction.refundDetails.remainingRefundable)} left
              </span>
            </div>
            <div className="divide-y divide-[var(--color-divider)]">
              {transaction.refundDetails.refunds.map((ref, i) => (
                <div key={ref.id || i} className="py-1.5 flex items-center justify-between gap-2 af-tabular-num">
                  <span className="text-[var(--color-text-secondary)]">
                    {ref.date} · {ref.destinationName || ref.destinationType}
                  </span>
                  <span className="font-semibold text-[var(--color-text-primary)]">{formatRupee(ref.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Investment & Goal Linkages */}
        {transaction.investmentDetails && (
          <div className="p-4 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Coins className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />
              <div className="min-w-0">
                <div className="font-semibold text-[var(--color-text-primary)] truncate">
                  {transaction.investmentDetails.investmentName || 'Linked Investment'}
                </div>
                {transaction.investmentDetails.unitsPurchased && (
                  <div className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                    {transaction.investmentDetails.unitsPurchased} units
                    {transaction.investmentDetails.purchaseNav ? ` @ ${formatExactRupee(transaction.investmentDetails.purchaseNav)}` : ''}
                  </div>
                )}
              </div>
            </div>
            {transaction.investmentDetails.sipId && (
              <span className="text-[11px] font-semibold text-[var(--color-accent-primary)] shrink-0">SIP</span>
            )}
          </div>
        )}

        {transaction.goalContributionDetails && (
          <div className="p-4 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Target className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />
              <span className="text-[var(--color-text-primary)] font-medium truncate">
                Linked to Goal: {transaction.goalContributionDetails.goalName || transaction.goalContributionDetails.goalId}
              </span>
            </div>
          </div>
        )}

        {/* Linked Audit Events & Balance History */}
        {(linkedBalanceHistories.length > 0 || linkedAuditEvents.length > 0) && (
          <div className="p-4 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] space-y-2.5 text-xs">
            <h5 className="af-editorial-eyebrow text-[var(--color-text-muted)]">
              Linked Ledger Trail ({linkedAuditEvents.length} events · {linkedBalanceHistories.length} snapshots)
            </h5>
            {linkedAuditEvents.slice(0, 6).map((ev) => (
              <div key={ev.id} className="flex items-center justify-between gap-2 text-[11px] af-tabular-num">
                <span className="font-medium text-[var(--color-text-primary)] truncate">{ev.type}</span>
                <span className="text-[var(--color-text-muted)] shrink-0">{ev.timestamp.slice(0, 19).replace('T', ' ')}</span>
              </div>
            ))}
          </div>
        )}

        {/* Collapsible Raw JSON */}
        <div className="rounded-xl border border-[var(--color-border-subtle)] overflow-hidden">
          <div className="px-3.5 py-2.5 bg-[var(--color-bg-subtle)] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setIsRawJsonExpanded((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
            >
              {isRawJsonExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>Raw Transaction Record</span>
            </button>
            <button
              type="button"
              onClick={handleCopyJson}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-accent-primary)] cursor-pointer"
            >
              {copiedJson ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedJson ? 'Copied' : 'Copy JSON'}</span>
            </button>
          </div>
          {isRawJsonExpanded && (
            <pre className="p-3 text-[10.5px] font-mono text-[var(--color-text-secondary)] bg-[var(--color-bg-elevated)] overflow-x-auto max-h-60">
              {JSON.stringify({ transaction, netWorthImpact: impact }, null, 2)}
            </pre>
          )}
        </div>
      </div>
    </Modal>
  );
};
