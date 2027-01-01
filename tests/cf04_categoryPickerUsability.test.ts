/**
 * AFINITY — CF 04 Permanent Regression Suite
 * Inline Category Creation, Smart Category Picker, Validation,
 * Multi-Word Hierarchical Search, Recents, Favorites, Historical Safety,
 * Financial-State Neutrality, BANK 01 Account Lifecycle Compatibility,
 * RESET 01 Compatibility, and Backup/Restore Round-Trip.
 */

import 'fake-indexeddb/auto';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { db } from '../src/services/db';
import { repository } from '../src/services/repository';
import {
  normalizeCategoryName,
  validateCategoryInput,
  validateSubcategoryInput,
  searchCategoryHierarchy,
  resolveRecentCategoryEntries,
  pruneInvalidFavoriteCategories,
  splitHighlightTokens,
} from '../src/utils/categoryLibrary';
import {
  calculateTotalAssets,
  calculateTotalLiabilities,
  calculateNetWorth,
} from '../src/services/calculations';
import {
  createHardenedBackup,
  executeAtomicRestore,
  validateBackupPayload,
} from '../src/services/backupRestoreService';
import {
  START_FRESH_CONFIRMATION_PHRASE,
  generateAndValidatePreResetBackup,
  executeStartFreshReset,
} from '../src/services/vaultResetService';
import type { BankAccount, CashflowTransaction, TransactionCategory } from '../src/types';

const NOW = '2026-12-31T10:00:00.000Z';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    get length() {
      return store.size;
    },
  };
}

function makeBank(id: string, name: string, balance: number, status: BankAccount['status'] = 'active'): BankAccount {
  return {
    id,
    bankId: 'bk_1',
    bankName: 'HDFC Bank',
    institutionName: 'HDFC Bank',
    name,
    displayName: name,
    category: 'bank',
    accountType: 'savings',
    accountNumberMasked: '•••• 1234',
    last4: '1234',
    balance,
    currency: 'INR',
    status,
    includeInNetWorth: true,
    createdAt: NOW,
    updatedAt: NOW,
    lastUpdated: NOW,
  };
}

describe('CF 04 — Inline Category Creation, Smart Category Picker & Cashflow Usability', () => {
  beforeEach(async () => {
    const mem = createMemoryStorage();
    Object.defineProperty(globalThis, 'localStorage', {
      value: mem,
      configurable: true,
      writable: true,
    });
    await db.open();
    await Promise.all([
      db.banks.clear(),
      db.bankAccounts.clear(),
      db.cashHoldings.clear(),
      db.wallets.clear(),
      db.fixedDeposits.clear(),
      db.creditCards.clear(),
      db.ipoApplications.clear(),
      db.khatabookEntries.clear(),
      db.cashflowTransactions.clear(),
      db.transactionCategories.clear(),
      db.transfers.clear(),
      db.auditEvents.clear(),
      db.settings.clear(),
    ]);
    await db.settings.put({
      id: 'user_settings',
      currency: 'INR',
      theme: 'pearl_light',
      numberingSystem: 'indian',
      biometricLock: false,
      dataVersion: 2,
      favoriteCategoryIds: [],
      favoriteSubcategoryKeys: [],
    });
  });

  it('normalizes whitespace and validates category/subcategory creation rules strictly', async () => {
    assert.equal(normalizeCategoryName('  Food   &   Dining  '), 'Food & Dining');

    const expCat = await repository.createCategory({
      name: '  Pet   Care  ',
      type: 'EXPENSE',
      icon: 'Heart',
      color: '#f97316',
    });
    assert.equal(expCat.name, 'Pet Care');
    assert.equal(expCat.type, 'EXPENSE');

    // Empty / whitespace-only / too long rejected
    await assert.rejects(() => repository.createCategory({ name: '   ', type: 'EXPENSE' }), /empty/i);
    await assert.rejects(
      () => repository.createCategory({ name: 'A'.repeat(55), type: 'EXPENSE' }),
      /50 characters/i
    );

    // Case-insensitive + whitespace-normalized duplicate rejected
    await assert.rejects(
      () => repository.createCategory({ name: '  pet   care ', type: 'EXPENSE' }),
      /already exists/i
    );

    // Same name allowed for opposite transaction type (INCOME vs EXPENSE)
    const incCat = await repository.createCategory({
      name: 'Pet Care',
      type: 'INCOME',
      icon: 'Briefcase',
      color: '#10b981',
    });
    assert.equal(incCat.type, 'INCOME');
    assert.notEqual(incCat.id, expCat.id);

    // Archived duplicate offers restore hint
    await repository.archiveCategory(expCat.id);
    const allCats = await db.transactionCategories.toArray();
    const dupCheck = validateCategoryInput(allCats, 'EXPENSE', 'PET CARE');
    assert.equal(dupCheck.valid, false);
    assert.equal(dupCheck.canRestoreArchived, true);
    assert.equal(dupCheck.duplicateCategory?.id, expCat.id);

    // Cannot create subcategory under archived parent
    const archivedParent = await db.transactionCategories.get(expCat.id);
    assert.equal(validateSubcategoryInput(archivedParent, 'Vet Visits').valid, false);
    await assert.rejects(
      () => repository.createSubcategory(expCat.id, { name: 'Vet Visits' }),
      /archived/i
    );

    // Restore parent and create subcategory cleanly
    await repository.restoreCategory(expCat.id);
    const updated = await repository.createSubcategory(expCat.id, { name: '  Vet   Visits  ' });
    assert.equal(updated.subcategories.length, 1);
    assert.equal(updated.subcategories[0].name, 'Vet Visits');
    assert.equal(updated.subcategories[0].categoryId, expCat.id);
    assert.equal(updated.subcategories[0].categoryType, 'EXPENSE');

    // Duplicate subcategory rejected
    await assert.rejects(
      () => repository.createSubcategory(expCat.id, { name: 'vet visits' }),
      /already exists/i
    );
  });

  it('performs multi-word AND case-insensitive hierarchical search with safe highlight splitting', async () => {
    const food = await repository.createCategory({ name: 'Food & Dining', type: 'EXPENSE' });
    const withCoffee = await repository.createSubcategory(food.id, { name: 'Coffee Shop' });
    await repository.createSubcategory(food.id, { name: 'Groceries' });
    const travel = await repository.createCategory({ name: 'Local Travel', type: 'EXPENSE' });
    await repository.createSubcategory(travel.id, { name: 'Metro Pass' });

    const cats: TransactionCategory[] = [
      (await db.transactionCategories.get(food.id))!,
      (await db.transactionCategories.get(travel.id))!,
    ];

    const res = searchCategoryHierarchy(cats, 'food coffee');
    assert.equal(res.matches.length, 1);
    assert.equal(res.matches[0].category.id, food.id);
    assert.equal(res.matches[0].subcategoryId, withCoffee.subcategories[0].id);
    assert.equal(res.matchedParentIds.has(food.id), true);
    assert.equal(res.matchedParentIds.has(travel.id), false);

    // Highlight splitter never emits HTML strings and preserves exact text
    const parts = splitHighlightTokens('Coffee Shop', ['coffee']);
    assert.deepEqual(parts, [
      { text: 'Coffee', matched: true },
      { text: ' Shop', matched: false },
    ]);

    // Unmatched search returns empty matches cleanly
    assert.equal(searchCategoryHierarchy(cats, 'astronaut helmet').matches.length, 0);
  });

  it('resolves recently used categories strictly from actual transactions and excludes archived items', async () => {
    const activeExp = await repository.createCategory({ name: 'Dining', type: 'EXPENSE' });
    const activeExpWithSub = await repository.createSubcategory(activeExp.id, { name: 'Lunch' });
    const archivedExp = await repository.createCategory({ name: 'Old Cat', type: 'EXPENSE' });
    const archivedExpWithSub = await repository.createSubcategory(archivedExp.id, { name: 'Legacy' });
    await repository.archiveCategory(archivedExp.id);
    const archivedExpFresh = (await db.transactionCategories.get(archivedExp.id))!;

    const activeInc = await repository.createCategory({ name: 'Freelance', type: 'INCOME' });
    const activeIncWithSub = await repository.createSubcategory(activeInc.id, { name: 'Design' });

    // Empty vault yields zero fabricated recents
    assert.deepEqual(resolveRecentCategoryEntries([], 'EXPENSE', [activeExpWithSub]), []);

    const txs = [
      {
        id: 'tx_1',
        type: 'EXPENSE',
        amount: 250,
        date: '2026-12-20',
        categoryId: activeExp.id,
        subcategoryId: activeExpWithSub.subcategories[0].id,
      },
      {
        id: 'tx_2',
        type: 'EXPENSE',
        amount: 500,
        date: '2026-12-25',
        categoryId: archivedExp.id,
        subcategoryId: archivedExpWithSub.subcategories[0].id,
      },
      {
        id: 'tx_3',
        type: 'INCOME',
        amount: 15000,
        date: '2026-12-22',
        categoryId: activeInc.id,
        subcategoryId: activeIncWithSub.subcategories[0].id,
      },
    ] as CashflowTransaction[];

    const expRecents = resolveRecentCategoryEntries(txs, 'EXPENSE', [activeExpWithSub, archivedExpFresh]);
    assert.equal(expRecents.length, 1);
    assert.equal(expRecents[0].categoryId, activeExp.id);
    assert.equal(expRecents[0].subcategoryName, 'Lunch');

    const incRecents = resolveRecentCategoryEntries(txs, 'INCOME', [activeIncWithSub, activeExpWithSub]);
    assert.equal(incRecents.length, 1);
    assert.equal(incRecents[0].categoryId, activeInc.id);
  });

  it('prunes archived/deleted categories from favorites without mutating financial state', async () => {
    const c1 = await repository.createCategory({ name: 'Utilities', type: 'EXPENSE' });
    const c1WithSub = await repository.createSubcategory(c1.id, { name: 'Electricity' });
    const c2 = await repository.createCategory({ name: 'Legacy', type: 'EXPENSE' });
    const c2WithSub = await repository.createSubcategory(c2.id, { name: 'Old Sub' });
    await repository.archiveCategory(c2.id);

    const pruned = pruneInvalidFavoriteCategories(
      [c1.id, c2.id, 'deleted_id'],
      [
        `${c1.id}:${c1WithSub.subcategories[0].id}`,
        `${c2.id}:${c2WithSub.subcategories[0].id}`,
        `${c1.id}:missing_sub`,
      ],
      [(await db.transactionCategories.get(c1.id))!, (await db.transactionCategories.get(c2.id))!]
    );

    assert.deepEqual(pruned.favoriteCategoryIds, [c1.id]);
    assert.deepEqual(pruned.favoriteSubcategoryKeys, [`${c1.id}:${c1WithSub.subcategories[0].id}`]);
  });

  it('maintains 100% financial-state neutrality and preserves historical category IDs on rename/archive', async () => {
    await db.bankAccounts.add(makeBank('bk_main', 'HDFC Main', 85000, 'active'));
    const cat = await repository.createCategory({ name: 'Fitness', type: 'EXPENSE', color: '#10b981' });
    const withSub = await repository.createSubcategory(cat.id, { name: 'Gym' });
    const subId = withSub.subcategories[0].id;

    const tx = await repository.addCashflowExpense({
      categoryId: cat.id,
      subcategoryId: subId,
      amount: 2500,
      date: '2026-12-30',
      paymentSourceType: 'bank',
      paymentSourceId: 'bk_main',
      balanceImpactMode: 'TRACKING_ONLY',
      merchant: 'Cult Fit',
    });

    const toCalcInput = (bankAccounts: BankAccount[]) => ({
      bankAccounts,
      fixedDeposits: [],
      cashHoldings: [],
      wallets: [],
      investments: [],
      creditCards: [],
      khatabookEntries: [],
    });

    const beforeBanks = await db.bankAccounts.toArray();
    const beforeAssets = calculateTotalAssets(toCalcInput(beforeBanks));
    const beforeLiab = calculateTotalLiabilities(toCalcInput(beforeBanks));
    const beforeNw = calculateNetWorth(beforeAssets, beforeLiab);

    // Rename, recolor, reorder, favorite, and archive
    const renamed = await repository.updateCategory(cat.id, {
      name: 'Health & Fitness',
      color: '#6366f1',
      icon: 'Activity',
      order: 1,
    });
    assert.equal(renamed.id, cat.id);
    await repository.updateSettings({
      favoriteCategoryIds: [cat.id],
      favoriteSubcategoryKeys: [`${cat.id}:${subId}`],
    });
    await repository.archiveCategory(cat.id);

    const afterBanks = await db.bankAccounts.toArray();
    const afterAssets = calculateTotalAssets(toCalcInput(afterBanks));
    const afterLiab = calculateTotalLiabilities(toCalcInput(afterBanks));
    const afterNw = calculateNetWorth(afterAssets, afterLiab);

    assert.equal(afterAssets, beforeAssets);
    assert.equal(afterLiab, beforeLiab);
    assert.equal(afterNw, beforeNw);

    // Historical transaction retains original categoryId and subcategoryId
    const persistedTx = await db.cashflowTransactions.get(tx.id);
    assert.equal(persistedTx?.categoryId, cat.id);
    assert.equal(persistedTx?.subcategoryId, subId);
    assert.equal(persistedTx?.amount, 2500);
  });

  it('enforces BANK 01 inactive/closed bank restrictions in Cashflow repository methods', async () => {
    await db.bankAccounts.bulkAdd([
      makeBank('bk_inactive', 'Paused Bank', 20000, 'inactive'),
      makeBank('bk_closed', 'Closed Bank', 0, 'closed'),
    ]);

    const expCat = await repository.createCategory({ name: 'Groceries', type: 'EXPENSE' });
    const expSub = (await repository.createSubcategory(expCat.id, { name: 'Vegetables' })).subcategories[0].id;
    const incCat = await repository.createCategory({ name: 'Dividends', type: 'INCOME' });
    const incSub = (await repository.createSubcategory(incCat.id, { name: 'Equity' })).subcategories[0].id;

    await assert.rejects(() =>
      repository.addCashflowExpense({
        categoryId: expCat.id,
        subcategoryId: expSub,
        amount: 500,
        date: '2026-12-30',
        paymentSourceType: 'bank',
        paymentSourceId: 'bk_inactive',
        balanceImpactMode: 'LINKED_ACCOUNTING',
      })
    );
    await assert.rejects(() =>
      repository.addCashflowIncome({
        categoryId: incCat.id,
        subcategoryId: incSub,
        amount: 1000,
        date: '2026-12-30',
        paymentSourceType: 'bank',
        paymentSourceId: 'bk_closed',
        balanceImpactMode: 'LINKED_ACCOUNTING',
      })
    );
  });

  it('preserves categories & favorites across backup/restore and clears all on RESET 01 Start Fresh', async () => {
    const cat = await repository.createCategory({ name: 'Hobbies', type: 'EXPENSE' });
    const withSub = await repository.createSubcategory(cat.id, { name: 'Photography' });
    const subId = withSub.subcategories[0].id;
    await repository.updateSettings({
      favoriteCategoryIds: [cat.id],
      favoriteSubcategoryKeys: [`${cat.id}:${subId}`],
    });

    const created = await createHardenedBackup({ recordAudit: false });
    const parsed = JSON.parse(created.jsonString);
    const val = await validateBackupPayload(parsed, { requireCompleteBackup: true });
    assert.equal(val.isValid, true);

    const pre = await generateAndValidatePreResetBackup();
    await executeStartFreshReset({
      confirmationPhrase: START_FRESH_CONFIRMATION_PHRASE,
      backupConfirmedSaved: true,
      validatedBackupReport: pre.validation,
    });

    const settingsAfterReset = await db.settings.get('user_settings');
    assert.deepEqual(settingsAfterReset?.favoriteCategoryIds ?? [], []);
    assert.deepEqual(settingsAfterReset?.favoriteSubcategoryKeys ?? [], []);
    assert.equal(await db.transactionCategories.count(), 0);

    // Restore brings categories & favorites right back cleanly
    const restored = await executeAtomicRestore(parsed);
    assert.equal(restored.success, true);
    assert.ok(await db.transactionCategories.get(cat.id));
    const settingsAfterRestore = await db.settings.get('user_settings');
    assert.deepEqual(settingsAfterRestore?.favoriteCategoryIds, [cat.id]);
    assert.deepEqual(settingsAfterRestore?.favoriteSubcategoryKeys, [`${cat.id}:${subId}`]);
  });

  it('verifies StudioCategorySelector contract and wiring across all transaction/recurring forms', () => {
    const read = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    const picker = read('src/components/cashflow/studio/StudioCategorySelector.tsx');

    // No dangerous HTML injection
    assert.equal(picker.includes('dangerouslySetInnerHTML'), false);
    // No nested <form> or type="submit" inside picker (would submit outer transaction forms)
    assert.equal(picker.includes('<form'), false);
    assert.equal(picker.includes('type="submit"'), false);
    // Inline creation, subcategory creation, favorites, archived restore, Manage Categories
    assert.ok(picker.includes('create_category'));
    assert.ok(picker.includes('create_subcategory'));
    assert.ok(picker.includes('toggleFavoriteCategory'));
    assert.ok(picker.includes('handleRestoreArchivedCategory'));
    assert.ok(picker.includes('CategoryManagementModal'));
    assert.ok(picker.includes('splitHighlightTokens'));

    // Wired across Expense, Income, Edit Tracking Only, and Recurring Commitments
    for (const rel of [
      'src/components/cashflow/AddExpenseModal.tsx',
      'src/components/cashflow/AddIncomeModal.tsx',
      'src/components/cashflow/EditTrackingOnlyTransactionModal.tsx',
      'src/components/cashflow/ManageRecurringCommitmentsModal.tsx',
    ]) {
      const src = read(rel);
      assert.ok(src.includes('StudioCategorySelector'), `${rel} must use StudioCategorySelector`);
    }
  });
});
