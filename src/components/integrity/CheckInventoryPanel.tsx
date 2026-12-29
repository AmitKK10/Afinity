import React, { useMemo, useState } from 'react';
import { Search, ShieldCheck, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { IntegrityCheckResult } from '../../types';
import { DATA_INTEGRITY_CHECK_INVENTORY } from '../../utils/integrityMetadata';
import { cn } from '../../utils/cn';

interface CheckInventoryPanelProps {
  checks: IntegrityCheckResult[];
  className?: string;
}

export const CheckInventoryPanel: React.FC<CheckInventoryPanelProps> = ({ checks, className }) => {
  const [query, setQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | 'CRITICAL' | 'ATTENTION' | 'NOTICE'>('ALL');

  const inventoryWithStatus = useMemo(() => {
    return DATA_INTEGRITY_CHECK_INVENTORY.map((spec) => {
      const matching = checks.filter((c) => c.id.startsWith(spec.idPrefix));
      const errors = matching.filter((c) => c.status === 'ERROR').length;
      const warnings = matching.filter((c) => c.status === 'WARNING').length;
      const status = errors > 0 ? 'ERROR' : warnings > 0 ? 'WARNING' : 'PASS';
      return { spec, errors, warnings, status, count: matching.length };
    });
  }, [checks]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inventoryWithStatus.filter(({ spec }) => {
      if (severityFilter !== 'ALL' && spec.severity !== severityFilter) return false;
      if (!q) return true;
      return (
        spec.code.toLowerCase().includes(q) ||
        spec.name.toLowerCase().includes(q) ||
        spec.category.toLowerCase().includes(q) ||
        spec.sourceRecords.toLowerCase().includes(q) ||
        spec.validationRule.toLowerCase().includes(q)
      );
    });
  }, [inventoryWithStatus, query, severityFilter]);

  return (
    <section
      id="integrity-check-inventory"
      aria-label="Complete Integrity Check Inventory"
      className={cn(
        'af-card rounded-2xl p-5 sm:p-6 border border-[var(--color-border-default)] space-y-5',
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[var(--color-border-subtle)]">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-info)]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Authoritative Rule Catalog</span>
          </div>
          <h2 className="text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] font-heading tracking-tight">
            19-Check Integrity Inventory
          </h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            Every validation rule executed by <span className="font-mono">dataIntegrityService.ts</span> with source stores, failure conditions, and safe remediation steps.
          </p>
        </div>
        <span className="text-xs text-[var(--color-text-muted)] tabular-nums shrink-0">
          {filtered.length} / {DATA_INTEGRITY_CHECK_INVENTORY.length} rules
        </span>
      </div>

      {/* Search & Severity Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[var(--color-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search CHK-01, ASBA, Smart Split…"
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-info)]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] rounded-xl overflow-x-auto self-start sm:self-auto">
          {(['ALL', 'CRITICAL', 'ATTENTION', 'NOTICE'] as const).map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setSeverityFilter(sev)}
              className={cn(
                'px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap transition-colors',
                severityFilter === sev
                  ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
              )}
            >
              {sev === 'ALL' ? 'All' : sev.charAt(0) + sev.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Rule List */}
      <div className="divide-y divide-[var(--color-border-subtle)]">
        {filtered.map(({ spec, status, errors, warnings }) => (
          <article key={spec.code} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="font-mono text-xs font-semibold text-[var(--color-info)]">
                  {spec.code}
                </span>
                <h3 className="text-sm font-semibold text-[var(--color-text-primary)] font-heading">
                  {spec.name}
                </h3>
                <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-muted)]">
                  {spec.severity}
                </span>
              </div>

              <div className="inline-flex items-center gap-1.5 text-xs font-semibold shrink-0">
                {status === 'ERROR' ? (
                  <>
                    <XCircle className="w-3.5 h-3.5 text-[var(--color-negative)]" />
                    <span className="text-[var(--color-negative)]">{errors} error{errors > 1 ? 's' : ''}</span>
                  </>
                ) : status === 'WARNING' ? (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5 text-[var(--color-warning)]" />
                    <span className="text-[var(--color-warning)]">{warnings} warning{warnings > 1 ? 's' : ''}</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--color-positive)]" />
                    <span className="text-[var(--color-positive)]">Clean</span>
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              <div className="af-card-subtle p-3 rounded-xl border border-[var(--color-border-subtle)] space-y-0.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] block">
                  Source Records
                </span>
                <span className="text-[var(--color-text-secondary)] block break-words">{spec.sourceRecords}</span>
              </div>
              <div className="af-card-subtle p-3 rounded-xl border border-[var(--color-border-subtle)] space-y-0.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] block">
                  Validation Rule
                </span>
                <span className="text-[var(--color-text-primary)] block">{spec.validationRule}</span>
              </div>
              <div className="af-card-subtle p-3 rounded-xl border border-[var(--color-border-subtle)] space-y-0.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] block">
                  Failure Condition
                </span>
                <span className="text-[var(--color-text-secondary)] block">{spec.failureCondition}</span>
              </div>
              <div className="af-card-subtle p-3 rounded-xl border border-[var(--color-border-subtle)] space-y-0.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] block">
                  Safe Remediation
                </span>
                <span className="text-[var(--color-text-secondary)] block">{spec.remediation}</span>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};
