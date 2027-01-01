import React, { Suspense, lazy, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Database,
  Download,
  FileText,
  GitCompare,
  History,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useFinancialData } from '../../../context/FinancialDataContext';
import { formatRupee, getGlobalDisplayPreferences, PRIVACY_MASK } from '../../../utils/formatters';
import { cn } from '../../../utils/cn';
import { computeCashflowDataInventory } from '../../../services/cashflowDataManagementService';

const Cf03ImportWizardPanel = lazy(() =>
  import('./Cf03ImportWizardPanel').then((m) => ({ default: m.Cf03ImportWizardPanel }))
);
const Cf03ExportPanel = lazy(() =>
  import('./Cf03ExportPanel').then((m) => ({ default: m.Cf03ExportPanel }))
);
const Cf03BackupRestorePanel = lazy(() =>
  import('./Cf03BackupRestorePanel').then((m) => ({ default: m.Cf03BackupRestorePanel }))
);
const Cf03BatchesPanel = lazy(() =>
  import('./Cf03BatchesPanel').then((m) => ({ default: m.Cf03BatchesPanel }))
);
const Cf03ReconciliationPanel = lazy(() =>
  import('./Cf03ReconciliationPanel').then((m) => ({ default: m.Cf03ReconciliationPanel }))
);
const Cf03ProtectedErasePanel = lazy(() =>
  import('./Cf03ProtectedErasePanel').then((m) => ({ default: m.Cf03ProtectedErasePanel }))
);

type DataCenterTab = 'inventory' | 'import' | 'export' | 'backup' | 'batches' | 'reconcile' | 'erase';

const TABS: ReadonlyArray<{ id: DataCenterTab; label: string; destructive?: boolean }> = [
  { id: 'inventory', label: 'Inventory' },
  { id: 'import', label: 'Import' },
  { id: 'export', label: 'Export' },
  { id: 'backup', label: 'Backup & Restore' },
  { id: 'batches', label: 'Batches' },
  { id: 'reconcile', label: 'Reconcile' },
  { id: 'erase', label: 'Erase History', destructive: true },
];

export const CashflowDataManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    cashflowTransactions = [],
    transactionCategories = [],
    bankAccounts = [],
    wallets = [],
    creditCards = [],
    cashHoldings = [],
    auditEvents = [],
    settings,
    refreshAllData,
  } = useFinancialData();

  const privacyMode = Boolean(getGlobalDisplayPreferences().privacyMode);
  const [activeTab, setActiveTab] = useState<DataCenterTab>('inventory');
  const [notice, setNotice] = useState<string | null>(null);

  const batches = settings?.moneyManagerImportBatches || [];
  const inventory = useMemo(
    () => computeCashflowDataInventory(cashflowTransactions, batches),
    [cashflowTransactions, batches]
  );

  const knownAccountNames = useMemo(
    () => [
      ...bankAccounts.map((b) => b.name),
      ...wallets.map((w) => w.name),
      ...creditCards.map((c) => c.name),
      ...cashHoldings.map((c) => c.name),
    ],
    [bankAccounts, wallets, creditCards, cashHoldings]
  );

  const fmt = (n: number) => (privacyMode ? `₹${PRIVACY_MASK}` : formatRupee(n));
  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice((cur) => (cur === msg ? null : cur)), 5500);
  };

  const handleChanged = async () => {
    await refreshAllData();
  };

  return (
    <div className="space-y-4 sm:space-y-5 max-w-5xl mx-auto pb-28 sm:pb-12 px-3 sm:px-0" data-testid="cf03-data-center">
      {/* Header */}
      <section
        className="p-4 sm:p-5 rounded-[var(--radius-card-lg)] border border-[var(--color-border-card)] shadow-[var(--card-shadow)] space-y-3"
        style={{ background: 'var(--gradient-hero)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--color-accent-primary)]">
              <Database className="w-3.5 h-3.5" />
              <span>Independent Cashflow Data Center</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold font-heading text-[var(--color-text-primary)] tracking-tight">
              Cashflow Data Management
            </h1>
            <p className="text-xs text-[var(--color-text-secondary)] max-w-2xl mt-0.5">
              Import, export, back up, restore, reconcile, and safely reset Cashflow history independently of your complete Afinity financial vault.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/cashflow')}
              className="af-btn-secondary px-3 min-h-[34px] rounded-[var(--radius-control)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Cashflow</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/cashflow/reports')}
              className="af-btn-secondary px-3 min-h-[34px] rounded-[var(--radius-control)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              <span>PDF Reports</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/settings/reset-recovery')}
              className="af-btn-secondary px-3 min-h-[34px] rounded-[var(--radius-control)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-[var(--color-warning)]" />
              <span>Full Vault Reset</span>
            </button>
          </div>
        </div>

        {/* Scrollable Tab Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              id={`cf03-tab-${t.id}`}
              onClick={() => setActiveTab(t.id)}
              className={cn(
                'px-3 py-1.5 min-h-[34px] rounded-[var(--radius-control)] border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer',
                activeTab === t.id
                  ? t.destructive
                    ? 'bg-[var(--color-negative)] border-[var(--color-negative)] text-white'
                    : 'bg-[var(--color-accent-primary)] border-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                  : t.destructive
                  ? 'bg-[var(--color-bg-surface)] border-[var(--color-negative)]/40 text-[var(--color-negative)]'
                  : 'bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      {notice && (
        <div className="p-3 rounded-[var(--radius-control)] bg-[var(--color-accent-primary-soft)] border border-[var(--color-accent-primary)]/40 text-xs font-medium text-[var(--color-text-primary)]">
          {notice}
        </div>
      )}

      {activeTab === 'inventory' && (
        <div className="space-y-4" data-testid="cf03-live-inventory">
          <div className="p-4 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] border border-[var(--color-border-card)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm sm:text-base font-semibold font-heading text-[var(--color-text-primary)]">
                  Live Database Inventory
                </h2>
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  Queried live from AfinityDB v11 — zero hardcoded historical counts.
                </p>
              </div>
              <span className="text-[11px] font-semibold text-[var(--color-text-secondary)] af-tabular-num">
                {inventory.earliestDate && inventory.latestDate
                  ? `${inventory.earliestDate} → ${inventory.latestDate}`
                  : 'No dated entries'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 af-tabular-num">
              {[
                { label: 'Total Records', val: String(inventory.totalTransactions) },
                { label: 'Income Records', val: String(inventory.incomeCount), tone: 'text-[var(--color-positive)]' },
                { label: 'Expense Records', val: String(inventory.expenseCount), tone: 'text-[var(--color-negative)]' },
                { label: 'Import Batches', val: String(inventory.importBatchesCount) },
                { label: 'Tracking Only', val: String(inventory.trackingOnlyCount) },
                { label: 'Linked Accounting', val: String(inventory.linkedAccountingCount), tone: 'text-[var(--color-positive)]' },
                { label: 'Money Manager', val: String(inventory.moneyManagerCount) },
                { label: 'Native Afinity', val: String(inventory.nativeAfinityCount) },
                { label: 'Recorded Income', val: fmt(inventory.recordedIncome), tone: 'text-[var(--color-positive)]' },
                { label: 'Recorded Expenses', val: fmt(inventory.recordedExpenses), tone: 'text-[var(--color-negative)]' },
                { label: 'Net Operating', val: fmt(inventory.netOperatingCashflow) },
                { label: 'Unresolved Cat.', val: String(inventory.unresolvedCount), tone: inventory.unresolvedCount > 0 ? 'text-[var(--color-warning)]' : undefined },
              ].map((kpi) => (
                <div key={kpi.label} className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--color-text-muted)]">{kpi.label}</div>
                  <div className={cn('text-sm sm:text-base font-semibold mt-0.5 truncate', kpi.tone || 'text-[var(--color-text-primary)]')}>
                    {kpi.val}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Actions (separating safe from destructive) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {([
              { id: 'import' as const, icon: Upload, title: 'Import Cashflow Data', desc: 'Excel (.xlsx), CSV, or converted JSON ledger' },
              { id: 'export' as const, icon: Download, title: 'Export Cashflow Data', desc: 'Scoped formula-safe CSV, JSON, or restorable backup' },
              { id: 'backup' as const, icon: ShieldCheck, title: 'Backup & Restore', desc: 'Independent AFINITY_CASHFLOW_BACKUP with SHA-256' },
              { id: 'batches' as const, icon: History, title: 'Manage Import Batches', desc: 'Inspect, export, reconcile & undo batches' },
              { id: 'reconcile' as const, icon: GitCompare, title: 'Reconcile Source Data', desc: 'Compare original export row-by-row & recover missing' },
              { id: 'erase' as const, icon: ShieldAlert, title: 'Erase Cashflow History', desc: 'Protected Tracking Only reset (Linked preserved)', danger: true },
            ]).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    'p-3.5 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] border text-left hover:border-[var(--color-border-focus)] transition-colors cursor-pointer space-y-1',
                    item.danger ? 'border-[var(--color-negative)]/40' : 'border-[var(--color-border-card)]'
                  )}
                >
                  <div className="flex items-center gap-2">
                    <Icon className={cn('w-4 h-4', item.danger ? 'text-[var(--color-negative)]' : 'text-[var(--color-accent-primary)]')} />
                    <span className={cn('text-sm font-semibold', item.danger ? 'text-[var(--color-negative)]' : 'text-[var(--color-text-primary)]')}>
                      {item.title}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--color-text-muted)]">{item.desc}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <Suspense
        fallback={
          <div className="p-6 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] border border-[var(--color-border-card)] text-xs text-[var(--color-text-muted)] text-center">
            Loading module...
          </div>
        }
      >
        {activeTab === 'import' && (
          <Cf03ImportWizardPanel
            existingTransactions={cashflowTransactions}
            existingCategories={transactionCategories}
            settings={settings}
            privacyMode={privacyMode}
            onChanged={handleChanged}
            onNotice={showNotice}
          />
        )}
        {activeTab === 'export' && (
          <Cf03ExportPanel
            transactions={cashflowTransactions}
            batches={batches}
            knownAccountNames={knownAccountNames}
            privacyMode={privacyMode}
            onNotice={showNotice}
          />
        )}
        {activeTab === 'backup' && (
          <Cf03BackupRestorePanel
            transactions={cashflowTransactions}
            knownAccountNames={knownAccountNames}
            privacyMode={privacyMode}
            onChanged={handleChanged}
            onNotice={showNotice}
          />
        )}
        {activeTab === 'batches' && (
          <Cf03BatchesPanel
            transactions={cashflowTransactions}
            storedBatches={batches}
            privacyMode={privacyMode}
            onChanged={handleChanged}
            onOpenReconcile={() => setActiveTab('reconcile')}
            onNotice={showNotice}
          />
        )}
        {activeTab === 'reconcile' && (
          <Cf03ReconciliationPanel
            transactions={cashflowTransactions}
            auditEvents={auditEvents}
            privacyMode={privacyMode}
            onChanged={handleChanged}
            onNotice={showNotice}
          />
        )}
        {activeTab === 'erase' && (
          <Cf03ProtectedErasePanel
            transactions={cashflowTransactions}
            batches={batches}
            knownAccountNames={knownAccountNames}
            privacyMode={privacyMode}
            onChanged={handleChanged}
            onNotice={showNotice}
          />
        )}
      </Suspense>
    </div>
  );
};
