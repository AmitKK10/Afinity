import React from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  Clock,
  Phone,
  Plus,
} from 'lucide-react';
import { FinancialCard } from '../ui/FinancialCard';
import { PersonKhatabookBalance } from '../../types';
import { formatRupee } from '../../utils/formatters';
import { getKhatabookDueInfo, getKhatabookStatus } from '../../services/calculations';
import { getPersonMonogram } from '../../utils/khatabookStudio';

interface KhatabookPersonCardProps {
  person: PersonKhatabookBalance;
  onClick: (person: PersonKhatabookBalance) => void;
  onAddEntryForPerson: (personName: string) => void;
}

export const KhatabookPersonCard: React.FC<KhatabookPersonCardProps> = ({
  person,
  onClick,
  onAddEntryForPerson,
}) => {
  const isNetPositive = person.netBalance >= 0;
  const isFullySettled = person.totalReceivable === 0 && person.totalPayable === 0;
  const totalSettled = person.totalSettledReceivable + person.totalSettledPayable;
  const totalActive = person.totalReceivable + person.totalPayable;
  const recPct = totalActive > 0 ? (person.totalReceivable / totalActive) * 100 : 0;

  // Nearest real due date among open non-archived entries
  const activeEntries = person.entries.filter(
    (e) => (e.status || '').toString().toUpperCase() !== 'ARCHIVED' && getKhatabookStatus(e) !== 'PAID'
  );
  const entriesWithDue = activeEntries
    .filter((e) => e.dueDate)
    .sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime());

  let nearestDueText: string | null = null;
  let nearestDueIsOverdue = false;
  if (entriesWithDue.length > 0) {
    const dueInfo = getKhatabookDueInfo(entriesWithDue[0]);
    nearestDueText = dueInfo.displayText;
    nearestDueIsOverdue = dueInfo.isOverdue;
  }

  const monogram = getPersonMonogram(person.personName);
  const accentColor = isFullySettled
    ? 'var(--color-positive)'
    : isNetPositive
    ? 'var(--color-positive)'
    : 'var(--color-negative)';
  const accentSoft = isFullySettled
    ? 'var(--color-positive-soft)'
    : isNetPositive
    ? 'var(--color-positive-soft)'
    : 'var(--color-negative-soft)';
  const accentBorder = isFullySettled
    ? 'var(--color-positive-border)'
    : isNetPositive
    ? 'var(--color-positive-border)'
    : 'var(--color-negative-border)';

  return (
    <FinancialCard
      variant="default"
      padding="p-5"
      className="relative transition-colors cursor-pointer hover:border-[var(--color-border-strong)] flex flex-col justify-between gap-4"
      onClick={() => onClick(person)}
    >
      {/* Person Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-11 h-11 rounded-2xl border flex items-center justify-center font-heading font-semibold text-sm shrink-0 tracking-tight"
            style={{
              backgroundColor: accentSoft,
              borderColor: accentBorder,
              color: accentColor,
            }}
          >
            {monogram}
          </div>

          <div className="min-w-0">
            <h3 className="font-heading text-base font-semibold text-[var(--color-text-primary)] truncate">
              {person.personName}
            </h3>
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--color-text-muted)] mt-0.5">
              {person.phone && (
                <>
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3 h-3 shrink-0" />
                    <span>{person.phone}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span className="af-tabular-num">
                {person.activeEntriesCount} open
              </span>
              {person.settledEntriesCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="af-tabular-num">{person.settledEntriesCount} settled</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Status Note (unboxed, non-hue-only) */}
        {person.hasOverdue ? (
          <span
            className="inline-flex items-center gap-1 text-[11px] font-semibold shrink-0"
            style={{ color: 'var(--color-negative)' }}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>Overdue</span>
          </span>
        ) : isFullySettled ? (
          <span
            className="inline-flex items-center gap-1 text-[11px] font-semibold shrink-0"
            style={{ color: 'var(--color-positive)' }}
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Settled</span>
          </span>
        ) : null}
      </div>

      {/* Expressive Net Balance */}
      <div className="space-y-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[11px] font-medium text-[var(--color-text-muted)]">
            {isFullySettled
              ? 'All Obligations Settled'
              : isNetPositive
              ? 'Net Receivable'
              : 'Net Payable'}
          </span>
          <span
            className="font-display text-2xl font-medium af-tabular-num tracking-tight"
            style={{ color: isFullySettled ? 'var(--color-text-primary)' : accentColor }}
          >
            {isFullySettled
              ? '₹0'
              : `${isNetPositive ? '+' : ''}${formatRupee(person.netBalance)}`}
          </span>
        </div>

        {/* Separate Receivable vs Payable Columns (Never silently offset) */}
        <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-[var(--color-divider)] text-xs af-tabular-num">
          <div className="space-y-0.5 min-w-0">
            <span className="text-[11px] text-[var(--color-text-muted)] inline-flex items-center gap-1">
              <ArrowDownLeft className="w-3 h-3 shrink-0" style={{ color: 'var(--color-positive)' }} />
              <span>Owes You</span>
            </span>
            <div className="font-semibold text-[var(--color-text-primary)]">
              {formatRupee(person.totalReceivable)}
            </div>
          </div>

          <div className="space-y-0.5 text-right min-w-0">
            <span className="text-[11px] text-[var(--color-text-muted)] inline-flex items-center justify-end gap-1">
              <ArrowUpRight className="w-3 h-3 shrink-0" style={{ color: 'var(--color-negative)' }} />
              <span>You Owe</span>
            </span>
            <div className="font-semibold text-[var(--color-text-primary)]">
              {formatRupee(person.totalPayable)}
            </div>
          </div>
        </div>

        {totalActive > 0 && (
          <div className="h-1.5 w-full rounded-full overflow-hidden flex bg-[var(--color-bg-subtle)]">
            {person.totalReceivable > 0 && (
              <div
                className="h-full"
                style={{ width: `${recPct}%`, backgroundColor: 'var(--color-positive)' }}
              />
            )}
            {person.totalPayable > 0 && (
              <div
                className="h-full"
                style={{ width: `${100 - recPct}%`, backgroundColor: 'var(--color-negative)' }}
              />
            )}
          </div>
        )}
      </div>

      {/* Footer: Due date / Settled info + Contextual Actions */}
      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[var(--color-divider)] text-xs">
        <div className="min-w-0 truncate">
          {nearestDueText ? (
            <span
              className="text-[11px] font-medium inline-flex items-center gap-1"
              style={{
                color: nearestDueIsOverdue ? 'var(--color-negative)' : 'var(--color-warning)',
              }}
            >
              <Clock className="w-3 h-3 shrink-0" />
              <span className="truncate">{nearestDueText}</span>
            </span>
          ) : totalSettled > 0 ? (
            <span className="text-[11px] text-[var(--color-text-dim)] af-tabular-num">
              {formatRupee(totalSettled)} settled to date
            </span>
          ) : (
            <span className="text-[11px] text-[var(--color-text-dim)]">
              {person.entries.length} {person.entries.length === 1 ? 'record' : 'records'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            id={`add-entry-for-${person.personName.replace(/\s+/g, '-').toLowerCase()}`}
            onClick={(e) => {
              e.stopPropagation();
              onAddEntryForPerson(person.personName);
            }}
            className="min-h-[36px] px-2.5 rounded-lg bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
            title={`Add record for ${person.personName}`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>

          <span className="min-h-[36px] px-2 inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--color-accent-primary)]">
            <span>Dossier</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </FinancialCard>
  );
};
