import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ArrowRight,
  Info,
  ShieldAlert,
} from 'lucide-react';
import { IntegrityCheckResult } from '../../types';
import {
  classifyIntegrityCheck,
  DATA_INTEGRITY_CHECK_INVENTORY,
} from '../../utils/integrityMetadata';
import { getGlobalDisplayPreferences, PRIVACY_MASK } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface DiscrepancyDetailModalProps {
  check: IntegrityCheckResult | null;
  onClose: () => void;
}

export const DiscrepancyDetailModal: React.FC<DiscrepancyDetailModalProps> = ({
  check,
  onClose,
}) => {
  const navigate = useNavigate();

  if (!check) return null;

  const privacyOn = getGlobalDisplayPreferences().privacyMode;
  const cls = classifyIntegrityCheck(check);
  const spec = DATA_INTEGRITY_CHECK_INVENTORY.find((s) => check.id.startsWith(s.idPrefix));

  const formatFieldValue = (val?: string | number) => {
    if (val === undefined || val === null || val === '') return '—';
    const str = String(val);
    if (!privacyOn) return str;
    return str.replace(/₹[\d,.]+/g, `₹${PRIVACY_MASK}`);
  };

  const StatusIcon =
    check.status === 'ERROR'
      ? XCircle
      : check.status === 'WARNING'
      ? AlertTriangle
      : CheckCircle2;

  const statusTone =
    check.status === 'ERROR'
      ? 'text-[var(--color-negative)]'
      : check.status === 'WARNING'
      ? 'text-[var(--color-warning)]'
      : 'text-[var(--color-positive)]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Discrepancy Detail: ${check.title}`}
    >
      <div
        id="discrepancy-detail-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-2xl p-5 sm:p-6 space-y-5"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-[var(--color-border-subtle)]">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <StatusIcon className={cn('w-4 h-4 shrink-0', statusTone)} />
              <span className={statusTone}>
                {check.status} · {check.severity}
              </span>
              <span aria-hidden="true" className="text-[var(--color-text-dim)]">·</span>
              <span className="text-[var(--color-info)]">{cls.label}</span>
            </div>
            <h2 className="text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] font-heading leading-snug">
              {check.title}
            </h2>
            <p className="text-[11px] font-mono text-[var(--color-text-muted)] break-all">
              {check.id} · {spec ? spec.code : check.category}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close detail dialog"
            className="p-2 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Description */}
        <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] leading-relaxed">
          {formatFieldValue(check.description)}
        </p>

        {/* Expected vs Actual vs Diff */}
        {(check.expected || check.actual || check.difference) && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)] space-y-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] block">
                Expected Rule
              </span>
              <span className="text-xs sm:text-sm font-semibold text-[var(--color-positive)] tabular-nums block break-words">
                {formatFieldValue(check.expected)}
              </span>
            </div>

            <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)] space-y-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] block">
                Recorded Value
              </span>
              <span className="text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] tabular-nums block break-words">
                {formatFieldValue(check.actual)}
              </span>
            </div>

            <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)] space-y-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] block">
                Difference (Δ)
              </span>
              <span className={cn('text-xs sm:text-sm font-semibold tabular-nums block break-words', statusTone)}>
                {formatFieldValue(check.difference)}
              </span>
            </div>
          </div>
        )}

        {/* Affected Record Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="af-card-subtle p-3 rounded-xl border border-[var(--color-border-subtle)] space-y-0.5">
            <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-muted)] font-semibold block">
              Entity Type &amp; Module
            </span>
            <span className="text-[var(--color-text-primary)] font-medium block">
              {check.entityType || 'Aggregate'} · {check.category}
            </span>
          </div>
          <div className="af-card-subtle p-3 rounded-xl border border-[var(--color-border-subtle)] space-y-0.5">
            <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-muted)] font-semibold block">
              Record Identifier
            </span>
            <span className="text-[var(--color-text-primary)] font-mono break-all block">
              {check.entityId || 'System-wide check'}
            </span>
          </div>
        </div>

        {/* Non-Loss Explanation for Warnings/Notices */}
        {cls.kind === 'LEGACY_METADATA' && (
          <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-strong)] flex items-start gap-2.5 text-xs text-[var(--color-text-secondary)]">
            <Info className="w-4 h-4 text-[var(--color-info)] shrink-0 mt-0.5" />
            <span>
              This is a historical field-shape notice, not missing money. The linked account reference exists and balances remain unaffected.
            </span>
          </div>
        )}

        {/* Safe Investigation Guidance (No destructive auto-fix!) */}
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-start gap-2.5 text-xs">
          <ShieldAlert className="w-4 h-4 text-[var(--color-info)] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-semibold text-[var(--color-text-primary)] block">
              Recommended Safe Investigation
            </span>
            <p className="text-[var(--color-text-secondary)] leading-relaxed">
              {spec?.remediation ||
                'Inspect the linked records directly in the module below. Afinity never silently rewrites balances or deletes historical transactions.'}
            </p>
          </div>
        </div>

        {check.relatedIds && check.relatedIds.length > 0 && (
          <div className="text-[11px] text-[var(--color-text-muted)] font-mono break-all">
            Related IDs: <span className="text-[var(--color-text-secondary)]">{check.relatedIds.join(', ')}</span>
          </div>
        )}

        {/* Footer Actions */}
        <div className="pt-3 border-t border-[var(--color-border-subtle)] flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-[var(--color-text-muted)]">
            Read-only inspector · Zero data modified
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer"
            >
              Close
            </button>
            {check.route && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate(check.route!);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold cursor-pointer"
              >
                <span>Open Module</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
