import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  FileText,
  History,
  MessageCircle,
  Plus,
  Trash2,
  UserPlus,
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
import { KhataContactModal } from './KhataContactModal';
import { KhataReminderModal } from './KhataReminderModal';
import { KhataStatementModal } from './KhataStatementModal';
import {
  buildPersonWiseLedgers,
  getKhataContacts,
  getKhataReminderLogs,
  maskPhoneNumber,
  type PersonLedgerSummary,
} from '../../services/personalKhataService';
import type { KhatabookContact, KhatabookReminderLog } from '../../types';
import { getGlobalDisplayPreferences, PRIVACY_MASK } from '../../utils/formatters';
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

  // KH 02 Personal Khata state (backed by UserSettings — zero schema migration)
  const [khataContacts, setKhataContacts] = useState<KhatabookContact[]>([]);
  const [reminderLogs, setReminderLogs] = useState<KhatabookReminderLog[]>([]);
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<KhatabookContact | null>(null);
  const [reminderTarget, setReminderTarget] = useState<{
    contact: KhatabookContact;
    direction: 'RECEIVABLE' | 'PAYABLE' | 'SETTLEMENT' | 'STATEMENT';
    amount: number;
    description?: string;
    entries?: KhatabookEntry[];
  } | null>(null);
  const [statementTarget, setStatementTarget] = useState<PersonLedgerSummary | null>(null);

  const privacyMode = Boolean(getGlobalDisplayPreferences().privacyMode);

  const refreshKhataMeta = React.useCallback(async () => {
    const [c, l] = await Promise.all([
      getKhataContacts().catch(() => []),
      getKhataReminderLogs().catch(() => []),
    ]);
    setKhataContacts(c);
    setReminderLogs(l);
  }, []);

  React.useEffect(() => {
    void refreshKhataMeta();
  }, [refreshKhataMeta, khatabookEntries.length]);

  const personLedgers = useMemo(
    () => buildPersonWiseLedgers(khatabookEntries, khataContacts, reminderLogs),
    [khatabookEntries, khataContacts, reminderLogs]
  );

  const activeLedgerPeople = useMemo(
    () => personLedgers.filter((p) => p.contact.status !== 'archived'),
    [personLedgers]
  );

  const khataTotals = useMemo(() => {
    let recv = 0;
    let pay = 0;
    let overdue = 0;
    for (const p of activeLedgerPeople) {
      recv += p.totalReceivable;
      pay += p.totalPayable;
      overdue += p.overdueCount;
    }
    return { recv, pay, net: recv - pay, people: activeLedgerPeople.length, overdue };
  }, [activeLedgerPeople]);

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

      {/* KH 02 Personal Khata Person-Wise Quick Bar (Gross Obligations + Reminders + Statements) */}
      <section
        id="kh02-personal-khata-panel"
        aria-label="Personal Khata People & Reminders"
        className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-elevated)] p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--color-accent-primary)]" />
              <h3 className="font-heading text-sm sm:text-base font-semibold text-[var(--color-text-primary)]">
                Personal Khata · Person-Wise Ledger
              </h3>
            </div>
            <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5 tabular-nums">
              {khataTotals.people} people · Receive{' '}
              <strong className="text-[var(--color-positive)]">
                {privacyMode ? `₹${PRIVACY_MASK}` : formatRupee(khataTotals.recv, { maskIfPrivate: false })}
              </strong>{' '}
              · Pay{' '}
              <strong className="text-[var(--color-negative)]">
                {privacyMode ? `₹${PRIVACY_MASK}` : formatRupee(khataTotals.pay, { maskIfPrivate: false })}
              </strong>
              {khataTotals.overdue > 0 ? ` · ${khataTotals.overdue} overdue` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              id="kh02-add-person-btn"
              onClick={() => {
                setEditingContact(null);
                setIsContactModalOpen(true);
              }}
              className="h-9 px-3 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-bg-subtle)] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--color-accent-primary)] cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              <span>Add Person</span>
            </button>
          </div>
        </div>

        {activeLedgerPeople.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {activeLedgerPeople
              .filter((p) => {
                if (!searchQuery.trim()) return true;
                const q = searchQuery.toLowerCase();
                return (
                  p.contact.name.toLowerCase().includes(q) ||
                  (p.contact.phone || '').includes(q) ||
                  (p.contact.nickname || '').toLowerCase().includes(q)
                );
              })
              .slice(0, 12)
              .map((person) => {
                const pendingItems = person.entries.filter(
                  (e) => !e.isSettled && String(e.status).toUpperCase() !== 'ARCHIVED' && String(e.status).toUpperCase() !== 'PAID'
                );
                return (
                  <div
                    key={person.contactId}
                    className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)]/60 p-3.5 flex flex-col gap-3"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                          style={{ backgroundColor: person.contact.avatarColor || '#8a5d2e' }}
                        >
                          {person.contact.initials || person.contact.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate text-[var(--color-text-primary)]">
                            {person.contact.name}
                          </div>
                          <div className="text-[11px] text-[var(--color-text-muted)] truncate tabular-nums">
                            {person.contact.phone
                              ? maskPhoneNumber(person.contact.phone, privacyMode)
                              : 'No mobile saved'}
                          </div>
                        </div>
                      </div>
                      {person.overdueCount > 0 && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--color-negative-soft)] text-[var(--color-negative)] shrink-0">
                          {person.overdueCount} Overdue
                        </span>
                      )}
                    </div>

                    {/* Gross obligations kept explicitly separate */}
                    <div className="grid grid-cols-3 gap-1.5 text-[11px] tabular-nums">
                      <div>
                        <div className="text-[10px] text-[var(--color-text-dim)]">Receive</div>
                        <div className="font-semibold text-[var(--color-positive)]">
                          {privacyMode ? `₹${PRIVACY_MASK}` : formatRupee(person.totalReceivable, { maskIfPrivate: false })}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[var(--color-text-dim)]">Pay</div>
                        <div className="font-semibold text-[var(--color-negative)]">
                          {privacyMode ? `₹${PRIVACY_MASK}` : formatRupee(person.totalPayable, { maskIfPrivate: false })}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[var(--color-text-dim)]">Net</div>
                        <div className="font-semibold text-[var(--color-text-primary)]">
                          {privacyMode ? `₹${PRIVACY_MASK}` : formatRupee(person.netPosition, { maskIfPrivate: false })}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--color-border-subtle)]">
                      <button
                        type="button"
                        onClick={() => {
                          const dir: 'RECEIVABLE' | 'PAYABLE' =
                            person.totalReceivable >= person.totalPayable ? 'RECEIVABLE' : 'PAYABLE';
                          const directionalItems = pendingItems.filter(
                            (e) => (e.entryType || e.type || '').toString().toUpperCase() === dir
                          );
                          setReminderTarget({
                            contact: person.contact,
                            direction: dir,
                            amount: dir === 'RECEIVABLE' ? person.totalReceivable : person.totalPayable,
                            description:
                              directionalItems[0]?.notes ||
                              directionalItems[0]?.reason ||
                              (dir === 'RECEIVABLE' ? 'Pending receivable balance' : 'Pending payable balance'),
                            entries: directionalItems,
                          });
                        }}
                        className="h-8 px-2.5 rounded-lg bg-[#16a34a]/15 text-[#16a34a] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[#16a34a]/25"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> Remind
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatementTarget(person)}
                        className="h-8 px-2.5 rounded-lg border border-[var(--color-border-subtle)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--color-bg-elevated)]"
                      >
                        <FileText className="w-3.5 h-3.5" /> Statement
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenAddEntry(person.contact.name, 'receivable')}
                        className="h-8 px-2.5 rounded-lg border border-[var(--color-border-subtle)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--color-bg-elevated)]"
                      >
                        <Plus className="w-3 h-3" /> Due
                      </button>
                      {!person.isVirtualContact && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingContact(person.contact);
                            setIsContactModalOpen(true);
                          }}
                          className="h-8 px-2 rounded-lg text-[11px] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer ml-auto"
                        >
                          Edit
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </section>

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
            activeFilter === 'all' && !searchQuery.trim() && activeLedgerPeople.length > 0 ? (
              <div
                id="kh02-contacts-only-hint"
                className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)]/50 px-4 py-3 text-xs text-[var(--color-text-muted)] text-center"
              >
                Your contacts are listed above. Tap <strong className="text-[var(--color-text-primary)]">+ Due</strong> on any person to record an obligation.
              </div>
            ) : (
              <EmptyState
                icon={Users}
                title={
                  activeFilter === 'paid'
                    ? 'No Settled Obligations Yet'
                    : activeFilter === 'overdue'
                    ? 'No Overdue Obligations'
                    : activeFilter === 'smart_split'
                    ? 'No Smart Split Dossiers'
                    : searchQuery
                    ? 'No Matching People'
                    : 'No Person Dossiers Yet'
                }
                description={
                  searchQuery
                    ? `No person matches "${searchQuery}". Try clearing your search.`
                    : activeFilter !== 'all'
                    ? `No people currently have entries matching the "${activeFilter}" filter.`
                    : 'Record a lending, borrowing, or Smart Split bill to create person-wise dossiers.'
                }
                actionLabel={activeFilter !== 'all' || searchQuery ? 'Reset Filters' : 'Add First Record'}
                onAction={activeFilter !== 'all' || searchQuery ? handleResetFilters : () => handleOpenAddEntry('', 'receivable')}
              />
            )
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

      {/* KH 02 Modals */}
      <KhataContactModal
        isOpen={isContactModalOpen}
        onClose={() => setIsContactModalOpen(false)}
        existingContacts={khataContacts}
        editingContact={editingContact}
        hasFinancialHistory={Boolean(
          editingContact && khatabookEntries.some((e) => e.contactId === editingContact.id)
        )}
        onSaved={(c) => {
          void refreshKhataMeta();
          showToast(`Saved ${c.name} in Personal Khata.`);
        }}
        onDeleted={() => {
          void refreshKhataMeta();
          showToast('Unused contact deleted.');
        }}
        onStatusChanged={() => {
          void refreshKhataMeta();
          showToast('Contact status updated.');
        }}
      />

      {reminderTarget && (
        <KhataReminderModal
          isOpen={Boolean(reminderTarget)}
          onClose={() => setReminderTarget(null)}
          contact={reminderTarget.contact}
          direction={reminderTarget.direction}
          amount={reminderTarget.amount}
          description={reminderTarget.description}
          multipleItems={reminderTarget.entries}
          onLogged={() => void refreshKhataMeta()}
          onToast={showToast}
        />
      )}

      {statementTarget && (
        <KhataStatementModal
          isOpen={Boolean(statementTarget)}
          onClose={() => setStatementTarget(null)}
          contact={statementTarget.contact}
          entries={statementTarget.entries}
          onOpenWhatsApp={(amt, desc) => {
            const c = statementTarget.contact;
            setStatementTarget(null);
            setReminderTarget({
              contact: c,
              direction: 'STATEMENT',
              amount: amt,
              description: desc,
              entries: statementTarget.entries.filter((e) => !e.isSettled),
            });
          }}
        />
      )}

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
