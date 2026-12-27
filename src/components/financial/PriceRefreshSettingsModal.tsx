import React, { useState } from 'react';
import {
  X,
  Clock,
  Zap,
  ShieldCheck,
  RefreshCw,
  Check,
  Sliders,
} from 'lucide-react';
import { InvestmentPriceRefreshFrequency } from '../../types';
import { useFinancialData } from '../../context/FinancialDataContext';
import { formatRelativeTime } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface PriceRefreshSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onForceRefresh: () => void;
}

export const PriceRefreshSettingsModal: React.FC<PriceRefreshSettingsModalProps> = ({
  isOpen,
  onClose,
  onForceRefresh,
}) => {
  const { settings, updatePriceRefreshFrequency, isPriceRefreshing, isOffline } =
    useFinancialData();
  const currentFrequency = settings.priceRefreshFrequency || 'twice_daily';
  const [selectedFreq, setSelectedFreq] =
    useState<InvestmentPriceRefreshFrequency>(currentFrequency);
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updatePriceRefreshFrequency(selectedFreq);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const frequencies: Array<{
    id: InvestmentPriceRefreshFrequency;
    title: string;
    description: string;
    tag: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    {
      id: 'twice_daily',
      title: 'Twice Daily (Every 12 Hours)',
      description:
        'Refreshes public market quotes once in the morning and once after market close.',
      tag: 'Recommended',
      icon: Zap,
    },
    {
      id: 'once_daily',
      title: 'Once Daily (Every 24 Hours)',
      description:
        'Updates mutual fund NAVs and closing stock quotes once per day.',
      tag: 'Balanced',
      icon: Clock,
    },
    {
      id: 'manual_only',
      title: 'Manual Refresh Only',
      description:
        'Prices update strictly when you trigger Refresh Quotes or edit holdings manually.',
      tag: 'On Demand',
      icon: Sliders,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--color-bg-overlay)] backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Market Price Settings"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-2xl p-5 sm:p-6 space-y-5"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[var(--color-divider)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-strong)] flex items-center justify-center text-[var(--color-accent-primary-hover)]">
              <RefreshCw className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-display font-medium text-[var(--color-text-primary)]">
                Market Price Settings
              </h3>
              <p className="text-xs text-[var(--color-text-muted)]">
                Configure periodic quote synchronization
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Privacy & Source Note */}
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-start gap-2.5 text-xs">
          <ShieldCheck className="w-4 h-4 text-[var(--color-positive)] shrink-0 mt-0.5" />
          <div>
            <strong className="text-[var(--color-text-primary)] font-semibold">
              Offline-Safe &amp; Zero Credentials
            </strong>
            <p className="text-[var(--color-text-muted)] text-[11px] mt-0.5 leading-relaxed">
              Quotes use Afinity&apos;s market proxy and public AMFI NAV endpoints. Your last recorded prices stay safely stored locally if a provider is unreachable.
            </p>
          </div>
        </div>

        {/* Frequency Options */}
        <div className="space-y-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block">
            Update Frequency
          </span>

          <div className="space-y-2">
            {frequencies.map((freq) => {
              const isSelected = selectedFreq === freq.id;
              const Icon = freq.icon;
              return (
                <button
                  key={freq.id}
                  type="button"
                  onClick={() => setSelectedFreq(freq.id)}
                  className={cn(
                    'w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer flex items-start justify-between gap-3',
                    isSelected
                      ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)]'
                      : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)]'
                  )}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={cn(
                        'p-2 rounded-lg mt-0.5 shrink-0',
                        isSelected
                          ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                          : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)]'
                      )}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[13px] font-semibold text-[var(--color-text-primary)]">
                          {freq.title}
                        </span>
                        <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-dim)]">
                          {freq.tag}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5 leading-relaxed">
                        {freq.description}
                      </p>
                    </div>
                  </div>

                  <div
                    className={cn(
                      'w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-1',
                      isSelected
                        ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                        : 'border-[var(--color-border-default)]'
                    )}
                  >
                    {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Last Sync & Force Refresh */}
        <div className="pt-3 border-t border-[var(--color-divider)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] text-[var(--color-text-dim)] block">
              Last Market Sync
            </span>
            <span className="text-xs font-medium text-[var(--color-text-primary)]">
              {settings.lastMarketPriceRefreshAt
                ? formatRelativeTime(settings.lastMarketPriceRefreshAt)
                : 'Never synced'}
            </span>
          </div>

          <button
            type="button"
            disabled={isPriceRefreshing || isOffline}
            onClick={() => {
              onClose();
              onForceRefresh();
            }}
            className="px-3.5 min-h-[40px] rounded-xl bg-[var(--color-bg-elevated)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', isPriceRefreshing && 'animate-spin')} />
            <span>Force Refresh</span>
          </button>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 min-h-[42px] rounded-xl text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="px-5 min-h-[42px] rounded-xl bg-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-hover)] text-[var(--color-accent-contrast)] font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
          >
            {isSaving ? 'Saving…' : 'Save Preferences'}
          </button>
        </div>
      </div>
    </div>
  );
};
