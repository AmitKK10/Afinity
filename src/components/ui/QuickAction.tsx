import React from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '../../utils/cn';

interface QuickActionProps {
  label: string;
  sublabel?: string;
  icon: LucideIcon;
  iconColor?: 'blue' | 'emerald' | 'gold' | 'coral' | 'purple' | 'cyan';
  onClick: () => void;
  variant?: 'card' | 'pill' | 'compact';
  badge?: string;
  className?: string;
  id?: string;
}

const ICON_TONE_STYLES: Record<NonNullable<QuickActionProps['iconColor']>, string> = {
  blue: 'bg-[var(--color-info-soft)] text-[var(--color-info)] border-[var(--color-info-border)]',
  emerald:
    'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]',
  gold:
    'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-[var(--color-warning-border)]',
  coral:
    'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]',
  purple:
    'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border-[var(--color-border-highlight)]',
  cyan:
    'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border-[var(--color-info-border)]',
};

export const QuickAction: React.FC<QuickActionProps> = ({
  label,
  sublabel,
  icon: Icon,
  iconColor = 'blue',
  onClick,
  variant = 'card',
  badge,
  className,
  id,
}) => {
  if (variant === 'pill') {
    return (
      <button
        id={id}
        data-ui-v2=""
        type="button"
        onClick={onClick}
        className={cn(
          'group inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] hover:border-[var(--color-border-strong)] transition-all text-xs font-semibold text-[var(--color-text-primary)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] cursor-pointer shadow-[var(--shadow-sm)]',
          className
        )}
      >
        <span className={cn('p-1.5 rounded-lg border transition-colors', ICON_TONE_STYLES[iconColor])}>
          <Icon className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
        <span>{label}</span>
      </button>
    );
  }

  if (variant === 'compact') {
    return (
      <button
        id={id}
        data-ui-v2=""
        type="button"
        onClick={onClick}
        className={cn(
          'group relative flex items-center gap-2.5 min-h-[48px] px-3 py-2.5 rounded-xl bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)] transition-all text-left active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] cursor-pointer w-full',
          className
        )}
      >
        <span className={cn('p-2 rounded-lg border shrink-0', ICON_TONE_STYLES[iconColor])}>
          <Icon className="w-4 h-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold text-[var(--color-text-primary)] truncate font-heading">
            {label}
          </span>
          {sublabel && (
            <span className="block text-[10px] text-[var(--color-text-muted)] truncate">
              {sublabel}
            </span>
          )}
        </span>
      </button>
    );
  }

  return (
    <button
      id={id}
      data-ui-v2=""
      type="button"
      onClick={onClick}
      className={cn(
        'group relative flex flex-col items-center justify-center min-h-[88px] p-3.5 sm:p-4 rounded-[var(--card-radius)] bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)] transition-all duration-200 text-center active:scale-[0.97] shadow-[var(--shadow-sm)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] cursor-pointer w-full',
        className
      )}
    >
      {badge && (
        <span className="absolute top-2 right-2 text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border border-[var(--color-info-border)]">
          {badge}
        </span>
      )}
      <div
        className={cn(
          'p-2.5 rounded-xl border mb-2 transition-transform duration-200 group-hover:scale-105',
          ICON_TONE_STYLES[iconColor]
        )}
      >
        <Icon className="w-5 h-5" aria-hidden="true" />
      </div>
      <span className="text-xs font-semibold text-[var(--color-text-primary)] transition-colors font-heading">
        {label}
      </span>
      {sublabel && (
        <span className="text-[10px] text-[var(--color-text-muted)] mt-0.5 font-normal">
          {sublabel}
        </span>
      )}
    </button>
  );
};
