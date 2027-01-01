import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  FileUp,
  RotateCcw,
  Sparkles,
  Tags,
  TrendingUp,
  X,
} from 'lucide-react';
import { initializeDefaultCategoryTemplates } from '../../services/vaultResetService';
import { useFinancialData } from '../../context/FinancialDataContext';

interface FreshStartOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  resetType?: 'start_fresh' | 'factory_reset';
  onOpenRestore?: () => void;
}

export const FreshStartOnboardingModal: React.FC<FreshStartOnboardingModalProps> = ({
  isOpen,
  onClose,
  resetType = 'start_fresh',
  onOpenRestore,
}) => {
  const navigate = useNavigate();
  const { refreshAllData, updateUserSettings } = useFinancialData();
  const [catStatus, setCatStatus] = useState<'idle' | 'loading' | 'done'>('idle');
  const [catCount, setCatCount] = useState(0);

  if (!isOpen) return null;

  const markAndClose = async (dest?: string) => {
    try {
      await updateUserSettings({ freshStartCompleted: true });
    } catch {
      // Non-blocking
    }
    onClose();
    if (dest) navigate(dest);
  };

  const handleInitCategories = async () => {
    setCatStatus('loading');
    try {
      const added = await initializeDefaultCategoryTemplates();
      setCatCount(added);
      await refreshAllData();
      setCatStatus('done');
    } catch {
      setCatStatus('idle');
    }
  };

  const actions = [
    {
      label: 'Add first bank account',
      detail: 'Start tracking savings, salary, or current balances',
      icon: Building2,
      onClick: () => void markAndClose('/accounts'),
    },
    {
      label: 'Add cash holdings',
      detail: 'Record physical cash & denominations',
      icon: Banknote,
      onClick: () => void markAndClose('/cash'),
    },
    {
      label: 'Add first credit card',
      detail: 'Choose an authentic card skin & billing cycle',
      icon: CreditCard,
      onClick: () => void markAndClose('/credit'),
    },
    {
      label: 'Add investment',
      detail: 'Track NSE/BSE stocks, ETFs, mutual funds & gold',
      icon: TrendingUp,
      onClick: () => void markAndClose('/investments'),
    },
    {
      label: 'Import Cashflow history',
      detail: 'Money Manager CSV, Excel, or JSON (Tracking Only)',
      icon: FileUp,
      onClick: () => void markAndClose('/cashflow/data-management'),
    },
    {
      label: 'Restore complete Afinity backup',
      detail: 'Recover a verified full-vault v2.1 JSON backup',
      icon: RotateCcw,
      onClick: () => {
        if (onOpenRestore) {
          void markAndClose();
          onOpenRestore();
        } else {
          void markAndClose('/settings');
        }
      },
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--color-bg-overlay)] backdrop-blur-sm overflow-y-auto"
      onClick={() => void markAndClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Fresh Start Setup"
        data-testid="fresh-start-onboarding"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-2xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)] flex items-center justify-center text-[var(--color-accent-primary)] shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-display font-medium text-[var(--color-text-primary)]">
                {resetType === 'factory_reset' ? 'Afinity Defaults Restored' : 'Your Vault Is Fresh & Empty'}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                All balances are ₹0 with zero personal records. Choose how you want to begin — or explore the empty dashboard anytime.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void markAndClose()}
            aria-label="Close"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Optional Default Category Templates */}
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <Tags className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--color-text-primary)]">
                Built-in Category Templates
              </p>
              <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
                {catStatus === 'done'
                  ? `Initialized ${catCount} category templates (zero transactions created).`
                  : 'Optional: load standard expense & income categories without creating any transactions.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={catStatus !== 'idle'}
            onClick={() => void handleInitCategories()}
            className="px-3 min-h-[36px] rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
          >
            {catStatus === 'done' ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-[var(--color-positive)]" />
                <span>Loaded</span>
              </>
            ) : catStatus === 'loading' ? (
              <span>Loading…</span>
            ) : (
              <span>Load Templates</span>
            )}
          </button>
        </div>

        {/* Action Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.label}
                type="button"
                onClick={action.onClick}
                className="text-left p-3 rounded-xl bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)] transition-colors flex items-start gap-2.5 cursor-pointer"
              >
                <Icon className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--color-text-primary)]">
                    {action.label}
                  </p>
                  <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5 leading-snug">
                    {action.detail}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--color-divider)]">
          <button
            type="button"
            onClick={() => void markAndClose('/')}
            className="text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer px-2 py-1"
          >
            Explore empty dashboard
          </button>
          <button
            type="button"
            onClick={() => void markAndClose('/')}
            className="px-4 min-h-[40px] rounded-xl bg-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-hover)] text-[var(--color-accent-contrast)] text-xs font-semibold cursor-pointer"
          >
            Start with Empty Vault
          </button>
        </div>
      </div>
    </div>
  );
};
