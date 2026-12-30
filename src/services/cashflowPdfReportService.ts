/**
 * Afinity CF 02 — Dedicated Cashflow Financial Report PDF Generator
 *
 * Reuses existing jsPDF + jspdf-autotable infrastructure & Afinity's 3 editorial styles.
 * Renders crisp searchable text, vector charts, repeated table headers, page numbers,
 * INR-safe ASCII formatting (avoiding missing ₹ glyphs in built-in Helvetica), and full Privacy Mode masking.
 */

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { CashflowTransaction } from '../types';
import type { PdfReportStyle } from '../utils/pdfExporter';
import { PRIVACY_MASK } from '../utils/formatters';
import type {
  AccountCashflowRow,
  CashflowPeriodSummary,
  CategoryDistributionItem,
  DailyDashboardRow,
  MonthlyComparisonResult,
  MonthlyPoint,
} from './cashflowIntelligenceService';

export type CashflowReportType =
  | 'daily_statement'
  | 'weekly_report'
  | 'monthly_report'
  | 'annual_report'
  | 'income_statement'
  | 'expense_statement'
  | 'category_spending'
  | 'account_wise'
  | 'complete_statement'
  | 'custom_report';

export const CASHFLOW_REPORT_TYPES: ReadonlyArray<{
  id: CashflowReportType;
  label: string;
  description: string;
}> = [
  { id: 'daily_statement', label: 'Daily Cashflow Statement', description: 'Day-by-day inflows, outflows & ledger' },
  { id: 'weekly_report', label: 'Weekly Financial Report', description: 'Week summary with categories & daily table' },
  { id: 'monthly_report', label: 'Monthly Financial Report', description: 'Executive monthly P&L, charts & breakdown' },
  { id: 'annual_report', label: 'Annual Financial Report', description: '12-month Calendar or Indian FY statement' },
  { id: 'income_statement', label: 'Income Statement', description: 'Configured income sources & credits' },
  { id: 'expense_statement', label: 'Expense Statement', description: 'Gross spend, refunds, cashback & net cost' },
  { id: 'category_spending', label: 'Category Spending Report', description: 'Category & subcategory spending shares' },
  { id: 'account_wise', label: 'Account-wise Cashflow Report', description: 'Source accounts & recorded net movement' },
  { id: 'complete_statement', label: 'Complete Transaction Statement', description: 'Full itemized chronological ledger' },
  { id: 'custom_report', label: 'Custom Cashflow Report', description: 'Flexible mix of filters, charts & sections' },
];

export interface CashflowPdfOptions {
  reportType: CashflowReportType;
  reportTitle?: string;
  periodLabel: string;
  style?: PdfReportStyle;
  orientation?: 'portrait' | 'landscape';
  currencyPrefix?: 'INR' | 'Rs.';
  maskValues?: boolean;
  includeCharts?: boolean;
  includeSummary?: boolean;
  includeDailyBreakdown?: boolean;
  includeMonthlyBreakdown?: boolean;
  includeCategoryBreakdown?: boolean;
  includeAccountBreakdown?: boolean;
  includeLedger?: boolean;
  includeNotes?: boolean;
  includeSourceMetadata?: boolean;
  includeReconciliationInfo?: boolean;
  summary: CashflowPeriodSummary;
  monthlySeries?: MonthlyPoint[];
  comparison?: MonthlyComparisonResult | null;
  categories?: CategoryDistributionItem[];
  accounts?: AccountCashflowRow[];
  dailyRows?: DailyDashboardRow[];
  transactions?: CashflowTransaction[];
}

function fmtPdfAmount(amount: number, prefix: 'INR' | 'Rs.', mask: boolean, signed = false): string {
  if (mask) return `${prefix} ${PRIVACY_MASK}`;
  const abs = Math.abs(Number(amount || 0));
  const formatted = abs.toLocaleString('en-IN', {
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  const sign = signed ? (amount < 0 ? '-' : amount > 0 ? '+' : '') : amount < 0 ? '-' : '';
  return `${sign}${prefix} ${formatted}`;
}

function getPalette(style: PdfReportStyle) {
  if (style === 'minimal_statement') {
    return {
      headerBg: [246, 243, 237] as [number, number, number],
      headerText: [26, 23, 20] as [number, number, number],
      accent: [122, 80, 38] as [number, number, number],
      positive: [22, 94, 65] as [number, number, number],
      negative: [140, 38, 51] as [number, number, number],
      muted: [99, 90, 79] as [number, number, number],
      altRow: [250, 247, 242] as [number, number, number],
      border: [215, 207, 194] as [number, number, number],
    };
  }
  if (style === 'compact_audit') {
    return {
      headerBg: [28, 30, 35] as [number, number, number],
      headerText: [244, 245, 247] as [number, number, number],
      accent: [95, 102, 114] as [number, number, number],
      positive: [26, 105, 75] as [number, number, number],
      negative: [148, 45, 55] as [number, number, number],
      muted: [90, 95, 105] as [number, number, number],
      altRow: [244, 245, 248] as [number, number, number],
      border: [208, 212, 220] as [number, number, number],
    };
  }
  return {
    headerBg: [20, 17, 15] as [number, number, number],
    headerText: [245, 240, 232] as [number, number, number],
    accent: [138, 93, 46] as [number, number, number],
    positive: [22, 106, 72] as [number, number, number],
    negative: [152, 46, 56] as [number, number, number],
    muted: [98, 90, 80] as [number, number, number],
    altRow: [248, 245, 239] as [number, number, number],
    border: [222, 214, 200] as [number, number, number],
  };
}

export function buildCashflowReportPdf(options: CashflowPdfOptions): jsPDF {
  const style: PdfReportStyle = options.style || 'private_banking_editorial';
  const orientation = options.orientation || 'portrait';
  const prefix = options.currencyPrefix || 'INR';
  const mask = Boolean(options.maskValues);
  const pal = getPalette(style);

  const doc = new jsPDF({ orientation, unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentW = pageW - margin * 2;

  const metaDef = CASHFLOW_REPORT_TYPES.find((r) => r.id === options.reportType);
  const title = options.reportTitle || metaDef?.label || 'Afinity Cashflow Report';
  const generatedStr = new Date().toLocaleString('en-IN', {
    year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit',
  });

  // 1. Editorial Header Banner
  doc.setFillColor(...pal.headerBg);
  doc.rect(0, 0, pageW, 28, 'F');
  doc.setDrawColor(...pal.accent);
  doc.setLineWidth(0.7);
  doc.line(0, 28, pageW, 28);

  doc.setTextColor(...pal.accent);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('AFINITY  |  PRIVATE BANKING CASHFLOW STATEMENT', margin, 10);

  doc.setTextColor(...pal.headerText);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(title, margin, 18.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Period: ${options.periodLabel}`, margin, 24);
  doc.text(
    `Generated: ${generatedStr}${mask ? '  |  PRIVACY MASKED' : ''}`,
    pageW - margin,
    24,
    { align: 'right' }
  );

  let y = 35;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageH - 18) {
      doc.addPage();
      y = 16;
    }
  };

  const sectionHeading = (text: string) => {
    ensureSpace(12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...pal.accent);
    doc.text(text.toUpperCase(), margin, y);
    doc.setDrawColor(...pal.border);
    doc.setLineWidth(0.3);
    doc.line(margin, y + 1.5, pageW - margin, y + 1.5);
    y += 6;
  };

  // 2. Executive Financial Summary
  if (options.includeSummary !== false) {
    sectionHeading('Financial Summary');
    const s = options.summary;
    const summaryRows = [
      ['Total Recorded Income', fmtPdfAmount(s.totalIncome, prefix, mask), 'Transactions Count', String(s.transactionCount)],
      ['Gross Expenses', fmtPdfAmount(s.grossExpenses, prefix, mask), 'Avg / Active Spend Day', fmtPdfAmount(s.avgDailySpendingActive, prefix, mask)],
      ['Less: Refunds', fmtPdfAmount(s.totalRefunds, prefix, mask), 'Avg / Calendar Day', fmtPdfAmount(s.avgDailySpendingCalendar, prefix, mask)],
      ['Less: Cashback', fmtPdfAmount(s.totalCashback, prefix, mask), 'Avg Expense Tx', fmtPdfAmount(s.avgExpenseTransaction, prefix, mask)],
      ['Net Spending', fmtPdfAmount(s.netSpending, prefix, mask), 'Savings Rate', mask ? PRIVACY_MASK : s.savingsRate !== null ? `${s.savingsRate}%` : 'N/A'],
      ['Net Operating Cashflow', fmtPdfAmount(s.netOperatingCashflow, prefix, mask, true), 'Transfers (Excluded)', fmtPdfAmount(s.transferTotal, prefix, mask)],
    ];

    autoTable(doc, {
      startY: y,
      head: [['Metric', 'Amount', 'Indicator', 'Value']],
      body: summaryRows,
      theme: 'grid',
      margin: { left: margin, right: margin },
      headStyles: { fillColor: pal.accent, textColor: [255, 255, 255], fontSize: 8 },
      styles: { fontSize: 8, cellPadding: 2.2, textColor: [30, 28, 25], lineColor: pal.border },
      alternateRowStyles: { fillColor: pal.altRow },
      columnStyles: {
        1: { halign: 'right', fontStyle: 'bold' },
        3: { halign: 'right', fontStyle: 'bold' },
      },
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y) + 7;
  }

  // 3. Vector Charts (Income vs Expense bars & Category distribution bars)
  if (options.includeCharts) {
    if (options.monthlySeries && options.monthlySeries.length > 0) {
      ensureSpace(50);
      sectionHeading('Monthly Income vs. Expenses Chart');
      const chartH = 34;
      const chartX = margin;
      const chartY = y + 2;
      const maxVal = mask
        ? 100
        : Math.max(1, ...options.monthlySeries.map((m) => Math.max(m.income, m.expenses)));

      doc.setDrawColor(...pal.border);
      doc.setLineWidth(0.25);
      doc.line(chartX, chartY + chartH, chartX + contentW, chartY + chartH);

      const n = options.monthlySeries.length;
      const groupW = contentW / Math.max(1, n);
      const barW = Math.min(8, Math.max(2, groupW * 0.32));

      options.monthlySeries.forEach((m, i) => {
        const cx = chartX + i * groupW + groupW / 2;
        const incH = mask ? (m.hasData ? chartH * 0.55 : 2) : (m.income / maxVal) * (chartH - 4);
        const expH = mask ? (m.hasData ? chartH * 0.35 : 2) : (m.expenses / maxVal) * (chartH - 4);

        doc.setFillColor(...pal.positive);
        doc.rect(cx - barW - 0.5, chartY + chartH - incH, barW, Math.max(0.5, incH), 'F');
        doc.setFillColor(...pal.negative);
        doc.rect(cx + 0.5, chartY + chartH - expH, barW, Math.max(0.5, expH), 'F');

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(...pal.muted);
        doc.text(m.shortLabel.slice(0, 6), cx, chartY + chartH + 4, { align: 'center' });
      });

      // Legend
      doc.setFillColor(...pal.positive);
      doc.rect(chartX, chartY + chartH + 7, 3, 2.5, 'F');
      doc.setTextColor(...pal.muted);
      doc.setFontSize(7);
      doc.text('Income', chartX + 4.5, chartY + chartH + 9.2);

      doc.setFillColor(...pal.negative);
      doc.rect(chartX + 20, chartY + chartH + 7, 3, 2.5, 'F');
      doc.text(mask ? 'Expenses (Masked)' : 'Expenses', chartX + 24.5, chartY + chartH + 9.2);

      y = chartY + chartH + 14;
    }

    if (options.categories && options.categories.length > 0 && !mask) {
      const top = options.categories.slice(0, 8);
      ensureSpace(top.length * 6 + 14);
      sectionHeading('Top Category Distribution');
      const maxCat = Math.max(1, ...top.map((c) => c.amount));
      const labelW = 46;
      const barAreaW = contentW - labelW - 34;

      top.forEach((c) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(35, 32, 28);
        doc.text(c.categoryName.slice(0, 26), margin, y + 3);
        doc.setFillColor(232, 227, 218);
        doc.rect(margin + labelW, y + 0.5, barAreaW, 3.2, 'F');
        doc.setFillColor(...pal.accent);
        const w = Math.max(1, (c.amount / maxCat) * barAreaW);
        doc.rect(margin + labelW, y + 0.5, w, 3.2, 'F');
        doc.setFontSize(7.5);
        doc.text(`${c.percentage}%`, pageW - margin, y + 3, { align: 'right' });
        y += 5.5;
      });
      y += 4;
    }
  }

  // 4. Monthly Comparison Table
  if (options.comparison && options.comparison.metrics.length > 0) {
    ensureSpace(35);
    sectionHeading(`Monthly Comparison: ${options.comparison.primaryLabel} vs ${options.comparison.baselineLabel}`);
    autoTable(doc, {
      startY: y,
      head: [['Metric', options.comparison.primaryLabel, options.comparison.baselineLabel, 'Change']],
      body: options.comparison.metrics.map((m) => [
        m.label,
        m.current === null
          ? 'N/A'
          : m.isCurrency
          ? fmtPdfAmount(m.current, prefix, mask)
          : m.isPercent
          ? mask ? PRIVACY_MASK : `${m.current}%`
          : String(m.current),
        m.baseline === null
          ? 'No data'
          : m.isCurrency
          ? fmtPdfAmount(m.baseline, prefix, mask)
          : m.isPercent
          ? mask ? PRIVACY_MASK : `${m.baseline}%`
          : String(m.baseline),
        mask
          ? PRIVACY_MASK
          : m.absDelta === null
          ? m.baselineNote || 'N/A'
          : m.isCurrency
          ? `${fmtPdfAmount(m.absDelta, prefix, false, true)}${m.pctDelta !== null ? ` (${m.pctDelta > 0 ? '+' : ''}${m.pctDelta}%)` : ''}`
          : m.baselineNote || `${m.absDelta > 0 ? '+' : ''}${m.absDelta}`,
      ]),
      theme: 'striped',
      margin: { left: margin, right: margin },
      headStyles: { fillColor: pal.accent, textColor: [255, 255, 255], fontSize: 7.5 },
      styles: { fontSize: 7.5, cellPadding: 2, lineColor: pal.border },
      alternateRowStyles: { fillColor: pal.altRow },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y) + 7;
  }

  // 5. Category Breakdown Table
  if (options.includeCategoryBreakdown !== false && options.categories && options.categories.length > 0) {
    ensureSpace(30);
    sectionHeading('Category Breakdown');
    autoTable(doc, {
      startY: y,
      head: [['Category', 'Tx Count', 'Amount', 'Share %', 'Avg / Tx']],
      body: options.categories.map((c) => [
        c.categoryName + (c.isUnresolved ? ' (Unresolved)' : ''),
        String(c.count),
        fmtPdfAmount(c.amount, prefix, mask),
        mask ? PRIVACY_MASK : `${c.percentage}%`,
        fmtPdfAmount(c.avgAmount, prefix, mask),
      ]),
      theme: 'striped',
      margin: { left: margin, right: margin },
      headStyles: { fillColor: pal.accent, textColor: [255, 255, 255], fontSize: 7.5 },
      styles: { fontSize: 7.5, cellPadding: 2, lineColor: pal.border },
      alternateRowStyles: { fillColor: pal.altRow },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right', fontStyle: 'bold' },
        3: { halign: 'right' },
        4: { halign: 'right' },
      },
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y) + 7;
  }

  // 6. Monthly Breakdown Table
  if (options.includeMonthlyBreakdown && options.monthlySeries && options.monthlySeries.length > 0) {
    ensureSpace(30);
    sectionHeading('Monthly Statement Breakdown');
    autoTable(doc, {
      startY: y,
      head: [['Month', 'Status', 'Tx', 'Income', 'Expenses', 'Net Cashflow']],
      body: options.monthlySeries.map((m) => [
        m.label,
        m.hasData ? 'Recorded' : 'No Data',
        String(m.txCount),
        fmtPdfAmount(m.income, prefix, mask),
        fmtPdfAmount(m.expenses, prefix, mask),
        fmtPdfAmount(m.netCashflow, prefix, mask, true),
      ]),
      theme: 'striped',
      margin: { left: margin, right: margin },
      headStyles: { fillColor: pal.accent, textColor: [255, 255, 255], fontSize: 7.5 },
      styles: { fontSize: 7.5, cellPadding: 2, lineColor: pal.border },
      alternateRowStyles: { fillColor: pal.altRow },
      columnStyles: {
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right', fontStyle: 'bold' },
      },
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y) + 7;
  }

  // 7. Account-wise Breakdown
  if (options.includeAccountBreakdown && options.accounts && options.accounts.length > 0) {
    ensureSpace(30);
    sectionHeading('Account-wise Recorded Cashflow (Not Live Balance)');
    autoTable(doc, {
      startY: y,
      head: [['Account', 'Origin', 'Tx', 'Income', 'Expenses', 'Net Movement']],
      body: options.accounts.map((a) => [
        mask ? '[Masked Account]' : a.accountName,
        a.origin.toUpperCase(),
        String(a.txCount),
        fmtPdfAmount(a.income, prefix, mask),
        fmtPdfAmount(a.expenses, prefix, mask),
        fmtPdfAmount(a.netMovement, prefix, mask, true),
      ]),
      theme: 'striped',
      margin: { left: margin, right: margin },
      headStyles: { fillColor: pal.accent, textColor: [255, 255, 255], fontSize: 7.5 },
      styles: { fontSize: 7.5, cellPadding: 2, lineColor: pal.border },
      alternateRowStyles: { fillColor: pal.altRow },
      columnStyles: {
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right', fontStyle: 'bold' },
      },
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y) + 7;
  }

  // 8. Daily Breakdown Table
  if (options.includeDailyBreakdown && options.dailyRows && options.dailyRows.length > 0) {
    ensureSpace(30);
    sectionHeading('Daily Cashflow Summary');
    autoTable(doc, {
      startY: y,
      head: [['Date', 'Tx', 'Income', 'Expenses', 'Net']],
      body: options.dailyRows.map((d) => [
        d.date,
        String(d.txCount),
        fmtPdfAmount(d.income, prefix, mask),
        fmtPdfAmount(d.expenses, prefix, mask),
        fmtPdfAmount(d.net, prefix, mask, true),
      ]),
      theme: 'striped',
      margin: { left: margin, right: margin },
      headStyles: { fillColor: pal.accent, textColor: [255, 255, 255], fontSize: 7.5 },
      styles: { fontSize: 7.5, cellPadding: 1.8, lineColor: pal.border },
      alternateRowStyles: { fillColor: pal.altRow },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right', fontStyle: 'bold' },
      },
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y) + 7;
  }

  // 9. Detailed Transaction Ledger (Repeated Headers!)
  if (options.includeLedger && options.transactions && options.transactions.length > 0) {
    ensureSpace(30);
    sectionHeading(`Detailed Transaction Ledger (${options.transactions.length} entries)`);
    const headCols = ['Date', 'Type', 'Category', 'Description', 'Account', 'Amount'];
    if (options.includeSourceMetadata) headCols.push('Mode');
    if (options.includeNotes) headCols.push('Notes');

    const bodyRows = options.transactions.map((tx) => {
      const row: string[] = [
        tx.date,
        tx.type.replace('_', ' '),
        (tx.categoryName || 'Uncategorized').slice(0, 18),
        mask ? '[Masked]' : (tx.merchant || tx.description || '').slice(0, 32),
        mask ? '[Masked]' : (tx.paymentSourceName || '').slice(0, 18),
        fmtPdfAmount(tx.type === 'EXPENSE' ? -tx.amount : tx.amount, prefix, mask, tx.type === 'INCOME' || tx.type === 'EXPENSE'),
      ];
      if (options.includeSourceMetadata) {
        row.push(tx.balanceImpactMode === 'TRACKING_ONLY' ? 'Tracking' : 'Linked');
      }
      if (options.includeNotes) {
        row.push(mask ? '' : (tx.notes || '').slice(0, 24));
      }
      return row;
    });

    autoTable(doc, {
      startY: y,
      head: [headCols],
      body: bodyRows,
      showHead: 'everyPage',
      theme: 'striped',
      margin: { left: margin, right: margin, bottom: 16 },
      headStyles: { fillColor: pal.headerBg, textColor: pal.headerText, fontSize: 6.8 },
      styles: { fontSize: 6.5, cellPadding: 1.5, overflow: 'linebreak', lineColor: pal.border },
      alternateRowStyles: { fillColor: pal.altRow },
      columnStyles: { 5: { halign: 'right', fontStyle: 'bold' } },
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y) + 6;
  }

  // 10. Source Reconciliation Note
  if (options.includeReconciliationInfo) {
    ensureSpace(22);
    sectionHeading('Accounting Authority & Source Reconciliation');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...pal.muted);
    const s = options.summary;
    const lines = [
      `• Tracking Only records: ${s.trackingOnlyCount}  |  Linked Accounting records: ${s.linkedAccountingCount}  |  Unresolved classifications: ${s.unresolvedCount}`,
      `• Transfers (${s.transferCount}), Credit Card payments (${s.cardPaymentCount}), and Investments (${s.investmentCount}) are excluded from ordinary operating expenses.`,
      `• This statement is a read-only analytical report export, NOT a restorable Afinity vault backup.`,
    ];
    lines.forEach((ln) => {
      doc.text(ln, margin, y);
      y += 4.2;
    });
  }

  // 11. Page Numbers & Footer on Every Page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...pal.border);
    doc.setLineWidth(0.2);
    doc.line(margin, pageH - 11, pageW - margin, pageH - 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...pal.muted);
    doc.text(
      `Afinity Personal Wealth Ledger  •  Read-only Report Export${mask ? '  •  Privacy Masked' : ''}`,
      margin,
      pageH - 7
    );
    doc.text(`Page ${p} of ${totalPages}`, pageW - margin, pageH - 7, { align: 'right' });
  }

  return doc;
}

export function generateCashflowReportPdfBlob(options: CashflowPdfOptions): Blob {
  const doc = buildCashflowReportPdf(options);
  return doc.output('blob');
}

export function downloadCashflowReportPdf(options: CashflowPdfOptions, filename?: string): void {
  const doc = buildCashflowReportPdf(options);
  const safeName =
    filename ||
    `Afinity_${options.reportType}_${new Date().toISOString().slice(0, 10)}${options.maskValues ? '_masked' : ''}.pdf`;
  doc.save(safeName);
}
