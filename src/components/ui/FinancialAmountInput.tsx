import React, { useCallback } from 'react';
import { cn } from '../../utils/cn';

export interface FinancialAmountInputProps {
  id?: string;
  name?: string;
  value: string | number;
  onChange: (value: string) => void;
  allowNegative?: boolean;
  currencySymbol?: string | null;
  placeholder?: string;
  required?: boolean;
  autoFocus?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
  inputClassName?: string;
  showSignToggle?: boolean;
  min?: number;
  max?: number;
  onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
  onFocus?: (e: React.FocusEvent<HTMLInputElement>) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  ariaLabel?: string;
}

/**
 * Robust Financial & Numeric Input Component.
 *
 * - Supports negative numbers (-500, -1000.50) without browser clearing or input freezing.
 * - Works smoothly on Mobile keyboards (Android Gboard, iOS Safari) and Desktop.
 * - Sanitizes pasted & typed input to valid signed decimal numbers.
 * - Uses 16px+ font size to prevent unwanted mobile browser zoom.
 * - Provides an intuitive '±' sign toggle button with comfortable touch target.
 */
export const FinancialAmountInput: React.FC<FinancialAmountInputProps> = ({
  id,
  name,
  value,
  onChange,
  allowNegative = true,
  currencySymbol = '₹',
  placeholder = '0',
  required = false,
  autoFocus = false,
  disabled = false,
  readOnly = false,
  className = '',
  inputClassName = '',
  showSignToggle = true,
  min,
  max,
  onBlur,
  onFocus,
  onKeyDown,
  ariaLabel,
}) => {
  const stringValue = value === undefined || value === null ? '' : String(value);
  const isNegative = stringValue.startsWith('-');

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      let raw = e.target.value;

      // Normalize unicode dashes/minuses from various keyboards or copy-paste
      raw = raw.replace(/[−–—]/g, '-');

      if (raw === '') {
        onChange('');
        return;
      }

      if (allowNegative && raw === '-') {
        onChange('-');
        return;
      }

      if (allowNegative && raw.includes('-') && !raw.startsWith('-')) {
        const cleanDigits = raw.replace(/-/g, '');
        raw = '-' + cleanDigits;
      }

      const regex = allowNegative ? /^-?\d*\.?\d*$/ : /^\d*\.?\d*$/;

      if (regex.test(raw)) {
        if (raw !== '-' && !raw.endsWith('.')) {
          const num = parseFloat(raw);
          if (!Number.isNaN(num)) {
            if (min !== undefined && num < min) {
              if (min >= 0 && num < 0) return;
            }
            if (max !== undefined && num > max) {
              return;
            }
          }
        }
        onChange(raw);
      }
    },
    [allowNegative, min, max, onChange]
  );

  const handleToggleSign = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!allowNegative || disabled || readOnly) return;

      if (!stringValue || stringValue === '0' || stringValue === '0.00') {
        onChange('-');
        return;
      }

      if (stringValue === '-') {
        onChange('');
        return;
      }

      if (stringValue.startsWith('-')) {
        onChange(stringValue.slice(1));
      } else {
        onChange('-' + stringValue);
      }
    },
    [allowNegative, disabled, readOnly, stringValue, onChange]
  );

  return (
    <div data-ui-v2="" className={cn('relative flex items-center w-full', className)}>
      {currencySymbol && (
        <span
          aria-hidden="true"
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] font-semibold tabular-nums text-base pointer-events-none select-none z-10"
        >
          {currencySymbol}
        </span>
      )}

      <input
        id={id}
        name={name}
        type="text"
        inputMode={allowNegative ? 'text' : 'decimal'}
        autoComplete="off"
        autoCorrect="off"
        spellCheck="false"
        required={required}
        autoFocus={autoFocus}
        disabled={disabled}
        readOnly={readOnly}
        placeholder={placeholder}
        value={stringValue}
        onChange={handleInputChange}
        onBlur={onBlur}
        onFocus={onFocus}
        onKeyDown={onKeyDown}
        aria-label={ariaLabel || name || placeholder}
        className={cn(
          'af-input w-full min-h-[48px] py-2.5 rounded-xl tabular-nums text-base sm:text-lg font-semibold',
          currencySymbol ? 'pl-8' : 'pl-3.5',
          allowNegative && showSignToggle ? 'pr-14' : 'pr-3.5',
          isNegative &&
            'text-[var(--color-negative)] border-[var(--color-negative-border)] focus:border-[var(--color-negative)]',
          inputClassName
        )}
      />

      {allowNegative && showSignToggle && !readOnly && !disabled && (
        <button
          type="button"
          onClick={handleToggleSign}
          title={isNegative ? 'Switch to positive (+)' : 'Switch to negative (-)'}
          aria-label="Toggle positive/negative sign"
          tabIndex={-1}
          className={cn(
            'absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] px-2 rounded-lg text-sm font-semibold tabular-nums transition-colors select-none cursor-pointer flex items-center justify-center border',
            isNegative
              ? 'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]'
              : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)]'
          )}
        >
          {isNegative ? '−' : '±'}
        </button>
      )}
    </div>
  );
};
