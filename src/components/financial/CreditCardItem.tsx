/**
 * CreditCardItem.tsx — Premium V3 Credit Card Presentation Component
 * Supports three distinct display modes:
 *  - 'signature': Physical card face separated cleanly from editorial financial dossier
 *  - 'ledger':    Horizontal archival ledger row with micro-card thumbnail & aligned figures
 *  - 'terminal':  Dense tabular command row optimized for multi-card scanning
 * Preserves all authoritative shared-limit and billing calculations with full Privacy Mode masking.
 */

import React from 'react';
import {
  CalendarClock,
  Layers,
  ShieldCheck,
  TrendingDown,
  Edit3,
  History,
  Archive,
  Trash2,
  Scale,
  AlertTriangle,
  Landmark,
  ChevronRight,
} from 'lucide-react';
import { CreditCard, CreditLimitGroup, BankAccount } from '../../types';
import { CreditCardVisual } from './CreditCardVisual';
import { ProgressBar } from '../ui/ProgressBar';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { formatRupee, formatFinancialDate } from '../../utils/formatters';
import {
  calculateCardBillingCycle,
  calculateCreditLimitGroupAvailableCredit,
  calculateCreditLimitGroupOutstanding,
  calculateCreditLimitGroupUtilization,
} from '../../services/calculations';
import { getUtilizationSemanticTone } from '../../utils/creditCardsDisplayPrefs';

export type CreditCardItemVariant = 'signature' | 'ledger' | 'terminal';

interface CreditCardItemProps {
  card: CreditCard;
  allCards: CreditCard[];
  sharedGroup?: CreditLimitGroup | null;
  linkedBank?: BankAccount | null;
  variant?: CreditCardItemVariant;
  onSelectCard?: (card: CreditCard) => void;
  onUpdateOutstanding: (card: CreditCard) => void;
  onPayBill: (card: CreditCard) => void;
  onViewHistory: (card: CreditCard) => void;
  onEdit: (card: CreditCard) => void;
  onArchive: (card: CreditCard) => void;
  onDelete: (card: CreditCard) => void;
}

export const CreditCardItem: React.FC<CreditCardItemProps> = ({
  card,
  allCards,
  sharedGroup,
  linkedBank,
  variant = 'signature',
  onSelectCard,
  onUpdateOutstanding,
  onPayBill,
  onViewHistory,
  onEdit,
  onArchive,
  onDelete,
}) => {
  const isArchived = card.status === 'archived';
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

  const lastFour = card.lastFourDigits ? String(card.lastFourDigits).slice(-4) : '••••';
  const cardTitle = card.displayName || card.cardName || card.name || 'Credit Card';
  const issuerName = card.issuer || card.bankName || 'Issuer';
  const ownerLabel = String(card.owner || 'SELF').toUpperCase();
  const managedLabel = String(card.managedBy || 'ME').toUpperCase() === 'ME' ? 'I Pay' : 'Other Pays';

  const dueStatusText = !hasBillingDay
    ? 'Billing date not set'
    : rawOut <= 0
    ? 'Settled'
    : cycle.isOverdue
    ? `${Math.abs(cycle.daysUntilDue)}d overdue`
    : cycle.daysUntilDue === 0
    ? 'Due today'
    : `Due in ${cycle.daysUntilDue}d`;

  const dueStatusColor =
    rawOut > 0 && cycle.isOverdue
      ? 'var(--color-negative)'
      : rawOut > 0 && hasBillingDay && cycle.daysUntilDue <= 5
      ? 'var(--color-warning)'
      : rawOut <= 0
      ? 'var(--color-positive)'
      : 'var(--color-text-secondary)';

  const openDetail = () => onSelectCard?.(card);

  // =========================================================================
  // VARIANT: COMPACT TERMINAL
  // =========================================================================
  if (variant === 'terminal') {
    return (
      <div
        id={`credit-card-item-${card.id}`}
        data-variant="terminal"
        className={`rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] hover:border-[var(--color-border-strong)] transition-colors px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          isArchived ? 'opacity-70' : ''
        }`}
      >
        <button
          type="button"
          onClick={openDetail}
          className="flex items-center gap-3 min-w-0 text-left flex-1 cursor-pointer"
        >
          <span
            className="w-1.5 h-8 rounded-full shrink-0"
            style={{ backgroundColor: tone.stroke }}
            aria-hidden="true"
          />
          <div className="w-11 shrink-0 hidden sm:block">
            <CreditCardVisual card={card} size="sm" minimal />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-[var(--color-text-primary)] font-heading truncate">
                {cardTitle}
              </span>
              <span className="text-[11px] font-mono text-[var(--color-text-dim)] tabular-nums">
                •••• {lastFour}
              </span>
              {sharedGroup && (
                <span className="text-[10px] font-semibold text-[var(--color-accent-primary)]">
                  Pool
                </span>
              )}
            </div>
            <div className="text-[11px] text-[var(--color-text-muted)] truncate">
              {issuerName} · {dueStatusText}
              {isAutoPay ? ' · Auto-Pay (local)' : ' · Manual'}
            </div>
          </div>
        </button>

        <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
          <div className="text-left sm:text-right">
            <div className="text-[10px] text-[var(--color-text-dim)]">Outstanding</div>
            <div className="font-heading font-semibold tabular-nums text-sm">
              {isRefund ? (
                <span className="text-[var(--color-positive)]">{formatRupee(Math.abs(rawOut))} Cr</span>
              ) : (
                <MoneyDisplay amount={rawOut} size="sm" className="text-[var(--color-text-primary)]" />
              )}
            </div>
          </div>

          <div className="text-right min-w-[54px]">
            <div className="text-[10px] text-[var(--color-text-dim)]">Util.</div>
            <div className="text-xs font-semibold tabular-nums" style={{ color: tone.text }}>
              {effectiveLimit > 0 ? `${effectiveUtilization}%` : '—'}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {!isArchived && (
              <button
                type="button"
                onClick={() => onPayBill(card)}
                className="af-btn-primary px-3 min-h-[38px] rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap"
              >
                Pay
              </button>
            )}
            <button
              type="button"
              onClick={openDetail}
              className="af-btn-secondary w-9 min-h-[38px] inline-flex items-center justify-center rounded-lg cursor-pointer"
              aria-label={`View details for ${cardTitle}`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VARIANT: EDITORIAL LEDGER
  // =========================================================================
  if (variant === 'ledger') {
    return (
      <article
        id={`credit-card-item-${card.id}`}
        data-variant="ledger"
        className={`rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] hover:border-[var(--color-border-strong)] transition-colors p-4 ${
          isArchived ? 'opacity-70' : ''
        }`}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          {/* Micro Card Visual + Identity */}
          <div className="lg:col-span-5 flex items-center gap-3.5 min-w-0">
            <div className="w-20 sm:w-24 shrink-0 hidden sm:block">
              <CreditCardVisual card={card} size="sm" minimal onClick={openDetail} />
            </div>
            <div className="min-w-0 space-y-1">
              <button
                type="button"
                onClick={openDetail}
                className="text-left cursor-pointer group block max-w-full"
              >
                <h3 className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)] font-heading truncate group-hover:text-[var(--color-accent-primary)] transition-colors">
                  {cardTitle}
                </h3>
              </button>
              <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                {issuerName} · •••• {lastFour}
                {card.cardNickname ? ` · ${card.cardNickname}` : ''}
              </p>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[var(--color-text-dim)]">
                <span>{ownerLabel === 'SELF' ? 'Self' : ownerLabel} · {managedLabel}</span>
                {sharedGroup && (
                  <span className="inline-flex items-center gap-1 text-[var(--color-accent-primary)] font-medium">
                    <Layers className="w-3 h-3" />
                    <span>{sharedGroup.name}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Aligned Numeric Columns */}
          <div className="lg:col-span-4 grid grid-cols-3 gap-3 text-xs pt-3 lg:pt-0 border-t lg:border-t-0 border-[var(--color-border-subtle)]">
            <div>
              <span className="text-[10px] text-[var(--color-text-dim)] block">Outstanding</span>
              <div className="font-heading font-semibold tabular-nums mt-0.5">
                {isRefund ? (
                  <span className="text-[var(--color-positive)]">{formatRupee(Math.abs(rawOut))} Cr</span>
                ) : (
                  <MoneyDisplay amount={rawOut} size="sm" className="text-[var(--color-text-primary)]" />
                )}
              </div>
            </div>
            <div>
              <span className="text-[10px] text-[var(--color-text-dim)] block">
                {sharedGroup ? 'Pool Avail.' : 'Available'}
              </span>
              <div className="font-heading font-semibold tabular-nums text-[var(--color-text-primary)] text-sm mt-0.5">
                {effectiveLimit > 0 ? formatRupee(effectiveAvailable) : '—'}
              </div>
            </div>
            <div>
              <span className="text-[10px] text-[var(--color-text-dim)] block">Utilization</span>
              <div className="text-sm font-semibold tabular-nums mt-0.5" style={{ color: tone.text }}>
                {effectiveLimit > 0 ? `${effectiveUtilization}%` : '—'}
              </div>
            </div>
          </div>

          {/* Status & Actions */}
          <div className="lg:col-span-3 flex flex-wrap sm:flex-nowrap items-center justify-between lg:justify-end gap-2 pt-3 lg:pt-0 border-t lg:border-t-0 border-[var(--color-border-subtle)]">
            <div className="text-left lg:text-right min-w-0 mr-1">
              <div className="text-[11px] font-semibold" style={{ color: dueStatusColor }}>
                {dueStatusText}
              </div>
              <div className="text-[10px] text-[var(--color-text-dim)]">
                {hasBillingDay && cycle.currentDueDate ? formatFinancialDate(cycle.currentDueDate) : '—'}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!isArchived && (
                <button
                  type="button"
                  onClick={() => onPayBill(card)}
                  className="af-btn-primary px-3 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Pay
                </button>
              )}
              <button
                type="button"
                onClick={() => onViewHistory(card)}
                className="af-btn-secondary w-10 min-h-[40px] inline-flex items-center justify-center rounded-xl cursor-pointer"
                aria-label={`History for ${cardTitle}`}
                title="History"
              >
                <History className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onEdit(card)}
                className="af-btn-secondary w-10 min-h-[40px] inline-flex items-center justify-center rounded-xl cursor-pointer"
                aria-label={`Edit ${cardTitle}`}
                title="Edit"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  }

  // =========================================================================
  // VARIANT: SIGNATURE COLLECTION (Default Flagship View)
  // =========================================================================
  return (
    <article
      id={`credit-card-item-${card.id}`}
      data-variant="signature"
      className={`rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] hover:border-[var(--color-border-strong)] transition-colors p-4 sm:p-5 flex flex-col gap-4 ${
        isArchived ? 'opacity-70' : ''
      }`}
    >
      {/* 1. Decorative Physical Card Instrument (Cleanly Separated) */}
      <CreditCardVisual card={card} onClick={openDetail} />

      {/* 2. Editorial Financial Metadata Dossier */}
      <div className="flex flex-col flex-1 gap-3.5">
        {/* Identity & Unboxed Metadata Line */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <button
              type="button"
              onClick={openDetail}
              className="text-left cursor-pointer group block max-w-full"
            >
              <h3 className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)] font-heading truncate group-hover:text-[var(--color-accent-primary)] transition-colors">
                {cardTitle}
              </h3>
            </button>
            <p className="text-[11px] text-[var(--color-text-muted)] truncate">
              {issuerName}
              {card.cardNickname ? ` · ${card.cardNickname}` : ''}
              {' · '}
              {ownerLabel === 'SELF' ? 'Self' : ownerLabel}
              {' · '}
              {managedLabel}
              {isArchived ? ' · Archived' : ''}
            </p>
          </div>

          <span
            className="text-[11px] font-semibold px-2 py-0.5 rounded-md border tabular-nums shrink-0 whitespace-nowrap"
            style={{
              backgroundColor: tone.bg,
              borderColor: tone.border,
              color: tone.text,
            }}
          >
            {effectiveLimit > 0 ? `${effectiveUtilization}%` : tone.shortLabel}
          </span>
        </div>

        {/* Outstanding vs Available Credit Line */}
        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[var(--color-border-subtle)]">
          <div>
            <span className="text-[11px] text-[var(--color-text-muted)] block">
              Outstanding Due
            </span>
            <div className="mt-0.5">
              {isRefund ? (
                <span className="text-base sm:text-lg font-bold text-[var(--color-positive)] tabular-nums font-heading">
                  {formatRupee(Math.abs(rawOut))} Cr
                </span>
              ) : (
                <MoneyDisplay
                  amount={rawOut}
                  size="lg"
                  className={rawOut > 0 ? 'text-[var(--color-text-primary)]' : 'text-[var(--color-positive)]'}
                />
              )}
            </div>
            {minDue > 0 && rawOut > 0 && (
              <span className="text-[11px] text-[var(--color-text-dim)] tabular-nums block">
                Min due {formatRupee(minDue)}
              </span>
            )}
          </div>

          <div className="text-right">
            <span className="text-[11px] text-[var(--color-text-muted)] block">
              {sharedGroup ? 'Pool Available' : 'Available Line'}
            </span>
            <div className="text-base sm:text-lg font-semibold text-[var(--color-text-primary)] tabular-nums font-heading mt-0.5">
              {effectiveLimit > 0 ? formatRupee(effectiveAvailable) : '—'}
            </div>
            <span className="text-[11px] text-[var(--color-text-dim)] tabular-nums block">
              of {effectiveLimit > 0 ? formatRupee(effectiveLimit) : 'no limit'}
            </span>
          </div>
        </div>

        {/* Utilization Meter */}
        {effectiveLimit > 0 && (
          <div className="space-y-1">
            <ProgressBar
              value={Math.max(0, effectiveOutstanding)}
              max={effectiveLimit}
              showPercentage={false}
              variant="dynamic"
              size="sm"
            />
            {sharedGroup && (
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--color-accent-primary)]">
                <Layers className="w-3 h-3 shrink-0" />
                <span className="truncate">
                  Shared Pool: {sharedGroup.name} (combined dues {formatRupee(effectiveOutstanding)})
                </span>
              </div>
            )}
          </div>
        )}

        {/* Billing Cycle, Bank & Local Auto-Pay Hairline Meta */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-[11px] pt-2 border-t border-[var(--color-border-subtle)]">
          <div className="flex items-center gap-1.5 min-w-0">
            {rawOut > 0 && cycle.isOverdue ? (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--color-negative)' }} />
            ) : (
              <CalendarClock className="w-3.5 h-3.5 text-[var(--color-text-dim)] shrink-0" />
            )}
            <span className="font-semibold" style={{ color: dueStatusColor }}>
              {dueStatusText}
            </span>
            {hasBillingDay && cycle.currentDueDate && rawOut > 0 && (
              <span className="text-[var(--color-text-dim)] truncate">
                · {formatFinancialDate(cycle.currentDueDate)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-[var(--color-text-dim)] shrink-0">
            {linkedBank && (
              <span className="inline-flex items-center gap-1 truncate max-w-[110px]">
                <Landmark className="w-3 h-3 shrink-0" />
                <span className="truncate">{linkedBank.displayName || linkedBank.name}</span>
              </span>
            )}
            <span
              className="inline-flex items-center gap-1 font-medium"
              style={{ color: isAutoPay ? 'var(--color-positive)' : 'var(--color-text-dim)' }}
              title={isAutoPay ? 'Locally tracked auto-pay (not bank-verified)' : 'Manual settlement'}
            >
              <ShieldCheck className="w-3 h-3 shrink-0" />
              <span>{isAutoPay ? 'Auto-Pay' : 'Manual'}</span>
            </span>
          </div>
        </div>

        {/* Action Bar (44px accessible mobile touch targets) */}
        <div className="grid grid-cols-2 gap-2 mt-auto pt-1">
          {!isArchived ? (
            <button
              type="button"
              onClick={() => onPayBill(card)}
              className="af-btn-primary inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer font-heading"
            >
              <TrendingDown className="w-3.5 h-3.5 shrink-0" />
              <span>Pay Bill</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onArchive(card)}
              className="af-btn-secondary inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer font-heading"
            >
              <Archive className="w-3.5 h-3.5 shrink-0" />
              <span>Restore</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onUpdateOutstanding(card)}
            className="af-btn-secondary inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer font-heading"
          >
            <Scale className="w-3.5 h-3.5 shrink-0" />
            <span>Adjust</span>
          </button>
        </div>

        {/* Subtle Utility Row */}
        <div className="flex items-center justify-between gap-1 pt-2 border-t border-[var(--color-border-subtle)] text-[11px]">
          <button
            type="button"
            onClick={openDetail}
            className="font-semibold text-[var(--color-accent-primary)] hover:underline min-h-[36px] px-1 cursor-pointer"
          >
            Details
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onViewHistory(card)}
              className="inline-flex items-center justify-center gap-1 min-w-[36px] px-2 min-h-[36px] rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-hover)] hover:text-[var(--color-text-primary)] cursor-pointer"
              aria-label={`History for ${cardTitle}`}
              title="History"
            >
              <History className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">History</span>
            </button>
            <button
              type="button"
              onClick={() => onEdit(card)}
              className="inline-flex items-center justify-center w-9 min-h-[36px] rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-hover)] hover:text-[var(--color-text-primary)] cursor-pointer"
              aria-label={`Edit ${cardTitle}`}
              title="Edit card"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onArchive(card)}
              className="inline-flex items-center justify-center w-9 min-h-[36px] rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-hover)] hover:text-[var(--color-text-primary)] cursor-pointer"
              aria-label={isArchived ? `Restore ${cardTitle}` : `Archive ${cardTitle}`}
              title={isArchived ? 'Restore card' : 'Archive card'}
            >
              <Archive className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(card)}
              className="inline-flex items-center justify-center w-9 min-h-[36px] rounded-lg text-[var(--color-negative)] hover:bg-[var(--color-negative-soft)] cursor-pointer"
              aria-label={`Delete ${cardTitle}`}
              title="Delete card"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
