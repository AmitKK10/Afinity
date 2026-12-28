import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  History,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import { Modal } from '../ui/Modal';
import { FinancialCard } from '../ui/FinancialCard';
import {
  KhatabookEntry,
  PersonKhatabookBalance,
  KhatabookType,
} from '../../types';
import {
  KhatabookDashboardHero,
  KhatabookFilterTab,
  KhatabookSortOption,
} from './KhatabookDashboardHero';
import { KhatabookEntryCard } from './KhatabookEntryCard';
import { KhatabookPersonCard } from './KhatabookPersonCard';
import { AddKhatabookEntryModal } from './AddKhatabookEntryModal';
import { EditKhatabookEntryModal } from './EditKhatabookEntryModal';
import { KhatabookSettlementModal } from './KhatabookSettlementModal';
import { KhatabookHistoryModal } from './KhatabookHistoryModal';
import { KhatabookPersonDetailModal } from './KhatabookPersonDetailModal';
import {
  normalizeKhatabookType,
  getKhatabookOriginalAmount,
  getKhatabookPaidAmount,
  getKhatabookRemainingAmount,
  getKhatabookStatus,
} from '../../services/calculations';
import { formatRupee, formatFinancialDate } from '../../utils/formatters';
import {
  buildRelationshipTimeline,
  loadKhatabookDisplayMode,
  saveKhatabookDisplayMode,
  type KhatabookDisplayMode,
} from '../../utils/khatabookStudio';

interface KhatabookCommandCenterProps {
  initialFilter?: KhatabookFilterTab;
}

export const KhatabookCommandCenter: React.FC<KhatabookCommandCenterProps> = ({
  initialFilter = 'all',
}) => {
  const {
    khatabookEntries,
    khatabookSummary,
    balanceHistory,
    transfers,
    archiveKhatabookEntry,
    restoreKhatabookEntry,
    deleteKhatabookEntry,
  } = useFinancialData();

  const [displayMode, setDisplayMode] = useState<KhatabookDisplayMode>(() =>
    loadKhatabookDisplayMode()
  );
  const [activeFilter, setActiveFilter] = useState<KhatabookFilterTab>(initialFilter);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState<KhatabookSortOption>('highest_remaining');

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addModalInitialPerson, setAddModalInitialPerson] = useState('');
  const [addModalInitialType, setAddModalInitialType] = useState<KhatabookType>('receivable');

  const [selectedEntryForSettle, setSelectedEntryForSettle] = useState<KhatabookEntry | null>(null);
  const [selectedEntryForEdit, setSelectedEntryForEdit] = useState<KhatabookEntry | null>(null);
  const [selectedEntryForHistory, setSelectedEntryForHistory] = useState<KhatabookEntry | null>(null);
  const [selectedPersonForDetail, setSelectedPersonForDetail] = useState<PersonKhatabookBalance | null>(null);
  const [entryToDelete, setEntryToDelete] = useState<KhatabookEntry | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const handleDisplayModeChange = (mode: KhatabookDisplayMode) => {
    setDisplayMode(mode);
    saveKhatabookDisplayMode(mode);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleOpenAddEntry = (personName = '', type: KhatabookType = 'receivable') => {
    setAddModalInitialPerson(personName);
    setAddModalInitialType(type);
    setIsAddModalOpen(true);
  };

  const handleResetFilters = () => {
    setActiveFilter('all');
    setSearchQuery('');
    setSortOption('highest_remaining');
  };

  const handleArchive = async (entry: KhatabookEntry) => {
    try {
      await archiveKhatabookEntry(entry.id);
      showToast(`Archived entry for ${entry.personName}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to archive entry');
    }
  };

  const handleRestore = async (entry: KhatabookEntry) => {
    try {
      await restoreKhatabookEntry(entry.id);
      showToast(`Restored entry for ${entry.personName}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to restore entry');
    }
  };

  const handleConfirmDelete = async () => {
    if (!entryToDelete) return;
    setIsDeleting(true);
    try {
      await deleteKhatabookEntry(entryToDelete.id);
      showToast(`Deleted entry for ${entryToDelete.personName}`);
      setEntryToDelete(null);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to delete entry');
    } finally {
      setIsDeleting(false);
    }
  };

  const smartSplitCount = useMemo(
    () =>
      khatabookEntries.filter(
        (e) =>
          (e.status || '').toString().toUpperCase() !== 'ARCHIVED' &&
          (e.isSmartSplit || e.cashflowTransactionId)
      ).length,
    [khatabookEntries]
  );

  const processedEntries = useMemo(() => {
    let list = [...khatabookEntries];

    if (activeFilter === 'archived') {
      list = list.filter((e) => (e.status || '').toString().toUpperCase() === 'ARCHIVED');
    } else {
      list = list.filter((e) => (e.status || '').toString().toUpperCase() !== 'ARCHIVED');

      if (activeFilter === 'receivable') {
        list = list.filter(
          (e) =>
            normalizeKhatabookType(e.entryType || e.type) === 'RECEIVABLE' &&
            getKhatabookStatus(e) !== 'PAID'
        );
      } else if (activeFilter === 'payable') {
        list = list.filter(
          (e) =>
            normalizeKhatabookType(e.entryType || e.type) === 'PAYABLE' &&
            getKhatabookStatus(e) !== 'PAID'
        );
      } else if (activeFilter === 'smart_split') {
        list = list.filter((e) => Boolean(e.isSmartSplit || e.cashflowTransactionId));
      } else if (activeFilter === 'overdue') {
        list = list.filter((e) => getKhatabookStatus(e) === 'OVERDUE');
      } else if (activeFilter === 'paid') {
        list = list.filter((e) => getKhatabookStatus(e) === 'PAID');
      }
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (e) =>
          (e.personName || '').toLowerCase().includes(q) ||
          (e.phone || '').toLowerCase().includes(q) ||
          (e.notes || '').toLowerCase().includes(q) ||
          (e.reason || '').toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => {
      if (sortOption === 'highest_remaining') {
        return getKhatabookRemainingAmount(b) - getKhatabookRemainingAmount(a);
      }
      if (sortOption === 'highest_amount') {
        return getKhatabookOriginalAmount(b) - getKhatabookOriginalAmount(a);
      }
      if (sortOption === 'nearest_due') {
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      }
      if (sortOption === 'name') {
        return (a.personName || '').localeCompare(b.personName || '');
      }
      return 0;
    });

    return list;
  }, [khatabookEntries, activeFilter, searchQuery, sortOption]);

  const processedPersons = useMemo(() => {
    let persons = [...khatabookSummary.personBalances];

    if (activeFilter === 'receivable') {
      persons = persons.filter((p) => p.totalReceivable > 0);
    } else if (activeFilter === 'payable') {
      persons = persons.filter((p) => p.totalPayable > 0);
    } else if (activeFilter === 'smart_split') {
      persons = persons.filter((p) => p.entries.some((e) => e.isSmartSplit || e.cashflowTransactionId));
    } else if (activeFilter === 'overdue') {
      persons = persons.filter((p) => p.hasOverdue);
    } else if (activeFilter === 'paid') {
      persons = persons.filter((p) => p.totalReceivable === 0 && p.totalPayable === 0);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      persons = persons.filter(
        (p) =>
          p.personName.toLowerCase().includes(q) || (p.phone || '').toLowerCase().includes(q)
      );
    }

    persons.sort((a, b) => {
      if (sortOption === 'highest_remaining') {
        return Math.abs(b.netBalance) - Math.abs(a.netBalance);
      }
      if (sortOption === 'highest_amount') {
        return (
          b.totalOriginalReceivable +
          b.totalOriginalPayable -
          (a.totalOriginalReceivable + a.totalOriginalPayable)
        );
      }
      if (sortOption === 'name') {
        return a.personName.localeCompare(b.personName);
      }
      return 0;
    });

    return persons;
  }, [khatabookSummary.personBalances, activeFilter, searchQuery, sortOption]);

  const timelineItems = useMemo(
    () => buildRelationshipTimeline(processedEntries, balanceHistory, transfers),
    [processedEntries, balanceHistory, transfers]
  );

  const groupedReceivables = useMemo(
    () => processedEntries.filter((e) => normalizeKhatabookType(e.entryType || e.type) === 'RECEIVABLE'),
    [processedEntries]
  );
  const groupedPayables = useMemo(
    () => processedEntries.filter((e) => normalizeKhatabookType(e.entryType || e.type) === 'PAYABLE'),
    [processedEntries]
  );

  const entryToDeletePaid = entryToDelete ? getKhatabookPaidAmount(entryToDelete) : 0;
  const entryToDeleteIsSplit = Boolean(
    entryToDelete && (entryToDelete.isSmartSplit || entryToDelete.cashflowTransactionId)
  );

  return (
    <div className="space-y-6" data-ui-v2="true" id="khatabook-command-center">
      {/* Inline V3 feedback toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 sm:bottom-6 right-4 sm:right-6 z-50 px-4 py-3 rounded-xl border text-xs font-semibold shadow-2xl flex items-center gap-2 max-w-sm"
          style={{
            backgroundColor: 'var(--color-bg-elevated)',
            borderColor: 'var(--color-positive-border)',
            color: 'var(--color-text-primary)',
          }}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--color-positive)' }} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. Signature Hero & Display Controls */}
      <KhatabookDashboardHero
        summary={khatabookSummary}
        displayMode={displayMode}
        onDisplayModeChange={handleDisplayModeChange}
        activeFilter={activeFilter}
        onFilterChange={setActiveFilter}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        sortOption={sortOption}
        onSortChange={setSortOption}
        smartSplitCount={smartSplitCount}
        onAddEntry={() => handleOpenAddEntry('', 'receivable')}
        onResetFilters={handleResetFilters}
      />

      {/* 2. Content Workspace by Display Mode */}
      {displayMode === 'dossiers' && (
        <div className="space-y-3" id="khatabook-dossiers-view">
          {activeFilter === 'archived' ? (
            processedEntries.length === 0 ? (
              <EmptyState
                icon={Archive}
                title="No Archived Entries"
                description="Archived records appear here when removed from active totals."
                actionLabel="View Active"
                onAction={handleResetFilters}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {processedEntries.map((entry) => (
                  <KhatabookEntryCard
                    key={entry.id}
                    entry={entry}
                    onSettle={setSelectedEntryForSettle}
                    onEdit={setSelectedEntryForEdit}
                    onViewHistory={setSelectedEntryForHistory}
                    onRestore={handleRestore}
                    onDelete={setEntryToDelete}
                  />
                ))}
              </div>
            )
          ) : processedPersons.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No Person Dossiers Yet"
              description={
                searchQuery
                  ? `No person matches "${searchQuery}". Try clearing your search.`
                  : activeFilter !== 'all'
                  ? `No people match the "${activeFilter}" filter.`
                  : 'Record a lending, borrowing, or Smart Split bill to create person-wise dossiers.'
              }
              actionLabel={activeFilter !== 'all' || searchQuery ? 'Reset Filters' : 'Add First Record'}
              onAction={activeFilter !== 'all' || searchQuery ? handleResetFilters : () => handleOpenAddEntry('', 'receivable')}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {processedPersons.map((person) => (
                <KhatabookPersonCard
                  key={person.personName}
                  person={person}
                  onClick={setSelectedPersonForDetail}
                  onAddEntryForPerson={(name) => handleOpenAddEntry(name, 'receivable')}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {displayMode === 'ledger' && (
        <div id="khatabook-ledger-view">
          {processedEntries.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No Matching Entries"
              description={
                searchQuery
                  ? `No entries match "${searchQuery}".`
                  : 'Record receivables, payables, or Smart Split reimbursements to populate this ledger.'
              }
              actionLabel={activeFilter !== 'all' || searchQuery ? 'Reset Filters' : 'Add First Record'}
              onAction={activeFilter !== 'all' || searchQuery ? handleResetFilters : () => handleOpenAddEntry('', 'receivable')}
            />
          ) : (
            <FinancialCard variant="default" padding="p-0" className="overflow-hidden">
              <div className="divide-y divide-[var(--color-divider)]">
                {processedEntries.map((entry) => (
                  <KhatabookEntryCard
                    key={entry.id}
                    entry={entry}
                    compact
                    onSettle={setSelectedEntryForSettle}
                    onEdit={setSelectedEntryForEdit}
                    onViewHistory={setSelectedEntryForHistory}
                    onArchive={handleArchive}
                    onRestore={handleRestore}
                    onDelete={setEntryToDelete}
                  />
                ))}
              </div>
            </FinancialCard>
          )}
        </div>
      )}

      {displayMode === 'timeline' && (
        <div id="khatabook-timeline-view">
          {timelineItems.length === 0 ? (
            <EmptyState
              icon={History}
              title="No Activity Timeline Yet"
              description="Obligations and recorded settlements will appear here chronologically."
              actionLabel="Add Record"
              onAction={() => handleOpenAddEntry('', 'receivable')}
            />
          ) : (
            <FinancialCard variant="default" padding="p-0" className="overflow-hidden">
              <div className="divide-y divide-[var(--color-divider)]">
                {timelineItems.map((item) => (
                  <div
                    key={item.id}
                    className="px-4 sm:px-5 py-3.5 flex items-start sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 sm:mt-0"
                        style={{
                          backgroundColor:
                            item.kind === 'settlement'
                              ? 'var(--color-accent-primary-soft)'
                              : item.isReceivable
                              ? 'var(--color-positive-soft)'
                              : 'var(--color-negative-soft)',
                          borderColor:
                            item.kind === 'settlement'
                              ? 'var(--color-border-strong)'
                              : item.isReceivable
                              ? 'var(--color-positive-border)'
                              : 'var(--color-negative-border)',
                          color:
                            item.kind === 'settlement'
                              ? 'var(--color-accent-primary)'
                              : item.isReceivable
                              ? 'var(--color-positive)'
                              : 'var(--color-negative)',
                        }}
                      >
                        {item.kind === 'settlement' ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : item.isReceivable ? (
                          <ArrowDownLeft className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span className="text-sm font-semibold text-[var(--color-text-primary)] truncate">
                            {item.personName}
                          </span>
                          <span className="text-[11px] text-[var(--color-text-dim)]" aria-hidden="true">·</span>
                          <span className="text-[11px] text-[var(--color-text-muted)]">{item.subtitle}</span>
                        </div>
                        <div className="text-[11px] text-[var(--color-text-dim)] mt-0.5 af-tabular-num">
                          {item.dateLabel ? formatFinancialDate(item.dateLabel) : 'Recorded'}
                          {item.accountLabel ? ` · ${item.accountLabel}` : ''}
                          {typeof item.previousBalance === 'number' && typeof item.newBalance === 'number'
                            ? ` · ${formatRupee(item.previousBalance)} → ${formatRupee(item.newBalance)}`
                            : ''}
                          {item.notes ? ` · ${item.notes}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 af-tabular-num">
                      <span
                        className="font-heading text-sm font-semibold"
                        style={{
                          color:
                            item.kind === 'settlement'
                              ? 'var(--color-positive)'
                              : item.isReceivable
                              ? 'var(--color-positive)'
                              : 'var(--color-negative)',
                        }}
                      >
                        {item.kind === 'settlement' ? '' : item.isReceivable ? '+' : '−'}
                        {formatRupee(item.amount)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </FinancialCard>
          )}
        </div>
      )}

      {displayMode === 'grouped' && (
        <div id="khatabook-grouped-view" className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Receivables Column */}
          <section className="space-y-3 min-w-0">
            <div className="flex items-center justify-between border-b border-[var(--color-divider)] pb-2">
              <div className="flex items-center gap-2">
                <ArrowDownLeft className="w-4 h-4" style={{ color: 'var(--color-positive)' }} />
                <h3 className="font-heading text-base font-semibold text-[var(--color-text-primary)]">
                  Receivables ({groupedReceivables.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => handleOpenAddEntry('', 'receivable')}
                className="text-xs font-semibold text-[var(--color-accent-primary)] hover:underline cursor-pointer"
              >
                + Add
              </button>
            </div>

            {groupedReceivables.length === 0 ? (
              <div className="p-6 rounded-2xl border border-dashed border-[var(--color-border-subtle)] text-center text-xs text-[var(--color-text-muted)]">
                No receivables match the current view.
              </div>
            ) : (
              <div className="space-y-3">
                {groupedReceivables.map((entry) => (
                  <KhatabookEntryCard
                    key={entry.id}
                    entry={entry}
                    onSettle={setSelectedEntryForSettle}
                    onEdit={setSelectedEntryForEdit}
                    onViewHistory={setSelectedEntryForHistory}
                    onArchive={handleArchive}
                    onRestore={handleRestore}
                    onDelete={setEntryToDelete}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Payables Column */}
          <section className="space-y-3 min-w-0">
            <div className="flex items-center justify-between border-b border-[var(--color-divider)] pb-2">
              <div className="flex items-center gap-2">
                <ArrowUpRight className="w-4 h-4" style={{ color: 'var(--color-negative)' }} />
                <h3 className="font-heading text-base font-semibold text-[var(--color-text-primary)]">
                  Payables ({groupedPayables.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => handleOpenAddEntry('', 'payable')}
                className="text-xs font-semibold text-[var(--color-accent-primary)] hover:underline cursor-pointer"
              >
                + Add
              </button>
            </div>

            {groupedPayables.length === 0 ? (
              <div className="p-6 rounded-2xl border border-dashed border-[var(--color-border-subtle)] text-center text-xs text-[var(--color-text-muted)]">
                No payables match the current view.
              </div>
            ) : (
              <div className="space-y-3">
                {groupedPayables.map((entry) => (
                  <KhatabookEntryCard
                    key={entry.id}
                    entry={entry}
                    onSettle={setSelectedEntryForSettle}
                    onEdit={setSelectedEntryForEdit}
                    onViewHistory={setSelectedEntryForHistory}
                    onArchive={handleArchive}
                    onRestore={handleRestore}
                    onDelete={setEntryToDelete}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Modals */}
      <AddKhatabookEntryModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        initialPersonName={addModalInitialPerson}
        initialType={addModalInitialType}
        onSuccess={showToast}
      />

      <EditKhatabookEntryModal
        isOpen={!!selectedEntryForEdit}
        entry={selectedEntryForEdit}
        onClose={() => setSelectedEntryForEdit(null)}
        onSuccess={showToast}
      />

      <KhatabookSettlementModal
        isOpen={!!selectedEntryForSettle}
        entry={selectedEntryForSettle}
        onClose={() => setSelectedEntryForSettle(null)}
        onSuccess={showToast}
      />

      <KhatabookHistoryModal
        isOpen={!!selectedEntryForHistory}
        entry={selectedEntryForHistory}
        onClose={() => setSelectedEntryForHistory(null)}
      />

      <KhatabookPersonDetailModal
        isOpen={!!selectedPersonForDetail}
        person={selectedPersonForDetail}
        onClose={() => setSelectedPersonForDetail(null)}
        onSettleEntry={setSelectedEntryForSettle}
        onEditEntry={setSelectedEntryForEdit}
        onViewHistory={setSelectedEntryForHistory}
        onAddEntryForPerson={(name) => handleOpenAddEntry(name, 'receivable')}
        onDeleteEntry={setEntryToDelete}
      />

      {/* Semantic V3 Delete Confirmation Modal */}
      {entryToDelete && (
        <Modal
          isOpen={!!entryToDelete}
          onClose={() => !isDeleting && setEntryToDelete(null)}
          id="khatabook-delete-confirm-modal"
          title="Delete Relationship Entry"
          subtitle={`Confirm removal for ${entryToDelete.personName}`}
          size="sm"
        >
          <div className="space-y-4 text-xs" data-ui-v2="true">
            <div
              className="p-4 rounded-xl border flex items-start gap-3"
              style={{
                backgroundColor: 'var(--color-negative-soft)',
                borderColor: 'var(--color-negative-border)',
              }}
            >
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--color-negative)' }} />
              <div className="space-y-1.5">
                <p className="text-[var(--color-text-primary)] font-medium leading-relaxed">
                  Removing this{' '}
                  <strong className="af-tabular-num">{formatRupee(getKhatabookOriginalAmount(entryToDelete))}</strong>{' '}
                  record with <strong>{entryToDelete.personName}</strong> removes it from open balances and net worth calculations.
                </p>
                {(entryToDeletePaid > 0 || entryToDeleteIsSplit) && (
                  <p className="text-[11px] text-[var(--color-text-secondary)] leading-relaxed">
                    {entryToDeletePaid > 0 &&
                      `This record already has ${formatRupee(entryToDeletePaid)} settled. `}
                    {entryToDeleteIsSplit &&
                      'It is linked to a Smart Split expense — the Cashflow expense and bank balance remain untouched. '}
                    Consider archiving instead to preserve complete history.
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-1">
              <button
                type="button"
                id="khatabook-cancel-delete-btn"
                onClick={() => setEntryToDelete(null)}
                disabled={isDeleting}
                className="af-btn-secondary min-h-[42px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = entryToDelete;
                  setEntryToDelete(null);
                  void handleArchive(target);
                }}
                disabled={isDeleting}
                className="min-h-[42px] px-3.5 rounded-xl border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] text-xs font-semibold cursor-pointer whitespace-nowrap"
                style={{ color: 'var(--color-warning)' }}
              >
                Archive Instead
              </button>
              <button
                type="button"
                id="khatabook-confirm-delete-btn"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="min-h-[42px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--color-negative)',
                  color: 'var(--color-text-inverse)',
                }}
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>{isDeleting ? 'Deleting...' : 'Delete'}</span>
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <FinancialCard variant="default" padding="p-8 sm:p-10" className="text-center space-y-4">
      <div className="w-12 h-12 rounded-2xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-strong)] text-[var(--color-accent-primary)] flex items-center justify-center mx-auto">
        <Icon className="w-6 h-6" />
      </div>
      <div className="space-y-1.5 max-w-md mx-auto">
        <h4 className="font-heading text-base font-semibold text-[var(--color-text-primary)]">
          {title}
        </h4>
        <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">{description}</p>
      </div>
      <button
        type="button"
        id="khatabook-empty-add-btn"
        onClick={onAction}
        className="af-btn-primary min-h-[44px] px-5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
      >
        <Plus className="w-4 h-4" />
        <span>{actionLabel}</span>
      </button>
    </FinancialCard>
  );
}
