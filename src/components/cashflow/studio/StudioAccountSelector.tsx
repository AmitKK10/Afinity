import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Building2,
  Check,
  ChevronRight,
  CreditCard as CreditCardIcon,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import { formatRupee } from '../../../utils/formatters';
import { cn } from '../../../utils/cn';

export type StudioAccountKind = 'bank' | 'cash' | 'wallet' | 'credit_card';

export interface StudioAccountOption {
  key: string; // "type:id"
  type: StudioAccountKind;
  id: string;
  name: string;
  subtitle?: string;
  amount: number; // balance for assets, outstanding for credit cards
  isCredit?: boolean;
  creditLimit?: number;
  disabled?: boolean;
  disabledReason?: string;
}

interface StudioAccountSelectorProps {
  id?: string;
  label: string;
  options: StudioAccountOption[];
  value: string;
  onChange: (key: string) => void;
  recentKeys?: string[];
  disabled?: boolean;
  placeholder?: string;
  showPrivacyNote?: boolean;
  emptyMessage?: string;
  onPickerOpenChange?: (open: boolean) => void;
}

const GROUP_LABELS: Record<StudioAccountKind, string> = {
  bank: 'Bank Accounts',
  cash: 'Physical Cash Vaults',
  wallet: 'Digital Wallets',
  credit_card: 'Credit Cards (Liability)',
};

const GROUP_ORDER: StudioAccountKind[] = ['bank', 'cash', 'wallet', 'credit_card'];

function AccountGlyph({ type, className }: { type: StudioAccountKind; className?: string }) {
  if (type === 'cash') return <Banknote className={className} aria-hidden="true" />;
  if (type === 'wallet') return <Wallet className={className} aria-hidden="true" />;
  if (type === 'credit_card') return <CreditCardIcon className={className} aria-hidden="true" />;
  return <Building2 className={className} aria-hidden="true" />;
}

export const StudioAccountSelector: React.FC<StudioAccountSelectorProps> = ({
  id = 'studio-account-selector',
  label,
  options,
  value,
  onChange,
  recentKeys = [],
  disabled = false,
  placeholder = 'Select account',
  emptyMessage = 'No eligible active accounts available.',
  onPickerOpenChange,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    onPickerOpenChange?.(open);
  }, [open, onPickerOpenChange]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);

  const selected = useMemo(
    () => options.find((o) => o.key === value) || null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.name.toLowerCase().includes(q) ||
        (o.subtitle || '').toLowerCase().includes(q) ||
        GROUP_LABELS[o.type].toLowerCase().includes(q)
    );
  }, [options, query]);

  const grouped = useMemo(() => {
    return GROUP_ORDER.map((type) => ({
      type,
      label: GROUP_LABELS[type],
      items: filtered.filter((o) => o.type === type),
    })).filter((g) => g.items.length > 0);
  }, [filtered]);

  const recentOptions = useMemo(() => {
    if (recentKeys.length === 0) return [];
    const map = new Map(options.map((o) => [o.key, o]));
    return recentKeys
      .map((k) => map.get(k))
      .filter((x): x is StudioAccountOption => Boolean(x && !x.disabled));
  }, [options, recentKeys]);

  const handleSelect = (key: string) => {
    onChange(key);
    setOpen(false);
    setQuery('');
  };

  return (
    <div className="space-y-1.5" data-ui-v2="true">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="af-editorial-eyebrow text-[var(--color-text-muted)]">
          {label}
        </label>
        {selected && (
          <span
            className="text-[11px] font-semibold af-tabular-num"
            style={{
              color: selected.isCredit ? 'var(--color-warning)' : 'var(--color-text-secondary)',
            }}
          >
            {selected.isCredit ? 'Due: ' : 'Bal: '}
            {formatRupee(selected.amount)}
          </span>
        )}
      </div>

      {/* Trigger button */}
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className="w-full min-h-[52px] px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer disabled:opacity-50"
      >
        {selected ? (
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] flex items-center justify-center shrink-0"
              style={{
                color: selected.isCredit
                  ? 'var(--color-warning)'
                  : selected.type === 'cash'
                  ? 'var(--color-positive)'
                  : 'var(--color-accent-primary)',
              }}
            >
              <AccountGlyph type={selected.type} className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[var(--color-text-primary)] truncate">
                {selected.name}
              </div>
              <div className="text-[11px] text-[var(--color-text-muted)] truncate">
                {selected.isCredit ? 'Credit Card' : GROUP_LABELS[selected.type].replace(' (Liability)', '')}
                {selected.subtitle ? ` · ${selected.subtitle}` : ''}
              </div>
            </div>
          </div>
        ) : (
          <span className="text-sm text-[var(--color-text-dim)]">{placeholder}</span>
        )}

        <ChevronRight className="w-4 h-4 text-[var(--color-text-dim)] shrink-0" />
      </button>

      {/* Quick Recent Row */}
      {recentOptions.length > 1 && !disabled && (
        <div className="flex flex-wrap items-center gap-1.5">
          {recentOptions.slice(0, 4).map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => onChange(opt.key)}
              className={cn(
                'min-h-[30px] px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                opt.key === value
                  ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)] font-semibold'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)]'
              )}
            >
              {opt.name}
            </button>
          ))}
        </div>
      )}

      {/* Nested Searchable Picker Overlay */}
      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[var(--color-bg-overlay)] backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`Select ${label}`}
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full sm:max-w-md max-h-[82dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-2xl overflow-hidden pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-[var(--color-divider)] flex items-center justify-between gap-2 shrink-0">
              <h4 className="font-heading text-sm font-semibold text-[var(--color-text-primary)]">
                {label}
              </h4>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close account picker"
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {options.length > 5 && (
              <div className="px-4 py-2.5 border-b border-[var(--color-divider)] shrink-0">
                <div className="relative">
                  <Search className="w-4 h-4 text-[var(--color-text-dim)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search accounts or cards..."
                    autoFocus
                    className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-base sm:text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-3 space-y-4">
              {grouped.length === 0 ? (
                <p className="text-xs text-[var(--color-text-muted)] text-center py-8">{emptyMessage}</p>
              ) : (
                grouped.map((group) => (
                  <div key={group.type} className="space-y-1.5">
                    <div className="px-2 af-editorial-eyebrow text-[var(--color-text-dim)]">
                      {group.label}
                    </div>
                    <div className="space-y-1">
                      {group.items.map((opt) => {
                        const isSelected = opt.key === value;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            disabled={opt.disabled}
                            onClick={() => handleSelect(opt.key)}
                            className={cn(
                              'w-full min-h-[54px] px-3 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed',
                              isSelected
                                ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)]'
                                : 'bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border-transparent'
                            )}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <AccountGlyph
                                type={opt.type}
                                className="w-4 h-4 shrink-0 text-[var(--color-text-secondary)]"
                              />
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-[var(--color-text-primary)] truncate">
                                  {opt.name}
                                </div>
                                <div className="text-[11px] text-[var(--color-text-muted)] truncate">
                                  {opt.disabled && opt.disabledReason ? opt.disabledReason : opt.subtitle || group.label}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0 text-right">
                              <div>
                                <div
                                  className="text-xs font-semibold af-tabular-num"
                                  style={{
                                    color: opt.isCredit ? 'var(--color-warning)' : 'var(--color-text-primary)',
                                  }}
                                >
                                  {formatRupee(opt.amount)}
                                </div>
                                <div className="text-[10px] text-[var(--color-text-dim)]">
                                  {opt.isCredit ? 'Outstanding' : 'Available'}
                                </div>
                              </div>
                              {isSelected && (
                                <Check className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
