import React, { useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  Download,
  FileSpreadsheet,
  FileText,
  Info,
  ShieldCheck,
  Table,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import {
  downloadCsvFile,
  generateRepositoryCsvs,
  type CsvDataset,
} from '../../utils/csvExporter';
import { cn } from '../../utils/cn';

interface CsvExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessToast: (msg: string) => void;
  onOpenPdfModal?: () => void;
}

export const CsvExportModal: React.FC<CsvExportModalProps> = ({
  isOpen,
  onClose,
  onSuccessToast,
  onOpenPdfModal,
}) => {
  const { exportBackup } = useFinancialData();
  const [isExportingMaster, setIsExportingMaster] = useState(false);
  const [exportingCategory, setExportingCategory] = useState<string | null>(null);
  const [generatedDatasets, setGeneratedDatasets] = useState<CsvDataset[] | null>(null);
  const [totalRows, setTotalRows] = useState(0);
  const [isPreparing, setIsPreparing] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setGeneratedDatasets(null);
      return;
    }

    let isMounted = true;
    setIsPreparing(true);
    exportBackup({ recordAudit: false })
      .then((data) => {
        if (!isMounted) return;
        const { datasets } = generateRepositoryCsvs(data);
        setGeneratedDatasets(datasets);
        setTotalRows(datasets.reduce((sum, ds) => sum + ds.rowCount, 0));
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) setIsPreparing(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, exportBackup]);

  const handleExportMasterCsv = async () => {
    setIsExportingMaster(true);
    try {
      const data = await exportBackup({ recordAudit: false });
      const { masterCsv } = generateRepositoryCsvs(data);
      const timestamp = new Date().toISOString().slice(0, 10);
      downloadCsvFile(masterCsv, `afinity_complete_financial_vault_${timestamp}.csv`);
      onSuccessToast('Master CSV exported');
    } catch {
      onSuccessToast('Failed to export Master CSV');
    } finally {
      setIsExportingMaster(false);
    }
  };

  const handleExportDataset = async (dataset: CsvDataset) => {
    setExportingCategory(dataset.category);
    try {
      const data = await exportBackup({ recordAudit: false });
      const { datasets } = generateRepositoryCsvs(data);
      const target = datasets.find((d) => d.category === dataset.category) || dataset;
      downloadCsvFile(target.csvContent, target.filename);
      onSuccessToast(`${dataset.category} CSV exported`);
    } catch {
      onSuccessToast(`Failed to export ${dataset.category}`);
    } finally {
      setExportingCategory(null);
    }
  };

  const handleExportAllIndividual = async () => {
    setIsExportingMaster(true);
    try {
      const data = await exportBackup({ recordAudit: false });
      const { datasets } = generateRepositoryCsvs(data);
      let count = 0;
      for (const ds of datasets) {
        if (ds.rowCount > 0) {
          downloadCsvFile(ds.csvContent, ds.filename);
          count += 1;
          await new Promise((r) => setTimeout(r, 140));
        }
      }
      onSuccessToast(`Exported ${count} CSV table${count === 1 ? '' : 's'}`);
    } catch {
      onSuccessToast('Failed during batch CSV export');
    } finally {
      setIsExportingMaster(false);
    }
  };

  const nonEmptyCount = generatedDatasets?.filter((d) => d.rowCount > 0).length || 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title="CSV Spreadsheet Export"
      subtitle="Portable UTF-8 spreadsheets for analysis — not a full restorable vault backup"
    >
      <div data-ui-v2="" className="space-y-4">
        {/* Summary Action Strip */}
        <div className="p-4 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl border border-[var(--color-positive-border)] bg-[var(--color-positive-soft)] text-[var(--color-positive)] flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
                Combined Vault CSV
              </h3>
              <p className="text-xs text-[var(--color-text-muted)] af-tabular-num mt-0.5">
                {totalRows} row{totalRows === 1 ? '' : 's'} across {nonEmptyCount} populated tables · UTF-8 BOM
              </p>
            </div>
          </div>

          <button
            type="button"
            id="export-master-csv-btn"
            onClick={() => void handleExportMasterCsv()}
            disabled={isExportingMaster || isPreparing}
            className="af-btn-primary min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>{isExportingMaster ? 'Exporting…' : 'Download Master CSV'}</span>
          </button>
        </div>

        {/* Formula-injection safety & backup distinction */}
        <div className="p-3.5 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-base)] flex items-start gap-2.5 text-[11px] text-[var(--color-text-muted)] leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-[var(--color-positive)] shrink-0 mt-0.5" />
          <span>
            Text cells beginning with formula characters (<code className="font-mono">= + - @</code>) are automatically neutralized while numeric amounts remain untouched. CSV files are unencrypted spreadsheet exports — use <strong className="text-[var(--color-text-primary)]">Vault Recovery Center</strong> for complete JSON backups.
          </span>
        </div>

        {/* Table Header Bar */}
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-secondary)]">
            <Table className="w-3.5 h-3.5" />
            <span>Individual Table Exports ({generatedDatasets?.length || 0})</span>
          </div>
          <button
            type="button"
            onClick={() => void handleExportAllIndividual()}
            disabled={isExportingMaster || isPreparing || nonEmptyCount === 0}
            className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-[var(--color-accent-primary-hover)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
          >
            <ArrowDownToLine className="w-3.5 h-3.5" />
            <span>Export All ({nonEmptyCount})</span>
          </button>
        </div>

        {/* Dataset List */}
        <div className="max-h-[290px] overflow-y-auto space-y-2 pr-1">
          {isPreparing ? (
            <div className="py-10 text-center text-xs text-[var(--color-text-muted)]">
              Scanning local tables…
            </div>
          ) : (
            (generatedDatasets || []).map((ds) => {
              const isDownloading = exportingCategory === ds.category;
              const hasData = ds.rowCount > 0;
              return (
                <div
                  key={ds.category}
                  className={cn(
                    'p-3 rounded-2xl border flex items-center justify-between gap-3 transition-colors',
                    hasData
                      ? 'border-[var(--color-border-subtle)] bg-[var(--color-bg-card)]'
                      : 'border-[var(--color-border-subtle)] bg-[var(--color-bg-base)] opacity-60'
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                        {ds.category}
                      </span>
                      <span className="text-[11px] af-tabular-num text-[var(--color-text-dim)]">
                        {ds.rowCount} {ds.rowCount === 1 ? 'row' : 'rows'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--color-text-muted)] truncate mt-0.5">
                      {ds.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleExportDataset(ds)}
                    disabled={isDownloading || !hasData}
                    className={cn(
                      'min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0',
                      hasData
                        ? 'border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-[var(--color-text-primary)] hover:border-[var(--color-accent-primary)] cursor-pointer'
                        : 'border-[var(--color-border-subtle)] bg-transparent text-[var(--color-text-dim)] cursor-not-allowed'
                    )}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isDownloading ? 'Exporting…' : 'Export'}</span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Cross-link to PDF */}
        {onOpenPdfModal && (
          <div className="pt-3 border-t border-[var(--color-border-subtle)] flex items-center justify-between gap-3">
            <span className="text-[11px] text-[var(--color-text-dim)] inline-flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span>Need print-ready statements?</span>
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPdfModal();
              }}
              className="min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[var(--color-accent-primary-hover)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Open Report Studio</span>
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
};
