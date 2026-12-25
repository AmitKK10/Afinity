import React from 'react';
import { Calendar, Check } from 'lucide-react';
import { cn } from '../../utils/cn';

/* --- Segmented Control --- */
export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string = string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
  size?: 'sm' | 'md';
}

export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  ariaLabel = 'View selector',
  className,
  size = 'md',
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      data-ui-v2=""
      className={cn(
        'inline-flex items-center gap-1 p-1 rounded-[var(--radius-control)] border w-full overflow-x-auto no-scrollbar',
        'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)]',
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={opt.disabled}
            data-ui-v2=""
            onClick={() => onChange(opt.value)}
            className={cn(
              'flex-1 inline-flex items-center justify-center gap-1.5 rounded-[calc(var(--radius-control)-4px)] font-heading font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 disabled:opacity-45 disabled:cursor-not-allowed',
              size === 'sm' ? 'min-h-[36px] px-2.5 text-xs' : 'min-h-[40px] px-3 text-xs sm:text-sm',
              active
                ? 'bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)] border border-[var(--color-border-default)] shadow-[var(--shadow-sm)]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-transparent'
            )}
          >
            {opt.icon && <span className="shrink-0 flex items-center">{opt.icon}</span>}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* --- Interactive Filter Chip --- */
export interface FilterChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  count?: number;
  icon?: React.ReactNode;
}

export const FilterChip: React.FC<FilterChipProps> = ({
  active = false,
  count,
  icon,
  children,
  className,
  type = 'button',
  ...props
}) => (
  <button
    type={type}
    data-ui-v2=""
    aria-pressed={active}
    className={cn(
      'inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-[var(--radius-control)] border text-xs font-semibold font-heading whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 active:scale-[0.97] disabled:opacity-50 disabled:cursor-not-allowed',
      active
        ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border-[var(--color-border-highlight)]'
        : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] hover:text-[var(--color-text-primary)]',
      className
    )}
    {...props}
  >
    {icon && <span className="shrink-0 flex items-center">{icon}</span>}
    <span>{children}</span>
    {count !== undefined && (
      <span className="tabular-nums text-[11px] opacity-80">{count}</span>
    )}
  </button>
);

/* --- Accessible Switch --- */
export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
}

export const Switch: React.FC<SwitchProps> = ({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  id,
  className,
}) => (
  <div className={cn('flex items-center justify-between gap-3', className)}>
    {(label || description) && (
      <div className="min-w-0">
        {label && (
          <label
            htmlFor={id}
            className="block text-sm font-semibold text-[var(--color-text-primary)] cursor-pointer"
          >
            {label}
          </label>
        )}
        {description && (
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5 leading-snug">
            {description}
          </p>
        )}
      </div>
    )}
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label || 'Toggle switch'}
      disabled={disabled}
      data-ui-v2=""
      onClick={() => !disabled && onChange(!checked)}
      className={cn(
        'relative inline-flex h-7 w-12 items-center rounded-full border shrink-0 transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]',
        checked
          ? 'bg-[var(--color-accent-primary)] border-[var(--color-accent-primary)]'
          : 'bg-[var(--color-bg-pill)] border-[var(--color-border-strong)]'
      )}
    >
      <span
        className={cn(
          'inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-150',
          checked ? 'translate-x-6' : 'translate-x-1'
        )}
      />
    </button>
  </div>
);

/* --- Checkbox --- */
export interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
}

export const Checkbox: React.FC<CheckboxProps> = ({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  id,
  className,
}) => (
  <label
    htmlFor={id}
    data-ui-v2=""
    className={cn(
      'flex items-start gap-3 min-h-[44px] py-1.5 select-none cursor-pointer',
      disabled && 'opacity-50 cursor-not-allowed',
      className
    )}
  >
    <input
      id={id}
      type="checkbox"
      checked={checked}
      disabled={disabled}
      onChange={(e) => onChange(e.target.checked)}
      className="sr-only"
    />
    <span
      aria-hidden="true"
      className={cn(
        'mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors duration-150',
        checked
          ? 'bg-[var(--color-accent-primary)] border-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
          : 'bg-[var(--color-bg-input)] border-[var(--color-border-strong)]'
      )}
    >
      {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
    </span>
    {(label || description) && (
      <span className="min-w-0">
        {label && (
          <span className="block text-sm font-medium text-[var(--color-text-primary)] leading-snug">
            {label}
          </span>
        )}
        {description && (
          <span className="block text-xs text-[var(--color-text-muted)] mt-0.5 leading-snug">
            {description}
          </span>
        )}
      </span>
    )}
  </label>
);

/* --- Radio Control --- */
export interface RadioControlProps {
  name: string;
  checked: boolean;
  onChange: () => void;
  label: string;
  description?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
}

export const RadioControl: React.FC<RadioControlProps> = ({
  name,
  checked,
  onChange,
  label,
  description,
  disabled = false,
  id,
  className,
}) => (
  <label
    htmlFor={id}
    data-ui-v2=""
    className={cn(
      'flex items-start gap-3 min-h-[44px] py-1.5 select-none cursor-pointer',
      disabled && 'opacity-50 cursor-not-allowed',
      className
    )}
  >
    <input
      id={id}
      name={name}
      type="radio"
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      className="sr-only"
    />
    <span
      aria-hidden="true"
      className={cn(
        'mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors duration-150',
        checked
          ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-primary-soft)]'
          : 'border-[var(--color-border-strong)] bg-[var(--color-bg-input)]'
      )}
    >
      {checked && (
        <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-accent-primary)]" />
      )}
    </span>
    <span className="min-w-0">
      <span className="block text-sm font-medium text-[var(--color-text-primary)] leading-snug">
        {label}
      </span>
      {description && (
        <span className="block text-xs text-[var(--color-text-muted)] mt-0.5 leading-snug">
          {description}
        </span>
      )}
    </span>
  </label>
);

/* --- Horizontal Date Selector --- */
export interface DateSelectorItem {
  value: string;
  label: string;
  sublabel?: string;
}

export interface DateSelectorProps {
  items: ReadonlyArray<DateSelectorItem>;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  ariaLabel?: string;
}

export const DateSelector: React.FC<DateSelectorProps> = ({
  items,
  value,
  onChange,
  className,
  ariaLabel = 'Select date period',
}) => (
  <div
    role="listbox"
    aria-label={ariaLabel}
    data-ui-v2=""
    className={cn('flex items-center gap-2 overflow-x-auto no-scrollbar pb-1', className)}
  >
    {items.map((item) => {
      const active = item.value === value;
      return (
        <button
          key={item.value}
          type="button"
          role="option"
          aria-selected={active}
          data-ui-v2=""
          onClick={() => onChange(item.value)}
          className={cn(
            'min-w-[58px] min-h-[54px] px-3 py-2 rounded-[var(--radius-control)] border flex flex-col items-center justify-center shrink-0 cursor-pointer transition-all duration-150 tabular-nums',
            active
              ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] border-[var(--color-accent-primary)] shadow-[var(--shadow-sm)]'
              : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)]'
          )}
        >
          {item.sublabel ? (
            <span className="text-[11px] opacity-80 font-medium">{item.sublabel}</span>
          ) : (
            <Calendar className="w-3 h-3 opacity-70 mb-0.5" aria-hidden="true" />
          )}
          <span className="text-xs font-bold font-heading">{item.label}</span>
        </button>
      );
    })}
  </div>
);
