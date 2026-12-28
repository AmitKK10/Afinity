import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Coins,
  Edit2,
  History,
  Info,
  Phone,
  Plus,
  Trash2,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { PersonKhatabookBalance, KhatabookEntry } from '../../types';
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

interface KhatabookPersonDetailModalProps {
  isOpen: boolean;
  person: PersonKhatabookBalance | null;
  onClose: () => void;
  onSettleEntry: (entry: KhatabookEntry) => void;
  onEditEntry: (entry: KhatabookEntry) => void;
  onViewHistory: (entry: KhatabookEntry) => void;
  onAddEntryForPerson: (personName: string) => void;
  onDeleteEntry?: (entry: KhatabookEntry) => void;
}

export const KhatabookPersonDetailModal: React.FC<KhatabookPersonDetailModalProps> = ({
  isOpen,
  person,
  onClose,
  onSettleEntry,
  onEditEntry,
  onViewHistory,
  onAddEntryForPerson,
  onDeleteEntry,
}) => {
  if (!person) return null;

  const isNetPositive = person.netBalance >= 0;
  const isFullySettled = person.totalReceivable === 0 && person.totalPayable === 0;
  const hasBothDirections = person.totalReceivable > 0 && person.totalPayable > 0;

  const openEntries = person.entries.filter((e) => {
    const s = getKhatabookStatus(e);
    return (e.status || '').toString().toUpperCase() !== 'ARCHIVED' && s !== 'PAID';
  });
  const settledEntries = person.entries.filter((e) => {
    const s = getKhatabookStatus(e);
    return (e.status || '').toString().toUpperCase() !== 'ARCHIVED' && s === 'PAID';
  });

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      id="khatabook-person-detail-modal"
      title={`${person.personName}`}
      subtitle="Person-wise financial statement and settlement record"
      size="lg"
    >
      <div className="space-y-5 text-xs" data-ui-v2="true">
        {/* Editorial Statement Header */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-12 h-12 rounded-2xl border flex items-center justify-center font-heading font-semibold text-base shrink-0"
                style={{
                  backgroundColor: isFullySettled
                    ? 'var(--color-positive-soft)'
                    : isNetPositive
                    ? 'var(--color-positive-soft)'
                    : 'var(--color-negative-soft)',
                  borderColor: isFullySettled
                    ? 'var(--color-positive-border)'
                    : isNetPositive
                    ? 'var(--color-positive-border)'
                    : 'var(--color-negative-border)',
                  color: isFullySettled
                    ? 'var(--color-positive)'
                    : isNetPositive
                    ? 'var(--color-positive)'
                    : 'var(--color-negative)',
                }}
              >
                {getPersonMonogram(person.personName)}
              </div>
              <div className="min-w-0">
                <h3 className="font-heading text-lg font-semibold text-[var(--color-text-primary)] truncate">
                  {person.personName}
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--color-text-muted)]">
                  {person.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3 h-3" />
                      {person.phone}
                    </span>
                  )}
                  <span>
                    {person.activeEntriesCount} open · {person.settledEntriesCount} settled
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              id="person-detail-add-tx-btn"
              onClick={() => {
                onClose();
                onAddEntryForPerson(person.personName);
              }}
              className="af-btn-primary min-h-[40px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Record</span>
            </button>
          </div>

          <div className="grid grid-cols-3 divide-x divide-[var(--color-divider)] pt-3 border-t border-[var(--color-divider)] af-tabular-num">
            <div className="pr-3">
              <span className="text-[11px] text-[var(--color-text-muted)] block">Receivables</span>
              <span
                className="font-heading text-sm sm:text-lg font-semibold"
                style={{ color: 'var(--color-positive)' }}
              >
                +{formatRupee(person.totalReceivable)}
              </span>
            </div>
            <div className="px-3">
              <span className="text-[11px] text-[var(--color-text-muted)] block">Payables</span>
              <span
                className="font-heading text-sm sm:text-lg font-semibold"
                style={{ color: 'var(--color-negative)' }}
              >
                −{formatRupee(person.totalPayable)}
              </span>
            </div>
            <div className="pl-3 text-right">
              <span className="text-[11px] text-[var(--color-text-muted)] block">Net Balance</span>
              <span
                className="font-heading text-sm sm:text-lg font-semibold"
                style={{
                  color: isFullySettled
                    ? 'var(--color-text-primary)'
                    : isNetPositive
                    ? 'var(--color-positive)'
                    : 'var(--color-negative)',
                }}
              >
                {isFullySettled ? '₹0' : `${isNetPositive ? '+' : ''}${formatRupee(person.netBalance)}`}
              </span>
            </div>
          </div>

          {hasBothDirections && (
            <div className="flex items-start gap-2 pt-2 border-t border-[var(--color-divider)] text-[11px] text-[var(--color-text-muted)]">
              <Info className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0 mt-0.5" />
              <span>
                Receivables and payables remain tracked separately and are never automatically offset without an explicit settlement.
              </span>
            </div>
          )}
        </div>

        {/* Open & Partially Settled Entries */}
        {openEntries.length > 0 && (
          <div className="space-y-2">
            <h4 className="af-editorial-eyebrow text-[var(--color-text-muted)]">
              Open Obligations ({openEntries.length})
            </h4>
            <div className="divide-y divide-[var(--color-divider)] rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] overflow-hidden">
              {openEntries.map((entry) => {
                const isReceivable = normalizeKhatabookType(entry.entryType || entry.type) === 'RECEIVABLE';
                const orig = getKhatabookOriginalAmount(entry);
                const paid = getKhatabookPaidAmount(entry);
                const remaining = getKhatabookRemainingAmount(entry);
                const meta = getKhatabookStatusMeta(entry);
                const kind = getEntryRelationshipKind(entry);

                return (
                  <div key={entry.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div
                          className="w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5"
                          style={{
                            backgroundColor: isReceivable ? 'var(--color-positive-soft)' : 'var(--color-negative-soft)',
                            borderColor: isReceivable ? 'var(--color-positive-border)' : 'var(--color-negative-border)',
                            color: isReceivable ? 'var(--color-positive)' : 'var(--color-negative)',
                          }}
                        >
                          {isReceivable ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-[var(--color-text-primary)]">{kind}</div>
                          <div className="text-[11px] text-[var(--color-text-muted)]">
                            <span style={{ color: meta.colorVar }} className="font-semibold">{meta.label}</span>
                            {entry.date ? ` · ${formatFinancialDate(entry.date)}` : ''}
                            {entry.dueDate ? ` · Due ${formatFinancialDate(entry.dueDate)}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 af-tabular-num">
                        <div
                          className="font-heading text-base font-semibold"
                          style={{ color: isReceivable ? 'var(--color-positive)' : 'var(--color-negative)' }}
                        >
                          {isReceivable ? '+' : '−'}
                          {formatRupee(remaining)}
                        </div>
                        <div className="text-[10.5px] text-[var(--color-text-dim)]">
                          {paid > 0 ? `${formatRupee(paid)} of ${formatRupee(orig)} settled` : `Original ${formatRupee(orig)}`}
                        </div>
                      </div>
                    </div>

                    {entry.notes && (
                      <p className="text-[11px] text-[var(--color-text-secondary)]">{entry.notes}</p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--color-divider)]">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onEditEntry(entry);
                          }}
                          className="min-h-[36px] px-2.5 rounded-lg text-[11px] font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onViewHistory(entry);
                          }}
                          className="min-h-[36px] px-2.5 rounded-lg text-[11px] font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <History className="w-3.5 h-3.5" />
                          <span>History</span>
                        </button>
                        {onDeleteEntry && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onDeleteEntry(entry);
                            }}
                            className="min-h-[36px] px-2.5 rounded-lg text-[11px] font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-negative)] hover:bg-[var(--color-negative-soft)] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSettleEntry(entry);
                        }}
                        className="min-h-[38px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        style={{
                          backgroundColor: isReceivable ? 'var(--color-positive)' : 'var(--color-negative)',
                          color: 'var(--color-text-inverse)',
                        }}
                      >
                        <Coins className="w-3.5 h-3.5" />
                        <span>{isReceivable ? 'Receive Payment' : 'Pay Money'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Fully Settled Entries */}
        {settledEntries.length > 0 && (
          <div className="space-y-2">
            <h4 className="af-editorial-eyebrow text-[var(--color-text-dim)]">
              Fully Settled ({settledEntries.length})
            </h4>
            <div className="divide-y divide-[var(--color-divider)] rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] overflow-hidden">
              {settledEntries.map((entry) => {
                const isReceivable = normalizeKhatabookType(entry.entryType || entry.type) === 'RECEIVABLE';
                const orig = getKhatabookOriginalAmount(entry);
                return (
                  <div key={entry.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium text-[var(--color-text-secondary)] truncate">
                        {getEntryRelationshipKind(entry)}
                      </div>
                      <div className="text-[11px] text-[var(--color-text-dim)]">
                        {entry.date ? formatFinancialDate(entry.date) : 'Settled'}
                        {entry.notes ? ` · ${entry.notes}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0 af-tabular-num">
                      <span className="font-semibold text-[var(--color-text-muted)] line-through">
                        {isReceivable ? '+' : '−'}
                        {formatRupee(orig)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onViewHistory(entry);
                        }}
                        className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold text-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-soft)] cursor-pointer"
                      >
                        History
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
