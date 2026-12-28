/**
 * CreditBreakdownSection.tsx — Premium V3 Ownership & Responsibility Breakdown
 * Clean editorial hairline comparison between Owner (Self/Parent) and Payment Responsibility.
 */

import React, { useState } from 'react';
import { Users, Wallet } from 'lucide-react';
import { CreditPositionSummary } from '../../services/calculations';
import { formatRupee } from '../../utils/formatters';
import { ProgressBar } from '../ui/ProgressBar';

interface CreditBreakdownSectionProps {
  creditPosition: CreditPositionSummary;
}

export const CreditBreakdownSection: React.FC<CreditBreakdownSectionProps> = ({
  creditPosition,
}) => {
  const [activeTab, setActiveTab] = useState<'owner' | 'management'>('owner');
  const { ownerSummary, managedSummary } = creditPosition;

  const totalOut = Math.max(
    1,
    activeTab === 'owner'
      ? ownerSummary.self.totalOutstanding + ownerSummary.parent.totalOutstanding
      : managedSummary.iPay.totalOutstanding + managedSummary.iDontPay.totalOutstanding
  );

  const rows: Array<{
    key: string;
    title: string;
    subtitle: string;
    outstanding: number;
    limit?: number;
    variant: 'blue' | 'gold' | 'coral' | 'emerald';
  }> =
    activeTab === 'owner'
      ? [
          {
            key: 'self',
            title: 'Self (My Cards)',
            subtitle: `${ownerSummary.self.cardCount} ${ownerSummary.self.cardCount === 1 ? 'card' : 'cards'} owned personally`,
            outstanding: ownerSummary.self.totalOutstanding,
            limit: ownerSummary.self.totalLimit,
            variant: 'blue' as const,
          },
          {
            key: 'parent',
            title: 'Parent / Family Cards',
            subtitle: `${ownerSummary.parent.cardCount} ${ownerSummary.parent.cardCount === 1 ? 'card' : 'cards'} held under family`,
            outstanding: ownerSummary.parent.totalOutstanding,
            limit: ownerSummary.parent.totalLimit,
            variant: 'gold' as const,
          },
        ]
      : [
          {
            key: 'iPay',
            title: 'Cards I Pay / Manage',
            subtitle: `${managedSummary.iPay.cardCount} ${managedSummary.iPay.cardCount === 1 ? 'card' : 'cards'} settled by me`,
            outstanding: managedSummary.iPay.totalOutstanding,
            variant: 'coral' as const,
          },
          {
            key: 'iDontPay',
            title: 'Paid Directly by Others',
            subtitle: `${managedSummary.iDontPay.cardCount} ${managedSummary.iDontPay.cardCount === 1 ? 'card' : 'cards'} settled externally`,
            outstanding: managedSummary.iDontPay.totalOutstanding,
            variant: 'emerald' as const,
          },
        ];

  return (
    <section
      id="credit-breakdown-section"
      className="rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] p-4 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {activeTab === 'owner' ? (
            <Users className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />
          ) : (
            <Wallet className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />
          )}
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)] font-heading">
              Exposure Breakdown
            </h3>
            <p className="text-[11px] text-[var(--color-text-muted)]">
              Distinguish card ownership from monthly settlement responsibility.
            </p>
          </div>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('owner')}
            className={`px-3 min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer font-heading transition-colors whitespace-nowrap ${
              activeTab === 'owner'
                ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] border border-[var(--color-border-default)]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-transparent'
            }`}
          >
            By Owner
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('management')}
            className={`px-3 min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer font-heading transition-colors whitespace-nowrap ${
              activeTab === 'management'
                ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] border border-[var(--color-border-default)]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-transparent'
            }`}
          >
            By Responsibility
          </button>
        </div>
      </div>

      <div className="divide-y divide-[var(--color-border-subtle)]">
        {rows.map((row) => {
          const share = Math.round((Math.max(0, row.outstanding) / totalOut) * 100);
          return (
            <div key={row.key} className="py-3.5 first:pt-1 last:pb-1 space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--color-text-primary)] font-heading">
                    {row.title}
                  </div>
                  <div className="text-[11px] text-[var(--color-text-muted)]">
                    {row.subtitle}
                    {row.limit !== undefined ? ` · Limit ${formatRupee(row.limit)}` : ''}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)] tabular-nums font-heading">
                    {formatRupee(row.outstanding)}
                  </div>
                  <div className="text-[10px] text-[var(--color-text-dim)] tabular-nums">
                    {share}% of total dues
                  </div>
                </div>
              </div>
              <ProgressBar
                value={Math.max(0, row.outstanding)}
                max={totalOut}
                showPercentage={false}
                variant={row.variant}
                size="sm"
              />
            </div>
          );
        })}
      </div>
    </section>
  );
};
