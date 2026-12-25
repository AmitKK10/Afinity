import React, { useState, useMemo } from 'react';
import {
  Tag,
  Plus,
  Search,
  ChevronDown,
  ChevronUp,
  ArrowUp,
  ArrowDown,
  Edit2,
  Archive,
  RotateCcw,
  Sparkles,
  TrendingDown,
  TrendingUp,
  FolderOpen,
  FolderPlus,
  CornerDownRight,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import {
  TransactionCategory,
  TransactionSubcategory,
  TransactionCategoryType,
} from '../../types';
import {
  getCategoryIconComponent,
  getColorOption,
} from './CategoryIconPicker';
import { CategoryFormModal } from './CategoryFormModal';
import { SubcategoryFormModal } from './SubcategoryFormModal';

interface CategoryManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialType?: TransactionCategoryType;
  onToast?: (message: string) => void;
}

export const CategoryManagementModal: React.FC<CategoryManagementModalProps> = ({
  isOpen,
  onClose,
  initialType = 'EXPENSE',
  onToast,
}) => {
  const {
    transactionCategories,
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

  // Active category system tab: EXPENSE or INCOME (strictly isolated)
  const [activeTab, setActiveTab] = useState<TransactionCategoryType>(initialType);
  const [searchQuery, setSearchQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [expandedCategoryIds, setExpandedCategoryIds] = useState<Record<string, boolean>>({});

  // Sub-modal states
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [categoryToEdit, setCategoryToEdit] = useState<TransactionCategory | null>(null);

  const [isSubcategoryModalOpen, setIsSubcategoryModalOpen] = useState(false);
  const [parentCategoryForSub, setParentCategoryForSub] = useState<TransactionCategory | null>(null);
  const [subcategoryToEdit, setSubcategoryToEdit] = useState<TransactionSubcategory | null>(null);

  const isExpense = activeTab === 'EXPENSE';

  // Toggle category expand/collapse
  const toggleExpand = (catId: string) => {
    setExpandedCategoryIds((prev) => ({
      ...prev,
      [catId]: !prev[catId],
    }));
  };

  // Filter categories by active tab (EXPENSE vs INCOME) and archived status
  const currentCategories = useMemo(() => {
    return transactionCategories
      .filter((cat) => cat.type === activeTab)
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  }, [transactionCategories, activeTab]);

  // Counts for tabs
  const expenseCount = useMemo(
    () => transactionCategories.filter((c) => c.type === 'EXPENSE' && c.status === 'active').length,
    [transactionCategories]
  );
  const incomeCount = useMemo(
    () => transactionCategories.filter((c) => c.type === 'INCOME' && c.status === 'active').length,
    [transactionCategories]
  );

  const archivedCount = useMemo(() => {
    let catArchived = 0;
    let subArchived = 0;
    transactionCategories
      .filter((c) => c.type === activeTab)
      .forEach((c) => {
        if (c.status === 'archived') catArchived++;
        (c.subcategories || []).forEach((s) => {
          if (s.status === 'archived') subArchived++;
        });
      });
    return catArchived + subArchived;
  }, [transactionCategories, activeTab]);

  // Filtered categories based on search & archived toggle
  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return currentCategories.filter((cat) => {
      // Archived filter
      if (!showArchived && cat.status === 'archived') return false;

      // Search match
      if (!q) return true;
      const catMatch = cat.name.toLowerCase().includes(q);
      const subMatch = (cat.subcategories || []).some((s) => s.name.toLowerCase().includes(q));
      return catMatch || subMatch;
    });
  }, [currentCategories, showArchived, searchQuery]);

  // Handlers for category actions
  const handleOpenCreateCategory = () => {
    setCategoryToEdit(null);
    setIsCategoryModalOpen(true);
  };

  const handleOpenEditCategory = (cat: TransactionCategory) => {
    setCategoryToEdit(cat);
    setIsCategoryModalOpen(true);
  };

  const handleSaveCategory = async (data: { name: string; icon: string; color: string; colorTheme: string }) => {
    if (categoryToEdit) {
      await updateCategory(categoryToEdit.id, data);
      onToast?.(`✓ Updated category "${data.name}"`);
    } else {
      await createCategory({
        name: data.name,
        type: activeTab,
        icon: data.icon,
        color: data.color,
        colorTheme: data.colorTheme,
      });
      onToast?.(`✓ Created new ${isExpense ? 'expense' : 'income'} category "${data.name}"`);
    }
  };

  const handleArchiveCategory = async (cat: TransactionCategory) => {
    await archiveCategory(cat.id);
    onToast?.(`Archived category "${cat.name}"`);
  };

  const handleRestoreCategory = async (cat: TransactionCategory) => {
    await restoreCategory(cat.id);
    onToast?.(`✓ Restored category "${cat.name}"`);
  };

  const handleMoveCategory = async (catIndex: number, direction: 'up' | 'down') => {
    const newIdx = direction === 'up' ? catIndex - 1 : catIndex + 1;
    if (newIdx < 0 || newIdx >= currentCategories.length) return;

    const list = [...currentCategories];
    const temp = list[catIndex];
    list[catIndex] = list[newIdx];
    list[newIdx] = temp;

    const orderedIds = list.map((c) => c.id);
    await reorderCategories(orderedIds);
    onToast?.('Category order updated');
  };

  // Handlers for subcategory actions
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

  const handleSaveSubcategory = async (data: { name: string; icon?: string; color?: string }) => {
    if (!parentCategoryForSub) return;

    if (subcategoryToEdit) {
      await updateSubcategory(parentCategoryForSub.id, subcategoryToEdit.id, data);
      onToast?.(`✓ Updated subcategory "${data.name}"`);
    } else {
      await createSubcategory(parentCategoryForSub.id, data);
      onToast?.(`✓ Added subcategory "${data.name}" under ${parentCategoryForSub.name}`);
      // Ensure category is expanded so user sees the new subcategory
      setExpandedCategoryIds((prev) => ({ ...prev, [parentCategoryForSub.id]: true }));
    }
  };

  const handleArchiveSubcategory = async (catId: string, sub: TransactionSubcategory) => {
    await archiveSubcategory(catId, sub.id);
    onToast?.(`Archived subcategory "${sub.name}"`);
  };

  const handleRestoreSubcategory = async (catId: string, sub: TransactionSubcategory) => {
    await restoreSubcategory(catId, sub.id);
    onToast?.(`✓ Restored subcategory "${sub.name}"`);
  };

  const handleMoveSubcategory = async (cat: TransactionCategory, subIndex: number, direction: 'up' | 'down') => {
    const subs = cat.subcategories || [];
    const newIdx = direction === 'up' ? subIndex - 1 : subIndex + 1;
    if (newIdx < 0 || newIdx >= subs.length) return;

    const reordered = [...subs];
    const temp = reordered[subIndex];
    reordered[subIndex] = reordered[newIdx];
    reordered[newIdx] = temp;

    const orderedIds = reordered.map((s) => s.id);
    await reorderSubcategories(cat.id, orderedIds);
    onToast?.('Subcategory order updated');
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Cashflow Categories"
        subtitle="Manage income & expense categories for Cashflow"
      >
        <div className="space-y-4 py-1 text-slate-200">
          {/* Top Segmented Tab Switch: EXPENSE vs INCOME (Completely separate systems) */}
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-950/80 border border-slate-800">
            <button
              type="button"
              id="category-tab-expense"
              onClick={() => setActiveTab('EXPENSE')}
              className={`py-2.5 px-3 rounded-xl font-heading font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                isExpense
                  ? 'bg-gradient-to-r from-orange-600/30 to-amber-600/30 text-orange-300 border border-orange-500/50 shadow-inner'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/40 border border-transparent'
              }`}
            >
              <TrendingDown className="w-4 h-4 text-orange-400" />
              <span>Expense Categories</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-900/90 text-slate-300 border border-slate-700 font-mono font-normal">
                {expenseCount}
              </span>
            </button>

            <button
              type="button"
              id="category-tab-income"
              onClick={() => setActiveTab('INCOME')}
              className={`py-2.5 px-3 rounded-xl font-heading font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                !isExpense
                  ? 'bg-gradient-to-r from-emerald-600/30 to-teal-600/30 text-emerald-300 border border-emerald-500/50 shadow-inner'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/40 border border-transparent'
              }`}
            >
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              <span>Income Categories</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-900/90 text-slate-300 border border-slate-700 font-mono font-normal">
                {incomeCount}
              </span>
            </button>
          </div>

          {/* Search, Filter Bar & Primary Action */}
          <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${isExpense ? 'expense' : 'income'} categories & subcategories...`}
                className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-slate-900/80 border border-slate-800 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/40 text-xs text-slate-200 placeholder-slate-500 outline-none transition-all"
              />
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              {/* Show Archived Toggle */}
              {archivedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowArchived((prev) => !prev)}
                  title={showArchived ? 'Hide archived items' : 'Show archived items'}
                  className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                    showArchived
                      ? 'bg-amber-950/60 border-amber-600/60 text-amber-300'
                      : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {showArchived ? <Eye className="w-3.5 h-3.5 text-amber-400" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>Archived ({archivedCount})</span>
                </button>
              )}

              {/* Primary New Category Button */}
              <button
                type="button"
                id="add-new-category-btn"
                onClick={handleOpenCreateCategory}
                className={`py-2 px-3.5 rounded-xl text-white font-bold text-xs flex items-center gap-1.5 shadow-md cursor-pointer transition-all ${
                  isExpense
                    ? 'bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 shadow-orange-950/30'
                    : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-emerald-950/30'
                }`}
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>+ New {isExpense ? 'Expense' : 'Income'} Category</span>
              </button>
            </div>
          </div>

          {/* Category List */}
          <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
            {filteredCategories.length === 0 ? (
              <div className="p-8 rounded-2xl bg-slate-900/50 border border-slate-800 text-center space-y-3">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-center text-slate-400">
                  <FolderOpen className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-200 font-heading">
                    {searchQuery ? 'No matching categories found' : `No ${isExpense ? 'expense' : 'income'} categories`}
                  </h4>
                  <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                    {searchQuery
                      ? 'Try adjusting your search terms or filter settings.'
                      : `Create your first ${isExpense ? 'expense' : 'income'} category to categorize transactions.`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleOpenCreateCategory}
                  className="py-2 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Category Now</span>
                </button>
              </div>
            ) : (
              filteredCategories.map((cat, catIdx) => {
                const CatIcon = getCategoryIconComponent(cat.icon);
                const colorObj = getColorOption(cat.color);
                const isArchived = cat.status === 'archived';
                const isExpanded = expandedCategoryIds[cat.id] !== false; // Default expanded for usability
                const subs = cat.subcategories || [];
                const activeSubs = subs.filter((s) => showArchived || s.status === 'active');

                return (
                  <div
                    key={cat.id}
                    className={`rounded-2xl border transition-all ${
                      isArchived
                        ? 'bg-slate-950/60 border-slate-800/60 opacity-60'
                        : 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {/* Category Header Card */}
                    <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      {/* Left: Icon, Name, Subcategory Count */}
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center border shadow-inner flex-shrink-0 ${colorObj.bgClass} ${colorObj.borderClass} ${colorObj.textClass}`}
                        >
                          <CatIcon className="w-4 h-4" />
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs sm:text-sm font-bold text-slate-100 font-heading truncate">
                              {cat.name}
                            </span>
                            {isArchived && (
                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-950/80 text-amber-300 border border-amber-800/80 font-mono">
                                ARCHIVED
                              </span>
                            )}
                            {cat.isSystemDefault && (
                              <span className="text-[9px] font-medium px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 border border-slate-700">
                                Default
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                            <span>{subs.filter((s) => s.status === 'active').length} subcategories</span>
                            <span>•</span>
                            <span className="capitalize">{cat.type.toLowerCase()}</span>
                          </p>
                        </div>
                      </div>

                      {/* Right: Actions */}
                      <div className="flex items-center gap-1 sm:gap-1.5 self-end sm:self-center">
                        {/* Move Up */}
                        <button
                          type="button"
                          onClick={() => handleMoveCategory(catIdx, 'up')}
                          disabled={catIdx === 0}
                          title="Move category up"
                          className="p-1.5 rounded-lg border border-slate-800 hover:border-slate-700 bg-slate-800/40 hover:bg-slate-800 text-slate-400 hover:text-slate-200 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed transition-all"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>

                        {/* Move Down */}
                        <button
                          type="button"
                          onClick={() => handleMoveCategory(catIdx, 'down')}
                          disabled={catIdx === currentCategories.length - 1}
                          title="Move category down"
                          className="p-1.5 rounded-lg border border-slate-800 hover:border-slate-700 bg-slate-800/40 hover:bg-slate-800 text-slate-400 hover:text-slate-200 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed transition-all"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>

                        {/* Rename / Edit */}
                        <button
                          type="button"
                          onClick={() => handleOpenEditCategory(cat)}
                          title="Rename / Edit category"
                          className="p-1.5 rounded-lg border border-slate-800 hover:border-slate-700 bg-slate-800/40 hover:bg-slate-800 text-slate-300 hover:text-cyan-400 cursor-pointer transition-all flex items-center gap-1 text-[11px]"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span className="hidden sm:inline">Rename</span>
                        </button>

                        {/* Archive or Restore */}
                        {isArchived ? (
                          <button
                            type="button"
                            onClick={() => handleRestoreCategory(cat)}
                            title="Restore category"
                            className="p-1.5 rounded-lg border border-emerald-800/50 bg-emerald-950/40 hover:bg-emerald-900/50 text-emerald-300 text-[11px] font-semibold cursor-pointer transition-all flex items-center gap-1"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Restore</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleArchiveCategory(cat)}
                            title="Archive category"
                            className="p-1.5 rounded-lg border border-slate-800 hover:border-slate-700 bg-slate-800/40 hover:bg-slate-800 text-slate-400 hover:text-amber-400 cursor-pointer transition-all"
                          >
                            <Archive className="w-3 h-3" />
                          </button>
                        )}

                        {/* Add Subcategory Button */}
                        {!isArchived && (
                          <button
                            type="button"
                            onClick={() => handleOpenAddSubcategory(cat)}
                            title="Add subcategory"
                            className="py-1 px-2.5 rounded-lg bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-800/60 text-cyan-300 text-[11px] font-bold cursor-pointer transition-all flex items-center gap-1"
                          >
                            <Plus className="w-3 h-3 stroke-[2.5]" />
                            <span className="hidden xs:inline">Add Sub</span>
                          </button>
                        )}

                        {/* Expand / Collapse toggle */}
                        <button
                          type="button"
                          onClick={() => toggleExpand(cat.id)}
                          title={isExpanded ? 'Collapse subcategories' : 'Expand subcategories'}
                          className="p-1.5 rounded-lg border border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800 cursor-pointer transition-all ml-0.5"
                        >
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    {/* Subcategories Container (Strict depth 1: Category -> Subcategory) */}
                    {isExpanded && (
                      <div className="px-3.5 pb-3 pt-1 border-t border-slate-800/60 space-y-2">
                        {activeSubs.length === 0 ? (
                          <div className="py-2.5 px-3 rounded-xl bg-slate-950/40 border border-slate-800/60 flex items-center justify-between">
                            <span className="text-[11px] text-slate-500 italic">
                              No subcategories added yet.
                            </span>
                            {!isArchived && (
                              <button
                                type="button"
                                onClick={() => handleOpenAddSubcategory(cat)}
                                className="text-[11px] font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Add First Subcategory</span>
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {activeSubs.map((sub, subIdx) => {
                              const isSubArchived = sub.status === 'archived';
                              const SubIcon = sub.icon ? getCategoryIconComponent(sub.icon) : null;

                              return (
                                <div
                                  key={sub.id}
                                  className={`py-2 px-3 rounded-xl border flex items-center justify-between gap-2 transition-all ${
                                    isSubArchived
                                      ? 'bg-slate-950/40 border-slate-800/40 opacity-60'
                                      : 'bg-slate-950/70 border-slate-800/80 hover:border-slate-700/80'
                                  }`}
                                >
                                  {/* Subcategory Label */}
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <CornerDownRight className="w-3.5 h-3.5 text-slate-600 flex-shrink-0" />
                                    {SubIcon ? (
                                      <div className="w-5 h-5 rounded-md bg-slate-800 flex items-center justify-center text-slate-300 flex-shrink-0">
                                        <SubIcon className="w-3 h-3" />
                                      </div>
                                    ) : (
                                      <span
                                        className="w-2 h-2 rounded-full flex-shrink-0"
                                        style={{ backgroundColor: cat.color || '#06b6d4' }}
                                      />
                                    )}
                                    <span className="text-xs font-semibold text-slate-200 truncate">
                                      {sub.name}
                                    </span>
                                    {isSubArchived && (
                                      <span className="text-[8px] font-bold px-1 rounded bg-amber-950 text-amber-300 border border-amber-800">
                                        ARCHIVED
                                      </span>
                                    )}
                                  </div>

                                  {/* Subcategory Action Controls */}
                                  <div className="flex items-center gap-1 flex-shrink-0">
                                    {/* Move Sub Up */}
                                    <button
                                      type="button"
                                      onClick={() => handleMoveSubcategory(cat, subIdx, 'up')}
                                      disabled={subIdx === 0}
                                      title="Move subcategory up"
                                      className="p-1 rounded-md text-slate-400 hover:text-slate-200 hover:bg-slate-800 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed"
                                    >
                                      <ArrowUp className="w-2.5 h-2.5" />
                                    </button>

                                    {/* Move Sub Down */}
                                    <button
                                      type="button"
                                      onClick={() => handleMoveSubcategory(cat, subIdx, 'down')}
                                      disabled={subIdx === activeSubs.length - 1}
                                      title="Move subcategory down"
                                      className="p-1 rounded-md text-slate-400 hover:text-slate-200 hover:bg-slate-800 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed"
                                    >
                                      <ArrowDown className="w-2.5 h-2.5" />
                                    </button>

                                    {/* Rename Sub */}
                                    <button
                                      type="button"
                                      onClick={() => handleOpenEditSubcategory(cat, sub)}
                                      title="Rename subcategory"
                                      className="p-1 rounded-md text-slate-400 hover:text-cyan-400 hover:bg-slate-800 cursor-pointer"
                                    >
                                      <Edit2 className="w-2.5 h-2.5" />
                                    </button>

                                    {/* Archive / Restore Sub */}
                                    {isSubArchived ? (
                                      <button
                                        type="button"
                                        onClick={() => handleRestoreSubcategory(cat.id, sub)}
                                        title="Restore subcategory"
                                        className="p-1 rounded-md text-emerald-400 hover:text-emerald-300 hover:bg-emerald-950/40 cursor-pointer"
                                      >
                                        <RotateCcw className="w-2.5 h-2.5" />
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => handleArchiveSubcategory(cat.id, sub)}
                                        title="Archive subcategory"
                                        className="p-1 rounded-md text-slate-500 hover:text-amber-400 hover:bg-slate-800 cursor-pointer"
                                      >
                                        <Archive className="w-2.5 h-2.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Foundation Scope Notice (Anti-creep reassurance) */}
          <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-start gap-2.5 text-slate-400 text-[11px] leading-relaxed">
            <Sparkles className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-slate-300">Foundation Ready:</span> Categories and subcategories are safely persisted in IndexedDB and ready to power future Cashflow transactions without altering account balances or net worth calculations.
            </div>
          </div>
        </div>
      </Modal>

      {/* Category Create / Rename Modal */}
      <CategoryFormModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        type={activeTab}
        categoryToEdit={categoryToEdit}
        onSave={handleSaveCategory}
      />

      {/* Subcategory Create / Rename Modal */}
      <SubcategoryFormModal
        isOpen={isSubcategoryModalOpen}
        onClose={() => setIsSubcategoryModalOpen(false)}
        parentCategory={parentCategoryForSub}
        subcategoryToEdit={subcategoryToEdit}
        onSave={handleSaveSubcategory}
      />
    </>
  );
};
