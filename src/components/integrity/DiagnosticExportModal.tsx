import React, { useMemo, useState } from 'react';
import { X, Download, ShieldCheck, AlertTriangle, Copy, Check } from 'lucide-react';
import { IntegrityReportSummary } from '../../types';
import { ReconciliationReport } from '../../services/reconciliationService';
import {
  buildRedactedDiagnosticPayload,
  buildRedactedDiagnosticCsv,
} from '../../utils/integrityMetadata';
import { getGlobalDisplayPreferences } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface DiagnosticExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  integrityReport: IntegrityReportSummary;
  reconciliationReport: ReconciliationReport;
}

export const DiagnosticExportModal: React.FC<DiagnosticExportModalProps> = ({
  isOpen,
  onClose,
  integrityReport,
  reconciliationReport,
}) => {
  const privacyModeActive = getGlobalDisplayPreferences().privacyMode;
  const [includeExactAmounts, setIncludeExactAmounts] = useState(false);
  const [format, setFormat] = useState<'json' | 'csv'>('json');
  const [copied, setCopied] = useState(false);

  const allowExact = includeExactAmounts && !privacyModeActive;

  const previewText = useMemo(() => {
    if (!isOpen) return '';
    if (format === 'csv') {
      return buildRedactedDiagnosticCsv(integrityReport, reconciliationReport, {
        includeExactAmounts: allowExact,
      });
    }
    return JSON.stringify(
      buildRedactedDiagnosticPayload(integrityReport, reconciliationReport, {
        includeExactAmounts: allowExact,
      }),
      null,
      2
    );
  }, [isOpen, format, integrityReport, reconciliationReport, allowExact]);

  if (!isOpen) return null;

  const handleDownload = () => {
    const ext = format === 'csv' ? 'csv' : 'json';
    const mime = format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json';
    const suffix = allowExact ? 'exact' : 'redacted';
    const datePart = new Date().toISOString().split('T')[0];
    const blob = new Blob([previewText], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `afinity-diagnostic-${suffix}-${datePart}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(previewText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in sandboxed iframe — silent no-op, Download always works
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Redacted Diagnostic Export"
    >
      <div
        id="diagnostic-export-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-2xl p-5 sm:p-6 gap-4"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--color-border-subtle)] shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-info)]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Privacy-Safe Diagnostics</span>
            </div>
            <h2 className="text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] font-heading">
              Diagnostic Report Export
            </h2>
            <p className="text-xs text-[var(--color-text-muted)]">
              Redacted by default so you can inspect or share audit findings without exposing account numbers or rupee balances.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="p-2 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Options Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] rounded-xl self-start">
            {(['json', 'csv'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormat(fmt)}
                className={cn(
                  'px-3 py-1.5 text-xs font-semibold uppercase rounded-lg cursor-pointer transition-colors',
                  format === fmt
                    ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                    : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                )}
              >
                {fmt}
              </button>
            ))}
          </div>

          <label
            className={cn(
              'flex items-center gap-2 text-xs select-none',
              privacyModeActive ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
            )}
          >
            <input
              type="checkbox"
              checked={allowExact}
              disabled={privacyModeActive}
              onChange={(e) => setIncludeExactAmounts(e.target.checked)}
              className="rounded border-[var(--color-border-strong)]"
            />
            <span className="text-[var(--color-text-primary)] font-medium">
              Include exact rupee amounts &amp; record IDs
            </span>
          </label>
        </div>

        {/* Warning banner when exact mode enabled or privacy locked */}
        {privacyModeActive ? (
          <div className="p-3 rounded-xl bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] text-xs text-[var(--color-positive)] flex items-center gap-2 shrink-0">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Privacy Mode is ON — exact amounts are locked out and redacted automatically.</span>
          </div>
        ) : allowExact ? (
          <div className="p-3 rounded-xl bg-[var(--color-warning-soft)] border border-[var(--color-warning-border)] text-xs text-[var(--color-warning)] flex items-center gap-2 shrink-0">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Exact financial amounts and IDs are included. Review before sharing externally.</span>
          </div>
        ) : (
          <div className="p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-secondary)] flex items-center gap-2 shrink-0">
            <ShieldCheck className="w-4 h-4 text-[var(--color-positive)] shrink-0" />
            <span>Redacted preview active: rupee figures, long IDs, and CSV formulas are neutralized.</span>
          </div>
        )}

        {/* Preview */}
        <pre className="flex-1 min-h-[180px] max-h-[340px] overflow-auto p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[11px] font-mono text-[var(--color-text-secondary)] whitespace-pre-wrap break-all">
          {previewText}
        </pre>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--color-border-subtle)] shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[var(--color-positive)]" /> : <Copy className="w-3.5 h-3.5 text-[var(--color-info)]" />}
            <span>{copied ? 'Copied' : 'Copy Preview'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download {format.toUpperCase()}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
