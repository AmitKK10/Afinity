import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Download,
  FileSpreadsheet,
  ShieldCheck,
  RotateCcw,
  Loader2,
  Upload,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import { formatRupee } from '../../utils/formatters';
import {
  parseMoneyManagerWorkbook,
  parseMoneyManagerSheet,
  type MoneyManagerParseResult,
} from '../../services/moneyManagerParser';
import {
  buildReconciliationReport,
  exportReconciliationReportCsv,
  undoMoneyManagerImportBatch,
  type FinancialStateComparison,
  type ReconciliationBucketRow,
} from '../../services/moneyManagerImportService';
import { cn } from '../../utils/cn';

interface MoneyManagerReconciliationModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialParseResult?: MoneyManagerParseResult | null;
  initialBalanceComparison?: FinancialStateComparison;
}

type ReconTab = 'summary' | 'monthly' | 'category' | 'account' | 'discrepancies';

export const MoneyManagerReconciliationModal: React.FC<MoneyManagerReconciliationModalProps> = ({
  isOpen,
  onClose,
  initialParseResult,
  initialBalanceComparison,
}) => {
  const { cashflowTransactions, settings, refreshAllData } = useFinancialData();
  const fileRef = useRef<HTMLInputElement>(null);

  const [parseResult, setParseResult] = useState<MoneyManagerParseResult | null>(initialParseResult || null);
  const [balanceComparison] = useState<FinancialStateComparison | undefined>(initialBalanceComparison);
  const [activeTab, setActiveTab] = useState<ReconTab>('summary');
  const [error, setError] = useState<string | null>(null);
  const [undoBusyId, setUndoBusyId] = useState<string | null>(null);

  React.useEffect(() => {
    if (initialParseResult) {
      setParseResult(initialParseResult);
    }
  }, [initialParseResult]);

  const fmt = (n: number) => formatRupee(n);

  const importedMmTx = useMemo(
    () => (cashflowTransactions || []).filter((tx) => tx.source === 'MONEY_MANAGER'),
    [cashflowTransactions]
  );

  const report = useMemo(() => {
    if (!parseResult) return null;
    return buildReconciliationReport(parseResult, cashflowTransactions || [], {
      balanceComparison,
      accountMappings: settings?.moneyManagerAccountMappings,
    });
  }, [parseResult, cashflowTransactions, balanceComparison, settings?.moneyManagerAccountMappings]);

  const handleLoadSource = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const buf = await file.arrayBuffer();
      const wb = parseMoneyManagerWorkbook(buf, file.name, file.size);
      const sheet = wb.sheets[wb.recommendedSheetIndex];
      const parsed = parseMoneyManagerSheet(wb, wb.recommendedSheetIndex, {
        headerRowIndex: sheet.detectedHeaderRowIndex,
        mapping: sheet.suggestedMapping,
      });
      setParseResult(parsed);
      setActiveTab('summary');
    } catch (err: any) {
      setError(err?.message || 'Failed to read source file for reconciliation.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleExportCsv = () => {
    if (!report) return;
    const csv = exportReconciliationReportCsv(report);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `afinity_mm_reconciliation_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUndo = async (batchId: string) => {
    setUndoBusyId(batchId);
    try {
      await undoMoneyManagerImportBatch(batchId);
      await refreshAllData?.();
    } catch (err: any) {
      setError(err?.message || 'Unable to undo batch.');
    } finally {
      setUndoBusyId(null);
    }
  };

  const renderBucketRows = (rows: ReconciliationBucketRow[]) => (
    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
      {rows.map((r) => {
        const clean = r.countDiff === 0 && Math.abs(r.netDiff) < 0.01;
        return (
          <div
            key={r.key}
            className="p-3 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] space-y-1.5 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="font-bold text-[var(--color-text-primary)]">{r.label}</span>
                {r.sublabel && <span className="text-[var(--color-text-muted)] ml-1.5">• {r.sublabel}</span>}
              </div>
              <span
                className={cn(
                  'text-[10.5px] font-bold px-2 py-0.5 rounded-full tabular-nums',
                  clean ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'
                )}
              >
                {clean ? 'Matched' : `Diff ${r.countDiff >= 0 ? '+' : ''}${r.countDiff}`}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums">
              <div>
                <div className="text-[var(--color-text-muted)] font-sans">Source</div>
                <div className="text-[var(--color-text-primary)]">{r.sourceCount} tx • {fmt(r.sourceNet)}</div>
              </div>
              <div>
                <div className="text-[var(--color-text-muted)] font-sans">Imported</div>
                <div className="text-[var(--color-text-primary)]">{r.importedCount} tx • {fmt(r.importedNet)}</div>
              </div>
              <div>
                <div className="text-[var(--color-text-muted)] font-sans">Net Diff</div>
                <div className={Math.abs(r.netDiff) < 0.01 ? 'text-emerald-400' : 'text-amber-400'}>
                  {fmt(r.netDiff)}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );

  const batches = settings?.moneyManagerImportBatches || [];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2.5" data-ui-v2="">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <ShieldCheck className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[var(--color-text-primary)] font-heading leading-tight">
              Money Manager Reconciliation
            </h3>
            <p className="text-[11px] text-[var(--color-text-muted)]">
              Side-by-side audit • Source vs Imported Tracking-Only Data
            </p>
          </div>
        </div>
      }
      size="xl"
    >
      <div className="space-y-4 max-h-[78vh] overflow-y-auto pr-1" data-ui-v2="">
        {/* Source Picker */}
        <div className="p-3 rounded-2xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="text-xs text-[var(--color-text-secondary)]">
            <strong className="text-[var(--color-text-primary)]">{importedMmTx.length.toLocaleString('en-IN')}</strong> Money Manager tracking-only transaction(s) stored in Afinity.
            {parseResult ? ` Comparing against ${parseResult.fileName}.` : ''}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.csv"
              onChange={handleLoadSource}
              className="sr-only"
              id="mm-recon-upload-input"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="min-h-[40px] px-3 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{parseResult ? 'Compare Another File' : 'Load Source Excel/CSV'}</span>
            </button>
            {report && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="min-h-[40px] px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-400">
            {error}
          </div>
        )}

        {!report ? (
          <div className="space-y-4">
            <div className="p-6 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-center space-y-2">
              <FileSpreadsheet className="w-9 h-9 text-[var(--color-text-muted)] mx-auto" />
              <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                Load your Money Manager Excel or CSV file to run side-by-side reconciliation
              </p>
              <p className="text-xs text-[var(--color-text-muted)] max-w-md mx-auto">
                Your file is compared locally on this device against imported Tracking-Only records. No data leaves your browser.
              </p>
            </div>

            {batches.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                  Imported Batches
                </h4>
                {batches.map((b) => (
                  <div
                    key={b.batchId}
                    className="p-3 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--color-text-primary)] truncate">{b.fileName}</div>
                      <div className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                        {b.recordCount} records • Balance Verified: {b.balanceVerified ? 'Yes' : 'Pending'}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={undoBusyId === b.batchId}
                      onClick={() => handleUndo(b.batchId)}
                      className="min-h-[38px] px-3 rounded-lg bg-rose-500/12 border border-rose-500/30 text-rose-400 font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      {undoBusyId === b.batchId ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                      <span>Undo</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Status Banner */}
            <div
              className={cn(
                'p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-xs',
                report.summary.isFullyReconciled
                  ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-400'
                  : 'bg-amber-500/10 border-amber-500/35 text-amber-400'
              )}
            >
              <div className="flex items-center gap-2 font-semibold">
                {report.summary.isFullyReconciled ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {report.summary.isFullyReconciled
                    ? 'Fully Reconciled — Money Manager Source matches Imported Afinity Data'
                    : `${report.summary.unmatchedSourceCount} missing / ${report.discrepancies.length} discrepancy item(s) detected`}
                </span>
              </div>
              {report.balanceComparison && (
                <span className="font-mono font-bold shrink-0">
                  Balances: {report.balanceComparison.identical ? 'UNCHANGED' : 'DIFF'}
                </span>
              )}
            </div>

            {/* Tabs */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  ['summary', 'Summary'],
                  ['monthly', `Monthly (${report.monthly.length})`],
                  ['category', `Categories (${report.byCategory.length})`],
                  ['account', `Accounts (${report.byAccount.length})`],
                  ['discrepancies', `Issues (${report.discrepancies.length})`],
                ] as Array<[ReconTab, string]>
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={cn(
                    'min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap border cursor-pointer',
                    activeTab === tab
                      ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] border-[var(--color-accent-primary)]'
                      : 'bg-[var(--color-bg-elevated)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            {activeTab === 'summary' && (
              <div className="rounded-2xl border border-[var(--color-border-subtle)] overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-[var(--color-bg-elevated)] text-[var(--color-text-muted)]">
                    <tr>
                      <th className="text-left p-2.5 font-semibold">Metric</th>
                      <th className="text-right p-2.5 font-semibold">Money Manager</th>
                      <th className="text-right p-2.5 font-semibold">Imported Afinity</th>
                      <th className="text-right p-2.5 font-semibold">Difference</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border-subtle)] font-mono tabular-nums">
                    {[
                      ['Total Records', report.summary.sourceTotal, report.summary.importedTotal, report.summary.totalDiff, false],
                      ['Income Count', report.summary.sourceIncomeCount, report.summary.importedIncomeCount, report.summary.incomeCountDiff, false],
                      ['Expense Count', report.summary.sourceExpenseCount, report.summary.importedExpenseCount, report.summary.expenseCountDiff, false],
                      ['Transfer Count', report.summary.sourceTransferCount, report.summary.importedTransferCount, report.summary.transferCountDiff, false],
                      ['Income Total', report.summary.sourceIncomeTotal, report.summary.importedIncomeTotal, report.summary.incomeTotalDiff, true],
                      ['Expense Total', report.summary.sourceExpenseTotal, report.summary.importedExpenseTotal, report.summary.expenseTotalDiff, true],
                      ['Net Cashflow', report.summary.sourceNetCashflow, report.summary.importedNetCashflow, report.summary.netCashflowDiff, true],
                    ].map(([label, src, imp, diff, isMoney]) => (
                      <tr key={String(label)} className="bg-[var(--color-bg-subtle)]">
                        <td className="p-2.5 font-sans font-medium text-[var(--color-text-primary)]">{label}</td>
                        <td className="p-2.5 text-right text-[var(--color-text-secondary)]">
                          {isMoney ? fmt(Number(src)) : Number(src).toLocaleString('en-IN')}
                        </td>
                        <td className="p-2.5 text-right text-[var(--color-text-primary)] font-semibold">
                          {isMoney ? fmt(Number(imp)) : Number(imp).toLocaleString('en-IN')}
                        </td>
                        <td
                          className={cn(
                            'p-2.5 text-right font-bold',
                            Math.abs(Number(diff)) < 0.01 ? 'text-emerald-400' : 'text-amber-400'
                          )}
                        >
                          {isMoney ? fmt(Number(diff)) : Number(diff).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === 'monthly' && renderBucketRows(report.monthly)}
            {activeTab === 'category' && renderBucketRows(report.byCategory)}
            {activeTab === 'account' && renderBucketRows(report.byAccount)}

            {activeTab === 'discrepancies' && (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {report.discrepancies.length === 0 ? (
                  <div className="p-6 text-center text-xs text-emerald-400 font-semibold">
                    Zero discrepancies detected!
                  </div>
                ) : (
                  report.discrepancies.slice(0, 100).map((d, i) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] text-xs flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className={cn('font-semibold', d.severity === 'error' ? 'text-rose-400' : d.severity === 'warning' ? 'text-amber-400' : 'text-[var(--color-text-secondary)]')}>
                          {d.kind.replace(/_/g, ' ').toUpperCase()}
                        </div>
                        <div className="text-[var(--color-text-primary)]">{d.summary}</div>
                      </div>
                      {(d.sourceValue || d.importedValue) && (
                        <div className="text-[10.5px] font-mono text-[var(--color-text-muted)] text-right shrink-0">
                          {d.sourceValue && <div>Src: {d.sourceValue}</div>}
                          {d.importedValue && <div>Imp: {d.importedValue}</div>}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};
