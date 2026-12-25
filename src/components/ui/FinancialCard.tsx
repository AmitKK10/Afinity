import React from 'react';
import { cn } from '../../utils/cn';
import { CardShimmer } from './Effects';

export type FinancialCardVariant =
  | 'default'
  | 'standard'
  | 'surface'
  | 'elevated'
  | 'glass'
  | 'highlight'
  | 'gradient'
  | 'hero'
  | 'interactive'
  | 'compactMetric'
  | 'progress'
  | 'transaction'
  | 'status';

export interface FinancialCardProps {
  children?: React.ReactNode;
  className?: string;
  variant?: FinancialCardVariant;
  padding?: string;
  onClick?: () => void;
  hoverEffect?: boolean;
  glow?: 'blue' | 'emerald' | 'gold' | 'none';
  metallicSheen?: boolean;
  shimmer?: boolean;
  id?: string;
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  ariaLabel?: string;
}

const VARIANT_CLASSES: Record<FinancialCardVariant, string> = {
  default: 'af-card',
  standard: 'af-card',
  surface: 'af-card',
  elevated: 'af-card-elevated',
  glass: 'af-glass rounded-[var(--card-radius)]',
  highlight: 'af-card af-gradient-border',
  gradient: 'af-hero',
  hero: 'af-hero',
  interactive:
    'af-card cursor-pointer hover:border-[var(--color-border-strong)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]',
  compactMetric: 'af-card-subtle p-3.5',
  progress: 'af-card',
  transaction:
    'af-card hover:bg-[var(--color-bg-hover)] hover:border-[var(--color-border-strong)] transition-colors',
  status: 'af-card-elevated border-l-[3px] border-l-[var(--color-accent-primary)]',
};

const GLOW_SHADOWS: Record<string, string | undefined> = {
  blue: 'var(--shadow-glow)',
  emerald: '0 0 28px color-mix(in srgb, var(--color-positive) 22%, transparent)',
  gold: '0 0 28px color-mix(in srgb, var(--color-warning) 22%, transparent)',
  none: undefined,
};

export const FinancialCard: React.FC<FinancialCardProps> = ({
  children,
  className,
  variant = 'surface',
  padding,
  onClick,
  hoverEffect = false,
  glow = 'none',
  metallicSheen = false,
  shimmer = false,
  id,
  title,
  subtitle,
  icon,
  action,
  ariaLabel,
}) => {
  const isInteractive = Boolean(onClick) || variant === 'interactive';
  const showSheen = metallicSheen || variant === 'hero' || variant === 'gradient';
  const showShimmer = shimmer || variant === 'hero' || variant === 'gradient';
  const defaultPadding =
    variant === 'compactMetric'
      ? 'p-3.5'
      : variant === 'transaction'
      ? 'p-3.5 sm:p-4'
      : 'p-4 sm:p-5';

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!onClick) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  };

  return (
    <div
      id={id}
      data-ui-v2=""
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={ariaLabel}
      onClick={onClick}
      onKeyDown={onClick ? handleKeyDown : undefined}
      style={GLOW_SHADOWS[glow] ? { boxShadow: GLOW_SHADOWS[glow] } : undefined}
      className={cn(
        'relative overflow-hidden transition-all duration-200',
        padding || defaultPadding,
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.surface,
        showSheen && 'af-metallic-sheen',
        hoverEffect &&
          'cursor-pointer hover:border-[var(--color-border-strong)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.985]',
        isInteractive && 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]',
        className
      )}
    >
      {showShimmer && <CardShimmer />}

      {(title || icon || action) && (
        <div
          className="relative z-[1] flex items-center justify-between gap-3 mb-3.5 pb-3 border-b"
          style={{ borderBottomColor: 'var(--divider)' }}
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
                <p
                  className="text-xs mt-0.5 truncate"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}

      <div className="relative z-[1]">{children}</div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Specialized Coordinated Card Variants                                      */
/* -------------------------------------------------------------------------- */

export interface CompactMetricCardProps {
  label: string;
  value: React.ReactNode;
  delta?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: 'default' | 'positive' | 'negative' | 'warning' | 'accent';
  onClick?: () => void;
  className?: string;
}

export const CompactMetricCard: React.FC<CompactMetricCardProps> = ({
  label,
  value,
  delta,
  icon,
  tone = 'default',
  onClick,
  className,
}) => {
  const toneBorder: Record<string, string> = {
    default: 'var(--color-border-subtle)',
    positive: 'var(--color-positive-border)',
    negative: 'var(--color-negative-border)',
    warning: 'var(--color-warning-border)',
    accent: 'var(--color-info-border)',
  };

  return (
    <FinancialCard
      variant="compactMetric"
      onClick={onClick}
      hoverEffect={Boolean(onClick)}
      className={cn('flex flex-col gap-1.5 min-w-0', className)}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="af-type-label truncate">{label}</span>
        {icon && (
          <span
            className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border"
            style={{
              backgroundColor: 'var(--color-bg-subtle)',
              borderColor: toneBorder[tone],
              color:
                tone === 'positive'
                  ? 'var(--color-positive)'
                  : tone === 'negative'
                  ? 'var(--color-negative)'
                  : tone === 'warning'
                  ? 'var(--color-warning)'
                  : tone === 'accent'
                  ? 'var(--color-accent-primary-hover)'
                  : 'var(--color-text-secondary)',
            }}
          >
            {icon}
          </span>
        )}
      </div>
      <div className="af-type-card-amount text-[var(--color-text-primary)] truncate">{value}</div>
      {delta && <div className="text-xs text-[var(--color-text-muted)] truncate">{delta}</div>}
    </FinancialCard>
  );
};

export interface ProgressCardProps {
  title: string;
  subtitle?: string;
  valueLabel: string;
  targetLabel?: string;
  progressBar: React.ReactNode;
  icon?: React.ReactNode;
  status?: React.ReactNode;
  onClick?: () => void;
  className?: string;
}

export const ProgressCard: React.FC<ProgressCardProps> = ({
  title,
  subtitle,
  valueLabel,
  targetLabel,
  progressBar,
  icon,
  status,
  onClick,
  className,
}) => (
  <FinancialCard
    variant="progress"
    onClick={onClick}
    hoverEffect={Boolean(onClick)}
    className={cn('space-y-3', className)}
  >
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        {icon && (
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-[var(--color-accent-primary-soft)] border border-[var(--color-info-border)] text-[var(--color-accent-primary-hover)]">
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)] truncate">
            {title}
          </h4>
          {subtitle && (
            <p className="text-xs text-[var(--color-text-muted)] truncate mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>
      {status && <div className="shrink-0">{status}</div>}
    </div>

    <div className="flex items-baseline justify-between gap-2 tabular-nums">
      <span className="text-lg font-bold font-heading text-[var(--color-text-primary)]">
        {valueLabel}
      </span>
      {targetLabel && (
        <span className="text-xs text-[var(--color-text-muted)]">{targetLabel}</span>
      )}
    </div>

    {progressBar}
  </FinancialCard>
);

export interface TransactionCardProps {
  title: string;
  subtitle?: string;
  amount: React.ReactNode;
  meta?: React.ReactNode;
  icon?: React.ReactNode;
  iconBgClass?: string;
  onClick?: () => void;
  className?: string;
}

export const TransactionCard: React.FC<TransactionCardProps> = ({
  title,
  subtitle,
  amount,
  meta,
  icon,
  iconBgClass,
  onClick,
  className,
}) => (
  <FinancialCard
    variant="transaction"
    onClick={onClick}
    className={cn('flex items-center justify-between gap-3 min-h-[64px]', className)}
  >
    <div className="flex items-center gap-3 min-w-0 flex-1">
      {icon && (
        <div
          className={cn(
            'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)]',
            iconBgClass
          )}
        >
          {icon}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-[var(--color-text-primary)] truncate leading-snug">
          {title}
        </p>
        {subtitle && (
          <p className="text-xs text-[var(--color-text-muted)] truncate mt-0.5">{subtitle}</p>
        )}
      </div>
    </div>

    <div className="text-right shrink-0 flex flex-col items-end gap-0.5 tabular-nums">
      <div>{amount}</div>
      {meta && <div className="text-[11px] text-[var(--color-text-muted)]">{meta}</div>}
    </div>
  </FinancialCard>
);

export interface StatusCardProps {
  title: string;
  message: string;
  tone?: 'info' | 'positive' | 'warning' | 'negative';
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export const StatusCard: React.FC<StatusCardProps> = ({
  title,
  message,
  tone = 'info',
  icon,
  action,
  className,
}) => {
  const toneStyles: Record<string, { border: string; iconBg: string; text: string }> = {
    info: {
      border: 'var(--color-info)',
      iconBg: 'var(--color-info-soft)',
      text: 'var(--color-info)',
    },
    positive: {
      border: 'var(--color-positive)',
      iconBg: 'var(--color-positive-soft)',
      text: 'var(--color-positive)',
    },
    warning: {
      border: 'var(--color-warning)',
      iconBg: 'var(--color-warning-soft)',
      text: 'var(--color-warning)',
    },
    negative: {
      border: 'var(--color-negative)',
      iconBg: 'var(--color-negative-soft)',
      text: 'var(--color-negative)',
    },
  };

  const styles = toneStyles[tone];

  return (
    <div
      data-ui-v2=""
      style={{ borderLeftColor: styles.border }}
      className={cn(
        'af-card-elevated border-l-[3px] p-4 flex items-start gap-3 justify-between',
        className
      )}
    >
      <div className="flex items-start gap-3 min-w-0">
        {icon && (
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border border-[var(--color-border-subtle)]"
            style={{ backgroundColor: styles.iconBg, color: styles.text }}
          >
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
            {title}
          </h4>
          <p className="text-xs text-[var(--color-text-secondary)] mt-0.5 leading-relaxed">
            {message}
          </p>
        </div>
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  );
};
