import React from 'react';
import {
  Pencil,
  Archive,
  RotateCcw,
  Trash2,
  TrendingUp,
  CheckCircle2,
  Clock,
  Lock,
  XCircle,
  ArrowRight,
  Landmark,
  AlertCircle,
} from 'lucide-react';
import { IPOApplication } from '../../types';
import { IPODisplayMode } from '../../utils/ipoSipDisplayPrefs';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface IPOHoldingCardProps {
  ipo: IPOApplication;
  variant?: IPODisplayMode;
  onEdit: (ipo: IPOApplication) => void;
  onArchive: (id: string) => void;
  onRestore?: (id: string) => void;
  onDelete?: (id: string) => void;
  onConvertToHolding?: (ipo: IPOApplication) => void;
  isArchived?: boolean;
}

type LifecycleStageState = 'done' | 'active' | 'pending' | 'skipped' | 'refund';

interface LifecycleStep {
  key: string;
  label: string;
  dateLabel?: string;
  state: LifecycleStageState;
}

function formatShortDate(raw?: string): string | undefined {
  if (!raw) return undefined;
  try {
    const parsed = new Date(raw.includes('T') ? raw : `${raw}T00:00:00`);
    if (isNaN(parsed.getTime())) return undefined;
    return parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  } catch {
    return undefined;
  }
}

function buildMonogram(name?: string, symbol?: string): string {
  const source = (symbol || name || 'IP').trim().toUpperCase();
  const clean = source.replace(/[^A-Z0-9\s]/g, '');
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`;
  }
  return clean.slice(0, 2) || 'IP';
}

export const IPOHoldingCard: React.FC<IPOHoldingCardProps> = ({
  ipo,
  variant = 'dossiers',
  onEdit,
  onArchive,
  onRestore,
  onDelete,
  onConvertToHolding,
  isArchived = false,
}) => {
  const status = (ipo.ipoStatus || 'applied').toLowerCase();
  const lotsApplied = Number(ipo.lotsApplied || 1);
  const sharesPerLot = Number(ipo.sharesPerLot || 1);
  const totalAppliedShares = lotsApplied * sharesPerLot;
  const bidPrice = Number(ipo.bidPrice || 0);
  const computedAppAmt = Math.round(totalAppliedShares * bidPrice * 100) / 100;
  const applicationAmount = Number(ipo.applicationAmount || computedAppAmt || ipo.blockedAmount || 0);
  const blockedAmount = Number(ipo.blockedAmount || 0);
  const refundAmount = Number(ipo.refundAmount || 0);

  const isAppliedOrBlocked = status === 'applied' || status === 'blocked';
  const isAllotted = status === 'allotted' || status === 'listed';
  const isRefunded = status === 'refunded' || status === 'not_allotted';
  const isCancelled = status === 'cancelled';

  const allottedQty =
    ipo.allottedQuantity !== undefined
      ? Number(ipo.allottedQuantity)
      : ipo.allottedLots !== undefined
      ? Number(ipo.allottedLots) * sharesPerLot
      : isAllotted
      ? totalAppliedShares
      : 0;
  const allottedPrice = Number(ipo.allottedPrice || bidPrice || 0);
  const allottedAmount =
    ipo.allottedAmount !== undefined
      ? Number(ipo.allottedAmount)
      : isAllotted
      ? Math.round(allottedQty * allottedPrice * 100) / 100
      : 0;
  const isPartialAllotment =
    isAllotted && allottedQty > 0 && allottedQty < totalAppliedShares;
  const isConverted = Boolean(ipo.convertedHoldingId);

  const displayName = ipo.companyName || ipo.name || 'IPO Application';
  const monogram = buildMonogram(displayName, ipo.symbol);

  // Status presentation mapped strictly to real tokens (zero dark-only hexes)
  const statusConfig: {
    label: string;
    toneClass: string;
    dotClass: string;
    icon: React.ComponentType<{ className?: string }>;
  } = (() => {
    if (isArchived) {
      return {
        label: 'Archived',
        toneClass:
          'bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)] border-[var(--color-border-subtle)]',
        dotClass: 'bg-[var(--color-text-dim)]',
        icon: Archive,
      };
    }
    if (status === 'listed') {
      return {
        label: isPartialAllotment ? 'Listed (Partial)' : 'Listed',
        toneClass:
          'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border-[var(--color-border-strong)]',
        dotClass: 'bg-[var(--color-accent-primary-hover)]',
        icon: TrendingUp,
      };
    }
    if (status === 'allotted') {
      return {
        label: isPartialAllotment ? 'Partial Allotment' : 'Allotted',
        toneClass:
          'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]',
        dotClass: 'bg-[var(--color-positive)]',
        icon: CheckCircle2,
      };
    }
    if (isRefunded) {
      return {
        label: status === 'not_allotted' ? 'Not Allotted' : 'Refunded',
        toneClass:
          'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-default)]',
        dotClass: 'bg-[var(--color-text-dim)]',
        icon: RotateCcw,
      };
    }
    if (isCancelled) {
      return {
        label: 'Cancelled',
        toneClass:
          'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]',
        dotClass: 'bg-[var(--color-negative)]',
        icon: XCircle,
      };
    }
    if (status === 'blocked') {
      return {
        label: 'ASBA Blocked',
        toneClass:
          'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-[var(--color-warning-border)]',
        dotClass: 'bg-[var(--color-warning)]',
        icon: Lock,
      };
    }
    return {
      label: 'Applied · Lien Held',
      toneClass:
        'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-[var(--color-warning-border)]',
      dotClass: 'bg-[var(--color-warning)]',
      icon: Clock,
    };
  })();

  const StatusIcon = statusConfig.icon;

  // Honest lifecycle steps derived strictly from recorded status (never from passing dates!)
  const steps: LifecycleStep[] = [
    {
      key: 'applied',
      label: 'Applied',
      dateLabel: formatShortDate(ipo.applicationDate),
      state: isCancelled ? 'skipped' : 'done',
    },
    {
      key: 'asba',
      label: isAppliedOrBlocked ? 'ASBA Lien' : 'Lien Cleared',
      dateLabel: ipo.isDeductedFromBank ? 'Bank Held' : undefined,
      state: isAppliedOrBlocked ? 'active' : isCancelled ? 'skipped' : 'done',
    },
    {
      key: 'allotment',
      label: isPartialAllotment
        ? 'Partial'
        : isAllotted
        ? 'Allotted'
        : isRefunded
        ? 'Not Allotted'
        : isCancelled
        ? 'Cancelled'
        : 'Allotment',
      dateLabel: formatShortDate(ipo.allotmentDate),
      state: isAllotted ? 'done' : isRefunded || isCancelled ? 'refund' : 'pending',
    },
    {
      key: 'refund',
      label: isRefunded || isCancelled ? 'Released' : refundAmount > 0 ? 'Refund' : 'Settle',
      dateLabel: refundAmount > 0 ? formatRupee(refundAmount, { compact: true }) : undefined,
      state:
        isRefunded || isCancelled || refundAmount > 0
          ? 'refund'
          : isAllotted
          ? 'done'
          : 'pending',
    },
    {
      key: 'listed',
      label: isConverted ? 'In Portfolio' : 'Listing',
      dateLabel: formatShortDate(ipo.listingDate),
      state: status === 'listed' || isConverted ? 'done' : 'pending',
    },
  ];

  // Primary display amount (never double counted)
  const headlineLabel = isAllotted
    ? 'Allotted Value'
    : isRefunded || isCancelled
    ? 'Released Amount'
    : 'Blocked (ASBA)';
  const headlineAmount = isAllotted
    ? allottedAmount
    : isRefunded || isCancelled
    ? refundAmount > 0
      ? refundAmount
      : applicationAmount
    : blockedAmount > 0
    ? blockedAmount
    : applicationAmount;

  // Compact Ledger Row Variant
  if (variant === 'ledger') {
    return (
      <div
        id={`ipo-card-${ipo.id}`}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 border-b last:border-b-0 border-[var(--color-divider)] hover:bg-[var(--color-bg-hover)] transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-9 h-9 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-center text-[11px] font-semibold tracking-wider text-[var(--color-text-primary)] shrink-0">
            {monogram}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-medium text-[var(--color-text-primary)] truncate">
                {displayName}
              </h3>
              <span
                className={cn(
                  'inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap',
                  statusConfig.toneClass
                )}
              >
                <StatusIcon className="w-3 h-3 shrink-0" />
                {statusConfig.label}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[var(--color-text-muted)] tabular-nums mt-0.5">
              {ipo.symbol && <span className="text-[var(--color-text-dim)]">{ipo.symbol}</span>}
              <span>
                {lotsApplied} lot{lotsApplied === 1 ? '' : 's'} ({totalAppliedShares} sh) @{' '}
                {formatRupee(bidPrice)}
              </span>
              {ipo.bankUsed && <span className="truncate max-w-[140px]">· {ipo.bankUsed}</span>}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          <div className="sm:text-right">
            <div className="text-[10px] uppercase tracking-[0.12em] text-[var(--color-text-dim)]">
              {headlineLabel}
            </div>
            <MoneyDisplay amount={headlineAmount} size="sm" className="font-semibold" />
          </div>

          <div className="flex items-center gap-1">
            {!isArchived && (
              <button
                type="button"
                id={`btn-edit-ipo-${ipo.id}`}
                onClick={() => onEdit(ipo)}
                aria-label={`Edit ${displayName}`}
                className="min-h-[40px] min-w-[40px] rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] flex items-center justify-center transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
            {isArchived && onRestore && (
              <button
                type="button"
                id={`btn-restore-ipo-${ipo.id}`}
                onClick={() => onRestore(ipo.id)}
                aria-label={`Restore ${displayName}`}
                className="min-h-[40px] px-2.5 rounded-lg border border-[var(--color-positive-border)] bg-[var(--color-positive-soft)] text-[var(--color-positive)] text-[11px] font-semibold cursor-pointer"
              >
                Restore
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                id={`btn-delete-ipo-${ipo.id}`}
                onClick={() => onDelete(ipo.id)}
                aria-label={`Delete ${displayName}`}
                className="min-h-[40px] min-w-[40px] rounded-lg border border-[var(--color-border-subtle)] hover:border-[var(--color-negative-border)] hover:bg-[var(--color-negative-soft)] text-[var(--color-text-dim)] hover:text-[var(--color-negative)] flex items-center justify-center transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Timeline Variant (focused horizontal milestone strip) & Dossier Variant (full private-market card)
  return (
    <article
      id={`ipo-card-${ipo.id}`}
      className={cn(
        'af-card rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors',
        isArchived && 'opacity-80'
      )}
    >
      {/* Top Issuer Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div className="w-11 h-11 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] flex items-center justify-center text-xs font-semibold tracking-wider text-[var(--color-text-primary)] shrink-0">
            {monogram}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-[15px] font-display font-medium text-[var(--color-text-primary)] leading-snug break-words">
              {displayName}
            </h3>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1">
              {ipo.symbol && (
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-text-dim)]">
                  {ipo.symbol}
                </span>
              )}
              {ipo.applicationNumber && (
                <span className="text-[10px] text-[var(--color-text-dim)] tabular-nums whitespace-nowrap">
                  Ref #{ipo.applicationNumber}
                </span>
              )}
            </div>
          </div>
        </div>

        <span
          className={cn(
            'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] font-semibold uppercase tracking-[0.08em] shrink-0 whitespace-nowrap',
            statusConfig.toneClass
          )}
        >
          <StatusIcon className="w-3 h-3 shrink-0" />
          <span>{statusConfig.label}</span>
        </span>
      </div>

      {/* Key Figures Strip */}
      <div className="grid grid-cols-3 gap-3 py-3 border-t border-b border-[var(--color-divider)]">
        <div>
          <span className="text-[10px] uppercase tracking-[0.12em] text-[var(--color-text-dim)] block">
            {headlineLabel}
          </span>
          <MoneyDisplay
            amount={headlineAmount}
            size="md"
            colorOverride={
              isAllotted ? 'emerald' : isAppliedOrBlocked ? 'gold' : undefined
            }
            className="font-semibold mt-0.5"
          />
        </div>

        <div>
          <span className="text-[10px] uppercase tracking-[0.12em] text-[var(--color-text-dim)] block">
            Bid · Lots
          </span>
          <div className="text-xs font-semibold text-[var(--color-text-primary)] tabular-nums mt-1">
            {formatRupee(bidPrice)} × {lotsApplied}
          </div>
          <span className="text-[10px] text-[var(--color-text-muted)] tabular-nums block">
            {totalAppliedShares} sh total
          </span>
        </div>

        <div className="text-right">
          <span className="text-[10px] uppercase tracking-[0.12em] text-[var(--color-text-dim)] block">
            Applied Amt
          </span>
          <div className="text-xs font-semibold text-[var(--color-text-secondary)] tabular-nums mt-1">
            {formatRupee(applicationAmount)}
          </div>
          <span className="text-[10px] text-[var(--color-text-muted)] truncate block">
            {ipo.sharesPerLot} sh / lot
          </span>
        </div>
      </div>

      {/* Partial Allotment / Refund Breakdown Callout */}
      {(isPartialAllotment || (isAllotted && refundAmount > 0)) && (
        <div className="px-3.5 py-2.5 rounded-xl bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
          <div className="flex items-center gap-2 text-[var(--color-positive)] font-medium">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>
              Allotted {allottedQty} / {totalAppliedShares} shares @ {formatRupee(allottedPrice)}
            </span>
          </div>
          {refundAmount > 0 && (
            <span className="text-[var(--color-text-secondary)] font-semibold">
              Refunded: {formatRupee(refundAmount)}
            </span>
          )}
        </div>
      )}

      {/* Lifecycle Timeline Rail */}
      <div
        className={cn(
          'space-y-2',
          variant === 'timeline' && 'p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]'
        )}
      >
        <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.12em] text-[var(--color-text-dim)]">
          <span>Recorded Lifecycle</span>
          {isConverted && (
            <span className="text-[var(--color-positive)] font-semibold">
              Converted to Holding
            </span>
          )}
        </div>

        <ol className="grid grid-cols-5 gap-1.5" aria-label={`Lifecycle for ${displayName}`}>
          {steps.map((step) => (
            <li key={step.key} className="flex flex-col items-start min-w-0 gap-1">
              <div className="flex items-center w-full gap-1">
                <span
                  className={cn(
                    'w-2.5 h-2.5 rounded-full shrink-0 border',
                    step.state === 'done' &&
                      'bg-[var(--color-positive)] border-[var(--color-positive)]',
                    step.state === 'active' &&
                      'bg-[var(--color-warning)] border-[var(--color-warning)]',
                    step.state === 'refund' &&
                      'bg-[var(--color-text-muted)] border-[var(--color-text-muted)]',
                    step.state === 'pending' &&
                      'bg-transparent border-[var(--color-border-strong)]',
                    step.state === 'skipped' &&
                      'bg-transparent border-[var(--color-negative)]/60'
                  )}
                />
                <span
                  className={cn(
                    'h-px flex-1',
                    step.state === 'done' || step.state === 'active'
                      ? 'bg-[var(--color-border-strong)]'
                      : 'bg-[var(--color-divider)]'
                  )}
                />
              </div>
              <span
                className={cn(
                  'text-[10px] font-medium leading-tight truncate w-full',
                  step.state === 'pending'
                    ? 'text-[var(--color-text-dim)]'
                    : 'text-[var(--color-text-secondary)]'
                )}
              >
                {step.label}
              </span>
              {step.dateLabel && (
                <span className="text-[9px] text-[var(--color-text-dim)] tabular-nums truncate w-full">
                  {step.dateLabel}
                </span>
              )}
            </li>
          ))}
        </ol>
      </div>

      {/* ASBA Bank Lien Note */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--color-text-muted)]">
        <div className="flex items-center gap-1.5 min-w-0">
          <Landmark className="w-3.5 h-3.5 text-[var(--color-text-dim)] shrink-0" />
          <span className="truncate font-medium text-[var(--color-text-secondary)]">
            {ipo.bankUsed || 'No bank linked'}
          </span>
        </div>
        <span className="text-[10px] text-[var(--color-text-dim)]">
          {isAppliedOrBlocked
            ? 'ASBA lien held · excluded from Net Worth'
            : isAllotted
            ? isConverted
              ? 'Tracked in Portfolio Holdings'
              : 'Allotted · ready to track in holdings'
            : isRefunded || isCancelled
            ? 'Lien released · Net Worth neutral'
            : 'Excluded from Net Worth'}
        </span>
      </div>

      {/* Actions Strip (44px mobile touch targets, zero orphan icons) */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-3 border-t border-[var(--color-divider)]">
        {!isArchived && isAppliedOrBlocked && onConvertToHolding && (
          <button
            type="button"
            id={`btn-convert-ipo-${ipo.id}`}
            onClick={() => onConvertToHolding(ipo)}
            className="w-full sm:flex-1 sm:min-w-[140px] min-h-[44px] px-3.5 rounded-xl bg-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-hover)] text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>Mark Allotted</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        )}

        <div className="flex items-center gap-2 sm:w-auto w-full">
          {!isArchived && (
            <button
              type="button"
              id={`btn-edit-ipo-${ipo.id}`}
              onClick={() => onEdit(ipo)}
              className="flex-1 sm:flex-initial min-h-[44px] px-3.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] text-[var(--color-text-primary)] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 shrink-0" />
              <span>Update</span>
            </button>
          )}

          {!isArchived && (
            <button
              type="button"
              id={`btn-archive-ipo-${ipo.id}`}
              onClick={() => onArchive(ipo.id)}
              aria-label={`Archive ${displayName}`}
              className="min-h-[44px] min-w-[44px] shrink-0 rounded-xl border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-hover)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] flex items-center justify-center transition-colors cursor-pointer"
              title="Archive IPO record"
            >
              <Archive className="w-3.5 h-3.5" />
            </button>
          )}

          {isArchived && onRestore && (
            <button
              type="button"
              id={`btn-restore-ipo-${ipo.id}`}
              onClick={() => onRestore(ipo.id)}
              className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[var(--color-positive-border)] bg-[var(--color-positive-soft)] text-[var(--color-positive)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore</span>
            </button>
          )}

          {onDelete && (
            <button
              type="button"
              id={`btn-delete-ipo-${ipo.id}`}
              onClick={() => onDelete(ipo.id)}
              aria-label={`Delete ${displayName}`}
              className="min-h-[44px] min-w-[44px] shrink-0 rounded-xl border border-[var(--color-border-subtle)] hover:border-[var(--color-negative-border)] hover:bg-[var(--color-negative-soft)] text-[var(--color-text-dim)] hover:text-[var(--color-negative)] flex items-center justify-center transition-colors cursor-pointer"
              title="Delete IPO record"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
