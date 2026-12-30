import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CheckCircle2,
  CreditCard,
  Shield,
  TrendingUp,
} from 'lucide-react';
import type { AfinityWidgetSnapshot } from '../../types/widget';

interface MediumWidgetViewProps {
  snapshot: AfinityWidgetSnapshot;
  maskValues?: boolean;
  onNavigate?: (route: string) => void;
}

export const MediumWidgetView: React.FC<MediumWidgetViewProps> = ({
  snapshot,
  maskValues = false,
  onNavigate,
}) => {
  const navigate = useNavigate();

  const handleRoute = (route: string) => {
    if (onNavigate) onNavigate(route);
    else navigate(route);
  };

  const effectiveMask = maskValues || Boolean(snapshot.isPrivacyMasked);
  const displayNetWorth = effectiveMask
    ? '••••••'
    : snapshot.formattedNetWorthCompact || snapshot.formattedNetWorth;
  const displayInvestments = effectiveMask ? '••••••' : snapshot.formattedInvestmentValue;
  const displayBank = effectiveMask ? '••••••' : snapshot.formattedBankBalance;
  const displayCredit = effectiveMask ? '••••••' : snapshot.formattedCreditOutstanding;

  const safety = snapshot.paymentSafety;
  const isSafe = safety.status === 'SAFE';
  const isWarning = safety.status === 'WARNING';

  return (
    <div
      id="android-widget-medium"
      data-ui-v2=""
      className="relative w-full max-w-[380px] rounded-[24px] bg-[var(--color-bg-card)] border border-[var(--color-border-default)] p-4 hover:border-[var(--color-border-highlight)] transition-colors select-none overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--color-border-subtle)]">
        <button
          type="button"
          onClick={() => handleRoute('/')}
          className="flex items-center gap-2.5 text-left cursor-pointer min-w-0"
        >
          <div className="w-7 h-7 rounded-lg bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)] flex items-center justify-center text-[var(--color-accent-primary-hover)] shrink-0">
            <Shield className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] font-semibold text-[var(--color-text-dim)] uppercase tracking-widest">
                Net Worth
              </span>
              <span
                className={
                  snapshot.isDemoData
                    ? 'text-[9px] font-semibold uppercase tracking-wider text-[var(--color-warning)]'
                    : 'text-[9px] font-semibold uppercase tracking-wider text-[var(--color-positive)]'
                }
              >
                {snapshot.isDemoData ? 'Sample' : 'Live'}
              </span>
            </div>
            <div className="text-xl font-semibold text-[var(--color-text-primary)] tracking-tight font-heading af-tabular-num truncate">
              {displayNetWorth}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleRoute('/credit')}
          title={effectiveMask ? 'Hidden in Privacy Mode' : safety.description}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold border cursor-pointer shrink-0 ${
            isSafe
              ? 'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]'
              : isWarning
                ? 'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-[var(--color-warning-border)]'
                : 'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]'
          }`}
        >
          {isSafe ? (
            <CheckCircle2 className="w-3 h-3" />
          ) : isWarning ? (
            <AlertTriangle className="w-3 h-3" />
          ) : (
            <AlertCircle className="w-3 h-3" />
          )}
          <span>{safety.label}</span>
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 pt-3">
        <button
          type="button"
          onClick={() => handleRoute('/investments')}
          className="p-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] text-left cursor-pointer"
        >
          <div className="flex items-center gap-1 text-[var(--color-text-dim)]">
            <TrendingUp className="w-3 h-3 text-[var(--color-positive)]" />
            <span className="text-[9px] font-semibold uppercase tracking-wider">Invest</span>
          </div>
          <div className="text-xs font-semibold text-[var(--color-text-primary)] af-tabular-num mt-1 truncate">
            {displayInvestments}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleRoute('/accounts')}
          className="p-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] text-left cursor-pointer"
        >
          <div className="flex items-center gap-1 text-[var(--color-text-dim)]">
            <Building2 className="w-3 h-3 text-[var(--color-accent-primary-hover)]" />
            <span className="text-[9px] font-semibold uppercase tracking-wider">Bank</span>
          </div>
          <div className="text-xs font-semibold text-[var(--color-text-primary)] af-tabular-num mt-1 truncate">
            {displayBank}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleRoute('/credit')}
          className="p-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] text-left cursor-pointer"
        >
          <div className="flex items-center gap-1 text-[var(--color-text-dim)]">
            <CreditCard className="w-3 h-3 text-[var(--color-negative)]" />
            <span className="text-[9px] font-semibold uppercase tracking-wider">Credit</span>
          </div>
          <div className="text-xs font-semibold text-[var(--color-text-primary)] af-tabular-num mt-1 truncate">
            {displayCredit}
          </div>
        </button>
      </div>
    </div>
  );
};
