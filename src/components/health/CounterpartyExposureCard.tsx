import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowRight,
  Users,
} from 'lucide-react';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface CounterpartyExposureCardProps {
  receivablesPayables: {
    totalReceivables: number;
    totalPayables: number;
    netPosition: number;
    unsettledCount: number;
    topCounterparties: Array<{ name: string; amount: number; type: 'RECEIVABLE' | 'PAYABLE' }>;
  };
  className?: string;
}

export const CounterpartyExposureCard: React.FC<CounterpartyExposureCardProps> = ({
  receivablesPayables,
  className,
}) => {
  const navigate = useNavigate();
  const isNetPositive = receivablesPayables.netPosition >= 0;

  return (
    <section
      id="counterparty-exposure-card"
      className={cn(
        'af-card rounded-2xl p-5 sm:p-6 border border-[var(--color-border-default)] space-y-5',
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[var(--color-border-subtle)]">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-info)] mb-0.5">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Khatabook &amp; Counterparties</span>
          </div>
          <h2 className="text-base sm:text-lg font-semibold text-[var(--color-text-primary)] font-heading">
            Receivables &amp; Payables Ledger
          </h2>
        </div>

        <button
          type="button"
          onClick={() => navigate('/accounts?tab=khatabook')}
          className="text-xs font-semibold text-[var(--color-info)] hover:underline flex items-center gap-1 self-start sm:self-auto cursor-pointer whitespace-nowrap"
        >
          <span>Open Khatabook</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 3 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
          <div className="text-[11px] text-[var(--color-positive)] flex items-center justify-between font-medium">
            <span>To Collect</span>
            <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" />
          </div>
          <div className="text-lg font-semibold text-[var(--color-positive)] font-heading tabular-nums mt-1">
            {formatRupee(receivablesPayables.totalReceivables)}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] mt-1">Excluded from emergency cash</div>
        </div>

        <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
          <div className="text-[11px] text-[var(--color-negative)] flex items-center justify-between font-medium">
            <span>To Pay</span>
            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
          </div>
          <div className="text-lg font-semibold text-[var(--color-negative)] font-heading tabular-nums mt-1">
            {formatRupee(receivablesPayables.totalPayables)}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] mt-1">Peer obligations</div>
        </div>

        <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
          <div className="text-[11px] text-[var(--color-text-muted)]">Net Due Position</div>
          <div
            className={cn(
              'text-lg font-semibold font-heading tabular-nums mt-1',
              isNetPositive ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]'
            )}
          >
            {formatRupee(receivablesPayables.netPosition, { showSign: true })}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] mt-1">
            {receivablesPayables.unsettledCount} unsettled record{receivablesPayables.unsettledCount === 1 ? '' : 's'}
          </div>
        </div>
      </div>

      {receivablesPayables.topCounterparties.length > 0 && (
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
            Primary Counterparty Exposure
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {receivablesPayables.topCounterparties.map((cp) => {
              const isRec = cp.type === 'RECEIVABLE';
              return (
                <div
                  key={cp.name}
                  className="af-card-subtle p-3 rounded-xl border border-[var(--color-border-subtle)] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Users className="w-3.5 h-3.5 text-[var(--color-text-muted)] shrink-0" />
                    <span className="font-semibold text-[var(--color-text-primary)] truncate">{cp.name}</span>
                  </div>
                  <span
                    className={cn(
                      'font-semibold tabular-nums shrink-0',
                      isRec ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]'
                    )}
                  >
                    {isRec ? '+' : '−'}{formatRupee(cp.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
