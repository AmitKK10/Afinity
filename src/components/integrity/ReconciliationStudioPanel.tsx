import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Scale,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ArrowRight,
  Info,
  FileSpreadsheet,
} from 'lucide-react';
import { ReconciliationReport } from '../../services/reconciliationService';
import { IPOApplication } from '../../types';
import { calculateTotalIPOBlockedFunds } from '../../services/calculations';
import { formatRupee, getGlobalDisplayPreferences, PRIVACY_MASK } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface ReconciliationStudioPanelProps {
  report: ReconciliationReport;
  ipoApplications: IPOApplication[];
  bankTotalIncludingFd: number;
  className?: string;
}

export const ReconciliationStudioPanel: React.FC<ReconciliationStudioPanelProps> = ({
  report,
  ipoApplications,
  bankTotalIncludingFd,
  className,
}) => {
  const navigate = useNavigate();
  const privacyOn = getGlobalDisplayPreferences().privacyMode;
  const maskText = (txt: string) =>
    privacyOn ? txt.replace(/₹[\d,.]+/g, `₹${PRIVACY_MASK}`) : txt;
  const activeIpos = (ipoApplications || []).filter((i) => {
    const st = String(i.ipoStatus || '').toLowerCase();
    return st === 'applied' || st === 'pending' || st === 'blocked';
  });
  const totalBlockedAsba = calculateTotalIPOBlockedFunds(ipoApplications || []);

  const allottedUnconverted = (ipoApplications || []).filter(
    (i) => String(i.ipoStatus || '').toLowerCase() === 'allotted' && !i.convertedHoldingId
  );

  return (
    <section
      id="reconciliation-studio-panel"
      aria-label="Reconciliation Studio"
      className={cn('space-y-6', className)}
    >
      {/* Top Parity Ledger Card */}
      <div className="af-card rounded-2xl p-5 sm:p-6 border border-[var(--color-border-default)] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[var(--color-border-subtle)]">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-info)]">
              <Scale className="w-3.5 h-3.5" />
              <span>Reconciliation Studio</span>
            </div>
            <h2 className="text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] font-heading tracking-tight">
              Cross-Module Expected vs Recorded Parity
            </h2>
            <p className="text-xs text-[var(--color-text-muted)]">
              9 independent mathematical assertions verifying balance equilibrium between Home, Accounts, Investments, SIPs, Credit Cards, and ASBA liens.
            </p>
          </div>

          <div
            className={cn(
              'px-3 py-1.5 rounded-xl border text-xs font-semibold shrink-0 whitespace-nowrap self-start',
              report.overallStatus === 'reconciled'
                ? 'bg-[var(--color-positive-soft)] border-[var(--color-positive-border)] text-[var(--color-positive)]'
                : report.overallStatus === 'warning'
                ? 'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)] text-[var(--color-warning)]'
                : 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)] text-[var(--color-negative)]'
            )}
          >
            {report.reconciledCount} / {report.totalChecks} Reconciled
          </div>
        </div>

        {/* Editorial Parity Table (Stacked mobile, aligned desktop) */}
        <div className="divide-y divide-[var(--color-border-subtle)]">
          {report.checks.map((check) => {
            const isOk = check.status === 'reconciled';
            const isWarn = check.status === 'warning';
            const Icon = isOk ? CheckCircle2 : isWarn ? AlertTriangle : XCircle;
            const tone = isOk
              ? 'text-[var(--color-positive)]'
              : isWarn
              ? 'text-[var(--color-warning)]'
              : 'text-[var(--color-negative)]';

            return (
              <article key={check.id} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Icon className={cn('w-4 h-4 shrink-0 mt-0.5', tone)} />
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-[var(--color-text-primary)] font-heading">
                        {check.title}
                      </h3>
                      <p className="text-xs text-[var(--color-text-secondary)] mt-0.5 leading-relaxed">
                        {maskText(check.message)}
                      </p>
                    </div>
                  </div>

                  <span
                    className={cn(
                      'text-[11px] font-semibold uppercase tracking-wider shrink-0 self-start sm:self-center',
                      tone
                    )}
                  >
                    {check.status}
                  </span>
                </div>

                {(check.expectedValue !== undefined || check.actualValue !== undefined) && (
                  <div className="grid grid-cols-1 min-[390px]:grid-cols-3 gap-2.5 text-xs pl-6 sm:pl-6">
                    <div className="af-card-subtle p-2.5 rounded-lg border border-[var(--color-border-subtle)]">
                      <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-muted)] block">
                        {check.expectedLabel || 'Expected'}
                      </span>
                      <span className="font-semibold text-[var(--color-text-primary)] tabular-nums">
                        {typeof check.expectedValue === 'number'
                          ? formatRupee(check.expectedValue)
                          : String(check.expectedValue ?? '—')}
                      </span>
                    </div>

                    <div className="af-card-subtle p-2.5 rounded-lg border border-[var(--color-border-subtle)]">
                      <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-muted)] block">
                        {check.actualLabel || 'Recorded'}
                      </span>
                      <span className="font-semibold text-[var(--color-text-primary)] tabular-nums">
                        {typeof check.actualValue === 'number'
                          ? formatRupee(check.actualValue)
                          : String(check.actualValue ?? '—')}
                      </span>
                    </div>

                    <div className="af-card-subtle p-2.5 rounded-lg border border-[var(--color-border-subtle)]">
                      <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-muted)] block">
                        Difference
                      </span>
                      <span className={cn('font-semibold tabular-nums', tone)}>
                        {typeof check.discrepancyAmount === 'number'
                          ? formatRupee(check.discrepancyAmount, { showSign: check.discrepancyAmount !== 0 })
                          : '₹0'}
                      </span>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pl-6 text-[11px] text-[var(--color-text-muted)]">
                  <span>{maskText(check.guidance)}</span>
                  {check.relatedRoute && (
                    <button
                      type="button"
                      onClick={() => navigate(check.relatedRoute!)}
                      className="inline-flex items-center gap-1 font-semibold text-[var(--color-info)] hover:underline cursor-pointer shrink-0"
                    >
                      <span>Open Module</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* ASBA Capital Reconciliation Statement & Import Reconciliation Link */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="af-card rounded-2xl p-5 sm:p-6 border border-[var(--color-border-default)] space-y-4">
          <div className="space-y-0.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-info)]">
              IPO / ASBA Capital Parity
            </span>
            <h3 className="text-base sm:text-lg font-semibold text-[var(--color-text-primary)] font-heading">
              Blocked Lien Reconciliation
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
              <span className="text-[11px] text-[var(--color-text-muted)] block">Active ASBA Liens</span>
              <span className="text-lg font-semibold font-heading text-[var(--color-text-primary)] tabular-nums mt-1 block">
                {formatRupee(totalBlockedAsba)}
              </span>
              <span className="text-[11px] text-[var(--color-text-muted)]">
                {activeIpos.length} active application{activeIpos.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="af-card-subtle p-3.5 rounded-xl border border-[var(--color-border-subtle)]">
              <span className="text-[11px] text-[var(--color-text-muted)] block">Bank + FD Capital</span>
              <span className="text-lg font-semibold font-heading text-[var(--color-text-primary)] tabular-nums mt-1 block">
                {formatRupee(bankTotalIncludingFd)}
              </span>
              <span className="text-[11px] text-[var(--color-text-muted)]">
                Includes active FDs
              </span>
            </div>
          </div>

          {allottedUnconverted.length > 0 && (
            <div className="p-3 rounded-xl bg-[var(--color-warning-soft)] border border-[var(--color-warning-border)] text-xs text-[var(--color-warning)]">
              {allottedUnconverted.length} allotted IPO application{allottedUnconverted.length > 1 ? 's' : ''} awaiting holding conversion.
            </div>
          )}

          <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
            ASBA blocked capital is included in Gross Assets and Net Worth but excluded from immediately spendable Emergency Reserve so you never mistake lien-locked cash for free liquidity.
          </p>

          <button
            type="button"
            onClick={() => navigate('/investments')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-info)] hover:underline cursor-pointer"
          >
            <span>Inspect IPO Applications</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="af-card rounded-2xl p-5 sm:p-6 border border-[var(--color-border-default)] space-y-4">
          <div className="space-y-0.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-info)]">
              Verified Root-Cause Log &amp; Imports
            </span>
            <h3 className="text-base sm:text-lg font-semibold text-[var(--color-text-primary)] font-heading">
              Historical Mismatch Resolution
            </h3>
          </div>

          <ul className="space-y-2.5 text-xs text-[var(--color-text-secondary)] leading-relaxed">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--color-positive)] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[var(--color-text-primary)]">Bank Balance Parity (resolved):</strong> aligned reconciliation Check 3 with <span className="font-mono">generatePortfolioSummary</span> (net bank balances + active FD principal), eliminating the prior definition mismatch.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--color-positive)] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[var(--color-text-primary)]">ASBA Net Worth Parity (resolved):</strong> passed <span className="font-mono">ipoApplications</span> into reconciliation Check 5 and integrity Check 15 so blocked IPO capital matches authoritative Net Worth.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Info className="w-4 h-4 text-[var(--color-info)] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[var(--color-text-primary)]">Physical-device note:</strong> all diagnostics evaluate strictly inside your local browser vault. No external server inspects your device&apos;s IndexedDB.
              </span>
            </li>
          </ul>

          <div className="pt-2 border-t border-[var(--color-border-subtle)] flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/settings')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs font-semibold text-[var(--color-info)] cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Money Manager Import History</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
