import React, { useMemo } from 'react';
import { History, Lock, CheckCircle2, RotateCcw, XCircle, TrendingUp } from 'lucide-react';
import { IPOApplication } from '../../types';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface IPOActivityLedgerProps {
  ipos: IPOApplication[];
  onEdit?: (ipo: IPOApplication) => void;
}

interface RecordedIPOEvent {
  id: string;
  date: string;
  title: string;
  subtitle: string;
  amount: number;
  kind: 'applied' | 'allotted' | 'refunded' | 'listed' | 'cancelled';
  ipo: IPOApplication;
}

function formatEventDate(raw?: string): string {
  if (!raw) return 'Date not recorded';
  try {
    const parsed = new Date(raw.includes('T') ? raw : `${raw}T00:00:00`);
    if (isNaN(parsed.getTime())) return raw;
    return parsed.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return raw;
  }
}

export const IPOActivityLedger: React.FC<IPOActivityLedgerProps> = ({ ipos, onEdit }) => {
  const events = useMemo<RecordedIPOEvent[]>(() => {
    const list: RecordedIPOEvent[] = [];

    ipos.forEach((ipo) => {
      const name = ipo.companyName || ipo.name || 'IPO Application';
      const status = (ipo.ipoStatus || 'applied').toLowerCase();
      const appAmt = Number(
        ipo.applicationAmount ||
          ipo.blockedAmount ||
          (ipo.lotsApplied || 1) * (ipo.sharesPerLot || 1) * (ipo.bidPrice || 0)
      );

      if (ipo.applicationDate) {
        list.push({
          id: `${ipo.id}-applied`,
          date: ipo.applicationDate,
          title: `Applied · ${name}`,
          subtitle: `${ipo.lotsApplied || 1} lot${(ipo.lotsApplied || 1) === 1 ? '' : 's'} @ ${formatRupee(
            ipo.bidPrice || 0
          )} · ${ipo.bankUsed || 'ASBA'}`,
          amount: appAmt,
          kind: 'applied',
          ipo,
        });
      }

      if (status === 'allotted' || status === 'listed') {
        const allottedAmt = Number(ipo.allottedAmount || appAmt);
        const qty = Number(
          ipo.allottedQuantity || (ipo.lotsApplied || 1) * (ipo.sharesPerLot || 1)
        );
        list.push({
          id: `${ipo.id}-allotted`,
          date: ipo.allotmentDate || ipo.updatedAt || ipo.applicationDate || '',
          title: `Allotted · ${name}`,
          subtitle: `${qty} share${qty === 1 ? '' : 's'} allotted${
            ipo.convertedHoldingId ? ' · converted to holding' : ''
          }`,
          amount: allottedAmt,
          kind: 'allotted',
          ipo,
        });

        if (Number(ipo.refundAmount || 0) > 0) {
          list.push({
            id: `${ipo.id}-partial-refund`,
            date: ipo.allotmentDate || ipo.updatedAt || ipo.applicationDate || '',
            title: `Unallotted Refund · ${name}`,
            subtitle: `Released back to ${ipo.bankUsed || 'linked bank'}`,
            amount: Number(ipo.refundAmount || 0),
            kind: 'refunded',
            ipo,
          });
        }

        if (status === 'listed' && ipo.listingDate) {
          list.push({
            id: `${ipo.id}-listed`,
            date: ipo.listingDate,
            title: `Listed · ${name}`,
            subtitle: 'Marked listed in IPO tracker (no listing price stored)',
            amount: allottedAmt,
            kind: 'listed',
            ipo,
          });
        }
      } else if (status === 'refunded' || status === 'not_allotted') {
        list.push({
          id: `${ipo.id}-refunded`,
          date: ipo.allotmentDate || ipo.updatedAt || ipo.applicationDate || '',
          title: `Lien Released · ${name}`,
          subtitle: `${status === 'not_allotted' ? 'Not allotted' : 'Refunded'} to ${
            ipo.bankUsed || 'linked bank'
          }`,
          amount: Number(ipo.refundAmount || appAmt),
          kind: 'refunded',
          ipo,
        });
      } else if (status === 'cancelled') {
        list.push({
          id: `${ipo.id}-cancelled`,
          date: ipo.updatedAt || ipo.applicationDate || '',
          title: `Cancelled · ${name}`,
          subtitle: `Application cancelled · ${ipo.bankUsed || 'ASBA'}`,
          amount: Number(ipo.refundAmount || appAmt),
          kind: 'cancelled',
          ipo,
        });
      }
    });

    return list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [ipos]);

  if (events.length === 0) return null;

  return (
    <section
      id="ipo-activity-ledger"
      className="af-card rounded-2xl overflow-hidden"
      aria-label="IPO chronological activity ledger"
    >
      <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--color-divider)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[var(--color-text-dim)]" />
          <h3 className="text-sm font-display font-medium text-[var(--color-text-primary)]">
            IPO Activity Ledger
          </h3>
        </div>
        <span className="text-[11px] text-[var(--color-text-dim)] tabular-nums">
          {events.length} recorded {events.length === 1 ? 'entry' : 'entries'}
        </span>
      </div>

      <div className="divide-y divide-[var(--color-divider)]">
        {events.slice(0, 12).map((ev) => {
          const Icon =
            ev.kind === 'allotted'
              ? CheckCircle2
              : ev.kind === 'listed'
              ? TrendingUp
              : ev.kind === 'refunded'
              ? RotateCcw
              : ev.kind === 'cancelled'
              ? XCircle
              : Lock;

          return (
            <div
              key={ev.id}
              onClick={() => onEdit?.(ev.ipo)}
              className={cn(
                'px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-xs transition-colors',
                onEdit && 'cursor-pointer hover:bg-[var(--color-bg-hover)]'
              )}
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div
                  className={cn(
                    'w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5',
                    ev.kind === 'allotted' &&
                      'bg-[var(--color-positive-soft)] border-[var(--color-positive-border)] text-[var(--color-positive)]',
                    ev.kind === 'listed' &&
                      'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-strong)] text-[var(--color-accent-primary-hover)]',
                    ev.kind === 'applied' &&
                      'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)] text-[var(--color-warning)]',
                    ev.kind === 'refunded' &&
                      'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]',
                    ev.kind === 'cancelled' &&
                      'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)] text-[var(--color-negative)]'
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>

                <div className="min-w-0">
                  <div className="font-medium text-[var(--color-text-primary)] truncate">
                    {ev.title}
                  </div>
                  <div className="text-[11px] text-[var(--color-text-muted)] truncate mt-0.5">
                    {ev.subtitle}
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="font-semibold text-[var(--color-text-primary)] tabular-nums">
                  {formatRupee(ev.amount)}
                </div>
                <div className="text-[10px] text-[var(--color-text-dim)] tabular-nums mt-0.5">
                  {formatEventDate(ev.date)}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
