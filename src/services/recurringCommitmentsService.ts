import {
  RecurringCommitment,
  ScheduledEventOccurrence,
  CashflowTransaction,
  SIPRecord,
  CreditCard,
  BankAccount,
  UserSettings,
} from '../types';
import { getSafeDayForMonth } from '../utils/sipDateUtils';
import { calculateCardBillingCycle } from './calculations';

export const DEFAULT_RECURRING_COMMITMENTS: RecurringCommitment[] = [
  {
    id: 'rc_salary_monthly',
    name: 'Monthly Salary Credit',
    type: 'INCOME',
    amount: 15000,
    frequency: 'MONTHLY',
    dayOfMonth: 30,
    categoryId: 'cat_inc_salary',
    categoryName: 'Salary & Compensation',
    subcategoryId: 'sub_inc_sal_monthly',
    subcategoryName: 'Monthly Salary',
    destinationType: 'bank',
    destinationId: 'bank_hdfc_salary',
    destinationName: 'HDFC Salary Account',
    notes: 'Monthly corporate salary direct deposit',
    status: 'ACTIVE',
  },
  {
    id: 'rc_rent_monthly',
    name: 'House Rent',
    type: 'EXPENSE',
    amount: 8000,
    frequency: 'MONTHLY',
    dayOfMonth: 7,
    categoryId: 'cat_exp_bills',
    categoryName: 'Bills & Utilities',
    subcategoryId: 'sub_exp_bills_rent',
    subcategoryName: 'House Rent',
    sourceType: 'bank',
    sourceId: 'bank_hdfc_salary',
    sourceName: 'HDFC Salary Account',
    notes: 'Monthly house rent payout',
    status: 'ACTIVE',
  },
  {
    id: 'rc_transfer_cash_monthly',
    name: 'HDFC to Cash Vault Transfer',
    type: 'TRANSFER',
    amount: 2000,
    frequency: 'MONTHLY',
    dayOfMonth: 10,
    sourceType: 'bank',
    sourceId: 'bank_hdfc_salary',
    sourceName: 'HDFC Salary Account',
    destinationType: 'cash',
    destinationId: 'cash_home_safe',
    destinationName: 'Home Safe Cash',
    notes: 'Monthly cash withdrawal for physical emergency wallet',
    status: 'ACTIVE',
  },
];

/**
 * Returns user-configured recurring commitments or initial defaults.
 */
export function getEffectiveRecurringCommitments(settings?: UserSettings | null): RecurringCommitment[] {
  if (settings?.recurringCommitments && settings.recurringCommitments.length > 0) {
    return settings.recurringCommitments;
  }
  return DEFAULT_RECURRING_COMMITMENTS;
}

/**
 * Generates concrete scheduled occurrences across a date window (e.g. current month, next 30 days, or specific range).
 * Integrates:
 * 1. User Recurring Commitments (Salary, Rent, Transfers)
 * 2. Active SIP deduction mandates
 * 3. Active Credit Card statement dues
 *
 * CRITICAL ACCOUNTING RULE:
 * This generator is strictly read-only and predictive.
 * Expected occurrences NEVER modify balances, accounts, or Net Worth until recorded!
 */
export function generateScheduledOccurrences(params: {
  commitments: RecurringCommitment[];
  sips?: SIPRecord[];
  creditCards?: CreditCard[];
  bankAccounts?: BankAccount[];
  cashflowTransactions?: CashflowTransaction[];
  skippedOccurrences?: Record<string, { skippedAt: string; reason?: string }>;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  refDate?: Date;
}): ScheduledEventOccurrence[] {
  const {
    commitments,
    sips = [],
    creditCards = [],
    bankAccounts = [],
    cashflowTransactions = [],
    skippedOccurrences = {},
    startDate,
    endDate,
    refDate = new Date(),
  } = params;

  const occurrences: ScheduledEventOccurrence[] = [];
  const refTime = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate()).getTime();

  // Create bank lookup
  const bankMap = new Map<string, BankAccount>();
  bankAccounts.forEach((b) => {
    if (b.id) bankMap.set(b.id, b);
  });

  const [startYear, startMonth] = startDate.split('-').map(Number);
  const [endYear, endMonth] = endDate.split('-').map(Number);

  // Pre-index linked (non-TRACKING_ONLY) cashflow transactions once in O(N) for O(1) lookups
  const byScheduledEventId = new Map<string, CashflowTransaction>();
  const byCommitmentAndDate = new Map<string, CashflowTransaction>();
  const cardPaymentByCardAndMonth = new Map<string, CashflowTransaction>();
  const sipBySipIdAndMonth = new Map<string, CashflowTransaction>();
  const sipByCommitmentAndMonth = new Map<string, CashflowTransaction>();
  const sipByCommitmentAndDate = new Map<string, CashflowTransaction>();

  for (let i = 0; i < cashflowTransactions.length; i++) {
    const tx = cashflowTransactions[i];
    if (tx.balanceImpactMode === 'TRACKING_ONLY') continue;

    if (tx.scheduledEventId && !byScheduledEventId.has(tx.scheduledEventId)) {
      byScheduledEventId.set(tx.scheduledEventId, tx);
    }

    if (tx.recurringCommitmentId) {
      if (tx.occurrenceDate) {
        const k = `${tx.recurringCommitmentId}::${tx.occurrenceDate}`;
        if (!byCommitmentAndDate.has(k)) byCommitmentAndDate.set(k, tx);
      }
      if (tx.date) {
        const k = `${tx.recurringCommitmentId}::${tx.date}`;
        if (!byCommitmentAndDate.has(k)) byCommitmentAndDate.set(k, tx);
      }
    }

    if (tx.type === 'CARD_PAYMENT' && tx.destinationId && tx.date) {
      const k = `${tx.destinationId}::${tx.date.slice(0, 7)}`;
      if (!cardPaymentByCardAndMonth.has(k)) cardPaymentByCardAndMonth.set(k, tx);
    }

    if (tx.type === 'INVESTMENT') {
      const txMonth = tx.date ? tx.date.slice(0, 7) : '';
      if (tx.investmentDetails?.sipId) {
        const sipRcId = `rc_sip_${tx.investmentDetails.sipId}`;
        if (tx.occurrenceDate) {
          const kd = `${sipRcId}::${tx.occurrenceDate}`;
          if (!sipByCommitmentAndDate.has(kd)) sipByCommitmentAndDate.set(kd, tx);
        }
        if (txMonth) {
          const km = `${sipRcId}::${txMonth}`;
          if (!sipBySipIdAndMonth.has(km)) sipBySipIdAndMonth.set(km, tx);
        }
      }
      if (tx.recurringCommitmentId) {
        if (tx.occurrenceDate) {
          const kd = `${tx.recurringCommitmentId}::${tx.occurrenceDate}`;
          if (!sipByCommitmentAndDate.has(kd)) sipByCommitmentAndDate.set(kd, tx);
        }
        if (txMonth) {
          const km = `${tx.recurringCommitmentId}::${txMonth}`;
          if (!sipByCommitmentAndMonth.has(km)) sipByCommitmentAndMonth.set(km, tx);
        }
      }
    }
  }

  // Helper to determine if an occurrence is recorded in Cashflow in O(1)
  const findLinkedCashflowTx = (
    commitmentId: string,
    occurrenceId: string,
    dateStr: string,
    type: string,
    cardId?: string
  ): CashflowTransaction | undefined => {
    const direct = byScheduledEventId.get(occurrenceId);
    if (direct) return direct;

    const byCommitDate = byCommitmentAndDate.get(`${commitmentId}::${dateStr}`);
    if (byCommitDate) return byCommitDate;

    const monthKey = dateStr.slice(0, 7);
    if (type === 'CARD_PAYMENT' && cardId) {
      const cardTx = cardPaymentByCardAndMonth.get(`${cardId}::${monthKey}`);
      if (cardTx) return cardTx;
    }

    if (type === 'SIP') {
      const sipExact = sipByCommitmentAndDate.get(`${commitmentId}::${dateStr}`);
      if (sipExact) return sipExact;
      const sipMonth = sipBySipIdAndMonth.get(`${commitmentId}::${monthKey}`);
      if (sipMonth) return sipMonth;
      const sipCommitMonth = sipByCommitmentAndMonth.get(`${commitmentId}::${monthKey}`);
      if (sipCommitMonth) return sipCommitMonth;
    }

    return undefined;
  };

  // 1. Process standard recurring commitments across each month in the range
  for (const c of commitments) {
    if (c.status !== 'ACTIVE') continue;

    // Monthly frequency
    if (c.frequency === 'MONTHLY' || !c.frequency) {
      let curY = startYear;
      let curM = startMonth - 1; // 0-indexed

      while (curY < endYear || (curY === endYear && curM <= endMonth - 1)) {
        const safeDay = getSafeDayForMonth(curY, curM, c.dayOfMonth || 1);
        const mmStr = String(curM + 1).padStart(2, '0');
        const ddStr = String(safeDay).padStart(2, '0');
        const dateStr = `${curY}-${mmStr}-${ddStr}`;

        if (dateStr >= startDate && dateStr <= endDate) {
          const occDateObj = new Date(curY, curM, safeDay);
          const diffDays = Math.ceil((occDateObj.getTime() - refTime) / (1000 * 60 * 60 * 24));
          const occurrenceId = `${c.id}_${dateStr}`;

          // Check if recorded
          const linkedTx = findLinkedCashflowTx(c.id, occurrenceId, dateStr, c.type);
          const isSkipped = Boolean(skippedOccurrences[occurrenceId]);

          let status: ScheduledEventOccurrence['status'] = 'UPCOMING';
          if (linkedTx) {
            status = 'RECORDED';
          } else if (isSkipped) {
            status = 'SKIPPED';
          } else if (diffDays <= 0) {
            status = 'DUE';
          } else {
            status = 'UPCOMING';
          }

          let relativeLabel = `In ${diffDays} days`;
          if (diffDays === 0) relativeLabel = 'Due Today';
          else if (diffDays === 1) relativeLabel = 'Tomorrow';
          else if (diffDays < 0) relativeLabel = `${Math.abs(diffDays)}d overdue`;

          occurrences.push({
            id: occurrenceId,
            commitmentId: c.id,
            name: c.name,
            type: c.type,
            amount: c.amount,
            date: dateStr,
            relativeLabel,
            daysRemaining: diffDays,
            isDue: diffDays <= 0,
            isOverdue: diffDays < 0 && status !== 'RECORDED' && status !== 'SKIPPED',
            status,
            frequency: c.frequency || 'MONTHLY',
            categoryId: c.categoryId,
            categoryName: c.categoryName,
            subcategoryId: c.subcategoryId,
            subcategoryName: c.subcategoryName,
            sourceType: c.sourceType,
            sourceId: c.sourceId,
            sourceName: c.sourceName,
            destinationType: c.destinationType,
            destinationId: c.destinationId,
            destinationName: c.destinationName,
            linkedTransactionId: linkedTx?.id,
            notes: c.notes,
          });
        }

        // Advance to next month
        curM += 1;
        if (curM > 11) {
          curM = 0;
          curY += 1;
        }
      }
    }
  }

  // 2. Process Active SIP Mandates (Existing Financial Calendar Integration)
  const activeSips = sips.filter((s) => s.status === 'active' || s.sipStatus === 'active');
  for (const sip of activeSips) {
    const commitmentId = `rc_sip_${sip.id}`;
    let curY = startYear;
    let curM = startMonth - 1;

    while (curY < endYear || (curY === endYear && curM <= endMonth - 1)) {
      const deductionDay = Number(sip.deductionDay || 1);
      const safeDay = getSafeDayForMonth(curY, curM, deductionDay);
      const mmStr = String(curM + 1).padStart(2, '0');
      const ddStr = String(safeDay).padStart(2, '0');
      const dateStr = `${curY}-${mmStr}-${ddStr}`;

      if (dateStr >= startDate && dateStr <= endDate) {
        const occDateObj = new Date(curY, curM, safeDay);
        const diffDays = Math.ceil((occDateObj.getTime() - refTime) / (1000 * 60 * 60 * 24));
        const occurrenceId = `${commitmentId}_${dateStr}`;

        const linkedTx = findLinkedCashflowTx(commitmentId, occurrenceId, dateStr, 'SIP');
        const isSkipped = Boolean(skippedOccurrences[occurrenceId]);

        let status: ScheduledEventOccurrence['status'] = 'UPCOMING';
        if (linkedTx) {
          status = 'RECORDED';
        } else if (isSkipped) {
          status = 'SKIPPED';
        } else if (diffDays <= 0) {
          status = 'DUE';
        } else {
          status = 'UPCOMING';
        }

        let relativeLabel = `In ${diffDays} days`;
        if (diffDays === 0) relativeLabel = 'Due Today';
        else if (diffDays === 1) relativeLabel = 'Tomorrow';
        else if (diffDays < 0) relativeLabel = `${Math.abs(diffDays)}d overdue`;

        const linkedBank = sip.bankAccountId ? bankMap.get(sip.bankAccountId) : undefined;

        occurrences.push({
          id: occurrenceId,
          commitmentId,
          name: sip.fundName || sip.name || 'Mutual Fund SIP',
          type: 'SIP',
          amount: Number(sip.amount || 0),
          date: dateStr,
          relativeLabel,
          daysRemaining: diffDays,
          isDue: diffDays <= 0,
          isOverdue: diffDays < 0 && status !== 'RECORDED' && status !== 'SKIPPED',
          status,
          frequency: (sip.frequency as any) || 'MONTHLY',
          categoryId: 'cat_exp_invest',
          categoryName: 'Investments & Savings',
          subcategoryId: 'sub_exp_inv_mf',
          subcategoryName: 'Mutual Funds / SIP',
          sourceType: 'bank',
          sourceId: sip.bankAccountId,
          sourceName: linkedBank?.displayName || linkedBank?.name || sip.bankName || 'Linked Bank Account',
          linkedSipId: sip.id,
          linkedTransactionId: linkedTx?.id,
          notes: `SIP Mandate for ${sip.fundName}`,
        });
      }

      curM += 1;
      if (curM > 11) {
        curM = 0;
        curY += 1;
      }
    }
  }

  // 3. Process Active Credit Cards with Statement Dues
  const activeCards = creditCards.filter((c) => c.status !== 'archived' && c.status !== 'closed');
  for (const card of activeCards) {
    const outstanding = Number(card.outstanding !== undefined ? card.outstanding : (card.outstandingBalance || 0));
    if (outstanding <= 0) continue;

    const billing = calculateCardBillingCycle(card, refDate);
    const dueDateStr = billing.currentDueDate || card.dueDate;
    if (!dueDateStr) continue;

    // Check if within date range
    if (dueDateStr >= startDate && dueDateStr <= endDate) {
      const commitmentId = `rc_card_${card.id}`;
      const occurrenceId = `${commitmentId}_${dueDateStr}`;
      const dueDateObj = new Date(dueDateStr);
      const diffDays = Math.ceil((dueDateObj.getTime() - refTime) / (1000 * 60 * 60 * 24));

      const linkedTx = findLinkedCashflowTx(commitmentId, occurrenceId, dueDateStr, 'CARD_PAYMENT', card.id);
      const isSkipped = Boolean(skippedOccurrences[occurrenceId]);

      let status: ScheduledEventOccurrence['status'] = 'UPCOMING';
      if (linkedTx) {
        status = 'RECORDED';
      } else if (isSkipped) {
        status = 'SKIPPED';
      } else if (diffDays <= 0) {
        status = 'DUE';
      } else {
        status = 'UPCOMING';
      }

      let relativeLabel = `In ${diffDays} days`;
      if (billing.isOverdue || diffDays < 0) relativeLabel = 'Overdue';
      else if (diffDays === 0) relativeLabel = 'Due Today';
      else if (diffDays === 1) relativeLabel = 'Tomorrow';

      const linkedBank = card.paymentBankAccountId ? bankMap.get(card.paymentBankAccountId) : undefined;

      occurrences.push({
        id: occurrenceId,
        commitmentId,
        name: `${card.displayName || card.cardName} Statement Due`,
        type: 'CARD_PAYMENT',
        amount: outstanding,
        date: dueDateStr,
        relativeLabel,
        daysRemaining: diffDays,
        isDue: diffDays <= 0,
        isOverdue: (billing.isOverdue || diffDays < 0) && status !== 'RECORDED' && status !== 'SKIPPED',
        status,
        frequency: 'MONTHLY',
        categoryId: 'cat_card_payment',
        categoryName: 'Credit Card Payment',
        subcategoryId: 'sub_card_payment',
        subcategoryName: `Payment to ${card.displayName || card.cardName}`,
        destinationType: 'credit_card',
        destinationId: card.id,
        destinationName: card.displayName || card.cardName,
        sourceType: 'bank',
        sourceId: card.paymentBankAccountId,
        sourceName: linkedBank?.displayName || linkedBank?.name || card.paymentBankName || 'Payment Bank Account',
        linkedCardId: card.id,
        linkedTransactionId: linkedTx?.id,
        notes: `Credit Card Statement settlement for ${card.displayName || card.cardName}`,
      });
    }
  }

  // Sort chronologically ascending
  return occurrences.sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Checks whether an occurrence has already been recorded in Cashflow.
 */
export function isOccurrenceAlreadyRecorded(
  occurrence: ScheduledEventOccurrence,
  cashflowTransactions: CashflowTransaction[]
): boolean {
  if (occurrence.status === 'RECORDED' && occurrence.linkedTransactionId) return true;

  return cashflowTransactions.some((tx) => {
    if (tx.balanceImpactMode === 'TRACKING_ONLY') return false;
    if (tx.scheduledEventId && tx.scheduledEventId === occurrence.id) return true;
    if (
      tx.recurringCommitmentId &&
      tx.recurringCommitmentId === occurrence.commitmentId &&
      (tx.occurrenceDate === occurrence.date || tx.date === occurrence.date)
    ) {
      return true;
    }
    return false;
  });
}
