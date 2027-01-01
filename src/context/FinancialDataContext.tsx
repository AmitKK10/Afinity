/**
 * Afinity Centralized Financial Data Context & State Management
 * Connects UI directly to Repository / IndexedDB with optimistic reactivity.
 */

import React, { createContext, useContext, useEffect, useState, useMemo, useCallback, useRef } from 'react';
import {
  Bank,
  BankAccount,
  BankAverageBalanceRecord,
  FixedDepositAccount,
  CashHoldingAccount,
  DigitalWallet,
  CreditCard,
  CreditLimitGroup,
  CreditCardPayment,
  CreditCardPaymentMethod,
  InvestmentHolding,
  IPOApplication,
  KhatabookEntry,
  SIPRecord,
  AddSIPInput,
  UpdateSIPInput,
  SIPSafetyReport,
  InternalTransferRecord,
  FinancialSnapshot,
  BalanceHistoryRecord,
  AuditEvent,
  UserSettings,
  PortfolioSummary,
  CashDenomination,
  ExportedBackupData,
  WalletTransaction,
  CashbackSource,
  CashbackType,
  InvestmentPriceRefreshFrequency,
  PortfolioPriceRefreshSummary,
  KhatabookSummary,
  SettleKhatabookParams,
  KhatabookSettlementResult,
  ComparisonPeriod,
  NetWorthComparisonResult,
  MonthOverMonthComparison,
  SnapshotLabel,
  SnapshotType,
  TransactionCategory,
  TransactionCategoryType,
  CreateCategoryInput,
  UpdateCategoryInput,
  CreateSubcategoryInput,
  UpdateSubcategoryInput,
  CashflowTransaction,
  CreateExpenseTransactionInput,
  CreateIncomeTransactionInput,
  RecordExpenseRefundInput,
  CreateTransferTransactionInput,
  RecurringCommitment,
  CategoryBudget,
  FinancialGoal,
  RecordInvestmentContributionInput,
} from '../types';
import { repository } from '../services/repository';
import { marketPriceService } from '../services/marketPrice/marketPriceService';
import { sipSafetyService } from '../services/sipSafetyService';
import { getEffectiveRecurringCommitments } from '../services/recurringCommitmentsService';
import { getEffectiveCategoryBudgets, DEFAULT_CATEGORY_BUDGETS } from '../services/budgetService';
import { getEffectiveFinancialGoals, DEFAULT_FINANCIAL_GOALS } from '../services/goalService';
import {
  calculateTotalAssets,
  calculateTotalLiabilities,
  calculateNetWorth,
  calculateLiquidAssets,
  generatePortfolioSummary,
  calculateBankPosition,
  BankPositionSummary,
  calculateWalletPosition,
  WalletPositionSummary,
  calculateCashbackSummary,
  CashbackSummary,
  calculateCreditPositionSummary,
  CreditPositionSummary,
  calculateKhatabookSummary,
  calculateKhatabookNetPosition,
  createSnapshotDataFromInput,
  compareNetWorthWithPeriod,
  compareMonthOverMonth,
} from '../services/calculations';
import {
  applyAppearanceToDocument,
  persistAppearanceToStorage,
  readStoredAppearance,
  sanitizeAppearancePreferences,
  APPEARANCE_STORAGE_KEY,
  THEME_CHANGE_EVENT,
  APPEARANCE_CHANGE_EVENT,
  getLegacyThemeMode,
} from '../services/themeEngine';
import { setGlobalDisplayPreferences } from '../utils/formatters';
import { subscribeVaultSyncEvents } from '../utils/appSafety';

interface FinancialDataContextType {
  isLoading: boolean;
  loadError: string | null;
  retryInitialLoad: () => Promise<void>;
  isOffline: boolean;
  lastSyncedAt: Date | null;
  isSyncing: boolean;
  // Raw and active entity arrays
  banks: Bank[];
  bankAccounts: BankAccount[];
  fixedDeposits: FixedDepositAccount[];
  cashHoldings: CashHoldingAccount[];
  wallets: DigitalWallet[];
  creditCards: CreditCard[];
  creditLimitGroups: CreditLimitGroup[];
  investments: InvestmentHolding[];
  ipoApplications: IPOApplication[];
  khatabookEntries: KhatabookEntry[];
  sips: SIPRecord[];
  activeSIPs: SIPRecord[];
  stoppedSIPs: SIPRecord[];
  sipSafetyReport: SIPSafetyReport;
  transfers: InternalTransferRecord[];
  snapshots: FinancialSnapshot[];
  balanceHistory: BalanceHistoryRecord[];
  walletTransactions: WalletTransaction[];
  auditEvents: AuditEvent[];
  settings: UserSettings;

  // Real-time derived aggregations
  portfolioSummary: PortfolioSummary;
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  liquidAssets: number;
  bankPosition: BankPositionSummary;
  walletPosition: WalletPositionSummary;
  cashbackSummary: CashbackSummary;
  creditPosition: CreditPositionSummary;
  khatabookSummary: KhatabookSummary;
  khatabookNetPosition: number;

  // Step 9A: Comparison & Historical Analysis
  monthOverMonthComparison: MonthOverMonthComparison;
  getComparisonForPeriod: (period: ComparisonPeriod) => NetWorthComparisonResult;

  // Money Manager Categories (Step 11A)
  transactionCategories: TransactionCategory[];
  expenseCategories: TransactionCategory[];
  incomeCategories: TransactionCategory[];
  refreshCategories: () => Promise<void>;
  createCategory: (input: CreateCategoryInput) => Promise<TransactionCategory>;
  updateCategory: (id: string, updates: UpdateCategoryInput) => Promise<TransactionCategory>;
  archiveCategory: (id: string) => Promise<void>;
  restoreCategory: (id: string) => Promise<void>;
  reorderCategories: (orderedIds: string[]) => Promise<void>;
  createSubcategory: (categoryId: string, input: CreateSubcategoryInput) => Promise<TransactionCategory>;
  updateSubcategory: (categoryId: string, subcategoryId: string, updates: UpdateSubcategoryInput) => Promise<TransactionCategory>;
  archiveSubcategory: (categoryId: string, subcategoryId: string) => Promise<void>;
  restoreSubcategory: (categoryId: string, subcategoryId: string) => Promise<void>;
  reorderSubcategories: (categoryId: string, orderedSubcategoryIds: string[]) => Promise<void>;

  // Cashflow Transactions (Task 3 & 4)
  cashflowTransactions: CashflowTransaction[];
  refreshCashflowTransactions: () => Promise<void>;
  addExpenseTransaction: (input: CreateExpenseTransactionInput) => Promise<CashflowTransaction>;
  addIncomeTransaction: (input: CreateIncomeTransactionInput) => Promise<CashflowTransaction>;
  recordExpenseRefund: (input: RecordExpenseRefundInput) => Promise<CashflowTransaction>;
  executeCashflowTransfer: (input: CreateTransferTransactionInput) => Promise<{ transfer: InternalTransferRecord; cashflowTransaction: CashflowTransaction }>;
  recordInvestmentContribution: (input: RecordInvestmentContributionInput) => Promise<{
    cashflowTransaction: CashflowTransaction;
    holding: InvestmentHolding;
    sip?: SIPRecord;
  }>;

  // Recurring Commitments & Scheduled Calendar (Task 11)
  recurringCommitments: RecurringCommitment[];
  skippedOccurrences: Record<string, { skippedAt: string; reason?: string }>;
  markOccurrenceSkipped: (occurrenceId: string, reason?: string) => Promise<void>;
  unmarkOccurrenceSkipped: (occurrenceId: string) => Promise<void>;
  saveRecurringCommitment: (commitment: RecurringCommitment) => Promise<void>;
  deleteRecurringCommitment: (id: string) => Promise<void>;

  // Category Budgets & Budget Command Center (Task 12)
  categoryBudgets: CategoryBudget[];
  saveCategoryBudget: (budget: CategoryBudget) => Promise<void>;
  deleteCategoryBudget: (id: string) => Promise<void>;
  resetCategoryBudgets: () => Promise<void>;

  // Financial Goals & Goal Contributions (Task 13)
  financialGoals: FinancialGoal[];
  saveFinancialGoal: (goal: FinancialGoal) => Promise<void>;
  deleteFinancialGoal: (id: string) => Promise<void>;
  resetFinancialGoals: () => Promise<void>;

  // Bank & Account CRUD actions
  addBank: (data: Omit<Bank, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Bank>;
  updateBank: (id: string, updates: Partial<Bank>) => Promise<Bank>;
  archiveBank: (id: string) => Promise<void>;

  addBankAccount: (data: Omit<BankAccount, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'>) => Promise<BankAccount>;
  updateBankAccount: (id: string, updates: Partial<BankAccount>) => Promise<BankAccount>;
  updateBankAccountBalance: (id: string, newBalance: number, reason?: string) => Promise<BankAccount>;
  logBankAccountAverageBalance: (id: string, recordData: Omit<BankAverageBalanceRecord, 'id' | 'createdAt'>) => Promise<BankAccount>;
  deactivateBankAccount: (id: string, note?: string) => Promise<BankAccount>;
  reactivateBankAccount: (id: string) => Promise<{ account: BankAccount; manualReactivationReminders: string[] }>;
  reopenBankAccount: (id: string) => Promise<{ account: BankAccount; manualReactivationReminders: string[] }>;
  closeBankAccount: (id: string, closureDate: string, finalBalance?: number, notes?: string) => Promise<BankAccount>;
  archiveBankAccount: (id: string) => Promise<void>;
  restoreBankAccount: (id: string) => Promise<void>;
  deleteBankAccount: (id: string) => Promise<void>;

  // Transfers
  transferBankToBank: (fromBankId: string, toBankId: string, amount: number, notes?: string) => Promise<{ from: BankAccount; to: BankAccount; transfer: InternalTransferRecord }>;
  withdrawBankToCash: (bankId: string, cashId: string, amount: number, notes?: string) => Promise<{ bank: BankAccount; cash: CashHoldingAccount; transfer: InternalTransferRecord }>;
  transferCashToBank: (cashId: string, bankId: string, amount: number, notes?: string) => Promise<{ cash: CashHoldingAccount; bank: BankAccount; transfer: InternalTransferRecord }>;
  transferBankToWallet: (bankId: string, walletId: string, amount: number, notes?: string) => Promise<{ bank: BankAccount; wallet: DigitalWallet; transfer: InternalTransferRecord }>;
  transferWalletToBank: (walletId: string, bankId: string, amount: number, notes?: string) => Promise<{ wallet: DigitalWallet; bank: BankAccount; transfer: InternalTransferRecord }>;
  transferWalletToWallet: (fromWalletId: string, toWalletId: string, amount: number, notes?: string) => Promise<{ from: DigitalWallet; to: DigitalWallet; transfer: InternalTransferRecord }>;
  transferCashToWallet: (cashId: string, walletId: string, amount: number, notes?: string) => Promise<{ cash: CashHoldingAccount; wallet: DigitalWallet; transfer: InternalTransferRecord }>;
  transferWalletToCash: (walletId: string, cashId: string, amount: number, notes?: string) => Promise<{ wallet: DigitalWallet; cash: CashHoldingAccount; transfer: InternalTransferRecord }>;

  // Fixed Deposits
  addFixedDeposit: (data: Omit<FixedDepositAccount, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'>) => Promise<FixedDepositAccount>;
  updateFixedDeposit: (id: string, updates: Partial<FixedDepositAccount>) => Promise<FixedDepositAccount>;
  matureOrWithdrawFD: (fdId: string, destinationBankId?: string, payoutAmount?: number, action?: 'withdraw' | 'renew' | 'close', notes?: string) => Promise<{ fd: FixedDepositAccount; bank?: BankAccount }>;
  renewFD: (oldFdId: string, newPrincipal: number, newInterestRate: number, newMaturityDate: string, notes?: string) => Promise<{ oldFd: FixedDepositAccount; newFd: FixedDepositAccount }>;
  archiveFixedDeposit: (id: string) => Promise<void>;
  restoreFixedDeposit: (id: string) => Promise<void>;
  deleteFixedDeposit: (id: string) => Promise<void>;

  // Cash Vaults
  addCashHolding: (data: Omit<CashHoldingAccount, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'>) => Promise<CashHoldingAccount>;
  updateCashHolding: (id: string, updates: Partial<CashHoldingAccount>) => Promise<CashHoldingAccount>;
  updateCashDenominations: (id: string, denominations: CashDenomination[]) => Promise<CashHoldingAccount>;
  transferCashBetweenVaults: (fromId: string, toId: string, amount: number, notes?: string) => Promise<{ from: CashHoldingAccount; to: CashHoldingAccount }>;
  archiveCashHolding: (id: string) => Promise<void>;
  restoreCashHolding: (id: string) => Promise<void>;
  deleteCashHolding: (id: string) => Promise<void>;

  // Wallets
  addWallet: (data: Omit<DigitalWallet, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'>) => Promise<DigitalWallet>;
  updateWallet: (id: string, updates: Partial<DigitalWallet>) => Promise<DigitalWallet>;
  updateWalletBalance: (id: string, newBalance: number, reason?: string) => Promise<DigitalWallet>;
  addCashbackCredit: (id: string, amount: number, reason?: string) => Promise<DigitalWallet>;
  recordWalletSpend: (id: string, amount: number, reason?: string) => Promise<DigitalWallet>;
  recordCashbackEarned: (walletId: string, amount: number, source?: CashbackSource | string, date?: string, description?: string) => Promise<{ wallet: DigitalWallet; transaction: WalletTransaction }>;
  recordCashbackUsed: (walletId: string, amount: number, source?: CashbackSource | string, date?: string, description?: string) => Promise<{ wallet: DigitalWallet; transaction: WalletTransaction }>;
  recordCashbackAdjustment: (walletId: string, newBalance: number, source?: CashbackSource | string, date?: string, description?: string) => Promise<{ wallet: DigitalWallet; transaction: WalletTransaction }>;
  archiveWallet: (id: string, closureDate?: string, finalBalance?: number, closureNote?: string) => Promise<void>;
  restoreWallet: (id: string) => Promise<void>;
  deleteWallet: (id: string) => Promise<void>;

  // Credit Cards (Step 6A & 6C)
  creditCardPayments: CreditCardPayment[];
  addCreditCard: (data: Omit<CreditCard, 'id' | 'createdAt' | 'updatedAt'>) => Promise<CreditCard>;
  updateCreditCard: (id: string, updates: Partial<CreditCard>) => Promise<CreditCard>;
  updateCreditCardOutstanding: (id: string, newOutstanding: number, reason?: string) => Promise<CreditCard>;
  recordCreditCardPayment: (params: {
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
  }) => Promise<{
    card: CreditCard;
    payment: CreditCardPayment;
    bank?: BankAccount;
    cash?: CashHoldingAccount;
    transfer?: InternalTransferRecord;
  }>;
  deleteCreditCardPayment: (id: string) => Promise<void>;
  archiveCreditCard: (id: string) => Promise<void>;
  restoreCreditCard: (id: string) => Promise<void>;
  deleteCreditCard: (id: string) => Promise<void>;

  // Credit Limit Groups (Step 6A)
  addCreditLimitGroup: (data: Omit<CreditLimitGroup, 'id' | 'createdAt' | 'updatedAt'>) => Promise<CreditLimitGroup>;
  updateCreditLimitGroup: (id: string, updates: Partial<CreditLimitGroup>) => Promise<CreditLimitGroup>;
  archiveCreditLimitGroup: (id: string) => Promise<void>;
  deleteCreditLimitGroup: (id: string) => Promise<void>;

  // Investments
  addInvestment: (data: Omit<InvestmentHolding, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'>) => Promise<InvestmentHolding>;
  updateInvestment: (id: string, updates: Partial<InvestmentHolding>) => Promise<InvestmentHolding>;
  updateInvestmentPrice: (id: string, newPrice: number, priceSource?: string, metadata?: any) => Promise<InvestmentHolding>;
  archiveInvestment: (id: string) => Promise<void>;
  restoreInvestment: (id: string) => Promise<void>;
  deleteInvestment: (id: string) => Promise<void>;
  isPriceRefreshing: boolean;
  lastPriceRefreshSummary: PortfolioPriceRefreshSummary | null;
  refreshInvestmentPrices: (options?: { force?: boolean }) => Promise<PortfolioPriceRefreshSummary>;
  updatePriceRefreshFrequency: (frequency: InvestmentPriceRefreshFrequency) => Promise<void>;
  updateUserSettings: (updates: Partial<UserSettings>) => Promise<UserSettings>;

  // IPO Applications (Step 7A / 7B)
  addIPOApplication: (data: Omit<IPOApplication, 'id' | 'createdAt' | 'updatedAt'>) => Promise<IPOApplication>;
  updateIPOApplication: (id: string, updates: Partial<IPOApplication>) => Promise<IPOApplication>;
  archiveIPOApplication: (id: string) => Promise<void>;
  restoreIPOApplication: (id: string) => Promise<void>;
  deleteIPOApplication: (id: string) => Promise<void>;

  // Khatabook (Step 8A)
  addKhatabookEntry: (data: Omit<KhatabookEntry, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'>) => Promise<KhatabookEntry>;
  updateKhatabookEntry: (id: string, updates: Partial<KhatabookEntry>) => Promise<KhatabookEntry>;
  toggleSettleKhatabook: (id: string) => Promise<KhatabookEntry>;
  settleKhatabookEntry: (params: SettleKhatabookParams) => Promise<KhatabookSettlementResult>;
  settleKhatabook: (params: SettleKhatabookParams) => Promise<KhatabookSettlementResult>;
  archiveKhatabookEntry: (id: string) => Promise<void>;
  restoreKhatabookEntry: (id: string) => Promise<void>;
  deleteKhatabookEntry: (id: string) => Promise<void>;

  // Systematic Investment Plans & Payment Safety (Step 10A)
  addSIP: (data: AddSIPInput) => Promise<SIPRecord>;
  updateSIP: (id: string, updates: UpdateSIPInput) => Promise<SIPRecord>;
  toggleSIPStatus: (id: string, newStatus?: 'active' | 'stopped') => Promise<SIPRecord>;
  deleteSIP: (id: string) => Promise<void>;
  refreshSIPSafety: () => SIPSafetyReport;
  sipReminderPreferences: Record<string, boolean>;
  toggleSIPReminder: (sipId: string) => boolean;
  setSIPReminder: (sipId: string, enabled: boolean) => void;
  isSIPReminderEnabled: (sipId: string) => boolean;

  // System & Snapshots (Step 9A)
  createSnapshot: (options?: { label?: SnapshotLabel; note?: string; snapshotType?: SnapshotType }) => Promise<FinancialSnapshot>;
  createDailySnapshot: () => Promise<{ snapshot: FinancialSnapshot; isUpdated: boolean }>;
  createManualSnapshot: (label?: SnapshotLabel, note?: string) => Promise<FinancialSnapshot>;
  saveOrUpdateDailySnapshot: () => Promise<{ snapshot: FinancialSnapshot; isUpdated: boolean }>;
  deleteSnapshot: (id: string) => Promise<void>;
  refreshAllData: () => Promise<void>;
  clearAllData: () => Promise<void>;
  resetToDemoData: () => Promise<void>;
  resetAndSeedSmartSplitTestData: () => Promise<void>;
  exportBackup: (options?: { recordAudit?: boolean }) => Promise<ExportedBackupData>;
  importBackup: (backup: ExportedBackupData) => Promise<boolean>;
}

const FinancialDataContext = createContext<FinancialDataContextType | null>(null);

export const FinancialDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(!navigator.onLine);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(() => new Date());
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  // Entities
  const [banks, setBanks] = useState<Bank[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [fixedDeposits, setFixedDeposits] = useState<FixedDepositAccount[]>([]);
  const [cashHoldings, setCashHoldings] = useState<CashHoldingAccount[]>([]);
  const [wallets, setWallets] = useState<DigitalWallet[]>([]);
  const [creditCards, setCreditCards] = useState<CreditCard[]>([]);
  const [creditLimitGroups, setCreditLimitGroups] = useState<CreditLimitGroup[]>([]);
  const [creditCardPayments, setCreditCardPayments] = useState<CreditCardPayment[]>([]);
  const [investments, setInvestments] = useState<InvestmentHolding[]>([]);
  const [ipoApplications, setIpoApplications] = useState<IPOApplication[]>([]);
  const [khatabookEntries, setKhatabookEntries] = useState<KhatabookEntry[]>([]);
  const [sips, setSips] = useState<SIPRecord[]>([]);
  const [sipReminderPreferences, setSipReminderPreferences] = useState<Record<string, boolean>>(() => {
    try {
      const stored = localStorage.getItem('afinity_sip_reminder_prefs');
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.error('Failed to parse stored SIP reminder preferences:', e);
    }
    return {};
  });
  const [transfers, setTransfers] = useState<InternalTransferRecord[]>([]);
  const [snapshots, setSnapshots] = useState<FinancialSnapshot[]>([]);
  const [balanceHistory, setBalanceHistory] = useState<BalanceHistoryRecord[]>([]);
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [transactionCategories, setTransactionCategories] = useState<TransactionCategory[]>([]);
  const [cashflowTransactions, setCashflowTransactions] = useState<CashflowTransaction[]>([]);
  const [recurringCommitments, setRecurringCommitments] = useState<RecurringCommitment[]>([]);
  const [skippedOccurrences, setSkippedOccurrences] = useState<Record<string, { skippedAt: string; reason?: string }>>({});
  const [categoryBudgets, setCategoryBudgets] = useState<CategoryBudget[]>(DEFAULT_CATEGORY_BUDGETS);
  const [financialGoals, setFinancialGoals] = useState<FinancialGoal[]>(DEFAULT_FINANCIAL_GOALS);
  const [isPriceRefreshing, setIsPriceRefreshing] = useState<boolean>(false);
  const [lastPriceRefreshSummary, setLastPriceRefreshSummary] = useState<PortfolioPriceRefreshSummary | null>(null);
  const hasCheckedStartupRefreshRef = useRef<boolean>(false);
  const hasCheckedStartupDailySnapshotRef = useRef<boolean>(false);
  const hasLoadedSettingsRef = useRef<boolean>(false);
  const lastAppliedDbAppearanceJsonRef = useRef<string | null>(null);
  const [settings, setSettings] = useState<UserSettings>(() => {
    const stored = readStoredAppearance();
    const initialTheme =
      stored.themeId === 'pearl_light'
        ? 'light'
        : stored.themeId === 'high_contrast_light'
        ? 'light_contrast'
        : stored.themeId;
    return {
      id: 'user_settings',
      currency: 'INR',
      theme: initialTheme,
      numberingSystem: stored.numberingSystem || 'indian',
      biometricLock: true,
      priceRefreshFrequency: 'twice_daily',
      dataVersion: 1,
    };
  });

  // Synchronize active visual theme & appearance preferences via the single authoritative theme engine
  useEffect(() => {
    const sysPref: 'dark' | 'light' =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      !window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'light'
        : 'dark';
    const hasExplicitLocal =
      typeof window !== 'undefined' && Boolean(localStorage.getItem(APPEARANCE_STORAGE_KEY));
    const currentLocal = readStoredAppearance(settings.theme);

    // Before IndexedDB settings finish loading, never clobber localStorage with placeholder state
    if (!hasLoadedSettingsRef.current) {
      applyAppearanceToDocument(currentLocal, sysPref);
      setGlobalDisplayPreferences({
        numberingSystem: currentLocal.numberingSystem,
        numberDisplayMode: currentLocal.numberDisplayMode,
        decimals: currentLocal.numberDecimals,
        privacyMode: currentLocal.privacyMode,
      });
      return;
    }

    const dbAppearanceJson = settings.appearance ? JSON.stringify(settings.appearance) : null;
    const dbAppearanceChanged =
      Boolean(dbAppearanceJson) && dbAppearanceJson !== lastAppliedDbAppearanceJsonRef.current;

    let merged: typeof currentLocal;
    if (settings.appearance && (!hasExplicitLocal || dbAppearanceChanged)) {
      merged = {
        ...sanitizeAppearancePreferences(settings.appearance, {
          fallbackTheme: settings.theme,
          fallbackNumberingSystem: settings.numberingSystem,
          preservePrivacy: false,
        }),
        privacyMode: currentLocal.privacyMode,
      };
      lastAppliedDbAppearanceJsonRef.current = dbAppearanceJson;
    } else if (hasExplicitLocal) {
      // Preserve explicit device appearance selection when DB has no newer appearance payload
      merged = {
        ...currentLocal,
        privacyMode: currentLocal.privacyMode,
      };
      if (dbAppearanceJson) {
        lastAppliedDbAppearanceJsonRef.current = dbAppearanceJson;
      }
    } else {
      merged = {
        ...currentLocal,
        themeId: settings.theme ? readStoredAppearance(settings.theme).themeId : currentLocal.themeId,
        numberingSystem: settings.numberingSystem || currentLocal.numberingSystem,
      };
    }

    persistAppearanceToStorage(merged);
    applyAppearanceToDocument(merged, sysPref);
    setGlobalDisplayPreferences({
      numberingSystem: merged.numberingSystem,
      numberDisplayMode: merged.numberDisplayMode,
      decimals: merged.numberDecimals,
      privacyMode: merged.privacyMode,
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(APPEARANCE_CHANGE_EVENT, { detail: { appearance: merged } }));
      window.dispatchEvent(
        new CustomEvent(THEME_CHANGE_EVENT, {
          detail: {
            theme: getLegacyThemeMode(merged.themeId, sysPref),
            themeId: merged.themeId,
          },
        })
      );
    }
  }, [settings.theme, settings.appearance, settings.numberingSystem]);

  // Track online/offline status
  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Fetch all state from Dexie
  const refreshAllData = useCallback(async () => {
    setIsSyncing(true);
    try {
      const [
        bList,
        baList,
        fds,
        cash,
        w,
        cards,
        limitGroups,
        ccPayments,
        invs,
        ipos,
        kb,
        sipsData,
        trfs,
        snaps,
        history,
        wTx,
        audits,
        userSettings,
        catList,
        cfList,
      ] = await Promise.all([
        repository.getAllBanks(),
        repository.getAllBankAccounts(),
        repository.getAllFixedDeposits(),
        repository.getAllCashHoldings(),
        repository.getAllWallets(),
        repository.getAllCreditCards(),
        repository.getAllCreditLimitGroups(),
        repository.getCreditCardPayments(),
        repository.getAllInvestments(),
        repository.getAllIPOApplications(),
        repository.getAllKhatabookEntries(),
        repository.getAllSIPs(),
        repository.getAllTransfers(),
        repository.getAllSnapshots(),
        repository.getBalanceHistory(),
        repository.getWalletTransactions(),
        repository.getAuditEvents(),
        repository.getSettings(),
        repository.getAllCategories(),
        repository.getAllCashflowTransactions(),
      ]);

      setBanks(bList);
      setBankAccounts(baList);
      setFixedDeposits(fds);
      setCashHoldings(cash);
      setWallets(w);
      setCreditCards(cards);
      setCreditLimitGroups(limitGroups);
      setCreditCardPayments(ccPayments);
      setInvestments(invs);
      setIpoApplications(ipos);
      setKhatabookEntries(kb);
      setSips(sipsData);
      setTransfers(trfs);
      setSnapshots(snaps);
      setBalanceHistory(history);
      setWalletTransactions(wTx);
      setAuditEvents(audits);
      hasLoadedSettingsRef.current = true;
      setSettings(userSettings);
      setRecurringCommitments(getEffectiveRecurringCommitments(userSettings));
      setSkippedOccurrences(userSettings.skippedOccurrences || {});
      setCategoryBudgets(getEffectiveCategoryBudgets(userSettings));
      setFinancialGoals(getEffectiveFinancialGoals(userSettings));
      setTransactionCategories(catList);
      setCashflowTransactions(cfList);
      setLastSyncedAt(new Date());
      setLoadError(null);
    } catch (err) {
      console.error('Error fetching financial data from repository:', err);
      setLoadError('Could not read your local financial database. Please retry or check browser storage availability.');
    } finally {
      setIsSyncing(false);
    }
  }, []);

  const retryInitialLoad = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      await repository.initDatabase();
      await refreshAllData();
    } catch (err) {
      console.error('Failed to init local database:', err);
      setLoadError('Local database initialization failed. Your browser may be blocking IndexedDB storage or running out of space.');
    } finally {
      setIsLoading(false);
    }
  }, [refreshAllData]);

  // Initialize DB on mount
  useEffect(() => {
    retryInitialLoad();
  }, [retryInitialLoad]);

  // Cross-tab & same-tab reset/restore invalidation (RESET 01)
  useEffect(() => {
    return subscribeVaultSyncEvents((msg) => {
      if (msg.type === 'VAULT_RESET_COMPLETED' || msg.type === 'VAULT_RESTORED') {
        setLastPriceRefreshSummary(null);
        setIsPriceRefreshing(false);
        if (msg.type === 'VAULT_RESET_COMPLETED') {
          setBanks([]);
          setBankAccounts([]);
          setFixedDeposits([]);
          setCashHoldings([]);
          setWallets([]);
          setCreditCards([]);
          setCreditLimitGroups([]);
          setCreditCardPayments([]);
          setInvestments([]);
          setIpoApplications([]);
          setKhatabookEntries([]);
          setSips([]);
          setTransfers([]);
          setSnapshots([]);
          setBalanceHistory([]);
          setWalletTransactions([]);
          setTransactionCategories([]);
          setCashflowTransactions([]);
          setRecurringCommitments([]);
          setSkippedOccurrences({});
          setCategoryBudgets([]);
          setFinancialGoals([]);
          if (msg.resetType === 'factory_reset') {
            lastAppliedDbAppearanceJsonRef.current = null;
          }
        }
        void refreshAllData();
      }
    });
  }, [refreshAllData]);

  // Derived financial calculations
  const calculationInput = useMemo(
    () => ({
      bankAccounts,
      fixedDeposits,
      cashHoldings,
      wallets,
      investments,
      creditCards,
      creditLimitGroups,
      khatabookEntries,
      ipoApplications,
    }),
    [bankAccounts, fixedDeposits, cashHoldings, wallets, investments, creditCards, creditLimitGroups, khatabookEntries, ipoApplications]
  );

  const totalAssets = useMemo(() => calculateTotalAssets(calculationInput), [calculationInput]);
  const totalLiabilities = useMemo(() => calculateTotalLiabilities(calculationInput), [calculationInput]);
  const netWorth = useMemo(() => calculateNetWorth(totalAssets, totalLiabilities), [totalAssets, totalLiabilities]);
  const liquidAssets = useMemo(() => calculateLiquidAssets(calculationInput), [calculationInput]);
  const portfolioSummary = useMemo(() => generatePortfolioSummary(calculationInput, '1M'), [calculationInput]);
  const bankPosition = useMemo(() => calculateBankPosition(bankAccounts, fixedDeposits), [bankAccounts, fixedDeposits]);
  const walletPosition = useMemo(() => calculateWalletPosition(wallets), [wallets]);
  const cashbackSummary = useMemo(
    () => calculateCashbackSummary(wallets, walletTransactions),
    [wallets, walletTransactions]
  );
  const creditPosition = useMemo(
    () => calculateCreditPositionSummary(creditCards, creditLimitGroups),
    [creditCards, creditLimitGroups]
  );
  const khatabookSummary = useMemo(
    () => calculateKhatabookSummary(khatabookEntries),
    [khatabookEntries]
  );
  const khatabookNetPosition = useMemo(
    () => calculateKhatabookNetPosition(khatabookEntries),
    [khatabookEntries]
  );

  // Systematic Investment Plans (Step 10A)
  const activeSIPs = useMemo(
    () => sips.filter((s) => s.sipStatus === 'active' && s.status !== 'archived'),
    [sips]
  );
  const stoppedSIPs = useMemo(
    () => sips.filter((s) => s.sipStatus === 'stopped' && s.status !== 'archived'),
    [sips]
  );
  const sipSafetyReport = useMemo(
    () => sipSafetyService.evaluatePaymentSafety(sips, bankAccounts),
    [sips, bankAccounts]
  );

  // Step 9A: Derived Historical Comparisons
  const monthOverMonthComparison = useMemo(() => {
    return compareMonthOverMonth(snapshots, calculationInput);
  }, [snapshots, calculationInput]);

  const getComparisonForPeriod = useCallback(
    (period: ComparisonPeriod): NetWorthComparisonResult => {
      return compareNetWorthWithPeriod(calculationInput, snapshots, period);
    },
    [calculationInput, snapshots]
  );

  // Automated Daily Snapshot: On startup, ensure today's valuation is captured/updated
  // (skipped when the vault is freshly reset with zero financial records)
  useEffect(() => {
    if (isLoading) return;
    if (hasCheckedStartupDailySnapshotRef.current) return;
    hasCheckedStartupDailySnapshotRef.current = true;

    const hasFinancialEntities =
      calculationInput.bankAccounts.length > 0 ||
      calculationInput.fixedDeposits.length > 0 ||
      calculationInput.cashHoldings.length > 0 ||
      calculationInput.wallets.length > 0 ||
      calculationInput.investments.length > 0 ||
      calculationInput.creditCards.length > 0 ||
      calculationInput.khatabookEntries.length > 0 ||
      calculationInput.ipoApplications.length > 0;

    if (settings?.vaultResetState === 'empty_reset' && !hasFinancialEntities) {
      return;
    }

    const performDailySnapshotCheck = async () => {
      try {
        const snapData = createSnapshotDataFromInput(calculationInput, {
          label: 'Daily',
          snapshotType: 'daily',
        });
        const result = await repository.saveOrUpdateDailySnapshot(snapData);
        if (result.snapshot) {
          const allSnaps = await repository.getAllSnapshots();
          setSnapshots(allSnaps);
        }
      } catch (err) {
        console.warn('Auto daily snapshot recording notice:', err);
      }
    };

    performDailySnapshotCheck();
  }, [isLoading, calculationInput, settings?.vaultResetState]);

  // Bank Actions
  const addBank = async (data: Omit<Bank, 'id' | 'createdAt' | 'updatedAt'>) => {
    const result = await repository.createBank(data);
    await refreshAllData();
    return result;
  };

  const updateBank = async (id: string, updates: Partial<Bank>) => {
    const result = await repository.updateBank(id, updates);
    await refreshAllData();
    return result;
  };

  const archiveBank = async (id: string) => {
    await repository.archiveBank(id);
    await refreshAllData();
  };

  // Bank Account Actions
  const addBankAccount = async (data: Omit<BankAccount, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'>) => {
    const result = await repository.createBankAccount(data);
    await refreshAllData();
    return result;
  };

  const updateBankAccount = async (id: string, updates: Partial<BankAccount>) => {
    const result = await repository.updateBankAccount(id, updates);
    await refreshAllData();
    return result;
  };

  const updateBankAccountBalance = async (id: string, newBalance: number, reason?: string) => {
    const result = await repository.updateBankAccountBalance(id, newBalance, reason);
    await refreshAllData();
    return result;
  };

  const logBankAccountAverageBalance = async (
    id: string,
    recordData: Omit<BankAverageBalanceRecord, 'id' | 'createdAt'>
  ) => {
    const result = await repository.logBankAccountAverageBalance(id, recordData);
    await refreshAllData();
    return result;
  };

  const deactivateBankAccount = async (id: string, note?: string) => {
    const result = await repository.deactivateBankAccount(id, note);
    await refreshAllData();
    return result;
  };

  const reactivateBankAccount = async (id: string) => {
    const result = await repository.reactivateBankAccount(id);
    await refreshAllData();
    return result;
  };

  const reopenBankAccount = async (id: string) => {
    const result = await repository.reopenBankAccount(id);
    await refreshAllData();
    return result;
  };

  const closeBankAccount = async (id: string, closureDate: string, finalBalance?: number, notes?: string) => {
    const result = await repository.closeBankAccount(id, closureDate, finalBalance, notes);
    await refreshAllData();
    return result;
  };

  const archiveBankAccount = async (id: string) => {
    await repository.archiveBankAccount(id);
    await refreshAllData();
  };

  const restoreBankAccount = async (id: string) => {
    await repository.restoreBankAccount(id);
    await refreshAllData();
  };

  const deleteBankAccount = async (id: string) => {
    await repository.deleteBankAccount(id);
    await refreshAllData();
  };

  // Transfer Actions
  const transferBankToBank = async (fromBankId: string, toBankId: string, amount: number, notes?: string) => {
    const result = await repository.transferBankToBank(fromBankId, toBankId, amount, notes);
    await refreshAllData();
    return result;
  };

  const withdrawBankToCash = async (bankId: string, cashId: string, amount: number, notes?: string) => {
    const result = await repository.withdrawBankToCash(bankId, cashId, amount, notes);
    await refreshAllData();
    return result;
  };

  const transferCashToBank = async (cashId: string, bankId: string, amount: number, notes?: string) => {
    const result = await repository.transferCashToBank(cashId, bankId, amount, notes);
    await refreshAllData();
    return result;
  };

  const transferBankToWallet = async (bankId: string, walletId: string, amount: number, notes?: string) => {
    const result = await repository.transferBankToWallet(bankId, walletId, amount, notes);
    await refreshAllData();
    return result;
  };

  const transferWalletToBank = async (walletId: string, bankId: string, amount: number, notes?: string) => {
    const result = await repository.transferWalletToBank(walletId, bankId, amount, notes);
    await refreshAllData();
    return result;
  };

  const transferWalletToWallet = async (fromWalletId: string, toWalletId: string, amount: number, notes?: string) => {
    const result = await repository.transferWalletToWallet(fromWalletId, toWalletId, amount, notes);
    await refreshAllData();
    return result;
  };

  const transferCashToWallet = async (cashId: string, walletId: string, amount: number, notes?: string) => {
    const result = await repository.transferCashToWallet(cashId, walletId, amount, notes);
    await refreshAllData();
    return result;
  };

  const transferWalletToCash = async (walletId: string, cashId: string, amount: number, notes?: string) => {
    const result = await repository.transferWalletToCash(walletId, cashId, amount, notes);
    await refreshAllData();
    return result;
  };

  // Fixed Deposit Actions
  const addFixedDeposit = async (data: Omit<FixedDepositAccount, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'>) => {
    const result = await repository.createFixedDeposit(data);
    await refreshAllData();
    return result;
  };

  const updateFixedDeposit = async (id: string, updates: Partial<FixedDepositAccount>) => {
    const result = await repository.updateFixedDeposit(id, updates);
    await refreshAllData();
    return result;
  };

  const matureOrWithdrawFD = async (
    fdId: string,
    destinationBankId?: string,
    payoutAmount?: number,
    action: 'withdraw' | 'renew' | 'close' = 'withdraw',
    notes?: string
  ) => {
    const result = await repository.matureOrWithdrawFD(fdId, destinationBankId, payoutAmount, action, notes);
    await refreshAllData();
    return result;
  };

  const renewFD = async (oldFdId: string, newPrincipal: number, newInterestRate: number, newMaturityDate: string, notes?: string) => {
    const result = await repository.renewFD(oldFdId, newPrincipal, newInterestRate, newMaturityDate, notes);
    await refreshAllData();
    return result;
  };

  const archiveFixedDeposit = async (id: string) => {
    await repository.archiveFixedDeposit(id);
    await refreshAllData();
  };

  const restoreFixedDeposit = async (id: string) => {
    await repository.restoreFixedDeposit(id);
    await refreshAllData();
  };

  const deleteFixedDeposit = async (id: string) => {
    await repository.deleteFixedDeposit(id);
    await refreshAllData();
  };

  // Cash Holding Actions
  const addCashHolding = async (data: Omit<CashHoldingAccount, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'>) => {
    const result = await repository.createCashHolding(data);
    await refreshAllData();
    return result;
  };

  const updateCashHolding = async (id: string, updates: Partial<CashHoldingAccount>) => {
    const result = await repository.updateCashHolding(id, updates);
    await refreshAllData();
    return result;
  };

  const updateCashDenominations = async (id: string, denominations: CashDenomination[]) => {
    const result = await repository.updateCashDenominations(id, denominations);
    await refreshAllData();
    return result;
  };

  const transferCashBetweenVaults = async (fromId: string, toId: string, amount: number, notes?: string) => {
    const result = await repository.transferCashBetweenVaults(fromId, toId, amount, notes);
    await refreshAllData();
    return result;
  };

  const archiveCashHolding = async (id: string) => {
    await repository.archiveCashHolding(id);
    await refreshAllData();
  };

  const restoreCashHolding = async (id: string) => {
    await repository.restoreCashHolding(id);
    await refreshAllData();
  };

  const deleteCashHolding = async (id: string) => {
    await repository.deleteCashHolding(id);
    await refreshAllData();
  };

  // Wallet Actions
  const addWallet = async (data: Omit<DigitalWallet, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'>) => {
    const result = await repository.createWallet(data);
    await refreshAllData();
    return result;
  };

  const updateWallet = async (id: string, updates: Partial<DigitalWallet>) => {
    const result = await repository.updateWallet(id, updates);
    await refreshAllData();
    return result;
  };

  const updateWalletBalance = async (id: string, newBalance: number, reason?: string) => {
    const result = await repository.updateWalletBalance(id, newBalance, reason);
    await refreshAllData();
    return result;
  };

  const addCashbackCredit = async (id: string, amount: number, reason?: string) => {
    const result = await repository.addCashbackCredit(id, amount, reason);
    await refreshAllData();
    return result;
  };

  const recordWalletSpend = async (id: string, amount: number, reason?: string) => {
    const result = await repository.recordWalletSpend(id, amount, reason);
    await refreshAllData();
    return result;
  };

  const recordCashbackEarned = async (
    walletId: string,
    amount: number,
    source?: CashbackSource | string,
    date?: string,
    description?: string
  ) => {
    const result = await repository.recordCashbackEarned(walletId, amount, source, date, description);
    await refreshAllData();
    return result;
  };

  const recordCashbackUsed = async (
    walletId: string,
    amount: number,
    source?: CashbackSource | string,
    date?: string,
    description?: string
  ) => {
    const result = await repository.recordCashbackUsed(walletId, amount, source, date, description);
    await refreshAllData();
    return result;
  };

  const recordCashbackAdjustment = async (
    walletId: string,
    newBalance: number,
    source?: CashbackSource | string,
    date?: string,
    description?: string
  ) => {
    const result = await repository.recordCashbackAdjustment(walletId, newBalance, source, date, description);
    await refreshAllData();
    return result;
  };

  const archiveWallet = async (id: string, closureDate?: string, finalBalance?: number, closureNote?: string) => {
    await repository.archiveWallet(id, closureDate, finalBalance, closureNote);
    await refreshAllData();
  };

  const restoreWallet = async (id: string) => {
    await repository.restoreWallet(id);
    await refreshAllData();
  };

  const deleteWallet = async (id: string) => {
    await repository.deleteWallet(id);
    await refreshAllData();
  };

  // Credit Card Actions (Step 6A)
  const addCreditCard = async (data: Omit<CreditCard, 'id' | 'createdAt' | 'updatedAt'>) => {
    const result = await repository.createCreditCard(data);
    await refreshAllData();
    return result;
  };

  const updateCreditCard = async (id: string, updates: Partial<CreditCard>) => {
    const result = await repository.updateCreditCard(id, updates);
    await refreshAllData();
    return result;
  };

  const updateCreditCardOutstanding = async (id: string, newOutstanding: number, reason?: string) => {
    const result = await repository.updateCreditCardOutstanding(id, newOutstanding, reason);
    await refreshAllData();
    return result;
  };

  const recordCreditCardPayment = async (params: {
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
  }) => {
    const result = await repository.recordCreditCardPayment(params);
    await refreshAllData();
    return result;
  };

  const deleteCreditCardPayment = async (id: string) => {
    await repository.deleteCreditCardPayment(id);
    await refreshAllData();
  };

  const archiveCreditCard = async (id: string) => {
    await repository.archiveCreditCard(id);
    await refreshAllData();
  };

  const restoreCreditCard = async (id: string) => {
    await repository.restoreCreditCard(id);
    await refreshAllData();
  };

  const deleteCreditCard = async (id: string) => {
    await repository.deleteCreditCard(id);
    await refreshAllData();
  };

  // Credit Limit Group Actions (Step 6A)
  const addCreditLimitGroup = async (data: Omit<CreditLimitGroup, 'id' | 'createdAt' | 'updatedAt'>) => {
    const result = await repository.createCreditLimitGroup(data);
    await refreshAllData();
    return result;
  };

  const updateCreditLimitGroup = async (id: string, updates: Partial<CreditLimitGroup>) => {
    const result = await repository.updateCreditLimitGroup(id, updates);
    await refreshAllData();
    return result;
  };

  const archiveCreditLimitGroup = async (id: string) => {
    await repository.archiveCreditLimitGroup(id);
    await refreshAllData();
  };

  const deleteCreditLimitGroup = async (id: string) => {
    await repository.deleteCreditLimitGroup(id);
    await refreshAllData();
  };

  // Investment Actions
  const addInvestment = async (data: Omit<InvestmentHolding, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'>) => {
    const result = await repository.createInvestment(data);
    await refreshAllData();
    return result;
  };

  const updateInvestment = async (id: string, updates: Partial<InvestmentHolding>) => {
    const result = await repository.updateInvestment(id, updates);
    await refreshAllData();
    return result;
  };

  const updateInvestmentPrice = async (
    id: string,
    newPrice: number,
    priceSource?: string,
    metadata?: any
  ) => {
    const result = await repository.updateInvestmentPrice(id, newPrice, priceSource, metadata);
    await refreshAllData();
    return result;
  };

  const archiveInvestment = async (id: string) => {
    await repository.archiveInvestment(id);
    await refreshAllData();
  };

  const restoreInvestment = async (id: string) => {
    await repository.restoreInvestment(id);
    await refreshAllData();
  };

  const deleteInvestment = async (id: string) => {
    await repository.deleteInvestment(id);
    await refreshAllData();
  };

  const updatePriceRefreshFrequency = async (frequency: InvestmentPriceRefreshFrequency) => {
    const updated = await repository.updateSettings({ priceRefreshFrequency: frequency });
    setSettings(updated);
  };

  const updateUserSettings = async (updates: Partial<UserSettings>) => {
    const updated = await repository.updateSettings(updates);
    setSettings(updated);
    return updated;
  };

  const refreshInvestmentPrices = async (options: { force?: boolean } = {}): Promise<PortfolioPriceRefreshSummary> => {
    setIsPriceRefreshing(true);
    try {
      const allHoldings = await repository.getAllInvestments();
      const currentSettings = await repository.getSettings();
      const frequency = currentSettings.priceRefreshFrequency || 'twice_daily';

      const summary = await marketPriceService.refreshPortfolioPrices(allHoldings, {
        force: options.force,
        frequency,
      });

      setLastPriceRefreshSummary(summary);
      // Reload only investments & settings (avoid re-reading 20 stores & large cashflow ledger for price updates)
      if (summary.totalUpdated > 0) {
        const refreshedHoldings = await repository.getAllInvestments();
        setInvestments(refreshedHoldings);
      }
      const updatedSettings = await repository.getSettings();
      setSettings(updatedSettings);
      return summary;
    } finally {
      setIsPriceRefreshing(false);
    }
  };

  // Perform a silent background auto-refresh on startup and when returning to the app if due
  useEffect(() => {
    if (!isLoading && !isOffline && !hasCheckedStartupRefreshRef.current && investments.length > 0) {
      hasCheckedStartupRefreshRef.current = true;
      const frequency = settings.priceRefreshFrequency || 'twice_daily';
      if (frequency !== 'manual_only') {
        const anyDue = investments.some((h) => marketPriceService.isHoldingDueForRefresh(h, frequency, false));
        if (anyDue) {
          refreshInvestmentPrices({ force: false }).catch((err) => {
            console.warn('Background auto-refresh skipped or deferred:', err);
          });
        }
      }
    }
  }, [isLoading, isOffline, investments.length, settings.priceRefreshFrequency]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible' || isLoading || isOffline || isPriceRefreshing) return;
      const frequency = settings.priceRefreshFrequency || 'twice_daily';
      if (frequency === 'manual_only') return;
      const anyDue = investments.some((h) => marketPriceService.isHoldingDueForRefresh(h, frequency, false));
      if (anyDue) {
        refreshInvestmentPrices({ force: false }).catch(() => {
          // Silent background check; last known prices remain untouched
        });
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [isLoading, isOffline, isPriceRefreshing, investments, settings.priceRefreshFrequency]);

  // IPO Application Actions
  const addIPOApplication = async (data: Omit<IPOApplication, 'id' | 'createdAt' | 'updatedAt'>) => {
    const result = await repository.createIPOApplication(data);
    await refreshAllData();
    return result;
  };

  const updateIPOApplication = async (id: string, updates: Partial<IPOApplication>) => {
    const result = await repository.updateIPOApplication(id, updates);
    await refreshAllData();
    return result;
  };

  const archiveIPOApplication = async (id: string) => {
    await repository.archiveIPOApplication(id);
    await refreshAllData();
  };

  const restoreIPOApplication = async (id: string) => {
    await repository.restoreIPOApplication(id);
    await refreshAllData();
  };

  const deleteIPOApplication = async (id: string) => {
    await repository.deleteIPOApplication(id);
    await refreshAllData();
  };

  // Khatabook Actions (Step 8A)
  const addKhatabookEntry = async (data: Omit<KhatabookEntry, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'>) => {
    const result = await repository.createKhatabookEntry(data);
    await refreshAllData();
    return result;
  };

  const updateKhatabookEntry = async (id: string, updates: Partial<KhatabookEntry>) => {
    const result = await repository.updateKhatabookEntry(id, updates);
    await refreshAllData();
    return result;
  };

  const toggleSettleKhatabook = async (id: string) => {
    const entry = khatabookEntries.find((k) => k.id === id);
    if (!entry) throw new Error('Khatabook entry not found');
    const willBeSettled = !entry.isSettled;
    const orig =
      entry.originalAmount !== undefined
        ? Number(entry.originalAmount)
        : Number(entry.amount || 0);

    const result = await repository.updateKhatabookEntry(id, {
      isSettled: willBeSettled,
      paidAmount: willBeSettled ? orig : 0,
      remainingAmount: willBeSettled ? 0 : orig,
      amount: willBeSettled ? 0 : orig,
      status: willBeSettled ? 'PAID' : 'OPEN',
      settledDate: willBeSettled ? new Date().toISOString() : undefined,
    });
    await refreshAllData();
    return result;
  };

  const settleKhatabookEntry = async (params: SettleKhatabookParams) => {
    const result = await repository.settleKhatabookEntry(params);
    await refreshAllData();
    return result;
  };

  const archiveKhatabookEntry = async (id: string) => {
    await repository.archiveKhatabookEntry(id);
    await refreshAllData();
  };

  const restoreKhatabookEntry = async (id: string) => {
    await repository.restoreKhatabookEntry(id);
    await refreshAllData();
  };

  const deleteKhatabookEntry = async (id: string) => {
    await repository.deleteKhatabookEntry(id);
    await refreshAllData();
  };

  // Systematic Investment Plans & Payment Safety (Step 10A)
  const addSIP = async (data: AddSIPInput): Promise<SIPRecord> => {
    const created = await repository.createSIP(data);
    await refreshAllData();
    return created;
  };

  const updateSIP = async (id: string, updates: UpdateSIPInput): Promise<SIPRecord> => {
    const updated = await repository.updateSIP(id, updates);
    await refreshAllData();
    return updated;
  };

  const toggleSIPStatus = async (id: string, newStatus?: 'active' | 'stopped'): Promise<SIPRecord> => {
    const updated = await repository.toggleSIPStatus(id, newStatus);
    await refreshAllData();
    return updated;
  };

  const deleteSIP = async (id: string): Promise<void> => {
    await repository.deleteSIP(id);
    await refreshAllData();
  };

  const refreshSIPSafety = useCallback((): SIPSafetyReport => {
    return sipSafetyService.evaluatePaymentSafety(sips, bankAccounts);
  }, [sips, bankAccounts]);

  const toggleSIPReminder = useCallback((sipId: string): boolean => {
    let nextVal = false;
    setSipReminderPreferences((prev) => {
      nextVal = !prev[sipId];
      const updated = { ...prev, [sipId]: nextVal };
      try {
        localStorage.setItem('afinity_sip_reminder_prefs', JSON.stringify(updated));
      } catch (err) {
        console.error('Failed to save SIP reminder preferences to localStorage', err);
      }
      return updated;
    });
    return nextVal;
  }, []);

  const setSIPReminder = useCallback((sipId: string, enabled: boolean) => {
    setSipReminderPreferences((prev) => {
      const updated = { ...prev, [sipId]: enabled };
      try {
        localStorage.setItem('afinity_sip_reminder_prefs', JSON.stringify(updated));
      } catch (err) {
        console.error('Failed to save SIP reminder preferences to localStorage', err);
      }
      return updated;
    });
  }, []);

  const isSIPReminderEnabled = useCallback(
    (sipId: string): boolean => {
      return Boolean(sipReminderPreferences[sipId]);
    },
    [sipReminderPreferences]
  );

  // Snapshots & System (Step 9A)
  const createSnapshot = async (options?: {
    label?: SnapshotLabel;
    note?: string;
    snapshotType?: SnapshotType;
  }): Promise<FinancialSnapshot> => {
    const snapData = createSnapshotDataFromInput(calculationInput, options);
    const snap = await repository.createFinancialSnapshot(snapData);
    await refreshAllData();
    return snap;
  };

  const createDailySnapshot = async (): Promise<{ snapshot: FinancialSnapshot; isUpdated: boolean }> => {
    const snapData = createSnapshotDataFromInput(calculationInput, {
      label: 'Daily',
      snapshotType: 'daily',
    });
    const result = await repository.saveOrUpdateDailySnapshot(snapData);
    await refreshAllData();
    return result;
  };

  const createManualSnapshot = async (
    label: SnapshotLabel = 'Manual',
    note?: string
  ): Promise<FinancialSnapshot> => {
    const snapData = createSnapshotDataFromInput(calculationInput, {
      label,
      snapshotType: 'manual',
      note,
    });
    const snap = await repository.createFinancialSnapshot(snapData);
    await refreshAllData();
    return snap;
  };

  const saveOrUpdateDailySnapshot = async (): Promise<{ snapshot: FinancialSnapshot; isUpdated: boolean }> => {
    const snapData = createSnapshotDataFromInput(calculationInput, {
      label: 'Daily',
      snapshotType: 'daily',
    });
    const result = await repository.saveOrUpdateDailySnapshot(snapData);
    await refreshAllData();
    return result;
  };

  const deleteSnapshot = async (id: string) => {
    await repository.deleteSnapshot(id);
    await refreshAllData();
  };

  const clearAllData = async () => {
    await repository.clearAllData();
    await refreshAllData();
  };

  const resetToDemoData = async () => {
    await repository.resetToDemoData();
    await refreshAllData();
  };

  const resetAndSeedSmartSplitTestData = async () => {
    await repository.resetAndSeedSmartSplitTestData();
    await refreshAllData();
  };

  // Filtered categories
  const expenseCategories = useMemo(
    () =>
      transactionCategories
        .filter((c) => c.type === 'EXPENSE')
        .sort((a, b) => (a.order ?? 999) - (b.order ?? 999)),
    [transactionCategories]
  );

  const incomeCategories = useMemo(
    () =>
      transactionCategories
        .filter((c) => c.type === 'INCOME')
        .sort((a, b) => (a.order ?? 999) - (b.order ?? 999)),
    [transactionCategories]
  );

  const refreshCategories = async () => {
    try {
      const list = await repository.getAllCategories();
      setTransactionCategories(list);
    } catch (err) {
      console.error('Failed to refresh categories:', err);
    }
  };

  const createCategory = async (input: CreateCategoryInput) => {
    const created = await repository.createCategory(input);
    await refreshCategories();
    return created;
  };

  const updateCategory = async (id: string, updates: UpdateCategoryInput) => {
    const updated = await repository.updateCategory(id, updates);
    await refreshCategories();
    return updated;
  };

  const archiveCategory = async (id: string) => {
    await repository.archiveCategory(id);
    await refreshCategories();
  };

  const restoreCategory = async (id: string) => {
    await repository.restoreCategory(id);
    await refreshCategories();
  };

  const reorderCategories = async (orderedIds: string[]) => {
    await repository.reorderCategories(orderedIds);
    await refreshCategories();
  };

  const createSubcategory = async (categoryId: string, input: CreateSubcategoryInput) => {
    const result = await repository.createSubcategory(categoryId, input);
    await refreshCategories();
    return result;
  };

  const updateSubcategory = async (
    categoryId: string,
    subcategoryId: string,
    updates: UpdateSubcategoryInput
  ) => {
    const result = await repository.updateSubcategory(categoryId, subcategoryId, updates);
    await refreshCategories();
    return result;
  };

  const archiveSubcategory = async (categoryId: string, subcategoryId: string) => {
    await repository.archiveSubcategory(categoryId, subcategoryId);
    await refreshCategories();
  };

  const restoreSubcategory = async (categoryId: string, subcategoryId: string) => {
    await repository.restoreSubcategory(categoryId, subcategoryId);
    await refreshCategories();
  };

  const reorderSubcategories = async (categoryId: string, orderedSubcategoryIds: string[]) => {
    await repository.reorderSubcategories(categoryId, orderedSubcategoryIds);
    await refreshCategories();
  };

  const refreshCashflowTransactions = async () => {
    try {
      const list = await repository.getAllCashflowTransactions();
      setCashflowTransactions(list);
    } catch (err) {
      console.error('Failed to refresh cashflow transactions:', err);
    }
  };

  const addExpenseTransaction = async (input: CreateExpenseTransactionInput): Promise<CashflowTransaction> => {
    const tx = await repository.addCashflowExpense(input);
    await refreshAllData();
    return tx;
  };

  const addIncomeTransaction = async (input: CreateIncomeTransactionInput): Promise<CashflowTransaction> => {
    const tx = await repository.addCashflowIncome(input);
    await refreshAllData();
    return tx;
  };

  const recordExpenseRefund = async (input: RecordExpenseRefundInput): Promise<CashflowTransaction> => {
    const tx = await repository.recordExpenseRefund(input);
    await refreshAllData();
    return tx;
  };

  const executeCashflowTransfer = async (input: CreateTransferTransactionInput): Promise<{ transfer: InternalTransferRecord; cashflowTransaction: CashflowTransaction }> => {
    const result = await repository.executeCashflowTransfer(input);
    await refreshAllData();
    return result;
  };

  const recordInvestmentContribution = async (input: RecordInvestmentContributionInput): Promise<{
    cashflowTransaction: CashflowTransaction;
    holding: InvestmentHolding;
    sip?: SIPRecord;
  }> => {
    const result = await repository.recordInvestmentContribution(input);
    await refreshAllData();
    return result;
  };

  const markOccurrenceSkipped = async (occurrenceId: string, reason?: string) => {
    const updated = await repository.recordRecurringSkip(occurrenceId, reason);
    setSkippedOccurrences(updated.skippedOccurrences || {});
    await refreshAllData();
  };

  const unmarkOccurrenceSkipped = async (occurrenceId: string) => {
    const updated = await repository.unskipRecurringOccurrence(occurrenceId);
    setSkippedOccurrences(updated.skippedOccurrences || {});
    await refreshAllData();
  };

  const saveRecurringCommitment = async (commitment: RecurringCommitment) => {
    const current = await repository.getSettings();
    const existing = getEffectiveRecurringCommitments(current);
    const idx = existing.findIndex((c) => c.id === commitment.id);
    let updatedList: RecurringCommitment[];
    if (idx >= 0) {
      updatedList = [...existing];
      updatedList[idx] = { ...commitment, updatedAt: new Date().toISOString() };
    } else {
      updatedList = [
        ...existing,
        {
          ...commitment,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];
    }
    const updated = await repository.updateSettings({ recurringCommitments: updatedList });
    setRecurringCommitments(updated.recurringCommitments || []);
    await refreshAllData();
  };

  const deleteRecurringCommitment = async (id: string) => {
    const current = await repository.getSettings();
    const existing = getEffectiveRecurringCommitments(current);
    const updatedList = existing.filter((c) => c.id !== id);
    const updated = await repository.updateSettings({ recurringCommitments: updatedList });
    setRecurringCommitments(updated.recurringCommitments || []);
    await refreshAllData();
  };

  const saveCategoryBudget = async (budget: CategoryBudget) => {
    const current = await repository.getSettings();
    const existing = getEffectiveCategoryBudgets(current);
    const idx = existing.findIndex((b) => b.id === budget.id || b.categoryId === budget.categoryId);
    let updatedList: CategoryBudget[];
    if (idx >= 0) {
      updatedList = [...existing];
      updatedList[idx] = { ...budget, updatedAt: new Date().toISOString() };
    } else {
      updatedList = [
        ...existing,
        {
          ...budget,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];
    }
    const updated = await repository.updateSettings({ categoryBudgets: updatedList });
    setCategoryBudgets(updated.categoryBudgets || []);
    await refreshAllData();
  };

  const deleteCategoryBudget = async (id: string) => {
    const current = await repository.getSettings();
    const existing = getEffectiveCategoryBudgets(current);
    const updatedList = existing.filter((b) => b.id !== id && b.categoryId !== id);
    const updated = await repository.updateSettings({ categoryBudgets: updatedList });
    setCategoryBudgets(updated.categoryBudgets || []);
    await refreshAllData();
  };

  const resetCategoryBudgets = async () => {
    const updated = await repository.updateSettings({ categoryBudgets: DEFAULT_CATEGORY_BUDGETS });
    setCategoryBudgets(updated.categoryBudgets || []);
    await refreshAllData();
  };

  const saveFinancialGoal = async (goal: FinancialGoal) => {
    const current = await repository.getSettings();
    const existing = getEffectiveFinancialGoals(current);
    const idx = existing.findIndex((g) => g.id === goal.id);
    let updatedList: FinancialGoal[];
    if (idx >= 0) {
      updatedList = [...existing];
      updatedList[idx] = { ...goal, updatedAt: new Date().toISOString() };
    } else {
      updatedList = [
        ...existing,
        {
          ...goal,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];
    }
    const updated = await repository.updateSettings({ financialGoals: updatedList });
    setFinancialGoals(updated.financialGoals || []);
    await refreshAllData();
  };

  const deleteFinancialGoal = async (id: string) => {
    const current = await repository.getSettings();
    const existing = getEffectiveFinancialGoals(current);
    const updatedList = existing.filter((g) => g.id !== id);
    const updated = await repository.updateSettings({ financialGoals: updatedList });
    setFinancialGoals(updated.financialGoals || []);
    await refreshAllData();
  };

  const resetFinancialGoals = async () => {
    const updated = await repository.updateSettings({ financialGoals: DEFAULT_FINANCIAL_GOALS });
    setFinancialGoals(updated.financialGoals || []);
    await refreshAllData();
  };

  const exportBackup = async (options?: { recordAudit?: boolean }) => {
    return await repository.exportAllData(options);
  };

  const importBackup = async (backup: ExportedBackupData) => {
    const success = await repository.importAllData(backup);
    if (success) {
      await refreshAllData();
    }
    return success;
  };

  return (
    <FinancialDataContext.Provider
      value={{
        isLoading,
        loadError,
        retryInitialLoad,
        isOffline,
        banks,
        bankAccounts,
        fixedDeposits,
        cashHoldings,
        wallets,
        creditCards,
        creditLimitGroups,
        investments,
        ipoApplications,
        khatabookEntries,
        transfers,
        snapshots,
        balanceHistory,
        walletTransactions,
        auditEvents,
        settings,
        portfolioSummary,
        totalAssets,
        totalLiabilities,
        netWorth,
        liquidAssets,
        bankPosition,
        walletPosition,
        cashbackSummary,
        creditPosition,
        khatabookSummary,
        khatabookNetPosition,
        monthOverMonthComparison,
        getComparisonForPeriod,
        addBank,
        updateBank,
        archiveBank,
        addBankAccount,
        updateBankAccount,
        updateBankAccountBalance,
        logBankAccountAverageBalance,
        deactivateBankAccount,
        reactivateBankAccount,
        reopenBankAccount,
        closeBankAccount,
        archiveBankAccount,
        restoreBankAccount,
        deleteBankAccount,
        transferBankToBank,
        withdrawBankToCash,
        transferCashToBank,
        transferBankToWallet,
        transferWalletToBank,
        transferWalletToWallet,
        transferCashToWallet,
        transferWalletToCash,
        addFixedDeposit,
        updateFixedDeposit,
        matureOrWithdrawFD,
        renewFD,
        archiveFixedDeposit,
        restoreFixedDeposit,
        deleteFixedDeposit,
        addCashHolding,
        updateCashHolding,
        updateCashDenominations,
        transferCashBetweenVaults,
        archiveCashHolding,
        restoreCashHolding,
        deleteCashHolding,
        addWallet,
        updateWallet,
        updateWalletBalance,
        addCashbackCredit,
        recordWalletSpend,
        recordCashbackEarned,
        recordCashbackUsed,
        recordCashbackAdjustment,
        archiveWallet,
        restoreWallet,
        deleteWallet,
        addCreditCard,
        updateCreditCard,
        updateCreditCardOutstanding,
        recordCreditCardPayment,
        deleteCreditCardPayment,
        archiveCreditCard,
        restoreCreditCard,
        deleteCreditCard,
        creditCardPayments,
        addCreditLimitGroup,
        updateCreditLimitGroup,
        archiveCreditLimitGroup,
        deleteCreditLimitGroup,
        addInvestment,
        updateInvestment,
        updateInvestmentPrice,
        archiveInvestment,
        restoreInvestment,
        deleteInvestment,
        isPriceRefreshing,
        lastPriceRefreshSummary,
        refreshInvestmentPrices,
        updatePriceRefreshFrequency,
        updateUserSettings,
        addIPOApplication,
        updateIPOApplication,
        archiveIPOApplication,
        restoreIPOApplication,
        deleteIPOApplication,
        addKhatabookEntry,
        updateKhatabookEntry,
        toggleSettleKhatabook,
        settleKhatabookEntry,
        settleKhatabook: settleKhatabookEntry,
        archiveKhatabookEntry,
        restoreKhatabookEntry,
        deleteKhatabookEntry,
        sips,
        activeSIPs,
        stoppedSIPs,
        sipSafetyReport,
        addSIP,
        updateSIP,
        toggleSIPStatus,
        deleteSIP,
        refreshSIPSafety,
        sipReminderPreferences,
        toggleSIPReminder,
        setSIPReminder,
        isSIPReminderEnabled,
        createSnapshot,
        createDailySnapshot,
        createManualSnapshot,
        saveOrUpdateDailySnapshot,
        deleteSnapshot,
        refreshAllData,
        lastSyncedAt,
        isSyncing,
        clearAllData,
        resetToDemoData,
        resetAndSeedSmartSplitTestData,
        exportBackup,
        importBackup,
        transactionCategories,
        expenseCategories,
        incomeCategories,
        refreshCategories,
        createCategory,
        updateCategory,
        archiveCategory,
        restoreCategory,
        reorderCategories,
        createSubcategory,
        updateSubcategory,
        archiveSubcategory,
        restoreSubcategory,
        reorderSubcategories,
        cashflowTransactions,
        refreshCashflowTransactions,
        addExpenseTransaction,
        addIncomeTransaction,
        recordExpenseRefund,
        executeCashflowTransfer,
        recordInvestmentContribution,
        recurringCommitments,
        skippedOccurrences,
        markOccurrenceSkipped,
        unmarkOccurrenceSkipped,
        saveRecurringCommitment,
        deleteRecurringCommitment,
        categoryBudgets,
        saveCategoryBudget,
        deleteCategoryBudget,
        resetCategoryBudgets,
        financialGoals,
        saveFinancialGoal,
        deleteFinancialGoal,
        resetFinancialGoals,
      }}
    >
      {children}
    </FinancialDataContext.Provider>
  );
};

export const useFinancialData = () => {
  const context = useContext(FinancialDataContext);
  if (!context) {
    throw new Error('useFinancialData must be used within a FinancialDataProvider');
  }
  return context;
};
