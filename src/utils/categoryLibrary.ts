/**
 * Pure Category Library helpers (UI 17)
 * Computes real read-only relationship usage counts across Cashflow transactions,
 * active/archived budgets, and recurring commitments without mutating any record.
 */
import type {
  CashflowTransaction,
  CategoryBudget,
  RecurringCommitment,
  TransactionCategory,
  TransactionCategoryType,
} from '../types';

export interface CategoryUsageSummary {
  categoryId: string;
  transactionCount: number;
  budgetCount: number;
  activeBudgetCount: number;
  commitmentCount: number;
  activeCommitmentCount: number;
  totalReferences: number;
}

export interface SubcategoryUsageSummary {
  subcategoryId: string;
  transactionCount: number;
  budgetCount: number;
  commitmentCount: number;
  totalReferences: number;
}

export function buildCategoryUsageMap(
  categories: TransactionCategory[],
  transactions: CashflowTransaction[] = [],
  budgets: CategoryBudget[] = [],
  commitments: RecurringCommitment[] = []
): {
  byCategory: Record<string, CategoryUsageSummary>;
  bySubcategory: Record<string, SubcategoryUsageSummary>;
} {
  const byCategory: Record<string, CategoryUsageSummary> = {};
  const bySubcategory: Record<string, SubcategoryUsageSummary> = {};

  for (const cat of categories) {
    byCategory[cat.id] = {
      categoryId: cat.id,
      transactionCount: 0,
      budgetCount: 0,
      activeBudgetCount: 0,
      commitmentCount: 0,
      activeCommitmentCount: 0,
      totalReferences: 0,
    };
    for (const sub of cat.subcategories || []) {
      bySubcategory[sub.id] = {
        subcategoryId: sub.id,
        transactionCount: 0,
        budgetCount: 0,
        commitmentCount: 0,
        totalReferences: 0,
      };
    }
  }

  for (const tx of transactions) {
    if (tx.categoryId && byCategory[tx.categoryId]) {
      byCategory[tx.categoryId].transactionCount += 1;
      byCategory[tx.categoryId].totalReferences += 1;
    }
    if (tx.subcategoryId && bySubcategory[tx.subcategoryId]) {
      bySubcategory[tx.subcategoryId].transactionCount += 1;
      bySubcategory[tx.subcategoryId].totalReferences += 1;
    }
  }

  for (const b of budgets) {
    if (b.categoryId && byCategory[b.categoryId]) {
      byCategory[b.categoryId].budgetCount += 1;
      if (b.status === 'ACTIVE') byCategory[b.categoryId].activeBudgetCount += 1;
      byCategory[b.categoryId].totalReferences += 1;
    }
    for (const sb of b.subcategories || []) {
      if (sb.subcategoryId && bySubcategory[sb.subcategoryId]) {
        bySubcategory[sb.subcategoryId].budgetCount += 1;
        bySubcategory[sb.subcategoryId].totalReferences += 1;
      }
    }
  }

  for (const c of commitments) {
    if (c.categoryId && byCategory[c.categoryId]) {
      byCategory[c.categoryId].commitmentCount += 1;
      if (c.status === 'ACTIVE') byCategory[c.categoryId].activeCommitmentCount += 1;
      byCategory[c.categoryId].totalReferences += 1;
    }
    if (c.subcategoryId && bySubcategory[c.subcategoryId]) {
      bySubcategory[c.subcategoryId].commitmentCount += 1;
      bySubcategory[c.subcategoryId].totalReferences += 1;
    }
  }

  return { byCategory, bySubcategory };
}

export function findDuplicateCategoryName(
  categories: TransactionCategory[],
  type: TransactionCategoryType,
  name: string,
  excludeCategoryId?: string
): TransactionCategory | undefined {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return undefined;
  return categories.find(
    (c) =>
      c.type === type &&
      c.id !== excludeCategoryId &&
      c.name.trim().toLowerCase() === normalized
  );
}

export function findDuplicateSubcategoryName(
  parentCategory: TransactionCategory,
  name: string,
  excludeSubcategoryId?: string
): boolean {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return false;
  return (parentCategory.subcategories || []).some(
    (s) => s.id !== excludeSubcategoryId && s.name.trim().toLowerCase() === normalized
  );
}

export function describeUsageImpact(
  usage?: Pick<CategoryUsageSummary | SubcategoryUsageSummary, 'transactionCount' | 'budgetCount' | 'commitmentCount'>
): string[] {
  if (!usage) return [];
  const items: string[] = [];
  if (usage.transactionCount > 0) {
    items.push(`${usage.transactionCount} historical transaction${usage.transactionCount === 1 ? '' : 's'}`);
  }
  if (usage.budgetCount > 0) {
    items.push(`${usage.budgetCount} budget rule${usage.budgetCount === 1 ? '' : 's'}`);
  }
  if (usage.commitmentCount > 0) {
    items.push(`${usage.commitmentCount} recurring commitment${usage.commitmentCount === 1 ? '' : 's'}`);
  }
  return items;
}
