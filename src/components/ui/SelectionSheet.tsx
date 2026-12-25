import React, { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  X,
  Check,
  ChevronDown,
  ChevronRight,
  Plus,
} from 'lucide-react';
import { cn } from '../../utils/cn';
import { useMotionConfig } from './Effects';

export interface SelectOption<T = string> {
  value: T;
  label: string;
  sublabel?: string;
  badge?: string;
  badgeColor?: 'emerald' | 'cyan' | 'blue' | 'amber' | 'purple' | 'rose' | 'slate' | 'indigo';
  icon?: React.ReactNode;
  iconBg?: string;
  category?: string;
  disabled?: boolean;
  keywords?: string[];
  meta?: any;
}

export interface SelectionCategory {
  id: string;
  label: string;
  icon?: React.ReactNode;
}

export interface SelectionSheetProps<T = string> {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  options: SelectOption<T>[];
  selectedValue?: T;
  selectedValues?: T[];
  onSelect?: (value: T, option: SelectOption<T>) => void;
  onMultiSelect?: (values: T[]) => void;
  multiSelect?: boolean;
  showSearch?: boolean;
  searchPlaceholder?: string;
  categories?: SelectionCategory[];
  showDoneButton?: boolean;
  doneLabel?: string;
  allowCustom?: boolean;
  customLabel?: string;
  onCustomSelect?: () => void;
  emptyText?: string;
  footerContent?: React.ReactNode;
  maxHeight?: string;
}

export const getBadgeColorClass = (color?: string) => {
  switch (color) {
    case 'emerald':
      return 'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]';
    case 'cyan':
    case 'blue':
      return 'bg-[var(--color-info-soft)] text-[var(--color-info)] border-[var(--color-info-border)]';
    case 'amber':
      return 'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-[var(--color-warning-border)]';
    case 'purple':
    case 'indigo':
      return 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border-[var(--color-border-highlight)]';
    case 'rose':
      return 'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]';
    default:
      return 'bg-[var(--color-bg-pill)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]';
  }
};

const DEFAULT_EMPTY_ARRAY: any[] = [];

/**
 * Universal Theme-Aware Afinity Selection Sheet & Modal
 */
export function SelectionSheet<T = string>({
  isOpen,
  onClose,
  title,
  description,
  options,
  selectedValue,
  selectedValues = DEFAULT_EMPTY_ARRAY,
  onSelect,
  onMultiSelect,
  multiSelect = false,
  showSearch,
  searchPlaceholder = 'Search options...',
  categories,
  showDoneButton,
  doneLabel = 'Done',
  allowCustom = false,
  customLabel = 'Add custom option...',
  onCustomSelect,
  emptyText = 'No matching options found',
  footerContent,
  maxHeight = 'max-h-[60vh]',
}: SelectionSheetProps<T>) {
  const { canAnimate } = useMotionConfig();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [tempMultiSelected, setTempMultiSelected] = useState<T[]>(selectedValues);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const shouldShowSearch = showSearch !== undefined ? showSearch : options.length > 5;

  useEffect(() => {
    if (isOpen) {
      setSearchQuery('');
      setSelectedCategory('all');
      setTempMultiSelected(selectedValues || DEFAULT_EMPTY_ARRAY);
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      if (shouldShowSearch) {
        const timer = window.setTimeout(() => {
          searchInputRef.current?.focus({ preventScroll: true });
        }, 120);
        return () => {
          window.clearTimeout(timer);
          document.body.style.overflow = originalOverflow;
        };
      }
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen, shouldShowSearch]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const resolvedCategories = useMemo(() => {
    if (!categories || categories.length === 0) return null;
    return [
      { id: 'all', label: 'All', count: options.length },
      ...categories.map((cat) => ({
        id: cat.id,
        label: cat.label,
        count: options.filter((o) => o.category === cat.id).length,
      })),
    ];
  }, [categories, options]);

  const filteredOptions = useMemo(() => {
    return options.filter((option) => {
      if (selectedCategory !== 'all' && option.category && option.category !== selectedCategory) {
        return false;
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      const matchLabel = option.label.toLowerCase().includes(q);
      const matchSub = option.sublabel ? option.sublabel.toLowerCase().includes(q) : false;
      const matchBadge = option.badge ? option.badge.toLowerCase().includes(q) : false;
      const matchCategory = option.category ? option.category.toLowerCase().includes(q) : false;
      const matchKeywords = option.keywords ? option.keywords.some((k) => k.toLowerCase().includes(q)) : false;
      return matchLabel || matchSub || matchBadge || matchCategory || matchKeywords;
    });
  }, [options, selectedCategory, searchQuery]);

  const isOptionSelected = (val: T): boolean => {
    if (multiSelect) {
      return tempMultiSelected.includes(val);
    }
    return selectedValue === val;
  };

  const handleOptionClick = (option: SelectOption<T>) => {
    if (option.disabled) return;
    if (multiSelect) {
      const exists = tempMultiSelected.includes(option.value);
      const updated = exists
        ? tempMultiSelected.filter((v) => v !== option.value)
        : [...tempMultiSelected, option.value];
      setTempMultiSelected(updated);
      if (onMultiSelect && !showDoneButton) {
        onMultiSelect(updated);
      }
    } else {
      if (onSelect) {
        onSelect(option.value, option);
      }
      onClose();
    }
  };

  const handleDone = () => {
    if (multiSelect && onMultiSelect) {
      onMultiSelect(tempMultiSelected);
    }
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          data-ui-v2=""
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          {/* Theme-aware Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: canAnimate ? 0.18 : 0 }}
            onClick={onClose}
            className="af-modal-overlay fixed inset-0"
            aria-hidden="true"
          />

          {/* Sheet Window */}
          <motion.div
            initial={canAnimate ? { opacity: 0, y: 36, scale: 0.97 } : { opacity: 0 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={canAnimate ? { opacity: 0, y: 24, scale: 0.97 } : { opacity: 0 }}
            transition={
              canAnimate
                ? { type: 'spring', damping: 28, stiffness: 320 }
                : { duration: 0.05 }
            }
            className="af-sheet-surface relative w-full max-w-lg rounded-t-[26px] sm:rounded-[var(--card-radius)] overflow-hidden flex flex-col z-10 max-h-[88dvh] sm:max-h-[82dvh]"
          >
            {/* Mobile Handle Pull Bar */}
            <div className="sm:hidden w-full flex items-center justify-center pt-2.5 pb-1" aria-hidden="true">
              <div className="w-10 h-1 rounded-full bg-[var(--color-border-strong)]" />
            </div>

            {/* Header */}
            <div
              className="px-4 sm:px-5 pt-2.5 pb-3 border-b flex-shrink-0"
              style={{ borderBottomColor: 'var(--divider)' }}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-bold text-[var(--color-text-primary)] font-heading tracking-tight flex items-center gap-2 flex-wrap">
                    <span className="truncate">{title}</span>
                    {multiSelect && tempMultiSelected.length > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-[var(--color-accent-primary-soft)] border border-[var(--color-info-border)] text-[var(--color-accent-primary-hover)] text-[11px] font-semibold">
                        {tempMultiSelected.length} selected
                      </span>
                    )}
                  </h3>
                  {description && (
                    <p className="text-xs text-[var(--color-text-muted)] mt-0.5">{description}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close selection sheet"
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] flex items-center justify-center transition-colors cursor-pointer flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {/* Search Bar */}
              {shouldShowSearch && (
                <div className="relative mt-3">
                  <Search
                    className="w-4 h-4 text-[var(--color-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="af-input w-full min-h-[44px] pl-10 pr-10 py-2 rounded-xl text-sm"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}

              {/* Category Filter Chips */}
              {resolvedCategories && resolvedCategories.length > 1 && (
                <div className="flex items-center gap-1.5 mt-2.5 overflow-x-auto no-scrollbar pb-1">
                  {resolvedCategories.map((cat) => {
                    const isCatActive = selectedCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={cn(
                          'px-3 min-h-[36px] rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer flex-shrink-0 border',
                          isCatActive
                            ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border-[var(--color-border-highlight)]'
                            : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] border-[var(--color-border-subtle)]'
                        )}
                      >
                        <span>{cat.label}</span>
                        <span
                          className={cn(
                            'text-[10px] px-1.5 py-0.5 rounded-md tabular-nums',
                            isCatActive
                              ? 'bg-[var(--color-bg-card)] text-[var(--color-accent-primary-hover)]'
                              : 'bg-[var(--color-bg-card)] text-[var(--color-text-muted)]'
                          )}
                        >
                          {cat.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Options List Body */}
            <div className={cn('overflow-y-auto p-3 sm:p-4 space-y-1.5 flex-1', maxHeight)}>
              {filteredOptions.length === 0 ? (
                <div className="py-10 px-4 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-center mx-auto mb-3 text-[var(--color-text-muted)]">
                    <Search className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <p className="text-sm font-semibold text-[var(--color-text-primary)]">{emptyText}</p>
                  {searchQuery && (
                    <p className="text-xs text-[var(--color-text-muted)] mt-1">
                      No results for &ldquo;{searchQuery}&rdquo;. Try another term.
                    </p>
                  )}
                  {allowCustom && onCustomSelect && (
                    <button
                      type="button"
                      onClick={() => {
                        onCustomSelect();
                        onClose();
                      }}
                      className="mt-4 inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)] text-[var(--color-accent-primary-hover)] text-xs font-semibold hover:bg-[var(--color-bg-hover)] transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{customLabel}</span>
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {filteredOptions.map((option) => {
                    const selected = isOptionSelected(option.value);
                    return (
                      <motion.button
                        key={String(option.value)}
                        type="button"
                        disabled={option.disabled}
                        onClick={() => handleOptionClick(option)}
                        whileTap={canAnimate ? { scale: 0.985 } : undefined}
                        className={cn(
                          'w-full text-left p-3 min-h-[56px] rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]',
                          option.disabled && 'opacity-50 cursor-not-allowed',
                          selected
                            ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] shadow-[var(--shadow-sm)]'
                            : 'bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)]'
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div
                            className={cn(
                              'w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors border font-semibold text-xs',
                              selected
                                ? 'bg-[var(--color-bg-card)] border-[var(--color-border-highlight)] text-[var(--color-accent-primary-hover)]'
                                : option.iconBg ||
                                  'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
                            )}
                          >
                            {option.icon || option.label.slice(0, 2).toUpperCase()}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={cn(
                                  'text-xs sm:text-sm font-semibold truncate leading-tight',
                                  selected
                                    ? 'text-[var(--color-text-primary)]'
                                    : 'text-[var(--color-text-primary)]'
                                )}
                              >
                                {option.label}
                              </span>
                              {option.badge && (
                                <span
                                  className={cn(
                                    'px-2 py-0.5 rounded-md text-[10px] font-semibold border flex-shrink-0',
                                    getBadgeColorClass(option.badgeColor)
                                  )}
                                >
                                  {option.badge}
                                </span>
                              )}
                            </div>
                            {option.sublabel && (
                              <p className="text-[11px] sm:text-xs text-[var(--color-text-muted)] truncate mt-0.5">
                                {option.sublabel}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex-shrink-0 pl-1">
                          {selected ? (
                            <div
                              className="w-6 h-6 rounded-full flex items-center justify-center shadow-[var(--shadow-sm)]"
                              style={{
                                background: 'var(--gradient-accent)',
                                color: 'var(--color-accent-contrast)',
                              }}
                            >
                              <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
                            </div>
                          ) : (
                            <div className="w-6 h-6 rounded-full border border-[var(--color-border-strong)] bg-[var(--color-bg-input)] transition-colors" />
                          )}
                        </div>
                      </motion.button>
                    );
                  })}

                  {allowCustom && onCustomSelect && (
                    <button
                      type="button"
                      onClick={() => {
                        onCustomSelect();
                        onClose();
                      }}
                      className="w-full text-left p-3 min-h-[56px] rounded-2xl border border-dashed border-[var(--color-border-highlight)] hover:bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] transition-colors flex items-center justify-between gap-3 cursor-pointer mt-2"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)] flex items-center justify-center">
                          <Plus className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <span className="text-xs sm:text-sm font-semibold">{customLabel}</span>
                      </div>
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </>
              )}
            </div>

            {/* Footer */}
            {(showDoneButton || multiSelect || footerContent) && (
              <div
                className="px-4 sm:px-5 py-3 border-t bg-[var(--color-bg-subtle)] flex items-center justify-between gap-3 flex-shrink-0 pb-safe"
                style={{ borderTopColor: 'var(--divider)' }}
              >
                <div className="text-xs text-[var(--color-text-muted)]">
                  {footerContent ||
                    (multiSelect ? (
                      <span>
                        {tempMultiSelected.length} of {options.length} selected
                      </span>
                    ) : null)}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="af-btn-ghost px-4 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleDone}
                    className="af-btn-primary px-5 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    {doneLabel}
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/**
 * Universal Dropdown / Select Field Trigger Component
 */
export interface SelectFieldProps<T = string> {
  id?: string;
  label?: string;
  required?: boolean;
  description?: string;
  error?: string;
  placeholder?: string;
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T, option?: SelectOption<T>) => void;
  title?: string;
  sheetDescription?: string;
  showSearch?: boolean;
  searchPlaceholder?: string;
  categories?: SelectionCategory[];
  allowCustom?: boolean;
  customLabel?: string;
  onCustomSelect?: () => void;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  compact?: boolean;
  leadingIcon?: React.ReactNode;
}

export function SelectField<T = string>({
  id,
  label,
  required,
  description,
  error,
  placeholder = 'Select an option...',
  value,
  options,
  onChange,
  title,
  sheetDescription,
  showSearch,
  searchPlaceholder,
  categories,
  allowCustom,
  customLabel,
  onCustomSelect,
  disabled = false,
  className,
  triggerClassName,
  compact = false,
  leadingIcon,
}: SelectFieldProps<T>) {
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  const selectedOption = useMemo(() => {
    return options.find((o) => o.value === value);
  }, [options, value]);

  const handleSelect = (val: T, opt: SelectOption<T>) => {
    onChange(val, opt);
    setIsSheetOpen(false);
  };

  return (
    <div data-ui-v2="" className={cn('space-y-1.5', className)}>
      {label && (
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={id}
            className="af-type-label text-[var(--color-text-secondary)]"
          >
            {label} {required && <span className="text-[var(--color-negative)]">*</span>}
          </label>
          {description && (
            <span className="text-[11px] text-[var(--color-text-muted)]">{description}</span>
          )}
        </div>
      )}

      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setIsSheetOpen(true)}
        className={cn(
          'af-input w-full text-left rounded-xl border transition-all flex items-center justify-between gap-2.5 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]',
          compact ? 'px-3 min-h-[40px] py-2 text-xs' : 'px-3.5 min-h-[48px] py-2.5 text-sm',
          disabled && 'opacity-50 cursor-not-allowed',
          error && 'border-[var(--color-negative)]',
          triggerClassName
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {selectedOption?.icon ? (
            <div className="w-5 h-5 flex-shrink-0 flex items-center justify-center text-[var(--color-text-secondary)]">
              {selectedOption.icon}
            </div>
          ) : leadingIcon ? (
            <div className="w-5 h-5 flex-shrink-0 flex items-center justify-center text-[var(--color-text-muted)]">
              {leadingIcon}
            </div>
          ) : null}

          <div className="min-w-0 flex-1 flex items-center gap-2 overflow-hidden">
            {selectedOption ? (
              <>
                <span className="font-semibold text-[var(--color-text-primary)] truncate text-sm">
                  {selectedOption.label}
                </span>
                {selectedOption.badge && (
                  <span
                    className={cn(
                      'px-2 py-0.5 rounded-md text-[10px] font-semibold border flex-shrink-0 whitespace-nowrap',
                      getBadgeColorClass(selectedOption.badgeColor)
                    )}
                  >
                    {selectedOption.badge}
                  </span>
                )}
                {selectedOption.sublabel && !compact && (
                  <span className="text-xs text-[var(--color-text-muted)] truncate hidden md:inline">
                    · {selectedOption.sublabel}
                  </span>
                )}
              </>
            ) : (
              <span className="text-[var(--color-text-dim)] text-sm">{placeholder}</span>
            )}
          </div>
        </div>

        <ChevronDown
          className="w-4 h-4 text-[var(--color-text-muted)] group-hover:text-[var(--color-text-primary)] transition-colors flex-shrink-0"
          aria-hidden="true"
        />
      </button>

      {error && (
        <p role="alert" className="text-xs font-medium text-[var(--color-negative)] mt-0.5">
          {error}
        </p>
      )}

      <SelectionSheet<T>
        isOpen={isSheetOpen}
        onClose={() => setIsSheetOpen(false)}
        title={title || label || 'Select Option'}
        description={sheetDescription || description}
        options={options}
        selectedValue={value}
        onSelect={handleSelect}
        showSearch={showSearch}
        searchPlaceholder={searchPlaceholder}
        categories={categories}
        allowCustom={allowCustom}
        customLabel={customLabel}
        onCustomSelect={onCustomSelect}
      />
    </div>
  );
}

/**
 * Inline Segmented Pill Picker
 */
export interface SegmentedPickerOption<T = string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  badge?: string;
}

export interface SegmentedPickerProps<T = string> {
  id?: string;
  label?: string;
  options: SegmentedPickerOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  disabled?: boolean;
}

export function SegmentedPicker<T = string>({
  id,
  label,
  options,
  value,
  onChange,
  className,
  disabled = false,
}: SegmentedPickerProps<T>) {
  return (
    <div data-ui-v2="" className={cn('space-y-1.5', className)}>
      {label && (
        <label htmlFor={id} className="af-type-label block text-[var(--color-text-secondary)]">
          {label}
        </label>
      )}

      <div
        id={id}
        role="radiogroup"
        className="p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center gap-1 w-full overflow-x-auto no-scrollbar"
      >
        {options.map((option) => {
          const isSelected = option.value === value;
          return (
            <button
              key={String(option.value)}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              onClick={() => onChange(option.value)}
              style={
                isSelected
                  ? {
                      background: 'var(--gradient-accent)',
                      color: 'var(--color-accent-contrast)',
                      boxShadow: 'var(--shadow-sm)',
                    }
                  : undefined
              }
              className={cn(
                'flex-1 min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]',
                disabled && 'opacity-50 cursor-not-allowed',
                !isSelected &&
                  'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)]'
              )}
            >
              {option.icon && (
                <span className="w-3.5 h-3.5 flex-shrink-0 flex items-center justify-center">
                  {option.icon}
                </span>
              )}
              <span>{option.label}</span>
              {option.badge && (
                <span
                  className={cn(
                    'px-1.5 py-0.5 rounded-md text-[10px]',
                    isSelected
                      ? 'bg-black/20 text-current'
                      : 'bg-[var(--color-bg-card)] text-[var(--color-text-muted)]'
                  )}
                >
                  {option.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
