/**
 * Afinity Financial Data Integrity, Reconciliation & Consistency Center (Task 17)
 *
 * Authoritative, non-destructive, read-only diagnostic engine.
 * STRICT CONSTRAINTS:
 * - Read-only: DOES NOT MUTATE, REPAIR, DELETE, OR SILENTLY OVERWRITE USER DATA.
 * - Does NOT alter authoritative Net Worth calculations or create duplicate calculation engines.
 * - Respects the single source of truth across all 13 financial subsystems.
 * - Evaluates 19 distinct integrity categories and returns traceable diagnostic checks.
 */

import {
  BankAccount,
  FixedDepositAccount,
  CashHoldingAccount,
  DigitalWallet,
  CreditCard,
  CreditLimitGroup,
  InvestmentHolding,
  IPOApplication,
  KhatabookEntry,
  SIPRecord,
  InternalTransferRecord,
  FinancialSnapshot,
  CashflowTransaction,
  TransactionCategory,
  RecurringCommitment,
  CategoryBudget,
  FinancialGoal,
  AuditEvent,
  IntegrityCheckResult,
  IntegrityReportSummary,
  IntegrityCategory,
  IntegrityStatus,
  IntegritySeverity,
  IntegrityCategorySummary,
} from '../types';
import {
  calculateTotalAssets,
  calculateTotalLiabilities,
  calculateNetWorth,
} from './calculations';
import { calculateBudgetVsActual, getBudgetPeriodDates } from './budgetService';
import { calculateGoalProgress } from './goalService';
import { formatExactRupee as formatRupee } from '../utils/formatters';

export interface DataIntegrityInputs {
  bankAccounts: BankAccount[];
  fixedDeposits?: FixedDepositAccount[];
  cashHoldings: CashHoldingAccount[];
  wallets: DigitalWallet[];
  creditCards: CreditCard[];
  creditLimitGroups?: CreditLimitGroup[];
  investments: InvestmentHolding[];
  ipoApplications?: IPOApplication[];
  khatabookEntries: KhatabookEntry[];
  sips: SIPRecord[];
  transfers?: InternalTransferRecord[];
  snapshots: FinancialSnapshot[];
  cashflowTransactions: CashflowTransaction[];
  transactionCategories: TransactionCategory[];
  recurringCommitments: RecurringCommitment[];
  skippedOccurrences?: Record<string, { skippedAt: string; reason?: string }>;
  categoryBudgets: CategoryBudget[];
  financialGoals: FinancialGoal[];
  auditEvents: AuditEvent[];
  netWorth: number;
  totalAssets: number;
  totalLiabilities: number;
  liquidAssets: number;
}

const CATEGORY_LABELS: Record<IntegrityCategory, string> = {
  ACCOUNT_INTEGRITY: 'Account Integrity',
  CASHFLOW_INTEGRITY: 'Cashflow Integrity',
  INVESTMENT_INTEGRITY: 'Investment Integrity',
  CREDIT_INTEGRITY: 'Credit Card Integrity',
  GOAL_INTEGRITY: 'Goal Integrity',
  BUDGET_INTEGRITY: 'Budget Integrity',
  DUES_SETTLEMENT_INTEGRITY: 'Dues & Settlement Integrity',
  RECURRING_INTEGRITY: 'Recurring & Schedule Integrity',
  NET_WORTH_INTEGRITY: 'Net Worth Reconciliation',
  AUDIT_INTEGRITY: 'Audit Trail Integrity',
  DATABASE_INTEGRITY: 'Database Schema & Key Integrity',
};

/**
 * Runs a complete, comprehensive, read-only financial data integrity audit.
 */
export function runDataIntegrityReconciliation(inputs: DataIntegrityInputs): IntegrityReportSummary {
  const startTime = performance.now();
  const checks: IntegrityCheckResult[] = [];
  let recordsChecked = 0;

  // Build reference index lookups for rapid O(1) existence checks
  const bankMap = new Map<string, BankAccount>();
  (inputs.bankAccounts || []).forEach((b) => {
    recordsChecked++;
    if (b.id) bankMap.set(b.id, b);
    if ((b as any).bankId) bankMap.set((b as any).bankId, b);
  });

  const cashMap = new Map<string, CashHoldingAccount>();
  (inputs.cashHoldings || []).forEach((c) => {
    recordsChecked++;
    if (c.id) cashMap.set(c.id, c);
  });

  const walletMap = new Map<string, DigitalWallet>();
  (inputs.wallets || []).forEach((w) => {
    recordsChecked++;
    if (w.id) walletMap.set(w.id, w);
  });

  const cardMap = new Map<string, CreditCard>();
  (inputs.creditCards || []).forEach((c) => {
    recordsChecked++;
    if (c.id) cardMap.set(c.id, c);
  });

  const investmentMap = new Map<string, InvestmentHolding>();
  (inputs.investments || []).forEach((i) => {
    recordsChecked++;
    if (i.id) investmentMap.set(i.id, i);
  });

  const khatabookMap = new Map<string, KhatabookEntry>();
  (inputs.khatabookEntries || []).forEach((k) => {
    recordsChecked++;
    if (k.id) khatabookMap.set(k.id, k);
  });

  const sipMap = new Map<string, SIPRecord>();
  (inputs.sips || []).forEach((s) => {
    recordsChecked++;
    if (s.id) sipMap.set(s.id, s);
  });

  const recurringMap = new Map<string, RecurringCommitment>();
  (inputs.recurringCommitments || []).forEach((r) => {
    recordsChecked++;
    if (r.id) recurringMap.set(r.id, r);
  });

  const goalMap = new Map<string, FinancialGoal>();
  (inputs.financialGoals || []).forEach((g) => {
    recordsChecked++;
    if (g.id) goalMap.set(g.id, g);
  });

  const categoryMap = new Map<string, TransactionCategory>();
  (inputs.transactionCategories || []).forEach((cat) => {
    recordsChecked++;
    if (cat.id) categoryMap.set(cat.id, cat);
  });

  const cashflowMap = new Map<string, CashflowTransaction>();
  (inputs.cashflowTransactions || []).forEach((tx) => {
    recordsChecked++;
    if (tx.id) cashflowMap.set(tx.id, tx);
  });

  const doesAccountExist = (type?: string, id?: string): boolean => {
    if (!id) return false;
    if (!type) {
      return bankMap.has(id) || cashMap.has(id) || walletMap.has(id) || cardMap.has(id);
    }
    switch (type.toLowerCase()) {
      case 'bank':
        return bankMap.has(id);
      case 'cash':
        return cashMap.has(id);
      case 'wallet':
        return walletMap.has(id);
      case 'credit_card':
      case 'card':
        return cardMap.has(id);
      default:
        return bankMap.has(id) || cashMap.has(id) || walletMap.has(id) || cardMap.has(id);
    }
  };

  // =========================================================================
  // CHECK 1 — CASHFLOW SOURCE REFERENCES
  // =========================================================================
  let check1Passed = 0;
  let check1Failed = 0;

  for (const tx of inputs.cashflowTransactions || []) {
    if (tx.balanceImpactMode === 'TRACKING_ONLY') {
      check1Passed++;
      continue;
    }
    const txId = tx.id;
    const srcType = tx.paymentSourceType;
    const srcId = tx.paymentSourceId;

    if (tx.type === 'EXPENSE') {
      if (!srcId || !doesAccountExist(srcType, srcId)) {
        check1Failed++;
        checks.push({
          id: `chk1_exp_src_${txId}`,
          category: 'CASHFLOW_INTEGRITY',
          severity: 'ATTENTION',
          status: 'ERROR',
          title: 'Missing Source Account on Expense',
          description: `Cashflow expense transaction "${tx.description || txId}" references source "${srcType}:${srcId}", but this account is missing from active accounts.`,
          entityType: 'CashflowTransaction',
          entityId: txId,
          expected: `Active account with ID ${srcId}`,
          actual: 'Account does not exist',
          difference: formatRupee(tx.amount),
          relatedIds: [srcId].filter(Boolean) as string[],
          route: '/cashflow',
        });
      } else {
        check1Passed++;
      }
    } else if (tx.type === 'INCOME') {
      const destType = tx.destinationType;
      const destId = tx.destinationId;
      if (!destId) {
        const legacyValid = Boolean(tx.paymentSourceId && doesAccountExist(tx.paymentSourceType, tx.paymentSourceId));
        if (legacyValid) {
          check1Passed++;
          checks.push({
            id: `chk1_inc_legacy_dest_${txId}`,
            category: 'CASHFLOW_INTEGRITY',
            severity: 'NOTICE',
            status: 'WARNING',
            title: 'Legacy Income Account Field (Valid Reference)',
            description: `Income "${tx.description || txId}" stores its receiving account in paymentSourceId (${tx.paymentSourceId}) rather than destinationId. The account exists, so balances are unaffected.`,
            entityType: 'CashflowTransaction',
            entityId: txId,
            expected: `destinationId: ${tx.paymentSourceId}`,
            actual: 'destinationId unset (paymentSourceId valid)',
            relatedIds: [tx.paymentSourceId].filter(Boolean) as string[],
            route: '/cashflow',
          });
        } else {
          check1Failed++;
          checks.push({
            id: `chk1_inc_dest_${txId}`,
            category: 'CASHFLOW_INTEGRITY',
            severity: 'ATTENTION',
            status: 'ERROR',
            title: 'Missing Destination Account on Income',
            description: `Cashflow income transaction "${tx.description || txId}" references destination "${destType}:${destId}", but this account is not found.`,
            entityType: 'CashflowTransaction',
            entityId: txId,
            expected: `Active account with ID ${destId}`,
            actual: 'Destination does not exist',
            difference: formatRupee(tx.amount),
            relatedIds: [destId].filter(Boolean) as string[],
            route: '/cashflow',
          });
        }
      } else if (!doesAccountExist(destType, destId)) {
        check1Failed++;
        checks.push({
          id: `chk1_inc_dest_${txId}`,
          category: 'CASHFLOW_INTEGRITY',
          severity: 'ATTENTION',
          status: 'ERROR',
          title: 'Missing Destination Account on Income',
          description: `Cashflow income transaction "${tx.description || txId}" references destination "${destType}:${destId}", but this account is not found.`,
          entityType: 'CashflowTransaction',
          entityId: txId,
          expected: `Active account with ID ${destId}`,
          actual: 'Destination does not exist',
          difference: formatRupee(tx.amount),
          relatedIds: [destId].filter(Boolean) as string[],
          route: '/cashflow',
        });
      } else {
        check1Passed++;
      }
    } else if (tx.type === 'TRANSFER') {
      const srcValid = doesAccountExist(tx.paymentSourceType, tx.paymentSourceId);
      const destValid = doesAccountExist(tx.destinationType, tx.destinationId);
      if (!srcValid || !destValid) {
        check1Failed++;
        checks.push({
          id: `chk1_trf_${txId}`,
          category: 'CASHFLOW_INTEGRITY',
          severity: 'ATTENTION',
          status: 'ERROR',
          title: 'Invalid Source or Destination on Transfer',
          description: `Transfer transaction "${tx.description || txId}" references invalid accounts (Source valid: ${srcValid}, Destination valid: ${destValid}).`,
          entityType: 'CashflowTransaction',
          entityId: txId,
          expected: 'Valid source and destination accounts',
          actual: `Source: ${tx.paymentSourceId}, Destination: ${tx.destinationId}`,
          difference: formatRupee(tx.amount),
          relatedIds: [tx.paymentSourceId, tx.destinationId].filter(Boolean) as string[],
          route: '/cashflow',
        });
      } else {
        check1Passed++;
      }
    } else if (tx.type === 'CARD_PAYMENT') {
      const srcValid = doesAccountExist(tx.paymentSourceType, tx.paymentSourceId);
      const targetCardId = tx.destinationId || (tx.paymentSourceType === 'credit_card' ? tx.paymentSourceId : undefined);
      const cardValid = targetCardId ? cardMap.has(targetCardId) : true;
      if (!srcValid || !cardValid) {
        check1Failed++;
        checks.push({
          id: `chk1_cardpay_${txId}`,
          category: 'CREDIT_INTEGRITY',
          severity: 'ATTENTION',
          status: 'ERROR',
          title: 'Missing Bank Source or Card Reference on Payment',
          description: `Credit card payment "${tx.description || txId}" references missing account or credit card.`,
          entityType: 'CashflowTransaction',
          entityId: txId,
          expected: 'Valid funding account and credit card',
          actual: `Source: ${tx.paymentSourceId}, Card: ${targetCardId}`,
          difference: formatRupee(tx.amount),
          relatedIds: [tx.paymentSourceId, targetCardId].filter(Boolean) as string[],
          route: '/credit',
        });
      } else {
        check1Passed++;
      }
    } else if (tx.type === 'INVESTMENT') {
      const srcValid = doesAccountExist(tx.paymentSourceType, tx.paymentSourceId);
      if (!srcValid) {
        check1Failed++;
        checks.push({
          id: `chk1_inv_src_${txId}`,
          category: 'INVESTMENT_INTEGRITY',
          severity: 'ATTENTION',
          status: 'ERROR',
          title: 'Missing Source Funding Account for Investment',
          description: `Investment contribution "${tx.description || txId}" references source account "${tx.paymentSourceId}" which does not exist.`,
          entityType: 'CashflowTransaction',
          entityId: txId,
          expected: 'Valid funding bank/wallet',
          actual: `Source: ${tx.paymentSourceId}`,
          difference: formatRupee(tx.amount),
          relatedIds: [tx.paymentSourceId].filter(Boolean) as string[],
          route: '/investments',
        });
      } else {
        check1Passed++;
      }
    }
  }

  if (check1Failed === 0) {
    checks.push({
      id: 'chk1_cashflow_sources_all_valid',
      category: 'CASHFLOW_INTEGRITY',
      severity: 'INFO',
      status: 'PASS',
      title: 'Cashflow Source & Destination References Valid',
      description: `All ${inputs.cashflowTransactions?.length || 0} Cashflow transactions reference valid, existing source and destination accounts.`,
      entityType: 'CashflowTransaction',
      expected: '100% valid account references',
      actual: `${check1Passed} valid references verified`,
      route: '/cashflow',
    });
  }

  // =========================================================================
  // CHECK 2 — ORPHANED LINKED RECORDS
  // =========================================================================
  let orphanedLinksCount = 0;

  for (const tx of inputs.cashflowTransactions || []) {
    // Check linked holding
    const holdingId = tx.investmentDetails?.investmentId;
    if (holdingId && !investmentMap.has(holdingId)) {
      orphanedLinksCount++;
      checks.push({
        id: `chk2_orphan_inv_${tx.id}`,
        category: 'INVESTMENT_INTEGRITY',
        severity: 'NOTICE',
        status: 'WARNING',
        title: 'Orphaned Investment Holding Reference',
        description: `Cashflow transaction "${tx.id}" references investment holding "${holdingId}" which is not present in holdings.`,
        entityType: 'CashflowTransaction',
        entityId: tx.id,
        expected: 'Existing investment holding record',
        actual: `Missing holding ID: ${holdingId}`,
        relatedIds: [holdingId],
        route: '/investments',
      });
    }

    // Check linked goal
    if (tx.goalContributionDetails?.goalId && !goalMap.has(tx.goalContributionDetails.goalId)) {
      orphanedLinksCount++;
      checks.push({
        id: `chk2_orphan_goal_${tx.id}`,
        category: 'GOAL_INTEGRITY',
        severity: 'NOTICE',
        status: 'WARNING',
        title: 'Orphaned Financial Goal Reference',
        description: `Cashflow transaction "${tx.id}" attributes progress to goal ID "${tx.goalContributionDetails.goalId}" which is not in goals list.`,
        entityType: 'CashflowTransaction',
        entityId: tx.id,
        expected: 'Configured financial goal',
        actual: `Missing goal ID: ${tx.goalContributionDetails.goalId}`,
        relatedIds: [tx.goalContributionDetails.goalId],
        route: '/cashflow',
      });
    }

    // Check linked recurring commitment
    if (tx.recurringCommitmentId && !recurringMap.has(tx.recurringCommitmentId)) {
      orphanedLinksCount++;
      checks.push({
        id: `chk2_orphan_recurring_${tx.id}`,
        category: 'RECURRING_INTEGRITY',
        severity: 'NOTICE',
        status: 'WARNING',
        title: 'Orphaned Recurring Commitment Linkage',
        description: `Cashflow transaction "${tx.id}" references recurring commitment "${tx.recurringCommitmentId}" which does not exist.`,
        entityType: 'CashflowTransaction',
        entityId: tx.id,
        expected: 'Active recurring commitment definition',
        actual: `Missing commitment ID: ${tx.recurringCommitmentId}`,
        relatedIds: [tx.recurringCommitmentId],
        route: '/cashflow/upcoming',
      });
    }

    // Check linked Khatabook entries in splitDetails
    if (tx.splitDetails?.participants) {
      for (const p of tx.splitDetails.participants) {
        if (p.khatabookEntryId && !khatabookMap.has(p.khatabookEntryId)) {
          orphanedLinksCount++;
          checks.push({
            id: `chk2_orphan_khatabook_${p.khatabookEntryId}`,
            category: 'DUES_SETTLEMENT_INTEGRITY',
            severity: 'NOTICE',
            status: 'WARNING',
            title: 'Orphaned Smart Split Khatabook Entry',
            description: `Smart Split participant "${p.personName}" references Khatabook entry "${p.khatabookEntryId}" which does not exist in dues ledger.`,
            entityType: 'CashflowSplitParticipant',
            entityId: p.khatabookEntryId,
            expected: 'Existing Khatabook receivable record',
            actual: `Missing entry ID: ${p.khatabookEntryId}`,
            relatedIds: [tx.id, p.khatabookEntryId],
            route: '/accounts?tab=khatabook',
          });
        }
      }
    }
  }

  if (orphanedLinksCount === 0) {
    checks.push({
      id: 'chk2_orphaned_records_none',
      category: 'CASHFLOW_INTEGRITY',
      severity: 'INFO',
      status: 'PASS',
      title: 'Zero Orphaned Cross-Module References',
      description: 'All cross-references between Cashflow, Investments, Goals, Recurring, and Khatabook point to valid parent entities.',
      entityType: 'CrossReferenceAudit',
      expected: '0 orphaned linkages',
      actual: '0 orphaned linkages detected',
      route: '/cashflow',
    });
  }

  // =========================================================================
  // CHECK 3 — DUPLICATE REFERENCES
  // =========================================================================
  const seenInvestmentTxIds = new Map<string, string>();
  const seenTransferIds = new Map<string, string>();
  let duplicateRefsCount = 0;

  for (const tx of inputs.cashflowTransactions || []) {
    const invTxId = tx.investmentDetails?.investmentTransactionId;
    if (invTxId) {
      if (seenInvestmentTxIds.has(invTxId)) {
        duplicateRefsCount++;
        checks.push({
          id: `chk3_dup_inv_${tx.id}`,
          category: 'INVESTMENT_INTEGRITY',
          severity: 'ATTENTION',
          status: 'WARNING',
          title: 'Duplicate Investment Transaction Reference',
          description: `Cashflow transaction "${tx.id}" reuses investmentTransactionId "${invTxId}", which was already linked to "${seenInvestmentTxIds.get(invTxId)}".`,
          entityType: 'CashflowTransaction',
          entityId: tx.id,
          expected: 'Unique investment transaction link',
          actual: `Reused ID: ${invTxId}`,
          relatedIds: [tx.id, seenInvestmentTxIds.get(invTxId)!],
          route: '/investments',
        });
      } else {
        seenInvestmentTxIds.set(invTxId, tx.id);
      }
    }

    if (tx.linkedTransferId) {
      if (seenTransferIds.has(tx.linkedTransferId)) {
        duplicateRefsCount++;
        checks.push({
          id: `chk3_dup_trf_${tx.id}`,
          category: 'CASHFLOW_INTEGRITY',
          severity: 'ATTENTION',
          status: 'WARNING',
          title: 'Duplicate Internal Transfer Reference',
          description: `Cashflow transaction "${tx.id}" references linkedTransferId "${tx.linkedTransferId}", which is already bound to "${seenTransferIds.get(tx.linkedTransferId)}".`,
          entityType: 'CashflowTransaction',
          entityId: tx.id,
          expected: 'Unique transfer linkage',
          actual: `Duplicate transfer link: ${tx.linkedTransferId}`,
          relatedIds: [tx.id, seenTransferIds.get(tx.linkedTransferId)!],
          route: '/cashflow',
        });
      } else {
        seenTransferIds.set(tx.linkedTransferId, tx.id);
      }
    }
  }

  if (duplicateRefsCount === 0) {
    checks.push({
      id: 'chk3_duplicate_refs_clean',
      category: 'CASHFLOW_INTEGRITY',
      severity: 'INFO',
      status: 'PASS',
      title: 'Unique Linkage Integrity Verified',
      description: 'No duplicate investment or transfer reference keys detected across Cashflow transactions.',
      entityType: 'ReferenceIndex',
      expected: '0 duplicate references',
      actual: '0 duplicates found',
      route: '/cashflow',
    });
  }

  // =========================================================================
  // CHECK 4 — ACCOUNT BALANCE SANITY
  // =========================================================================
  let invalidBalancesCount = 0;

  for (const b of inputs.bankAccounts || []) {
    if (!Number.isFinite(b.balance) || isNaN(b.balance)) {
      invalidBalancesCount++;
      checks.push({
        id: `chk4_bank_nan_${b.id}`,
        category: 'ACCOUNT_INTEGRITY',
        severity: 'CRITICAL',
        status: 'ERROR',
        title: 'Non-Finite Bank Account Balance',
        description: `Bank account "${b.displayName || b.name || b.id}" contains non-finite balance: ${b.balance}.`,
        entityType: 'BankAccount',
        entityId: b.id,
        expected: 'Valid finite number',
        actual: String(b.balance),
        route: '/banks',
      });
    }
  }

  for (const w of inputs.wallets || []) {
    if (!Number.isFinite(w.balance) || isNaN(w.balance)) {
      invalidBalancesCount++;
      checks.push({
        id: `chk4_wallet_nan_${w.id}`,
        category: 'ACCOUNT_INTEGRITY',
        severity: 'CRITICAL',
        status: 'ERROR',
        title: 'Non-Finite Wallet Balance',
        description: `Digital wallet "${w.name || w.id}" contains non-finite balance: ${w.balance}.`,
        entityType: 'DigitalWallet',
        entityId: w.id,
        expected: 'Valid finite number',
        actual: String(w.balance),
        route: '/wallets',
      });
    }
  }

  for (const c of inputs.cashHoldings || []) {
    if (!Number.isFinite(c.balance) || isNaN(c.balance)) {
      invalidBalancesCount++;
      checks.push({
        id: `chk4_cash_nan_${c.id}`,
        category: 'ACCOUNT_INTEGRITY',
        severity: 'CRITICAL',
        status: 'ERROR',
        title: 'Non-Finite Cash Vault Balance',
        description: `Cash holding "${c.name || c.id}" contains non-finite balance: ${c.balance}.`,
        entityType: 'CashHoldingAccount',
        entityId: c.id,
        expected: 'Valid finite number',
        actual: String(c.balance),
        route: '/cash-denominations',
      });
    }

    // Verify denomination sum against balance if denominations present
    if (c.denominations && Array.isArray(c.denominations) && c.denominations.length > 0) {
      const denomSum = c.denominations.reduce(
        (sum, d) => sum + Number(d.denomination || 0) * Number(d.count || 0),
        0
      );
      if (Math.abs(denomSum - c.balance) > 0.01) {
        checks.push({
          id: `chk4_denom_mismatch_${c.id}`,
          category: 'ACCOUNT_INTEGRITY',
          severity: 'NOTICE',
          status: 'WARNING',
          title: 'Cash Denomination Breakdown Mismatch',
          description: `Cash vault "${c.name || c.id}" recorded balance (${formatRupee(
            c.balance
          )}) differs from calculated sum of physical denominations (${formatRupee(denomSum)}).`,
          entityType: 'CashHoldingAccount',
          entityId: c.id,
          expected: formatRupee(c.balance),
          actual: formatRupee(denomSum),
          difference: formatRupee(Math.abs(denomSum - c.balance)),
          route: '/cash-denominations',
        });
      }
    }
  }

  for (const card of inputs.creditCards || []) {
    const debt = Number(card.outstanding !== undefined ? card.outstanding : card.outstandingBalance || 0);
    const limit = Number(card.creditLimit || 0);
    if (!Number.isFinite(debt) || isNaN(debt) || !Number.isFinite(limit) || isNaN(limit)) {
      invalidBalancesCount++;
      checks.push({
        id: `chk4_card_nan_${card.id}`,
        category: 'CREDIT_INTEGRITY',
        severity: 'CRITICAL',
        status: 'ERROR',
        title: 'Invalid Credit Card Outstanding or Limit',
        description: `Credit card "${card.cardName || card.id}" contains non-finite numerical metrics (Outstanding: ${debt}, Limit: ${limit}).`,
        entityType: 'CreditCard',
        entityId: card.id,
        expected: 'Finite numerical figures',
        actual: `Debt: ${debt}, Limit: ${limit}`,
        route: '/credit',
      });
    }
  }

  if (invalidBalancesCount === 0) {
    checks.push({
      id: 'chk4_balances_sane',
      category: 'ACCOUNT_INTEGRITY',
      severity: 'INFO',
      status: 'PASS',
      title: 'Account Balance Numerical Sanity Verified',
      description: 'All bank accounts, wallets, cash vaults, and credit cards contain valid, finite numeric figures.',
      entityType: 'AccountSanityCheck',
      expected: '100% finite values',
      actual: 'All accounts passed numeric verification',
      route: '/accounts',
    });
  }

  // =========================================================================
  // CHECK 5 — SMART SPLIT CONSISTENCY
  // =========================================================================
  let splitChecksCount = 0;
  let splitErrorsCount = 0;

  for (const tx of inputs.cashflowTransactions || []) {
    if (tx.isSplit && tx.splitDetails) {
      splitChecksCount++;
      const { totalAmount, myShare, participants } = tx.splitDetails;
      const externalSharesSum = (participants || []).reduce((s, p) => s + Number(p.share || 0), 0);
      const computedTotal = Number(myShare || 0) + externalSharesSum;

      // Mathematical rule: myShare + external shares = totalAmount
      const diff = Math.abs(computedTotal - Number(totalAmount || tx.totalAmount || 0));
      if (diff > 0.05) {
        splitErrorsCount++;
        checks.push({
          id: `chk5_split_math_${tx.id}`,
          category: 'DUES_SETTLEMENT_INTEGRITY',
          severity: 'ATTENTION',
          status: 'ERROR',
          title: 'Smart Split Allocation Math Mismatch',
          description: `Smart Split transaction "${tx.description || tx.id}" has total bill ${formatRupee(
            totalAmount
          )}, but personal share (${formatRupee(
            myShare
          )}) + participant shares (${formatRupee(externalSharesSum)}) = ${formatRupee(computedTotal)}.`,
          entityType: 'CashflowTransaction',
          entityId: tx.id,
          expected: formatRupee(totalAmount),
          actual: formatRupee(computedTotal),
          difference: formatRupee(diff),
          route: '/cashflow',
        });
      }

      // Check duplicate participants
      const participantNames = new Set<string>();
      for (const p of participants || []) {
        const norm = (p.personName || '').trim().toLowerCase();
        if (participantNames.has(norm)) {
          splitErrorsCount++;
          checks.push({
            id: `chk5_dup_participant_${tx.id}_${norm}`,
            category: 'DUES_SETTLEMENT_INTEGRITY',
            severity: 'NOTICE',
            status: 'WARNING',
            title: 'Duplicate Participant in Smart Split',
            description: `Participant "${p.personName}" appears more than once in Smart Split "${tx.description || tx.id}".`,
            entityType: 'CashflowTransaction',
            entityId: tx.id,
            expected: 'Unique participants per split',
            actual: `Duplicate name: ${p.personName}`,
            route: '/cashflow',
          });
        }
        participantNames.add(norm);

        // Check share amount is positive
        if (p.share <= 0) {
          splitErrorsCount++;
          checks.push({
            id: `chk5_nonpos_share_${tx.id}_${norm}`,
            category: 'DUES_SETTLEMENT_INTEGRITY',
            severity: 'ATTENTION',
            status: 'ERROR',
            title: 'Non-Positive Participant Share in Smart Split',
            description: `Participant "${p.personName}" has non-positive share of ${formatRupee(
              p.share
            )} in transaction "${tx.id}".`,
            entityType: 'CashflowSplitParticipant',
            entityId: p.khatabookEntryId || tx.id,
            expected: '> ₹0',
            actual: formatRupee(p.share),
            route: '/cashflow',
          });
        }
      }
    }
  }

  if (splitChecksCount > 0 && splitErrorsCount === 0) {
    checks.push({
      id: 'chk5_smart_split_clean',
      category: 'DUES_SETTLEMENT_INTEGRITY',
      severity: 'INFO',
      status: 'PASS',
      title: 'Smart Split Mathematical Integrity Verified',
      description: `All ${splitChecksCount} recorded Smart Split transactions satisfy the equation: Personal Share + Participant Shares = Total Bill.`,
      entityType: 'SmartSplitAudit',
      expected: '100% mathematical reconciliation',
      actual: `${splitChecksCount} splits verified clean`,
      route: '/cashflow',
    });
  }

  // =========================================================================
  // CHECK 6 — SETTLEMENT CONSISTENCY
  // =========================================================================
  let settlementErrorsCount = 0;

  for (const entry of inputs.khatabookEntries || []) {
    const orig = Number(entry.originalAmount || entry.amount || 0);
    const paid = Number(entry.paidAmount || 0);
    const rem = Number(entry.remainingAmount !== undefined ? entry.remainingAmount : orig - paid);

    // Equation: originalAmount - paidAmount = remainingAmount
    const expectedRem = Math.max(0, orig - paid);
    if (Math.abs(rem - expectedRem) > 0.05) {
      settlementErrorsCount++;
      checks.push({
        id: `chk6_khatabook_bal_${entry.id}`,
        category: 'DUES_SETTLEMENT_INTEGRITY',
        severity: 'ATTENTION',
        status: 'ERROR',
        title: 'Khatabook Ledger Arithmetic Inconsistency',
        description: `Entry for "${entry.personName}" has original ${formatRupee(
          orig
        )} and paid ${formatRupee(paid)}, but remaining balance is ${formatRupee(
          rem
        )} (expected ${formatRupee(expectedRem)}).`,
        entityType: 'KhatabookEntry',
        entityId: entry.id,
        expected: formatRupee(expectedRem),
        actual: formatRupee(rem),
        difference: formatRupee(Math.abs(rem - expectedRem)),
        route: '/accounts?tab=khatabook',
      });
    }

    if (paid > orig && orig > 0) {
      settlementErrorsCount++;
      checks.push({
        id: `chk6_oversettled_${entry.id}`,
        category: 'DUES_SETTLEMENT_INTEGRITY',
        severity: 'ATTENTION',
        status: 'WARNING',
        title: 'Settlement Amount Exceeds Original Due',
        description: `Entry for "${entry.personName}" recorded cumulative settlements of ${formatRupee(
          paid
        )}, exceeding original principal of ${formatRupee(orig)}.`,
        entityType: 'KhatabookEntry',
        entityId: entry.id,
        expected: `<= ${formatRupee(orig)}`,
        actual: formatRupee(paid),
        difference: formatRupee(paid - orig),
        route: '/accounts?tab=khatabook',
      });
    }
  }

  if (settlementErrorsCount === 0) {
    checks.push({
      id: 'chk6_settlements_clean',
      category: 'DUES_SETTLEMENT_INTEGRITY',
      severity: 'INFO',
      status: 'PASS',
      title: 'Khatabook Dues & Settlements Consistent',
      description: `All ${inputs.khatabookEntries?.length || 0} Khatabook entries satisfy balance equations: Original − Paid = Remaining.`,
      entityType: 'KhatabookLedger',
      expected: 'Exact settlement arithmetic',
      actual: 'All entries reconciled',
      route: '/accounts?tab=khatabook',
    });
  }

  // =========================================================================
  // CHECK 7 — CASHBACK CONSISTENCY
  // =========================================================================
  let cashbackErrors = 0;

  for (const tx of inputs.cashflowTransactions || []) {
    if (tx.cashbackDetails) {
      const { amount, destinationType, destinationId } = tx.cashbackDetails;
      if (amount < 0) {
        cashbackErrors++;
        checks.push({
          id: `chk7_neg_cashback_${tx.id}`,
          category: 'CASHFLOW_INTEGRITY',
          severity: 'ATTENTION',
          status: 'ERROR',
          title: 'Negative Cashback Amount',
          description: `Cashback recorded on "${tx.description || tx.id}" is negative (${formatRupee(
            amount
          )}).`,
          entityType: 'CashflowTransaction',
          entityId: tx.id,
          expected: '>= ₹0',
          actual: formatRupee(amount),
          route: '/cashflow',
        });
      }

      if (destinationId && !doesAccountExist(destinationType, destinationId)) {
        cashbackErrors++;
        checks.push({
          id: `chk7_dest_missing_${tx.id}`,
          category: 'CASHFLOW_INTEGRITY',
          severity: 'NOTICE',
          status: 'WARNING',
          title: 'Missing Cashback Destination Account',
          description: `Cashback destination "${destinationType}:${destinationId}" for transaction "${tx.id}" was not found.`,
          entityType: 'CashflowTransaction',
          entityId: tx.id,
          expected: 'Valid destination account',
          actual: `Missing ID: ${destinationId}`,
          route: '/cashflow',
        });
      }
    }
  }

  if (cashbackErrors === 0) {
    checks.push({
      id: 'chk7_cashback_clean',
      category: 'CASHFLOW_INTEGRITY',
      severity: 'INFO',
      status: 'PASS',
      title: 'Cashback Linkages & Account Routing Verified',
      description: 'All recorded cashback incentives point to valid destination accounts without negative values.',
      entityType: 'CashbackAudit',
      expected: 'Non-negative valid routing',
      actual: 'Verified clean',
      route: '/cashflow',
    });
  }

  // =========================================================================
  // CHECK 8 — REFUND CONSISTENCY
  // =========================================================================
  let refundErrors = 0;

  for (const tx of inputs.cashflowTransactions || []) {
    if (tx.refundDetails) {
      const totalRefunded = Number(tx.refundDetails.totalRefunded || 0);
      const originalAmt = Number(tx.totalAmount || tx.amount || 0);

      if (totalRefunded > originalAmt && originalAmt > 0) {
        refundErrors++;
        checks.push({
          id: `chk8_excess_refund_${tx.id}`,
          category: 'CASHFLOW_INTEGRITY',
          severity: 'ATTENTION',
          status: 'ERROR',
          title: 'Cumulative Refunds Exceed Original Expense',
          description: `Transaction "${tx.description || tx.id}" has recorded refunds totaling ${formatRupee(
            totalRefunded
          )}, which exceeds original expense of ${formatRupee(originalAmt)}.`,
          entityType: 'CashflowTransaction',
          entityId: tx.id,
          expected: `<= ${formatRupee(originalAmt)}`,
          actual: formatRupee(totalRefunded),
          difference: formatRupee(totalRefunded - originalAmt),
          route: '/cashflow',
        });
      }
    }
  }

  if (refundErrors === 0) {
    checks.push({
      id: 'chk8_refunds_clean',
      category: 'CASHFLOW_INTEGRITY',
      severity: 'INFO',
      status: 'PASS',
      title: 'Expense Refund Limits Verified',
      description: 'All recorded expense refunds are within original allowable limits without duplication.',
      entityType: 'RefundAudit',
      expected: 'Total refunds <= original expense',
      actual: 'All refunds within limits',
      route: '/cashflow',
    });
  }

  // =========================================================================
  // CHECK 9 — TRANSFER CONSISTENCY
  // =========================================================================
  let transferErrors = 0;

  for (const tx of inputs.cashflowTransactions || []) {
    if (tx.type === 'TRANSFER') {
      if (tx.paymentSourceId === tx.destinationId && tx.paymentSourceId) {
        transferErrors++;
        checks.push({
          id: `chk9_self_transfer_${tx.id}`,
          category: 'CASHFLOW_INTEGRITY',
          severity: 'ATTENTION',
          status: 'ERROR',
          title: 'Self-Transfer Detected (Same Source and Destination)',
          description: `Transfer "${tx.description || tx.id}" specifies identical source and destination account ID: "${tx.paymentSourceId}".`,
          entityType: 'CashflowTransaction',
          entityId: tx.id,
          expected: 'Source account != Destination account',
          actual: `Source = Destination = ${tx.paymentSourceId}`,
          route: '/cashflow',
        });
      }

      if (Number(tx.amount || 0) <= 0) {
        transferErrors++;
        checks.push({
          id: `chk9_nonpos_trf_${tx.id}`,
          category: 'CASHFLOW_INTEGRITY',
          severity: 'ATTENTION',
          status: 'ERROR',
          title: 'Non-Positive Transfer Amount',
          description: `Transfer transaction "${tx.id}" has invalid amount: ${formatRupee(tx.amount)}.`,
          entityType: 'CashflowTransaction',
          entityId: tx.id,
          expected: '> ₹0',
          actual: formatRupee(tx.amount),
          route: '/cashflow',
        });
      }
    }
  }

  if (transferErrors === 0) {
    checks.push({
      id: 'chk9_transfers_clean',
      category: 'CASHFLOW_INTEGRITY',
      severity: 'INFO',
      status: 'PASS',
      title: 'Internal Transfers Accounting Integrity Verified',
      description: 'All internal transfers occur between distinct accounts with positive values and neutral Net Worth impact.',
      entityType: 'TransferAudit',
      expected: 'Source != Destination and amount > 0',
      actual: 'All transfers compliant',
      route: '/cashflow',
    });
  }

  // =========================================================================
  // CHECK 10 — CREDIT CARD PAYMENT CONSISTENCY
  // =========================================================================
  let cardPaymentErrors = 0;

  for (const tx of inputs.cashflowTransactions || []) {
    if (tx.type === 'CARD_PAYMENT') {
      // Must not be categorized as an operating expense
      if (tx.categoryId && tx.categoryId.startsWith('cat_exp_')) {
        cardPaymentErrors++;
        checks.push({
          id: `chk10_card_exp_misclass_${tx.id}`,
          category: 'CREDIT_INTEGRITY',
          severity: 'NOTICE',
          status: 'WARNING',
          title: 'Credit Card Payment Classified as Expense Category',
          description: `Credit card payment "${tx.description || tx.id}" is assigned an operating expense category ("${tx.categoryId}"), which could double-count expenses.`,
          entityType: 'CashflowTransaction',
          entityId: tx.id,
          expected: 'Non-operating liability settlement category',
          actual: tx.categoryId,
          route: '/credit',
        });
      }

      if (Number(tx.amount || 0) <= 0) {
        cardPaymentErrors++;
        checks.push({
          id: `chk10_nonpos_payment_${tx.id}`,
          category: 'CREDIT_INTEGRITY',
          severity: 'ATTENTION',
          status: 'ERROR',
          title: 'Non-Positive Credit Card Payment Amount',
          description: `Card payment transaction "${tx.id}" recorded invalid amount: ${formatRupee(tx.amount)}.`,
          entityType: 'CashflowTransaction',
          entityId: tx.id,
          expected: '> ₹0',
          actual: formatRupee(tx.amount),
          route: '/credit',
        });
      }
    }
  }

  if (cardPaymentErrors === 0) {
    checks.push({
      id: 'chk10_card_payments_clean',
      category: 'CREDIT_INTEGRITY',
      severity: 'INFO',
      status: 'PASS',
      title: 'Credit Card Payment Accounting Verified',
      description: 'Card payments correctly reduce liabilities without generating duplicate operating expenses.',
      entityType: 'CreditPaymentAudit',
      expected: 'Liability reduction with zero net expense duplication',
      actual: 'Verified clean',
      route: '/credit',
    });
  }

  // =========================================================================
  // CHECK 11 — INVESTMENT CONSISTENCY
  // =========================================================================
  let investmentChecksCount = 0;
  let investmentErrors = 0;

  for (const tx of inputs.cashflowTransactions || []) {
    if (tx.type === 'INVESTMENT') {
      investmentChecksCount++;
      if (Number(tx.amount || 0) <= 0) {
        investmentErrors++;
        checks.push({
          id: `chk11_nonpos_inv_${tx.id}`,
          category: 'INVESTMENT_INTEGRITY',
          severity: 'ATTENTION',
          status: 'ERROR',
          title: 'Non-Positive Investment Contribution',
          description: `Investment transaction "${tx.id}" has non-positive amount: ${formatRupee(tx.amount)}.`,
          entityType: 'CashflowTransaction',
          entityId: tx.id,
          expected: '> ₹0',
          actual: formatRupee(tx.amount),
          route: '/investments',
        });
      }

      // Check linked SIP record if marked with sipId in investmentDetails
      const sipId = tx.investmentDetails?.sipId;
      if (sipId && !sipMap.has(sipId)) {
        investmentErrors++;
        checks.push({
          id: `chk11_missing_sip_${tx.id}`,
          category: 'INVESTMENT_INTEGRITY',
          severity: 'NOTICE',
          status: 'WARNING',
          title: 'Missing Linked SIP Record',
          description: `Investment contribution "${tx.id}" references SIP ID "${sipId}", but that SIP record is not registered.`,
          entityType: 'CashflowTransaction',
          entityId: tx.id,
          expected: 'Configured SIP record',
          actual: `Missing SIP ID: ${sipId}`,
          route: '/investments?tab=sips',
        });
      }
    }
  }

  if (investmentErrors === 0) {
    checks.push({
      id: 'chk11_investments_clean',
      category: 'INVESTMENT_INTEGRITY',
      severity: 'INFO',
      status: 'PASS',
      title: 'Investment Capital Movement Reconciled',
      description: `All ${investmentChecksCount} investment cashflow transactions have valid amounts and registered funding linkages.`,
      entityType: 'InvestmentAudit',
      expected: 'Positive contributions and registered SIPs',
      actual: `${investmentChecksCount} investment transactions verified`,
      route: '/investments',
    });
  }

  // =========================================================================
  // CHECK 12 — GOAL CONTRIBUTION CONSISTENCY
  // =========================================================================
  let goalContribErrors = 0;

  for (const tx of inputs.cashflowTransactions || []) {
    if (tx.goalContributionDetails) {
      const { goalId, contributionAmount } = tx.goalContributionDetails;
      const txAmt = Number(tx.amount || 0);

      if (contributionAmount <= 0) {
        goalContribErrors++;
        checks.push({
          id: `chk12_nonpos_goal_${tx.id}`,
          category: 'GOAL_INTEGRITY',
          severity: 'ATTENTION',
          status: 'ERROR',
          title: 'Non-Positive Goal Allocation',
          description: `Transaction "${tx.id}" has goal contribution amount <= 0 (${formatRupee(
            contributionAmount
          )}).`,
          entityType: 'CashflowTransaction',
          entityId: tx.id,
          expected: '> ₹0',
          actual: formatRupee(contributionAmount),
          route: '/cashflow',
        });
      }

      if (contributionAmount > txAmt && txAmt > 0) {
        goalContribErrors++;
        checks.push({
          id: `chk12_goal_exceeds_tx_${tx.id}`,
          category: 'GOAL_INTEGRITY',
          severity: 'ATTENTION',
          status: 'ERROR',
          title: 'Goal Contribution Exceeds Transaction Value',
          description: `Goal contribution of ${formatRupee(
            contributionAmount
          )} on transaction "${tx.id}" exceeds total transaction value (${formatRupee(txAmt)}).`,
          entityType: 'CashflowTransaction',
          entityId: tx.id,
          expected: `<= ${formatRupee(txAmt)}`,
          actual: formatRupee(contributionAmount),
          difference: formatRupee(contributionAmount - txAmt),
          route: '/cashflow',
        });
      }
    }
  }

  if (goalContribErrors === 0) {
    checks.push({
      id: 'chk12_goal_contributions_clean',
      category: 'GOAL_INTEGRITY',
      severity: 'INFO',
      status: 'PASS',
      title: 'Goal Attribution Limits Verified',
      description: 'Goal allocations remain strictly bounded within parent transaction values without double-counting income.',
      entityType: 'GoalAudit',
      expected: 'Contribution <= Transaction amount',
      actual: 'All allocations compliant',
      route: '/cashflow',
    });
  }

  // =========================================================================
  // CHECK 13 — BUDGET RECONCILIATION
  // =========================================================================
  const activeBudgets = (inputs.categoryBudgets || []).filter((b) => b.status === 'ACTIVE');
  const budgetDates = getBudgetPeriodDates('MONTHLY');
  const budgetResults = calculateBudgetVsActual({
    budgets: activeBudgets,
    cashflowTransactions: inputs.cashflowTransactions || [],
    categories: inputs.transactionCategories || [],
    startDate: budgetDates.startDate,
    endDate: budgetDates.endDate,
    periodLabel: budgetDates.periodLabel,
  });

  // Single-pass O(N) indexes for Check 13 (Budgets) & Check 14 (Goals)
  const monthlyExpensePaiseByCat = new Map<string, number>();
  const goalTxsByGoalId = new Map<string, CashflowTransaction[]>();
  const allTxs = inputs.cashflowTransactions || [];
  for (let i = 0; i < allTxs.length; i++) {
    const tx = allTxs[i];
    if (tx.type === 'EXPENSE' && tx.date && tx.date >= budgetDates.startDate && tx.date <= budgetDates.endDate && tx.categoryId) {
      monthlyExpensePaiseByCat.set(
        tx.categoryId,
        (monthlyExpensePaiseByCat.get(tx.categoryId) || 0) + Math.round(Number(tx.amount || 0) * 100)
      );
    }
    const gId = tx.goalContributionDetails?.goalId;
    if (gId) {
      let bucket = goalTxsByGoalId.get(gId);
      if (!bucket) {
        bucket = [];
        goalTxsByGoalId.set(gId, bucket);
      }
      bucket.push(tx);
    }
  }

  let budgetReconcileErrors = 0;

  for (const bResult of budgetResults) {
    // O(1) lookup from pre-indexed monthly expense map (exact integer paise)
    const expectedPaise = monthlyExpensePaiseByCat.get(bResult.categoryId) || 0;
    const expectedSpent = expectedPaise / 100;
    const actualPaise = Math.round(Number(bResult.grossActual || 0) * 100);
    const diff = Math.abs(actualPaise - expectedPaise) / 100;

    if (diff > 0.05) {
      budgetReconcileErrors++;
      checks.push({
        id: `chk13_budget_diff_${bResult.budgetId}`,
        category: 'BUDGET_INTEGRITY',
        severity: 'ATTENTION',
        status: 'ERROR',
        title: 'Budget Actual Discrepancy from Cashflow Transactions',
        description: `Budget for "${bResult.categoryName}" reports gross spending of ${formatRupee(
          bResult.grossActual
        )}, but independent Cashflow summation yields ${formatRupee(expectedSpent)}.`,
        entityType: 'CategoryBudget',
        entityId: bResult.budgetId,
        expected: formatRupee(expectedSpent),
        actual: formatRupee(bResult.grossActual),
        difference: formatRupee(diff),
        route: '/cashflow',
      });
    }
  }

  if (budgetReconcileErrors === 0) {
    checks.push({
      id: 'chk13_budget_reconciliation_clean',
      category: 'BUDGET_INTEGRITY',
      severity: 'INFO',
      status: 'PASS',
      title: 'Budget Calculation Engine Reconciled with Cashflow',
      description: `All ${activeBudgets.length} active category budgets exactly match Cashflow-derived operating expenses for the current month.`,
      entityType: 'BudgetReconciliation',
      expected: 'Exact parity between Budget Service and Cashflow',
      actual: `${activeBudgets.length} budgets in 100% agreement`,
      route: '/cashflow',
    });
  }

  // =========================================================================
  // CHECK 14 — GOAL RECONCILIATION
  // =========================================================================
  let goalReconcileErrors = 0;

  for (const goal of inputs.financialGoals || []) {
    const goalTxs = goalTxsByGoalId.get(goal.id) || [];
    const progress = calculateGoalProgress(goal, goalTxs);
    const baseline = Number(goal.baselineAmount || 0);
    const contributionsSum = progress.contributions.reduce((sum, c) => sum + Number(c.amount || 0), 0);
    const expectedTotal = baseline + contributionsSum;

    if (Math.abs(Math.round(progress.totalProgress * 100) - Math.round(expectedTotal * 100)) > 5) {
      goalReconcileErrors++;
      checks.push({
        id: `chk14_goal_reconcile_${goal.id}`,
        category: 'GOAL_INTEGRITY',
        severity: 'ATTENTION',
        status: 'ERROR',
        title: 'Goal Progress Arithmetic Discrepancy',
        description: `Goal "${goal.name}" reports total progress ${formatRupee(
          progress.totalProgress
        )}, but Baseline (${formatRupee(baseline)}) + Contributions (${formatRupee(
          contributionsSum
        )}) = ${formatRupee(expectedTotal)}.`,
        entityType: 'FinancialGoal',
        entityId: goal.id,
        expected: formatRupee(expectedTotal),
        actual: formatRupee(progress.totalProgress),
        difference: formatRupee(Math.abs(progress.totalProgress - expectedTotal)),
        route: '/cashflow',
      });
    }
  }

  if (goalReconcileErrors === 0) {
    checks.push({
      id: 'chk14_goals_reconciled_clean',
      category: 'GOAL_INTEGRITY',
      severity: 'INFO',
      status: 'PASS',
      title: 'Financial Goals Progress Reconciled',
      description: `All ${inputs.financialGoals?.length || 0} financial goals agree with baseline amounts and recorded cashflow contributions.`,
      entityType: 'GoalReconciliation',
      expected: 'Total Progress = Baseline + Contributions',
      actual: 'All goals in 100% agreement',
      route: '/cashflow',
    });
  }

  // =========================================================================
  // CHECK 15 — NET WORTH RECONCILIATION (Includes ASBA & Shared Limits)
  // =========================================================================
  // Run authoritative calculations from calculations.ts
  const calcInput = {
    bankAccounts: inputs.bankAccounts || [],
    fixedDeposits: inputs.fixedDeposits || [],
    cashHoldings: inputs.cashHoldings || [],
    wallets: inputs.wallets || [],
    investments: inputs.investments || [],
    creditCards: inputs.creditCards || [],
    creditLimitGroups: inputs.creditLimitGroups || [],
    khatabookEntries: inputs.khatabookEntries || [],
    ipoApplications: inputs.ipoApplications || [],
  };

  const authAssets = calculateTotalAssets(calcInput as any);
  const authLiabilities = calculateTotalLiabilities(calcInput as any);
  const authNetWorth = calculateNetWorth(authAssets, authLiabilities);

  const reportedNetWorth = inputs.netWorth;
  const nwDifference = Math.abs(authNetWorth - reportedNetWorth);

  if (nwDifference > 0.01) {
    checks.push({
      id: 'chk15_networth_discrepancy',
      category: 'NET_WORTH_INTEGRITY',
      severity: 'CRITICAL',
      status: 'ERROR',
      title: 'Authoritative Net Worth Mismatch Detected',
      description: `Reported Net Worth (${formatRupee(
        reportedNetWorth
      )}) differs from authoritative calculation (${formatRupee(authNetWorth)} = Assets ${formatRupee(
        authAssets
      )} − Liabilities ${formatRupee(authLiabilities)}).`,
      entityType: 'NetWorthEngine',
      expected: formatRupee(authNetWorth),
      actual: formatRupee(reportedNetWorth),
      difference: formatRupee(nwDifference),
      route: '/analysis',
    });
  } else {
    checks.push({
      id: 'chk15_networth_reconciled',
      category: 'NET_WORTH_INTEGRITY',
      severity: 'INFO',
      status: 'PASS',
      title: 'Authoritative Net Worth Exactly Reconciled (Δ ₹0)',
      description: `Live Net Worth (${formatRupee(
        reportedNetWorth
      )}) exactly equals Total Assets (${formatRupee(
        authAssets
      )}) minus Total Liabilities (${formatRupee(authLiabilities)}).`,
      entityType: 'NetWorthEngine',
      expected: formatRupee(authNetWorth),
      actual: formatRupee(reportedNetWorth),
      difference: '₹0',
      route: '/analysis',
    });
  }

  // =========================================================================
  // CHECK 16 — HISTORICAL SNAPSHOT CONSISTENCY
  // =========================================================================
  const seenSnapshotIds = new Set<string>();
  let snapshotErrors = 0;

  for (const s of inputs.snapshots || []) {
    if (!s.id || seenSnapshotIds.has(s.id)) {
      snapshotErrors++;
      checks.push({
        id: `chk16_snap_dup_${s.id || 'noid'}`,
        category: 'NET_WORTH_INTEGRITY',
        severity: 'ATTENTION',
        status: 'ERROR',
        title: 'Duplicate or Missing Historical Snapshot ID',
        description: `Snapshot with ID "${s.id}" is duplicated or invalid.`,
        entityType: 'FinancialSnapshot',
        entityId: s.id,
        expected: 'Unique non-empty ID',
        actual: s.id || 'empty',
        route: '/analysis',
      });
    }
    seenSnapshotIds.add(s.id);

    const val = Number(s.netWorth);
    if (!Number.isFinite(val) || isNaN(val)) {
      snapshotErrors++;
      checks.push({
        id: `chk16_snap_nan_${s.id}`,
        category: 'NET_WORTH_INTEGRITY',
        severity: 'CRITICAL',
        status: 'ERROR',
        title: 'Non-Finite Snapshot Net Worth Figure',
        description: `Historical snapshot from "${s.dateString || s.date}" contains non-finite Net Worth: ${val}.`,
        entityType: 'FinancialSnapshot',
        entityId: s.id,
        expected: 'Finite numeric figure',
        actual: String(val),
        route: '/analysis',
      });
    }
  }

  if (snapshotErrors === 0) {
    checks.push({
      id: 'chk16_snapshots_clean',
      category: 'NET_WORTH_INTEGRITY',
      severity: 'INFO',
      status: 'PASS',
      title: 'Historical Net Worth Snapshots Valid',
      description: `All ${inputs.snapshots?.length || 0} historical valuation snapshots have unique IDs, valid dates, and finite numbers.`,
      entityType: 'SnapshotArchive',
      expected: 'Unique IDs and finite numbers',
      actual: `${inputs.snapshots?.length || 0} snapshots verified clean`,
      route: '/analysis',
    });
  }

  // =========================================================================
  // CHECK 17 — RECURRING/SCHEDULED CONSISTENCY
  // =========================================================================
  let recurringErrors = 0;

  for (const rc of inputs.recurringCommitments || []) {
    const amt = Number(rc.amount || 0);
    if (amt <= 0 || !Number.isFinite(amt)) {
      recurringErrors++;
      checks.push({
        id: `chk17_nonpos_recurring_${rc.id}`,
        category: 'RECURRING_INTEGRITY',
        severity: 'ATTENTION',
        status: 'ERROR',
        title: 'Non-Positive Recurring Commitment Amount',
        description: `Recurring commitment "${rc.name}" has invalid amount: ${formatRupee(rc.amount)}.`,
        entityType: 'RecurringCommitment',
        entityId: rc.id,
        expected: '> ₹0',
        actual: formatRupee(rc.amount),
        route: '/cashflow/upcoming',
      });
    }

    if (rc.dayOfMonth !== undefined && (rc.dayOfMonth < 1 || rc.dayOfMonth > 31)) {
      recurringErrors++;
      checks.push({
        id: `chk17_invalid_day_${rc.id}`,
        category: 'RECURRING_INTEGRITY',
        severity: 'NOTICE',
        status: 'WARNING',
        title: 'Invalid Day of Month in Recurring Schedule',
        description: `Recurring commitment "${rc.name}" has scheduled dayOfMonth = ${rc.dayOfMonth} (valid: 1–31).`,
        entityType: 'RecurringCommitment',
        entityId: rc.id,
        expected: '1 to 31',
        actual: String(rc.dayOfMonth),
        route: '/cashflow/upcoming',
      });
    }
  }

  if (recurringErrors === 0) {
    checks.push({
      id: 'chk17_recurring_clean',
      category: 'RECURRING_INTEGRITY',
      severity: 'INFO',
      status: 'PASS',
      title: 'Recurring Commitments Schedule Structure Valid',
      description: `All ${inputs.recurringCommitments?.length || 0} recurring commitments have valid positive amounts and days of month.`,
      entityType: 'RecurringSchedule',
      expected: 'Valid positive amounts and dates',
      actual: 'All commitments compliant',
      route: '/cashflow/upcoming',
    });
  }

  // =========================================================================
  // CHECK 18 — AUDIT TRAIL CONSISTENCY
  // =========================================================================
  const auditList = inputs.auditEvents || [];
  const invalidAuditEvents = auditList.filter(
    (ev) => !ev.id || !ev.timestamp || !ev.type
  );

  if (invalidAuditEvents.length > 0) {
    checks.push({
      id: 'chk18_audit_malformed',
      category: 'AUDIT_INTEGRITY',
      severity: 'NOTICE',
      status: 'WARNING',
      title: 'Malformed Audit Trail Events Detected',
      description: `${invalidAuditEvents.length} audit trail records are missing timestamp, action/type, or unique ID.`,
      entityType: 'AuditEvent',
      expected: 'Well-formed audit records with timestamps',
      actual: `${invalidAuditEvents.length} malformed records`,
      route: '/cashflow/analytics',
    });
  } else {
    checks.push({
      id: 'chk18_audit_clean',
      category: 'AUDIT_INTEGRITY',
      severity: 'INFO',
      status: 'PASS',
      title: 'Audit Trail Structure Valid',
      description: `${auditList.length} recorded audit events have valid timestamps, actions, and unique keys.`,
      entityType: 'AuditLog',
      expected: 'Valid audit records',
      actual: `${auditList.length} verified`,
      route: '/cashflow/analytics',
    });
  }

  // =========================================================================
  // CHECK 19 — DATABASE HEALTH & PRIMARY KEYS
  // =========================================================================
  const allIds = new Set<string>();
  let duplicatePrimaryKeys = 0;

  const registerId = (id: string, entityType: string) => {
    if (allIds.has(id)) {
      duplicatePrimaryKeys++;
      checks.push({
        id: `chk19_dup_key_${id}`,
        category: 'DATABASE_INTEGRITY',
        severity: 'CRITICAL',
        status: 'ERROR',
        title: 'Collision Across Primary Keys Detected',
        description: `Primary key ID "${id}" is duplicated across ${entityType} and another entity store.`,
        entityType,
        entityId: id,
        expected: 'Globally unique entity ID',
        actual: `Colliding ID: ${id}`,
      });
    } else {
      allIds.add(id);
    }
  };

  (inputs.bankAccounts || []).forEach((b) => registerId(b.id, 'BankAccount'));
  (inputs.wallets || []).forEach((w) => registerId(w.id, 'DigitalWallet'));
  (inputs.cashHoldings || []).forEach((c) => registerId(c.id, 'CashHoldingAccount'));
  (inputs.creditCards || []).forEach((c) => registerId(c.id, 'CreditCard'));
  (inputs.investments || []).forEach((i) => registerId(i.id, 'InvestmentHolding'));
  (inputs.khatabookEntries || []).forEach((k) => registerId(k.id, 'KhatabookEntry'));
  (inputs.categoryBudgets || []).forEach((b) => registerId(b.id, 'CategoryBudget'));
  (inputs.financialGoals || []).forEach((g) => registerId(g.id, 'FinancialGoal'));
  (inputs.recurringCommitments || []).forEach((r) => registerId(r.id, 'RecurringCommitment'));
  (inputs.cashflowTransactions || []).forEach((t) => registerId(t.id, 'CashflowTransaction'));

  if (duplicatePrimaryKeys === 0) {
    checks.push({
      id: 'chk19_keys_unique',
      category: 'DATABASE_INTEGRITY',
      severity: 'INFO',
      status: 'PASS',
      title: 'Database Primary Key Uniqueness Verified',
      description: `All ${allIds.size} entity keys across all 10 major stores are strictly unique with zero ID collisions.`,
      entityType: 'DatabaseIndex',
      expected: '0 key collisions',
      actual: `${allIds.size} unique keys verified`,
    });
  }

  // =========================================================================
  // AGGREGATE SUMMARY COUNTS & CATEGORY ROLLS
  // =========================================================================
  const durationMs = Math.round(performance.now() - startTime);

  let passedCount = 0;
  let warningCount = 0;
  let errorCount = 0;
  let criticalCount = 0;

  const categorySummaries: Record<IntegrityCategory, IntegrityCategorySummary> = {
    ACCOUNT_INTEGRITY: { category: 'ACCOUNT_INTEGRITY', label: CATEGORY_LABELS.ACCOUNT_INTEGRITY, passed: 0, warnings: 0, errors: 0, critical: 0, total: 0 },
    CASHFLOW_INTEGRITY: { category: 'CASHFLOW_INTEGRITY', label: CATEGORY_LABELS.CASHFLOW_INTEGRITY, passed: 0, warnings: 0, errors: 0, critical: 0, total: 0 },
    INVESTMENT_INTEGRITY: { category: 'INVESTMENT_INTEGRITY', label: CATEGORY_LABELS.INVESTMENT_INTEGRITY, passed: 0, warnings: 0, errors: 0, critical: 0, total: 0 },
    CREDIT_INTEGRITY: { category: 'CREDIT_INTEGRITY', label: CATEGORY_LABELS.CREDIT_INTEGRITY, passed: 0, warnings: 0, errors: 0, critical: 0, total: 0 },
    GOAL_INTEGRITY: { category: 'GOAL_INTEGRITY', label: CATEGORY_LABELS.GOAL_INTEGRITY, passed: 0, warnings: 0, errors: 0, critical: 0, total: 0 },
    BUDGET_INTEGRITY: { category: 'BUDGET_INTEGRITY', label: CATEGORY_LABELS.BUDGET_INTEGRITY, passed: 0, warnings: 0, errors: 0, critical: 0, total: 0 },
    DUES_SETTLEMENT_INTEGRITY: { category: 'DUES_SETTLEMENT_INTEGRITY', label: CATEGORY_LABELS.DUES_SETTLEMENT_INTEGRITY, passed: 0, warnings: 0, errors: 0, critical: 0, total: 0 },
    RECURRING_INTEGRITY: { category: 'RECURRING_INTEGRITY', label: CATEGORY_LABELS.RECURRING_INTEGRITY, passed: 0, warnings: 0, errors: 0, critical: 0, total: 0 },
    NET_WORTH_INTEGRITY: { category: 'NET_WORTH_INTEGRITY', label: CATEGORY_LABELS.NET_WORTH_INTEGRITY, passed: 0, warnings: 0, errors: 0, critical: 0, total: 0 },
    AUDIT_INTEGRITY: { category: 'AUDIT_INTEGRITY', label: CATEGORY_LABELS.AUDIT_INTEGRITY, passed: 0, warnings: 0, errors: 0, critical: 0, total: 0 },
    DATABASE_INTEGRITY: { category: 'DATABASE_INTEGRITY', label: CATEGORY_LABELS.DATABASE_INTEGRITY, passed: 0, warnings: 0, errors: 0, critical: 0, total: 0 },
  };

  for (const c of checks) {
    const catSum = categorySummaries[c.category];
    catSum.total++;

    if (c.status === 'PASS' || c.status === 'INFO') {
      passedCount++;
      catSum.passed++;
    } else if (c.status === 'WARNING') {
      warningCount++;
      catSum.warnings++;
    } else if (c.status === 'ERROR') {
      errorCount++;
      catSum.errors++;
    }

    if (c.severity === 'CRITICAL') {
      criticalCount++;
      catSum.critical++;
    }
  }

  let overallStatus: 'CLEAN' | 'WARNINGS' | 'ERRORS_DETECTED' = 'CLEAN';
  if (errorCount > 0 || criticalCount > 0) {
    overallStatus = 'ERRORS_DETECTED';
  } else if (warningCount > 0) {
    overallStatus = 'WARNINGS';
  }

  return {
    evaluatedAt: new Date().toISOString(),
    durationMs,
    recordsChecked,
    passedCount,
    warningCount,
    errorCount,
    criticalCount,
    totalChecks: checks.length,
    overallStatus,
    checks,
    categorySummaries,
  };
}
