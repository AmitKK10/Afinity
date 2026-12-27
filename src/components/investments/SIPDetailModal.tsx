import React from 'react';
import {
  X,
  Calendar,
  Landmark,
  Pause,
  Play,
  Edit3,
  Trash2,
  ArrowRightLeft,
  Coins,
  Info,
} from 'lucide-react';
import { SIPRecord, SIPSafetyEvaluation } from '../../types';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { formatRupee } from '../../utils/formatters';
import { formatDeductionDay } from '../../utils/sipDateUtils';
import { cn } from '../../utils/cn';

interface SIPDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  sip: SIPRecord | null;
  safetyEval?: SIPSafetyEvaluation | null;
  onEdit: (sip: SIPRecord) => void;
  onToggleStatus: (sip: SIPRecord) => void;
  onDelete: (sip: SIPRecord) => void;
  onTransferFunds?: (bankId?: string) => void;
  onRecordContribution?: (sip: SIPRecord) => void;
}

export const SIPDetailModal: React.FC<SIPDetailModalProps> = ({
  isOpen,
  onClose,
  sip,
  safetyEval,
  onEdit,
  onToggleStatus,
  onDelete,
  onTransferFunds,
  onRecordContribution,
}) => {
  if (!isOpen || !sip) return null;

  const isActive = sip.sipStatus === 'active';
  const isShortfall = safetyEval?.safetyStatus === 'CRITICAL_INSUFFICIENT';
  const isAtRisk = safetyEval?.safetyStatus === 'AT_RISK';
  const installmentAmount = Number(sip.amount || 0);
  const bankBalance = safetyEval?.bankCurrentBalance ?? safetyEval?.availableBalance;

  const calculatedShortfall =
    safetyEval?.shortfall && safetyEval.shortfall > 0
      ? safetyEval.shortfall
      : bankBalance !== undefined
      ? Math.max(0, installmentAmount - bankBalance)
      : 0;

  const remainingBuffer =
    bankBalance !== undefined ? Math.max(0, bankBalance - installmentAmount) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--color-bg-overlay)] backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        id="sip-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-label={sip.fundName}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 sm:px-6 border-b border-[var(--color-divider)] flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-strong)] flex items-center justify-center text-[var(--color-accent-primary-hover)] shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-display font-medium text-[var(--color-text-primary)] leading-snug break-words">
                {sip.fundName}
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)] mt-1">
                <span className={isActive ? 'text-[var(--color-positive)] font-semibold' : ''}>
                  {isActive ? 'Active schedule' : 'Paused schedule'}
                </span>
                <span>·</span>
                <span className="capitalize">{sip.frequency || 'Monthly'}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[40px] min-w-[40px] rounded-xl text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6 space-y-4">
          {/* Installment Summary */}
          <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-3">
            <div>
              <span className="text-[10px] uppercase tracking-[0.14em] text-[var(--color-text-dim)] block">
                Scheduled Installment
              </span>
              <MoneyDisplay amount={sip.amount} size="xl" className="font-semibold mt-0.5" />
            </div>
            <div className="text-right">
              <span className="text-[10px] uppercase tracking-[0.14em] text-[var(--color-text-dim)] block">
                Debit Day
              </span>
              <span className="text-sm font-semibold text-[var(--color-text-primary)] tabular-nums mt-0.5 block">
                {formatDeductionDay(sip.deductionDay)}
              </span>
            </div>
          </div>

          {/* Payment Safety Summary */}
          <div
            className={cn(
              'p-4 rounded-xl border space-y-3',
              !isActive
                ? 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)]'
                : isShortfall
                ? 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)]'
                : isAtRisk
                ? 'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)]'
                : 'bg-[var(--color-positive-soft)] border-[var(--color-positive-border)]'
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-secondary)]">
                Payment Readiness
              </span>
              <span className="text-xs font-semibold text-[var(--color-text-primary)]">
                {!isActive
                  ? 'Paused'
                  : isShortfall
                  ? 'Shortfall'
                  : isAtRisk
                  ? 'Low Buffer'
                  : 'Funded'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs tabular-nums">
              <div>
                <span className="text-[10px] text-[var(--color-text-muted)] block">
                  Next Scheduled Date
                </span>
                <span className="font-semibold text-[var(--color-text-primary)]">
                  {safetyEval?.nextDeductionFormatted || 'Not scheduled'}
                </span>
                {safetyEval?.relativeDaysLabel && (
                  <span className="text-[10px] text-[var(--color-text-muted)] block">
                    {safetyEval.relativeDaysLabel}
                  </span>
                )}
              </div>

              <div className="text-right">
                <span className="text-[10px] text-[var(--color-text-muted)] block">
                  Local Bank Balance
                </span>
                <span className="font-semibold text-[var(--color-text-primary)]">
                  {bankBalance !== undefined ? formatRupee(bankBalance) : 'N/A'}
                </span>
                {isShortfall && calculatedShortfall > 0 && (
                  <span className="text-[10px] text-[var(--color-negative)] font-semibold block">
                    Shortfall −{formatRupee(calculatedShortfall)}
                  </span>
                )}
                {isAtRisk && (
                  <span className="text-[10px] text-[var(--color-warning)] font-semibold block">
                    Buffer +{formatRupee(remainingBuffer)}
                  </span>
                )}
              </div>
            </div>

            {(isShortfall || isAtRisk) && onTransferFunds && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onTransferFunds(safetyEval?.bankAccountId || sip.bankAccountId);
                }}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-strong)] text-[var(--color-text-primary)] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>
                  {isShortfall ? 'Transfer Funds to Cover Shortfall' : 'Top Up Buffer'}
                </span>
              </button>
            )}
          </div>

          {/* Mandate Details */}
          <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-2.5 text-xs">
            <div className="flex items-center gap-2 pb-2 border-b border-[var(--color-divider)]">
              <Landmark className="w-4 h-4 text-[var(--color-text-dim)] shrink-0" />
              <div className="min-w-0">
                <div className="font-semibold text-[var(--color-text-primary)] truncate">
                  {safetyEval?.bankDisplayName || sip.bankName || 'No bank linked'}
                </div>
                <div className="text-[11px] text-[var(--color-text-dim)] tabular-nums">
                  {safetyEval?.bankAccountNumberMasked || sip.accountNumberMasked || 'Unlinked'}
                </div>
              </div>
            </div>

            <div className="flex justify-between gap-2">
              <span className="text-[var(--color-text-dim)]">Category</span>
              <span className="text-[var(--color-text-secondary)]">
                {sip.category || 'Mutual Fund'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--color-text-dim)]">Platform</span>
              <span className="text-[var(--color-text-secondary)]">
                {sip.platform || 'Direct'}
              </span>
            </div>
            {sip.folioNumber && (
              <div className="flex justify-between gap-2">
                <span className="text-[var(--color-text-dim)]">Folio</span>
                <span className="text-[var(--color-text-primary)] tabular-nums font-medium">
                  {sip.folioNumber}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-[var(--color-text-dim)]">Record Created</span>
              <span className="text-[var(--color-text-secondary)] tabular-nums">
                {new Date(sip.createdAt).toLocaleDateString('en-IN')}
              </span>
            </div>

            <div className="flex items-start gap-2 pt-2 border-t border-[var(--color-divider)] text-[11px] text-[var(--color-text-dim)]">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                Mandate type: Local tracking record (not verified with NPCI or bank servers).
              </span>
            </div>

            {sip.notes && (
              <p className="pt-2 border-t border-[var(--color-divider)] text-[var(--color-text-secondary)] italic">
                "{sip.notes}"
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-[var(--color-divider)] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onDelete(sip);
            }}
            className="min-h-[42px] px-3 rounded-xl border border-[var(--color-negative-border)] bg-[var(--color-negative-soft)] text-[var(--color-negative)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {onRecordContribution && isActive && (
              <button
                type="button"
                id={`btn-detail-record-sip-${sip.id}`}
                onClick={() => {
                  onClose();
                  onRecordContribution(sip);
                }}
                className="min-h-[42px] px-3.5 rounded-xl bg-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-hover)] text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Coins className="w-3.5 h-3.5" />
                <span>Record</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onToggleStatus(sip);
                onClose();
              }}
              className="min-h-[42px] px-3.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-[var(--color-text-primary)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isActive ? 'Pause' : 'Resume'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(sip);
              }}
              className="min-h-[42px] px-3.5 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
