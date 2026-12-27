/**
 * MM-01 Money Manager Excel (.xlsx) & CSV (.csv) Local Browser Parser
 *
 * Security & correctness guarantees:
 * - 100% client-side in-memory parsing (never uploads data to any server)
 * - Pure TypeScript OOXML reader using `fflate` (zero CVEs, works in Node & browser)
 * - Strictly ignores formulas, macros, external links, and embedded objects
 * - Enforces file size limit, uncompressed ZIP expansion guard, and max row cap
 * - Prototype-pollution-safe header & row processing
 * - Preserves paise precision (Math.round(n * 100) / 100)
 * - Interprets dates strictly in local Asia/Kolkata calendar format (YYYY-MM-DD) without UTC shift
 */

import { unzipSync, zipSync, strToU8, strFromU8 } from 'fflate';
import type { MoneyManagerClassificationFlag } from '../types';

export const MM_MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
export const MM_MAX_UNCOMPRESSED_BYTES = 100 * 1024 * 1024; // 100 MB ZIP-bomb guard
export const MM_MAX_ROWS = 50_000;

export type MoneyManagerColumnKey =
  | 'date'
  | 'time'
  | 'account'
  | 'toAccount'
  | 'category'
  | 'subcategory'
  | 'type'
  | 'amount'
  | 'currency'
  | 'description'
  | 'notes'
  | 'transactionId';

export type MoneyManagerColumnMapping = Partial<Record<MoneyManagerColumnKey, number>>;

export interface MoneyManagerWorkbookSheet {
  name: string;
  rows: string[][];
  rowCount: number;
  columnCount: number;
  detectedHeaderRowIndex: number;
  headers: string[];
  suggestedMapping: MoneyManagerColumnMapping;
  confidence: number;
}

export interface MoneyManagerParsedWorkbook {
  fileName: string;
  fileSize: number;
  format: 'xlsx' | 'csv';
  sheets: MoneyManagerWorkbookSheet[];
  recommendedSheetIndex: number;
  warnings: string[];
}

export type MoneyManagerResolvedType = 'INCOME' | 'EXPENSE' | 'TRANSFER' | 'AMBIGUOUS' | 'INVALID';

export interface MoneyManagerParsedRow {
  rowNumber: number; // 1-based spreadsheet row number
  rawDate: string;
  date: string; // YYYY-MM-DD (Asia/Kolkata local date, never UTC-shifted)
  sourceTime?: string;
  rawType: string;
  resolvedType: MoneyManagerResolvedType;
  reportingCategory: 'income' | 'expense' | 'transfer' | 'excluded';
  classificationFlag: MoneyManagerClassificationFlag;
  amount: number; // positive finite rupees with paise precision
  rawAmount: string;
  signedAmount: number;
  currency: string;
  accountName: string;
  toAccountName?: string;
  categoryName: string;
  subcategoryName: string;
  description?: string;
  notes?: string;
  sourceTransactionId?: string;
  sourceFingerprint: string;
  occurrenceIndex: number;
  validationErrors: string[];
  warnings: string[];
  isValid: boolean;
}

export interface MoneyManagerParseResult {
  fileName: string;
  sheetName: string;
  headerRowIndex: number;
  headers: string[];
  mapping: MoneyManagerColumnMapping;
  totalDataRows: number;
  validRows: MoneyManagerParsedRow[];
  invalidRows: MoneyManagerParsedRow[];
  ambiguousRows: MoneyManagerParsedRow[];
  incomeCount: number;
  expenseCount: number;
  transferCount: number;
  incomeTotal: number;
  expenseTotal: number;
  transferTotal: number;
  netCashflow: number;
  dateRange: { start: string; end: string } | null;
  uniqueAccounts: string[];
  uniqueCategories: Array<{
    type: 'INCOME' | 'EXPENSE';
    category: string;
    subcategory: string;
    count: number;
  }>;
  warnings: string[];
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function sanitizeText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
}

function normalizeHeader(raw: string): string {
  return sanitizeText(raw)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function decodeXmlEntities(str: string): string {
  if (!str || !str.includes('&')) return str;
  return str.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g, (match, entity) => {
    switch (entity) {
      case 'amp':
        return '&';
      case 'lt':
        return '<';
      case 'gt':
        return '>';
      case 'quot':
        return '"';
      case 'apos':
        return "'";
      default:
        if (entity.startsWith('#x')) {
          const code = parseInt(entity.slice(2), 16);
          return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
        }
        if (entity.startsWith('#')) {
          const code = parseInt(entity.slice(1), 10);
          return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
        }
        return match;
    }
  });
}

function parseXmlAttributes(attrStr: string): Map<string, string> {
  const attrs = new Map<string, string>();
  const re = /([a-zA-Z0-9:_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(attrStr)) !== null) {
    const k = m[1];
    if (!FORBIDDEN_KEYS.has(k)) {
      attrs.set(k, decodeXmlEntities(m[2] ?? m[3] ?? ''));
    }
  }
  return attrs;
}

function excelColLettersToIndex(letters: string): number {
  let index = 0;
  for (let i = 0; i < letters.length; i++) {
    const code = letters.toUpperCase().charCodeAt(i);
    if (code >= 65 && code <= 90) {
      index = index * 26 + (code - 64);
    }
  }
  return Math.max(0, index - 1);
}

function parseCellRefToCol(cellRef: string): number {
  const m = /^([A-Za-z]+)\d+$/.exec(cellRef.trim());
  return m ? excelColLettersToIndex(m[1]) : -1;
}

/**
 * Converts Excel serial date number to local YYYY-MM-DD (and optional HH:mm:ss).
 * Supports both 1900 date system (with Lotus 1-2-3 1900 leap-year bug) and 1904 Mac system.
 * Uses pure integer day arithmetic — immune to timezone/UTC shifting.
 */
export function excelSerialToDateTime(
  serial: number,
  use1904 = false
): { date: string; time?: string } | null {
  if (!Number.isFinite(serial) || serial < 0 || serial > 2958465) return null;

  const wholeDays = Math.floor(serial);
  const fraction = serial - wholeDays;

  // Base UTC calendar date for serial 0
  // 1900 system: 1899-12-30 accounts for the Lotus 1-2-3 leap-year bug on serial 60.
  // 1904 system: 1904-01-01
  const baseMs = use1904
    ? Date.UTC(1904, 0, 1)
    : Date.UTC(1899, 11, 30);

  const dayMs = baseMs + wholeDays * 86_400_000;
  const d = new Date(dayMs);
  if (Number.isNaN(d.getTime())) return null;

  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const date = `${year}-${month}-${day}`;

  let time: string | undefined;
  if (fraction > 1e-6) {
    const totalSeconds = Math.round(fraction * 86400);
    const hh = String(Math.floor(totalSeconds / 3600) % 24).padStart(2, '0');
    const mm = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
    const ss = String(totalSeconds % 60).padStart(2, '0');
    time = `${hh}:${mm}:${ss}`;
  }

  return { date, time };
}

/**
 * Normalizes a spreadsheet path inside an OOXML zip archive.
 */
function resolveZipPath(target: string): string {
  const cleaned = target.replace(/^\/+/, '').replace(/\\/g, '/');
  if (cleaned.startsWith('xl/')) return cleaned;
  return `xl/${cleaned.replace(/^\.\//, '')}`;
}

/**
 * Detects Excel built-in and custom number format IDs representing dates/datetimes.
 */
function parseDateStyleIndices(stylesXml: string): Set<number> {
  const builtInDateFmtIds = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 36, 45, 46, 47, 50, 51, 57, 58]);
  const customDateFmtIds = new Set<number>();

  const numFmtRe = /<numFmt\b([^>]*)\/?>/g;
  let m: RegExpExecArray | null;
  while ((m = numFmtRe.exec(stylesXml)) !== null) {
    const attrs = parseXmlAttributes(m[1]);
    const id = Number(attrs.get('numFmtId'));
    const code = (attrs.get('formatCode') || '').toLowerCase();
    // Strip quoted literals and bracketed colors/locales
    const stripped = code.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '');
    if (Number.isFinite(id) && /[dyhms]/.test(stripped) && !/^0+(\.0+)?$/.test(stripped)) {
      customDateFmtIds.add(id);
    }
  }

  const dateStyleIndices = new Set<number>();
  const cellXfsMatch = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(stylesXml);
  if (cellXfsMatch) {
    const xfRe = /<xf\b([^>]*)(?:\/>|>[\s\S]*?<\/xf>)/g;
    let idx = 0;
    let xm: RegExpExecArray | null;
    while ((xm = xfRe.exec(cellXfsMatch[1])) !== null) {
      const attrs = parseXmlAttributes(xm[1]);
      const fmtId = Number(attrs.get('numFmtId'));
      if (builtInDateFmtIds.has(fmtId) || customDateFmtIds.has(fmtId)) {
        dateStyleIndices.add(idx);
      }
      idx++;
    }
  }

  return dateStyleIndices;
}

/**
 * Parses `xl/sharedStrings.xml` including rich-text runs (`<si><r><t>`).
 */
function parseSharedStrings(xml: string): string[] {
  const strings: string[] = [];
  const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let m: RegExpExecArray | null;
  while ((m = siRe.exec(xml)) !== null) {
    const body = m[1];
    // Extract all <t> elements inside <si> (ignore phonetic <rPh>)
    const cleanedBody = body.replace(/<rPh\b[^>]*>[\s\S]*?<\/rPh>/g, '');
    const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    let text = '';
    let tm: RegExpExecArray | null;
    while ((tm = tRe.exec(cleanedBody)) !== null) {
      text += decodeXmlEntities(tm[1]);
    }
    strings.push(text);
  }
  return strings;
}

/**
 * Parses an OOXML worksheet XML into a 2D array of string cell values.
 * Strictly ignores `<f>` formulas and only extracts values (`<v>` / `<is><t>`).
 */
function parseWorksheetXml(
  xml: string,
  sharedStrings: string[],
  dateStyleIndices: Set<number>,
  use1904: boolean
): string[][] {
  const rows: string[][] = [];
  const rowRe = /<row\b([^>]*)>([\s\S]*?)<\/row>/g;
  let rm: RegExpExecArray | null;
  let maxCols = 0;

  while ((rm = rowRe.exec(xml)) !== null) {
    if (rows.length >= MM_MAX_ROWS + 50) break;
    const rowAttrs = parseXmlAttributes(rm[1]);
    const rowIdxAttr = Number(rowAttrs.get('r'));
    const targetRowIdx = Number.isFinite(rowIdxAttr) && rowIdxAttr > 0 ? rowIdxAttr - 1 : rows.length;
    const rowBody = rm[2];
    const rowValues: string[] = [];
    let fallbackCol = 0;

    const cellRe = /<c\b([^>]*)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cm: RegExpExecArray | null;
    while ((cm = cellRe.exec(rowBody)) !== null) {
      const attrs = parseXmlAttributes(cm[1]);
      const cellBody = cm[2] || '';
      const cellRef = attrs.get('r') || '';
      const colIdx = cellRef ? parseCellRefToCol(cellRef) : fallbackCol;
      const safeCol = colIdx >= 0 && colIdx < 200 ? colIdx : fallbackCol;
      fallbackCol = safeCol + 1;

      const cellType = attrs.get('t') || '';
      const styleIdx = attrs.has('s') ? Number(attrs.get('s')) : -1;
      let val = '';

      if (cellType === 'inlineStr') {
        const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
        let tm: RegExpExecArray | null;
        while ((tm = tRe.exec(cellBody)) !== null) {
          val += decodeXmlEntities(tm[1]);
        }
      } else {
        const vMatch = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(cellBody);
        const rawV = vMatch ? decodeXmlEntities(vMatch[1]) : '';
        if (cellType === 's') {
          const sIdx = Number(rawV);
          val = Number.isInteger(sIdx) && sIdx >= 0 && sIdx < sharedStrings.length ? sharedStrings[sIdx] : '';
        } else if (cellType === 'b') {
          val = rawV === '1' ? 'TRUE' : 'FALSE';
        } else if (cellType === 'str' || cellType === 'e') {
          val = rawV;
        } else if (rawV !== '' && dateStyleIndices.has(styleIdx)) {
          const num = Number(rawV);
          const dt = Number.isFinite(num) ? excelSerialToDateTime(num, use1904) : null;
          val = dt ? (dt.time ? `${dt.date} ${dt.time}` : dt.date) : rawV;
        } else {
          val = rawV;
        }
      }

      while (rowValues.length < safeCol) rowValues.push('');
      rowValues[safeCol] = sanitizeText(val);
      if (safeCol + 1 > maxCols) maxCols = safeCol + 1;
    }

    // Only keep non-empty rows while preserving relative positions after first non-empty row
    if (rowValues.some((v) => v.length > 0)) {
      if (rows.length === 0 || targetRowIdx <= rows.length + 5) {
        rows.push(rowValues);
      } else {
        rows.push(rowValues);
      }
    }
  }

  return rows.map((r) => {
    const padded = r.slice();
    while (padded.length < maxCols) padded.push('');
    return padded;
  });
}

/**
 * RFC-4180 CSV parser (handles quoted fields, escaped quotes, embedded newlines, CRLF/LF, BOM).
 */
export function parseCsvMatrix(csvText: string): string[][] {
  let clean = csvText;
  if (clean.charCodeAt(0) === 0xfeff) {
    clean = clean.slice(1);
  }
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];
    if (inQuotes) {
      if (ch === '"') {
        if (next === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(sanitizeText(field));
      field = '';
    } else if (ch === '\r') {
      if (next === '\n') i++;
      row.push(sanitizeText(field));
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
      if (rows.length >= MM_MAX_ROWS + 50) break;
    } else if (ch === '\n') {
      row.push(sanitizeText(field));
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
      if (rows.length >= MM_MAX_ROWS + 50) break;
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(sanitizeText(field));
    if (row.some((c) => c.length > 0)) rows.push(row);
  }
  return rows;
}

/**
 * Column alias candidates for Money Manager (Android/iOS Excel, CSV, SQLite export, generic bank/expense sheets).
 */
const HEADER_ALIASES: Record<MoneyManagerColumnKey, string[]> = {
  date: ['date', 'period', 'txdate', 'transactiondate', 'entrydate', 'wdate', 'zdate', 'datetime'],
  time: ['time', 'txtime', 'transactiontime', 'entrytime', 'ztime'],
  account: ['account', 'accounts', 'fromaccount', 'sourceaccount', 'wallet', 'asset', 'assetname', 'paymentmethod', 'paymentaccount', 'accountname'],
  toAccount: ['toaccount', 'destinationaccount', 'transferto', 'targetaccount', 'transferaccount'],
  category: ['category', 'categories', 'categoryname', 'maincategory', 'cat'],
  subcategory: ['subcategory', 'subcategories', 'subcategoryname', 'subcat', 'sub'],
  type: ['incomeexpense', 'type', 'transactiontype', 'txtype', 'dotype', 'entrytype', 'direction', 'kind'],
  amount: ['amount', 'inr', 'value', 'money', 'zamount', 'sum', 'total', 'rupees', 'price'],
  currency: ['currency', 'curr', 'ccy', 'zcurrency'],
  description: ['description', 'note', 'merchant', 'title', 'item', 'particulars', 'payee', 'memo', 'content', 'zcontent'],
  notes: ['notes', 'detail', 'details', 'remark', 'remarks', 'comment', 'comments', 'ztxdatest', 'extra'],
  transactionId: ['id', 'txid', 'transactionid', 'uid', 'zuid', 'ref', 'reference', 'recordid'],
};

/**
 * Scores a candidate header row and returns suggested column mapping + confidence score (0–100).
 */
export function detectHeaderAndMapping(rows: string[][]): {
  headerRowIndex: number;
  headers: string[];
  mapping: MoneyManagerColumnMapping;
  confidence: number;
} {
  const maxScan = Math.min(rows.length, 15);
  let bestRowIdx = 0;
  let bestScore = -1;
  let bestMapping: MoneyManagerColumnMapping = {};

  for (let r = 0; r < maxScan; r++) {
    const row = rows[r];
    if (!row || row.length < 2) continue;
    const normRow = row.map(normalizeHeader);
    const mapping: MoneyManagerColumnMapping = {};
    const usedCols = new Set<number>();

    const keys: MoneyManagerColumnKey[] = [
      'date',
      'amount',
      'type',
      'category',
      'subcategory',
      'account',
      'toAccount',
      'description',
      'notes',
      'time',
      'currency',
      'transactionId',
    ];

    for (const key of keys) {
      const aliases = HEADER_ALIASES[key];
      let matched = -1;
      // Pass 1: exact normalized match
      for (const alias of aliases) {
        const idx = normRow.findIndex((h, i) => h === alias && !usedCols.has(i));
        if (idx !== -1) {
          matched = idx;
          break;
        }
      }
      // Pass 2: safe contains match for unambiguous longer aliases
      if (matched === -1) {
        for (const alias of aliases) {
          if (alias.length < 4) continue;
          const idx = normRow.findIndex((h, i) => {
            if (usedCols.has(i) || !h) return false;
            if (key === 'category' && h.includes('sub')) return false;
            if (key === 'account' && (h.startsWith('to') || h.includes('dest'))) return false;
            return h.includes(alias);
          });
          if (idx !== -1) {
            matched = idx;
            break;
          }
        }
      }
      if (matched !== -1) {
        mapping[key] = matched;
        usedCols.add(matched);
      }
    }

    let score = 0;
    if (mapping.date !== undefined) score += 25;
    if (mapping.amount !== undefined) score += 25;
    if (mapping.type !== undefined) score += 20;
    if (mapping.category !== undefined) score += 15;
    if (mapping.account !== undefined) score += 10;
    if (mapping.subcategory !== undefined) score += 3;
    if (mapping.description !== undefined || mapping.notes !== undefined) score += 2;

    if (score > bestScore) {
      bestScore = score;
      bestRowIdx = r;
      bestMapping = mapping;
    }
  }

  return {
    headerRowIndex: bestRowIdx,
    headers: rows[bestRowIdx] || [],
    mapping: bestMapping,
    confidence: Math.max(0, Math.min(100, bestScore)),
  };
}

/**
 * Loads and inspects an Excel `.xlsx` or `.csv` file locally into structured sheets.
 */
export function parseMoneyManagerWorkbook(
  buffer: ArrayBuffer | Uint8Array,
  fileName: string,
  fileSize?: number
): MoneyManagerParsedWorkbook {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const actualSize = fileSize ?? bytes.byteLength;
  const warnings: string[] = [];

  if (actualSize > MM_MAX_FILE_SIZE_BYTES || bytes.byteLength > MM_MAX_FILE_SIZE_BYTES) {
    throw new Error(
      `File exceeds maximum allowed size (${Math.round(MM_MAX_FILE_SIZE_BYTES / (1024 * 1024))} MB).`
    );
  }

  const lower = fileName.toLowerCase();
  const isZipMagic = bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05);

  if (lower.endsWith('.csv') && !isZipMagic) {
    const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    const rows = parseCsvMatrix(text);
    const detected = detectHeaderAndMapping(rows);
    return {
      fileName,
      fileSize: actualSize,
      format: 'csv',
      sheets: [
        {
          name: fileName.replace(/\.csv$/i, '') || 'CSV',
          rows,
          rowCount: rows.length,
          columnCount: rows[detected.headerRowIndex]?.length || 0,
          detectedHeaderRowIndex: detected.headerRowIndex,
          headers: detected.headers,
          suggestedMapping: detected.mapping,
          confidence: detected.confidence,
        },
      ],
      recommendedSheetIndex: 0,
      warnings,
    };
  }

  if (!lower.endsWith('.xlsx') && !isZipMagic) {
    throw new Error('Unsupported file format. Please select a Money Manager Excel (.xlsx) or CSV (.csv) file.');
  }

  // Unzip safely with total uncompressed byte limit (ZIP bomb protection)
  let totalUncompressed = 0;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter(file) {
        totalUncompressed += file.originalSize || 0;
        if (totalUncompressed > MM_MAX_UNCOMPRESSED_BYTES) {
          throw new Error('Workbook exceeds safe uncompressed size limit.');
        }
        return (
          file.name.endsWith('.xml') ||
          file.name.endsWith('.rels')
        );
      },
    });
  } catch (err: any) {
    throw new Error(`Could not read Excel workbook: ${err?.message || 'Corrupted or unsupported .xlsx archive'}`);
  }

  const hasMacros = Object.keys(files).some((k) => /vbaProject|macro/i.test(k));
  if (hasMacros) {
    warnings.push('Workbook contains macro references; macros are strictly ignored.');
  }

  const workbookXmlBytes = files['xl/workbook.xml'];
  if (!workbookXmlBytes) {
    throw new Error('Invalid .xlsx file: missing xl/workbook.xml.');
  }
  const workbookXml = strFromU8(workbookXmlBytes);
  const use1904 = /<workbookPr\b[^>]*date1904\s*=\s*["'](1|true)["']/i.test(workbookXml);

  // Build relId -> target map from xl/_rels/workbook.xml.rels
  const relsBytes = files['xl/_rels/workbook.xml.rels'];
  const relMap = new Map<string, string>();
  if (relsBytes) {
    const relsXml = strFromU8(relsBytes);
    const relRe = /<Relationship\b([^>]*)\/?>/g;
    let m: RegExpExecArray | null;
    while ((m = relRe.exec(relsXml)) !== null) {
      const attrs = parseXmlAttributes(m[1]);
      const id = attrs.get('Id');
      const target = attrs.get('Target');
      if (id && target) relMap.set(id, resolveZipPath(target));
    }
  }

  // Parse shared strings & date styles
  const sharedStrings = files['xl/sharedStrings.xml']
    ? parseSharedStrings(strFromU8(files['xl/sharedStrings.xml']))
    : [];
  const dateStyleIndices = files['xl/styles.xml']
    ? parseDateStyleIndices(strFromU8(files['xl/styles.xml']))
    : new Set<number>();

  // Extract sheets from workbook.xml
  const sheetEntries: Array<{ name: string; path: string }> = [];
  const sheetRe = /<sheet\b([^>]*)\/?>/g;
  let sm: RegExpExecArray | null;
  let fallbackIdx = 1;
  while ((sm = sheetRe.exec(workbookXml)) !== null) {
    const attrs = parseXmlAttributes(sm[1]);
    const name = attrs.get('name') || `Sheet${fallbackIdx}`;
    const rId = attrs.get('r:id') || attrs.get('id') || '';
    const resolvedPath = relMap.get(rId) || `xl/worksheets/sheet${fallbackIdx}.xml`;
    sheetEntries.push({ name, path: resolvedPath });
    fallbackIdx++;
  }

  if (sheetEntries.length === 0) {
    throw new Error('No worksheets found inside the Excel workbook.');
  }

  const sheets: MoneyManagerWorkbookSheet[] = [];
  let recommendedIdx = 0;
  let bestConfidence = -1;

  for (const entry of sheetEntries) {
    const sheetBytes = files[entry.path];
    if (!sheetBytes) continue;
    const rows = parseWorksheetXml(strFromU8(sheetBytes), sharedStrings, dateStyleIndices, use1904);
    if (rows.length === 0) continue;

    const detected = detectHeaderAndMapping(rows);
    const sheet: MoneyManagerWorkbookSheet = {
      name: entry.name,
      rows,
      rowCount: rows.length,
      columnCount: rows[detected.headerRowIndex]?.length || 0,
      detectedHeaderRowIndex: detected.headerRowIndex,
      headers: detected.headers,
      suggestedMapping: detected.mapping,
      confidence: detected.confidence,
    };
    const idx = sheets.length;
    sheets.push(sheet);

    const scoreBoost = detected.confidence + (rows.length > 5 ? 5 : 0);
    if (scoreBoost > bestConfidence) {
      bestConfidence = scoreBoost;
      recommendedIdx = idx;
    }
  }

  if (sheets.length === 0) {
    throw new Error('Workbook worksheets contain no readable data rows.');
  }

  return {
    fileName,
    fileSize: actualSize,
    format: 'xlsx',
    sheets,
    recommendedSheetIndex: recommendedIdx,
    warnings,
  };
}

/**
 * Parses a date string from Excel/CSV strictly into local YYYY-MM-DD + optional HH:mm:ss
 * without UTC shifting.
 */
export function parseMoneyManagerDate(raw: string): { date: string; time?: string } | null {
  const s = sanitizeText(raw);
  if (!s) return null;

  // Handle Excel serial number string (e.g. "45657" or "45657.5")
  if (/^\d{4,6}(\.\d+)?$/.test(s)) {
    const serial = Number(s);
    if (serial >= 20000 && serial <= 80000) {
      return excelSerialToDateTime(serial, false);
    }
  }

  // Extract optional time part (HH:mm[:ss] [AM|PM])
  let time: string | undefined;
  let datePart = s;
  const timeMatch = /\b(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?\b/i.exec(s);
  if (timeMatch) {
    let hh = Number(timeMatch[1]);
    const mm = Number(timeMatch[2]);
    const ss = Number(timeMatch[3] || 0);
    const ampm = timeMatch[4]?.toUpperCase();
    if (ampm === 'PM' && hh < 12) hh += 12;
    if (ampm === 'AM' && hh === 12) hh = 0;
    if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59 && ss >= 0 && ss <= 59) {
      time = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
    }
    datePart = s.replace(timeMatch[0], '').trim();
  }

  // 1. ISO: YYYY-MM-DD or YYYY/MM/DD
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(datePart);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (isValidCalendarDate(y, mo, d)) {
      return { date: formatYmd(y, mo, d), time };
    }
  }

  // 2. DD/MM/YYYY or DD-MM-YYYY or MM/DD/YYYY (Money Manager in India uses DD/MM/YYYY)
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(datePart);
  if (m) {
    let a = Number(m[1]);
    let b = Number(m[2]);
    let y = Number(m[3]);
    if (y < 100) y += y >= 70 ? 1900 : 2000;
    // Prefer DD/MM/YYYY unless second number > 12 (explicit MM/DD/YYYY)
    let d = a;
    let mo = b;
    if (b > 12 && a <= 12) {
      mo = a;
      d = b;
    }
    if (isValidCalendarDate(y, mo, d)) {
      return { date: formatYmd(y, mo, d), time };
    }
  }

  // 3. DD MMM YYYY (e.g. 27 Dec 2026 or 27-Dec-2026)
  const MONTHS: Record<string, number> = {
    jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
    may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9,
    september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
  };
  m = /^(\d{1,2})[\s,-]+([A-Za-z]+)[\s,-]+(\d{2,4})$/.exec(datePart);
  if (m) {
    const d = Number(m[1]);
    const mo = MONTHS[m[2].toLowerCase()];
    let y = Number(m[3]);
    if (y < 100) y += 2000;
    if (mo && isValidCalendarDate(y, mo, d)) {
      return { date: formatYmd(y, mo, d), time };
    }
  }

  return null;
}

function isValidCalendarDate(y: number, m: number, d: number): boolean {
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const check = new Date(Date.UTC(y, m - 1, d));
  return check.getUTCFullYear() === y && check.getUTCMonth() === m - 1 && check.getUTCDate() === d;
}

function formatYmd(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Parses monetary amount preserving paise precision (e.g. "₹1,234.50" -> 1234.5).
 */
export function parseMoneyManagerAmount(raw: string): number | null {
  const s = sanitizeText(raw);
  if (!s) return null;
  const negativeParen = /^\(.*\)$/.test(s);
  const cleaned = s
    .replace(/[₹$€£,\s]|INR|Rs\.?/gi, '')
    .replace(/[()]/g, '');
  if (!cleaned || !/^[+-]?\d+(\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  return roundMoney(negativeParen ? -Math.abs(num) : num);
}

/**
 * Classifies a Money Manager row type strictly without guessing ambiguous transfers.
 */
export function classifyMoneyManagerType(
  rawType: string,
  categoryName: string,
  subcategoryName: string,
  description: string,
  toAccountName?: string
): {
  resolvedType: MoneyManagerResolvedType;
  reportingCategory: 'income' | 'expense' | 'transfer' | 'excluded';
  classificationFlag: MoneyManagerClassificationFlag;
  warning?: string;
} {
  const t = sanitizeText(rawType).toLowerCase();
  const contextText = `${categoryName} ${subcategoryName} ${description}`.toLowerCase();

  const detectSpecialFlag = (fallback: MoneyManagerClassificationFlag): MoneyManagerClassificationFlag => {
    if (/\brefund|reversal|reversed|returned\b/.test(contextText)) return 'refund_like';
    if (/\bcashback|reward\b/.test(contextText)) return 'cashback_like';
    if (/\bsip|mutual fund|equity|stock|etf|ppf|nps|zerodha|groww|invest\b/.test(contextText)) return 'investment_like';
    if (/\bcredit card bill|card payment|cc bill|cc payment\b/.test(contextText)) return 'card_payment_like';
    if (/\bloan|emi|borrowed|lent|repay\b/.test(contextText)) return 'loan_like';
    return fallback;
  };

  if (!t) {
    if (toAccountName) {
      return {
        resolvedType: 'TRANSFER',
        reportingCategory: 'transfer',
        classificationFlag: 'transfer_excluded',
      };
    }
    return {
      resolvedType: 'AMBIGUOUS',
      reportingCategory: 'excluded',
      classificationFlag: 'ambiguous',
      warning: 'Transaction type is empty — flagged for manual review.',
    };
  }

  // Transfers
  if (
    t.includes('transfer') ||
    t === '2' ||
    t === '3' ||
    t === 'do_type_2' ||
    t === 'do_type_3' ||
    t === 'trf'
  ) {
    return {
      resolvedType: 'TRANSFER',
      reportingCategory: 'transfer',
      classificationFlag: 'transfer_excluded',
    };
  }

  // Income (DO_TYPE 0 matches user's MM backup inspection provisionally)
  if (
    t === 'income' ||
    t === 'inc' ||
    t === 'credit' ||
    t === 'cr' ||
    t === 'in' ||
    t === '0' ||
    t === 'do_type_0' ||
    t === 'do_type 0' ||
    (t.includes('income') && !t.includes('expense'))
  ) {
    return {
      resolvedType: 'INCOME',
      reportingCategory: 'income',
      classificationFlag: detectSpecialFlag('confirmed'),
    };
  }

  // Expense (DO_TYPE 1 matches user's MM backup inspection provisionally)
  if (
    t === 'expense' ||
    t === 'exp' ||
    t === 'debit' ||
    t === 'dr' ||
    t === 'out' ||
    t === '1' ||
    t === 'do_type_1' ||
    t === 'do_type 1' ||
    (t.includes('expense') && !t.includes('income'))
  ) {
    return {
      resolvedType: 'EXPENSE',
      reportingCategory: 'expense',
      classificationFlag: detectSpecialFlag('confirmed'),
    };
  }

  return {
    resolvedType: 'AMBIGUOUS',
    reportingCategory: 'excluded',
    classificationFlag: 'ambiguous',
    warning: `Unrecognized transaction type "${rawType}" — flagged for review.`,
  };
}

/**
 * Computes a fast, deterministic non-cryptographic fingerprint string (FNV-1a 64-bit style hex)
 * for idempotent duplicate detection. Works identically in Node and browser without async SubtleCrypto.
 */
function hashStringHex(input: string): string {
  let h1 = 0xdeadbeef ^ 0;
  let h2 = 0x41c6ce57 ^ 0;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return ((h2 >>> 0).toString(16).padStart(8, '0')) + ((h1 >>> 0).toString(16).padStart(8, '0'));
}

export function buildSourceFingerprintBase(parts: {
  sourceTransactionId?: string;
  date: string;
  sourceTime?: string;
  type: string;
  amount: number;
  accountName: string;
  toAccountName?: string;
  categoryName: string;
  subcategoryName: string;
  description?: string;
  notes?: string;
}): string {
  if (parts.sourceTransactionId && parts.sourceTransactionId.trim()) {
    return `id:${parts.sourceTransactionId.trim()}`;
  }
  const canonical = [
    parts.date,
    parts.sourceTime || '',
    parts.type.toUpperCase(),
    parts.amount.toFixed(2),
    parts.accountName.trim().toLowerCase(),
    (parts.toAccountName || '').trim().toLowerCase(),
    parts.categoryName.trim().toLowerCase(),
    parts.subcategoryName.trim().toLowerCase(),
    (parts.description || '').trim().toLowerCase(),
    (parts.notes || '').trim().toLowerCase(),
  ].join('|');
  return `fp:${hashStringHex(canonical)}`;
}

/**
 * Parses a selected worksheet using the active (auto-detected or user-adjusted) column mapping.
 */
export function parseMoneyManagerSheet(
  workbook: MoneyManagerParsedWorkbook,
  sheetIndex: number,
  options?: {
    headerRowIndex?: number;
    mapping?: MoneyManagerColumnMapping;
    typeOverrides?: Record<number, MoneyManagerResolvedType>;
  }
): MoneyManagerParseResult {
  const sheet = workbook.sheets[sheetIndex];
  if (!sheet) {
    throw new Error('Selected worksheet not found.');
  }

  const headerRowIndex = options?.headerRowIndex ?? sheet.detectedHeaderRowIndex;
  const headers = sheet.rows[headerRowIndex] || [];
  const mapping = options?.mapping ?? sheet.suggestedMapping;
  const typeOverrides = options?.typeOverrides || {};
  const warnings: string[] = [...workbook.warnings];

  if (mapping.date === undefined || mapping.amount === undefined) {
    throw new Error('Column mapping requires at least Date and Amount columns.');
  }

  const dataRows = sheet.rows.slice(headerRowIndex + 1);
  if (dataRows.length > MM_MAX_ROWS) {
    warnings.push(`Worksheet exceeded ${MM_MAX_ROWS.toLocaleString('en-IN')} rows; only the first ${MM_MAX_ROWS.toLocaleString('en-IN')} rows were analyzed.`);
  }

  const validRows: MoneyManagerParsedRow[] = [];
  const invalidRows: MoneyManagerParsedRow[] = [];
  const ambiguousRows: MoneyManagerParsedRow[] = [];

  const occurrenceCounter = new Map<string, number>();
  const accountSet = new Set<string>();
  const categoryCounter = new Map<string, { type: 'INCOME' | 'EXPENSE'; category: string; subcategory: string; count: number }>();

  let incomeCount = 0;
  let expenseCount = 0;
  let transferCount = 0;
  let incomeTotal = 0;
  let expenseTotal = 0;
  let transferTotal = 0;
  let minDate = '';
  let maxDate = '';

  const getCell = (row: string[], key: MoneyManagerColumnKey): string => {
    const col = mapping[key];
    if (col === undefined || col < 0 || col >= row.length) return '';
    return sanitizeText(row[col]);
  };

  const limit = Math.min(dataRows.length, MM_MAX_ROWS);
  for (let i = 0; i < limit; i++) {
    const rawRow = dataRows[i];
    if (!rawRow || rawRow.every((c) => !sanitizeText(c))) continue;

    const rowNumber = headerRowIndex + 2 + i; // 1-based Excel row number
    const validationErrors: string[] = [];
    const rowWarnings: string[] = [];

    const rawDate = getCell(rawRow, 'date');
    const rawTime = getCell(rawRow, 'time');
    const rawAmount = getCell(rawRow, 'amount');
    const rawType = getCell(rawRow, 'type');
    const rawCurrency = getCell(rawRow, 'currency') || 'INR';
    const rawAccount = getCell(rawRow, 'account') || 'Unspecified Account';
    const rawToAccount = getCell(rawRow, 'toAccount');
    const rawCategory = getCell(rawRow, 'category') || 'Uncategorized';
    const rawSubcategory = getCell(rawRow, 'subcategory') || 'General';
    const rawDescription = getCell(rawRow, 'description');
    const rawNotes = getCell(rawRow, 'notes');
    const rawTxId = getCell(rawRow, 'transactionId');

    const parsedDate = parseMoneyManagerDate(rawDate);
    if (!parsedDate) {
      validationErrors.push(`Invalid or missing date "${rawDate}"`);
    }

    const parsedTime = rawTime ? parseMoneyManagerDate(`2000-01-01 ${rawTime}`)?.time || rawTime : parsedDate?.time;
    const parsedAmount = parseMoneyManagerAmount(rawAmount);
    if (parsedAmount === null || parsedAmount === 0) {
      validationErrors.push(`Invalid or zero amount "${rawAmount}"`);
    }

    const amount = parsedAmount !== null ? Math.abs(parsedAmount) : 0;
    const classification = classifyMoneyManagerType(
      rawType,
      rawCategory,
      rawSubcategory,
      `${rawDescription} ${rawNotes}`,
      rawToAccount || undefined
    );

    let resolvedType = classification.resolvedType;
    let reportingCategory = classification.reportingCategory;
    let classificationFlag = classification.classificationFlag;

    const overrideType = typeOverrides[rowNumber];
    if (overrideType && overrideType !== 'INVALID') {
      resolvedType = overrideType;
      reportingCategory =
        overrideType === 'INCOME'
          ? 'income'
          : overrideType === 'EXPENSE'
          ? 'expense'
          : overrideType === 'TRANSFER'
          ? 'transfer'
          : 'excluded';
      if (overrideType !== 'AMBIGUOUS') {
        classificationFlag = overrideType === 'TRANSFER' ? 'transfer_excluded' : 'confirmed';
      }
    }

    if (classification.warning && !overrideType) {
      rowWarnings.push(classification.warning);
    }

    const date = parsedDate?.date || '';
    const baseFingerprint = buildSourceFingerprintBase({
      sourceTransactionId: rawTxId || undefined,
      date,
      sourceTime: parsedTime,
      type: resolvedType,
      amount,
      accountName: rawAccount,
      toAccountName: rawToAccount || undefined,
      categoryName: rawCategory,
      subcategoryName: rawSubcategory,
      description: rawDescription || undefined,
      notes: rawNotes || undefined,
    });

    const occ = (occurrenceCounter.get(baseFingerprint) || 0) + 1;
    occurrenceCounter.set(baseFingerprint, occ);
    const sourceFingerprint = rawTxId ? baseFingerprint : `${baseFingerprint}#${occ}`;

    const isValid = validationErrors.length === 0 && resolvedType !== 'INVALID';
    const parsedRow: MoneyManagerParsedRow = {
      rowNumber,
      rawDate,
      date,
      sourceTime: parsedTime,
      rawType,
      resolvedType: isValid ? resolvedType : 'INVALID',
      reportingCategory: isValid ? reportingCategory : 'excluded',
      classificationFlag,
      amount,
      rawAmount,
      signedAmount: resolvedType === 'INCOME' ? amount : resolvedType === 'EXPENSE' ? -amount : 0,
      currency: rawCurrency.toUpperCase() || 'INR',
      accountName: rawAccount,
      toAccountName: rawToAccount || undefined,
      categoryName: rawCategory,
      subcategoryName: rawSubcategory,
      description: rawDescription || undefined,
      notes: rawNotes || undefined,
      sourceTransactionId: rawTxId || undefined,
      sourceFingerprint,
      occurrenceIndex: occ,
      validationErrors,
      warnings: rowWarnings,
      isValid,
    };

    if (!isValid) {
      invalidRows.push(parsedRow);
      continue;
    }

    if (resolvedType === 'AMBIGUOUS') {
      ambiguousRows.push(parsedRow);
      continue;
    }

    validRows.push(parsedRow);
    accountSet.add(rawAccount);
    if (rawToAccount) accountSet.add(rawToAccount);

    if (!minDate || date < minDate) minDate = date;
    if (!maxDate || date > maxDate) maxDate = date;

    if (resolvedType === 'INCOME') {
      incomeCount++;
      incomeTotal = roundMoney(incomeTotal + amount);
      const ck = `INCOME::${rawCategory.toLowerCase()}::${rawSubcategory.toLowerCase()}`;
      const existing = categoryCounter.get(ck);
      if (existing) existing.count++;
      else categoryCounter.set(ck, { type: 'INCOME', category: rawCategory, subcategory: rawSubcategory, count: 1 });
    } else if (resolvedType === 'EXPENSE') {
      expenseCount++;
      expenseTotal = roundMoney(expenseTotal + amount);
      const ck = `EXPENSE::${rawCategory.toLowerCase()}::${rawSubcategory.toLowerCase()}`;
      const existing = categoryCounter.get(ck);
      if (existing) existing.count++;
      else categoryCounter.set(ck, { type: 'EXPENSE', category: rawCategory, subcategory: rawSubcategory, count: 1 });
    } else if (resolvedType === 'TRANSFER') {
      transferCount++;
      transferTotal = roundMoney(transferTotal + amount);
    }
  }

  // Detect Money Manager Excel Transfer-Out / Transfer-In double rows warning
  const hasTransferOut = validRows.some((r) => /transfer.?out/i.test(r.rawType));
  const hasTransferIn = validRows.some((r) => /transfer.?in/i.test(r.rawType));
  if (hasTransferOut && hasTransferIn) {
    warnings.push(
      'Both Transfer-Out and Transfer-In rows detected. Transfers are excluded from income/expense totals and marked tracking-only.'
    );
  }

  return {
    fileName: workbook.fileName,
    sheetName: sheet.name,
    headerRowIndex,
    headers,
    mapping,
    totalDataRows: validRows.length + invalidRows.length + ambiguousRows.length,
    validRows,
    invalidRows,
    ambiguousRows,
    incomeCount,
    expenseCount,
    transferCount,
    incomeTotal,
    expenseTotal,
    transferTotal,
    netCashflow: roundMoney(incomeTotal - expenseTotal),
    dateRange: minDate && maxDate ? { start: minDate, end: maxDate } : null,
    uniqueAccounts: Array.from(accountSet).sort((a, b) => a.localeCompare(b)),
    uniqueCategories: Array.from(categoryCounter.values()).sort((a, b) =>
      a.type === b.type ? a.category.localeCompare(b.category) || a.subcategory.localeCompare(b.subcategory) : a.type.localeCompare(b.type)
    ),
    warnings,
  };
}

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colIndexToLetters(idx: number): string {
  let n = idx + 1;
  let s = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/**
 * Utility used by automated tests (synthetic fixtures only) to build a real, standards-compliant
 * OOXML `.xlsx` file buffer in-memory via `fflate`.
 */
export function buildSyntheticXlsxBuffer(
  sheets: Array<{ name: string; rows: Array<Array<string | number>> }>
): Uint8Array {
  const files: Record<string, Uint8Array> = {};

  const contentTypesOverrides = sheets
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('');

  files['[Content_Types].xml'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
      contentTypesOverrides +
      `</Types>`
  );

  files['_rels/.rels'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
      `</Relationships>`
  );

  const sheetDefs = sheets
    .map(
      (s, i) =>
        `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
    )
    .join('');

  files['xl/workbook.xml'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ` +
      `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      `<sheets>${sheetDefs}</sheets></workbook>`
  );

  const relDefs = sheets
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    )
    .join('');

  files['xl/_rels/workbook.xml.rels'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relDefs}</Relationships>`
  );

  sheets.forEach((sheet, sheetIdx) => {
    const rowXml = sheet.rows
      .map((row, rIdx) => {
        const cells = row
          .map((cell, cIdx) => {
            const ref = `${colIndexToLetters(cIdx)}${rIdx + 1}`;
            if (typeof cell === 'number' && Number.isFinite(cell)) {
              return `<c r="${ref}"><v>${cell}</v></c>`;
            }
            return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(String(cell ?? ''))}</t></is></c>`;
          })
          .join('');
        return `<row r="${rIdx + 1}">${cells}</row>`;
      })
      .join('');

    files[`xl/worksheets/sheet${sheetIdx + 1}.xml`] = strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
        `<sheetData>${rowXml}</sheetData></worksheet>`
    );
  });

  return zipSync(files, { level: 1 });
}
