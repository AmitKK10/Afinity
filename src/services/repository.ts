/**
 * Afinity Data Service & Repository Layer
 * Isolates UI and State layers from IndexedDB (Dexie).
 * Manages full lifecycle, history tracking, audit events, and data export/import.
 */

import { db } from './db';
import {
  Bank,
  BankAccount,
  FixedDepositAccount,
  CashHoldingAccount,
  DigitalWallet,
  WalletTransaction,
  CreditCard,
  CreditLimitGroup,
  CreditCardPayment,
  CreditCardPaymentMethod,
  InvestmentHolding,
  InvestmentPriceStatus,
  IPOApplication,
  KhatabookEntry,
  KhatabookType,
  KhatabookStatus,
  SettleKhatabookParams,
  KhatabookSettlementResult,
  SIPRecord,
  AddSIPInput,
  UpdateSIPInput,
  SIPSafetyReport,
  InternalTransferRecord,
  FinancialSnapshot,
  BalanceHistoryRecord,
  AuditEvent,
  AuditEventType,
  UserSettings,
  ExportedBackupData,
  CashDenomination,
  AccountCategory,
  CashbackSource,
  CashbackType,
  BankAverageBalanceRecord,
  TransactionCategory,
  TransactionSubcategory,
  TransactionCategoryType,
  CreateCategoryInput,
  UpdateCategoryInput,
  CreateSubcategoryInput,
  UpdateSubcategoryInput,
  CashflowSplitParticipant,
  CashflowTransaction,
  CashflowCashbackDetails,
  CashflowRefundRecord,
  CashflowRefundDetails,
  CreateExpenseTransactionInput,
  RecordExpenseRefundInput,
  CreateIncomeTransactionInput,
  CreateTransferTransactionInput,
  RecordInvestmentContributionInput,
  CashflowPaymentSourceType,
} from '../types';
import { DEFAULT_TRANSACTION_CATEGORIES } from '../data/defaultCategories';
import {
  normalizeKhatabookType,
  getKhatabookOriginalAmount,
  getKhatabookPaidAmount,
  getKhatabookRemainingAmount,
  getKhatabookStatus,
  calculateInvestmentValue,
  calculateInvestedAmount,
  calculateInvestmentProfitLoss,
  calculateInvestmentReturnPercentage,
} from './calculations';
import { resolveUnlistedSecurity } from './marketPrice/indianMarketDirectory';
import {
  closeBankAccountAtomic,
  deactivateBankAccountAtomic,
  deleteBankAccountAtomic,
  reactivateOrReopenBankAccountAtomic,
} from './bankAccountLifecycleService';
import {
  DEFAULT_USER_SETTINGS,
  DEMO_BANKS,
  DEMO_BANK_ACCOUNTS,
  DEMO_FIXED_DEPOSITS,
  DEMO_CASH_HOLDINGS,
  DEMO_WALLETS,
  DEMO_CREDIT_CARDS,
  DEMO_CREDIT_LIMIT_GROUPS,
  DEMO_CREDIT_CARD_PAYMENTS,
  DEMO_INVESTMENTS,
  DEMO_IPO_APPLICATIONS,
  DEMO_KHATABOOK_ENTRIES,
  DEMO_SIPS,
  DEMO_TRANSFERS,
  DEMO_HISTORICAL_SNAPSHOTS,
  DEMO_CASHFLOW_TRANSACTIONS,
} from '../data/demoData';
import { sipSafetyService } from './sipSafetyService';
import {
  assertVaultWritable,
  runWithVaultMutationLock,
  runWithVaultWriteLock,
} from '../utils/appSafety';

// Helper to create stable IDs
export function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
}

class RepositoryService {
  /**
   * Initializes the database.
   * If empty on first launch (no settings record found), populates demo seed data.
   * If database was already initialized (even if all balances are 0 or empty), leaves user data untouched.
   */
  async initDatabase(): Promise<boolean> {
    try {
      const existingSettings = await db.settings.get('user_settings');
      if (!existingSettings) {
        // First launch ever: Seed initial data idempotently
        await this.seedInitialData();
        return true;
      }

      // Non-destructive upgrade to dataVersion 2: never wipe existing user records on version bump
      if ((existingSettings.dataVersion ?? 1) < 2) {
        await db.settings.update('user_settings', { dataVersion: 2, vaultInitialized: true });
      }

      // RESET 01 CRITICAL GUARD: Never auto-seed demo records or categories into an intentionally reset empty vault.
      if (existingSettings.vaultResetState === 'empty_reset') {
        if (typeof existingSettings.resetGeneration === 'number') {
          // Sync generation upward if persisted generation is ahead
        }
        return false;
      }

      // Ensure historical snapshots have full 24-month coverage if existing seed had fewer items
      const snapshotCount = await db.snapshots.count();
      if (snapshotCount > 0 && snapshotCount <= 8) {
        await db.snapshots.bulkPut(DEMO_HISTORICAL_SNAPSHOTS);
      }
      // Populate demo SIPs if existing database has bank accounts but no SIPs
      const sipCount = await db.sips.count();
      if (sipCount === 0) {
        const bankCount = await db.bankAccounts.count();
        if (bankCount > 0) {
          await db.sips.bulkPut(DEMO_SIPS);
        }
      }

      // Ensure default transaction categories are populated if none exist
      try {
        const catTable = db.transactionCategories || db.table('transactionCategories');
        if (catTable) {
          const categoryCount = await catTable.count();
          if (categoryCount === 0) {
            await catTable.bulkPut(DEFAULT_TRANSACTION_CATEGORIES);
          }
        }
      } catch (catErr) {
        console.warn('Category init notice:', catErr);
      }

      // Ensure default Cashflow & Smart Split transactions are populated only on un-reset legacy seeded DBs
      try {
        const cfTable = db.cashflowTransactions || db.table('cashflowTransactions');
        if (cfTable) {
          const cfCount = await cfTable.count();
          if (cfCount === 0 && !existingSettings.vaultInitialized) {
            await cfTable.bulkPut(DEMO_CASHFLOW_TRANSACTIONS);
          }
        }
      } catch (cfErr) {
        console.warn('Cashflow init notice:', cfErr);
      }

      // Audit and normalize existing holdings & IPO applications
      await this.auditAndNormalizeHoldingsAndIpos();

      return false;
    } catch (err) {
      console.warn('Recovering from local database init issue:', err);
      try {
        const existingSettings = await db.settings.get('user_settings');
        if (!existingSettings) {
          await this.seedInitialData();
          return true;
        }
        await this.auditAndNormalizeHoldingsAndIpos();
        return false;
      } catch (fallbackErr) {
        console.error('Failed to initialize database on fallback:', fallbackErr);
        return false;
      }
    }
  }

  /**
   * Data audit and normalization for existing holdings & IPO applications.
   * - Disambiguates SBI Funds Management Limited (Pre-IPO Equity) from State Bank of India (SBIN).
   * - Restores corrupted prices and enforces unlisted manual valuation.
   * - Ensures IPO applications do not double-count bank ASBA funds in Net Worth.
   * - Verifies calculation integrity across all holdings.
   */
  async auditAndNormalizeHoldingsAndIpos(): Promise<void> {
    try {
      const holdings = await db.investmentHoldings.toArray();
      for (const h of holdings) {
        const nameUpper = (h.name || h.displayName || '').toUpperCase();
        const symUpper = (h.symbol || '').toUpperCase();

        const isSbiAmc =
          nameUpper.includes('SBI AMC') ||
          nameUpper.includes('SBI FUNDS MANAGEMENT') ||
          nameUpper.includes('SBI ASSET MANAGEMENT') ||
          nameUpper.includes('SBI MUTUAL FUND AMC') ||
          symUpper === 'SBIFML' ||
          symUpper === 'SBIFM' ||
          symUpper === 'SBIAMC' ||
          symUpper === 'SBI-AMC' ||
          resolveUnlistedSecurity(nameUpper)?.symbol === 'SBIFML';

        if (isSbiAmc) {
          let needsUpdate = false;
          const updates: Partial<InvestmentHolding> = {};

          if (h.assetType !== 'UNLISTED_EQUITY') {
            updates.assetType = 'UNLISTED_EQUITY';
            updates.type = 'unlisted_equity';
            needsUpdate = true;
          }

          if (h.symbol !== 'SBIFML') {
            updates.symbol = 'SBIFML';
            needsUpdate = true;
          }

          // If price source was incorrectly set to public exchange or AMFI
          if (
            h.priceSource === 'NSE' ||
            h.priceSource === 'BSE' ||
            h.priceSource === 'AMFI' ||
            h.priceStatus !== 'unlisted'
          ) {
            updates.priceSource = 'MANUAL';
            updates.priceStatus = 'unlisted';
            updates.priceFailureReason = 'Unlisted equity (Pre-IPO). Public market quote unavailable.';
            needsUpdate = true;

            // If price was corrupted by SBIN (~800/983) or an AMFI quote, restore manual buy price
            const avgBuy = Number(h.averageBuyPrice || 0);
            if (avgBuy > 0 && Math.abs(Number(h.currentPrice || 0) - avgBuy) > 0.01) {
              const qty = Number(h.quantity !== undefined ? h.quantity : h.unitsHeld || 0);
              updates.currentPrice = avgBuy;
              updates.currentValue = Math.round(qty * avgBuy * 100) / 100;
              updates.unrealizedProfitLoss = 0;
              updates.unrealizedProfitLossPercentage = 0;
            }
          }

          if (needsUpdate) {
            await db.investmentHoldings.update(h.id, updates);
          }
        } else {
          // Calculation integrity verification for all active holdings
          const qty = Number(h.quantity !== undefined ? h.quantity : h.unitsHeld || 0);
          const price = Number(h.currentPrice || 0);
          const avgBuy = Number(h.averageBuyPrice || 0);
          const expectedInvested =
            h.investedAmount !== undefined && Number(h.investedAmount) > 0
              ? Number(h.investedAmount)
              : Math.round(qty * avgBuy * 100) / 100;
          const expectedVal = Math.round(qty * price * 100) / 100;
          const expectedPnl = Math.round((expectedVal - expectedInvested) * 100) / 100;
          const expectedPnlPct =
            expectedInvested > 0 ? Math.round((expectedPnl / expectedInvested) * 10000) / 100 : 0;

          if (
            Math.abs(Number(h.currentValue || 0) - expectedVal) > 0.01 ||
            Math.abs(Number(h.unrealizedProfitLoss || 0) - expectedPnl) > 0.01
          ) {
            await db.investmentHoldings.update(h.id, {
              currentValue: expectedVal,
              investedAmount: expectedInvested,
              unrealizedProfitLoss: expectedPnl,
              unrealizedProfitLossPercentage: expectedPnlPct,
            });
          }
        }
      }

      // IPO application audit: avoid double-counting bank funds
      const ipos = await db.ipoApplications.toArray();
      for (const ipo of ipos) {
        const st = (ipo.ipoStatus || 'applied').toLowerCase();
        if (
          (st === 'applied' || st === 'blocked' || st === 'refunded' || st === 'cancelled') &&
          ipo.includeInNetWorth === true
        ) {
          await db.ipoApplications.update(ipo.id, { includeInNetWorth: false });
        }
      }
    } catch (auditErr) {
      console.warn('Holding audit completed with notice:', auditErr);
    }
  }

  /**
   * Seeds demo data on initial fresh start
   */
  async seedInitialData(): Promise<void> {
    await db.transaction(
      'rw',
      [
        db.banks,
        db.bankAccounts,
        db.fixedDeposits,
        db.cashHoldings,
        db.wallets,
        db.creditCards,
        db.creditLimitGroups,
        db.creditCardPayments,
        db.investmentHoldings,
        db.ipoApplications,
        db.khatabookEntries,
        db.sips,
        db.transfers,
        db.snapshots,
        db.settings,
        db.auditEvents,
        db.transactionCategories,
        db.cashflowTransactions,
      ],
      async () => {
        await db.banks.bulkPut(DEMO_BANKS);
        await db.bankAccounts.bulkPut(DEMO_BANK_ACCOUNTS);
        await db.fixedDeposits.bulkPut(DEMO_FIXED_DEPOSITS);
        await db.cashHoldings.bulkPut(DEMO_CASH_HOLDINGS);
        await db.wallets.bulkPut(DEMO_WALLETS);
        await db.creditCards.bulkPut(DEMO_CREDIT_CARDS);
        await db.creditLimitGroups.bulkPut(DEMO_CREDIT_LIMIT_GROUPS);
        await db.creditCardPayments.bulkPut(DEMO_CREDIT_CARD_PAYMENTS);
        await db.investmentHoldings.bulkPut(DEMO_INVESTMENTS);
        await db.ipoApplications.bulkPut(DEMO_IPO_APPLICATIONS);
        await db.khatabookEntries.bulkPut(DEMO_KHATABOOK_ENTRIES);
        await db.sips.bulkPut(DEMO_SIPS);
        await db.transfers.bulkPut(DEMO_TRANSFERS);
        await db.snapshots.bulkPut(DEMO_HISTORICAL_SNAPSHOTS);
        await db.transactionCategories.bulkPut(DEFAULT_TRANSACTION_CATEGORIES);
        await db.cashflowTransactions.bulkPut(DEMO_CASHFLOW_TRANSACTIONS);
        await db.settings.put({
          ...DEFAULT_USER_SETTINGS,
          vaultInitialized: true,
          vaultResetState: 'initialized',
        });

        // Log initial seed audit event
        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'DATA_RESET',
          entityType: 'system',
          entityId: 'vault',
          entityName: 'Initial Seed Data',
          timestamp: new Date().toISOString(),
          metadata: { source: 'first_launch_seed' },
        });
      }
    );
  }

  /**
   * Clears all sample and user data to start with a pristine, 100% empty vault.
   * Retains user settings so demo data is never auto-re-seeded on reload.
   */
  async clearAllData(): Promise<void> {
    await db.transaction(
      'rw',
      [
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
      ],
      async () => {
        await Promise.all([
          db.banks.clear(),
          db.bankAccounts.clear(),
          db.fixedDeposits.clear(),
          db.cashHoldings.clear(),
          db.wallets.clear(),
          db.walletTransactions.clear(),
          db.creditCards.clear(),
          db.creditLimitGroups.clear(),
          db.creditCardPayments.clear(),
          db.investmentHoldings.clear(),
          db.ipoApplications.clear(),
          db.khatabookEntries.clear(),
          db.sips.clear(),
          db.transfers.clear(),
          db.snapshots.clear(),
          db.balanceHistory.clear(),
          db.auditEvents.clear(),
          db.transactionCategories.clear(),
          db.cashflowTransactions.clear(),
        ]);

        const existingSettings = await db.settings.get('user_settings');
        const preservedSecurityAndPrefs = existingSettings
          ? {
              passcodeEnabled: existingSettings.passcodeEnabled,
              passcodeHash: existingSettings.passcodeHash,
              passcodeSalt: existingSettings.passcodeSalt,
              passcodeLength: existingSettings.passcodeLength,
              lockOnBackground: existingSettings.lockOnBackground,
              lockTimeoutSeconds: existingSettings.lockTimeoutSeconds,
              biometricLock: existingSettings.biometricLock,
              biometricEnabled: existingSettings.biometricEnabled,
              biometricCredentialId: existingSettings.biometricCredentialId,
              passcodeHint: existingSettings.passcodeHint,
              theme: existingSettings.theme,
              numberingSystem: existingSettings.numberingSystem,
              ...(existingSettings.appearance ? { appearance: existingSettings.appearance } : {}),
            }
          : {};

        await db.settings.put({
          ...DEFAULT_USER_SETTINGS,
          lastBackupAt: undefined,
          ...preservedSecurityAndPrefs,
          recurringCommitments: [],
          skippedOccurrences: {},
          categoryBudgets: [],
          financialGoals: [],
          moneyManagerImportBatches: [],
          moneyManagerAccountMappings: {},
          sipReminderPreferences: {},
          vaultInitialized: true,
          vaultResetState: 'empty_reset',
          vaultResetType: 'start_fresh',
          vaultResetAt: new Date().toISOString(),
        });

        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'DATA_RESET',
          entityType: 'system',
          entityId: 'vault',
          entityName: 'Vault Reset Completed',
          timestamp: new Date().toISOString(),
          metadata: { action: 'start_fresh_empty_vault' },
        });
      }
    );
  }

  /**
   * Resets local data to fresh initial demo state while preserving device-local security credentials.
   */
  async resetToDemoData(): Promise<void> {
    // Exclusive lock is acquired by the exported repository Proxy via runWithVaultMutationLock.
    await db.transaction(
      'rw',
      [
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
        db.transactionCategories,
        db.cashflowTransactions,
        db.settings,
      ],
      async () => {
        const existingSettings = await db.settings.get('user_settings');
        const preservedSecurityAndPrefs = existingSettings
          ? {
              passcodeEnabled: existingSettings.passcodeEnabled,
              passcodeHash: existingSettings.passcodeHash,
              passcodeSalt: existingSettings.passcodeSalt,
              passcodeLength: existingSettings.passcodeLength,
              lockOnBackground: existingSettings.lockOnBackground,
              lockTimeoutSeconds: existingSettings.lockTimeoutSeconds,
              biometricLock: existingSettings.biometricLock,
              biometricEnabled: existingSettings.biometricEnabled,
              biometricCredentialId: existingSettings.biometricCredentialId,
              passcodeHint: existingSettings.passcodeHint,
              theme: existingSettings.theme,
              numberingSystem: existingSettings.numberingSystem,
              ...(existingSettings.appearance ? { appearance: existingSettings.appearance } : {}),
            }
          : {};

        await Promise.all([
          db.banks.clear(),
          db.bankAccounts.clear(),
          db.fixedDeposits.clear(),
          db.cashHoldings.clear(),
          db.wallets.clear(),
          db.walletTransactions.clear(),
          db.creditCards.clear(),
          db.creditLimitGroups.clear(),
          db.creditCardPayments.clear(),
          db.investmentHoldings.clear(),
          db.ipoApplications.clear(),
          db.khatabookEntries.clear(),
          db.sips.clear(),
          db.transfers.clear(),
          db.snapshots.clear(),
          db.balanceHistory.clear(),
          db.auditEvents.clear(),
          db.transactionCategories.clear(),
          db.cashflowTransactions.clear(),
        ]);

        await this.seedInitialData();
        if (Object.keys(preservedSecurityAndPrefs).length > 0) {
          const seeded = await db.settings.get('user_settings');
          await db.settings.put({ ...(seeded || DEFAULT_USER_SETTINGS), ...preservedSecurityAndPrefs });
        }
      }
    );
  }

  /**
   * Dedicated shortcut to reset and seed Task 6 & 7 test data
   */
  async resetAndSeedSmartSplitTestData(): Promise<void> {
    await this.resetToDemoData();
  }

  // ==================== AUDIT EVENTS & HISTORY ====================

  async logAuditEvent(
    type: AuditEventType,
    entityType: string,
    entityId: string,
    entityName?: string,
    metadata?: Record<string, unknown>
  ): Promise<void> {
    try {
      await db.auditEvents.add({
        id: generateId('audit'),
        type,
        entityType,
        entityId,
        entityName,
        timestamp: new Date().toISOString(),
        metadata,
      });
    } catch (err) {
      console.warn('Could not record audit event:', err);
    }
  }

  async getAuditEvents(): Promise<AuditEvent[]> {
    return await db.auditEvents.reverse().sortBy('timestamp');
  }

  async recordBalanceChange(
    entityType: AccountCategory | 'credit_card' | 'investment' | 'khatabook',
    entityId: string,
    entityName: string,
    previousBalance: number,
    newBalance: number,
    notes?: string
  ): Promise<void> {
    if (previousBalance === newBalance) return; // Skip if no real change

    const record: BalanceHistoryRecord = {
      id: generateId('hist'),
      entityType,
      entityId,
      entityName,
      previousBalance,
      newBalance,
      changeAmount: Math.round((newBalance - previousBalance) * 100) / 100,
      timestamp: new Date().toISOString(),
      notes,
    };

    await db.balanceHistory.add(record);
    await this.logAuditEvent('BALANCE_UPDATED', entityType, entityId, entityName, {
      from: previousBalance,
      to: newBalance,
      delta: record.changeAmount,
      reason: notes,
    });
  }

  async getBalanceHistory(entityId?: string): Promise<BalanceHistoryRecord[]> {
    if (entityId) {
      return await db.balanceHistory.where('entityId').equals(entityId).reverse().sortBy('timestamp');
    }
    return await db.balanceHistory.reverse().sortBy('timestamp');
  }

  // ==================== BANK ENTITIES ====================

  async getAllBanks(): Promise<Bank[]> {
    return await db.banks.toArray();
  }

  async createBank(data: Omit<Bank, 'id' | 'createdAt' | 'updatedAt'>): Promise<Bank> {
    const now = new Date().toISOString();
    const bank: Bank = {
      ...data,
      id: generateId('bank_inst'),
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    await db.banks.add(bank);
    await this.logAuditEvent('ACCOUNT_CREATED', 'bank_inst', bank.id, bank.name);
    return bank;
  }

  async updateBank(id: string, updates: Partial<Bank>): Promise<Bank> {
    const existing = await db.banks.get(id);
    if (!existing) throw new Error(`Bank with ID ${id} not found`);

    const now = new Date().toISOString();
    const updated: Bank = {
      ...existing,
      ...updates,
      updatedAt: now,
    };
    await db.banks.put(updated);
    await this.logAuditEvent('ACCOUNT_UPDATED', 'bank_inst', id, updated.name);
    return updated;
  }

  async archiveBank(id: string): Promise<void> {
    const existing = await db.banks.get(id);
    if (!existing) return;
    const now = new Date().toISOString();
    await db.banks.update(id, { status: 'archived', archivedAt: now, updatedAt: now });
    await this.logAuditEvent('ACCOUNT_ARCHIVED', 'bank_inst', id, existing.name);
  }

  // ==================== BANK ACCOUNTS ====================

  async getAllBankAccounts(): Promise<BankAccount[]> {
    return await db.bankAccounts.toArray();
  }

  async createBankAccount(
    data: Omit<BankAccount, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'>
  ): Promise<BankAccount> {
    assertVaultWritable('bank account creation');
    const now = new Date().toISOString();
    const last4 = data.last4 || (data.accountNumberMasked ? data.accountNumberMasked.slice(-4) : undefined);
    const masked = last4 ? `•••• ${last4}` : data.accountNumberMasked || '•••• ••••';

    const account: BankAccount = {
      ...data,
      accountNumberMasked: masked,
      last4,
      id: generateId('bank'),
      status: 'active',
      createdAt: now,
      updatedAt: now,
      lastUpdated: now,
    };

    await db.bankAccounts.add(account);
    await this.logAuditEvent('ACCOUNT_CREATED', 'bank', account.id, account.name);

    if (data.balance !== 0) {
      await this.recordBalanceChange('bank', account.id, account.name, 0, data.balance, 'Initial opening balance');
    }

    return account;
  }

  async updateBankAccount(id: string, updates: Partial<BankAccount>): Promise<BankAccount> {
    assertVaultWritable('bank account update');
    const existing = await db.bankAccounts.get(id);
    if (!existing) throw new Error(`Bank account with ID ${id} not found`);

    const now = new Date().toISOString();
    const updated: BankAccount = {
      ...existing,
      ...updates,
      updatedAt: now,
      lastUpdated: now,
    };

    if (updates.balance !== undefined && updates.balance !== existing.balance) {
      await this.recordBalanceChange('bank', id, existing.name, existing.balance, updates.balance);
    }

    await db.bankAccounts.put(updated);
    await this.logAuditEvent('ACCOUNT_UPDATED', 'bank', id, updated.name, updates);
    return updated;
  }

  async updateBankAccountBalance(
    id: string,
    newBalance: number,
    reason?: string
  ): Promise<BankAccount> {
    const existing = await db.bankAccounts.get(id);
    if (!existing) throw new Error(`Bank account with ID ${id} not found`);

    const previousBalance = existing.balance;
    const now = new Date().toISOString();
    const updated: BankAccount = {
      ...existing,
      balance: newBalance,
      updatedAt: now,
      lastUpdated: now,
    };

    await db.bankAccounts.put(updated);
    await this.recordBalanceChange('bank', id, existing.name, previousBalance, newBalance, reason);
    return updated;
  }

  async logBankAccountAverageBalance(
    id: string,
    recordData: Omit<BankAverageBalanceRecord, 'id' | 'createdAt'>
  ): Promise<BankAccount> {
    const existing = await db.bankAccounts.get(id);
    if (!existing) throw new Error(`Bank account with ID ${id} not found`);

    const now = new Date().toISOString();
    const reqAmount = Number(
      recordData.requiredAmount ??
        existing.averageBalanceRequirement ??
        existing.requiredAverageBalance ??
        existing.minimumBalanceRequirement ??
        0
    );
    const isMaintained = recordData.amount >= reqAmount;
    const deficit = Math.max(0, reqAmount - recordData.amount);

    const newRecord: BankAverageBalanceRecord = {
      ...recordData,
      id: generateId('mab_rec'),
      requiredAmount: reqAmount,
      isMaintained,
      deficit,
      createdAt: now,
    };

    const existingRecords = existing.averageBalanceRecords || [];
    const updatedRecords = [newRecord, ...existingRecords];

    const updated: BankAccount = {
      ...existing,
      actualAverageBalance: recordData.amount,
      averageBalancePeriod: recordData.period,
      averageBalanceSource: recordData.source,
      averageBalanceRequirement: reqAmount > 0 ? reqAmount : existing.averageBalanceRequirement,
      requiredAverageBalance: reqAmount > 0 ? reqAmount : existing.requiredAverageBalance,
      lastAverageBalanceUpdate: now,
      averageBalanceRecords: updatedRecords,
      updatedAt: now,
    };

    await db.bankAccounts.put(updated);
    await this.logAuditEvent('ACCOUNT_UPDATED', 'bank', id, existing.name, {
      action: 'average_balance_logged',
      amount: recordData.amount,
      period: recordData.period,
      source: recordData.source,
      deficit,
      isMaintained,
    });

    return updated;
  }

  async deactivateBankAccount(id: string, note?: string): Promise<BankAccount> {
    const res = await deactivateBankAccountAtomic(id, note);
    return res.account;
  }

  async reactivateBankAccount(id: string): Promise<{ account: BankAccount; manualReactivationReminders: string[] }> {
    return await reactivateOrReopenBankAccountAtomic(id, 'reactivate');
  }

  async reopenBankAccount(id: string): Promise<{ account: BankAccount; manualReactivationReminders: string[] }> {
    return await reactivateOrReopenBankAccountAtomic(id, 'reopen');
  }

  async closeBankAccount(
    id: string,
    closureDate: string,
    finalBalance?: number,
    closureNote?: string
  ): Promise<BankAccount> {
    const existing = await db.bankAccounts.get(id);
    if (!existing) throw new Error(`Bank account with ID ${id} not found`);

    // Never silently erase a non-zero balance or create artificial adjustments on closure.
    if (finalBalance !== undefined && Math.abs(finalBalance - Number(existing.balance || 0)) > 0.005) {
      throw new Error(
        `Account balance must be transferred or settled before closing (current balance: ₹${existing.balance}). Closure does not modify balances automatically.`
      );
    }

    const res = await closeBankAccountAtomic(id, closureDate, closureNote);
    return res.account;
  }

  async archiveBankAccount(id: string): Promise<void> {
    const existing = await db.bankAccounts.get(id);
    if (!existing) return;
    await closeBankAccountAtomic(id, new Date().toISOString().slice(0, 10), 'Archived by user');
  }

  async restoreBankAccount(id: string): Promise<void> {
    const existing = await db.bankAccounts.get(id);
    if (!existing) return;
    await reactivateOrReopenBankAccountAtomic(id, 'reopen');
  }

  async deleteBankAccount(id: string): Promise<void> {
    await deleteBankAccountAtomic(id);
  }

  // ==================== FIXED DEPOSITS ====================

  async getAllFixedDeposits(): Promise<FixedDepositAccount[]> {
    return await db.fixedDeposits.toArray();
  }

  async createFixedDeposit(
    data: Omit<FixedDepositAccount, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'>
  ): Promise<FixedDepositAccount> {
    const now = new Date().toISOString();
    const fd: FixedDepositAccount = {
      ...data,
      principal: data.principal || data.balance,
      balance: data.principal || data.balance,
      id: generateId('fd'),
      status: 'active',
      fdStatus: 'active',
      createdAt: now,
      updatedAt: now,
      lastUpdated: now,
    };
    await db.fixedDeposits.add(fd);
    await this.logAuditEvent('FD_CREATED', 'fd', fd.id, fd.name, {
      principal: fd.principal,
      interestRate: fd.interestRate,
      maturityDate: fd.maturityDate,
    });
    return fd;
  }

  async updateFixedDeposit(id: string, updates: Partial<FixedDepositAccount>): Promise<FixedDepositAccount> {
    const existing = await db.fixedDeposits.get(id);
    if (!existing) throw new Error(`Fixed Deposit with ID ${id} not found`);

    const now = new Date().toISOString();
    const updated: FixedDepositAccount = {
      ...existing,
      ...updates,
      updatedAt: now,
      lastUpdated: now,
    };
    await db.fixedDeposits.put(updated);
    await this.logAuditEvent('ACCOUNT_UPDATED', 'fd', id, updated.name, updates);
    return updated;
  }

  async matureOrWithdrawFD(
    fdId: string,
    destinationBankId?: string,
    payoutAmount?: number,
    action: 'withdraw' | 'renew' | 'close' = 'withdraw',
    notes?: string
  ): Promise<{ fd: FixedDepositAccount; bank?: BankAccount }> {
    const fd = await db.fixedDeposits.get(fdId);
    if (!fd) throw new Error(`Fixed Deposit with ID ${fdId} not found`);

    const now = new Date().toISOString();
    const finalAmount = payoutAmount !== undefined ? payoutAmount : (fd.maturityAmount || fd.principal);

    let updatedBank: BankAccount | undefined;

    if (action === 'withdraw' && destinationBankId) {
      const bank = await db.bankAccounts.get(destinationBankId);
      if (bank) {
        updatedBank = await this.updateBankAccount(destinationBankId, {
          balance: Number(bank.balance || 0) + finalAmount,
        });
        await this.recordBalanceChange('bank', destinationBankId, bank.name, bank.balance, updatedBank.balance, `FD Maturity Payout: ${fd.name}`);
      }
    }

    const updatedFd: FixedDepositAccount = {
      ...fd,
      status: 'archived',
      fdStatus: action === 'renew' ? 'matured' : 'closed',
      balance: 0,
      archivedAt: now,
      updatedAt: now,
      notes: notes ? `${fd.notes || ''} | ${action.toUpperCase()}: ₹${finalAmount}` : fd.notes,
    };

    await db.fixedDeposits.put(updatedFd);
    await this.logAuditEvent('FD_WITHDRAWN', 'fd', fdId, fd.name, {
      action,
      destinationBankId,
      payoutAmount: finalAmount,
      notes,
    });

    return { fd: updatedFd, bank: updatedBank };
  }

  async renewFD(
    oldFdId: string,
    newPrincipal: number,
    newInterestRate: number,
    newMaturityDate: string,
    notes?: string
  ): Promise<{ oldFd: FixedDepositAccount; newFd: FixedDepositAccount }> {
    const oldFd = await db.fixedDeposits.get(oldFdId);
    if (!oldFd) throw new Error(`Original FD with ID ${oldFdId} not found`);

    const now = new Date().toISOString();

    // Mark old FD as matured & archived
    const updatedOldFd: FixedDepositAccount = {
      ...oldFd,
      status: 'archived',
      fdStatus: 'matured',
      archivedAt: now,
      updatedAt: now,
      notes: `${oldFd.notes || ''} | Renewed into new FD on ${now.split('T')[0]}`,
    };
    await db.fixedDeposits.put(updatedOldFd);

    // Create new renewed FD record
    const newFd: FixedDepositAccount = {
      ...oldFd,
      id: generateId('fd'),
      name: `${oldFd.name} (Renewal)`,
      principal: newPrincipal,
      balance: newPrincipal,
      interestRate: newInterestRate,
      startDate: now.split('T')[0],
      maturityDate: newMaturityDate,
      status: 'active',
      fdStatus: 'active',
      createdAt: now,
      updatedAt: now,
      lastUpdated: now,
      notes: notes || `Renewed from ${oldFd.name}`,
    };
    await db.fixedDeposits.add(newFd);

    await this.logAuditEvent('FD_RENEWED', 'fd', newFd.id, newFd.name, {
      fromFdId: oldFdId,
      principal: newPrincipal,
      rate: newInterestRate,
      maturityDate: newMaturityDate,
    });

    return { oldFd: updatedOldFd, newFd };
  }

  async archiveFixedDeposit(id: string): Promise<void> {
    const existing = await db.fixedDeposits.get(id);
    if (!existing) return;
    const now = new Date().toISOString();
    await db.fixedDeposits.update(id, { status: 'archived', archivedAt: now, updatedAt: now });
    await this.logAuditEvent('ACCOUNT_ARCHIVED', 'fd', id, existing.name);
  }

  async restoreFixedDeposit(id: string): Promise<void> {
    const existing = await db.fixedDeposits.get(id);
    if (!existing) return;
    const now = new Date().toISOString();
    await db.fixedDeposits.update(id, { status: 'active', archivedAt: undefined, updatedAt: now });
    await this.logAuditEvent('ACCOUNT_RESTORED', 'fd', id, existing.name);
  }

  async deleteFixedDeposit(id: string): Promise<void> {
    const existing = await db.fixedDeposits.get(id);
    await db.fixedDeposits.delete(id);
    if (existing) {
      await this.logAuditEvent('ACCOUNT_DELETED', 'fd', id, existing.name);
    }
  }

  // ==================== INTERNAL TRANSFERS & MOVEMENTS ====================

  async getAllTransfers(): Promise<InternalTransferRecord[]> {
    return await db.transfers.reverse().sortBy('timestamp');
  }

  /**
   * Bank to Bank Internal Transfer
   */
  async transferBankToBank(
    fromBankId: string,
    toBankId: string,
    amount: number,
    notes?: string
  ): Promise<{ from: BankAccount; to: BankAccount; transfer: InternalTransferRecord }> {
    if (fromBankId === toBankId) throw new Error('Source and destination accounts cannot be identical');
    if (amount <= 0) throw new Error('Transfer amount must be greater than zero');

    const from = await db.bankAccounts.get(fromBankId);
    const to = await db.bankAccounts.get(toBankId);
    if (!from || !to) throw new Error('Source or destination bank account not found');

    const updatedFrom = await this.updateBankAccount(fromBankId, {
      balance: Number(from.balance || 0) - amount,
    });

    const updatedTo = await this.updateBankAccount(toBankId, {
      balance: Number(to.balance || 0) + amount,
    });

    const now = new Date().toISOString();
    const transfer: InternalTransferRecord = {
      id: generateId('trf'),
      fromEntityType: 'bank',
      fromEntityId: fromBankId,
      fromEntityName: from.name,
      toEntityType: 'bank',
      toEntityId: toBankId,
      toEntityName: to.name,
      amount,
      timestamp: now,
      transferType: 'bank_to_bank',
      notes,
    };

    await db.transfers.add(transfer);
    await this.logAuditEvent('BANK_TRANSFER', 'bank', fromBankId, `Transferred ₹${amount} from ${from.name} to ${to.name}`, {
      toBankId,
      amount,
      notes,
    });

    return { from: updatedFrom, to: updatedTo, transfer };
  }

  /**
   * Bank to Cash (ATM Withdrawal)
   */
  async withdrawBankToCash(
    bankId: string,
    cashId: string,
    amount: number,
    notes?: string
  ): Promise<{ bank: BankAccount; cash: CashHoldingAccount; transfer: InternalTransferRecord }> {
    if (amount <= 0) throw new Error('Withdrawal amount must be greater than zero');

    const bank = await db.bankAccounts.get(bankId);
    const cash = await db.cashHoldings.get(cashId);
    if (!bank || !cash) throw new Error('Bank account or cash vault not found');

    const updatedBank = await this.updateBankAccount(bankId, {
      balance: Number(bank.balance || 0) - amount,
    });

    const updatedCash = await this.updateCashHolding(cashId, {
      balance: Number(cash.balance || 0) + amount,
      notes: notes ? `${cash.notes || ''} | ATM withdrawal ₹${amount} from ${bank.name}` : cash.notes,
    });

    const now = new Date().toISOString();
    const transfer: InternalTransferRecord = {
      id: generateId('trf'),
      fromEntityType: 'bank',
      fromEntityId: bankId,
      fromEntityName: bank.name,
      toEntityType: 'cash',
      toEntityId: cashId,
      toEntityName: cash.name,
      amount,
      timestamp: now,
      transferType: 'bank_to_cash',
      notes: notes || 'ATM cash withdrawal',
    };

    await db.transfers.add(transfer);
    await this.logAuditEvent('ATM_WITHDRAWAL', 'cash', cashId, `ATM Withdrawal ₹${amount} from ${bank.name} to ${cash.name}`);
    return { bank: updatedBank, cash: updatedCash, transfer };
  }

  /**
   * Cash to Bank Deposit
   */
  async transferCashToBank(
    cashId: string,
    bankId: string,
    amount: number,
    notes?: string
  ): Promise<{ cash: CashHoldingAccount; bank: BankAccount; transfer: InternalTransferRecord }> {
    if (amount <= 0) throw new Error('Deposit amount must be greater than zero');

    const cash = await db.cashHoldings.get(cashId);
    const bank = await db.bankAccounts.get(bankId);
    if (!cash || !bank) throw new Error('Cash vault or bank account not found');

    const updatedCash = await this.updateCashHolding(cashId, {
      balance: Number(cash.balance || 0) - amount,
    });

    const updatedBank = await this.updateBankAccount(bankId, {
      balance: Number(bank.balance || 0) + amount,
      notes: notes ? `${bank.notes || ''} | Cash deposit ₹${amount} from ${cash.name}` : bank.notes,
    });

    const now = new Date().toISOString();
    const transfer: InternalTransferRecord = {
      id: generateId('trf'),
      fromEntityType: 'cash',
      fromEntityId: cashId,
      fromEntityName: cash.name,
      toEntityType: 'bank',
      toEntityId: bankId,
      toEntityName: bank.name,
      amount,
      timestamp: now,
      transferType: 'cash_to_bank',
      notes: notes || 'Cash deposit into bank account',
    };

    await db.transfers.add(transfer);
    await this.logAuditEvent('CASH_DEPOSIT', 'bank', bankId, `Cash Deposit ₹${amount} from ${cash.name} to ${bank.name}`);
    return { cash: updatedCash, bank: updatedBank, transfer };
  }

  /**
   * Bank to Wallet Transfer (Atomic Transaction)
   */
  async transferBankToWallet(
    bankId: string,
    walletId: string,
    amount: number,
    notes?: string
  ): Promise<{ bank: BankAccount; wallet: DigitalWallet; transfer: InternalTransferRecord }> {
    if (amount <= 0) throw new Error('Transfer amount must be greater than zero');

    const bank = await db.bankAccounts.get(bankId);
    const wallet = await db.wallets.get(walletId);
    if (!bank || bank.status === 'archived' || bank.status === 'closed') {
      throw new Error('Active source bank account not found');
    }
    if (!wallet || wallet.status === 'archived' || wallet.status === 'closed') {
      throw new Error('Active destination wallet not found');
    }

    // Overdraft rules check
    const bankBalance = Number(bank.balance || 0);
    const bankOverdraftLimit = Number(bank.overdraftLimit || 0);
    if (bank.accountType === 'overdraft') {
      if (bankBalance - amount < -bankOverdraftLimit) {
        throw new Error(
          `Transfer exceeds overdraft limit. Available limit: ₹${(bankBalance + bankOverdraftLimit).toLocaleString('en-IN')}`
        );
      }
    } else {
      if (bankBalance - amount < 0) {
        throw new Error(
          `Insufficient funds in ${bank.name}. Available balance: ₹${bankBalance.toLocaleString('en-IN')}`
        );
      }
    }

    const now = new Date().toISOString();
    const bankNewBalance = Math.round((bankBalance - amount) * 100) / 100;
    const walletPrevBalance = Number(wallet.balance || 0);
    const walletNewBalance = Math.round((walletPrevBalance + amount) * 100) / 100;

    const transfer: InternalTransferRecord = {
      id: generateId('trf'),
      fromEntityType: 'bank',
      fromEntityId: bankId,
      fromEntityName: bank.name,
      toEntityType: 'wallet',
      toEntityId: walletId,
      toEntityName: wallet.displayName || wallet.name,
      amount,
      timestamp: now,
      transferType: 'bank_to_wallet',
      notes: notes || 'Wallet topup from bank',
    };

    const walletTx: WalletTransaction = {
      id: generateId('wtx'),
      walletId,
      type: 'TRANSFER',
      amount,
      direction: 'in',
      previousBalance: walletPrevBalance,
      newBalance: walletNewBalance,
      reason: notes || `Loaded from ${bank.name}`,
      date: now.split('T')[0],
      createdAt: now,
      metadata: { fromBankId: bankId, fromBankName: bank.name },
    };

    const bankHist: BalanceHistoryRecord = {
      id: generateId('hist'),
      entityType: 'bank',
      entityId: bankId,
      entityName: bank.name,
      previousBalance: bankBalance,
      newBalance: bankNewBalance,
      changeAmount: -amount,
      timestamp: now,
      notes: notes || `Transfer to wallet ${wallet.displayName || wallet.name}`,
    };

    const walletHist: BalanceHistoryRecord = {
      id: generateId('hist'),
      entityType: 'wallet',
      entityId: walletId,
      entityName: wallet.displayName || wallet.name,
      previousBalance: walletPrevBalance,
      newBalance: walletNewBalance,
      changeAmount: amount,
      timestamp: now,
      notes: notes || `Transfer from bank ${bank.name}`,
    };

    const updatedBank: BankAccount = {
      ...bank,
      balance: bankNewBalance,
      updatedAt: now,
      lastUpdated: now,
    };

    const updatedWallet: DigitalWallet = {
      ...wallet,
      balance: walletNewBalance,
      updatedAt: now,
      lastUpdated: now,
    };

    // Atomic transaction execution
    await db.transaction(
      'rw',
      [db.bankAccounts, db.wallets, db.transfers, db.balanceHistory, db.walletTransactions, db.auditEvents],
      async () => {
        await db.bankAccounts.put(updatedBank);
        await db.wallets.put(updatedWallet);
        await db.transfers.add(transfer);
        await db.walletTransactions.add(walletTx);
        await db.balanceHistory.bulkAdd([bankHist, walletHist]);
        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'WALLET_TRANSFER',
          entityType: 'wallet',
          entityId: walletId,
          entityName: wallet.displayName || wallet.name,
          timestamp: now,
          metadata: {
            fromBankId: bankId,
            fromBankName: bank.name,
            amount,
            transferId: transfer.id,
            notes,
          },
        });
      }
    );

    return { bank: updatedBank, wallet: updatedWallet, transfer };
  }

  /**
   * Wallet to Bank Transfer (Atomic Transaction)
   */
  async transferWalletToBank(
    walletId: string,
    bankId: string,
    amount: number,
    notes?: string
  ): Promise<{ wallet: DigitalWallet; bank: BankAccount; transfer: InternalTransferRecord }> {
    if (amount <= 0) throw new Error('Transfer amount must be greater than zero');

    const wallet = await db.wallets.get(walletId);
    const bank = await db.bankAccounts.get(bankId);
    if (!wallet || wallet.status === 'archived' || wallet.status === 'closed') {
      throw new Error('Active source digital wallet not found');
    }
    if (!bank || bank.status === 'archived' || bank.status === 'closed') {
      throw new Error('Active destination bank account not found');
    }

    const walletBalance = Number(wallet.balance || 0);
    if (!wallet.allowNegativeBalance && walletBalance - amount < 0) {
      throw new Error(
        `Wallet does not allow negative balance. Current balance: ₹${walletBalance.toLocaleString('en-IN')}`
      );
    }

    const now = new Date().toISOString();
    const walletNewBalance = Math.round((walletBalance - amount) * 100) / 100;
    const bankPrevBalance = Number(bank.balance || 0);
    const bankNewBalance = Math.round((bankPrevBalance + amount) * 100) / 100;

    const transfer: InternalTransferRecord = {
      id: generateId('trf'),
      fromEntityType: 'wallet',
      fromEntityId: walletId,
      fromEntityName: wallet.displayName || wallet.name,
      toEntityType: 'bank',
      toEntityId: bankId,
      toEntityName: bank.name,
      amount,
      timestamp: now,
      transferType: 'wallet_to_bank',
      notes: notes || 'Wallet withdrawal to bank account',
    };

    const walletTx: WalletTransaction = {
      id: generateId('wtx'),
      walletId,
      type: 'TRANSFER',
      amount,
      direction: 'out',
      previousBalance: walletBalance,
      newBalance: walletNewBalance,
      reason: notes || `Transfer to ${bank.name}`,
      date: now.split('T')[0],
      createdAt: now,
      metadata: { toBankId: bankId, toBankName: bank.name },
    };

    const walletHist: BalanceHistoryRecord = {
      id: generateId('hist'),
      entityType: 'wallet',
      entityId: walletId,
      entityName: wallet.displayName || wallet.name,
      previousBalance: walletBalance,
      newBalance: walletNewBalance,
      changeAmount: -amount,
      timestamp: now,
      notes: notes || `Transfer to bank ${bank.name}`,
    };

    const bankHist: BalanceHistoryRecord = {
      id: generateId('hist'),
      entityType: 'bank',
      entityId: bankId,
      entityName: bank.name,
      previousBalance: bankPrevBalance,
      newBalance: bankNewBalance,
      changeAmount: amount,
      timestamp: now,
      notes: notes || `Transfer from wallet ${wallet.displayName || wallet.name}`,
    };

    const updatedWallet: DigitalWallet = {
      ...wallet,
      balance: walletNewBalance,
      updatedAt: now,
      lastUpdated: now,
    };

    const updatedBank: BankAccount = {
      ...bank,
      balance: bankNewBalance,
      updatedAt: now,
      lastUpdated: now,
    };

    // Atomic transaction execution
    await db.transaction(
      'rw',
      [db.wallets, db.bankAccounts, db.transfers, db.balanceHistory, db.walletTransactions, db.auditEvents],
      async () => {
        await db.wallets.put(updatedWallet);
        await db.bankAccounts.put(updatedBank);
        await db.transfers.add(transfer);
        await db.walletTransactions.add(walletTx);
        await db.balanceHistory.bulkAdd([walletHist, bankHist]);
        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'WALLET_TRANSFER',
          entityType: 'wallet',
          entityId: walletId,
          entityName: wallet.displayName || wallet.name,
          timestamp: now,
          metadata: {
            toBankId: bankId,
            toBankName: bank.name,
            amount,
            transferId: transfer.id,
            notes,
          },
        });
      }
    );

    return { wallet: updatedWallet, bank: updatedBank, transfer };
  }

  /**
   * Wallet to Wallet Transfer (Atomic Transaction)
   */
  async transferWalletToWallet(
    fromWalletId: string,
    toWalletId: string,
    amount: number,
    notes?: string
  ): Promise<{ from: DigitalWallet; to: DigitalWallet; transfer: InternalTransferRecord }> {
    if (amount <= 0) throw new Error('Transfer amount must be greater than zero');
    if (fromWalletId === toWalletId) throw new Error('Source and destination wallets must be different');

    const from = await db.wallets.get(fromWalletId);
    const to = await db.wallets.get(toWalletId);
    if (!from || from.status === 'archived' || from.status === 'closed') {
      throw new Error('Active source digital wallet not found');
    }
    if (!to || to.status === 'archived' || to.status === 'closed') {
      throw new Error('Active destination digital wallet not found');
    }

    const fromBalance = Number(from.balance || 0);
    if (!from.allowNegativeBalance && fromBalance - amount < 0) {
      throw new Error(
        `Source wallet does not allow negative balance. Current balance: ₹${fromBalance.toLocaleString('en-IN')}`
      );
    }

    const now = new Date().toISOString();
    const fromNewBalance = Math.round((fromBalance - amount) * 100) / 100;
    const toPrevBalance = Number(to.balance || 0);
    const toNewBalance = Math.round((toPrevBalance + amount) * 100) / 100;

    const transfer: InternalTransferRecord = {
      id: generateId('trf'),
      fromEntityType: 'wallet',
      fromEntityId: fromWalletId,
      fromEntityName: from.displayName || from.name,
      toEntityType: 'wallet',
      toEntityId: toWalletId,
      toEntityName: to.displayName || to.name,
      amount,
      timestamp: now,
      transferType: 'wallet_to_wallet',
      notes: notes || 'Peer wallet transfer',
    };

    const fromTx: WalletTransaction = {
      id: generateId('wtx'),
      walletId: fromWalletId,
      type: 'TRANSFER',
      amount,
      direction: 'out',
      previousBalance: fromBalance,
      newBalance: fromNewBalance,
      reason: notes || `Transfer to ${to.displayName || to.name}`,
      date: now.split('T')[0],
      createdAt: now,
      metadata: { toWalletId, toWalletName: to.displayName || to.name },
    };

    const toTx: WalletTransaction = {
      id: generateId('wtx'),
      walletId: toWalletId,
      type: 'TRANSFER',
      amount,
      direction: 'in',
      previousBalance: toPrevBalance,
      newBalance: toNewBalance,
      reason: notes || `Transfer from ${from.displayName || from.name}`,
      date: now.split('T')[0],
      createdAt: now,
      metadata: { fromWalletId, fromWalletName: from.displayName || from.name },
    };

    const fromHist: BalanceHistoryRecord = {
      id: generateId('hist'),
      entityType: 'wallet',
      entityId: fromWalletId,
      entityName: from.displayName || from.name,
      previousBalance: fromBalance,
      newBalance: fromNewBalance,
      changeAmount: -amount,
      timestamp: now,
      notes: notes || `Transfer to ${to.displayName || to.name}`,
    };

    const toHist: BalanceHistoryRecord = {
      id: generateId('hist'),
      entityType: 'wallet',
      entityId: toWalletId,
      entityName: to.displayName || to.name,
      previousBalance: toPrevBalance,
      newBalance: toNewBalance,
      changeAmount: amount,
      timestamp: now,
      notes: notes || `Transfer from ${from.displayName || from.name}`,
    };

    const updatedFrom: DigitalWallet = {
      ...from,
      balance: fromNewBalance,
      updatedAt: now,
      lastUpdated: now,
    };

    const updatedTo: DigitalWallet = {
      ...to,
      balance: toNewBalance,
      updatedAt: now,
      lastUpdated: now,
    };

    // Atomic transaction execution
    await db.transaction(
      'rw',
      [db.wallets, db.transfers, db.balanceHistory, db.walletTransactions, db.auditEvents],
      async () => {
        await db.wallets.put(updatedFrom);
        await db.wallets.put(updatedTo);
        await db.transfers.add(transfer);
        await db.walletTransactions.bulkAdd([fromTx, toTx]);
        await db.balanceHistory.bulkAdd([fromHist, toHist]);
        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'WALLET_TRANSFER',
          entityType: 'wallet',
          entityId: fromWalletId,
          entityName: from.displayName || from.name,
          timestamp: now,
          metadata: {
            toWalletId,
            toWalletName: to.displayName || to.name,
            amount,
            transferId: transfer.id,
            notes,
          },
        });
      }
    );

    return { from: updatedFrom, to: updatedTo, transfer };
  }

  /**
   * Cash to Wallet Transfer (Atomic Transaction)
   */
  async transferCashToWallet(
    cashId: string,
    walletId: string,
    amount: number,
    notes?: string
  ): Promise<{ cash: CashHoldingAccount; wallet: DigitalWallet; transfer: InternalTransferRecord }> {
    if (amount <= 0) throw new Error('Transfer amount must be greater than zero');

    const cash = await db.cashHoldings.get(cashId);
    const wallet = await db.wallets.get(walletId);
    if (!cash || cash.status === 'archived' || cash.status === 'closed') {
      throw new Error('Active source cash vault not found');
    }
    if (!wallet || wallet.status === 'archived' || wallet.status === 'closed') {
      throw new Error('Active destination digital wallet not found');
    }

    const cashBalance = Number(cash.balance || 0);
    if (cashBalance - amount < 0) {
      throw new Error(
        `Insufficient cash in vault ${cash.name}. Available cash: ₹${cashBalance.toLocaleString('en-IN')}`
      );
    }

    const now = new Date().toISOString();
    const cashNewBalance = Math.round((cashBalance - amount) * 100) / 100;
    const walletPrevBalance = Number(wallet.balance || 0);
    const walletNewBalance = Math.round((walletPrevBalance + amount) * 100) / 100;

    const transfer: InternalTransferRecord = {
      id: generateId('trf'),
      fromEntityType: 'cash',
      fromEntityId: cashId,
      fromEntityName: cash.name,
      toEntityType: 'wallet',
      toEntityId: walletId,
      toEntityName: wallet.displayName || wallet.name,
      amount,
      timestamp: now,
      transferType: 'cash_to_wallet',
      notes: notes || 'Cash deposit into digital wallet',
    };

    const walletTx: WalletTransaction = {
      id: generateId('wtx'),
      walletId,
      type: 'TRANSFER',
      amount,
      direction: 'in',
      previousBalance: walletPrevBalance,
      newBalance: walletNewBalance,
      reason: notes || `Deposit from ${cash.name}`,
      date: now.split('T')[0],
      createdAt: now,
      metadata: { fromCashId: cashId, fromCashName: cash.name },
    };

    const cashHist: BalanceHistoryRecord = {
      id: generateId('hist'),
      entityType: 'cash',
      entityId: cashId,
      entityName: cash.name,
      previousBalance: cashBalance,
      newBalance: cashNewBalance,
      changeAmount: -amount,
      timestamp: now,
      notes: notes || `Transfer to digital wallet ${wallet.displayName || wallet.name}`,
    };

    const walletHist: BalanceHistoryRecord = {
      id: generateId('hist'),
      entityType: 'wallet',
      entityId: walletId,
      entityName: wallet.displayName || wallet.name,
      previousBalance: walletPrevBalance,
      newBalance: walletNewBalance,
      changeAmount: amount,
      timestamp: now,
      notes: notes || `Cash deposit from ${cash.name}`,
    };

    const updatedCash: CashHoldingAccount = {
      ...cash,
      balance: cashNewBalance,
      updatedAt: now,
      lastUpdated: now,
    };

    const updatedWallet: DigitalWallet = {
      ...wallet,
      balance: walletNewBalance,
      updatedAt: now,
      lastUpdated: now,
    };

    // Atomic transaction execution
    await db.transaction(
      'rw',
      [db.cashHoldings, db.wallets, db.transfers, db.balanceHistory, db.walletTransactions, db.auditEvents],
      async () => {
        await db.cashHoldings.put(updatedCash);
        await db.wallets.put(updatedWallet);
        await db.transfers.add(transfer);
        await db.walletTransactions.add(walletTx);
        await db.balanceHistory.bulkAdd([cashHist, walletHist]);
        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'WALLET_TRANSFER',
          entityType: 'wallet',
          entityId: walletId,
          entityName: wallet.displayName || wallet.name,
          timestamp: now,
          metadata: {
            fromCashId: cashId,
            fromCashName: cash.name,
            amount,
            transferId: transfer.id,
            notes,
          },
        });
      }
    );

    return { cash: updatedCash, wallet: updatedWallet, transfer };
  }

  /**
   * Wallet to Cash Withdrawal (Atomic Transaction)
   */
  async transferWalletToCash(
    walletId: string,
    cashId: string,
    amount: number,
    notes?: string
  ): Promise<{ wallet: DigitalWallet; cash: CashHoldingAccount; transfer: InternalTransferRecord }> {
    if (amount <= 0) throw new Error('Withdrawal amount must be greater than zero');

    const wallet = await db.wallets.get(walletId);
    const cash = await db.cashHoldings.get(cashId);
    if (!wallet || wallet.status === 'archived' || wallet.status === 'closed') {
      throw new Error('Active source digital wallet not found');
    }
    if (!cash || cash.status === 'archived' || cash.status === 'closed') {
      throw new Error('Active destination cash vault not found');
    }

    const walletBalance = Number(wallet.balance || 0);
    if (!wallet.allowNegativeBalance && walletBalance - amount < 0) {
      throw new Error(
        `Wallet does not allow negative balance. Current balance: ₹${walletBalance.toLocaleString('en-IN')}`
      );
    }

    const now = new Date().toISOString();
    const walletNewBalance = Math.round((walletBalance - amount) * 100) / 100;
    const cashPrevBalance = Number(cash.balance || 0);
    const cashNewBalance = Math.round((cashPrevBalance + amount) * 100) / 100;

    const transfer: InternalTransferRecord = {
      id: generateId('trf'),
      fromEntityType: 'wallet',
      fromEntityId: walletId,
      fromEntityName: wallet.displayName || wallet.name,
      toEntityType: 'cash',
      toEntityId: cashId,
      toEntityName: cash.name,
      amount,
      timestamp: now,
      transferType: 'wallet_to_cash',
      notes: notes || 'Wallet cash redemption',
    };

    const walletTx: WalletTransaction = {
      id: generateId('wtx'),
      walletId,
      type: 'TRANSFER',
      amount,
      direction: 'out',
      previousBalance: walletBalance,
      newBalance: walletNewBalance,
      reason: notes || `Redemption to ${cash.name}`,
      date: now.split('T')[0],
      createdAt: now,
      metadata: { toCashId: cashId, toCashName: cash.name },
    };

    const walletHist: BalanceHistoryRecord = {
      id: generateId('hist'),
      entityType: 'wallet',
      entityId: walletId,
      entityName: wallet.displayName || wallet.name,
      previousBalance: walletBalance,
      newBalance: walletNewBalance,
      changeAmount: -amount,
      timestamp: now,
      notes: notes || `Cash withdrawal to ${cash.name}`,
    };

    const cashHist: BalanceHistoryRecord = {
      id: generateId('hist'),
      entityType: 'cash',
      entityId: cashId,
      entityName: cash.name,
      previousBalance: cashPrevBalance,
      newBalance: cashNewBalance,
      changeAmount: amount,
      timestamp: now,
      notes: notes || `Cash redemption from ${wallet.displayName || wallet.name}`,
    };

    const updatedWallet: DigitalWallet = {
      ...wallet,
      balance: walletNewBalance,
      updatedAt: now,
      lastUpdated: now,
    };

    const updatedCash: CashHoldingAccount = {
      ...cash,
      balance: cashNewBalance,
      updatedAt: now,
      lastUpdated: now,
    };

    // Atomic transaction execution
    await db.transaction(
      'rw',
      [db.wallets, db.cashHoldings, db.transfers, db.balanceHistory, db.walletTransactions, db.auditEvents],
      async () => {
        await db.wallets.put(updatedWallet);
        await db.cashHoldings.put(updatedCash);
        await db.transfers.add(transfer);
        await db.walletTransactions.add(walletTx);
        await db.balanceHistory.bulkAdd([walletHist, cashHist]);
        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'WALLET_TRANSFER',
          entityType: 'wallet',
          entityId: walletId,
          entityName: wallet.displayName || wallet.name,
          timestamp: now,
          metadata: {
            toCashId: cashId,
            toCashName: cash.name,
            amount,
            transferId: transfer.id,
            notes,
          },
        });
      }
    );

    return { wallet: updatedWallet, cash: updatedCash, transfer };
  }

  // ==================== CASH HOLDINGS ====================

  async getAllCashHoldings(): Promise<CashHoldingAccount[]> {
    return await db.cashHoldings.toArray();
  }

  async createCashHolding(data: Omit<CashHoldingAccount, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'>): Promise<CashHoldingAccount> {
    const now = new Date().toISOString();
    const cash: CashHoldingAccount = {
      ...data,
      id: generateId('cash'),
      status: 'active',
      createdAt: now,
      updatedAt: now,
      lastUpdated: now,
    };
    await db.cashHoldings.add(cash);
    await this.logAuditEvent('ACCOUNT_CREATED', 'cash', cash.id, cash.name);
    return cash;
  }

  async updateCashHolding(id: string, updates: Partial<CashHoldingAccount>): Promise<CashHoldingAccount> {
    const existing = await db.cashHoldings.get(id);
    if (!existing) throw new Error(`Cash holding with ID ${id} not found`);

    const now = new Date().toISOString();
    const updated: CashHoldingAccount = {
      ...existing,
      ...updates,
      updatedAt: now,
      lastUpdated: now,
    };

    if (updates.balance !== undefined && updates.balance !== existing.balance) {
      await this.recordBalanceChange('cash', id, existing.name, existing.balance, updates.balance);
    }

    await db.cashHoldings.put(updated);
    await this.logAuditEvent('ACCOUNT_UPDATED', 'cash', id, updated.name, updates);
    return updated;
  }

  async updateCashDenominations(id: string, denominations: CashDenomination[]): Promise<CashHoldingAccount> {
    const normalizedDenominations: CashDenomination[] = denominations.map((d) => {
      const explicitVariantsTotal = Number(d.oldCount || 0) + Number(d.newCount || 0);
      const count = Math.max(
        0,
        Number(d.count !== undefined ? d.count : explicitVariantsTotal)
      );
      const oldCount = Math.max(0, Number(d.oldCount || 0));
      const newCount = Math.max(
        0,
        Number(d.newCount !== undefined && d.newCount > 0 ? d.newCount : Math.max(0, count - oldCount))
      );
      return {
        ...d,
        count,
        oldCount,
        newCount,
      };
    });

    const totalBalance = normalizedDenominations.reduce(
      (sum, d) => sum + Number(d.denomination) * Number(d.count),
      0
    );

    let targetId = id;
    let existing = id ? await db.cashHoldings.get(id) : undefined;
    if (!existing) {
      const allHoldings = await db.cashHoldings.toArray();
      existing = allHoldings.find((c) => c.status === 'active') || allHoldings[0];
      if (existing) {
        targetId = existing.id;
      }
    }

    if (!existing) {
      return await this.createCashHolding({
        name: 'Home Locker Cash',
        displayName: 'Home Locker Cash',
        category: 'cash',
        balance: totalBalance,
        currency: 'INR',
        status: 'active',
        location: 'Primary Locker Vault',
        denominations: normalizedDenominations,
      });
    }

    return await this.updateCashHolding(targetId, {
      denominations: normalizedDenominations,
      balance: totalBalance,
    });
  }

  async transferCashBetweenVaults(
    fromId: string,
    toId: string,
    amount: number,
    notes?: string
  ): Promise<{ from: CashHoldingAccount; to: CashHoldingAccount }> {
    const from = await db.cashHoldings.get(fromId);
    const to = await db.cashHoldings.get(toId);
    if (!from || !to) throw new Error('One or both cash vaults not found');

    const updatedFrom = await this.updateCashHolding(fromId, {
      balance: Number(from.balance || 0) - amount,
      notes: notes ? `${from.notes || ''} | Transferred ₹${amount} to ${to.name}` : from.notes,
    });

    const updatedTo = await this.updateCashHolding(toId, {
      balance: Number(to.balance || 0) + amount,
      notes: notes ? `${to.notes || ''} | Received ₹${amount} from ${from.name}` : to.notes,
    });

    await this.logAuditEvent('CASH_TRANSFERRED', 'cash', fromId, `Transferred ₹${amount} from ${from.name} to ${to.name}`);
    return { from: updatedFrom, to: updatedTo };
  }

  async archiveCashHolding(id: string): Promise<void> {
    const existing = await db.cashHoldings.get(id);
    if (!existing) return;
    const now = new Date().toISOString();
    await db.cashHoldings.update(id, { status: 'archived', archivedAt: now, updatedAt: now });
    await this.logAuditEvent('ACCOUNT_ARCHIVED', 'cash', id, existing.name);
  }

  async restoreCashHolding(id: string): Promise<void> {
    const existing = await db.cashHoldings.get(id);
    if (!existing) return;
    const now = new Date().toISOString();
    await db.cashHoldings.update(id, { status: 'active', archivedAt: undefined, updatedAt: now });
    await this.logAuditEvent('ACCOUNT_RESTORED', 'cash', id, existing.name);
  }

  async deleteCashHolding(id: string): Promise<void> {
    const existing = await db.cashHoldings.get(id);
    await db.cashHoldings.delete(id);
    if (existing) {
      await this.logAuditEvent('ACCOUNT_DELETED', 'cash', id, existing.name);
    }
  }

  // ==================== WALLETS ====================

  async getAllWallets(): Promise<DigitalWallet[]> {
    return await db.wallets.toArray();
  }

  async getWallets(): Promise<DigitalWallet[]> {
    return await db.wallets.toArray();
  }

  async getWallet(id: string): Promise<DigitalWallet | undefined> {
    return await db.wallets.get(id);
  }

  async createWallet(data: Omit<DigitalWallet, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'>): Promise<DigitalWallet> {
    const now = new Date().toISOString();
    const wallet: DigitalWallet = {
      ...data,
      id: generateId('wallet'),
      status: 'active',
      includeInNetWorth: data.includeInNetWorth !== undefined ? data.includeInNetWorth : true,
      allowNegativeBalance: data.allowNegativeBalance !== undefined ? data.allowNegativeBalance : false,
      walletType: data.walletType || 'DIGITAL_WALLET',
      owner: data.owner || 'SELF',
      createdAt: now,
      updatedAt: now,
      lastUpdated: now,
    };
    await db.wallets.add(wallet);
    await this.logAuditEvent('WALLET_CREATED', 'wallet', wallet.id, wallet.name);

    if (data.balance !== 0) {
      await this.recordBalanceChange('wallet', wallet.id, wallet.name, 0, data.balance, 'Initial opening balance');
      await this.createWalletTransaction({
        walletId: wallet.id,
        type: 'OPENING_BALANCE',
        amount: Math.abs(data.balance),
        direction: data.balance >= 0 ? 'in' : 'out',
        previousBalance: 0,
        newBalance: data.balance,
        reason: 'Initial opening balance',
        date: now.split('T')[0],
      });
    }

    return wallet;
  }

  async updateWallet(id: string, updates: Partial<DigitalWallet>): Promise<DigitalWallet> {
    const existing = await db.wallets.get(id);
    if (!existing) throw new Error(`Wallet with ID ${id} not found`);

    const now = new Date().toISOString();
    const updated: DigitalWallet = {
      ...existing,
      ...updates,
      updatedAt: now,
      lastUpdated: now,
    };

    if (updates.balance !== undefined && updates.balance !== existing.balance) {
      await this.recordBalanceChange('wallet', id, existing.name, existing.balance, updates.balance);
    }

    await db.wallets.put(updated);
    await this.logAuditEvent('WALLET_UPDATED', 'wallet', id, updated.name, updates);
    return updated;
  }

  async updateWalletBalance(
    id: string,
    newBalance: number,
    reason?: string,
    metadata?: Record<string, unknown>
  ): Promise<DigitalWallet> {
    const existing = await db.wallets.get(id);
    if (!existing) throw new Error(`Wallet with ID ${id} not found`);

    const previousBalance = existing.balance;
    const delta = newBalance - previousBalance;
    const now = new Date().toISOString();
    const updated: DigitalWallet = {
      ...existing,
      balance: newBalance,
      updatedAt: now,
      lastUpdated: now,
    };

    await db.wallets.put(updated);
    await this.recordBalanceChange('wallet', id, existing.name, previousBalance, newBalance, reason || 'Manual balance adjustment');
    
    if (delta !== 0) {
      await this.createWalletTransaction({
        walletId: id,
        type: 'BALANCE_ADJUSTMENT',
        amount: Math.abs(delta),
        direction: delta >= 0 ? 'in' : 'out',
        previousBalance,
        newBalance,
        reason: reason || 'Balance correction',
        date: now.split('T')[0],
        metadata,
      });
    }

    await this.logAuditEvent('WALLET_BALANCE_UPDATED', 'wallet', id, `Updated balance of ${existing.name} to ₹${newBalance}`, {
      previousBalance,
      newBalance,
      delta,
      reason,
      metadata,
    });
    return updated;
  }

  async addCashbackCredit(
    id: string,
    amount: number,
    reason?: string
  ): Promise<DigitalWallet> {
    if (amount <= 0) throw new Error('Cashback amount must be greater than zero');
    const existing = await db.wallets.get(id);
    if (!existing) throw new Error(`Wallet with ID ${id} not found`);

    const previousBalance = Number(existing.balance || 0);
    const newBalance = previousBalance + amount;
    const now = new Date().toISOString();
    const updated: DigitalWallet = {
      ...existing,
      balance: newBalance,
      updatedAt: now,
      lastUpdated: now,
    };

    await db.wallets.put(updated);
    await this.recordBalanceChange('wallet', id, existing.name, previousBalance, newBalance, `Cashback Added: ${reason || 'Reward credit'}`);
    await this.createWalletTransaction({
      walletId: id,
      type: 'CASHBACK',
      amount,
      direction: 'in',
      previousBalance,
      newBalance,
      reason: reason || 'Cashback reward credit',
      date: now.split('T')[0],
    });
    await this.logAuditEvent('CASHBACK_CREDIT', 'wallet', id, `Added ₹${amount} cashback to ${existing.name}`, {
      amount,
      previousBalance,
      newBalance,
      reason,
    });
    return updated;
  }

  async recordWalletSpend(
    id: string,
    amount: number,
    reason?: string
  ): Promise<DigitalWallet> {
    if (amount <= 0) throw new Error('Spend amount must be greater than zero');
    const existing = await db.wallets.get(id);
    if (!existing) throw new Error(`Wallet with ID ${id} not found`);

    const previousBalance = Number(existing.balance || 0);
    const newBalance = previousBalance - amount;
    const now = new Date().toISOString();
    const updated: DigitalWallet = {
      ...existing,
      balance: newBalance,
      updatedAt: now,
      lastUpdated: now,
    };

    await db.wallets.put(updated);
    await this.recordBalanceChange('wallet', id, existing.name, previousBalance, newBalance, `Wallet Spend: ${reason || 'Purchase / Redemption'}`);
    await this.createWalletTransaction({
      walletId: id,
      type: 'SPEND',
      amount,
      direction: 'out',
      previousBalance,
      newBalance,
      reason: reason || 'Wallet payment / spend',
      date: now.split('T')[0],
    });
    await this.logAuditEvent('WALLET_REDEMPTION', 'wallet', id, `Spent ₹${amount} from ${existing.name}`, {
      amount,
      previousBalance,
      newBalance,
      reason,
    });
    return updated;
  }

  /**
   * Step 5D: Record Cashback Earned (Atomic Transaction)
   * Credits cashback amount to wallet balance and records history, transaction, and audit event.
   */
  async recordCashbackEarned(
    walletId: string,
    amount: number,
    source: CashbackSource | string = 'Other',
    date?: string,
    description?: string
  ): Promise<{ wallet: DigitalWallet; transaction: WalletTransaction }> {
    if (amount <= 0) throw new Error('Cashback earned amount must be greater than zero');
    const existing = await db.wallets.get(walletId);
    if (!existing || existing.status === 'archived' || existing.status === 'closed') {
      throw new Error('Active digital wallet or cashback account not found');
    }

    const previousBalance = Number(existing.balance || 0);
    const newBalance = Math.round((previousBalance + amount) * 100) / 100;
    const now = new Date().toISOString();
    const txDate = date || now.split('T')[0];
    const reasonText = description || `Cashback from ${source}`;

    const updatedWallet: DigitalWallet = {
      ...existing,
      balance: newBalance,
      updatedAt: now,
      lastUpdated: now,
    };

    const transaction: WalletTransaction = {
      id: generateId('wtx'),
      walletId,
      type: 'CASHBACK_EARNED',
      amount,
      direction: 'in',
      previousBalance,
      newBalance,
      reason: reasonText,
      source,
      date: txDate,
      createdAt: now,
      metadata: { source, description },
    };

    const balanceHist: BalanceHistoryRecord = {
      id: generateId('hist'),
      entityType: 'wallet',
      entityId: walletId,
      entityName: existing.displayName || existing.name,
      previousBalance,
      newBalance,
      changeAmount: amount,
      timestamp: now,
      notes: reasonText,
    };

    await db.transaction('rw', [db.wallets, db.walletTransactions, db.balanceHistory, db.auditEvents], async () => {
      await db.wallets.put(updatedWallet);
      await db.walletTransactions.add(transaction);
      await db.balanceHistory.add(balanceHist);
      await db.auditEvents.add({
        id: generateId('audit'),
        type: 'CASHBACK_EARNED',
        entityType: 'wallet',
        entityId: walletId,
        entityName: existing.displayName || existing.name,
        timestamp: now,
        metadata: {
          amount,
          source,
          description,
          previousBalance,
          newBalance,
        },
      });
    });

    return { wallet: updatedWallet, transaction };
  }

  /**
   * Step 5D: Record Cashback Used (Atomic Transaction)
   * Debits cashback amount from wallet balance with overdraft/negative balance validation.
   */
  async recordCashbackUsed(
    walletId: string,
    amount: number,
    source: CashbackSource | string = 'Shopping',
    date?: string,
    description?: string
  ): Promise<{ wallet: DigitalWallet; transaction: WalletTransaction }> {
    if (amount <= 0) throw new Error('Cashback used amount must be greater than zero');
    const existing = await db.wallets.get(walletId);
    if (!existing || existing.status === 'archived' || existing.status === 'closed') {
      throw new Error('Active digital wallet or cashback account not found');
    }

    const previousBalance = Number(existing.balance || 0);
    if (!existing.allowNegativeBalance && previousBalance - amount < 0) {
      throw new Error(
        `Insufficient cashback balance. Available: ₹${previousBalance.toLocaleString('en-IN')}, requested: ₹${amount.toLocaleString('en-IN')}`
      );
    }

    const newBalance = Math.round((previousBalance - amount) * 100) / 100;
    const now = new Date().toISOString();
    const txDate = date || now.split('T')[0];
    const reasonText = description || `Cashback used for ${source}`;

    const updatedWallet: DigitalWallet = {
      ...existing,
      balance: newBalance,
      updatedAt: now,
      lastUpdated: now,
    };

    const transaction: WalletTransaction = {
      id: generateId('wtx'),
      walletId,
      type: 'CASHBACK_USED',
      amount,
      direction: 'out',
      previousBalance,
      newBalance,
      reason: reasonText,
      source,
      date: txDate,
      createdAt: now,
      metadata: { source, description },
    };

    const balanceHist: BalanceHistoryRecord = {
      id: generateId('hist'),
      entityType: 'wallet',
      entityId: walletId,
      entityName: existing.displayName || existing.name,
      previousBalance,
      newBalance,
      changeAmount: -amount,
      timestamp: now,
      notes: reasonText,
    };

    await db.transaction('rw', [db.wallets, db.walletTransactions, db.balanceHistory, db.auditEvents], async () => {
      await db.wallets.put(updatedWallet);
      await db.walletTransactions.add(transaction);
      await db.balanceHistory.add(balanceHist);
      await db.auditEvents.add({
        id: generateId('audit'),
        type: 'CASHBACK_USED',
        entityType: 'wallet',
        entityId: walletId,
        entityName: existing.displayName || existing.name,
        timestamp: now,
        metadata: {
          amount,
          source,
          description,
          previousBalance,
          newBalance,
        },
      });
    });

    return { wallet: updatedWallet, transaction };
  }

  /**
   * Step 5D: Record Cashback Adjustment (Atomic Transaction)
   */
  async recordCashbackAdjustment(
    walletId: string,
    newBalance: number,
    source: CashbackSource | string = 'Other',
    date?: string,
    description?: string
  ): Promise<{ wallet: DigitalWallet; transaction: WalletTransaction }> {
    const existing = await db.wallets.get(walletId);
    if (!existing || existing.status === 'archived' || existing.status === 'closed') {
      throw new Error('Active digital wallet or cashback account not found');
    }

    const previousBalance = Number(existing.balance || 0);
    const delta = Math.round((newBalance - previousBalance) * 100) / 100;
    const now = new Date().toISOString();
    const txDate = date || now.split('T')[0];
    const reasonText = description || `Cashback adjustment (${delta >= 0 ? '+' : ''}₹${delta})`;

    const updatedWallet: DigitalWallet = {
      ...existing,
      balance: newBalance,
      updatedAt: now,
      lastUpdated: now,
    };

    const transaction: WalletTransaction = {
      id: generateId('wtx'),
      walletId,
      type: 'CASHBACK_ADJUSTMENT',
      amount: Math.abs(delta),
      direction: delta >= 0 ? 'in' : 'out',
      previousBalance,
      newBalance,
      reason: reasonText,
      source,
      date: txDate,
      createdAt: now,
      metadata: { source, description, delta },
    };

    const balanceHist: BalanceHistoryRecord = {
      id: generateId('hist'),
      entityType: 'wallet',
      entityId: walletId,
      entityName: existing.displayName || existing.name,
      previousBalance,
      newBalance,
      changeAmount: delta,
      timestamp: now,
      notes: reasonText,
    };

    await db.transaction('rw', [db.wallets, db.walletTransactions, db.balanceHistory, db.auditEvents], async () => {
      await db.wallets.put(updatedWallet);
      await db.walletTransactions.add(transaction);
      await db.balanceHistory.add(balanceHist);
      await db.auditEvents.add({
        id: generateId('audit'),
        type: 'CASHBACK_ADJUSTMENT',
        entityType: 'wallet',
        entityId: walletId,
        entityName: existing.displayName || existing.name,
        timestamp: now,
        metadata: {
          previousBalance,
          newBalance,
          delta,
          source,
          description,
        },
      });
    });

    return { wallet: updatedWallet, transaction };
  }

  async archiveWallet(
    id: string,
    closureDate?: string,
    finalBalance?: number,
    closureNote?: string
  ): Promise<DigitalWallet> {
    const existing = await db.wallets.get(id);
    if (!existing) throw new Error(`Wallet with ID ${id} not found`);

    const now = new Date().toISOString();
    const bal = finalBalance !== undefined ? finalBalance : existing.balance;

    if (finalBalance !== undefined && finalBalance !== existing.balance) {
      await this.recordBalanceChange('wallet', id, existing.name, existing.balance, finalBalance, 'Settled on wallet closure');
    }

    const updated: DigitalWallet = {
      ...existing,
      balance: bal,
      status: 'archived',
      archivedAt: now,
      closureDate: closureDate || now.split('T')[0],
      closureNote: closureNote || 'Wallet archived',
      updatedAt: now,
      lastUpdated: now,
    };

    await db.wallets.put(updated);
    await this.logAuditEvent('WALLET_ARCHIVED', 'wallet', id, `Archived wallet ${existing.name}`);
    return updated;
  }

  async restoreWallet(id: string): Promise<DigitalWallet> {
    const existing = await db.wallets.get(id);
    if (!existing) throw new Error(`Wallet with ID ${id} not found`);

    const now = new Date().toISOString();
    const updated: DigitalWallet = {
      ...existing,
      status: 'active',
      archivedAt: undefined,
      closureDate: undefined,
      closureNote: undefined,
      updatedAt: now,
      lastUpdated: now,
    };

    await db.wallets.put(updated);
    await this.logAuditEvent('WALLET_RESTORED', 'wallet', id, `Restored wallet ${existing.name}`);
    return updated;
  }

  async deleteWallet(id: string): Promise<void> {
    const existing = await db.wallets.get(id);
    if (!existing) return;
    await db.wallets.delete(id);
    await this.logAuditEvent('WALLET_ARCHIVED', 'wallet', id, `Deleted wallet ${existing.name}`);
  }

  async getWalletTransactions(walletId?: string): Promise<WalletTransaction[]> {
    if (walletId) {
      return await db.walletTransactions
        .where('walletId')
        .equals(walletId)
        .reverse()
        .sortBy('createdAt');
    }
    return await db.walletTransactions.reverse().sortBy('createdAt');
  }

  async createWalletTransaction(
    data: Omit<WalletTransaction, 'id' | 'createdAt'>
  ): Promise<WalletTransaction> {
    const now = new Date().toISOString();
    const transaction: WalletTransaction = {
      ...data,
      id: generateId('wtx'),
      createdAt: now,
    };
    await db.walletTransactions.add(transaction);
    return transaction;
  }

  // ==================== CREDIT CARDS (Step 6A) ====================

  async getAllCreditCards(): Promise<CreditCard[]> {
    return await db.creditCards.toArray();
  }

  async getCreditCards(filter?: {
    status?: string;
    owner?: string;
    managedBy?: string;
    creditLimitGroupId?: string;
  }): Promise<CreditCard[]> {
    let cards = await db.creditCards.toArray();

    if (filter?.status) {
      cards = cards.filter((c) => (c.status || 'active').toLowerCase() === filter.status!.toLowerCase());
    }
    if (filter?.owner) {
      cards = cards.filter((c) => (c.owner || '').toUpperCase() === filter.owner!.toUpperCase());
    }
    if (filter?.managedBy) {
      cards = cards.filter((c) => (c.managedBy || '').toUpperCase() === filter.managedBy!.toUpperCase());
    }
    if (filter?.creditLimitGroupId) {
      cards = cards.filter(
        (c) =>
          c.creditLimitGroupId === filter.creditLimitGroupId ||
          c.sharedLimitGroupId === filter.creditLimitGroupId
      );
    }
    return cards;
  }

  async getCreditCard(id: string): Promise<CreditCard | undefined> {
    return await db.creditCards.get(id);
  }

  async createCreditCard(
    data: Omit<CreditCard, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'>
  ): Promise<CreditCard> {
    const now = new Date().toISOString();
    const issuer = data.issuer || data.bankName || 'Unknown Bank';
    const rawOutstanding = data.outstanding !== undefined ? data.outstanding : (data.outstandingBalance || 0);
    const outstanding = Number(rawOutstanding);

    // Derive iPayThisCard if not explicitly provided
    let iPayThisCard = data.iPayThisCard;
    if (iPayThisCard === undefined) {
      if (data.managedBy) {
        const m = data.managedBy.toUpperCase();
        iPayThisCard = m === 'ME' || m === 'SELF';
      } else {
        const o = String(data.owner || 'SELF').toUpperCase();
        iPayThisCard = o === 'SELF';
      }
    }

    const card: CreditCard = {
      ...data,
      id: generateId('card'),
      issuer,
      bankName: issuer,
      cardName: data.cardName,
      cardType: data.cardType || 'CREDIT_CARD',
      owner: data.owner || 'SELF',
      managedBy: data.managedBy || (data.owner === 'PARENT' || data.owner === 'Parent' ? 'ME' : 'ME'),
      iPayThisCard,
      lastFourDigits: data.lastFourDigits || '',
      creditLimit: Number(data.creditLimit || 0),
      outstanding,
      outstandingBalance: outstanding,
      status: data.status || 'active',
      includeInNetWorth: data.includeInNetWorth !== undefined ? data.includeInNetWorth : true,
      statementDay: data.statementDay || data.billingCycleDate,
      billingCycleDate: data.statementDay || data.billingCycleDate || 15,
      dueDateType: data.dueDateType || 'DAYS_AFTER_STATEMENT',
      daysAfterStatement: data.daysAfterStatement !== undefined ? data.daysAfterStatement : 20,
      dueDay: data.dueDay,
      dueDate: data.dueDate || data.paymentDueDate,
      paymentDueDate: data.dueDate || data.paymentDueDate || '',
      cardNickname: data.cardNickname || data.nickname || '',
      nickname: data.cardNickname || data.nickname || '',
      maskedCardNumber: data.maskedCardNumber || (data.lastFourDigits ? `•••• •••• •••• ${data.lastFourDigits}` : ''),
      minAmountDue: data.minAmountDue !== undefined ? Number(data.minAmountDue) : (data.minimumDue !== undefined ? Number(data.minimumDue) : 0),
      minimumDue: data.minAmountDue !== undefined ? Number(data.minAmountDue) : (data.minimumDue !== undefined ? Number(data.minimumDue) : 0),
      paymentBankAccountId: data.paymentBankAccountId || '',
      paymentBankName: data.paymentBankName || '',
      autoPay: data.autoPay !== undefined ? Boolean(data.autoPay) : (data.isAutoPayEnabled !== undefined ? Boolean(data.isAutoPayEnabled) : false),
      isAutoPayEnabled: data.autoPay !== undefined ? Boolean(data.autoPay) : (data.isAutoPayEnabled !== undefined ? Boolean(data.isAutoPayEnabled) : false),
      notes: data.notes || '',
      creditLimitGroupId: data.creditLimitGroupId || data.sharedLimitGroupId,
      sharedLimitGroupId: data.creditLimitGroupId || data.sharedLimitGroupId,
      createdAt: now,
      updatedAt: now,
      lastUpdated: now,
    };

    await db.creditCards.add(card);
    await this.logAuditEvent('CREDIT_CARD_CREATED', 'credit_card', card.id, card.cardName, {
      issuer: card.issuer,
      creditLimit: card.creditLimit,
      outstanding: card.outstanding,
      owner: card.owner,
      managedBy: card.managedBy,
    });

    if (outstanding !== 0) {
      await this.recordBalanceChange(
        'credit_card',
        card.id,
        card.cardName,
        0,
        outstanding,
        'Initial credit card balance'
      );
    }

    return card;
  }

  async updateCreditCard(id: string, updates: Partial<CreditCard>): Promise<CreditCard> {
    const existing = await db.creditCards.get(id);
    if (!existing) throw new Error(`Credit card with ID ${id} not found`);

    const now = new Date().toISOString();
    const previousOutstanding = existing.outstanding !== undefined ? existing.outstanding : (existing.outstandingBalance || 0);

    let newOutstanding = previousOutstanding;
    if (updates.outstanding !== undefined) {
      newOutstanding = Number(updates.outstanding);
    } else if (updates.outstandingBalance !== undefined) {
      newOutstanding = Number(updates.outstandingBalance);
    }

    // Synchronize aliases
    const issuer = updates.issuer || updates.bankName || existing.issuer || existing.bankName;
    const creditLimitGroupId = updates.creditLimitGroupId !== undefined
      ? updates.creditLimitGroupId
      : (updates.sharedLimitGroupId !== undefined ? updates.sharedLimitGroupId : existing.creditLimitGroupId);

    const cardNickname = updates.cardNickname !== undefined
      ? updates.cardNickname
      : (updates.nickname !== undefined ? updates.nickname : existing.cardNickname || existing.nickname);

    const minAmountDue = updates.minAmountDue !== undefined
      ? Number(updates.minAmountDue)
      : (updates.minimumDue !== undefined ? Number(updates.minimumDue) : (existing.minAmountDue !== undefined ? Number(existing.minAmountDue) : (existing.minimumDue ? Number(existing.minimumDue) : 0)));

    const autoPay = updates.autoPay !== undefined
      ? Boolean(updates.autoPay)
      : (updates.isAutoPayEnabled !== undefined ? Boolean(updates.isAutoPayEnabled) : (existing.autoPay !== undefined ? Boolean(existing.autoPay) : Boolean(existing.isAutoPayEnabled)));

    const lastFourDigits = updates.lastFourDigits || existing.lastFourDigits;
    const maskedCardNumber = updates.maskedCardNumber || (lastFourDigits ? `•••• •••• •••• ${lastFourDigits}` : existing.maskedCardNumber);

    let iPayThisCard = updates.iPayThisCard !== undefined ? updates.iPayThisCard : existing.iPayThisCard;
    if (updates.managedBy && updates.iPayThisCard === undefined) {
      const m = updates.managedBy.toUpperCase();
      iPayThisCard = m === 'ME' || m === 'SELF';
    }

    const updated: CreditCard = {
      ...existing,
      ...updates,
      issuer,
      bankName: issuer,
      cardNickname,
      nickname: cardNickname,
      minAmountDue,
      minimumDue: minAmountDue,
      autoPay,
      isAutoPayEnabled: autoPay,
      lastFourDigits,
      maskedCardNumber,
      outstanding: newOutstanding,
      outstandingBalance: newOutstanding,
      iPayThisCard,
      creditLimitGroupId,
      sharedLimitGroupId: creditLimitGroupId,
      updatedAt: now,
      lastUpdated: now,
    };

    if (newOutstanding !== previousOutstanding) {
      await this.recordBalanceChange(
        'credit_card',
        id,
        existing.cardName,
        previousOutstanding,
        newOutstanding,
        'Credit card balance change'
      );
    }

    await db.creditCards.put(updated);
    await this.logAuditEvent('CREDIT_CARD_UPDATED', 'credit_card', id, updated.cardName, updates);
    return updated;
  }

  /**
   * Updates Outstanding Balance of a Credit Card with full audit trail.
   */
  async updateCreditCardOutstanding(
    id: string,
    newOutstanding: number,
    reason?: string
  ): Promise<CreditCard> {
    const existing = await db.creditCards.get(id);
    if (!existing) throw new Error(`Credit card with ID ${id} not found`);

    const previousOutstanding = existing.outstanding !== undefined ? existing.outstanding : (existing.outstandingBalance || 0);
    const delta = Math.round((newOutstanding - previousOutstanding) * 100) / 100;
    const now = new Date().toISOString();
    const reasonText = reason || `Manual outstanding balance adjustment (${delta >= 0 ? '+' : ''}₹${delta})`;

    const updated: CreditCard = {
      ...existing,
      outstanding: newOutstanding,
      outstandingBalance: newOutstanding,
      updatedAt: now,
      lastUpdated: now,
    };

    await db.transaction('rw', [db.creditCards, db.balanceHistory, db.auditEvents], async () => {
      await db.creditCards.put(updated);
      await db.balanceHistory.add({
        id: generateId('hist'),
        entityType: 'credit_card',
        entityId: id,
        entityName: existing.cardName,
        previousBalance: previousOutstanding,
        newBalance: newOutstanding,
        changeAmount: delta,
        timestamp: now,
        notes: reasonText,
      });
      await db.auditEvents.add({
        id: generateId('audit'),
        type: 'CREDIT_CARD_BALANCE_ADJUSTED',
        entityType: 'credit_card',
        entityId: id,
        entityName: existing.cardName,
        timestamp: now,
        metadata: {
          previousOutstanding,
          newOutstanding,
          delta,
          reason: reasonText,
        },
      });
    });

    return updated;
  }

  async archiveCreditCard(id: string): Promise<void> {
    const existing = await db.creditCards.get(id);
    if (!existing) return;
    const now = new Date().toISOString();
    await db.creditCards.update(id, { status: 'archived', archivedAt: now, updatedAt: now });
    await this.logAuditEvent('CREDIT_CARD_ARCHIVED', 'credit_card', id, existing.cardName);
  }

  async restoreCreditCard(id: string): Promise<void> {
    const existing = await db.creditCards.get(id);
    if (!existing) return;
    const now = new Date().toISOString();
    await db.creditCards.update(id, { status: 'active', archivedAt: undefined, updatedAt: now });
    await this.logAuditEvent('CREDIT_CARD_RESTORED', 'credit_card', id, existing.cardName);
  }

  async deleteCreditCard(id: string): Promise<void> {
    const existing = await db.creditCards.get(id);
    if (!existing) return;
    await db.creditCards.delete(id);
    await this.logAuditEvent('CREDIT_CARD_ARCHIVED', 'credit_card', id, `Deleted card ${existing.cardName}`);
  }

  // ==================== CREDIT CARD PAYMENTS (Step 6C) ====================

  async getCreditCardPayments(cardId?: string): Promise<CreditCardPayment[]> {
    if (cardId) {
      return await db.creditCardPayments
        .where('cardId')
        .equals(cardId)
        .reverse()
        .sortBy('createdAt');
    }
    return await db.creditCardPayments.reverse().sortBy('createdAt');
  }

  /**
   * Records a Credit Card Payment (Atomic Transaction)
   * Decreases card outstanding balance (can result in negative balance for overpayments / refund credits).
   * If payment method is Bank Account and source account provided, deducts from Bank Account balance.
   * If payment method is Cash and source vault provided, deducts from Cash Holding.
   * Creates BalanceHistory records, InternalTransferRecord, CreditCardPayment record, and AuditEvent.
   * Atomic rollback on any failure.
   */
  async recordCreditCardPayment(params: {
    cardId: string;
    amount: number;
    paymentDate?: string;
    paymentMethod: CreditCardPaymentMethod;
    sourceAccountId?: string;
    notes?: string;
    recurringCommitmentId?: string;
    financialCalendarEventId?: string;
    scheduledEventId?: string;
    occurrenceDate?: string;
  }): Promise<{
    card: CreditCard;
    payment: CreditCardPayment;
    bank?: BankAccount;
    cash?: CashHoldingAccount;
    transfer?: InternalTransferRecord;
  }> {
    assertVaultWritable('credit card payment');
    const { cardId, amount, paymentDate, paymentMethod, sourceAccountId, notes } = params;

    if (!amount || !Number.isFinite(amount) || amount <= 0) {
      throw new Error('Payment amount must be greater than zero');
    }

    const card = await db.creditCards.get(cardId);
    if (!card) {
      throw new Error(`Credit card with ID ${cardId} not found`);
    }
    if (card.status === 'closed') {
      throw new Error('Cannot record payments against a closed credit card');
    }

    const previousOutstanding = Number(
      card.outstanding !== undefined ? card.outstanding : (card.outstandingBalance || 0)
    );
    const newOutstanding = Math.round((previousOutstanding - amount) * 100) / 100;
    const now = new Date().toISOString();
    const payDate = paymentDate || now.split('T')[0];

    let updatedBank: BankAccount | undefined;
    let updatedCash: CashHoldingAccount | undefined;
    let updatedWallet: DigitalWallet | undefined;
    let transferRecord: InternalTransferRecord | undefined;
    let sourceAccountName: string | undefined;

    const historyRecords: BalanceHistoryRecord[] = [];

    // 1. Source Account Handling
    const isBank = paymentMethod === 'bank_account' || paymentMethod === 'Bank' || paymentMethod === 'bank';
    const isCash = paymentMethod === 'cash' || paymentMethod === 'Cash';
    const isWallet = paymentMethod === 'wallet' || paymentMethod === 'Wallet' || paymentMethod === 'digital_wallet';

    if (isBank && sourceAccountId) {
      const bank = await db.bankAccounts.get(sourceAccountId);
      if (!bank || bank.status === 'archived' || bank.status === 'closed') {
        throw new Error('Active source bank account not found');
      }

      const bankBalance = Number(bank.balance || 0);
      const overdraftLimit = Number(bank.overdraftLimit || 0);
      if (!bank.allowNegativeBalance && bankBalance - amount < -overdraftLimit) {
        throw new Error(
          `Insufficient funds in bank account ${bank.name}. Available balance: ₹${(bankBalance + overdraftLimit).toLocaleString('en-IN')}`
        );
      }

      const bankNewBalance = Math.round((bankBalance - amount) * 100) / 100;
      sourceAccountName = bank.name;

      updatedBank = {
        ...bank,
        balance: bankNewBalance,
        updatedAt: now,
        lastUpdated: now,
      };

      historyRecords.push({
        id: generateId('hist'),
        entityType: 'bank',
        entityId: bank.id,
        entityName: bank.name,
        previousBalance: bankBalance,
        newBalance: bankNewBalance,
        changeAmount: -amount,
        timestamp: now,
        notes: notes || `Credit Card Payment to ${card.cardName}`,
      });

      transferRecord = {
        id: generateId('trf'),
        fromEntityType: 'bank',
        fromEntityId: bank.id,
        fromEntityName: bank.name,
        toEntityType: 'credit_card',
        toEntityId: card.id,
        toEntityName: card.displayName || card.cardName,
        amount,
        timestamp: now,
        transferType: 'bank_to_card' as any,
        notes: notes || `Credit card bill payment from ${bank.name}`,
      };
    } else if (isCash && sourceAccountId) {
      const cashHolding = await db.cashHoldings.get(sourceAccountId);
      if (!cashHolding || cashHolding.status === 'archived' || cashHolding.status === 'closed') {
        throw new Error('Active source cash vault not found');
      }

      const cashBalance = Number(cashHolding.balance || 0);
      if (cashBalance - amount < 0) {
        throw new Error(
          `Insufficient cash in vault ${cashHolding.name}. Available balance: ₹${cashBalance.toLocaleString('en-IN')}`
        );
      }

      const cashNewBalance = Math.round((cashBalance - amount) * 100) / 100;
      sourceAccountName = cashHolding.displayName || cashHolding.name;

      updatedCash = {
        ...cashHolding,
        balance: cashNewBalance,
        updatedAt: now,
        lastUpdated: now,
      };

      historyRecords.push({
        id: generateId('hist'),
        entityType: 'cash',
        entityId: cashHolding.id,
        entityName: cashHolding.name,
        previousBalance: cashBalance,
        newBalance: cashNewBalance,
        changeAmount: -amount,
        timestamp: now,
        notes: notes || `Cash Payment to Credit Card ${card.cardName}`,
      });

      transferRecord = {
        id: generateId('trf'),
        fromEntityType: 'cash',
        fromEntityId: cashHolding.id,
        fromEntityName: cashHolding.name,
        toEntityType: 'credit_card',
        toEntityId: card.id,
        toEntityName: card.displayName || card.cardName,
        amount,
        timestamp: now,
        transferType: 'cash_to_card' as any,
        notes: notes || `Cash payment for credit card bill`,
      };
    } else if (isWallet && sourceAccountId) {
      const wallet = await db.wallets.get(sourceAccountId);
      if (!wallet || wallet.status === 'archived' || wallet.status === 'closed') {
        throw new Error('Active source digital wallet not found');
      }

      const walletBalance = Number(wallet.balance || 0);
      if (walletBalance - amount < 0) {
        throw new Error(
          `Insufficient funds in wallet ${wallet.name}. Available balance: ₹${walletBalance.toLocaleString('en-IN')}`
        );
      }

      const walletNewBalance = Math.round((walletBalance - amount) * 100) / 100;
      sourceAccountName = wallet.name;

      updatedWallet = {
        ...wallet,
        balance: walletNewBalance,
        updatedAt: now,
      };

      historyRecords.push({
        id: generateId('hist'),
        entityType: 'wallet',
        entityId: wallet.id,
        entityName: wallet.name,
        previousBalance: walletBalance,
        newBalance: walletNewBalance,
        changeAmount: -amount,
        timestamp: now,
        notes: notes || `Wallet Payment to Credit Card ${card.cardName}`,
      });

      transferRecord = {
        id: generateId('trf'),
        fromEntityType: 'wallet',
        fromEntityId: wallet.id,
        fromEntityName: wallet.name,
        toEntityType: 'credit_card',
        toEntityId: card.id,
        toEntityName: card.displayName || card.cardName,
        amount,
        timestamp: now,
        transferType: 'wallet_to_card' as any,
        notes: notes || `Wallet payment for credit card bill`,
      };
    }

    // 2. Updated Credit Card Entity
    const updatedCard: CreditCard = {
      ...card,
      outstanding: newOutstanding,
      outstandingBalance: newOutstanding,
      updatedAt: now,
      lastUpdated: now,
    };

    // 3. Card Balance History Record
    historyRecords.push({
      id: generateId('hist'),
      entityType: 'credit_card',
      entityId: card.id,
      entityName: card.displayName || card.cardName,
      previousBalance: previousOutstanding,
      newBalance: newOutstanding,
      changeAmount: -amount,
      timestamp: now,
      notes: notes || `Credit Card Payment (${isBank ? 'Bank Account' : isCash ? 'Cash' : isWallet ? 'Wallet' : 'Other'})`,
    });

    // 4. Payment History Record
    const paymentRecord: CreditCardPayment = {
      id: generateId('ccpay'),
      cardId: card.id,
      cardName: card.displayName || card.cardName,
      amount,
      paymentDate: payDate,
      paymentMethod,
      sourceAccountId,
      sourceAccountName,
      previousOutstanding,
      newOutstanding,
      notes,
      createdAt: now,
    };

    // 5. Audit Event
    const auditRecord: AuditEvent = {
      id: generateId('audit'),
      type: 'CREDIT_CARD_PAYMENT',
      entityType: 'credit_card',
      entityId: card.id,
      entityName: card.displayName || card.cardName,
      timestamp: now,
      metadata: {
        amount,
        previousOutstanding,
        newOutstanding,
        paymentDate: payDate,
        paymentMethod,
        sourceAccountId,
        sourceAccountName,
        notes,
      },
    };

    // 6. Cashflow Transaction (Task 9)
    const cfTable = db.cashflowTransactions || db.table('cashflowTransactions');
    const cashflowTx: CashflowTransaction = {
      id: generateId('ctx'),
      type: 'CARD_PAYMENT',
      categoryId: 'cat_card_payment',
      categoryName: 'Credit Card Payment',
      subcategoryId: 'sub_card_payment',
      subcategoryName: `Payment to ${card.displayName || card.cardName}`,
      amount,
      date: payDate,
      paymentSourceType: isBank ? 'bank' : isCash ? 'cash' : isWallet ? 'wallet' : 'bank',
      paymentSourceId: sourceAccountId || '',
      paymentSourceName: sourceAccountName || (isBank ? 'Bank Account' : isCash ? 'Cash' : isWallet ? 'Wallet' : 'Other'),
      paymentSourceDetails: sourceAccountName
        ? `${(isBank ? 'bank' : isCash ? 'cash' : isWallet ? 'wallet' : 'other').toUpperCase()}: ${sourceAccountName}`
        : undefined,
      destinationType: 'credit_card',
      destinationId: card.id,
      destinationName: card.displayName || card.cardName,
      destinationDetails: `CREDIT CARD: ${card.displayName || card.cardName}`,
      merchant: card.displayName || card.cardName,
      description: `Payment to ${card.displayName || card.cardName}`,
      notes: notes?.trim() || undefined,
      linkedPaymentId: paymentRecord.id,
      linkedTransferId: transferRecord?.id,
      recurringCommitmentId: params.recurringCommitmentId,
      financialCalendarEventId: params.financialCalendarEventId,
      scheduledEventId: params.scheduledEventId,
      occurrenceDate: params.occurrenceDate,
      createdAt: now,
      updatedAt: now,
    };

    // 7. Optional Wallet Transaction if wallet was source
    let walletTx: WalletTransaction | undefined;
    if (updatedWallet) {
      const prevBal = Math.round((updatedWallet.balance + amount) * 100) / 100;
      walletTx = {
        id: generateId('wtx'),
        walletId: updatedWallet.id,
        type: 'SPEND',
        amount,
        direction: 'out',
        previousBalance: prevBal,
        newBalance: updatedWallet.balance,
        date: payDate,
        reason: notes || `Credit Card Payment to ${card.cardName}`,
        createdAt: now,
      };
    }

    // 8. Execute in atomic transaction
    await db.transaction(
      'rw',
      [
        db.creditCards,
        db.bankAccounts,
        db.cashHoldings,
        db.wallets,
        db.transfers,
        db.creditCardPayments,
        db.balanceHistory,
        db.auditEvents,
        cfTable,
      ],
      async () => {
        await db.creditCards.put(updatedCard);
        if (updatedBank) await db.bankAccounts.put(updatedBank);
        if (updatedCash) await db.cashHoldings.put(updatedCash);
        if (updatedWallet) await db.wallets.put(updatedWallet);
        if (transferRecord) await db.transfers.add(transferRecord);
        await db.creditCardPayments.add(paymentRecord);
        await db.balanceHistory.bulkAdd(historyRecords);
        await db.auditEvents.add(auditRecord);
        await cfTable.add(cashflowTx);
      }
    );

    return {
      card: updatedCard,
      payment: paymentRecord,
      bank: updatedBank,
      cash: updatedCash,
      transfer: transferRecord,
    };
  }

  async deleteCreditCardPayment(id: string): Promise<void> {
    const existing = await db.creditCardPayments.get(id);
    if (!existing) return;
    try {
      const cfTable = db.cashflowTransactions || db.table('cashflowTransactions');
      const allTx = await cfTable.toArray();
      const linked = allTx.find((tx) => tx.linkedPaymentId === id);
      if (linked) {
        await cfTable.delete(linked.id);
      }
    } catch (e) {
      console.warn('Error deleting linked cashflow transaction for card payment:', e);
    }
    await db.creditCardPayments.delete(id);
  }

  // ==================== CREDIT LIMIT GROUPS (Step 6A) ====================

  async getAllCreditLimitGroups(): Promise<CreditLimitGroup[]> {
    return await db.creditLimitGroups.toArray();
  }

  async getCreditLimitGroups(filter?: { status?: string }): Promise<CreditLimitGroup[]> {
    let groups = await db.creditLimitGroups.toArray();
    if (filter?.status) {
      groups = groups.filter((g) => (g.status || 'active').toLowerCase() === filter.status!.toLowerCase());
    }
    return groups;
  }

  async getCreditLimitGroup(id: string): Promise<CreditLimitGroup | undefined> {
    return await db.creditLimitGroups.get(id);
  }

  async createCreditLimitGroup(
    data: Omit<CreditLimitGroup, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<CreditLimitGroup> {
    const now = new Date().toISOString();
    const issuer = data.issuer || data.bankName || 'Unknown Bank';
    const totalLimit = data.totalLimit !== undefined ? data.totalLimit : (data.sharedLimit || 0);

    const group: CreditLimitGroup = {
      ...data,
      id: generateId('grp'),
      name: data.name,
      issuer,
      bankName: issuer,
      totalLimit,
      sharedLimit: totalLimit,
      status: data.status || 'active',
      cardIds: data.cardIds || [],
      notes: data.notes,
      createdAt: now,
      updatedAt: now,
    };

    await db.creditLimitGroups.add(group);
    await this.logAuditEvent('CREDIT_LIMIT_GROUP_CREATED', 'credit_limit_group', group.id, group.name, {
      issuer: group.issuer,
      totalLimit: group.totalLimit,
    });
    return group;
  }

  async updateCreditLimitGroup(
    id: string,
    updates: Partial<CreditLimitGroup>
  ): Promise<CreditLimitGroup> {
    const existing = await db.creditLimitGroups.get(id);
    if (!existing) throw new Error(`Credit limit group with ID ${id} not found`);

    const now = new Date().toISOString();
    const issuer = updates.issuer || updates.bankName || existing.issuer || existing.bankName;
    const totalLimit = updates.totalLimit !== undefined
      ? updates.totalLimit
      : (updates.sharedLimit !== undefined ? updates.sharedLimit : existing.totalLimit);

    const updated: CreditLimitGroup = {
      ...existing,
      ...updates,
      issuer,
      bankName: issuer,
      totalLimit,
      sharedLimit: totalLimit,
      updatedAt: now,
    };

    await db.creditLimitGroups.put(updated);
    await this.logAuditEvent('CREDIT_LIMIT_GROUP_UPDATED', 'credit_limit_group', id, updated.name, updates);
    return updated;
  }

  async archiveCreditLimitGroup(id: string): Promise<void> {
    const existing = await db.creditLimitGroups.get(id);
    if (!existing) return;
    const now = new Date().toISOString();
    await db.creditLimitGroups.update(id, { status: 'archived', archivedAt: now, updatedAt: now });
    await this.logAuditEvent('CREDIT_LIMIT_GROUP_ARCHIVED', 'credit_limit_group', id, existing.name);
  }

  async deleteCreditLimitGroup(id: string): Promise<void> {
    const existing = await db.creditLimitGroups.get(id);
    if (!existing) return;
    await db.creditLimitGroups.delete(id);
  }

  // ==================== INVESTMENTS (Step 7A) ====================

  /**
   * Sanitizes investment holding records to prevent corrupted prices or mismatched asset types
   * (e.g. restoring SBI AMC unlisted equity that was previously corrupted by SBIN mapping)
   */
  private sanitizeHoldingRecord(holding: InvestmentHolding): { holding: InvestmentHolding; changed: boolean } {
    let changed = false;
    const rawType = (holding.assetType || holding.type || '').toString().toUpperCase();
    const name = holding.displayName || holding.name || '';
    const symbol = holding.symbol || '';
    const unlistedItem = resolveUnlistedSecurity(name) || resolveUnlistedSecurity(symbol);

    if (unlistedItem) {
      let updatedHolding = { ...holding };
      if (rawType !== 'UNLISTED_EQUITY') {
        updatedHolding.assetType = 'UNLISTED_EQUITY';
        updatedHolding.type = 'unlisted_equity' as any;
        changed = true;
      }
      const priceSource = (updatedHolding.priceSource || '').toUpperCase();
      // If corrupted with SBIN price (830) or NSE/BSE source for unlisted SBI AMC
      if (
        priceSource === 'NSE' ||
        priceSource === 'BSE' ||
        (unlistedItem.symbol === 'SBIFML' && (updatedHolding.currentPrice === 830 || updatedHolding.currentPrice === 0))
      ) {
        const restoredPrice =
          updatedHolding.averageBuyPrice && Number(updatedHolding.averageBuyPrice) > 0
            ? Number(updatedHolding.averageBuyPrice)
            : 1850;
        const qty = Number(updatedHolding.quantity !== undefined ? updatedHolding.quantity : updatedHolding.unitsHeld || 0);
        const currVal = calculateInvestmentValue(qty, restoredPrice);
        const invested = calculateInvestedAmount(qty, Number(updatedHolding.averageBuyPrice || restoredPrice));
        const pnl = calculateInvestmentProfitLoss(invested, currVal);
        const pnlPct = calculateInvestmentReturnPercentage(invested, currVal);

        updatedHolding = {
          ...updatedHolding,
          currentPrice: restoredPrice,
          currentValue: currVal,
          investedAmount: invested,
          unrealizedProfitLoss: pnl,
          unrealizedProfitLossPercentage: pnlPct,
          priceSource: 'MANUAL',
          priceStatus: 'unlisted',
          priceFailureReason: 'Unlisted equity (Pre-IPO). Public market quote unavailable.',
        };
        changed = true;
      }
      return { holding: updatedHolding, changed };
    }

    return { holding, changed: false };
  }

  async getInvestmentHoldings(filter?: {
    status?: string;
    assetType?: string;
    broker?: string;
  }): Promise<InvestmentHolding[]> {
    let holdings = await db.investmentHoldings.toArray();

    // Sanitize records transparently
    for (let i = 0; i < holdings.length; i++) {
      const { holding: sanitized, changed } = this.sanitizeHoldingRecord(holdings[i]);
      if (changed) {
        holdings[i] = sanitized;
        db.investmentHoldings.put(sanitized).catch(() => {});
      }
    }

    if (filter?.status) {
      const s = filter.status.toLowerCase();
      holdings = holdings.filter((h) => (h.status || 'active').toLowerCase() === s);
    }

    if (filter?.assetType) {
      const at = filter.assetType.toUpperCase();
      holdings = holdings.filter((h) => {
        const itemType = (h.assetType || h.type || '').toUpperCase();
        return itemType === at || (at === 'MUTUAL_FUND' && itemType === 'MUTUAL_FUNDS');
      });
    }

    if (filter?.broker) {
      const b = filter.broker.toLowerCase();
      holdings = holdings.filter((h) => (h.broker || h.platform || '').toLowerCase() === b);
    }

    return holdings;
  }

  async getAllInvestments(): Promise<InvestmentHolding[]> {
    return await this.getInvestmentHoldings();
  }

  async getInvestmentHolding(id: string): Promise<InvestmentHolding | undefined> {
    const holding = await db.investmentHoldings.get(id);
    if (!holding) return undefined;
    const { holding: sanitized, changed } = this.sanitizeHoldingRecord(holding);
    if (changed) {
      db.investmentHoldings.put(sanitized).catch(() => {});
      return sanitized;
    }
    return holding;
  }

  async createInvestmentHolding(
    data: Omit<InvestmentHolding, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'>
  ): Promise<InvestmentHolding> {
    if (!data.name || !data.name.trim()) {
      throw new Error('Investment name is required');
    }

    const qty = Math.max(0, Number(data.quantity !== undefined ? data.quantity : data.unitsHeld || 0));
    const avgBuy = Math.max(0, Number(data.averageBuyPrice || 0));
    const currPrice = Math.max(0, Number(data.currentPrice || 0));

    const investedAmount =
      data.investedAmount !== undefined && data.investedAmount > 0
        ? Number(data.investedAmount)
        : Math.round(qty * avgBuy * 100) / 100;

    const currentValue =
      data.currentValue !== undefined && data.currentValue > 0
        ? Number(data.currentValue)
        : Math.round(qty * currPrice * 100) / 100;

    const unrealizedProfitLoss = Math.round((currentValue - investedAmount) * 100) / 100;
    const unrealizedProfitLossPercentage =
      investedAmount > 0 ? Math.round((unrealizedProfitLoss / investedAmount) * 10000) / 100 : 0;

    const now = new Date().toISOString();
    const assetType = data.assetType || (data.type as any) || 'STOCK';
    const broker = data.broker || (data.platform as any) || 'Groww';

    const holding: InvestmentHolding = {
      ...data,
      id: generateId('inv'),
      name: data.name.trim(),
      displayName: data.displayName || data.name.trim(),
      assetType,
      type: (data.type || assetType.toLowerCase()) as any,
      broker,
      platform: (data.platform || broker) as any,
      quantity: qty,
      unitsHeld: qty,
      unit: data.unit || (assetType.toString().toUpperCase() === 'GOLD' ? 'GRAM' : 'UNIT'),
      averageBuyPrice: avgBuy,
      investedAmount,
      currentPrice: currPrice,
      currentValue,
      unrealizedProfitLoss,
      unrealizedProfitLossPercentage,
      priceSource: data.priceSource || 'MANUAL',
      priceUpdatedAt: data.priceUpdatedAt || now,
      includeInNetWorth: data.includeInNetWorth !== false,
      status: data.status || 'active',
      createdAt: now,
      updatedAt: now,
      lastUpdated: now,
    };

    await db.investmentHoldings.add(holding);
    await this.logAuditEvent('ACCOUNT_CREATED', 'investment', holding.id, holding.name, {
      assetType: holding.assetType,
      broker: holding.broker,
      currentValue: holding.currentValue,
      investedAmount: holding.investedAmount,
    });

    return holding;
  }

  async createInvestment(
    data: Omit<InvestmentHolding, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'>
  ): Promise<InvestmentHolding> {
    return await this.createInvestmentHolding(data);
  }

  async updateInvestmentHolding(
    id: string,
    updates: Partial<InvestmentHolding>
  ): Promise<InvestmentHolding> {
    assertVaultWritable('investment update');
    const existing = await db.investmentHoldings.get(id);
    if (!existing) throw new Error(`Investment with ID ${id} not found`);

    const now = new Date().toISOString();
    const qty = updates.quantity !== undefined
      ? Math.max(0, Number(updates.quantity))
      : updates.unitsHeld !== undefined
      ? Math.max(0, Number(updates.unitsHeld))
      : Number(existing.quantity !== undefined ? existing.quantity : existing.unitsHeld || 0);

    const avgBuy = updates.averageBuyPrice !== undefined
      ? Math.max(0, Number(updates.averageBuyPrice))
      : Number(existing.averageBuyPrice || 0);

    const currPrice = updates.currentPrice !== undefined
      ? Math.max(0, Number(updates.currentPrice))
      : Number(existing.currentPrice || 0);

    const investedAmount = updates.investedAmount !== undefined
      ? Number(updates.investedAmount)
      : Math.round(qty * avgBuy * 100) / 100;

    const currentValue = updates.currentValue !== undefined
      ? Number(updates.currentValue)
      : Math.round(qty * currPrice * 100) / 100;

    const unrealizedProfitLoss = Math.round((currentValue - investedAmount) * 100) / 100;
    const unrealizedProfitLossPercentage =
      investedAmount > 0 ? Math.round((unrealizedProfitLoss / investedAmount) * 10000) / 100 : 0;

    const updated: InvestmentHolding = {
      ...existing,
      ...updates,
      quantity: qty,
      unitsHeld: qty,
      averageBuyPrice: avgBuy,
      currentPrice: currPrice,
      investedAmount,
      currentValue,
      unrealizedProfitLoss,
      unrealizedProfitLossPercentage,
      updatedAt: now,
      lastUpdated: now,
    };

    if (updates.currentPrice !== undefined && updates.currentPrice !== existing.currentPrice) {
      updated.previousPrice = existing.currentPrice;
      updated.previousValue = existing.currentValue;
      updated.priceUpdatedAt = now;
    }

    if (currentValue !== existing.currentValue) {
      await this.recordBalanceChange('investment', id, existing.name, existing.currentValue, currentValue);
    }

    await db.investmentHoldings.put(updated);
    await this.logAuditEvent('ACCOUNT_UPDATED', 'investment', id, updated.name, updates);
    return updated;
  }

  async updateInvestment(id: string, updates: Partial<InvestmentHolding>): Promise<InvestmentHolding> {
    return await this.updateInvestmentHolding(id, updates);
  }

  async updateInvestmentPrice(
    id: string,
    newPrice: number,
    priceSource?: 'MARKET' | 'MANUAL' | 'UNKNOWN' | 'AMFI' | 'NSE' | 'BSE' | string,
    metadata?: {
      priceUpdatedAt?: string;
      priceAsOfDate?: string;
      priceFetchedAt?: string;
      priceStatus?: InvestmentPriceStatus;
      dayChange?: number;
      dayChangePercentage?: number;
      priceFailureReason?: string;
      priceProvider?: string;
      priceFreshness?: string;
      quoteClassification?: string;
      priceTradingDate?: string;
      previousClose?: number;
      providerSymbol?: string;
      exchange?: string;
      manualPriceLocked?: boolean;
      restoreAutoPrice?: boolean;
    }
  ): Promise<InvestmentHolding> {
    const existing = await db.investmentHoldings.get(id);
    if (!existing) throw new Error(`Investment holding with ID ${id} not found`);

    const validPrice = Math.max(0, Number(newPrice || 0));
    const qty = Number(existing.quantity !== undefined ? existing.quantity : existing.unitsHeld || 0);
    const newCurrentValue = calculateInvestmentValue(qty, validPrice);
    const investedAmount =
      existing.investedAmount !== undefined && Number(existing.investedAmount) > 0
        ? Number(existing.investedAmount)
        : calculateInvestedAmount(qty, Number(existing.averageBuyPrice || 0));
    const pnl = calculateInvestmentProfitLoss(investedAmount, newCurrentValue);
    const pnlPct = calculateInvestmentReturnPercentage(investedAmount, newCurrentValue);
    const now = new Date().toISOString();

    const nextSource = ((priceSource as string) || 'MANUAL').toUpperCase();
    const prevSource = (existing.priceSource || 'MANUAL').toString().toUpperCase();
    const isPrevAuto =
      prevSource === 'NSE' || prevSource === 'BSE' || prevSource === 'AMFI' || prevSource === 'MARKET';
    const isNextAuto =
      nextSource === 'NSE' || nextSource === 'BSE' || nextSource === 'AMFI' || nextSource === 'MARKET';

    // Preserve last automated quote when the user switches to a manual override
    const preservedAuto =
      !isNextAuto && isPrevAuto && Number(existing.currentPrice || 0) > 0
        ? {
            lastAutoPrice: existing.currentPrice,
            lastAutoPriceAt: existing.priceUpdatedAt || existing.updatedAt,
            lastAutoSource: existing.priceSource,
            lastAutoAsOfDate: existing.priceTradingDate || existing.priceAsOfDate,
          }
        : isNextAuto
        ? {
            lastAutoPrice: validPrice,
            lastAutoPriceAt: metadata?.priceUpdatedAt || now,
            lastAutoSource: nextSource as any,
            lastAutoAsOfDate: metadata?.priceTradingDate || metadata?.priceAsOfDate || now,
          }
        : {
            lastAutoPrice: existing.lastAutoPrice,
            lastAutoPriceAt: existing.lastAutoPriceAt,
            lastAutoSource: existing.lastAutoSource,
            lastAutoAsOfDate: existing.lastAutoAsOfDate,
          };

    const updated: InvestmentHolding = {
      ...existing,
      ...preservedAuto,
      previousPrice: existing.currentPrice,
      previousValue: existing.currentValue,
      previousClose: metadata?.previousClose !== undefined ? metadata.previousClose : existing.previousClose,
      currentPrice: validPrice,
      currentValue: newCurrentValue,
      unrealizedProfitLoss: pnl,
      unrealizedProfitLossPercentage: pnlPct,
      priceSource: nextSource as any,
      priceProvider: metadata?.priceProvider ?? (isNextAuto ? existing.priceProvider : 'Manual Entry'),
      priceFreshness: metadata?.priceFreshness ?? (isNextAuto ? existing.priceFreshness : 'MANUAL'),
      quoteClassification:
        metadata?.quoteClassification ?? (isNextAuto ? existing.quoteClassification : 'Manual Valuation'),
      priceTradingDate: metadata?.priceTradingDate ?? (isNextAuto ? existing.priceTradingDate : undefined),
      providerSymbol: metadata?.providerSymbol ?? existing.providerSymbol,
      exchange: metadata?.exchange ?? existing.exchange,
      priceUpdatedAt: metadata?.priceUpdatedAt || now,
      priceAsOfDate: metadata?.priceAsOfDate ?? (isNextAuto ? existing.priceAsOfDate : now),
      priceFetchedAt: metadata?.priceFetchedAt || now,
      priceStatus: metadata?.priceStatus || (isNextAuto ? 'updated' : 'manual'),
      manualPriceLocked:
        metadata?.restoreAutoPrice
          ? false
          : metadata?.manualPriceLocked !== undefined
          ? metadata.manualPriceLocked
          : existing.manualPriceLocked,
      dayChange: metadata?.dayChange !== undefined ? metadata.dayChange : existing.dayChange,
      dayChangePercentage: metadata?.dayChangePercentage !== undefined ? metadata.dayChangePercentage : existing.dayChangePercentage,
      priceFailureReason: metadata?.priceFailureReason || undefined,
      updatedAt: now,
      lastUpdated: now,
    };

    if (newCurrentValue !== existing.currentValue) {
      await this.recordBalanceChange('investment', id, existing.name, existing.currentValue, newCurrentValue, `Price updated to ₹${validPrice}`);
    }

    await db.investmentHoldings.put(updated);
    await this.logAuditEvent('ACCOUNT_UPDATED', 'investment', id, updated.name, {
      previousPrice: existing.currentPrice,
      newPrice: validPrice,
      previousValue: existing.currentValue,
      newValue: newCurrentValue,
      priceSource: updated.priceSource,
      priceAsOfDate: updated.priceAsOfDate,
      manualPriceLocked: updated.manualPriceLocked,
    });

    return updated;
  }

  async archiveInvestmentHolding(id: string): Promise<void> {
    const existing = await db.investmentHoldings.get(id);
    if (!existing) return;
    const now = new Date().toISOString();
    await db.investmentHoldings.update(id, { status: 'archived', archivedAt: now, updatedAt: now });
    await this.logAuditEvent('ACCOUNT_ARCHIVED', 'investment', id, existing.name);
  }

  async archiveInvestment(id: string): Promise<void> {
    await this.archiveInvestmentHolding(id);
  }

  async restoreInvestmentHolding(id: string): Promise<void> {
    const existing = await db.investmentHoldings.get(id);
    if (!existing) return;
    const now = new Date().toISOString();
    await db.investmentHoldings.update(id, { status: 'active', archivedAt: undefined, updatedAt: now });
    await this.logAuditEvent('ACCOUNT_RESTORED', 'investment', id, existing.name);
  }

  async restoreInvestment(id: string): Promise<void> {
    await this.restoreInvestmentHolding(id);
  }

  async deleteInvestmentHolding(id: string): Promise<void> {
    const existing = await db.investmentHoldings.get(id);
    await db.investmentHoldings.delete(id);
    if (existing) {
      await this.logAuditEvent('HOLDING_DELETED', 'investment', id, existing.name);
    }
  }

  async deleteInvestment(id: string): Promise<void> {
    await this.deleteInvestmentHolding(id);
  }

  async findBankAccount(bankAccountId?: string, bankUsed?: string): Promise<BankAccount | undefined> {
    if (bankAccountId) {
      const bank = await db.bankAccounts.get(bankAccountId);
      if (bank) return bank;
    }
    if (bankUsed) {
      const allBanks = await db.bankAccounts.toArray();
      const cleanUsed = bankUsed.toLowerCase().trim();
      const found = allBanks.find((b) => {
        const dName = (b.displayName || b.name || '').toLowerCase();
        const iName = (b.institutionName || b.bankName || '').toLowerCase();
        return (
          dName === cleanUsed ||
          iName === cleanUsed ||
          cleanUsed.includes(dName) ||
          cleanUsed.includes(iName) ||
          dName.includes(cleanUsed) ||
          iName.includes(cleanUsed)
        );
      });
      if (found) return found;
    }
    return undefined;
  }

  async deleteIPOApplication(id: string): Promise<void> {
    const existing = await db.ipoApplications.get(id);
    if (!existing) return;
    const now = new Date().toISOString();

    const status = (existing.ipoStatus || 'applied').toLowerCase();
    const wasBlocked = (status === 'applied' || status === 'blocked') && Number(existing.blockedAmount || 0) > 0;
    if (wasBlocked) {
      const bank = await this.findBankAccount(existing.bankAccountId, existing.bankUsed);
      if (bank) {
        const releaseAmt = Number(existing.blockedAmount || 0);
        const prevBal = Number(bank.balance || 0);
        const newBal = Math.round((prevBal + releaseAmt) * 100) / 100;
        await db.bankAccounts.update(bank.id, {
          balance: newBal,
          updatedAt: now,
        });
        await this.recordBalanceChange(
          'bank',
          bank.id,
          bank.displayName || bank.name,
          prevBal,
          newBal,
          `IPO ASBA Released on Deletion: ${existing.companyName || existing.name}`
        );
      }
    }

    await db.ipoApplications.delete(id);
    await this.logAuditEvent('IPO_DELETED', 'ipo', id, existing.companyName);
  }

  // ==================== IPO APPLICATIONS (Step 7A) ====================

  async getAllIPOApplications(): Promise<IPOApplication[]> {
    return await db.ipoApplications.toArray();
  }

  async getIPOApplications(filter?: { status?: string; ipoStatus?: string }): Promise<IPOApplication[]> {
    let list = await db.ipoApplications.toArray();
    if (filter?.status) {
      list = list.filter((i) => (i.status || 'active').toLowerCase() === filter.status!.toLowerCase());
    }
    if (filter?.ipoStatus) {
      list = list.filter((i) => (i.ipoStatus || '').toLowerCase() === filter.ipoStatus!.toLowerCase());
    }
    return list;
  }

  async getIPOApplication(id: string): Promise<IPOApplication | undefined> {
    return await db.ipoApplications.get(id);
  }

  async createIPOApplication(data: Omit<IPOApplication, 'id' | 'createdAt' | 'updatedAt'>): Promise<IPOApplication> {
    const now = new Date().toISOString();
    const lots = Math.max(1, Number(data.lotsApplied || 1));
    const sharesPerLot = Math.max(1, Number(data.sharesPerLot || 1));
    const bidPrice = Math.max(0, Number(data.bidPrice || 0));
    const computedBlocked = Math.round(lots * sharesPerLot * bidPrice * 100) / 100;
    const blockedAmount = data.blockedAmount !== undefined ? data.blockedAmount : computedBlocked;
    const ipoStatus = data.ipoStatus || 'applied';

    const bank = await this.findBankAccount(data.bankAccountId, data.bankUsed);

    // If applied/blocked: Reduce AVAILABLE balance of selected bank account by blocked amount
    if (bank && (ipoStatus === 'applied' || ipoStatus === 'blocked') && blockedAmount > 0) {
      const prevBal = Number(bank.balance || 0);
      const newBal = Math.round((prevBal - blockedAmount) * 100) / 100;
      await db.bankAccounts.update(bank.id, {
        balance: newBal,
        updatedAt: now,
      });
      await this.recordBalanceChange(
        'bank',
        bank.id,
        bank.displayName || bank.name,
        prevBal,
        newBal,
        `IPO ASBA Blocked: ${data.companyName || data.name}`
      );
    }

    const ipo: IPOApplication = {
      ...data,
      id: generateId('ipo'),
      name: data.name || data.companyName || 'IPO Application',
      companyName: data.companyName || data.name || 'IPO Application',
      lotsApplied: lots,
      sharesPerLot,
      bidPrice,
      blockedAmount,
      applicationAmount: data.applicationAmount || blockedAmount,
      bankAccountId: bank ? bank.id : data.bankAccountId,
      bankUsed: bank ? (bank.displayName || bank.name || bank.bankName || data.bankUsed) : data.bankUsed,
      isDeductedFromBank: Boolean(bank && (ipoStatus === 'applied' || ipoStatus === 'blocked') && blockedAmount > 0),
      ipoStatus,
      status: data.status || 'active',
      includeInNetWorth: false, // Default false to avoid double counting bank balances
      createdAt: now,
      updatedAt: now,
    };
    await db.ipoApplications.add(ipo);
    await this.logAuditEvent('ACCOUNT_CREATED', 'ipo', ipo.id, ipo.companyName, {
      blockedAmount: ipo.blockedAmount,
      status: ipo.ipoStatus,
    });
    return ipo;
  }

  async updateIPOApplication(id: string, updates: Partial<IPOApplication>): Promise<IPOApplication> {
    const existing = await db.ipoApplications.get(id);
    if (!existing) throw new Error(`IPO application with ID ${id} not found`);
    const now = new Date().toISOString();

    const oldStatus = (existing.ipoStatus || 'applied').toLowerCase();
    const newStatus = (updates.ipoStatus || existing.ipoStatus || 'applied').toLowerCase();
    const wasBlocked = oldStatus === 'applied' || oldStatus === 'blocked';
    const isNowRefunded = newStatus === 'refunded' || newStatus === 'not_allotted' || newStatus === 'cancelled';
    const isNowAllotted = newStatus === 'allotted' || newStatus === 'listed';

    const previousBlocked = Number(
      existing.blockedAmount !== undefined && existing.blockedAmount > 0
        ? existing.blockedAmount
        : existing.applicationAmount !== undefined && existing.applicationAmount > 0
        ? existing.applicationAmount
        : (existing.lotsApplied || 1) * (existing.sharesPerLot || 1) * (existing.bidPrice || 0)
    );

    const bank = await this.findBankAccount(
      updates.bankAccountId || existing.bankAccountId,
      updates.bankUsed || existing.bankUsed
    );

    // 1. REFUND / NOT ALLOTTED / CANCELLED: Release blocked amount back to SAME bank account
    if (wasBlocked && isNowRefunded) {
      const releaseAmt = previousBlocked;
      if (bank && releaseAmt > 0) {
        const prevBal = Number(bank.balance || 0);
        const newBal = Math.round((prevBal + releaseAmt) * 100) / 100;
        await db.bankAccounts.update(bank.id, {
          balance: newBal,
          updatedAt: now,
        });
        await this.recordBalanceChange(
          'bank',
          bank.id,
          bank.displayName || bank.name,
          prevBal,
          newBal,
          `IPO ASBA Released/Refunded: ${existing.companyName || existing.name}`
        );
      }
      updates.blockedAmount = 0;
      updates.refundAmount = releaseAmt;
      updates.isDeductedFromBank = false;
    }

    // 2. ALLOTTED / LISTED:
    // Deduct final allotted amount from blocked amount.
    // Release any remaining blocked amount back to the SAME bank account.
    // Create/convert the allotted holding into the existing Stocks/Portfolio system.
    if (wasBlocked && isNowAllotted) {
      const lotsApplied = Math.max(1, Number(updates.lotsApplied || existing.lotsApplied || 1));
      const sharesPerLot = Math.max(1, Number(updates.sharesPerLot || existing.sharesPerLot || 1));
      const totalAppliedShares = lotsApplied * sharesPerLot;

      const allottedQty = updates.allottedQuantity !== undefined 
        ? Math.max(0, Number(updates.allottedQuantity))
        : updates.allottedLots !== undefined
        ? Math.max(0, Number(updates.allottedLots)) * sharesPerLot
        : totalAppliedShares;

      const allotPrice = updates.allottedPrice !== undefined
        ? Number(updates.allottedPrice)
        : Number(updates.bidPrice || existing.bidPrice || 0);

      const allotAmt = updates.allottedAmount !== undefined
        ? Number(updates.allottedAmount)
        : Math.round(allottedQty * allotPrice * 100) / 100;

      const remainingRefund = Math.max(0, Math.round((previousBlocked - allotAmt) * 100) / 100);

      // Release remaining blocked funds back to SAME bank
      if (bank && remainingRefund > 0) {
        const prevBal = Number(bank.balance || 0);
        const newBal = Math.round((prevBal + remainingRefund) * 100) / 100;
        await db.bankAccounts.update(bank.id, {
          balance: newBal,
          updatedAt: now,
        });
        await this.recordBalanceChange(
          'bank',
          bank.id,
          bank.displayName || bank.name,
          prevBal,
          newBal,
          `IPO ASBA Unallotted Refund: ${existing.companyName || existing.name}`
        );
      }

      // Convert/create allotted holding into existing Stocks/Portfolio system if not already converted
      if (!existing.convertedHoldingId && !updates.convertedHoldingId && allottedQty > 0) {
        const holdingId = generateId('inv');
        const companyName = updates.companyName || existing.companyName || existing.name;
        const sym = (updates.symbol || existing.symbol || '').toUpperCase().trim();

        const holding: InvestmentHolding = {
          id: holdingId,
          name: companyName,
          displayName: companyName,
          symbol: sym || undefined,
          assetType: 'STOCK',
          type: 'stock',
          broker: 'Groww',
          platform: 'Groww',
          quantity: allottedQty,
          unitsHeld: allottedQty,
          unit: 'SHARES',
          averageBuyPrice: allotPrice,
          currentPrice: allotPrice,
          investedAmount: allotAmt,
          currentValue: allotAmt,
          unrealizedProfitLoss: 0,
          unrealizedProfitLossPercentage: 0,
          priceSource: 'MANUAL',
          includeInNetWorth: true,
          status: 'active',
          notes: `Allotted from IPO: ${companyName}`,
          createdAt: now,
          updatedAt: now,
        };

        await db.investmentHoldings.add(holding);
        await this.logAuditEvent('ACCOUNT_CREATED', 'investment', holdingId, companyName, {
          assetType: 'STOCK',
          quantity: allottedQty,
          averageBuyPrice: allotPrice,
          investedAmount: allotAmt,
        });
        updates.convertedHoldingId = holdingId;
      }

      updates.blockedAmount = 0;
      updates.refundAmount = remainingRefund;
      updates.allottedQuantity = allottedQty;
      updates.allottedPrice = allotPrice;
      updates.allottedAmount = allotAmt;
      updates.includeInNetWorth = false;
      updates.isDeductedFromBank = false;
    }

    // 3. Status remains 'applied' or 'blocked', but blocked amount changed
    if (wasBlocked && (newStatus === 'applied' || newStatus === 'blocked')) {
      const newLots = Math.max(1, Number(updates.lotsApplied !== undefined ? updates.lotsApplied : existing.lotsApplied || 1));
      const newSharesPerLot = Math.max(1, Number(updates.sharesPerLot !== undefined ? updates.sharesPerLot : existing.sharesPerLot || 1));
      const newBidPrice = Math.max(0, Number(updates.bidPrice !== undefined ? updates.bidPrice : existing.bidPrice || 0));
      const newBlocked = updates.blockedAmount !== undefined 
        ? Number(updates.blockedAmount)
        : Math.round(newLots * newSharesPerLot * newBidPrice * 100) / 100;

      const diff = newBlocked - previousBlocked;
      if (diff !== 0 && bank) {
        const prevBal = Number(bank.balance || 0);
        const newBal = Math.round((prevBal - diff) * 100) / 100;
        await db.bankAccounts.update(bank.id, {
          balance: newBal,
          updatedAt: now,
        });
        await this.recordBalanceChange(
          'bank',
          bank.id,
          bank.displayName || bank.name,
          prevBal,
          newBal,
          `IPO ASBA Adjustment: ${existing.companyName || existing.name}`
        );
      }
      updates.blockedAmount = newBlocked;
    }

    const updated: IPOApplication = {
      ...existing,
      ...updates,
      updatedAt: now,
    };
    await db.ipoApplications.put(updated);
    await this.logAuditEvent('ACCOUNT_UPDATED', 'ipo', id, updated.companyName, updates);
    return updated;
  }

  async archiveIPOApplication(id: string): Promise<void> {
    const existing = await db.ipoApplications.get(id);
    if (!existing) return;
    const now = new Date().toISOString();
    await db.ipoApplications.update(id, { status: 'archived', archivedAt: now, updatedAt: now });
    await this.logAuditEvent('ACCOUNT_ARCHIVED', 'ipo', id, existing.companyName);
  }

  async restoreIPOApplication(id: string): Promise<void> {
    const existing = await db.ipoApplications.get(id);
    if (!existing) return;
    const now = new Date().toISOString();
    await db.ipoApplications.update(id, { status: 'active', archivedAt: undefined, updatedAt: now });
    await this.logAuditEvent('ACCOUNT_RESTORED', 'ipo', id, existing.companyName);
  }

  // ==================== KHATABOOK (RECEIVABLES / PAYABLES) ====================

  async getAllKhatabookEntries(): Promise<KhatabookEntry[]> {
    return await db.khatabookEntries.toArray();
  }

  async getKhatabookEntries(filter?: { status?: string; type?: string; personName?: string }): Promise<KhatabookEntry[]> {
    let list = await db.khatabookEntries.toArray();
    if (filter?.status) {
      const fStatus = filter.status.toUpperCase();
      list = list.filter((e) => (e.status || '').toString().toUpperCase() === fStatus);
    }
    if (filter?.type) {
      const fType = normalizeKhatabookType(filter.type);
      list = list.filter((e) => normalizeKhatabookType(e.entryType || e.type) === fType);
    }
    if (filter?.personName) {
      const target = filter.personName.trim().toLowerCase();
      list = list.filter((e) => (e.personName || '').trim().toLowerCase() === target);
    }
    return list;
  }

  async getKhatabookEntry(id: string): Promise<KhatabookEntry | undefined> {
    return await db.khatabookEntries.get(id);
  }

  async createKhatabookEntry(
    data: Omit<KhatabookEntry, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'> & {
      id?: string;
      createdAt?: string;
      updatedAt?: string;
    }
  ): Promise<KhatabookEntry> {
    assertVaultWritable('Khatabook entry creation');
    const personName = (data.personName || data.name || '').trim();
    if (!personName) {
      throw new Error('Person name is required for Khatabook entry');
    }

    const rawOrig = data.originalAmount !== undefined ? Number(data.originalAmount) : Number(data.amount || 0);
    const origAmount = Math.max(0, Math.round(rawOrig * 100) / 100);
    if (origAmount <= 0) {
      throw new Error('Transaction amount must be greater than zero');
    }

    const paidAmount = Math.max(0, Math.round(Number(data.paidAmount || (data.isSettled ? origAmount : 0)) * 100) / 100);
    if (paidAmount > origAmount) {
      throw new Error('Paid amount cannot exceed original amount');
    }

    const remainingAmount = Math.max(0, Math.round((origAmount - paidAmount) * 100) / 100);
    const entryType = normalizeKhatabookType(data.entryType || data.type);
    const isSettled = data.isSettled === true || remainingAmount === 0;
    const now = new Date().toISOString();

    const entry: KhatabookEntry = {
      ...data,
      id: data.id || generateId('khata'),
      name: data.name || personName,
      personName,
      phone: data.phone || data.contactNumber,
      contactNumber: data.contactNumber || data.phone,
      entryType,
      type: entryType.toLowerCase() as any,
      originalAmount: origAmount,
      paidAmount,
      remainingAmount,
      amount: remainingAmount,
      date: data.date || now.split('T')[0],
      dueDate: data.dueDate,
      status: data.status && data.status.toString().toUpperCase() !== 'ACTIVE'
        ? (data.status as KhatabookStatus)
        : isSettled
        ? 'PAID'
        : paidAmount > 0
        ? 'PARTIALLY_PAID'
        : 'OPEN',
      notes: data.notes || data.reason,
      reason: data.reason || data.notes,
      includeInNetWorth: data.includeInNetWorth !== false,
      isSettled,
      settledDate: isSettled ? data.settledDate || now : undefined,
      createdAt: data.createdAt || now,
      updatedAt: data.updatedAt || now,
      lastUpdated: now,
    };

    await db.khatabookEntries.add(entry);
    await this.logAuditEvent('KHATABOOK_ENTRY_CREATED', 'khatabook', entry.id, entry.personName, {
      entryType: entry.entryType,
      originalAmount: entry.originalAmount,
      status: entry.status,
    });

    return entry;
  }

  async updateKhatabookEntry(id: string, updates: Partial<KhatabookEntry>): Promise<KhatabookEntry> {
    const existing = await db.khatabookEntries.get(id);
    if (!existing) throw new Error(`Khatabook entry with ID ${id} not found`);

    const personName = updates.personName !== undefined ? updates.personName.trim() : existing.personName;
    if (updates.personName !== undefined && !personName) {
      throw new Error('Person name cannot be empty');
    }

    const origAmount = updates.originalAmount !== undefined
      ? Math.max(0, Number(updates.originalAmount))
      : updates.amount !== undefined && updates.remainingAmount === undefined
      ? Math.max(0, Number(updates.amount))
      : getKhatabookOriginalAmount(existing);

    const paidAmount = updates.paidAmount !== undefined
      ? Math.max(0, Number(updates.paidAmount))
      : getKhatabookPaidAmount(existing);

    if (paidAmount > origAmount) {
      throw new Error('Paid amount cannot exceed original amount');
    }

    const remainingAmount = updates.remainingAmount !== undefined
      ? Math.max(0, Number(updates.remainingAmount))
      : Math.max(0, Math.round((origAmount - paidAmount) * 100) / 100);

    const entryType = normalizeKhatabookType(updates.entryType || updates.type || existing.entryType || existing.type);
    const isSettled = updates.isSettled !== undefined ? updates.isSettled : remainingAmount === 0;
    const prevRemaining = getKhatabookRemainingAmount(existing);
    const now = new Date().toISOString();

    const updated: KhatabookEntry = {
      ...existing,
      ...updates,
      personName,
      entryType,
      type: entryType.toLowerCase() as any,
      originalAmount: origAmount,
      paidAmount,
      remainingAmount,
      amount: remainingAmount,
      isSettled,
      status: updates.status || (isSettled ? 'PAID' : paidAmount > 0 ? 'PARTIALLY_PAID' : 'OPEN'),
      settledDate: isSettled ? updates.settledDate || existing.settledDate || now : undefined,
      updatedAt: now,
      lastUpdated: now,
    };

    if (remainingAmount !== prevRemaining) {
      await this.recordBalanceChange(
        'khatabook',
        id,
        updated.personName,
        prevRemaining,
        remainingAmount,
        updates.notes || `Balance updated: ₹${prevRemaining} -> ₹${remainingAmount}`
      );
    }

    await db.khatabookEntries.put(updated);
    await this.logAuditEvent('KHATABOOK_ENTRY_UPDATED', 'khatabook', id, updated.personName, updates);

    return updated;
  }

  async archiveKhatabookEntry(id: string): Promise<void> {
    const existing = await db.khatabookEntries.get(id);
    if (!existing) return;
    const now = new Date().toISOString();
    await db.khatabookEntries.update(id, { status: 'ARCHIVED', archivedAt: now, updatedAt: now, lastUpdated: now });
    await this.logAuditEvent('KHATABOOK_ENTRY_ARCHIVED', 'khatabook', id, existing.personName);
  }

  async deleteKhatabookEntry(id: string): Promise<void> {
    const existing = await db.khatabookEntries.get(id);
    if (!existing) return;
    await db.khatabookEntries.delete(id);
    await this.logAuditEvent('KHATABOOK_ENTRY_DELETED', 'khatabook', id, existing.personName);
  }

  async restoreKhatabookEntry(id: string): Promise<void> {
    const existing = await db.khatabookEntries.get(id);
    if (!existing) return;
    const now = new Date().toISOString();
    const remaining = getKhatabookRemainingAmount(existing);
    const paid = getKhatabookPaidAmount(existing);
    const restoredStatus: KhatabookStatus = remaining === 0 ? 'PAID' : paid > 0 ? 'PARTIALLY_PAID' : 'OPEN';
    await db.khatabookEntries.update(id, { status: restoredStatus, archivedAt: undefined, updatedAt: now, lastUpdated: now });
    await this.logAuditEvent('KHATABOOK_ENTRY_RESTORED', 'khatabook', id, existing.personName);
  }

  async settleKhatabookEntry(params: SettleKhatabookParams): Promise<KhatabookSettlementResult> {
    assertVaultWritable('Khatabook settlement');
    const {
      entryId,
      amount,
      settlementDate = new Date().toISOString(),
      sourceOrDestinationType = 'none',
      sourceOrDestinationAccountId,
      notes,
      referenceNumber,
    } = params;

    const validAmount = Math.round(Number(amount || 0) * 100) / 100;
    if (validAmount <= 0) {
      throw new Error('Settlement payment amount must be greater than zero');
    }

    const existing = await db.khatabookEntries.get(entryId);
    if (!existing) {
      throw new Error(`Khatabook entry with ID ${entryId} not found`);
    }

    const entryType = normalizeKhatabookType(existing.entryType || existing.type);
    const origAmount = getKhatabookOriginalAmount(existing);
    const currentPaid = getKhatabookPaidAmount(existing);
    const currentRemaining = getKhatabookRemainingAmount(existing);

    if (currentRemaining <= 0) {
      throw new Error(`Khatabook entry for ${existing.personName} is already fully settled`);
    }

    if (validAmount > currentRemaining) {
      throw new Error(
        `Settlement amount (₹${validAmount.toLocaleString('en-IN')}) cannot exceed remaining balance (₹${currentRemaining.toLocaleString('en-IN')})`
      );
    }

    const newPaidAmount = Math.round((currentPaid + validAmount) * 100) / 100;
    const newRemainingAmount = Math.max(0, Math.round((origAmount - newPaidAmount) * 100) / 100);
    const isFullySettled = newRemainingAmount === 0;
    const newStatus: KhatabookStatus = isFullySettled ? 'PAID' : 'PARTIALLY_PAID';
    const now = new Date().toISOString();

    let updatedBank: BankAccount | undefined;
    let updatedCash: CashHoldingAccount | undefined;
    let updatedWallet: DigitalWallet | undefined;
    let transferRecord: InternalTransferRecord | undefined;

    const updatedEntry: KhatabookEntry = {
      ...existing,
      entryType,
      type: entryType.toLowerCase() as any,
      originalAmount: origAmount,
      paidAmount: newPaidAmount,
      remainingAmount: newRemainingAmount,
      amount: newRemainingAmount,
      status: newStatus,
      isSettled: isFullySettled,
      settledDate: isFullySettled ? settlementDate : existing.settledDate,
      updatedAt: now,
      lastUpdated: now,
    };

    const cfTable = db.cashflowTransactions || db.table('cashflowTransactions');

    await db.transaction(
      'rw',
      [
        db.khatabookEntries,
        db.bankAccounts,
        db.cashHoldings,
        db.wallets,
        db.walletTransactions,
        db.transfers,
        db.balanceHistory,
        db.auditEvents,
        cfTable,
      ],
      async () => {
        // 1. Handle Account Impact if linked to an account
        if (sourceOrDestinationType === 'bank' && sourceOrDestinationAccountId) {
          const bank = await db.bankAccounts.get(sourceOrDestinationAccountId);
          if (!bank) throw new Error(`Bank account with ID ${sourceOrDestinationAccountId} not found`);
          const prevBal = Number(bank.balance || 0);
          // If RECEIVABLE (person pays user): Bank increases
          // If PAYABLE (user pays person): Bank decreases
          const nextBal =
            entryType === 'RECEIVABLE'
              ? Math.round((prevBal + validAmount) * 100) / 100
              : Math.round((prevBal - validAmount) * 100) / 100;

          updatedBank = {
            ...bank,
            balance: nextBal,
            lastUpdated: now,
            updatedAt: now,
          };
          await db.bankAccounts.put(updatedBank);
          await this.recordBalanceChange(
            'bank',
            bank.id,
            bank.name,
            prevBal,
            nextBal,
            entryType === 'RECEIVABLE'
              ? `Khatabook settlement received from ${existing.personName}: ₹${validAmount}`
              : `Khatabook settlement paid to ${existing.personName}: ₹${validAmount}`
          );

          transferRecord = {
            id: generateId('trf'),
            fromEntityType: entryType === 'RECEIVABLE' ? 'receivable' : 'bank',
            fromEntityId: entryType === 'RECEIVABLE' ? existing.id : bank.id,
            fromEntityName: entryType === 'RECEIVABLE' ? existing.personName : bank.name,
            toEntityType: entryType === 'RECEIVABLE' ? 'bank' : 'payable',
            toEntityId: entryType === 'RECEIVABLE' ? bank.id : existing.id,
            toEntityName: entryType === 'RECEIVABLE' ? bank.name : existing.personName,
            amount: validAmount,
            timestamp: settlementDate,
            transferType: (entryType === 'RECEIVABLE' ? 'khatabook_receipt' : 'khatabook_payment') as any,
            notes:
              notes ||
              (entryType === 'RECEIVABLE'
                ? existing.isSmartSplit
                  ? `Smart Split settlement from ${existing.personName}`
                  : `Settlement received from ${existing.personName}`
                : `Settlement paid to ${existing.personName}`),
            referenceNumber,
          };
          await db.transfers.add(transferRecord);
        } else if (sourceOrDestinationType === 'cash' && sourceOrDestinationAccountId) {
          const cash = await db.cashHoldings.get(sourceOrDestinationAccountId);
          if (!cash) throw new Error(`Cash holding with ID ${sourceOrDestinationAccountId} not found`);
          const prevBal = Number(cash.balance || 0);
          const nextBal =
            entryType === 'RECEIVABLE'
              ? Math.round((prevBal + validAmount) * 100) / 100
              : Math.max(0, Math.round((prevBal - validAmount) * 100) / 100);

          updatedCash = {
            ...cash,
            balance: nextBal,
            lastUpdated: now,
            updatedAt: now,
          };
          await db.cashHoldings.put(updatedCash);
          await this.recordBalanceChange(
            'cash',
            cash.id,
            cash.name,
            prevBal,
            nextBal,
            entryType === 'RECEIVABLE'
              ? `Khatabook cash received from ${existing.personName}: ₹${validAmount}`
              : `Khatabook cash paid to ${existing.personName}: ₹${validAmount}`
          );

          transferRecord = {
            id: generateId('trf'),
            fromEntityType: entryType === 'RECEIVABLE' ? 'receivable' : 'cash',
            fromEntityId: entryType === 'RECEIVABLE' ? existing.id : cash.id,
            fromEntityName: entryType === 'RECEIVABLE' ? existing.personName : cash.name,
            toEntityType: entryType === 'RECEIVABLE' ? 'cash' : 'payable',
            toEntityId: entryType === 'RECEIVABLE' ? cash.id : existing.id,
            toEntityName: entryType === 'RECEIVABLE' ? cash.name : existing.personName,
            amount: validAmount,
            timestamp: settlementDate,
            transferType: (entryType === 'RECEIVABLE' ? 'khatabook_receipt' : 'khatabook_payment') as any,
            notes:
              notes ||
              (entryType === 'RECEIVABLE'
                ? existing.isSmartSplit
                  ? `Smart Split cash settlement from ${existing.personName}`
                  : `Cash settlement from ${existing.personName}`
                : `Cash settlement to ${existing.personName}`),
            referenceNumber,
          };
          await db.transfers.add(transferRecord);
        } else if (sourceOrDestinationType === 'wallet' && sourceOrDestinationAccountId) {
          const wallet = await db.wallets.get(sourceOrDestinationAccountId);
          if (!wallet) throw new Error(`Digital wallet with ID ${sourceOrDestinationAccountId} not found`);
          const prevBal = Number(wallet.balance || 0);
          const nextBal =
            entryType === 'RECEIVABLE'
              ? Math.round((prevBal + validAmount) * 100) / 100
              : Math.round((prevBal - validAmount) * 100) / 100;

          updatedWallet = {
            ...wallet,
            balance: nextBal,
            lastUpdated: now,
            updatedAt: now,
          };
          await db.wallets.put(updatedWallet);
          await this.recordBalanceChange(
            'wallet',
            wallet.id,
            wallet.name,
            prevBal,
            nextBal,
            entryType === 'RECEIVABLE'
              ? `Khatabook settlement received into wallet from ${existing.personName}: ₹${validAmount}`
              : `Khatabook settlement paid from wallet to ${existing.personName}: ₹${validAmount}`
          );

          const wTx: WalletTransaction = {
            id: generateId('wtx'),
            walletId: wallet.id,
            type: entryType === 'RECEIVABLE' ? 'TRANSFER' : 'SPEND',
            direction: entryType === 'RECEIVABLE' ? 'in' : 'out',
            amount: validAmount,
            previousBalance: prevBal,
            newBalance: nextBal,
            date: settlementDate,
            reason:
              entryType === 'RECEIVABLE'
                ? existing.isSmartSplit
                  ? `Smart Split settlement from ${existing.personName}`
                  : `Khatabook settlement from ${existing.personName}`
                : `Khatabook payment to ${existing.personName}`,
            source: 'Other',
            createdAt: now,
          };
          await db.walletTransactions.add(wTx);

          transferRecord = {
            id: generateId('trf'),
            fromEntityType: entryType === 'RECEIVABLE' ? 'receivable' : 'wallet',
            fromEntityId: entryType === 'RECEIVABLE' ? existing.id : wallet.id,
            fromEntityName: entryType === 'RECEIVABLE' ? existing.personName : wallet.name,
            toEntityType: entryType === 'RECEIVABLE' ? 'wallet' : 'payable',
            toEntityId: entryType === 'RECEIVABLE' ? wallet.id : existing.id,
            toEntityName: entryType === 'RECEIVABLE' ? wallet.name : existing.personName,
            amount: validAmount,
            timestamp: settlementDate,
            transferType: (entryType === 'RECEIVABLE' ? 'khatabook_receipt' : 'khatabook_payment') as any,
            notes:
              notes ||
              (entryType === 'RECEIVABLE'
                ? existing.isSmartSplit
                  ? `Smart Split wallet settlement from ${existing.personName}`
                  : `Wallet settlement from ${existing.personName}`
                : `Wallet settlement to ${existing.personName}`),
            referenceNumber,
          };
          await db.transfers.add(transferRecord);
        }

        // 2. Update Khatabook Entry
        await db.khatabookEntries.put(updatedEntry);

        // 3. Record Balance History for Khatabook Entry
        await this.recordBalanceChange(
          'khatabook',
          existing.id,
          existing.personName,
          currentRemaining,
          newRemainingAmount,
          notes ||
            (entryType === 'RECEIVABLE'
              ? `Received payment of ₹${validAmount} from ${existing.personName} (Remaining: ₹${newRemainingAmount})`
              : `Paid ₹${validAmount} to ${existing.personName} (Remaining: ₹${newRemainingAmount})`)
        );

        // 4. Log Audit Event
        await this.logAuditEvent(
          entryType === 'RECEIVABLE' ? 'KHATABOOK_RECEIVABLE_SETTLED' : 'KHATABOOK_PAYABLE_SETTLED',
          'khatabook',
          existing.id,
          existing.personName,
          {
            previousRemaining: currentRemaining,
            paymentAmount: validAmount,
            newRemaining: newRemainingAmount,
            status: newStatus,
            settlementDate,
            accountType: sourceOrDestinationType,
            accountId: sourceOrDestinationAccountId,
            notes,
            isSmartSplit: Boolean(existing.isSmartSplit || existing.cashflowTransactionId),
            cashflowTransactionId: existing.cashflowTransactionId,
          }
        );

        // 5. Update linked Cashflow Smart Split transaction state if applicable
        if (existing.cashflowTransactionId) {
          const cfTx = await cfTable.get(existing.cashflowTransactionId);
          if (cfTx && cfTx.splitDetails) {
            let changed = false;
            if (cfTx.splitDetails.participants && Array.isArray(cfTx.splitDetails.participants)) {
              const updatedParts = cfTx.splitDetails.participants.map((p) => {
                if (
                  (p.khatabookEntryId && p.khatabookEntryId === existing.id) ||
                  p.personName.trim().toLowerCase() === existing.personName.trim().toLowerCase()
                ) {
                  changed = true;
                  return {
                    ...p,
                    settledAmount: newPaidAmount,
                    isSettled: isFullySettled,
                  };
                }
                return p;
              });
              if (changed) {
                cfTx.splitDetails.participants = updatedParts;
                cfTx.updatedAt = now;
                await cfTable.put(cfTx);
              }
            }
          }
        }
      }
    );

    return {
      entry: updatedEntry,
      bank: updatedBank,
      cash: updatedCash,
      wallet: updatedWallet,
      transfer: transferRecord,
    };
  }

  // ==================== SNAPSHOTS ====================

  async getAllSnapshots(): Promise<FinancialSnapshot[]> {
    const list = await db.snapshots.toArray();
    // Sort chronologically ascending
    return list.sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
  }

  async getSnapshotById(id: string): Promise<FinancialSnapshot | undefined> {
    return await db.snapshots.get(id);
  }

  async getSnapshotByDate(dateStr: string): Promise<FinancialSnapshot | undefined> {
    const all = await db.snapshots.toArray();
    return all.find((s) => s.date === dateStr || (s.timestamp && s.timestamp.slice(0, 10) === dateStr));
  }

  async createSnapshot(snapshot: Omit<FinancialSnapshot, 'id'>): Promise<FinancialSnapshot> {
    return await this.createFinancialSnapshot(snapshot);
  }

  async createFinancialSnapshot(snapshot: Omit<FinancialSnapshot, 'id'>): Promise<FinancialSnapshot> {
    const nowIso = snapshot.timestamp || new Date().toISOString();
    const date = snapshot.date || nowIso.slice(0, 10);
    const dateString =
      snapshot.dateString ||
      new Date(nowIso).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });

    const netWorth = snapshot.netWorth !== undefined ? snapshot.netWorth : Number(snapshot.totalNetWorth || 0);

    const snap: FinancialSnapshot = {
      ...snapshot,
      id: generateId('snap'),
      timestamp: nowIso,
      date,
      dateString,
      netWorth,
      totalNetWorth: netWorth,
      totalCash: snapshot.totalCash !== undefined ? snapshot.totalCash : Number(snapshot.cashTotal || 0),
      totalBankBalance: snapshot.totalBankBalance !== undefined ? snapshot.totalBankBalance : Number(snapshot.bankTotal || 0),
      totalFixedDeposits: snapshot.totalFixedDeposits !== undefined ? snapshot.totalFixedDeposits : 0,
      totalWalletBalance: snapshot.totalWalletBalance !== undefined ? snapshot.totalWalletBalance : 0,
      totalInvestments: snapshot.totalInvestments !== undefined ? snapshot.totalInvestments : Number(snapshot.investmentTotal || 0),
      totalReceivables: snapshot.totalReceivables !== undefined ? snapshot.totalReceivables : Number(snapshot.receivablesTotal || 0),
      totalCreditCardDue: snapshot.totalCreditCardDue !== undefined ? snapshot.totalCreditCardDue : Number(snapshot.creditCardTotal || 0),
      totalOverdraftLiabilities: snapshot.totalOverdraftLiabilities !== undefined ? snapshot.totalOverdraftLiabilities : 0,
      totalPayables: snapshot.totalPayables !== undefined ? snapshot.totalPayables : Number(snapshot.payablesTotal || 0),
      totalIPOBlocked: snapshot.totalIPOBlocked !== undefined ? snapshot.totalIPOBlocked : 0,
      label: snapshot.label || 'Daily',
      snapshotType: snapshot.snapshotType || 'daily',
      createdAt: snapshot.createdAt || nowIso,
    };

    await db.snapshots.add(snap);
    await this.logAuditEvent('SNAPSHOT_RECORDED', 'snapshot', snap.id, snap.dateString, {
      netWorth: snap.netWorth,
      label: snap.label,
      type: snap.snapshotType,
    });
    return snap;
  }

  async updateSnapshot(id: string, updates: Partial<FinancialSnapshot>): Promise<FinancialSnapshot> {
    const existing = await db.snapshots.get(id);
    if (!existing) throw new Error(`Snapshot with ID ${id} not found`);

    const updated: FinancialSnapshot = {
      ...existing,
      ...updates,
    };
    await db.snapshots.put(updated);
    return updated;
  }

  /**
   * Saves or updates the daily snapshot for the given date.
   * Prevents creating duplicate daily snapshots for the same day while keeping today's valuation current.
   */
  async saveOrUpdateDailySnapshot(
    snapshotData: Omit<FinancialSnapshot, 'id'>
  ): Promise<{ snapshot: FinancialSnapshot; isUpdated: boolean }> {
    const targetDate = snapshotData.date || (snapshotData.timestamp ? snapshotData.timestamp.slice(0, 10) : new Date().toISOString().slice(0, 10));
    
    // Look for existing daily snapshot for targetDate
    const existingList = await db.snapshots.toArray();
    const existingDaily = existingList.find(
      (s) => (s.date === targetDate || (s.timestamp && s.timestamp.slice(0, 10) === targetDate)) &&
             (s.snapshotType === 'daily' || s.label === 'Daily' || !s.snapshotType)
    );

    if (existingDaily) {
      // Update existing daily snapshot with latest figures
      const updated: FinancialSnapshot = {
        ...existingDaily,
        ...snapshotData,
        id: existingDaily.id, // Retain original ID
        date: targetDate,
        timestamp: snapshotData.timestamp || existingDaily.timestamp,
        netWorth: snapshotData.netWorth !== undefined ? snapshotData.netWorth : Number(snapshotData.totalNetWorth || 0),
        totalNetWorth: snapshotData.netWorth !== undefined ? snapshotData.netWorth : Number(snapshotData.totalNetWorth || 0),
      };
      await db.snapshots.put(updated);
      return { snapshot: updated, isUpdated: true };
    }

    // Create fresh daily snapshot
    const created = await this.createFinancialSnapshot({
      ...snapshotData,
      date: targetDate,
      label: snapshotData.label || 'Daily',
      snapshotType: 'daily',
    });
    return { snapshot: created, isUpdated: false };
  }

  /**
   * Ensures an end-of-month snapshot exists for previous months.
   */
  async ensureMonthlySnapshot(
    snapshotData: Omit<FinancialSnapshot, 'id'>,
    monthString: string // e.g. "2026-07"
  ): Promise<FinancialSnapshot | null> {
    const existingList = await db.snapshots.toArray();
    const existingMonthly = existingList.find(
      (s) => (s.date && s.date.startsWith(monthString)) || (s.timestamp && s.timestamp.startsWith(monthString))
    );

    if (existingMonthly) {
      return existingMonthly;
    }

    return await this.createFinancialSnapshot({
      ...snapshotData,
      label: 'Monthly',
      snapshotType: 'monthly',
    });
  }

  async deleteSnapshot(id: string): Promise<void> {
    const existing = await db.snapshots.get(id);
    if (!existing) return;
    await db.snapshots.delete(id);
    await this.logAuditEvent('SNAPSHOT_DELETED' as any, 'snapshot', id, existing.dateString);
  }

  // ==================== SYSTEMATIC INVESTMENT PLANS (SIPS) ====================

  async getAllSIPs(): Promise<SIPRecord[]> {
    return await db.sips.toArray();
  }

  async getActiveSIPs(): Promise<SIPRecord[]> {
    return await db.sips.filter((s) => s.sipStatus === 'active' && s.status !== 'archived').toArray();
  }

  async getSIP(id: string): Promise<SIPRecord | undefined> {
    return await db.sips.get(id);
  }

  async createSIP(input: AddSIPInput): Promise<SIPRecord> {
    const now = new Date().toISOString();
    const fundName = (input.fundName || '').trim();
    if (!fundName) {
      throw new Error('Fund name is required for SIP');
    }

    const amount = Math.max(100, Math.round(Number(input.amount || 0)));
    const deductionDay = Math.max(1, Math.min(31, Math.round(Number(input.deductionDay || 1))));

    // Fetch linked bank account for metadata
    let bankName = '';
    let accountName = '';
    let accountNumberMasked = '';
    if (input.bankAccountId) {
      const bank = await db.bankAccounts.get(input.bankAccountId);
      if (bank) {
        bankName = bank.displayName || bank.bankName || bank.name;
        accountName = bank.name || bank.displayName;
        accountNumberMasked = bank.accountNumberMasked || (bank.last4 ? `•••• ${bank.last4}` : '');
      }
    }

    const sip: SIPRecord = {
      id: generateId('sip'),
      name: fundName,
      fundName,
      schemeCode: input.schemeCode,
      symbol: input.symbol,
      holdingId: input.holdingId,
      amount,
      deductionDay,
      frequency: input.frequency || 'monthly',
      bankAccountId: input.bankAccountId,
      bankName,
      accountName,
      accountNumberMasked,
      sipStatus: input.sipStatus || 'active',
      status: 'active',
      startDate: input.startDate || now.split('T')[0],
      endDate: input.endDate,
      folioNumber: input.folioNumber,
      platform: input.platform || 'Direct',
      category: input.category || 'Mutual Fund',
      notes: input.notes,
      createdAt: now,
      updatedAt: now,
    };

    await db.sips.add(sip);
    await this.logAuditEvent('SIP_CREATED' as any, 'sip', sip.id, sip.fundName, {
      amount: sip.amount,
      deductionDay: sip.deductionDay,
      bankAccountId: sip.bankAccountId,
      sipStatus: sip.sipStatus,
    });

    return sip;
  }

  async updateSIP(id: string, updates: UpdateSIPInput): Promise<SIPRecord> {
    const existing = await db.sips.get(id);
    if (!existing) {
      throw new Error(`SIP with ID ${id} not found`);
    }

    const now = new Date().toISOString();
    const fundName = updates.fundName !== undefined ? updates.fundName.trim() : existing.fundName;
    const amount = updates.amount !== undefined ? Math.max(100, Math.round(Number(updates.amount))) : existing.amount;
    const deductionDay = updates.deductionDay !== undefined ? Math.max(1, Math.min(31, Math.round(Number(updates.deductionDay)))) : existing.deductionDay;

    let bankName = existing.bankName;
    let accountName = existing.accountName;
    let accountNumberMasked = existing.accountNumberMasked;

    if (updates.bankAccountId && updates.bankAccountId !== existing.bankAccountId) {
      const bank = await db.bankAccounts.get(updates.bankAccountId);
      if (bank) {
        bankName = bank.displayName || bank.bankName || bank.name;
        accountName = bank.name || bank.displayName;
        accountNumberMasked = bank.accountNumberMasked || (bank.last4 ? `•••• ${bank.last4}` : '');
      }
    }

    const updated: SIPRecord = {
      ...existing,
      ...updates,
      id: existing.id, // Preserved ID
      name: fundName,
      fundName,
      amount,
      deductionDay,
      bankName,
      accountName,
      accountNumberMasked,
      updatedAt: now,
      createdAt: existing.createdAt, // Preserved
    };

    await db.sips.put(updated);
    await this.logAuditEvent('SIP_UPDATED' as any, 'sip', id, updated.fundName, updates as unknown as Record<string, unknown>);

    return updated;
  }

  async toggleSIPStatus(id: string, newStatus?: 'active' | 'stopped'): Promise<SIPRecord> {
    const existing = await db.sips.get(id);
    if (!existing) {
      throw new Error(`SIP with ID ${id} not found`);
    }

    const targetStatus = newStatus || (existing.sipStatus === 'active' ? 'stopped' : 'active');
    const now = new Date().toISOString();

    const updated: SIPRecord = {
      ...existing,
      sipStatus: targetStatus,
      updatedAt: now,
    };

    await db.sips.put(updated);
    await this.logAuditEvent(
      (targetStatus === 'active' ? 'SIP_RESUMED' : 'SIP_STOPPED') as any,
      'sip',
      id,
      existing.fundName,
      { previousStatus: existing.sipStatus, newStatus: targetStatus }
    );

    return updated;
  }

  async deleteSIP(id: string): Promise<void> {
    const existing = await db.sips.get(id);
    if (!existing) return;

    await db.sips.delete(id);
    await this.logAuditEvent('SIP_DELETED' as any, 'sip', id, existing.fundName, {
      amount: existing.amount,
      deductionDay: existing.deductionDay,
    });
  }

  async evaluateSIPPaymentSafety(): Promise<SIPSafetyReport> {
    const [sips, banks] = await Promise.all([
      db.sips.toArray(),
      db.bankAccounts.toArray(),
    ]);
    return sipSafetyService.evaluatePaymentSafety(sips, banks);
  }

  // ==================== MONEY MANAGER CATEGORIES ====================

  async getAllCategories(): Promise<TransactionCategory[]> {
    try {
      const table = db.transactionCategories || db.table('transactionCategories');
      if (!table) return [];
      const list = await table.toArray();
      return (list || []).sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    } catch (err) {
      console.warn('Notice loading categories from database:', err);
      return [];
    }
  }

  async getCategoriesByType(type: TransactionCategoryType, includeArchived = false): Promise<TransactionCategory[]> {
    try {
      const table = db.transactionCategories || db.table('transactionCategories');
      if (!table) return [];
      let list = await table.where('type').equals(type).toArray();
      if (!includeArchived) {
        list = list.filter((c) => c.status !== 'archived');
      }
      return (list || []).sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    } catch (err) {
      console.warn('Notice loading categories by type:', err);
      return [];
    }
  }

  async getCategory(id: string): Promise<TransactionCategory | undefined> {
    try {
      const table = db.transactionCategories || db.table('transactionCategories');
      if (!table) return undefined;
      return await table.get(id);
    } catch (err) {
      console.warn('Notice fetching category by id:', err);
      return undefined;
    }
  }

  async createCategory(input: CreateCategoryInput): Promise<TransactionCategory> {
    const name = input.name.trim().replace(/\s+/g, ' ');
    if (!name) {
      throw new Error('Category name cannot be empty');
    }
    if (name.length > 50) {
      throw new Error('Category name must be 50 characters or fewer');
    }
    const now = new Date().toISOString();
    const existing = await db.transactionCategories.where('type').equals(input.type).toArray();
    const dup = existing.find(
      (c) => c.name.trim().replace(/\s+/g, ' ').toLowerCase() === name.toLowerCase()
    );
    if (dup) {
      const isArchived = (dup.status || '').toString().toLowerCase() === 'archived';
      throw new Error(
        isArchived
          ? `An archived ${input.type === 'INCOME' ? 'income' : 'expense'} category named "${dup.name}" already exists. Restore it instead.`
          : `An active ${input.type === 'INCOME' ? 'income' : 'expense'} category named "${dup.name}" already exists.`
      );
    }
    const maxOrder = existing.reduce((max, c) => Math.max(max, c.order ?? 0), 0);

    const categoryId = `cat_${input.type.toLowerCase()}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const newCategory: TransactionCategory = {
      id: categoryId,
      name,
      displayName: name,
      type: input.type,
      icon: input.icon || (input.type === 'EXPENSE' ? 'Tag' : 'TrendingUp'),
      color: input.color || (input.type === 'EXPENSE' ? '#f97316' : '#10b981'),
      colorTheme: input.colorTheme,
      order: input.order ?? (maxOrder + 1),
      status: 'active',
      isSystemDefault: false,
      subcategories: [],
      createdAt: now,
      updatedAt: now,
    };

    await db.transactionCategories.add(newCategory);
    await this.logAuditEvent('ACCOUNT_CREATED', 'category' as any, categoryId, name, { type: input.type });
    return newCategory;
  }

  async updateCategory(id: string, updates: UpdateCategoryInput): Promise<TransactionCategory> {
    const existing = await db.transactionCategories.get(id);
    if (!existing) {
      throw new Error('Category not found');
    }
    const now = new Date().toISOString();
    const updated: TransactionCategory = {
      ...existing,
      ...(updates.name !== undefined ? { name: updates.name.trim(), displayName: updates.name.trim() } : {}),
      ...(updates.icon !== undefined ? { icon: updates.icon } : {}),
      ...(updates.color !== undefined ? { color: updates.color } : {}),
      ...(updates.colorTheme !== undefined ? { colorTheme: updates.colorTheme } : {}),
      ...(updates.order !== undefined ? { order: updates.order } : {}),
      ...(updates.status !== undefined
        ? {
            status: updates.status,
            ...(updates.status === 'archived' ? { archivedAt: now } : { archivedAt: undefined }),
          }
        : {}),
      updatedAt: now,
    };

    await db.transactionCategories.put(updated);
    await this.logAuditEvent('ACCOUNT_UPDATED', 'category' as any, id, updated.name, { ...updates });
    return updated;
  }

  async archiveCategory(id: string): Promise<void> {
    await this.updateCategory(id, { status: 'archived' });
  }

  async restoreCategory(id: string): Promise<void> {
    await this.updateCategory(id, { status: 'active' });
  }

  async reorderCategories(orderedIds: string[]): Promise<void> {
    const now = new Date().toISOString();
    await db.transaction('rw', db.transactionCategories, async () => {
      for (let i = 0; i < orderedIds.length; i++) {
        const id = orderedIds[i];
        await db.transactionCategories.update(id, { order: i + 1, updatedAt: now });
      }
    });
  }

  // --- Subcategory Operations ---
  async createSubcategory(categoryId: string, input: CreateSubcategoryInput): Promise<TransactionCategory> {
    const category = await db.transactionCategories.get(categoryId);
    if (!category) {
      throw new Error('Parent category not found');
    }
    const parentStatus = (category.status || '').toString().toLowerCase();
    if (parentStatus === 'archived' || parentStatus === 'closed') {
      throw new Error(`Cannot add a subcategory under archived category "${category.name}"`);
    }
    const name = input.name.trim().replace(/\s+/g, ' ');
    if (!name) {
      throw new Error('Subcategory name cannot be empty');
    }
    if (name.length > 50) {
      throw new Error('Subcategory name must be 50 characters or fewer');
    }
    const now = new Date().toISOString();
    const subs = category.subcategories || [];
    const dup = subs.find(
      (s) => s.name.trim().replace(/\s+/g, ' ').toLowerCase() === name.toLowerCase()
    );
    if (dup) {
      const isArchived = (dup.status || '').toString().toLowerCase() === 'archived';
      throw new Error(
        isArchived
          ? `An archived subcategory "${dup.name}" already exists under ${category.name}. Restore it instead.`
          : `"${dup.name}" already exists under ${category.name}.`
      );
    }
    const maxOrder = subs.reduce((max, s) => Math.max(max, s.order ?? 0), 0);

    const subId = `sub_${category.type.toLowerCase()}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const newSub: TransactionSubcategory = {
      id: subId,
      name,
      categoryId,
      categoryType: category.type,
      status: 'active',
      order: input.order ?? (maxOrder + 1),
      icon: input.icon,
      color: input.color,
      createdAt: now,
      updatedAt: now,
    };

    const updatedCategory: TransactionCategory = {
      ...category,
      subcategories: [...subs, newSub],
      updatedAt: now,
    };

    await db.transactionCategories.put(updatedCategory);
    return updatedCategory;
  }

  async updateSubcategory(
    categoryId: string,
    subcategoryId: string,
    updates: UpdateSubcategoryInput
  ): Promise<TransactionCategory> {
    const category = await db.transactionCategories.get(categoryId);
    if (!category) {
      throw new Error('Parent category not found');
    }
    const now = new Date().toISOString();
    const subs = category.subcategories || [];
    const targetIdx = subs.findIndex((s) => s.id === subcategoryId);
    if (targetIdx === -1) {
      throw new Error('Subcategory not found');
    }

    const currentSub = subs[targetIdx];
    const updatedSub: TransactionSubcategory = {
      ...currentSub,
      ...(updates.name !== undefined ? { name: updates.name.trim() } : {}),
      ...(updates.icon !== undefined ? { icon: updates.icon } : {}),
      ...(updates.color !== undefined ? { color: updates.color } : {}),
      ...(updates.order !== undefined ? { order: updates.order } : {}),
      ...(updates.status !== undefined
        ? {
            status: updates.status,
            ...(updates.status === 'archived' ? { archivedAt: now } : { archivedAt: undefined }),
          }
        : {}),
      updatedAt: now,
    };

    const newSubs = [...subs];
    newSubs[targetIdx] = updatedSub;

    const updatedCategory: TransactionCategory = {
      ...category,
      subcategories: newSubs,
      updatedAt: now,
    };

    await db.transactionCategories.put(updatedCategory);
    return updatedCategory;
  }

  async archiveSubcategory(categoryId: string, subcategoryId: string): Promise<void> {
    await this.updateSubcategory(categoryId, subcategoryId, { status: 'archived' });
  }

  async restoreSubcategory(categoryId: string, subcategoryId: string): Promise<void> {
    await this.updateSubcategory(categoryId, subcategoryId, { status: 'active' });
  }

  async reorderSubcategories(categoryId: string, orderedSubcategoryIds: string[]): Promise<void> {
    const category = await db.transactionCategories.get(categoryId);
    if (!category) return;
    const now = new Date().toISOString();
    const subsMap = new Map((category.subcategories || []).map((s) => [s.id, s]));
    const reordered: TransactionSubcategory[] = [];

    orderedSubcategoryIds.forEach((id, index) => {
      const sub = subsMap.get(id);
      if (sub) {
        reordered.push({ ...sub, order: index + 1, updatedAt: now });
        subsMap.delete(id);
      }
    });
    subsMap.forEach((sub) => {
      reordered.push(sub);
    });

    await db.transactionCategories.put({
      ...category,
      subcategories: reordered,
      updatedAt: now,
    });
  }

  // ==================== CASHFLOW TRANSACTIONS (TASK 3) ====================

  async getAllCashflowTransactions(): Promise<CashflowTransaction[]> {
    try {
      const table = db.cashflowTransactions || db.table('cashflowTransactions');
      if (!table) return [];
      const list = await table.toArray();
      return (list || []).sort((a, b) => {
        const dateComp = b.date.localeCompare(a.date);
        if (dateComp !== 0) return dateComp;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
    } catch (err) {
      console.warn('Error reading cashflowTransactions:', err);
      return [];
    }
  }

  async getCashflowTransactionsByMonth(year: number, month: number): Promise<CashflowTransaction[]> {
    const all = await this.getAllCashflowTransactions();
    const prefix = `${year}-${String(month).padStart(2, '0')}`;
    return all.filter((tx) => tx.date.startsWith(prefix));
  }

  async addCashflowExpense(input: CreateExpenseTransactionInput): Promise<CashflowTransaction> {
    assertVaultWritable('expense creation');
    const rawAmount = Number(input.amount);
    if (!rawAmount || !Number.isFinite(rawAmount) || rawAmount <= 0) {
      throw new Error('Expense amount must be greater than ₹0');
    }
    if (!input.categoryId) {
      throw new Error('Expense category is required');
    }
    if (!input.subcategoryId) {
      throw new Error('Expense subcategory is required');
    }
    if (!input.date) {
      throw new Error('Transaction date is required');
    }
    if (!input.paymentSourceType || !input.paymentSourceId) {
      throw new Error('Payment source is required');
    }

    // Smart Split V1 & V2 Parsing & Validations
    const isSplit = Boolean(input.isSplit && input.splitDetails);
    let totalDeductionFromSource = rawAmount;
    let personalExpenseAmount = rawAmount;
    const resolvedParticipants: CashflowSplitParticipant[] = [];

    if (isSplit) {
      const split = input.splitDetails!;
      const splitTotal = Math.round(Number(split.totalAmount) * 100) / 100;
      const myShare = Math.round(Number(split.myShare) * 100) / 100;

      if (isNaN(splitTotal) || splitTotal <= 0) {
        throw new Error('Total bill amount must be greater than ₹0');
      }
      if (isNaN(myShare) || myShare < 0) {
        throw new Error('My share cannot be negative');
      }

      // Collect participants (V2 participants array or V1 single person)
      let rawParticipants: Array<{ personName: string; share: number }> = [];
      if (split.participants && Array.isArray(split.participants) && split.participants.length > 0) {
        rawParticipants = split.participants;
      } else if (split.personName && split.theirShare !== undefined) {
        rawParticipants = [{ personName: split.personName, share: split.theirShare }];
      } else {
        throw new Error('At least one external participant is required for Smart Split');
      }

      if (rawParticipants.length === 0) {
        throw new Error('At least one external participant is required for Smart Split');
      }

      const participantNames = new Set<string>();
      let totalOtherShares = 0;

      for (const p of rawParticipants) {
        const name = (p.personName || '').trim();
        if (!name) {
          throw new Error('Participant name cannot be empty');
        }
        const lowerName = name.toLowerCase();
        if (lowerName === 'me' || lowerName === 'you' || lowerName === 'self') {
          throw new Error(`External participant cannot be "${name}"`);
        }
        if (participantNames.has(lowerName)) {
          throw new Error(`Duplicate participant "${name}" found in split`);
        }
        participantNames.add(lowerName);

        const shareNum = Math.round(Number(p.share) * 100) / 100;
        if (isNaN(shareNum) || shareNum < 0) {
          throw new Error(`Share for ${name} cannot be negative`);
        }
        totalOtherShares = Math.round((totalOtherShares + shareNum) * 100) / 100;

        resolvedParticipants.push({
          personName: name,
          share: shareNum,
          khatabookEntryId: generateId('khata'),
        });
      }

      if (Math.abs((myShare + totalOtherShares) - splitTotal) > 0.01) {
        throw new Error('Split amount must equal total bill');
      }

      totalDeductionFromSource = splitTotal;
      personalExpenseAmount = myShare;
    }

    // 1. Validate Category and Subcategory
    const catTable = db.transactionCategories || db.table('transactionCategories');
    const category = await catTable.get(input.categoryId);
    if (!category || (category.status !== 'active' && category.status !== 'ACTIVE')) {
      throw new Error('Selected category is invalid or archived');
    }
    if (category.type !== 'EXPENSE') {
      throw new Error('Selected category must be an Expense category');
    }

    const subcategory = (category.subcategories || []).find((s) => s.id === input.subcategoryId);
    if (!subcategory || (subcategory.status !== 'active' && subcategory.status !== 'ACTIVE')) {
      throw new Error('Selected subcategory is invalid or archived');
    }

    const now = new Date().toISOString();
    const transactionId = generateId('cf_tx');

    const cfTable = db.cashflowTransactions || db.table('cashflowTransactions');

    // MM-01: Strictly balance-neutral TRACKING_ONLY mode (zero mutations to accounts, balances, history, or snapshots)
    if (input.balanceImpactMode === 'TRACKING_ONLY') {
      const trackingTx: CashflowTransaction = {
        id: transactionId,
        type: 'EXPENSE',
        categoryId: category.id,
        categoryName: category.name,
        subcategoryId: subcategory.id,
        subcategoryName: subcategory.name,
        amount: Math.round(rawAmount * 100) / 100,
        date: input.date,
        paymentSourceType: input.paymentSourceType || 'external',
        paymentSourceId: input.paymentSourceId,
        paymentSourceName: input.paymentSourceName || 'Tracking Only',
        paymentSourceDetails: 'Tracking Only (No balance impact)',
        merchant: input.merchant?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
        copiedFromTransactionId: input.copiedFromTransactionId,
        balanceImpactMode: 'TRACKING_ONLY',
        source: 'AFINITY_NATIVE',
        reportingCategory: 'expense',
        createdAt: now,
        updatedAt: now,
      };
      await db.transaction('rw', [cfTable, db.auditEvents], async () => {
        await cfTable.add(trackingTx);
        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'ACCOUNT_UPDATED',
          entityType: 'cashflow_tracking',
          entityId: transactionId,
          entityName: trackingTx.merchant || subcategory.name,
          timestamp: now,
          metadata: {
            cashflowTransactionId: transactionId,
            type: 'EXPENSE',
            amount: trackingTx.amount,
            balanceImpactMode: 'TRACKING_ONLY',
            category: category.name,
            subcategory: subcategory.name,
          },
        });
      });
      return trackingTx;
    }
    let paymentSourceName = '';
    let paymentSourceDetails = '';

    // Linked Khatabook Entries & Histories (if Smart Split enabled)
    const khatabookEntries: KhatabookEntry[] = [];
    const khataBalanceHists: BalanceHistoryRecord[] = [];
    const khataAuditEvents: AuditEvent[] = [];

    if (isSplit && resolvedParticipants.length > 0) {
      for (const p of resolvedParticipants) {
        if (p.share > 0) {
          const kEntry: KhatabookEntry = {
            id: p.khatabookEntryId!,
            name: p.personName,
            displayName: p.personName,
            personName: p.personName,
            entryType: 'RECEIVABLE',
            type: 'receivable',
            originalAmount: p.share,
            paidAmount: 0,
            remainingAmount: p.share,
            amount: p.share,
            date: input.date,
            status: 'OPEN',
            isSettled: false,
            includeInNetWorth: true,
            notes: input.merchant
              ? `Smart Split: ${input.merchant} (Total: ₹${totalDeductionFromSource})`
              : `Smart Split: ${subcategory.name} (Total: ₹${totalDeductionFromSource})`,
            reason: 'Cashflow Smart Split',
            cashflowTransactionId: transactionId,
            isSmartSplit: true,
            createdAt: now,
            updatedAt: now,
            lastUpdated: now,
          };
          khatabookEntries.push(kEntry);

          khataBalanceHists.push({
            id: generateId('hist'),
            entityType: 'khatabook',
            entityId: p.khatabookEntryId!,
            entityName: p.personName,
            previousBalance: 0,
            newBalance: p.share,
            changeAmount: p.share,
            notes: `Receivable from Smart Split: ${input.merchant || subcategory.name}`,
            timestamp: now,
          });

          khataAuditEvents.push({
            id: generateId('audit'),
            type: 'KHATABOOK_ENTRY_CREATED',
            entityType: 'khatabook',
            entityId: p.khatabookEntryId!,
            entityName: p.personName,
            timestamp: now,
            metadata: {
              cashflowTransactionId: transactionId,
              totalBill: totalDeductionFromSource,
              myShare: personalExpenseAmount,
              theirShare: p.share,
              personName: p.personName,
              source: 'SMART_SPLIT',
            },
          });
        }
      }
    }

    const totalOtherShares = isSplit
      ? Math.round(resolvedParticipants.reduce((sum, p) => sum + p.share, 0) * 100) / 100
      : 0;
    const splitNotesPrefix = isSplit
      ? `Smart Split (${resolvedParticipants.map((p) => p.personName).join(', ')})`
      : 'Expense';

    // 2. Cashback / Reward Processing (Task 8)
    let cashbackDetails: CashflowCashbackDetails | undefined = undefined;
    let updatedCashbackBank: BankAccount | null = null;
    let updatedCashbackCash: CashHoldingAccount | null = null;
    let updatedCashbackWallet: DigitalWallet | null = null;
    let cashbackWalletTx: WalletTransaction | null = null;
    const cashbackBalanceHists: BalanceHistoryRecord[] = [];
    const cashbackAuditEvents: AuditEvent[] = [];
    let cashbackTransfer: InternalTransferRecord | null = null;

    if (input.cashbackDetails?.enabled && input.cashbackDetails.amount > 0) {
      const cbAmt = Math.round(Number(input.cashbackDetails.amount) * 100) / 100;
      if (cbAmt <= 0) {
        throw new Error('Cashback amount must be greater than ₹0');
      }
      if (cbAmt > totalDeductionFromSource) {
        throw new Error('Cashback amount cannot exceed total purchase amount');
      }

      const destType = input.cashbackDetails.destinationType;
      const destId = input.cashbackDetails.destinationId;

      if (destType === 'bank') {
        const destBank = await db.bankAccounts.get(destId);
        if (!destBank || (destBank.status !== 'active' && destBank.status !== 'ACTIVE')) {
          throw new Error('Selected cashback bank account is invalid or inactive');
        }
        if (input.paymentSourceType !== 'bank' || input.paymentSourceId !== destId) {
          const prevBal = Number(destBank.balance || 0);
          const newBal = Math.round((prevBal + cbAmt) * 100) / 100;
          updatedCashbackBank = { ...destBank, balance: newBal, updatedAt: now, lastUpdated: now };
          cashbackBalanceHists.push({
            id: generateId('hist'),
            entityType: 'bank',
            entityId: destBank.id,
            entityName: destBank.name,
            previousBalance: prevBal,
            newBalance: newBal,
            changeAmount: cbAmt,
            notes: `Cashback reward for purchase: ${input.merchant || subcategory.name}`,
            timestamp: now,
          });
        }
        cashbackDetails = {
          enabled: true,
          amount: cbAmt,
          destinationType: 'bank',
          destinationId: destBank.id,
          destinationName: destBank.displayName || destBank.name,
          notes: input.cashbackDetails.notes?.trim() || undefined,
          linkedTransactionId: transactionId,
          createdAt: now,
        };
      } else if (destType === 'cash') {
        const destCash = await db.cashHoldings.get(destId);
        if (!destCash || (destCash.status !== 'active' && destCash.status !== 'ACTIVE')) {
          throw new Error('Selected cashback cash vault is invalid or inactive');
        }
        if (input.paymentSourceType !== 'cash' || input.paymentSourceId !== destId) {
          const prevBal = Number(destCash.balance || 0);
          const newBal = Math.round((prevBal + cbAmt) * 100) / 100;
          updatedCashbackCash = { ...destCash, balance: newBal, updatedAt: now, lastUpdated: now };
          cashbackBalanceHists.push({
            id: generateId('hist'),
            entityType: 'cash',
            entityId: destCash.id,
            entityName: destCash.name,
            previousBalance: prevBal,
            newBalance: newBal,
            changeAmount: cbAmt,
            notes: `Cashback reward for purchase: ${input.merchant || subcategory.name}`,
            timestamp: now,
          });
        }
        cashbackDetails = {
          enabled: true,
          amount: cbAmt,
          destinationType: 'cash',
          destinationId: destCash.id,
          destinationName: destCash.displayName || destCash.name,
          notes: input.cashbackDetails.notes?.trim() || undefined,
          linkedTransactionId: transactionId,
          createdAt: now,
        };
      } else if (destType === 'wallet') {
        const destWallet = await db.wallets.get(destId);
        if (!destWallet || (destWallet.status !== 'active' && destWallet.status !== 'ACTIVE')) {
          throw new Error('Selected cashback digital wallet is invalid or inactive');
        }
        if (input.paymentSourceType !== 'wallet' || input.paymentSourceId !== destId) {
          const prevBal = Number(destWallet.balance || 0);
          const newBal = Math.round((prevBal + cbAmt) * 100) / 100;
          updatedCashbackWallet = { ...destWallet, balance: newBal, updatedAt: now, lastUpdated: now };
          cashbackWalletTx = {
            id: generateId('wtx'),
            walletId: destWallet.id,
            type: 'CASHBACK',
            amount: cbAmt,
            direction: 'in',
            previousBalance: prevBal,
            newBalance: newBal,
            reason: `Cashback for purchase: ${input.merchant || subcategory.name}`,
            date: input.date,
            createdAt: now,
          };
          cashbackBalanceHists.push({
            id: generateId('hist'),
            entityType: 'wallet',
            entityId: destWallet.id,
            entityName: destWallet.name,
            previousBalance: prevBal,
            newBalance: newBal,
            changeAmount: cbAmt,
            notes: `Cashback reward for purchase: ${input.merchant || subcategory.name}`,
            timestamp: now,
          });
        }
        cashbackDetails = {
          enabled: true,
          amount: cbAmt,
          destinationType: 'wallet',
          destinationId: destWallet.id,
          destinationName: destWallet.displayName || destWallet.name,
          notes: input.cashbackDetails.notes?.trim() || undefined,
          linkedTransactionId: transactionId,
          createdAt: now,
        };
      } else {
        throw new Error('Credit cards cannot be a cashback destination. Select a Bank, Cash, or Digital Wallet.');
      }

      if (cashbackDetails) {
        cashbackAuditEvents.push({
          id: generateId('audit'),
          type: 'CASHBACK_EARNED',
          entityType: cashbackDetails.destinationType,
          entityId: cashbackDetails.destinationId,
          entityName: cashbackDetails.destinationName,
          timestamp: now,
          metadata: {
            cashflowTransactionId: transactionId,
            cashbackAmount: cbAmt,
            destinationType: cashbackDetails.destinationType,
            merchant: input.merchant,
          },
        });

        cashbackTransfer = {
          id: generateId('trf'),
          fromEntityType: 'cashback',
          fromEntityId: transactionId,
          fromEntityName: input.merchant || subcategory.name || 'Expense Purchase',
          toEntityType: cashbackDetails.destinationType,
          toEntityId: cashbackDetails.destinationId,
          toEntityName: cashbackDetails.destinationName,
          amount: cbAmt,
          timestamp: now,
          transferType: 'cashback_credit',
          notes: `[CASHBACK] ₹${cbAmt} received into ${cashbackDetails.destinationName} for ${input.merchant || subcategory.name}`,
        };
      }
    }

    const rwTables = [
      db.bankAccounts,
      db.cashHoldings,
      db.wallets,
      db.walletTransactions,
      db.creditCards,
      cfTable,
      db.khatabookEntries,
      db.balanceHistory,
      db.auditEvents,
      db.transfers,
    ];

    if (input.paymentSourceType === 'bank') {
      const bank = await db.bankAccounts.get(input.paymentSourceId);
      if (!bank || (bank.status !== 'active' && bank.status !== 'ACTIVE')) {
        throw new Error('Selected bank account is invalid or inactive');
      }
      paymentSourceName = bank.displayName || bank.name;
      paymentSourceDetails = bank.last4 ? `•••• ${bank.last4}` : bank.bankName || '';

      const isSameBankCashback = Boolean(cashbackDetails && input.cashbackDetails?.destinationType === 'bank' && input.paymentSourceId === input.cashbackDetails?.destinationId);
      const sameBankCashbackAmt = isSameBankCashback ? (cashbackDetails?.amount || 0) : 0;

      const previousBalance = Number(bank.balance || 0);
      const newBalance = Math.round((previousBalance - totalDeductionFromSource + sameBankCashbackAmt) * 100) / 100;

      const updatedBank: BankAccount = {
        ...bank,
        balance: newBalance,
        updatedAt: now,
        lastUpdated: now,
      };

      const balanceHist: BalanceHistoryRecord = {
        id: generateId('hist'),
        entityType: 'bank',
        entityId: bank.id,
        entityName: bank.name,
        previousBalance,
        newBalance: isSameBankCashback ? Math.round((previousBalance - totalDeductionFromSource) * 100) / 100 : newBalance,
        changeAmount: -totalDeductionFromSource,
        notes: isSplit
          ? input.merchant
            ? `${splitNotesPrefix}: ${input.merchant}`
            : `${splitNotesPrefix}: ${subcategory.name}`
          : input.merchant
          ? `Expense: ${input.merchant}`
          : `Expense: ${subcategory.name}`,
        timestamp: now,
      };

      if (isSameBankCashback) {
        cashbackBalanceHists.push({
          id: generateId('hist'),
          entityType: 'bank',
          entityId: bank.id,
          entityName: bank.name,
          previousBalance: Math.round((previousBalance - totalDeductionFromSource) * 100) / 100,
          newBalance,
          changeAmount: sameBankCashbackAmt,
          notes: `Cashback reward for purchase: ${input.merchant || subcategory.name}`,
          timestamp: now,
        });
      }

      const transaction: CashflowTransaction = {
        id: transactionId,
        type: 'EXPENSE',
        categoryId: category.id,
        categoryName: category.name,
        subcategoryId: subcategory.id,
        subcategoryName: subcategory.name,
        amount: personalExpenseAmount,
        totalAmount: isSplit ? totalDeductionFromSource : undefined,
        date: input.date,
        paymentSourceType: 'bank',
        paymentSourceId: bank.id,
        paymentSourceName,
        paymentSourceDetails,
        merchant: input.merchant?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
        isSplit,
        splitDetails: isSplit
          ? {
              isSplit: true,
              totalAmount: totalDeductionFromSource,
              myShare: personalExpenseAmount,
              theirShare: resolvedParticipants.length === 1 ? resolvedParticipants[0].share : totalOtherShares,
              personName: resolvedParticipants.map((p) => p.personName).join(', '),
              khatabookEntryId: resolvedParticipants.length === 1 ? resolvedParticipants[0].khatabookEntryId : undefined,
              participants: resolvedParticipants,
            }
          : undefined,
        cashbackDetails,
        recurringCommitmentId: input.recurringCommitmentId,
        financialCalendarEventId: input.financialCalendarEventId,
        scheduledEventId: input.scheduledEventId,
        occurrenceDate: input.occurrenceDate,
        copiedFromTransactionId: input.copiedFromTransactionId,
        createdAt: now,
        updatedAt: now,
      };

      await db.transaction('rw', rwTables, async () => {
        await db.bankAccounts.put(updatedBank);
        if (updatedCashbackBank) await db.bankAccounts.put(updatedCashbackBank);
        if (updatedCashbackCash) await db.cashHoldings.put(updatedCashbackCash);
        if (updatedCashbackWallet) await db.wallets.put(updatedCashbackWallet);
        if (cashbackWalletTx) await db.walletTransactions.add(cashbackWalletTx);
        if (cashbackTransfer) await db.transfers.add(cashbackTransfer);

        await cfTable.add(transaction);
        for (const entry of khatabookEntries) {
          await db.khatabookEntries.add(entry);
        }
        await db.balanceHistory.add(balanceHist);
        for (const khHist of khataBalanceHists) {
          await db.balanceHistory.add(khHist);
        }
        for (const cbHist of cashbackBalanceHists) {
          await db.balanceHistory.add(cbHist);
        }

        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'BALANCE_UPDATED',
          entityType: 'bank',
          entityId: bank.id,
          entityName: bank.name,
          timestamp: now,
          metadata: {
            cashflowTransactionId: transactionId,
            type: 'EXPENSE',
            amount: personalExpenseAmount,
            totalDeducted: totalDeductionFromSource,
            isSplit,
            theirShare: totalOtherShares,
            participantsCount: resolvedParticipants.length,
            category: category.name,
            subcategory: subcategory.name,
            merchant: input.merchant,
          },
        });
        for (const khAudit of khataAuditEvents) {
          await db.auditEvents.add(khAudit);
        }
        for (const cbAudit of cashbackAuditEvents) {
          await db.auditEvents.add(cbAudit);
        }
      });

      return transaction;
    } else if (input.paymentSourceType === 'cash') {
      const cash = await db.cashHoldings.get(input.paymentSourceId);
      if (!cash || (cash.status !== 'active' && cash.status !== 'ACTIVE')) {
        throw new Error('Selected cash vault is invalid or inactive');
      }
      paymentSourceName = cash.displayName || cash.name;
      paymentSourceDetails = cash.location || 'Physical Cash';

      const isSameCashCashback = Boolean(cashbackDetails && input.cashbackDetails?.destinationType === 'cash' && input.paymentSourceId === input.cashbackDetails?.destinationId);
      const sameCashCashbackAmt = isSameCashCashback ? (cashbackDetails?.amount || 0) : 0;

      const previousBalance = Number(cash.balance || 0);
      const newBalance = Math.round((previousBalance - totalDeductionFromSource + sameCashCashbackAmt) * 100) / 100;

      const updatedCash: CashHoldingAccount = {
        ...cash,
        balance: newBalance,
        updatedAt: now,
        lastUpdated: now,
      };

      const balanceHist: BalanceHistoryRecord = {
        id: generateId('hist'),
        entityType: 'cash',
        entityId: cash.id,
        entityName: cash.name,
        previousBalance,
        newBalance: isSameCashCashback ? Math.round((previousBalance - totalDeductionFromSource) * 100) / 100 : newBalance,
        changeAmount: -totalDeductionFromSource,
        notes: isSplit
          ? input.merchant
            ? `${splitNotesPrefix}: ${input.merchant}`
            : `${splitNotesPrefix}: ${subcategory.name}`
          : input.merchant
          ? `Expense: ${input.merchant}`
          : `Expense: ${subcategory.name}`,
        timestamp: now,
      };

      if (isSameCashCashback) {
        cashbackBalanceHists.push({
          id: generateId('hist'),
          entityType: 'cash',
          entityId: cash.id,
          entityName: cash.name,
          previousBalance: Math.round((previousBalance - totalDeductionFromSource) * 100) / 100,
          newBalance,
          changeAmount: sameCashCashbackAmt,
          notes: `Cashback reward for purchase: ${input.merchant || subcategory.name}`,
          timestamp: now,
        });
      }

      const transaction: CashflowTransaction = {
        id: transactionId,
        type: 'EXPENSE',
        categoryId: category.id,
        categoryName: category.name,
        subcategoryId: subcategory.id,
        subcategoryName: subcategory.name,
        amount: personalExpenseAmount,
        totalAmount: isSplit ? totalDeductionFromSource : undefined,
        date: input.date,
        paymentSourceType: 'cash',
        paymentSourceId: cash.id,
        paymentSourceName,
        paymentSourceDetails,
        merchant: input.merchant?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
        isSplit,
        splitDetails: isSplit
          ? {
              isSplit: true,
              totalAmount: totalDeductionFromSource,
              myShare: personalExpenseAmount,
              theirShare: resolvedParticipants.length === 1 ? resolvedParticipants[0].share : totalOtherShares,
              personName: resolvedParticipants.map((p) => p.personName).join(', '),
              khatabookEntryId: resolvedParticipants.length === 1 ? resolvedParticipants[0].khatabookEntryId : undefined,
              participants: resolvedParticipants,
            }
          : undefined,
        cashbackDetails,
        recurringCommitmentId: input.recurringCommitmentId,
        financialCalendarEventId: input.financialCalendarEventId,
        scheduledEventId: input.scheduledEventId,
        occurrenceDate: input.occurrenceDate,
        copiedFromTransactionId: input.copiedFromTransactionId,
        createdAt: now,
        updatedAt: now,
      };

      await db.transaction('rw', rwTables, async () => {
        await db.cashHoldings.put(updatedCash);
        if (updatedCashbackBank) await db.bankAccounts.put(updatedCashbackBank);
        if (updatedCashbackCash) await db.cashHoldings.put(updatedCashbackCash);
        if (updatedCashbackWallet) await db.wallets.put(updatedCashbackWallet);
        if (cashbackWalletTx) await db.walletTransactions.add(cashbackWalletTx);
        if (cashbackTransfer) await db.transfers.add(cashbackTransfer);

        await cfTable.add(transaction);
        for (const entry of khatabookEntries) {
          await db.khatabookEntries.add(entry);
        }
        await db.balanceHistory.add(balanceHist);
        for (const khHist of khataBalanceHists) {
          await db.balanceHistory.add(khHist);
        }
        for (const cbHist of cashbackBalanceHists) {
          await db.balanceHistory.add(cbHist);
        }

        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'BALANCE_UPDATED',
          entityType: 'cash',
          entityId: cash.id,
          entityName: cash.name,
          timestamp: now,
          metadata: {
            cashflowTransactionId: transactionId,
            type: 'EXPENSE',
            amount: personalExpenseAmount,
            totalDeducted: totalDeductionFromSource,
            isSplit,
            theirShare: totalOtherShares,
            participantsCount: resolvedParticipants.length,
            category: category.name,
            subcategory: subcategory.name,
            merchant: input.merchant,
          },
        });
        for (const khAudit of khataAuditEvents) {
          await db.auditEvents.add(khAudit);
        }
        for (const cbAudit of cashbackAuditEvents) {
          await db.auditEvents.add(cbAudit);
        }
      });

      return transaction;
    } else if (input.paymentSourceType === 'wallet') {
      const wallet = await db.wallets.get(input.paymentSourceId);
      if (!wallet || (wallet.status !== 'active' && wallet.status !== 'ACTIVE')) {
        throw new Error('Selected digital wallet is invalid or inactive');
      }
      paymentSourceName = wallet.displayName || wallet.name;
      paymentSourceDetails = wallet.provider ? wallet.provider.toUpperCase() : 'Wallet';

      const isSameWalletCashback = Boolean(cashbackDetails && input.cashbackDetails?.destinationType === 'wallet' && input.paymentSourceId === input.cashbackDetails?.destinationId);
      const sameWalletCashbackAmt = isSameWalletCashback ? (cashbackDetails?.amount || 0) : 0;

      const previousBalance = Number(wallet.balance || 0);
      const newBalance = Math.round((previousBalance - totalDeductionFromSource + sameWalletCashbackAmt) * 100) / 100;

      const updatedWallet: DigitalWallet = {
        ...wallet,
        balance: newBalance,
        updatedAt: now,
        lastUpdated: now,
      };

      const walletTx: WalletTransaction = {
        id: generateId('wtx'),
        walletId: wallet.id,
        type: 'SPEND',
        amount: totalDeductionFromSource,
        direction: 'out',
        previousBalance,
        newBalance: Math.round((previousBalance - totalDeductionFromSource) * 100) / 100,
        reason: isSplit
          ? input.merchant
            ? `${splitNotesPrefix}: ${input.merchant}`
            : `${splitNotesPrefix}: ${subcategory.name}`
          : input.merchant
          ? `Expense: ${input.merchant}`
          : `Expense: ${subcategory.name}`,
        date: input.date,
        createdAt: now,
      };

      const balanceHist: BalanceHistoryRecord = {
        id: generateId('hist'),
        entityType: 'wallet',
        entityId: wallet.id,
        entityName: wallet.name,
        previousBalance,
        newBalance: isSameWalletCashback ? Math.round((previousBalance - totalDeductionFromSource) * 100) / 100 : newBalance,
        changeAmount: -totalDeductionFromSource,
        notes: isSplit
          ? input.merchant
            ? `${splitNotesPrefix}: ${input.merchant}`
            : `${splitNotesPrefix}: ${subcategory.name}`
          : input.merchant
          ? `Expense: ${input.merchant}`
          : `Expense: ${subcategory.name}`,
        timestamp: now,
      };

      if (isSameWalletCashback) {
        cashbackBalanceHists.push({
          id: generateId('hist'),
          entityType: 'wallet',
          entityId: wallet.id,
          entityName: wallet.name,
          previousBalance: Math.round((previousBalance - totalDeductionFromSource) * 100) / 100,
          newBalance,
          changeAmount: sameWalletCashbackAmt,
          notes: `Cashback reward for purchase: ${input.merchant || subcategory.name}`,
          timestamp: now,
        });

        cashbackWalletTx = {
          id: generateId('wtx'),
          walletId: wallet.id,
          type: 'CASHBACK',
          amount: sameWalletCashbackAmt,
          direction: 'in',
          previousBalance: Math.round((previousBalance - totalDeductionFromSource) * 100) / 100,
          newBalance,
          reason: `Cashback for purchase: ${input.merchant || subcategory.name}`,
          date: input.date,
          createdAt: now,
        };
      }

      const transaction: CashflowTransaction = {
        id: transactionId,
        type: 'EXPENSE',
        categoryId: category.id,
        categoryName: category.name,
        subcategoryId: subcategory.id,
        subcategoryName: subcategory.name,
        amount: personalExpenseAmount,
        totalAmount: isSplit ? totalDeductionFromSource : undefined,
        date: input.date,
        paymentSourceType: 'wallet',
        paymentSourceId: wallet.id,
        paymentSourceName,
        paymentSourceDetails,
        merchant: input.merchant?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
        isSplit,
        splitDetails: isSplit
          ? {
              isSplit: true,
              totalAmount: totalDeductionFromSource,
              myShare: personalExpenseAmount,
              theirShare: resolvedParticipants.length === 1 ? resolvedParticipants[0].share : totalOtherShares,
              personName: resolvedParticipants.map((p) => p.personName).join(', '),
              khatabookEntryId: resolvedParticipants.length === 1 ? resolvedParticipants[0].khatabookEntryId : undefined,
              participants: resolvedParticipants,
            }
          : undefined,
        cashbackDetails,
        recurringCommitmentId: input.recurringCommitmentId,
        financialCalendarEventId: input.financialCalendarEventId,
        scheduledEventId: input.scheduledEventId,
        occurrenceDate: input.occurrenceDate,
        copiedFromTransactionId: input.copiedFromTransactionId,
        createdAt: now,
        updatedAt: now,
      };

      await db.transaction('rw', rwTables, async () => {
        await db.wallets.put(updatedWallet);
        await db.walletTransactions.add(walletTx);

        if (updatedCashbackBank) await db.bankAccounts.put(updatedCashbackBank);
        if (updatedCashbackCash) await db.cashHoldings.put(updatedCashbackCash);
        if (updatedCashbackWallet) await db.wallets.put(updatedCashbackWallet);
        if (cashbackWalletTx) await db.walletTransactions.add(cashbackWalletTx);
        if (cashbackTransfer) await db.transfers.add(cashbackTransfer);

        await cfTable.add(transaction);
        for (const entry of khatabookEntries) {
          await db.khatabookEntries.add(entry);
        }
        await db.balanceHistory.add(balanceHist);
        for (const khHist of khataBalanceHists) {
          await db.balanceHistory.add(khHist);
        }
        for (const cbHist of cashbackBalanceHists) {
          await db.balanceHistory.add(cbHist);
        }

        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'WALLET_BALANCE_UPDATED',
          entityType: 'wallet',
          entityId: wallet.id,
          entityName: wallet.name,
          timestamp: now,
          metadata: {
            cashflowTransactionId: transactionId,
            type: 'EXPENSE',
            amount: personalExpenseAmount,
            totalDeducted: totalDeductionFromSource,
            isSplit,
            theirShare: totalOtherShares,
            participantsCount: resolvedParticipants.length,
            category: category.name,
            subcategory: subcategory.name,
            merchant: input.merchant,
          },
        });
        for (const khAudit of khataAuditEvents) {
          await db.auditEvents.add(khAudit);
        }
        for (const cbAudit of cashbackAuditEvents) {
          await db.auditEvents.add(cbAudit);
        }
      });

      return transaction;
    } else if (input.paymentSourceType === 'credit_card') {
      const card = await db.creditCards.get(input.paymentSourceId);
      if (!card || (card.status !== 'active' && card.status !== 'ACTIVE')) {
        throw new Error('Selected credit card is invalid or inactive');
      }
      paymentSourceName = card.cardNickname || card.cardName;
      paymentSourceDetails = card.lastFourDigits ? `•••• ${card.lastFourDigits}` : card.issuer || 'Credit Card';

      const previousOutstanding = Number(
        card.outstanding !== undefined ? card.outstanding : card.outstandingBalance || 0
      );
      const newOutstanding = Math.round((previousOutstanding + totalDeductionFromSource) * 100) / 100;

      const updatedCard: CreditCard = {
        ...card,
        outstanding: newOutstanding,
        outstandingBalance: newOutstanding,
        updatedAt: now,
        lastUpdated: now,
      };

      const balanceHist: BalanceHistoryRecord = {
        id: generateId('hist'),
        entityType: 'credit_card',
        entityId: card.id,
        entityName: card.cardName,
        previousBalance: previousOutstanding,
        newBalance: newOutstanding,
        changeAmount: totalDeductionFromSource, // Liability increase of full bill
        notes: isSplit
          ? input.merchant
            ? `${splitNotesPrefix}: ${input.merchant}`
            : `${splitNotesPrefix}: ${subcategory.name}`
          : input.merchant
          ? `Expense: ${input.merchant}`
          : `Expense: ${subcategory.name}`,
        timestamp: now,
      };

      const transaction: CashflowTransaction = {
        id: transactionId,
        type: 'EXPENSE',
        categoryId: category.id,
        categoryName: category.name,
        subcategoryId: subcategory.id,
        subcategoryName: subcategory.name,
        amount: personalExpenseAmount,
        totalAmount: isSplit ? totalDeductionFromSource : undefined,
        date: input.date,
        paymentSourceType: 'credit_card',
        paymentSourceId: card.id,
        paymentSourceName,
        paymentSourceDetails,
        merchant: input.merchant?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
        isSplit,
        splitDetails: isSplit
          ? {
              isSplit: true,
              totalAmount: totalDeductionFromSource,
              myShare: personalExpenseAmount,
              theirShare: resolvedParticipants.length === 1 ? resolvedParticipants[0].share : totalOtherShares,
              personName: resolvedParticipants.map((p) => p.personName).join(', '),
              khatabookEntryId: resolvedParticipants.length === 1 ? resolvedParticipants[0].khatabookEntryId : undefined,
              participants: resolvedParticipants,
            }
          : undefined,
        cashbackDetails,
        recurringCommitmentId: input.recurringCommitmentId,
        financialCalendarEventId: input.financialCalendarEventId,
        scheduledEventId: input.scheduledEventId,
        occurrenceDate: input.occurrenceDate,
        copiedFromTransactionId: input.copiedFromTransactionId,
        createdAt: now,
        updatedAt: now,
      };

      await db.transaction('rw', rwTables, async () => {
        await db.creditCards.put(updatedCard);

        if (updatedCashbackBank) await db.bankAccounts.put(updatedCashbackBank);
        if (updatedCashbackCash) await db.cashHoldings.put(updatedCashbackCash);
        if (updatedCashbackWallet) await db.wallets.put(updatedCashbackWallet);
        if (cashbackWalletTx) await db.walletTransactions.add(cashbackWalletTx);
        if (cashbackTransfer) await db.transfers.add(cashbackTransfer);

        await cfTable.add(transaction);
        for (const entry of khatabookEntries) {
          await db.khatabookEntries.add(entry);
        }
        await db.balanceHistory.add(balanceHist);
        for (const khHist of khataBalanceHists) {
          await db.balanceHistory.add(khHist);
        }
        for (const cbHist of cashbackBalanceHists) {
          await db.balanceHistory.add(cbHist);
        }

        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'CREDIT_CARD_BALANCE_ADJUSTED',
          entityType: 'credit_card',
          entityId: card.id,
          entityName: card.cardName,
          timestamp: now,
          metadata: {
            cashflowTransactionId: transactionId,
            type: 'EXPENSE',
            amount: personalExpenseAmount,
            totalDeducted: totalDeductionFromSource,
            isSplit,
            theirShare: totalOtherShares,
            participantsCount: resolvedParticipants.length,
            category: category.name,
            subcategory: subcategory.name,
            merchant: input.merchant,
          },
        });
        for (const khAudit of khataAuditEvents) {
          await db.auditEvents.add(khAudit);
        }
        for (const cbAudit of cashbackAuditEvents) {
          await db.auditEvents.add(cbAudit);
        }
      });

      return transaction;
    } else {
      throw new Error(`Unsupported payment source type: ${input.paymentSourceType}`);
    }
  }

  /**
   * Records a refund for an existing Cashflow expense (Task 8)
   */
  async recordExpenseRefund(input: RecordExpenseRefundInput): Promise<CashflowTransaction> {
    assertVaultWritable('expense refund');
    const cfTable = db.cashflowTransactions || db.table('cashflowTransactions');
    const tx = await cfTable.get(input.transactionId);
    if (!tx) {
      throw new Error('Originating expense transaction not found');
    }
    if (tx.type !== 'EXPENSE') {
      throw new Error('Only expense transactions can be refunded');
    }
    if (tx.balanceImpactMode === 'TRACKING_ONLY') {
      throw new Error('Refunds are disabled for Tracking-Only transactions because they are not linked to live account balances.');
    }

    const totalBill = Number(tx.totalAmount || tx.amount || 0);
    const currentRefunded = Number(tx.refundDetails?.totalRefunded || 0);
    const remainingRefundable = Math.max(0, Math.round((totalBill - currentRefunded) * 100) / 100);

    const refundAmount = Math.round(Number(input.amount) * 100) / 100;
    if (isNaN(refundAmount) || refundAmount <= 0) {
      throw new Error('Refund amount must be greater than ₹0');
    }

    if (refundAmount > remainingRefundable) {
      throw new Error(
        `Refund amount (₹${refundAmount}) exceeds remaining refundable amount (₹${remainingRefundable})`
      );
    }

    // Determine personal refund share for Smart Split
    let myRefundShare = refundAmount;
    if (tx.isSplit) {
      const personalExpense = Number(tx.splitDetails?.myShare || tx.amount || 0);
      const currentMyRefunded = Number(tx.refundDetails?.myTotalRefundShare || 0);
      const remainingMyShare = Math.max(0, Math.round((personalExpense - currentMyRefunded) * 100) / 100);

      if (input.myRefundShare !== undefined) {
        myRefundShare = Math.round(Number(input.myRefundShare) * 100) / 100;
        if (myRefundShare < 0) {
          throw new Error('My refund share cannot be negative');
        }
        if (myRefundShare > refundAmount) {
          throw new Error('My refund share cannot exceed total refund amount');
        }
        if (myRefundShare > remainingMyShare) {
          throw new Error(
            `My refund share (₹${myRefundShare}) exceeds your remaining personal expense share (₹${remainingMyShare})`
          );
        }
      } else {
        myRefundShare = Math.min(refundAmount, remainingMyShare);
      }
    }

    const now = new Date().toISOString();
    const refundId = generateId('ref');

    let destinationName = '';
    let updatedBank: BankAccount | null = null;
    let updatedCash: CashHoldingAccount | null = null;
    let updatedWallet: DigitalWallet | null = null;
    let walletTx: WalletTransaction | null = null;
    let balanceHist: BalanceHistoryRecord | null = null;

    if (input.destinationType === 'bank') {
      const bank = await db.bankAccounts.get(input.destinationId);
      if (!bank || (bank.status !== 'active' && bank.status !== 'ACTIVE')) {
        throw new Error('Selected receiving bank account is invalid or inactive');
      }
      destinationName = bank.displayName || bank.name;
      const prevBal = Number(bank.balance || 0);
      const newBal = Math.round((prevBal + refundAmount) * 100) / 100;
      updatedBank = { ...bank, balance: newBal, updatedAt: now, lastUpdated: now };
      balanceHist = {
        id: generateId('hist'),
        entityType: 'bank',
        entityId: bank.id,
        entityName: bank.name,
        previousBalance: prevBal,
        newBalance: newBal,
        changeAmount: refundAmount,
        notes: `Refund received for: ${tx.merchant || tx.subcategoryName || 'Expense'}`,
        timestamp: now,
      };
    } else if (input.destinationType === 'cash') {
      const cash = await db.cashHoldings.get(input.destinationId);
      if (!cash || (cash.status !== 'active' && cash.status !== 'ACTIVE')) {
        throw new Error('Selected receiving cash vault is invalid or inactive');
      }
      destinationName = cash.displayName || cash.name;
      const prevBal = Number(cash.balance || 0);
      const newBal = Math.round((prevBal + refundAmount) * 100) / 100;
      updatedCash = { ...cash, balance: newBal, updatedAt: now, lastUpdated: now };
      balanceHist = {
        id: generateId('hist'),
        entityType: 'cash',
        entityId: cash.id,
        entityName: cash.name,
        previousBalance: prevBal,
        newBalance: newBal,
        changeAmount: refundAmount,
        notes: `Refund received for: ${tx.merchant || tx.subcategoryName || 'Expense'}`,
        timestamp: now,
      };
    } else if (input.destinationType === 'wallet') {
      const wallet = await db.wallets.get(input.destinationId);
      if (!wallet || (wallet.status !== 'active' && wallet.status !== 'ACTIVE')) {
        throw new Error('Selected receiving digital wallet is invalid or inactive');
      }
      destinationName = wallet.displayName || wallet.name;
      const prevBal = Number(wallet.balance || 0);
      const newBal = Math.round((prevBal + refundAmount) * 100) / 100;
      updatedWallet = { ...wallet, balance: newBal, updatedAt: now, lastUpdated: now };
      walletTx = {
        id: generateId('wtx'),
        walletId: wallet.id,
        type: 'BALANCE_ADJUSTMENT',
        amount: refundAmount,
        direction: 'in',
        previousBalance: prevBal,
        newBalance: newBal,
        reason: `Refund for: ${tx.merchant || tx.subcategoryName || 'Expense'}`,
        date: input.date,
        createdAt: now,
      };
      balanceHist = {
        id: generateId('hist'),
        entityType: 'wallet',
        entityId: wallet.id,
        entityName: wallet.name,
        previousBalance: prevBal,
        newBalance: newBal,
        changeAmount: refundAmount,
        notes: `Refund received for: ${tx.merchant || tx.subcategoryName || 'Expense'}`,
        timestamp: now,
      };
    } else {
      throw new Error('Invalid refund destination type. Select Bank, Cash, or Digital Wallet.');
    }

    const refundRecord: CashflowRefundRecord = {
      id: refundId,
      amount: refundAmount,
      myRefundShare: tx.isSplit ? myRefundShare : undefined,
      destinationType: input.destinationType,
      destinationId: input.destinationId,
      destinationName,
      date: input.date,
      notes: input.notes?.trim() || undefined,
      createdAt: now,
      originalTransactionId: tx.id,
    };

    const newRefunds = [...(tx.refundDetails?.refunds || []), refundRecord];
    const newTotalRefunded = Math.round((currentRefunded + refundAmount) * 100) / 100;
    const newMyTotalRefundShare = Math.round(((tx.refundDetails?.myTotalRefundShare || 0) + myRefundShare) * 100) / 100;
    const newRemainingRefundable = Math.max(0, Math.round((totalBill - newTotalRefunded) * 100) / 100);

    const updatedTx: CashflowTransaction = {
      ...tx,
      refundDetails: {
        totalRefunded: newTotalRefunded,
        myTotalRefundShare: tx.isSplit ? newMyTotalRefundShare : newTotalRefunded,
        remainingRefundable: newRemainingRefundable,
        refunds: newRefunds,
      },
      updatedAt: now,
    };

    const auditEvent: AuditEvent = {
      id: generateId('audit'),
      type: 'EXPENSE_REFUNDED' as AuditEventType,
      entityType: input.destinationType,
      entityId: input.destinationId,
      entityName: destinationName,
      timestamp: now,
      metadata: {
        originalTransactionId: tx.id,
        refundId,
        refundAmount,
        myRefundShare,
        totalRefunded: newTotalRefunded,
        remainingRefundable: newRemainingRefundable,
        merchant: tx.merchant,
      },
    };

    const transferRecord: InternalTransferRecord = {
      id: generateId('trf'),
      fromEntityType: 'expense',
      fromEntityId: tx.id,
      fromEntityName: tx.merchant || tx.subcategoryName || 'Expense Purchase',
      toEntityType: input.destinationType,
      toEntityId: input.destinationId,
      toEntityName: destinationName,
      amount: refundAmount,
      timestamp: now,
      transferType: 'refund_credit',
      notes: `[REFUND] ₹${refundAmount} refunded into ${destinationName} for ${tx.merchant || tx.subcategoryName || 'Expense'}`,
    };

    await db.transaction(
      'rw',
      [
        db.bankAccounts,
        db.cashHoldings,
        db.wallets,
        db.walletTransactions,
        cfTable,
        db.balanceHistory,
        db.auditEvents,
        db.transfers,
      ],
      async () => {
        if (updatedBank) await db.bankAccounts.put(updatedBank);
        if (updatedCash) await db.cashHoldings.put(updatedCash);
        if (updatedWallet) await db.wallets.put(updatedWallet);
        if (walletTx) await db.walletTransactions.add(walletTx);
        if (balanceHist) await db.balanceHistory.add(balanceHist);
        await db.auditEvents.add(auditEvent);
        await db.transfers.add(transferRecord);
        await cfTable.put(updatedTx);
      }
    );

    return updatedTx;
  }

  async addCashflowIncome(input: CreateIncomeTransactionInput): Promise<CashflowTransaction> {
    assertVaultWritable('income creation');
    const amount = Number(input.amount);
    if (!amount || !Number.isFinite(amount) || amount <= 0) {
      throw new Error('Income amount must be greater than ₹0');
    }
    if (!input.categoryId) {
      throw new Error('Income category is required');
    }
    if (!input.subcategoryId) {
      throw new Error('Income subcategory is required');
    }
    if (!input.date) {
      throw new Error('Transaction date is required');
    }
    if (!input.paymentSourceType || !input.paymentSourceId) {
      throw new Error('Destination account is required');
    }
    if ((input.paymentSourceType as string) === 'credit_card') {
      throw new Error('Credit cards cannot be used as an income destination');
    }

    // 1. Validate Category and Subcategory
    const catTable = db.transactionCategories || db.table('transactionCategories');
    const category = await catTable.get(input.categoryId);
    if (!category || (category.status !== 'active' && category.status !== 'ACTIVE')) {
      throw new Error('Selected category is invalid or archived');
    }
    if (category.type !== 'INCOME') {
      throw new Error('Selected category must be an Income category');
    }

    const subcategory = (category.subcategories || []).find((s) => s.id === input.subcategoryId);
    if (!subcategory || (subcategory.status !== 'active' && subcategory.status !== 'ACTIVE')) {
      throw new Error('Selected subcategory is invalid or archived');
    }

    const now = new Date().toISOString();
    const transactionId = generateId('cf_tx');

    const cfTable = db.cashflowTransactions || db.table('cashflowTransactions');

    // MM-01: Strictly balance-neutral TRACKING_ONLY mode (zero mutations to accounts, balances, goals, or snapshots)
    if (input.balanceImpactMode === 'TRACKING_ONLY') {
      const trackingTx: CashflowTransaction = {
        id: transactionId,
        type: 'INCOME',
        categoryId: category.id,
        categoryName: category.name,
        subcategoryId: subcategory.id,
        subcategoryName: subcategory.name,
        amount: Math.round(amount * 100) / 100,
        date: input.date,
        paymentSourceType: input.paymentSourceType || 'external',
        paymentSourceId: input.paymentSourceId,
        paymentSourceName: input.paymentSourceName || 'Tracking Only',
        paymentSourceDetails: 'Tracking Only (No balance impact)',
        destinationType: input.paymentSourceType || 'external',
        destinationId: input.paymentSourceId,
        destinationName: input.paymentSourceName || 'Tracking Only',
        merchant: input.description?.trim() || undefined,
        description: input.description?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
        balanceImpactMode: 'TRACKING_ONLY',
        source: 'AFINITY_NATIVE',
        reportingCategory: 'income',
        createdAt: now,
        updatedAt: now,
      };
      await db.transaction('rw', [cfTable, db.auditEvents], async () => {
        await cfTable.add(trackingTx);
        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'ACCOUNT_UPDATED',
          entityType: 'cashflow_tracking',
          entityId: transactionId,
          entityName: trackingTx.description || subcategory.name,
          timestamp: now,
          metadata: {
            cashflowTransactionId: transactionId,
            type: 'INCOME',
            amount: trackingTx.amount,
            balanceImpactMode: 'TRACKING_ONLY',
            category: category.name,
            subcategory: subcategory.name,
          },
        });
      });
      return trackingTx;
    }
    let paymentSourceName = '';
    let paymentSourceDetails = '';

    if (input.paymentSourceType === 'bank') {
      const bank = await db.bankAccounts.get(input.paymentSourceId);
      if (!bank || (bank.status !== 'active' && bank.status !== 'ACTIVE')) {
        throw new Error('Selected bank account is invalid or inactive');
      }
      paymentSourceName = bank.displayName || bank.name;
      paymentSourceDetails = bank.last4 ? `•••• ${bank.last4}` : bank.bankName || '';

      const previousBalance = Number(bank.balance || 0);
      const newBalance = Math.round((previousBalance + amount) * 100) / 100;

      const updatedBank: BankAccount = {
        ...bank,
        balance: newBalance,
        updatedAt: now,
        lastUpdated: now,
      };

      const balanceHist: BalanceHistoryRecord = {
        id: generateId('hist'),
        entityType: 'bank',
        entityId: bank.id,
        entityName: bank.name,
        previousBalance,
        newBalance,
        changeAmount: amount, // Positive inflow
        notes: input.description ? `Income: ${input.description}` : `Income: ${subcategory.name}`,
        timestamp: now,
      };

      const transaction: CashflowTransaction = {
        id: transactionId,
        type: 'INCOME',
        categoryId: category.id,
        categoryName: category.name,
        subcategoryId: subcategory.id,
        subcategoryName: subcategory.name,
        amount,
        date: input.date,
        paymentSourceType: 'bank',
        paymentSourceId: bank.id,
        paymentSourceName,
        paymentSourceDetails,
        merchant: input.description?.trim() || undefined,
        description: input.description?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
        recurringCommitmentId: input.recurringCommitmentId,
        financialCalendarEventId: input.financialCalendarEventId,
        scheduledEventId: input.scheduledEventId,
        occurrenceDate: input.occurrenceDate,
        goalContributionDetails: input.goalContributionDetails,
        createdAt: now,
        updatedAt: now,
      };

      await db.transaction('rw', [db.bankAccounts, cfTable, db.balanceHistory, db.auditEvents], async () => {
        await db.bankAccounts.put(updatedBank);
        await cfTable.add(transaction);
        await db.balanceHistory.add(balanceHist);
        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'BALANCE_UPDATED',
          entityType: 'bank',
          entityId: bank.id,
          entityName: bank.name,
          timestamp: now,
          metadata: {
            cashflowTransactionId: transactionId,
            type: 'INCOME',
            amount,
            category: category.name,
            subcategory: subcategory.name,
            description: input.description,
            goalContributionDetails: input.goalContributionDetails,
          },
        });
      });

      return transaction;
    } else if (input.paymentSourceType === 'cash') {
      const cash = await db.cashHoldings.get(input.paymentSourceId);
      if (!cash || (cash.status !== 'active' && cash.status !== 'ACTIVE')) {
        throw new Error('Selected cash vault is invalid or inactive');
      }
      paymentSourceName = cash.displayName || cash.name;
      paymentSourceDetails = cash.location || 'Physical Cash';

      const previousBalance = Number(cash.balance || 0);
      const newBalance = Math.round((previousBalance + amount) * 100) / 100;

      const updatedCash: CashHoldingAccount = {
        ...cash,
        balance: newBalance,
        updatedAt: now,
        lastUpdated: now,
      };

      const balanceHist: BalanceHistoryRecord = {
        id: generateId('hist'),
        entityType: 'cash',
        entityId: cash.id,
        entityName: cash.name,
        previousBalance,
        newBalance,
        changeAmount: amount, // Positive inflow
        notes: input.description ? `Income: ${input.description}` : `Income: ${subcategory.name}`,
        timestamp: now,
      };

      const transaction: CashflowTransaction = {
        id: transactionId,
        type: 'INCOME',
        categoryId: category.id,
        categoryName: category.name,
        subcategoryId: subcategory.id,
        subcategoryName: subcategory.name,
        amount,
        date: input.date,
        paymentSourceType: 'cash',
        paymentSourceId: cash.id,
        paymentSourceName,
        paymentSourceDetails,
        merchant: input.description?.trim() || undefined,
        description: input.description?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
        recurringCommitmentId: input.recurringCommitmentId,
        financialCalendarEventId: input.financialCalendarEventId,
        scheduledEventId: input.scheduledEventId,
        occurrenceDate: input.occurrenceDate,
        goalContributionDetails: input.goalContributionDetails,
        createdAt: now,
        updatedAt: now,
      };

      await db.transaction('rw', [db.cashHoldings, cfTable, db.balanceHistory, db.auditEvents], async () => {
        await db.cashHoldings.put(updatedCash);
        await cfTable.add(transaction);
        await db.balanceHistory.add(balanceHist);
        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'BALANCE_UPDATED',
          entityType: 'cash',
          entityId: cash.id,
          entityName: cash.name,
          timestamp: now,
          metadata: {
            cashflowTransactionId: transactionId,
            type: 'INCOME',
            amount,
            category: category.name,
            subcategory: subcategory.name,
            description: input.description,
            goalContributionDetails: input.goalContributionDetails,
          },
        });
      });

      return transaction;
    } else if (input.paymentSourceType === 'wallet') {
      const wallet = await db.wallets.get(input.paymentSourceId);
      if (!wallet || (wallet.status !== 'active' && wallet.status !== 'ACTIVE')) {
        throw new Error('Selected digital wallet is invalid or inactive');
      }
      paymentSourceName = wallet.displayName || wallet.name;
      paymentSourceDetails = wallet.provider ? wallet.provider.toUpperCase() : 'Wallet';

      const previousBalance = Number(wallet.balance || 0);
      const newBalance = Math.round((previousBalance + amount) * 100) / 100;

      const updatedWallet: DigitalWallet = {
        ...wallet,
        balance: newBalance,
        updatedAt: now,
        lastUpdated: now,
      };

      const walletTx: WalletTransaction = {
        id: generateId('wtx'),
        walletId: wallet.id,
        type: 'BALANCE_ADJUSTMENT',
        amount,
        direction: 'in', // Inflow
        previousBalance,
        newBalance,
        reason: input.description ? `Income: ${input.description}` : `Income: ${subcategory.name}`,
        date: input.date,
        createdAt: now,
      };

      const balanceHist: BalanceHistoryRecord = {
        id: generateId('hist'),
        entityType: 'wallet',
        entityId: wallet.id,
        entityName: wallet.name,
        previousBalance,
        newBalance,
        changeAmount: amount, // Positive inflow
        notes: input.description ? `Income: ${input.description}` : `Income: ${subcategory.name}`,
        timestamp: now,
      };

      const transaction: CashflowTransaction = {
        id: transactionId,
        type: 'INCOME',
        categoryId: category.id,
        categoryName: category.name,
        subcategoryId: subcategory.id,
        subcategoryName: subcategory.name,
        amount,
        date: input.date,
        paymentSourceType: 'wallet',
        paymentSourceId: wallet.id,
        paymentSourceName,
        paymentSourceDetails,
        merchant: input.description?.trim() || undefined,
        description: input.description?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
        recurringCommitmentId: input.recurringCommitmentId,
        financialCalendarEventId: input.financialCalendarEventId,
        scheduledEventId: input.scheduledEventId,
        occurrenceDate: input.occurrenceDate,
        goalContributionDetails: input.goalContributionDetails,
        createdAt: now,
        updatedAt: now,
      };

      await db.transaction('rw', [db.wallets, db.walletTransactions, cfTable, db.balanceHistory, db.auditEvents], async () => {
        await db.wallets.put(updatedWallet);
        await db.walletTransactions.add(walletTx);
        await cfTable.add(transaction);
        await db.balanceHistory.add(balanceHist);
        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'WALLET_BALANCE_UPDATED',
          entityType: 'wallet',
          entityId: wallet.id,
          entityName: wallet.name,
          timestamp: now,
          metadata: {
            cashflowTransactionId: transactionId,
            type: 'INCOME',
            amount,
            category: category.name,
            subcategory: subcategory.name,
            description: input.description,
            goalContributionDetails: input.goalContributionDetails,
          },
        });
      });

      return transaction;
    } else {
      throw new Error(`Unsupported destination account type: ${input.paymentSourceType}`);
    }
  }

  /**
   * Cashflow Transfer Money (Task 9)
   * Moves money between own financial accounts (Bank, Cash, Wallet).
   * Credit Cards are strictly disallowed.
   * Atomically updates source and destination balances, creates InternalTransferRecord,
   * creates BalanceHistory records, creates AuditEvent, and creates linked CashflowTransaction.
   * Pure money movement: Income, Expenses, Surplus, and Net Worth remain UNCHANGED.
   */
  async executeCashflowTransfer(input: CreateTransferTransactionInput): Promise<{
    transfer: InternalTransferRecord;
    cashflowTransaction: CashflowTransaction;
  }> {
    const { fromEntityType, fromEntityId, toEntityType, toEntityId, amount, date, notes } = input;

    const numAmount = Number(amount);
    if (!numAmount || isNaN(numAmount) || numAmount <= 0) {
      throw new Error('Transfer amount must be greater than ₹0');
    }

    if (fromEntityType === toEntityType && fromEntityId === toEntityId) {
      throw new Error('Source and destination accounts cannot be identical');
    }

    const validTypes = ['bank', 'cash', 'wallet'];
    if (!validTypes.includes(fromEntityType) || !validTypes.includes(toEntityType)) {
      throw new Error('Credit Cards cannot be used as transfer sources or destinations. Use Pay Card for credit card settlements.');
    }

    const now = new Date().toISOString();
    const txDate = date || now.split('T')[0];

    // MM-01: Strictly balance-neutral TRACKING_ONLY transfer (no balance or InternalTransferRecord mutations)
    if (input.balanceImpactMode === 'TRACKING_ONLY') {
      const cfTable = db.cashflowTransactions || db.table('cashflowTransactions');
      const trackingTx: CashflowTransaction = {
        id: generateId('ctx'),
        type: 'TRANSFER',
        categoryId: 'cat_transfer',
        categoryName: 'Transfer',
        subcategoryId: 'sub_transfer',
        subcategoryName: `${fromEntityType.toUpperCase()} → ${toEntityType.toUpperCase()}`,
        amount: Math.round(numAmount * 100) / 100,
        date: txDate,
        paymentSourceType: fromEntityType,
        paymentSourceId: fromEntityId,
        paymentSourceName: `${fromEntityType.toUpperCase()} Account`,
        paymentSourceDetails: 'Tracking Only (No balance impact)',
        destinationType: toEntityType,
        destinationId: toEntityId,
        destinationName: `${toEntityType.toUpperCase()} Account`,
        destinationDetails: 'Tracking Only (No balance impact)',
        description: `Transfer (Tracking Only)`,
        notes: notes?.trim() || undefined,
        balanceImpactMode: 'TRACKING_ONLY',
        source: 'AFINITY_NATIVE',
        reportingCategory: 'transfer',
        createdAt: now,
        updatedAt: now,
      };
      const transferStub: InternalTransferRecord = {
        id: generateId('trf_track'),
        fromEntityType,
        fromEntityId,
        fromEntityName: trackingTx.paymentSourceName || fromEntityId,
        toEntityType,
        toEntityId,
        toEntityName: trackingTx.destinationName || toEntityId,
        amount: trackingTx.amount,
        timestamp: now,
        transferType: `${fromEntityType}_to_${toEntityType}` as any,
        notes: `[TRACKING ONLY] ${notes || 'No balance impact'}`,
      };
      await db.transaction('rw', [cfTable, db.auditEvents], async () => {
        await cfTable.add(trackingTx);
        await db.auditEvents.add({
          id: generateId('audit'),
          type: 'CASHFLOW_TRANSFER',
          entityType: 'cashflow_tracking',
          entityId: trackingTx.id,
          timestamp: now,
          metadata: {
            amount: trackingTx.amount,
            balanceImpactMode: 'TRACKING_ONLY',
            fromEntityId,
            toEntityId,
          },
        });
      });
      return { transfer: transferStub, cashflowTransaction: trackingTx };
    }

    // 1. Source Account Resolution & Balance Validation
    let fromName = '';
    let fromBalance = 0;
    let updatedFromBank: BankAccount | undefined;
    let updatedFromCash: CashHoldingAccount | undefined;
    let updatedFromWallet: DigitalWallet | undefined;

    if (fromEntityType === 'bank') {
      const bank = await db.bankAccounts.get(fromEntityId);
      if (!bank || bank.status === 'archived' || bank.status === 'closed') {
        throw new Error('Active source bank account not found');
      }
      fromName = bank.name;
      fromBalance = Number(bank.balance || 0);
      const overdraftLimit = Number(bank.overdraftLimit || 0);
      if (!bank.allowNegativeBalance && fromBalance - numAmount < -overdraftLimit) {
        throw new Error(
          `Insufficient funds in bank account ${bank.name}. Available balance: ₹${(fromBalance + overdraftLimit).toLocaleString('en-IN')}`
        );
      }
      const newBalance = Math.round((fromBalance - numAmount) * 100) / 100;
      updatedFromBank = {
        ...bank,
        balance: newBalance,
        updatedAt: now,
        lastUpdated: now,
      };
    } else if (fromEntityType === 'cash') {
      const cash = await db.cashHoldings.get(fromEntityId);
      if (!cash || cash.status === 'archived' || cash.status === 'closed') {
        throw new Error('Active source cash vault not found');
      }
      fromName = cash.displayName || cash.name;
      fromBalance = Number(cash.balance || 0);
      if (fromBalance - numAmount < 0) {
        throw new Error(
          `Insufficient cash in vault ${fromName}. Available balance: ₹${fromBalance.toLocaleString('en-IN')}`
        );
      }
      const newBalance = Math.round((fromBalance - numAmount) * 100) / 100;
      updatedFromCash = {
        ...cash,
        balance: newBalance,
        updatedAt: now,
        lastUpdated: now,
      };
    } else if (fromEntityType === 'wallet') {
      const wallet = await db.wallets.get(fromEntityId);
      if (!wallet || wallet.status === 'archived' || wallet.status === 'closed') {
        throw new Error('Active source digital wallet not found');
      }
      fromName = wallet.name;
      fromBalance = Number(wallet.balance || 0);
      if (fromBalance - numAmount < 0) {
        throw new Error(
          `Insufficient balance in wallet ${wallet.name}. Available balance: ₹${fromBalance.toLocaleString('en-IN')}`
        );
      }
      const newBalance = Math.round((fromBalance - numAmount) * 100) / 100;
      updatedFromWallet = {
        ...wallet,
        balance: newBalance,
        updatedAt: now,
      };
    }

    // 2. Destination Account Resolution
    let toName = '';
    let toBalance = 0;
    let updatedToBank: BankAccount | undefined;
    let updatedToCash: CashHoldingAccount | undefined;
    let updatedToWallet: DigitalWallet | undefined;

    if (toEntityType === 'bank') {
      const bank = await db.bankAccounts.get(toEntityId);
      if (!bank || bank.status === 'archived' || bank.status === 'closed') {
        throw new Error('Active destination bank account not found');
      }
      toName = bank.name;
      toBalance = Number(bank.balance || 0);
      const newBalance = Math.round((toBalance + numAmount) * 100) / 100;
      updatedToBank = {
        ...bank,
        balance: newBalance,
        updatedAt: now,
        lastUpdated: now,
      };
    } else if (toEntityType === 'cash') {
      const cash = await db.cashHoldings.get(toEntityId);
      if (!cash || cash.status === 'archived' || cash.status === 'closed') {
        throw new Error('Active destination cash vault not found');
      }
      toName = cash.displayName || cash.name;
      toBalance = Number(cash.balance || 0);
      const newBalance = Math.round((toBalance + numAmount) * 100) / 100;
      updatedToCash = {
        ...cash,
        balance: newBalance,
        updatedAt: now,
        lastUpdated: now,
      };
    } else if (toEntityType === 'wallet') {
      const wallet = await db.wallets.get(toEntityId);
      if (!wallet || wallet.status === 'archived' || wallet.status === 'closed') {
        throw new Error('Active destination digital wallet not found');
      }
      toName = wallet.name;
      toBalance = Number(wallet.balance || 0);
      const newBalance = Math.round((toBalance + numAmount) * 100) / 100;
      updatedToWallet = {
        ...wallet,
        balance: newBalance,
        updatedAt: now,
      };
    }

    // 3. Balance History Records
    const historyRecords: BalanceHistoryRecord[] = [
      {
        id: generateId('hist'),
        entityType: fromEntityType,
        entityId: fromEntityId,
        entityName: fromName,
        previousBalance: fromBalance,
        newBalance: Math.round((fromBalance - numAmount) * 100) / 100,
        changeAmount: -numAmount,
        timestamp: now,
        notes: notes || `Transfer to ${toName}`,
      },
      {
        id: generateId('hist'),
        entityType: toEntityType,
        entityId: toEntityId,
        entityName: toName,
        previousBalance: toBalance,
        newBalance: Math.round((toBalance + numAmount) * 100) / 100,
        changeAmount: numAmount,
        timestamp: now,
        notes: notes || `Transfer from ${fromName}`,
      },
    ];

    // 4. Internal Transfer Record
    const transferTypeMap: Record<string, string> = {
      'bank_to_bank': 'bank_to_bank',
      'bank_to_cash': 'bank_to_cash',
      'cash_to_bank': 'cash_to_bank',
      'bank_to_wallet': 'bank_to_wallet',
      'wallet_to_bank': 'wallet_to_bank',
      'wallet_to_wallet': 'wallet_to_wallet',
      'cash_to_wallet': 'cash_to_wallet',
      'wallet_to_cash': 'wallet_to_cash',
    };
    const transferTypeKey = `${fromEntityType}_to_${toEntityType}`;
    const transferRecord: InternalTransferRecord = {
      id: generateId('trf'),
      fromEntityType,
      fromEntityId,
      fromEntityName: fromName,
      toEntityType,
      toEntityId,
      toEntityName: toName,
      amount: numAmount,
      timestamp: now,
      transferType: (transferTypeMap[transferTypeKey] || transferTypeKey) as any,
      notes: notes || `Internal Transfer: ${fromName} → ${toName}`,
    };

    // 5. Cashflow Transaction
    const cashflowTx: CashflowTransaction = {
      id: generateId('ctx'),
      type: 'TRANSFER',
      categoryId: 'cat_transfer',
      categoryName: 'Transfer',
      subcategoryId: 'sub_transfer',
      subcategoryName: `${fromName} → ${toName}`,
      amount: numAmount,
      date: txDate,
      paymentSourceType: fromEntityType as CashflowPaymentSourceType,
      paymentSourceId: fromEntityId,
      paymentSourceName: fromName,
      paymentSourceDetails: `${fromEntityType.toUpperCase()}: ${fromName}`,
      destinationType: toEntityType as CashflowPaymentSourceType,
      destinationId: toEntityId,
      destinationName: toName,
      destinationDetails: `${toEntityType.toUpperCase()}: ${toName}`,
      description: `${fromName} → ${toName}`,
      notes: notes?.trim() || undefined,
      linkedTransferId: transferRecord.id,
      recurringCommitmentId: input.recurringCommitmentId,
      financialCalendarEventId: input.financialCalendarEventId,
      scheduledEventId: input.scheduledEventId,
      occurrenceDate: input.occurrenceDate,
      createdAt: now,
      updatedAt: now,
    };

    // 6. Audit Event
    const auditRecord: AuditEvent = {
      id: generateId('audit'),
      type: 'CASHFLOW_TRANSFER',
      entityType: fromEntityType,
      entityId: fromEntityId,
      entityName: fromName,
      timestamp: now,
      metadata: {
        amount: numAmount,
        fromEntityType,
        fromEntityId,
        fromName,
        toEntityType,
        toEntityId,
        toName,
        notes,
        date: txDate,
        transferId: transferRecord.id,
        cashflowTxId: cashflowTx.id,
      },
    };

    // 7. Optional Wallet Transactions
    let fromWalletTx: WalletTransaction | undefined;
    let toWalletTx: WalletTransaction | undefined;

    if (updatedFromWallet) {
      fromWalletTx = {
        id: generateId('wtx'),
        walletId: fromEntityId,
        type: 'TRANSFER',
        amount: numAmount,
        direction: 'out',
        previousBalance: fromBalance,
        newBalance: updatedFromWallet.balance,
        date: txDate,
        reason: notes || `Transfer to ${toName}`,
        createdAt: now,
      };
    }

    if (updatedToWallet) {
      toWalletTx = {
        id: generateId('wtx'),
        walletId: toEntityId,
        type: 'TRANSFER',
        amount: numAmount,
        direction: 'in',
        previousBalance: toBalance,
        newBalance: updatedToWallet.balance,
        date: txDate,
        reason: notes || `Transfer from ${fromName}`,
        createdAt: now,
      };
    }

    // 8. Atomic Dexie Transaction
    const cfTable = db.cashflowTransactions || db.table('cashflowTransactions');
    await db.transaction(
      'rw',
      [
        db.bankAccounts,
        db.cashHoldings,
        db.wallets,
        db.walletTransactions,
        db.transfers,
        db.balanceHistory,
        db.auditEvents,
        cfTable,
      ],
      async () => {
        if (updatedFromBank) await db.bankAccounts.put(updatedFromBank);
        if (updatedFromCash) await db.cashHoldings.put(updatedFromCash);
        if (updatedFromWallet) await db.wallets.put(updatedFromWallet);

        if (updatedToBank) await db.bankAccounts.put(updatedToBank);
        if (updatedToCash) await db.cashHoldings.put(updatedToCash);
        if (updatedToWallet) await db.wallets.put(updatedToWallet);

        if (fromWalletTx) await db.walletTransactions.add(fromWalletTx);
        if (toWalletTx) await db.walletTransactions.add(toWalletTx);

        await db.transfers.add(transferRecord);
        await db.balanceHistory.bulkAdd(historyRecords);
        await db.auditEvents.add(auditRecord);
        await cfTable.add(cashflowTx);
      }
    );

    return {
      transfer: transferRecord,
      cashflowTransaction: cashflowTx,
    };
  }

  /**
   * MM-01: Safe edit for TRACKING_ONLY Cashflow transactions.
   * Strictly refuses to modify LINKED_ACCOUNTING records and never touches any balance.
   */
  async updateTrackingOnlyTransaction(
    id: string,
    updates: Partial<Pick<CashflowTransaction, 'amount' | 'date' | 'merchant' | 'description' | 'notes' | 'categoryId' | 'categoryName' | 'subcategoryId' | 'subcategoryName'>>
  ): Promise<CashflowTransaction> {
    assertVaultWritable('update tracking-only transaction');
    const cfTable = db.cashflowTransactions || db.table('cashflowTransactions');
    const existing = await cfTable.get(id);
    if (!existing) throw new Error('Transaction not found');
    if (existing.balanceImpactMode !== 'TRACKING_ONLY') {
      throw new Error('Only Tracking-Only transactions can be edited without balance reversal.');
    }
    if (updates.amount !== undefined) {
      const amt = Number(updates.amount);
      if (!Number.isFinite(amt) || amt <= 0) {
        throw new Error('Amount must be greater than ₹0');
      }
      updates.amount = Math.round(amt * 100) / 100;
    }
    const now = new Date().toISOString();
    const updated: CashflowTransaction = {
      ...existing,
      ...updates,
      balanceImpactMode: 'TRACKING_ONLY',
      updatedAt: now,
    };
    await db.transaction('rw', [cfTable, db.auditEvents], async () => {
      await cfTable.put(updated);
      await db.auditEvents.add({
        id: generateId('audit'),
        type: 'ACCOUNT_UPDATED',
        entityType: 'cashflow_tracking',
        entityId: id,
        timestamp: now,
        metadata: { action: 'update', balanceImpactMode: 'TRACKING_ONLY' },
      });
    });
    return updated;
  }

  /**
   * MM-01: Safe delete for TRACKING_ONLY Cashflow transactions.
   * Strictly refuses to delete LINKED_ACCOUNTING records and never touches any balance.
   */
  async deleteTrackingOnlyTransaction(id: string): Promise<void> {
    assertVaultWritable('delete tracking-only transaction');
    const cfTable = db.cashflowTransactions || db.table('cashflowTransactions');
    const existing = await cfTable.get(id);
    if (!existing) return;
    if (existing.balanceImpactMode !== 'TRACKING_ONLY') {
      throw new Error('Only Tracking-Only transactions can be deleted without balance reversal.');
    }
    const now = new Date().toISOString();
    await db.transaction('rw', [cfTable, db.auditEvents], async () => {
      await cfTable.delete(id);
      await db.auditEvents.add({
        id: generateId('audit'),
        type: 'ACCOUNT_DELETED',
        entityType: 'cashflow_tracking',
        entityId: id,
        timestamp: now,
        metadata: { action: 'delete', balanceImpactMode: 'TRACKING_ONLY', amount: existing.amount },
      });
    });
  }

  // ==================== TASK 14: CASHFLOW ↔ INVESTMENTS & SIP INTEGRATION ====================

  /**
   * Atomically records an Investment Contribution or SIP installment deduction.
   * 
   * ACCOUNTING INTEGRITY GUARANTEES:
   * 1. Pure Asset-to-Asset Capital Transfer:
   *    Liquid Assets (Bank/Cash/Wallet) −₹Amount → Investment Portfolio +₹Amount
   * 2. Net Worth Invariance: Net Worth impact is strictly ₹0 at the transaction event.
   * 3. Zero Consumption / Budget Impact: Excluded from living expenses, Net Cashflow, and Budgets.
   * 4. Audit & Double-Entry Safe: Records BalanceHistory, AuditEvent, and cross-referenced CashflowTransaction.
   */
  async recordInvestmentContribution(input: RecordInvestmentContributionInput): Promise<{
    cashflowTransaction: CashflowTransaction;
    holding: InvestmentHolding;
    sip?: SIPRecord;
  }> {
    const {
      sourceType,
      sourceId,
      investmentId,
      investmentName,
      investmentType,
      sipId,
      amount,
      date,
      notes,
      unitsPurchased,
      purchaseNav,
      recurringCommitmentId,
      financialCalendarEventId,
      scheduledEventId,
      occurrenceDate,
    } = input;

    const numAmount = Number(amount);
    if (!numAmount || isNaN(numAmount) || numAmount <= 0) {
      throw new Error('Investment contribution amount must be greater than ₹0');
    }

    const validTypes = ['bank', 'cash', 'wallet'];
    if (!validTypes.includes(sourceType)) {
      throw new Error('Invalid source account type. Must be bank, cash, or wallet.');
    }

    const now = new Date().toISOString();
    const txDate = date || now.split('T')[0];

    // 1. Source Account Validation & Balance Deduction
    let sourceName = '';
    let sourcePrevBalance = 0;
    let updatedBank: BankAccount | undefined;
    let updatedCash: CashHoldingAccount | undefined;
    let updatedWallet: DigitalWallet | undefined;

    if (sourceType === 'bank') {
      const bank = await db.bankAccounts.get(sourceId);
      if (!bank || bank.status === 'archived' || bank.status === 'closed') {
        throw new Error('Active source bank account not found');
      }
      sourceName = bank.name;
      sourcePrevBalance = Number(bank.balance || 0);
      const overdraftLimit = Number(bank.overdraftLimit || 0);
      if (!bank.allowNegativeBalance && sourcePrevBalance - numAmount < -overdraftLimit) {
        throw new Error(
          `Insufficient funds in bank account ${bank.name}. Available balance: ₹${(sourcePrevBalance + overdraftLimit).toLocaleString('en-IN')}`
        );
      }
      const newBalance = Math.round((sourcePrevBalance - numAmount) * 100) / 100;
      updatedBank = {
        ...bank,
        balance: newBalance,
        updatedAt: now,
        lastUpdated: now,
      };
    } else if (sourceType === 'cash') {
      const cash = await db.cashHoldings.get(sourceId);
      if (!cash || cash.status === 'archived' || cash.status === 'closed') {
        throw new Error('Active source cash holding account not found');
      }
      sourceName = cash.name;
      sourcePrevBalance = Number(cash.balance || 0);
      if (sourcePrevBalance - numAmount < 0) {
        throw new Error(
          `Insufficient funds in cash account ${cash.name}. Available balance: ₹${sourcePrevBalance.toLocaleString('en-IN')}`
        );
      }
      const newBalance = Math.round((sourcePrevBalance - numAmount) * 100) / 100;
      updatedCash = {
        ...cash,
        balance: newBalance,
        updatedAt: now,
        lastUpdated: now,
      };
    } else if (sourceType === 'wallet') {
      const wallet = await db.wallets.get(sourceId);
      if (!wallet || wallet.status === 'archived' || wallet.status === 'closed') {
        throw new Error('Active source digital wallet not found');
      }
      sourceName = wallet.name;
      sourcePrevBalance = Number(wallet.balance || 0);
      if (sourcePrevBalance - numAmount < 0) {
        throw new Error(
          `Insufficient funds in digital wallet ${wallet.name}. Available balance: ₹${sourcePrevBalance.toLocaleString('en-IN')}`
        );
      }
      const newBalance = Math.round((sourcePrevBalance - numAmount) * 100) / 100;
      updatedWallet = {
        ...wallet,
        balance: newBalance,
        updatedAt: now,
      };
    }

    // 2. Resolve Linked SIP (if applicable)
    let updatedSIP: SIPRecord | undefined;
    if (sipId) {
      const sip = await db.sips.get(sipId);
      if (sip) {
        updatedSIP = {
          ...sip,
          lastDeductionDate: txDate,
          updatedAt: now,
        };
      }
    }

    // 3. Resolve & Update Target Investment Holding
    let targetHolding: InvestmentHolding | undefined;
    const allHoldings = await db.investmentHoldings.toArray();

    if (investmentId) {
      targetHolding = allHoldings.find((h) => h.id === investmentId);
    } else if (updatedSIP?.holdingId) {
      targetHolding = allHoldings.find((h) => h.id === updatedSIP!.holdingId);
    } else if (updatedSIP) {
      targetHolding = allHoldings.find(
        (h) =>
          (updatedSIP!.schemeCode && h.schemeCode === updatedSIP!.schemeCode) ||
          h.name.toLowerCase() === updatedSIP!.fundName.toLowerCase()
      );
    } else if (investmentName) {
      targetHolding = allHoldings.find(
        (h) => h.name.toLowerCase() === investmentName.trim().toLowerCase()
      );
    }

    let holdingPrevVal = 0;
    let holdingNewVal = 0;
    let resultingHolding: InvestmentHolding;

    if (targetHolding) {
      holdingPrevVal = Number(targetHolding.currentValue || 0);
      const prevInvested = Number(targetHolding.investedAmount || 0);
      const prevQty = Number(targetHolding.quantity ?? targetHolding.unitsHeld ?? 0);
      const currPrice = Number(targetHolding.currentPrice || 0);

      let unitsAdded = 0;
      if (unitsPurchased !== undefined && Number(unitsPurchased) > 0) {
        unitsAdded = Number(unitsPurchased);
      } else if (purchaseNav !== undefined && Number(purchaseNav) > 0) {
        unitsAdded = Math.round((numAmount / Number(purchaseNav)) * 1000) / 1000;
      } else if (currPrice > 0) {
        unitsAdded = Math.round((numAmount / currPrice) * 1000) / 1000;
      }

      const newQty = prevQty + unitsAdded;
      const newInvestedAmount = Math.round((prevInvested + numAmount) * 100) / 100;
      holdingNewVal = Math.round((holdingPrevVal + numAmount) * 100) / 100;

      const newAvgBuy = newQty > 0 ? Math.round((newInvestedAmount / newQty) * 100) / 100 : (targetHolding.averageBuyPrice || 0);
      const unrealizedProfitLoss = Math.round((holdingNewVal - newInvestedAmount) * 100) / 100;
      const unrealizedProfitLossPercentage =
        newInvestedAmount > 0 ? Math.round((unrealizedProfitLoss / newInvestedAmount) * 10000) / 100 : 0;

      resultingHolding = {
        ...targetHolding,
        investedAmount: newInvestedAmount,
        currentValue: holdingNewVal,
        quantity: newQty,
        unitsHeld: newQty,
        averageBuyPrice: newAvgBuy,
        unrealizedProfitLoss,
        unrealizedProfitLossPercentage,
        updatedAt: now,
        lastUpdated: now,
      };

      if (updatedSIP && !updatedSIP.holdingId) {
        updatedSIP.holdingId = targetHolding.id;
      }
    } else {
      const resolvedName = investmentName?.trim() || updatedSIP?.fundName || 'Investment Holding';
      const resolvedAssetType = (investmentType as any) || 'MUTUAL_FUND';
      holdingPrevVal = 0;
      holdingNewVal = numAmount;

      const nav = purchaseNav && purchaseNav > 0 ? purchaseNav : 0;
      const qty = unitsPurchased || (nav > 0 ? Math.round((numAmount / nav) * 1000) / 1000 : 0);

      resultingHolding = {
        id: generateId('inv'),
        name: resolvedName,
        assetType: resolvedAssetType,
        type: resolvedAssetType,
        broker: updatedSIP?.platform || (sourceName.toLowerCase().includes('groww') ? 'Groww' : 'Direct'),
        platform: updatedSIP?.platform || (sourceName.toLowerCase().includes('groww') ? 'Groww' : 'Direct'),
        schemeCode: updatedSIP?.schemeCode,
        symbol: updatedSIP?.symbol,
        quantity: qty,
        unitsHeld: qty,
        averageBuyPrice: nav > 0 ? nav : 0,
        investedAmount: numAmount,
        currentPrice: nav > 0 ? nav : 0,
        currentValue: numAmount,
        unrealizedProfitLoss: 0,
        unrealizedProfitLossPercentage: 0,
        includeInNetWorth: true,
        status: 'active',
        createdAt: now,
        updatedAt: now,
        lastUpdated: now,
      };

      if (updatedSIP && !updatedSIP.holdingId) {
        updatedSIP.holdingId = resultingHolding.id;
      }
    }

    // 4. Create BalanceHistory records
    const historyRecords: BalanceHistoryRecord[] = [
      {
        id: generateId('hist'),
        entityType: sourceType,
        entityId: sourceId,
        entityName: sourceName,
        previousBalance: sourcePrevBalance,
        newBalance: Math.round((sourcePrevBalance - numAmount) * 100) / 100,
        changeAmount: -numAmount,
        timestamp: now,
        notes: notes || `Investment contribution to ${resultingHolding.name}`,
      },
      {
        id: generateId('hist'),
        entityType: 'investment',
        entityId: resultingHolding.id,
        entityName: resultingHolding.name,
        previousBalance: holdingPrevVal,
        newBalance: holdingNewVal,
        changeAmount: numAmount,
        timestamp: now,
        notes: notes || `Capital inflow from ${sourceName}`,
      },
    ];

    // 5. Create CashflowTransaction
    const cashflowTx: CashflowTransaction = {
      id: generateId('ctx'),
      type: 'INVESTMENT',
      categoryId: 'cat_investment',
      categoryName: 'Investments',
      subcategoryId: 'sub_investment_contribution',
      subcategoryName: resultingHolding.name,
      amount: numAmount,
      date: txDate,
      paymentSourceType: sourceType as CashflowPaymentSourceType,
      paymentSourceId: sourceId,
      paymentSourceName: sourceName,
      paymentSourceDetails: `${sourceType.toUpperCase()}: ${sourceName}`,
      destinationType: 'bank',
      destinationId: resultingHolding.id,
      destinationName: resultingHolding.name,
      destinationDetails: `Investment Holding: ${resultingHolding.name} (${resultingHolding.assetType || 'Asset'})`,
      description: updatedSIP ? `SIP: ${resultingHolding.name}` : `Investment: ${resultingHolding.name}`,
      notes: notes?.trim() || undefined,
      investmentDetails: {
        investmentId: resultingHolding.id,
        investmentName: resultingHolding.name,
        investmentType: String(resultingHolding.assetType || 'MUTUAL_FUND'),
        sipId,
        amount: numAmount,
        unitsPurchased,
        purchaseNav,
      },
      recurringCommitmentId: recurringCommitmentId || (sipId ? `rc_sip_${sipId}` : undefined),
      financialCalendarEventId,
      scheduledEventId: scheduledEventId || (sipId ? `rc_sip_${sipId}_${txDate}` : undefined),
      occurrenceDate: occurrenceDate || txDate,
      createdAt: now,
      updatedAt: now,
    };

    // 6. Create AuditEvent
    const auditRecord: AuditEvent = {
      id: generateId('audit'),
      type: 'INVESTMENT_CONTRIBUTION',
      entityType: sourceType,
      entityId: sourceId,
      entityName: sourceName,
      timestamp: now,
      metadata: {
        amount: numAmount,
        sourceType,
        sourceId,
        sourceName,
        investmentId: resultingHolding.id,
        investmentName: resultingHolding.name,
        investmentType: resultingHolding.assetType,
        sipId,
        cashflowTxId: cashflowTx.id,
        date: txDate,
        notes,
        unitsPurchased,
        purchaseNav,
      },
    };

    // 7. Optional Wallet Transaction
    let walletTx: WalletTransaction | undefined;
    if (updatedWallet) {
      walletTx = {
        id: generateId('wtx'),
        walletId: sourceId,
        type: 'TRANSFER',
        amount: numAmount,
        direction: 'out',
        previousBalance: sourcePrevBalance,
        newBalance: updatedWallet.balance,
        date: txDate,
        reason: notes || `Investment contribution to ${resultingHolding.name}`,
        createdAt: now,
      };
    }

    // 8. Atomic Dexie Transaction
    const cfTable = db.cashflowTransactions || db.table('cashflowTransactions');
    await db.transaction(
      'rw',
      [
        db.bankAccounts,
        db.cashHoldings,
        db.wallets,
        db.walletTransactions,
        db.investmentHoldings,
        db.sips,
        db.balanceHistory,
        db.auditEvents,
        cfTable,
      ],
      async () => {
        if (updatedBank) await db.bankAccounts.put(updatedBank);
        if (updatedCash) await db.cashHoldings.put(updatedCash);
        if (updatedWallet) await db.wallets.put(updatedWallet);
        if (walletTx) await db.walletTransactions.add(walletTx);

        await db.investmentHoldings.put(resultingHolding);
        if (updatedSIP) await db.sips.put(updatedSIP);

        await db.balanceHistory.bulkAdd(historyRecords);
        await db.auditEvents.add(auditRecord);
        await cfTable.add(cashflowTx);
      }
    );

    return {
      cashflowTransaction: cashflowTx,
      holding: resultingHolding,
      sip: updatedSIP,
    };
  }

  // ==================== USER SETTINGS ====================

  async getSettings(): Promise<UserSettings> {
    const settings = await db.settings.get('user_settings');
    return settings || DEFAULT_USER_SETTINGS;
  }

  async updateSettings(updates: Partial<UserSettings>): Promise<UserSettings> {
    assertVaultWritable('settings update');
    const current = await this.getSettings();
    const updated: UserSettings = {
      ...current,
      ...updates,
    };
    await db.settings.put(updated);
    return updated;
  }

  // ==================== BACKUP EXPORT & IMPORT (Hardened Disaster Recovery) ====================

  async exportAllData(options?: { recordAudit?: boolean }): Promise<ExportedBackupData> {
    const { createHardenedBackup } = await import('./backupRestoreService');
    const { backup } = await createHardenedBackup(options);
    return backup;
  }

  async importAllData(
    backup: ExportedBackupData,
    options?: { fileSizeBytes?: number; isPartialImport?: boolean }
  ): Promise<boolean> {
    const { executeAtomicRestore } = await import('./backupRestoreService');
    const result = await executeAtomicRestore(backup, options);
    return result.success;
  }

  async recordRecurringSkip(occurrenceId: string, reason?: string): Promise<UserSettings> {
    const currentSettings = await this.getSettings();
    const skipped = { ...(currentSettings.skippedOccurrences || {}) };
    const now = new Date().toISOString();
    skipped[occurrenceId] = {
      skippedAt: now,
      reason: reason || 'Occurrence skipped by user',
    };

    const updated = await this.updateSettings({ skippedOccurrences: skipped });

    await db.auditEvents.add({
      id: generateId('audit'),
      type: 'RECURRING_COMMITMENT_SKIPPED',
      entityType: 'recurring_commitment',
      entityId: occurrenceId,
      entityName: 'Scheduled Event Skipped',
      timestamp: now,
      metadata: { occurrenceId, reason: reason || 'Occurrence skipped by user' },
    });

    return updated;
  }

  async unskipRecurringOccurrence(occurrenceId: string): Promise<UserSettings> {
    const currentSettings = await this.getSettings();
    const skipped = { ...(currentSettings.skippedOccurrences || {}) };
    delete skipped[occurrenceId];

    const updated = await this.updateSettings({ skippedOccurrences: skipped });
    return updated;
  }
}

const EXCLUSIVE_VAULT_METHODS = new Set<string>([
  'clearAllData',
  'resetToDemoData',
  'resetAndSeedSmartSplitTestData',
]);

const COORDINATED_WRITE_METHODS = new Set<string>([
  'createBank',
  'updateBank',
  'archiveBank',
  'createBankAccount',
  'updateBankAccount',
  'updateBankAccountBalance',
  'logBankAccountAverageBalance',
  'createFixedDeposit',
  'updateFixedDeposit',
  'matureOrWithdrawFD',
  'renewFD',
  'archiveFixedDeposit',
  'restoreFixedDeposit',
  'deleteFixedDeposit',
  'transferBankToBank',
  'withdrawBankToCash',
  'transferCashToBank',
  'transferBankToWallet',
  'transferWalletToBank',
  'transferWalletToWallet',
  'transferCashToWallet',
  'transferWalletToCash',
  'createCashHolding',
  'updateCashHolding',
  'updateCashDenominations',
  'transferCashBetweenVaults',
  'archiveCashHolding',
  'restoreCashHolding',
  'deleteCashHolding',
  'createWallet',
  'updateWallet',
  'updateWalletBalance',
  'addCashbackCredit',
  'recordWalletSpend',
  'recordCashbackEarned',
  'recordCashbackUsed',
  'recordCashbackAdjustment',
  'archiveWallet',
  'restoreWallet',
  'deleteWallet',
  'createWalletTransaction',
  'createCreditCard',
  'updateCreditCard',
  'updateCreditCardOutstanding',
  'archiveCreditCard',
  'restoreCreditCard',
  'deleteCreditCard',
  'recordCreditCardPayment',
  'deleteCreditCardPayment',
  'createCreditLimitGroup',
  'updateCreditLimitGroup',
  'archiveCreditLimitGroup',
  'deleteCreditLimitGroup',
  'createInvestmentHolding',
  'createInvestment',
  'updateInvestmentHolding',
  'updateInvestment',
  'updateInvestmentPrice',
  'archiveInvestmentHolding',
  'archiveInvestment',
  'restoreInvestmentHolding',
  'restoreInvestment',
  'deleteInvestmentHolding',
  'deleteInvestment',
  'createIPOApplication',
  'updateIPOApplication',
  'archiveIPOApplication',
  'restoreIPOApplication',
  'deleteIPOApplication',
  'createKhatabookEntry',
  'updateKhatabookEntry',
  'archiveKhatabookEntry',
  'deleteKhatabookEntry',
  'restoreKhatabookEntry',
  'settleKhatabookEntry',
  'createSnapshot',
  'createFinancialSnapshot',
  'updateSnapshot',
  'saveOrUpdateDailySnapshot',
  'ensureMonthlySnapshot',
  'deleteSnapshot',
  'createSIP',
  'updateSIP',
  'toggleSIPStatus',
  'deleteSIP',
  'createCategory',
  'updateCategory',
  'archiveCategory',
  'restoreCategory',
  'reorderCategories',
  'createSubcategory',
  'updateSubcategory',
  'archiveSubcategory',
  'restoreSubcategory',
  'reorderSubcategories',
  'addCashflowExpense',
  'recordExpenseRefund',
  'addCashflowIncome',
  'executeCashflowTransfer',
  'updateTrackingOnlyTransaction',
  'deleteTrackingOnlyTransaction',
  'recordInvestmentContribution',
  'updateSettings',
  'recordRecurringSkip',
  'unskipRecurringOccurrence',
]);

const rawRepository = new RepositoryService();

export const repository: RepositoryService = new Proxy(rawRepository, {
  get(target, prop) {
    const value = Reflect.get(target, prop, target);
    if (typeof value !== 'function' || typeof prop !== 'string') {
      return value;
    }
    if (EXCLUSIVE_VAULT_METHODS.has(prop)) {
      return async (...args: unknown[]) => {
        assertVaultWritable(prop);
        return await runWithVaultMutationLock(prop, () => value.apply(target, args));
      };
    }
    if (COORDINATED_WRITE_METHODS.has(prop)) {
      return (...args: unknown[]) =>
        runWithVaultWriteLock(prop, () => value.apply(target, args));
    }
    return value.bind(target);
  },
});
