/**
 * Afinity Task 20.4 — Reproducible Performance Benchmark Script
 * Measures authoritative services across synthetic isolated datasets (100, 1,000, 5,000, 10,000 transactions).
 *
 * Run with:
 *   npx tsx scripts/benchmark_task20_4.ts
 */

import { performance } from 'node:perf_hooks';
import {
  calculateTotalAssets,
  calculateTotalLiabilities,
  calculateNetWorth,
} from '../src/services/calculations';
import { calculateBudgetVsActual } from '../src/services/budgetService';
import { generateFinancialHealthReport } from '../src/services/financialHealthService';
import { runDataIntegrityReconciliation } from '../src/services/dataIntegrityService';
import type {
  BankAccount,
  CashHoldingAccount,
  DigitalWallet,
  CreditCard,
  FixedDepositAccount,
  InvestmentHolding,
  KhatabookEntry,
  CashflowTransaction,
  TransactionCategory,
  CategoryBudget,
  FinancialGoal,
} from '../src/types';

function makeTransactions(count: number): CashflowTransaction[] {
  const list: CashflowTransaction[] = [];
  for (let i = 0; i < count; i++) {
    const day = String((i % 28) + 1).padStart(2, '0');
    const month = String(((i >> 5) % 12) + 1).padStart(2, '0');
    const isIncome = i % 10 === 0;
    list.push({
      id: `tx_${i}`,
      type: isIncome ? 'INCOME' : 'EXPENSE',
      amount: isIncome ? 15000 + (i % 5) * 1000 : 120 + (i % 30) * 50,
      date: `2026-${month}-${day}`,
      categoryId: isIncome ? 'cat_inc' : i % 2 === 0 ? 'cat_food' : 'cat_travel',
      categoryName: isIncome ? 'Salary' : i % 2 === 0 ? 'Food' : 'Travel',
      subcategoryId: isIncome ? 'sub_sal' : 'sub_gen',
      subcategoryName: isIncome ? 'Salary' : 'General',
      paymentSourceType: 'bank',
      paymentSourceId: 'bank_1',
      merchant: `Merchant ${i % 50}`,
      createdAt: `2026-${month}-${day}T10:00:00.000Z`,
      updatedAt: `2026-${month}-${day}T10:00:00.000Z`,
    });
  }
  return list;
}

function bench(label: string, iterations: number, fn: () => unknown): number {
  fn(); // warm-up
  const t0 = performance.now();
  for (let i = 0; i < iterations; i++) {
    fn();
  }
  const avg = (performance.now() - t0) / iterations;
  console.log(`  ${label.padEnd(36)} ${avg.toFixed(3)} ms/op (${iterations} runs)`);
  return avg;
}

const bankAccounts: BankAccount[] = [
  {
    id: 'bank_1',
    bankId: 'b1',
    bankName: 'Test Bank',
    name: 'Primary',
    accountType: 'SAVINGS',
    currency: 'INR',
    category: 'bank',
    balance: 250000,
    status: 'active',
    createdAt: '2026-01-01',
    updatedAt: '2026-06-01',
    lastUpdated: '2026-06-01',
  },
];
const cashHoldings: CashHoldingAccount[] = [
  {
    id: 'cash_1',
    name: 'Vault',
    currency: 'INR',
    category: 'cash',
    balance: 20000,
    denominations: [],
    status: 'active',
    createdAt: '2026-01-01',
    updatedAt: '2026-06-01',
    lastUpdated: '2026-06-01',
  },
];
const wallets: DigitalWallet[] = [
  {
    id: 'w_1',
    name: 'Wallet',
    provider: 'UPI',
    currency: 'INR',
    category: 'wallet',
    balance: 5000,
    includeInNetWorth: true,
    status: 'active',
    createdAt: '2026-01-01',
    updatedAt: '2026-06-01',
    lastUpdated: '2026-06-01',
  },
];
const fixedDeposits: FixedDepositAccount[] = [];
const creditCards: CreditCard[] = [
  {
    id: 'cc_1',
    name: 'Card',
    cardName: 'Card',
    owner: 'self',
    issuer: 'Test Bank',
    bankName: 'Test Bank',
    lastFourDigits: '1234',
    creditLimit: 200000,
    outstanding: 18000,
    outstandingBalance: 18000,
    includeInNetWorth: true,
    status: 'active',
    statementDay: 15,
    billingCycleDate: 15,
    dueDay: 5,
    createdAt: '2026-01-01',
    updatedAt: '2026-06-01',
    lastUpdated: '2026-06-01',
  },
];
const investments: InvestmentHolding[] = [
  {
    id: 'inv_1',
    name: 'Index Fund',
    assetType: 'MUTUAL_FUND',
    quantity: 1000,
    averageBuyPrice: 120,
    currentPrice: 150,
    investedAmount: 120000,
    currentValue: 150000,
    includeInNetWorth: true,
    status: 'active',
    createdAt: '2026-01-01',
    updatedAt: '2026-06-01',
  } as InvestmentHolding,
];
const khatabookEntries: KhatabookEntry[] = [];
const categories: TransactionCategory[] = [
  {
    id: 'cat_food',
    name: 'Food',
    type: 'EXPENSE',
    color: '#f43f5e',
    icon: 'utensils',
    status: 'active',
    order: 1,
    subcategories: [
      { id: 'sub_gen', categoryId: 'cat_food', categoryType: 'EXPENSE', name: 'General', status: 'active', order: 1, createdAt: '2026-01-01', updatedAt: '2026-01-01' },
    ],
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  },
  {
    id: 'cat_travel',
    name: 'Travel',
    type: 'EXPENSE',
    color: '#3b82f6',
    icon: 'car',
    status: 'active',
    order: 2,
    subcategories: [
      { id: 'sub_gen', categoryId: 'cat_travel', categoryType: 'EXPENSE', name: 'General', status: 'active', order: 1, createdAt: '2026-01-01', updatedAt: '2026-01-01' },
    ],
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  },
  {
    id: 'cat_inc',
    name: 'Salary',
    type: 'INCOME',
    color: '#10b981',
    icon: 'briefcase',
    status: 'active',
    order: 3,
    subcategories: [
      { id: 'sub_sal', categoryId: 'cat_inc', categoryType: 'INCOME', name: 'Salary', status: 'active', order: 1, createdAt: '2026-01-01', updatedAt: '2026-01-01' },
    ],
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  },
];
const budgets: CategoryBudget[] = [
  {
    id: 'b1',
    categoryId: 'cat_food',
    categoryName: 'Food',
    limitAmount: 15000,
    period: 'MONTHLY',
    status: 'ACTIVE',
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  },
  {
    id: 'b2',
    categoryId: 'cat_travel',
    categoryName: 'Travel',
    limitAmount: 10000,
    period: 'MONTHLY',
    status: 'ACTIVE',
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  },
];
const goals: FinancialGoal[] = [
  {
    id: 'g1',
    name: 'Emergency Fund',
    category: 'EMERGENCY',
    targetAmount: 300000,
    baselineAmount: 100000,
    status: 'ACTIVE',
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  },
];

const calcInput = {
  bankAccounts,
  fixedDeposits,
  cashHoldings,
  wallets,
  investments,
  creditCards,
  creditLimitGroups: [],
  khatabookEntries,
  ipoApplications: [],
};

const totalAssets = calculateTotalAssets(calcInput);
const totalLiabilities = calculateTotalLiabilities(calcInput);
const netWorth = calculateNetWorth(totalAssets, totalLiabilities);
const liquidAssets = 275000;

console.log(`Afinity Task 20.4 Performance Benchmark — Node ${process.version} (${process.platform}/${process.arch})`);
console.log('-----------------------------------------------------------------------');

bench('Net Worth Calculation', 200, () => {
  const a = calculateTotalAssets(calcInput);
  const l = calculateTotalLiabilities(calcInput);
  return calculateNetWorth(a, l);
});

for (const size of [100, 1000, 5000, 10000]) {
  const txs = makeTransactions(size);
  const iters = size <= 1000 ? 30 : 10;
  console.log(`\nDataset: ${size.toLocaleString()} transactions`);

  bench('Monthly filter (2026-06)', iters, () =>
    txs.filter((t) => t.date >= '2026-06-01' && t.date <= '2026-06-30')
  );
  bench('Search + category filter', iters, () =>
    txs.filter((t) => t.categoryId === 'cat_food' && (t.merchant || '').includes('12'))
  );
  bench('Date sort (desc, localeCompare)', iters, () =>
    [...txs].sort((a, b) => b.date.localeCompare(a.date))
  );
  bench('Date sort (desc, ISO compare)', iters, () =>
    [...txs].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  );
  bench('Cashflow aggregation', iters, () => {
    let inc = 0;
    let exp = 0;
    for (let i = 0; i < txs.length; i++) {
      if (txs[i].type === 'INCOME') inc += txs[i].amount;
      else if (txs[i].type === 'EXPENSE') exp += txs[i].amount;
    }
    return { inc, exp };
  });
  bench('Budget reconciliation', iters, () =>
    calculateBudgetVsActual({
      budgets,
      cashflowTransactions: txs,
      categories,
      startDate: '2026-06-01',
      endDate: '2026-06-30',
    })
  );
  bench('Financial Health report', Math.max(5, Math.floor(iters / 2)), () =>
    generateFinancialHealthReport({
      bankAccounts,
      cashHoldings,
      wallets,
      investments,
      creditCards,
      khatabookEntries,
      sips: [],
      cashflowTransactions: txs,
      transactionCategories: categories,
      categoryBudgets: budgets,
      financialGoals: goals,
      recurringCommitments: [],
      netWorth,
      totalAssets,
      totalLiabilities,
      liquidAssets,
      referenceDate: new Date('2026-06-15T10:00:00.000Z'),
    })
  );
  bench('Data Integrity reconciliation', Math.max(5, Math.floor(iters / 2)), () =>
    runDataIntegrityReconciliation({
      bankAccounts,
      fixedDeposits,
      cashHoldings,
      wallets,
      creditCards,
      creditLimitGroups: [],
      investments,
      khatabookEntries,
      sips: [],
      transfers: [],
      snapshots: [],
      auditEvents: [],
      cashflowTransactions: txs,
      transactionCategories: categories,
      categoryBudgets: budgets,
      financialGoals: goals,
      recurringCommitments: [],
      skippedOccurrences: {},
      netWorth,
      totalAssets,
      totalLiabilities,
      liquidAssets,
    })
  );
}
