import React from 'react';
import {
  Plus,
  Repeat,
  Landmark,
  ArrowRightLeft,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
} from 'lucide-react';
import { formatRupee, formatPercentage, formatRelativeTime } from '../../utils/formatters';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { cn } from '../../utils/cn';

interface InvestmentPortfolioHeroProps {
  totalValuation: number;
  totalInvested: number;
  totalPnL: number;
  totalReturnPct: number;
  activeHoldingsCount: number;
  archivedHoldingsCount: number;
  unpricedHoldingsCount: number;
  growwCashBalance: number;
  activeSipCount: number;
  monthlySipCommitment: number;
  activeIpoCount: number;
  blockedIpoAmount: number;
  lastSyncedAt?: string;
  isRefreshingPrices?: boolean;
  onAddHolding: () => void;
  onRecordInvestment: () => void;
  onAddSip: () => void;
  onTrackIpo: () => void;
  onRefreshPrices?: () => void;
}

export const InvestmentPortfolioHero: React.FC<InvestmentPortfolioHeroProps> = ({
  totalValuation,
  totalInvested,
  totalPnL,
  totalReturnPct,
  activeHoldingsCount,
  archivedHoldingsCount,
  unpricedHoldingsCount,
  growwCashBalance,
  activeSipCount,
  monthlySipCommitment,
  activeIpoCount,
  blockedIpoAmount,
  lastSyncedAt,
  isRefreshingPrices = false,
  onAddHolding,
  onRecordInvestment,
  onAddSip,
  onTrackIpo,
  onRefreshPrices,
}) => {
  const isGain = totalPnL >= 0;
  const hasHoldings = activeHoldingsCount > 0;
  const hasValuation = totalValuation > 0 || totalInvested > 0;

  return (
    <section
      id="investment-portfolio-hero"
      className="af-hero rounded-2xl p-5 sm:p-7 relative overflow-hidden"
    >
      {/* Subtle editorial top hairline accent */}
      <div
        className="pointer-events-none absolute inset-x-6 top-0 h-px opacity-70"
        style={{
          background:
            'linear-gradient(90deg, transparent, var(--color-border-highlight), transparent)',
        }}
      />

      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left: Primary Portfolio Figure & Return Statement */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--color-text-muted)]">
              Investments &amp; Portfolio
            </span>
            {lastSyncedAt && (
              <button
                type="button"
                onClick={onRefreshPrices}
                disabled={isRefreshingPrices || !onRefreshPrices}
                className="inline-flex items-center gap-1.5 text-[11px] text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)] transition-colors disabled:opacity-60 cursor-pointer"
                title="Refresh market prices"
              >
                <RefreshCw
                  className={cn('w-3 h-3', isRefreshingPrices && 'animate-spin')}
                />
                <span>
                  {isRefreshingPrices
                    ? 'Updating quotes…'
                    : `Synced ${formatRelativeTime(lastSyncedAt)}`}
                </span>
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="text-[36px] sm:text-[46px] leading-[1.04] tracking-[-0.025em] font-display font-medium text-[var(--color-text-primary)] tabular-nums">
              <MoneyDisplay amount={totalValuation} size="hero" />
            </div>

            {hasHoldings && hasValuation ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5">
                <span
                  className={cn(
                    'inline-flex items-center gap-1 text-sm sm:text-[15px] font-semibold tabular-nums',
                    isGain
                      ? 'text-[var(--color-positive)]'
                      : 'text-[var(--color-negative)]'
                  )}
                >
                  {isGain ? (
                    <ArrowUpRight className="w-4 h-4 shrink-0" />
                  ) : (
                    <ArrowDownRight className="w-4 h-4 shrink-0" />
                  )}
                  <span>{formatRupee(totalPnL, { showSign: true })}</span>
                  <span className="text-xs sm:text-[13px] font-medium opacity-90">
                    ({formatPercentage(totalReturnPct, true)})
                  </span>
                </span>
                <span className="text-xs text-[var(--color-text-dim)]">
                  Total unrealized return
                </span>
              </div>
            ) : (
              <p className="text-xs sm:text-sm text-[var(--color-text-muted)]">
                {hasHoldings
                  ? 'Add valuation or cost basis to calculate portfolio returns.'
                  : 'Track equities, mutual funds, ETFs, gold, SGBs and private holdings.'}
              </p>
            )}
          </div>

          {/* Hairline stat row */}
          <div className="grid grid-cols-3 gap-4 pt-3 border-t border-[var(--color-divider)]">
            <div className="min-w-0">
              <span className="block text-[10px] sm:text-[11px] uppercase tracking-[0.1em] text-[var(--color-text-dim)]">
                Invested
              </span>
              <span className="block mt-1 text-sm sm:text-base font-semibold text-[var(--color-text-primary)] tabular-nums truncate">
                {formatRupee(totalInvested)}
              </span>
            </div>

            <div className="min-w-0 pl-3 border-l border-[var(--color-divider)]">
              <span className="block text-[10px] sm:text-[11px] uppercase tracking-[0.1em] text-[var(--color-text-dim)] whitespace-nowrap">
                Holdings
              </span>
              <span className="block mt-1 text-sm sm:text-base font-semibold text-[var(--color-text-primary)] tabular-nums">
                {activeHoldingsCount}
                {archivedHoldingsCount > 0 && (
                  <span className="text-[11px] font-normal text-[var(--color-text-dim)] ml-1">
                    · {archivedHoldingsCount} archived
                  </span>
                )}
              </span>
            </div>

            <div className="min-w-0 pl-3 border-l border-[var(--color-divider)]">
              <span className="block text-[10px] sm:text-[11px] uppercase tracking-[0.1em] text-[var(--color-text-dim)]">
                Valuation
              </span>
              <span
                className={cn(
                  'block mt-1 text-xs sm:text-[13px] font-semibold truncate',
                  unpricedHoldingsCount > 0
                    ? 'text-[var(--color-warning)]'
                    : hasHoldings
                    ? 'text-[var(--color-positive)]'
                    : 'text-[var(--color-text-muted)]'
                )}
              >
                {!hasHoldings
                  ? 'Empty'
                  : unpricedHoldingsCount > 0
                  ? `${unpricedHoldingsCount} unpriced`
                  : 'All priced'}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Quiet Editorial Companion Rail */}
        <div className="lg:col-span-5 lg:pl-7 lg:border-l lg:border-[var(--color-divider)] flex flex-col justify-between gap-5">
          <div className="divide-y divide-[var(--color-divider)]">
            <div className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
              <div className="min-w-0">
                <span className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  Broker Cash (Groww)
                </span>
                <span className="block text-[11px] text-[var(--color-text-dim)]">
                  Counted separately under wallets
                </span>
              </div>
              <span className="text-sm font-semibold tabular-nums text-[var(--color-text-primary)] shrink-0">
                {formatRupee(growwCashBalance)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <span className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  Active SIP Mandates
                </span>
                <span className="block text-[11px] text-[var(--color-text-dim)]">
                  {activeSipCount} {activeSipCount === 1 ? 'schedule' : 'schedules'} running
                </span>
              </div>
              <span className="text-sm font-semibold tabular-nums text-[var(--color-text-primary)] shrink-0">
                {formatRupee(monthlySipCommitment)}
                <span className="text-[11px] font-normal text-[var(--color-text-dim)]">/mo</span>
              </span>
            </div>

            {activeIpoCount > 0 && (
              <div className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <span className="block text-xs font-medium text-[var(--color-text-secondary)]">
                    IPO Funds Blocked
                  </span>
                  <span className="block text-[11px] text-[var(--color-text-dim)]">
                    {activeIpoCount} pending {activeIpoCount === 1 ? 'application' : 'applications'}
                  </span>
                </div>
                <span className="text-sm font-semibold tabular-nums text-[var(--color-warning)] shrink-0">
                  {formatRupee(blockedIpoAmount)}
                </span>
              </div>
            )}
          </div>

          {/* Differentiated Action Hierarchy */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              id="btn-hero-add-holding"
              type="button"
              onClick={onAddHolding}
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[42px] rounded-xl text-xs sm:text-[13px] font-semibold bg-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-hover)] text-[var(--color-accent-contrast)] transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Holding</span>
            </button>

            <button
              id="btn-hero-record-investment"
              type="button"
              onClick={onRecordInvestment}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[42px] rounded-xl text-xs font-medium border border-[var(--color-border-strong)] bg-[var(--color-bg-elevated)] hover:bg-[var(--color-bg-hover)] text-[var(--color-text-primary)] transition-colors cursor-pointer shrink-0"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
              <span>Record Buy</span>
            </button>

            <button
              id="btn-hero-add-sip"
              type="button"
              onClick={onAddSip}
              className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[42px] rounded-xl text-xs font-medium border border-[var(--color-border-default)] hover:bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer shrink-0"
            >
              <Repeat className="w-3.5 h-3.5" />
              <span>New SIP</span>
            </button>

            <button
              id="btn-hero-track-ipo"
              type="button"
              onClick={onTrackIpo}
              className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[42px] rounded-xl text-xs font-medium border border-[var(--color-border-default)] hover:bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer shrink-0"
            >
              <Landmark className="w-3.5 h-3.5" />
              <span>Track IPO</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
