import React from 'react';
import {
  Wallet,
  Building2,
  Banknote,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { LiquidityHealthAnalysis, FinancialPressureBreakdown } from '../../types';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface LiquidityPressureCardProps {
  liquidity: LiquidityHealthAnalysis;
  pressure: FinancialPressureBreakdown;
  className?: string;
}

export const LiquidityPressureCard: React.FC<LiquidityPressureCardProps> = ({
  liquidity,
  pressure,
  className,
}) => {
  return (
    <section
      id="liquidity-pressure-card"
      className={cn(
        'af-card rounded-2xl p-5 sm:p-6 border border-[var(--color-border-default)] space-y-6',
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[var(--color-border-subtle)]">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-info)] mb-0.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Liquidity &amp; Pressure Analysis</span>
          </div>
          <h2 className="text-base sm:text-lg font-semibold text-[var(--color-text-primary)] font-heading">
            Liquid Reserves vs Upcoming Commitments
          </h2>
        </div>

        <span
          className={cn(
            'px-3 py-1 rounded-lg text-xs font-semibold border whitespace-nowrap self-start sm:self-auto',
            liquidity.status === 'SURPLUS'
              ? 'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]'
              : liquidity.status === 'TIGHT'
              ? 'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-[var(--color-warning-border)]'
              : 'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]'
          )}
        >
          {liquidity.status === 'SURPLUS'
            ? 'Surplus Reserve'
            : liquidity.status === 'TIGHT'
            ? 'Tight Coverage (<1.5×)'
            : 'Deficit Risk (<1.0×)'}
        </span>
      </div>

      {/* Liquid Funds Breakdown */}
      <div className="space-y-3">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
          Available Liquid Funds (Immediate Access)
        </div>
        <div className="grid grid-cols-1 min-[390px]:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
            <div className="text-[11px] text-[var(--color-text-muted)] flex items-center justify-between gap-2">
              <span>Bank Accounts</span>
              <Building2 className="w-3.5 h-3.5 text-[var(--color-info)] shrink-0" />
            </div>
            <div className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)] font-heading tabular-nums mt-1">
              {formatRupee(liquidity.bankBalance)}
            </div>
          </div>

          <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
            <div className="text-[11px] text-[var(--color-text-muted)] flex items-center justify-between gap-2">
              <span>Physical Cash</span>
              <Banknote className="w-3.5 h-3.5 text-[var(--color-positive)] shrink-0" />
            </div>
            <div className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)] font-heading tabular-nums mt-1">
              {formatRupee(liquidity.cashBalance)}
            </div>
          </div>

          <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
            <div className="text-[11px] text-[var(--color-text-muted)] flex items-center justify-between gap-2">
              <span>Digital Wallets</span>
              <Wallet className="w-3.5 h-3.5 text-[var(--color-info)] shrink-0" />
            </div>
            <div className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)] font-heading tabular-nums mt-1">
              {formatRupee(liquidity.walletBalance)}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)]">
            <div className="text-[11px] text-[var(--color-positive)] flex items-center justify-between gap-2 font-medium">
              <span>Total Liquid</span>
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            </div>
            <div className="text-sm sm:text-base font-semibold text-[var(--color-positive)] font-heading tabular-nums mt-1">
              {formatRupee(liquidity.totalLiquid)}
            </div>
          </div>
        </div>
      </div>

      {/* 7-Day & 30-Day Obligations */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          {
            label: 'Next 7 Days Obligations',
            total: pressure.totalNext7Days,
            sips: pressure.sipsNext7Days,
            cards: pressure.creditCardsNext7Days,
            bills: pressure.billsNext7Days,
            payables: pressure.khatabookPayablesNext7Days,
            coverage: liquidity.coverage7Days,
          },
          {
            label: 'Next 30 Days Obligations',
            total: pressure.totalNext30Days,
            sips: pressure.sipsNext30Days,
            cards: pressure.creditCardsNext30Days,
            bills: pressure.billsNext30Days,
            payables: pressure.khatabookPayablesNext30Days,
            coverage: liquidity.coverage30Days,
          },
        ].map((win) => (
          <div
            key={win.label}
            className="af-card-subtle p-4 rounded-xl border border-[var(--color-border-subtle)] space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-info)]">
                {win.label}
              </span>
              <span className="text-sm font-semibold text-[var(--color-text-primary)] tabular-nums">
                {formatRupee(win.total)}
              </span>
            </div>

            <div className="space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between text-[var(--color-text-secondary)]">
                <span>SIP Deductions</span>
                <span className="text-[var(--color-text-primary)]">{formatRupee(win.sips)}</span>
              </div>
              <div className="flex justify-between text-[var(--color-text-secondary)]">
                <span>Credit Card Dues</span>
                <span className="text-[var(--color-text-primary)]">{formatRupee(win.cards)}</span>
              </div>
              <div className="flex justify-between text-[var(--color-text-secondary)]">
                <span>Recurring Bills</span>
                <span className="text-[var(--color-text-primary)]">{formatRupee(win.bills)}</span>
              </div>
              <div className="flex justify-between text-[var(--color-text-secondary)]">
                <span>Khatabook Payables</span>
                <span className="text-[var(--color-text-primary)]">{formatRupee(win.payables)}</span>
              </div>
            </div>

            <div className="pt-2.5 border-t border-[var(--color-border-subtle)] flex items-center justify-between text-xs tabular-nums">
              <span className="text-[var(--color-text-muted)]">Coverage Ratio</span>
              <span
                className={cn(
                  'font-semibold',
                  win.coverage === null || win.coverage >= 1.5
                    ? 'text-[var(--color-positive)]'
                    : win.coverage >= 1.0
                    ? 'text-[var(--color-warning)]'
                    : 'text-[var(--color-negative)]'
                )}
              >
                {win.coverage !== null ? `${win.coverage}×` : 'No Dues'}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Net Buffer Strip */}
      <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <span className="text-[var(--color-text-secondary)]">
          30-Day Net Liquidity Buffer (Liquid Funds − 30-Day Commitments)
        </span>
        <span
          className={cn(
            'font-semibold text-sm tabular-nums',
            liquidity.netBuffer30Days >= 0 ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]'
          )}
        >
          {formatRupee(liquidity.netBuffer30Days, { showSign: true })}
        </span>
      </div>
    </section>
  );
};
