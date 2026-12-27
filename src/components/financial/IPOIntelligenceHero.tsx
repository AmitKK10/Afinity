import React, { useMemo } from 'react';
import {
  Plus,
  LayoutGrid,
  GitCommitHorizontal,
  List,
  Lock,
  CheckCircle2,
  RotateCcw,
  FileText,
} from 'lucide-react';
import { IPOApplication } from '../../types';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { IPODisplayMode } from '../../utils/ipoSipDisplayPrefs';
import { cn } from '../../utils/cn';

interface IPOIntelligenceHeroProps {
  ipos: IPOApplication[];
  displayMode: IPODisplayMode;
  onDisplayModeChange: (mode: IPODisplayMode) => void;
  onAddIPO: () => void;
  isArchivedView?: boolean;
}

export const IPOIntelligenceHero: React.FC<IPOIntelligenceHeroProps> = ({
  ipos,
  displayMode,
  onDisplayModeChange,
  onAddIPO,
  isArchivedView = false,
}) => {
  const metrics = useMemo(() => {
    let totalApplied = 0;
    let blockedASBA = 0;
    let totalAllotted = 0;
    let totalReleased = 0;
    let activePendingCount = 0;
    let allottedCount = 0;
    let refundedCount = 0;
    let listedCount = 0;

    ipos.forEach((ipo) => {
      const status = (ipo.ipoStatus || 'applied').toLowerCase();
      const bid = Number(ipo.bidPrice || 0);
      const lots = Number(ipo.lotsApplied || 1);
      const sharesPerLot = Number(ipo.sharesPerLot || 1);
      const computedApp = Math.round(lots * sharesPerLot * bid * 100) / 100;
      const appAmt = Number(ipo.applicationAmount || computedApp || ipo.blockedAmount || 0);
      const blocked = Number(ipo.blockedAmount || 0);
      const allotted = Number(ipo.allottedAmount || 0);
      const refund = Number(ipo.refundAmount || 0);

      totalApplied += appAmt;

      if (status === 'applied' || status === 'blocked') {
        blockedASBA += blocked > 0 ? blocked : appAmt;
        activePendingCount += 1;
      } else if (status === 'allotted' || status === 'listed') {
        totalAllotted += allotted > 0 ? allotted : appAmt;
        totalReleased += refund;
        if (status === 'listed') listedCount += 1;
        else allottedCount += 1;
      } else if (status === 'refunded' || status === 'not_allotted' || status === 'cancelled') {
        totalReleased += refund > 0 ? refund : appAmt;
        refundedCount += 1;
      }
    });

    const totalResolved = blockedASBA + totalAllotted + totalReleased;
    const blockedShare = totalResolved > 0 ? (blockedASBA / totalResolved) * 100 : 0;
    const allottedShare = totalResolved > 0 ? (totalAllotted / totalResolved) * 100 : 0;
    const releasedShare = totalResolved > 0 ? (totalReleased / totalResolved) * 100 : 0;

    return {
      totalApplied,
      blockedASBA,
      totalAllotted,
      totalReleased,
      activePendingCount,
      allottedCount,
      refundedCount,
      listedCount,
      blockedShare,
      allottedShare,
      releasedShare,
      hasCapitalMix: totalResolved > 0,
    };
  }, [ipos]);

  const modes: { id: IPODisplayMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dossiers', label: 'Dossiers', icon: LayoutGrid },
    { id: 'timeline', label: 'Timeline', icon: GitCommitHorizontal },
    { id: 'ledger', label: 'Ledger', icon: List },
  ];

  return (
    <section
      id="ipo-intelligence-hero"
      className="af-hero rounded-2xl p-5 sm:p-6 space-y-5"
      aria-label="IPO Intelligence Center summary"
    >
      {/* Top Terminal Masthead */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--color-accent-primary-hover)]">
              {isArchivedView ? 'Primary Market Archive' : 'Primary Market Desk'}
            </span>
            <span className="text-[10px] text-[var(--color-text-dim)]">·</span>
            <span className="text-[10px] uppercase tracking-[0.14em] text-[var(--color-text-dim)] tabular-nums">
              {ipos.length} {ipos.length === 1 ? 'Application' : 'Applications'}
            </span>
          </div>

          <h2 className="text-2xl sm:text-[26px] font-display font-medium tracking-tight text-[var(--color-text-primary)] leading-tight">
            {isArchivedView ? 'Archived IPO Dossiers' : 'IPO Intelligence Center'}
          </h2>

          <p className="text-xs text-[var(--color-text-muted)] max-w-xl leading-relaxed">
            Tracks application capital, active ASBA bank liens, confirmed allotments, and released
            refunds without double-counting against your net worth.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {!isArchivedView && (
            <button
              type="button"
              id="btn-ipo-add"
              onClick={onAddIPO}
              className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-hover)] text-[var(--color-accent-contrast)] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Track IPO Bid</span>
            </button>
          )}
        </div>
      </div>

      {/* Architectural 4-Column Capital Rail */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-b border-[var(--color-divider)] divide-y lg:divide-y-0 lg:divide-x divide-[var(--color-divider)]">
        <div className="py-3.5 pr-3 sm:pr-4 flex flex-col justify-between gap-1">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-text-dim)]">
            <FileText className="w-3.5 h-3.5 text-[var(--color-text-muted)] shrink-0" />
            <span>Applied Capital</span>
          </div>
          <MoneyDisplay amount={metrics.totalApplied} size="xl" className="font-semibold" />
          <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
            {ipos.length} total bid{ipos.length === 1 ? '' : 's'} logged
          </span>
        </div>

        <div className="py-3.5 pl-3 sm:pl-4 lg:px-4 flex flex-col justify-between gap-1">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-warning)]">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>Blocked (ASBA)</span>
          </div>
          <MoneyDisplay
            amount={metrics.blockedASBA}
            size="xl"
            colorOverride={metrics.blockedASBA > 0 ? 'gold' : 'slate'}
            className="font-semibold"
          />
          <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
            {metrics.activePendingCount} active lien{metrics.activePendingCount === 1 ? '' : 's'} held
          </span>
        </div>

        <div className="py-3.5 pr-3 sm:pr-4 lg:px-4 flex flex-col justify-between gap-1">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-positive)]">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Allotted Value</span>
          </div>
          <MoneyDisplay
            amount={metrics.totalAllotted}
            size="xl"
            colorOverride={metrics.totalAllotted > 0 ? 'emerald' : 'slate'}
            className="font-semibold"
          />
          <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
            {metrics.allottedCount + metrics.listedCount} won
            {metrics.listedCount > 0 ? ` (${metrics.listedCount} listed)` : ''}
          </span>
        </div>

        <div className="py-3.5 pl-3 sm:pl-4 flex flex-col justify-between gap-1">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-text-dim)]">
            <RotateCcw className="w-3.5 h-3.5 text-[var(--color-text-muted)] shrink-0" />
            <span>Released / Refunded</span>
          </div>
          <MoneyDisplay amount={metrics.totalReleased} size="xl" className="font-semibold" />
          <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
            {metrics.refundedCount} non-allotted / cancelled
          </span>
        </div>
      </div>

      {/* Allocation Status Band & Display Mode Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex-1 min-w-0 space-y-2">
          {metrics.hasCapitalMix ? (
            <>
              <div
                className="w-full h-2 rounded-full bg-[var(--color-bg-subtle)] overflow-hidden flex"
                role="img"
                aria-label="IPO capital breakdown across blocked ASBA, allotted, and refunded"
              >
                {metrics.blockedShare > 0 && (
                  <div
                    className="h-full bg-[var(--color-warning)] transition-all duration-300"
                    style={{ width: `${metrics.blockedShare}%` }}
                  />
                )}
                {metrics.allottedShare > 0 && (
                  <div
                    className="h-full bg-[var(--color-positive)] transition-all duration-300"
                    style={{ width: `${metrics.allottedShare}%` }}
                  />
                )}
                {metrics.releasedShare > 0 && (
                  <div
                    className="h-full bg-[var(--color-text-dim)]/60 transition-all duration-300"
                    style={{ width: `${metrics.releasedShare}%` }}
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--color-text-muted)] tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[var(--color-warning)]" />
                  ASBA Lien {metrics.blockedShare.toFixed(0)}%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[var(--color-positive)]" />
                  Allotted {metrics.allottedShare.toFixed(0)}%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[var(--color-text-dim)]/70" />
                  Released {metrics.releasedShare.toFixed(0)}%
                </span>
              </div>
            </>
          ) : (
            <p className="text-[11px] text-[var(--color-text-dim)]">
              Add an IPO application to visualize blocked ASBA liens vs allotted and refunded capital.
            </p>
          )}
        </div>

        {/* 3-Mode Presentation Switcher */}
        <div
          role="group"
          aria-label="IPO presentation mode"
          className="inline-flex items-center p-1 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] shrink-0 self-start md:self-center"
        >
          {modes.map((m) => {
            const Icon = m.icon;
            const active = displayMode === m.id;
            return (
              <button
                key={m.id}
                id={`btn-ipo-mode-${m.id}`}
                type="button"
                aria-pressed={active}
                onClick={() => onDisplayModeChange(m.id)}
                className={cn(
                  'min-h-[38px] px-3 rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                  active
                    ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] font-semibold'
                    : 'text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)]'
                )}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
