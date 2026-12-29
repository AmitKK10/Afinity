import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { ComprehensiveFinancialIntelligence, TimelineEntry } from '../../../utils/financialIntelligence';
import { formatRupee } from '../../../utils/formatters';
import { cn } from '../../../utils/cn';

interface Props {
  data: ComprehensiveFinancialIntelligence;
}

const KIND_FILTERS: ReadonlyArray<{ id: 'all' | TimelineEntry['kind']; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'income', label: 'Income' },
  { id: 'expense', label: 'Expense' },
  { id: 'investment', label: 'Investment' },
  { id: 'card_payment', label: 'Card Pay' },
  { id: 'transfer', label: 'Transfer' },
  { id: 'settlement', label: 'Settlement' },
  { id: 'refund', label: 'Refund' },
  { id: 'cashback', label: 'Cashback' },
  { id: 'ipo', label: 'IPO' },
];

export const IntelligenceTimelinePanel: React.FC<Props> = ({ data }) => {
  const [kindFilter, setKindFilter] = useState<'all' | TimelineEntry['kind']>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [pageSize, setPageSize] = useState(25);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.timeline.filter((item) => {
      if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q) ||
        item.accountLabel.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q)
      );
    });
  }, [data.timeline, kindFilter, searchQuery]);

  const visible = filtered.slice(0, pageSize);

  return (
    <div className="space-y-4" id="intel-panel-timeline">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-0 max-w-sm">
          <Search
            className="w-3.5 h-3.5 text-[var(--color-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPageSize(25);
            }}
            placeholder="Search timeline entries…"
            aria-label="Search financial timeline"
            className="w-full min-h-[38px] pl-9 pr-3 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]"
          />
        </div>
        <span className="text-[11px] text-[var(--color-text-muted)] af-tabular-num shrink-0">
          {filtered.length} deduplicated {filtered.length === 1 ? 'event' : 'events'}
        </span>
      </div>

      <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] overflow-x-auto max-w-full">
        {KIND_FILTERS.map((f) => {
          const active = kindFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setKindFilter(f.id);
                setPageSize(25);
              }}
              className={cn(
                'min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors',
                active
                  ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              )}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <div className="p-5 rounded-xl border border-dashed border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-center text-xs text-[var(--color-text-muted)]">
          No timeline entries match the active filters.
        </div>
      ) : (
        <div className="divide-y divide-[var(--color-divider)] rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)]">
          {visible.map((entry) => {
            const color =
              entry.direction === 'in'
                ? 'var(--color-positive)'
                : entry.direction === 'out'
                ? 'var(--color-negative)'
                : 'var(--color-text-secondary)';
            const signPrefix =
              entry.direction === 'in' ? '+' : entry.direction === 'out' ? '−' : '';
            return (
              <div
                key={entry.dedupeKey}
                className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-medium text-[var(--color-text-primary)] truncate">
                      {entry.title}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-dim)]">
                      {entry.categoryLabel}
                    </span>
                    {entry.isTrackingOnly && (
                      <span className="text-[10px] text-[var(--color-warning)]">
                        Tracking Only
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--color-text-muted)] truncate mt-0.5">
                    {entry.date} · {entry.accountLabel} · {entry.subtitle}
                  </p>
                </div>
                <span className="font-heading text-xs sm:text-sm font-semibold af-tabular-num whitespace-nowrap shrink-0" style={{ color }}>
                  {signPrefix}
                  {formatRupee(entry.amount)}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {filtered.length > visible.length && (
        <button
          type="button"
          onClick={() => setPageSize((s) => s + 25)}
          className="af-btn-secondary min-h-[38px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
        >
          Load 25 More ({filtered.length - visible.length} remaining)
        </button>
      )}
    </div>
  );
};
