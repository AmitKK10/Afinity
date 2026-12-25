import React from 'react';
import { LucideIcon, PlusCircle } from 'lucide-react';
import { cn } from '../../utils/cn';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  actionText?: string;
  onAction?: () => void;
  className?: string;
  id?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon = PlusCircle,
  title,
  description,
  actionText,
  onAction,
  className,
  id,
}) => {
  return (
    <div
      id={id}
      data-ui-v2=""
      className={cn(
        'af-card-subtle flex flex-col items-center justify-center p-8 sm:p-12 text-center border-dashed my-4',
        className
      )}
    >
      <div className="w-12 h-12 rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-info-border)] flex items-center justify-center text-[var(--color-accent-primary-hover)] mb-4">
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>

      <h3 className="text-base sm:text-lg font-semibold text-[var(--color-text-primary)] font-heading tracking-tight">
        {title}
      </h3>

      <p className="text-xs sm:text-sm text-[var(--color-text-muted)] max-w-sm mt-1.5 mb-6 leading-relaxed">
        {description}
      </p>

      {actionText && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="af-btn-primary inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold cursor-pointer font-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
        >
          <PlusCircle className="w-4 h-4" aria-hidden="true" />
          <span>{actionText}</span>
        </button>
      )}
    </div>
  );
};
