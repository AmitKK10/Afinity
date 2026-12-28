import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { CashflowConfirmModal } from './CashflowConfirmModal';
import { useFinancialData } from '../../context/FinancialDataContext';
import { formatExactRupee, formatRupee } from '../../utils/formatters';
import {
  parseMoneyManagerSheet,
  parseMoneyManagerWorkbook,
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
  const [confirmUndoBatch, setConfirmUndoBatch] = useState<{ batchId: string; fileName: string; recordCount: number } | null>(null);

  React.useEffect(() => {
    if (initialParseResult) {
      setParseResult(initialParseResult);
    }
  }, [initialParseResult]);

  // Exact paise formatting for reconciliation audit precision (never loses paise!)
  const fmtExact = (n: number) => formatExactRupee(n);
  const fmtMasked = (n: number) => formatRupee(n);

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

  const executeConfirmedUndo = async () => {
    if (!confirmUndoBatch) return;
    const batchId = confirmUndoBatch.batchId;
    setUndoBusyId(batchId);
    setError(null);
    try {
      await undoMoneyManagerImportBatch(batchId);
      await refreshAllData?.();
      setConfirmUndoBatch(null);
    } catch (err: any) {
      setError(err?.message || 'Unable to undo batch.');
    } finally {
      setUndoBusyId(null);
    }
  };

  const renderBucketRows = (rows: ReconciliationBucketRow[]) => (
    <div className="divide-y divide-[var(--color-divider)] rounded-xl border border-[var(--color-border-subtle)] max-h-72 overflow-y-auto">
      {rows.map((r) => {
        const clean = r.countDiff === 0 && Math.abs(r.netDiff) < 0.005;
        return (
          <div key={r.key} className="p-3 bg-[var(--color-bg-elevated)] space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="font-semibold text-[var(--color-text-primary)]">{r.label}</span>
                {r.sublabel && <span className="text-[var(--color-text-muted)] ml-1.5">· {r.sublabel}</span>}
              </div>
              <span
                className="text-[11px] font-semibold af-tabular-num shrink-0"
                style={{ color: clean ? 'var(--color-positive)' : 'var(--color-warning)' }}
              >
                {clean ? 'Matched' : `Diff ${r.countDiff >= 0 ? '+' : ''}${r.countDiff}`}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-[11px] af-tabular-num">
              <div>
                <div className="text-[var(--color-text-muted)]">Source</div>
                <div className="text-[var(--color-text-primary)]">{r.sourceCount} tx · {fmtExact(r.sourceNet)}</div>
              </div>
              <div>
                <div className="text-[var(--color-text-muted)]">Imported</div>
                <div className="text-[var(--color-text-primary)]">{r.importedCount} tx · {fmtExact(r.importedNet)}</div>
              </div>
              <div>
                <div className="text-[var(--color-text-muted)]">Net Diff</div>
                <div
                  className="font-semibold"
                  style={{ color: Math.abs(r.netDiff) < 0.005 ? 'var(--color-positive)' : 'var(--color-warning)' }}
                >
                  {fmtExact(r.netDiff)}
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
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={
          <div className="flex items-center gap-2.5" data-ui-v2="true">
            <div
              className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--color-positive-soft)',
                borderColor: 'var(--color-positive-border)',
                color: 'var(--color-positive)',
              }}
            >
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[var(--color-text-primary)] font-heading leading-tight">
                Money Manager Reconciliation
              </h3>
              <p className="text-[11px] text-[var(--color-text-muted)]">
                Exact paise-level audit · Source vs Imported Tracking-Only Records
              </p>
            </div>
          </div>
        }
        size="xl"
      >
        <div className="space-y-4 max-h-[78vh] overflow-y-auto pr-1" data-ui-v2="true">
          {/* Source Picker */}
          <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="text-xs text-[var(--color-text-secondary)]">
              <strong className="text-[var(--color-text-primary)] af-tabular-num">
                {importedMmTx.length.toLocaleString('en-IN')}
              </strong>{' '}
              Money Manager tracking-only transaction(s) stored locally.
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
                className="min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-accent-primary)',
                  color: 'var(--color-accent-contrast)',
                }}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{parseResult ? 'Compare Another File' : 'Load Source Excel/CSV'}</span>
              </button>
              {report && (
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="af-btn-secondary min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
              )}
            </div>
          </div>

          {error && (
            <div
              className="p-3 rounded-xl border text-xs"
              style={{
                backgroundColor: 'var(--color-negative-soft)',
                borderColor: 'var(--color-negative-border)',
                color: 'var(--color-negative)',
              }}
            >
              {error}
            </div>
          )}

          {!report ? (
            <div className="space-y-4">
              <div className="p-6 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-center space-y-2">
                <FileSpreadsheet className="w-8 h-8 text-[var(--color-text-dim)] mx-auto" />
                <p className="font-heading text-sm font-semibold text-[var(--color-text-primary)]">
                  Load your Money Manager Excel or CSV file to reconcile
                </p>
                <p className="text-xs text-[var(--color-text-muted)] max-w-md mx-auto">
                  Verified locally on this device against imported Tracking-Only records. No data leaves your browser.
                </p>
              </div>

              {batches.length > 0 && (
                <div className="space-y-2">
                  <h4 className="af-editorial-eyebrow text-[var(--color-text-muted)]">
                    Imported Batches ({batches.length})
                  </h4>
                  <div className="divide-y divide-[var(--color-divider)] rounded-xl border border-[var(--color-border-subtle)] overflow-hidden">
                    {batches.map((b) => (
                      <div
                        key={b.batchId}
                        className="p-3 bg-[var(--color-bg-elevated)] flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[var(--color-text-primary)] truncate">{b.fileName}</div>
                          <div className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                            {b.recordCount.toLocaleString('en-IN')} records · Balance verified:{' '}
                            {b.balanceVerified ? 'Yes (₹0.00 diff)' : 'Pending'}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={undoBusyId === b.batchId}
                          onClick={() =>
                            setConfirmUndoBatch({
                              batchId: b.batchId,
                              fileName: b.fileName,
                              recordCount: b.recordCount,
                            })
                          }
                          className="min-h-[38px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                          style={{
                            backgroundColor: 'var(--color-negative-soft)',
                            borderColor: 'var(--color-negative-border)',
                            color: 'var(--color-negative)',
                          }}
                        >
                          {undoBusyId === b.batchId ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <RotateCcw className="w-3.5 h-3.5" />
                          )}
                          <span>Undo Batch</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Status Banner */}
              <div
                className="p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                style={{
                  backgroundColor: report.summary.isFullyReconciled
                    ? 'var(--color-positive-soft)'
                    : 'var(--color-warning-soft)',
                  borderColor: report.summary.isFullyReconciled
                    ? 'var(--color-positive-border)'
                    : 'var(--color-warning-border)',
                  color: report.summary.isFullyReconciled
                    ? 'var(--color-positive)'
                    : 'var(--color-warning)',
                }}
              >
                <div className="flex items-center gap-2 font-semibold">
                  {report.summary.isFullyReconciled ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {report.summary.isFullyReconciled
                      ? 'Fully Reconciled — Source matches Imported Afinity Data'
                      : `${report.summary.unmatchedSourceCount} missing · ${report.discrepancies.length} discrepancy item(s)`}
                  </span>
                </div>
                {report.balanceComparison && (
                  <span className="font-semibold af-tabular-num shrink-0">
                    Balances: {report.balanceComparison.identical ? 'UNCHANGED (₹0.00)' : 'DIFF DETECTED'}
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
                ).map(([tab, label]) => {
                  const active = activeTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveTab(tab)}
                      className={cn(
                        'min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap border cursor-pointer',
                        active
                          ? 'border-[var(--color-accent-primary)]'
                          : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]'
                      )}
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--color-accent-primary)',
                              color: 'var(--color-accent-contrast)',
                            }
                          : undefined
                      }
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {activeTab === 'summary' && (
                <div className="rounded-xl border border-[var(--color-border-subtle)] overflow-x-auto">
                  <table className="w-full text-xs min-w-[480px]">
                    <thead className="bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)]">
                      <tr>
                        <th className="text-left p-2.5 font-semibold">Metric</th>
                        <th className="text-right p-2.5 font-semibold">Money Manager</th>
                        <th className="text-right p-2.5 font-semibold">Imported Afinity</th>
                        <th className="text-right p-2.5 font-semibold">Exact Diff</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-divider)] af-tabular-num">
                      {[
                        ['Total Records', report.summary.sourceTotal, report.summary.importedTotal, report.summary.totalDiff, false],
                        ['Income Count', report.summary.sourceIncomeCount, report.summary.importedIncomeCount, report.summary.incomeCountDiff, false],
                        ['Expense Count', report.summary.sourceExpenseCount, report.summary.importedExpenseCount, report.summary.expenseCountDiff, false],
                        ['Transfer Count', report.summary.sourceTransferCount, report.summary.importedTransferCount, report.summary.transferCountDiff, false],
                        ['Income Total', report.summary.sourceIncomeTotal, report.summary.importedIncomeTotal, report.summary.incomeTotalDiff, true],
                        ['Expense Total', report.summary.sourceExpenseTotal, report.summary.importedExpenseTotal, report.summary.expenseTotalDiff, true],
                        ['Net Cashflow', report.summary.sourceNetCashflow, report.summary.importedNetCashflow, report.summary.netCashflowDiff, true],
                      ].map(([label, src, imp, diff, isMoney]) => {
                        const clean = Math.abs(Number(diff)) < 0.005;
                        return (
                          <tr key={String(label)} className="bg-[var(--color-bg-elevated)]">
                            <td className="p-2.5 font-medium text-[var(--color-text-primary)]">{label}</td>
                            <td className="p-2.5 text-right text-[var(--color-text-secondary)]">
                              {isMoney ? fmtExact(Number(src)) : Number(src).toLocaleString('en-IN')}
                            </td>
                            <td className="p-2.5 text-right text-[var(--color-text-primary)] font-semibold">
                              {isMoney ? fmtExact(Number(imp)) : Number(imp).toLocaleString('en-IN')}
                            </td>
                            <td
                              className="p-2.5 text-right font-semibold"
                              style={{ color: clean ? 'var(--color-positive)' : 'var(--color-warning)' }}
                            >
                              {isMoney ? fmtExact(Number(diff)) : Number(diff).toLocaleString('en-IN')}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'monthly' && renderBucketRows(report.monthly)}
              {activeTab === 'category' && renderBucketRows(report.byCategory)}
              {activeTab === 'account' && renderBucketRows(report.byAccount)}

              {activeTab === 'discrepancies' && (
                <div className="divide-y divide-[var(--color-divider)] rounded-xl border border-[var(--color-border-subtle)] max-h-72 overflow-y-auto">
                  {report.discrepancies.length === 0 ? (
                    <div
                      className="p-6 text-center text-xs font-semibold"
                      style={{ color: 'var(--color-positive)' }}
                    >
                      Zero discrepancies detected across source and imported records.
                    </div>
                  ) : (
                    report.discrepancies.slice(0, 100).map((d, i) => (
                      <div
                        key={i}
                        className="p-3 bg-[var(--color-bg-elevated)] text-xs flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div
                            className="font-semibold text-[11px]"
                            style={{
                              color:
                                d.severity === 'error'
                                  ? 'var(--color-negative)'
                                  : d.severity === 'warning'
                                  ? 'var(--color-warning)'
                                  : 'var(--color-text-secondary)',
                            }}
                          >
                            {d.kind.replace(/_/g, ' ').toUpperCase()}
                          </div>
                          <div className="text-[var(--color-text-primary)]">{d.summary}</div>
                        </div>
                        {(d.sourceValue || d.importedValue) && (
                          <div className="text-[11px] af-tabular-num text-[var(--color-text-muted)] text-right shrink-0">
                            {d.sourceValue && <div>Src: {d.sourceValue}</div>}
                            {d.importedValue && <div>Imp: {d.importedValue}</div>}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              <p className="text-[11px] text-[var(--color-text-dim)] af-tabular-num">
                Audit tables always display exact paise precision. Standard ledger view respects Privacy Mode ({fmtMasked(report.summary.importedNetCashflow)}).
              </p>
            </div>
          )}
        </div>
      </Modal>

      <CashflowConfirmModal
        isOpen={Boolean(confirmUndoBatch)}
        title="Undo Money Manager Import Batch"
        subtitle={confirmUndoBatch?.fileName}
        description="This will remove only the Tracking-Only records imported in this specific batch. All native Afinity transactions, other import batches, and live account balances remain untouched."
        detailLines={
          confirmUndoBatch
            ? [
                `${confirmUndoBatch.recordCount.toLocaleString('en-IN')} imported record(s) will be removed`,
                'Expected live balance impact: ₹0.00',
              ]
            : undefined
        }
        confirmLabel="Undo Import Batch"
        tone="danger"
        isBusy={Boolean(undoBusyId)}
        confirmId="confirm-mm-recon-undo-btn"
        onConfirm={executeConfirmedUndo}
        onCancel={() => setConfirmUndoBatch(null)}
      />
    </>
  );
};
