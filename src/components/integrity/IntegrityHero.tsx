import React from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Download,
  Layers,
  Clock,
} from 'lucide-react';
import { IntegrityReportSummary } from '../../types';
import { countDistinctAffectedRecords } from '../../utils/integrityMetadata';
import { cn } from '../../utils/cn';

export type AuditExecutionState = 'IDLE' | 'RUNNING' | 'COMPLETED' | 'INVALIDATED' | 'FAILED';

interface IntegrityHeroProps {
  report: IntegrityReportSummary;
  auditState: AuditExecutionState;
  lastCompletedAt: string | null;
  auditError: string | null;
  onRunReconciliation: () => void;
  onOpenDiagnosticExport: () => void;
  className?: string;
}

export const IntegrityHero: React.FC<IntegrityHeroProps> = ({
  report,
  auditState,
  lastCompletedAt,
  auditError,
  onRunReconciliation,
  onOpenDiagnosticExport,
  className,
}) => {
  const isClean = report.overallStatus === 'CLEAN';
  const hasWarnings = report.overallStatus === 'WARNINGS';
  const isRunning = auditState === 'RUNNING';
  const discrepancyTotal = report.warningCount + report.errorCount;
  const distinctAffected = countDistinctAffectedRecords(report.checks);

  const stateBadge = {
    IDLE: { label: 'Ready', tone: 'text-[var(--color-text-secondary)]', dot: 'bg-[var(--color-text-muted)]' },
    RUNNING: { label: 'Audit running…', tone: 'text-[var(--color-info)]', dot: 'bg-[var(--color-info)]' },
    COMPLETED: { label: 'Completed', tone: 'text-[var(--color-positive)]', dot: 'bg-[var(--color-positive)]' },
    INVALIDATED: { label: 'Vault changed — re-audit recommended', tone: 'text-[var(--color-warning)]', dot: 'bg-[var(--color-warning)]' },
    FAILED: { label: 'Audit failed', tone: 'text-[var(--color-negative)]', dot: 'bg-[var(--color-negative)]' },
  }[auditState];

  const completedLabel = lastCompletedAt
    ? new Date(lastCompletedAt).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : 'Just now';

  return (
    <section
      id="afinity-integrity-hero"
      aria-label="Vault Integrity Overview"
      className={cn(
        'af-hero relative rounded-2xl p-5 sm:p-6 lg:p-8 overflow-hidden border border-[var(--color-border-default)]',
        className
      )}
    >
      {/* Top Header */}
      <div className="relative z-10 flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-6 border-b border-[var(--color-border-subtle)]">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[var(--color-info)]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span className="tracking-wide uppercase text-[11px] font-semibold">Vault Integrity Center</span>
            <span aria-hidden="true" className="text-[var(--color-text-dim)]">·</span>
            <span className="text-[var(--color-text-muted)]">Strictly read-only diagnostic</span>
          </div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-[var(--color-text-primary)] font-heading tracking-tight leading-tight">
            Ledger Audit &amp; Reconciliation
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] leading-relaxed">
            Verifies 19 structural integrity rules and 9 cross-module parity checks across AfinityDB v11 without modifying any financial record.
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRunReconciliation}
            disabled={isRunning}
            className="inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] disabled:opacity-60 transition-opacity"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', isRunning && 'animate-spin')} />
            <span>{isRunning ? 'Auditing…' : 'Run Full Audit'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenDiagnosticExport}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap bg-[var(--color-bg-subtle)] text-[var(--color-text-primary)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)] transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[var(--color-info)]" />
            <span>Diagnostic Export</span>
          </button>
        </div>
      </div>

      {/* Audit Error Banner */}
      {auditState === 'FAILED' && auditError && (
        <div className="relative z-10 mt-4 p-3.5 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-xs text-[var(--color-negative)] flex items-start gap-2">
          <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{auditError}</span>
        </div>
      )}

      {/* 4 Counters: Clearly distinguish Passed Checks, Discrepancies, Errors, Distinct Affected Records */}
      <div className="relative z-10 grid grid-cols-1 min-[390px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 my-6">
        <div className="af-card-subtle p-4 rounded-xl border border-[var(--color-border-subtle)]">
          <div className="text-[11px] font-medium text-[var(--color-positive)] flex items-center justify-between gap-2">
            <span>Passed Checks</span>
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-semibold text-[var(--color-positive)] font-heading tabular-nums mt-1">
            {report.passedCount}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] mt-1 tabular-nums">
            of {report.totalChecks} evaluated checks
          </div>
        </div>

        <div className="af-card-subtle p-4 rounded-xl border border-[var(--color-border-subtle)]">
          <div className="text-[11px] font-medium text-[var(--color-warning)] flex items-center justify-between gap-2">
            <span>Discrepancies Found</span>
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-semibold text-[var(--color-warning)] font-heading tabular-nums mt-1">
            {discrepancyTotal}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] mt-1 tabular-nums">
            {report.warningCount} warning{report.warningCount === 1 ? '' : 's'} · {report.errorCount} error{report.errorCount === 1 ? '' : 's'}
          </div>
        </div>

        <div className="af-card-subtle p-4 rounded-xl border border-[var(--color-border-subtle)]">
          <div className="text-[11px] font-medium text-[var(--color-negative)] flex items-center justify-between gap-2">
            <span>Critical Severity</span>
            <XCircle className="w-3.5 h-3.5 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-semibold text-[var(--color-text-primary)] font-heading tabular-nums mt-1">
            {report.criticalCount}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] mt-1">
            {report.criticalCount === 0 ? 'Zero critical issues' : 'Review in Issues tab'}
          </div>
        </div>

        <div className="af-card-subtle p-4 rounded-xl border border-[var(--color-border-subtle)]">
          <div className="text-[11px] font-medium text-[var(--color-text-secondary)] flex items-center justify-between gap-2">
            <span>Affected Records</span>
            <Layers className="w-3.5 h-3.5 text-[var(--color-info)] shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-semibold text-[var(--color-text-primary)] font-heading tabular-nums mt-1">
            {distinctAffected}
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)] mt-1 tabular-nums">
            Distinct of {report.recordsChecked} audited
          </div>
        </div>
      </div>

      {/* Audit Execution Diagnostics Strip */}
      <div className="relative z-10 pt-4 border-t border-[var(--color-border-subtle)] flex flex-wrap items-center justify-between gap-y-2 gap-x-5 text-xs text-[var(--color-text-secondary)]">
        <div className="flex items-center gap-2">
          <span className="text-[var(--color-text-muted)]">Verdict:</span>
          <span
            className={cn(
              'font-semibold inline-flex items-center gap-1.5',
              isClean
                ? 'text-[var(--color-positive)]'
                : hasWarnings
                ? 'text-[var(--color-warning)]'
                : 'text-[var(--color-negative)]'
            )}
          >
            <span
              className={cn(
                'w-1.5 h-1.5 rounded-full',
                isClean
                  ? 'bg-[var(--color-positive)]'
                  : hasWarnings
                  ? 'bg-[var(--color-warning)]'
                  : 'bg-[var(--color-negative)]'
              )}
            />
            {isClean
              ? `${report.passedCount} passed · 0 warnings · 0 errors`
              : hasWarnings
              ? `${report.passedCount} passed · ${report.warningCount} warning${report.warningCount === 1 ? '' : 's'} · ${report.errorCount} error${report.errorCount === 1 ? '' : 's'}`
              : `${report.passedCount} passed · ${report.warningCount} warning${report.warningCount === 1 ? '' : 's'} · ${report.errorCount} error${report.errorCount === 1 ? '' : 's'} (action needed)`}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-[var(--color-info)] shrink-0" />
          <span className={cn('font-semibold inline-flex items-center gap-1.5', stateBadge.tone)}>
            <span className={cn('w-1.5 h-1.5 rounded-full', stateBadge.dot)} />
            {stateBadge.label}
          </span>
          <span className="text-[var(--color-text-muted)] tabular-nums">({completedLabel})</span>
        </div>

        <div className="flex items-center gap-1.5 tabular-nums">
          <span className="text-[var(--color-text-muted)]">Runtime:</span>
          <span className="font-semibold text-[var(--color-info)]">{report.durationMs} ms</span>
        </div>
      </div>
    </section>
  );
};
