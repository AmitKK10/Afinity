/**
 * CreditDashboardHero.tsx — Premium V3 Private Banking Editorial Credit Hero
 * Displays deduplicated total credit limits, outstanding liability, available credit
 * (clearly distinguished as a credit line, never owned money), architectural utilization
 * gauge arc, nearest payment deadline, payment safety indicator, and auto-pay coverage.
 */

import React from 'react';
import {
  CreditCard as CreditCardIcon,
  Plus,
  Layers,
  TrendingDown,
  FileText,
  ArrowDownLeft,
  ShieldCheck,
  AlertTriangle,
  CalendarClock,
  RefreshCw,
} from 'lucide-react';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { formatRupee, formatFinancialDate } from '../../utils/formatters';
import { CreditPositionSummary, CardBillingCycleInfo } from '../../services/calculations';
import { getUtilizationSemanticTone } from '../../utils/creditCardsDisplayPrefs';
import { CreditCard, CreditCardSafetyReport } from '../../types';

export interface NearestDueSpotlight {
  card: CreditCard;
  cycle: CardBillingCycleInfo;
  outstanding: number;
}

interface CreditDashboardHeroProps {
  creditPosition: CreditPositionSummary;
  safetyReport?: CreditCardSafetyReport | null;
  nearestDue?: NearestDueSpotlight | null;
  autoPayCoverage?: { enabledCount: number; totalActive: number; coveredAmount: number };
  overdueCount?: number;
  overLimitCount?: number;
  onAddCardClick: () => void;
  onManageGroupsClick: () => void;
  onPayCardClick?: () => void;
  onExportPdfClick?: () => void;
  onJumpToSafety?: () => void;
  onJumpToBilling?: () => void;
}

const ARC_RADIUS = 52;
const ARC_CIRCUMFERENCE = Math.PI * ARC_RADIUS;

export const CreditDashboardHero: React.FC<CreditDashboardHeroProps> = ({
  creditPosition,
  safetyReport,
  nearestDue,
  autoPayCoverage,
  overdueCount = 0,
  overLimitCount = 0,
  onAddCardClick,
  onManageGroupsClick,
  onPayCardClick,
  onExportPdfClick,
  onJumpToSafety,
  onJumpToBilling,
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

  const tone = getUtilizationSemanticTone(totalUtilization, {
    creditLimit: totalCreditLimit,
    outstanding: totalCreditLiability,
  });

  const clampedPct = totalCreditLimit > 0 ? Math.min(100, Math.max(0, totalUtilization)) : 0;
  const dashOffset = ARC_CIRCUMFERENCE * (1 - clampedPct / 100);

  // Payment safety summary label & color strictly from authoritative CreditSafetyReport
  let safetyLabel = 'Manual Settlement';
  let safetySub = 'No auto-pay cards recorded';
  let safetyColor = 'var(--color-text-secondary)';
  let safetyBg = 'var(--color-bg-subtle)';
  let safetyBorder = 'var(--color-border-subtle)';
  let SafetyIcon = ShieldCheck;

  if (safetyReport) {
    if (safetyReport.totalCardsWithAutoPay === 0) {
      if (totalCreditLiability <= 0) {
        safetyLabel = 'All Settled';
        safetySub = 'Zero active liability';
        safetyColor = 'var(--color-positive)';
        safetyBg = 'var(--color-positive-soft)';
        safetyBorder = 'var(--color-positive-border)';
      } else {
        safetyLabel = 'Manual Pay';
        safetySub = 'No local auto-pay enabled';
      }
    } else if (safetyReport.hasInsufficientBalance) {
      const insufficientCount = safetyReport.evaluations.filter((e) => e.status === 'INSUFFICIENT').length;
      const unlinkedCount = safetyReport.evaluations.filter((e) => e.status === 'NO_BANK_LINKED').length;
      SafetyIcon = AlertTriangle;
      if (insufficientCount > 0) {
        safetyLabel = 'Shortfall Risk';
        safetySub = `${formatRupee(safetyReport.totalShortfall)} deficit`;
        safetyColor = 'var(--color-negative)';
        safetyBg = 'var(--color-negative-soft)';
        safetyBorder = 'var(--color-negative-border)';
      } else if (unlinkedCount > 0) {
        safetyLabel = 'Bank Unlinked';
        safetySub = `${unlinkedCount} card${unlinkedCount === 1 ? '' : 's'} need a bank`;
        safetyColor = 'var(--color-warning)';
        safetyBg = 'var(--color-warning-soft)';
        safetyBorder = 'var(--color-warning-border)';
      }
    } else {
      safetyLabel = 'Covered';
      safetySub = `${formatRupee(safetyReport.totalAutoPayCommitment)} checked locally`;
      safetyColor = 'var(--color-positive)';
      safetyBg = 'var(--color-positive-soft)';
      safetyBorder = 'var(--color-positive-border)';
    }
  }

  return (
    <section
      id="credit-dashboard-hero"
      aria-label="Credit portfolio overview"
      className="af-hero rounded-2xl p-5 sm:p-7 relative overflow-hidden border border-[var(--color-border-default)]"
    >
      {/* Subtle architectural hairline accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full opacity-[0.07]"
        style={{
          background:
            'radial-gradient(circle, var(--color-accent-primary) 0%, transparent 70%)',
        }}
      />

      <div className="relative z-10 space-y-6">
        {/* Top Editorial Masthead & Asymmetric Action Cluster */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--color-text-muted)]">
              <CreditCardIcon className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0" />
              <span>Credit Card Command Center</span>
            </div>
            <p className="text-xs text-[var(--color-text-secondary)]">
              {activeCardsCount} active {activeCardsCount === 1 ? 'card' : 'cards'}
              {sharedGroupsCount > 0 ? ` · ${sharedGroupsCount} shared ${sharedGroupsCount === 1 ? 'pool' : 'pools'}` : ''}
              {overdueCount > 0 ? ` · ${overdueCount} overdue` : ''}
              {overLimitCount > 0 ? ` · ${overLimitCount} over limit` : ''}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            {onPayCardClick && (
              <button
                type="button"
                id="btn-credit-pay-dues"
                onClick={onPayCardClick}
                className="af-btn-primary inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer font-heading whitespace-nowrap shrink-0"
              >
                <TrendingDown className="w-3.5 h-3.5 shrink-0" />
                <span>Pay Dues</span>
              </button>
            )}

            <button
              type="button"
              id="btn-credit-add-card"
              onClick={onAddCardClick}
              className="af-btn-secondary inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer font-heading whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Add Card</span>
            </button>

            <button
              type="button"
              id="btn-credit-shared-pools"
              onClick={onManageGroupsClick}
              className="af-btn-secondary inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer font-heading whitespace-nowrap shrink-0"
            >
              <Layers className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0" />
              <span className="hidden sm:inline">Shared Pools</span>
              <span className="sm:hidden">Pools</span>
            </button>

            {onExportPdfClick && (
              <button
                type="button"
                id="btn-credit-export-pdf"
                onClick={onExportPdfClick}
                className="af-btn-secondary inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer font-heading whitespace-nowrap shrink-0"
                title="Export Credit Statement PDF"
              >
                <FileText className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0" />
                <span className="hidden sm:inline">Export PDF</span>
                <span className="sm:hidden">PDF</span>
              </button>
            )}
          </div>
        </div>

        {/* Centerpiece: Asymmetric Liability Typography + Architectural Utilization Arc */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pt-1 border-t border-[var(--color-border-subtle)]">
          {/* Left: Total Outstanding Liability */}
          <div className="lg:col-span-7 space-y-3 pt-2 lg:pt-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
                Total Outstanding Liability
              </span>
              <span
                className="text-[11px] font-semibold px-2 py-0.5 rounded-md border tabular-nums"
                style={{
                  backgroundColor: tone.bg,
                  borderColor: tone.border,
                  color: tone.text,
                }}
              >
                {tone.label}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-3">
              <MoneyDisplay
                amount={totalCreditLiability}
                size="hero"
                className="text-[var(--color-text-primary)] tracking-tight leading-none"
              />
              {totalCreditBalanceRefund > 0 && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-positive)] tabular-nums">
                  <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" />
                  <span>{formatRupee(totalCreditBalanceRefund)} refund credit</span>
                </span>
              )}
            </div>

            {/* Deduplicated Limit & Available Credit Line (Explicitly NOT an owned asset) */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1">
              <div className="space-y-0.5">
                <span className="text-[11px] text-[var(--color-text-muted)] block">
                  Deduplicated Credit Limit
                </span>
                <span className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)] tabular-nums font-heading">
                  {totalCreditLimit > 0 ? formatRupee(totalCreditLimit) : 'Not set'}
                </span>
              </div>

              <div className="hidden sm:block h-8 w-px bg-[var(--color-border-subtle)]" aria-hidden="true" />

              <div className="space-y-0.5">
                <span className="text-[11px] text-[var(--color-text-muted)] block">
                  Available Credit Line
                </span>
                <span className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)] tabular-nums font-heading">
                  {totalCreditLimit > 0 ? formatRupee(totalAvailableCredit) : '—'}
                </span>
              </div>

              <span className="text-[11px] text-[var(--color-text-dim)] w-full sm:w-auto sm:ml-auto">
                Credit limit is borrowing capacity, not owned money or a net-worth asset.
              </span>
            </div>
          </div>

          {/* Right: Architectural Half-Arc Utilization Instrument */}
          <div className="lg:col-span-5 flex flex-col items-center lg:items-end justify-center">
            <div className="w-full max-w-[260px] flex flex-col items-center">
              <svg
                viewBox="0 0 132 76"
                className="w-full h-auto max-w-[220px] overflow-visible"
                role="img"
                aria-label={`Overall credit utilization ${totalCreditLimit > 0 ? `${totalUtilization}%` : 'not available'}`}
              >
                {/* Background Track */}
                <path
                  d={`M ${66 - ARC_RADIUS} 66 A ${ARC_RADIUS} ${ARC_RADIUS} 0 0 1 ${66 + ARC_RADIUS} 66`}
                  fill="none"
                  stroke="var(--color-border-default)"
                  strokeWidth="8"
                  strokeLinecap="round"
                />
                {/* 30% Healthy Reference Tick */}
                <line
                  x1="35.5"
                  y1="26"
                  x2="39.5"
                  y2="31.5"
                  stroke="var(--color-text-dim)"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
                {/* Active Utilization Arc */}
                {totalCreditLimit > 0 && clampedPct > 0 && (
                  <path
                    d={`M ${66 - ARC_RADIUS} 66 A ${ARC_RADIUS} ${ARC_RADIUS} 0 0 1 ${66 + ARC_RADIUS} 66`}
                    fill="none"
                    stroke={tone.stroke}
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={ARC_CIRCUMFERENCE}
                    strokeDashoffset={dashOffset}
                  />
                )}
                <text
                  x="66"
                  y="54"
                  textAnchor="middle"
                  fill="var(--color-text-primary)"
                  className="font-heading"
                  style={{ fontSize: '20px', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}
                >
                  {totalCreditLimit > 0 ? `${totalUtilization}%` : '—'}
                </text>
                <text
                  x="66"
                  y="70"
                  textAnchor="middle"
                  fill="var(--color-text-muted)"
                  style={{ fontSize: '8.5px', fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase' }}
                >
                  {totalCreditLimit > 0 ? 'Overall Utilized' : 'No Limit Set'}
                </text>
              </svg>

              <div className="w-full flex items-center justify-between text-[10px] text-[var(--color-text-dim)] mt-0.5 px-2 tabular-nums">
                <span>0%</span>
                <span>30% target</span>
                <span>100%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Lower Intelligence Strip: Nearest Deadline · Payment Safety · Auto-Pay Coverage */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-4 border-t border-[var(--color-border-subtle)]">
          {/* Nearest Payment Deadline */}
          <button
            type="button"
            onClick={onJumpToBilling}
            className="text-left p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)] transition-colors cursor-pointer space-y-1 min-h-[44px]"
          >
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-text-muted)]">
              <CalendarClock className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0" />
              <span>Nearest Payment Deadline</span>
            </div>
            {nearestDue ? (
              <>
                <div
                  className="text-sm font-semibold tabular-nums font-heading truncate"
                  style={{
                    color: nearestDue.cycle.isOverdue
                      ? 'var(--color-negative)'
                      : nearestDue.cycle.daysUntilDue <= 5
                      ? 'var(--color-warning)'
                      : 'var(--color-text-primary)',
                  }}
                >
                  {nearestDue.cycle.currentDueDate
                    ? formatFinancialDate(nearestDue.cycle.currentDueDate)
                    : 'Date unavailable'}
                  {' · '}
                  {formatRupee(nearestDue.outstanding)}
                </div>
                <div className="text-[11px] text-[var(--color-text-dim)] truncate">
                  {nearestDue.card.displayName || nearestDue.card.cardName} ·{' '}
                  {nearestDue.cycle.isOverdue
                    ? `${Math.abs(nearestDue.cycle.daysUntilDue)}d overdue`
                    : nearestDue.cycle.daysUntilDue === 0
                    ? 'Due today'
                    : `In ${nearestDue.cycle.daysUntilDue}d`}
                </div>
              </>
            ) : (
              <>
                <div className="text-sm font-semibold text-[var(--color-positive)] font-heading">
                  No Pending Dues
                </div>
                <div className="text-[11px] text-[var(--color-text-dim)]">
                  No active unpaid billing deadlines
                </div>
              </>
            )}
          </button>

          {/* Payment Safety Indicator */}
          <button
            type="button"
            onClick={onJumpToSafety}
            className="text-left p-3.5 rounded-xl border hover:opacity-95 transition-opacity cursor-pointer space-y-1 min-h-[44px]"
            style={{
              backgroundColor: safetyBg,
              borderColor: safetyBorder,
            }}
          >
            <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: safetyColor }}>
              <SafetyIcon className="w-3.5 h-3.5 shrink-0" />
              <span>Payment Safety</span>
            </div>
            <div className="text-sm font-semibold font-heading" style={{ color: safetyColor }}>
              {safetyLabel}
            </div>
            <div className="text-[11px] text-[var(--color-text-secondary)] truncate tabular-nums">
              {safetySub}
            </div>
          </button>

          {/* Auto-Pay Coverage (Explicitly local tracking) */}
          <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-text-muted)]">
              <RefreshCw className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0" />
              <span>Auto-Pay Coverage</span>
            </div>
            <div className="text-sm font-semibold text-[var(--color-text-primary)] font-heading tabular-nums">
              {autoPayCoverage
                ? `${autoPayCoverage.enabledCount} of ${autoPayCoverage.totalActive} cards`
                : '0 active'}
            </div>
            <div className="text-[11px] text-[var(--color-text-dim)] truncate">
              Locally tracked · not bank-verified
            </div>
          </div>
        </div>

        {/* Unboxed Editorial Ownership & Responsibility Hairline Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-3 pt-4 border-t border-[var(--color-border-subtle)] text-xs">
          <div>
            <span className="text-[11px] text-[var(--color-text-muted)] block">My Cards (Self)</span>
            <div className="font-semibold text-[var(--color-text-primary)] tabular-nums font-heading mt-0.5">
              {formatRupee(ownerSummary.self.totalOutstanding)}
            </div>
            <span className="text-[11px] text-[var(--color-text-dim)]">
              {ownerSummary.self.cardCount} {ownerSummary.self.cardCount === 1 ? 'card' : 'cards'}
            </span>
          </div>

          <div>
            <span className="text-[11px] text-[var(--color-text-muted)] block">Parent Cards</span>
            <div className="font-semibold text-[var(--color-text-primary)] tabular-nums font-heading mt-0.5">
              {formatRupee(ownerSummary.parent.totalOutstanding)}
            </div>
            <span className="text-[11px] text-[var(--color-text-dim)]">
              {ownerSummary.parent.cardCount} {ownerSummary.parent.cardCount === 1 ? 'card' : 'cards'}
            </span>
          </div>

          <div>
            <span className="text-[11px] text-[var(--color-text-muted)] block">Cards I Pay</span>
            <div className="font-semibold text-[var(--color-text-primary)] tabular-nums font-heading mt-0.5">
              {formatRupee(managedSummary.iPay.totalOutstanding)}
            </div>
            <span className="text-[11px] text-[var(--color-text-dim)]">
              {managedSummary.iPay.cardCount} {managedSummary.iPay.cardCount === 1 ? 'card' : 'cards'}
            </span>
          </div>

          <div>
            <span className="text-[11px] text-[var(--color-text-muted)] block">Others Pay</span>
            <div className="font-semibold text-[var(--color-text-primary)] tabular-nums font-heading mt-0.5">
              {formatRupee(managedSummary.iDontPay.totalOutstanding)}
            </div>
            <span className="text-[11px] text-[var(--color-text-dim)]">
              {managedSummary.iDontPay.cardCount} {managedSummary.iDontPay.cardCount === 1 ? 'card' : 'cards'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
