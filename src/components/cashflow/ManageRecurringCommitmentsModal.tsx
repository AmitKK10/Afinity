import React, { useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  Plus,
  Trash2,
  Edit2,
  AlertCircle,
  TrendingDown,
  TrendingUp,
  ArrowLeftRight,
  PauseCircle,
  PlayCircle,
  Info,
  Bell,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import {
  StudioAmountHero,
  StudioDiscardBanner,
  useStudioUnsavedGuard,
} from './studio';
import { useFinancialData } from '../../context/FinancialDataContext';
import {
  RecurringCommitment,
  RecurringCommitmentType,
  RecurringFrequency,
  TransactionCategory,
  TransactionSubcategory,
} from '../../types';
import { formatRupee } from '../../utils/formatters';
import {
  computeNextCommitmentOccurrence,
  getEventVisualMeta,
  getNormalizedEquivalents,
} from '../../utils/financialHorizon';
import { cn } from '../../utils/cn';

interface ManageRecurringCommitmentsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

interface FormSnapshot {
  name: string;
  type: RecurringCommitmentType;
  amount: string;
  frequency: RecurringFrequency;
  dayOfMonth: number;
  startDate: string;
  categoryId: string;
  subcategoryId: string;
  sourceKey: string;
  destinationKey: string;
  notes: string;
  status: 'ACTIVE' | 'PAUSED';
}

const SUPPORTED_FREQUENCIES: Array<{ value: RecurringFrequency; label: string }> = [
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'WEEKLY', label: 'Weekly' },
  { value: 'BIWEEKLY', label: 'Biweekly (Every 14 days)' },
  { value: 'QUARTERLY', label: 'Quarterly (Every 3 months)' },
  { value: 'YEARLY', label: 'Yearly (Annual)' },
  { value: 'DAILY', label: 'Daily' },
];

export const ManageRecurringCommitmentsModal: React.FC<ManageRecurringCommitmentsModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const {
    recurringCommitments,
    saveRecurringCommitment,
    deleteRecurringCommitment,
    expenseCategories,
    incomeCategories,
    bankAccounts,
    cashHoldings,
    wallets,
  } = useFinancialData();

  const [viewMode, setViewMode] = useState<'list' | 'form'>('list');
  const [editingCommitment, setEditingCommitment] = useState<RecurringCommitment | null>(null);

  // Form Fields
  const [name, setName] = useState('');
  const [type, setType] = useState<RecurringCommitmentType>('EXPENSE');
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState<RecurringFrequency>('MONTHLY');
  const [dayOfMonth, setDayOfMonth] = useState<number>(1);
  const [startDate, setStartDate] = useState<string>('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [sourceKey, setSourceKey] = useState('');
  const [destinationKey, setDestinationKey] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<'ACTIVE' | 'PAUSED'>('ACTIVE');

  // Clean state-based snapshot for accurate dirty detection (never mutating refs during render)
  const [initialSnapshot, setInitialSnapshot] = useState<FormSnapshot | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<RecurringCommitment | null>(null);

  const currentSnapshot = useMemo<FormSnapshot>(
    () => ({
      name,
      type,
      amount,
      frequency,
      dayOfMonth,
      startDate,
      categoryId,
      subcategoryId,
      sourceKey,
      destinationKey,
      notes,
      status,
    }),
    [
      name,
      type,
      amount,
      frequency,
      dayOfMonth,
      startDate,
      categoryId,
      subcategoryId,
      sourceKey,
      destinationKey,
      notes,
      status,
    ]
  );

  const isDirty = useMemo(() => {
    if (viewMode !== 'form' || !initialSnapshot) return false;
    return JSON.stringify(currentSnapshot) !== JSON.stringify(initialSnapshot);
  }, [viewMode, initialSnapshot, currentSnapshot]);

  const handleCloseModal = () => {
    setViewMode('list');
    setEditingCommitment(null);
    setInitialSnapshot(null);
    setDeleteConfirmItem(null);
    setErrorMessage(null);
    onClose();
  };

  const {
    showDiscardConfirm,
    requestClose,
    confirmDiscard,
    cancelDiscard,
  } = useStudioUnsavedGuard({
    formId: 'recurring-commitment-studio',
    isOpen,
    isDirty,
    isBusy: isSubmitting,
    onConfirmClose: handleCloseModal,
  });

  // Accounts lookup (case-insensitive active check)
  const isActive = (s?: string) => !s || s.toLowerCase() === 'active';
  const accountOptions = useMemo(() => {
    const list: Array<{ key: string; type: 'bank' | 'cash' | 'wallet'; id: string; name: string }> = [];
    (bankAccounts || [])
      .filter((b) => isActive(b.status))
      .forEach((b) => list.push({ key: `bank:${b.id}`, type: 'bank', id: b.id, name: b.displayName || b.name }));
    (cashHoldings || [])
      .filter((c) => isActive(c.status))
      .forEach((c) => list.push({ key: `cash:${c.id}`, type: 'cash', id: c.id, name: c.displayName || c.name }));
    (wallets || [])
      .filter((w) => isActive(w.status))
      .forEach((w) => list.push({ key: `wallet:${w.id}`, type: 'wallet', id: w.id, name: w.displayName || w.name }));
    return list;
  }, [bankAccounts, cashHoldings, wallets]);

  const availableCategories = useMemo<TransactionCategory[]>(() => {
    const cats = type === 'INCOME' ? incomeCategories : expenseCategories;
    return (cats || []).filter((c) => isActive(c.status));
  }, [type, incomeCategories, expenseCategories]);

  const selectedCategory = useMemo(
    () => availableCategories.find((c) => c.id === categoryId) || null,
    [availableCategories, categoryId]
  );

  const availableSubcategories = useMemo<TransactionSubcategory[]>(() => {
    if (!selectedCategory) return [];
    return (selectedCategory.subcategories || []).filter((s) => isActive(s.status));
  }, [selectedCategory]);

  // Live Next Occurrence Preview & Month-End Policy
  const schedulePreview = useMemo(
    () =>
      computeNextCommitmentOccurrence({
        frequency,
        dayOfMonth,
        startDate: startDate || undefined,
      }),
    [frequency, dayOfMonth, startDate]
  );

  const normalizedPreview = useMemo(() => {
    const parsed = parseFloat(amount);
    return getNormalizedEquivalents(Number.isFinite(parsed) && parsed > 0 ? parsed : 0, frequency);
  }, [amount, frequency]);

  // Edit comparison summary (existing vs proposed)
  const editChanges = useMemo(() => {
    if (!editingCommitment) return [];
    const changes: Array<{ field: string; before: string; after: string }> = [];
    const parsedAmt = parseFloat(amount);
    if (Number.isFinite(parsedAmt) && parsedAmt !== editingCommitment.amount) {
      changes.push({
        field: 'Amount',
        before: formatRupee(editingCommitment.amount, { exact: true }),
        after: formatRupee(parsedAmt, { exact: true }),
      });
    }
    if (frequency !== (editingCommitment.frequency || 'MONTHLY')) {
      changes.push({
        field: 'Frequency',
        before: editingCommitment.frequency || 'MONTHLY',
        after: frequency,
      });
    }
    if (dayOfMonth !== (editingCommitment.dayOfMonth || 1)) {
      changes.push({
        field: 'Schedule Day',
        before: `Day ${editingCommitment.dayOfMonth || 1}`,
        after: `Day ${dayOfMonth}`,
      });
    }
    const oldSrc = editingCommitment.sourceType && editingCommitment.sourceId
      ? `${editingCommitment.sourceType}:${editingCommitment.sourceId}`
      : '';
    if (type !== 'INCOME' && sourceKey !== oldSrc) {
      const oldName = editingCommitment.sourceName || 'Unassigned';
      const newName = accountOptions.find((a) => a.key === sourceKey)?.name || 'Unassigned';
      changes.push({ field: 'Funding Account', before: oldName, after: newName });
    }
    const oldDst = editingCommitment.destinationType && editingCommitment.destinationId
      ? `${editingCommitment.destinationType}:${editingCommitment.destinationId}`
      : '';
    if ((type === 'INCOME' || type === 'TRANSFER') && destinationKey !== oldDst) {
      const oldName = editingCommitment.destinationName || 'Unassigned';
      const newName = accountOptions.find((a) => a.key === destinationKey)?.name || 'Unassigned';
      changes.push({ field: 'Receiving Account', before: oldName, after: newName });
    }
    if (status !== (editingCommitment.status === 'PAUSED' ? 'PAUSED' : 'ACTIVE')) {
      changes.push({
        field: 'Status',
        before: editingCommitment.status,
        after: status,
      });
    }
    return changes;
  }, [editingCommitment, amount, frequency, dayOfMonth, type, sourceKey, destinationKey, status, accountOptions]);

  const openCreateForm = () => {
    const firstCat = (expenseCategories || []).find((c) => isActive(c.status));
    const firstSub = (firstCat?.subcategories || []).find((s) => isActive(s.status));
    const firstSrc = accountOptions[0]?.key || '';
    const firstDst = accountOptions.length > 1 ? accountOptions[1].key : firstSrc;

    const snap: FormSnapshot = {
      name: '',
      type: 'EXPENSE',
      amount: '',
      frequency: 'MONTHLY',
      dayOfMonth: 1,
      startDate: '',
      categoryId: firstCat?.id || '',
      subcategoryId: firstSub?.id || '',
      sourceKey: firstSrc,
      destinationKey: firstDst,
      notes: '',
      status: 'ACTIVE',
    };

    setEditingCommitment(null);
    setName(snap.name);
    setType(snap.type);
    setAmount(snap.amount);
    setFrequency(snap.frequency);
    setDayOfMonth(snap.dayOfMonth);
    setStartDate(snap.startDate);
    setCategoryId(snap.categoryId);
    setSubcategoryId(snap.subcategoryId);
    setSourceKey(snap.sourceKey);
    setDestinationKey(snap.destinationKey);
    setNotes(snap.notes);
    setStatus(snap.status);
    setInitialSnapshot(snap);
    setErrorMessage(null);
    setViewMode('form');
  };

  const openEditForm = (item: RecurringCommitment) => {
    const snap: FormSnapshot = {
      name: item.name,
      type: item.type,
      amount: String(item.amount),
      frequency: item.frequency || 'MONTHLY',
      dayOfMonth: item.dayOfMonth || 1,
      startDate: item.startDate ? item.startDate.slice(0, 10) : '',
      categoryId: item.categoryId || '',
      subcategoryId: item.subcategoryId || '',
      sourceKey: item.sourceType && item.sourceId ? `${item.sourceType}:${item.sourceId}` : '',
      destinationKey: item.destinationType && item.destinationId ? `${item.destinationType}:${item.destinationId}` : '',
      notes: item.notes || '',
      status: item.status === 'PAUSED' ? 'PAUSED' : 'ACTIVE',
    };

    setEditingCommitment(item);
    setName(snap.name);
    setType(snap.type);
    setAmount(snap.amount);
    setFrequency(snap.frequency);
    setDayOfMonth(snap.dayOfMonth);
    setStartDate(snap.startDate);
    setCategoryId(snap.categoryId);
    setSubcategoryId(snap.subcategoryId);
    setSourceKey(snap.sourceKey);
    setDestinationKey(snap.destinationKey);
    setNotes(snap.notes);
    setStatus(snap.status);
    setInitialSnapshot(snap);
    setErrorMessage(null);
    setViewMode('form');
  };

  const handleTypeChange = (newType: RecurringCommitmentType) => {
    setType(newType);
    const cats = newType === 'INCOME' ? incomeCategories : expenseCategories;
    const activeCats = (cats || []).filter((c) => isActive(c.status));
    if (activeCats.length > 0) {
      setCategoryId(activeCats[0].id);
      const subs = (activeCats[0].subcategories || []).filter((s) => isActive(s.status));
      setSubcategoryId(subs[0]?.id || '');
    } else {
      setCategoryId('');
      setSubcategoryId('');
    }
  };

  const handleCategoryChange = (catId: string) => {
    setCategoryId(catId);
    const cat = availableCategories.find((c) => c.id === catId);
    const subs = (cat?.subcategories || []).filter((s) => isActive(s.status));
    setSubcategoryId(subs[0]?.id || '');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || isSubmitting) return;
    setErrorMessage(null);

    if (!name.trim()) {
      setErrorMessage('Please enter a name for this recurring commitment.');
      return;
    }
    const numAmount = parseFloat(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setErrorMessage('Please enter an amount greater than ₹0.');
      return;
    }

    const sourceObj = sourceKey ? accountOptions.find((a) => a.key === sourceKey) : null;
    const destObj = destinationKey ? accountOptions.find((a) => a.key === destinationKey) : null;

    if (type === 'TRANSFER' && (!sourceObj || !destObj)) {
      setErrorMessage('Please select both source and destination accounts for the transfer.');
      return;
    }
    if (type === 'TRANSFER' && sourceKey === destinationKey) {
      setErrorMessage('Transfer source and destination accounts cannot be identical.');
      return;
    }

    const selSub = availableSubcategories.find((s) => s.id === subcategoryId);

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      const commitmentData: RecurringCommitment = {
        id: editingCommitment
          ? editingCommitment.id
          : `rc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        name: name.trim(),
        type,
        amount: numAmount,
        frequency,
        dayOfMonth: Math.min(31, Math.max(1, Number(dayOfMonth) || 1)),
        startDate: startDate || editingCommitment?.startDate || undefined,
        categoryId: type !== 'TRANSFER' ? categoryId || undefined : undefined,
        categoryName: type !== 'TRANSFER' ? selectedCategory?.name : undefined,
        subcategoryId: type !== 'TRANSFER' ? subcategoryId || undefined : undefined,
        subcategoryName: type !== 'TRANSFER' ? selSub?.name : undefined,
        sourceType: type !== 'INCOME' && sourceObj ? sourceObj.type : undefined,
        sourceId: type !== 'INCOME' && sourceObj ? sourceObj.id : undefined,
        sourceName: type !== 'INCOME' && sourceObj ? sourceObj.name : undefined,
        destinationType: (type === 'INCOME' || type === 'TRANSFER') && destObj ? destObj.type : undefined,
        destinationId: (type === 'INCOME' || type === 'TRANSFER') && destObj ? destObj.id : undefined,
        destinationName: (type === 'INCOME' || type === 'TRANSFER') && destObj ? destObj.name : undefined,
        notes: notes.trim() || undefined,
        status,
        createdAt: editingCommitment?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await saveRecurringCommitment(commitmentData);
      onSuccess?.(
        editingCommitment
          ? `Updated commitment "${commitmentData.name}"`
          : `Created recurring commitment "${commitmentData.name}"`
      );
      setInitialSnapshot(null);
      setViewMode('list');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to save recurring commitment.');
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (item: RecurringCommitment) => {
    setErrorMessage(null);
    try {
      const newStatus = item.status === 'PAUSED' ? 'ACTIVE' : 'PAUSED';
      await saveRecurringCommitment({ ...item, status: newStatus });
      onSuccess?.(
        `Commitment "${item.name}" is now ${newStatus === 'ACTIVE' ? 'Active (no missed past entries will be replayed)' : 'Paused'}`
      );
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to update commitment status.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirmItem) return;
    setErrorMessage(null);
    try {
      await deleteRecurringCommitment(deleteConfirmItem.id);
      const removedName = deleteConfirmItem.name;
      setDeleteConfirmItem(null);
      onSuccess?.(`Deleted rule "${removedName}". Recorded history was preserved.`);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to delete commitment rule.');
    }
  };

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={requestClose}
      title={
        viewMode === 'form'
          ? editingCommitment
            ? 'Edit Recurring Commitment'
            : 'New Recurring Commitment'
          : 'Recurring Commitment Studio'
      }
      description={
        viewMode === 'form'
          ? 'Schedules predict upcoming events with zero balance impact until recorded.'
          : 'Create, pause, resume, or remove recurring income, bills, and transfers. Existing transactions are never altered.'
      }
      size="lg"
    >
      <div className="space-y-5" data-ui-v2="true">
        <StudioDiscardBanner
          visible={showDiscardConfirm}
          onKeepEditing={cancelDiscard}
          onDiscard={confirmDiscard}
        />

        {errorMessage && (
          <div
            role="alert"
            className="p-3 rounded-xl border text-xs flex items-center gap-2"
            style={{
              backgroundColor: 'var(--color-negative-soft)',
              borderColor: 'var(--color-negative-border)',
              color: 'var(--color-negative)',
            }}
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        {viewMode === 'list' ? (
          <>
            {/* Top Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'var(--color-accent-primary-soft)',
                    borderColor: 'var(--color-border-default)',
                    color: 'var(--color-accent-primary)',
                  }}
                >
                  <CalendarClock className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h4 className="font-semibold text-sm text-[var(--color-text-primary)]">
                    Configured Rules ({recurringCommitments.length})
                  </h4>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {recurringCommitments.filter((r) => r.status === 'ACTIVE').length} active ·{' '}
                    {recurringCommitments.filter((r) => r.status === 'PAUSED').length} paused
                  </p>
                </div>
              </div>
              <button
                type="button"
                id="add-recurring-commitment-btn"
                onClick={openCreateForm}
                className="af-btn-primary min-h-[38px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Rule</span>
              </button>
            </div>

            {/* Delete Confirmation Banner (replaces native browser confirmation dialogs) */}
            {deleteConfirmItem && (
              <div
                id="recurring-delete-confirm-banner"
                role="alertdialog"
                aria-label="Confirm delete recurring commitment"
                className="p-4 rounded-2xl border space-y-3"
                style={{
                  backgroundColor: 'var(--color-negative-soft)',
                  borderColor: 'var(--color-negative-border)',
                }}
              >
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-[var(--color-text-primary)]">
                    Delete &ldquo;{deleteConfirmItem.name}&rdquo;?
                  </div>
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    This stops future forecasts for this rule. Previously recorded transactions in Cashflow remain permanently intact.
                  </p>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDeleteConfirmItem(null)}
                    className="af-btn-secondary min-h-[36px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    id="confirm-delete-recurring-btn"
                    onClick={handleConfirmDelete}
                    className="min-h-[36px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--color-negative)',
                      color: 'var(--color-text-inverse)',
                    }}
                  >
                    Delete Rule
                  </button>
                </div>
              </div>
            )}

            {/* List */}
            {recurringCommitments.length === 0 ? (
              <div className="py-12 px-4 text-center rounded-2xl border border-dashed border-[var(--color-border-subtle)] space-y-3">
                <CalendarClock className="w-8 h-8 text-[var(--color-text-dim)] mx-auto" aria-hidden="true" />
                <div>
                  <h4 className="font-heading text-base font-semibold text-[var(--color-text-primary)]">
                    No recurring commitments yet
                  </h4>
                  <p className="text-xs text-[var(--color-text-muted)] max-w-sm mx-auto mt-1">
                    Add salary, rent, subscriptions, or regular transfers to plan upcoming dates accurately.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openCreateForm}
                  className="af-btn-primary min-h-[38px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Create First Rule</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[var(--color-divider)] border-y border-[var(--color-divider)] max-h-[400px] overflow-y-auto">
                {recurringCommitments.map((item) => {
                  const meta = getEventVisualMeta(item.type);
                  const isPaused = item.status === 'PAUSED';
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        'py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3',
                        isPaused && 'opacity-70'
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm text-[var(--color-text-primary)] truncate">
                            {item.name}
                          </span>
                          <span className="text-[11px] font-medium" style={{ color: meta.colorVar }}>
                            {meta.shortLabel}
                          </span>
                          {isPaused && (
                            <span className="text-[11px] font-semibold text-[var(--color-warning)]">
                              · Paused
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[var(--color-text-muted)] mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <span>{item.frequency || 'MONTHLY'}</span>
                          <span aria-hidden="true">·</span>
                          <span>Day {item.dayOfMonth || 1}</span>
                          {item.sourceName && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>From {item.sourceName}</span>
                            </>
                          )}
                          {item.destinationName && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>To {item.destinationName}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <div className="font-heading text-sm font-semibold af-tabular-num" style={{ color: item.type === 'INCOME' ? 'var(--color-positive)' : 'var(--color-text-primary)' }}>
                          {meta.signPrefix}
                          {formatRupee(item.amount)}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(item)}
                            title={isPaused ? 'Resume rule (no past replay)' : 'Pause rule'}
                            aria-label={isPaused ? `Resume ${item.name}` : `Pause ${item.name}`}
                            className="af-btn-secondary w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer"
                          >
                            {isPaused ? (
                              <PlayCircle className="w-4 h-4 text-[var(--color-positive)]" />
                            ) : (
                              <PauseCircle className="w-4 h-4 text-[var(--color-warning)]" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditForm(item)}
                            title="Edit rule"
                            aria-label={`Edit ${item.name}`}
                            className="af-btn-secondary w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmItem(item)}
                            title="Delete rule"
                            aria-label={`Delete ${item.name}`}
                            className="af-btn-secondary w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer text-[var(--color-negative)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Honest Reminder Note */}
            <div className="flex items-start gap-2 text-[11px] text-[var(--color-text-muted)]">
              <Bell className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--color-text-dim)]" aria-hidden="true" />
              <span>
                Rules update your local Financial Horizon calendar immediately. Background push reminders while the app is closed depend on browser/device support and are not guaranteed.
              </span>
            </div>
          </>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            {/* Commitment Type Segmented Control */}
            <div className="grid grid-cols-3 gap-2">
              {(['EXPENSE', 'INCOME', 'TRANSFER'] as RecurringCommitmentType[]).map((t) => {
                const selected = type === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleTypeChange(t)}
                    className={cn(
                      'min-h-[42px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors',
                      selected
                        ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)]'
                        : 'border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                    )}
                  >
                    {t === 'INCOME' ? (
                      <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : t === 'TRANSFER' ? (
                      <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{t === 'EXPENSE' ? 'Expense' : t === 'INCOME' ? 'Income' : 'Transfer'}</span>
                  </button>
                );
              })}
            </div>

            {/* Reused UI 10 Transaction Studio Amount Hero */}
            <StudioAmountHero
              id="recurring-amount-input"
              label="Scheduled Amount"
              value={amount}
              onChange={setAmount}
              tone={type === 'INCOME' ? 'income' : type === 'EXPENSE' ? 'expense' : 'neutral'}
              presets={[1000, 5000, 10000]}
              presetMode="add"
            />

            {/* Name & Status */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="recurring-name-input" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                  Commitment Name
                </label>
                <input
                  id="recurring-name-input"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. House Rent, Salary, Broadband"
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                />
              </div>

              <div>
                <label htmlFor="recurring-status-select" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                  Rule Status
                </label>
                <select
                  id="recurring-status-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'PAUSED')}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                >
                  <option value="ACTIVE">Active (Forecast upcoming dates)</option>
                  <option value="PAUSED">Paused (No past replay on resume)</option>
                </select>
              </div>
            </div>

            {/* Frequency, Day & Anchor Start Date */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="recurring-frequency-select" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                  Frequency
                </label>
                <select
                  id="recurring-frequency-select"
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                >
                  {SUPPORTED_FREQUENCIES.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="recurring-day-input" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                  Day of Month (1–31)
                </label>
                <input
                  id="recurring-day-input"
                  type="number"
                  min={1}
                  max={31}
                  value={dayOfMonth}
                  onChange={(e) => setDayOfMonth(Number(e.target.value))}
                  disabled={frequency === 'DAILY'}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-sm af-tabular-num text-[var(--color-text-primary)] disabled:opacity-50 focus:outline-none focus:border-[var(--color-accent-primary)]"
                />
              </div>

              <div>
                <label htmlFor="recurring-start-input" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                  Start Anchor (Optional)
                </label>
                <input
                  id="recurring-start-input"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-sm af-tabular-num text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                />
              </div>
            </div>

            {/* Next Occurrence Preview & Month-End Handling Policy */}
            <div className="p-3.5 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-1.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[var(--color-text-primary)] flex items-center gap-1.5">
                  <CalendarClock className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" aria-hidden="true" />
                  <span>Next scheduled: {schedulePreview.formattedDate}</span>
                </span>
                {normalizedPreview.monthlyEquivalent > 0 && normalizedPreview.isNormalized && (
                  <span className="text-[var(--color-text-muted)] af-tabular-num">
                    ~{formatRupee(normalizedPreview.monthlyEquivalent)}/mo equiv. · {formatRupee(normalizedPreview.annualEquivalent)}/yr
                  </span>
                )}
              </div>
              {schedulePreview.policyNote && (
                <p className="text-[11px] text-[var(--color-text-muted)] flex items-start gap-1.5">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--color-text-dim)]" aria-hidden="true" />
                  <span>{schedulePreview.policyNote}</span>
                </p>
              )}
            </div>

            {/* Edit Diff Summary (never rewrites historical records) */}
            {editingCommitment && editChanges.length > 0 && (
              <div
                className="p-3.5 rounded-2xl border space-y-1.5 text-xs"
                style={{
                  backgroundColor: 'var(--color-accent-primary-soft)',
                  borderColor: 'var(--color-border-strong)',
                }}
              >
                <div className="font-semibold text-[var(--color-text-primary)]">
                  Proposed Changes (completed history is never rewritten)
                </div>
                <div className="space-y-1">
                  {editChanges.map((ch) => (
                    <div key={ch.field} className="flex items-center justify-between gap-2 text-[11px] af-tabular-num">
                      <span className="text-[var(--color-text-muted)]">{ch.field}</span>
                      <span className="text-[var(--color-text-primary)] font-medium">
                        {ch.before} → {ch.after}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Category / Subcategory */}
            {type !== 'TRANSFER' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="recurring-category-select" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                    Category
                  </label>
                  <select
                    id="recurring-category-select"
                    value={categoryId}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                  >
                    <option value="">Select category...</option>
                    {availableCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="recurring-subcategory-select" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                    Subcategory
                  </label>
                  <select
                    id="recurring-subcategory-select"
                    value={subcategoryId}
                    onChange={(e) => setSubcategoryId(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                  >
                    <option value="">None</option>
                    {availableSubcategories.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Source / Destination Accounts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {type !== 'INCOME' && (
                <div>
                  <label htmlFor="recurring-source-select" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                    {type === 'TRANSFER' ? 'Transfer From' : 'Funding Account'}
                  </label>
                  <select
                    id="recurring-source-select"
                    value={sourceKey}
                    onChange={(e) => setSourceKey(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                  >
                    <option value="">Unassigned account</option>
                    {accountOptions.map((a) => (
                      <option key={a.key} value={a.key}>
                        {a.name} ({a.type})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {(type === 'INCOME' || type === 'TRANSFER') && (
                <div>
                  <label htmlFor="recurring-dest-select" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                    {type === 'TRANSFER' ? 'Transfer To' : 'Receiving Account'}
                  </label>
                  <select
                    id="recurring-dest-select"
                    value={destinationKey}
                    onChange={(e) => setDestinationKey(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                  >
                    <option value="">Unassigned account</option>
                    {accountOptions.map((a) => (
                      <option key={a.key} value={a.key}>
                        {a.name} ({a.type})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Notes */}
            <div>
              <label htmlFor="recurring-notes-input" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                Notes (Optional)
              </label>
              <input
                id="recurring-notes-input"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Auto-debit via NACH mandate"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]"
              />
            </div>

            {/* Form Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--color-divider)]">
              <button
                type="button"
                onClick={() => {
                  setViewMode('list');
                  setInitialSnapshot(null);
                  setErrorMessage(null);
                }}
                className="af-btn-secondary min-h-[42px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Back to Rules
              </button>
              <button
                type="submit"
                id="save-recurring-rule-btn"
                disabled={isSubmitting}
                className="af-btn-primary min-h-[42px] px-5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? 'Saving...' : editingCommitment ? 'Save Changes' : 'Create Rule'}
              </button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};
