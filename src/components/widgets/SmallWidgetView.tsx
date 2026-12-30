import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, ExternalLink, Shield } from 'lucide-react';
import type { AfinityWidgetSnapshot } from '../../types/widget';

interface SmallWidgetViewProps {
  snapshot: AfinityWidgetSnapshot;
  maskValues?: boolean;
  onNavigate?: (route: string) => void;
}

export const SmallWidgetView: React.FC<SmallWidgetViewProps> = ({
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
  const displayBank = effectiveMask ? '••••••' : snapshot.formattedBankBalance;

  return (
    <div
      id="android-widget-small"
      data-ui-v2=""
      role="button"
      tabIndex={0}
      onClick={() => handleRoute('/')}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') handleRoute('/');
      }}
      className="group relative w-full aspect-square max-w-[200px] min-h-[172px] rounded-[24px] bg-[var(--color-bg-card)] border border-[var(--color-border-default)] p-4 flex flex-col justify-between hover:border-[var(--color-border-highlight)] transition-colors cursor-pointer select-none overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <div className="w-5 h-5 rounded-md bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)] flex items-center justify-center text-[var(--color-accent-primary-hover)]">
            <Shield className="w-3 h-3" />
          </div>
          <span className="text-[11px] font-semibold text-[var(--color-text-primary)] font-heading tracking-wider">
            AFINITY
          </span>
        </div>
        <span
          className={
            snapshot.isDemoData
              ? 'text-[9px] font-semibold uppercase tracking-widest text-[var(--color-warning)]'
              : 'text-[9px] font-semibold uppercase tracking-widest text-[var(--color-positive)]'
          }
        >
          {snapshot.isDemoData ? 'Sample' : 'Live'}
        </span>
      </div>

      <div className="my-auto pt-2">
        <span className="text-[9px] font-semibold text-[var(--color-text-dim)] uppercase tracking-widest block">
          Net Worth
        </span>
        <div className="text-xl font-semibold text-[var(--color-text-primary)] tracking-tight font-heading af-tabular-num mt-0.5 truncate">
          {displayNetWorth}
        </div>
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleRoute('/accounts');
        }}
        className="w-full p-2 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] transition-colors flex items-center justify-between text-left cursor-pointer"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <Building2 className="w-3.5 h-3.5 text-[var(--color-accent-primary-hover)] shrink-0" />
          <div className="min-w-0">
            <span className="text-[8px] font-semibold text-[var(--color-text-dim)] uppercase block leading-none">
              Bank
            </span>
            <span className="text-[11px] font-semibold text-[var(--color-text-primary)] af-tabular-num truncate block leading-tight">
              {displayBank}
            </span>
          </div>
        </div>
        <ExternalLink className="w-3 h-3 text-[var(--color-text-dim)] shrink-0" />
      </button>
    </div>
  );
};
