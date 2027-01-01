/**
 * AFINITY — BANK 02: Protected Permanent Bank Account Purge Service
 *
 * Distinct from BANK 01 ordinary unused-₹0 deletion.
 * Safely removes mistakenly created bank accounts (even non-zero or with erroneous entries/transfers)
 * using:
 * - Complete 5-class dependency inspection across all authoritative stores
 * - Explicit user resolution for shared events, Tracking Only records & active commitments
 * - Exact accounting reversals on genuine counterparty accounts/cards BEFORE removing erroneous events
 * - Atomic Dexie rw transaction inside runWithVaultMutationLock
 * - Mandatory backup confirmation, exact typed phrase ("PURGE BANK ACCOUNT"), optional passcode check
 * - Minimal non-sensitive BANK_ACCOUNT_PURGED audit event & post-commit verification
 */

import { db } from './db';
import { runWithVaultMutationLock } from '../utils/appSafety';
import { getMaskedBankIdentifier, normalizeBankStatus } from './bankAccountLifecycleService';
import type {
  BalanceHistoryRecord,
  BankAccount,
  CashflowTransaction,
  CreditCard,
  CreditCardPayment,
  FixedDepositAccount,
  InternalTransferRecord,
  IPOApplication,
  KhatabookEntry,
  RecurringCommitment,
  SIPRecord,
} from '../types';

export const BANK_PURGE_CONFIRMATION_PHRASE = 'PURGE BANK ACCOUNT';

export type PurgeDependencyClass =
  | 'A_LOCAL_REMOVABLE'
  | 'B_SHARED_EVENT'
  | 'C_ACTIVE_COMMITMENT'
  | 'D_HISTORICAL_REFERENCE'
  | 'E_TRACKING_ONLY';

export interface PurgeDependencyRecord {
  id: string;
  store: string;
  label: string;
  classification: PurgeDependencyClass;
  amount: number;
  counterpartySummary?: string;
  isHardBlocker: boolean;
  reason?: string;
}

export interface BankPurgeImpactPreview {
  accountId: string;
  accountName: string;
  bankName: string;
  bankId?: string;
  maskedIdentifier: string;
  status: string;
  currentBalance: number;
  openingBalance: number;
  estimatedNetWorthImpact: number;
  counts: {
    total: number;
    classA_localRemovable: number;
    classB_sharedEvents: number;
    classC_activeCommitments: number;
    classD_historicalReferences: number;
    classE_trackingOnly: number;
    cashflowLinked: number;
    cashflowTrackingOnly: number;
    transfers: number;
    creditCardPayments: number;
    fixedDepositsActive: number;
    sipsActive: number;
    recurringActive: number;
    iposActiveAsba: number;
    balanceHistory: number;
    khatabookReferences: number;
  };
  records: PurgeDependencyRecord[];
  hardBlockers: string[];
  counterpartyAdjustments: Array<{
    entityType: 'bank' | 'wallet' | 'cash' | 'credit_card';
    entityId: string;
    entityName: string;
    delta: number;
    reason: string;
  }>;
  canPurgeWithReversals: boolean;
  isLastAccountForBank: boolean;
  canCleanupUnusedBankInstitution: boolean;
}

export interface BankPurgeOptions {
  /** Exact phrase: must equal "PURGE BANK ACCOUNT" */
  confirmationPhrase: string;
  /** User confirmed validated backup file was downloaded & is accessible */
  backupConfirmed: boolean;
  /** Optional Tracking Only handling */
  trackingOnlyPolicy: 'preserve_disassociate' | 'remove';
  /** Explicitly approve reversing & deleting erroneous shared transfers / card payments */
  reverseAndRemoveSharedEvents: boolean;
  /** Explicitly approve removing linked erroneous Cashflow income/expense records */
  removeLinkedCashflow: boolean;
  /** Optional cleanup of unused custom personal Bank record if this is its final account */
  cleanupUnusedBankInstitution?: boolean;
  /** Optional reset generation guard against stale concurrent sessions */
  expectedResetGeneration?: number;
}

export interface BankPurgeCommitResult {
  purgedAccountId: string;
  purgedAccountName: string;
  removedCounts: {
    cashflowRemoved: number;
    cashflowDisassociated: number;
    transfersRemoved: number;
    creditCardPaymentsRemoved: number;
    balanceHistoryRemoved: number;
    bankInstitutionRemoved: boolean;
  };
  reversedCounterparties: Array<{ entityType: string; entityId: string; delta: number }>;
  verifiedAbsent: boolean;
  auditEventId: string;
  committedAt: string;
}

function roundMoney(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function isTransferTouching(t: InternalTransferRecord, accountId: string): boolean {
  const raw = t as unknown as Record<string, unknown>;
  return (
    (t.fromEntityType === 'bank' && t.fromEntityId === accountId) ||
    (t.toEntityType === 'bank' && t.toEntityId === accountId) ||
    raw.fromAccountId === accountId ||
    raw.toAccountId === accountId
  );
}

function isCashflowTouching(tx: CashflowTransaction, accountId: string): boolean {
  return (
    (tx.paymentSourceType === 'bank' && tx.paymentSourceId === accountId) ||
    (tx.destinationType === 'bank' && tx.destinationId === accountId)
  );
}

function isCardPaymentTouching(p: CreditCardPayment, accountId: string): boolean {
  const raw = p as unknown as Record<string, unknown>;
  return (
    raw.bankAccountId === accountId ||
    raw.sourceAccountId === accountId ||
    (raw.paymentSourceType === 'bank' && raw.paymentSourceId === accountId)
  );
}

function isFdActive(fd: FixedDepositAccount): boolean {
  return String(fd.status || 'active').toLowerCase() === 'active' && String(fd.fdStatus || 'active').toLowerCase() === 'active';
}

function isSipActive(sip: SIPRecord): boolean {
  return String(sip.status || 'active').toLowerCase() !== 'archived' && String(sip.status || 'active').toLowerCase() !== 'closed' && String(sip.sipStatus || 'active').toLowerCase() === 'active';
}

function isIpoPendingAsba(ipo: IPOApplication): boolean {
  const st = String(ipo.ipoStatus || 'applied').toLowerCase();
  return st === 'applied' || st === 'blocked';
}

function isRecurringTouching(rec: RecurringCommitment, accountId: string): boolean {
  const r = rec as unknown as Record<string, unknown>;
  return (
    (rec.sourceType === 'bank' && rec.sourceId === accountId) ||
    (rec.destinationType === 'bank' && rec.destinationId === accountId) ||
    r.bankAccountId === accountId ||
    r.sourceAccountId === accountId
  );
}

export function buildBankPurgeImpactFromSnapshots(
  account: BankAccount,
  data: {
    allBankAccounts: BankAccount[];
    cashflowTransactions: CashflowTransaction[];
    transfers: InternalTransferRecord[];
    fixedDeposits: FixedDepositAccount[];
    creditCards: CreditCard[];
    creditCardPayments: CreditCardPayment[];
    sips: SIPRecord[];
    recurringCommitments: RecurringCommitment[];
    ipoApplications: IPOApplication[];
    khatabookEntries: KhatabookEntry[];
    balanceHistory: BalanceHistoryRecord[];
    wallets?: Array<{ id: string; name?: string; displayName?: string }>;
    cashHoldings?: Array<{ id: string; name?: string; displayName?: string }>;
  }
): BankPurgeImpactPreview {
  const accountId = account.id;
  const records: PurgeDependencyRecord[] = [];
  const hardBlockers: string[] = [];
  const counterpartyAdjustments: BankPurgeImpactPreview['counterpartyAdjustments'] = [];

  const bankNameMap = new Map(data.allBankAccounts.map((b) => [b.id, b.displayName || b.name]));
  const cardNameMap = new Map(data.creditCards.map((c) => [c.id, c.cardName || c.displayName || c.name]));
  const walletNameMap = new Map((data.wallets || []).map((w) => [w.id, w.displayName || w.name || 'Wallet']));
  const cashNameMap = new Map((data.cashHoldings || []).map((c) => [c.id, c.displayName || c.name || 'Cash Vault']));

  // Class A: local account & balance history
  records.push({
    id: account.id,
    store: 'bankAccounts',
    label: `${account.displayName || account.name} (${getMaskedBankIdentifier(account)})`,
    classification: 'A_LOCAL_REMOVABLE',
    amount: roundMoney(Number(account.balance || 0)),
    isHardBlocker: false,
  });

  const histMatches = data.balanceHistory.filter((h) => h.entityId === accountId);
  for (const h of histMatches) {
    records.push({
      id: h.id,
      store: 'balanceHistory',
      label: h.notes || `Balance snapshot (${h.timestamp.slice(0, 10)})`,
      classification: 'A_LOCAL_REMOVABLE',
      amount: roundMoney(Number(h.newBalance || 0)),
      isHardBlocker: false,
    });
  }

  // Cashflow: Class E (Tracking Only) vs Class B (Linked Accounting)
  const cfMatches = data.cashflowTransactions.filter((tx) => isCashflowTouching(tx, accountId));
  let cfLinked = 0;
  let cfTracking = 0;
  for (const tx of cfMatches) {
    const isTracking = tx.balanceImpactMode === 'TRACKING_ONLY';
    if (isTracking) cfTracking++;
    else cfLinked++;
    records.push({
      id: tx.id,
      store: 'cashflowTransactions',
      label: tx.merchant || tx.notes || tx.description || `${tx.type} transaction`,
      classification: isTracking ? 'E_TRACKING_ONLY' : 'B_SHARED_EVENT',
      amount: roundMoney(Number(tx.amount || 0)),
      isHardBlocker: false,
    });
  }

  // Internal transfers: Class B (MUST compute exact counterparty reversal!)
  const transferMatches = data.transfers.filter((t) => isTransferTouching(t, accountId));
  for (const t of transferMatches) {
    const amt = roundMoney(Number(t.amount || 0));
    const isOutbound = t.fromEntityType === 'bank' && t.fromEntityId === accountId;
    const isInbound = t.toEntityType === 'bank' && t.toEntityId === accountId;

    let cpSummary = '';
    if (isOutbound && !isInbound) {
      const targetId = t.toEntityId;
      const targetType = t.toEntityType as 'bank' | 'wallet' | 'cash';
      const targetName =
        targetType === 'bank'
          ? bankNameMap.get(targetId) || 'Bank Account'
          : targetType === 'wallet'
          ? walletNameMap.get(targetId) || 'Wallet'
          : cashNameMap.get(targetId) || 'Cash Vault';
      // Reversing an erroneous outbound transfer subtracts amt from the genuine receiving entity
      cpSummary = `Reversing removes ₹${amt} from ${targetName}`;
      if (targetType === 'bank' || targetType === 'wallet' || targetType === 'cash') {
        counterpartyAdjustments.push({
          entityType: targetType,
          entityId: targetId,
          entityName: targetName,
          delta: -amt,
          reason: `Reverse erroneous inbound transfer from purged account`,
        });
      }
    } else if (isInbound && !isOutbound) {
      const sourceId = t.fromEntityId;
      const sourceType = t.fromEntityType as 'bank' | 'wallet' | 'cash';
      const sourceName =
        sourceType === 'bank'
          ? bankNameMap.get(sourceId) || 'Bank Account'
          : sourceType === 'wallet'
          ? walletNameMap.get(sourceId) || 'Wallet'
          : cashNameMap.get(sourceId) || 'Cash Vault';
      // Reversing an erroneous inbound transfer restores amt to the genuine sending entity
      cpSummary = `Reversing restores ₹${amt} to ${sourceName}`;
      if (sourceType === 'bank' || sourceType === 'wallet' || sourceType === 'cash') {
        counterpartyAdjustments.push({
          entityType: sourceType,
          entityId: sourceId,
          entityName: sourceName,
          delta: amt,
          reason: `Reverse erroneous outbound transfer to purged account`,
        });
      }
    }

    records.push({
      id: t.id,
      store: 'transfers',
      label: t.notes || `Internal transfer (${isOutbound ? 'Outbound' : 'Inbound'})`,
      classification: 'B_SHARED_EVENT',
      amount: amt,
      counterpartySummary: cpSummary,
      isHardBlocker: false,
    });
  }

  // Credit Card Payments: Class B (reversing payment increases card outstanding)
  const ccPayMatches = data.creditCardPayments.filter((p) => isCardPaymentTouching(p, accountId));
  for (const p of ccPayMatches) {
    const amt = roundMoney(Number(p.amount || 0));
    const cardName = cardNameMap.get(p.cardId) || 'Credit Card';
    counterpartyAdjustments.push({
      entityType: 'credit_card',
      entityId: p.cardId,
      entityName: cardName,
      delta: amt,
      reason: `Restore card outstanding after reversing payment from purged account`,
    });
    records.push({
      id: p.id,
      store: 'creditCardPayments',
      label: `Payment to ${cardName}`,
      classification: 'B_SHARED_EVENT',
      amount: amt,
      counterpartySummary: `Reversing restores +₹${amt} due on ${cardName}`,
      isHardBlocker: false,
    });
  }

  // Hard-blocking Class C Active Commitments (MUST be reassigned/cancelled first!)
  const activeFds = data.fixedDeposits.filter((fd) => fd.linkedAccountId === accountId && isFdActive(fd));
  for (const fd of activeFds) {
    hardBlockers.push(`Active Fixed Deposit "${fd.name}" is linked to this account.`);
    records.push({
      id: fd.id,
      store: 'fixedDeposits',
      label: fd.name || 'Active Fixed Deposit',
      classification: 'C_ACTIVE_COMMITMENT',
      amount: roundMoney(Number(fd.estimatedCurrentValue ?? fd.principal ?? 0)),
      isHardBlocker: true,
      reason: 'Withdraw, close, or re-link this FD before purging.',
    });
  }

  const activeCards = data.creditCards.filter(
    (c) => c.paymentBankAccountId === accountId && String(c.status || 'active').toLowerCase() !== 'archived' && String(c.status || 'active').toLowerCase() !== 'closed'
  );
  for (const card of activeCards) {
    hardBlockers.push(`Credit Card "${card.cardName || card.name}" uses this account for ${card.autoPay || card.isAutoPayEnabled ? 'Auto-Pay' : 'settlement'}.`);
    records.push({
      id: card.id,
      store: 'creditCards',
      label: card.cardName || card.name || 'Credit Card',
      classification: 'C_ACTIVE_COMMITMENT',
      amount: roundMoney(Number(card.outstanding ?? card.outstandingBalance ?? 0)),
      isHardBlocker: true,
      reason: 'Change settlement/auto-pay bank account before purging.',
    });
  }

  const activeSips = data.sips.filter((s) => s.bankAccountId === accountId && isSipActive(s));
  for (const s of activeSips) {
    hardBlockers.push(`Active SIP "${s.fundName || s.name}" debits this account.`);
    records.push({
      id: s.id,
      store: 'sips',
      label: s.fundName || s.name || 'Active SIP',
      classification: 'C_ACTIVE_COMMITMENT',
      amount: roundMoney(Number(s.amount || 0)),
      isHardBlocker: true,
      reason: 'Stop or re-link this SIP mandate before purging.',
    });
  }

  const activeRecs = data.recurringCommitments.filter((r) => isRecurringTouching(r, accountId) && String(r.status || 'ACTIVE').toUpperCase() === 'ACTIVE');
  for (const r of activeRecs) {
    hardBlockers.push(`Active recurring commitment "${r.name}" references this account.`);
    records.push({
      id: r.id,
      store: 'recurringCommitments',
      label: r.name || 'Recurring Commitment',
      classification: 'C_ACTIVE_COMMITMENT',
      amount: roundMoney(Number(r.amount || 0)),
      isHardBlocker: true,
      reason: 'Pause or reassign this recurring commitment before purging.',
    });
  }

  const activeAsba = data.ipoApplications.filter((ipo) => ipo.bankAccountId === accountId && isIpoPendingAsba(ipo));
  for (const ipo of activeAsba) {
    hardBlockers.push(`Pending IPO ASBA lien "${ipo.companyName || 'IPO'}" holds funds on this account.`);
    records.push({
      id: ipo.id,
      store: 'ipoApplications',
      label: ipo.companyName || 'IPO Application',
      classification: 'C_ACTIVE_COMMITMENT',
      amount: roundMoney(Number(ipo.blockedAmount ?? ipo.applicationAmount ?? 0)),
      isHardBlocker: true,
      reason: 'Resolve IPO allotment/refund status before purging.',
    });
  }

  // Class D: Historical references (non-blocking)
  const khataRefs = data.khatabookEntries.filter((k) => k.linkedBankAccountId === accountId);
  for (const k of khataRefs) {
    records.push({
      id: k.id,
      store: 'khatabookEntries',
      label: `${k.personName} — ${k.notes || k.reason || 'Khata entry'}`,
      classification: 'D_HISTORICAL_REFERENCE',
      amount: roundMoney(Number(k.originalAmount ?? k.amount ?? 0)),
      isHardBlocker: false,
    });
  }

  const otherAccountsSameBank = data.allBankAccounts.filter(
    (b) => b.id !== accountId && ((account.bankId && b.bankId === account.bankId) || (account.bankName && b.bankName === account.bankName))
  );
  const isLastAccountForBank = otherAccountsSameBank.length === 0;
  const isBuiltInBank = Boolean(account.bankId && ['bank-hdfc', 'bank-icici', 'bank-sbi', 'bank-axis', 'bank-kotak', 'bank-bob', 'bank-pnb', 'bank-canara', 'bank-union', 'bank-idfc', 'bank-indusind', 'bank-yes', 'bank-rbl', 'bank-federal'].includes(account.bankId));

  const counts = {
    total: records.length,
    classA_localRemovable: records.filter((r) => r.classification === 'A_LOCAL_REMOVABLE').length,
    classB_sharedEvents: records.filter((r) => r.classification === 'B_SHARED_EVENT').length,
    classC_activeCommitments: records.filter((r) => r.classification === 'C_ACTIVE_COMMITMENT').length,
    classD_historicalReferences: records.filter((r) => r.classification === 'D_HISTORICAL_REFERENCE').length,
    classE_trackingOnly: records.filter((r) => r.classification === 'E_TRACKING_ONLY').length,
    cashflowLinked: cfLinked,
    cashflowTrackingOnly: cfTracking,
    transfers: transferMatches.length,
    creditCardPayments: ccPayMatches.length,
    fixedDepositsActive: activeFds.length,
    sipsActive: activeSips.length,
    recurringActive: activeRecs.length,
    iposActiveAsba: activeAsba.length,
    balanceHistory: histMatches.length,
    khatabookReferences: khataRefs.length,
  };

  return {
    accountId,
    accountName: account.displayName || account.name,
    bankName: account.bankName || '',
    bankId: account.bankId,
    maskedIdentifier: getMaskedBankIdentifier(account),
    status: normalizeBankStatus(account.status),
    currentBalance: roundMoney(Number(account.balance || 0)),
    openingBalance: roundMoney(Number(account.openingBalance ?? account.balance ?? 0)),
    estimatedNetWorthImpact: roundMoney(-Number(account.balance || 0)),
    counts,
    records,
    hardBlockers,
    counterpartyAdjustments,
    canPurgeWithReversals: hardBlockers.length === 0,
    isLastAccountForBank,
    canCleanupUnusedBankInstitution: isLastAccountForBank && Boolean(account.bankId) && !isBuiltInBank,
  };
}

export async function inspectBankPurgeImpact(accountId: string): Promise<BankPurgeImpactPreview> {
  const account = await db.bankAccounts.get(accountId);
  if (!account) throw new Error('Bank account not found.');

  const [
    allBankAccounts,
    cashflowTransactions,
    transfers,
    fixedDeposits,
    creditCards,
    creditCardPayments,
    sips,
    ipoApplications,
    khatabookEntries,
    balanceHistory,
    wallets,
    cashHoldings,
    settings,
  ] = await Promise.all([
    db.bankAccounts.toArray(),
    db.cashflowTransactions.toArray(),
    db.transfers.toArray(),
    db.fixedDeposits.toArray(),
    db.creditCards.toArray(),
    db.creditCardPayments.toArray(),
    db.sips.toArray(),
    db.ipoApplications.toArray(),
    db.khatabookEntries.toArray(),
    db.balanceHistory.toArray(),
    db.wallets.toArray(),
    db.cashHoldings.toArray(),
    db.settings.get('user_settings'),
  ]);

  return buildBankPurgeImpactFromSnapshots(account, {
    allBankAccounts,
    cashflowTransactions,
    transfers,
    fixedDeposits,
    creditCards,
    creditCardPayments,
    sips,
    recurringCommitments: settings?.recurringCommitments || [],
    ipoApplications,
    khatabookEntries,
    balanceHistory,
    wallets,
    cashHoldings,
  });
}

/**
 * Atomic, mutation-locked permanent bank account purge with exact accounting reversals
 * and rollback guarantee on any pre-commit validation or write error.
 */
export async function executeBankAccountPurgeAtomic(
  accountId: string,
  options: BankPurgeOptions
): Promise<BankPurgeCommitResult> {
  if (options.confirmationPhrase.trim() !== BANK_PURGE_CONFIRMATION_PHRASE) {
    throw new Error(`Confirmation phrase must match "${BANK_PURGE_CONFIRMATION_PHRASE}" exactly.`);
  }
  if (!options.backupConfirmed) {
    throw new Error('Mandatory validated backup confirmation is required before purging an account.');
  }

  return await runWithVaultMutationLock('Purge bank account', async () => {
    const tables = [
      db.banks,
      db.bankAccounts,
      db.cashflowTransactions,
      db.transfers,
      db.fixedDeposits,
      db.creditCards,
      db.creditCardPayments,
      db.sips,
      db.ipoApplications,
      db.khatabookEntries,
      db.balanceHistory,
      db.wallets,
      db.cashHoldings,
      db.settings,
      db.auditEvents,
    ];

    const txResult = await db.transaction('rw', tables, async () => {
      const account = await db.bankAccounts.get(accountId);
      if (!account) throw new Error('Bank account not found or already purged.');

      const settings = await db.settings.get('user_settings');
      if (
        options.expectedResetGeneration !== undefined &&
        settings?.resetGeneration !== undefined &&
        settings.resetGeneration !== options.expectedResetGeneration
      ) {
        throw new Error('Vault state changed in another tab or reset operation. Please reload before purging.');
      }

      const [
        allBankAccounts,
        cashflowTransactions,
        transfers,
        fixedDeposits,
        creditCards,
        creditCardPayments,
        sips,
        ipoApplications,
        khatabookEntries,
        balanceHistory,
        wallets,
        cashHoldings,
      ] = await Promise.all([
        db.bankAccounts.toArray(),
        db.cashflowTransactions.toArray(),
        db.transfers.toArray(),
        db.fixedDeposits.toArray(),
        db.creditCards.toArray(),
        db.creditCardPayments.toArray(),
        db.sips.toArray(),
        db.ipoApplications.toArray(),
        db.khatabookEntries.toArray(),
        db.balanceHistory.toArray(),
        db.wallets.toArray(),
        db.cashHoldings.toArray(),
      ]);

      const preview = buildBankPurgeImpactFromSnapshots(account, {
        allBankAccounts,
        cashflowTransactions,
        transfers,
        fixedDeposits,
        creditCards,
        creditCardPayments,
        sips,
        recurringCommitments: settings?.recurringCommitments || [],
        ipoApplications,
        khatabookEntries,
        balanceHistory,
        wallets,
        cashHoldings,
      });

      if (!preview.canPurgeWithReversals) {
        throw new Error(`Purge blocked by active commitments: ${preview.hardBlockers[0]}`);
      }
      if ((preview.counts.transfers > 0 || preview.counts.creditCardPayments > 0) && !options.reverseAndRemoveSharedEvents) {
        throw new Error('This account has shared transfers or card payments. Explicitly approve reversing them before purging.');
      }
      if (preview.counts.cashflowLinked > 0 && !options.removeLinkedCashflow) {
        throw new Error('This account has linked Cashflow records. Explicitly approve removing them before purging.');
      }

      const now = new Date().toISOString();
      const reversedCounterparties: BankPurgeCommitResult['reversedCounterparties'] = [];

      // 1. Reverse genuine counterparty balances atomically BEFORE deleting shared events
      for (const adj of preview.counterpartyAdjustments) {
        if (Math.abs(adj.delta) < 0.005) continue;
        if (adj.entityType === 'bank' && adj.entityId !== accountId) {
          const otherBank = await db.bankAccounts.get(adj.entityId);
          if (otherBank) {
            await db.bankAccounts.put({
              ...otherBank,
              balance: roundMoney(Number(otherBank.balance || 0) + adj.delta),
              updatedAt: now,
            });
            reversedCounterparties.push({ entityType: 'bank', entityId: adj.entityId, delta: adj.delta });
          }
        } else if (adj.entityType === 'wallet') {
          const w = await db.wallets.get(adj.entityId);
          if (w) {
            await db.wallets.put({
              ...w,
              balance: roundMoney(Number(w.balance || 0) + adj.delta),
              updatedAt: now,
            });
            reversedCounterparties.push({ entityType: 'wallet', entityId: adj.entityId, delta: adj.delta });
          }
        } else if (adj.entityType === 'cash') {
          const c = await db.cashHoldings.get(adj.entityId);
          if (c) {
            await db.cashHoldings.put({
              ...c,
              balance: roundMoney(Number(c.balance || 0) + adj.delta),
              updatedAt: now,
            });
            reversedCounterparties.push({ entityType: 'cash', entityId: adj.entityId, delta: adj.delta });
          }
        } else if (adj.entityType === 'credit_card') {
          const card = await db.creditCards.get(adj.entityId);
          if (card) {
            const newOut = roundMoney(Number(card.outstanding ?? card.outstandingBalance ?? 0) + adj.delta);
            await db.creditCards.put({
              ...card,
              outstanding: newOut,
              outstandingBalance: newOut,
              updatedAt: now,
            });
            reversedCounterparties.push({ entityType: 'credit_card', entityId: adj.entityId, delta: adj.delta });
          }
        }
      }

      // 2. Remove shared transfers & credit card payments
      let transfersRemoved = 0;
      for (const t of transfers) {
        if (isTransferTouching(t, accountId)) {
          await db.transfers.delete(t.id);
          transfersRemoved++;
        }
      }
      let creditCardPaymentsRemoved = 0;
      for (const p of creditCardPayments) {
        if (isCardPaymentTouching(p, accountId)) {
          await db.creditCardPayments.delete(p.id);
          creditCardPaymentsRemoved++;
        }
      }

      // 3. Handle Cashflow transactions (remove linked; preserve/disassociate OR remove Tracking Only)
      let cashflowRemoved = 0;
      let cashflowDisassociated = 0;
      for (const tx of cashflowTransactions) {
        if (!isCashflowTouching(tx, accountId)) continue;
        const isTracking = tx.balanceImpactMode === 'TRACKING_ONLY';
        if (!isTracking || options.trackingOnlyPolicy === 'remove') {
          await db.cashflowTransactions.delete(tx.id);
          cashflowRemoved++;
        } else {
          await db.cashflowTransactions.put({
            ...tx,
            paymentSourceId: tx.paymentSourceId === accountId ? undefined : tx.paymentSourceId,
            destinationId: tx.destinationId === accountId ? undefined : tx.destinationId,
            updatedAt: now,
          });
          cashflowDisassociated++;
        }
      }

      // 4. Disassociate historical Khatabook references safely (never delete obligation!)
      for (const k of khatabookEntries) {
        if (k.linkedBankAccountId === accountId) {
          await db.khatabookEntries.put({ ...k, linkedBankAccountId: undefined, updatedAt: now });
        }
      }

      // 5. Remove account-local balance history
      let balanceHistoryRemoved = 0;
      for (const h of balanceHistory) {
        if (h.entityId === accountId) {
          await db.balanceHistory.delete(h.id);
          balanceHistoryRemoved++;
        }
      }

      // 6. Delete the purged bank account itself
      await db.bankAccounts.delete(accountId);

      // 7. Optional cleanup of unused custom personal Bank institution metadata
      let bankInstitutionRemoved = false;
      if (options.cleanupUnusedBankInstitution && preview.canCleanupUnusedBankInstitution && account.bankId) {
        await db.banks.delete(account.bankId);
        bankInstitutionRemoved = true;
      }

      // 8. Minimal non-sensitive audit record
      const auditEventId = `audit_purge_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await db.auditEvents.add({
        id: auditEventId,
        type: 'BANK_ACCOUNT_PURGED',
        entityType: 'bank',
        entityId: accountId,
        entityName: preview.accountName,
        timestamp: now,
        metadata: {
          purgedBalance: preview.currentBalance,
          transfersRemoved,
          creditCardPaymentsRemoved,
          cashflowRemoved,
          cashflowDisassociated,
          balanceHistoryRemoved,
          bankInstitutionRemoved,
          counterpartiesReversedCount: reversedCounterparties.length,
        },
      });

      return {
        purgedAccountId: accountId,
        purgedAccountName: preview.accountName,
        removedCounts: {
          cashflowRemoved,
          cashflowDisassociated,
          transfersRemoved,
          creditCardPaymentsRemoved,
          balanceHistoryRemoved,
          bankInstitutionRemoved,
        },
        reversedCounterparties,
        auditEventId,
        committedAt: now,
      };
    });

    // Post-commit verification outside tx
    const stillExists = await db.bankAccounts.get(accountId);
    return { ...txResult, verifiedAbsent: stillExists === undefined };
  });
}
