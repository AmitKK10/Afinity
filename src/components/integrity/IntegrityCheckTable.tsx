import React, { useState, useMemo, useEffect } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Search,
  ChevronRight,
} from 'lucide-react';
import { IntegrityCheckResult, IntegrityStatus } from '../../types';
import { classifyIntegrityCheck } from '../../utils/integrityMetadata';
import { getGlobalDisplayPreferences, PRIVACY_MASK } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface IntegrityCheckTableProps {
  checks: IntegrityCheckResult[];
  onInspectCheck: (check: IntegrityCheckResult) => void;
  className?: string;
}

export const IntegrityCheckTable: React.FC<IntegrityCheckTableProps> = ({
  checks,
  onInspectCheck,
  className,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<IntegrityStatus | 'ALL'>('ALL');
  const [visibleLimit, setVisibleLimit] = useState<number>(50);
  const privacyOn = getGlobalDisplayPreferences().privacyMode;

  const statusCounts = useMemo(() => {
    let error = 0;
    let warning = 0;
    let pass = 0;
    for (let i = 0; i < checks.length; i++) {
      const s = checks[i].status;
      if (s === 'ERROR') error += 1;
      else if (s === 'WARNING') warning += 1;
      else pass += 1;
    }
    return { error, warning, pass };
  }, [checks]);

  const filteredChecks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return checks.filter((c) => {
      const matchesStatus =
        statusFilter === 'ALL'
          ? true
          : statusFilter === 'PASS'
          ? c.status === 'PASS' || c.status === 'INFO'
          : c.status === statusFilter;

      if (!matchesStatus) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        (c.entityId && c.entityId.toLowerCase().includes(q))
      );
    });
  }, [checks, statusFilter, searchQuery]);

  useEffect(() => {
    setVisibleLimit(50);
  }, [statusFilter, searchQuery, checks.length]);

  const pagedChecks = useMemo(
    () => filteredChecks.slice(0, visibleLimit),
    [filteredChecks, visibleLimit]
  );

  const maskRupees = (val?: string | number) => {
    if (val === undefined || val === null || val === '') return undefined;
    const str = String(val);
    if (!privacyOn) return str;
    return str.replace(/₹[\d,.]+/g, `₹${PRIVACY_MASK}`);
  };

  return (
    <section id="integrity-check-table" className={cn('space-y-4', className)}>
      {/* Search & Status Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[var(--color-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by ID, title, or record…"
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] focus:border-[var(--color-info)] text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none transition-colors"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] rounded-xl self-start sm:self-auto overflow-x-auto">
          {[
            { key: 'ALL' as const, label: `All (${checks.length})` },
            { key: 'ERROR' as const, label: `Errors (${statusCounts.error})` },
            { key: 'WARNING' as const, label: `Warnings (${statusCounts.warning})` },
            { key: 'PASS' as const, label: `Passed (${statusCounts.pass})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={cn(
                'px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap',
                statusFilter === tab.key
                  ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Ledger Rows */}
      {filteredChecks.length === 0 ? (
        <div className="af-card p-8 rounded-2xl border border-[var(--color-border-subtle)] text-center space-y-2">
          <CheckCircle2 className="w-7 h-7 text-[var(--color-positive)] mx-auto" />
          <p className="text-sm font-semibold text-[var(--color-text-primary)]">
            No items match the selected filter
          </p>
          <p className="text-xs text-[var(--color-text-muted)]">
            All checks in this scope satisfied integrity criteria.
          </p>
        </div>
      ) : (
        <div className="af-card rounded-2xl border border-[var(--color-border-default)] divide-y divide-[var(--color-border-subtle)] overflow-hidden">
          {pagedChecks.map((check) => {
            const cls = classifyIntegrityCheck(check);
            const isError = check.status === 'ERROR';
            const isWarn = check.status === 'WARNING';
            const StatusIcon = isError ? XCircle : isWarn ? AlertTriangle : CheckCircle2;
            const tone = isError
              ? 'text-[var(--color-negative)]'
              : isWarn
              ? 'text-[var(--color-warning)]'
              : 'text-[var(--color-positive)]';

            return (
              <button
                key={check.id}
                type="button"
                onClick={() => onInspectCheck(check)}
                className="w-full text-left p-4 flex items-center justify-between gap-3 hover:bg-[var(--color-bg-subtle)] transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <StatusIcon className={cn('w-4 h-4 shrink-0 mt-0.5', tone)} />
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                      <span className="font-mono text-[var(--color-text-muted)] break-all">{check.id}</span>
                      <span aria-hidden="true" className="text-[var(--color-text-dim)]">·</span>
                      <span className="text-[var(--color-info)] font-medium">{cls.label}</span>
                      {check.difference && (
                        <>
                          <span aria-hidden="true" className="text-[var(--color-text-dim)]">·</span>
                          <span className={cn('font-semibold tabular-nums', tone)}>
                            Δ {maskRupees(check.difference)}
                          </span>
                        </>
                      )}
                    </div>
                    <h4 className="text-sm font-semibold text-[var(--color-text-primary)] font-heading leading-snug">
                      {check.title}
                    </h4>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={cn(
                      'text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md border hidden sm:inline-block',
                      isError
                        ? 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)] text-[var(--color-negative)]'
                        : isWarn
                        ? 'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)] text-[var(--color-warning)]'
                        : 'bg-[var(--color-positive-soft)] border-[var(--color-positive-border)] text-[var(--color-positive)]'
                    )}
                  >
                    {check.status === 'INFO' ? 'PASS' : check.status}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[var(--color-text-muted)]" />
                </div>
              </button>
            );
          })}

          {filteredChecks.length > pagedChecks.length && (
            <div className="p-3.5 bg-[var(--color-bg-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-text-secondary)]">
              <span className="tabular-nums">
                Showing <strong className="text-[var(--color-text-primary)]">{pagedChecks.length}</strong> of{' '}
                <strong className="text-[var(--color-text-primary)]">{filteredChecks.length}</strong> checks
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((prev) => prev + 50)}
                  className="px-3 py-1.5 rounded-lg bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] text-[var(--color-text-primary)] font-semibold cursor-pointer"
                >
                  Load {Math.min(50, filteredChecks.length - pagedChecks.length)} more
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleLimit(filteredChecks.length)}
                  className="px-3 py-1.5 rounded-lg text-[var(--color-info)] hover:underline font-semibold cursor-pointer"
                >
                  Show all
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
