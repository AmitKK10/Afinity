import React from 'react';
import { cn } from '../../utils/cn';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'emerald' | 'blue' | 'cyan' | 'gold' | 'coral' | 'slate' | 'outline' | 'success' | 'purple' | 'rose' | 'amber' | 'danger' | 'default' | 'warning';
  size?: 'sm' | 'md';
  className?: string;
  id?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'slate',
  size = 'md',
  className,
  id,
}) => {
  const variantStyles = {
    default: 'bg-[var(--color-bg-pill)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]',
    warning: 'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-[var(--color-warning-border)]',
    emerald: 'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]',
    success: 'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]',
    purple: 'bg-purple-500/12 text-purple-300 border-purple-500/25',
    blue: 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border-[var(--color-info-border)]',
    cyan: 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border-[var(--color-info-border)]',
    gold: 'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-[var(--color-warning-border)]',
    coral: 'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]',
    rose: 'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]',
    danger: 'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]',
    amber: 'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-[var(--color-warning-border)]',
    slate: 'bg-[var(--color-bg-pill)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]',
    outline: 'bg-transparent text-[var(--color-text-secondary)] border-[var(--color-border-default)]',
  };

  const sizeStyles = {
    sm: 'text-[10px] px-2 py-0.5 font-medium',
    md: 'text-xs px-2.5 py-0.5 font-semibold',
  };

  return (
    <span
      id={id}
      className={cn(
        'inline-flex items-center gap-1 rounded-md border whitespace-nowrap select-none font-heading',
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
    >
      {children}
    </span>
  );
};
