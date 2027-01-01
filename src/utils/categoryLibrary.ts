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

/* ── CF 04: Inline Category Creation, Validation, Search, Recents & Favorites ── */

export const MAX_CATEGORY_NAME_LENGTH = 50;

/**
 * Normalizes category/subcategory names by trimming edges and collapsing repeated whitespace.
 */
export function normalizeCategoryName(name: string): string {
  return (name || '').trim().replace(/\s+/g, ' ');
}

export interface CategoryValidationResult {
  valid: boolean;
  normalizedName: string;
  error?: string;
  duplicateCategory?: TransactionCategory;
  canRestoreArchived?: boolean;
}

export function validateCategoryInput(
  categories: TransactionCategory[],
  type: TransactionCategoryType,
  rawName: string,
  excludeCategoryId?: string
): CategoryValidationResult {
  const normalizedName = normalizeCategoryName(rawName);
  if (!normalizedName) {
    return { valid: false, normalizedName: '', error: 'Please enter a category name.' };
  }
  if (normalizedName.length > MAX_CATEGORY_NAME_LENGTH) {
    return {
      valid: false,
      normalizedName,
      error: `Category name must be ${MAX_CATEGORY_NAME_LENGTH} characters or fewer.`,
    };
  }
  const needle = normalizedName.toLowerCase();
  const duplicate = (categories || []).find(
    (c) =>
      c.type === type &&
      c.id !== excludeCategoryId &&
      normalizeCategoryName(c.name).toLowerCase() === needle
  );
  if (duplicate) {
    const isArchived = (duplicate.status || '').toString().toLowerCase() === 'archived';
    const typeLabel = type === 'INCOME' ? 'income' : 'expense';
    return {
      valid: false,
      normalizedName,
      duplicateCategory: duplicate,
      canRestoreArchived: isArchived,
      error: isArchived
        ? `An archived ${typeLabel} category named "${duplicate.name}" already exists. Restore it instead of creating a duplicate.`
        : `An active ${typeLabel} category named "${duplicate.name}" already exists.`,
    };
  }
  return { valid: true, normalizedName };
}

export interface SubcategoryValidationResult {
  valid: boolean;
  normalizedName: string;
  error?: string;
  canRestoreArchived?: boolean;
  duplicateSubcategoryId?: string;
}

export function validateSubcategoryInput(
  parentCategory: TransactionCategory | null | undefined,
  rawName: string,
  excludeSubcategoryId?: string
): SubcategoryValidationResult {
  if (!parentCategory) {
    return { valid: false, normalizedName: '', error: 'Please select a valid parent category.' };
  }
  const parentStatus = (parentCategory.status || '').toString().toLowerCase();
  if (parentStatus === 'archived' || parentStatus === 'closed') {
    return {
      valid: false,
      normalizedName: normalizeCategoryName(rawName),
      error: `Cannot add a subcategory under archived category "${parentCategory.name}".`,
    };
  }
  const normalizedName = normalizeCategoryName(rawName);
  if (!normalizedName) {
    return { valid: false, normalizedName: '', error: 'Please enter a subcategory name.' };
  }
  if (normalizedName.length > MAX_CATEGORY_NAME_LENGTH) {
    return {
      valid: false,
      normalizedName,
      error: `Subcategory name must be ${MAX_CATEGORY_NAME_LENGTH} characters or fewer.`,
    };
  }
  const needle = normalizedName.toLowerCase();
  const duplicate = (parentCategory.subcategories || []).find(
    (s) =>
      s.id !== excludeSubcategoryId &&
      normalizeCategoryName(s.name).toLowerCase() === needle
  );
  if (duplicate) {
    const isArchived = (duplicate.status || '').toString().toLowerCase() === 'archived';
    return {
      valid: false,
      normalizedName,
      duplicateSubcategoryId: duplicate.id,
      canRestoreArchived: isArchived,
      error: isArchived
        ? `An archived subcategory "${duplicate.name}" already exists under ${parentCategory.name}. Restore it instead.`
        : `"${duplicate.name}" already exists under ${parentCategory.name}.`,
    };
  }
  return { valid: true, normalizedName };
}

export interface CategoryHierarchyMatch {
  category: TransactionCategory;
  subcategoryId: string;
  subcategoryName: string;
  isParentMatch: boolean;
  isParentOnly: boolean;
}

export interface CategorySearchResult {
  tokens: string[];
  matches: CategoryHierarchyMatch[];
  matchedParentIds: Set<string>;
}

/**
 * Multi-word AND case-insensitive search across parent category name, subcategory name, and category type.
 */
export function searchCategoryHierarchy(
  categories: TransactionCategory[],
  query: string
): CategorySearchResult {
  const normalized = normalizeCategoryName(query).toLowerCase();
  const tokens = normalized ? normalized.split(' ').filter(Boolean) : [];
  const matches: CategoryHierarchyMatch[] = [];
  const matchedParentIds = new Set<string>();

  if (tokens.length === 0) {
    return { tokens, matches, matchedParentIds };
  }

  for (const cat of categories) {
    const catName = normalizeCategoryName(cat.name).toLowerCase();
    const catType = (cat.type || '').toLowerCase();
    const parentHaystack = `${catName} ${catType}`;
    const parentMatchesAll = tokens.every((tok) => parentHaystack.includes(tok));

    const activeSubs = (cat.subcategories || [])
      .filter((s) => s.status === 'active' || s.status === 'ACTIVE')
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

    if (activeSubs.length === 0) {
      if (parentMatchesAll) {
        matchedParentIds.add(cat.id);
        matches.push({
          category: cat,
          subcategoryId: '',
          subcategoryName: '',
          isParentMatch: true,
          isParentOnly: true,
        });
      }
      continue;
    }

    let anySubMatched = false;
    for (const sub of activeSubs) {
      const subName = normalizeCategoryName(sub.name).toLowerCase();
      const combined = `${parentHaystack} ${subName}`;
      if (tokens.every((tok) => combined.includes(tok))) {
        anySubMatched = true;
        matchedParentIds.add(cat.id);
        matches.push({
          category: cat,
          subcategoryId: sub.id,
          subcategoryName: sub.name,
          isParentMatch: parentMatchesAll && !tokens.every((tok) => subName.includes(tok)),
          isParentOnly: false,
        });
      }
    }

    if (!anySubMatched && parentMatchesAll) {
      matchedParentIds.add(cat.id);
      for (const sub of activeSubs) {
        matches.push({
          category: cat,
          subcategoryId: sub.id,
          subcategoryName: sub.name,
          isParentMatch: true,
          isParentOnly: false,
        });
      }
    }
  }

  return { tokens, matches, matchedParentIds };
}

export interface RecentCategoryEntry {
  categoryId: string;
  categoryName: string;
  subcategoryId: string;
  subcategoryName: string;
  count: number;
  latestDate: string;
}

/**
 * Resolves recently used active category/subcategory pairs directly from real transaction history.
 * Returns [] when there are no matching transactions (zero fabricated entries in empty vaults).
 */
export function resolveRecentCategoryEntries(
  transactions: ReadonlyArray<CashflowTransaction> | undefined,
  type: TransactionCategoryType,
  activeCategories: ReadonlyArray<TransactionCategory>,
  limit = 6
): RecentCategoryEntry[] {
  if (!transactions || transactions.length === 0 || activeCategories.length === 0) {
    return [];
  }

  const catMap = new Map<string, TransactionCategory>();
  const activeSubMaps = new Map<string, Map<string, string>>();
  for (const cat of activeCategories) {
    if (cat.type !== type) continue;
    if (cat.status !== 'active' && cat.status !== 'ACTIVE') continue;
    catMap.set(cat.id, cat);
    const subMap = new Map<string, string>();
    for (const s of cat.subcategories || []) {
      if (s.status === 'active' || s.status === 'ACTIVE') subMap.set(s.id, s.name);
    }
    activeSubMaps.set(cat.id, subMap);
  }

  const usage = new Map<string, RecentCategoryEntry>();
  for (const tx of transactions) {
    if (tx.type !== type || !tx.categoryId) continue;
    const cat = catMap.get(tx.categoryId);
    if (!cat) continue;
    const subMap = activeSubMaps.get(cat.id);
    const validSubId = tx.subcategoryId && subMap?.has(tx.subcategoryId) ? tx.subcategoryId : '';
    const subName = validSubId ? subMap?.get(validSubId) || '' : '';
    const key = `${cat.id}::${validSubId}`;
    const cur = usage.get(key);
    const txDate = tx.date || '';
    if (cur) {
      cur.count += 1;
      if (txDate > cur.latestDate) cur.latestDate = txDate;
    } else {
      usage.set(key, {
        categoryId: cat.id,
        categoryName: cat.name,
        subcategoryId: validSubId,
        subcategoryName: subName,
        count: 1,
        latestDate: txDate,
      });
    }
  }

  return Array.from(usage.values())
    .sort((a, b) => b.latestDate.localeCompare(a.latestDate) || b.count - a.count)
    .slice(0, limit);
}

/**
 * Removes archived/deleted category and subcategory references from saved favorites.
 */
export function pruneInvalidFavoriteCategories(
  favoriteCategoryIds: ReadonlyArray<string> | undefined,
  favoriteSubcategoryKeys: ReadonlyArray<string> | undefined,
  categories: ReadonlyArray<TransactionCategory>
): { favoriteCategoryIds: string[]; favoriteSubcategoryKeys: string[] } {
  const activeCatSet = new Set<string>();
  const activeSubSet = new Set<string>();
  for (const cat of categories) {
    if (cat.status !== 'active' && cat.status !== 'ACTIVE') continue;
    activeCatSet.add(cat.id);
    for (const sub of cat.subcategories || []) {
      if (sub.status === 'active' || sub.status === 'ACTIVE') {
        activeSubSet.add(`${cat.id}:${sub.id}`);
      }
    }
  }

  const cleanCats = Array.from(new Set((favoriteCategoryIds || []).filter((id) => activeCatSet.has(id))));
  const cleanSubs = Array.from(new Set((favoriteSubcategoryKeys || []).filter((k) => activeSubSet.has(k))));
  return { favoriteCategoryIds: cleanCats, favoriteSubcategoryKeys: cleanSubs };
}

/**
 * Safe pure-text token splitter for React highlight rendering (zero dangerouslySetInnerHTML).
 */
export function splitHighlightTokens(
  text: string,
  tokens: ReadonlyArray<string>
): Array<{ text: string; matched: boolean }> {
  if (!text || !tokens || tokens.length === 0) return [{ text, matched: false }];
  const escaped = tokens
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (escaped.length === 0) return [{ text, matched: false }];

  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);
  return parts
    .filter((p) => p.length > 0)
    .map((part) => ({
      text: part,
      matched: tokens.some((tok) => tok.toLowerCase() === part.toLowerCase()),
    }));
}

