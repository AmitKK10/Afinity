import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildCategoryUsageMap,
  findDuplicateCategoryName,
  findDuplicateSubcategoryName,
  describeUsageImpact,
} from '../src/utils/categoryLibrary';
import {
  computePdfFinancialTotals,
  getDateRangeBounds,
  formatPdfCurrency,
  generateFinancialPdfBlob,
} from '../src/utils/pdfExporter';
import { escapeCsvField, generateRepositoryCsvs } from '../src/utils/csvExporter';
import {
  calculateTotalAssets,
  calculateTotalLiabilities,
  calculateNetWorth,
} from '../src/services/calculations';
import {
  createHardenedBackup,
  validateBackupPayload,
  executeAtomicRestore,
  ALL_PERSISTENT_STORE_KEYS,
} from '../src/services/backupRestoreService';
import { db } from '../src/services/db';
import type {
  ExportedBackupData,
  TransactionCategory,
  CashflowTransaction,
  CategoryBudget,
  RecurringCommitment,
} from '../src/types';

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
}

function makeSampleBackup(): ExportedBackupData {
  const now = '2026-12-15T10:00:00.000Z';
  const stores = {
    banks: [
      {
        id: 'bank-1',
        name: 'HDFC Bank',
        status: 'active',
        createdAt: now,
        updatedAt: now,
      } as any,
    ],
    bankAccounts: [
      {
        id: 'ba-1',
        bankId: 'bank-1',
        bankName: 'HDFC Bank',
        name: 'Primary Savings',
        accountNumberLast4: '4321',
        balance: 250000,
        status: 'active',
        accountType: 'savings',
        includeInNetWorth: true,
        createdAt: now,
        updatedAt: now,
      } as any,
    ],
    fixedDeposits: [
      {
        id: 'fd-1',
        bankName: 'HDFC Bank',
        name: 'Tax Saver FD',
        principalAmount: 100000,
        currentValue: 108500,
        interestRate: 7.2,
        maturityDate: '2028-03-31',
        status: 'active',
        includeInNetWorth: true,
        createdAt: now,
        updatedAt: now,
      } as any,
    ],
    cashHoldings: [
      {
        id: 'cash-1',
        name: 'Home Safe',
        balance: 25000,
        status: 'active',
        includeInNetWorth: true,
        createdAt: now,
        updatedAt: now,
      } as any,
    ],
    wallets: [
      {
        id: 'wallet-1',
        name: 'UPI Lite',
        provider: 'BHIM',
        balance: 2000,
        status: 'active',
        includeInNetWorth: true,
        createdAt: now,
        updatedAt: now,
      } as any,
    ],
    walletTransactions: [],
    creditCards: [
      {
        id: 'cc-1',
        cardName: 'Regalia Gold',
        bankName: 'HDFC Bank',
        last4Digits: '9876',
        creditLimit: 300000,
        outstanding: 18500,
        currentOutstanding: 18500,
        status: 'active',
        createdAt: now,
        updatedAt: now,
      } as any,
    ],
    creditLimitGroups: [],
    creditCardPayments: [],
    investmentHoldings: [
      {
        id: 'inv-1',
        name: 'Nifty 50 Index Fund',
        symbol: 'NIFTY50',
        type: 'mutual_fund',
        platform: 'Zerodha',
        quantity: 100,
        averageBuyPrice: 200,
        currentPrice: 250,
        investedAmount: 20000,
        currentValue: 25000,
        status: 'active',
        includeInNetWorth: true,
        createdAt: now,
        updatedAt: now,
      } as any,
    ],
    ipoApplications: [],
    khatabookEntries: [
      {
        id: 'kb-1',
        personName: 'Arjun',
        type: 'receivable',
        amount: 5000,
        isSettled: false,
        status: 'active',
        createdAt: now,
        updatedAt: now,
      } as any,
    ],
    sips: [],
    transfers: [],
    snapshots: [
      {
        id: 'snap-1',
        timestamp: now,
        date: '2026-12-15',
        dateString: '15 Dec 2026',
        totalAssets: 415500,
        totalLiabilities: 18500,
        netWorth: 397000,
        liquidAssets: 277000,
        breakdown: {
          assets: {
            cash: 25000,
            banks: 250000,
            fixedDeposits: 108500,
            wallets: 2000,
            investments: 25000,
            receivables: 5000,
          },
          liabilities: {
            creditCards: 18500,
            overdrafts: 0,
            payables: 0,
          },
        },
      } as any,
    ],
    balanceHistory: [],
    auditEvents: [],
    settings: {
      id: 'default',
      currency: 'INR',
      numberingSystem: 'indian',
      theme: 'titanium_dark',
      pinHash: 'SHOULD_NEVER_APPEAR_IN_PDF_OR_CSV',
      passcodeSalt: 'SECRET_SALT_VALUE',
      biometricCredentialId: 'WEBAUTHN_SECRET_ID',
    } as any,
    transactionCategories: [],
    cashflowTransactions: [
      {
        id: 'cf-1',
        type: 'EXPENSE',
        amount: 4200,
        date: '2026-12-10',
        categoryId: 'cat-food',
        categoryName: 'Dining & Groceries',
        subcategoryName: 'Fine Dining',
        description: '=cmd|"/C calc"!A0',
        source: 'MANUAL',
        balanceImpactMode: 'TRACKING_ONLY',
        status: 'COMPLETED',
        createdAt: now,
        updatedAt: now,
      } as any,
    ],
  };

  return {
    version: 2,
    dataVersion: 2,
    exportedAt: now,
    appVersion: '1.0.0',
    databaseVersion: 11,
    backupVersion: '2.1',
    data: stores,
    ...stores,
  };
}

test('Category Library: computes real usage counts and duplicate checks without mutation', () => {
  const categories: TransactionCategory[] = [
    {
      id: 'cat-1',
      name: 'Dining',
      type: 'EXPENSE',
      icon: 'Utensils',
      color: '#f59e0b',
      isSystem: false,
      isArchived: false,
      sortOrder: 0,
      subcategories: [
        { id: 'sub-1', name: 'Coffee', isArchived: false, sortOrder: 0 },
        { id: 'sub-2', name: 'Restaurants', isArchived: false, sortOrder: 1 },
      ],
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    } as any,
    {
      id: 'cat-arch',
      name: 'Legacy Travel',
      type: 'EXPENSE',
      icon: 'Plane',
      color: '#3b82f6',
      isSystem: false,
      status: 'archived',
      archivedAt: '2026-06-01T00:00:00.000Z',
      sortOrder: 1,
      subcategories: [],
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    } as any,
  ];
  const snapshotBefore = JSON.stringify(categories);

  const txs = [
    { id: 't1', categoryId: 'cat-1', subcategoryId: 'sub-1' },
    { id: 't2', categoryId: 'cat-1', subcategoryId: 'sub-1' },
  ] as CashflowTransaction[];
  const budgets = [
    { id: 'b1', categoryId: 'cat-1', status: 'ACTIVE', subcategories: [{ subcategoryId: 'sub-2' }] },
  ] as CategoryBudget[];
  const commitments = [
    { id: 'c1', categoryId: 'cat-1', subcategoryId: 'sub-2', status: 'ACTIVE' },
  ] as RecurringCommitment[];

  const usage = buildCategoryUsageMap(categories, txs, budgets, commitments);

  assert.equal(usage.byCategory['cat-1'].transactionCount, 2);
  assert.equal(usage.byCategory['cat-1'].budgetCount, 1);
  assert.equal(usage.byCategory['cat-1'].commitmentCount, 1);
  assert.equal(usage.byCategory['cat-1'].totalReferences, 4);
  assert.equal(usage.bySubcategory['sub-1'].transactionCount, 2);
  assert.equal(usage.bySubcategory['sub-2'].budgetCount, 1);
  assert.equal(usage.bySubcategory['sub-2'].commitmentCount, 1);

  assert.deepEqual(describeUsageImpact(usage.byCategory['cat-1']), [
    '2 historical transactions',
    '1 budget rule',
    '1 recurring commitment',
  ]);

  assert.equal(findDuplicateCategoryName(categories, 'EXPENSE', '  dining ')?.id, 'cat-1');
  assert.equal(findDuplicateCategoryName(categories, 'EXPENSE', 'legacy travel')?.status, 'archived');
  assert.equal(findDuplicateCategoryName(categories, 'INCOME', 'Dining'), undefined);
  assert.equal(findDuplicateCategoryName(categories, 'EXPENSE', 'Dining', 'cat-1'), undefined);
  assert.equal(findDuplicateSubcategoryName(categories[0], 'COFFEE'), true);
  assert.equal(findDuplicateSubcategoryName(categories[0], 'COFFEE', 'sub-1'), false);

  // Zero mutation guarantee
  assert.equal(JSON.stringify(categories), snapshotBefore);
});

test('Report Studio PDF: totals match authoritative calculations, FY presets & masking work, INR fallback active', async () => {
  const backup = makeSampleBackup();
  const pdfTotals = computePdfFinancialTotals(backup);

  const calcInput = {
    bankAccounts: backup.data.bankAccounts,
    fixedDeposits: backup.data.fixedDeposits,
    cashHoldings: backup.data.cashHoldings,
    wallets: backup.data.wallets,
    investments: backup.data.investmentHoldings,
    creditCards: backup.data.creditCards,
    ipoApplications: backup.data.ipoApplications,
    khatabookEntries: backup.data.khatabookEntries,
  };
  const authAssets = calculateTotalAssets(calcInput);
  const authLiabilities = calculateTotalLiabilities(calcInput);
  const authNetWorth = calculateNetWorth(authAssets, authLiabilities);

  assert.equal(pdfTotals.totalAssets, authAssets);
  assert.equal(pdfTotals.totalLiabilities, authLiabilities);
  assert.equal(pdfTotals.netWorth, authNetWorth);

  // Helvetica-safe rupee fallback
  assert.ok(!formatPdfCurrency(125000, '₹').includes('₹'));
  assert.ok(formatPdfCurrency(125000, '₹').startsWith('INR '));
  assert.ok(formatPdfCurrency(125000, 'INR', false, true).startsWith('INR '));
  assert.ok(!formatPdfCurrency(125000, 'INR', false, true).includes('1,25,000'));

  // Local calendar Indian FY bounds
  const prevMonth = getDateRangeBounds('previous_month');
  assert.equal(prevMonth.startDate.getDate(), 1);
  assert.ok(prevMonth.endDate.getTime() > prevMonth.startDate.getTime());

  const prevFy = getDateRangeBounds('previous_fy');
  assert.equal(prevFy.startDate.getMonth(), 3); // April
  assert.equal(prevFy.startDate.getDate(), 1);
  assert.equal(prevFy.endDate.getMonth(), 2); // March
  assert.equal(prevFy.endDate.getDate(), 31);
  assert.equal(prevFy.endDate.getFullYear(), prevFy.startDate.getFullYear() + 1);

  // Generate PDF across all 3 report styles + masked mode
  for (const reportStyle of ['private_banking_editorial', 'minimal_statement', 'compact_audit'] as const) {
    const res = await generateFinancialPdfBlob({
      data: backup,
      category: 'all',
      reportStyle,
      dateRangePreset: 'current_fy',
      maskValues: reportStyle === 'compact_audit',
      redactAccountIdentifiers: true,
      includeSummaryCards: true,
      includePnL: true,
      includeCashflowSummary: true,
      includeTransactionLedger: true,
      includeSnapshots: true,
      currencyPrefix: '₹',
    });
    assert.ok(res.blob.size > 1500, `Expected non-empty PDF blob for ${reportStyle}`);
    assert.ok(res.filename.endsWith('.pdf'));

    // Ensure secrets never appear in raw PDF bytes
    const rawText = await res.blob.text();
    assert.ok(!rawText.includes('SHOULD_NEVER_APPEAR_IN_PDF_OR_CSV'));
    assert.ok(!rawText.includes('SECRET_SALT_VALUE'));
    assert.ok(!rawText.includes('WEBAUTHN_SECRET_ID'));
  }
});

test('CSV Exporter: neutralizes spreadsheet formula injection while preserving negative numbers', () => {
  assert.equal(escapeCsvField('=SUM(A1:A10)'), `"'=SUM(A1:A10)"`);
  assert.equal(escapeCsvField('+1+2'), `"'+1+2"`);
  assert.equal(escapeCsvField('-2+3'), `"'-2+3"`);
  assert.equal(escapeCsvField('@IMPORTXML()'), `"'@IMPORTXML()"`);
  assert.equal(escapeCsvField(-1234.56), '-1234.56');
  assert.equal(escapeCsvField(9876.5), '9876.5');

  const backup = makeSampleBackup();
  const { masterCsv } = generateRepositoryCsvs(backup);
  assert.ok(!masterCsv.includes('SHOULD_NEVER_APPEAR_IN_PDF_OR_CSV'));
  assert.ok(!masterCsv.includes('SECRET_SALT_VALUE'));
  assert.ok(!masterCsv.includes('WEBAUTHN_SECRET_ID'));
});

test('Vault Recovery: SHA-256 backup excludes credentials and rolls back atomically on failure', async () => {
  await db.open();
  await Promise.all(ALL_PERSISTENT_STORE_KEYS.map((k) => db.table(k).clear()));

  const now = '2026-12-15T10:00:00.000Z';
  await db.settings.put({
    id: 'default',
    currency: 'INR',
    numberingSystem: 'indian',
    theme: 'titanium_dark',
    pinHash: 'DEVICE_PIN_HASH',
    passcodeSalt: 'DEVICE_SALT',
    biometricCredentialId: 'DEVICE_WEBAUTHN_ID',
  } as any);
  await db.bankAccounts.put({
    id: 'orig-ba',
    name: 'Original Account',
    balance: 50000,
    status: 'active',
    accountType: 'savings',
    includeInNetWorth: true,
    createdAt: now,
    updatedAt: now,
  } as any);

  const { backup, checksumAlgorithm } = await createHardenedBackup({ recordAudit: false });
  assert.equal(checksumAlgorithm, 'sha256');
  assert.equal((backup.data.settings as any)?.pinHash, undefined);
  assert.equal((backup.data.settings as any)?.passcodeSalt, undefined);
  assert.equal((backup.data.settings as any)?.biometricCredentialId, undefined);

  const validation = await validateBackupPayload(backup, {
    fileSizeBytes: 1024,
  });
  assert.equal(validation.isValid, true);
  assert.equal(validation.checksumValid, true);

  // Inject failure during restore and confirm original record survives untouched
  const origBulkPut = db.bankAccounts.bulkPut.bind(db.bankAccounts);
  (db.bankAccounts as any).bulkPut = async () => {
    throw new Error('Simulated mid-restore IndexedDB failure');
  };

  let restoreFailed = false;
  try {
    await executeAtomicRestore(backup, { fileSizeBytes: 1024 });
  } catch {
    restoreFailed = true;
  } finally {
    (db.bankAccounts as any).bulkPut = origBulkPut;
  }

  assert.equal(restoreFailed, true);
  const surviving = await db.bankAccounts.get('orig-ba');
  assert.equal(surviving?.balance, 50000);
});

test('UI 17 Static Audit: zero legacy slate/cyan/animate-pulse/animate-bounce, honest unencrypted wording, lazy routes intact', () => {
  const ui17Files = [
    'src/pages/Categories/CategoriesPage.tsx',
    'src/components/categories/CategoryLibraryWorkspace.tsx',
    'src/components/categories/CategoryFormModal.tsx',
    'src/components/categories/SubcategoryFormModal.tsx',
    'src/components/categories/CategoryIconPicker.tsx',
    'src/components/categories/CategoryManagementModal.tsx',
    'src/components/analysis/SnapshotBrowser.tsx',
    'src/components/analysis/HistoricalMilestonesCard.tsx',
    'src/components/settings/PdfExportModal.tsx',
    'src/components/settings/CsvExportModal.tsx',
    'src/components/settings/DataBackupModal.tsx',
    'src/components/settings/ImportDataModal.tsx',
    'src/components/settings/DataManagementCenter.tsx',
    'src/components/widgets/SmallWidgetView.tsx',
    'src/components/widgets/MediumWidgetView.tsx',
    'src/components/widgets/LargeWidgetView.tsx',
    'src/components/widgets/AndroidWidgetSimulator.tsx',
    'src/components/widgets/AndroidWidgetModal.tsx',
    'src/pages/Widgets/WidgetsPage.tsx',
  ];

  for (const file of ui17Files) {
    const src = readRepoFile(file);
    assert.ok(!/\b(bg|text|border|from|via|to|ring|shadow)-(slate|cyan)-\d+/.test(src), `${file} contains legacy slate/cyan class`);
    assert.ok(!/\banimate-(pulse|bounce)\b/.test(src), `${file} contains legacy animate-pulse/animate-bounce`);
  }

  // Truthful unencrypted backup wording in navigationConfig
  const navConfig = readRepoFile('src/utils/navigationConfig.ts');
  assert.ok(!navConfig.includes('Export encrypted local snapshots'));
  assert.ok(navConfig.includes('Unencrypted JSON snapshots'));

  // Bundle regression fix intact: lazy routes & no static backupRestoreService in App/main
  const appSrc = readRepoFile('src/App.tsx');
  const mainSrc = readRepoFile('src/main.tsx');
  assert.ok(appSrc.includes("lazyWithRetry(() => import('./pages/Categories/CategoriesPage')"));
  assert.ok(appSrc.includes("lazyWithRetry(() => import('./pages/Settings/SettingsPage')"));
  assert.ok(!appSrc.includes("from './services/backupRestoreService'"));
  assert.ok(!mainSrc.includes("from './services/backupRestoreService'"));

  const homeSrc = readRepoFile('src/pages/Home/HomePage.tsx');
  assert.ok(homeSrc.includes("import('../../components/dashboard/DashboardCustomizationModal')"));
  assert.ok(homeSrc.includes("import('../../components/widgets/AndroidWidgetModal')"));
});
