import React from 'react';
import { BookOpen, Info, Clock } from 'lucide-react';
import { HealthMethodologyRow } from '../../utils/integrityMetadata';
import { cn } from '../../utils/cn';

interface HealthMethodologyPanelProps {
  rows: HealthMethodologyRow[];
  className?: string;
}

const DATA_STATE_LABELS: Record<HealthMethodologyRow['dataState'], string> = {
  AVAILABLE: 'Data Available',
  MISSING_DATA: 'Missing Data',
  INSUFFICIENT_HISTORY: 'Insufficient History',
  NOT_APPLICABLE: 'Not Applicable',
};

const STATUS_META: Record<HealthMethodologyRow['status'], { label: string; dot: string; text: string }> = {
  STRONG: { label: 'Sound', dot: 'bg-[var(--color-positive)]', text: 'text-[var(--color-positive)]' },
  WATCH: { label: 'Watch', dot: 'bg-[var(--color-warning)]', text: 'text-[var(--color-warning)]' },
  ATTENTION: { label: 'Attention', dot: 'bg-[var(--color-negative)]', text: 'text-[var(--color-negative)]' },
  NEUTRAL: { label: 'Informational', dot: 'bg-[var(--color-text-muted)]', text: 'text-[var(--color-text-secondary)]' },
};

export const HealthMethodologyPanel: React.FC<HealthMethodologyPanelProps> = ({
  rows,
  className,
}) => {
  return (
    <section
      id="health-methodology-panel"
      aria-label="Calculation Methodology and Factor Breakdown"
      className={cn(
        'af-card rounded-2xl p-5 sm:p-6 border border-[var(--color-border-default)] space-y-5',
        className
      )}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[var(--color-border-subtle)]">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-info)]">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Methodology &amp; Transparency</span>
          </div>
          <h2 className="text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] font-heading tracking-tight">
            How Each Factor Is Derived
          </h2>
          <p className="text-xs text-[var(--color-text-muted)] max-w-2xl">
            Every diagnostic below is deterministic, local-only, and traceable to recorded ledger entries. No composite numerical score is fabricated or weighted arbitrarily.
          </p>
        </div>
      </div>

      {/* Factor Rows (Editorial ledger list — responsive across 320px to 1440px) */}
      <div className="divide-y divide-[var(--color-border-subtle)]">
        {rows.map((row) => {
          const st = STATUS_META[row.status];
          return (
            <article key={row.id} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <h3 className="text-sm font-semibold text-[var(--color-text-primary)] font-heading">
                    {row.factor}
                  </h3>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider">
                    <span className={cn('w-1.5 h-1.5 rounded-full', st.dot)} />
                    <span className={st.text}>{st.label}</span>
                  </span>
                  <span aria-hidden="true" className="text-[var(--color-text-dim)]">·</span>
                  <span className="text-[11px] text-[var(--color-text-muted)]">
                    {DATA_STATE_LABELS[row.dataState]}
                  </span>
                </div>

                <div className="text-sm font-semibold text-[var(--color-text-primary)] tabular-nums shrink-0">
                  {row.resultLabel}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div className="af-card-subtle p-3 rounded-xl border border-[var(--color-border-subtle)] space-y-0.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] block">
                    Recorded Inputs
                  </span>
                  <span className="text-[var(--color-text-primary)] tabular-nums block">
                    {row.inputSummary}
                  </span>
                </div>

                <div className="af-card-subtle p-3 rounded-xl border border-[var(--color-border-subtle)] space-y-0.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] block">
                    Reference Threshold
                  </span>
                  <span className="text-[var(--color-text-secondary)] block">
                    {row.threshold}
                  </span>
                </div>

                <div className="af-card-subtle p-3 rounded-xl border border-[var(--color-border-subtle)] space-y-0.5 md:col-span-2 lg:col-span-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] block">
                    Known Limitation
                  </span>
                  <span className="text-[var(--color-text-secondary)] block">
                    {row.limitations}
                  </span>
                </div>
              </div>

              <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                {row.methodology}
              </p>
            </article>
          );
        })}
      </div>

      {/* Honest Health History Note (No fabricated historical curves!) */}
      <div className="af-card-subtle p-4 rounded-xl border border-[var(--color-border-subtle)] flex items-start gap-3">
        <Clock className="w-4 h-4 text-[var(--color-info)] shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs">
          <h3 className="font-semibold text-[var(--color-text-primary)]">
            Health History &amp; Time-Series Integrity
          </h3>
          <p className="text-[var(--color-text-secondary)] leading-relaxed">
            Historical monthly cashflow comparisons appear under Factor Analysis when prior-month transactions exist. Afinity does not fabricate historical health-score timelines because no composite score store is maintained in AfinityDB v11.
          </p>
        </div>
      </div>

      {/* Analytical Disclaimer */}
      <div className="flex items-start gap-2 text-[11px] text-[var(--color-text-muted)] leading-relaxed pt-1">
        <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--color-info)]" />
        <span>
          These ratios are local software summaries for personal awareness only. They are not regulated financial advice, tax guidance, or official credit scores.
        </span>
      </div>
    </section>
  );
};
