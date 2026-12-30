import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  BookOpen,
  Building2,
  Calendar,
  CreditCard as CreditCardIcon,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Info,
  Printer,
  Share2,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import { useSystemThemeSync } from '../../hooks/useSystemThemeSync';
import {
  downloadFinancialPdf,
  generateFinancialPdfBlob,
  type PdfDateRangePreset,
  type PdfExportOptions,
  type PdfReportCategory,
  type PdfReportStyle,
} from '../../utils/pdfExporter';
import { formatRupee } from '../../utils/formatters';
import type { ExportedBackupData } from '../../types';
import { cn } from '../../utils/cn';

export type { PdfReportCategory, PdfDateRangePreset, PdfExportOptions, PdfReportStyle };

interface PdfExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessToast: (msg: string) => void;
  onOpenCsvModal?: () => void;
  initialCategory?: PdfReportCategory;
}

const CATEGORY_OPTIONS: ReadonlyArray<{
  key: PdfReportCategory;
  title: string;
  shortLabel: string;
  icon: React.ElementType;
  description: string;
}> = [
  {
    key: 'all',
    title: 'Complete Balance-Sheet Statement',
    shortLabel: 'Full Vault',
    icon: Sparkles,
    description: 'Net worth, banks, fixed deposits, credit cards, cash, wallets, investments, and receivables.',
  },
  {
    key: 'banks',
    title: 'Banks & Fixed Deposits',
    shortLabel: 'Banks & FDs',
    icon: Building2,
    description: 'Savings and current accounts, term deposits, maturity dates, and estimated valuations.',
  },
  {
    key: 'credit_cards',
    title: 'Credit Cards & Liabilities',
    shortLabel: 'Credit Cards',
    icon: CreditCardIcon,
    description: 'Outstanding balances, shared limit pools, billing dates, and utilization ratios.',
  },
  {
    key: 'cash',
    title: 'Physical Cash & Denominations',
    shortLabel: 'Cash Vault',
    icon: Banknote,
    description: 'Cash accounts, locker totals, and note denomination breakdowns.',
  },
  {
    key: 'wallets',
    title: 'Digital Wallets & Rewards',
    shortLabel: 'Wallets',
    icon: Smartphone,
    description: 'Prepaid balances, stored value, and wallet cashback records.',
  },
  {
    key: 'investments',
    title: 'Investment Portfolio & IPOs',
    shortLabel: 'Investments',
    icon: TrendingUp,
    description: 'Equities, mutual funds, gold, ASBA blocked funds, and unrealized gain/loss.',
  },
  {
    key: 'khatabook',
    title: 'Dues & Receivables Ledger',
    shortLabel: 'Dues',
    icon: BookOpen,
    description: 'Peer lending, borrowing, settlement statuses, and due dates.',
  },
];

const REPORT_STYLES: ReadonlyArray<{
  key: PdfReportStyle;
  label: string;
  desc: string;
}> = [
  { key: 'private_banking_editorial', label: 'Editorial', desc: 'Obsidian & champagne header' },
  { key: 'minimal_statement', label: 'Minimal', desc: 'Ivory print-friendly hairline' },
  { key: 'compact_audit', label: 'Compact Audit', desc: 'Monochrome dense schedule' },
];

const DATE_PRESETS: ReadonlyArray<{ key: PdfDateRangePreset; label: string }> = [
  { key: 'all_time', label: 'All Time' },
  { key: 'this_month', label: 'This Month' },
  { key: 'previous_month', label: 'Prev Month' },
  { key: 'last_3_months', label: 'Last 3M' },
  { key: 'current_fy', label: 'Current FY' },
  { key: 'previous_fy', label: 'Previous FY' },
  { key: 'custom', label: 'Custom' },
];

export const PdfExportModal: React.FC<PdfExportModalProps> = ({
  isOpen,
  onClose,
  onSuccessToast,
  onOpenCsvModal,
  initialCategory = 'all',
}) => {
  const { exportBackup, netWorth } = useFinancialData();
  const { appearance } = useSystemThemeSync();
  const isPrivacyActive = Boolean(appearance.privacyMode);

  const [selectedCategory, setSelectedCategory] = useState<PdfReportCategory>(initialCategory);
  const [reportStyle, setReportStyle] = useState<PdfReportStyle>('private_banking_editorial');
  const [datePreset, setDatePreset] = useState<PdfDateRangePreset>('all_time');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [currencyPrefix, setCurrencyPrefix] = useState<'INR' | 'Rs.'>('INR');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');

  // Section & privacy controls
  const [includeSummaryCards, setIncludeSummaryCards] = useState(true);
  const [includePnL, setIncludePnL] = useState(true);
  const [includeDenominations, setIncludeDenominations] = useState(true);
  const [includeNotes, setIncludeNotes] = useState(true);
  const [includeCashflowSummary, setIncludeCashflowSummary] = useState(false);
  const [includeTransactionLedger, setIncludeTransactionLedger] = useState(false);
  const [includeSnapshots, setIncludeSnapshots] = useState(false);
  const [redactAccountIdentifiers, setRedactAccountIdentifiers] = useState(false);
  const [maskValues, setMaskValues] = useState<boolean>(isPrivacyActive);
  const [revealConfirmed, setRevealConfirmed] = useState(false);
  const [showAdvancedConfig, setShowAdvancedConfig] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [backupCache, setBackupCache] = useState<ExportedBackupData | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedCategory(initialCategory);
      setMaskValues(isPrivacyActive);
      setRevealConfirmed(false);
      exportBackup({ recordAudit: false })
        .then((d) => setBackupCache(d))
        .catch(() => setBackupCache(null));
    } else {
      if (previewBlobUrl) {
        URL.revokeObjectURL(previewBlobUrl);
        setPreviewBlobUrl(null);
      }
      setIsPreviewOpen(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialCategory, isPrivacyActive]);

  const counts = useMemo(() => {
    if (!backupCache) {
      return { banks: 0, cards: 0, cash: 0, wallets: 0, investments: 0, khatabook: 0, total: 0 };
    }
    const banks = (backupCache.bankAccounts || []).length + (backupCache.fixedDeposits || []).length;
    const cards = (backupCache.creditCards || []).length;
    const cash = (backupCache.cashHoldings || []).length;
    const wallets = (backupCache.wallets || []).length;
    const investments =
      (backupCache.investmentHoldings || []).length + (backupCache.ipoApplications || []).length;
    const khatabook = (backupCache.khatabookEntries || []).length;
    return {
      banks,
      cards,
      cash,
      wallets,
      investments,
      khatabook,
      total: banks + cards + cash + wallets + investments + khatabook,
    };
  }, [backupCache]);

  const currentOption = useMemo(
    () => CATEGORY_OPTIONS.find((c) => c.key === selectedCategory) || CATEGORY_OPTIONS[0],
    [selectedCategory]
  );

  const needsPrivacyConfirmation = isPrivacyActive && !maskValues && !revealConfirmed;

  const getExportPayload = async (): Promise<PdfExportOptions> => {
    const data = backupCache || (await exportBackup({ recordAudit: false }));
    return {
      data,
      category: selectedCategory,
      reportStyle,
      dateRangePreset: datePreset,
      customStartDate,
      customEndDate,
      currencyPrefix,
      includeSummaryCards,
      includePnL,
      includeDenominations,
      includeNotes,
      includeCashflowSummary,
      includeTransactionLedger,
      includeSnapshots,
      redactAccountIdentifiers,
      orientation,
      maskValues,
    };
  };

  const handleDownloadPdf = async () => {
    if (needsPrivacyConfirmation) {
      onSuccessToast('Confirm unmasked export before downloading exact values.');
      return;
    }
    setIsGenerating(true);
    try {
      const payload = await getExportPayload();
      const filename = await downloadFinancialPdf(payload);
      onSuccessToast(`PDF statement saved: ${filename}`);
      onClose();
    } catch {
      onSuccessToast('Failed to generate PDF document');
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePreviewPdf = async () => {
    if (needsPrivacyConfirmation) {
      onSuccessToast('Confirm unmasked export before previewing exact values.');
      return;
    }
    setIsGenerating(true);
    try {
      const payload = await getExportPayload();
      const { url } = await generateFinancialPdfBlob(payload);
      if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
      setPreviewBlobUrl(url);
      setIsPreviewOpen(true);
    } catch {
      onSuccessToast('Could not generate PDF preview');
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePrintDocument = async () => {
    if (needsPrivacyConfirmation) {
      onSuccessToast('Confirm unmasked export before printing exact values.');
      return;
    }
    setIsGenerating(true);
    try {
      const payload = await getExportPayload();
      const { url } = await generateFinancialPdfBlob(payload);
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.src = url;
      document.body.appendChild(iframe);
      iframe.onload = () => {
        setTimeout(() => {
          iframe.focus();
          iframe.contentWindow?.print();
          setTimeout(() => {
            if (document.body.contains(iframe)) document.body.removeChild(iframe);
            URL.revokeObjectURL(url);
          }, 3000);
        }, 300);
      };
      onSuccessToast('Opening print dialog…');
    } catch {
      onSuccessToast('Failed to open print dialog');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSharePdf = async () => {
    if (needsPrivacyConfirmation) {
      onSuccessToast('Confirm unmasked export before sharing exact values.');
      return;
    }
    if (!navigator.share) {
      await handleDownloadPdf();
      return;
    }
    setIsGenerating(true);
    try {
      const payload = await getExportPayload();
      const { blob, filename } = await generateFinancialPdfBlob(payload);
      const file = new File([blob], filename, { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'Afinity Financial Statement',
          text: `Afinity ${currentOption.title}`,
        });
        onSuccessToast('Statement shared');
      } else {
        await downloadFinancialPdf(payload);
        onSuccessToast('Statement downloaded');
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        await handleDownloadPdf();
      }
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen && !isPreviewOpen}
        onClose={onClose}
        size="2xl"
        title="Financial Report Studio"
        subtitle="Generate unencrypted, print-ready local PDF statements — no data leaves your device"
      >
        <div data-ui-v2="" className="space-y-5">
          {/* Editorial Summary Banner */}
          <div className="p-4 sm:p-5 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl border border-[var(--color-border-highlight)] bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
                  {currentOption.title}
                </h3>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5 leading-relaxed">
                  {currentOption.description}
                </p>
              </div>
            </div>
            <div className="sm:text-right border-t sm:border-t-0 border-[var(--color-border-subtle)] pt-2.5 sm:pt-0 shrink-0">
              <span className="text-[10px] uppercase tracking-widest font-semibold text-[var(--color-text-dim)] block">
                Live Net Worth
              </span>
              <span className="text-base font-semibold font-heading af-tabular-num text-[var(--color-text-primary)]">
                {maskValues ? 'INR ••••••' : formatRupee(netWorth)}
              </span>
            </div>
          </div>

          {/* 1. Statement Scope */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-widest text-[var(--color-text-secondary)]">
                Statement Scope
              </span>
              <span className="text-[11px] af-tabular-num text-[var(--color-text-dim)]">
                {counts.total} vault record{counts.total === 1 ? '' : 's'}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CATEGORY_OPTIONS.map((cat) => {
                const active = selectedCategory === cat.key;
                const Icon = cat.icon;
                const itemCount =
                  cat.key === 'all'
                    ? counts.total
                    : cat.key === 'banks'
                      ? counts.banks
                      : cat.key === 'credit_cards'
                        ? counts.cards
                        : cat.key === 'cash'
                          ? counts.cash
                          : cat.key === 'wallets'
                            ? counts.wallets
                            : cat.key === 'investments'
                              ? counts.investments
                              : counts.khatabook;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    id={`pdf-cat-${cat.key}`}
                    onClick={() => setSelectedCategory(cat.key)}
                    aria-pressed={active}
                    className={cn(
                      'min-h-[60px] p-3 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between gap-1',
                      active
                        ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                        : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:border-[var(--color-border-default)] hover:text-[var(--color-text-primary)]'
                    )}
                  >
                    <div className="flex items-center justify-between w-full">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="text-[11px] af-tabular-num text-[var(--color-text-dim)]">
                        {itemCount}
                      </span>
                    </div>
                    <span className="text-xs font-semibold truncate">{cat.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Report Style & Period */}
          <div className="space-y-4">
            <div className="space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-widest text-[var(--color-text-secondary)] block">
                Report Style
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {REPORT_STYLES.map((st) => {
                  const active = reportStyle === st.key;
                  return (
                    <button
                      key={st.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setReportStyle(st.key)}
                      className={cn(
                        'min-h-[54px] p-3 rounded-xl border text-left cursor-pointer transition-colors',
                        active
                          ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                          : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                      )}
                    >
                      <span className="text-xs font-semibold block">{st.label}</span>
                      <span className="text-[11px] text-[var(--color-text-dim)] block mt-0.5 leading-snug">
                        {st.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-widest text-[var(--color-text-secondary)] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>Reporting Period</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {DATE_PRESETS.map((preset) => {
                  const active = datePreset === preset.key;
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setDatePreset(preset.key)}
                      className={cn(
                        'min-h-[38px] px-2.5 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors',
                        active
                          ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                          : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                      )}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {datePreset === 'custom' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)]">
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-dim)] block mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)]"
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-dim)] block mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)]"
                />
              </div>
            </div>
          )}

          {/* 3. Report Privacy Mode Controls */}
          <div className="p-4 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <EyeOff className="w-4 h-4 text-[var(--color-text-muted)] shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-[var(--color-text-primary)]">
                    Report Privacy &amp; Redaction
                  </p>
                  <p className="text-[11px] text-[var(--color-text-muted)]">
                    Mask monetary figures or hide account identifiers before sharing.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={maskValues}
                    onChange={(e) => {
                      setMaskValues(e.target.checked);
                      if (e.target.checked) setRevealConfirmed(false);
                    }}
                    className="w-4 h-4 accent-[var(--color-accent-primary)]"
                  />
                  <span className="text-[var(--color-text-primary)] font-medium">Mask amounts</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={redactAccountIdentifiers}
                    onChange={(e) => setRedactAccountIdentifiers(e.target.checked)}
                    className="w-4 h-4 accent-[var(--color-accent-primary)]"
                  />
                  <span className="text-[var(--color-text-primary)] font-medium">Redact names/IDs</span>
                </label>
              </div>
            </div>

            {isPrivacyActive && !maskValues && (
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] text-xs text-[var(--color-text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={revealConfirmed}
                  onChange={(e) => setRevealConfirmed(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[var(--color-warning)] shrink-0"
                />
                <span>
                  App Privacy Mode is currently enabled. I confirm I want to generate an{' '}
                  <strong className="text-[var(--color-text-primary)]">unmasked PDF</strong> containing exact balances.
                </span>
              </label>
            )}
          </div>

          {/* 4. Collapsible Customization */}
          <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAdvancedConfig((prev) => !prev)}
              aria-expanded={showAdvancedConfig}
              className="w-full min-h-[46px] px-4 flex items-center justify-between text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer hover:bg-[var(--color-bg-subtle)]"
            >
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
                <span>Section Customization, Layout &amp; Currency</span>
              </span>
              <span className="text-[11px] text-[var(--color-accent-primary-hover)]">
                {showAdvancedConfig ? 'Hide' : 'Configure'}
              </span>
            </button>

            {showAdvancedConfig && (
              <div className="p-4 border-t border-[var(--color-border-subtle)] space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {[
                    { label: 'Executive KPI summary cards', checked: includeSummaryCards, set: setIncludeSummaryCards },
                    { label: 'Investment profit & loss (P&L)', checked: includePnL, set: setIncludePnL },
                    { label: 'Cash note denominations', checked: includeDenominations, set: setIncludeDenominations },
                    { label: 'Account notes & purpose tags', checked: includeNotes, set: setIncludeNotes },
                    { label: 'Cashflow period summary', checked: includeCashflowSummary, set: setIncludeCashflowSummary },
                    { label: 'Transaction ledger (up to 120 rows)', checked: includeTransactionLedger, set: setIncludeTransactionLedger },
                    { label: 'Wealth Archive snapshots summary', checked: includeSnapshots, set: setIncludeSnapshots },
                  ].map((item) => (
                    <label
                      key={item.label}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-base)] cursor-pointer"
                    >
                      <span className="text-[var(--color-text-secondary)]">{item.label}</span>
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={(e) => item.set(e.target.checked)}
                        className="w-4 h-4 accent-[var(--color-accent-primary)] shrink-0"
                      />
                    </label>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-dim)] block mb-1.5">
                      Currency Prefix (PDF-safe font)
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {(['INR', 'Rs.'] as const).map((curr) => (
                        <button
                          key={curr}
                          type="button"
                          onClick={() => setCurrencyPrefix(curr)}
                          className={cn(
                            'min-h-[40px] rounded-xl border text-xs font-semibold af-tabular-num cursor-pointer',
                            currencyPrefix === curr
                              ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                              : 'bg-[var(--color-bg-base)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                          )}
                        >
                          {curr}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-dim)] block mb-1.5">
                      Orientation
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {(['portrait', 'landscape'] as const).map((orient) => (
                        <button
                          key={orient}
                          type="button"
                          onClick={() => setOrientation(orient)}
                          className={cn(
                            'min-h-[40px] rounded-xl border text-xs font-semibold capitalize cursor-pointer',
                            orientation === orient
                              ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                              : 'bg-[var(--color-bg-base)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                          )}
                        >
                          {orient}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Honest Unencrypted Notice */}
          <p className="text-[11px] text-[var(--color-text-dim)] flex items-start gap-2 leading-relaxed">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              PDF statements are generated locally in your browser as standard unencrypted files (no password protection). Uses PDF-safe INR/Rs. typography for reliable rendering across readers.
            </span>
          </p>

          {/* Actions */}
          <div className="space-y-3 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                id="generate-pdf-download-btn"
                onClick={() => void handleDownloadPdf()}
                disabled={isGenerating || needsPrivacyConfirmation}
                className="sm:col-span-2 af-btn-primary min-h-[46px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>{isGenerating ? 'Generating PDF…' : 'Download Statement (PDF)'}</span>
              </button>
              <button
                type="button"
                id="preview-pdf-btn"
                onClick={() => void handlePreviewPdf()}
                disabled={isGenerating || needsPrivacyConfirmation}
                className="min-h-[46px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-subtle)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Eye className="w-4 h-4" />
                <span>Preview</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handlePrintDocument()}
                  disabled={isGenerating || needsPrivacyConfirmation}
                  className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSharePdf()}
                  disabled={isGenerating || needsPrivacyConfirmation}
                  className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share</span>
                </button>
              </div>
              {onOpenCsvModal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCsvModal();
                  }}
                  className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-[var(--color-accent-primary-hover)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Export CSV Instead</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </Modal>

      {/* In-App Preview Overlay */}
      {isPreviewOpen && previewBlobUrl && (
        <div
          data-ui-v2=""
          className="fixed inset-0 z-50 flex flex-col bg-[var(--color-bg-base)] text-[var(--color-text-primary)]"
        >
          <div className="px-4 sm:px-6 py-3 bg-[var(--color-bg-card)] border-b border-[var(--color-border-subtle)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <FileText className="w-5 h-5 text-[var(--color-accent-primary-hover)] shrink-0" />
              <div className="min-w-0">
                <h3 className="text-sm font-semibold font-heading truncate">
                  {currentOption.title} — Preview
                </h3>
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  Unencrypted local vector PDF{maskValues ? ' · Amounts masked' : ''}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleDownloadPdf()}
                className="af-btn-primary min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Download</span>
              </button>
              <button
                type="button"
                onClick={() => void handlePrintDocument()}
                className="min-h-[40px] px-3 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Print</span>
              </button>
              <button
                type="button"
                aria-label="Close PDF preview"
                onClick={() => setIsPreviewOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="flex-1 p-3 sm:p-5 overflow-hidden">
            <iframe
              src={previewBlobUrl}
              title="Afinity PDF Statement Preview"
              className="w-full h-full rounded-2xl border border-[var(--color-border-default)] bg-white"
            />
          </div>
        </div>
      )}
    </>
  );
};
