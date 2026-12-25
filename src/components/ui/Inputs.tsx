import React from 'react';
import { AlertCircle, ChevronDown, Search, X } from 'lucide-react';
import { cn } from '../../utils/cn';

/* --- Form Field Wrapper --- */
export interface FormFieldProps {
  id?: string;
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

export const FormField: React.FC<FormFieldProps> = ({
  id,
  label,
  hint,
  error,
  required,
  children,
  className,
}) => (
  <div data-ui-v2="" className={cn('space-y-1.5 w-full', className)}>
    {(label || hint) && (
      <div className="flex items-baseline justify-between gap-2">
        {label && (
          <label
            htmlFor={id}
            className="text-xs sm:text-[13px] font-semibold font-heading text-[var(--color-text-secondary)]"
          >
            {label}
            {required && (
              <span className="text-[var(--color-negative)] ml-0.5" aria-hidden="true">
                *
              </span>
            )}
          </label>
        )}
        {hint && (
          <span className="text-[11px] text-[var(--color-text-muted)] shrink-0">
            {hint}
          </span>
        )}
      </div>
    )}
    {children}
    {error && <FieldError message={error} />}
  </div>
);

export const FieldError: React.FC<{ message: string; className?: string }> = ({
  message,
  className,
}) => (
  <p
    role="alert"
    data-ui-v2=""
    className={cn(
      'flex items-center gap-1.5 text-xs font-medium text-[var(--color-negative)] pt-0.5',
      className
    )}
  >
    <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
    <span>{message}</span>
  </p>
);

/* --- Text Input --- */
export interface TextInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
  leftIcon?: React.ReactNode;
  rightAdornment?: React.ReactNode;
}

export const TextInput = React.forwardRef<HTMLInputElement, TextInputProps>(
  ({ hasError = false, leftIcon, rightAdornment, className, ...props }, ref) => (
    <div className="relative flex items-center w-full">
      {leftIcon && (
        <span
          aria-hidden="true"
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] pointer-events-none flex items-center"
        >
          {leftIcon}
        </span>
      )}
      <input
        ref={ref}
        data-ui-v2=""
        aria-invalid={hasError || undefined}
        className={cn(
          'af-input w-full py-2.5 text-base font-medium',
          leftIcon ? 'pl-10' : 'pl-3.5',
          rightAdornment ? 'pr-11' : 'pr-3.5',
          hasError && 'border-[var(--color-negative)] focus:border-[var(--color-negative)]',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          className
        )}
        {...props}
      />
      {rightAdornment && (
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center">
          {rightAdornment}
        </div>
      )}
    </div>
  )
);
TextInput.displayName = 'TextInput';

/* --- Search Input --- */
export interface SearchInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  onClear?: () => void;
}

export const SearchInput: React.FC<SearchInputProps> = ({
  value,
  onChange,
  onClear,
  placeholder = 'Search...',
  className,
  ...props
}) => (
  <TextInput
    type="search"
    value={value}
    onChange={(e) => onChange(e.target.value)}
    placeholder={placeholder}
    leftIcon={<Search className="w-4 h-4" />}
    rightAdornment={
      value ? (
        <button
          type="button"
          data-ui-v2=""
          aria-label="Clear search"
          onClick={() => {
            onChange('');
            onClear?.();
          }}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] cursor-pointer transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      ) : undefined
    }
    className={className}
    {...props}
  />
);

/* --- Native Select Control (styled identically across themes) --- */
export interface SelectControlProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export const SelectControl = React.forwardRef<HTMLSelectElement, SelectControlProps>(
  ({ hasError = false, className, children, ...props }, ref) => (
    <div className="relative w-full">
      <select
        ref={ref}
        data-ui-v2=""
        aria-invalid={hasError || undefined}
        className={cn(
          'af-input w-full appearance-none pl-3.5 pr-10 py-2.5 text-base font-medium cursor-pointer',
          hasError && 'border-[var(--color-negative)]',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          className
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="w-4 h-4 text-[var(--color-text-muted)] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
      />
    </div>
  )
);
SelectControl.displayName = 'SelectControl';

/* --- Date Input --- */
export interface DateInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const DateInput = React.forwardRef<HTMLInputElement, DateInputProps>(
  ({ hasError = false, className, ...props }, ref) => (
    <input
      ref={ref}
      type="date"
      data-ui-v2=""
      aria-invalid={hasError || undefined}
      className={cn(
        'af-input w-full px-3.5 py-2.5 text-base font-medium tabular-nums',
        hasError && 'border-[var(--color-negative)]',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        className
      )}
      {...props}
    />
  )
);
DateInput.displayName = 'DateInput';

/* --- Notes / Multiline Field --- */
export interface NotesFieldProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const NotesField = React.forwardRef<HTMLTextAreaElement, NotesFieldProps>(
  ({ hasError = false, className, rows = 3, ...props }, ref) => (
    <textarea
      ref={ref}
      rows={rows}
      data-ui-v2=""
      aria-invalid={hasError || undefined}
      className={cn(
        'af-input w-full px-3.5 py-2.5 text-base leading-relaxed resize-y min-h-[88px]',
        hasError && 'border-[var(--color-negative)]',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        className
      )}
      {...props}
    />
  )
);
NotesField.displayName = 'NotesField';
