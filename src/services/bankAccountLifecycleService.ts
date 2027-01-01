/**
 * AFINITY — BANK 01: Complete Bank Account Lifecycle & Protected Deletion Service
 *
 * Single authoritative service for:
 * - Normalized bank account lifecycle states ('active' | 'inactive' | 'closed')
 * - Owned Net Worth eligibility (active + inactive) vs operational funding eligibility (active only)
 * - Live IndexedDB dependency inspection (Cashflow, Transfers, FDs, Credit Cards, Payments, SIPs, Recurring, IPO/ASBA)
 * - Atomic mutation-locked Deactivate, Reactivate, Close/Archive, Reopen, and Protected Delete workflows
 * - Strict zero-balance closure & dependency checks (never silently erases money or creates artificial income/expense)
 */

import { db } from './db';
import { runWithVaultMutationLock } from '../utils/appSafety';
import type {
  BankAccount,
  CashflowTransaction,
  CreditCard,
  FixedDepositAccount,
  InternalTransferRecord,
  IPOApplication,
  RecurringCommitment,
  SIPRecord,
} from '../types';

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${rand}`;
}

export type NormalizedBankStatus = 'active' | 'inactive' | 'closed';

export function normalizeBankStatus(status?: string | null): NormalizedBankStatus {
  const s = (status || 'active').toString().trim().toLowerCase();
  if (s === 'inactive' || s === 'deactivated' || s === 'paused') return 'inactive';
  if (s === 'closed' || s === 'archived') return 'closed';
  return 'active';
}

export function getBankStatusLabel(status?: string | null): string {
  const norm = normalizeBankStatus(status);
  if (norm === 'inactive') return 'Inactive';
  if (norm === 'closed') return 'Closed';
  return 'Active';
}

/**
 * Owned Net Worth eligibility: active AND inactive accounts count toward Total Assets / Liabilities / Net Worth
 * unless explicitly excluded via `includeInNetWorth === false`.
 * Closed/archived accounts are excluded (they must be ₹0 on closure).
 */
export function isBankAccountNetWorthEligible(account?: Pick<BankAccount, 'status' | 'includeInNetWorth'> | null): boolean {
  if (!account) return false;
  if (account.includeInNetWorth === false) return false;
  const norm = normalizeBankStatus(account.status);
  return norm === 'active' || norm === 'inactive';
}

/**
 * Operational eligibility: ONLY active accounts may be used for ordinary new financial activity
 * (income, expenses, auto-pay, SIP mandates, recurring commitments, IPO funding).
 */
export function isBankAccountOperational(account?: Pick<BankAccount, 'status'> | null): boolean {
  if (!account) return false;
  return normalizeBankStatus(account.status) === 'active';
}

export function getMaskedBankIdentifier(account?: Pick<BankAccount, 'accountNumberMasked' | 'last4'> | null): string {
  if (!account) return '••••';
  if (account.accountNumberMasked) return account.accountNumberMasked;
  if (account.last4) return `•••• ${account.last4}`;
  return '••••';
}

function roundMoney(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export interface BankAccountDependencyItem {
  id: string;
  label: string;
  type:
    | 'credit_card_autopay'
    | 'credit_card_settlement'
    | 'sip'
    | 'recurring'
    | 'ipo_asba'
    | 'fixed_deposit'
    | 'cashflow'
    | 'transfer'
    | 'credit_card_payment';
  isActiveBlocking: boolean;
  amount?: number;
  detail?: string;
}

export interface BankAccountDependencyReport {
  accountId: string;
  accountName: string;
  maskedIdentifier: string;
  status: NormalizedBankStatus;
  balance: number;
  isPositiveBalance: boolean;
  isNegativeBalance: boolean;
  isZeroBalance: boolean;
  counts: {
    cashflowTotal: number;
    cashflowLinked: number;
    transfersTotal: number;
    fixedDepositsActive: number;
    fixedDepositsTotal: number;
    creditCardsAutoPayActive: number;
    creditCardsLinkedTotal: number;
    creditCardPaymentsTotal: number;
    sipsActive: number;
    sipsTotal: number;
    recurringActive: number;
    recurringTotal: number;
    iposActiveAsba: number;
    iposTotal: number;
    ipoBlockedAmount: number;
    balanceHistoryCount: number;
  };
  activeBlockingItems: BankAccountDependencyItem[];
  canDeactivate: boolean;
  blockingDeactivationReasons: string[];
  canClose: boolean;
  blockingClosureReasons: string[];
  canDelete: boolean;
  blockingDeletionReasons: string[];
  recommendedAction: 'deactivate' | 'close' | 'transfer_then_close' | 'settle_overdraft' | 'resolve_dependencies' | 'delete';
  manualReactivationReminders: string[];
}

function getIpoBlockedAmt(ipo: IPOApplication): number {
  if (ipo.blockedAmount !== undefined && Number(ipo.blockedAmount) > 0) return Number(ipo.blockedAmount);
  if (ipo.applicationAmount !== undefined && Number(ipo.applicationAmount) > 0) return Number(ipo.applicationAmount);
  return Number(ipo.lotsApplied || 1) * Number(ipo.sharesPerLot || 1) * Number(ipo.bidPrice || 0);
}

function isIpoPendingAsba(ipo: IPOApplication): boolean {
  const st = (ipo.ipoStatus || 'applied').toString().toLowerCase();
  return st === 'applied' || st === 'blocked';
}

function isCardActive(card: CreditCard): boolean {
  const st = (card.status || 'active').toString().toLowerCase();
  return st !== 'archived' && st !== 'closed';
}

function isFdActive(fd: FixedDepositAccount): boolean {
  const st = (fd.status || 'active').toString().toLowerCase();
  const fSt = (fd.fdStatus || 'active').toString().toLowerCase();
  return st === 'active' && fSt === 'active';
}

function isSipActive(sip: SIPRecord): boolean {
  const st = (sip.status || 'active').toString().toLowerCase();
  const sipSt = (sip.sipStatus || 'active').toString().toLowerCase();
  return st !== 'archived' && st !== 'closed' && sipSt === 'active';
}

function isRecurringActive(rec: RecurringCommitment): boolean {
  const st = (rec.status || 'ACTIVE').toString().toUpperCase();
  return st === 'ACTIVE';
}

function isTransferReferencingAccount(t: InternalTransferRecord, accountId: string): boolean {
  const raw = t as any;
  return (
    (t.fromEntityType === 'bank' && t.fromEntityId === accountId) ||
    (t.toEntityType === 'bank' && t.toEntityId === accountId) ||
    raw.fromAccountId === accountId ||
    raw.toAccountId === accountId ||
    raw.sourceId === accountId ||
    raw.destinationId === accountId
  );
}

function isCashflowReferencingAccount(tx: CashflowTransaction, accountId: string): boolean {
  return (
    (tx.paymentSourceType === 'bank' && tx.paymentSourceId === accountId) ||
    (tx.destinationType === 'bank' && tx.destinationId === accountId)
  );
}

function isRecurringReferencingAccount(rec: RecurringCommitment, accountId: string): boolean {
  const r = rec as any;
  return (
    (rec.sourceType === 'bank' && rec.sourceId === accountId) ||
    (rec.destinationType === 'bank' && rec.destinationId === accountId) ||
    (r.paymentSourceType === 'bank' && r.paymentSourceId === accountId) ||
    r.sourceAccountId === accountId ||
    r.bankAccountId === accountId ||
    r.paymentBankAccountId === accountId
  );
}

/**
 * Pure dependency analyzer (also reused directly inside atomic transactions and benchmarks).
 */
export function buildBankAccountDependencyReportFromSnapshots(
  account: BankAccount,
  data: {
    cashflowTransactions: CashflowTransaction[];
    transfers: InternalTransferRecord[];
    fixedDeposits: FixedDepositAccount[];
    creditCards: CreditCard[];
    creditCardPayments: any[];
    sips: SIPRecord[];
    recurringCommitments: RecurringCommitment[];
    ipoApplications: IPOApplication[];
    balanceHistoryCount?: number;
  }
): BankAccountDependencyReport {
  const accountId = account.id;
  const status = normalizeBankStatus(account.status);
  const balance = roundMoney(Number(account.balance || 0));
  const isPositiveBalance = balance > 0;
  const isNegativeBalance = balance < 0;
  const isZeroBalance = Math.abs(balance) < 0.005;

  const activeBlockingItems: BankAccountDependencyItem[] = [];
  const manualReactivationReminders: string[] = [];

  // Cashflow references
  const cfMatches = (data.cashflowTransactions || []).filter((tx) => isCashflowReferencingAccount(tx, accountId));
  const cfLinked = cfMatches.filter((tx) => tx.balanceImpactMode !== 'TRACKING_ONLY');

  // Transfers
  const transferMatches = (data.transfers || []).filter((t) => isTransferReferencingAccount(t, accountId));

  // Fixed Deposits
  const fdMatches = (data.fixedDeposits || []).filter((fd) => fd.linkedAccountId === accountId);
  const activeFds = fdMatches.filter(isFdActive);
  for (const fd of activeFds) {
    activeBlockingItems.push({
      id: fd.id,
      label: fd.name || 'Fixed Deposit',
      type: 'fixed_deposit',
      isActiveBlocking: true,
      amount: Number(fd.estimatedCurrentValue ?? fd.principal ?? fd.balance ?? 0),
      detail: 'Active Fixed Deposit linked to this account',
    });
  }

  // Credit Cards (settlement assignment & auto-pay)
  const cardMatches = (data.creditCards || []).filter((c) => c.paymentBankAccountId === accountId);
  const activeCardsLinked = cardMatches.filter(isCardActive);
  const activeAutoPayCards = activeCardsLinked.filter((c) => Boolean(c.autoPay || c.isAutoPayEnabled));
  for (const card of activeCardsLinked) {
    const isAuto = Boolean(card.autoPay || card.isAutoPayEnabled);
    activeBlockingItems.push({
      id: card.id,
      label: card.cardName || card.name || 'Credit Card',
      type: isAuto ? 'credit_card_autopay' : 'credit_card_settlement',
      isActiveBlocking: true,
      amount: Number(card.outstanding ?? card.outstandingBalance ?? 0),
      detail: isAuto
        ? 'Active credit card auto-pay linked to this account'
        : 'Assigned as credit card settlement account',
    });
    manualReactivationReminders.push(`Review payment bank setting for ${card.cardName || card.name}`);
  }

  // Credit Card Payments (historical)
  const ccPaymentMatches = (data.creditCardPayments || []).filter(
    (p) =>
      p.bankAccountId === accountId ||
      p.sourceAccountId === accountId ||
      (p.paymentSourceType === 'bank' && p.paymentSourceId === accountId)
  );

  // SIP Mandates
  const sipMatches = (data.sips || []).filter((s) => s.bankAccountId === accountId);
  const activeSips = sipMatches.filter(isSipActive);
  for (const sip of activeSips) {
    activeBlockingItems.push({
      id: sip.id,
      label: sip.fundName || sip.name || 'SIP Mandate',
      type: 'sip',
      isActiveBlocking: true,
      amount: Number(sip.amount || 0),
      detail: 'Active SIP debit linked to this account',
    });
    manualReactivationReminders.push(`Resume or re-link SIP mandate: ${sip.fundName || sip.name}`);
  }
  if (sipMatches.length > activeSips.length) {
    manualReactivationReminders.push(
      `${sipMatches.length - activeSips.length} stopped/historical SIP mandate(s) reference this account`
    );
  }

  // Recurring Commitments
  const recMatches = (data.recurringCommitments || []).filter((r) => isRecurringReferencingAccount(r, accountId));
  const activeRecs = recMatches.filter(isRecurringActive);
  for (const rec of activeRecs) {
    activeBlockingItems.push({
      id: rec.id,
      label: rec.name || 'Recurring Commitment',
      type: 'recurring',
      isActiveBlocking: true,
      amount: Number(rec.amount || 0),
      detail: 'Active recurring commitment linked to this account',
    });
    manualReactivationReminders.push(`Review recurring commitment: ${rec.name}`);
  }

  // IPO / ASBA Liens
  const ipoMatches = (data.ipoApplications || []).filter((ipo) => ipo.bankAccountId === accountId);
  const activeAsbaIpos = ipoMatches.filter(isIpoPendingAsba);
  const ipoBlockedAmount = activeAsbaIpos.reduce((sum, ipo) => sum + getIpoBlockedAmt(ipo), 0);
  for (const ipo of activeAsbaIpos) {
    activeBlockingItems.push({
      id: ipo.id,
      label: ipo.companyName || (ipo as any).name || 'IPO Application',
      type: 'ipo_asba',
      isActiveBlocking: true,
      amount: getIpoBlockedAmt(ipo),
      detail: 'Unresolved IPO ASBA lien blocking funds',
    });
  }

  // ── Deactivation checks ──
  const blockingDeactivationReasons: string[] = [];
  if (activeAutoPayCards.length > 0) {
    blockingDeactivationReasons.push(
      `${activeAutoPayCards.length} active credit card auto-pay mandate(s) debit this account`
    );
  }
  if (activeCardsLinked.length > activeAutoPayCards.length) {
    blockingDeactivationReasons.push(
      `${activeCardsLinked.length - activeAutoPayCards.length} active credit card(s) use this as settlement account`
    );
  }
  if (activeSips.length > 0) {
    blockingDeactivationReasons.push(`${activeSips.length} active SIP mandate(s) debit this account`);
  }
  if (activeRecs.length > 0) {
    blockingDeactivationReasons.push(`${activeRecs.length} active recurring commitment(s) use this account`);
  }
  if (activeAsbaIpos.length > 0) {
    blockingDeactivationReasons.push(`${activeAsbaIpos.length} unresolved IPO ASBA lien(s) hold funds on this account`);
  }

  // ── Closure checks ──
  const blockingClosureReasons: string[] = [];
  if (isPositiveBalance) {
    blockingClosureReasons.push('Account still has a positive balance. Transfer funds out before closing.');
  }
  if (isNegativeBalance) {
    blockingClosureReasons.push('Account has an unresolved overdraft / negative balance. Settle before closing.');
  }
  if (activeFds.length > 0) {
    blockingClosureReasons.push(`${activeFds.length} active Fixed Deposit(s) are linked to this account.`);
  }
  blockingClosureReasons.push(...blockingDeactivationReasons);

  // ── Permanent deletion checks ──
  const blockingDeletionReasons: string[] = [];
  if (isPositiveBalance) {
    blockingDeletionReasons.push('Account balance must be exactly ₹0 before permanent deletion.');
  }
  if (isNegativeBalance) {
    blockingDeletionReasons.push('Outstanding overdraft must be settled to ₹0 before permanent deletion.');
  }
  if (cfMatches.length > 0) {
    blockingDeletionReasons.push(`${cfMatches.length} Cashflow transaction(s) reference this account.`);
  }
  if (transferMatches.length > 0) {
    blockingDeletionReasons.push(`${transferMatches.length} transfer record(s) reference this account.`);
  }
  if (fdMatches.length > 0) {
    blockingDeletionReasons.push(`${fdMatches.length} Fixed Deposit record(s) reference this account.`);
  }
  if (cardMatches.length > 0) {
    blockingDeletionReasons.push(`${cardMatches.length} credit card(s) reference this account.`);
  }
  if (ccPaymentMatches.length > 0) {
    blockingDeletionReasons.push(`${ccPaymentMatches.length} credit card payment(s) reference this account.`);
  }
  if (sipMatches.length > 0) {
    blockingDeletionReasons.push(`${sipMatches.length} SIP mandate(s) reference this account.`);
  }
  if (recMatches.length > 0) {
    blockingDeletionReasons.push(`${recMatches.length} recurring commitment(s) reference this account.`);
  }
  if (ipoMatches.length > 0) {
    blockingDeletionReasons.push(`${ipoMatches.length} IPO / ASBA application(s) reference this account.`);
  }

  const canDeactivate = status === 'active' && blockingDeactivationReasons.length === 0;
  const canClose = status !== 'closed' && blockingClosureReasons.length === 0;
  const canDelete = blockingDeletionReasons.length === 0;

  let recommendedAction: BankAccountDependencyReport['recommendedAction'] = 'delete';
  if (canDelete) {
    recommendedAction = 'delete';
  } else if (isNegativeBalance) {
    recommendedAction = 'settle_overdraft';
  } else if (isPositiveBalance) {
    recommendedAction = activeBlockingItems.length > 0 ? 'resolve_dependencies' : 'transfer_then_close';
  } else if (activeBlockingItems.length > 0) {
    recommendedAction = 'resolve_dependencies';
  } else if (canClose) {
    recommendedAction = 'close';
  } else {
    recommendedAction = 'deactivate';
  }

  return {
    accountId,
    accountName: account.displayName || account.name,
    maskedIdentifier: getMaskedBankIdentifier(account),
    status,
    balance,
    isPositiveBalance,
    isNegativeBalance,
    isZeroBalance,
    counts: {
      cashflowTotal: cfMatches.length,
      cashflowLinked: cfLinked.length,
      transfersTotal: transferMatches.length,
      fixedDepositsActive: activeFds.length,
      fixedDepositsTotal: fdMatches.length,
      creditCardsAutoPayActive: activeAutoPayCards.length,
      creditCardsLinkedTotal: cardMatches.length,
      creditCardPaymentsTotal: ccPaymentMatches.length,
      sipsActive: activeSips.length,
      sipsTotal: sipMatches.length,
      recurringActive: activeRecs.length,
      recurringTotal: recMatches.length,
      iposActiveAsba: activeAsbaIpos.length,
      iposTotal: ipoMatches.length,
      ipoBlockedAmount: roundMoney(ipoBlockedAmount),
      balanceHistoryCount: data.balanceHistoryCount ?? 0,
    },
    activeBlockingItems,
    canDeactivate,
    blockingDeactivationReasons,
    canClose,
    blockingClosureReasons,
    canDelete,
    blockingDeletionReasons,
    recommendedAction,
    manualReactivationReminders,
  };
}

/**
 * Live database dependency preview for a single bank account.
 */
export async function inspectBankAccountDependencies(
  accountId: string
): Promise<BankAccountDependencyReport> {
  const account = await db.bankAccounts.get(accountId);
  if (!account) {
    throw new Error(`Bank account with ID ${accountId} not found.`);
  }

  const [
    cashflowTransactions,
    transfers,
    fixedDeposits,
    creditCards,
    creditCardPayments,
    sips,
    ipoApplications,
    settings,
    balanceHistory,
  ] = await Promise.all([
    db.cashflowTransactions.toArray(),
    db.transfers.toArray(),
    db.fixedDeposits.toArray(),
    db.creditCards.toArray(),
    db.creditCardPayments.toArray(),
    db.sips.toArray(),
    db.ipoApplications.toArray(),
    db.settings.get('user_settings'),
    db.balanceHistory.where('entityId').equals(accountId).count().catch(async () => {
      const all = await db.balanceHistory.toArray();
      return all.filter((h) => h.entityId === accountId).length;
    }),
  ]);

  return buildBankAccountDependencyReportFromSnapshots(account, {
    cashflowTransactions,
    transfers,
    fixedDeposits,
    creditCards,
    creditCardPayments,
    sips,
    recurringCommitments: settings?.recurringCommitments || [],
    ipoApplications,
    balanceHistoryCount: balanceHistory,
  });
}

async function readAllDependencyTablesInsideTx() {
  const [
    cashflowTransactions,
    transfers,
    fixedDeposits,
    creditCards,
    creditCardPayments,
    sips,
    ipoApplications,
    settings,
  ] = await Promise.all([
    db.cashflowTransactions.toArray(),
    db.transfers.toArray(),
    db.fixedDeposits.toArray(),
    db.creditCards.toArray(),
    db.creditCardPayments.toArray(),
    db.sips.toArray(),
    db.ipoApplications.toArray(),
    db.settings.get('user_settings'),
  ]);
  return {
    cashflowTransactions,
    transfers,
    fixedDeposits,
    creditCards,
    creditCardPayments,
    sips,
    recurringCommitments: settings?.recurringCommitments || [],
    ipoApplications,
  };
}

/**
 * Throws a clear user-facing error if the bank account is inactive or closed
 * for ordinary new financial operations.
 */
export async function assertBankAccountOperational(
  accountId: string,
  operationLabel = 'financial transaction'
): Promise<BankAccount> {
  const acc = await db.bankAccounts.get(accountId);
  if (!acc) throw new Error(`Bank account not found.`);
  const st = normalizeBankStatus(acc.status);
  if (st === 'inactive') {
    throw new Error(
      `${acc.displayName || acc.name} is inactive and cannot be used for a new ${operationLabel}. Reactivate the account first.`
    );
  }
  if (st === 'closed') {
    throw new Error(
      `${acc.displayName || acc.name} is closed/archived and cannot be used for a new ${operationLabel}.`
    );
  }
  return acc;
}

/**
 * Atomically deactivates an active bank account.
 * Preserves account ID, balance, history, linked FDs, and Net Worth inclusion.
 */
export async function deactivateBankAccountAtomic(
  accountId: string,
  note?: string
): Promise<{ account: BankAccount; report: BankAccountDependencyReport }> {
  return await runWithVaultMutationLock('Deactivate bank account', async () => {
    const tables = [
      db.bankAccounts,
      db.cashflowTransactions,
      db.transfers,
      db.fixedDeposits,
      db.creditCards,
      db.creditCardPayments,
      db.sips,
      db.ipoApplications,
      db.settings,
      db.auditEvents,
    ];

    return await db.transaction('rw', tables, async () => {
      const account = await db.bankAccounts.get(accountId);
      if (!account) throw new Error('Bank account not found.');
      const curStatus = normalizeBankStatus(account.status);
      if (curStatus === 'closed') {
        throw new Error('Closed accounts cannot be deactivated. Reopen the account first if needed.');
      }

      const deps = await readAllDependencyTablesInsideTx();
      const report = buildBankAccountDependencyReportFromSnapshots(account, deps);
      if (report.blockingDeactivationReasons.length > 0) {
        throw new Error(
          `Cannot deactivate ${report.accountName}: ${report.blockingDeactivationReasons[0]}`
        );
      }

      const now = new Date().toISOString();
      const updated: BankAccount = {
        ...account,
        status: 'inactive',
        previousStatus: curStatus,
        deactivatedAt: now,
        deactivationNote: note?.trim() || undefined,
        updatedAt: now,
      };
      await db.bankAccounts.put(updated);
      await db.auditEvents.add({
        id: generateId('audit'),
        type: 'ACCOUNT_UPDATED',
        entityType: 'bank',
        entityId: accountId,
        entityName: updated.displayName || updated.name,
        timestamp: now,
        metadata: { action: 'deactivated', balancePreserved: updated.balance, note: updated.deactivationNote },
      });
      return { account: updated, report };
    });
  });
}

/**
 * Atomically reactivates an inactive bank account (or reopens a closed account).
 * Never automatically recreates balances or reactivates paused mandates.
 */
export async function reactivateOrReopenBankAccountAtomic(
  accountId: string,
  mode: 'reactivate' | 'reopen' = 'reactivate'
): Promise<{ account: BankAccount; manualReactivationReminders: string[] }> {
  return await runWithVaultMutationLock(
    mode === 'reopen' ? 'Reopen bank account' : 'Reactivate bank account',
    async () => {
      const tables = [
        db.bankAccounts,
        db.cashflowTransactions,
        db.transfers,
        db.fixedDeposits,
        db.creditCards,
        db.creditCardPayments,
        db.sips,
        db.ipoApplications,
        db.settings,
        db.auditEvents,
      ];

      return await db.transaction('rw', tables, async () => {
        const account = await db.bankAccounts.get(accountId);
        if (!account) throw new Error('Bank account not found.');
        const curStatus = normalizeBankStatus(account.status);
        const deps = await readAllDependencyTablesInsideTx();
        const report = buildBankAccountDependencyReportFromSnapshots(account, deps);

        const now = new Date().toISOString();
        const updated: BankAccount = {
          ...account,
          status: 'active',
          previousStatus: curStatus,
          archivedAt: undefined,
          deactivatedAt: undefined,
          reopenedAt: now,
          updatedAt: now,
        };
        await db.bankAccounts.put(updated);
        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'ACCOUNT_RESTORED',
          entityType: 'bank',
          entityId: accountId,
          entityName: updated.displayName || updated.name,
          timestamp: now,
          metadata: { action: mode, previousStatus: curStatus, balancePreserved: updated.balance },
        });
        return {
          account: updated,
          manualReactivationReminders: report.manualReactivationReminders,
        };
      });
    }
  );
}

/**
 * Atomically closes/archives a bank account inside Afinity.
 * Strictly requires ₹0 balance, zero overdraft, zero active ASBA liens, zero active FDs, and zero blocking dependencies.
 * Never generates artificial income/expense or erases balances.
 */
export async function closeBankAccountAtomic(
  accountId: string,
  closureDate: string,
  closureNote?: string
): Promise<{ account: BankAccount; report: BankAccountDependencyReport }> {
  return await runWithVaultMutationLock('Close bank account', async () => {
    const tables = [
      db.bankAccounts,
      db.cashflowTransactions,
      db.transfers,
      db.fixedDeposits,
      db.creditCards,
      db.creditCardPayments,
      db.sips,
      db.ipoApplications,
      db.settings,
      db.auditEvents,
    ];

    return await db.transaction('rw', tables, async () => {
      const account = await db.bankAccounts.get(accountId);
      if (!account) throw new Error('Bank account not found.');

      const deps = await readAllDependencyTablesInsideTx();
      const report = buildBankAccountDependencyReportFromSnapshots(account, deps);
      if (report.blockingClosureReasons.length > 0) {
        throw new Error(
          `Cannot close ${report.accountName}: ${report.blockingClosureReasons[0]}`
        );
      }

      const now = new Date().toISOString();
      const updated: BankAccount = {
        ...account,
        status: 'closed',
        previousStatus: normalizeBankStatus(account.status),
        archivedAt: now,
        closureDate: closureDate || now.slice(0, 10),
        closureNote: closureNote?.trim() || undefined,
        updatedAt: now,
        lastUpdated: now,
      };
      await db.bankAccounts.put(updated);
      await db.auditEvents.add({
        id: generateId('audit'),
        type: 'ACCOUNT_CLOSED',
        entityType: 'bank',
        entityId: accountId,
        entityName: updated.displayName || updated.name,
        timestamp: now,
        metadata: {
          closureDate: updated.closureDate,
          closureNote: updated.closureNote,
          finalBalance: updated.balance,
        },
      });
      return { account: updated, report };
    });
  });
}

/**
 * Atomically deletes an eligible bank account.
 * Revalidates balance === 0 and ZERO references across all stores immediately inside the transaction.
 */
export async function deleteBankAccountAtomic(accountId: string): Promise<{ deletedId: string; name: string }> {
  return await runWithVaultMutationLock('Delete bank account', async () => {
    const tables = [
      db.bankAccounts,
      db.cashflowTransactions,
      db.transfers,
      db.fixedDeposits,
      db.creditCards,
      db.creditCardPayments,
      db.sips,
      db.ipoApplications,
      db.settings,
      db.auditEvents,
    ];

    return await db.transaction('rw', tables, async () => {
      const account = await db.bankAccounts.get(accountId);
      if (!account) throw new Error('Bank account not found.');

      const deps = await readAllDependencyTablesInsideTx();
      const report = buildBankAccountDependencyReportFromSnapshots(account, deps);
      if (!report.canDelete) {
        throw new Error(
          `Cannot permanently delete ${report.accountName}: ${report.blockingDeletionReasons[0]} Consider closing or archiving instead.`
        );
      }

      const name = account.displayName || account.name;
      await db.bankAccounts.delete(accountId);
      await db.auditEvents.add({
        id: generateId('audit'),
        type: 'ACCOUNT_DELETED',
        entityType: 'bank',
        entityId: accountId,
        entityName: name,
        timestamp: new Date().toISOString(),
        metadata: { permanentDeletion: true, verifiedZeroBalance: true, verifiedZeroDependencies: true },
      });
      return { deletedId: accountId, name };
    });
  });
}
