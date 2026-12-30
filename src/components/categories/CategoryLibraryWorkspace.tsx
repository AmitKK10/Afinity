import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  CornerDownRight,
  Edit2,
  FolderOpen,
  LayoutGrid,
  List,
  ListTree,
  Plus,
  RotateCcw,
  Search,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import type {
  TransactionCategory,
  TransactionCategoryType,
  TransactionSubcategory,
} from '../../types';
import { Modal } from '../ui/Modal';
import { getCategoryIconComponent } from './CategoryIconPicker';
import { CategoryFormModal } from './CategoryFormModal';
import { SubcategoryFormModal } from './SubcategoryFormModal';
import {
  buildCategoryUsageMap,
  describeUsageImpact,
} from '../../utils/categoryLibrary';
import { cn } from '../../utils/cn';

export type CategoryDisplayMode = 'library' | 'ledger' | 'compact' | 'archived';

interface ArchiveConfirmationTarget {
  kind: 'category' | 'subcategory';
  category: TransactionCategory;
  subcategory?: TransactionSubcategory;
  impactLines: string[];
}

interface CategoryLibraryWorkspaceProps {
  initialType?: TransactionCategoryType;
  compactHeader?: boolean;
  onToast?: (message: string) => void;
}

const DISPLAY_MODES: ReadonlyArray<{
  key: CategoryDisplayMode;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { key: 'library', label: 'Library', icon: LayoutGrid },
  { key: 'ledger', label: 'Hierarchical', icon: ListTree },
  { key: 'compact', label: 'Compact', icon: List },
  { key: 'archived', label: 'Archived', icon: Archive },
];

export const CategoryLibraryWorkspace: React.FC<CategoryLibraryWorkspaceProps> = ({
  initialType = 'EXPENSE',
  compactHeader = false,
  onToast,
}) => {
  const {
    transactionCategories,
    cashflowTransactions,
    categoryBudgets,
    recurringCommitments,
    createCategory,
    updateCategory,
    archiveCategory,
    restoreCategory,
    reorderCategories,
    createSubcategory,
    updateSubcategory,
    archiveSubcategory,
    restoreSubcategory,
    reorderSubcategories,
  } = useFinancialData();

  const [activeTab, setActiveTab] = useState<TransactionCategoryType>(initialType);
  const [displayMode, setDisplayMode] = useState<CategoryDisplayMode>('library');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCategoryIds, setExpandedCategoryIds] = useState<Record<string, boolean>>({});

  // Studio modals
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [categoryToEdit, setCategoryToEdit] = useState<TransactionCategory | null>(null);
  const [isSubcategoryModalOpen, setIsSubcategoryModalOpen] = useState(false);
  const [parentCategoryForSub, setParentCategoryForSub] = useState<TransactionCategory | null>(null);
  const [subcategoryToEdit, setSubcategoryToEdit] = useState<TransactionSubcategory | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ArchiveConfirmationTarget | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);

  const isExpense = activeTab === 'EXPENSE';

  const usageMap = useMemo(
    () =>
      buildCategoryUsageMap(
        transactionCategories,
        cashflowTransactions,
        categoryBudgets,
        recurringCommitments
      ),
    [transactionCategories, cashflowTransactions, categoryBudgets, recurringCommitments]
  );

  const currentCategories = useMemo(
    () =>
      transactionCategories
        .filter((cat) => cat.type === activeTab)
        .sort((a, b) => (a.order ?? 999) - (b.order ?? 999)),
    [transactionCategories, activeTab]
  );

  const expenseCount = useMemo(
    () => transactionCategories.filter((c) => c.type === 'EXPENSE' && c.status === 'active').length,
    [transactionCategories]
  );
  const incomeCount = useMemo(
    () => transactionCategories.filter((c) => c.type === 'INCOME' && c.status === 'active').length,
    [transactionCategories]
  );

  const archivedCount = useMemo(() => {
    let count = 0;
    for (const c of currentCategories) {
      if (c.status === 'archived') count += 1;
      for (const s of c.subcategories || []) {
        if (s.status === 'archived') count += 1;
      }
    }
    return count;
  }, [currentCategories]);

  const activeSubcategoryTotal = useMemo(
    () =>
      currentCategories
        .filter((c) => c.status === 'active')
        .reduce((sum, c) => sum + (c.subcategories || []).filter((s) => s.status === 'active').length, 0),
    [currentCategories]
  );

  const totalMappedTransactions = useMemo(
    () =>
      currentCategories.reduce(
        (sum, c) => sum + (usageMap.byCategory[c.id]?.transactionCount || 0),
        0
      ),
    [currentCategories, usageMap]
  );

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return currentCategories.filter((cat) => {
      if (displayMode === 'archived') {
        const hasArchivedSub = (cat.subcategories || []).some((s) => s.status === 'archived');
        if (cat.status !== 'archived' && !hasArchivedSub) return false;
      } else {
        if (cat.status === 'archived') return false;
      }
      if (!q) return true;
      const catMatch = cat.name.toLowerCase().includes(q);
      const subMatch = (cat.subcategories || []).some((s) => s.name.toLowerCase().includes(q));
      return catMatch || subMatch;
    });
  }, [currentCategories, displayMode, searchQuery]);

  const toggleExpand = (catId: string) => {
    setExpandedCategoryIds((prev) => ({
      ...prev,
      [catId]: prev[catId] === false ? true : false,
    }));
  };

  const handleOpenCreateCategory = () => {
    setCategoryToEdit(null);
    setIsCategoryModalOpen(true);
  };

  const handleOpenEditCategory = (cat: TransactionCategory) => {
    setCategoryToEdit(cat);
    setIsCategoryModalOpen(true);
  };

  const handleSaveCategory = async (data: {
    name: string;
    icon: string;
    color: string;
    colorTheme: string;
  }) => {
    if (categoryToEdit) {
      await updateCategory(categoryToEdit.id, data);
      onToast?.(`Updated category "${data.name}"`);
    } else {
      await createCategory({
        name: data.name,
        type: activeTab,
        icon: data.icon,
        color: data.color,
        colorTheme: data.colorTheme,
      });
      onToast?.(`Created ${isExpense ? 'expense' : 'income'} category "${data.name}"`);
    }
  };

  const requestArchiveCategory = (cat: TransactionCategory) => {
    const usage = usageMap.byCategory[cat.id];
    const impactLines = describeUsageImpact(usage);
    setArchiveTarget({
      kind: 'category',
      category: cat,
      impactLines,
    });
  };

  const requestArchiveSubcategory = (cat: TransactionCategory, sub: TransactionSubcategory) => {
    const usage = usageMap.bySubcategory[sub.id];
    const impactLines = describeUsageImpact(usage);
    setArchiveTarget({
      kind: 'subcategory',
      category: cat,
      subcategory: sub,
      impactLines,
    });
  };

  const handleConfirmArchive = async () => {
    if (!archiveTarget) return;
    setIsArchiving(true);
    try {
      if (archiveTarget.kind === 'category') {
        await archiveCategory(archiveTarget.category.id);
        onToast?.(`Archived category "${archiveTarget.category.name}"`);
      } else if (archiveTarget.subcategory) {
        await archiveSubcategory(archiveTarget.category.id, archiveTarget.subcategory.id);
        onToast?.(`Archived subcategory "${archiveTarget.subcategory.name}"`);
      }
      setArchiveTarget(null);
    } finally {
      setIsArchiving(false);
    }
  };

  const handleRestoreCategory = async (cat: TransactionCategory) => {
    await restoreCategory(cat.id);
    onToast?.(`Restored category "${cat.name}"`);
  };

  const handleMoveCategory = async (catId: string, direction: 'up' | 'down') => {
    const catIndex = currentCategories.findIndex((c) => c.id === catId);
    const newIdx = direction === 'up' ? catIndex - 1 : catIndex + 1;
    if (catIndex < 0 || newIdx < 0 || newIdx >= currentCategories.length) return;
    const list = [...currentCategories];
    const temp = list[catIndex];
    list[catIndex] = list[newIdx];
    list[newIdx] = temp;
    await reorderCategories(list.map((c) => c.id));
    onToast?.('Category order updated');
  };

  const handleOpenAddSubcategory = (cat: TransactionCategory) => {
    setParentCategoryForSub(cat);
    setSubcategoryToEdit(null);
    setIsSubcategoryModalOpen(true);
  };

  const handleOpenEditSubcategory = (cat: TransactionCategory, sub: TransactionSubcategory) => {
    setParentCategoryForSub(cat);
    setSubcategoryToEdit(sub);
    setIsSubcategoryModalOpen(true);
  };

  const handleSaveSubcategory = async (data: {
    name: string;
    icon?: string;
    color?: string;
  }) => {
    if (!parentCategoryForSub) return;
    if (subcategoryToEdit) {
      await updateSubcategory(parentCategoryForSub.id, subcategoryToEdit.id, data);
      onToast?.(`Updated subcategory "${data.name}"`);
    } else {
      await createSubcategory(parentCategoryForSub.id, data);
      onToast?.(`Added subcategory "${data.name}" under ${parentCategoryForSub.name}`);
      setExpandedCategoryIds((prev) => ({ ...prev, [parentCategoryForSub.id]: true }));
    }
  };

  const handleRestoreSubcategory = async (catId: string, sub: TransactionSubcategory) => {
    await restoreSubcategory(catId, sub.id);
    onToast?.(`Restored subcategory "${sub.name}"`);
  };

  const handleMoveSubcategory = async (
    cat: TransactionCategory,
    subId: string,
    direction: 'up' | 'down'
  ) => {
    const subs = cat.subcategories || [];
    const subIndex = subs.findIndex((s) => s.id === subId);
    const newIdx = direction === 'up' ? subIndex - 1 : subIndex + 1;
    if (subIndex < 0 || newIdx < 0 || newIdx >= subs.length) return;
    const reordered = [...subs];
    const temp = reordered[subIndex];
    reordered[subIndex] = reordered[newIdx];
    reordered[newIdx] = temp;
    await reorderSubcategories(cat.id, reordered.map((s) => s.id));
    onToast?.('Subcategory order updated');
  };

  return (
    <div data-ui-v2="" className="space-y-5 pb-24 sm:pb-8">
      {/* Editorial Top Summary Strip */}
      {!compactHeader && (
        <section className="rounded-3xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] p-5 sm:p-7 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--color-accent-primary-hover)]">
              Taxonomy Studio · Two-Level Hierarchy
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold font-heading tracking-tight text-[var(--color-text-primary)]">
              Category Library
            </h2>
            <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
              Curate income and expense categories without disturbing historical transactions, budgets, or recurring commitments. Archiving is reversible and preserves past ledger records.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 lg:gap-8 pt-2 lg:pt-0 border-t lg:border-t-0 border-[var(--color-border-subtle)]">
            <div>
              <p className="text-[10px] uppercase tracking-widest text-[var(--color-text-dim)] font-semibold">
                {isExpense ? 'Expense' : 'Income'} Groups
              </p>
              <p className="text-2xl font-semibold font-heading af-tabular-num text-[var(--color-text-primary)]">
                {isExpense ? expenseCount : incomeCount}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-widest text-[var(--color-text-dim)] font-semibold">
                Subcategories
              </p>
              <p className="text-2xl font-semibold font-heading af-tabular-num text-[var(--color-text-primary)]">
                {activeSubcategoryTotal}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-widest text-[var(--color-text-dim)] font-semibold">
                Linked Entries
              </p>
              <p className="text-2xl font-semibold font-heading af-tabular-num text-[var(--color-text-primary)]">
                {totalMappedTransactions}
              </p>
            </div>
            <button
              type="button"
              id="add-new-category-btn"
              onClick={handleOpenCreateCategory}
              className="af-btn-primary min-h-[44px] px-5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New {isExpense ? 'Expense' : 'Income'} Category</span>
            </button>
          </div>
        </section>
      )}

      {/* Controls Bar: Type Switch + 4 Display Modes + Search */}
      <div className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Expense vs Income Underline Switch */}
          <div
            role="tablist"
            aria-label="Category taxonomy type"
            className="inline-flex border-b border-[var(--color-border-subtle)] gap-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isExpense}
              id="category-tab-expense"
              onClick={() => setActiveTab('EXPENSE')}
              className={cn(
                'min-h-[44px] pb-2.5 text-sm font-semibold flex items-center gap-2 border-b-2 -mb-px transition-colors cursor-pointer',
                isExpense
                  ? 'border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
                  : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              )}
            >
              <TrendingDown className="w-4 h-4" />
              <span>Expense</span>
              <span className="text-xs af-tabular-num text-[var(--color-text-dim)]">
                {expenseCount}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={!isExpense}
              id="category-tab-income"
              onClick={() => setActiveTab('INCOME')}
              className={cn(
                'min-h-[44px] pb-2.5 text-sm font-semibold flex items-center gap-2 border-b-2 -mb-px transition-colors cursor-pointer',
                !isExpense
                  ? 'border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
                  : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              )}
            >
              <TrendingUp className="w-4 h-4" />
              <span>Income</span>
              <span className="text-xs af-tabular-num text-[var(--color-text-dim)]">
                {incomeCount}
              </span>
            </button>
          </div>

          {compactHeader && (
            <button
              type="button"
              id="add-new-category-btn"
              onClick={handleOpenCreateCategory}
              className="af-btn-primary min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer self-start md:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>New {isExpense ? 'Expense' : 'Income'} Category</span>
            </button>
          )}
        </div>

        {/* Search + 4 View Mode Switcher */}
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between min-w-0">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-dim)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${isExpense ? 'expense' : 'income'} categories or subcategories…`}
              aria-label="Search categories"
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)]"
            />
          </div>

          <div
            role="group"
            aria-label="Display mode"
            className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1 p-1 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] max-w-full min-w-0"
          >
            {DISPLAY_MODES.map((mode) => {
              const Icon = mode.icon;
              const active = displayMode === mode.key;
              return (
                <button
                  key={mode.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDisplayMode(mode.key)}
                  className={cn(
                    'min-h-[38px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center sm:justify-start gap-1.5 whitespace-nowrap cursor-pointer transition-colors',
                    active
                      ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] border border-[var(--color-border-default)]'
                      : 'bg-transparent text-[var(--color-text-muted)] border border-transparent hover:text-[var(--color-text-primary)]'
                  )}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{mode.label}</span>
                  {mode.key === 'archived' && archivedCount > 0 && (
                    <span className="af-tabular-num text-[11px] text-[var(--color-text-dim)]">
                      {archivedCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Category Display Modes */}
      {filteredCategories.length === 0 ? (
        <div className="py-14 px-6 rounded-3xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] flex items-center justify-center text-[var(--color-text-muted)]">
            {displayMode === 'archived' ? <Archive className="w-5 h-5" /> : <FolderOpen className="w-5 h-5" />}
          </div>
          <h3 className="text-base font-semibold font-heading text-[var(--color-text-primary)]">
            {displayMode === 'archived'
              ? `No archived ${isExpense ? 'expense' : 'income'} categories`
              : searchQuery
                ? 'No matching categories'
                : `No ${isExpense ? 'expense' : 'income'} categories yet`}
          </h3>
          <p className="text-xs text-[var(--color-text-muted)] max-w-md mx-auto leading-relaxed">
            {displayMode === 'archived'
              ? 'Archived categories and subcategories appear here so they can be restored anytime without losing historical transaction links.'
              : searchQuery
                ? 'Try a different keyword or clear your search filter.'
                : `Create your first ${isExpense ? 'expense' : 'income'} category to organize Cashflow entries and budgets.`}
          </p>
          {displayMode !== 'archived' && (
            <button
              type="button"
              onClick={handleOpenCreateCategory}
              className="af-btn-primary min-h-[44px] px-5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer mt-2"
            >
              <Plus className="w-4 h-4" />
              <span>Create Category</span>
            </button>
          )}
        </div>
      ) : displayMode === 'library' ? (
        /* MODE 1: Editorial Library Grid */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredCategories.map((cat) => {
            const CatIcon = getCategoryIconComponent(cat.icon);
            const hex = cat.color || '#c8a261';
            const usage = usageMap.byCategory[cat.id];
            const subs = (cat.subcategories || []).filter((s) => s.status === 'active');
            const catOrderIdx = currentCategories.findIndex((c) => c.id === cat.id);

            return (
              <article
                key={cat.id}
                className="min-w-0 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-[var(--color-border-default)] transition-colors"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center border shrink-0"
                        style={{
                          backgroundColor: `${hex}16`,
                          borderColor: `${hex}45`,
                          color: hex,
                        }}
                      >
                        <CatIcon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold font-heading text-[var(--color-text-primary)] truncate">
                          {cat.name}
                        </h3>
                        <p className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                          {subs.length} subcategor{subs.length === 1 ? 'y' : 'ies'}
                          {usage && usage.transactionCount > 0 ? ` · ${usage.transactionCount} tx` : ''}
                          {usage && usage.activeBudgetCount > 0 ? ` · ${usage.activeBudgetCount} budget` : ''}
                          {usage && usage.activeCommitmentCount > 0 ? ` · ${usage.activeCommitmentCount} recurring` : ''}
                        </p>
                      </div>
                    </div>
                    {cat.isSystemDefault && (
                      <span className="text-[10px] font-medium uppercase tracking-widest text-[var(--color-text-dim)] shrink-0 pt-1">
                        System
                      </span>
                    )}
                  </div>

                  {/* Clean inline subcategory list */}
                  {subs.length > 0 ? (
                    <div className="border-t border-[var(--color-border-subtle)] pt-3 flex flex-wrap gap-x-4 gap-y-2">
                      {subs.slice(0, 6).map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => handleOpenEditSubcategory(cat, sub)}
                          className="text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] flex items-center gap-1.5 cursor-pointer"
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: hex }}
                          />
                          <span>{sub.name}</span>
                        </button>
                      ))}
                      {subs.length > 6 && (
                        <button
                          type="button"
                          onClick={() => setDisplayMode('ledger')}
                          className="text-xs text-[var(--color-accent-primary-hover)] font-medium cursor-pointer"
                        >
                          +{subs.length - 6} more
                        </button>
                      )}
                    </div>
                  ) : (
                    <p className="border-t border-[var(--color-border-subtle)] pt-3 text-xs text-[var(--color-text-dim)]">
                      No subcategories yet.
                    </p>
                  )}
                </div>

                {/* Actions Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--color-border-subtle)]">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleMoveCategory(cat.id, 'up')}
                      disabled={catOrderIdx === 0}
                      aria-label={`Move ${cat.name} up`}
                      className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveCategory(cat.id, 'down')}
                      disabled={catOrderIdx === currentCategories.length - 1}
                      aria-label={`Move ${cat.name} down`}
                      className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenEditCategory(cat)}
                      aria-label={`Edit ${cat.name}`}
                      className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => requestArchiveCategory(cat)}
                      aria-label={`Archive ${cat.name}`}
                      className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-warning)] hover:bg-[var(--color-warning-soft)] cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenAddSubcategory(cat)}
                    className="min-h-[40px] px-3 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] hover:border-[var(--color-accent-primary)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Subcategory</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : displayMode === 'compact' ? (
        /* MODE 3: Compact Directory Ledger */
        <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-dim)]">
                <tr>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-3 text-right">Subs</th>
                  <th className="py-3 px-3 text-right">Transactions</th>
                  <th className="py-3 px-3 text-right hidden sm:table-cell">Budgets</th>
                  <th className="py-3 px-3 text-right hidden sm:table-cell">Recurring</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border-subtle)]">
                {filteredCategories.map((cat) => {
                  const CatIcon = getCategoryIconComponent(cat.icon);
                  const hex = cat.color || '#c8a261';
                  const usage = usageMap.byCategory[cat.id];
                  const activeSubsCount = (cat.subcategories || []).filter((s) => s.status === 'active').length;
                  return (
                    <tr key={cat.id} className="hover:bg-[var(--color-bg-subtle)] transition-colors">
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-7 h-7 rounded-lg flex items-center justify-center border shrink-0"
                            style={{
                              backgroundColor: `${hex}16`,
                              borderColor: `${hex}45`,
                              color: hex,
                            }}
                          >
                            <CatIcon className="w-3.5 h-3.5" />
                          </span>
                          <span className="font-semibold text-[var(--color-text-primary)]">{cat.name}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right af-tabular-num text-[var(--color-text-secondary)]">
                        {activeSubsCount}
                      </td>
                      <td className="py-2.5 px-3 text-right af-tabular-num text-[var(--color-text-secondary)]">
                        {usage?.transactionCount ?? 0}
                      </td>
                      <td className="py-2.5 px-3 text-right af-tabular-num text-[var(--color-text-secondary)] hidden sm:table-cell">
                        {usage?.budgetCount ?? 0}
                      </td>
                      <td className="py-2.5 px-3 text-right af-tabular-num text-[var(--color-text-secondary)] hidden sm:table-cell">
                        {usage?.commitmentCount ?? 0}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditCategory(cat)}
                            aria-label={`Edit ${cat.name}`}
                            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => requestArchiveCategory(cat)}
                            aria-label={`Archive ${cat.name}`}
                            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-warning)] cursor-pointer"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* MODE 2 & MODE 4: Hierarchical Ledger / Archived Categories */
        <div className="space-y-3">
          {filteredCategories.map((cat) => {
            const CatIcon = getCategoryIconComponent(cat.icon);
            const hex = cat.color || '#c8a261';
            const isArchived = cat.status === 'archived';
            const isExpanded = expandedCategoryIds[cat.id] !== false;
            const subs = (cat.subcategories || []).filter((s) =>
              displayMode === 'archived' ? s.status === 'archived' || isArchived : s.status === 'active'
            );
            const usage = usageMap.byCategory[cat.id];
            const catOrderIdx = currentCategories.findIndex((c) => c.id === cat.id);

            return (
              <div
                key={cat.id}
                className={cn(
                  'rounded-2xl border transition-colors',
                  isArchived
                    ? 'border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)]'
                    : 'border-[var(--color-border-subtle)] bg-[var(--color-bg-card)]'
                )}
              >
                <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
                      style={{
                        backgroundColor: `${hex}16`,
                        borderColor: `${hex}45`,
                        color: hex,
                      }}
                    >
                      <CatIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold font-heading text-[var(--color-text-primary)] truncate">
                          {cat.name}
                        </span>
                        {isArchived && (
                          <span className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-warning)]">
                            Archived
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                        {subs.length} subcategor{subs.length === 1 ? 'y' : 'ies'}
                        {usage && usage.totalReferences > 0
                          ? ` · ${usage.transactionCount} tx · ${usage.budgetCount} budgets · ${usage.commitmentCount} recurring`
                          : ' · No linked records yet'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 self-end sm:self-center flex-wrap">
                    {!isArchived && displayMode !== 'archived' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleMoveCategory(cat.id, 'up')}
                          disabled={catOrderIdx === 0}
                          aria-label={`Move ${cat.name} up`}
                          className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveCategory(cat.id, 'down')}
                          disabled={catOrderIdx === currentCategories.length - 1}
                          aria-label={`Move ${cat.name} down`}
                          className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => handleOpenEditCategory(cat)}
                      className="min-h-[38px] px-2.5 rounded-xl border border-[var(--color-border-subtle)] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit2 className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                    {isArchived ? (
                      <button
                        type="button"
                        onClick={() => handleRestoreCategory(cat)}
                        className="min-h-[38px] px-3 rounded-xl border border-[var(--color-positive-border)] bg-[var(--color-positive-soft)] text-[var(--color-positive)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Restore</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => requestArchiveCategory(cat)}
                          aria-label={`Archive ${cat.name}`}
                          className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-warning)] cursor-pointer"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenAddSubcategory(cat)}
                          className="min-h-[38px] px-3 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Sub</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleExpand(cat.id)}
                      aria-label={isExpanded ? `Collapse ${cat.name}` : `Expand ${cat.name}`}
                      className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
                    >
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-4 pb-4 pt-2 border-t border-[var(--color-border-subtle)] space-y-1.5">
                    {subs.length === 0 ? (
                      <p className="text-xs text-[var(--color-text-dim)] py-2">
                        {displayMode === 'archived'
                          ? 'No archived subcategories under this group.'
                          : 'No active subcategories under this group yet.'}
                      </p>
                    ) : (
                      subs.map((sub, subIdx) => {
                        const isSubArchived = sub.status === 'archived';
                        const SubIcon = sub.icon ? getCategoryIconComponent(sub.icon) : null;
                        const subUsage = usageMap.bySubcategory[sub.id];
                        return (
                          <div
                            key={sub.id}
                            className="py-2 px-3 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <CornerDownRight className="w-3.5 h-3.5 text-[var(--color-text-muted)] shrink-0" />
                              {SubIcon ? (
                                <SubIcon className="w-3.5 h-3.5 text-[var(--color-text-secondary)] shrink-0" />
                              ) : (
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: hex }}
                                />
                              )}
                              <span className="text-xs font-medium text-[var(--color-text-primary)] truncate">
                                {sub.name}
                              </span>
                              {subUsage && subUsage.transactionCount > 0 && (
                                <span className="text-[11px] af-tabular-num text-[var(--color-text-muted)] shrink-0">
                                  {subUsage.transactionCount} tx
                                </span>
                              )}
                              {isSubArchived && (
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-warning)] shrink-0">
                                  Archived
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0">
                              {!isSubArchived && displayMode !== 'archived' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleMoveSubcategory(cat, sub.id, 'up')}
                                    disabled={subIdx === 0}
                                    aria-label={`Move ${sub.name} up`}
                                    className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleMoveSubcategory(cat, sub.id, 'down')}
                                    disabled={subIdx === subs.length - 1}
                                    aria-label={`Move ${sub.name} down`}
                                    className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => handleOpenEditSubcategory(cat, sub)}
                                aria-label={`Edit ${sub.name}`}
                                className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              {isSubArchived ? (
                                <button
                                  type="button"
                                  onClick={() => handleRestoreSubcategory(cat.id, sub)}
                                  aria-label={`Restore ${sub.name}`}
                                  className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[var(--color-positive)] hover:bg-[var(--color-positive-soft)] cursor-pointer"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => requestArchiveSubcategory(cat, sub)}
                                  aria-label={`Archive ${sub.name}`}
                                  className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-warning)] hover:bg-[var(--color-warning-soft)] cursor-pointer"
                                >
                                  <Archive className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Relationship-Safety Archive Confirmation Dialog */}
      <Modal
        isOpen={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        title={
          archiveTarget?.kind === 'subcategory'
            ? `Archive "${archiveTarget.subcategory?.name}"?`
            : `Archive "${archiveTarget?.category.name}"?`
        }
        subtitle="Safe non-destructive archive — historical records stay intact"
      >
        {archiveTarget && (
          <div data-ui-v2="" className="space-y-4">
            <div className="p-4 rounded-2xl border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[var(--color-warning)] shrink-0 mt-0.5" />
              <div className="space-y-1.5 text-xs text-[var(--color-text-secondary)] leading-relaxed">
                {archiveTarget.impactLines.length > 0 ? (
                  <>
                    <p className="font-semibold text-[var(--color-text-primary)]">
                      This item is currently referenced by:
                    </p>
                    <ul className="list-disc list-inside space-y-0.5 af-tabular-num">
                      {archiveTarget.impactLines.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                    <p>
                      Archiving hides it from new entry pickers while preserving every linked historical record, budget report, and account balance.
                    </p>
                  </>
                ) : (
                  <p>
                    No transactions, budgets, or recurring commitments reference this item. You can restore it anytime from the Archived view.
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setArchiveTarget(null)}
                disabled={isArchiving}
                className="min-h-[44px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] text-xs font-semibold text-[var(--color-text-secondary)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isArchiving}
                onClick={() => void handleConfirmArchive()}
                className="min-h-[44px] px-5 rounded-xl bg-[var(--color-warning)] text-[var(--color-text-inverse)] text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {isArchiving ? 'Archiving…' : 'Archive Safely'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Category Studio Modal */}
      <CategoryFormModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        type={activeTab}
        categoryToEdit={categoryToEdit}
        existingCategories={transactionCategories}
        onSave={handleSaveCategory}
      />

      {/* Subcategory Studio Modal */}
      <SubcategoryFormModal
        isOpen={isSubcategoryModalOpen}
        onClose={() => setIsSubcategoryModalOpen(false)}
        parentCategory={parentCategoryForSub}
        subcategoryToEdit={subcategoryToEdit}
        onSave={handleSaveSubcategory}
      />
    </div>
  );
};
