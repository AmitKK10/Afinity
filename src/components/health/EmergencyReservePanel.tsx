import React from 'react';
import { Shield, Info, ArrowRight, AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { EmergencyReserveAnalysis } from '../../utils/integrityMetadata';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface EmergencyReservePanelProps {
  analysis: EmergencyReserveAnalysis;
  className?: string;
}

export const EmergencyReservePanel: React.FC<EmergencyReservePanelProps> = ({
  analysis,
  className,
}) => {
  const navigate = useNavigate();

  const statusConfig = {
    ADEQUATE: {
      label: 'Target Reached',
      tone: 'text-[var(--color-positive)]',
      bg: 'bg-[var(--color-positive-soft)] border-[var(--color-positive-border)]',
      bar: 'bg-[var(--color-positive)]',
    },
    BUILDING: {
      label: 'Building Cushion',
      tone: 'text-[var(--color-warning)]',
      bg: 'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)]',
      bar: 'bg-[var(--color-warning)]',
    },
    SHORTFALL: {
      label: 'Below 3 Months',
      tone: 'text-[var(--color-negative)]',
      bg: 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)]',
      bar: 'bg-[var(--color-negative)]',
    },
    INSUFFICIENT_HISTORY: {
      label: 'Insufficient History',
      tone: 'text-[var(--color-text-secondary)]',
      bg: 'bg-[var(--color-bg-subtle)] border-[var(--color-border-strong)]',
      bar: 'bg-[var(--color-text-muted)]',
    },
  }[analysis.status];

  const progressPct =
    analysis.monthsOfCoverage !== null
      ? Math.min(100, Math.round((analysis.monthsOfCoverage / analysis.targetMonths) * 100))
      : 0;

  return (
    <section
      id="emergency-reserve-panel"
      aria-label="Emergency Reserve Coverage"
      className={cn(
        'af-card rounded-2xl p-5 sm:p-6 border border-[var(--color-border-default)] space-y-5',
        className
      )}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[var(--color-border-subtle)]">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-info)]">
            <Shield className="w-3.5 h-3.5" />
            <span>Emergency Reserve</span>
          </div>
          <h2 className="text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] font-heading tracking-tight">
            Essential Expense Runway
          </h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            Strictly spendable liquid cash against recorded monthly essential spending ({analysis.targetMonths}-month reference)
          </p>
        </div>

        <span
          className={cn(
            'px-3 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap self-start',
            statusConfig.bg,
            statusConfig.tone
          )}
        >
          {statusConfig.label}
        </span>
      </div>

      {/* Coverage Headline + Progress Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
        <div className="af-card-subtle p-4 rounded-xl border border-[var(--color-border-subtle)] space-y-1">
          <div className="text-[11px] text-[var(--color-text-muted)]">Coverage Horizon</div>
          <div className={cn('text-2xl sm:text-3xl font-semibold font-heading tabular-nums', statusConfig.tone)}>
            {analysis.monthsOfCoverage !== null ? `${analysis.monthsOfCoverage} mo` : 'N/A'}
          </div>
          <div className="text-[11px] text-[var(--color-text-secondary)]">
            Target: {analysis.targetMonths} months
          </div>
        </div>

        <div className="af-card-subtle p-4 rounded-xl border border-[var(--color-border-subtle)] space-y-1">
          <div className="text-[11px] text-[var(--color-text-muted)]">Eligible Reserve</div>
          <div className="text-xl sm:text-2xl font-semibold font-heading text-[var(--color-text-primary)] tabular-nums">
            {formatRupee(analysis.eligibleReserve)}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)]">
            Banks + cash + included wallets
          </div>
        </div>

        <div className="af-card-subtle p-4 rounded-xl border border-[var(--color-border-subtle)] space-y-1">
          <div className="text-[11px] text-[var(--color-text-muted)]">
            {analysis.shortfall !== null && analysis.shortfall > 0
              ? 'Reserve Shortfall'
              : 'Essential Baseline'}
          </div>
          <div className="text-xl sm:text-2xl font-semibold font-heading text-[var(--color-text-primary)] tabular-nums">
            {analysis.shortfall !== null && analysis.shortfall > 0
              ? formatRupee(analysis.shortfall)
              : analysis.essentialMonthlyBaseline !== null
              ? `${formatRupee(analysis.essentialMonthlyBaseline)}/mo`
              : 'No data'}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
            {analysis.essentialMonthlyBaseline !== null
              ? `Target corpus ${formatRupee(analysis.targetAmount || 0)}`
              : 'Add spending records'}
          </div>
        </div>
      </div>

      {/* Linear Gauge */}
      {analysis.status !== 'INSUFFICIENT_HISTORY' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--color-text-secondary)] tabular-nums">
            <span>Progress toward {analysis.targetMonths}-month cushion</span>
            <span className="font-semibold text-[var(--color-text-primary)]">{progressPct}%</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-[var(--color-bg-subtle)] overflow-hidden border border-[var(--color-border-subtle)]">
            <div
              className={cn('h-full rounded-full transition-all duration-300', statusConfig.bar)}
              style={{ width: `${Math.max(progressPct > 0 ? 3 : 0, progressPct)}%` }}
            />
          </div>
        </div>
      )}

      {/* ASBA Exclusion Notice */}
      {analysis.excludedAsbaFunds > 0 && (
        <div className="p-3.5 rounded-xl bg-[var(--color-warning-soft)] border border-[var(--color-warning-border)] flex items-start gap-2.5 text-xs text-[var(--color-text-primary)]">
          <AlertTriangle className="w-4 h-4 text-[var(--color-warning)] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-semibold block">
              {formatRupee(analysis.excludedAsbaFunds)} in ASBA IPO liens excluded
            </span>
            <span className="text-[11px] text-[var(--color-text-secondary)] block">
              Lien-blocked funds remain part of Net Worth but cannot be spent as emergency cash until released.
            </span>
          </div>
        </div>
      )}

      {/* Methodology & Categories Used */}
      <div className="pt-3 border-t border-[var(--color-border-subtle)] flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-xs text-[var(--color-text-muted)]">
        <div className="flex items-start gap-2 max-w-2xl">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--color-info)]" />
          <div className="space-y-1">
            <p className="leading-relaxed">{analysis.methodologyNote}</p>
            {analysis.categoriesUsed.length > 0 && (
              <p className="text-[11px] text-[var(--color-text-secondary)]">
                Categories sampled ({analysis.monthsSampled} mo): {analysis.categoriesUsed.join(', ')}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/accounts')}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-info)] hover:underline shrink-0 cursor-pointer"
        >
          <span>Inspect Reserves</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </section>
  );
};
