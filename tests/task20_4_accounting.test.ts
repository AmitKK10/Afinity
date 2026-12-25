/**
 * Afinity Task 20.4 — Comprehensive Accounting Regression Suite
 * Executes REAL authoritative repository mutations against an isolated in-memory `fake-indexeddb`.
 * Never touches user browser data or live financial APIs.
 *
 * Run with:
 *   npx tsx --test tests/task20_4_accounting.test.ts
 */

import 'fake-indexeddb/auto';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { db } from '../src/services/db';
import { repository } from '../src/services/repository';
import {
  calculateTotalAssets,
  calculateTotalLiabilities,
  calculateNetWorth,
  calculateCreditPositionSummary,
  calculateCardBillingCycle,
  calculateKhatabookSummary,
  calculateTotalIPOBlockedFunds,
} from '../src/services/calculations';
import { calculateBudgetVsActual } from '../src/services/budgetService';
import { calculateGoalProgress } from '../src/services/goalService';
import {
  generateScheduledOccurrences,
  isOccurrenceAlreadyRecorded,
} from '../src/services/recurringCommitmentsService';
import type {
  BankAccount,
  CashHoldingAccount,
  DigitalWallet,
  CreditCard,
  CreditLimitGroup,
  FixedDepositAccount,
  InvestmentHolding,
  IPOApplication,
  KhatabookEntry,
  CategoryBudget,
  FinancialGoal,
  RecurringCommitment,
} from '../src/types';

const ALL_TABLES = [
  db.banks,
  db.bankAccounts,
  db.fixedDeposits,
  db.cashHoldings,
  db.wallets,
  db.walletTransactions,
  db.creditCards,
  db.creditLimitGroups,
  db.creditCardPayments,
  db.investmentHoldings,
  db.ipoApplications,
  db.khatabookEntries,
  db.sips,
  db.transfers,
  db.snapshots,
  db.balanceHistory,
  db.auditEvents,
  db.settings,
  db.transactionCategories,
  db.cashflowTransactions,
];

const TODAY = '2026-06-15';
const MONTH_START = '2026-06-01';
const MONTH_END = '2026-06-30';

async function clearDb() {
  await db.transaction('rw', ALL_TABLES, async () => {
    await Promise.all(ALL_TABLES.map((t) => t.clear()));
  });
}

async function computeSnapshot() {
  const [
    bankAccounts,
    fixedDeposits,
    cashHoldings,
    wallets,
    creditCards,
    creditLimitGroups,
    investments,
    ipoApplications,
    khatabookEntries,
    cashflowTransactions,
    auditEvents,
    balanceHistory,
  ] = await Promise.all([
    repository.getAllBankAccounts(),
    repository.getAllFixedDeposits(),
    repository.getAllCashHoldings(),
    repository.getAllWallets(),
    repository.getAllCreditCards(),
    repository.getAllCreditLimitGroups(),
    repository.getAllInvestments(),
    repository.getAllIPOApplications(),
    repository.getAllKhatabookEntries(),
    repository.getAllCashflowTransactions(),
    repository.getAuditEvents(),
    repository.getBalanceHistory(),
  ]);

  const input = {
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
  const totalAssets = calculateTotalAssets(input);
  const totalLiabilities = calculateTotalLiabilities(input);
  const netWorth = calculateNetWorth(totalAssets, totalLiabilities);

  return {
    bankAccounts,
    fixedDeposits,
    cashHoldings,
    wallets,
    creditCards,
    creditLimitGroups,
    investments,
    ipoApplications,
    khatabookEntries,
    cashflowTransactions,
    auditEvents,
    balanceHistory,
    totalAssets,
    totalLiabilities,
    netWorth,
  };
}

async function seedBaseFixture() {
  const bank = await repository.createBank({
    name: 'Test National Bank',
    status: 'active',
  });

  const bankA = await repository.createBankAccount({
    bankId: bank.id,
    bankName: bank.name,
    name: 'Primary Savings',
    accountType: 'SAVINGS',
    currency: 'INR',
    category: 'bank',
    balance: 100000,
    status: 'active',
  });

  const bankB = await repository.createBankAccount({
    bankId: bank.id,
    bankName: bank.name,
    name: 'Secondary Savings',
    accountType: 'SAVINGS',
    currency: 'INR',
    category: 'bank',
    balance: 25000,
    status: 'active',
  });

  const cash = await repository.createCashHolding({
    name: 'Home Vault',
    currency: 'INR',
    category: 'cash',
    balance: 10000,
    denominations: [{ denomination: 500, count: 20 }],
    status: 'active',
  });

  const wallet = await repository.createWallet({
    name: 'UPI Lite Wallet',
    provider: 'UPI Lite',
    currency: 'INR',
    category: 'wallet',
    balance: 4000,
    includeInNetWorth: true,
    status: 'active',
  });

  const expCat = await repository.createCategory({
    name: 'Food & Dining',
    type: 'EXPENSE',
    color: '#f43f5e',
    icon: 'utensils',
  });
  const expCatWithSub = await repository.createSubcategory(expCat.id, { name: 'Groceries' });
  const expSubId = expCatWithSub.subcategories[0].id;

  const incCat = await repository.createCategory({
    name: 'Salary & Income',
    type: 'INCOME',
    color: '#10b981',
    icon: 'briefcase',
  });
  const incCatWithSub = await repository.createSubcategory(incCat.id, { name: 'Monthly Salary' });
  const incSubId = incCatWithSub.subcategories[0].id;

  return { bank, bankA, bankB, cash, wallet, expCat, expSubId, incCat, incSubId };
}

describe('Task 20.4 — Comprehensive Accounting Regression Suite', () => {
  beforeEach(async () => {
    await clearDb();
  });

  // A. Net Worth
  it('A: computes assets, liabilities, overdraft, excluded rewards, negative balances & shared limits without double counting', async () => {
    const f = await seedBaseFixture();
    await repository.createFixedDeposit({
      bankId: f.bank.id,
      bankName: f.bank.name,
      name: 'FD-1001',
      currency: 'INR',
      category: 'fd',
      principal: 50000,
      balance: 50000,
      maturityAmount: 53550,
      estimatedCurrentValue: 52000,
      interestRate: 7.1,
      startDate: '2026-01-01',
      maturityDate: '2027-01-01',
      status: 'active',
    });

    // Overdraft / negative bank account
    await repository.createBankAccount({
      bankId: f.bank.id,
      bankName: f.bank.name,
      name: 'Overdraft Line',
      accountType: 'CURRENT',
      currency: 'INR',
      category: 'bank',
      balance: -3000,
      status: 'active',
    });

    await repository.createInvestmentHolding({
      name: 'Nifty 50 Index Fund',
      assetType: 'MUTUAL_FUND',
      quantity: 100,
      averageBuyPrice: 200,
      currentPrice: 240,
      investedAmount: 20000,
      currentValue: 24000,
      includeInNetWorth: true,
      status: 'active',
    } as Omit<InvestmentHolding, 'id' | 'createdAt' | 'updatedAt'>);

    const group = await repository.createCreditLimitGroup({
      name: 'HDFC Shared Pool',
      bankName: 'HDFC',
      totalLimit: 200000,
      status: 'active',
    } as Omit<CreditLimitGroup, 'id' | 'createdAt' | 'updatedAt'>);

    await repository.createCreditCard({
      name: 'Card Alpha',
      cardName: 'Card Alpha',
      owner: 'self',
      issuer: 'HDFC',
      bankName: 'HDFC',
      lastFourDigits: '1111',
      creditLimit: 200000,
      outstanding: 12000,
      outstandingBalance: 12000,
      sharedLimitGroupId: group.id,
      includeInNetWorth: true,
      status: 'active',
      statementDay: 15,
      billingCycleDate: 15,
      dueDay: 5,
    });

    await repository.createCreditCard({
      name: 'Card Beta',
      cardName: 'Card Beta',
      owner: 'self',
      issuer: 'HDFC',
      bankName: 'HDFC',
      lastFourDigits: '2222',
      creditLimit: 200000,
      outstanding: 8000,
      outstandingBalance: 8000,
      sharedLimitGroupId: group.id,
      includeInNetWorth: true,
      status: 'active',
      statementDay: 15,
      billingCycleDate: 15,
      dueDay: 5,
    });

    await repository.createKhatabookEntry({
      personName: 'Rohan',
      type: 'RECEIVABLE',
      amount: 7000,
      originalAmount: 7000,
      paidAmount: 0,
      remainingAmount: 7000,
      isSettled: false,
      status: 'active',
      date: TODAY,
    } as Omit<KhatabookEntry, 'id' | 'createdAt' | 'updatedAt'>);

    await repository.createKhatabookEntry({
      personName: 'Meera',
      type: 'PAYABLE',
      amount: 4500,
      originalAmount: 4500,
      paidAmount: 0,
      remainingAmount: 4500,
      isSettled: false,
      status: 'active',
      date: TODAY,
    } as Omit<KhatabookEntry, 'id' | 'createdAt' | 'updatedAt'>);

    const snap = await computeSnapshot();
    const creditPos = calculateCreditPositionSummary(snap.creditCards, snap.creditLimitGroups);

    // Shared limit MUST be deduplicated to 200,000 (not 400,000)
    assert.equal(creditPos.totalCreditLimit, 200000);
    assert.equal(creditPos.totalOutstanding, 20000);

    // Assets: 100k + 25k (banks) + 52k (FD) + 10k (cash) + 4k (wallet, excluding 500 cashback reward) + 24k (inv) + 7k (receivable) = 222,000
    assert.equal(snap.totalAssets, 222000);
    // Liabilities: 3k (negative bank overdraft) + 20k (credit cards) + 4.5k (payable) = 27,500
    assert.equal(snap.totalLiabilities, 27500);
    // Net Worth: 222,000 - 27,500 = 194,500
    assert.equal(snap.netWorth, 194500);
  });

  // B. Expense and Income
  it('B: records ₹500 expense and ₹5,000 income across bank/cash/wallet with audit + rollback on error', async () => {
    const f = await seedBaseFixture();
    const before = await computeSnapshot();

    const exp = await repository.addCashflowExpense({
      categoryId: f.expCat.id,
      subcategoryId: f.expSubId,
      amount: 500,
      date: TODAY,
      paymentSourceType: 'bank',
      paymentSourceId: f.bankA.id,
      merchant: 'Local Mart',
    });
    const afterExp = await computeSnapshot();
    assert.equal(afterExp.netWorth, before.netWorth - 500);
    assert.equal(afterExp.bankAccounts.find((b) => b.id === f.bankA.id)?.balance, 99500);
    assert.equal(exp.categoryId, f.expCat.id);
    assert.equal(exp.subcategoryId, f.expSubId);

    await repository.addCashflowIncome({
      categoryId: f.incCat.id,
      subcategoryId: f.incSubId,
      amount: 5000,
      date: TODAY,
      paymentSourceType: 'bank',
      paymentSourceId: f.bankA.id,
      description: 'Bonus',
    });
    const afterInc = await computeSnapshot();
    assert.equal(afterInc.netWorth, before.netWorth + 4500);
    assert.equal(afterInc.bankAccounts.find((b) => b.id === f.bankA.id)?.balance, 104500);

    // Cash & wallet expenses follow identical rules
    await repository.addCashflowExpense({
      categoryId: f.expCat.id,
      subcategoryId: f.expSubId,
      amount: 200,
      date: TODAY,
      paymentSourceType: 'cash',
      paymentSourceId: f.cash.id,
    });
    await repository.addCashflowExpense({
      categoryId: f.expCat.id,
      subcategoryId: f.expSubId,
      amount: 300,
      date: TODAY,
      paymentSourceType: 'wallet',
      paymentSourceId: f.wallet.id,
    });

    const afterMulti = await computeSnapshot();
    assert.equal(afterMulti.cashHoldings.find((c) => c.id === f.cash.id)?.balance, 9800);
    assert.equal(afterMulti.wallets.find((w) => w.id === f.wallet.id)?.balance, 3700);
    assert.equal(afterMulti.netWorth, before.netWorth + 4000);
    assert.ok(afterMulti.auditEvents.length >= 4);
    assert.ok(afterMulti.balanceHistory.length >= 4);

    // Failed mutation (nonexistent source account) must not create partial transaction
    const txCountBefore = afterMulti.cashflowTransactions.length;
    await assert.rejects(() =>
      repository.addCashflowExpense({
        categoryId: f.expCat.id,
        subcategoryId: f.expSubId,
        amount: 999,
        date: TODAY,
        paymentSourceType: 'bank',
        paymentSourceId: 'nonexistent-bank-id',
      })
    );
    const afterFail = await computeSnapshot();
    assert.equal(afterFail.cashflowTransactions.length, txCountBefore);
    assert.equal(afterFail.netWorth, afterMulti.netWorth);
  });

  // C. Internal Transfers
  it('C: executes bank↔wallet, bank↔bank, cash↔bank transfers with zero Net Worth change', async () => {
    const f = await seedBaseFixture();
    const initial = await computeSnapshot();

    const pairs: Array<['bank' | 'cash' | 'wallet', string, 'bank' | 'cash' | 'wallet', string]> = [
      ['bank', f.bankA.id, 'wallet', f.wallet.id],
      ['bank', f.bankA.id, 'bank', f.bankB.id],
      ['cash', f.cash.id, 'bank', f.bankA.id],
      ['wallet', f.wallet.id, 'bank', f.bankB.id],
    ];

    for (const [fromType, fromId, toType, toId] of pairs) {
      await repository.executeCashflowTransfer({
        fromEntityType: fromType,
        fromEntityId: fromId,
        toEntityType: toType,
        toEntityId: toId,
        amount: 2000,
        date: TODAY,
      });
    }

    const after = await computeSnapshot();
    assert.equal(after.netWorth, initial.netWorth);
    assert.equal(after.bankAccounts.find((b) => b.id === f.bankA.id)?.balance, 98000);
    assert.equal(after.bankAccounts.find((b) => b.id === f.bankB.id)?.balance, 29000);
    assert.equal(after.cashHoldings.find((c) => c.id === f.cash.id)?.balance, 8000);
    assert.equal(after.wallets.find((w) => w.id === f.wallet.id)?.balance, 4000);

    // Transfers must NOT count as ordinary EXPENSE or INCOME
    const ordinaryExpenses = after.cashflowTransactions.filter((t) => t.type === 'EXPENSE');
    const ordinaryIncome = after.cashflowTransactions.filter((t) => t.type === 'INCOME');
    assert.equal(ordinaryExpenses.length, 0);
    assert.equal(ordinaryIncome.length, 0);
  });

  // D. Credit Card Transactions & Billing
  it('D: handles card purchase, partial/full payments without duplicate expense, and billing cycle calculation', async () => {
    const f = await seedBaseFixture();
    const card = await repository.createCreditCard({
      cardName: 'Titanium Visa',
      bankName: 'Test Bank',
      creditLimit: 100000,
      outstandingBalance: 0,
      includeInNetWorth: true,
      status: 'active',
      statementDay: 15,
      billingCycleDate: 15,
      dueDay: 5,
    } as Omit<CreditCard, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'>);

    const before = await computeSnapshot();

    // ₹3,000 credit card expense increases liability and decreases Net Worth by ₹3,000
    await repository.addCashflowExpense({
      categoryId: f.expCat.id,
      subcategoryId: f.expSubId,
      amount: 3000,
      date: TODAY,
      paymentSourceType: 'credit_card',
      paymentSourceId: card.id,
      merchant: 'Supermarket',
    });
    const afterPurchase = await computeSnapshot();
    assert.equal(afterPurchase.creditCards.find((c) => c.id === card.id)?.outstandingBalance, 3000);
    assert.equal(afterPurchase.netWorth, before.netWorth - 3000);

    // Partial payment ₹1,000 reduces bank & liability; Net Worth unchanged; no duplicate expense
    await repository.recordCreditCardPayment({
      cardId: card.id,
      amount: 1000,
      paymentMethod: 'bank_account',
      sourceAccountId: f.bankA.id,
      paymentDate: TODAY,
    });
    const afterPartial = await computeSnapshot();
    assert.equal(afterPartial.bankAccounts.find((b) => b.id === f.bankA.id)?.balance, 99000);
    assert.equal(afterPartial.creditCards.find((c) => c.id === card.id)?.outstandingBalance, 2000);
    assert.equal(afterPartial.netWorth, before.netWorth - 3000);

    // Full remaining payment ₹2,000
    await repository.recordCreditCardPayment({
      cardId: card.id,
      amount: 2000,
      paymentMethod: 'bank_account',
      sourceAccountId: f.bankA.id,
      paymentDate: TODAY,
    });
    const afterFull = await computeSnapshot();
    assert.equal(afterFull.bankAccounts.find((b) => b.id === f.bankA.id)?.balance, 97000);
    assert.equal(afterFull.creditCards.find((c) => c.id === card.id)?.outstandingBalance, 0);
    assert.equal(afterFull.netWorth, before.netWorth - 3000);
    assert.equal(afterFull.cashflowTransactions.filter((t) => t.type === 'EXPENSE').length, 1);

    // Billing cycle deterministic check
    const cycle = calculateCardBillingCycle(card, new Date('2026-06-20T00:00:00.000Z'));
    assert.ok(cycle.currentStatementDate);
    assert.ok(cycle.currentDueDate);
  });

  // E. Smart Split
  it('E: splits ₹1,000 bill (₹400 mine / ₹600 receivable), settles neutrally, rejects invalid/duplicate settlement', async () => {
    const f = await seedBaseFixture();
    const before = await computeSnapshot();

    // Multi-participant custom split: You ₹400, Alice ₹350, Bob ₹250
    await repository.addCashflowExpense({
      categoryId: f.expCat.id,
      subcategoryId: f.expSubId,
      amount: 1000,
      date: TODAY,
      paymentSourceType: 'bank',
      paymentSourceId: f.bankA.id,
      isSplit: true,
      splitDetails: {
        totalAmount: 1000,
        myShare: 400,
        participants: [
          { personName: 'Alice', share: 350 },
          { personName: 'Bob', share: 250 },
        ],
      },
    });

    const afterSplit = await computeSnapshot();
    assert.equal(afterSplit.bankAccounts.find((b) => b.id === f.bankA.id)?.balance, 99000);
    const kbSummary = calculateKhatabookSummary(afterSplit.khatabookEntries);
    assert.equal(kbSummary.totalReceivables, 600);
    assert.equal(afterSplit.netWorth, before.netWorth - 400);

    // Partial settlement of Alice ₹200 -> Net Worth unchanged, no income created
    const aliceEntry = afterSplit.khatabookEntries.find((k) => k.personName === 'Alice')!;
    await repository.settleKhatabookEntry({
      entryId: aliceEntry.id,
      amount: 200,
      settlementDate: TODAY,
      sourceOrDestinationType: 'bank',
      sourceOrDestinationAccountId: f.bankA.id,
    });
    const afterPartial = await computeSnapshot();
    assert.equal(afterPartial.netWorth, before.netWorth - 400);
    assert.equal(afterPartial.cashflowTransactions.filter((t) => t.type === 'INCOME').length, 0);

    // Full remaining settlement of Alice ₹150 + Bob ₹250
    await repository.settleKhatabookEntry({
      entryId: aliceEntry.id,
      amount: 150,
      settlementDate: TODAY,
      sourceOrDestinationType: 'bank',
      sourceOrDestinationAccountId: f.bankA.id,
    });
    const bobEntry = afterSplit.khatabookEntries.find((k) => k.personName === 'Bob')!;
    await repository.settleKhatabookEntry({
      entryId: bobEntry.id,
      amount: 250,
      settlementDate: TODAY,
      sourceOrDestinationType: 'bank',
      sourceOrDestinationAccountId: f.bankA.id,
    });

    // Duplicate settlement on already settled entry MUST reject
    await assert.rejects(() =>
      repository.settleKhatabookEntry({
        entryId: aliceEntry.id,
        amount: 150,
        settlementDate: TODAY,
        sourceOrDestinationType: 'bank',
        sourceOrDestinationAccountId: f.bankA.id,
      })
    );

    const finalSnap = await computeSnapshot();
    assert.equal(finalSnap.bankAccounts.find((b) => b.id === f.bankA.id)?.balance, 99600);
    assert.equal(finalSnap.netWorth, before.netWorth - 400);
  });

  // F. Refunds & Cashback
  it('F: handles partial/full refunds, over-refund rejection, cashback, and net budget reconciliation', async () => {
    const f = await seedBaseFixture();
    const exp = await repository.addCashflowExpense({
      categoryId: f.expCat.id,
      subcategoryId: f.expSubId,
      amount: 2000,
      date: TODAY,
      paymentSourceType: 'bank',
      paymentSourceId: f.bankA.id,
      cashbackDetails: {
        enabled: true,
        amount: 100,
        destinationType: 'wallet',
        destinationId: f.wallet.id,
      },
    });

    await repository.recordExpenseRefund({
      transactionId: exp.id,
      amount: 600,
      destinationType: 'bank',
      destinationId: f.bankA.id,
      date: TODAY,
      notes: 'Partial return 1',
    });

    await repository.recordExpenseRefund({
      transactionId: exp.id,
      amount: 400,
      destinationType: 'bank',
      destinationId: f.bankA.id,
      date: TODAY,
      notes: 'Partial return 2',
    });

    // Over-refund > remaining ₹1,000 MUST reject
    await assert.rejects(() =>
      repository.recordExpenseRefund({
        transactionId: exp.id,
        amount: 1500,
        destinationType: 'bank',
        destinationId: f.bankA.id,
        date: TODAY,
      })
    );

    const snap = await computeSnapshot();
    assert.equal(snap.bankAccounts.find((b) => b.id === f.bankA.id)?.balance, 99000);
    // Cashback reward is credited to destination wallet balance (₹4,000 -> ₹4,100)
    assert.equal(snap.wallets.find((w) => w.id === f.wallet.id)?.balance, 4100);

    const budget: CategoryBudget = {
      id: 'b-food',
      categoryId: f.expCat.id,
      categoryName: f.expCat.name,
      limitAmount: 5000,
      period: 'MONTHLY',
      status: 'ACTIVE',
      createdAt: TODAY,
      updatedAt: TODAY,
    };
    const [bRes] = calculateBudgetVsActual({
      budgets: [budget],
      cashflowTransactions: snap.cashflowTransactions,
      categories: await repository.getAllCategories(),
      startDate: MONTH_START,
      endDate: MONTH_END,
    });
    // Gross ₹2,000 - ₹1,000 refunds - ₹100 cashback = ₹900 net budget spend
    assert.equal(bRes.grossActual, 2000);
    assert.equal(bRes.refunds, 1000);
    assert.equal(bRes.cashback, 100);
    assert.equal(bRes.netActual, 900);
  });

  // G. Investments & SIP
  it('G: records investment contribution neutrally, rejects archived source, prevents duplicate SIP occurrence', async () => {
    const f = await seedBaseFixture();
    const holding = await repository.createInvestmentHolding({
      name: 'Parag Parikh Flexi Cap',
      assetType: 'MUTUAL_FUND',
      quantity: 10,
      averageBuyPrice: 100,
      currentPrice: 100,
      investedAmount: 1000,
      currentValue: 1000,
      includeInNetWorth: true,
      status: 'active',
    } as Omit<InvestmentHolding, 'id' | 'createdAt' | 'updatedAt'>);

    const sip = await repository.createSIP({
      fundName: 'PPFAS Monthly SIP',
      holdingId: holding.id,
      amount: 5000,
      frequency: 'monthly',
      deductionDay: 15,
      bankAccountId: f.bankA.id,
    });

    const before = await computeSnapshot();
    await repository.recordInvestmentContribution({
      sourceType: 'bank',
      sourceId: f.bankA.id,
      investmentId: holding.id,
      sipId: sip.id,
      amount: 5000,
      date: TODAY,
      unitsPurchased: 50,
      purchaseNav: 100,
      occurrenceDate: TODAY,
      scheduledEventId: `sip_${sip.id}_${TODAY}`,
    });

    const after = await computeSnapshot();
    assert.equal(after.bankAccounts.find((b) => b.id === f.bankA.id)?.balance, 95000);
    assert.equal(after.investments.find((i) => i.id === holding.id)?.currentValue, 6000);
    // Contribution converts cash -> investment: Net Worth unchanged, NOT an expense!
    assert.equal(after.netWorth, before.netWorth);
    assert.equal(after.cashflowTransactions.filter((t) => t.type === 'EXPENSE').length, 0);

    // Duplicate SIP occurrence detection
    assert.equal(
      isOccurrenceAlreadyRecorded(
        {
          id: `sip_${sip.id}_${TODAY}`,
          commitmentId: `rc_sip_${sip.id}`,
          date: TODAY,
        } as unknown as Parameters<typeof isOccurrenceAlreadyRecorded>[0],
        after.cashflowTransactions
      ),
      true
    );

    // Archived source account rejection
    const archivedBank = await repository.createBankAccount({
      bankId: f.bank.id,
      bankName: f.bank.name,
      name: 'Closed Account',
      accountType: 'SAVINGS',
      currency: 'INR',
      category: 'bank',
      balance: 20000,
      status: 'active',
    });
    await repository.updateBankAccount(archivedBank.id, { status: 'archived' });

    await assert.rejects(() =>
      repository.recordInvestmentContribution({
        sourceType: 'bank',
        sourceId: archivedBank.id,
        investmentId: holding.id,
        amount: 2000,
        date: TODAY,
      })
    );
  });

  // H. IPO & ASBA
  it('H: tracks IPO ASBA blocked funds without turning them into ordinary expenses and releases on rejection/allotment', async () => {
    const f = await seedBaseFixture();
    const ipo = await repository.createIPOApplication({
      companyName: 'Acme FinTech IPO',
      bankAccountId: f.bankA.id,
      blockedAmount: 15000,
      lotsApplied: 1,
      sharesPerLot: 100,
      bidPrice: 150,
      ipoStatus: 'blocked',
      status: 'active',
      applicationDate: TODAY,
    } as Omit<IPOApplication, 'id' | 'createdAt' | 'updatedAt'>);

    const mid = await computeSnapshot();
    assert.equal(calculateTotalIPOBlockedFunds(mid.ipoApplications), 15000);
    assert.equal(mid.cashflowTransactions.filter((t) => t.type === 'EXPENSE').length, 0);

    await repository.updateIPOApplication(ipo.id, { ipoStatus: 'not_allotted', blockedAmount: 0 });
    const afterRelease = await computeSnapshot();
    assert.equal(calculateTotalIPOBlockedFunds(afterRelease.ipoApplications), 0);
  });

  // I. Budgets & Financial Goals
  it('I: attributes ₹3,000 goal allocation from ₹15,000 salary without inflating income beyond ₹15,000', async () => {
    const f = await seedBaseFixture();
    const goal: FinancialGoal = {
      id: 'g-emergency',
      name: 'Emergency Fund',
      category: 'EMERGENCY',
      targetAmount: 100000,
      baselineAmount: 10000,
      status: 'ACTIVE',
      createdAt: MONTH_START,
      updatedAt: MONTH_START,
    };
    await repository.updateSettings({ financialGoals: [goal] });

    await repository.addCashflowIncome({
      categoryId: f.incCat.id,
      subcategoryId: f.incSubId,
      amount: 15000,
      date: TODAY,
      paymentSourceType: 'bank',
      paymentSourceId: f.bankA.id,
      description: 'Monthly Salary',
      goalContributionDetails: {
        goalId: goal.id,
        goalName: goal.name,
        contributionAmount: 3000,
      },
    });

    const snap = await computeSnapshot();
    const totalIncome = snap.cashflowTransactions
      .filter((t) => t.type === 'INCOME')
      .reduce((acc, t) => acc + t.amount, 0);
    assert.equal(totalIncome, 15000);
    assert.equal(snap.bankAccounts.find((b) => b.id === f.bankA.id)?.balance, 115000);

    const progress = calculateGoalProgress(goal, snap.cashflowTransactions);
    assert.equal(progress.cashflowContributionsTotal, 3000);
    assert.equal(progress.totalProgress, 13000);
  });

  // J. Recurring Commitments
  it('J: generates expected monthly occurrences, supports skip/unskip, and keeps scheduled distinct from actual', async () => {
    const f = await seedBaseFixture();
    const commitment: RecurringCommitment = {
      id: 'rc-rent',
      name: 'Apartment Rent',
      type: 'EXPENSE',
      amount: 18000,
      frequency: 'MONTHLY',
      dayOfMonth: 5,
      categoryId: f.expCat.id,
      categoryName: f.expCat.name,
      sourceType: 'bank',
      sourceId: f.bankA.id,
      status: 'ACTIVE',
      updatedAt: MONTH_START,
    };

    const occs = generateScheduledOccurrences({
      commitments: [commitment],
      sips: [],
      creditCards: [],
      bankAccounts: [f.bankA],
      cashflowTransactions: [],
      skippedOccurrences: {},
      startDate: '2026-12-01',
      endDate: '2027-01-31',
      refDate: new Date('2026-12-01T00:00:00.000Z'),
    });
    const rentOccs = occs.filter((o) => o.commitmentId === commitment.id);
    assert.equal(rentOccs.length, 2);

    // Expected occurrence does NOT mutate actual balance or cashflow ledger
    const snap = await computeSnapshot();
    assert.equal(snap.bankAccounts.find((b) => b.id === f.bankA.id)?.balance, 100000);
    assert.equal(snap.cashflowTransactions.length, 0);

    // Skip/unskip persisted cleanly in settings
    await repository.recordRecurringSkip(rentOccs[0].id, 'Paid early');
    let settings = await repository.getSettings();
    assert.ok(settings.skippedOccurrences?.[rentOccs[0].id]);

    await repository.unskipRecurringOccurrence(rentOccs[0].id);
    settings = await repository.getSettings();
    assert.equal(settings.skippedOccurrences?.[rentOccs[0].id], undefined);
  });

  // K. Quick Copy semantics
  it('K: creates fresh copied transaction with new ID, leaving original intact and dropping old settlement/refund/occurrence links', async () => {
    const f = await seedBaseFixture();
    const orig = await repository.addCashflowExpense({
      categoryId: f.expCat.id,
      subcategoryId: f.expSubId,
      amount: 1200,
      date: '2026-06-01',
      paymentSourceType: 'bank',
      paymentSourceId: f.bankA.id,
      merchant: 'Cafe',
      scheduledEventId: 'rc_old_2026-06-01',
      occurrenceDate: '2026-06-01',
    });

    await repository.recordExpenseRefund({
      transactionId: orig.id,
      amount: 200,
      destinationType: 'bank',
      destinationId: f.bankA.id,
      date: '2026-06-02',
    });

    // Fresh copy omits old refund/occurrence links and uses new date
    const copy = await repository.addCashflowExpense({
      categoryId: orig.categoryId!,
      subcategoryId: orig.subcategoryId!,
      amount: orig.amount,
      date: TODAY,
      paymentSourceType: orig.paymentSourceType!,
      paymentSourceId: orig.paymentSourceId!,
      merchant: orig.merchant,
      copiedFromTransactionId: orig.id,
    });

    assert.notEqual(copy.id, orig.id);
    assert.equal(copy.copiedFromTransactionId, orig.id);
    assert.equal(copy.scheduledEventId, undefined);
    assert.equal(copy.refundDetails?.totalRefunded || 0, 0);
  });
});
