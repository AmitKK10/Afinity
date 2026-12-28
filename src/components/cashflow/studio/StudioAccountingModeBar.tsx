import React from 'react';
import { Eye, Link2 } from 'lucide-react';
import type { BalanceImpactMode } from '../../../types';
import { cn } from '../../../utils/cn';

interface StudioAccountingModeBarProps {
  idPrefix?: string;
  mode: BalanceImpactMode;
  onChange: (mode: BalanceImpactMode) => void;
  disabled?: boolean;
  lockedReason?: string;
}

/**
 * Explicit, transparent selector distinguishing Tracking-Only entries (₹0 live balance impact)
 * from Linked Accounting entries (updates live account/card balances atomically).
 */
export const StudioAccountingModeBar: React.FC<StudioAccountingModeBarProps> = ({
  idPrefix = 'studio-mode',
  mode,
  onChange,
  disabled = false,
  lockedReason,
}) => {
  return (
    <div className="space-y-1.5" data-ui-v2="true">
      <div className="flex items-center justify-between gap-2">
        <span className="af-editorial-eyebrow text-[var(--color-text-muted)]">
          Accounting Mode
        </span>
        <span className="text-[11px] text-[var(--color-text-dim)]">
          {mode === 'TRACKING_ONLY' ? '₹0 balance change' : 'Updates live balances'}
        </span>
      </div>

      <div
        role="radiogroup"
        aria-label="Accounting Mode"
        className="grid grid-cols-2 p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] gap-1"
      >
        <button
          type="button"
          id={`${idPrefix}-tracking`}
          role="radio"
          aria-checked={mode === 'TRACKING_ONLY'}
          disabled={disabled}
          onClick={() => onChange('TRACKING_ONLY')}
          className={cn(
            'min-h-[40px] px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50',
            mode === 'TRACKING_ONLY'
              ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] border border-[var(--color-border-default)]'
              : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-transparent'
          )}
        >
          <Eye className="w-3.5 h-3.5 shrink-0" style={{ color: mode === 'TRACKING_ONLY' ? 'var(--color-warning)' : undefined }} />
          <span>Tracking Only</span>
        </button>

        <button
          type="button"
          id={`${idPrefix}-linked`}
          role="radio"
          aria-checked={mode === 'LINKED_ACCOUNTING'}
          disabled={disabled}
          onClick={() => onChange('LINKED_ACCOUNTING')}
          className={cn(
            'min-h-[40px] px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50',
            mode === 'LINKED_ACCOUNTING'
              ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] border border-[var(--color-border-default)]'
              : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-transparent'
          )}
        >
          <Link2 className="w-3.5 h-3.5 shrink-0" style={{ color: mode === 'LINKED_ACCOUNTING' ? 'var(--color-positive)' : undefined }} />
          <span>Linked Accounting</span>
        </button>
      </div>

      {lockedReason && (
        <p className="text-[11px] text-[var(--color-text-dim)]">{lockedReason}</p>
      )}
    </div>
  );
};
