import React, { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { TransactionCategory, TransactionSubcategory } from '../../types';
import { CATEGORY_ICONS, getCategoryIconComponent } from './CategoryIconPicker';
import { findDuplicateSubcategoryName } from '../../utils/categoryLibrary';

interface SubcategoryFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  parentCategory: TransactionCategory | null;
  subcategoryToEdit?: TransactionSubcategory | null;
  onSave: (data: { name: string; icon?: string; color?: string }) => Promise<void>;
}

export const SubcategoryFormModal: React.FC<SubcategoryFormModalProps> = ({
  isOpen,
  onClose,
  parentCategory,
  subcategoryToEdit,
  onSave,
}) => {
  const isEditing = !!subcategoryToEdit;
  const isExpense = parentCategory?.type === 'EXPENSE';

  const [name, setName] = useState('');
  const [selectedIcon, setSelectedIcon] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (subcategoryToEdit) {
        setName(subcategoryToEdit.name);
        setSelectedIcon(subcategoryToEdit.icon || '');
      } else {
        setName('');
        setSelectedIcon('');
      }
      setError(null);
      setIsSubmitting(false);
    }
  }, [isOpen, subcategoryToEdit]);

  if (!parentCategory) return null;

  const ParentIcon = getCategoryIconComponent(parentCategory.icon);
  const parentHex = parentCategory.color || '#c8a261';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a subcategory name.');
      return;
    }

    if (findDuplicateSubcategoryName(parentCategory, trimmed, subcategoryToEdit?.id)) {
      setError(`"${trimmed}" already exists under ${parentCategory.name}.`);
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await onSave({
        name: trimmed,
        icon: selectedIcon || undefined,
        color: parentCategory.color,
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save subcategory. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Subcategory' : 'Add Subcategory'}
      subtitle={`Nested under "${parentCategory.name}" (${isExpense ? 'Expense' : 'Income'})`}
    >
      <form onSubmit={handleSubmit} data-ui-v2="" className="space-y-4">
        {/* Parent Context */}
        <div className="p-3.5 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
              style={{
                backgroundColor: `${parentHex}18`,
                borderColor: `${parentHex}50`,
                color: parentHex,
              }}
            >
              <ParentIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] uppercase font-semibold text-[var(--color-text-dim)] block tracking-wider">
                Parent Category
              </span>
              <span className="text-sm font-semibold text-[var(--color-text-primary)] truncate block">
                {parentCategory.name}
              </span>
            </div>
          </div>
          <span className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-muted)] shrink-0">
            {isExpense ? 'Expense' : 'Income'}
          </span>
        </div>

        {/* Subcategory Name */}
        <div>
          <label
            htmlFor="subcategory-form-name"
            className="block text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-1.5"
          >
            Subcategory Name <span className="text-[var(--color-negative)]">*</span>
          </label>
          <input
            id="subcategory-form-name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(null);
            }}
            placeholder={
              isExpense
                ? 'e.g., Lunch, Fuel, Electricity, Subscriptions'
                : 'e.g., Monthly Salary, Bonus, Consulting, Dividend'
            }
            maxLength={50}
            autoFocus
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] transition-colors"
          />
          {error && (
            <p role="alert" className="text-xs text-[var(--color-negative)] mt-1.5">
              {error}
            </p>
          )}
        </div>

        {/* Optional Custom Icon */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider">
              Optional Icon Emblem
            </span>
            <span className="text-[11px] text-[var(--color-text-dim)]">Defaults to parent</span>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-40 overflow-y-auto pr-1">
            {CATEGORY_ICONS.slice(0, 24).map((item) => {
              const IconComp = item.icon;
              const isSelected = selectedIcon === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-label={`Select subcategory icon ${item.label}`}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedIcon(isSelected ? '' : item.key)}
                  className={`min-h-[48px] p-2 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                      : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                  }`}
                >
                  <IconComp className="w-3.5 h-3.5" />
                  <span className="text-[9px] truncate w-full text-center">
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
            className="min-h-[44px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="af-btn-primary min-h-[44px] px-5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? 'Saving…' : isEditing ? 'Save Changes' : 'Add Subcategory'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
