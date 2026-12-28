import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Info,
  ChevronDown,
  ChevronUp,
  Search,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import { IntegrityCheckResult, IntegrityStatus } from '../../types';
import { cn } from '../../utils/cn';

interface IntegrityCheckTableProps {
  checks: IntegrityCheckResult[];
  className?: string;
}

export const IntegrityCheckTable: React.FC<IntegrityCheckTableProps> = ({ checks, className }) => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<IntegrityStatus | 'ALL'>('ALL');
  const [expandedCheckId, setExpandedCheckId] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState<number>(50);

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

  const toggleExpand = (id: string) => {
    setExpandedCheckId((prev) => (prev === id ? null : id));
  };

  const getStatusIcon = (status: IntegrityStatus) => {
    switch (status) {
      case 'ERROR':
        return <XCircle className="w-4 h-4 text-rose-400" />;
      case 'WARNING':
        return <AlertTriangle className="w-4 h-4 text-amber-400" />;
      case 'PASS':
      case 'INFO':
      default:
        return <CheckCircle2 className="w-4 h-4 text-emerald-400" />;
    }
  };

  const getStatusBadge = (status: IntegrityStatus, severity: string) => {
    switch (status) {
      case 'ERROR':
        return (
          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-rose-950/60 border border-rose-800/60 text-rose-300">
            ERROR · {severity}
          </span>
        );
      case 'WARNING':
        return (
          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-amber-950/60 border border-amber-800/60 text-amber-300">
            WARNING · {severity}
          </span>
        );
      case 'PASS':
      case 'INFO':
      default:
        return (
          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-950/60 border border-emerald-800/60 text-emerald-300">
            PASS
          </span>
        );
    }
  };

  return (
    <div id="integrity-check-table" className={cn('space-y-4', className)}>
      {/* Controls Bar: Search & Status Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search checks by ID, title..."
            className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 focus:border-cyan-500/50 text-xs text-white placeholder-slate-500 font-mono focus:outline-none transition-colors"
          />
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl self-start sm:self-auto overflow-x-auto">
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={cn(
              'px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap',
              statusFilter === 'ALL'
                ? 'bg-slate-800 text-white font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            )}
          >
            All ({checks.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('ERROR')}
            className={cn(
              'px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5',
              statusFilter === 'ERROR'
                ? 'bg-rose-950/60 text-rose-300 font-semibold border border-rose-800/60'
                : 'text-slate-400 hover:text-rose-300'
            )}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
            Errors ({statusCounts.error})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('WARNING')}
            className={cn(
              'px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5',
              statusFilter === 'WARNING'
                ? 'bg-amber-950/60 text-amber-300 font-semibold border border-amber-800/60'
                : 'text-slate-400 hover:text-amber-300'
            )}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
            Warnings ({statusCounts.warning})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('PASS')}
            className={cn(
              'px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap',
              statusFilter === 'PASS'
                ? 'bg-emerald-950/60 text-emerald-300 font-semibold border border-emerald-800/60'
                : 'text-slate-400 hover:text-slate-200'
            )}
          >
            Passed ({statusCounts.pass})
          </button>
        </div>
      </div>

      {/* Checks List */}
      {filteredChecks.length === 0 ? (
        <div className="p-8 rounded-2xl bg-slate-900/30 border border-slate-800/60 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
          <p className="text-sm font-semibold text-white">No items match the selected filter</p>
          <p className="text-xs text-slate-400">All evaluated checks within this scope satisfied integrity criteria.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {pagedChecks.map((check) => {
            const isExpanded = expandedCheckId === check.id;

            return (
              <div
                key={check.id}
                className={cn(
                  'rounded-2xl border transition-all duration-200 overflow-hidden',
                  check.status === 'ERROR'
                    ? 'border-rose-900/40 bg-rose-950/10 hover:border-rose-700/60'
                    : check.status === 'WARNING'
                    ? 'border-amber-900/40 bg-amber-950/10 hover:border-amber-700/60'
                    : 'border-slate-800/80 bg-slate-900/40 hover:border-slate-700'
                )}
              >
                {/* Clickable Header */}
                <div
                  onClick={() => toggleExpand(check.id)}
                  className="p-3.5 sm:p-4 flex items-center justify-between gap-3 cursor-pointer select-none"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="shrink-0">{getStatusIcon(check.status)}</div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-0.5 text-xs font-mono">
                        <span className="text-slate-500 font-semibold">{check.id}</span>
                        <span aria-hidden="true" className="text-slate-700">·</span>
                        <span className="text-cyan-400">{check.category}</span>
                      </div>
                      <h4 className="text-xs sm:text-sm font-bold text-white font-heading truncate">
                        {check.title}
                      </h4>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {getStatusBadge(check.status, check.severity)}
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </div>

                {/* Expanded Details Drawer */}
                {isExpanded && (
                  <div className="px-4 pb-4 pt-2 border-t border-slate-800/80 space-y-3 bg-slate-950/40 text-xs font-mono">
                    <p className="text-slate-300 font-sans leading-relaxed">
                      {check.description}
                    </p>

                    {/* Metadata Table */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                      {check.entityType && (
                        <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                          <span className="text-slate-500 text-[10px] block">Entity Type</span>
                          <span className="text-white font-semibold">{check.entityType}</span>
                        </div>
                      )}

                      {check.entityId && (
                        <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 truncate">
                          <span className="text-slate-500 text-[10px] block">Entity ID</span>
                          <span className="text-slate-200 font-mono truncate">{check.entityId}</span>
                        </div>
                      )}

                      {check.difference && (
                        <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                          <span className="text-slate-500 text-[10px] block">Discrepancy (Δ)</span>
                          <span className="text-amber-400 font-bold">{check.difference}</span>
                        </div>
                      )}

                      {check.expected && (
                        <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                          <span className="text-slate-500 text-[10px] block">Expected Rule</span>
                          <span className="text-emerald-300">{check.expected}</span>
                        </div>
                      )}

                      {check.actual && (
                        <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                          <span className="text-slate-500 text-[10px] block">Actual Recorded</span>
                          <span className="text-slate-300">{check.actual}</span>
                        </div>
                      )}

                      {check.relatedIds && check.relatedIds.length > 0 && (
                        <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                          <span className="text-slate-500 text-[10px] block">Related References</span>
                          <span className="text-cyan-300 font-mono truncate block">
                            {check.relatedIds.join(', ')}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Navigation Link to Module */}
                    {check.route && (
                      <div className="pt-2 flex justify-end">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(check.route!);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 font-heading font-medium transition-colors cursor-pointer text-xs"
                        >
                          <span>Open Module ({check.route})</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {filteredChecks.length > pagedChecks.length && (
            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>
                Showing <strong className="text-white">{pagedChecks.length}</strong> of{' '}
                <strong className="text-white">{filteredChecks.length}</strong> checks
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((prev) => prev + 50)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-cyan-500/50 text-slate-200 font-medium cursor-pointer"
                >
                  Load {Math.min(50, filteredChecks.length - pagedChecks.length)} more
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleLimit(filteredChecks.length)}
                  className="px-3 py-1.5 rounded-lg text-cyan-300 hover:underline font-medium cursor-pointer"
                >
                  Show all
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
