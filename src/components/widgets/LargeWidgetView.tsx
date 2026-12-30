import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Shield,
  TrendingUp,
} from 'lucide-react';
import type { AfinityWidgetSnapshot } from '../../types/widget';

interface LargeWidgetViewProps {
  snapshot: AfinityWidgetSnapshot;
  maskValues?: boolean;
  onNavigate?: (route: string) => void;
}

export const LargeWidgetView: React.FC<LargeWidgetViewProps> = ({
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
  const displayAssets = effectiveMask ? '••••••' : snapshot.formattedTotalAssets;
  const displayLiabilities = effectiveMask ? '••••••' : snapshot.formattedTotalLiabilities;
  const displayInvestments = effectiveMask ? '••••••' : snapshot.formattedInvestmentValue;
  const displayBank = effectiveMask ? '••••••' : snapshot.formattedBankBalance;
  const displayCredit = effectiveMask ? '••••••' : snapshot.formattedCreditOutstanding;

  const next = snapshot.nextCommitment;
  const displayNextAmount = effectiveMask ? '••••••' : next?.formattedAmount || '₹0';
  const safety = snapshot.paymentSafety;
  const isSafe = safety.status === 'SAFE';
  const isWarning = safety.status === 'WARNING';

  return (
    <div
      id="android-widget-large"
      data-ui-v2=""
      className="relative w-full max-w-[390px] rounded-[26px] bg-[var(--color-bg-card)] border border-[var(--color-border-default)] p-4.5 hover:border-[var(--color-border-highlight)] transition-colors select-none overflow-hidden flex flex-col justify-between gap-3"
    >
      <div className="flex items-center justify-between pb-2.5 border-b border-[var(--color-border-subtle)]">
        <button
          type="button"
          onClick={() => handleRoute('/')}
          className="flex items-center gap-2 cursor-pointer"
        >
          <div className="w-5 h-5 rounded-md bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)] flex items-center justify-center text-[var(--color-accent-primary-hover)]">
            <Shield className="w-3 h-3" />
          </div>
          <span className="text-xs font-semibold text-[var(--color-text-primary)] font-heading tracking-wider">
            AFINITY
          </span>
        </button>
        <span
          className={
            snapshot.isDemoData
              ? 'text-[9px] font-semibold uppercase tracking-widest text-[var(--color-warning)]'
              : 'text-[9px] font-semibold uppercase tracking-widest text-[var(--color-positive)]'
          }
        >
          {snapshot.isDemoData ? 'Sample Data' : 'Live Vault'}
        </span>
      </div>

      <button
        type="button"
        onClick={() => handleRoute('/')}
        className="w-full p-3.5 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] transition-colors flex items-center justify-between text-left cursor-pointer"
      >
        <div>
          <span className="text-[9px] font-semibold text-[var(--color-text-dim)] uppercase tracking-widest block">
            Total Net Worth
          </span>
          <div className="text-2xl font-semibold text-[var(--color-text-primary)] tracking-tight font-heading af-tabular-num mt-0.5">
            {displayNetWorth}
          </div>
        </div>
        <div className="text-right space-y-0.5 af-tabular-num text-[11px]">
          <div className="font-semibold text-[var(--color-positive)]">Assets {displayAssets}</div>
          <div className="font-semibold text-[var(--color-negative)]">Dues {displayLiabilities}</div>
        </div>
      </button>

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => handleRoute('/investments')}
          className="p-2.5 rounded-xl bg-[var(--color-bg-base)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] text-left cursor-pointer"
        >
          <div className="flex items-center gap-1 text-[var(--color-text-dim)] mb-0.5">
            <TrendingUp className="w-3 h-3 text-[var(--color-positive)]" />
            <span className="text-[8px] font-semibold uppercase tracking-wider">Invest</span>
          </div>
          <div className="text-[11px] font-semibold text-[var(--color-text-primary)] af-tabular-num truncate">
            {displayInvestments}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleRoute('/accounts')}
          className="p-2.5 rounded-xl bg-[var(--color-bg-base)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] text-left cursor-pointer"
        >
          <div className="flex items-center gap-1 text-[var(--color-text-dim)] mb-0.5">
            <Building2 className="w-3 h-3 text-[var(--color-accent-primary-hover)]" />
            <span className="text-[8px] font-semibold uppercase tracking-wider">Bank</span>
          </div>
          <div className="text-[11px] font-semibold text-[var(--color-text-primary)] af-tabular-num truncate">
            {displayBank}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleRoute('/credit')}
          className="p-2.5 rounded-xl bg-[var(--color-bg-base)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] text-left cursor-pointer"
        >
          <div className="flex items-center gap-1 text-[var(--color-text-dim)] mb-0.5">
            <CreditCard className="w-3 h-3 text-[var(--color-negative)]" />
            <span className="text-[8px] font-semibold uppercase tracking-wider">Credit</span>
          </div>
          <div className="text-[11px] font-semibold text-[var(--color-text-primary)] af-tabular-num truncate">
            {displayCredit}
          </div>
        </button>
      </div>

      <button
        type="button"
        onClick={() => handleRoute(next?.deepLinkRoute || '/investments')}
        className="w-full p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] text-left cursor-pointer space-y-1.5"
      >
        <div className="flex items-center justify-between text-[9px] font-semibold">
          <div className="flex items-center gap-1 text-[var(--color-text-dim)] uppercase tracking-wider">
            <Calendar className="w-3 h-3" />
            <span>{next ? next.categoryLabel : 'Commitments'}</span>
          </div>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[9px] font-semibold ${
              isSafe
                ? 'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]'
                : isWarning
                  ? 'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-[var(--color-warning-border)]'
                  : 'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]'
            }`}
          >
            {isSafe ? (
              <CheckCircle2 className="w-2.5 h-2.5" />
            ) : isWarning ? (
              <AlertTriangle className="w-2.5 h-2.5" />
            ) : (
              <AlertCircle className="w-2.5 h-2.5" />
            )}
            <span>{safety.label}</span>
          </span>
        </div>

        {next ? (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                {effectiveMask ? 'Upcoming commitment' : next.title}
              </div>
              <div className="text-[10px] text-[var(--color-text-muted)] af-tabular-num">
                {next.badgeText} · {next.dueDate}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <span className="text-xs font-semibold text-[var(--color-text-primary)] af-tabular-num">
                {displayNextAmount}
              </span>
              <ArrowUpRight className="w-3 h-3 text-[var(--color-text-dim)]" />
            </div>
          </div>
        ) : (
          <div className="text-[11px] text-[var(--color-text-muted)] flex items-center justify-between">
            <span>No pending payments due</span>
            <ExternalLink className="w-3 h-3 text-[var(--color-text-dim)]" />
          </div>
        )}
      </button>
    </div>
  );
};
