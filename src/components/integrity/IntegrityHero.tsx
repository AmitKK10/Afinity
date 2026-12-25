import React from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Download,
  Clock,
  Layers,
  Sparkles,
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
        'relative rounded-3xl p-5 sm:p-6 lg:p-7 bg-gradient-to-br from-[#0c1322] via-[#09101d] to-[#060a14] border border-cyan-500/25 shadow-2xl overflow-hidden',
        className
      )}
    >
      {/* Background glow effects */}
      <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-cyan-500/10 blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 -ml-16 -mb-16 w-64 h-64 rounded-full bg-emerald-500/5 blur-3xl pointer-events-none" />

      {/* Top Header Row */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800/80">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 mb-1">
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
            <span className="uppercase tracking-wider">Financial Reconciliation Center</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-400">Read-Only Diagnostic</span>
          </div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-white font-heading tracking-tight">
            Financial Data Integrity
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Internal parity, source references &amp; mathematical reconciliation across all 13 subsystems
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={onRunReconciliation}
            disabled={isScanning}
            className={cn(
              'inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-xs font-mono font-bold text-cyan-300 hover:text-white transition-all cursor-pointer active:scale-95 disabled:opacity-50'
            )}
          >
            <RefreshCw className={cn('w-3.5 h-3.5', isScanning && 'animate-spin text-cyan-400')} />
            <span>{isScanning ? 'Auditing Subsystems...' : 'Run Full Reconciliation'}</span>
          </button>

          <button
            type="button"
            onClick={onExportReport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-xs font-mono text-slate-300 hover:text-white transition-colors cursor-pointer active:scale-95"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>Export Report</span>
          </button>
        </div>
      </div>

      {/* 4 Status Counters Grid */}
      <div className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 my-5">
        {/* Counter 1: Passed */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-900/50 border border-slate-800/80 hover:border-emerald-500/30 transition-all">
          <div className="text-[11px] font-mono text-emerald-400 flex items-center justify-between">
            <span>Passed Checks</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="text-xl sm:text-2xl lg:text-3xl font-bold text-emerald-400 font-heading mt-1">
            {report.passedCount}
          </div>
          <div className="text-[10px] sm:text-xs text-slate-400 mt-1 font-mono">
            {Math.round((report.passedCount / Math.max(1, report.totalChecks)) * 100)}% verified consistent
          </div>
        </div>

        {/* Counter 2: Warnings */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-900/50 border border-slate-800/80 hover:border-amber-500/30 transition-all">
          <div className="text-[11px] font-mono text-amber-400 flex items-center justify-between">
            <span>Warnings</span>
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="text-xl sm:text-2xl lg:text-3xl font-bold text-amber-400 font-heading mt-1">
            {report.warningCount}
          </div>
          <div className="text-[10px] sm:text-xs text-slate-400 mt-1 font-mono">
            Minor deviations / orphaned keys
          </div>
        </div>

        {/* Counter 3: Errors */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-900/50 border border-slate-800/80 hover:border-rose-500/30 transition-all">
          <div className="text-[11px] font-mono text-rose-400 flex items-center justify-between">
            <span>Errors</span>
            <XCircle className="w-3.5 h-3.5 text-rose-400" />
          </div>
          <div className="text-xl sm:text-2xl lg:text-3xl font-bold text-rose-400 font-heading mt-1">
            {report.errorCount}
          </div>
          <div className="text-[10px] sm:text-xs text-slate-400 mt-1 font-mono">
            Math / reference mismatches
          </div>
        </div>

        {/* Counter 4: Critical */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-900/50 border border-slate-800/80 hover:border-cyan-500/30 transition-all">
          <div className="text-[11px] font-mono text-slate-300 flex items-center justify-between">
            <span>Critical Severity</span>
            <Layers className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div className="text-xl sm:text-2xl lg:text-3xl font-bold text-white font-heading mt-1">
            {report.criticalCount}
          </div>
          <div className="text-[10px] sm:text-xs text-slate-400 mt-1 font-mono">
            {report.criticalCount === 0 ? 'Zero critical issues' : 'High priority audit items'}
          </div>
        </div>
      </div>

      {/* Execution Diagnostics Strip */}
      <div className="relative z-10 pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-y-2 gap-x-4 text-xs font-mono text-slate-400">
        <div className="flex items-center gap-2">
          <span className="text-slate-500">Overall Status:</span>
          <span
            className={cn(
              'font-semibold flex items-center gap-1.5',
              isClean ? 'text-emerald-400' : hasWarnings ? 'text-amber-400' : 'text-rose-400'
            )}
          >
            <span
              className={cn(
                'w-2 h-2 rounded-full',
                isClean ? 'bg-emerald-400' : hasWarnings ? 'bg-amber-400' : 'bg-rose-400'
              )}
            />
            {isClean
              ? 'All 13 Subsystems Consistent'
              : hasWarnings
              ? 'Warnings Detected'
              : 'Reconciliation Errors Detected'}
          </span>
        </div>
        <span aria-hidden="true" className="hidden sm:inline text-slate-700">·</span>
        <div className="flex items-center gap-2">
          <span className="text-slate-500">Records Audited:</span>
          <span className="font-semibold text-white">{report.recordsChecked} items</span>
        </div>
        <span aria-hidden="true" className="hidden sm:inline text-slate-700">·</span>
        <div className="flex items-center gap-2">
          <span className="text-slate-500">Audit Duration:</span>
          <span className="font-semibold text-cyan-300">{report.durationMs} ms</span>
        </div>
      </div>
    </div>
  );
};
