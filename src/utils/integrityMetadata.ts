/**
 * UI 15 — Financial Vitality Methodology, Vault Integrity Check Inventory,
 * Discrepancy Classification & Redacted Diagnostic Export Helpers
 *
 * Strictly read-only: derives transparent documentation, classifications,
 * and formula-safe/redacted exports from existing authoritative services
 * without introducing a second accounting engine or persistent database.
 */

import type {
  CashflowTransaction,
  FinancialHealthFullReport,
  IntegrityCategory,
  IntegrityCheckResult,
  IntegrityReportSummary,
  IPOApplication,
} from '../types';
import type { ReconciliationCheck, ReconciliationReport } from '../services/reconciliationService';
import { formatRupee, getGlobalDisplayPreferences, PRIVACY_MASK } from './formatters';
import { sanitizeCsvCell } from './financialIntelligence';

// ---------------------------------------------------------------------------
// 1. Authoritative 19-Check Data Integrity Inventory (dataIntegrityService.ts)
// ---------------------------------------------------------------------------

export interface IntegrityCheckSpec {
  code: string;
  idPrefix: string;
  name: string;
  category: IntegrityCategory;
  severity: 'CRITICAL' | 'ATTENTION' | 'NOTICE' | 'INFO';
  sourceRecords: string;
  validationRule: string;
  expectedResult: string;
  failureCondition: string;
  remediation: string;
}

export const DATA_INTEGRITY_CHECK_INVENTORY: ReadonlyArray<IntegrityCheckSpec> = [
  {
    code: 'CHK-01',
    idPrefix: 'chk1_',
    name: 'Cashflow Source & Destination References',
    category: 'CASHFLOW_INTEGRITY',
    severity: 'ATTENTION',
    sourceRecords: 'cashflowTransactions, bankAccounts, cashHoldings, wallets, creditCards',
    validationRule: 'Every Linked Accounting transaction must point to an existing account; Tracking Only entries are exempted.',
    expectedResult: '100% valid account references across linked transactions.',
    failureCondition: 'Missing or deleted source/destination account ID; legacy INCOME field flagged as notice.',
    remediation: 'Inspect affected transaction and relink to an active account or confirm Tracking Only provenance.',
  },
  {
    code: 'CHK-02',
    idPrefix: 'chk2_',
    name: 'Orphaned Cross-Module Linkages',
    category: 'CASHFLOW_INTEGRITY',
    severity: 'NOTICE',
    sourceRecords: 'cashflowTransactions, investments, financialGoals, recurringCommitments, khatabookEntries',
    validationRule: 'Referenced investmentId, goalId, recurringCommitmentId, and split khatabookEntryId must resolve.',
    expectedResult: '0 orphaned cross-module references.',
    failureCondition: 'Linked parent record was deleted or archived without removing the foreign reference.',
    remediation: 'Open the related module to inspect history before manually removing or updating links.',
  },
  {
    code: 'CHK-03',
    idPrefix: 'chk3_',
    name: 'Duplicate Reference Keys',
    category: 'CASHFLOW_INTEGRITY',
    severity: 'ATTENTION',
    sourceRecords: 'cashflowTransactions',
    validationRule: 'investmentTransactionId and linkedTransferId must map uniquely.',
    expectedResult: '0 duplicate cross-reference bindings.',
    failureCondition: 'Two transactions reuse the same external investment or transfer linkage ID.',
    remediation: 'Review both entries in Cashflow to verify whether one is a duplicate recording.',
  },
  {
    code: 'CHK-04',
    idPrefix: 'chk4_',
    name: 'Account Balance Numerical Sanity & Denomination Sum',
    category: 'ACCOUNT_INTEGRITY',
    severity: 'CRITICAL',
    sourceRecords: 'bankAccounts, wallets, cashHoldings, creditCards',
    validationRule: 'All balances, limits, and outstanding amounts must be finite; cash vault balance must match denomination sum.',
    expectedResult: 'All records finite; physical cash notes/coins sum equals recorded vault balance.',
    failureCondition: 'NaN/Infinity balance (Critical) or cash denomination sum divergence > ₹0.01 (Warning).',
    remediation: 'Recount physical denominations in Cash Vault or inspect non-finite account fields.',
  },
  {
    code: 'CHK-05',
    idPrefix: 'chk5_',
    name: 'Smart Split Mathematical Integrity',
    category: 'DUES_SETTLEMENT_INTEGRITY',
    severity: 'ATTENTION',
    sourceRecords: 'cashflowTransactions (isSplit)',
    validationRule: 'Personal Share + Sum(Participant Shares) = Total Bill; unique participants; positive shares.',
    expectedResult: 'Exact allocation match within ₹0.05 tolerance.',
    failureCondition: 'Allocations fail to equal total bill, duplicate participant names, or share ≤ ₹0.',
    remediation: 'Open the split entry in Cashflow to reconcile individual participant shares.',
  },
  {
    code: 'CHK-06',
    idPrefix: 'chk6_',
    name: 'Khatabook Dues & Settlement Arithmetic',
    category: 'DUES_SETTLEMENT_INTEGRITY',
    severity: 'ATTENTION',
    sourceRecords: 'khatabookEntries',
    validationRule: 'Remaining = max(0, Original − Paid) and Paid ≤ Original.',
    expectedResult: 'Exact arithmetic parity and zero over-settlement.',
    failureCondition: 'Remaining balance mismatch > ₹0.05 or cumulative settlements exceed principal.',
    remediation: 'Review the person ledger settlement history in Accounts → Khatabook.',
  },
  {
    code: 'CHK-07',
    idPrefix: 'chk7_',
    name: 'Cashback Routing & Non-Negativity',
    category: 'CASHFLOW_INTEGRITY',
    severity: 'ATTENTION',
    sourceRecords: 'cashflowTransactions (cashbackDetails)',
    validationRule: 'Cashback amount ≥ ₹0 and destination account exists when linked.',
    expectedResult: 'Non-negative cashback routed to valid accounts.',
    failureCondition: 'Negative cashback value or missing destination account.',
    remediation: 'Edit cashback record routing or verify account existence.',
  },
  {
    code: 'CHK-08',
    idPrefix: 'chk8_',
    name: 'Expense Refund Limits',
    category: 'CASHFLOW_INTEGRITY',
    severity: 'ATTENTION',
    sourceRecords: 'cashflowTransactions (refundDetails)',
    validationRule: 'Cumulative refunds ≤ original transaction total amount.',
    expectedResult: 'Total refunded never exceeds parent expense.',
    failureCondition: 'Duplicate or over-allocated refund pushes cumulative total above original bill.',
    remediation: 'Inspect linked refund entries and remove confirmed duplicates.',
  },
  {
    code: 'CHK-09',
    idPrefix: 'chk9_',
    name: 'Internal Transfer Validity',
    category: 'CASHFLOW_INTEGRITY',
    severity: 'ATTENTION',
    sourceRecords: 'cashflowTransactions (TRANSFER)',
    validationRule: 'Source ≠ Destination and amount > ₹0.',
    expectedResult: 'Distinct accounts and positive transfer value.',
    failureCondition: 'Self-transfer or non-positive transfer amount.',
    remediation: 'Open transfer entry in Cashflow to correct accounts or amount.',
  },
  {
    code: 'CHK-10',
    idPrefix: 'chk10_',
    name: 'Credit Card Payment Classification',
    category: 'CREDIT_INTEGRITY',
    severity: 'NOTICE',
    sourceRecords: 'cashflowTransactions (CARD_PAYMENT)',
    validationRule: 'Payments > ₹0 and not classified under operating expense categories (cat_exp_*).',
    expectedResult: 'Neutral liability settlement with zero duplicate spending.',
    failureCondition: 'Non-positive payment or expense category assigned to a repayment.',
    remediation: 'Reclassify repayment out of operating expense categories.',
  },
  {
    code: 'CHK-11',
    idPrefix: 'chk11_',
    name: 'Investment Contribution & SIP Linkage',
    category: 'INVESTMENT_INTEGRITY',
    severity: 'ATTENTION',
    sourceRecords: 'cashflowTransactions (INVESTMENT), sips',
    validationRule: 'Amount > ₹0 and referenced sipId resolves in SIP registry.',
    expectedResult: 'Valid investment contributions and registered SIP links.',
    failureCondition: 'Non-positive contribution or orphaned SIP identifier.',
    remediation: 'Verify linked SIP mandate under Investments → SIPs.',
  },
  {
    code: 'CHK-12',
    idPrefix: 'chk12_',
    name: 'Goal Contribution Bounds',
    category: 'GOAL_INTEGRITY',
    severity: 'ATTENTION',
    sourceRecords: 'cashflowTransactions (goalContributionDetails)',
    validationRule: '0 < contributionAmount ≤ parent transaction amount.',
    expectedResult: 'Allocations remain bounded inside source transaction.',
    failureCondition: 'Non-positive allocation or allocation exceeds parent transaction value.',
    remediation: 'Adjust the goal contribution split on the linked transaction.',
  },
  {
    code: 'CHK-13',
    idPrefix: 'chk13_',
    name: 'Budget Reconciliation vs Cashflow',
    category: 'BUDGET_INTEGRITY',
    severity: 'ATTENTION',
    sourceRecords: 'categoryBudgets, cashflowTransactions',
    validationRule: 'Single-pass O(N) integer-paise expense sum equals Budget Service gross actual.',
    expectedResult: 'Exact parity within ₹0.05 tolerance.',
    failureCondition: 'Budget gross actual diverges from authoritative monthly Cashflow expenses.',
    remediation: 'Inspect budget period boundaries and overlapping subcategory rules.',
  },
  {
    code: 'CHK-14',
    idPrefix: 'chk14_',
    name: 'Financial Goal Progress Arithmetic',
    category: 'GOAL_INTEGRITY',
    severity: 'ATTENTION',
    sourceRecords: 'financialGoals, cashflowTransactions',
    validationRule: 'Total Progress = Baseline + Sum(Contributions) verified in integer paise.',
    expectedResult: 'Exact parity across all active goals.',
    failureCondition: 'Calculated progress diverges from baseline + contributions > ₹0.05.',
    remediation: 'Review goal baseline and linked transaction records.',
  },
  {
    code: 'CHK-15',
    idPrefix: 'chk15_',
    name: 'Authoritative Net Worth Reconciliation (incl. ASBA)',
    category: 'NET_WORTH_INTEGRITY',
    severity: 'CRITICAL',
    sourceRecords: 'bankAccounts, fixedDeposits, cashHoldings, wallets, investments, ipoApplications, creditCards, creditLimitGroups, khatabookEntries',
    validationRule: 'Live Net Worth = calculateTotalAssets(incl. ASBA) − calculateTotalLiabilities.',
    expectedResult: 'Δ ₹0.00 exact equilibrium across modules.',
    failureCondition: 'Divergence > ₹0.01 between reported and authoritative Net Worth.',
    remediation: 'Inspect ASBA blocked funds, card credit limits, and includeInNetWorth flags.',
  },
  {
    code: 'CHK-16',
    idPrefix: 'chk16_',
    name: 'Historical Snapshot Uniqueness & Sanity',
    category: 'NET_WORTH_INTEGRITY',
    severity: 'CRITICAL',
    sourceRecords: 'snapshots',
    validationRule: 'Unique non-empty snapshot IDs and finite Net Worth values.',
    expectedResult: 'All archived snapshots valid and unique.',
    failureCondition: 'Duplicate/empty snapshot ID or non-finite historical value.',
    remediation: 'Inspect Snapshot Archive in Portfolio Analytics.',
  },
  {
    code: 'CHK-17',
    idPrefix: 'chk17_',
    name: 'Recurring Commitment Schedule Structure',
    category: 'RECURRING_INTEGRITY',
    severity: 'ATTENTION',
    sourceRecords: 'recurringCommitments',
    validationRule: 'Amount > ₹0 and dayOfMonth within 1–31.',
    expectedResult: 'Valid recurring rule definitions.',
    failureCondition: 'Non-positive schedule amount or out-of-range deduction day.',
    remediation: 'Edit recurring commitment rule in Cashflow → Upcoming → Manage Rules.',
  },
  {
    code: 'CHK-18',
    idPrefix: 'chk18_',
    name: 'Audit Trail Structure',
    category: 'AUDIT_INTEGRITY',
    severity: 'NOTICE',
    sourceRecords: 'auditEvents',
    validationRule: 'Every audit record has id, timestamp, and type.',
    expectedResult: 'Well-formed immutable audit log entries.',
    failureCondition: 'Missing required metadata fields on audit records.',
    remediation: 'Inspect malformed entries before backup/export.',
  },
  {
    code: 'CHK-19',
    idPrefix: 'chk19_',
    name: 'Database Primary Key Uniqueness',
    category: 'DATABASE_INTEGRITY',
    severity: 'CRITICAL',
    sourceRecords: '10 core AfinityDB stores',
    validationRule: 'Zero entity ID collisions across primary financial stores.',
    expectedResult: '100% globally unique primary keys.',
    failureCondition: 'Duplicate ID detected across entity stores.',
    remediation: 'Do not delete blindly — export redacted diagnostic log for safe review.',
  },
];

// ---------------------------------------------------------------------------
// 2. Discrepancy Classification (Prevents treating notices as financial loss)
// ---------------------------------------------------------------------------

export type DiscrepancyClass =
  | 'ACCOUNTING_INCONSISTENCY'
  | 'MISSING_RELATIONSHIP'
  | 'ORPHANED_RECORD'
  | 'DUPLICATE_RELATIONSHIP'
  | 'LEGACY_METADATA'
  | 'TRACKING_ISOLATION'
  | 'NUMERICAL_SANITY'
  | 'CLEAN';

export function classifyIntegrityCheck(check: IntegrityCheckResult): {
  kind: DiscrepancyClass;
  label: string;
  isFinancialLoss: boolean;
} {
  if (check.status === 'PASS' || check.status === 'INFO') {
    return { kind: 'CLEAN', label: 'Verified Clean', isFinancialLoss: false };
  }
  const id = check.id;
  if (id.includes('legacy_dest')) {
    return { kind: 'LEGACY_METADATA', label: 'Legacy Field Shape', isFinancialLoss: false };
  }
  if (id.startsWith('chk2_orphan')) {
    return { kind: 'ORPHANED_RECORD', label: 'Orphaned Reference', isFinancialLoss: false };
  }
  if (id.startsWith('chk3_dup') || id.startsWith('chk5_dup') || id.startsWith('chk19_dup') || id.includes('snap_dup')) {
    return { kind: 'DUPLICATE_RELATIONSHIP', label: 'Duplicate Key / Link', isFinancialLoss: false };
  }
  if (id.includes('nan') || id.includes('nonpos') || id.includes('invalid_day')) {
    return { kind: 'NUMERICAL_SANITY', label: 'Invalid Field Value', isFinancialLoss: false };
  }
  if (id.startsWith('chk1_') || id.startsWith('chk7_dest') || id.startsWith('chk11_missing')) {
    return { kind: 'MISSING_RELATIONSHIP', label: 'Missing Account Link', isFinancialLoss: false };
  }
  if (id.includes('audit_malformed')) {
    return { kind: 'LEGACY_METADATA', label: 'Audit Metadata Gap', isFinancialLoss: false };
  }
  return { kind: 'ACCOUNTING_INCONSISTENCY', label: 'Arithmetic Discrepancy', isFinancialLoss: false };
}

export function countDistinctAffectedRecords(checks: IntegrityCheckResult[]): number {
  const ids = new Set<string>();
  for (const c of checks) {
    if (c.status === 'PASS' || c.status === 'INFO') continue;
    if (c.entityId) ids.add(`${c.entityType || 'entity'}:${c.entityId}`);
  }
  return ids.size;
}

// ---------------------------------------------------------------------------
// 3. Emergency Reserve Calculator (Zero-division & missing-history safe)
// ---------------------------------------------------------------------------

export interface EmergencyReserveAnalysis {
  eligibleReserve: number;
  excludedAsbaFunds: number;
  essentialMonthlyBaseline: number | null;
  monthsOfCoverage: number | null;
  targetMonths: number;
  targetAmount: number | null;
  shortfall: number | null;
  status: 'ADEQUATE' | 'BUILDING' | 'SHORTFALL' | 'INSUFFICIENT_HISTORY';
  methodologyNote: string;
  categoriesUsed: string[];
  monthsSampled: number;
}

const ESSENTIAL_CAT_REGEX = /\b(rent|housing|grocery|groceries|utility|utilities|bill|electricity|water|gas|health|medical|medicine|insurance|education|school|transport|fuel|commute|emi|loan|internet|mobile|telecom)\b/i;

export function calculateEmergencyReserveAnalysis(params: {
  totalLiquid: number;
  ipoApplications?: IPOApplication[];
  cashflowTransactions: CashflowTransaction[];
  targetMonths?: number;
  referenceDate?: Date;
}): EmergencyReserveAnalysis {
  const targetMonths = params.targetMonths ?? 6;
  const ref = params.referenceDate || new Date();
  const excludedAsbaFunds = (params.ipoApplications || [])
    .filter((i) => {
      const st = String(i.ipoStatus || '').toLowerCase();
      return st === 'applied' || st === 'pending' || st === 'blocked';
    })
    .reduce((s, i) => s + Math.max(0, Number(i.blockedAmount || 0)), 0);

  // Eligible reserve is immediately spendable liquid capital (excludes ASBA lien, receivables, credit limits, investments)
  const eligibleReserve = Math.round(Math.max(0, Number(params.totalLiquid || 0)) * 100) / 100;

  // Compute essential spending from the last 3 completed/active local calendar months
  const monthKeys = new Set<string>();
  for (let i = 0; i < 3; i++) {
    const d = new Date(ref.getFullYear(), ref.getMonth() - i, 1);
    monthKeys.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }

  let essentialTotal = 0;
  let allExpenseTotal = 0;
  const monthsWithEssential = new Set<string>();
  const monthsWithAnyExpense = new Set<string>();
  const matchedCats = new Set<string>();

  for (const tx of params.cashflowTransactions || []) {
    if (tx.type !== 'EXPENSE' || !tx.date) continue;
    const ym = tx.date.substring(0, 7);
    if (!monthKeys.has(ym)) continue;
    const amt = Math.max(0, Number(tx.amount ?? 0));
    if (amt <= 0) continue;
    allExpenseTotal += amt;
    monthsWithAnyExpense.add(ym);
    const label = `${tx.categoryName || ''} ${tx.subcategoryName || ''}`.trim();
    if (ESSENTIAL_CAT_REGEX.test(label)) {
      essentialTotal += amt;
      monthsWithEssential.add(ym);
      if (tx.categoryName) matchedCats.add(tx.categoryName);
    }
  }

  if (essentialTotal > 0 && monthsWithEssential.size > 0) {
    const monthly = Math.round((essentialTotal / monthsWithEssential.size) * 100) / 100;
    const months = Math.round((eligibleReserve / monthly) * 10) / 10;
    const targetAmt = Math.round(monthly * targetMonths * 100) / 100;
    const shortfall = Math.round(Math.max(0, targetAmt - eligibleReserve) * 100) / 100;
    return {
      eligibleReserve,
      excludedAsbaFunds,
      essentialMonthlyBaseline: monthly,
      monthsOfCoverage: months,
      targetMonths,
      targetAmount: targetAmt,
      shortfall,
      status: months >= targetMonths ? 'ADEQUATE' : months >= 3 ? 'BUILDING' : 'SHORTFALL',
      methodologyNote: `Computed strictly from recorded essential expenses across ${monthsWithEssential.size} active month(s). Excludes receivables, credit limits, investments, and ASBA blocked capital.`,
      categoriesUsed: Array.from(matchedCats).sort(),
      monthsSampled: monthsWithEssential.size,
    };
  }

  if (allExpenseTotal > 0 && monthsWithAnyExpense.size > 0) {
    const monthly = Math.round((allExpenseTotal / monthsWithAnyExpense.size) * 100) / 100;
    const months = Math.round((eligibleReserve / monthly) * 10) / 10;
    const targetAmt = Math.round(monthly * targetMonths * 100) / 100;
    const shortfall = Math.round(Math.max(0, targetAmt - eligibleReserve) * 100) / 100;
    return {
      eligibleReserve,
      excludedAsbaFunds,
      essentialMonthlyBaseline: monthly,
      monthsOfCoverage: months,
      targetMonths,
      targetAmount: targetAmt,
      shortfall,
      status: months >= targetMonths ? 'ADEQUATE' : months >= 3 ? 'BUILDING' : 'SHORTFALL',
      methodologyNote: `No explicitly tagged essential categories found; showing conservative baseline using all recorded monthly spending across ${monthsWithAnyExpense.size} active month(s).`,
      categoriesUsed: ['All Recorded Spending (fallback)'],
      monthsSampled: monthsWithAnyExpense.size,
    };
  }

  return {
    eligibleReserve,
    excludedAsbaFunds,
    essentialMonthlyBaseline: null,
    monthsOfCoverage: null,
    targetMonths,
    targetAmount: null,
    shortfall: null,
    status: 'INSUFFICIENT_HISTORY',
    methodologyNote: 'Insufficient recorded spending history in the last 3 months. Reserve coverage is intentionally withheld rather than divided by zero or estimated.',
    categoriesUsed: [],
    monthsSampled: 0,
  };
}

// ---------------------------------------------------------------------------
// 4. Transparent Qualitative Health Methodology Rows (No Invented Score!)
// ---------------------------------------------------------------------------

export interface HealthMethodologyRow {
  id: string;
  factor: string;
  dataState: 'AVAILABLE' | 'MISSING_DATA' | 'INSUFFICIENT_HISTORY' | 'NOT_APPLICABLE';
  status: 'STRONG' | 'WATCH' | 'ATTENTION' | 'NEUTRAL';
  inputSummary: string;
  resultLabel: string;
  threshold: string;
  methodology: string;
  limitations: string;
}

export function buildHealthMethodologyRows(params: {
  report: FinancialHealthFullReport;
  emergency: EmergencyReserveAnalysis;
  hasSharedLimitGroups: boolean;
  totalAssets: number;
  totalLiabilities: number;
}): HealthMethodologyRow[] {
  const { report, emergency, totalAssets, totalLiabilities } = params;
  const { liquidity, cashflowTrend, creditHealth, budgetHealth, goalHealth, investmentHealth } = report;
  const cur = cashflowTrend.currentMonth;
  const hasCurFlow = cur.income > 0 || cur.expenses > 0;
  const debtToAsset = totalAssets > 0 ? Math.round((totalLiabilities / totalAssets) * 1000) / 10 : null;

  return [
    {
      id: 'liquidity_readiness',
      factor: 'Liquidity Readiness (30-Day)',
      dataState: report.pressure.totalNext30Days > 0 || liquidity.totalLiquid > 0 ? 'AVAILABLE' : 'MISSING_DATA',
      status:
        report.pressure.totalNext30Days === 0
          ? 'NEUTRAL'
          : liquidity.status === 'SURPLUS'
          ? 'STRONG'
          : liquidity.status === 'TIGHT'
          ? 'WATCH'
          : 'ATTENTION',
      inputSummary: `Liquid ${formatRupee(liquidity.totalLiquid)} vs 30d dues ${formatRupee(report.pressure.totalNext30Days)}`,
      resultLabel: liquidity.coverage30Days !== null ? `${liquidity.coverage30Days}× coverage` : 'No upcoming 30d dues',
      threshold: '≥ 1.5× Surplus · 1.0–1.49× Tight · < 1.0× Deficit',
      methodology: 'Immediately available banks, cash vaults, and included wallets divided by scheduled 30-day obligations.',
      limitations: 'Excludes expected unreceived salary, credit limits, receivables, ASBA liens, and investments.',
    },
    {
      id: 'emergency_reserve',
      factor: 'Emergency Reserve Coverage',
      dataState:
        emergency.status === 'INSUFFICIENT_HISTORY'
          ? 'INSUFFICIENT_HISTORY'
          : 'AVAILABLE',
      status:
        emergency.status === 'ADEQUATE'
          ? 'STRONG'
          : emergency.status === 'BUILDING'
          ? 'WATCH'
          : emergency.status === 'SHORTFALL'
          ? 'ATTENTION'
          : 'NEUTRAL',
      inputSummary:
        emergency.essentialMonthlyBaseline !== null
          ? `Reserve ${formatRupee(emergency.eligibleReserve)} ÷ ${formatRupee(emergency.essentialMonthlyBaseline)}/mo`
          : `Reserve ${formatRupee(emergency.eligibleReserve)} (no spending baseline)`,
      resultLabel:
        emergency.monthsOfCoverage !== null ? `${emergency.monthsOfCoverage} months` : 'Insufficient history',
      threshold: `${emergency.targetMonths} months target (3–5.9 building · < 3 shortfall)`,
      methodology: emergency.methodologyNote,
      limitations: 'Reflects recorded transactions only; untagged cash expenses are not assumed.',
    },
    {
      id: 'credit_utilization',
      factor: 'Credit Utilization (Deduplicated)',
      dataState: creditHealth.totalLimit > 0 ? 'AVAILABLE' : 'NOT_APPLICABLE',
      status:
        creditHealth.totalLimit <= 0
          ? 'NEUTRAL'
          : creditHealth.utilizationPct <= 30
          ? 'STRONG'
          : creditHealth.utilizationPct <= 50
          ? 'WATCH'
          : 'ATTENTION',
      inputSummary: `${formatRupee(creditHealth.totalOutstanding)} / ${formatRupee(creditHealth.totalLimit)} unique limit`,
      resultLabel: creditHealth.totalLimit > 0 ? `${creditHealth.utilizationPct}% utilized` : 'No active credit cards',
      threshold: '≤ 30% conservative guideline · > 50% elevated',
      methodology: params.hasSharedLimitGroups
        ? 'Shared credit limit pools deduplicated via calculateCreditPositionSummary.'
        : 'Sum of active card limits vs positive outstanding liabilities.',
      limitations: 'Local analytical ratio only — does NOT predict CIBIL score or credit approval.',
    },
    {
      id: 'debt_obligations',
      factor: 'Debt-to-Asset Ratio',
      dataState: totalAssets > 0 ? 'AVAILABLE' : 'MISSING_DATA',
      status:
        debtToAsset === null
          ? 'NEUTRAL'
          : debtToAsset <= 20
          ? 'STRONG'
          : debtToAsset <= 40
          ? 'WATCH'
          : 'ATTENTION',
      inputSummary: `Liabilities ${formatRupee(totalLiabilities)} ÷ Assets ${formatRupee(totalAssets)}`,
      resultLabel: debtToAsset !== null ? `${debtToAsset}%` : 'N/A (zero assets)',
      threshold: '≤ 20% low · 20–40% moderate · > 40% elevated',
      methodology: 'Authoritative Total Liabilities divided by Total Assets (including ASBA blocked funds).',
      limitations: 'Does not include off-ledger loans or guarantees not entered in Afinity.',
    },
    {
      id: 'cashflow_relationship',
      factor: 'Income vs Spending Balance',
      dataState: hasCurFlow ? (cashflowTrend.hasEnoughHistoricalData ? 'AVAILABLE' : 'INSUFFICIENT_HISTORY') : 'MISSING_DATA',
      status: !hasCurFlow ? 'NEUTRAL' : cur.netCashflow >= 0 ? 'STRONG' : 'ATTENTION',
      inputSummary: `Income ${formatRupee(cur.income)} − Expenses ${formatRupee(cur.expenses)}`,
      resultLabel: hasCurFlow ? formatRupee(cur.netCashflow, { showSign: true }) : 'No cashflow entries',
      threshold: '≥ ₹0 positive operating surplus',
      methodology: 'Current month ordinary income minus ordinary expenses (transfers, repayments & investments excluded).',
      limitations: 'Operating surplus differs from bank balance changes when capital allocations occur.',
    },
    {
      id: 'budget_discipline',
      factor: 'Budget Adherence',
      dataState: budgetHealth.activeCount > 0 ? 'AVAILABLE' : 'NOT_APPLICABLE',
      status:
        budgetHealth.activeCount === 0
          ? 'NEUTRAL'
          : budgetHealth.overCount === 0 && budgetHealth.nearLimitCount === 0
          ? 'STRONG'
          : budgetHealth.overCount === 0
          ? 'WATCH'
          : 'ATTENTION',
      inputSummary: `${budgetHealth.underCount} under · ${budgetHealth.nearLimitCount} near · ${budgetHealth.overCount} over`,
      resultLabel: budgetHealth.activeCount > 0 ? `${budgetHealth.overallUtilization}% used` : 'No active budgets',
      threshold: '< 80% on track · 80–99% near · ≥ 100% over limit',
      methodology: 'Reuses UI 12 authoritative budgetService monthly calculations without double-counting subcategories.',
      limitations: 'Applies only to categories with active configured budgets.',
    },
    {
      id: 'goal_progress',
      factor: 'Goal Contribution Progress',
      dataState: goalHealth.activeCount > 0 ? 'AVAILABLE' : 'NOT_APPLICABLE',
      status: goalHealth.activeCount === 0 ? 'NEUTRAL' : goalHealth.overallProgressPct >= 50 ? 'STRONG' : 'WATCH',
      inputSummary: `${formatRupee(goalHealth.totalAccumulated)} / ${formatRupee(goalHealth.totalTarget)}`,
      resultLabel: goalHealth.activeCount > 0 ? `${goalHealth.overallProgressPct}% cumulative` : 'No active goals',
      threshold: 'Informational milestone tracking (no penalty for early goals)',
      methodology: 'Goal baselines plus recorded cashflow goal allocations. Goals are NOT counted as extra assets.',
      limitations: 'Future planned contributions are excluded until recorded.',
    },
    {
      id: 'investment_concentration',
      factor: 'Investment Portfolio & SIP Load',
      dataState: investmentHealth.totalPortfolioValue > 0 || investmentHealth.activeSipCount > 0 ? 'AVAILABLE' : 'NOT_APPLICABLE',
      status: 'NEUTRAL',
      inputSummary: `Portfolio ${formatRupee(investmentHealth.totalPortfolioValue)} · ${investmentHealth.activeSipCount} active SIPs (${formatRupee(investmentHealth.monthlySipCommitment)}/mo)`,
      resultLabel: `${investmentHealth.returnPct >= 0 ? '+' : ''}${investmentHealth.returnPct}% unrealized`,
      threshold: 'Descriptive tracking only — no buy/sell score',
      methodology: 'Live/cached holdings valuation plus active SIP mandate totals.',
      limitations: 'No market risk forecast, diversification score, or investment advice is computed.',
    },
  ];
}

// ---------------------------------------------------------------------------
// 5. Redacted Diagnostic Export (Safe to share without exposing private data)
// ---------------------------------------------------------------------------

export interface DiagnosticExportOptions {
  includeExactAmounts?: boolean;
  schemaVersion?: number;
  appVersion?: string;
}

export function buildRedactedDiagnosticPayload(
  integrityReport: IntegrityReportSummary,
  reconciliationReport: ReconciliationReport,
  options?: DiagnosticExportOptions
) {
  const privacyOn = getGlobalDisplayPreferences().privacyMode;
  const allowAmounts = Boolean(options?.includeExactAmounts) && !privacyOn;
  const redact = (val: string | number | undefined | null): string | number | null => {
    if (val === undefined || val === null) return null;
    if (!allowAmounts) return '[REDACTED]';
    return val;
  };
  const redactText = (txt: string): string => {
    if (allowAmounts) return txt;
    // Strip rupee figures and long numeric account-like tokens
    return txt
      .replace(/₹[\d,.]+/g, '₹[REDACTED]')
      .replace(/\b\d{4,}\b/g, '[ID-REDACTED]');
  };

  return {
    diagnosticFormat: 'afinity-vault-diagnostic-v1',
    redacted: !allowAmounts,
    privacyModeActive: privacyOn,
    appVersion: options?.appVersion || '1.0.0',
    databaseSchemaVersion: options?.schemaVersion || 11,
    exportedAt: new Date().toISOString(),
    integritySummary: {
      evaluatedAt: integrityReport.evaluatedAt,
      durationMs: integrityReport.durationMs,
      overallStatus: integrityReport.overallStatus,
      recordsChecked: integrityReport.recordsChecked,
      totalChecks: integrityReport.totalChecks,
      passedCount: integrityReport.passedCount,
      warningCount: integrityReport.warningCount,
      errorCount: integrityReport.errorCount,
      criticalCount: integrityReport.criticalCount,
      distinctAffectedRecords: countDistinctAffectedRecords(integrityReport.checks),
    },
    integrityChecks: integrityReport.checks.map((c) => {
      const cls = classifyIntegrityCheck(c);
      return {
        id: allowAmounts ? c.id : c.id.replace(/(_[a-zA-Z0-9-]{4,})$/, '_[REDACTED]'),
        category: c.category,
        classification: cls.kind,
        severity: c.severity,
        status: c.status,
        title: c.title,
        entityType: c.entityType || null,
        expected: redact(c.expected),
        actual: redact(c.actual),
        difference: redact(c.difference),
        description: redactText(c.description),
      };
    }),
    reconciliationSummary: {
      overallStatus: reconciliationReport.overallStatus,
      totalChecks: reconciliationReport.totalChecks,
      reconciledCount: reconciliationReport.reconciledCount,
      warningCount: reconciliationReport.warningCount,
      discrepancyCount: reconciliationReport.discrepancyCount,
    },
    reconciliationChecks: reconciliationReport.checks.map((r: ReconciliationCheck) => ({
      id: r.id,
      category: r.category,
      status: r.status,
      title: r.title,
      expectedValue: redact(r.expectedValue),
      actualValue: redact(r.actualValue),
      discrepancyAmount: redact(r.discrepancyAmount),
      message: redactText(r.message),
      affectedRecordCount: r.affectedRecords?.length || 0,
    })),
  };
}

export function buildRedactedDiagnosticCsv(
  integrityReport: IntegrityReportSummary,
  reconciliationReport: ReconciliationReport,
  options?: DiagnosticExportOptions
): string {
  const payload = buildRedactedDiagnosticPayload(integrityReport, reconciliationReport, options);
  const rows: Array<Array<string | number | null>> = [
    ['Engine', 'Check ID', 'Category', 'Status', 'Severity/Class', 'Title', 'Expected', 'Actual', 'Difference'],
  ];
  for (const c of payload.integrityChecks) {
    rows.push(['Integrity', c.id, c.category, c.status, `${c.severity}/${c.classification}`, c.title, c.expected, c.actual, c.difference]);
  }
  for (const r of payload.reconciliationChecks) {
    rows.push(['Reconciliation', r.id, r.category, r.status, r.status, r.title, r.expectedValue, r.actualValue, r.discrepancyAmount]);
  }
  return rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(',')).join('\n');
}

export function formatMaybeMaskedAmount(value: number, showExact?: boolean): string {
  if (getGlobalDisplayPreferences().privacyMode) return `₹${PRIVACY_MASK}`;
  return formatRupee(value, { exact: showExact });
}
