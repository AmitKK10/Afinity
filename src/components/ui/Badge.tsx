import React from 'react';
import { cn } from '../../utils/cn';

export interface BadgeProps {
  children: React.ReactNode;
  variant?:
    | 'emerald'
    | 'blue'
    | 'cyan'
    | 'gold'
    | 'coral'
    | 'slate'
    | 'outline'
    | 'success'
    | 'purple'
    | 'rose'
    | 'amber'
    | 'danger'
    | 'default'
    | 'warning'
    | 'info';
  size?: 'sm' | 'md';
  dot?: boolean;
  className?: string;
  id?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'slate',
  size = 'md',
  dot = false,
  className,
  id,
}) => {
  const variantStyles: Record<NonNullable<BadgeProps['variant']>, string> = {
    default:
      'bg-[var(--color-bg-pill)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]',
    slate:
      'bg-[var(--color-bg-pill)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]',
    outline:
      'bg-transparent text-[var(--color-text-secondary)] border-[var(--color-border-default)]',
    emerald:
      'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]',
    success:
      'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]',
    blue:
      'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border-[var(--color-info-border)]',
    cyan:
      'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border-[var(--color-info-border)]',
    info:
      'bg-[var(--color-info-soft)] text-[var(--color-info)] border-[var(--color-info-border)]',
    purple:
      'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border-[var(--color-border-highlight)]',
    gold:
      'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-[var(--color-warning-border)]',
    amber:
      'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-[var(--color-warning-border)]',
    warning:
      'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-[var(--color-warning-border)]',
    coral:
      'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]',
    rose:
      'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]',
    danger:
      'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]',
  };

  const sizeStyles = {
    sm: 'text-[10px] px-2 py-0.5 font-medium leading-tight',
    md: 'text-xs px-2.5 py-0.5 font-semibold leading-snug',
  };

  return (
    <span
      id={id}
      data-ui-v2=""
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border whitespace-nowrap select-none font-heading',
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
    >
      {dot && (
        <span
          aria-hidden="true"
          className="w-1.5 h-1.5 rounded-full bg-current shrink-0"
        />
      )}
      {children}
    </span>
  );
};
