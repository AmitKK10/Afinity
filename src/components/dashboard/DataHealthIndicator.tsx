import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  AlertTriangle,
  XCircle,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  CheckCircle2,
  Info,
  ArrowRight,
  Database,
} from 'lucide-react';
import { ReconciliationReport } from '../../services/reconciliationService';
import { formatRupee, getGlobalDisplayPreferences, PRIVACY_MASK } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface DataHealthIndicatorProps {
  report: ReconciliationReport;
  onRefresh?: () => void;
  className?: string;
}

export const DataHealthIndicator: React.FC<DataHealthIndicatorProps> = ({
  report,
  onRefresh,
  className,
}) => {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'discrepancies' | 'warnings' | 'passed'>('all');
  const [expandedCheckId, setExpandedCheckId] = useState<string | null>(null);

  const { overallStatus, totalChecks, reconciledCount, warningCount, discrepancyCount, checks } =
    report;
  const privacyOn = getGlobalDisplayPreferences().privacyMode;
  const maskText = (txt: string) =>
    privacyOn ? txt.replace(/₹[\d,.]+/g, `₹${PRIVACY_MASK}`) : txt;

  const filteredChecks = checks.filter((c) => {
    if (filter === 'discrepancies') return c.status === 'discrepancy';
    if (filter === 'warnings') return c.status === 'warning';
    if (filter === 'passed') return c.status === 'reconciled';
    return true;
  });

  const toggleExpand = (id: string) => {
    setExpandedCheckId((prev) => (prev === id ? null : id));
  };

  return (
    <div id="data-health-indicator-wrapper" data-ui-v2="" className={cn('relative w-full sm:w-auto max-w-full min-w-0', className)}>
      {/* Compact Status Trigger Bar — preserves exact mismatch warning visibility */}
      <button
        id="data-health-trigger"
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={cn(
          'w-full min-w-0 overflow-hidden flex items-center justify-between gap-2 sm:gap-3 px-2.5 sm:px-4 py-2.5 rounded-2xl border transition-colors cursor-pointer select-none text-left bg-[var(--color-bg-card)] shadow-xs',
          overallStatus === 'reconciled' && 'border-[var(--color-positive-border)] hover:bg-[var(--color-bg-card-hover)]',
          overallStatus === 'warning' && 'border-[var(--color-warning-border)] hover:bg-[var(--color-bg-card-hover)]',
          overallStatus === 'discrepancy' && 'border-[var(--color-negative-border)] hover:bg-[var(--color-bg-card-hover)]'
        )}
      >
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
          <div
            className={cn(
              'w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0',
              overallStatus === 'reconciled' && 'bg-[var(--color-positive-soft)] text-[var(--color-positive)]',
              overallStatus === 'warning' && 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
              overallStatus === 'discrepancy' && 'bg-[var(--color-negative-soft)] text-[var(--color-negative)]'
            )}
          >
            {overallStatus === 'reconciled' && <ShieldCheck className="w-4 h-4" />}
            {overallStatus === 'warning' && <AlertTriangle className="w-4 h-4" />}
            {overallStatus === 'discrepancy' && <XCircle className="w-4 h-4" />}
          </div>

          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span
              className="text-[11px] min-[360px]:text-xs font-semibold tracking-tight truncate"
              style={{
                color:
                  overallStatus === 'reconciled'
                    ? 'var(--color-positive)'
                    : overallStatus === 'warning'
                    ? 'var(--color-warning)'
                    : 'var(--color-negative)',
              }}
            >
              {overallStatus === 'reconciled' && 'Data Reconciled'}
              {overallStatus === 'warning' && 'Data Integrity Notice'}
              {overallStatus === 'discrepancy' && 'Data Mismatch Detected'}
            </span>

            <span className="text-[11px] text-[var(--color-text-muted)] af-tabular-num hidden sm:inline shrink-0">
              {reconciledCount}/{totalChecks} checks verified
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 min-[360px]:gap-1.5 sm:gap-2 flex-shrink-0">
          {discrepancyCount > 0 && (
            <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-[var(--color-negative-soft)] text-[var(--color-negative)] border border-[var(--color-negative-border)] text-[9.5px] min-[360px]:text-[10px] font-semibold af-tabular-num whitespace-nowrap">
              {discrepancyCount} mismatch{discrepancyCount > 1 ? 'es' : ''}
            </span>
          )}
          {warningCount > 0 && discrepancyCount === 0 && (
            <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-[var(--color-warning-soft)] text-[var(--color-warning)] border border-[var(--color-warning-border)] text-[9.5px] min-[360px]:text-[10px] font-semibold af-tabular-num whitespace-nowrap">
              {warningCount} notice{warningCount > 1 ? 's' : ''}
            </span>
          )}

          <div className="p-0.5 min-[360px]:p-1 rounded-lg bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)] shrink-0">
            {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </div>
        </div>
      </button>

      {/* Expanded Details Panel */}
      {isOpen && (
        <>
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px] z-40 sm:hidden"
            onClick={() => setIsOpen(false)}
          />

          <div
            id="data-health-details-modal"
            className="fixed inset-x-3 bottom-3 top-20 sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[580px] bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] rounded-3xl shadow-2xl p-4 sm:p-5 z-50 flex flex-col max-h-[85vh] sm:max-h-[640px]"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3.5 border-b border-[var(--color-divider)] flex-shrink-0 gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-2 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[var(--color-info)] shrink-0">
                  <Database className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-heading text-sm sm:text-base font-semibold text-[var(--color-text-primary)] truncate">
                    Financial Data Reconciliation
                  </h3>
                  <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                    Cross-module audit across Accounts, Investments, SIPs &amp; Cards
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {onRefresh && (
                  <button
                    type="button"
                    onClick={onRefresh}
                    title="Re-run integrity audit"
                    className="p-1.5 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-elevated)] text-[var(--color-text-secondary)] border border-[var(--color-border-subtle)] transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="px-2.5 py-1.5 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)] border border-[var(--color-border-subtle)] transition-colors cursor-pointer text-xs font-semibold"
                >
                  Close
                </button>
              </div>
            </div>

            {/* Overall Status Banner */}
            <div
              className={cn(
                'mt-3 p-3 rounded-2xl border flex items-start gap-2.5 flex-shrink-0',
                overallStatus === 'reconciled' &&
                  'bg-[var(--color-positive-soft)] border-[var(--color-positive-border)]',
                overallStatus === 'warning' &&
                  'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)]',
                overallStatus === 'discrepancy' &&
                  'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)]'
              )}
            >
              <div className="mt-0.5 shrink-0">
                {overallStatus === 'reconciled' && (
                  <CheckCircle2 className="w-4 h-4 text-[var(--color-positive)]" />
                )}
                {overallStatus === 'warning' && (
                  <AlertTriangle className="w-4 h-4 text-[var(--color-warning)]" />
                )}
                {overallStatus === 'discrepancy' && (
                  <XCircle className="w-4 h-4 text-[var(--color-negative)]" />
                )}
              </div>
              <div className="text-xs">
                <span
                  className="font-semibold block"
                  style={{
                    color:
                      overallStatus === 'reconciled'
                        ? 'var(--color-positive)'
                        : overallStatus === 'warning'
                        ? 'var(--color-warning)'
                        : 'var(--color-negative)',
                  }}
                >
                  {overallStatus === 'reconciled' && 'All Financial Values are 100% Reconciled'}
                  {overallStatus === 'warning' && 'Reconciliation Active — Observations Detected'}
                  {overallStatus === 'discrepancy' && 'Action Required: Mathematical Discrepancy Found'}
                </span>
                <span className="text-[11px] text-[var(--color-text-secondary)] block mt-0.5">
                  {overallStatus === 'reconciled' &&
                    'Every total matches the underlying persisted records without duplicate counting or hardcoded divergences.'}
                  {overallStatus === 'warning' &&
                    'Records are mathematically sound, but require user review for linked accounts or overdue dates.'}
                  {overallStatus === 'discrepancy' &&
                    'A disparity exists between module totals and underlying records. Inspect details below to resolve.'}
                </span>
              </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-1.5 mt-3 pb-1 overflow-x-auto flex-shrink-0">
              {[
                { key: 'all' as const, label: `All Checks (${totalChecks})` },
                {
                  key: 'discrepancies' as const,
                  label: `Discrepancies (${discrepancyCount})`,
                  hide: discrepancyCount === 0,
                },
                {
                  key: 'warnings' as const,
                  label: `Notices (${warningCount})`,
                  hide: warningCount === 0,
                },
                { key: 'passed' as const, label: `Reconciled (${reconciledCount})` },
              ]
                .filter((t) => !t.hide)
                .map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilter(tab.key)}
                    className={cn(
                      'px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer border',
                      filter === tab.key
                        ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] border-[var(--color-accent-primary)]'
                        : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)] hover:text-[var(--color-text-primary)]'
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
            </div>

            {/* Scrollable Audit List */}
            <div className="mt-3 flex-1 overflow-y-auto space-y-2 pr-1 text-xs">
              {filteredChecks.map((check) => {
                const isExpanded = expandedCheckId === check.id;
                return (
                  <div
                    key={check.id}
                    id={`check-item-${check.id}`}
                    className={cn(
                      'rounded-2xl border p-3 transition-colors',
                      check.status === 'reconciled' &&
                        'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)]',
                      check.status === 'warning' &&
                        'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)]',
                      check.status === 'discrepancy' &&
                        'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)]'
                    )}
                  >
                    <div
                      onClick={() => toggleExpand(check.id)}
                      className="flex items-start justify-between gap-2 cursor-pointer select-none"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <div className="mt-0.5 shrink-0">
                          {check.status === 'reconciled' && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--color-positive)]" />
                          )}
                          {check.status === 'warning' && (
                            <AlertTriangle className="w-3.5 h-3.5 text-[var(--color-warning)]" />
                          )}
                          {check.status === 'discrepancy' && (
                            <XCircle className="w-3.5 h-3.5 text-[var(--color-negative)]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-[var(--color-text-primary)] text-xs flex items-center gap-1.5 flex-wrap">
                            <span>{check.title}</span>
                            <span
                              className={cn(
                                'text-[9px] px-1.5 py-0.5 rounded uppercase font-semibold tracking-wider',
                                check.status === 'reconciled' &&
                                  'bg-[var(--color-positive-soft)] text-[var(--color-positive)]',
                                check.status === 'warning' &&
                                  'bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
                                check.status === 'discrepancy' &&
                                  'bg-[var(--color-negative-soft)] text-[var(--color-negative)]'
                              )}
                            >
                              {check.status}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--color-text-secondary)] mt-0.5">
                            {maskText(check.message)}
                          </p>
                        </div>
                      </div>

                      <div className="text-[var(--color-text-muted)] p-1 shrink-0">
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-3 pt-2.5 border-t border-[var(--color-divider)] space-y-2.5 text-[11px]">
                        {(check.expectedValue !== undefined || check.actualValue !== undefined) && (
                          <div className="grid grid-cols-2 gap-3 p-2.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)]">
                            <div>
                              <span className="text-[10px] text-[var(--color-text-muted)] block font-medium">
                                {check.expectedLabel || 'Expected Value'}
                              </span>
                              <span className="font-semibold text-[var(--color-text-primary)] af-tabular-num">
                                {typeof check.expectedValue === 'number'
                                  ? formatRupee(check.expectedValue)
                                  : String(check.expectedValue)}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-[var(--color-text-muted)] block font-medium">
                                {check.actualLabel || 'Actual Value'}
                              </span>
                              <span
                                className="font-semibold af-tabular-num"
                                style={{
                                  color:
                                    check.status === 'discrepancy'
                                      ? 'var(--color-negative)'
                                      : 'var(--color-positive)',
                                }}
                              >
                                {typeof check.actualValue === 'number'
                                  ? formatRupee(check.actualValue)
                                  : String(check.actualValue)}
                              </span>
                            </div>
                          </div>
                        )}

                        <div className="p-2.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] flex items-start gap-2">
                          <Info className="w-3.5 h-3.5 text-[var(--color-info)] mt-0.5 shrink-0" />
                          <div className="text-[var(--color-text-secondary)]">
                            <span className="font-semibold text-[var(--color-text-primary)] block">
                              Audit Guidance
                            </span>
                            <span>{maskText(check.guidance)}</span>
                          </div>
                        </div>

                        {check.affectedRecords && check.affectedRecords.length > 0 && (
                          <div className="space-y-1.5">
                            <span className="af-editorial-eyebrow text-[var(--color-text-muted)] block">
                              Affected Records ({check.affectedRecords.length})
                            </span>
                            <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                              {check.affectedRecords.map((rec) => (
                                <div
                                  key={rec.id}
                                  className="p-2 rounded-lg bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <span className="font-semibold text-[var(--color-text-primary)] truncate block">
                                      {rec.name}
                                    </span>
                                    <span className="text-[10px] text-[var(--color-text-muted)] block truncate">
                                      {maskText(rec.detail)}
                                    </span>
                                  </div>
                                  {rec.type && (
                                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] shrink-0">
                                      {rec.type}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {check.relatedRoute && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsOpen(false);
                              navigate(check.relatedRoute!);
                            }}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-info)] hover:underline pt-1 cursor-pointer"
                          >
                            <span>Open Related Module</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Footer */}
            <div className="pt-3 mt-2 border-t border-[var(--color-divider)] flex items-center justify-between gap-2 flex-shrink-0">
              <span className="text-[11px] text-[var(--color-text-dim)]">Ledger Diagnostics</span>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  navigate('/integrity');
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-info)] hover:underline cursor-pointer"
              >
                <span>Full Reconciliation Center</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
