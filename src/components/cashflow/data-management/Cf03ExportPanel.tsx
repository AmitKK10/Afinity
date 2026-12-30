import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, FileJson, FileSpreadsheet, FileText, Info, ShieldAlert } from 'lucide-react';
import { formatRupee, PRIVACY_MASK } from '../../../utils/formatters';
import { cn } from '../../../utils/cn';
import type { CashflowTransaction, CashflowTransactionType, MoneyManagerImportBatch } from '../../../types';
import {
  buildCashflowExportCsv,
  buildCashflowExportJson,
  computeCashflowDataInventory,
  createCashflowBackup,
  filterCashflowForExport,
  type CashflowExportCriteria,
  type CashflowExportScope,
} from '../../../services/cashflowDataManagementService';
import { getAvailableMonthKeys, getAvailableYears, getIndianFinancialYearStartYear } from '../../../services/cashflowIntelligenceService';

interface Cf03ExportPanelProps {
  transactions: CashflowTransaction[];
  batches: MoneyManagerImportBatch[];
  knownAccountNames: string[];
  privacyMode: boolean;
  onNotice: (msg: string) => void;
}

function triggerDownload(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const Cf03ExportPanel: React.FC<Cf03ExportPanelProps> = ({
  transactions,
  batches,
  knownAccountNames,
  privacyMode,
  onNotice,
}) => {
  const navigate = useNavigate();
  const months = useMemo(() => getAvailableMonthKeys(transactions), [transactions]);
  const years = useMemo(() => getAvailableYears(transactions), [transactions]);
  const categories = useMemo(
    () => Array.from(new Set(transactions.map((t) => (t.categoryName || '').trim()).filter(Boolean))).sort(),
    [transactions]
  );
  const accounts = useMemo(
    () => Array.from(new Set(transactions.map((t) => (t.paymentSourceName || '').trim()).filter(Boolean))).sort(),
    [transactions]
  );

  const [scope, setScope] = useState<CashflowExportScope>('all');
  const [monthKey, setMonthKey] = useState<string>(() => months[months.length - 1] || new Date().toISOString().slice(0, 7));
  const [year, setYear] = useState<number>(() => getIndianFinancialYearStartYear(new Date()));
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [batchId, setBatchId] = useState<string>(batches[0]?.batchId || '');
  const [category, setCategory] = useState('ALL');
  const [account, setAccount] = useState('ALL');
  const [type, setType] = useState<CashflowTransactionType | 'ALL'>('ALL');
  const [balanceMode, setBalanceMode] = useState<'ALL' | 'TRACKING_ONLY' | 'LINKED_ACCOUNTING'>('ALL');
  const [source, setSource] = useState<'ALL' | 'MONEY_MANAGER' | 'AFINITY_NATIVE'>('ALL');
  const [allowUnmasked, setAllowUnmasked] = useState(false);

  const criteria: CashflowExportCriteria = useMemo(
    () => ({
      scope,
      monthKey: scope === 'month' ? monthKey : undefined,
      year: scope === 'year' || scope === 'indian_fy' ? year : undefined,
      customStart: scope === 'custom' ? customStart : undefined,
      customEnd: scope === 'custom' ? customEnd : undefined,
      batchId: scope === 'batch' ? batchId : undefined,
      category,
      account,
      type,
      balanceMode,
      source,
    }),
    [scope, monthKey, year, customStart, customEnd, batchId, category, account, type, balanceMode, source]
  );

  const filtered = useMemo(() => filterCashflowForExport(transactions, criteria), [transactions, criteria]);
  const previewInv = useMemo(() => computeCashflowDataInventory(filtered), [filtered]);

  const effectiveMask = privacyMode && !allowUnmasked;
  const fmt = (n: number) => (effectiveMask ? `₹${PRIVACY_MASK}` : formatRupee(n));

  const scopeLabel = useMemo(() => {
    if (scope === 'month') return monthKey;
    if (scope === 'year') return `CY_${year}`;
    if (scope === 'indian_fy') return `FY_${year}-${String(year + 1).slice(2)}`;
    if (scope === 'custom') return `${customStart || 'start'}_to_${customEnd || 'end'}`;
    if (scope === 'batch') return `batch_${(batchId || 'all').slice(0, 10)}`;
    return 'All_History';
  }, [scope, monthKey, year, customStart, customEnd, batchId]);

  const handleExportCsv = () => {
    const csv = buildCashflowExportCsv(filtered, { maskValues: effectiveMask });
    triggerDownload(csv, `Afinity_Cashflow_${scopeLabel}.csv`, 'text/csv;charset=utf-8;');
    onNotice(`Exported ${filtered.length} record(s) to formula-safe CSV${effectiveMask ? ' (privacy masked)' : ''}.`);
  };

  const handleExportJson = () => {
    const json = buildCashflowExportJson(filtered, scopeLabel, { maskValues: effectiveMask });
    triggerDownload(json, `Afinity_Cashflow_Export_${scopeLabel}.json`, 'application/json');
    onNotice(`Exported ${filtered.length} record(s) to structured JSON (non-restorable report format).`);
  };

  const handleExportBackup = async () => {
    const { json } = await createCashflowBackup({
      transactions: filtered,
      knownAccountNames,
      recordAudit: true,
    });
    triggerDownload(json, `Afinity_Cashflow_Backup_${scopeLabel}.json`, 'application/json');
    onNotice(`Created independent restorable Cashflow backup (${filtered.length} records, unencrypted local JSON).`);
  };

  return (
    <div className="space-y-4" data-testid="cf03-export-panel">
      <div className="p-4 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] border border-[var(--color-border-card)] space-y-3">
        <div>
          <h2 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">Export Scope &amp; Filters</h2>
          <p className="text-[11px] text-[var(--color-text-muted)]">Select the exact slice of Cashflow history to export.</p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {([
            { id: 'all', label: 'All History' },
            { id: 'month', label: 'Month' },
            { id: 'year', label: 'Calendar Year' },
            { id: 'indian_fy', label: 'Indian FY' },
            { id: 'custom', label: 'Custom Range' },
            { id: 'batch', label: 'Import Batch' },
          ] as const).map((s) => (
            <button
              key={s.id}
              type="button"
              id={`cf03-export-scope-${s.id}`}
              onClick={() => setScope(s.id)}
              className={cn(
                'px-3 py-1.5 min-h-[34px] rounded-[var(--radius-control)] border text-xs font-semibold cursor-pointer',
                scope === s.id
                  ? 'bg-[var(--color-accent-primary)] border-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                  : 'bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
              )}
            >
              {s.label}
            </button>
          ))}
        </div>

        {scope === 'month' && (
          <select
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="w-full sm:w-56 px-3 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)]"
          >
            {(months.length > 0 ? months : [monthKey]).map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        )}

        {(scope === 'year' || scope === 'indian_fy') && (
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="w-full sm:w-56 px-3 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)]"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {scope === 'indian_fy' ? `FY ${y}-${String(y + 1).slice(2)} (Apr–Mar)` : `Calendar Year ${y}`}
              </option>
            ))}
          </select>
        )}

        {scope === 'custom' && (
          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="px-3 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)]"
            />
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="px-3 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)]"
            />
          </div>
        )}

        {scope === 'batch' && (
          <select
            value={batchId}
            onChange={(e) => setBatchId(e.target.value)}
            className="w-full px-3 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)]"
          >
            {batches.length === 0 ? <option value="">No import batches found</option> : null}
            {batches.map((b) => (
              <option key={b.batchId} value={b.batchId}>{b.fileName} ({b.recordCount} rows)</option>
            ))}
          </select>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2 text-xs">
          <select value={type} onChange={(e) => setType(e.target.value as any)} className="px-2.5 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)]">
            <option value="ALL">All Types</option>
            <option value="INCOME">Income</option>
            <option value="EXPENSE">Expense</option>
            <option value="TRANSFER">Transfer</option>
            <option value="CARD_PAYMENT">Card Payment</option>
            <option value="INVESTMENT">Investment</option>
          </select>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-2.5 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)]">
            <option value="ALL">All Categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={account} onChange={(e) => setAccount(e.target.value)} className="px-2.5 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)]">
            <option value="ALL">All Accounts</option>
            {accounts.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <select value={balanceMode} onChange={(e) => setBalanceMode(e.target.value as any)} className="px-2.5 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)]">
            <option value="ALL">All Modes</option>
            <option value="TRACKING_ONLY">Tracking Only</option>
            <option value="LINKED_ACCOUNTING">Linked Accounting</option>
          </select>
          <select value={source} onChange={(e) => setSource(e.target.value as any)} className="px-2.5 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)]">
            <option value="ALL">All Origins</option>
            <option value="MONEY_MANAGER">Money Manager</option>
            <option value="AFINITY_NATIVE">Native Afinity</option>
          </select>
        </div>

        {privacyMode && (
          <label className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-subtle)] border border-[var(--color-warning)]/40 flex items-start gap-2 text-xs text-[var(--color-text-primary)] cursor-pointer">
            <input
              type="checkbox"
              checked={allowUnmasked}
              onChange={(e) => setAllowUnmasked(e.target.checked)}
              className="mt-0.5 accent-[var(--color-accent-primary)]"
            />
            <span className="flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-[var(--color-warning)] shrink-0" />
              <span>Global Privacy Mode is ON. Check to explicitly authorize exporting exact unmasked monetary values.</span>
            </span>
          </label>
        )}
      </div>

      {/* Live Preview */}
      <div className="p-4 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] border border-[var(--color-border-card)] space-y-3">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
          Export Preview — {filtered.length} matching records
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 af-tabular-num">
          <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
            <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Records</div>
            <div className="text-sm font-semibold text-[var(--color-text-primary)]">{previewInv.totalTransactions}</div>
          </div>
          <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
            <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Income</div>
            <div className="text-sm font-semibold text-[var(--color-positive)]">{fmt(previewInv.recordedIncome)}</div>
          </div>
          <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
            <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Expenses</div>
            <div className="text-sm font-semibold text-[var(--color-negative)]">{fmt(previewInv.recordedExpenses)}</div>
          </div>
          <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
            <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Net Operating</div>
            <div className="text-sm font-semibold text-[var(--color-text-primary)]">{fmt(previewInv.netOperatingCashflow)}</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            id="cf03-export-csv-btn"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
            className="af-btn-primary px-3.5 min-h-[38px] rounded-[var(--radius-control)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Formula-Safe CSV</span>
          </button>
          <button
            type="button"
            id="cf03-export-json-btn"
            disabled={filtered.length === 0}
            onClick={handleExportJson}
            className="af-btn-secondary px-3.5 min-h-[38px] rounded-[var(--radius-control)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <FileJson className="w-3.5 h-3.5" />
            <span>Structured JSON</span>
          </button>
          <button
            type="button"
            id="cf03-export-backup-btn"
            disabled={filtered.length === 0}
            onClick={handleExportBackup}
            className="af-btn-secondary px-3.5 min-h-[38px] rounded-[var(--radius-control)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <Download className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
            <span>Restorable Backup JSON</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/cashflow/reports')}
            className="af-btn-secondary px-3.5 min-h-[38px] rounded-[var(--radius-control)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
            <span>PDF Reports (CF 02)</span>
          </button>
        </div>

        <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[11px] text-[var(--color-text-secondary)] flex items-start gap-2">
          <Info className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0 mt-0.5" />
          <span>Native Excel (.xlsx) generation is not bundled, so spreadsheet exports are cleanly provided as formula-safe CSV. PDF statements open in the Cashflow Report Studio to avoid duplication.</span>
        </div>
      </div>
    </div>
  );
};
