import React from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Edit2,
  History,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { FinancialCard } from '../ui/FinancialCard';
import { KhatabookEntry } from '../../types';
import { formatRupee, formatFinancialDate } from '../../utils/formatters';
import {
  normalizeKhatabookType,
  getKhatabookOriginalAmount,
  getKhatabookPaidAmount,
  getKhatabookRemainingAmount,
  getKhatabookStatus,
} from '../../services/calculations';
import {
  getEntryRelationshipKind,
  getKhatabookStatusMeta,
  getPersonMonogram,
} from '../../utils/khatabookStudio';

interface KhatabookEntryCardProps {
  entry: KhatabookEntry;
  compact?: boolean;
  onSettle: (entry: KhatabookEntry) => void;
  onEdit: (entry: KhatabookEntry) => void;
  onViewHistory: (entry: KhatabookEntry) => void;
  onArchive?: (entry: KhatabookEntry) => void;
  onRestore?: (entry: KhatabookEntry) => void;
  onDelete?: (entry: KhatabookEntry) => void;
}

export const KhatabookEntryCard: React.FC<KhatabookEntryCardProps> = ({
  entry,
  compact = false,
  onSettle,
  onEdit,
  onViewHistory,
  onArchive,
  onRestore,
  onDelete,
}) => {
  const type = normalizeKhatabookType(entry.entryType || entry.type);
  const isReceivable = type === 'RECEIVABLE';
  const original = getKhatabookOriginalAmount(entry);
  const paid = getKhatabookPaidAmount(entry);
  const remaining = getKhatabookRemainingAmount(entry);
  const status = getKhatabookStatus(entry);
  const statusMeta = getKhatabookStatusMeta(entry);
  const kindLabel = getEntryRelationshipKind(entry);
  const isArchived = (entry.status || '').toString().toUpperCase() === 'ARCHIVED';
  const isPaid = status === 'PAID';
  const notes = entry.notes || entry.reason;
  const pctPaid = original > 0 ? Math.min(100, Math.round((paid / original) * 100)) : 0;

  if (compact) {
    return (
      <div
        className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--color-bg-subtle)] transition-colors"
        data-ui-v2="true"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
            style={{
              backgroundColor: isReceivable ? 'var(--color-positive-soft)' : 'var(--color-negative-soft)',
              borderColor: isReceivable ? 'var(--color-positive-border)' : 'var(--color-negative-border)',
              color: isReceivable ? 'var(--color-positive)' : 'var(--color-negative)',
            }}
          >
            {isReceivable ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="font-semibold text-sm text-[var(--color-text-primary)] truncate">
                {entry.personName}
              </span>
              <span className="text-[11px] text-[var(--color-text-dim)]" aria-hidden="true">·</span>
              <span className="text-[11px] font-medium" style={{ color: statusMeta.colorVar }}>
                {statusMeta.label}
              </span>
            </div>
            <div className="text-[11px] text-[var(--color-text-muted)] truncate mt-0.5">
              {kindLabel}
              {notes ? ` · ${notes}` : ''}
              {entry.dueDate ? ` · Due ${formatFinancialDate(entry.dueDate)}` : entry.date ? ` · ${formatFinancialDate(entry.date)}` : ''}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-12 sm:pl-0">
          <div className="text-left sm:text-right af-tabular-num">
            <div
              className="font-heading text-sm font-semibold"
              style={{
                color: isPaid
                  ? 'var(--color-text-muted)'
                  : isReceivable
                  ? 'var(--color-positive)'
                  : 'var(--color-negative)',
              }}
            >
              {isReceivable ? '+' : '−'}
              {formatRupee(remaining)}
            </div>
            <div className="text-[10.5px] text-[var(--color-text-dim)]">
              of {formatRupee(original)}
            </div>
          </div>

          <div className="flex items-center gap-1">
            {!isPaid && !isArchived && (
              <button
                type="button"
                id={`settle-khatabook-${entry.id}`}
                onClick={() => onSettle(entry)}
                className="min-h-[38px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition-opacity hover:opacity-90 whitespace-nowrap"
                style={{
                  backgroundColor: isReceivable ? 'var(--color-positive)' : 'var(--color-negative)',
                  color: 'var(--color-text-inverse)',
                }}
              >
                {isReceivable ? 'Receive' : 'Pay'}
              </button>
            )}
            <button
              type="button"
              id={`history-khatabook-${entry.id}`}
              onClick={() => onViewHistory(entry)}
              aria-label="View settlement history"
              className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
            >
              <History className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <FinancialCard
      variant="default"
      padding="p-5"
      className="relative flex flex-col justify-between gap-4 transition-colors hover:border-[var(--color-border-strong)]"
    >
      {/* Top Row: Monogram + Identity + Amount */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-xl border flex items-center justify-center font-heading font-semibold text-xs shrink-0 mt-0.5"
            style={{
              backgroundColor: isReceivable ? 'var(--color-positive-soft)' : 'var(--color-negative-soft)',
              borderColor: isReceivable ? 'var(--color-positive-border)' : 'var(--color-negative-border)',
              color: isReceivable ? 'var(--color-positive)' : 'var(--color-negative)',
            }}
          >
            {getPersonMonogram(entry.personName)}
          </div>

          <div className="min-w-0 space-y-0.5">
            <h3
              className={`font-heading text-base font-semibold truncate ${
                isPaid ? 'line-through text-[var(--color-text-muted)]' : 'text-[var(--color-text-primary)]'
              }`}
            >
              {entry.personName}
            </h3>

            {/* Unboxed Metadata Line (Zero Pill Sandwich) */}
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--color-text-muted)]">
              <span>{kindLabel}</span>
              <span aria-hidden="true">·</span>
              <span
                className="font-semibold inline-flex items-center gap-1"
                style={{ color: statusMeta.colorVar }}
              >
                {statusMeta.key === 'OVERDUE' && <AlertTriangle className="w-3 h-3 shrink-0" />}
                {statusMeta.key === 'PAID' && <CheckCircle2 className="w-3 h-3 shrink-0" />}
                {statusMeta.key === 'DUE_SOON' && <Clock className="w-3 h-3 shrink-0" />}
                <span>{statusMeta.label}</span>
              </span>
              {entry.includeInNetWorth === false && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Excluded from net worth</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="text-right shrink-0 af-tabular-num">
          <div
            className="font-display text-2xl font-medium leading-none"
            style={{
              color: isPaid
                ? 'var(--color-text-muted)'
                : isReceivable
                ? 'var(--color-positive)'
                : 'var(--color-negative)',
            }}
          >
            {isReceivable ? '+' : '−'}
            {formatRupee(remaining)}
          </div>
          <span className="text-[11px] text-[var(--color-text-dim)] block mt-1">
            {isPaid ? 'Settled in full' : 'Remaining'}
          </span>
        </div>
      </div>

      {/* Exact Principal / Settled / Remaining Readout + Progress Rail */}
      <div className="space-y-2 pt-3 border-t border-[var(--color-divider)]">
        <div className="grid grid-cols-3 gap-2 text-[11px] af-tabular-num">
          <div>
            <span className="text-[var(--color-text-dim)] block">Original</span>
            <span className="font-semibold text-[var(--color-text-primary)]">{formatRupee(original)}</span>
          </div>
          <div className="text-center">
            <span className="text-[var(--color-text-dim)] block">
              {isReceivable ? 'Recovered' : 'Repaid'}
            </span>
            <span className="font-semibold" style={{ color: 'var(--color-positive)' }}>
              {formatRupee(paid)}
            </span>
          </div>
          <div className="text-right">
            <span className="text-[var(--color-text-dim)] block">Progress</span>
            <span className="font-semibold text-[var(--color-text-secondary)]">{pctPaid}%</span>
          </div>
        </div>

        <div className="h-1.5 w-full rounded-full overflow-hidden bg-[var(--color-bg-subtle)]">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${isPaid ? 100 : pctPaid}%`,
              backgroundColor: isPaid
                ? 'var(--color-positive)'
                : isReceivable
                ? 'var(--color-positive)'
                : 'var(--color-warning)',
            }}
          />
        </div>
      </div>

      {/* Notes & Real Dates */}
      {(notes || entry.date || entry.dueDate) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--color-text-muted)]">
          <span className="truncate max-w-full sm:max-w-[60%]">
            {notes || 'No memo attached'}
          </span>
          <div className="flex items-center gap-3 shrink-0 af-tabular-num">
            {entry.date && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3 h-3 text-[var(--color-text-dim)]" />
                <span>{formatFinancialDate(entry.date)}</span>
              </span>
            )}
            {entry.dueDate && (
              <span
                className="inline-flex items-center gap-1 font-semibold"
                style={{
                  color:
                    statusMeta.key === 'OVERDUE'
                      ? 'var(--color-negative)'
                      : statusMeta.key === 'DUE_SOON'
                      ? 'var(--color-warning)'
                      : 'var(--color-text-secondary)',
                }}
              >
                <Clock className="w-3 h-3" />
                <span>Due {formatFinancialDate(entry.dueDate)}</span>
              </span>
            )}
          </div>
        </div>
      )}

      {/* Contextual Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--color-divider)]">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            id={`edit-khatabook-${entry.id}`}
            onClick={() => onEdit(entry)}
            className="min-h-[40px] px-2.5 rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
            title="Edit Entry"
          >
            <Edit2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Edit</span>
          </button>

          <button
            type="button"
            id={`history-khatabook-${entry.id}`}
            onClick={() => onViewHistory(entry)}
            className="min-h-[40px] px-2.5 rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
            title="View Settlement History"
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">History</span>
          </button>

          {isArchived
            ? onRestore && (
                <button
                  type="button"
                  id={`restore-khatabook-${entry.id}`}
                  onClick={() => onRestore(entry)}
                  className="min-h-[40px] px-2.5 rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-positive)] hover:bg-[var(--color-positive-soft)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  title="Restore Entry"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Restore</span>
                </button>
              )
            : onArchive && (
                <button
                  type="button"
                  id={`archive-khatabook-${entry.id}`}
                  onClick={() => onArchive(entry)}
                  className="min-h-[40px] px-2.5 rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-warning)] hover:bg-[var(--color-warning-soft)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  title="Archive Entry"
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Archive</span>
                </button>
              )}

          {onDelete && (
            <button
              type="button"
              id={`delete-khatabook-${entry.id}`}
              onClick={() => onDelete(entry)}
              className="min-h-[40px] px-2.5 rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-negative)] hover:bg-[var(--color-negative-soft)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
              title="Delete Entry"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Delete</span>
            </button>
          )}
        </div>

        {!isPaid && !isArchived && (
          <button
            type="button"
            id={`settle-khatabook-${entry.id}`}
            onClick={() => onSettle(entry)}
            className="min-h-[42px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-90 whitespace-nowrap"
            style={{
              backgroundColor: isReceivable ? 'var(--color-positive)' : 'var(--color-negative)',
              color: 'var(--color-text-inverse)',
            }}
          >
            <Coins className="w-3.5 h-3.5" />
            <span>{isReceivable ? 'Receive Payment' : 'Pay Money'}</span>
          </button>
        )}

        {isPaid && (
          <span
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-2"
            style={{ color: 'var(--color-positive)' }}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Settled</span>
          </span>
        )}
      </div>
    </FinancialCard>
  );
};
