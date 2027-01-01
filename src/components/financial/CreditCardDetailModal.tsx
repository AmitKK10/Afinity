/**
 * CreditCardDetailModal.tsx — Editorial Dossier Modal for Credit Card Details
 * Surfaces full card instrument, deduplicated pool info, billing cycle timeline,
 * statement/unbilled/minimum due, auto-pay disclaimer, linked bank, notes, and actions.
 */

import React, { Suspense, lazy, useState } from 'react';
import {
  TrendingDown,
  Scale,
  History,
  Edit3,
  Archive,
  Trash2,
  Landmark,
  ShieldCheck,
  CalendarClock,
  Layers,
  Info,
  Palette,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { ProgressBar } from '../ui/ProgressBar';
import { CreditCardVisual } from './CreditCardVisual';
import type { CardAppearancePatch } from '../credit/CardDesignGalleryModal';
import { CreditCard, CreditLimitGroup, BankAccount } from '../../types';

const CardDesignGalleryModal = lazy(() =>
  import('../credit/CardDesignGalleryModal').then((m) => ({ default: m.CardDesignGalleryModal }))
);
import {
  calculateCardBillingCycle,
  calculateCreditLimitGroupAvailableCredit,
  calculateCreditLimitGroupOutstanding,
  calculateCreditLimitGroupUtilization,
} from '../../services/calculations';
import { formatRupee, formatFinancialDate } from '../../utils/formatters';
import { getUtilizationSemanticTone } from '../../utils/creditCardsDisplayPrefs';

interface CreditCardDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  card: CreditCard | null;
  allCards: CreditCard[];
  sharedGroup?: CreditLimitGroup | null;
  linkedBank?: BankAccount | null;
  onPayBill: (card: CreditCard) => void;
  onUpdateOutstanding: (card: CreditCard) => void;
  onViewHistory: (card: CreditCard) => void;
  onEdit: (card: CreditCard) => void;
  onArchive: (card: CreditCard) => void;
  onDelete: (card: CreditCard) => void;
  onUpdateAppearance?: (cardId: string, patch: CardAppearancePatch) => Promise<void> | void;
}

export const CreditCardDetailModal: React.FC<CreditCardDetailModalProps> = ({
  isOpen,
  onClose,
  card,
  allCards,
  sharedGroup,
  linkedBank,
  onPayBill,
  onUpdateOutstanding,
  onViewHistory,
  onEdit,
  onArchive,
  onDelete,
  onUpdateAppearance,
}) => {
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);

  if (!card) return null;

  const rawOut = Number(card.outstanding !== undefined ? card.outstanding : card.outstandingBalance || 0);
  const isRefund = rawOut < 0;
  const activeCards = allCards.filter((c) => c.status === 'active');

  const effectiveLimit = sharedGroup
    ? Number(sharedGroup.totalLimit !== undefined ? sharedGroup.totalLimit : sharedGroup.sharedLimit || 0)
    : Number(card.creditLimit || 0);

  const effectiveOutstanding = sharedGroup
    ? calculateCreditLimitGroupOutstanding(sharedGroup, activeCards)
    : rawOut;

  const effectiveAvailable = sharedGroup
    ? calculateCreditLimitGroupAvailableCredit(sharedGroup, activeCards)
    : effectiveLimit > 0
    ? rawOut < 0
      ? effectiveLimit + Math.abs(rawOut)
      : Math.max(0, effectiveLimit - rawOut)
    : 0;

  const effectiveUtilization = sharedGroup
    ? calculateCreditLimitGroupUtilization(sharedGroup, activeCards)
    : effectiveLimit > 0 && rawOut > 0
    ? Math.round((rawOut / effectiveLimit) * 1000) / 10
    : 0;

  const tone = getUtilizationSemanticTone(effectiveUtilization, {
    creditLimit: effectiveLimit,
    outstanding: effectiveOutstanding,
  });

  const cycle = calculateCardBillingCycle(card);
  const hasBillingDay = Boolean(card.statementDay || card.billingCycleDate);
  const minDue = Number(card.minAmountDue !== undefined ? card.minAmountDue : card.minimumDue || 0);
  const isAutoPay = card.autoPay === true || card.isAutoPayEnabled === true;

  const footer = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            onClose();
            onArchive(card);
          }}
          className="af-btn-secondary inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer"
        >
          <Archive className="w-3.5 h-3.5" />
          <span>{card.status === 'archived' ? 'Restore' : 'Archive'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            onDelete(card);
          }}
          className="inline-flex items-center justify-center w-10 min-h-[40px] rounded-xl border border-[var(--color-negative-border)] bg-[var(--color-negative-soft)] text-[var(--color-negative)] hover:opacity-90 cursor-pointer"
          aria-label="Delete credit card"
          title="Delete card"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            onClose();
            onEdit(card);
          }}
          className="af-btn-secondary inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer"
        >
          <Edit3 className="w-3.5 h-3.5" />
          <span>Edit</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            onPayBill(card);
          }}
          className="af-btn-primary inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer"
        >
          <TrendingDown className="w-3.5 h-3.5" />
          <span>Pay Bill</span>
        </button>
      </div>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={card.displayName || card.cardName || card.name}
      subtitle={`${card.issuer || card.bankName || 'Issuer'} · •••• ${card.lastFourDigits ? String(card.lastFourDigits).slice(-4) : '••••'}${card.cardNickname ? ` · ${card.cardNickname}` : ''}`}
      maxWidth="max-w-xl"
      footer={footer}
      id="credit-card-detail-modal"
    >
      <div className="space-y-5 text-xs">
        {/* Card Instrument Showcase (Separated cleanly from metadata) */}
        <div className="max-w-sm mx-auto space-y-2.5">
          <CreditCardVisual card={card} size="md" showPrivacyNote />
          {onUpdateAppearance && (
            <div className="flex justify-center">
              <button
                type="button"
                id="credit-detail-change-design-btn"
                onClick={() => setIsGalleryOpen(true)}
                className="af-btn-secondary inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-xl text-[11px] font-semibold cursor-pointer"
              >
                <Palette className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                <span>Change Card Design</span>
              </button>
            </div>
          )}
        </div>

        {/* Core Position Figures */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <div>
            <span className="text-[11px] text-[var(--color-text-muted)] block">
              Card Outstanding
            </span>
            <div className="mt-0.5">
              {isRefund ? (
                <span className="text-base font-bold text-[var(--color-positive)] tabular-nums font-heading">
                  {formatRupee(Math.abs(rawOut))} Cr
                </span>
              ) : (
                <MoneyDisplay amount={rawOut} size="lg" className="text-[var(--color-text-primary)]" />
              )}
            </div>
            {isRefund && (
              <span className="text-[10px] text-[var(--color-positive)] block">Refund / credit balance</span>
            )}
          </div>

          <div>
            <span className="text-[11px] text-[var(--color-text-muted)] block">
              {sharedGroup ? 'Shared Pool Limit' : 'Credit Limit'}
            </span>
            <div className="text-base font-bold text-[var(--color-text-primary)] tabular-nums font-heading mt-0.5">
              {effectiveLimit > 0 ? formatRupee(effectiveLimit) : 'Not set'}
            </div>
            {sharedGroup && (
              <span className="text-[10px] text-[var(--color-accent-primary)] inline-flex items-center gap-1">
                <Layers className="w-3 h-3" />
                <span>{sharedGroup.name}</span>
              </span>
            )}
          </div>

          <div>
            <span className="text-[11px] text-[var(--color-text-muted)] block">
              Available Credit Line
            </span>
            <div className="text-base font-bold text-[var(--color-text-primary)] tabular-nums font-heading mt-0.5">
              {effectiveLimit > 0 ? formatRupee(effectiveAvailable) : '—'}
            </div>
            <span className="text-[10px] text-[var(--color-text-dim)] block">Not an owned asset</span>
          </div>
        </div>

        {/* Utilization Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[var(--color-text-muted)] font-medium">
              {sharedGroup ? 'Shared Pool Utilization' : 'Card Utilization'}
            </span>
            <span
              className="font-semibold px-2 py-0.5 rounded-md border tabular-nums"
              style={{ backgroundColor: tone.bg, borderColor: tone.border, color: tone.text }}
            >
              {effectiveLimit > 0 ? `${effectiveUtilization}% · ${tone.shortLabel}` : tone.label}
            </span>
          </div>
          {effectiveLimit > 0 && (
            <ProgressBar
              value={Math.max(0, effectiveOutstanding)}
              max={effectiveLimit}
              showPercentage={false}
              variant="dynamic"
              size="md"
            />
          )}
        </div>

        {/* Quick Actions Strip */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onUpdateOutstanding(card);
            }}
            className="af-btn-secondary inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer"
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Adjust Balance</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onViewHistory(card);
            }}
            className="af-btn-secondary inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span>Payment History</span>
          </button>
        </div>

        {/* Billing Cycle & Statement Breakdown */}
        <div className="space-y-2.5 pt-3 border-t border-[var(--color-border-subtle)]">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
            <CalendarClock className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
            <span>Billing Cycle & Statement</span>
          </div>

          {hasBillingDay ? (
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
                <span className="text-[11px] text-[var(--color-text-muted)] block">Statement Day</span>
                <span className="font-semibold text-[var(--color-text-primary)] tabular-nums">
                  Day {card.statementDay || card.billingCycleDate} of month
                </span>
                {cycle.nextStatementDate && (
                  <span className="text-[11px] text-[var(--color-text-dim)] block mt-0.5">
                    Next: {formatFinancialDate(cycle.nextStatementDate)}
                  </span>
                )}
              </div>

              <div className="p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
                <span className="text-[11px] text-[var(--color-text-muted)] block">Due Date</span>
                <span
                  className="font-semibold tabular-nums block"
                  style={{
                    color: cycle.isOverdue && rawOut > 0
                      ? 'var(--color-negative)'
                      : 'var(--color-text-primary)',
                  }}
                >
                  {cycle.currentDueDate ? formatFinancialDate(cycle.currentDueDate) : 'Not configured'}
                </span>
                <span className="text-[11px] text-[var(--color-text-dim)] block mt-0.5">
                  {rawOut <= 0
                    ? 'Settled'
                    : cycle.isOverdue
                    ? `${Math.abs(cycle.daysUntilDue)}d overdue`
                    : cycle.daysUntilDue === 0
                    ? 'Due today'
                    : `${cycle.daysUntilDue}d remaining`}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
                <span className="text-[11px] text-[var(--color-text-muted)] block">Min Amount Due (MAD)</span>
                <span className="font-semibold text-[var(--color-text-primary)] tabular-nums">
                  {minDue > 0 ? formatRupee(minDue) : 'Not recorded'}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
                <span className="text-[11px] text-[var(--color-text-muted)] block">Responsibility</span>
                <span className="font-semibold text-[var(--color-text-primary)]">
                  {String(card.owner || 'SELF')} · {String(card.managedBy || 'ME') === 'ME' ? 'I Pay' : 'Other Pays'}
                </span>
                <span className="text-[11px] text-[var(--color-text-dim)] block mt-0.5">
                  {card.includeInNetWorth !== false ? 'Included in net worth' : 'Excluded from net worth'}
                </span>
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[var(--color-text-muted)] flex items-start gap-2">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Billing cycle dates are not configured for this card. Edit the card to add statement day and due date rule.</span>
            </div>
          )}
        </div>

        {/* Linked Bank & Auto-Pay Notice */}
        <div className="space-y-2 pt-3 border-t border-[var(--color-border-subtle)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Landmark className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />
              <div className="min-w-0">
                <span className="text-[11px] text-[var(--color-text-muted)] block">Settlement Bank</span>
                <span className="font-semibold text-[var(--color-text-primary)] truncate block">
                  {linkedBank
                    ? `${linkedBank.displayName || linkedBank.name} (${formatRupee(linkedBank.balance)})`
                    : card.paymentBankName || 'Not linked'}
                </span>
              </div>
            </div>

            <div className="text-right shrink-0">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold" style={{ color: isAutoPay ? 'var(--color-positive)' : 'var(--color-text-muted)' }}>
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{isAutoPay ? 'Auto-Pay On' : 'Manual'}</span>
              </span>
              <span className="text-[10px] text-[var(--color-text-dim)] block">Local tracking only</span>
            </div>
          </div>
          {isAutoPay && (
            <p className="text-[11px] text-[var(--color-text-dim)] leading-relaxed">
              This auto-pay toggle is stored locally in Afinity for balance checks only and is not a bank-verified e-mandate. Afinity never auto-deducts money.
            </p>
          )}
        </div>

        {/* Notes */}
        {card.notes && (
          <div className="pt-3 border-t border-[var(--color-border-subtle)] space-y-1">
            <span className="text-[11px] font-semibold text-[var(--color-text-muted)] block">Notes & Benefits</span>
            <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed whitespace-pre-wrap">
              {card.notes}
            </p>
          </div>
        )}
      </div>
      {isGalleryOpen && onUpdateAppearance && (
        <Suspense fallback={null}>
          <CardDesignGalleryModal
            isOpen={isGalleryOpen}
            onClose={() => setIsGalleryOpen(false)}
            card={card}
            onApply={async (patch) => {
              await onUpdateAppearance(card.id, patch);
            }}
          />
        </Suspense>
      )}
    </Modal>
  );
};
