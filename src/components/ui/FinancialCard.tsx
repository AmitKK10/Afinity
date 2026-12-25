import React from 'react';
import { cn } from '../../utils/cn';

interface FinancialCardProps {
  children?: React.ReactNode;
  className?: string;
  variant?: 'surface' | 'elevated' | 'glass' | 'highlight' | 'gradient' | 'default';
  padding?: string;
  onClick?: () => void;
  hoverEffect?: boolean;
  glow?: 'blue' | 'emerald' | 'gold' | 'none';
  id?: string;
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

export const FinancialCard: React.FC<FinancialCardProps> = ({
  children,
  className,
  variant = 'surface',
  padding,
  onClick,
  hoverEffect = false,
  id,
  title,
  subtitle,
  icon,
  action,
}) => {
  const variantStyles: Record<string, string> = {
    default: 'af-card',
    surface: 'af-card',
    elevated: 'af-card shadow-[var(--card-shadow-elevated)]',
    glass: 'af-card backdrop-blur-xl',
    highlight: 'af-card border-[var(--color-info-border)]',
    gradient: 'af-hero',
  };

  return (
    <div
      id={id}
      onClick={onClick}
      className={cn(
        'relative transition-all duration-200',
        padding ? padding : 'p-4 sm:p-5',
        variantStyles[variant] || variantStyles.surface,
        hoverEffect &&
          'cursor-pointer hover:border-[var(--color-border-strong)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99]',
        onClick && 'cursor-pointer',
        className
      )}
    >
      {(title || icon || action) && (
        <div
          className="flex items-center justify-between gap-3 mb-4 pb-3 border-b"
          style={{ borderBottomColor: 'var(--color-border-subtle)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {icon && <div className="shrink-0">{icon}</div>}
            <div className="min-w-0">
              {title && (
                <h4
                  className="text-sm font-semibold font-heading truncate"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  {title}
                </h4>
              )}
              {subtitle && (
                <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--color-text-muted)' }}>
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </div>
  );
};
