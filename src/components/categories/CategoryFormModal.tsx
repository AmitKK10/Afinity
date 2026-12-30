import React, { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import {
  CATEGORY_ICONS,
  CATEGORY_COLORS,
  getCategoryIconComponent,
} from './CategoryIconPicker';
import { TransactionCategory, TransactionCategoryType } from '../../types';
import { findDuplicateCategoryName } from '../../utils/categoryLibrary';
import { getColorOption } from './CategoryIconPicker';

interface CategoryFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: TransactionCategoryType;
  categoryToEdit?: TransactionCategory | null;
  existingCategories?: TransactionCategory[];
  onSave: (data: { name: string; icon: string; color: string; colorTheme: string }) => Promise<void>;
}

export const CategoryFormModal: React.FC<CategoryFormModalProps> = ({
  isOpen,
  onClose,
  type,
  categoryToEdit,
  existingCategories = [],
  onSave,
}) => {
  const isEditing = !!categoryToEdit;
  const isExpense = type === 'EXPENSE';

  const defaultColor = isExpense ? '#f97316' : '#10b981';
  const defaultIcon = isExpense ? 'Utensils' : 'Briefcase';

  const [name, setName] = useState('');
  const [selectedIcon, setSelectedIcon] = useState(defaultIcon);
  const [selectedColor, setSelectedColor] = useState(defaultColor);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (categoryToEdit) {
        setName(categoryToEdit.name);
        setSelectedIcon(categoryToEdit.icon || defaultIcon);
        setSelectedColor(categoryToEdit.color || defaultColor);
      } else {
        setName('');
        setSelectedIcon(defaultIcon);
        setSelectedColor(defaultColor);
      }
      setError(null);
      setIsSubmitting(false);
    }
  }, [isOpen, categoryToEdit, defaultIcon, defaultColor]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a category name.');
      return;
    }

    const dup = findDuplicateCategoryName(existingCategories, type, trimmed, categoryToEdit?.id);
    if (dup) {
      setError(
        dup.status === 'archived'
          ? `An archived ${isExpense ? 'expense' : 'income'} category named "${dup.name}" already exists. Restore it instead of duplicating.`
          : `An active ${isExpense ? 'expense' : 'income'} category named "${dup.name}" already exists.`
      );
      return;
    }

    const colorConfig = getColorOption(selectedColor);
    setIsSubmitting(true);
    setError(null);

    try {
      await onSave({
        name: trimmed,
        icon: selectedIcon,
        color: selectedColor,
        colorTheme: colorConfig.colorTheme,
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save category. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const PreviewIcon = getCategoryIconComponent(selectedIcon);
  const subCount = categoryToEdit?.subcategories?.filter((s) => s.status === 'active').length ?? 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        isEditing
          ? `Edit ${isExpense ? 'Expense' : 'Income'} Category`
          : `New ${isExpense ? 'Expense' : 'Income'} Category`
      }
      subtitle={
        isExpense
          ? 'Renaming updates display labels while preserving historical transaction links.'
          : 'Income categories organize salary, dividends, consulting, and inflows.'
      }
    >
      <form onSubmit={handleSubmit} data-ui-v2="" className="space-y-5">
        {/* Live Specimen Preview */}
        <div className="p-4 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center border shrink-0"
              style={{
                backgroundColor: `${selectedColor}18`,
                borderColor: `${selectedColor}55`,
                color: selectedColor,
              }}
            >
              <PreviewIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-sm font-semibold text-[var(--color-text-primary)] block font-heading truncate">
                {name.trim() || 'Category specimen'}
              </span>
              <span className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                {isExpense ? 'Expense' : 'Income'} · {subCount} active subcategor{subCount === 1 ? 'y' : 'ies'}
              </span>
            </div>
          </div>
          <span className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-dim)] shrink-0">
            Live Preview
          </span>
        </div>

        {/* Category Name */}
        <div>
          <label
            htmlFor="category-form-name"
            className="block text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-1.5"
          >
            Category Name <span className="text-[var(--color-negative)]">*</span>
          </label>
          <input
            id="category-form-name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(null);
            }}
            placeholder={
              isExpense ? 'e.g., Food & Dining, Transport, Housing' : 'e.g., Salary, Freelance, Dividends'
            }
            maxLength={50}
            autoFocus
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] transition-colors"
          />
          {error && (
            <p role="alert" className="text-xs text-[var(--color-negative)] mt-1.5 leading-snug">
              {error}
            </p>
          )}
        </div>

        {/* Accent Color Swatches */}
        <div>
          <span className="block text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-2">
            Signature Swatch
          </span>
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
            {CATEGORY_COLORS.map((col) => {
              const isSelected = selectedColor.toLowerCase() === col.hex.toLowerCase();
              return (
                <button
                  key={col.hex}
                  type="button"
                  title={col.name}
                  aria-label={`Select color ${col.name}`}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedColor(col.hex)}
                  className={`min-h-[40px] rounded-xl flex items-center justify-center transition-transform cursor-pointer border ${
                    isSelected
                      ? 'border-[var(--color-text-primary)] scale-105 ring-2 ring-[var(--color-accent-primary)]'
                      : 'border-transparent opacity-85 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: col.hex }}
                >
                  {isSelected && <span className="w-2 h-2 rounded-full bg-white shadow" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Icon Selection Grid */}
        <div>
          <span className="block text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-2">
            Icon Emblem
          </span>
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-48 overflow-y-auto pr-1">
            {CATEGORY_ICONS.map((item) => {
              const IconComp = item.icon;
              const isSelected = selectedIcon === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-label={`Select icon ${item.label}`}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedIcon(item.key)}
                  className={`min-h-[52px] p-2 rounded-xl border flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                      : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-border-default)]'
                  }`}
                >
                  <IconComp className="w-4 h-4 shrink-0" />
                  <span className="text-[10px] truncate w-full text-center leading-tight">
                    {item.label.split('/')[0].trim()}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--color-border-subtle)]">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="min-h-[44px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] text-xs font-semibold cursor-pointer transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="af-btn-primary min-h-[44px] px-5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            {isSubmitting
              ? 'Saving…'
              : isEditing
                ? 'Save Changes'
                : `Create ${isExpense ? 'Expense' : 'Income'} Category`}
          </button>
        </div>
      </form>
    </Modal>
  );
};
