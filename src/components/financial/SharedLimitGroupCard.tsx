/**
 * SharedLimitGroupCard.tsx — Premium V3 Shared Credit Limit Pool Card
 * Displays unified pool limits, combined dues, available credit line, and member cards.
 */

import React from 'react';
import { Layers, Edit2 } from 'lucide-react';
import { CreditLimitGroup, CreditCard } from '../../types';
import { ProgressBar } from '../ui/ProgressBar';
import { formatRupee } from '../../utils/formatters';
import {
  calculateCreditLimitGroupOutstanding,
  calculateCreditLimitGroupAvailableCredit,
  calculateCreditLimitGroupUtilization,
} from '../../services/calculations';
import { getUtilizationSemanticTone } from '../../utils/creditCardsDisplayPrefs';

interface SharedLimitGroupCardProps {
  group: CreditLimitGroup;
  memberCards: CreditCard[];
  onEditGroup: (group: CreditLimitGroup) => void;
  onCardClick?: (card: CreditCard) => void;
}

export const SharedLimitGroupCard: React.FC<SharedLimitGroupCardProps> = ({
  group,
  memberCards,
  onEditGroup,
  onCardClick,
}) => {
  const totalLimit = Number(group.totalLimit !== undefined ? group.totalLimit : group.sharedLimit || 0);
  const combinedOutstanding = calculateCreditLimitGroupOutstanding(group, memberCards);
  const availableCredit = calculateCreditLimitGroupAvailableCredit(group, memberCards);
  const utilization = calculateCreditLimitGroupUtilization(group, memberCards);
  const tone = getUtilizationSemanticTone(utilization, {
    creditLimit: totalLimit,
    outstanding: combinedOutstanding,
  });

  return (
    <article
      id={`shared-limit-group-${group.id}`}
      className="rounded-2xl p-5 bg-[var(--color-bg-card)] border border-[var(--color-border-default)] hover:border-[var(--color-border-strong)] transition-colors space-y-4"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-center text-[var(--color-accent-primary)] shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)] font-heading truncate">
              {group.name}
            </h3>
            <span className="text-[11px] text-[var(--color-text-muted)] block truncate">
              {group.issuer || group.bankName || 'Shared Issuer'} · {memberCards.length} {memberCards.length === 1 ? 'card' : 'cards'} in pool · Counted once
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onEditGroup(group)}
          className="af-btn-secondary w-9 min-h-[36px] inline-flex items-center justify-center rounded-lg cursor-pointer shrink-0"
          title="Edit Shared Limit Pool"
          aria-label={`Edit ${group.name}`}
        >
          <Edit2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-3 gap-2.5 p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
        <div>
          <span className="text-[10px] text-[var(--color-text-muted)] block">Merged Limit</span>
          <span className="text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] tabular-nums font-heading">
            {totalLimit > 0 ? formatRupee(totalLimit) : 'Not set'}
          </span>
        </div>

        <div>
          <span className="text-[10px] text-[var(--color-text-muted)] block">Combined Dues</span>
          <span
            className="text-xs sm:text-sm font-semibold tabular-nums font-heading"
            style={{ color: combinedOutstanding > 0 ? 'var(--color-negative)' : 'var(--color-positive)' }}
          >
            {formatRupee(combinedOutstanding)}
          </span>
        </div>

        <div className="text-right">
          <span className="text-[10px] text-[var(--color-text-muted)] block">Available Line</span>
          <span className="text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] tabular-nums font-heading">
            {totalLimit > 0 ? formatRupee(availableCredit) : '—'}
          </span>
        </div>
      </div>

      {/* Utilization */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-[var(--color-text-muted)]">Shared Pool Utilization</span>
          <span
            className="font-semibold px-2 py-0.5 rounded-md border tabular-nums"
            style={{ backgroundColor: tone.bg, borderColor: tone.border, color: tone.text }}
          >
            {totalLimit > 0 ? `${utilization}% · ${tone.shortLabel}` : tone.label}
          </span>
        </div>
        {totalLimit > 0 && (
          <ProgressBar
            value={Math.max(0, combinedOutstanding)}
            max={totalLimit}
            showPercentage={false}
            variant="dynamic"
            size="sm"
          />
        )}
      </div>

      {/* Member Cards */}
      <div className="pt-3 border-t border-[var(--color-border-subtle)] space-y-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)] block">
          Cards Sharing This Limit
        </span>

        {memberCards.length === 0 ? (
          <p className="text-xs text-[var(--color-text-dim)] italic">
            No active cards assigned to this pool yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {memberCards.map((c) => {
              const cardOut = Number(c.outstanding !== undefined ? c.outstanding : c.outstandingBalance || 0);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onCardClick?.(c)}
                  className="p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)] flex items-center justify-between gap-2 cursor-pointer transition-colors text-left min-h-[44px]"
                >
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-[var(--color-text-primary)] block truncate">
                      {c.displayName || c.cardName || c.name}
                    </span>
                    <span className="text-[10px] text-[var(--color-text-dim)] block font-mono tabular-nums">
                      •••• {c.lastFourDigits ? String(c.lastFourDigits).slice(-4) : '••••'} · {c.owner || 'Self'}
                    </span>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className="text-xs font-semibold tabular-nums font-heading block"
                      style={{ color: cardOut < 0 ? 'var(--color-positive)' : 'var(--color-text-primary)' }}
                    >
                      {cardOut < 0 ? `${formatRupee(Math.abs(cardOut))} Cr` : formatRupee(cardOut)}
                    </span>
                    <span className="text-[10px] text-[var(--color-text-dim)] block">
                      Card dues
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </article>
  );
};
