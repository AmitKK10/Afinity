import React from 'react';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { formatRupee } from '../../../utils/formatters';
import type { StudioImpactPreview } from '../../../utils/transactionStudio';

interface StudioImpactSummaryProps {
  preview: StudioImpactPreview;
}

/**
 * Editorial, single-elevation read-only Financial Impact Summary.
 * Respects Privacy Mode automatically via formatRupee().
 */
export const StudioImpactSummary: React.FC<StudioImpactSummaryProps> = ({ preview }) => {
  const netWorthColor =
    preview.netWorthDelta > 0
      ? 'var(--color-positive)'
      : preview.netWorthDelta < 0
      ? 'var(--color-negative)'
      : 'var(--color-text-primary)';

  const netWorthDisplay =
    preview.netWorthLabel && preview.netWorthLabel.length > 0
      ? preview.netWorthLabel
      : preview.netWorthDelta > 0
      ? formatRupee(preview.netWorthDelta, { showSign: true })
      : preview.netWorthDelta < 0
      ? formatRupee(preview.netWorthDelta, { showSign: true })
      : formatRupee(0);

  return (
    <div
      className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-2.5 text-xs"
      data-ui-v2="true"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="af-editorial-eyebrow text-[var(--color-text-secondary)] inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" aria-hidden="true" />
          <span>{preview.title}</span>
        </span>
      </div>

      <div className="space-y-1.5 divide-y divide-[var(--color-divider)]">
        {preview.lines.map((line, idx) => {
          const toneColor =
            line.tone === 'positive'
              ? 'var(--color-positive)'
              : line.tone === 'negative'
              ? 'var(--color-negative)'
              : line.tone === 'warning'
              ? 'var(--color-warning)'
              : 'var(--color-text-primary)';
          return (
            <div
              key={`${line.label}-${idx}`}
              className="flex items-center justify-between gap-3 pt-1.5 first:pt-0 af-tabular-num"
            >
              <span className="text-[var(--color-text-muted)] truncate min-w-0">{line.label}</span>
              <span className="font-semibold shrink-0 inline-flex items-center gap-1.5" style={{ color: toneColor }}>
                {line.before !== undefined && line.after !== undefined ? (
                  <>
                    <span className="text-[var(--color-text-secondary)] font-normal">
                      {formatRupee(line.before)}
                    </span>
                    <ArrowRight className="w-3 h-3 text-[var(--color-text-dim)]" aria-hidden="true" />
                    <span>{formatRupee(line.after)}</span>
                  </>
                ) : line.formattedValue ? (
                  <span className="text-[var(--color-text-secondary)]">{line.formattedValue}</span>
                ) : line.delta !== undefined ? (
                  <span>{formatRupee(line.delta, { showSign: true })}</span>
                ) : null}
              </span>
            </div>
          );
        })}

        <div className="flex items-center justify-between gap-3 pt-2 af-tabular-num">
          <span className="font-semibold text-[var(--color-text-primary)]">Net Worth Impact</span>
          <span className="font-heading text-sm font-semibold" style={{ color: netWorthColor }}>
            {netWorthDisplay}
          </span>
        </div>
      </div>

      {preview.note && (
        <p className="text-[11px] text-[var(--color-text-dim)] leading-relaxed pt-0.5">
          {preview.note}
        </p>
      )}
    </div>
  );
};
