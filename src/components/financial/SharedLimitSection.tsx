/**
 * SharedLimitSection.tsx — Premium V3 Shared Credit Limit Pools Command Center
 * Displays deduplicated shared pools with member cards, combined dues, utilization,
 * and explicit non-double-counting notice.
 */

import React from 'react';
import { Layers, Plus, CreditCard as CreditCardIcon, Edit3 } from 'lucide-react';
import { CreditLimitGroup, CreditCard } from '../../types';
import {
  calculateCreditLimitGroupOutstanding,
  calculateCreditLimitGroupAvailableCredit,
  calculateCreditLimitGroupUtilization,
} from '../../services/calculations';
import { formatRupee } from '../../utils/formatters';
import { ProgressBar } from '../ui/ProgressBar';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { getUtilizationSemanticTone } from '../../utils/creditCardsDisplayPrefs';

interface SharedLimitSectionProps {
  groups: CreditLimitGroup[];
  creditCards: CreditCard[];
  onAddGroup: () => void;
  onEditGroup: (group: CreditLimitGroup) => void;
  onSelectCard?: (card: CreditCard) => void;
}

export const SharedLimitSection: React.FC<SharedLimitSectionProps> = ({
  groups,
  creditCards,
  onAddGroup,
  onEditGroup,
  onSelectCard,
}) => {
  const activeGroups = groups.filter((g) => g.status !== 'archived');
  const activeCards = creditCards.filter((c) => c.status === 'active');

  return (
    <section id="shared-limit-pools-section" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <h3 className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)] font-heading flex items-center gap-2">
            <Layers className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />
            <span>Shared Limit Pools</span>
          </h3>
          <p className="text-xs text-[var(--color-text-muted)]">
            Combined issuer limits counted once across linked cards — never double-counted in total limit.
          </p>
        </div>

        <button
          type="button"
          onClick={onAddGroup}
          className="af-btn-secondary shrink-0 px-3.5 min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer font-heading whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Pool</span>
        </button>
      </div>

      {activeGroups.length === 0 ? (
        <div className="p-7 rounded-2xl bg-[var(--color-bg-card)] border border-dashed border-[var(--color-border-default)] text-center space-y-2.5">
          <Layers className="w-8 h-8 text-[var(--color-text-dim)] mx-auto" />
          <p className="text-[var(--color-text-primary)] font-semibold text-sm font-heading">
            No shared credit pools configured
          </p>
          <p className="text-[var(--color-text-muted)] text-xs max-w-md mx-auto leading-relaxed">
            If you hold multiple cards from the same issuer (for example HDFC or ICICI) sharing a single credit limit, group them here so total credit capacity is deduplicated accurately.
          </p>
          <button
            type="button"
            onClick={onAddGroup}
            className="mt-1 af-btn-primary inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer font-heading"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create First Shared Pool</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeGroups.map((group) => {
            const memberCards = activeCards.filter(
              (c) =>
                c.creditLimitGroupId === group.id ||
                c.sharedLimitGroupId === group.id ||
                group.cardIds?.includes(c.id)
            );

            const totalLimit = Number(
              group.totalLimit !== undefined ? group.totalLimit : group.sharedLimit || 0
            );
            const combinedOutstanding = calculateCreditLimitGroupOutstanding(group, activeCards);
            const availableCredit = calculateCreditLimitGroupAvailableCredit(group, activeCards);
            const utilization = calculateCreditLimitGroupUtilization(group, activeCards);
            const tone = getUtilizationSemanticTone(utilization, {
              creditLimit: totalLimit,
              outstanding: combinedOutstanding,
            });

            return (
              <article
                key={group.id}
                className="p-4 sm:p-5 rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] hover:border-[var(--color-border-strong)] transition-colors space-y-4"
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)] font-heading truncate">
                        {group.name}
                      </span>
                      <span className="text-[11px] text-[var(--color-accent-primary)] font-medium">
                        {group.issuer || group.bankName || 'Shared'}
                      </span>
                    </div>
                    <span className="text-[11px] text-[var(--color-text-muted)] block">
                      {memberCards.length} linked {memberCards.length === 1 ? 'card' : 'cards'} · Counted once in portfolio limit
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onEditGroup(group)}
                    className="af-btn-secondary w-9 min-h-[36px] inline-flex items-center justify-center rounded-lg cursor-pointer shrink-0"
                    title="Edit Shared Pool"
                    aria-label={`Edit ${group.name}`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Primary Deduplicated Pool Metrics */}
                <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
                  <div>
                    <span className="text-[10px] text-[var(--color-text-muted)] block">Shared Limit</span>
                    <div className="text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] tabular-nums font-heading mt-0.5">
                      {totalLimit > 0 ? formatRupee(totalLimit) : 'Not set'}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] text-[var(--color-text-muted)] block">Combined Dues</span>
                    <div className="mt-0.5">
                      <MoneyDisplay
                        amount={combinedOutstanding}
                        size="sm"
                        className={combinedOutstanding > 0 ? 'text-[var(--color-negative)]' : 'text-[var(--color-positive)]'}
                      />
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-[var(--color-text-muted)] block">Available Line</span>
                    <div className="text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] tabular-nums font-heading mt-0.5">
                      {totalLimit > 0 ? formatRupee(availableCredit) : '—'}
                    </div>
                  </div>
                </div>

                {/* Utilization */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[var(--color-text-muted)]">Pool Utilization</span>
                    <span
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-md border tabular-nums"
                      style={{
                        backgroundColor: tone.bg,
                        borderColor: tone.border,
                        color: tone.text,
                      }}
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
                  <span className="text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-[0.12em] block">
                    Member Cards
                  </span>
                  {memberCards.length === 0 ? (
                    <p className="text-xs text-[var(--color-text-dim)] italic">
                      No active cards linked to this pool yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-[var(--color-border-subtle)] rounded-xl border border-[var(--color-border-subtle)] overflow-hidden">
                      {memberCards.map((c) => {
                        const out = Number(c.outstanding !== undefined ? c.outstanding : c.outstandingBalance || 0);
                        const isCredit = out < 0;

                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => onSelectCard?.(c)}
                            className="w-full px-3 py-2.5 bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors text-left min-h-[44px]"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <CreditCardIcon className="w-3.5 h-3.5 text-[var(--color-text-dim)] shrink-0" />
                              <span className="font-semibold text-[var(--color-text-primary)] truncate">
                                {c.displayName || c.cardName}
                              </span>
                              <span className="text-[10px] text-[var(--color-text-dim)] font-mono shrink-0 tabular-nums">
                                •••• {c.lastFourDigits ? String(c.lastFourDigits).slice(-4) : '••••'}
                              </span>
                            </div>

                            <span
                              className="font-heading text-xs font-semibold tabular-nums shrink-0"
                              style={{
                                color: isCredit
                                  ? 'var(--color-positive)'
                                  : out > 0
                                  ? 'var(--color-text-primary)'
                                  : 'var(--color-text-dim)',
                              }}
                            >
                              {isCredit ? `${formatRupee(Math.abs(out))} Cr` : formatRupee(out)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
