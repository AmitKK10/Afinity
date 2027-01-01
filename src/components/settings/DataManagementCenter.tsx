import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Database,
  Download,
  ExternalLink,
  History,
  HardDrive,
  RefreshCw,
  Search,
  Tags,
  Smartphone,
  FileText,
  Archive,
  X,
} from 'lucide-react';
import { db } from '../../services/db';
import { useFinancialData } from '../../context/FinancialDataContext';
import { formatFinancialDate } from '../../utils/formatters';
import { cn } from '../../utils/cn';

const STORE_LABELS: ReadonlyArray<{ key: string; label: string }> = [
  { key: 'banks', label: 'Banks' },
  { key: 'bankAccounts', label: 'Bank Accounts' },
  { key: 'fixedDeposits', label: 'Fixed Deposits' },
  { key: 'cashHoldings', label: 'Cash Holdings' },
  { key: 'wallets', label: 'Digital Wallets' },
  { key: 'walletTransactions', label: 'Wallet Transactions' },
  { key: 'creditCards', label: 'Credit Cards' },
  { key: 'creditLimitGroups', label: 'Credit Limit Groups' },
  { key: 'creditCardPayments', label: 'Credit Card Payments' },
  { key: 'investmentHoldings', label: 'Investment Holdings' },
  { key: 'ipoApplications', label: 'IPO Applications' },
  { key: 'khatabookEntries', label: 'Khatabook Entries' },
  { key: 'sips', label: 'SIP Records' },
  { key: 'transfers', label: 'Internal Transfers' },
  { key: 'snapshots', label: 'Wealth Snapshots' },
  { key: 'balanceHistory', label: 'Balance History' },
  { key: 'auditEvents', label: 'Audit Events' },
  { key: 'settings', label: 'Settings' },
  { key: 'transactionCategories', label: 'Categories' },
  { key: 'cashflowTransactions', label: 'Cashflow Transactions' },
];

interface StorageEstimateState {
  supported: boolean;
  usageBytes: number | null;
  quotaBytes: number | null;
}

function formatBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes)) return 'Unavailable';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export interface DataManagementCenterProps {
  onOpenPdfModal?: () => void;
  onCloseParent: () => void;
  onSuccessToast: (msg: string) => void;
}

export const DataManagementCenter: React.FC<DataManagementCenterProps> = ({
  onOpenPdfModal,
  onCloseParent,
  onSuccessToast,
}) => {
  const navigate = useNavigate();
  const { auditEvents, settings } = useFinancialData();

  const [storeCounts, setStoreCounts] = useState<Record<string, number>>({});
  const [isLoadingCounts, setIsLoadingCounts] = useState(false);
  const [storageEstimate, setStorageEstimate] = useState<StorageEstimateState>({
    supported: false,
    usageBytes: null,
    quotaBytes: null,
  });
  const [activeView, setActiveView] = useState<'inventory' | 'audit' | 'batches'>('inventory');
  const [auditQuery, setAuditQuery] = useState('');

  const loadDiagnostics = async () => {
    setIsLoadingCounts(true);
    try {
      const entries = await Promise.all(
        STORE_LABELS.map(async (s) => {
          try {
            const count = await db.table(s.key).count();
            return [s.key, count] as const;
          } catch {
            return [s.key, 0] as const;
          }
        })
      );
      setStoreCounts(Object.fromEntries(entries));

      if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
        try {
          const est = await navigator.storage.estimate();
          setStorageEstimate({
            supported: true,
            usageBytes: typeof est.usage === 'number' ? est.usage : null,
            quotaBytes: typeof est.quota === 'number' ? est.quota : null,
          });
        } catch {
          setStorageEstimate({ supported: false, usageBytes: null, quotaBytes: null });
        }
      }
    } finally {
      setIsLoadingCounts(false);
    }
  };

  useEffect(() => {
    void loadDiagnostics();
  }, [auditEvents.length]);

  const totalRecords = useMemo(
    () => Object.values(storeCounts).reduce((sum, n) => sum + (n || 0), 0),
    [storeCounts]
  );

  const sortedAuditEvents = useMemo(() => {
    const q = auditQuery.trim().toLowerCase();
    return [...(auditEvents || [])]
      .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''))
      .filter((ev) => {
        if (!q) return true;
        return (
          ev.type.toLowerCase().includes(q) ||
          ev.entityType.toLowerCase().includes(q) ||
          (ev.entityName || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 60);
  }, [auditEvents, auditQuery]);

  const importBatches = settings?.moneyManagerImportBatches || [];

  const handleExportDiagnostics = () => {
    const typeCounts: Record<string, number> = {};
    for (const ev of auditEvents || []) {
      typeCounts[ev.type] = (typeCounts[ev.type] || 0) + 1;
    }

    // Strictly sanitized diagnostics: zero financial amounts, names, PIN hashes, or WebAuthn credentials
    const payload = {
      reportType: 'AFINITY_DIAGNOSTICS_SUMMARY',
      generatedAt: new Date().toISOString(),
      databaseName: 'AfinityDB',
      schemaVersion: db.verno,
      dataVersion: settings?.dataVersion ?? 2,
      storeCount: STORE_LABELS.length,
      totalRecords,
      storeRecordCounts: storeCounts,
      auditEventTypeCounts: typeCounts,
      moneyManagerBatchCount: importBatches.length,
      browserStorageEstimate: storageEstimate,
      notes: 'Excludes financial amounts, account names, transaction notes, passcode hashes, and WebAuthn credentials.',
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `afinity-diagnostics-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onSuccessToast('Sanitized diagnostics summary exported');
  };

  const quickDestinations = [
    {
      id: 'dmc-open-cashflow-data',
      label: 'Cashflow Data Center',
      icon: Database,
      onClick: () => {
        onCloseParent();
        navigate('/cashflow/data-management');
      },
    },
    {
      id: 'dmc-open-categories',
      label: 'Category Library',
      icon: Tags,
      onClick: () => {
        onCloseParent();
        navigate('/categories');
      },
    },
    {
      id: 'dmc-open-archive',
      label: 'Wealth Archive',
      icon: Archive,
      onClick: () => {
        onCloseParent();
        navigate('/snapshots');
      },
    },
    {
      id: 'dmc-open-reports',
      label: 'Report Studio',
      icon: FileText,
      onClick: () => {
        if (onOpenPdfModal) {
          onCloseParent();
          onOpenPdfModal();
        }
      },
    },
    {
      id: 'dmc-open-widgets',
      label: 'Widget Gallery',
      icon: Smartphone,
      onClick: () => {
        onCloseParent();
        navigate('/widgets');
      },
    },
    {
      id: 'dmc-open-reset-recovery',
      label: 'Reset & Recovery',
      icon: RefreshCw,
      onClick: () => {
        onCloseParent();
        navigate('/settings/reset-recovery');
      },
    },
  ];

  return (
    <div id="data-management-center" data-ui-v2="true" className="space-y-5 pt-4 border-t border-[var(--color-border-subtle)]">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="af-editorial-eyebrow text-[var(--color-accent-primary-hover)]">
            Data Management Center
          </p>
          <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)] mt-0.5">
            Local Vault Inventory &amp; Audit History
          </h4>
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5 af-tabular-num">
            AfinityDB v{db.verno} · {STORE_LABELS.length} stores · {totalRecords.toLocaleString('en-IN')} total records
            {storageEstimate.supported && storageEstimate.usageBytes !== null
              ? ` · Browser usage: ${formatBytes(storageEstimate.usageBytes)}${
                  storageEstimate.quotaBytes !== null ? ` of ${formatBytes(storageEstimate.quotaBytes)}` : ''
                }`
              : ' · Storage quota not reported by browser'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadDiagnostics()}
            disabled={isLoadingCounts}
            className="min-h-[38px] px-3 rounded-lg border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', isLoadingCounts && 'animate-spin')} />
            <span>Refresh</span>
          </button>
          <button
            id="export-diagnostics-btn"
            type="button"
            onClick={handleExportDiagnostics}
            className="min-h-[38px] px-3 rounded-lg border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Diagnostics</span>
          </button>
        </div>
      </div>

      {/* Secondary Module Directory */}
      <div className="grid grid-cols-2 gap-2">
        {quickDestinations.map((dest) => {
          const Icon = dest.icon;
          return (
            <button
              key={dest.id}
              id={dest.id}
              type="button"
              onClick={dest.onClick}
              className="min-h-[44px] px-3 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] hover:border-[var(--color-border-highlight)] text-xs font-semibold text-[var(--color-text-primary)] flex items-center justify-between gap-2 cursor-pointer transition-colors"
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <Icon className="w-3.5 h-3.5 text-[var(--color-accent-primary-hover)] shrink-0" />
                <span className="truncate">{dest.label}</span>
              </span>
              <ExternalLink className="w-3 h-3 text-[var(--color-text-dim)] shrink-0" />
            </button>
          );
        })}
      </div>

      {/* View Switcher */}
      <div
        role="tablist"
        aria-label="Data Management views"
        className="flex items-center gap-1 border-b border-[var(--color-border-subtle)] pb-2 overflow-x-auto no-scrollbar"
      >
        {(
          [
            ['inventory', `Store Inventory (${STORE_LABELS.length})`, Database],
            ['audit', `Audit Trail (${auditEvents.length})`, History],
            ['batches', `Import Batches (${importBatches.length})`, HardDrive],
          ] as const
        ).map(([id, label, Icon]) => {
          const active = activeView === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveView(id)}
              className={cn(
                'min-h-[38px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer border',
                active
                  ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                  : 'bg-transparent border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Store Inventory */}
      {activeView === 'inventory' && (
        <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] overflow-hidden">
          <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:gap-px bg-[var(--color-border-subtle)]">
            {STORE_LABELS.map((store) => (
              <div
                key={store.key}
                className="bg-[var(--color-bg-card)] px-3.5 py-2.5 flex items-center justify-between text-xs"
              >
                <span className="text-[var(--color-text-secondary)] truncate">{store.label}</span>
                <span className="font-mono font-semibold text-[var(--color-text-primary)] af-tabular-num shrink-0 ml-2">
                  {(storeCounts[store.key] ?? 0).toLocaleString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Audit History */}
      {activeView === 'audit' && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--color-text-dim)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={auditQuery}
              onChange={(e) => setAuditQuery(e.target.value)}
              placeholder="Filter audit events by action, entity type, or label…"
              className="w-full min-h-[40px] pl-9 pr-9 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-border-highlight)]"
            />
            {auditQuery && (
              <button
                type="button"
                aria-label="Clear audit search"
                onClick={() => setAuditQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--color-text-muted)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="max-h-64 overflow-y-auto divide-y divide-[var(--color-border-subtle)] rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)]">
            {sortedAuditEvents.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--color-text-muted)]">
                No matching audit events recorded yet.
              </p>
            ) : (
              sortedAuditEvents.map((ev) => (
                <div key={ev.id} className="px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] font-semibold text-[var(--color-text-primary)] truncate">
                      {ev.type}
                    </p>
                    <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                      {ev.entityType}
                      {ev.entityName ? ` · ${ev.entityName}` : ''}
                    </p>
                  </div>
                  <span className="text-[11px] text-[var(--color-text-dim)] af-tabular-num whitespace-nowrap shrink-0">
                    {formatFinancialDate(ev.timestamp)}
                  </span>
                </div>
              ))
            )}
          </div>
          <p className="text-[11px] text-[var(--color-text-dim)]">
            Showing latest {sortedAuditEvents.length} of {auditEvents.length} local audit events.
          </p>
        </div>
      )}

      {/* Import Batch History */}
      {activeView === 'batches' && (
        <div className="divide-y divide-[var(--color-border-subtle)] rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] overflow-hidden">
          {importBatches.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--color-text-muted)]">
              No Money Manager historical import batches recorded in this vault.
            </p>
          ) : (
            importBatches.map((batch) => (
              <div key={batch.batchId} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--color-text-primary)] truncate">
                    {batch.fileName}
                    {batch.sheetName ? ` · ${batch.sheetName}` : ''}
                  </p>
                  <p className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                    {batch.recordCount.toLocaleString('en-IN')} records
                    {batch.dateRange ? ` · ${batch.dateRange.start} to ${batch.dateRange.end}` : ''}
                    {batch.balanceVerified ? ' · Verified ₹0.00 balance impact' : ''}
                  </p>
                </div>
                <span className="text-[11px] text-[var(--color-text-dim)] af-tabular-num shrink-0">
                  {formatFinancialDate(batch.importedAt)}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
