import React from 'react';
import { useNavigate } from 'react-router-dom';
import { CreditCard, ArrowRight } from 'lucide-react';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface CreditSafetyHealthCardProps {
  creditHealth: {
    totalLimit: number;
    totalOutstanding: number;
    utilizationPct: number;
    nearestDueCardName?: string;
    nearestDueDate?: string;
    nearestDueAmount?: number;
    safetyStatus: string;
  };
  className?: string;
}

export const CreditSafetyHealthCard: React.FC<CreditSafetyHealthCardProps> = ({
  creditHealth,
  className,
}) => {
  const navigate = useNavigate();
  const availableCredit = Math.max(0, creditHealth.totalLimit - creditHealth.totalOutstanding);

  return (
    <section
      id="credit-safety-health-card"
      className={cn(
        'af-card rounded-2xl p-5 sm:p-6 border border-[var(--color-border-default)] space-y-5',
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[var(--color-border-subtle)]">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-info)] mb-0.5">
            <CreditCard className="w-3.5 h-3.5" />
            <span>Credit Obligations &amp; Safety</span>
          </div>
          <h2 className="text-base sm:text-lg font-semibold text-[var(--color-text-primary)] font-heading">
            Card Liabilities &amp; Utilization
          </h2>
        </div>

        <button
          type="button"
          onClick={() => navigate('/credit')}
          className="text-xs font-semibold text-[var(--color-info)] hover:underline flex items-center gap-1 self-start sm:self-auto cursor-pointer whitespace-nowrap"
        >
          <span>Credit Hub</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 3 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
          <div className="text-[11px] text-[var(--color-text-muted)]">Outstanding</div>
          <div className="text-lg font-semibold text-[var(--color-text-primary)] font-heading tabular-nums mt-1">
            {formatRupee(creditHealth.totalOutstanding)}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] tabular-nums mt-1">
            Available {formatRupee(availableCredit)}
          </div>
        </div>

        <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
          <div className="text-[11px] text-[var(--color-text-muted)]">Unique Credit Limit</div>
          <div className="text-lg font-semibold text-[var(--color-text-primary)] font-heading tabular-nums mt-1">
            {formatRupee(creditHealth.totalLimit)}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] mt-1">Shared pools deduplicated</div>
        </div>

        <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
          <div className="text-[11px] text-[var(--color-text-muted)]">Utilization</div>
          <div
            className={cn(
              'text-lg font-semibold font-heading tabular-nums mt-1',
              creditHealth.utilizationPct > 50
                ? 'text-[var(--color-negative)]'
                : creditHealth.utilizationPct > 30
                ? 'text-[var(--color-warning)]'
                : 'text-[var(--color-positive)]'
            )}
          >
            {creditHealth.utilizationPct}%
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] mt-1">
            {creditHealth.utilizationPct <= 30 ? 'Conservative (≤30%)' : 'Elevated (>30%)'}
          </div>
        </div>
      </div>

      {/* Gauge */}
      <div className="af-card-subtle p-4 rounded-xl border border-[var(--color-border-subtle)] space-y-2">
        <div className="flex items-center justify-between text-xs tabular-nums">
          <span className="text-[var(--color-text-secondary)]">Credit Utilization Gauge</span>
          <span className="text-[var(--color-text-primary)] font-semibold">{creditHealth.utilizationPct}%</span>
        </div>
        <div className="w-full h-2 rounded-full bg-[var(--color-bg-card)] overflow-hidden border border-[var(--color-border-subtle)]">
          <div
            className={cn(
              'h-full rounded-full transition-all',
              creditHealth.utilizationPct > 50
                ? 'bg-[var(--color-negative)]'
                : creditHealth.utilizationPct > 30
                ? 'bg-[var(--color-warning)]'
                : 'bg-[var(--color-positive)]'
            )}
            style={{ width: `${Math.min(100, creditHealth.utilizationPct)}%` }}
          />
        </div>
      </div>

      {/* Nearest Due & Auto-Pay Status */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)] flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <div className="text-[var(--color-text-muted)] text-[11px] font-medium">Nearest Card Due</div>
            <div className="text-[var(--color-text-primary)] font-semibold mt-0.5 truncate">
              {creditHealth.nearestDueCardName || 'No immediate dues'}
            </div>
            {creditHealth.nearestDueDate && (
              <div className="text-[var(--color-text-secondary)] text-[11px] mt-0.5">
                Due: {creditHealth.nearestDueDate}
              </div>
            )}
          </div>
          {creditHealth.nearestDueAmount !== undefined && (
            <span className="text-[var(--color-warning)] font-semibold text-sm tabular-nums shrink-0">
              {formatRupee(creditHealth.nearestDueAmount)}
            </span>
          )}
        </div>

        <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)] flex items-center justify-between gap-2 text-xs">
          <div>
            <div className="text-[var(--color-text-muted)] text-[11px] font-medium">Auto-Pay Safety Status</div>
            <div className="text-[var(--color-text-primary)] font-semibold mt-0.5">
              {creditHealth.safetyStatus === 'SUFFICIENT' || creditHealth.safetyStatus === 'SAFE'
                ? 'Bank Balance Sufficient'
                : creditHealth.safetyStatus === 'INSUFFICIENT' || creditHealth.safetyStatus === 'DEFICIT'
                ? 'Auto-Pay Shortfall Risk'
                : 'No Auto-Pay Due'}
            </div>
          </div>
          <span
            className={cn(
              'w-2.5 h-2.5 rounded-full shrink-0',
              creditHealth.safetyStatus === 'SUFFICIENT' || creditHealth.safetyStatus === 'SAFE'
                ? 'bg-[var(--color-positive)]'
                : creditHealth.safetyStatus === 'INSUFFICIENT' || creditHealth.safetyStatus === 'DEFICIT'
                ? 'bg-[var(--color-negative)]'
                : 'bg-[var(--color-text-muted)]'
            )}
          />
        </div>
      </div>
    </section>
  );
};
