import React, { useState, useMemo } from 'react';
import {
  Landmark,
  Play,
  Pause,
  Pencil,
  Trash2,
  MoreVertical,
  Eye,
  ArrowRightLeft,
  Coins,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import { SIPRecord, SIPSafetyEvaluation, BankAccount } from '../../types';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { formatRupee } from '../../utils/formatters';
import { formatDeductionDay } from '../../utils/sipDateUtils';
import { cn } from '../../utils/cn';

interface SIPCardProps {
  sip: SIPRecord;
  safetyEval?: SIPSafetyEvaluation;
  bankAccounts?: BankAccount[];
  onEdit: (sip: SIPRecord) => void;
  onToggleStatus: (sip: SIPRecord) => void;
  onDelete: (sip: SIPRecord) => void;
  onViewDetails?: (sip: SIPRecord) => void;
  onTransferFunds?: (bankId?: string) => void;
  onRecordContribution?: (sip: SIPRecord) => void;
  className?: string;
}

export const SIPCard: React.FC<SIPCardProps> = ({
  sip,
  safetyEval,
  bankAccounts,
  onEdit,
  onToggleStatus,
  onDelete,
  onViewDetails,
  onTransferFunds,
  onRecordContribution,
  className,
}) => {
  const [showMenu, setShowMenu] = useState(false);
  const isActive = sip.sipStatus === 'active';
  const isStopped = !isActive;

  // Resolve linked bank account
  const linkedBank = useMemo(() => {
    if (!bankAccounts || bankAccounts.length === 0) return null;
    if (sip.bankAccountId) {
      const found = bankAccounts.find(
        (b) => b.id === sip.bankAccountId || (b.bankId && b.bankId === sip.bankAccountId)
      );
      if (found) return found;
    }
    if (sip.bankName) {
      const bName = sip.bankName.toLowerCase();
      const found = bankAccounts.find(
        (b) =>
          (b.institutionName && b.institutionName.toLowerCase() === bName) ||
          (b.bankName && b.bankName.toLowerCase() === bName) ||
          (b.displayName && b.displayName.toLowerCase() === bName)
      );
      if (found) return found;
    }
    return null;
  }, [bankAccounts, sip.bankAccountId, sip.bankName]);

  const bankName =
    safetyEval?.bankDisplayName ||
    safetyEval?.bankName ||
    linkedBank?.institutionName ||
    linkedBank?.displayName ||
    linkedBank?.bankName ||
    linkedBank?.name ||
    sip.bankName ||
    '';

  const maskedAccount =
    safetyEval?.bankAccountNumberMasked ||
    safetyEval?.accountNumberMasked ||
    linkedBank?.accountNumberMasked ||
    (linkedBank?.last4 ? `•••• ${linkedBank.last4}` : '') ||
    sip.accountNumberMasked ||
    '';

  const bankCurrentBalance =
    safetyEval?.bankCurrentBalance !== undefined
      ? safetyEval.bankCurrentBalance
      : safetyEval?.availableBalance !== undefined
      ? safetyEval.availableBalance
      : linkedBank?.balance !== undefined
      ? Number(linkedBank.balance)
      : undefined;

  const installmentAmount = Number(sip.amount || 0);
  const isNoBank = !bankName && !linkedBank;

  const hasShortfall =
    !isStopped &&
    !isNoBank &&
    (safetyEval?.safetyStatus === 'CRITICAL_INSUFFICIENT' ||
      (bankCurrentBalance !== undefined && bankCurrentBalance < installmentAmount));

  const isAtRisk =
    !isStopped &&
    !hasShortfall &&
    !isNoBank &&
    (safetyEval?.safetyStatus === 'AT_RISK' ||
      (bankCurrentBalance !== undefined && bankCurrentBalance < installmentAmount * 1.2));

  const calculatedShortfall =
    safetyEval?.shortfall && safetyEval.shortfall > 0
      ? safetyEval.shortfall
      : bankCurrentBalance !== undefined
      ? Math.max(0, installmentAmount - bankCurrentBalance)
      : 0;

  const remainingBuffer =
    bankCurrentBalance !== undefined ? Math.max(0, bankCurrentBalance - installmentAmount) : 0;

  const daysUntil = safetyEval?.daysUntil ?? safetyEval?.daysUntilDeduction;
  const nextDeductionFormatted =
    safetyEval?.nextDeductionFormatted ||
    safetyEval?.nextDeductionDate ||
    formatDeductionDay(sip.deductionDay);

  const countdownLabel =
    safetyEval?.relativeDaysLabel ||
    safetyEval?.relativeDateLabel ||
    (daysUntil !== undefined
      ? daysUntil === 0
        ? 'Due today'
        : daysUntil === 1
        ? 'Due tomorrow'
        : `In ${daysUntil} days`
      : 'Scheduled');

  const targetBankIdForTransfer = sip.bankAccountId || linkedBank?.id;
  const dayPadded = String(sip.deductionDay || 1).padStart(2, '0');

  const safetyMeta = (() => {
    if (isStopped) {
      return {
        label: 'Paused',
        tone: 'text-[var(--color-text-muted)] bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)]',
        icon: Pause,
      };
    }
    if (isNoBank) {
      return {
        label: 'No bank linked',
        tone: 'text-[var(--color-warning)] bg-[var(--color-warning-soft)] border-[var(--color-warning-border)]',
        icon: ShieldAlert,
      };
    }
    if (hasShortfall) {
      return {
        label: `Shortfall ${formatRupee(calculatedShortfall)}`,
        tone: 'text-[var(--color-negative)] bg-[var(--color-negative-soft)] border-[var(--color-negative-border)]',
        icon: AlertCircle,
      };
    }
    if (isAtRisk) {
      return {
        label: `Low buffer (+${formatRupee(remainingBuffer)})`,
        tone: 'text-[var(--color-warning)] bg-[var(--color-warning-soft)] border-[var(--color-warning-border)]',
        icon: AlertTriangle,
      };
    }
    return {
      label: 'Funded',
      tone: 'text-[var(--color-positive)] bg-[var(--color-positive-soft)] border-[var(--color-positive-border)]',
      icon: CheckCircle2,
    };
  })();

  const SafetyIcon = safetyMeta.icon;

  return (
    <article
      id={`sip-card-${sip.id}`}
      className={cn(
        'af-card rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors',
        isStopped && 'opacity-75',
        className
      )}
    >
      {/* Top Row: Day-of-Month Calendar Medallion + Full Wrapping Fund Name + Menu */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          {/* Serene Calendar Cadence Medallion (visually distinct from IPO monogram) */}
          <div
            className={cn(
              'w-12 rounded-xl border flex flex-col items-center justify-center py-1.5 shrink-0 tabular-nums',
              isStopped
                ? 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-dim)]'
                : hasShortfall
                ? 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)] text-[var(--color-negative)]'
                : 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-strong)] text-[var(--color-accent-primary-hover)]'
            )}
            aria-label={`Deduction day ${sip.deductionDay}`}
          >
            <span className="text-[9px] font-semibold uppercase tracking-[0.14em] opacity-80">
              Day
            </span>
            <span className="text-lg font-display font-medium leading-none mt-0.5">
              {dayPadded}
            </span>
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="text-[15px] font-display font-medium text-[var(--color-text-primary)] leading-snug break-words">
              {sip.fundName}
            </h3>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--color-text-muted)]">
              <span className="capitalize font-medium text-[var(--color-text-secondary)]">
                {sip.frequency || 'monthly'}
              </span>
              {sip.platform && (
                <>
                  <span>·</span>
                  <span>{sip.platform}</span>
                </>
              )}
              {sip.category && (
                <>
                  <span>·</span>
                  <span>{sip.category}</span>
                </>
              )}
              {sip.folioNumber && (
                <>
                  <span>·</span>
                  <span className="tabular-nums text-[var(--color-text-dim)]">
                    Folio {sip.folioNumber}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Overflow Action Menu */}
        <div className="relative shrink-0">
          <button
            type="button"
            id={`btn-sip-menu-${sip.id}`}
            onClick={() => setShowMenu((prev) => !prev)}
            className="min-h-[40px] min-w-[40px] rounded-xl text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] flex items-center justify-center transition-colors cursor-pointer"
            aria-label={`More actions for ${sip.fundName}`}
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {showMenu && (
            <>
              <div className="fixed inset-0 z-20" onClick={() => setShowMenu(false)} />
              <div className="absolute right-0 top-11 z-30 w-48 rounded-xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-2xl py-1 text-xs divide-y divide-[var(--color-divider)]">
                <div className="py-1">
                  {onViewDetails && (
                    <button
                      type="button"
                      id={`btn-view-sip-${sip.id}`}
                      onClick={() => {
                        setShowMenu(false);
                        onViewDetails(sip);
                      }}
                      className="w-full px-3.5 min-h-[40px] text-left text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-[var(--color-accent-primary-hover)]" />
                      <span>View Schedule Details</span>
                    </button>
                  )}
                  <button
                    type="button"
                    id={`btn-edit-sip-${sip.id}`}
                    onClick={() => {
                      setShowMenu(false);
                      onEdit(sip);
                    }}
                    className="w-full px-3.5 min-h-[40px] text-left text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
                    <span>Edit Plan</span>
                  </button>
                  <button
                    type="button"
                    id={`btn-toggle-sip-${sip.id}`}
                    onClick={() => {
                      setShowMenu(false);
                      onToggleStatus(sip);
                    }}
                    className="w-full px-3.5 min-h-[40px] text-left text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] flex items-center gap-2.5 cursor-pointer"
                  >
                    {isActive ? (
                      <>
                        <Pause className="w-3.5 h-3.5 text-[var(--color-warning)]" />
                        <span>Pause SIP</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 text-[var(--color-positive)]" />
                        <span>Resume SIP</span>
                      </>
                    )}
                  </button>
                  {onRecordContribution && (
                    <button
                      type="button"
                      id={`btn-record-sip-${sip.id}`}
                      onClick={() => {
                        setShowMenu(false);
                        onRecordContribution(sip);
                      }}
                      className="w-full px-3.5 min-h-[40px] text-left text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Coins className="w-3.5 h-3.5 text-[var(--color-accent-primary-hover)]" />
                      <span>Record Contribution</span>
                    </button>
                  )}
                </div>
                <div className="py-1">
                  <button
                    type="button"
                    id={`btn-delete-sip-${sip.id}`}
                    onClick={() => {
                      setShowMenu(false);
                      onDelete(sip);
                    }}
                    className="w-full px-3.5 min-h-[40px] text-left text-[var(--color-negative)] hover:bg-[var(--color-negative-soft)] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Plan</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Calm Hairline Schedule Row: Commitment + Next Run + Safety */}
      <div className="flex flex-wrap items-end justify-between gap-3 py-3 border-t border-b border-[var(--color-divider)]">
        <div>
          <span className="text-[10px] uppercase tracking-[0.14em] text-[var(--color-text-dim)] block">
            Scheduled Installment
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <MoneyDisplay amount={sip.amount} size="lg" className="font-semibold" />
            <span className="text-[11px] text-[var(--color-text-muted)] capitalize">
              / {sip.frequency || 'month'}
            </span>
          </div>
        </div>

        <div className="text-left sm:text-right">
          <span className="text-[10px] uppercase tracking-[0.14em] text-[var(--color-text-dim)] block">
            {isStopped ? 'Status' : 'Next Debit'}
          </span>
          <div className="text-xs font-semibold text-[var(--color-text-primary)] tabular-nums mt-0.5">
            {isStopped ? 'Paused (not queued)' : nextDeductionFormatted}
          </div>
          {!isStopped && (
            <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums block">
              {countdownLabel}
            </span>
          )}
        </div>
      </div>

      {/* Funding Account & Payment Safety Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Landmark className="w-3.5 h-3.5 text-[var(--color-text-dim)] shrink-0" />
          <div className="min-w-0">
            <span className="text-[var(--color-text-secondary)] font-medium truncate block">
              {bankName || 'No bank linked'}
              {maskedAccount ? (
                <span className="text-[var(--color-text-dim)] font-normal tabular-nums ml-1.5">
                  {maskedAccount}
                </span>
              ) : null}
            </span>
            {bankCurrentBalance !== undefined && !isNoBank && (
              <span className="text-[11px] text-[var(--color-text-dim)] tabular-nums">
                Available: {formatRupee(bankCurrentBalance)} · Local record (not bank-verified)
              </span>
            )}
            {isNoBank && (
              <span className="text-[11px] text-[var(--color-text-dim)]">
                Link a bank to run balance safety checks
              </span>
            )}
          </div>
        </div>

        <span
          className={cn(
            'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold shrink-0 whitespace-nowrap tabular-nums',
            safetyMeta.tone
          )}
        >
          <SafetyIcon className="w-3.5 h-3.5 shrink-0" />
          <span>{safetyMeta.label}</span>
        </span>
      </div>

      {/* Optional Transfer CTA when Shortfall / Low Buffer */}
      {(hasShortfall || isAtRisk) && onTransferFunds && (
        <button
          type="button"
          onClick={() => onTransferFunds(targetBankIdForTransfer)}
          className={cn(
            'w-full min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer',
            hasShortfall
              ? 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)] text-[var(--color-negative)] hover:opacity-90'
              : 'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)] text-[var(--color-warning)] hover:opacity-90'
          )}
        >
          <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
          <span>
            {hasShortfall
              ? `Transfer funds to ${bankName || 'bank'}`
              : `Top up buffer in ${bankName || 'bank'}`}
          </span>
        </button>
      )}

      {/* Calm Action Strip (44px mobile touch targets) */}
      <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--color-divider)]">
        {onRecordContribution && isActive && (
          <button
            type="button"
            id={`btn-card-record-${sip.id}`}
            onClick={() => onRecordContribution(sip)}
            className="flex-1 min-w-[130px] min-h-[44px] px-3.5 rounded-xl bg-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-hover)] text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Coins className="w-3.5 h-3.5 shrink-0" />
            <span>Record Contribution</span>
          </button>
        )}

        <button
          type="button"
          id={`btn-card-toggle-${sip.id}`}
          onClick={() => onToggleStatus(sip)}
          className={cn(
            'min-h-[44px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer',
            isActive
              ? 'border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
              : 'flex-1 border-[var(--color-positive-border)] bg-[var(--color-positive-soft)] text-[var(--color-positive)] font-semibold'
          )}
        >
          {isActive ? (
            <>
              <Pause className="w-3.5 h-3.5" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" />
              <span>Resume</span>
            </>
          )}
        </button>

        <button
          type="button"
          id={`btn-card-edit-${sip.id}`}
          onClick={() => onEdit(sip)}
          aria-label={`Edit ${sip.fundName}`}
          className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] inline-flex items-center justify-center gap-1.5 text-xs font-medium transition-colors cursor-pointer"
        >
          <Pencil className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Edit</span>
        </button>
      </div>

      {sip.notes && (
        <p className="text-[11px] text-[var(--color-text-muted)] italic border-t border-[var(--color-divider)] pt-2.5">
          {sip.notes}
        </p>
      )}
    </article>
  );
};
