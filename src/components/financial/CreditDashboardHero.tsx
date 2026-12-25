/**
 * CreditDashboardHero.tsx — Premium Credit Summary Command Center (Step 6B)
 * Displays deduplicated total credit limits, portfolio outstanding dues,
 * available credit, overall utilization, and owner/manager breakdown.
 */

import React from 'react';
import {
  CreditCard as CreditCardIcon,
  Plus,
  Layers,
  TrendingDown,
  FileText,
  ArrowDownLeft,
} from 'lucide-react';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { ProgressBar } from '../ui/ProgressBar';
import { formatRupee } from '../../utils/formatters';
import { CreditPositionSummary, getCreditUtilizationInfo } from '../../services/calculations';

interface CreditDashboardHeroProps {
  creditPosition: CreditPositionSummary;
  onAddCardClick: () => void;
  onManageGroupsClick: () => void;
  onPayCardClick?: () => void;
  onExportPdfClick?: () => void;
}

export const CreditDashboardHero: React.FC<CreditDashboardHeroProps> = ({
  creditPosition,
  onAddCardClick,
  onManageGroupsClick,
  onPayCardClick,
  onExportPdfClick,
}) => {
  const {
    totalCreditLimit,
    totalAvailableCredit,
    totalUtilization,
    totalCreditLiability,
    totalCreditBalanceRefund,
    activeCardsCount,
    sharedGroupsCount,
    ownerSummary,
    managedSummary,
  } = creditPosition;

  const utilInfo = getCreditUtilizationInfo(totalUtilization);

  return (
    <div
      id="credit-dashboard-hero"
      className="af-hero rounded-2xl p-5 sm:p-6 relative overflow-hidden"
    >
      <div className="relative z-10 space-y-5">
        {/* Header Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] flex items-center justify-center text-[var(--color-negative)]">
              <CreditCardIcon className="w-4 h-4" />
            </div>
            <div>
              <span className="text-sm font-semibold text-[var(--color-text-primary)] font-heading block">
                Credit Cards
              </span>
              <span className="text-[11px] text-[var(--color-text-muted)] block">
                {activeCardsCount} active cards{sharedGroupsCount > 0 ? ` · ${sharedGroupsCount} shared pools` : ''}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onExportPdfClick && (
              <button
                type="button"
                id="btn-credit-export-pdf"
                onClick={onExportPdfClick}
                className="af-btn-secondary inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer font-heading whitespace-nowrap"
                title="Export Credit Statement PDF"
              >
                <FileText className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                <span className="hidden sm:inline">Export PDF</span>
                <span className="sm:hidden">PDF</span>
              </button>
            )}

            {onPayCardClick && (
              <button
                type="button"
                onClick={onPayCardClick}
                className="af-btn-primary inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer font-heading whitespace-nowrap"
              >
                <TrendingDown className="w-3.5 h-3.5" />
                <span>Pay Dues</span>
              </button>
            )}

            <button
              type="button"
              onClick={onManageGroupsClick}
              className="af-btn-secondary inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer font-heading whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              <span className="hidden sm:inline">Shared Pools</span>
              <span className="sm:hidden">Pools</span>
            </button>

            <button
              type="button"
              onClick={onAddCardClick}
              className="af-btn-secondary inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer font-heading whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Card</span>
            </button>
          </div>
        </div>

        {/* Primary Metrics Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center pt-1">
          <div>
            <span className="text-xs font-medium text-[var(--color-text-muted)] block mb-1">
              Net outstanding liabilities
            </span>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <MoneyDisplay amount={totalCreditLiability} size="2xl" className="text-[var(--color-negative)]" />
              <span className={`text-xs px-2 py-0.5 rounded-md font-semibold border tabular-nums ${utilInfo.badgeClass}`}>
                {totalUtilization}% · {utilInfo.label}
              </span>
            </div>

            {totalCreditBalanceRefund > 0 && (
              <div className="mt-1.5 flex items-center gap-1.5 text-xs text-[var(--color-positive)] font-medium tabular-nums">
                <ArrowDownLeft className="w-3.5 h-3.5" />
                <span>+{formatRupee(totalCreditBalanceRefund)} refund / credit balance</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="af-card-subtle p-3 rounded-xl">
              <span className="text-[11px] text-[var(--color-text-muted)] block">Total Credit Pool</span>
              <span className="text-sm sm:text-base font-bold text-[var(--color-text-primary)] tabular-nums">
                {formatRupee(totalCreditLimit)}
              </span>
              <span className="text-[11px] text-[var(--color-text-dim)] block truncate">
                Deduplicated limits
              </span>
            </div>

            <div className="af-card-subtle p-3 rounded-xl">
              <span className="text-[11px] text-[var(--color-text-muted)] block">Available Limit</span>
              <span className="text-sm sm:text-base font-bold text-[var(--color-positive)] tabular-nums">
                {formatRupee(totalAvailableCredit)}
              </span>
              <span className="text-[11px] text-[var(--color-text-dim)] block truncate">
                Ready to spend
              </span>
            </div>
          </div>
        </div>

        {/* Portfolio Utilization Progress Bar */}
        <div className="pt-3 border-t border-[var(--color-border-subtle)]">
          <ProgressBar
            value={Math.max(0, totalCreditLiability)}
            max={totalCreditLimit}
            label="Overall Utilization"
            sublabel={`${formatRupee(totalAvailableCredit)} available`}
            showPercentage
            variant="dynamic"
            size="md"
          />
        </div>

        {/* Owner and Responsibility Quick Chips */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
          <div className="p-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs">
            <span className="text-[11px] text-[var(--color-text-muted)] block">My Cards (Self)</span>
            <div className="font-semibold text-[var(--color-text-primary)] mt-0.5 tabular-nums">
              {formatRupee(ownerSummary.self.totalOutstanding)}
            </div>
            <span className="text-[11px] text-[var(--color-accent-primary)] block">{ownerSummary.self.cardCount} cards</span>
          </div>

          <div className="p-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs">
            <span className="text-[11px] text-[var(--color-text-muted)] block">Parent Cards</span>
            <div className="font-semibold text-[var(--color-text-primary)] mt-0.5 tabular-nums">
              {formatRupee(ownerSummary.parent.totalOutstanding)}
            </div>
            <span className="text-[11px] text-[var(--color-warning)] block">{ownerSummary.parent.cardCount} cards</span>
          </div>

          <div className="p-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs">
            <span className="text-[11px] text-[var(--color-text-muted)] block">Cards I Pay</span>
            <div className="font-semibold text-[var(--color-text-primary)] mt-0.5 tabular-nums">
              {formatRupee(managedSummary.iPay.totalOutstanding)}
            </div>
            <span className="text-[11px] text-[var(--color-negative)] block">{managedSummary.iPay.cardCount} cards</span>
          </div>

          <div className="p-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs">
            <span className="text-[11px] text-[var(--color-text-muted)] block">Parent Pays</span>
            <div className="font-semibold text-[var(--color-text-primary)] mt-0.5 tabular-nums">
              {formatRupee(managedSummary.iDontPay.totalOutstanding)}
            </div>
            <span className="text-[11px] text-[var(--color-text-dim)] block">{managedSummary.iDontPay.cardCount} cards</span>
          </div>
        </div>
      </div>
    </div>
  );
};

