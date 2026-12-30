import { jsPDF } from 'jspdf';
import autoTable, { UserOptions } from 'jspdf-autotable';
import {
  ExportedBackupData,
  BankAccount,
  FixedDepositAccount,
  CreditCard,
  CashHoldingAccount,
  DigitalWallet,
  InvestmentHolding,
  IPOApplication,
  KhatabookEntry,
  FinancialSnapshot,
} from '../types';
import { formatPercentage, formatFinancialDate, PRIVACY_MASK } from './formatters';
import {
  calculateTotalAssets,
  calculateTotalLiabilities,
  calculateNetWorth,
  calculateTotalIPOBlockedFunds,
  calculateTotalInvestmentValue,
  calculateTotalInvestedAmount,
  calculateOutstandingReceivables,
  calculateOutstandingPayables,
  calculateTotalCreditOutstanding,
  calculateTotalCreditLimit,
  calculateTotalCreditUtilization,
  calculateWalletAssets,
} from '../services/calculations';

export type PdfReportCategory =
  | 'all'
  | 'banks'
  | 'credit_cards'
  | 'cash'
  | 'wallets'
  | 'investments'
  | 'khatabook';

export type PdfReportStyle =
  | 'private_banking_editorial'
  | 'minimal_statement'
  | 'compact_audit';

export type PdfDateRangePreset =
  | 'all_time'
  | 'last_30_days'
  | 'this_month'
  | 'previous_month'
  | 'last_3_months'
  | 'current_fy'
  | 'previous_fy'
  | 'custom';

export interface PdfExportOptions {
  data: ExportedBackupData;
  category: PdfReportCategory;
  dateRangePreset: PdfDateRangePreset;
  customStartDate?: string;
  customEndDate?: string;
  currencyPrefix?: 'INR' | 'Rs.' | '₹';
  reportStyle?: PdfReportStyle;
  includeSummaryCards?: boolean;
  includePnL?: boolean;
  includeDenominations?: boolean;
  includeNotes?: boolean;
  includeCashflowSummary?: boolean;
  includeTransactionLedger?: boolean;
  includeSnapshots?: boolean;
  redactAccountIdentifiers?: boolean;
  excludedSections?: string[];
  orientation?: 'portrait' | 'landscape';
  reportTitle?: string;
  clientName?: string;
  /** Optional privacy override to mask monetary figures in shared PDFs. */
  maskValues?: boolean;
}

export interface PdfFinancialTotals {
  totalBankBal: number;
  totalOverdraftLiab: number;
  totalFDBal: number;
  totalCashBal: number;
  totalWalletBal: number;
  totalIPOBlocked: number;
  totalInvestedAmount: number;
  totalInvestCurrentVal: number;
  totalInvestmentPnL: number;
  totalInvestmentPnLPct: number;
  totalKhatabookReceivables: number;
  totalKhatabookPayables: number;
  totalCreditCardLiab: number;
  totalCreditLimit: number;
  creditUtilization: number;
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
}

function isRecordActive(record: unknown): boolean {
  const r = record as { status?: string; archivedAt?: string } | null | undefined;
  if (!r) return false;
  if (r.archivedAt) return false;
  const status = String(r.status || 'active').toLowerCase();
  return status !== 'archived' && status !== 'closed';
}

/**
 * Computes PDF report totals by delegating directly to the authoritative
 * financial calculation engine (zero duplicated Net Worth accounting).
 */
export function computePdfFinancialTotals(data: ExportedBackupData): PdfFinancialTotals {
  const bankAccounts = (data.bankAccounts || []).filter(isRecordActive);
  const fixedDeposits = (data.fixedDeposits || []).filter(isRecordActive);
  const cashHoldings = (data.cashHoldings || []).filter(isRecordActive);
  const wallets = (data.wallets || []).filter(isRecordActive);
  const investments = (data.investmentHoldings || []).filter(isRecordActive);
  const creditCards = (data.creditCards || []).filter(isRecordActive);
  const creditLimitGroups = (data.creditLimitGroups || []).filter(isRecordActive);
  const khatabookEntries = (data.khatabookEntries || []).filter(isRecordActive);
  const ipoApplications = (data.ipoApplications || []).filter(isRecordActive);

  const calcInput = {
    bankAccounts,
    fixedDeposits,
    cashHoldings,
    wallets,
    investments,
    creditCards,
    creditLimitGroups,
    khatabookEntries,
    ipoApplications,
  };

  const totalAssets = calculateTotalAssets(calcInput);
  const totalLiabilities = calculateTotalLiabilities(calcInput);
  const netWorth = calculateNetWorth(totalAssets, totalLiabilities);

  const totalBankBal = bankAccounts.reduce((sum, b) => {
    const bal = Number(b.balance || 0);
    return sum + (bal > 0 ? bal : 0);
  }, 0);

  const totalOverdraftLiab = bankAccounts.reduce((sum, b) => {
    const bal = Number(b.balance || 0);
    return sum + (bal < 0 ? Math.abs(bal) : 0);
  }, 0);

  const totalFDBal = fixedDeposits.reduce((sum, f) => {
    const val =
      f.estimatedCurrentValue !== undefined
        ? Number(f.estimatedCurrentValue)
        : Number(f.principal || f.balance || 0);
    return sum + Math.max(0, val);
  }, 0);

  const totalCashBal = cashHoldings.reduce((sum, c) => sum + Math.max(0, Number(c.balance || 0)), 0);
  const totalWalletBal = calculateWalletAssets(wallets);
  const totalIPOBlocked = calculateTotalIPOBlockedFunds(ipoApplications);

  const totalInvestedAmount = calculateTotalInvestedAmount(investments);
  const totalInvestCurrentVal = calculateTotalInvestmentValue(investments);
  const totalInvestmentPnL = Math.round((totalInvestCurrentVal - totalInvestedAmount) * 100) / 100;
  const totalInvestmentPnLPct =
    totalInvestedAmount > 0 ? (totalInvestmentPnL / totalInvestedAmount) * 100 : 0;

  const totalKhatabookReceivables = calculateOutstandingReceivables(khatabookEntries);
  const totalKhatabookPayables = calculateOutstandingPayables(khatabookEntries);

  const totalCreditCardLiab = calculateTotalCreditOutstanding(creditCards);
  const totalCreditLimit = calculateTotalCreditLimit(creditCards, creditLimitGroups);
  const creditUtilization = calculateTotalCreditUtilization(creditCards, creditLimitGroups);

  return {
    totalBankBal,
    totalOverdraftLiab,
    totalFDBal,
    totalCashBal,
    totalWalletBal,
    totalIPOBlocked,
    totalInvestedAmount,
    totalInvestCurrentVal,
    totalInvestmentPnL,
    totalInvestmentPnLPct,
    totalKhatabookReceivables,
    totalKhatabookPayables,
    totalCreditCardLiab,
    totalCreditLimit,
    creditUtilization,
    totalAssets,
    totalLiabilities,
    netWorth,
  };
}

interface DateRangeBounds {
  label: string;
  startDate: Date | null;
  endDate: Date | null;
}

/**
 * Computes exact Date boundary for filtering transactions and metadata
 */
export function getDateRangeBounds(
  preset: PdfDateRangePreset,
  customStart?: string,
  customEnd?: string
): DateRangeBounds {
  const now = new Date();

  switch (preset) {
    case 'last_30_days': {
      const start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      return {
        label: 'Last 30 Days (Past Month)',
        startDate: start,
        endDate: now,
      };
    }
    case 'this_month': {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return {
        label: `${now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })} (MTD)`,
        startDate: start,
        endDate: now,
      };
    }
    case 'previous_month': {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
      return {
        label: start.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
        startDate: start,
        endDate: end,
      };
    }
    case 'last_3_months': {
      const start = new Date(now.getFullYear(), now.getMonth() - 2, 1);
      return {
        label: 'Last 3 Months (Quarterly Review)',
        startDate: start,
        endDate: now,
      };
    }
    case 'current_fy': {
      // Indian Financial Year: April 1 to March 31 (local calendar)
      const currentYear = now.getFullYear();
      const fyStartYear = now.getMonth() >= 3 ? currentYear : currentYear - 1;
      const start = new Date(fyStartYear, 3, 1); // Apr 1
      const end = new Date(fyStartYear + 1, 2, 31, 23, 59, 59); // Mar 31
      return {
        label: `FY ${fyStartYear}-${(fyStartYear + 1).toString().slice(2)} (Indian Fiscal Year)`,
        startDate: start,
        endDate: end,
      };
    }
    case 'previous_fy': {
      const currentYear = now.getFullYear();
      const fyStartYear = (now.getMonth() >= 3 ? currentYear : currentYear - 1) - 1;
      const start = new Date(fyStartYear, 3, 1);
      const end = new Date(fyStartYear + 1, 2, 31, 23, 59, 59);
      return {
        label: `FY ${fyStartYear}-${(fyStartYear + 1).toString().slice(2)} (Previous Indian FY)`,
        startDate: start,
        endDate: end,
      };
    }
    case 'custom': {
      const start = customStart ? new Date(`${customStart}T00:00:00`) : null;
      const end = customEnd ? new Date(`${customEnd}T23:59:59`) : null;
      let label = 'Custom Date Range';
      if (start && end) {
        label = `${formatFinancialDate(customStart!)} to ${formatFinancialDate(customEnd!)}`;
      } else if (start) {
        label = `From ${formatFinancialDate(customStart!)}`;
      } else if (end) {
        label = `Until ${formatFinancialDate(customEnd!)}`;
      }
      return { label, startDate: start, endDate: end };
    }
    case 'all_time':
    default:
      return {
        label: 'All Time (Complete Historical Vault)',
        startDate: null,
        endDate: null,
      };
  }
}

/**
 * Safe currency formatter for PDF vector text
 * Uses INR / Rs. to guarantee universal glyph rendering across all PDF readers
 */
export function formatPdfCurrency(
  val: number | null | undefined,
  prefix: 'INR' | 'Rs.' | '₹' = 'INR',
  showSign: boolean = false,
  maskValues: boolean = false
): string {
  // Standard PDF Helvetica lacks the Unicode rupee glyph (U+20B9); normalize to INR so exported PDFs never render garbled symbols.
  const safePrefix = prefix === '₹' ? 'INR' : prefix;
  if (maskValues) {
    return `${safePrefix} ${PRIVACY_MASK}`;
  }
  if (val === null || val === undefined || typeof val !== 'number' || !Number.isFinite(val)) {
    return 'Not available';
  }
  const isNeg = val < 0;
  const absVal = Math.abs(val);
  const fixed = absVal.toFixed(2);
  const parts = fixed.split('.');
  let intPart = parts[0];
  const decPart = `.${parts[1]}`;

  if (intPart.length > 3) {
    const lastThree = intPart.substring(intPart.length - 3);
    const otherNumbers = intPart.substring(0, intPart.length - 3);
    intPart = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + lastThree;
  }

  const sign = isNeg ? '-' : showSign && val > 0 ? '+' : '';
  return `${sign}${safePrefix} ${intPart}${decPart}`;
}

function redactIdentifier(raw: string | undefined, shouldRedact: boolean): string {
  if (!raw) return '—';
  if (!shouldRedact) return raw;
  const clean = String(raw).trim();
  if (clean.length <= 2) return '••••';
  return `••••${clean.slice(-2)}`;
}

/**
 * Core PDF Document Builder using jsPDF & autoTable
 */
export async function buildFinancialPdfDoc(options: PdfExportOptions): Promise<jsPDF> {
  const {
    data,
    category,
    dateRangePreset,
    customStartDate,
    customEndDate,
    currencyPrefix = 'INR',
    reportStyle = 'private_banking_editorial',
    includeSummaryCards = true,
    includePnL = true,
    includeDenominations = true,
    includeNotes = true,
    includeCashflowSummary = false,
    includeTransactionLedger = false,
    includeSnapshots = false,
    redactAccountIdentifiers = false,
    orientation = 'portrait',
    reportTitle,
    maskValues = false,
  } = options;

  const isMinimal = reportStyle === 'minimal_statement';
  const isCompactAudit = reportStyle === 'compact_audit';
  const headerBg: [number, number, number] = isMinimal
    ? [248, 246, 242]
    : isCompactAudit
      ? [24, 24, 27]
      : [17, 16, 15];
  const headerText: [number, number, number] = isMinimal ? [24, 22, 20] : [248, 245, 240];
  const headerMuted: [number, number, number] = isMinimal ? [107, 101, 93] : [182, 174, 162];
  const headerAccent: [number, number, number] = isMinimal
    ? [152, 118, 62]
    : isCompactAudit
      ? [212, 212, 216]
      : [200, 162, 97];

  const fmtMoney = (val: number | null | undefined, showSign = false) =>
    formatPdfCurrency(val, currencyPrefix, showSign, maskValues);

  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
  });

  const bounds = getDateRangeBounds(dateRangePreset, customStartDate, customEndDate);
  const generatedAt = new Date();
  const generatedDateStr = generatedAt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const generatedTimeStr = generatedAt.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  let currentY = 14;

  // Active entity arrays with safe case-insensitive status checks
  const activeBankAccounts = (data.bankAccounts || []).filter(isRecordActive);
  const activeFDs = (data.fixedDeposits || []).filter(isRecordActive);
  const activeCards = (data.creditCards || []).filter(isRecordActive);
  const activeCash = (data.cashHoldings || []).filter(isRecordActive);
  const activeWallets = (data.wallets || []).filter(isRecordActive);
  const activeInvestments = (data.investmentHoldings || []).filter(isRecordActive);
  const activeKhatabook = (data.khatabookEntries || []).filter(isRecordActive);
  const activeIPOs = (data.ipoApplications || []).filter((i) => {
    if (!isRecordActive(i)) return false;
    const st = String(i.ipoStatus || 'applied').toUpperCase();
    return st === 'APPLIED' || st === 'BLOCKED' || st === 'ALLOTTED';
  });

  // Authoritative totals via calculations.ts (single accounting source of truth)
  const {
    totalBankBal,
    totalFDBal,
    totalCashBal,
    totalWalletBal,
    totalIPOBlocked,
    totalInvestedAmount,
    totalInvestCurrentVal,
    totalInvestmentPnL,
    totalInvestmentPnLPct,
    totalKhatabookReceivables,
    totalKhatabookPayables,
    totalCreditCardLiab,
    creditUtilization,
    totalAssets,
    totalLiabilities,
    netWorth,
  } = computePdfFinancialTotals(data);

  // Determine Title
  const categoryTitleMap: Record<PdfReportCategory, string> = {
    all: 'Complete Financial Vault & Net Worth Report',
    banks: 'Bank Accounts & Fixed Deposits Statement',
    credit_cards: 'Credit Cards & Liability Statement',
    cash: 'Physical Cash & Vault Denominations Audit',
    wallets: 'Digital Wallets & Cashback Statement',
    investments: 'Investment Portfolio & Valuation Report',
    khatabook: 'Dues & Receivables (Khatabook) Ledger',
  };

  const finalTitle = reportTitle || categoryTitleMap[category] || 'Financial Report';

  // --- HEADER SECTION (styled by chosen Report Style) ---
  doc.setFillColor(headerBg[0], headerBg[1], headerBg[2]);
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setDrawColor(headerAccent[0], headerAccent[1], headerAccent[2]);
  doc.setLineWidth(isCompactAudit ? 0.5 : 0.7);
  doc.line(0, 24, pageWidth, 24);

  // Afinity monogram badge
  doc.setFillColor(headerAccent[0], headerAccent[1], headerAccent[2]);
  doc.roundedRect(marginX, 5, 7, 7, 1.2, 1.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(isMinimal ? 255 : 17, isMinimal ? 255 : 16, isMinimal ? 255 : 15);
  doc.text('A', marginX + 2.2, 10);

  // Afinity Title & Style Subtitle
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(headerText[0], headerText[1], headerText[2]);
  doc.text('AFINITY', marginX + 9.2, 9.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(headerMuted[0], headerMuted[1], headerMuted[2]);
  const styleLabel =
    reportStyle === 'minimal_statement'
      ? 'Minimal Statement'
      : reportStyle === 'compact_audit'
        ? 'Compact Audit Schedule'
        : 'Private Banking Editorial';
  doc.text(`${styleLabel}  |  Personal Financial Vault`, marginX + 9.2, 14.2);

  // Right Header: Period & Timestamp
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(headerAccent[0], headerAccent[1], headerAccent[2]);
  doc.text(bounds.label, pageWidth - marginX, 9.8, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(headerMuted[0], headerMuted[1], headerMuted[2]);
  doc.text(`Generated: ${generatedDateStr}, ${generatedTimeStr}`, pageWidth - marginX, 14.2, { align: 'right' });

  currentY = 32;

  // --- REPORT TITLE BANNER ---
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  doc.text(finalTitle, marginX, currentY);

  currentY += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Scope: ${category === 'all' ? 'All 7 Asset & Liability Modules' : category.toUpperCase()} • Local-First Browser Storage (Unencrypted at Rest) • Currency: INR (Indian Rupees)`,
    marginX,
    currentY
  );

  currentY += 5;
  // Subtle divider
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(marginX, currentY, pageWidth - marginX, currentY);
  currentY += 5;

  // --- SUMMARY KPI CARDS (If enabled) ---
  if (includeSummaryCards) {
    const cardGap = 4;
    const numCards = 4;
    const cardWidth = (pageWidth - marginX * 2 - cardGap * (numCards - 1)) / numCards;
    const cardHeight = 18;

    const cards = [
      {
        title: 'TOTAL NET WORTH',
        value: fmtMoney(netWorth),
        subtitle: `Assets: ${fmtMoney(totalAssets)}`,
        accentColor: [8, 145, 178], // Cyan
        bgFill: [240, 249, 255],
      },
      {
        title: 'TOTAL LIABILITIES',
        value: fmtMoney(totalLiabilities),
        subtitle: `Credit + Payables + Overdraft`,
        accentColor: [225, 29, 72], // Rose
        bgFill: [255, 241, 242],
      },
      {
        title: 'PORTFOLIO GAIN / LOSS',
        value: fmtMoney(totalInvestmentPnL, true),
        subtitle: maskValues ? 'Hidden in Privacy Mode' : `Return: ${formatPercentage(totalInvestmentPnLPct, true)}`,
        accentColor: totalInvestmentPnL >= 0 ? [16, 185, 129] : [225, 29, 72],
        bgFill: totalInvestmentPnL >= 0 ? [240, 253, 244] : [255, 241, 242],
      },
      {
        title: 'LIQUID & BLOCKED FUNDS',
        value: fmtMoney(totalBankBal + totalFDBal + totalCashBal + totalWalletBal + totalIPOBlocked),
        subtitle: totalIPOBlocked > 0 ? `Includes ASBA: ${fmtMoney(totalIPOBlocked)}` : `Banks, FDs, Cash & Wallets`,
        accentColor: [59, 130, 246], // Blue
        bgFill: [239, 246, 255],
      },
    ];

    cards.forEach((card, idx) => {
      const cardX = marginX + idx * (cardWidth + cardGap);
      // Card Background
      doc.setFillColor(card.bgFill[0], card.bgFill[1], card.bgFill[2]);
      doc.roundedRect(cardX, currentY, cardWidth, cardHeight, 2, 2, 'F');

      // Card Border
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.25);
      doc.roundedRect(cardX, currentY, cardWidth, cardHeight, 2, 2, 'S');

      // Left Accent Strip
      doc.setFillColor(card.accentColor[0], card.accentColor[1], card.accentColor[2]);
      doc.roundedRect(cardX, currentY, 1.8, cardHeight, 1, 1, 'F');

      // Card Content
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);
      doc.text(card.title, cardX + 3.5, currentY + 4.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(card.accentColor[0], card.accentColor[1], card.accentColor[2]);
      doc.text(card.value, cardX + 3.5, currentY + 10.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6);
      doc.setTextColor(100, 116, 139);
      doc.text(card.subtitle, cardX + 3.5, currentY + 15);
    });

    currentY += cardHeight + 6;
  }

  // --- HELPER FOR SECTION HEADERS ---
  const addSectionHeader = (title: string, count: number, totalText?: string) => {
    // Check if we have enough room for header + at least 2 rows (approx 28mm)
    if (currentY > pageHeight - 35) {
      doc.addPage();
      currentY = 16;
    }

    doc.setFillColor(241, 245, 249);
    doc.roundedRect(marginX, currentY, pageWidth - marginX * 2, 7, 1.5, 1.5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(title.toUpperCase(), marginX + 3, currentY + 4.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`(${count} ${count === 1 ? 'item' : 'items'})`, marginX + 4 + doc.getTextWidth(title.toUpperCase()) + 2, currentY + 4.8);

    if (totalText) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(8, 145, 178);
      doc.text(totalText, pageWidth - marginX - 3, currentY + 4.8, { align: 'right' });
    }

    currentY += 9;
  };

  // Standard autoTable styles
  const commonTableStyles: Partial<UserOptions> = {
    theme: 'plain',
    styles: {
      font: 'helvetica',
      fontSize: 7.5,
      cellPadding: 2.2,
      textColor: [51, 65, 85],
      lineColor: [226, 232, 240],
      lineWidth: 0.15,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [248, 250, 252],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 7.5,
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    alternateRowStyles: {
      fillColor: [255, 255, 255],
    },
    margin: { left: marginX, right: marginX },
  };

  // ==========================================
  // 1. BANK ACCOUNTS & FIXED DEPOSITS
  // ==========================================
  if (category === 'all' || category === 'banks') {
    if (activeBankAccounts.length > 0) {
      addSectionHeader(
        '1. Bank Accounts (Savings & Current)',
        activeBankAccounts.length,
        `Total: ${fmtMoney(totalBankBal)}`
      );

      const bankRows = activeBankAccounts.map((b) => [
        b.name || (b as any).accountName || b.bankName,
        b.bankName || (b as any).institutionName || '—',
        b.accountType ? b.accountType.replace('_', ' ').toUpperCase() : 'SAVINGS',
        b.last4 ? `•••• ${b.last4}` : (b as any).accountNumberMasked || '—',
        (b as any).includeInNetWorth !== false ? 'Included' : 'Excluded',
        fmtMoney(b.balance),
      ]);

      autoTable(doc, {
        ...commonTableStyles,
        startY: currentY,
        head: [['Account Name', 'Bank Entity', 'Type', 'Account No.', 'Net Worth', 'Balance']],
        body: bankRows,
        columnStyles: {
          0: { cellWidth: 50, fontStyle: 'bold' },
          1: { cellWidth: 35 },
          2: { cellWidth: 25 },
          3: { cellWidth: 22 },
          4: { cellWidth: 20 },
          5: { halign: 'right', fontStyle: 'bold', textColor: [15, 23, 42] },
        },
      });

      currentY = (doc as any).lastAutoTable.finalY + 6;
    }

    if (activeFDs.length > 0) {
      addSectionHeader(
        '2. Fixed Deposits (Term Deposits & FDs)',
        activeFDs.length,
        `Total FD Value: ${fmtMoney(totalFDBal)}`
      );

      const fdRows = activeFDs.map((f) => [
        f.name || (f as any).fdName || 'Fixed Deposit',
        f.bankName || (f as any).institution || 'Bank FD',
        fmtMoney(f.principal ?? (f as any).principalAmount ?? (f as any).balance),
        f.interestRate ? `${Number(f.interestRate).toFixed(2)}% p.a.` : '—',
        f.maturityDate ? formatFinancialDate(f.maturityDate) : '—',
        fmtMoney(f.estimatedCurrentValue ?? (f as any).currentAmount ?? f.principal),
      ]);

      autoTable(doc, {
        ...commonTableStyles,
        startY: currentY,
        head: [['Deposit Name', 'Institution', 'Principal', 'Interest Rate', 'Maturity Date', 'Current Valuation']],
        body: fdRows,
        columnStyles: {
          0: { cellWidth: 45, fontStyle: 'bold' },
          1: { cellWidth: 30 },
          2: { halign: 'right', cellWidth: 26 },
          3: { halign: 'center', cellWidth: 22 },
          4: { halign: 'center', cellWidth: 26 },
          5: { halign: 'right', fontStyle: 'bold', textColor: [15, 23, 42] },
        },
      });

      currentY = (doc as any).lastAutoTable.finalY + 6;
    }
  }

  // ==========================================
  // 2. CREDIT CARDS & LIABILITIES
  // ==========================================
  if (category === 'all' || category === 'credit_cards') {
    if (activeCards.length > 0) {
      addSectionHeader(
        category === 'all' ? '3. Credit Cards & Liabilities' : 'Credit Cards & Credit Lines',
        activeCards.length,
        `Total Outstanding: ${fmtMoney(totalCreditCardLiab)} (Util: ${formatPercentage(creditUtilization, false)})`
      );

      const cardRows = activeCards.map((c) => {
        const limit = Number(c.creditLimit ?? (c as any).totalLimit ?? 0);
        const out = Number(c.outstanding ?? (c as any).currentOutstanding ?? 0);
        const util = limit > 0 ? (out / limit) * 100 : 0;
        const avail = c.availableLimit ?? Math.max(0, limit - out);
        return [
          c.cardName,
          c.issuer || (c as any).bankName || '—',
          c.lastFourDigits ? `•••• ${c.lastFourDigits}` : '—',
          fmtMoney(limit),
          fmtMoney(avail),
          `${formatPercentage(util, false)}`,
          fmtMoney(out),
        ];
      });

      autoTable(doc, {
        ...commonTableStyles,
        startY: currentY,
        head: [['Card / Line Name', 'Issuer Bank', 'Card No.', 'Credit Limit', 'Available Credit', 'Utilization', 'Outstanding Due']],
        body: cardRows,
        columnStyles: {
          0: { cellWidth: 42, fontStyle: 'bold' },
          1: { cellWidth: 28 },
          2: { cellWidth: 20 },
          3: { halign: 'right', cellWidth: 26 },
          4: { halign: 'right', cellWidth: 26 },
          5: { halign: 'center', cellWidth: 18 },
          6: { halign: 'right', fontStyle: 'bold', textColor: [225, 29, 72] },
        },
      });

      currentY = (doc as any).lastAutoTable.finalY + 6;
    }
  }

  // ==========================================
  // 3. PHYSICAL CASH & DENOMINATIONS
  // ==========================================
  if (category === 'all' || category === 'cash') {
    if (activeCash.length > 0) {
      addSectionHeader(
        category === 'all' ? '4. Physical Cash & Locker Vaults' : 'Physical Cash Holdings',
        activeCash.length,
        `Total Cash: ${fmtMoney(totalCashBal)}`
      );

      const cashRows = activeCash.map((c) => {
        const denomSummary =
          c.denominations && c.denominations.length > 0
            ? c.denominations
                .filter((d) => d.count > 0)
                .map((d) => `₹${d.denomination} × ${d.count}`)
                .join(', ')
            : 'Unspecified notes';

        return [
          c.name || (c as any).accountName || c.location || 'Cash Vault',
          c.location || 'Primary Wallet',
          includeDenominations ? denomSummary : '—',
          formatFinancialDate(c.lastUpdated || (c as any).updatedAt || generatedAt.toISOString()),
          fmtMoney(c.balance ?? (c as any).totalAmount),
        ];
      });

      autoTable(doc, {
        ...commonTableStyles,
        startY: currentY,
        head: [['Vault Name', 'Location', 'Notes Breakdown', 'Last Audited', 'Total Cash']],
        body: cashRows,
        columnStyles: {
          0: { cellWidth: 35, fontStyle: 'bold' },
          1: { cellWidth: 30 },
          2: { cellWidth: 60 },
          3: { halign: 'center', cellWidth: 25 },
          4: { halign: 'right', fontStyle: 'bold', textColor: [15, 23, 42] },
        },
      });

      currentY = (doc as any).lastAutoTable.finalY + 6;
    }
  }

  // ==========================================
  // 4. DIGITAL WALLETS & CASHBACK
  // ==========================================
  if (category === 'all' || category === 'wallets') {
    if (activeWallets.length > 0) {
      addSectionHeader(
        category === 'all' ? '5. Digital Wallets & Prepaid Balances' : 'Digital Wallets Statement',
        activeWallets.length,
        `Total Wallets: ${fmtMoney(totalWalletBal)}`
      );

      const walletRows = activeWallets.map((w) => [
        w.name || (w as any).walletName,
        w.providerName || (w as any).provider || 'Prepaid',
        w.includeInNetWorth !== false ? 'Included' : 'Excluded',
        fmtMoney(w.balance),
      ]);

      autoTable(doc, {
        ...commonTableStyles,
        startY: currentY,
        head: [['Wallet Name', 'Provider', 'Net Worth', 'Balance (incl. Cashback)']],
        body: walletRows,
        columnStyles: {
          0: { cellWidth: 55, fontStyle: 'bold' },
          1: { cellWidth: 45 },
          2: { cellWidth: 28, halign: 'center' },
          3: { halign: 'right', fontStyle: 'bold', textColor: [15, 23, 42] },
        },
      });

      currentY = (doc as any).lastAutoTable.finalY + 6;
    }
  }

  // ==========================================
  // 5. INVESTMENTS (STOCKS, ETFS, MUTUAL FUNDS, GOLD, IPOS)
  // ==========================================
  if (category === 'all' || category === 'investments') {
    if (activeInvestments.length > 0) {
      addSectionHeader(
        category === 'all' ? '6. Investment Portfolio & Market Valuations' : 'Investment Portfolio & Holdings',
        activeInvestments.length,
        `Invested: ${fmtMoney(totalInvestedAmount)} | Current: ${fmtMoney(totalInvestCurrentVal)}`
      );

      const investRows = activeInvestments.map((inv) => {
        const qty = Number((inv as any).quantity ?? (inv as any).unitsHeld ?? (inv as any).units ?? 1);
        const avg = Number((inv as any).averageBuyPrice ?? (inv as any).buyPrice ?? 0);
        const curr = Number((inv as any).currentPrice ?? (inv as any).currentNav ?? avg);
        const invested = Number(inv.investedAmount ?? (qty * avg));
        const current = Number(inv.currentValue ?? (qty * curr));
        const pnl = Number(inv.unrealizedProfitLoss ?? (current - invested));
        const pnlPct = Number(inv.unrealizedProfitLossPercentage ?? (invested > 0 ? (pnl / invested) * 100 : 0));
        
        const rawType = ((inv as any).assetType || (inv as any).type || (inv as any).category || 'STOCK').toString().toUpperCase();
        const catLabel =
          rawType.includes('STOCK') || rawType.includes('EQUITY')
            ? 'Stock'
            : rawType.includes('MUTUAL')
            ? 'Mutual Fund'
            : rawType.includes('ETF')
            ? 'ETF'
            : rawType.includes('GOLD') || rawType.includes('SGB')
            ? 'Gold/SGB'
            : 'Other';

        return [
          inv.name || (inv as any).holdingName,
          catLabel,
          qty ? qty.toLocaleString('en-IN', { maximumFractionDigits: 3 }) : '—',
          fmtMoney(avg),
          fmtMoney(curr),
          fmtMoney(invested),
          fmtMoney(current),
          maskValues ? fmtMoney(pnl) : `${fmtMoney(pnl, true)} (${formatPercentage(pnlPct, true)})`,
        ];
      });

      autoTable(doc, {
        ...commonTableStyles,
        startY: currentY,
        head: [['Asset / Fund Name', 'Type', 'Units', 'Avg Buy', 'Current Price', 'Invested', 'Current Val', 'Gain / Loss']],
        body: investRows,
        columnStyles: {
          0: { cellWidth: 38, fontStyle: 'bold' },
          1: { cellWidth: 18 },
          2: { halign: 'right', cellWidth: 14 },
          3: { halign: 'right', cellWidth: 20 },
          4: { halign: 'right', cellWidth: 20 },
          5: { halign: 'right', cellWidth: 22 },
          6: { halign: 'right', fontStyle: 'bold', cellWidth: 22, textColor: [15, 23, 42] },
          7: { halign: 'right', fontStyle: 'bold' },
        },
      });

      currentY = (doc as any).lastAutoTable.finalY + 6;
    }

    if (activeIPOs.length > 0) {
      addSectionHeader(
        'IPO Applications & ASBA Blocked Funds',
        activeIPOs.length,
        `Blocked Funds: ${fmtMoney(totalIPOBlocked)}`
      );

      const ipoRows = activeIPOs.map((i) => [
        i.companyName || (i as any).name || i.symbol,
        (i as any).sharesPerLot && (i as any).lotsApplied ? `${(i as any).lotsApplied * (i as any).sharesPerLot} shares` : '—',
        fmtMoney(i.bidPrice ?? (i as any).pricePerShare),
        fmtMoney(i.blockedAmount),
        i.ipoStatus || (i as any).status || 'APPLIED',
        i.allotmentDate ? formatFinancialDate(i.allotmentDate) : 'Awaiting Allotment',
      ]);

      autoTable(doc, {
        ...commonTableStyles,
        startY: currentY,
        head: [['Company Name', 'Shares Applied', 'Cutoff / Issue Price', 'Blocked ASBA Amount', 'Status', 'Allotment Date']],
        body: ipoRows,
        columnStyles: {
          0: { cellWidth: 45, fontStyle: 'bold' },
          1: { halign: 'center', cellWidth: 25 },
          2: { halign: 'right', cellWidth: 28 },
          3: { halign: 'right', fontStyle: 'bold', cellWidth: 30, textColor: [15, 23, 42] },
          4: { halign: 'center', cellWidth: 22 },
          5: { halign: 'center' },
        },
      });

      currentY = (doc as any).lastAutoTable.finalY + 6;
    }
  }

  // ==========================================
  // 6. KHATABOOK (DUES & RECEIVABLES)
  // ==========================================
  if (category === 'all' || category === 'khatabook') {
    if (activeKhatabook.length > 0) {
      addSectionHeader(
        category === 'all' ? '7. Dues & Receivables (Khatabook Ledger)' : 'Dues & Receivables Ledger',
        activeKhatabook.length,
        `Receivables: ${fmtMoney(totalKhatabookReceivables)} | Payables: ${fmtMoney(totalKhatabookPayables)}`
      );

      const khatabookRows = activeKhatabook.map((k) => {
        const rawType = ((k as any).entryType || (k as any).type || 'RECEIVABLE').toString().toUpperCase();
        const entryType = rawType === 'PAYABLE' ? 'You’ll Give (Payable)' : 'You’ll Get (Receivable)';
        const bal = Number((k as any).remainingAmount ?? (k as any).amount ?? (k as any).originalAmount ?? 0);

        return [
          k.personName || (k as any).name,
          entryType,
          k.dueDate ? formatFinancialDate(k.dueDate) : 'No due date',
          includeNotes ? k.notes || '—' : '—',
          (k as any).isSettled || k.status === 'SETTLED' ? 'Settled' : 'Active',
          fmtMoney(bal),
        ];
      });

      autoTable(doc, {
        ...commonTableStyles,
        startY: currentY,
        head: [['Counterparty Name', 'Direction / Type', 'Due Date', 'Purpose / Notes', 'Status', 'Balance Amount']],
        body: khatabookRows,
        columnStyles: {
          0: { cellWidth: 38, fontStyle: 'bold' },
          1: { cellWidth: 34 },
          2: { halign: 'center', cellWidth: 24 },
          3: { cellWidth: 40 },
          4: { halign: 'center', cellWidth: 18 },
          5: { halign: 'right', fontStyle: 'bold', textColor: [15, 23, 42] },
        },
      });

      currentY = (doc as any).lastAutoTable.finalY + 6;
    }
  }

  // Optional Cashflow Summary & Filtered Transaction Ledger
  const allCashflowTx = (data.cashflowTransactions || []).filter((tx) => {
    if (!tx || !tx.date) return false;
    const txTime = new Date(`${tx.date}T12:00:00`).getTime();
    if (bounds.startDate && txTime < bounds.startDate.getTime()) return false;
    if (bounds.endDate && txTime > bounds.endDate.getTime()) return false;
    return true;
  });

  if (includeCashflowSummary && allCashflowTx.length > 0) {
    let totalIncome = 0;
    let totalExpense = 0;
    let trackingOnlyCount = 0;
    for (const tx of allCashflowTx) {
      if (tx.balanceImpactMode === 'TRACKING_ONLY') trackingOnlyCount += 1;
      if (tx.type === 'INCOME') totalIncome += Number(tx.amount || 0);
      if (tx.type === 'EXPENSE') totalExpense += Number(tx.amount || 0);
    }
    const netCashflow = totalIncome - totalExpense;
    addSectionHeader(
      'Cashflow Period Summary',
      allCashflowTx.length,
      `In: ${fmtMoney(totalIncome)} | Out: ${fmtMoney(totalExpense)} | Net: ${fmtMoney(netCashflow, true)}`
    );
    autoTable(doc, {
      ...commonTableStyles,
      startY: currentY,
      head: [['Metric', 'Entries / Context', 'Amount']],
      body: [
        ['Total Inflows (Income)', 'Filtered reporting period', fmtMoney(totalIncome)],
        ['Total Outflows (Expenses)', 'Filtered reporting period', fmtMoney(totalExpense)],
        ['Net Period Cashflow', trackingOnlyCount > 0 ? `Includes ${trackingOnlyCount} Tracking Only entries` : 'Linked & recorded flows', fmtMoney(netCashflow, true)],
      ],
      columnStyles: {
        0: { cellWidth: 62, fontStyle: 'bold' },
        1: { cellWidth: 68 },
        2: { halign: 'right', fontStyle: 'bold' },
      },
    });
    currentY = (doc as any).lastAutoTable.finalY + 6;
  }

  if (includeTransactionLedger && allCashflowTx.length > 0) {
    const capped = allCashflowTx.slice(0, 120);
    addSectionHeader(
      'Cashflow Transaction Ledger',
      capped.length,
      allCashflowTx.length > 120 ? `Showing first 120 of ${allCashflowTx.length} rows` : `${capped.length} entries`
    );
    autoTable(doc, {
      ...commonTableStyles,
      startY: currentY,
      head: [['Date', 'Type', 'Category', 'Account / Source', 'Mode', 'Amount']],
      body: capped.map((tx) => [
        tx.date,
        tx.type,
        tx.categoryName || 'Uncategorized',
        redactIdentifier(tx.paymentSourceName || tx.merchant || '—', redactAccountIdentifiers),
        tx.balanceImpactMode === 'TRACKING_ONLY' ? 'Tracking' : 'Linked',
        fmtMoney(Number(tx.amount || 0)),
      ]),
      columnStyles: {
        0: { cellWidth: 22 },
        1: { cellWidth: 22 },
        2: { cellWidth: 36 },
        3: { cellWidth: 42 },
        4: { cellWidth: 18, halign: 'center' },
        5: { halign: 'right', fontStyle: 'bold' },
      },
    });
    currentY = (doc as any).lastAutoTable.finalY + 6;
  }

  // Optional Wealth Archive Snapshots Summary
  const archiveSnaps = (data.snapshots || []) as FinancialSnapshot[];
  if (includeSnapshots && archiveSnaps.length > 0) {
    const sortedSnaps = [...archiveSnaps]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 24);
    addSectionHeader('Wealth Archive Snapshots', sortedSnaps.length, 'Historical read-only checkpoints');
    autoTable(doc, {
      ...commonTableStyles,
      startY: currentY,
      head: [['Date', 'Type', 'Assets', 'Liabilities', 'Net Worth', 'Note']],
      body: sortedSnaps.map((s) => [
        s.dateString || s.date,
        String(s.label || s.snapshotType || 'manual'),
        fmtMoney(Number(s.totalAssets || 0)),
        fmtMoney(Number(s.totalLiabilities || 0)),
        fmtMoney(s.netWorth !== undefined ? s.netWorth : Number(s.totalNetWorth || 0)),
        includeNotes ? s.note || '—' : '—',
      ]),
      columnStyles: {
        0: { cellWidth: 26 },
        1: { cellWidth: 22 },
        2: { halign: 'right', cellWidth: 30 },
        3: { halign: 'right', cellWidth: 30 },
        4: { halign: 'right', cellWidth: 32, fontStyle: 'bold' },
        5: { cellWidth: 42 },
      },
    });
    currentY = (doc as any).lastAutoTable.finalY + 6;
  }

  // ==========================================
  // FOOTER & PAGE NUMBERING ON ALL PAGES
  // ==========================================
  const totalPages = doc.getNumberOfPages();

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);

    // Bottom horizontal rule
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(marginX, pageHeight - 11, pageWidth - marginX, pageHeight - 11);

    // Confidentiality & Afinity Brand watermark
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      'Afinity Financial Report • Confidential • Generated locally via Afinity PWA (stored unencrypted on device)',
      marginX,
      pageHeight - 6.5
    );

    // Page number
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - marginX, pageHeight - 6.5, { align: 'right' });
  }

  return doc;
}

/**
 * Downloads the generated PDF document directly to the client
 */
export async function downloadFinancialPdf(options: PdfExportOptions): Promise<string> {
  const doc = await buildFinancialPdfDoc(options);
  const timestamp = new Date().toISOString().slice(0, 10);
  const catSlug = options.category.replace(/_/g, '-');
  const filename = `afinity_${catSlug}_report_${timestamp}.pdf`;
  doc.save(filename);
  return filename;
}

/**
 * Generates a Blob and Object URL for PDF in-browser previewing & printing
 */
export async function generateFinancialPdfBlob(options: PdfExportOptions): Promise<{
  blob: Blob;
  url: string;
  filename: string;
}> {
  const doc = await buildFinancialPdfDoc(options);
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const timestamp = new Date().toISOString().slice(0, 10);
  const catSlug = options.category.replace(/_/g, '-');
  const filename = `afinity_${catSlug}_report_${timestamp}.pdf`;
  return { blob, url, filename };
}
