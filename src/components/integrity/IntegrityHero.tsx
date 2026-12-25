import React from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Download,
  Layers,
} from 'lucide-react';
import { IntegrityReportSummary } from '../../types';
import { cn } from '../../utils/cn';

interface IntegrityHeroProps {
  report: IntegrityReportSummary;
  isScanning: boolean;
  onRunReconciliation: () => void;
  onExportReport: () => void;
  className?: string;
}

export const IntegrityHero: React.FC<IntegrityHeroProps> = ({
  report,
  isScanning,
  onRunReconciliation,
  onExportReport,
  className,
}) => {
  const isClean = report.overallStatus === 'CLEAN';
  const hasWarnings = report.overallStatus === 'WARNINGS';

  return (
    <div
      id="afinity-integrity-hero"
      className={cn(
        'af-hero relative rounded-2xl p-5 sm:p-6 lg:p-7 overflow-hidden',
        className
      )}
    >
      {/* Top Header Row */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--color-border-subtle)]">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--color-accent-primary)] mb-1">
            <ShieldCheck className="w-4 h-4" />
            <span>Reconciliation Center</span>
            <span aria-hidden="true" className="text-[var(--color-text-dim)]">·</span>
            <span className="text-[var(--color-text-muted)]">Read-only diagnostic</span>
          </div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-[var(--color-text-primary)] font-heading tracking-tight">
            Financial Data Integrity
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-muted)] mt-0.5">
            Parity, source references, and reconciliation checks across all 13 subsystems
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={onRunReconciliation}
            disabled={isScanning}
            className="af-btn-primary inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer font-heading whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', isScanning && 'animate-spin')} />
            <span>{isScanning ? 'Auditing...' : 'Run Full Reconciliation'}</span>
          </button>

          <button
            type="button"
            onClick={onExportReport}
            className="af-btn-secondary inline-flex items-center gap-1.5 px-3.5 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer font-heading whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
            <span>Export Report</span>
          </button>
        </div>
      </div>

      {/* 4 Status Counters Grid */}
      <div className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 my-5">
        <div className="af-card-subtle p-3.5 sm:p-4 rounded-xl">
          <div className="text-[11px] font-medium text-[var(--color-positive)] flex items-center justify-between">
            <span>Passed Checks</span>
            <CheckCircle2 className="w-3.5 h-3.5" />
          </div>
          <div className="text-xl sm:text-2xl lg:text-3xl font-bold text-[var(--color-positive)] font-heading tabular-nums mt-1">
            {report.passedCount}
          </div>
          <div className="text-[11px] text-[var(--color-text-dim)] mt-1 tabular-nums">
            {Math.round((report.passedCount / Math.max(1, report.totalChecks)) * 100)}% verified consistent
          </div>
        </div>

        <div className="af-card-subtle p-3.5 sm:p-4 rounded-xl">
          <div className="text-[11px] font-medium text-[var(--color-warning)] flex items-center justify-between">
            <span>Warnings</span>
            <AlertTriangle className="w-3.5 h-3.5" />
          </div>
          <div className="text-xl sm:text-2xl lg:text-3xl font-bold text-[var(--color-warning)] font-heading tabular-nums mt-1">
            {report.warningCount}
          </div>
          <div className="text-[11px] text-[var(--color-text-dim)] mt-1">
            Minor deviations / orphan keys
          </div>
        </div>

        <div className="af-card-subtle p-3.5 sm:p-4 rounded-xl">
          <div className="text-[11px] font-medium text-[var(--color-negative)] flex items-center justify-between">
            <span>Errors</span>
            <XCircle className="w-3.5 h-3.5" />
          </div>
          <div className="text-xl sm:text-2xl lg:text-3xl font-bold text-[var(--color-negative)] font-heading tabular-nums mt-1">
            {report.errorCount}
          </div>
          <div className="text-[11px] text-[var(--color-text-dim)] mt-1">
            Math / reference mismatches
          </div>
        </div>

        <div className="af-card-subtle p-3.5 sm:p-4 rounded-xl">
          <div className="text-[11px] font-medium text-[var(--color-text-secondary)] flex items-center justify-between">
            <span>Critical</span>
            <Layers className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
          </div>
          <div className="text-xl sm:text-2xl lg:text-3xl font-bold text-[var(--color-text-primary)] font-heading tabular-nums mt-1">
            {report.criticalCount}
          </div>
          <div className="text-[11px] text-[var(--color-text-dim)] mt-1">
            {report.criticalCount === 0 ? 'Zero critical issues' : 'High priority audit items'}
          </div>
        </div>
      </div>

      {/* Execution Diagnostics Strip */}
      <div className="relative z-10 pt-4 border-t border-[var(--color-border-subtle)] flex flex-wrap items-center justify-between gap-y-2 gap-x-4 text-xs text-[var(--color-text-muted)]">
        <div className="flex items-center gap-2">
          <span>Overall status:</span>
          <span
            className={cn(
              'font-semibold flex items-center gap-1.5',
              isClean ? 'text-[var(--color-positive)]' : hasWarnings ? 'text-[var(--color-warning)]' : 'text-[var(--color-negative)]'
            )}
          >
            <span
              className={cn(
                'w-1.5 h-1.5 rounded-full',
                isClean ? 'bg-[var(--color-positive)]' : hasWarnings ? 'bg-[var(--color-warning)]' : 'bg-[var(--color-negative)]'
              )}
            />
            {isClean
              ? 'All 13 subsystems consistent'
              : hasWarnings
              ? 'Warnings detected'
              : 'Reconciliation errors detected'}
          </span>
        </div>
        <span aria-hidden="true" className="hidden sm:inline text-[var(--color-border-strong)]">·</span>
        <div className="flex items-center gap-1.5">
          <span>Records audited:</span>
          <span className="font-semibold text-[var(--color-text-primary)] tabular-nums">{report.recordsChecked} items</span>
        </div>
        <span aria-hidden="true" className="hidden sm:inline text-[var(--color-border-strong)]">·</span>
        <div className="flex items-center gap-1.5">
          <span>Duration:</span>
          <span className="font-semibold text-[var(--color-accent-primary)] tabular-nums">{report.durationMs} ms</span>
        </div>
      </div>
    </div>
  );
};
