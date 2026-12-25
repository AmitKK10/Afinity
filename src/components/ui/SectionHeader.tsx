import React from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '../../utils/cn';

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  actionText?: string;
  onActionClick?: () => void;
  className?: string;
  id?: string;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  badge,
  actionText,
  onActionClick,
  className,
  id,
}) => {
  return (
    <div
      id={id}
      data-ui-v2=""
      className={cn('flex items-center justify-between gap-4 mb-3 sm:mb-4', className)}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h2
            className="af-type-section"
            style={{ color: 'var(--color-text-primary)' }}
          >
            {title}
          </h2>
          {badge}
        </div>
        {subtitle && (
          <p
            className="text-xs sm:text-[13px] mt-0.5 font-normal"
            style={{ color: 'var(--color-text-muted)' }}
          >
            {subtitle}
          </p>
        )}
      </div>

      {actionText && (
        <button
          type="button"
          onClick={onActionClick}
          className="inline-flex items-center gap-1 text-xs font-semibold transition-colors min-h-[36px] py-1.5 px-2.5 rounded-lg hover:bg-[var(--color-accent-primary-soft)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] cursor-pointer whitespace-nowrap shrink-0"
          style={{ color: 'var(--color-accent-primary-hover)' }}
        >
          <span>{actionText}</span>
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};
