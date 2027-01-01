import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  FolderPlus,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  Star,
  Tags,
  X,
} from 'lucide-react';
import type { TransactionCategory, TransactionCategoryType } from '../../../types';
import { useFinancialData } from '../../../context/FinancialDataContext';
import {
  CATEGORY_COLORS,
  CATEGORY_ICONS,
  getCategoryIconComponent,
  getColorOption,
} from '../../categories/CategoryIconPicker';
import {
  MAX_CATEGORY_NAME_LENGTH,
  normalizeCategoryName,
  pruneInvalidFavoriteCategories,
  resolveRecentCategoryEntries,
  searchCategoryHierarchy,
  splitHighlightTokens,
  validateCategoryInput,
  validateSubcategoryInput,
} from '../../../utils/categoryLibrary';
import { cn } from '../../../utils/cn';

const CategoryManagementModal = lazy(() =>
  import('../../categories/CategoryManagementModal').then((m) => ({
    default: m.CategoryManagementModal,
  }))
);

type PickerViewMode = 'browse' | 'create_category' | 'create_subcategory';

interface StudioCategorySelectorProps {
  idPrefix?: string;
  categories: TransactionCategory[];
  /** Optional full list (including archived) for archived duplicate restore prompts. */
  allCategories?: TransactionCategory[];
  categoryId: string;
  subcategoryId: string;
  onChange: (categoryId: string, subcategoryId: string) => void;
  recentCategoryIds?: string[];
  disabled?: boolean;
  tone?: 'expense' | 'income';
  onPickerOpenChange?: (open: boolean) => void;
  /** Optional callback to open Manage Categories without losing the parent transaction draft. */
  onOpenManageCategories?: () => void;
  /** Hide inline category creation when explicitly disabled (e.g., read-only analytics filters). */
  allowCreate?: boolean;
  /** Hide favorites pin toggle if disabled. */
  allowFavorites?: boolean;
  /** Optional label override. */
  label?: string;
}

const HighlightedText: React.FC<{ text: string; tokens: string[] }> = ({ text, tokens }) => {
  const parts = useMemo(() => splitHighlightTokens(text, tokens), [text, tokens]);
  return (
    <>
      {parts.map((part, idx) =>
        part.matched ? (
          <mark
            key={`${idx}-${part.text}`}
            className="rounded px-0.5 bg-[var(--color-accent-primary-soft)] text-[var(--color-text-primary)] font-semibold"
          >
            {part.text}
          </mark>
        ) : (
          <span key={`${idx}-${part.text}`}>{part.text}</span>
        )
      )}
    </>
  );
};

export const StudioCategorySelector: React.FC<StudioCategorySelectorProps> = ({
  idPrefix = 'studio-category',
  categories,
  allCategories,
  categoryId,
  subcategoryId,
  onChange,
  recentCategoryIds = [],
  disabled = false,
  tone = 'expense',
  onPickerOpenChange,
  onOpenManageCategories,
  allowCreate = true,
  allowFavorites = true,
  label = 'Category & Subcategory *',
}) => {
  const {
    createCategory,
    createSubcategory,
    restoreCategory,
    restoreSubcategory,
    transactionCategories,
    cashflowTransactions,
    settings,
    updateUserSettings,
  } = useFinancialData();

  const categoryType: TransactionCategoryType = tone === 'income' ? 'INCOME' : 'EXPENSE';
  const typeLabel = tone === 'income' ? 'Income' : 'Expense';
  const accentColor = tone === 'income' ? 'var(--color-positive)' : 'var(--color-negative)';

  const [open, setOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [viewMode, setViewMode] = useState<PickerViewMode>('browse');
  const [query, setQuery] = useState('');
  const [expandedCatId, setExpandedCatId] = useState<string>('');
  const [justCreatedCatId, setJustCreatedCatId] = useState<string>('');

  // Inline Create Category form state
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState(tone === 'income' ? '#10b981' : '#f97316');
  const [newCatIcon, setNewCatIcon] = useState(tone === 'income' ? 'Briefcase' : 'Tag');
  const [catError, setCatError] = useState<string | null>(null);
  const [archivedCatMatch, setArchivedCatMatch] = useState<TransactionCategory | null>(null);
  const [isSavingCat, setIsSavingCat] = useState(false);

  // Inline Create Subcategory form state
  const [targetParentId, setTargetParentId] = useState<string>('');
  const [newSubName, setNewSubName] = useState('');
  const [newSubIcon, setNewSubIcon] = useState('');
  const [subError, setSubError] = useState<string | null>(null);
  const [archivedSubMatchId, setArchivedSubMatchId] = useState<string | null>(null);
  const [isSavingSub, setIsSavingSub] = useState(false);

  const [inlineNotice, setInlineNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const showNotice = (msg: string, durationMs = 2600) => {
    setInlineNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setInlineNotice(null), durationMs);
  };

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    onPickerOpenChange?.(open || manageOpen);
  }, [open, manageOpen, onPickerOpenChange]);

  useEffect(() => {
    if (!open) return;
    setViewMode('browse');
    setQuery('');
    setCatError(null);
    setSubError(null);
    setArchivedCatMatch(null);
    setArchivedSubMatchId(null);
    setJustCreatedCatId('');
    setExpandedCatId(categoryId || categories[0]?.id || '');

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (viewMode !== 'browse') {
          setViewMode('browse');
        } else {
          setOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // All categories of current type (including archived) for accurate duplicate detection
  const allTypeCategories = useMemo(() => {
    const source = allCategories && allCategories.length > 0 ? allCategories : transactionCategories;
    const fromSource = (source || []).filter((c) => c.type === categoryType);
    return fromSource.length > 0 ? fromSource : categories;
  }, [allCategories, transactionCategories, categoryType, categories]);

  const activeSortedCategories = useMemo(() => {
    return (categories || [])
      .filter((c) => c.status === 'active' || c.status === 'ACTIVE')
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  }, [categories]);

  const selectedCategory = useMemo(
    () =>
      activeSortedCategories.find((c) => c.id === categoryId) ||
      allTypeCategories.find((c) => c.id === categoryId) ||
      null,
    [activeSortedCategories, allTypeCategories, categoryId]
  );

  const selectedSubcategory = useMemo(() => {
    if (!selectedCategory || !subcategoryId) return null;
    return (selectedCategory.subcategories || []).find((s) => s.id === subcategoryId) || null;
  }, [selectedCategory, subcategoryId]);

  const targetParentCategory = useMemo(
    () =>
      activeSortedCategories.find((c) => c.id === targetParentId) ||
      allTypeCategories.find((c) => c.id === targetParentId) ||
      null,
    [activeSortedCategories, allTypeCategories, targetParentId]
  );

  // Favorites derived from existing settings without schema migration
  const cleanFavorites = useMemo(
    () =>
      pruneInvalidFavoriteCategories(
        settings?.favoriteCategoryIds,
        settings?.favoriteSubcategoryKeys,
        activeSortedCategories
      ),
    [settings?.favoriteCategoryIds, settings?.favoriteSubcategoryKeys, activeSortedCategories]
  );

  const favoriteCatSet = useMemo(
    () => new Set(cleanFavorites.favoriteCategoryIds),
    [cleanFavorites.favoriteCategoryIds]
  );
  const favoriteSubSet = useMemo(
    () => new Set(cleanFavorites.favoriteSubcategoryKeys),
    [cleanFavorites.favoriteSubcategoryKeys]
  );

  const favoriteSubEntries = useMemo(() => {
    const out: Array<{ category: TransactionCategory; subcategoryId: string; subcategoryName: string }> = [];
    for (const cat of activeSortedCategories) {
      for (const sub of cat.subcategories || []) {
        if ((sub.status === 'active' || sub.status === 'ACTIVE') && favoriteSubSet.has(`${cat.id}:${sub.id}`)) {
          out.push({ category: cat, subcategoryId: sub.id, subcategoryName: sub.name });
        }
      }
    }
    return out;
  }, [activeSortedCategories, favoriteSubSet]);

  const favoriteParentEntries = useMemo(
    () => activeSortedCategories.filter((c) => favoriteCatSet.has(c.id)),
    [activeSortedCategories, favoriteCatSet]
  );

  // Real-history recently used pairs (zero fabricated entries in empty vaults)
  const recentEntries = useMemo(() => {
    const fromHistory = resolveRecentCategoryEntries(
      cashflowTransactions,
      categoryType,
      activeSortedCategories,
      5
    );
    if (fromHistory.length > 0) return fromHistory;
    if (recentCategoryIds.length === 0) return [];
    const map = new Map(activeSortedCategories.map((c) => [c.id, c]));
    return recentCategoryIds
      .map((id) => map.get(id))
      .filter((c): c is TransactionCategory => Boolean(c))
      .map((c) => {
        const firstSub = (c.subcategories || []).find(
          (s) => s.status === 'active' || s.status === 'ACTIVE'
        );
        return {
          categoryId: c.id,
          categoryName: c.name,
          subcategoryId: firstSub?.id || '',
          subcategoryName: firstSub?.name || '',
          count: 0,
          latestDate: '',
        };
      });
  }, [cashflowTransactions, categoryType, activeSortedCategories, recentCategoryIds]);

  // Multi-word AND search across parent & subcategory hierarchy
  const searchResult = useMemo(
    () => (query.trim() ? searchCategoryHierarchy(activeSortedCategories, query) : null),
    [activeSortedCategories, query]
  );

  const toggleFavoriteCategory = async (catId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const current = new Set(settings?.favoriteCategoryIds || []);
    if (current.has(catId)) current.delete(catId);
    else current.add(catId);
    await updateUserSettings({ favoriteCategoryIds: Array.from(current) });
  };

  const toggleFavoriteSubcategory = async (catId: string, subId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const key = `${catId}:${subId}`;
    const current = new Set(settings?.favoriteSubcategoryKeys || []);
    if (current.has(key)) current.delete(key);
    else current.add(key);
    await updateUserSettings({ favoriteSubcategoryKeys: Array.from(current) });
  };

  const openCreateCategory = (prefillName = '') => {
    setNewCatName(prefillName.trim().slice(0, MAX_CATEGORY_NAME_LENGTH));
    setNewCatColor(tone === 'income' ? '#10b981' : '#f97316');
    setNewCatIcon(tone === 'income' ? 'Briefcase' : 'Tag');
    setCatError(null);
    setArchivedCatMatch(null);
    setViewMode('create_category');
  };

  const openCreateSubcategory = (parentId: string, prefillName = '') => {
    setTargetParentId(parentId);
    setNewSubName(prefillName.trim().slice(0, MAX_CATEGORY_NAME_LENGTH));
    setNewSubIcon('');
    setSubError(null);
    setArchivedSubMatchId(null);
    setViewMode('create_subcategory');
  };

  const handleSaveNewCategory = async (e?: React.SyntheticEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (isSavingCat) return;
    const check = validateCategoryInput(allTypeCategories, categoryType, newCatName);
    if (!check.valid) {
      setCatError(check.error || 'Invalid category name.');
      setArchivedCatMatch(check.canRestoreArchived ? check.duplicateCategory || null : null);
      return;
    }

    setIsSavingCat(true);
    setCatError(null);
    setArchivedCatMatch(null);
    try {
      const colorOpt = getColorOption(newCatColor);
      const created = await createCategory({
        name: check.normalizedName,
        type: categoryType,
        icon: newCatIcon,
        color: newCatColor,
        colorTheme: colorOpt.colorTheme,
      });
      // Immediately expand and mark selected parent (never resets parent transaction draft!)
      setExpandedCatId(created.id);
      setJustCreatedCatId(created.id);
      onChange(created.id, '');
      setQuery('');
      setViewMode('browse');
      showNotice(`Created "${created.name}". Add a subcategory to finish selection.`, 6000);
      window.setTimeout(() => {
        const el = document.getElementById(`${idPrefix}-cat-${created.id}`);
        el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }, 120);
    } catch (err: any) {
      setCatError(err?.message || 'Unable to create category.');
    } finally {
      setIsSavingCat(false);
    }
  };

  const handleRestoreArchivedCategory = async () => {
    if (!archivedCatMatch || isSavingCat) return;
    setIsSavingCat(true);
    try {
      await restoreCategory(archivedCatMatch.id);
      const firstSub = (archivedCatMatch.subcategories || []).find(
        (s) => s.status === 'active' || s.status === 'ACTIVE'
      );
      setExpandedCatId(archivedCatMatch.id);
      onChange(archivedCatMatch.id, firstSub?.id || '');
      setCatError(null);
      setArchivedCatMatch(null);
      setQuery('');
      setViewMode('browse');
      showNotice(`Restored "${archivedCatMatch.name}".`);
    } catch (err: any) {
      setCatError(err?.message || 'Failed to restore archived category.');
    } finally {
      setIsSavingCat(false);
    }
  };

  const handleSaveNewSubcategory = async (e?: React.SyntheticEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (isSavingSub || !targetParentCategory) return;
    const check = validateSubcategoryInput(targetParentCategory, newSubName);
    if (!check.valid) {
      setSubError(check.error || 'Invalid subcategory name.');
      setArchivedSubMatchId(check.canRestoreArchived ? check.duplicateSubcategoryId || null : null);
      return;
    }

    setIsSavingSub(true);
    setSubError(null);
    setArchivedSubMatchId(null);
    try {
      const updatedParent = await createSubcategory(targetParentCategory.id, {
        name: check.normalizedName,
        icon: newSubIcon || undefined,
        color: targetParentCategory.color,
      });
      const createdSub = (updatedParent.subcategories || []).find(
        (s) =>
          normalizeCategoryName(s.name).toLowerCase() === check.normalizedName.toLowerCase() &&
          (s.status === 'active' || s.status === 'ACTIVE')
      );
      if (createdSub) {
        onChange(updatedParent.id, createdSub.id);
      } else {
        onChange(updatedParent.id, '');
      }
      setQuery('');
      setJustCreatedCatId('');
      setViewMode('browse');
      setOpen(false);
    } catch (err: any) {
      setSubError(err?.message || 'Unable to create subcategory.');
    } finally {
      setIsSavingSub(false);
    }
  };

  const handleRestoreArchivedSubcategory = async () => {
    if (!targetParentCategory || !archivedSubMatchId || isSavingSub) return;
    setIsSavingSub(true);
    try {
      await restoreSubcategory(targetParentCategory.id, archivedSubMatchId);
      onChange(targetParentCategory.id, archivedSubMatchId);
      setSubError(null);
      setArchivedSubMatchId(null);
      setQuery('');
      setViewMode('browse');
      setOpen(false);
    } catch (err: any) {
      setSubError(err?.message || 'Failed to restore archived subcategory.');
    } finally {
      setIsSavingSub(false);
    }
  };

  const handleSelectPair = (catId: string, subId: string) => {
    onChange(catId, subId);
    setQuery('');
    setJustCreatedCatId('');
    setOpen(false);
  };

  const handlePickRecentQuick = (entry: { categoryId: string; subcategoryId: string }) => {
    if (entry.subcategoryId) {
      onChange(entry.categoryId, entry.subcategoryId);
    } else {
      const cat = activeSortedCategories.find((c) => c.id === entry.categoryId);
      const firstSub = (cat?.subcategories || []).find(
        (s) => s.status === 'active' || s.status === 'ACTIVE'
      );
      onChange(entry.categoryId, firstSub?.id || '');
    }
  };

  const SelectedIcon = selectedCategory ? getCategoryIconComponent(selectedSubcategory?.icon || selectedCategory.icon) : Tags;
  const trimmedQuery = normalizeCategoryName(query);

  return (
    <div className="space-y-1.5" data-ui-v2="true">
      <label
        htmlFor={`${idPrefix}-trigger`}
        className="af-editorial-eyebrow text-[var(--color-text-muted)]"
      >
        {label}
      </label>

      <button
        id={`${idPrefix}-trigger`}
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className="w-full min-h-[50px] px-3.5 py-2 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer disabled:opacity-50"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-9 h-9 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] flex items-center justify-center shrink-0"
            style={{ color: selectedCategory?.color || accentColor }}
          >
            <SelectedIcon className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[var(--color-text-primary)] truncate">
              {selectedCategory ? selectedCategory.name : `Select ${typeLabel.toLowerCase()} category`}
            </div>
            <div className="text-[11px] text-[var(--color-text-muted)] truncate">
              {selectedSubcategory
                ? selectedSubcategory.name
                : selectedCategory
                  ? 'Tap to choose or add a subcategory'
                  : 'Choose category & subcategory'}
            </div>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-[var(--color-text-dim)] shrink-0" />
      </button>

      {/* Compact real-history recent quick strip (hidden in empty vaults) */}
      {recentEntries.length > 0 && !disabled && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
          {recentEntries.map((entry) => {
            const active =
              entry.categoryId === categoryId &&
              (entry.subcategoryId ? entry.subcategoryId === subcategoryId : true);
            return (
              <button
                key={`${entry.categoryId}:${entry.subcategoryId}`}
                type="button"
                onClick={() => handlePickRecentQuick(entry)}
                className={cn(
                  'min-h-[30px] px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer border',
                  active
                    ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)] font-semibold'
                    : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)]'
                )}
              >
                {entry.subcategoryName || entry.categoryName}
              </button>
            );
          })}
        </div>
      )}

      {/* Unified Compact Hierarchical Bottom Sheet */}
      {open && (
        <div
          id={`${idPrefix}-sheet-overlay`}
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[var(--color-bg-overlay)] backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`Choose ${typeLabel} category`}
          onClick={() => setOpen(false)}
        >
          <div
            id={`${idPrefix}-sheet`}
            className="w-full sm:max-w-lg max-h-[86dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-2xl overflow-hidden pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mobile Drag Handle */}
            <div className="sm:hidden pt-2 pb-1 flex justify-center shrink-0">
              <span className="w-9 h-1 rounded-full bg-[var(--color-border-strong)]" aria-hidden="true" />
            </div>

            {/* Header */}
            <div className="px-4 py-2.5 sm:py-3 border-b border-[var(--color-divider)] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                {viewMode !== 'browse' && (
                  <button
                    type="button"
                    aria-label="Back to categories"
                    onClick={() => {
                      setViewMode('browse');
                      setCatError(null);
                      setSubError(null);
                      setArchivedCatMatch(null);
                      setArchivedSubMatchId(null);
                    }}
                    className="min-w-[36px] min-h-[36px] -ml-1 rounded-xl flex items-center justify-center text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-hover)] cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
                <div className="min-w-0">
                  <h4 className="font-heading text-sm font-semibold text-[var(--color-text-primary)] truncate leading-tight">
                    {viewMode === 'create_category'
                      ? `New ${typeLabel} Category`
                      : viewMode === 'create_subcategory'
                        ? 'Add Subcategory'
                        : 'Choose Category'}
                  </h4>
                  <p className="text-[11px] text-[var(--color-text-muted)] truncate leading-tight mt-0.5">
                    {viewMode === 'create_subcategory' && targetParentCategory
                      ? `${targetParentCategory.name} · ${typeLabel}`
                      : `${typeLabel} categories`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {viewMode === 'browse' && (onOpenManageCategories || allowCreate) && (
                  <button
                    type="button"
                    id={`${idPrefix}-manage-categories`}
                    onClick={() => {
                      setOpen(false);
                      if (onOpenManageCategories) {
                        onOpenManageCategories();
                      } else {
                        setManageOpen(true);
                      }
                    }}
                    aria-label="Manage categories"
                    title="Manage Categories"
                    className="min-h-[36px] px-2.5 rounded-lg text-[11px] font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Manage</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close category picker"
                  className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* ── VIEW 1: BROWSE & SEARCH (Single Primary Scroll Region) ── */}
            {viewMode === 'browse' && (
              <>
                {/* Sticky Search + Direct New Category Action */}
                <div className="px-3.5 py-2.5 border-b border-[var(--color-divider)] flex items-center gap-2 shrink-0 bg-[var(--color-bg-modal)]">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-3.5 h-3.5 text-[var(--color-text-dim)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      id={`${idPrefix}-search`}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={`Search ${typeLabel.toLowerCase()} categories...`}
                      className="w-full min-h-[40px] pl-8.5 pr-8 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                    />
                    {query && (
                      <button
                        type="button"
                        onClick={() => setQuery('')}
                        aria-label="Clear search"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {allowCreate && (
                    <button
                      type="button"
                      id={`${idPrefix}-btn-new-category`}
                      onClick={() => openCreateCategory(trimmedQuery)}
                      className="min-h-[40px] px-3 rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)] text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5 shrink-0" />
                      <span>New</span>
                    </button>
                  )}
                </div>

                {/* Inline transient feedback notice */}
                {inlineNotice && (
                  <div className="px-3.5 py-2 bg-[var(--color-positive-soft)] border-b border-[var(--color-positive-border)] text-[11px] font-medium text-[var(--color-positive)] shrink-0 flex items-center justify-between gap-2">
                    <span className="min-w-0">{inlineNotice}</span>
                    {justCreatedCatId && (() => {
                      const createdCat = activeSortedCategories.find((c) => c.id === justCreatedCatId);
                      if (!createdCat) return null;
                      return (
                        <button
                          type="button"
                          id={`${idPrefix}-banner-add-sub`}
                          onClick={() => openCreateSubcategory(createdCat.id)}
                          className="min-h-[30px] px-2.5 rounded-lg bg-[var(--color-bg-card)] border border-[var(--color-positive-border)] text-[var(--color-positive)] text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add Subcategory</span>
                        </button>
                      );
                    })()}
                  </div>
                )}

                {/* Single Primary Scroll Container */}
                <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-2.5 space-y-3">
                  {searchResult ? (
                    <div className="space-y-1">
                      {searchResult.matches.length === 0 ? (
                        <div className="py-7 px-3 text-center space-y-3">
                          <p className="text-xs text-[var(--color-text-muted)]">
                            No matching active {typeLabel.toLowerCase()} categories for{' '}
                            <span className="font-semibold text-[var(--color-text-primary)]">
                              “{trimmedQuery}”
                            </span>
                            .
                          </p>
                          {allowCreate && trimmedQuery && (
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2">
                              <button
                                type="button"
                                id={`${idPrefix}-create-from-search`}
                                onClick={() => openCreateCategory(trimmedQuery)}
                                className="min-h-[40px] px-3.5 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <FolderPlus className="w-3.5 h-3.5" />
                                <span>Create category “{trimmedQuery}”</span>
                              </button>
                              {expandedCatId && activeSortedCategories.some((c) => c.id === expandedCatId) && (
                                <button
                                  type="button"
                                  onClick={() => openCreateSubcategory(expandedCatId, trimmedQuery)}
                                  className="min-h-[40px] px-3.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-[var(--color-text-primary)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>
                                    Add under{' '}
                                    {activeSortedCategories.find((c) => c.id === expandedCatId)?.name}
                                  </span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        searchResult.matches.map((match) => {
                          const isSelected =
                            match.category.id === categoryId &&
                            match.subcategoryId === subcategoryId;
                          const IconComp = getCategoryIconComponent(match.category.icon);
                          return (
                            <button
                              key={`${match.category.id}:${match.subcategoryId || 'parent'}`}
                              type="button"
                              onClick={() => {
                                if (match.isParentOnly) {
                                  setQuery('');
                                  setExpandedCatId(match.category.id);
                                  onChange(match.category.id, '');
                                } else {
                                  handleSelectPair(match.category.id, match.subcategoryId);
                                }
                              }}
                              className={cn(
                                'w-full min-h-[44px] px-3 py-1.5 rounded-xl flex items-center justify-between gap-2 text-left transition-colors cursor-pointer border',
                                isSelected
                                  ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)] font-semibold'
                                  : 'border-transparent hover:bg-[var(--color-bg-hover)] text-[var(--color-text-primary)]'
                              )}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)]"
                                  style={{ color: match.category.color || accentColor }}
                                >
                                  <IconComp className="w-3.5 h-3.5" />
                                </span>
                                <div className="min-w-0">
                                  <div className="text-sm truncate leading-tight">
                                    {match.isParentOnly ? (
                                      <HighlightedText
                                        text={match.category.name}
                                        tokens={searchResult.tokens}
                                      />
                                    ) : (
                                      <HighlightedText
                                        text={match.subcategoryName}
                                        tokens={searchResult.tokens}
                                      />
                                    )}
                                  </div>
                                  <div className="text-[11px] text-[var(--color-text-muted)] truncate leading-tight">
                                    {match.isParentOnly ? (
                                      'No subcategories yet · Tap to add'
                                    ) : (
                                      <HighlightedText
                                        text={match.category.name}
                                        tokens={searchResult.tokens}
                                      />
                                    )}
                                  </div>
                                </div>
                              </div>
                              {isSelected && (
                                <Check className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>
                  ) : (
                    <>
                      {/* Favorites / Pinned Section */}
                      {(favoriteSubEntries.length > 0 || favoriteParentEntries.length > 0) && (
                        <section className="space-y-1.5">
                          <div className="px-1 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-text-dim)]">
                            <Star className="w-3 h-3 text-[var(--color-warning)] fill-current" />
                            <span>Pinned Favorites</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {favoriteSubEntries.map((fav) => {
                              const isSelected =
                                fav.category.id === categoryId &&
                                fav.subcategoryId === subcategoryId;
                              return (
                                <button
                                  key={`fav:${fav.category.id}:${fav.subcategoryId}`}
                                  type="button"
                                  onClick={() => handleSelectPair(fav.category.id, fav.subcategoryId)}
                                  className={cn(
                                    'min-h-[34px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer',
                                    isSelected
                                      ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)] font-semibold'
                                      : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                                  )}
                                >
                                  <span
                                    className="w-1.5 h-1.5 rounded-full shrink-0"
                                    style={{ backgroundColor: fav.category.color || accentColor }}
                                  />
                                  <span className="truncate max-w-[140px]">
                                    {fav.subcategoryName}
                                  </span>
                                  {isSelected && <Check className="w-3 h-3 text-[var(--color-accent-primary)]" />}
                                </button>
                              );
                            })}
                            {favoriteParentEntries.map((cat) => (
                              <button
                                key={`favcat:${cat.id}`}
                                type="button"
                                onClick={() => setExpandedCatId(cat.id)}
                                className="min-h-[34px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
                              >
                                <span
                                  className="w-1.5 h-1.5 rounded-full shrink-0"
                                  style={{ backgroundColor: cat.color || accentColor }}
                                />
                                <span>{cat.name}</span>
                              </button>
                            ))}
                          </div>
                        </section>
                      )}

                      {/* Recently Used Section (real history only) */}
                      {recentEntries.length > 0 && (
                        <section className="space-y-1.5">
                          <div className="px-1 text-[11px] font-semibold text-[var(--color-text-dim)]">
                            Recently Used
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {recentEntries.map((entry) => {
                              const isSelected =
                                entry.categoryId === categoryId &&
                                (entry.subcategoryId
                                  ? entry.subcategoryId === subcategoryId
                                  : true);
                              return (
                                <button
                                  key={`rec:${entry.categoryId}:${entry.subcategoryId}`}
                                  type="button"
                                  onClick={() => {
                                    if (entry.subcategoryId) {
                                      handleSelectPair(entry.categoryId, entry.subcategoryId);
                                    } else {
                                      setExpandedCatId(entry.categoryId);
                                    }
                                  }}
                                  className={cn(
                                    'min-h-[34px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer',
                                    isSelected
                                      ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)] font-semibold'
                                      : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)]'
                                  )}
                                >
                                  <span className="truncate max-w-[160px]">
                                    {entry.subcategoryName
                                      ? `${entry.subcategoryName}`
                                      : entry.categoryName}
                                  </span>
                                  {entry.subcategoryName && (
                                    <span className="text-[10px] text-[var(--color-text-dim)]">
                                      {entry.categoryName}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </section>
                      )}

                      {/* Expandable Parent Categories Accordion (single scroll region) */}
                      <section className="space-y-1">
                        <div className="px-1 flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-[var(--color-text-dim)]">
                            All {typeLabel} Categories ({activeSortedCategories.length})
                          </span>
                        </div>

                        {activeSortedCategories.length === 0 ? (
                          <div className="py-8 text-center space-y-3">
                            <p className="text-xs text-[var(--color-text-muted)]">
                              No {typeLabel.toLowerCase()} categories yet.
                            </p>
                            {allowCreate && (
                              <button
                                type="button"
                                onClick={() => openCreateCategory('')}
                                className="min-h-[42px] px-4 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Plus className="w-4 h-4" />
                                <span>Create first {typeLabel.toLowerCase()} category</span>
                              </button>
                            )}
                          </div>
                        ) : (
                          activeSortedCategories.map((cat) => {
                            const isExpanded = expandedCatId === cat.id;
                            const isParentSelected = categoryId === cat.id;
                            const subs = (cat.subcategories || [])
                              .filter((s) => s.status === 'active' || s.status === 'ACTIVE')
                              .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
                            const IconComp = getCategoryIconComponent(cat.icon);
                            const isFavCat = favoriteCatSet.has(cat.id);

                            return (
                              <div
                                key={cat.id}
                                className={cn(
                                  'rounded-xl border transition-colors overflow-hidden',
                                  isExpanded || justCreatedCatId === cat.id
                                    ? 'border-[var(--color-border-default)] bg-[var(--color-bg-subtle)]'
                                    : 'border-transparent hover:bg-[var(--color-bg-subtle)]'
                                )}
                              >
                                <div className="flex items-center min-h-[46px] px-2 gap-1">
                                  <button
                                    type="button"
                                    id={`${idPrefix}-cat-${cat.id}`}
                                    aria-expanded={isExpanded}
                                    onClick={() =>
                                      setExpandedCatId((prev) => (prev === cat.id ? '' : cat.id))
                                    }
                                    className="flex-1 min-w-0 min-h-[44px] flex items-center gap-2.5 px-1.5 text-left cursor-pointer"
                                  >
                                    <span
                                      className="w-7 h-7 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] flex items-center justify-center shrink-0"
                                      style={{ color: cat.color || accentColor }}
                                    >
                                      <IconComp className="w-3.5 h-3.5" />
                                    </span>
                                    <span className="min-w-0 flex-1 flex items-baseline gap-2">
                                      <span
                                        className={cn(
                                          'text-sm truncate',
                                          isParentSelected
                                            ? 'font-semibold text-[var(--color-text-primary)]'
                                            : 'font-medium text-[var(--color-text-primary)]'
                                        )}
                                      >
                                        {cat.name}
                                      </span>
                                      <span className="text-[11px] text-[var(--color-text-dim)] tabular-nums shrink-0">
                                        {subs.length}
                                      </span>
                                    </span>
                                    {isExpanded ? (
                                      <ChevronDown className="w-4 h-4 text-[var(--color-text-muted)] shrink-0" />
                                    ) : (
                                      <ChevronRight className="w-4 h-4 text-[var(--color-text-dim)] shrink-0" />
                                    )}
                                  </button>

                                  {allowFavorites && (
                                    <button
                                      type="button"
                                      aria-label={
                                        isFavCat
                                          ? `Unpin ${cat.name}`
                                          : `Pin ${cat.name} to favorites`
                                      }
                                      onClick={(e) => void toggleFavoriteCategory(cat.id, e)}
                                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--color-text-dim)] hover:text-[var(--color-warning)] cursor-pointer shrink-0"
                                    >
                                      <Star
                                        className={cn(
                                          'w-3.5 h-3.5',
                                          isFavCat && 'text-[var(--color-warning)] fill-current'
                                        )}
                                      />
                                    </button>
                                  )}
                                </div>

                                {isExpanded && (
                                  <div className="px-2.5 pb-2.5 pt-0.5 space-y-1">
                                    {subs.length === 0 && (
                                      <p className="text-[11px] text-[var(--color-text-muted)] px-2 py-1">
                                        Add a subcategory under {cat.name} to complete selection.
                                      </p>
                                    )}

                                    {subs.map((sub) => {
                                      const isSelected =
                                        categoryId === cat.id && subcategoryId === sub.id;
                                      const isFavSub = favoriteSubSet.has(`${cat.id}:${sub.id}`);
                                      const SubIcon = getCategoryIconComponent(sub.icon || cat.icon);
                                      return (
                                        <div
                                          key={sub.id}
                                          className={cn(
                                            'flex items-center rounded-lg border transition-colors min-h-[42px] px-1',
                                            isSelected
                                              ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)]'
                                              : 'bg-[var(--color-bg-card)] border-[var(--color-divider)] hover:border-[var(--color-border-default)]'
                                          )}
                                        >
                                          <button
                                            type="button"
                                            id={`${idPrefix}-sub-${sub.id}`}
                                            onClick={() => handleSelectPair(cat.id, sub.id)}
                                            className="flex-1 min-w-0 min-h-[40px] flex items-center justify-between gap-2 px-2 text-left cursor-pointer"
                                          >
                                            <span className="flex items-center gap-2 min-w-0">
                                              <SubIcon
                                                className="w-3.5 h-3.5 shrink-0 opacity-80"
                                                style={{ color: sub.color || cat.color || accentColor }}
                                              />
                                              <span
                                                className={cn(
                                                  'text-xs sm:text-[13px] truncate',
                                                  isSelected
                                                    ? 'font-semibold text-[var(--color-text-primary)]'
                                                    : 'font-medium text-[var(--color-text-primary)]'
                                                )}
                                              >
                                                {sub.name}
                                              </span>
                                            </span>
                                            {isSelected && (
                                              <Check className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />
                                            )}
                                          </button>
                                          {allowFavorites && (
                                            <button
                                              type="button"
                                              aria-label={
                                                isFavSub
                                                  ? `Unpin ${sub.name}`
                                                  : `Pin ${sub.name}`
                                              }
                                              onClick={(e) =>
                                                void toggleFavoriteSubcategory(cat.id, sub.id, e)
                                              }
                                              className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--color-text-dim)] hover:text-[var(--color-warning)] cursor-pointer shrink-0"
                                            >
                                              <Star
                                                className={cn(
                                                  'w-3 h-3',
                                                  isFavSub &&
                                                    'text-[var(--color-warning)] fill-current'
                                                )}
                                              />
                                            </button>
                                          )}
                                        </div>
                                      );
                                    })}

                                    {allowCreate && (
                                      <button
                                        type="button"
                                        id={`${idPrefix}-add-sub-${cat.id}`}
                                        onClick={() => openCreateSubcategory(cat.id)}
                                        className="w-full min-h-[38px] px-2.5 rounded-lg border border-dashed border-[var(--color-border-default)] hover:border-[var(--color-accent-primary)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>Add Subcategory</span>
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}
                      </section>
                    </>
                  )}
                </div>

                {/* Compact Footer */}
                <div className="px-3.5 py-2.5 border-t border-[var(--color-divider)] flex items-center justify-between gap-2 shrink-0 bg-[var(--color-bg-modal)]">
                  {allowCreate ? (
                    <button
                      type="button"
                      onClick={() => openCreateCategory(trimmedQuery)}
                      className="min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-soft)] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>New Category</span>
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="af-btn-secondary min-h-[38px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </>
            )}

            {/* ── VIEW 2: INLINE CREATE CATEGORY ── */}
            {viewMode === 'create_category' && (
              <div
                role="group"
                aria-label={`Create ${typeLabel} Category`}
                className="flex-1 overflow-y-auto px-4 py-3.5 space-y-4"
              >
                <div className="space-y-1.5">
                  <label
                    htmlFor={`${idPrefix}-new-cat-name`}
                    className="block text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider"
                  >
                    Category Name *
                  </label>
                  <input
                    id={`${idPrefix}-new-cat-name`}
                    type="text"
                    autoFocus
                    maxLength={MAX_CATEGORY_NAME_LENGTH}
                    value={newCatName}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.stopPropagation();
                        void handleSaveNewCategory(e);
                      }
                    }}
                    onChange={(e) => {
                      setNewCatName(e.target.value);
                      if (catError) setCatError(null);
                      if (archivedCatMatch) setArchivedCatMatch(null);
                    }}
                    placeholder={
                      tone === 'income'
                        ? 'e.g. Consulting, Dividends, Rental'
                        : 'e.g. Subscriptions, Pet Care, Fitness'
                    }
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                  />
                  {catError && (
                    <div
                      role="alert"
                      className="p-2.5 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-xs text-[var(--color-negative)] space-y-2"
                    >
                      <p>{catError}</p>
                      {archivedCatMatch && (
                        <button
                          type="button"
                          onClick={() => void handleRestoreArchivedCategory()}
                          className="min-h-[34px] px-3 rounded-lg bg-[var(--color-bg-card)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restore “{archivedCatMatch.name}”</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider">
                    Color
                  </span>
                  <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                    {CATEGORY_COLORS.map((col) => {
                      const active = newCatColor.toLowerCase() === col.hex.toLowerCase();
                      return (
                        <button
                          key={col.hex}
                          type="button"
                          aria-label={`Color ${col.name}`}
                          aria-pressed={active}
                          onClick={() => setNewCatColor(col.hex)}
                          className={cn(
                            'min-h-[36px] rounded-lg border cursor-pointer flex items-center justify-center transition-transform',
                            active
                              ? 'border-[var(--color-text-primary)] scale-105 ring-2 ring-[var(--color-accent-primary)]'
                              : 'border-transparent opacity-85 hover:opacity-100'
                          )}
                          style={{ backgroundColor: col.hex }}
                        >
                          {active && <Check className="w-3.5 h-3.5 text-white" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider">
                    Icon (Optional)
                  </span>
                  <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5 max-h-36 overflow-y-auto pr-0.5">
                    {CATEGORY_ICONS.slice(0, 24).map((item) => {
                      const IconComp = item.icon;
                      const active = newCatIcon === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          aria-label={`Icon ${item.label}`}
                          aria-pressed={active}
                          onClick={() => setNewCatIcon(item.key)}
                          className={cn(
                            'min-h-[44px] rounded-lg border flex flex-col items-center justify-center gap-0.5 p-1 cursor-pointer transition-colors',
                            active
                              ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                              : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                          )}
                        >
                          <IconComp className="w-4 h-4" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <p className="text-[11px] text-[var(--color-text-muted)] leading-relaxed">
                  Type is inherited as <strong>{typeLabel}</strong>. Your unfinished transaction draft stays intact.
                </p>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--color-divider)]">
                  <button
                    type="button"
                    disabled={isSavingCat}
                    onClick={() => setViewMode('browse')}
                    className="af-btn-secondary min-h-[42px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    id={`${idPrefix}-submit-new-category`}
                    disabled={isSavingCat}
                    onClick={(e) => void handleSaveNewCategory(e)}
                    className="min-h-[42px] px-5 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {isSavingCat ? 'Creating…' : `Create ${typeLabel} Category`}
                  </button>
                </div>
              </div>
            )}

            {/* ── VIEW 3: INLINE ADD SUBCATEGORY ── */}
            {viewMode === 'create_subcategory' && targetParentCategory && (
              <div
                role="group"
                aria-label={`Add Subcategory under ${targetParentCategory.name}`}
                className="flex-1 overflow-y-auto px-4 py-3.5 space-y-4"
              >
                <div className="p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center gap-3">
                  {(() => {
                    const PIcon = getCategoryIconComponent(targetParentCategory.icon);
                    return (
                      <span
                        className="w-9 h-9 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] flex items-center justify-center shrink-0"
                        style={{ color: targetParentCategory.color || accentColor }}
                      >
                        <PIcon className="w-4 h-4" />
                      </span>
                    );
                  })()}
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--color-text-dim)]">
                      Parent Category
                    </div>
                    <div className="text-sm font-semibold text-[var(--color-text-primary)] truncate">
                      {targetParentCategory.name}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor={`${idPrefix}-new-sub-name`}
                    className="block text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider"
                  >
                    Subcategory Name *
                  </label>
                  <input
                    id={`${idPrefix}-new-sub-name`}
                    type="text"
                    autoFocus
                    maxLength={MAX_CATEGORY_NAME_LENGTH}
                    value={newSubName}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.stopPropagation();
                        void handleSaveNewSubcategory(e);
                      }
                    }}
                    onChange={(e) => {
                      setNewSubName(e.target.value);
                      if (subError) setSubError(null);
                      if (archivedSubMatchId) setArchivedSubMatchId(null);
                    }}
                    placeholder={
                      tone === 'income'
                        ? 'e.g. Monthly Retainer, Quarterly Dividend'
                        : 'e.g. Coffee, Uber, Streaming'
                    }
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                  />
                  {subError && (
                    <div
                      role="alert"
                      className="p-2.5 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-xs text-[var(--color-negative)] space-y-2"
                    >
                      <p>{subError}</p>
                      {archivedSubMatchId && (
                        <button
                          type="button"
                          onClick={() => void handleRestoreArchivedSubcategory()}
                          className="min-h-[34px] px-3 rounded-lg bg-[var(--color-bg-card)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restore Subcategory</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider">
                    Icon (Optional — defaults to parent)
                  </span>
                  <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5 max-h-32 overflow-y-auto pr-0.5">
                    {CATEGORY_ICONS.slice(0, 18).map((item) => {
                      const IconComp = item.icon;
                      const active = newSubIcon === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          aria-label={`Subcategory icon ${item.label}`}
                          aria-pressed={active}
                          onClick={() => setNewSubIcon(active ? '' : item.key)}
                          className={cn(
                            'min-h-[42px] rounded-lg border flex items-center justify-center cursor-pointer transition-colors',
                            active
                              ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                              : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                          )}
                        >
                          <IconComp className="w-4 h-4" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--color-divider)]">
                  <button
                    type="button"
                    disabled={isSavingSub}
                    onClick={() => setViewMode('browse')}
                    className="af-btn-secondary min-h-[42px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    id={`${idPrefix}-submit-new-subcategory`}
                    disabled={isSavingSub}
                    onClick={(e) => void handleSaveNewSubcategory(e)}
                    className="min-h-[42px] px-5 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {isSavingSub ? 'Adding…' : 'Add & Select'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Embedded Category Library (preserves unfinished transaction draft!) */}
      {manageOpen && (
        <Suspense fallback={null}>
          <CategoryManagementModal
            isOpen={manageOpen}
            onClose={() => setManageOpen(false)}
            initialType={categoryType}
          />
        </Suspense>
      )}
    </div>
  );
};
