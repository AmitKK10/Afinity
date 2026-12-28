import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronRight, Search, Tags, X } from 'lucide-react';
import type { TransactionCategory } from '../../../types';
import { cn } from '../../../utils/cn';

interface StudioCategorySelectorProps {
  idPrefix?: string;
  categories: TransactionCategory[];
  categoryId: string;
  subcategoryId: string;
  onChange: (categoryId: string, subcategoryId: string) => void;
  recentCategoryIds?: string[];
  disabled?: boolean;
  tone?: 'expense' | 'income';
  onPickerOpenChange?: (open: boolean) => void;
}

export const StudioCategorySelector: React.FC<StudioCategorySelectorProps> = ({
  idPrefix = 'studio-category',
  categories,
  categoryId,
  subcategoryId,
  onChange,
  recentCategoryIds = [],
  disabled = false,
  tone = 'expense',
  onPickerOpenChange,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [drillCatId, setDrillCatId] = useState<string>('');

  useEffect(() => {
    onPickerOpenChange?.(open);
  }, [open, onPickerOpenChange]);

  useEffect(() => {
    if (!open) return;
    setDrillCatId(categoryId || categories[0]?.id || '');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, categoryId, categories]);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) || null,
    [categories, categoryId]
  );

  const selectedSubcategories = useMemo(() => {
    if (!selectedCategory) return [];
    return (selectedCategory.subcategories || [])
      .filter((s) => s.status === 'active' || s.status === 'ACTIVE')
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  }, [selectedCategory]);

  const selectedSubcategory = useMemo(
    () => selectedSubcategories.find((s) => s.id === subcategoryId) || null,
    [selectedSubcategories, subcategoryId]
  );

  const recentCats = useMemo(() => {
    if (recentCategoryIds.length === 0) return [];
    const map = new Map(categories.map((c) => [c.id, c]));
    return recentCategoryIds
      .map((id) => map.get(id))
      .filter((c): c is TransactionCategory => Boolean(c));
  }, [categories, recentCategoryIds]);

  const filteredResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    const matches: Array<{ category: TransactionCategory; subcategoryId: string; subcategoryName: string }> = [];
    for (const cat of categories) {
      const subs = (cat.subcategories || []).filter(
        (s) => s.status === 'active' || s.status === 'ACTIVE'
      );
      if (cat.name.toLowerCase().includes(q) && subs.length > 0) {
        subs.forEach((s) =>
          matches.push({ category: cat, subcategoryId: s.id, subcategoryName: s.name })
        );
      } else {
        subs
          .filter((s) => s.name.toLowerCase().includes(q))
          .forEach((s) =>
            matches.push({ category: cat, subcategoryId: s.id, subcategoryName: s.name })
          );
      }
    }
    return matches;
  }, [categories, query]);

  const drillCat = useMemo(
    () => categories.find((c) => c.id === drillCatId) || categories[0] || null,
    [categories, drillCatId]
  );

  const drillSubs = useMemo(() => {
    if (!drillCat) return [];
    return (drillCat.subcategories || [])
      .filter((s) => s.status === 'active' || s.status === 'ACTIVE')
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  }, [drillCat]);

  const handlePickCategoryQuick = (cat: TransactionCategory) => {
    const subs = (cat.subcategories || []).filter(
      (s) => s.status === 'active' || s.status === 'ACTIVE'
    );
    onChange(cat.id, subs[0]?.id || '');
  };

  const accentColor = tone === 'income' ? 'var(--color-positive)' : 'var(--color-negative)';

  return (
    <div className="space-y-1.5" data-ui-v2="true">
      <label
        htmlFor={`${idPrefix}-trigger`}
        className="af-editorial-eyebrow text-[var(--color-text-muted)]"
      >
        Category &amp; Subcategory *
      </label>

      <button
        id={`${idPrefix}-trigger`}
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className="w-full min-h-[52px] px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer disabled:opacity-50"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-9 h-9 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] flex items-center justify-center shrink-0"
            style={{ color: accentColor }}
          >
            <Tags className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[var(--color-text-primary)] truncate">
              {selectedCategory ? selectedCategory.name : 'Select category'}
            </div>
            <div className="text-[11px] text-[var(--color-text-muted)] truncate">
              {selectedSubcategory ? selectedSubcategory.name : 'Choose a subcategory'}
            </div>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-[var(--color-text-dim)] shrink-0" />
      </button>

      {/* Real-history recent categories strip */}
      {recentCats.length > 0 && !disabled && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
          {recentCats.map((cat) => {
            const active = cat.id === categoryId;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handlePickCategoryQuick(cat)}
                className={cn(
                  'min-h-[30px] px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                  active
                    ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)] font-semibold'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)]'
                )}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      )}

      {/* Nested Category & Subcategory Picker */}
      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[var(--color-bg-overlay)] backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Choose category and subcategory"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[84dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-2xl overflow-hidden pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-[var(--color-divider)] flex items-center justify-between gap-2 shrink-0">
              <h4 className="font-heading text-sm font-semibold text-[var(--color-text-primary)]">
                Choose Category
              </h4>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close category picker"
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 py-2.5 border-b border-[var(--color-divider)] shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-[var(--color-text-dim)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  id={`${idPrefix}-search`}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search categories or subcategories..."
                  autoFocus
                  className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-base sm:text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto min-h-[260px]">
              {filteredResults ? (
                <div className="p-3 space-y-1">
                  {filteredResults.length === 0 ? (
                    <p className="text-xs text-[var(--color-text-muted)] text-center py-8">
                      No matching active categories found.
                    </p>
                  ) : (
                    filteredResults.map((match) => {
                      const active =
                        match.category.id === categoryId && match.subcategoryId === subcategoryId;
                      return (
                        <button
                          key={`${match.category.id}:${match.subcategoryId}`}
                          type="button"
                          onClick={() => {
                            onChange(match.category.id, match.subcategoryId);
                            setQuery('');
                            setOpen(false);
                          }}
                          className={cn(
                            'w-full min-h-[46px] px-3 rounded-xl flex items-center justify-between gap-2 text-left text-sm transition-colors cursor-pointer',
                            active
                              ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)] font-semibold'
                              : 'hover:bg-[var(--color-bg-hover)] text-[var(--color-text-primary)]'
                          )}
                        >
                          <span className="truncate">
                            <span className="font-semibold">{match.subcategoryName}</span>
                            <span className="text-[var(--color-text-muted)] text-xs ml-2">
                              {match.category.name}
                            </span>
                          </span>
                          {active && <Check className="w-4 h-4 shrink-0" />}
                        </button>
                      );
                    })
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[var(--color-divider)] h-full">
                  <div className="p-2.5 space-y-1 max-h-[200px] sm:max-h-[420px] overflow-y-auto">
                    <div className="px-2 pb-1 af-editorial-eyebrow text-[var(--color-text-dim)]">
                      Groups
                    </div>
                    {categories.map((cat) => {
                      const isActive = cat.id === drillCat?.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setDrillCatId(cat.id)}
                          className={cn(
                            'w-full min-h-[42px] px-3 rounded-lg flex items-center justify-between gap-2 text-left text-xs font-semibold transition-colors cursor-pointer',
                            isActive
                              ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)]'
                              : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-hover)] hover:text-[var(--color-text-primary)]'
                          )}
                        >
                          <span className="truncate">{cat.name}</span>
                          <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" />
                        </button>
                      );
                    })}
                  </div>

                  <div className="p-2.5 space-y-1 max-h-[260px] sm:max-h-[420px] overflow-y-auto">
                    <div className="px-2 pb-1 af-editorial-eyebrow text-[var(--color-text-dim)]">
                      {drillCat ? drillCat.name : 'Subcategories'}
                    </div>
                    {drillSubs.length === 0 ? (
                      <p className="text-xs text-[var(--color-text-muted)] px-2 py-4">
                        No active subcategories in this group.
                      </p>
                    ) : (
                      drillSubs.map((sub) => {
                        const isSelected =
                          drillCat?.id === categoryId && sub.id === subcategoryId;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => {
                              if (!drillCat) return;
                              onChange(drillCat.id, sub.id);
                              setOpen(false);
                            }}
                            className={cn(
                              'w-full min-h-[42px] px-3 rounded-lg flex items-center justify-between gap-2 text-left text-xs font-medium transition-colors cursor-pointer',
                              isSelected
                                ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] font-semibold'
                                : 'text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)]'
                            )}
                          >
                            <span className="truncate">{sub.name}</span>
                            {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
