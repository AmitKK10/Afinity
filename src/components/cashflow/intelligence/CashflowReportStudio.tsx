import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Eye,
  EyeOff,
  FileJson,
  FileSpreadsheet,
  FileText,
  Info,
  ShieldCheck,
} from 'lucide-react';
import { useFinancialData } from '../../../context/FinancialDataContext';
import { formatRupee, getGlobalDisplayPreferences, PRIVACY_MASK } from '../../../utils/formatters';
import { cn } from '../../../utils/cn';
import type { PdfReportStyle } from '../../../utils/pdfExporter';
import {
  buildCashflowReportJson,
  buildCashflowStatementCsv,
  buildMonthKeysForRange,
  computeAccountWiseCashflow,
  computeCashflowSummary,
  computeCategoryDistribution,
  computeDailyDashboard,
  computeMonthlyComparison,
  computeMonthlySeries,
  filterTransactionsByDateRange,
  resolveIntelligencePeriod,
  type IntelligencePeriodPreset,
} from '../../../services/cashflowIntelligenceService';
import {
  CASHFLOW_REPORT_TYPES,
  downloadCashflowReportPdf,
  generateCashflowReportPdfBlob,
  type CashflowReportType,
} from '../../../services/cashflowPdfReportService';

const PERIOD_OPTIONS: ReadonlyArray<{ id: IntelligencePeriodPreset; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'this_week', label: 'This Week' },
  { id: 'this_month', label: 'This Month' },
  { id: 'previous_month', label: 'Prev Month' },
  { id: 'last_3_months', label: 'Last 3M' },
  { id: 'last_6_months', label: 'Last 6M' },
  { id: 'calendar_year', label: 'Calendar Year' },
  { id: 'indian_fy', label: 'Indian FY' },
  { id: 'all_time', label: 'All Time' },
  { id: 'custom', label: 'Custom' },
];

interface CashflowReportStudioProps {
  onToast?: (message: string) => void;
}

export const CashflowReportStudio: React.FC<CashflowReportStudioProps> = ({ onToast }) => {
  const {
    cashflowTransactions = [],
    bankAccounts = [],
    wallets = [],
    creditCards = [],
    cashHoldings = [],
  } = useFinancialData();

  const globalPrivacy = Boolean(getGlobalDisplayPreferences().privacyMode);

  const [reportType, setReportType] = useState<CashflowReportType>('monthly_report');
  const [periodPreset, setPeriodPreset] = useState<IntelligencePeriodPreset>('this_month');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'INCOME' | 'EXPENSE' | 'TRANSFER' | 'CARD_PAYMENT' | 'INVESTMENT'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [accountFilter, setAccountFilter] = useState<string>('ALL');
  const [originFilter, setOriginFilter] = useState<'ALL' | 'MONEY_MANAGER' | 'NATIVE'>('ALL');
  const [modeFilter, setModeFilter] = useState<'ALL' | 'TRACKING_ONLY' | 'LINKED_ACCOUNTING'>('ALL');

  const [pdfStyle, setPdfStyle] = useState<PdfReportStyle>('private_banking_editorial');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [currencyPrefix, setCurrencyPrefix] = useState<'INR' | 'Rs.'>('INR');

  // Section toggles
  const [includeCharts, setIncludeCharts] = useState(true);
  const [includeSummary, setIncludeSummary] = useState(true);
  const [includeMonthly, setIncludeMonthly] = useState(true);
  const [includeDaily, setIncludeDaily] = useState(false);
  const [includeCategories, setIncludeCategories] = useState(true);
  const [includeAccounts, setIncludeAccounts] = useState(true);
  const [includeLedger, setIncludeLedger] = useState(true);
  const [includeNotes, setIncludeNotes] = useState(false);
  const [includeSourceMeta, setIncludeSourceMeta] = useState(true);
  const [includeReconciliation, setIncludeReconciliation] = useState(true);

  const [maskValues, setMaskValues] = useState(globalPrivacy);
  const [unmaskConfirmed, setUnmaskConfirmed] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    setMaskValues(globalPrivacy);
    setUnmaskConfirmed(false);
  }, [globalPrivacy]);

  useEffect(() => {
    return () => {
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
    };
  }, [pdfPreviewUrl]);

  // Adjust sensible defaults when picking report type
  useEffect(() => {
    if (reportType === 'daily_statement') {
      setIncludeDaily(true); setIncludeMonthly(false); setIncludeLedger(true);
    } else if (reportType === 'annual_report') {
      setPeriodPreset('indian_fy'); setIncludeMonthly(true); setIncludeCharts(true);
    } else if (reportType === 'income_statement') {
      setTypeFilter('INCOME'); setIncludeCategories(true); setIncludeLedger(true);
    } else if (reportType === 'expense_statement') {
      setTypeFilter('EXPENSE'); setIncludeCategories(true); setIncludeLedger(true);
    } else if (reportType === 'category_spending') {
      setTypeFilter('EXPENSE'); setIncludeCategories(true); setIncludeCharts(true);
    } else if (reportType === 'account_wise') {
      setIncludeAccounts(true); setIncludeLedger(true);
    } else if (reportType === 'complete_statement') {
      setTypeFilter('ALL'); setIncludeLedger(true); setIncludeDaily(true); setIncludeSourceMeta(true);
    } else if (reportType === 'monthly_report') {
      setTypeFilter('ALL'); setIncludeSummary(true); setIncludeCharts(true); setIncludeCategories(true);
    }
  }, [reportType]);

  const period = useMemo(
    () => resolveIntelligencePeriod(periodPreset, new Date(), customStart, customEnd),
    [periodPreset, customStart, customEnd]
  );

  const categoriesAvailable = useMemo(() => {
    const s = new Set<string>();
    cashflowTransactions.forEach((tx) => {
      if (tx.categoryName) s.add(tx.categoryName);
    });
    return Array.from(s).sort();
  }, [cashflowTransactions]);

  const accountsAvailable = useMemo(() => {
    const s = new Set<string>();
    cashflowTransactions.forEach((tx) => {
      if (tx.paymentSourceName) s.add(tx.paymentSourceName);
    });
    return Array.from(s).sort();
  }, [cashflowTransactions]);

  const knownAccountNames = useMemo(
    () => [...bankAccounts, ...wallets, ...creditCards, ...cashHoldings].map((a) => a.name).filter(Boolean),
    [bankAccounts, wallets, creditCards, cashHoldings]
  );

  const filteredTxs = useMemo(() => {
    return filterTransactionsByDateRange(cashflowTransactions, period.startDate, period.endDate).filter((tx) => {
      if (typeFilter !== 'ALL' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'ALL' && (tx.categoryName || '') !== categoryFilter) return false;
      if (accountFilter !== 'ALL' && (tx.paymentSourceName || '') !== accountFilter) return false;
      if (originFilter === 'MONEY_MANAGER' && tx.source !== 'MONEY_MANAGER') return false;
      if (originFilter === 'NATIVE' && tx.source === 'MONEY_MANAGER') return false;
      if (modeFilter === 'TRACKING_ONLY' && tx.balanceImpactMode !== 'TRACKING_ONLY') return false;
      if (modeFilter === 'LINKED_ACCOUNTING' && tx.balanceImpactMode === 'TRACKING_ONLY') return false;
      return true;
    });
  }, [cashflowTransactions, period.startDate, period.endDate, typeFilter, categoryFilter, accountFilter, originFilter, modeFilter]);

  const summary = useMemo(
    () => computeCashflowSummary(filteredTxs, period.calendarDays),
    [filteredTxs, period.calendarDays]
  );

  const categories = useMemo(
    () =>
      computeCategoryDistribution(
        filteredTxs,
        reportType === 'income_statement' || typeFilter === 'INCOME' ? 'INCOME' : 'EXPENSE'
      ).items,
    [filteredTxs, reportType, typeFilter]
  );

  const accounts = useMemo(
    () => computeAccountWiseCashflow(filteredTxs, knownAccountNames),
    [filteredTxs, knownAccountNames]
  );

  const dailyStats = useMemo(
    () => computeDailyDashboard(filteredTxs, period.calendarDays),
    [filteredTxs, period.calendarDays]
  );

  const monthlySeries = useMemo(() => {
    const keys = buildMonthKeysForRange(
      filteredTxs,
      periodPreset === 'all_time' ? 'all' : periodPreset === 'indian_fy' || periodPreset === 'calendar_year' ? '12m' : '6m',
      new Date(),
      period.startDate,
      period.endDate
    );
    return computeMonthlySeries(filteredTxs, keys);
  }, [filteredTxs, periodPreset, period.startDate, period.endDate]);

  const comparison = useMemo(() => {
    if (reportType !== 'monthly_report') return null;
    const nowKey = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    return computeMonthlyComparison(cashflowTransactions, nowKey, 'previous_month', { matchElapsedDays: true });
  }, [reportType, cashflowTransactions]);

  const needsUnmaskWarning = globalPrivacy && !maskValues && !unmaskConfirmed;

  const buildPdfOpts = () => ({
    reportType,
    periodLabel: period.label,
    style: pdfStyle,
    orientation,
    currencyPrefix,
    maskValues,
    includeCharts,
    includeSummary,
    includeDailyBreakdown: includeDaily,
    includeMonthlyBreakdown: includeMonthly,
    includeCategoryBreakdown: includeCategories,
    includeAccountBreakdown: includeAccounts,
    includeLedger,
    includeNotes,
    includeSourceMetadata: includeSourceMeta,
    includeReconciliationInfo: includeReconciliation,
    summary,
    monthlySeries,
    comparison,
    categories,
    accounts,
    dailyRows: dailyStats.rows,
    transactions: filteredTxs,
  });

  const handleDownloadPdf = () => {
    if (needsUnmaskWarning) {
      onToast?.('Please confirm unmasked export while Privacy Mode is active.');
      return;
    }
    setIsGenerating(true);
    try {
      downloadCashflowReportPdf(buildPdfOpts());
      onToast?.('Cashflow PDF statement downloaded.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePreviewPdf = () => {
    if (needsUnmaskWarning) {
      onToast?.('Please confirm unmasked export while Privacy Mode is active.');
      return;
    }
    setIsGenerating(true);
    try {
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
      const blob = generateCashflowReportPdfBlob(buildPdfOpts());
      const url = URL.createObjectURL(blob);
      setPdfPreviewUrl(url);
    } finally {
      setIsGenerating(false);
    }
  };

  const triggerDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadCsv = () => {
    if (needsUnmaskWarning) {
      onToast?.('Please confirm unmasked export while Privacy Mode is active.');
      return;
    }
    const csv = buildCashflowStatementCsv(filteredTxs, {
      maskValues,
      includeNotes,
      includeSourceMeta,
    });
    triggerDownload(
      csv,
      `Afinity_Cashflow_${reportType}_${new Date().toISOString().slice(0, 10)}${maskValues ? '_masked' : ''}.csv`,
      'text/csv;charset=utf-8;'
    );
    onToast?.('Formula-safe CSV statement exported.');
  };

  const handleDownloadJson = () => {
    if (needsUnmaskWarning) {
      onToast?.('Please confirm unmasked export while Privacy Mode is active.');
      return;
    }
    const metaDef = CASHFLOW_REPORT_TYPES.find((r) => r.id === reportType);
    const json = buildCashflowReportJson({
      reportTitle: metaDef?.label || 'Cashflow Report',
      reportType,
      periodLabel: period.label,
      generatedAt: new Date().toISOString(),
      maskValues,
      summary,
      categories,
      accounts,
      transactions: includeLedger ? filteredTxs : undefined,
    });
    triggerDownload(
      json,
      `Afinity_Cashflow_${reportType}_${new Date().toISOString().slice(0, 10)}${maskValues ? '_masked' : ''}.json`,
      'application/json;charset=utf-8;'
    );
    onToast?.('Structured JSON report exported.');
  };

  const fmt = (v: number) => (maskValues ? `₹${PRIVACY_MASK}` : formatRupee(v));

  return (
    <div className="space-y-5 max-w-5xl mx-auto pb-28 sm:pb-12" data-testid="cf02-report-studio">
      {/* Header */}
      <section
        className="p-4 sm:p-6 rounded-[var(--radius-card-lg)] border border-[var(--color-border-card)] shadow-[var(--card-shadow)] space-y-2"
        style={{ background: 'var(--gradient-hero)' }}
      >
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--color-accent-primary)]">
          <FileText className="w-3.5 h-3.5" />
          <span>Cashflow Financial Report Studio</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-semibold font-heading text-[var(--color-text-primary)] tracking-tight">
          Financial Statements &amp; Exports
        </h1>
        <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] max-w-2xl">
          Generate professional PDF statements, formula-safe CSV spreadsheets, and structured JSON reports. Read-only analytical exports only (separate from restorable vault backups).
        </p>
      </section>

      {/* Report Type Grid */}
      <section className="p-4 sm:p-5 rounded-[var(--radius-card-lg)] bg-[var(--color-bg-card)] border border-[var(--color-border-card)] space-y-3">
        <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
          1. Select Report Type (10 Statements)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {CASHFLOW_REPORT_TYPES.map((rt) => {
            const active = reportType === rt.id;
            return (
              <button
                key={rt.id}
                type="button"
                id={`cf02-report-type-${rt.id}`}
                onClick={() => setReportType(rt.id)}
                className={cn(
                  'p-3 rounded-[var(--radius-control)] border text-left transition-colors cursor-pointer space-y-0.5',
                  active
                    ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-strong)]'
                    : 'bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-hover)]'
                )}
              >
                <div className="text-xs font-semibold text-[var(--color-text-primary)]">{rt.label}</div>
                <div className="text-[10.5px] text-[var(--color-text-muted)] leading-snug">{rt.description}</div>
              </button>
            );
          })}
        </div>

        {/* CF 05 Quick Income Report Presets */}
        <div className="pt-3 border-t border-[var(--color-divider)] space-y-2">
          <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--color-positive)]">
            Income Intelligence Quick Reports
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                {
                  id: 'monthly_income',
                  label: 'Monthly Income',
                  apply: () => {
                    setReportType('income_statement');
                    setPeriodPreset('this_month');
                    setTypeFilter('INCOME');
                    setIncludeCategories(true);
                    setIncludeAccounts(false);
                    setIncludeMonthly(false);
                    setIncludeLedger(true);
                  },
                },
                {
                  id: 'annual_income',
                  label: 'Annual Income (Cal.)',
                  apply: () => {
                    setReportType('income_statement');
                    setPeriodPreset('calendar_year');
                    setTypeFilter('INCOME');
                    setIncludeMonthly(true);
                    setIncludeCategories(true);
                    setIncludeCharts(true);
                  },
                },
                {
                  id: 'indian_fy_income',
                  label: 'Indian FY Income',
                  apply: () => {
                    setReportType('income_statement');
                    setPeriodPreset('indian_fy');
                    setTypeFilter('INCOME');
                    setIncludeMonthly(true);
                    setIncludeCategories(true);
                    setIncludeCharts(true);
                  },
                },
                {
                  id: 'category_income',
                  label: 'Category-wise Income',
                  apply: () => {
                    setReportType('income_statement');
                    setTypeFilter('INCOME');
                    setIncludeCategories(true);
                    setIncludeCharts(true);
                  },
                },
                {
                  id: 'account_income',
                  label: 'Account-wise Income',
                  apply: () => {
                    setReportType('account_wise');
                    setTypeFilter('INCOME');
                    setIncludeAccounts(true);
                    setIncludeCategories(false);
                  },
                },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                id={`cf05-report-preset-${preset.id}`}
                onClick={preset.apply}
                className="px-2.5 py-1.5 min-h-[30px] rounded-[var(--radius-control)] border border-[var(--color-positive-border)] bg-[var(--color-positive-soft)] text-[var(--color-positive)] text-[11px] font-semibold cursor-pointer hover:brightness-95 transition-all"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Filters & Period */}
      <section className="p-4 sm:p-5 rounded-[var(--radius-card-lg)] bg-[var(--color-bg-card)] border border-[var(--color-border-card)] space-y-4">
        <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
          2. Period &amp; Filters ({filteredTxs.length} matching records)
        </div>

        <div className="flex flex-wrap gap-1.5">
          {PERIOD_OPTIONS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriodPreset(p.id)}
              className={cn(
                'px-2.5 py-1.5 min-h-[32px] rounded-[var(--radius-control)] text-[11px] font-semibold border cursor-pointer',
                periodPreset === p.id
                  ? 'bg-[var(--color-accent-primary)] border-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                  : 'bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        {periodPreset === 'custom' && (
          <div className="flex flex-wrap gap-2">
            <label className="flex items-center gap-1.5 text-xs bg-[var(--color-bg-input)] border border-[var(--color-border-default)] px-2.5 py-1.5 rounded-[var(--radius-control)]">
              <span className="text-[var(--color-text-muted)]">From</span>
              <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="bg-transparent text-[var(--color-text-primary)]" />
            </label>
            <label className="flex items-center gap-1.5 text-xs bg-[var(--color-bg-input)] border border-[var(--color-border-default)] px-2.5 py-1.5 rounded-[var(--radius-control)]">
              <span className="text-[var(--color-text-muted)]">To</span>
              <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="bg-transparent text-[var(--color-text-primary)]" />
            </label>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)} className="px-2.5 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)]">
            <option value="ALL">All Types</option>
            <option value="EXPENSE">Expense</option>
            <option value="INCOME">Income</option>
            <option value="TRANSFER">Transfer</option>
            <option value="CARD_PAYMENT">Card Payment</option>
            <option value="INVESTMENT">Investment</option>
          </select>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="px-2.5 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)]">
            <option value="ALL">All Categories</option>
            {categoriesAvailable.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)} className="px-2.5 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)]">
            <option value="ALL">All Accounts</option>
            {accountsAvailable.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <select value={originFilter} onChange={(e) => setOriginFilter(e.target.value as typeof originFilter)} className="px-2.5 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)]">
            <option value="ALL">All Origins</option>
            <option value="MONEY_MANAGER">Money Manager</option>
            <option value="NATIVE">Native Afinity</option>
          </select>
          <select value={modeFilter} onChange={(e) => setModeFilter(e.target.value as typeof modeFilter)} className="px-2.5 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)]">
            <option value="ALL">All Modes</option>
            <option value="TRACKING_ONLY">Tracking Only</option>
            <option value="LINKED_ACCOUNTING">Linked Accounting</option>
          </select>
        </div>

        {/* Section Checkboxes */}
        <div className="pt-3 border-t border-[var(--color-divider)] space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">Include Sections</div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
            {[
              { label: 'Summary', val: includeSummary, set: setIncludeSummary },
              { label: 'Charts', val: includeCharts, set: setIncludeCharts },
              { label: 'Monthly Table', val: includeMonthly, set: setIncludeMonthly },
              { label: 'Daily Table', val: includeDaily, set: setIncludeDaily },
              { label: 'Categories', val: includeCategories, set: setIncludeCategories },
              { label: 'Accounts', val: includeAccounts, set: setIncludeAccounts },
              { label: 'Ledger Rows', val: includeLedger, set: setIncludeLedger },
              { label: 'Notes', val: includeNotes, set: setIncludeNotes },
              { label: 'Source Meta', val: includeSourceMeta, set: setIncludeSourceMeta },
              { label: 'Reconciliation', val: includeReconciliation, set: setIncludeReconciliation },
            ].map((opt) => (
              <label key={opt.label} className="inline-flex items-center gap-2 cursor-pointer text-[var(--color-text-secondary)]">
                <input type="checkbox" checked={opt.val} onChange={(e) => opt.set(e.target.checked)} className="accent-[var(--color-accent-primary)]" />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Styling & Privacy */}
        <div className="pt-3 border-t border-[var(--color-divider)] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <select value={pdfStyle} onChange={(e) => setPdfStyle(e.target.value as PdfReportStyle)} className="px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)]">
              <option value="private_banking_editorial">Editorial Style</option>
              <option value="minimal_statement">Minimal Style</option>
              <option value="compact_audit">Compact Audit Style</option>
            </select>
            <select value={orientation} onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')} className="px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)]">
              <option value="portrait">Portrait A4</option>
              <option value="landscape">Landscape A4</option>
            </select>
            <select value={currencyPrefix} onChange={(e) => setCurrencyPrefix(e.target.value as 'INR' | 'Rs.')} className="px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)]">
              <option value="INR">INR Prefix (PDF-safe)</option>
              <option value="Rs.">Rs. Prefix (PDF-safe)</option>
            </select>
          </div>

          <button
            type="button"
            id="cf02-report-mask-toggle"
            onClick={() => {
              setMaskValues((m) => !m);
              setUnmaskConfirmed(false);
            }}
            className={cn(
              'px-3 py-1.5 rounded-[var(--radius-control)] border inline-flex items-center gap-1.5 font-semibold cursor-pointer',
              maskValues
                ? 'bg-[var(--color-positive-soft)] border-[var(--color-positive-border)] text-[var(--color-positive)]'
                : 'bg-[var(--color-bg-surface)] border-[var(--color-border-default)] text-[var(--color-text-secondary)]'
            )}
          >
            {maskValues ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{maskValues ? 'Values Masked' : 'Values Visible'}</span>
          </button>
        </div>

        {needsUnmaskWarning && (
          <div className="p-3 rounded-[var(--radius-control)] bg-[var(--color-warning-soft)] border border-[var(--color-warning-border)] text-xs flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[var(--color-text-primary)]">
              <AlertTriangle className="w-4 h-4 text-[var(--color-warning)] shrink-0" />
              <span>Privacy Mode is ON. Confirm before exporting unmasked financial figures.</span>
            </div>
            <button
              type="button"
              onClick={() => setUnmaskConfirmed(true)}
              className="px-3 py-1 rounded bg-[var(--color-warning)] text-[#111] font-semibold text-[11px] cursor-pointer"
            >
              Confirm Unmasked Export
            </button>
          </div>
        )}
      </section>

      {/* Live Preview Summary */}
      <section className="p-4 sm:p-5 rounded-[var(--radius-card-lg)] bg-[var(--color-bg-card)] border border-[var(--color-border-card)] space-y-3" data-testid="cf02-report-preview">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
            3. Live Report Preview — {period.label}
          </div>
          <span className="text-[11px] af-tabular-num text-[var(--color-accent-primary)] font-semibold">
            {summary.transactionCount} records · {summary.trackingOnlyCount} Tracking · {summary.linkedAccountingCount} Linked
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 af-tabular-num">
          <div className="p-3 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
            <div className="text-[10px] uppercase text-[var(--color-text-muted)] font-semibold">Income</div>
            <div className="text-base font-semibold text-[var(--color-positive)]">{fmt(summary.totalIncome)}</div>
          </div>
          <div className="p-3 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
            <div className="text-[10px] uppercase text-[var(--color-text-muted)] font-semibold">Gross Expenses</div>
            <div className="text-base font-semibold text-[var(--color-negative)]">{fmt(summary.grossExpenses)}</div>
          </div>
          <div className="p-3 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
            <div className="text-[10px] uppercase text-[var(--color-text-muted)] font-semibold">Net Spending</div>
            <div className="text-base font-semibold text-[var(--color-text-primary)]">{fmt(summary.netSpending)}</div>
          </div>
          <div className="p-3 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
            <div className="text-[10px] uppercase text-[var(--color-text-muted)] font-semibold">Net Surplus</div>
            <div className="text-base font-semibold text-[var(--color-accent-primary)]">{fmt(summary.netOperatingCashflow)}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          <button
            type="button"
            id="cf02-export-pdf-btn"
            onClick={handleDownloadPdf}
            disabled={isGenerating || filteredTxs.length === 0}
            className="af-btn-primary px-4 min-h-[42px] rounded-[var(--radius-control)] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-45"
          >
            <Download className="w-4 h-4" />
            <span>Download PDF Report</span>
          </button>
          <button
            type="button"
            id="cf02-preview-pdf-btn"
            onClick={handlePreviewPdf}
            disabled={isGenerating || filteredTxs.length === 0}
            className="af-btn-secondary px-4 min-h-[42px] rounded-[var(--radius-control)] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-45"
          >
            <Eye className="w-4 h-4" />
            <span>Preview PDF</span>
          </button>
          <button
            type="button"
            id="cf02-export-csv-btn"
            onClick={handleDownloadCsv}
            disabled={filteredTxs.length === 0}
            className="af-btn-secondary px-4 min-h-[42px] rounded-[var(--radius-control)] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-45"
          >
            <FileSpreadsheet className="w-4 h-4 text-[var(--color-positive)]" />
            <span>CSV (Formula-Safe)</span>
          </button>
          <button
            type="button"
            id="cf02-export-json-btn"
            onClick={handleDownloadJson}
            disabled={filteredTxs.length === 0}
            className="af-btn-secondary px-4 min-h-[42px] rounded-[var(--radius-control)] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-45"
          >
            <FileJson className="w-4 h-4 text-[var(--color-info)]" />
            <span>JSON Report</span>
          </button>
        </div>

        <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[11px] text-[var(--color-text-secondary)] flex items-start gap-2">
          <Info className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0 mt-0.5" />
          <span>
            <strong>Export format note:</strong> Native Excel <code>.xlsx</code> workbook generation is not currently installed in this bundle, so CSV (spreadsheet formula-safe) is provided honestly instead of a renamed CSV. Report exports are read-only and separate from restorable vault backups.
          </span>
        </div>

        {pdfPreviewUrl && (
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[var(--color-positive)]" />
                <span>Embedded PDF Statement Preview</span>
              </span>
              <button type="button" onClick={() => { URL.revokeObjectURL(pdfPreviewUrl); setPdfPreviewUrl(null); }} className="text-[var(--color-accent-primary)] font-semibold hover:underline cursor-pointer">
                Close Preview
              </button>
            </div>
            <p className="text-[11px] text-[var(--color-text-muted)]">
            If your browser does not display embedded PDFs inline, use Download PDF Report above to open it directly.
          </p>
          <iframe
              src={pdfPreviewUrl}
              title="Afinity Cashflow PDF Preview"
              className="w-full h-[520px] rounded-[var(--radius-control)] border border-[var(--color-border-default)] bg-white"
            />
          </div>
        )}
      </section>
    </div>
  );
};
