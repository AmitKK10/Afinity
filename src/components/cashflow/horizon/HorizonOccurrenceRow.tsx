import React from 'react';
import {
  TrendingUp,
  TrendingDown,
  ArrowLeftRight,
  CreditCard as CreditCardIcon,
  Coins,
  Check,
  RotateCcw,
  FileText,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { ScheduledEventOccurrence } from '../../../types';
import { formatRupee } from '../../../utils/formatters';
import { formatLocalDateFull, getEventVisualMeta } from '../../../utils/financialHorizon';
import { cn } from '../../../utils/cn';

interface HorizonOccurrenceRowProps {
  occurrence: ScheduledEventOccurrence;
  onRecord?: (occ: ScheduledEventOccurrence) => void;
  onSkip?: (occ: ScheduledEventOccurrence) => void;
  onUnskip?: (occ: ScheduledEventOccurrence) => void;
  onInspectTransaction?: (occ: ScheduledEventOccurrence) => void;
  onOpenDetails?: (occ: ScheduledEventOccurrence) => void;
  compact?: boolean;
}

export const HorizonOccurrenceRow: React.FC<HorizonOccurrenceRowProps> = ({
  occurrence: occ,
  onRecord,
  onSkip,
  onUnskip,
  onInspectTransaction,
  onOpenDetails,
  compact = false,
}) => {
  const meta = getEventVisualMeta(occ.type);
  const isRecorded = occ.status === 'RECORDED';
  const isSkipped = occ.status === 'SKIPPED';
  const isOverdue = occ.isOverdue && !isRecorded && !isSkipped;
  const isDueToday = occ.daysRemaining === 0 && !isRecorded && !isSkipped;

  const renderIcon = () => {
    const cls = 'w-4 h-4 shrink-0';
    switch (occ.type) {
      case 'INCOME':
        return <TrendingUp className={cls} aria-hidden="true" />;
      case 'TRANSFER':
        return <ArrowLeftRight className={cls} aria-hidden="true" />;
      case 'CARD_PAYMENT':
        return <CreditCardIcon className={cls} aria-hidden="true" />;
      case 'SIP':
        return <Coins className={cls} aria-hidden="true" />;
      default:
        return <TrendingDown className={cls} aria-hidden="true" />;
    }
  };

  const statusText = isRecorded
    ? 'Recorded'
    : isSkipped
    ? 'Skipped'
    : isOverdue
    ? occ.relativeLabel
    : isDueToday
    ? 'Due Today'
    : occ.relativeLabel;

  const statusColor = isRecorded
    ? 'var(--color-positive)'
    : isSkipped
    ? 'var(--color-text-dim)'
    : isOverdue
    ? 'var(--color-negative)'
    : isDueToday
    ? 'var(--color-warning)'
    : 'var(--color-text-muted)';

  const accountSummary =
    occ.type === 'INCOME'
      ? occ.destinationName
        ? `To ${occ.destinationName}`
        : 'Unassigned account'
      : occ.type === 'TRANSFER'
      ? `${occ.sourceName || 'Unassigned'} → ${occ.destinationName || 'Unassigned'}`
      : occ.sourceName
      ? `From ${occ.sourceName}`
      : 'Unassigned account';

  return (
    <article
      className={cn(
        'group transition-colors',
        compact ? 'py-3 px-1' : 'py-3.5 sm:py-4 px-2 sm:px-3 rounded-xl hover:bg-[var(--color-bg-subtle)]',
        (isRecorded || isSkipped) && 'opacity-75'
      )}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Left: Type Icon + Editorial Info */}
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div
            className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5"
            style={{
              backgroundColor: isOverdue ? 'var(--color-negative-soft)' : meta.softVar,
              borderColor: isOverdue ? 'var(--color-negative-border)' : meta.borderVar,
              color: isOverdue ? 'var(--color-negative)' : meta.colorVar,
            }}
          >
            {renderIcon()}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => onOpenDetails?.(occ)}
                className="text-left font-semibold text-[13px] sm:text-sm text-[var(--color-text-primary)] hover:text-[var(--color-accent-primary)] transition-colors cursor-pointer truncate max-w-full"
              >
                {occ.name}
              </button>
            </div>

            {/* Zero-pill unboxed metadata with typographic separators */}
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[var(--color-text-muted)] mt-0.5 flex-wrap">
              <span className="font-medium" style={{ color: meta.colorVar }}>
                {meta.shortLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-medium" style={{ color: statusColor }}>
                {isRecorded ? (
                  <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                ) : isOverdue ? (
                  <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                ) : isDueToday ? (
                  <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                ) : null}
                <span>{statusText}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="af-tabular-num">{formatLocalDateFull(occ.date)}</span>
              {!compact && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate max-w-[200px]">{accountSummary}</span>
                </>
              )}
            </div>

            {compact && (
              <div className="text-[11px] text-[var(--color-text-dim)] mt-0.5 truncate">
                {accountSummary}
              </div>
            )}
          </div>
        </div>

        {/* Right: Tabular Amount + Contextual Actions */}
        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2 sm:gap-3 shrink-0">
          <div className="text-left lg:text-right">
            <div
              className="font-heading text-sm sm:text-base font-semibold af-tabular-num whitespace-nowrap"
              style={{
                color:
                  occ.type === 'INCOME'
                    ? 'var(--color-positive)'
                    : isOverdue
                    ? 'var(--color-negative)'
                    : 'var(--color-text-primary)',
              }}
            >
              {meta.signPrefix}
              {formatRupee(occ.amount)}
            </div>
            <div className="text-[10px] text-[var(--color-text-dim)] whitespace-nowrap">
              {isRecorded ? 'Recorded' : isSkipped ? 'Skipped' : 'Scheduled'}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isRecorded && !isSkipped && (
              <>
                {onRecord && (
                  <button
                    type="button"
                    id={`record-occ-btn-${occ.id}`}
                    onClick={() => onRecord(occ)}
                    className="af-btn-primary min-h-[34px] px-3 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Record</span>
                  </button>
                )}
                {onSkip && (
                  <button
                    type="button"
                    id={`skip-occ-btn-${occ.id}`}
                    onClick={() => onSkip(occ)}
                    title="Skip this occurrence"
                    className="af-btn-secondary min-h-[34px] px-2.5 rounded-lg text-[11px] font-medium cursor-pointer whitespace-nowrap"
                  >
                    Skip
                  </button>
                )}
              </>
            )}

            {isSkipped && onUnskip && (
              <button
                type="button"
                id={`unskip-occ-btn-${occ.id}`}
                onClick={() => onUnskip(occ)}
                className="af-btn-secondary min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Unskip</span>
              </button>
            )}

            {isRecorded && occ.linkedTransactionId && onInspectTransaction && (
              <button
                type="button"
                id={`inspect-occ-btn-${occ.id}`}
                onClick={() => onInspectTransaction(occ)}
                className="af-btn-secondary min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <FileText className="w-3 h-3" aria-hidden="true" />
                <span>View</span>
              </button>
            )}

            {onOpenDetails && !compact && (
              <button
                type="button"
                onClick={() => onOpenDetails(occ)}
                aria-label={`View details for ${occ.name}`}
                className="min-w-[32px] min-h-[34px] rounded-lg flex items-center justify-center text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-card)] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};
