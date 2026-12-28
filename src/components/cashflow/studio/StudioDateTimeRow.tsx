import React from 'react';
import { Calendar } from 'lucide-react';
import { getLocalTodayDate, getLocalYesterdayDate } from '../../../utils/transactionStudio';
import { cn } from '../../../utils/cn';

interface StudioDateTimeRowProps {
  id?: string;
  label?: string;
  value: string;
  onChange: (nextDate: string) => void;
  disabled?: boolean;
  required?: boolean;
  rightElement?: React.ReactNode;
}

export const StudioDateTimeRow: React.FC<StudioDateTimeRowProps> = ({
  id = 'studio-date-input',
  label = 'Date',
  value,
  onChange,
  disabled = false,
  required = true,
  rightElement,
}) => {
  const today = getLocalTodayDate();
  const yesterday = getLocalYesterdayDate();

  return (
    <div className="space-y-1.5" data-ui-v2="true">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <label
          htmlFor={id}
          className="af-editorial-eyebrow text-[var(--color-text-muted)] inline-flex items-center gap-1.5"
        >
          <Calendar className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" aria-hidden="true" />
          <span>{label}{required ? ' *' : ''}</span>
        </label>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(today)}
            className={cn(
              'min-h-[28px] px-2 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap',
              value === today
                ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
            )}
          >
            Today
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(yesterday)}
            className={cn(
              'min-h-[28px] px-2 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap',
              value === yesterday
                ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
            )}
          >
            Yesterday
          </button>
        </div>
      </div>

      <div className={cn('grid gap-2.5', rightElement ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1')}>
        <input
          id={id}
          type="date"
          required={required}
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-base sm:text-sm font-medium text-[var(--color-text-primary)] af-tabular-num cursor-pointer"
        />
        {rightElement}
      </div>
    </div>
  );
};
