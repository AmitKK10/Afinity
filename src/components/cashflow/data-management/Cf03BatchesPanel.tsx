import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Eye, GitCompare, History, Undo2 } from 'lucide-react';
import { formatRupee, PRIVACY_MASK } from '../../../utils/formatters';
import type { CashflowTransaction, MoneyManagerImportBatch } from '../../../types';
import {
  buildCashflowExportCsv,
  computeImportBatchSummaries,
} from '../../../services/cashflowDataManagementService';
import { undoMoneyManagerImportBatch } from '../../../services/moneyManagerImportService';

interface Cf03BatchesPanelProps {
  transactions: CashflowTransaction[];
  storedBatches: MoneyManagerImportBatch[];
  privacyMode: boolean;
  onChanged: () => Promise<void>;
  onOpenReconcile: () => void;
  onNotice: (msg: string) => void;
}

export const Cf03BatchesPanel: React.FC<Cf03BatchesPanelProps> = ({
  transactions,
  storedBatches,
  privacyMode,
  onChanged,
  onOpenReconcile,
  onNotice,
}) => {
  const navigate = useNavigate();
  const [confirmUndoId, setConfirmUndoId] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const batches = useMemo(
    () => computeImportBatchSummaries(transactions, storedBatches),
    [transactions, storedBatches]
  );

  const fmt = (n: number) => (privacyMode ? `₹${PRIVACY_MASK}` : formatRupee(n));

  const handleExportBatch = (batchId: string, fileName: string) => {
    const rows = transactions.filter((t) => t.importBatchId === batchId);
    const csv = buildCashflowExportCsv(rows, { maskValues: privacyMode });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Batch_${batchId.slice(0, 12)}_${fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotice(`Exported ${rows.length} remaining records from batch.`);
  };

  const handleUndoBatch = async (batchId: string) => {
    setIsBusy(true);
    try {
      const res = await undoMoneyManagerImportBatch(batchId, 'User requested batch undo from Cashflow Data Center');
      setConfirmUndoId(null);
      await onChanged();
      onNotice(`Undid batch: removed ${res.removedCount} Tracking Only record(s) (balance impact: ${res.balanceComparison.identical ? '₹0' : 'check'}).`);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Batch undo failed.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-3" data-testid="cf03-batches-panel">
      {batches.length === 0 ? (
        <div className="p-6 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] border border-[var(--color-border-card)] text-center space-y-1">
          <History className="w-5 h-5 mx-auto text-[var(--color-text-muted)]" />
          <div className="text-sm font-semibold text-[var(--color-text-primary)]">No Import Batches Recorded</div>
          <p className="text-xs text-[var(--color-text-muted)]">
            Import a Money Manager file or structured CSV to track batch provenance, duplicates, and safe one-click undo here.
          </p>
        </div>
      ) : (
        batches.map((b) => (
          <div
            key={b.batchId}
            className="p-4 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] border border-[var(--color-border-card)] space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[var(--color-text-primary)] truncate">{b.fileName}</div>
                <div className="text-[11px] text-[var(--color-text-muted)]">
                  {b.sourceType.replace('_', ' ')} · {b.importedAt.slice(0, 10)} · ID: {b.batchId.slice(0, 16)}
                </div>
              </div>
              <div className="text-[11px] font-semibold text-[var(--color-accent-primary)] shrink-0">
                {b.currentRemainingCount} live / {b.importedCount} imported
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] af-tabular-num">
              <div className="p-2 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
                <div className="text-[var(--color-text-muted)]">Income</div>
                <div className="font-semibold text-[var(--color-positive)]">{fmt(b.recordedIncome)}</div>
              </div>
              <div className="p-2 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
                <div className="text-[var(--color-text-muted)]">Expenses</div>
                <div className="font-semibold text-[var(--color-negative)]">{fmt(b.recordedExpenses)}</div>
              </div>
              <div className="p-2 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
                <div className="text-[var(--color-text-muted)]">Dup / Rejected</div>
                <div className="font-semibold text-[var(--color-text-primary)]">{b.duplicateCount} / {b.rejectedCount}</div>
              </div>
              <div className="p-2 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
                <div className="text-[var(--color-text-muted)]">Date Range</div>
                <div className="font-semibold text-[var(--color-text-primary)] truncate">
                  {b.dateRange ? `${b.dateRange.start.slice(5)} → ${b.dateRange.end.slice(5)}` : '—'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => navigate(`/cashflow?from=batches&start=${b.dateRange?.start || ''}&end=${b.dateRange?.end || ''}`)}
                className="af-btn-secondary px-3 min-h-[34px] rounded-[var(--radius-control)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>View</span>
              </button>
              <button
                type="button"
                onClick={() => handleExportBatch(b.batchId, b.fileName)}
                className="af-btn-secondary px-3 min-h-[34px] rounded-[var(--radius-control)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={onOpenReconcile}
                className="af-btn-secondary px-3 min-h-[34px] rounded-[var(--radius-control)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <GitCompare className="w-3.5 h-3.5" />
                <span>Reconcile</span>
              </button>
              {b.canUndo && (
                confirmUndoId === b.batchId ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleUndoBatch(b.batchId)}
                      className="px-3 min-h-[34px] rounded-[var(--radius-control)] bg-[var(--color-negative)] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      Confirm Undo ({b.currentRemainingCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmUndoId(null)}
                      className="px-2.5 min-h-[34px] rounded-[var(--radius-control)] border border-[var(--color-border-default)] text-[11px] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmUndoId(b.batchId)}
                    className="px-3 min-h-[34px] rounded-[var(--radius-control)] border border-[var(--color-negative)]/40 text-[var(--color-negative)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span>Undo Batch</span>
                  </button>
                )
              )}
            </div>
          </div>
        ))
      )}
    </div>
  );
};
