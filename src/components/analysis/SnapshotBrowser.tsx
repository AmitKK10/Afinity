import React, { useMemo, useState } from 'react';
import {
  Camera,
  History,
  LayoutGrid,
  List,
  Scale,
  Search,
  Trash2,
  GitCommitHorizontal,
  AlertTriangle,
} from 'lucide-react';
import type { FinancialSnapshot, SnapshotType } from '../../types';
import {
  formatRupee,
  formatSignedPercentage,
  formatSignedRupee,
} from '../../utils/formatters';
import { Modal } from '../ui/Modal';
import { cn } from '../../utils/cn';

export type ArchiveViewMode = 'editorial' | 'timeline' | 'compact';
type ArchiveSortKey = 'newest' | 'oldest' | 'highest_nw' | 'lowest_nw';

interface SnapshotBrowserProps {
  snapshots: FinancialSnapshot[];
  onTakeSnapshot: () => void;
  onCompareTwoSnapshots: (snapA: FinancialSnapshot, snapB: FinancialSnapshot) => void;
  onDeleteSnapshot?: (id: string) => Promise<void>;
  className?: string;
}

const VIEW_MODES: ReadonlyArray<{
  id: ArchiveViewMode;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'editorial', label: 'Archive', icon: LayoutGrid },
  { id: 'timeline', label: 'Timeline', icon: GitCommitHorizontal },
  { id: 'compact', label: 'Ledger', icon: List },
];

const getSnapNetWorth = (s: FinancialSnapshot): number =>
  s.netWorth !== undefined ? s.netWorth : Number(s.totalNetWorth || 0);

const getSnapType = (s: FinancialSnapshot): SnapshotType =>
  s.snapshotType || (s.label === 'Monthly' ? 'monthly' : s.label === 'Daily' ? 'daily' : 'manual');

export const SnapshotBrowser: React.FC<SnapshotBrowserProps> = ({
  snapshots,
  onTakeSnapshot,
  onCompareTwoSnapshots,
  onDeleteSnapshot,
  className,
}) => {
  const [viewMode, setViewMode] = useState<ArchiveViewMode>('editorial');
  const [filterType, setFilterType] = useState<'ALL' | SnapshotType>('ALL');
  const [sortBy, setSortBy] = useState<ArchiveSortKey>('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedForComparison, setSelectedForComparison] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<FinancialSnapshot | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Build chronological delta map independent of display sort
  const chronologicalDeltaMap = useMemo(() => {
    const asc = [...snapshots].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
    const map: Record<string, { delta: number | null; deltaPct: number | null }> = {};
    asc.forEach((snap, idx) => {
      if (idx === 0) {
        map[snap.id] = { delta: null, deltaPct: null };
        return;
      }
      const prevNw = getSnapNetWorth(asc[idx - 1]);
      const nw = getSnapNetWorth(snap);
      const delta = nw - prevNw;
      const deltaPct = prevNw > 0 ? (delta / prevNw) * 100 : null;
      map[snap.id] = { delta, deltaPct };
    });
    return map;
  }, [snapshots]);

  const filteredSnapshots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = snapshots.filter((s) => {
      if (filterType !== 'ALL' && getSnapType(s) !== filterType) return false;
      if (!q) return true;
      const haystack = `${s.dateString || s.date || ''} ${s.label || ''} ${s.note || ''} ${getSnapType(s)}`.toLowerCase();
      return haystack.includes(q);
    });

    list.sort((a, b) => {
      switch (sortBy) {
        case 'oldest':
          return new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
        case 'highest_nw':
          return getSnapNetWorth(b) - getSnapNetWorth(a);
        case 'lowest_nw':
          return getSnapNetWorth(a) - getSnapNetWorth(b);
        case 'newest':
        default:
          return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
      }
    });
    return list;
  }, [snapshots, filterType, searchQuery, sortBy]);

  const toggleSelectForCompare = (snapId: string) => {
    setSelectedForComparison((prev) => {
      if (prev.includes(snapId)) return prev.filter((id) => id !== snapId);
      if (prev.length >= 2) return [prev[0], snapId];
      return [...prev, snapId];
    });
  };

  const handleTriggerCompare = () => {
    if (selectedForComparison.length !== 2) return;
    const snapA = snapshots.find((s) => s.id === selectedForComparison[0]);
    const snapB = snapshots.find((s) => s.id === selectedForComparison[1]);
    if (snapA && snapB) {
      onCompareTwoSnapshots(snapA, snapB);
    }
  };

  const handleConfirmDelete = async () => {
    if (!onDeleteSnapshot || !deleteTarget) return;
    setIsDeleting(true);
    try {
      await onDeleteSnapshot(deleteTarget.id);
      setSelectedForComparison((prev) => prev.filter((id) => id !== deleteTarget.id));
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section
      id="afinity-snapshot-browser-card"
      data-ui-v2=""
      className={cn(
        'rounded-3xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] p-4 sm:p-6 space-y-5',
        className
      )}
    >
      {/* Editorial Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[var(--color-border-subtle)]">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl border border-[var(--color-border-highlight)] bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] flex items-center justify-center shrink-0">
            <History className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-lg font-semibold font-heading tracking-tight text-[var(--color-text-primary)]">
              Valuation Snapshots Log
            </h3>
            <p className="text-xs text-[var(--color-text-muted)] af-tabular-num">
              {snapshots.length} saved local checkpoint{snapshots.length === 1 ? '' : 's'} · Select any 2 to compare side by side
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedForComparison.length === 2 && (
            <button
              type="button"
              id="btn-compare-selected-snapshots"
              onClick={handleTriggerCompare}
              className="af-btn-primary min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5" />
              <span>Compare Selected (2)</span>
            </button>
          )}
          <button
            type="button"
            onClick={onTakeSnapshot}
            className="min-h-[44px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] hover:border-[var(--color-accent-primary)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Camera className="w-3.5 h-3.5 text-[var(--color-accent-primary-hover)]" />
            <span>Record Snapshot</span>
          </button>
        </div>
      </div>

      {/* Controls: Search, Filter, Sort, 3 View Modes */}
      <div className="space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-dim)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search date, label, or checkpoint note…"
              aria-label="Search snapshots"
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-[var(--color-bg-base)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)]"
            />
          </div>

          <select
            aria-label="Sort snapshots"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as ArchiveSortKey)}
            className="min-h-[44px] px-3 rounded-xl bg-[var(--color-bg-base)] border border-[var(--color-border-default)] text-xs font-semibold text-[var(--color-text-primary)] focus:border-[var(--color-accent-primary)] focus:outline-none cursor-pointer"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="highest_nw">Highest net worth</option>
            <option value="lowest_nw">Lowest net worth</option>
          </select>

          <div
            role="group"
            aria-label="Archive display mode"
            className="flex items-center gap-1 p-1 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] shrink-0"
          >
            {VIEW_MODES.map((m) => {
              const Icon = m.icon;
              const active = viewMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setViewMode(m.id)}
                  className={cn(
                    'min-h-[36px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap',
                    active
                      ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] border border-[var(--color-border-default)]'
                      : 'text-[var(--color-text-muted)] border border-transparent hover:text-[var(--color-text-primary)]'
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Type Underline Filter */}
        <div className="flex items-center gap-5 border-b border-[var(--color-border-subtle)] overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'ALL', label: 'All' },
              { id: 'daily', label: 'Daily' },
              { id: 'monthly', label: 'Monthly' },
              { id: 'milestone', label: 'Milestone' },
              { id: 'manual', label: 'Manual' },
            ] as const
          ).map((tab) => {
            const active = filterType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id)}
                className={cn(
                  'min-h-[40px] pb-2 text-xs font-semibold border-b-2 -mb-px whitespace-nowrap cursor-pointer transition-colors',
                  active
                    ? 'border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
                    : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty State */}
      {filteredSnapshots.length === 0 ? (
        <div className="p-10 rounded-2xl border border-dashed border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-center space-y-2">
          <p className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
            No matching snapshots recorded
          </p>
          <p className="text-xs text-[var(--color-text-muted)] max-w-md mx-auto">
            Record a point-in-time checkpoint to start building your permanent Wealth Archive. Snapshots are read-only logs and never change live balances.
          </p>
        </div>
      ) : viewMode === 'compact' ? (
        /* MODE 3: Compact Statement Ledger */
        <div className="rounded-2xl border border-[var(--color-border-subtle)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--color-bg-subtle)] border-b border-[var(--color-border-subtle)] text-[10px] uppercase tracking-widest text-[var(--color-text-dim)] font-semibold">
                <tr>
                  <th className="py-3 px-3 w-10">Pick</th>
                  <th className="py-3 px-3">Date &amp; Type</th>
                  <th className="py-3 px-3 text-right hidden sm:table-cell">Assets</th>
                  <th className="py-3 px-3 text-right hidden sm:table-cell">Liabilities</th>
                  <th className="py-3 px-3 text-right">Net Worth</th>
                  <th className="py-3 px-3 text-right hidden md:table-cell">Step Change</th>
                  {onDeleteSnapshot && <th className="py-3 px-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border-subtle)]">
                {filteredSnapshots.map((snap) => {
                  const nw = getSnapNetWorth(snap);
                  const d = chronologicalDeltaMap[snap.id] || { delta: null, deltaPct: null };
                  const isSelected = selectedForComparison.includes(snap.id);
                  const snapType = getSnapType(snap);
                  return (
                    <tr
                      key={snap.id}
                      className={cn(
                        'transition-colors',
                        isSelected ? 'bg-[var(--color-accent-primary-soft)]' : 'hover:bg-[var(--color-bg-subtle)]'
                      )}
                    >
                      <td className="py-2.5 px-3">
                        <input
                          type="checkbox"
                          id={`select-snap-${snap.id}`}
                          aria-label={`Select snapshot ${snap.dateString || snap.date}`}
                          checked={isSelected}
                          onChange={() => toggleSelectForCompare(snap.id)}
                          className="w-4 h-4 rounded accent-[var(--color-accent-primary)] cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[var(--color-text-primary)] af-tabular-num">
                          {snap.dateString || snap.date}
                        </div>
                        <div className="text-[11px] text-[var(--color-text-dim)] capitalize">
                          {snap.label || snapType}
                          {snap.note ? ` · ${snap.note}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right af-tabular-num text-[var(--color-positive)] hidden sm:table-cell">
                        {formatRupee(snap.totalAssets)}
                      </td>
                      <td className="py-2.5 px-3 text-right af-tabular-num text-[var(--color-negative)] hidden sm:table-cell">
                        {formatRupee(snap.totalLiabilities)}
                      </td>
                      <td className="py-2.5 px-3 text-right af-tabular-num font-semibold text-[var(--color-text-primary)]">
                        {formatRupee(nw)}
                      </td>
                      <td className="py-2.5 px-3 text-right af-tabular-num hidden md:table-cell">
                        {d.delta !== null ? (
                          <span className={d.delta >= 0 ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]'}>
                            {formatSignedRupee(d.delta)}{' '}
                            <span className="opacity-80">
                              ({d.deltaPct !== null ? formatSignedPercentage(d.deltaPct) : 'N/A'})
                            </span>
                          </span>
                        ) : (
                          <span className="text-[var(--color-text-dim)]">—</span>
                        )}
                      </td>
                      {onDeleteSnapshot && (
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(snap)}
                            aria-label={`Delete snapshot ${snap.dateString || snap.date}`}
                            className="min-w-[36px] min-h-[36px] rounded-lg inline-flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-negative)] hover:bg-[var(--color-negative-soft)] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : viewMode === 'timeline' ? (
        /* MODE 2: Chronological Timeline */
        <div className="relative pl-6 border-l border-[var(--color-border-default)] space-y-4">
          {filteredSnapshots.map((snap) => {
            const nw = getSnapNetWorth(snap);
            const d = chronologicalDeltaMap[snap.id] || { delta: null, deltaPct: null };
            const isSelected = selectedForComparison.includes(snap.id);
            const snapType = getSnapType(snap);
            return (
              <div
                key={snap.id}
                className={cn(
                  'relative rounded-2xl border p-4 transition-colors',
                  isSelected
                    ? 'border-[var(--color-border-highlight)] bg-[var(--color-accent-primary-soft)]'
                    : 'border-[var(--color-border-subtle)] bg-[var(--color-bg-base)]'
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'w-2.5 h-2.5 rounded-full absolute -left-[30px] top-6 border-2 border-[var(--color-bg-card)]',
                    isSelected ? 'bg-[var(--color-accent-primary)]' : 'bg-[var(--color-border-strong)]'
                  )}
                />
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <input
                      type="checkbox"
                      id={`select-snap-${snap.id}`}
                      aria-label={`Select snapshot ${snap.dateString || snap.date}`}
                      checked={isSelected}
                      onChange={() => toggleSelectForCompare(snap.id)}
                      className="mt-1 w-4 h-4 rounded accent-[var(--color-accent-primary)] cursor-pointer shrink-0"
                    />
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold font-heading text-[var(--color-text-primary)] af-tabular-num">
                          {snap.dateString || snap.date}
                        </span>
                        <span className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-dim)]">
                          {snap.label || snapType}
                        </span>
                      </div>
                      {snap.note && (
                        <p className="text-xs text-[var(--color-text-secondary)] truncate max-w-md">
                          {snap.note}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] af-tabular-num text-[var(--color-text-muted)]">
                        <span>
                          Assets <strong className="text-[var(--color-positive)] font-semibold">{formatRupee(snap.totalAssets)}</strong>
                        </span>
                        <span>
                          Dues <strong className="text-[var(--color-negative)] font-semibold">{formatRupee(snap.totalLiabilities)}</strong>
                        </span>
                        {d.delta !== null && (
                          <span className={d.delta >= 0 ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]'}>
                            {formatSignedRupee(d.delta)} ({d.deltaPct !== null ? formatSignedPercentage(d.deltaPct) : 'N/A'})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                    <div className="text-right">
                      <span className="text-[10px] uppercase tracking-widest text-[var(--color-text-dim)] block">
                        Net Worth
                      </span>
                      <span className="text-base font-semibold font-heading af-tabular-num text-[var(--color-text-primary)]">
                        {formatRupee(nw)}
                      </span>
                    </div>
                    {onDeleteSnapshot && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(snap)}
                        aria-label={`Delete snapshot ${snap.dateString || snap.date}`}
                        className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-negative)] hover:bg-[var(--color-negative-soft)] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* MODE 1: Editorial Archive Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredSnapshots.map((snap) => {
            const nw = getSnapNetWorth(snap);
            const d = chronologicalDeltaMap[snap.id] || { delta: null, deltaPct: null };
            const isSelected = selectedForComparison.includes(snap.id);
            const snapType = getSnapType(snap);

            return (
              <article
                key={snap.id}
                className={cn(
                  'rounded-2xl border p-4 space-y-3 transition-colors',
                  isSelected
                    ? 'border-[var(--color-border-highlight)] bg-[var(--color-accent-primary-soft)]'
                    : 'border-[var(--color-border-subtle)] bg-[var(--color-bg-base)] hover:border-[var(--color-border-default)]'
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      id={`select-snap-${snap.id}`}
                      aria-label={`Select snapshot ${snap.dateString || snap.date}`}
                      checked={isSelected}
                      onChange={() => toggleSelectForCompare(snap.id)}
                      className="mt-1 w-4 h-4 rounded accent-[var(--color-accent-primary)] cursor-pointer shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--color-text-dim)] block">
                        {snap.label || snapType}
                      </span>
                      <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)] af-tabular-num">
                        {snap.dateString || snap.date}
                      </h4>
                    </div>
                  </div>
                  {onDeleteSnapshot && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(snap)}
                      aria-label={`Delete snapshot ${snap.dateString || snap.date}`}
                      className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-negative)] hover:bg-[var(--color-negative-soft)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-baseline justify-between gap-2 pt-1">
                  <p className="text-xl font-semibold font-heading af-tabular-num text-[var(--color-text-primary)]">
                    {formatRupee(nw)}
                  </p>
                  {d.delta !== null ? (
                    <span
                      className={cn(
                        'text-xs font-semibold af-tabular-num',
                        d.delta >= 0 ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]'
                      )}
                    >
                      {formatSignedRupee(d.delta)} ({d.deltaPct !== null ? formatSignedPercentage(d.deltaPct) : 'N/A'})
                    </span>
                  ) : (
                    <span className="text-[11px] text-[var(--color-text-dim)]">Baseline entry</span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-[var(--color-border-subtle)] text-[11px] af-tabular-num text-[var(--color-text-muted)]">
                  <span>
                    Assets <strong className="text-[var(--color-positive)] font-semibold">{formatRupee(snap.totalAssets)}</strong>
                  </span>
                  <span>
                    Dues <strong className="text-[var(--color-negative)] font-semibold">{formatRupee(snap.totalLiabilities)}</strong>
                  </span>
                </div>

                {snap.note && (
                  <p className="text-xs text-[var(--color-text-secondary)] truncate pt-0.5">
                    {snap.note}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Explicit Delete Confirmation Dialog */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Remove Historical Snapshot?"
        subtitle="Only removes this archived checkpoint — live balances stay untouched"
      >
        {deleteTarget && (
          <div data-ui-v2="" className="space-y-4">
            <div className="p-4 rounded-2xl border border-[var(--color-negative-border)] bg-[var(--color-negative-soft)] flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[var(--color-negative)] shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs text-[var(--color-text-secondary)] leading-relaxed">
                <p>
                  You are permanently removing the{' '}
                  <strong className="text-[var(--color-text-primary)] af-tabular-num">
                    {deleteTarget.dateString || deleteTarget.date}
                  </strong>{' '}
                  checkpoint ({formatRupee(getSnapNetWorth(deleteTarget))}).
                </p>
                <p>
                  Your live accounts, investments, credit cards, and cashflow records will not change.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                className="min-h-[44px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] text-xs font-semibold text-[var(--color-text-secondary)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
                className="min-h-[44px] px-5 rounded-xl bg-[var(--color-negative)] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {isDeleting ? 'Removing…' : 'Delete Snapshot'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
};
