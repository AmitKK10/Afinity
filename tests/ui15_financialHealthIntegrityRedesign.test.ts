/**
 * AFINITY PREMIUM V3 — UI 15 Regression Test Suite
 * Financial Vitality Center, Vault Integrity Center & Reconciliation Studio
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { generateFinancialHealthReport } from '../src/services/financialHealthService';
import { runDataIntegrityReconciliation } from '../src/services/dataIntegrityService';
import { auditFinancialDataIntegrity } from '../src/services/reconciliationService';
import {
  calculateTotalAssets,
  calculateTotalLiabilities,
  calculateTotalIPOBlockedFunds,
  calculateNetWorth,
  generatePortfolioSummary,
} from '../src/services/calculations';
import {
  DATA_INTEGRITY_CHECK_INVENTORY,
  classifyIntegrityCheck,
  countDistinctAffectedRecords,
  calculateEmergencyReserveAnalysis,
  buildHealthMethodologyRows,
  buildRedactedDiagnosticPayload,
  buildRedactedDiagnosticCsv,
} from '../src/utils/integrityMetadata';
import { setGlobalDisplayPreferences, PRIVACY_MASK } from '../src/utils/formatters';
import {
  DEMO_BANK_ACCOUNTS,
  DEMO_FIXED_DEPOSITS,
  DEMO_CASH_HOLDINGS,
  DEMO_WALLETS,
  DEMO_CREDIT_CARDS,
  DEMO_CREDIT_LIMIT_GROUPS,
  DEMO_INVESTMENTS,
  DEMO_IPO_APPLICATIONS,
  DEMO_KHATABOOK_ENTRIES,
  DEMO_SIPS,
  DEMO_TRANSFERS,
  DEMO_HISTORICAL_SNAPSHOTS,
  DEMO_CASHFLOW_TRANSACTIONS,
} from '../src/data/demoData';
import type {
  BankAccount,
  CashflowTransaction,
  CashHoldingAccount,
  CreditCard,
  CreditLimitGroup,
  DigitalWallet,
  InvestmentHolding,
  IPOApplication,
  KhatabookEntry,
} from '../src/types';

function readText(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
}

function makeTx(partial: Partial<CashflowTransaction> & { id: string; type: CashflowTransaction['type']; amount: number; date: string }): CashflowTransaction {
  return {
    categoryId: 'cat_exp_misc',
    subcategoryId: '',
    paymentSourceType: 'BANK',
    paymentSourceId: partial.paymentSourceId || '',
    notes: '',
    tags: [],
    createdAt: `${partial.date}T00:00:00.000Z`,
    updatedAt: `${partial.date}T00:00:00.000Z`,
    ...partial,
  } as CashflowTransaction;
}

describe('UI 15 — Empty Vault, Missing History & Qualitative Health Methodology', () => {
  it('handles an empty vault gracefully without NaN, Infinity, or invented scores', () => {
    const report = generateFinancialHealthReport({
      cashflowTransactions: [],
      transactionCategories: [],
      bankAccounts: [],
      cashHoldings: [],
      wallets: [],
      creditCards: [],
      creditLimitGroups: [],
      investments: [],
      ipoApplications: [],
      khatabookEntries: [],
      sips: [],
      recurringCommitments: [],
      categoryBudgets: [],
      financialGoals: [],
      netWorth: 0,
      totalAssets: 0,
      totalLiabilities: 0,
      liquidAssets: 0,
    });

    assert.equal(report.liquidity.totalLiquid, 0);
    assert.equal(report.liquidity.coverage30Days, null);
    assert.equal(report.creditHealth.utilizationPct, 0);
    assert.ok(Number.isFinite(report.liquidity.netBuffer30Days));

    const emergency = calculateEmergencyReserveAnalysis({
      totalLiquid: 0,
      ipoApplications: [],
      cashflowTransactions: [],
    });
    assert.equal(emergency.status, 'INSUFFICIENT_HISTORY');
    assert.equal(emergency.monthsOfCoverage, null);
    assert.equal(emergency.essentialMonthlyBaseline, null);

    const rows = buildHealthMethodologyRows({
      report,
      emergency,
      hasSharedLimitGroups: false,
      totalAssets: 0,
      totalLiabilities: 0,
    });
    assert.equal(rows.length, 8);
    assert.equal(rows.find((r) => r.id === 'emergency_reserve')?.dataState, 'INSUFFICIENT_HISTORY');
    assert.equal(rows.find((r) => r.id === 'credit_utilization')?.dataState, 'NOT_APPLICABLE');
    assert.equal(rows.find((r) => r.id === 'debt_obligations')?.resultLabel, 'N/A (zero assets)');
  });

  it('deduplicates shared credit limit pools and excludes non-Net-Worth wallets', () => {
    const groups: CreditLimitGroup[] = [
      { id: 'grp_shared', name: 'HDFC Shared Pool', issuer: 'HDFC', totalLimit: 200000, status: 'active', createdAt: '2026-01-01', updatedAt: '2026-01-01' },
    ];
    const cards: CreditCard[] = [
      {
        id: 'cc1',
        cardName: 'Regalia',
        creditLimit: 200000,
        outstanding: 30000,
        creditLimitGroupId: 'grp_shared',
        status: 'active',
      } as unknown as CreditCard,
      {
        id: 'cc2',
        cardName: 'Millennia',
        creditLimit: 200000,
        outstanding: 20000,
        creditLimitGroupId: 'grp_shared',
        status: 'active',
      } as unknown as CreditCard,
    ];
    const wallets: DigitalWallet[] = [
      { id: 'w_inc', walletName: 'Included', balance: 2000, status: 'active', includeInNetWorth: true } as unknown as DigitalWallet,
      { id: 'w_exc', walletName: 'Excluded', balance: 99000, status: 'active', includeInNetWorth: false } as unknown as DigitalWallet,
    ];

    const report = generateFinancialHealthReport({
      cashflowTransactions: [],
      transactionCategories: [],
      bankAccounts: [],
      cashHoldings: [],
      wallets,
      creditCards: cards,
      creditLimitGroups: groups,
      investments: [],
      ipoApplications: [],
      khatabookEntries: [],
      sips: [],
      recurringCommitments: [],
      categoryBudgets: [],
      financialGoals: [],
      netWorth: 0,
      totalAssets: 2000,
      totalLiabilities: 50000,
      liquidAssets: 2000,
    });

    assert.equal(report.liquidity.walletBalance, 2000, 'excluded wallet must not enter liquid balance');
    assert.equal(report.creditHealth.totalLimit, 200000, 'shared pool must not double-count to ₹4,00,000');
    assert.equal(report.creditHealth.totalOutstanding, 50000);
    assert.equal(report.creditHealth.utilizationPct, 25);
  });

  it('excludes ASBA blocked capital, receivables, and credit limits from Emergency Reserve', () => {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const ipos: IPOApplication[] = [
      { id: 'ipo1', companyName: 'Test IPO', ipoStatus: 'applied', blockedAmount: 20000 } as unknown as IPOApplication,
    ];
    const txs: CashflowTransaction[] = [
      makeTx({ id: 't1', type: 'EXPENSE', amount: 25000, date: `${ym}-05`, categoryName: 'Rent & Housing' }),
      makeTx({ id: 't2', type: 'EXPENSE', amount: 5000, date: `${ym}-10`, categoryName: 'Groceries' }),
    ];

    const emergency = calculateEmergencyReserveAnalysis({
      totalLiquid: 120000,
      ipoApplications: ipos,
      cashflowTransactions: txs,
      targetMonths: 6,
      referenceDate: now,
    });

    assert.equal(emergency.eligibleReserve, 120000);
    assert.equal(emergency.excludedAsbaFunds, 20000);
    assert.equal(emergency.essentialMonthlyBaseline, 30000);
    assert.equal(emergency.monthsOfCoverage, 4);
    assert.equal(emergency.status, 'BUILDING');
    assert.equal(emergency.shortfall, 60000);
  });
});

describe('UI 15 — DEMO_* Parity Fixes (bank-balance-parity & ASBA Net Worth)', () => {
  it('reconciles 9/9 checks on DEMO_* with zero false mismatches', () => {
    const calcInput = {
      bankAccounts: DEMO_BANK_ACCOUNTS,
      fixedDeposits: DEMO_FIXED_DEPOSITS,
      cashHoldings: DEMO_CASH_HOLDINGS,
      wallets: DEMO_WALLETS,
      creditCards: DEMO_CREDIT_CARDS,
      creditLimitGroups: DEMO_CREDIT_LIMIT_GROUPS,
      investments: DEMO_INVESTMENTS,
      ipoApplications: DEMO_IPO_APPLICATIONS,
      khatabookEntries: DEMO_KHATABOOK_ENTRIES,
      sips: DEMO_SIPS,
    };
    const totalAssets = calculateTotalAssets(calcInput);
    const totalLiabilities = calculateTotalLiabilities(calcInput);
    const netWorth = calculateNetWorth(totalAssets, totalLiabilities);
    const portfolioSummary = generatePortfolioSummary(calcInput);

    const recon = auditFinancialDataIntegrity({
      ...calcInput,
      netWorth,
      totalAssets,
      totalLiabilities,
      portfolioSummary,
    });

    assert.equal(recon.totalChecks, 9);
    assert.equal(recon.discrepancyCount, 0, 'bank-balance-parity & asset-distribution-parity must have 0 discrepancies');
    assert.equal(recon.reconciledCount, 9);

    const bankCheck = recon.checks.find((c) => c.id === 'bank-balance-parity');
    assert.equal(bankCheck?.status, 'reconciled');
    const assetCheck = recon.checks.find((c) => c.id === 'asset-distribution-parity');
    assert.equal(assetCheck?.status, 'reconciled');
  });

  it('produces zero errors/criticals on DEMO_* integrity audit (only honest notices/warnings)', () => {
    const calcInput = {
      bankAccounts: DEMO_BANK_ACCOUNTS,
      fixedDeposits: DEMO_FIXED_DEPOSITS,
      cashHoldings: DEMO_CASH_HOLDINGS,
      wallets: DEMO_WALLETS,
      creditCards: DEMO_CREDIT_CARDS,
      creditLimitGroups: DEMO_CREDIT_LIMIT_GROUPS,
      investments: DEMO_INVESTMENTS,
      ipoApplications: DEMO_IPO_APPLICATIONS,
      khatabookEntries: DEMO_KHATABOOK_ENTRIES,
      sips: DEMO_SIPS,
    };
    const totalAssets = calculateTotalAssets(calcInput);
    const totalLiabilities = calculateTotalLiabilities(calcInput);
    const netWorth = calculateNetWorth(totalAssets, totalLiabilities);

    const integrity = runDataIntegrityReconciliation({
      ...calcInput,
      transfers: DEMO_TRANSFERS,
      snapshots: DEMO_HISTORICAL_SNAPSHOTS,
      cashflowTransactions: DEMO_CASHFLOW_TRANSACTIONS,
      transactionCategories: [],
      recurringCommitments: [],
      skippedOccurrences: {},
      categoryBudgets: [],
      financialGoals: [],
      auditEvents: [],
      netWorth,
      totalAssets,
      totalLiabilities,
      liquidAssets: 0,
    });

    assert.equal(integrity.errorCount, 0, 'zero false ERROR checks on DEMO_*');
    assert.equal(integrity.criticalCount, 0, 'zero false CRITICAL checks on DEMO_*');
    assert.equal(DATA_INTEGRITY_CHECK_INVENTORY.length, 19);

    // Verify legacy INCOME notice is classified as LEGACY_METADATA, not financial loss
    const legacyChk = integrity.checks.find((c) => c.id.includes('legacy_dest'));
    assert.ok(legacyChk, 'legacy INCOME notice should be preserved transparently');
    assert.equal(legacyChk.status, 'WARNING');
    const cls = classifyIntegrityCheck(legacyChk);
    assert.equal(cls.kind, 'LEGACY_METADATA');
    assert.equal(cls.isFinancialLoss, false);
  });
});

describe('UI 15 — Check Coverage, ASBA Full Lifecycle & Tracking-Only Isolation', () => {
  it('flags missing account refs, Smart Split mismatches, Khatabook over-settlement, and cash denomination diffs while exempting TRACKING_ONLY', () => {
    const banks: BankAccount[] = [
      { id: 'b1', bankName: 'HDFC', balance: 50000, status: 'active' } as unknown as BankAccount,
    ];
    const cash: CashHoldingAccount[] = [
      {
        id: 'c_bad',
        name: 'Wallet Cash',
        balance: 1000,
        status: 'active',
        denominations: [{ value: 500, count: 1 }], // sums to 500, diff = 500
      } as unknown as CashHoldingAccount,
    ];
    const txs: CashflowTransaction[] = [
      makeTx({
        id: 'tx_bad_ref',
        type: 'EXPENSE',
        amount: 500,
        date: '2026-12-01',
        paymentSourceId: 'missing_bank_xyz',
        balanceImpactMode: 'LINKED_ACCOUNTING',
      }),
      makeTx({
        id: 'tx_tracking',
        type: 'EXPENSE',
        amount: 300,
        date: '2026-12-01',
        paymentSourceId: 'mm_external_acc',
        balanceImpactMode: 'TRACKING_ONLY',
      }),
      makeTx({
        id: 'tx_bad_split',
        type: 'EXPENSE',
        amount: 400,
        date: '2026-12-01',
        paymentSourceId: 'b1',
        isSplit: true,
        splitDetails: {
          isSplit: true,
          totalAmount: 1000,
          myShare: 400,
          participants: [{ id: 'p1', name: 'Alice', share: 300, settled: false } as unknown as never],
        } as unknown as CashflowTransaction['splitDetails'],
      }),
    ];
    const khata: KhatabookEntry[] = [
      {
        id: 'kb_over',
        personName: 'Bob',
        type: 'RECEIVABLE',
        originalAmount: 1000,
        paidAmount: 1200,
        remainingAmount: 0,
        status: 'settled',
      } as unknown as KhatabookEntry,
    ];

    const calcInput = {
      bankAccounts: banks,
      fixedDeposits: [],
      cashHoldings: cash,
      wallets: [],
      creditCards: [],
      creditLimitGroups: [],
      investments: [],
      ipoApplications: [],
      khatabookEntries: khata,
      sips: [],
    };
    const totalAssets = calculateTotalAssets(calcInput);
    const report = runDataIntegrityReconciliation({
      ...calcInput,
      transfers: [],
      snapshots: [],
      cashflowTransactions: txs,
      transactionCategories: [],
      recurringCommitments: [],
      skippedOccurrences: {},
      categoryBudgets: [],
      financialGoals: [],
      auditEvents: [],
      netWorth: totalAssets,
      totalAssets,
      totalLiabilities: 0,
      liquidAssets: 51000,
    });

    assert.ok(report.checks.some((c) => c.id.includes('tx_bad_ref') && c.status === 'ERROR'));
    assert.ok(!report.checks.some((c) => c.id.includes('tx_tracking') && c.status === 'ERROR'));
    assert.ok(report.checks.some((c) => c.id.includes('chk4_denom_mismatch_c_bad') && c.status === 'WARNING'));
    assert.ok(report.checks.some((c) => c.id.includes('tx_bad_split') && c.status !== 'PASS'));
    assert.ok(report.checks.some((c) => c.id.includes('kb_over') && c.status !== 'PASS'));
    assert.ok(countDistinctAffectedRecords(report.checks) >= 4);
  });

  it('preserves Net Worth invariance across the full ASBA IPO lifecycle', () => {
    const startBank = 100000;
    const blockAmt = 20000;
    const partialAllot = 12000;
    const releasedAmt = blockAmt - partialAllot; // 8000

    const emptyBase = {
      fixedDeposits: [],
      cashHoldings: [],
      wallets: [],
      creditCards: [],
      creditLimitGroups: [],
      khatabookEntries: [],
      sips: [],
    };

    // Stage 1: Baseline ₹1,00,000 bank
    const bankS1: BankAccount[] = [{ id: 'b1', bankName: 'HDFC', balance: startBank, status: 'active' } as unknown as BankAccount];
    assert.equal(calculateTotalAssets({ ...emptyBase, bankAccounts: bankS1, investments: [], ipoApplications: [] }), 100000);

    // Stage 2: ₹20,000 ASBA lien blocked (available bank ₹80k + blocked ₹20k = ₹1,00,000)
    const bankS2: BankAccount[] = [{ id: 'b1', bankName: 'HDFC', balance: startBank - blockAmt, status: 'active' } as unknown as BankAccount];
    const ipoS2: IPOApplication[] = [{ id: 'ipo_life', companyName: 'Apex Tech IPO', ipoStatus: 'applied', blockedAmount: blockAmt } as unknown as IPOApplication];
    assert.equal(calculateTotalIPOBlockedFunds(ipoS2), 20000);
    const nw2 = calculateTotalAssets({ ...emptyBase, bankAccounts: bankS2, investments: [], ipoApplications: ipoS2 });
    assert.equal(nw2, 100000, 'ASBA block must preserve Net Worth invariance');

    // Stage 3: Partial allotment ₹12,000 + ₹8,000 released back to bank, converted to holding
    const bankS3: BankAccount[] = [{ id: 'b1', bankName: 'HDFC', balance: startBank - blockAmt + releasedAmt, status: 'active' } as unknown as BankAccount];
    const invS3: InvestmentHolding[] = [{ id: 'inv_apex', name: 'Apex Tech', currentValue: partialAllot, investedAmount: partialAllot, status: 'active' } as unknown as InvestmentHolding];
    const ipoS3: IPOApplication[] = [{ id: 'ipo_life', companyName: 'Apex Tech IPO', ipoStatus: 'allotted', blockedAmount: 0, convertedHoldingId: 'inv_apex' } as unknown as IPOApplication];
    assert.equal(calculateTotalIPOBlockedFunds(ipoS3), 0, 'converted IPO must release ASBA lien');
    const nw3 = calculateTotalAssets({ ...emptyBase, bankAccounts: bankS3, investments: invS3, ipoApplications: ipoS3 });
    assert.equal(nw3, 100000, 'partial allotment + release + conversion must preserve ₹1,00,000 Net Worth');

    // Stage 4: Non-allotment / cancellation full refund
    const ipoCancelled: IPOApplication[] = [{ id: 'ipo_life', companyName: 'Apex Tech IPO', ipoStatus: 'not_allotted', blockedAmount: 0 } as unknown as IPOApplication];
    assert.equal(calculateTotalIPOBlockedFunds(ipoCancelled), 0);
    assert.equal(calculateTotalAssets({ ...emptyBase, bankAccounts: bankS1, investments: [], ipoApplications: ipoCancelled }), 100000);

    // Stage 5: Check 15 confirms equilibrium with real bankS2 + ipoS2
    const integrity = runDataIntegrityReconciliation({
      ...emptyBase,
      bankAccounts: bankS2,
      investments: [],
      ipoApplications: ipoS2,
      transfers: [],
      snapshots: [],
      cashflowTransactions: [],
      transactionCategories: [],
      recurringCommitments: [],
      skippedOccurrences: {},
      categoryBudgets: [],
      financialGoals: [],
      auditEvents: [],
      netWorth: nw2,
      totalAssets: nw2,
      totalLiabilities: 0,
      liquidAssets: startBank - blockAmt,
    });
    const chk15 = integrity.checks.find((c) => c.id.startsWith('chk15_'));
    assert.equal(chk15?.status, 'PASS');
  });
});

describe('UI 15 — Redacted Diagnostic Export, Formula Injection & Privacy Mode', () => {
  it('redacts amounts/IDs by default, sanitizes CSV formula injection, and locks redaction under Privacy Mode', () => {
    const banks: BankAccount[] = [
      { id: 'b123456', bankName: 'HDFC 987654', balance: 50000, status: 'active' } as unknown as BankAccount,
    ];
    const sampleIntegrity = runDataIntegrityReconciliation({
      bankAccounts: banks,
      fixedDeposits: [],
      cashHoldings: [],
      wallets: [],
      creditCards: [],
      creditLimitGroups: [],
      investments: [],
      ipoApplications: [],
      khatabookEntries: [],
      sips: [],
      transfers: [],
      snapshots: [],
      cashflowTransactions: [
        makeTx({
          id: 'tx_formula_9999',
          type: 'EXPENSE',
          amount: 12345,
          date: '2026-12-01',
          paymentSourceId: '=cmd|"/C calc"!A0',
          balanceImpactMode: 'LINKED_ACCOUNTING',
        }),
      ],
      transactionCategories: [],
      recurringCommitments: [],
      skippedOccurrences: {},
      categoryBudgets: [],
      financialGoals: [],
      auditEvents: [],
      netWorth: 50000,
      totalAssets: 50000,
      totalLiabilities: 0,
      liquidAssets: 50000,
    });
    const sampleRecon = auditFinancialDataIntegrity({
      bankAccounts: banks,
      fixedDeposits: [],
      cashHoldings: [],
      wallets: [],
      investments: [],
      ipoApplications: [],
      creditCards: [],
      creditLimitGroups: [],
      khatabookEntries: [],
      sips: [{ id: 's1', name: 'Nifty 50', status: 'active', amount: 15000 } as never],
      netWorth: 50000,
      totalAssets: 50000,
      totalLiabilities: 0,
    });

    // Default redacted export must hide rupee amounts
    setGlobalDisplayPreferences({ privacyMode: false });
    const redacted = buildRedactedDiagnosticPayload(sampleIntegrity, sampleRecon);
    assert.equal(redacted.redacted, true);
    const jsonStr = JSON.stringify(redacted);
    assert.ok(!jsonStr.includes('12345'), 'exact rupee value must be redacted by default');
    assert.ok(jsonStr.includes('[REDACTED]'));

    // CSV formula neutralization
    const csv = buildRedactedDiagnosticCsv(sampleIntegrity, sampleRecon);
    assert.ok(!/\n=/.test(csv) && !/,=/.test(csv), 'CSV cells must never start unescaped with =');

    // Privacy Mode masks SIP parity message and blocks includeExactAmounts override
    setGlobalDisplayPreferences({ privacyMode: true });
    try {
      const maskedRecon = auditFinancialDataIntegrity({
        bankAccounts: [],
        fixedDeposits: [],
        cashHoldings: [],
        wallets: [],
        investments: [],
        ipoApplications: [],
        creditCards: [],
        creditLimitGroups: [],
        khatabookEntries: [],
        sips: [{ id: 's1', name: 'Nifty 50', status: 'active', sipStatus: 'active', amount: 15000 } as never],
        netWorth: 0,
        totalAssets: 0,
        totalLiabilities: 0,
      });
      const sipCheck = maskedRecon.checks.find((c) => c.id === 'sip-commitments-parity');
      // Task 21 contract: audit services stay exact/uncompacted; UI & diagnostic exports enforce Privacy Mode masking
      assert.ok(sipCheck?.message.includes('₹15,000'), 'audit engine retains exact internal parity value');

      const forced = buildRedactedDiagnosticPayload(sampleIntegrity, maskedRecon, { includeExactAmounts: true });
      assert.equal(forced.redacted, true, 'Privacy Mode must lock diagnostic export redacted');
      assert.ok(!JSON.stringify(forced).includes('15,000'), 'redacted diagnostic export must mask exact SIP amount');
      assert.ok(!JSON.stringify(forced).includes('12345'), 'redacted diagnostic export must mask exact tx amount');
    } finally {
      setGlobalDisplayPreferences({ privacyMode: false });
    }
  });
});

describe('UI 15 — Source Hygiene, Route Preservation & Read-Only Safety', () => {
  const ui15Files = [
    'src/pages/Health/FinancialHealthPage.tsx',
    'src/pages/Integrity/DataIntegrityPage.tsx',
    'src/components/health/FinancialHealthHero.tsx',
    'src/components/health/EmergencyReservePanel.tsx',
    'src/components/health/FinancialPrioritiesPanel.tsx',
    'src/components/health/HealthMethodologyPanel.tsx',
    'src/components/health/SmartInsightsFeed.tsx',
    'src/components/health/CashflowTrendCard.tsx',
    'src/components/health/ExpenseChangesCard.tsx',
    'src/components/health/LiquidityPressureCard.tsx',
    'src/components/health/BudgetDisciplineCard.tsx',
    'src/components/health/GoalRunwayCard.tsx',
    'src/components/health/CreditSafetyHealthCard.tsx',
    'src/components/health/CounterpartyExposureCard.tsx',
    'src/components/integrity/IntegrityHero.tsx',
    'src/components/integrity/IntegrityCategoryBreakdown.tsx',
    'src/components/integrity/IntegrityCheckTable.tsx',
    'src/components/integrity/CheckInventoryPanel.tsx',
    'src/components/integrity/ReconciliationStudioPanel.tsx',
    'src/components/integrity/DiscrepancyDetailModal.tsx',
    'src/components/integrity/DiagnosticExportModal.tsx',
  ];

  it('contains zero native dialogs, animate-pulse, border-l-4, or hardcoded slate/cyan classes', () => {
    for (const rel of ui15Files) {
      const code = readText(rel);
      assert.ok(!/\bwindow\.(alert|confirm|prompt)\s*\(/.test(code), `${rel} must not use native dialogs`);
      assert.ok(!code.includes('animate-pulse'), `${rel} must not use animate-pulse`);
      assert.ok(!code.includes('border-l-4'), `${rel} must not use border-l-4`);
      assert.ok(!/\b(bg|text|border)-slate-\d+/.test(code), `${rel} must not hardcode slate-* classes`);
      assert.ok(!/\b(bg|text|border)-cyan-\d+/.test(code), `${rel} must not hardcode cyan-* classes`);
    }
  });

  it('preserves all UI 15 routes and passes ipoApplications from HomePage and DataIntegrityPage', () => {
    const app = readText('src/App.tsx');
    for (const route of ['/health', '/financial-health', '/insights', '/integrity', '/data-integrity', '/reconciliation']) {
      assert.ok(app.includes(`path="${route}"`), `Route ${route} must remain registered`);
    }
    const home = readText('src/pages/Home/HomePage.tsx');
    assert.ok(home.includes('ipoApplications'), 'HomePage must pass ipoApplications into reconciliation');
    const integrityPage = readText('src/pages/Integrity/DataIntegrityPage.tsx');
    assert.ok(integrityPage.includes('ipoApplications'), 'DataIntegrityPage must pass ipoApplications into audits');
  });
});
