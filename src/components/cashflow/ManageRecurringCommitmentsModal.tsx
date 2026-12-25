import React, { useState, useMemo, useRef } from 'react';
import {
  Calendar,
  Clock,
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  AlertCircle,
  TrendingDown,
  TrendingUp,
  ArrowLeftRight,
  Sparkles,
  Building2,
  Wallet,
  Banknote,
  CalendarClock,
  Layers,
  Power,
  RotateCcw,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import {
  RecurringCommitment,
  RecurringCommitmentType,
  RecurringFrequency,
  TransactionCategory,
  TransactionSubcategory,
} from '../../types';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface ManageRecurringCommitmentsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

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

  // Mode: list view or editing/creating
  const [viewMode, setViewMode] = useState<'list' | 'form'>('list');
  const [editingCommitment, setEditingCommitment] = useState<RecurringCommitment | null>(null);

  // Form Fields
  const [name, setName] = useState('');
  const [type, setType] = useState<RecurringCommitmentType>('EXPENSE');
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState<RecurringFrequency>('MONTHLY');
  const [dayOfMonth, setDayOfMonth] = useState<number>(1);
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [sourceKey, setSourceKey] = useState(''); // type:id
  const [destinationKey, setDestinationKey] = useState(''); // type:id
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<'ACTIVE' | 'PAUSED'>('ACTIVE');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Accounts lookup
  const activeBanks = useMemo(
    () => (bankAccounts || []).filter((b) => b.status === 'active' || b.status === 'ACTIVE'),
    [bankAccounts]
  );
  const activeCashVaults = useMemo(
    () => (cashHoldings || []).filter((c) => c.status === 'active' || c.status === 'ACTIVE'),
    [cashHoldings]
  );
  const activeWallets = useMemo(
    () => (wallets || []).filter((w) => w.status === 'active' || w.status === 'ACTIVE'),
    [wallets]
  );

  const accountOptions = useMemo(() => {
    const list: Array<{ key: string; type: 'bank' | 'cash' | 'wallet'; id: string; name: string }> = [];
    activeBanks.forEach((b) => list.push({ key: `bank:${b.id}`, type: 'bank', id: b.id, name: b.name }));
    activeCashVaults.forEach((c) => list.push({ key: `cash:${c.id}`, type: 'cash', id: c.id, name: c.displayName || c.name }));
    activeWallets.forEach((w) => list.push({ key: `wallet:${w.id}`, type: 'wallet', id: w.id, name: w.displayName || w.name }));
    return list;
  }, [activeBanks, activeCashVaults, activeWallets]);

  // Categories lookup
  const availableCategories = useMemo<TransactionCategory[]>(() => {
    const cats = type === 'INCOME' ? incomeCategories : expenseCategories;
    return (cats || []).filter((c) => c.status === 'active' || c.status === 'ACTIVE');
  }, [type, incomeCategories, expenseCategories]);

  const selectedCategory = useMemo(() => {
    return availableCategories.find((c) => c.id === categoryId) || null;
  }, [availableCategories, categoryId]);

  const availableSubcategories = useMemo<TransactionSubcategory[]>(() => {
    if (!selectedCategory) return [];
    return (selectedCategory.subcategories || []).filter((s) => s.status === 'active' || s.status === 'ACTIVE');
  }, [selectedCategory]);

  const openCreateForm = () => {
    setEditingCommitment(null);
    setName('');
    setType('EXPENSE');
    setAmount('');
    setFrequency('MONTHLY');
    setDayOfMonth(1);
    setNotes('');
    setStatus('ACTIVE');
    setErrorMessage(null);

    // Initial category
    if (expenseCategories.length > 0) {
      setCategoryId(expenseCategories[0].id);
      const subs = (expenseCategories[0].subcategories || []).filter((s) => s.status === 'active' || s.status === 'ACTIVE');
      setSubcategoryId(subs[0]?.id || '');
    } else {
      setCategoryId('');
      setSubcategoryId('');
    }

    // Initial account
    if (accountOptions.length > 0) {
      setSourceKey(accountOptions[0].key);
      setDestinationKey(accountOptions.length > 1 ? accountOptions[1].key : accountOptions[0].key);
    } else {
      setSourceKey('');
      setDestinationKey('');
    }

    setViewMode('form');
  };

  const openEditForm = (item: RecurringCommitment) => {
    setEditingCommitment(item);
    setName(item.name);
    setType(item.type);
    setAmount(String(item.amount));
    setFrequency(item.frequency || 'MONTHLY');
    setDayOfMonth(item.dayOfMonth || 1);
    setCategoryId(item.categoryId || '');
    setSubcategoryId(item.subcategoryId || '');
    setSourceKey(item.sourceType && item.sourceId ? `${item.sourceType}:${item.sourceId}` : '');
    setDestinationKey(item.destinationType && item.destinationId ? `${item.destinationType}:${item.destinationId}` : '');
    setNotes(item.notes || '');
    setStatus(item.status === 'PAUSED' ? 'PAUSED' : 'ACTIVE');
    setErrorMessage(null);
    setViewMode('form');
  };

  const handleTypeChange = (newType: RecurringCommitmentType) => {
    setType(newType);
    const cats = newType === 'INCOME' ? incomeCategories : expenseCategories;
    const activeCats = (cats || []).filter((c) => c.status === 'active' || c.status === 'ACTIVE');
    if (activeCats.length > 0) {
      setCategoryId(activeCats[0].id);
      const subs = (activeCats[0].subcategories || []).filter((s) => s.status === 'active' || s.status === 'ACTIVE');
      setSubcategoryId(subs[0]?.id || '');
    } else {
      setCategoryId('');
      setSubcategoryId('');
    }
  };

  const handleCategoryChange = (catId: string) => {
    setCategoryId(catId);
    const cat = availableCategories.find((c) => c.id === catId);
    if (cat) {
      const subs = (cat.subcategories || []).filter((s) => s.status === 'active' || s.status === 'ACTIVE');
      setSubcategoryId(subs[0]?.id || '');
    } else {
      setSubcategoryId('');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || isSubmitting) return;
    setErrorMessage(null);

    if (!name.trim()) {
      setErrorMessage('Please provide a name for this commitment.');
      return;
    }
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setErrorMessage('Please enter an amount greater than ₹0.');
      return;
    }

    let sourceObj = sourceKey ? accountOptions.find((a) => a.key === sourceKey) : null;
    let destObj = destinationKey ? accountOptions.find((a) => a.key === destinationKey) : null;

    if (type === 'TRANSFER' && (!sourceObj || !destObj)) {
      setErrorMessage('Please select both source and destination accounts for the transfer.');
      return;
    }
    if (type === 'TRANSFER' && sourceKey === destinationKey) {
      setErrorMessage('Transfer source and destination cannot be identical.');
      return;
    }

    const selSub = availableSubcategories.find((s) => s.id === subcategoryId);

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      const commitmentData: RecurringCommitment = {
        id: editingCommitment ? editingCommitment.id : `rc_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        name: name.trim(),
        type,
        amount: numAmount,
        frequency,
        dayOfMonth: Math.min(31, Math.max(1, Number(dayOfMonth) || 1)),
        categoryId: type !== 'TRANSFER' ? categoryId : undefined,
        categoryName: type !== 'TRANSFER' ? selectedCategory?.name : undefined,
        subcategoryId: type !== 'TRANSFER' ? subcategoryId : undefined,
        subcategoryName: type !== 'TRANSFER' ? selSub?.name : undefined,
        sourceType: type !== 'INCOME' && sourceObj ? sourceObj.type : undefined,
        sourceId: type !== 'INCOME' && sourceObj ? sourceObj.id : undefined,
        sourceName: type !== 'INCOME' && sourceObj ? sourceObj.name : undefined,
        destinationType: (type === 'INCOME' || type === 'TRANSFER') && destObj ? destObj.type : undefined,
        destinationId: (type === 'INCOME' || type === 'TRANSFER') && destObj ? destObj.id : undefined,
        destinationName: (type === 'INCOME' || type === 'TRANSFER') && destObj ? destObj.name : undefined,
        notes: notes.trim() || undefined,
        status,
        updatedAt: new Date().toISOString(),
      };

      await saveRecurringCommitment(commitmentData);
      onSuccess?.(
        editingCommitment
          ? `Updated commitment "${commitmentData.name}"`
          : `Created recurring commitment "${commitmentData.name}"`
      );
      setViewMode('list');
    } catch (err: any) {
      console.error('Failed to save recurring commitment:', err);
      setErrorMessage(err.message || 'Failed to save recurring commitment');
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (item: RecurringCommitment) => {
    try {
      const newStatus = item.status === 'PAUSED' ? 'ACTIVE' : 'PAUSED';
      await saveRecurringCommitment({ ...item, status: newStatus });
      onSuccess?.(`Commitment "${item.name}" is now ${newStatus === 'ACTIVE' ? 'Active' : 'Paused'}`);
    } catch (err: any) {
      console.error('Failed to toggle commitment status:', err);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteRecurringCommitment(id);
      setDeleteConfirmId(null);
      onSuccess?.('Recurring commitment deleted');
    } catch (err: any) {
      console.error('Failed to delete commitment:', err);
    }
  };

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={viewMode === 'form' ? (editingCommitment ? 'Edit Recurring Commitment' : 'Add Recurring Commitment') : 'Recurring Commitments Manager'}
      description={
        viewMode === 'form'
          ? 'Configure schedules for regular salary, rent, bills, or automated transfers.'
          : 'Define predictable cashflow obligations. They predict upcoming events without affecting balances until recorded.'
      }
      size="lg"
    >
      <div className="space-y-5">
        {viewMode === 'list' ? (
          <>
            {/* Top Action Bar */}
            <div className="flex items-center justify-between bg-slate-900/60 p-3.5 rounded-xl border border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
                  <CalendarClock className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-white">Configured Rules</h4>
                  <p className="text-xs text-slate-400">
                    {recurringCommitments.length} recurring event{recurringCommitments.length === 1 ? '' : 's'} defined
                  </p>
                </div>
              </div>
              <button
                type="button"
                id="add-recurring-commitment-btn"
                onClick={openCreateForm}
                className="px-3.5 py-1.5 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-cyan-950/30 transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Rule</span>
              </button>
            </div>

            {/* Commitments List */}
            {recurringCommitments.length === 0 ? (
              <div className="text-center py-10 px-4 rounded-xl border border-dashed border-slate-800 bg-slate-900/30">
                <Clock className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                <h4 className="text-sm font-semibold text-slate-300 mb-1">No Recurring Commitments</h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
                  Add recurring salary, rent, insurance, or transfer rules so you can record them with 1-click when due.
                </p>
                <button
                  type="button"
                  onClick={openCreateForm}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-cyan-400 text-xs font-semibold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create First Commitment</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[440px] overflow-y-auto pr-1">
                {recurringCommitments.map((item) => {
                  const isPaused = item.status === 'PAUSED';
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        'p-3.5 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3',
                        isPaused
                          ? 'bg-slate-900/30 border-slate-800/60 opacity-70'
                          : 'bg-slate-850/60 border-slate-700/60 hover:border-slate-600'
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={cn(
                            'w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border mt-0.5',
                            item.type === 'INCOME'
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                              : item.type === 'TRANSFER'
                              ? 'bg-purple-500/10 border-purple-500/30 text-purple-400'
                              : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                          )}
                        >
                          {item.type === 'INCOME' ? (
                            <TrendingUp className="w-4 h-4" />
                          ) : item.type === 'TRANSFER' ? (
                            <ArrowLeftRight className="w-4 h-4" />
                          ) : (
                            <TrendingDown className="w-4 h-4" />
                          )}
                        </div>

                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-sm text-white">{item.name}</span>
                            <span
                              className={cn(
                                'text-[10px] font-bold px-1.5 py-0.5 rounded tracking-wide uppercase',
                                item.type === 'INCOME'
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : item.type === 'TRANSFER'
                                  ? 'bg-purple-500/15 text-purple-300'
                                  : 'bg-rose-500/15 text-rose-300'
                              )}
                            >
                              {item.type}
                            </span>
                            {isPaused && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                                PAUSED
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-3 text-xs text-slate-400 mt-1 flex-wrap">
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-slate-500" />
                              {item.frequency || 'MONTHLY'} • Day {item.dayOfMonth || 1}
                            </span>
                            {item.categoryName && (
                              <span className="text-slate-400">
                                • {item.categoryName} {item.subcategoryName ? `› ${item.subcategoryName}` : ''}
                              </span>
                            )}
                            {item.sourceName && (
                              <span className="text-slate-400">
                                • From: <span className="text-slate-300">{item.sourceName}</span>
                              </span>
                            )}
                            {item.destinationName && (
                              <span className="text-slate-400">
                                • To: <span className="text-slate-300">{item.destinationName}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800">
                        <div className="text-right">
                          <div
                            className={cn(
                              'text-sm font-bold font-mono',
                              item.type === 'INCOME' ? 'text-emerald-400' : 'text-white'
                            )}
                          >
                            {item.type === 'INCOME' ? '+' : ''}{formatRupee(item.amount)}
                          </div>
                          <div className="text-[10px] text-slate-500 uppercase">{item.frequency || 'Monthly'}</div>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            title={isPaused ? 'Activate Commitment' : 'Pause Commitment'}
                            onClick={() => handleToggleStatus(item)}
                            className={cn(
                              'p-1.5 rounded-lg border text-xs transition-colors cursor-pointer',
                              isPaused
                                ? 'bg-amber-500/10 border-amber-500/30 text-amber-400 hover:bg-amber-500/20'
                                : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white hover:bg-slate-700'
                            )}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Edit Commitment"
                            onClick={() => openEditForm(item)}
                            className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-700 text-xs transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          {deleteConfirmId === item.id ? (
                            <div className="flex items-center gap-1 bg-red-950/40 p-1 rounded-lg border border-red-800/60">
                              <button
                                type="button"
                                onClick={() => handleDelete(item.id)}
                                className="px-1.5 py-0.5 bg-red-600 hover:bg-red-500 text-white rounded text-[10px] font-bold cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmId(null)}
                                className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[10px] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              title="Delete Commitment"
                              onClick={() => setDeleteConfirmId(item.id)}
                              className="p-1.5 rounded-lg bg-slate-800/60 border border-slate-700/60 text-rose-400 hover:bg-rose-500/10 hover:border-rose-500/30 text-xs transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          /* Form View */
          <form onSubmit={handleSave} className="space-y-4">
            {errorMessage && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Type selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
                Commitment Type
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['EXPENSE', 'INCOME', 'TRANSFER'] as RecurringCommitmentType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleTypeChange(t)}
                    className={cn(
                      'py-2 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer',
                      type === t
                        ? t === 'INCOME'
                          ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                          : t === 'TRANSFER'
                          ? 'bg-purple-500/20 border-purple-500 text-purple-300'
                          : 'bg-rose-500/20 border-rose-500 text-rose-300'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                    )}
                  >
                    {t === 'INCOME' ? (
                      <TrendingUp className="w-3.5 h-3.5" />
                    ) : t === 'TRANSFER' ? (
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                    ) : (
                      <TrendingDown className="w-3.5 h-3.5" />
                    )}
                    <span>{t}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Name & Amount */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Commitment Name <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Monthly Salary, House Rent, Wifi Bill"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Expected Amount (₹) <span className="text-rose-400">*</span>
                </label>
                <input
                  type="number"
                  required
                  step="any"
                  min="0.01"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white font-mono placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            {/* Frequency & Day of Month */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Frequency</label>
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                >
                  <option value="MONTHLY">Monthly</option>
                  <option value="WEEKLY">Weekly</option>
                  <option value="BIWEEKLY">Biweekly (Every 2 weeks)</option>
                  <option value="QUARTERLY">Quarterly (Every 3 months)</option>
                  <option value="YEARLY">Yearly (Annual)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Day of Month (1 - 31)
                </label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={dayOfMonth}
                  onChange={(e) => setDayOfMonth(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            {/* Category / Subcategory for Income or Expense */}
            {type !== 'TRANSFER' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Category</label>
                  <select
                    value={categoryId}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                  >
                    {availableCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Subcategory</label>
                  <select
                    value={subcategoryId}
                    onChange={(e) => setSubcategoryId(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                  >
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
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {type === 'TRANSFER' ? 'Transfer From' : 'Default Payment Source'}
                  </label>
                  <select
                    value={sourceKey}
                    onChange={(e) => setSourceKey(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                  >
                    <option value="">Select source account...</option>
                    {accountOptions.map((a) => (
                      <option key={a.key} value={a.key}>
                        {a.type.toUpperCase()}: {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {(type === 'INCOME' || type === 'TRANSFER') && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {type === 'TRANSFER' ? 'Transfer To' : 'Receiving Destination'}
                  </label>
                  <select
                    value={destinationKey}
                    onChange={(e) => setDestinationKey(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                  >
                    <option value="">Select receiving account...</option>
                    {accountOptions.map((a) => (
                      <option key={a.key} value={a.key}>
                        {a.type.toUpperCase()}: {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Notes & Status */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Notes (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Due on 7th via auto-debit"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'PAUSED')}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                >
                  <option value="ACTIVE">Active (Generate occurrences)</option>
                  <option value="PAUSED">Paused (Temporarily suspend)</option>
                </select>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
              >
                Back to List
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-cyan-950/40 cursor-pointer transition-all disabled:opacity-50"
              >
                {isSubmitting ? 'Saving...' : editingCommitment ? 'Update Commitment' : 'Create Commitment'}
              </button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};
