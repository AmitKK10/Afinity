import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Building2,
  Banknote,
  Smartphone,
  BookOpen,
  Plus,
  Landmark,
  ShieldCheck,
  CheckCircle,
  AlertCircle,
  Archive,
  RotateCcw,
  SlidersHorizontal,
  ArrowRightLeft,
  Search,
  PiggyBank,
  History,
  Filter,
  LayoutGrid,
  Layers,
  List,
  Rows3,
  Trash2,
  X,
} from 'lucide-react';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { FinancialCard } from '../../components/ui/FinancialCard';
import { MoneyDisplay } from '../../components/ui/MoneyDisplay';
import { AccountCard } from '../../components/financial/AccountCard';
import { Badge } from '../../components/ui/Badge';
import { SelectField } from '../../components/ui/SelectionSheet';
import { AddAccountModal } from '../../components/forms/AddAccountModal';
import { AddKhatabookModal } from '../../components/forms/AddKhatabookModal';
import { KhatabookCommandCenter } from '../../components/khatabook/KhatabookCommandCenter';
import { CashVaultHero } from '../../components/cash/CashVaultHero';
import { DenominationBreakdownTable } from '../../components/cash/DenominationBreakdownTable';
import { CashDenominationEditorModal } from '../../components/cash/CashDenominationEditorModal';
import { AddCashVaultModal } from '../../components/cash/AddCashVaultModal';
import { CashTransferModal } from '../../components/cash/CashTransferModal';
import { CashVaultAnalytics } from '../../components/cash/CashVaultAnalytics';

// Step 4 Bank Components & Modals
import { BankDashboardHero } from '../../components/banks/BankDashboardHero';
import { BankCardGroup } from '../../components/banks/BankCardGroup';
import { BankAccountCard } from '../../components/banks/BankAccountCard';
import { FixedDepositCard } from '../../components/banks/FixedDepositCard';
import { AddBankAccountModal } from '../../components/banks/AddBankAccountModal';
import { EditBankAccountModal } from '../../components/banks/EditBankAccountModal';
import { BankAccountDetailModal } from '../../components/banks/BankAccountDetailModal';
import { AddFixedDepositModal } from '../../components/banks/AddFixedDepositModal';
import { EditFixedDepositModal } from '../../components/banks/EditFixedDepositModal';
import { BankTransferModal } from '../../components/banks/BankTransferModal';
import { FDActionModal } from '../../components/banks/FDActionModal';
import { BankAccountLifecycleModal, BankLifecycleModalMode } from '../../components/banks/BankAccountLifecycleModal';
import { normalizeBankStatus } from '../../services/bankAccountLifecycleService';
import { UpdateBankBalanceModal } from '../../components/banks/UpdateBankBalanceModal';
import { CloseBankAccountModal } from '../../components/banks/CloseBankAccountModal';
import { BankTransferHistoryModal } from '../../components/banks/BankTransferHistoryModal';
const BankAccountPurgeModal = React.lazy(() =>
  import('../../components/banks/BankAccountPurgeModal').then((m) => ({
    default: m.BankAccountPurgeModal,
  }))
);
import { STANDARD_DENOMINATIONS_LIST, getDenominationKey } from '../../components/cash/DenominationRow';

import { formatRupee, formatExactRupee, formatPriceUpdatedTime } from '../../utils/formatters';
import {
  AccountsDisplayMode,
  loadAccountsDisplayMode,
  saveAccountsDisplayMode,
} from '../../utils/accountsDisplayPrefs';
import {
  WalletDisplayMode,
  loadWalletsDisplayMode,
  saveWalletsDisplayMode,
} from '../../utils/walletsDisplayPrefs';
import { useFinancialData } from '../../context/FinancialDataContext';
import { BankAccount, FixedDepositAccount, CashDenomination, DigitalWallet } from '../../types';

// Step 5 Wallet Components & Modals
import { WalletDashboardHero } from '../../components/wallets/WalletDashboardHero';
import { WalletDistributionChart } from '../../components/wallets/WalletDistributionChart';
import { WalletCard } from '../../components/wallets/WalletCard';
import { AddWalletModal } from '../../components/wallets/AddWalletModal';
import { EditWalletModal } from '../../components/wallets/EditWalletModal';
import { UpdateWalletBalanceModal } from '../../components/wallets/UpdateWalletBalanceModal';
import { AddCashbackModal } from '../../components/wallets/AddCashbackModal';
import { CashbackModal, CashbackModalMode } from '../../components/wallets/CashbackModal';
import { CashbackSection } from '../../components/wallets/CashbackSection';
import { CashbackHistoryModal } from '../../components/wallets/CashbackHistoryModal';
import { WalletSpendModal } from '../../components/wallets/WalletSpendModal';
import { WalletTransferModal } from '../../components/wallets/WalletTransferModal';
import { ArchiveWalletModal } from '../../components/wallets/ArchiveWalletModal';
import { WalletHistoryModal } from '../../components/wallets/WalletHistoryModal';
import { WalletTransferHistoryModal } from '../../components/wallets/WalletTransferHistoryModal';

interface AccountsPageProps {
  onQuickUpdateClick: () => void;
  initialTab?: 'all' | 'banks' | 'cash' | 'wallets' | 'khatabook';
}

export const AccountsPage: React.FC<AccountsPageProps> = ({ onQuickUpdateClick, initialTab }) => {
  const [searchParams] = useSearchParams();
  const urlTab = searchParams.get('tab') as 'all' | 'banks' | 'cash' | 'wallets' | 'khatabook' | null;

  const [activeTab, setActiveTab] = useState<'all' | 'banks' | 'cash' | 'wallets' | 'khatabook'>(
    initialTab || (urlTab && ['all', 'banks', 'cash', 'wallets', 'khatabook'].includes(urlTab) ? urlTab : 'all')
  );

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    } else if (urlTab && ['all', 'banks', 'cash', 'wallets', 'khatabook'].includes(urlTab)) {
      setActiveTab(urlTab);
    }
  }, [initialTab, urlTab]);
  const [selectedCashVaultId, setSelectedCashVaultId] = useState<string | 'all'>('all');

  // Search, filter & display mode for banks
  const [bankSearchQuery, setBankSearchQuery] = useState<string>('');
  const [bankTypeFilter, setBankTypeFilter] = useState<'all' | 'savings' | 'salary' | 'current' | 'overdraft' | 'fd'>('all');
  const [bankStatusFilter, setBankStatusFilter] = useState<'all' | 'active' | 'inactive' | 'closed'>('all');
  const [displayMode, setDisplayMode] = useState<AccountsDisplayMode>(() => loadAccountsDisplayMode());
  const [pendingDelete, setPendingDelete] = useState<{
    type: 'bank' | 'fd';
    id: string;
    label: string;
    detail?: string;
  } | null>(null);
  const [isDeletingEntity, setIsDeletingEntity] = useState(false);

  const handleDisplayModeChange = (mode: AccountsDisplayMode) => {
    setDisplayMode(mode);
    saveAccountsDisplayMode(mode);
  };

  // Bank Modals state
  const [isAddBankAccountOpen, setIsAddBankAccountOpen] = useState(false);
  const [selectedAccountForEdit, setSelectedAccountForEdit] = useState<BankAccount | null>(null);
  const [selectedAccountForDetail, setSelectedAccountForDetail] = useState<BankAccount | null>(null);
  const [isAddFDOpen, setIsAddFDOpen] = useState(false);
  const [isBankTransferOpen, setIsBankTransferOpen] = useState(false);
  const [transferDefaultBankId, setTransferDefaultBankId] = useState<string | undefined>();
  const [isTransferHistoryOpen, setIsTransferHistoryOpen] = useState(false);

  const [selectedAccountForBalanceUpdate, setSelectedAccountForBalanceUpdate] = useState<BankAccount | null>(null);
  const [selectedAccountForClosure, setSelectedAccountForClosure] = useState<BankAccount | null>(null);
  const [lifecycleModal, setLifecycleModal] = useState<{
    mode: BankLifecycleModalMode;
    account: BankAccount;
  } | null>(null);
  const [selectedAccountForPurge, setSelectedAccountForPurge] = useState<BankAccount | null>(null);

  const [selectedFDForAction, setSelectedFDForAction] = useState<FixedDepositAccount | null>(null);
  const [selectedFDForEdit, setSelectedFDForEdit] = useState<FixedDepositAccount | null>(null);
  const [fdInitialAction, setFdInitialAction] = useState<'withdraw' | 'renew' | 'close'>('withdraw');

  // Wallet State & Modals
  const [walletSearchQuery, setWalletSearchQuery] = useState<string>('');
  const [walletFilter, setWalletFilter] = useState<'all' | 'active' | 'archived' | 'included' | 'excluded'>('all');
  const [walletSortBy, setWalletSortBy] = useState<'balance_desc' | 'balance_asc' | 'recent' | 'name'>('balance_desc');
  const [isAddWalletOpen, setIsAddWalletOpen] = useState<boolean>(false);
  const [selectedWalletForEdit, setSelectedWalletForEdit] = useState<DigitalWallet | null>(null);
  const [selectedWalletForBalanceUpdate, setSelectedWalletForBalanceUpdate] = useState<DigitalWallet | null>(null);
  const [selectedWalletForCashback, setSelectedWalletForCashback] = useState<DigitalWallet | null>(null);
  const [isCashbackModalOpen, setIsCashbackModalOpen] = useState<boolean>(false);
  const [cashbackModalMode, setCashbackModalMode] = useState<CashbackModalMode>('earn');
  const [isCashbackHistoryOpen, setIsCashbackHistoryOpen] = useState<boolean>(false);
  const [selectedWalletForSpend, setSelectedWalletForSpend] = useState<DigitalWallet | null>(null);
  const [isWalletTransferOpen, setIsWalletTransferOpen] = useState<boolean>(false);
  const [walletTransferInitialWalletId, setWalletTransferInitialWalletId] = useState<string | undefined>();
  const [walletTransferInitialMode, setWalletTransferInitialMode] = useState<any>('bank_to_wallet');
  const [isWalletTransferHistoryOpen, setIsWalletTransferHistoryOpen] = useState<boolean>(false);
  const [selectedWalletForTransferHistory, setSelectedWalletForTransferHistory] = useState<DigitalWallet | null>(null);
  const [selectedWalletForArchive, setSelectedWalletForArchive] = useState<DigitalWallet | null>(null);
  const [selectedWalletForHistory, setSelectedWalletForHistory] = useState<DigitalWallet | null>(null);
  const [walletDisplayMode, setWalletDisplayMode] = useState<WalletDisplayMode>(() => loadWalletsDisplayMode());
  const [pendingDeleteWallet, setPendingDeleteWallet] = useState<DigitalWallet | null>(null);
  const [isDeletingWallet, setIsDeletingWallet] = useState<boolean>(false);

  const handleWalletDisplayModeChange = (mode: WalletDisplayMode) => {
    setWalletDisplayMode(mode);
    saveWalletsDisplayMode(mode);
  };

  // Other Modals state
  const [isAddAccountModalOpen, setIsAddAccountModalOpen] = useState(false);
  const [isAddKhatabookModalOpen, setIsAddKhatabookModalOpen] = useState(false);
  const [isDenomEditorOpen, setIsDenomEditorOpen] = useState(false);
  const [isAddCashVaultOpen, setIsAddCashVaultOpen] = useState(false);
  const [isCashTransferOpen, setIsCashTransferOpen] = useState(false);
  const [cashTransferMode, setCashTransferMode] = useState<'transfer' | 'atm'>('transfer');

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const {
    banks,
    bankAccounts,
    fixedDeposits,
    cashHoldings,
    wallets,
    khatabookEntries,
    khatabookSummary,
    bankPosition,
    walletPosition,
    cashbackSummary,
    updateCashDenominations,
    toggleSettleKhatabook,
    archiveBankAccount,
    restoreBankAccount,
    deleteBankAccount,
    archiveFixedDeposit,
    restoreFixedDeposit,
    deleteFixedDeposit,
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
    deleteCashHolding,
    deleteKhatabookEntry,
    transferBankToWallet,
    transferWalletToBank,
    transferWalletToWallet,
    transferCashToWallet,
    transferWalletToCash,
    balanceHistory,
    walletTransactions,
    auditEvents,
    transfers,
    snapshots,
  } = useFinancialData();

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const activeBanks = bankAccounts.filter((b) => normalizeBankStatus(b.status) === 'active');
  const inactiveBanks = bankAccounts.filter((b) => normalizeBankStatus(b.status) === 'inactive');
  const closedBanks = bankAccounts.filter((b) => normalizeBankStatus(b.status) === 'closed');
  const statusScopedBanks =
    bankStatusFilter === 'active'
      ? activeBanks
      : bankStatusFilter === 'inactive'
      ? inactiveBanks
      : bankStatusFilter === 'closed'
      ? closedBanks
      : bankAccounts;
  const activeFds = fixedDeposits.filter((f) => f.status === 'active');
  const activeCash = cashHoldings.filter((c) => c.status === 'active');
  const activeWallets = wallets.filter((w) => w.status === 'active');
  const activeKb = khatabookEntries.filter((k) => k.status === 'active');

  const totalBankBalance = activeBanks.reduce((sum, b) => sum + Number(b.balance || 0), 0);
  const totalFDBalance = activeFds.reduce((sum, f) => sum + Number(f.balance !== undefined && f.balance !== null ? f.balance : f.principal || 0), 0);
  const totalCashBalance = activeCash.reduce((sum, c) => sum + Number(c.balance || 0), 0);
  const totalWalletBalance = activeWallets.reduce((sum, w) => sum + Number(w.balance || 0), 0);
  const totalReceivables = activeKb.filter((k) => k.type === 'receivable' && !k.isSettled).reduce((sum, k) => sum + Number(k.amount || 0), 0);
  const totalPayables = activeKb.filter((k) => k.type === 'payable' && !k.isSettled).reduce((sum, k) => sum + Number(k.amount || 0), 0);

  const totalLiquid = totalBankBalance + totalFDBalance + totalCashBalance + totalWalletBalance;

  // Selected cash vault for denomination display
  const currentCashVault = selectedCashVaultId === 'all'
    ? null
    : activeCash.find((c) => c.id === selectedCashVaultId);

  // Helper to normalize denomination keys using canonical mapping
  const getNormKey = (d: { denomination: number; type?: string; variantKey?: string }) =>
    getDenominationKey(d);

  // Compute aggregated denominations for 'all' or specific vault
  const displayedDenominations: CashDenomination[] = useMemo(() => {
    if (currentCashVault && currentCashVault.denominations) {
      return currentCashVault.denominations;
    }

    const aggMap: Record<string, CashDenomination> = {};

    // Seed standard structure so all rows are present
    STANDARD_DENOMINATIONS_LIST.forEach((cfg) => {
      aggMap[cfg.key] = {
        denomination: cfg.denomination,
        count: 0,
        oldCount: 0,
        newCount: 0,
        type: cfg.type,
        variantKey: cfg.key,
      };
    });

    activeCash.forEach((vault) => {
      vault.denominations?.forEach((d) => {
        const key = getNormKey(d);

        if (!aggMap[key]) {
          aggMap[key] = {
            denomination: d.denomination,
            count: 0,
            oldCount: 0,
            newCount: 0,
            type: d.type || (d.denomination >= 50 ? 'note' : d.denomination <= 5 ? 'coin' : 'both'),
            variantKey: key,
          };
        }

        const o = Number(d.oldCount || 0);
        const explicitSum = o + Number(d.newCount || 0);
        const c = explicitSum > 0 ? explicitSum : Number(d.count || 0);
        const n = Number(d.newCount || 0) > 0 ? Number(d.newCount) : Math.max(0, c - o);
        aggMap[key].oldCount = (aggMap[key].oldCount || 0) + o;
        aggMap[key].newCount = (aggMap[key].newCount || 0) + n;
        aggMap[key].count = (aggMap[key].count || 0) + c;
      });
    });

    return Object.values(aggMap);
  }, [currentCashVault, activeCash]);

  const { totalNotesCount, totalCoinsCount } = useMemo(() => {
    let notes = 0;
    let coins = 0;
    displayedDenominations.forEach((d) => {
      const explicitVariantsSum = Number(d.oldCount || 0) + Number(d.newCount || 0);
      const count = Math.max(0, Number(d.count !== undefined ? d.count : explicitVariantsSum));
      if (d.type === 'coin') {
        coins += count;
      } else if (d.type === 'both') {
        notes += Number(d.oldCount || 0);
        coins += Number(d.newCount || 0);
      } else {
        notes += count;
      }
    });
    return { totalNotesCount: notes, totalCoinsCount: coins };
  }, [displayedDenominations]);

  const currentDisplayCash = currentCashVault ? Number(currentCashVault.balance || 0) : totalCashBalance;

  const lastVaultUpdatedTimestamp = currentCashVault?.lastUpdated || currentCashVault?.updatedAt || activeCash[0]?.lastUpdated || activeCash[0]?.updatedAt;
  const vaultUpdatedDisplay = lastVaultUpdatedTimestamp ? formatPriceUpdatedTime(lastVaultUpdatedTimestamp) : undefined;

  const handleUpdateSingleDenom = async (updated: CashDenomination) => {
    const targetVault = currentCashVault || activeCash[0];
    if (!targetVault) return;

    const targetKey = getNormKey(updated);

    const existingDenoms = targetVault.denominations || [];
    const otherDenoms = existingDenoms.filter((d) => getNormKey(d) !== targetKey);
    const normalizedUpdated: CashDenomination = {
      ...updated,
      variantKey: targetKey,
    };
    const newDenoms = [...otherDenoms, normalizedUpdated];

    await updateCashDenominations(targetVault.id, newDenoms);
    showToast(`✓ Updated ₹${updated.denomination} ${updated.type === 'coin' ? 'coin' : 'notes'} count`);
  };

  // Grouped Banks Computation
  const groupedBankInstitutions = useMemo(() => {
    const query = (bankSearchQuery || '').toLowerCase().trim();

    // Group active accounts by bankId or institutionName
    const bankGroupsMap = new Map<
      string,
      {
        bank?: (typeof banks)[0];
        accounts: BankAccount[];
        fixedDeposits: FixedDepositAccount[];
      }
    >();

    // Initialize with known bank institutions
    banks.forEach((b) => {
      bankGroupsMap.set(b.id, {
        bank: b,
        accounts: [],
        fixedDeposits: [],
      });
    });

    // Distribute accounts (scoped by lifecycle status filter)
    statusScopedBanks.forEach((acc) => {
      // Filter by type
      if (bankTypeFilter !== 'all' && bankTypeFilter !== 'fd' && acc.accountType !== bankTypeFilter) {
        return;
      }
      if (bankTypeFilter === 'fd') return;

      // Filter by search query (bank name, nickname, type, masked identifier)
      if (
        query &&
        !(acc.name || '').toLowerCase().includes(query) &&
        !(acc.displayName || '').toLowerCase().includes(query) &&
        !(acc.institutionName || '').toLowerCase().includes(query) &&
        !(acc.bankName || '').toLowerCase().includes(query) &&
        !(acc.accountType || '').toLowerCase().includes(query) &&
        !(acc.accountNumberMasked || '').toLowerCase().includes(query) &&
        !(acc.last4 || '').toLowerCase().includes(query)
      ) {
        return;
      }

      const instLabel = (acc.institutionName || acc.bankName || '').trim();
      const instLower = instLabel.toLowerCase();
      let key = acc.bankId;
      if (!key || !bankGroupsMap.has(key)) {
        // Try matching by institutionName
        const matchingBank = instLower
          ? banks.find((b) => (b.name || '').trim().toLowerCase() === instLower)
          : undefined;
        key = matchingBank ? matchingBank.id : instLabel || 'other';
      }

      if (!bankGroupsMap.has(key)) {
        bankGroupsMap.set(key, {
          accounts: [],
          fixedDeposits: [],
        });
      }
      bankGroupsMap.get(key)!.accounts.push(acc);
    });

    // Distribute FDs (only when status filter is all or active)
    activeFds.forEach((fd) => {
      if (bankStatusFilter === 'inactive' || bankStatusFilter === 'closed') return;
      if (bankTypeFilter !== 'all' && bankTypeFilter !== 'fd') return;

      if (
        query &&
        !(fd.name || '').toLowerCase().includes(query) &&
        !(fd.displayName || '').toLowerCase().includes(query) &&
        !(fd.institutionName || '').toLowerCase().includes(query) &&
        !(fd.bankName || '').toLowerCase().includes(query)
      ) {
        return;
      }

      const fdInstLabel = (fd.institutionName || fd.bankName || '').trim();
      const fdInstLower = fdInstLabel.toLowerCase();
      let key = fd.bankId;
      if (!key || !bankGroupsMap.has(key)) {
        const matchingBank = fdInstLower
          ? banks.find((b) => (b.name || '').trim().toLowerCase() === fdInstLower)
          : undefined;
        key = matchingBank ? matchingBank.id : fdInstLabel || 'other';
      }

      if (!bankGroupsMap.has(key)) {
        bankGroupsMap.set(key, {
          accounts: [],
          fixedDeposits: [],
        });
      }
      bankGroupsMap.get(key)!.fixedDeposits.push(fd);
    });

    // Filter out empty groups unless user is searching
    return Array.from(bankGroupsMap.values()).filter(
      (g) => g.accounts.length > 0 || g.fixedDeposits.length > 0
    );
  }, [banks, statusScopedBanks, activeFds, bankSearchQuery, bankTypeFilter, bankStatusFilter]);

  const filteredBankAccounts = useMemo(() => {
    if (bankTypeFilter === 'fd') return [];
    const query = (bankSearchQuery || '').toLowerCase().trim();
    return statusScopedBanks.filter((acc) => {
      if (bankTypeFilter !== 'all' && acc.accountType !== bankTypeFilter) return false;
      if (
        query &&
        !(acc.name || '').toLowerCase().includes(query) &&
        !(acc.displayName || '').toLowerCase().includes(query) &&
        !(acc.institutionName || '').toLowerCase().includes(query) &&
        !(acc.bankName || '').toLowerCase().includes(query) &&
        !(acc.accountType || '').toLowerCase().includes(query) &&
        !(acc.accountNumberMasked || '').toLowerCase().includes(query) &&
        !(acc.last4 || '').toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [statusScopedBanks, bankSearchQuery, bankTypeFilter]);

  const filteredFixedDeposits = useMemo(() => {
    if (bankStatusFilter === 'inactive' || bankStatusFilter === 'closed') return [];
    if (bankTypeFilter !== 'all' && bankTypeFilter !== 'fd') return [];
    const query = (bankSearchQuery || '').toLowerCase().trim();
    return activeFds.filter((fd) => {
      if (
        query &&
        !(fd.name || '').toLowerCase().includes(query) &&
        !(fd.displayName || '').toLowerCase().includes(query) &&
        !(fd.institutionName || '').toLowerCase().includes(query) &&
        !(fd.bankName || '').toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [activeFds, bankSearchQuery, bankTypeFilter]);

  // Filtered and Sorted Digital Wallets Computation
  const filteredWallets = useMemo(() => {
    const query = (walletSearchQuery || '').toLowerCase().trim();

    return wallets
      .filter((w) => {
        // Status & Net Worth filters
        const isArchived = w.status === 'archived' || w.status === 'closed';
        if (walletFilter === 'active' && isArchived) return false;
        if (walletFilter === 'archived' && !isArchived) return false;
        if (walletFilter === 'included' && (isArchived || w.includeInNetWorth === false)) return false;
        if (walletFilter === 'excluded' && (isArchived || w.includeInNetWorth !== false)) return false;

        // Search query
        if (query) {
          const matchName = (w.displayName || w.name || '').toLowerCase().includes(query);
          const matchProvider = (w.provider || '').toLowerCase().includes(query);
          const matchProviderName = (w.providerName || '').toLowerCase().includes(query);
          const matchNotes = (w.notes || '').toLowerCase().includes(query);
          const matchMobile = (w.linkedMobile || '').toLowerCase().includes(query);
          if (!matchName && !matchProvider && !matchProviderName && !matchNotes && !matchMobile) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        if (walletSortBy === 'balance_desc') return Number(b.balance || 0) - Number(a.balance || 0);
        if (walletSortBy === 'balance_asc') return Number(a.balance || 0) - Number(b.balance || 0);
        if (walletSortBy === 'name') {
          return (a.displayName || a.name || '').localeCompare(b.displayName || b.name || '');
        }
        return new Date(b.updatedAt || b.lastUpdated || 0).getTime() - new Date(a.updatedAt || a.lastUpdated || 0).getTime();
      });
  }, [wallets, walletSearchQuery, walletFilter, walletSortBy]);

  // Live dynamic resolved objects for edit and detail modals
  const activeAccountForEdit = selectedAccountForEdit
    ? bankAccounts.find((a) => a.id === selectedAccountForEdit.id) || selectedAccountForEdit
    : null;

  const activeAccountForDetail = selectedAccountForDetail
    ? bankAccounts.find((a) => a.id === selectedAccountForDetail.id) || selectedAccountForDetail
    : null;

  return (
    <div id="afinity-accounts-page" className="space-y-6 animate-in fade-in duration-300">
      {/* Top Banner: Liquid Cash & Vaults Overview */}
      <div
        data-ui-v2=""
        id="afinity-accounts-overview-banner"
        className="relative overflow-hidden rounded-[var(--radius-2xl,1.5rem)] p-5 sm:p-6 bg-[var(--color-bg-card)] border border-[var(--color-border-default)] shadow-[var(--card-shadow)]"
      >
        {/* Subtle hairline top champagne/bronze accent */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--color-accent-primary)] to-transparent opacity-60"
        />

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--color-accent-primary)]">
                Private Banking & Liquidity
              </span>
            </div>
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <MoneyDisplay
                amount={totalLiquid}
                size="2xl"
                className="font-display tracking-tight text-[var(--color-text-primary)]"
              />
            </div>
            <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
              Across{' '}
              <span className="tabular-nums text-[var(--color-text-secondary)] font-medium">
                {activeBanks.length}
              </span>{' '}
              bank {activeBanks.length === 1 ? 'account' : 'accounts'},{' '}
              <span className="tabular-nums text-[var(--color-text-secondary)] font-medium">
                {activeFds.length}
              </span>{' '}
              {activeFds.length === 1 ? 'FD' : 'FDs'},{' '}
              <span className="tabular-nums text-[var(--color-text-secondary)] font-medium">
                {activeCash.length}
              </span>{' '}
              cash {activeCash.length === 1 ? 'vault' : 'vaults'} &{' '}
              <span className="tabular-nums text-[var(--color-text-secondary)] font-medium">
                {activeWallets.length}
              </span>{' '}
              {activeWallets.length === 1 ? 'wallet' : 'wallets'}.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            <button
              type="button"
              id="btn-vault-banner-transfer"
              onClick={() => {
                setTransferDefaultBankId(undefined);
                setIsBankTransferOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-elevated)] border border-[var(--color-border-strong)] text-[var(--color-text-primary)] text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              <span>Transfer</span>
            </button>
            <button
              type="button"
              id="btn-vault-banner-add-bank"
              onClick={() => setIsAddBankAccountOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[var(--color-accent-primary)] hover:opacity-92 text-[var(--color-accent-contrast)] text-xs font-bold shadow-sm transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Account</span>
            </button>
          </div>
        </div>
      </div>

      {/* Vault Navigation Tabs */}
      <div
        data-ui-v2=""
        role="tablist"
        aria-label="Account vaults"
        className="flex items-center gap-1 p-1.5 bg-[var(--color-bg-card)] rounded-2xl border border-[var(--color-border-default)] overflow-x-auto no-scrollbar"
      >
        {[
          { key: 'all' as const, label: 'All Vaults' },
          { key: 'banks' as const, label: `Banks & FDs (${activeBanks.length + activeFds.length})` },
          { key: 'cash' as const, label: `Cash Vault (${formatRupee(totalCashBalance)})` },
          { key: 'wallets' as const, label: `Wallets (${formatRupee(totalWalletBalance)})` },
          { key: 'khatabook' as const, label: `Dues (${khatabookSummary.activeReceivablesCount + khatabookSummary.activePayablesCount})` },
        ].map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              id={`tab-vault-${tab.key}`}
              role="tab"
              aria-selected={isActive}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer tabular-nums ${
                isActive
                  ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)] border border-[var(--color-border-highlight)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ========================================================================= */}
      {/* 1. BANK ACCOUNTS & FIXED DEPOSITS DASHBOARD (When on 'banks' or 'all') */}
      {/* ========================================================================= */}
      {(activeTab === 'all' || activeTab === 'banks') && (
        <div className="space-y-5 pt-1" data-ui-v2="">
          {/* Bank Dashboard Hero */}
          <BankDashboardHero
            bankPosition={bankPosition}
            onNewTransferClick={() => {
              setTransferDefaultBankId(undefined);
              setIsBankTransferOpen(true);
            }}
            onNewAccountClick={() => setIsAddBankAccountOpen(true)}
            onNewFDClick={() => setIsAddFDOpen(true)}
            onExportPdfClick={() => {
              window.dispatchEvent(new CustomEvent('afinity-open-pdf-export', { detail: { category: 'banks' } }));
            }}
          />

          {/* Search, Type Filters, Logs & 4-Mode Display Switcher */}
          <div
            data-ui-v2=""
            className="rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] p-3 sm:p-3.5 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              {/* Search Input */}
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[var(--color-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="input-bank-search"
                  type="text"
                  value={bankSearchQuery}
                  onChange={(e) => setBankSearchQuery(e.target.value)}
                  placeholder="Search bank name, nickname, or last 4 digits..."
                  className="w-full min-h-[42px] pl-10 pr-9 py-2 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] text-xs focus:outline-none focus:border-[var(--color-accent-primary)] transition-colors"
                />
                {bankSearchQuery && (
                  <button
                    type="button"
                    aria-label="Clear bank search"
                    onClick={() => setBankSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* 4-Mode Display Switcher + Transfer Logs */}
              <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                <div
                  role="group"
                  aria-label="Accounts display mode"
                  className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)]"
                >
                  {[
                    { key: 'groups' as const, label: 'Groups', Icon: Layers },
                    { key: 'cards' as const, label: 'Cards', Icon: LayoutGrid },
                    { key: 'ledger' as const, label: 'Ledger', Icon: List },
                    { key: 'compact' as const, label: 'Compact', Icon: Rows3 },
                  ].map(({ key, label, Icon }) => {
                    const active = displayMode === key;
                    return (
                      <button
                        key={key}
                        id={`btn-display-mode-${key}`}
                        type="button"
                        onClick={() => handleDisplayModeChange(key)}
                        title={`${label} view`}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-all cursor-pointer ${
                          active
                            ? 'bg-[var(--color-bg-elevated)] text-[var(--color-accent-primary)] border border-[var(--color-border-highlight)] shadow-sm'
                            : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-transparent'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span className="hidden xs:inline sm:inline">{label}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  id="btn-bank-transfer-logs"
                  onClick={() => setIsTransferHistoryOpen(true)}
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-elevated)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] text-xs font-semibold transition-all whitespace-nowrap cursor-pointer"
                  title="View Transfer Logs"
                >
                  <History className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                  <span>Logs</span>
                </button>
              </div>
            </div>

            {/* Type Filter Strip (Hairline top divider) */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-2 border-t border-[var(--color-divider)]">
              <Filter className="w-3.5 h-3.5 text-[var(--color-text-dim)] shrink-0 mr-1" />
              {[
                { key: 'all' as const, label: 'All' },
                { key: 'salary' as const, label: 'Salary' },
                { key: 'savings' as const, label: 'Savings' },
                { key: 'current' as const, label: 'Current' },
                { key: 'overdraft' as const, label: 'Overdraft' },
                { key: 'fd' as const, label: 'Fixed Deposits' },
              ].map((f) => {
                const active = bankTypeFilter === f.key;
                return (
                  <button
                    key={f.key}
                    id={`btn-bank-filter-${f.key}`}
                    type="button"
                    onClick={() => setBankTypeFilter(f.key)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                      active
                        ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)] border border-[var(--color-border-highlight)]'
                        : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] border border-transparent'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
              <span className="h-4 w-px bg-[var(--color-divider)] mx-1 shrink-0" />
              {[
                { key: 'all' as const, label: `All (${bankAccounts.length})` },
                { key: 'active' as const, label: `Active (${activeBanks.length})` },
                { key: 'inactive' as const, label: `Inactive (${inactiveBanks.length})` },
                { key: 'closed' as const, label: `Closed (${closedBanks.length})` },
              ].map((sf) => {
                const active = bankStatusFilter === sf.key;
                return (
                  <button
                    key={sf.key}
                    id={`btn-bank-status-${sf.key}`}
                    type="button"
                    onClick={() => setBankStatusFilter(sf.key)}
                    className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-all cursor-pointer ${
                      active
                        ? 'bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)] border border-[var(--color-border-strong)]'
                        : 'text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] border border-transparent'
                    }`}
                  >
                    {sf.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bank Accounts & Fixed Deposits Content (4 Display Modes) */}
          <div className="space-y-5" data-display-mode={displayMode}>
            {groupedBankInstitutions.length === 0 ? (
              <div
                data-ui-v2=""
                id="accounts-empty-state"
                className="p-8 sm:p-10 rounded-[var(--radius-2xl,1.5rem)] bg-[var(--color-bg-card)] border border-[var(--color-border-default)] text-center space-y-3"
              >
                <div className="w-12 h-12 rounded-2xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)] flex items-center justify-center mx-auto text-[var(--color-accent-primary)]">
                  {bankTypeFilter === 'fd' ? (
                    <PiggyBank className="w-6 h-6" />
                  ) : (
                    <Landmark className="w-6 h-6" />
                  )}
                </div>
                <div className="font-display text-lg text-[var(--color-text-primary)]">
                  {activeBanks.length === 0 && activeFds.length === 0
                    ? 'No banking instruments yet'
                    : bankTypeFilter === 'fd' && activeFds.length === 0
                    ? 'No active Fixed Deposits'
                    : 'No matching accounts found'}
                </div>
                <p className="text-xs text-[var(--color-text-muted)] max-w-sm mx-auto leading-relaxed">
                  {activeBanks.length === 0 && activeFds.length === 0
                    ? 'Add your savings, salary, current, or overdraft bank accounts and Fixed Deposits to establish your private banking ledger.'
                    : bankTypeFilter === 'fd' && activeFds.length === 0
                    ? 'Record a new or existing Fixed Deposit certificate to track yields, accrued value, and maturity dates.'
                    : 'Try adjusting your search phrase or clearing the active instrument filter.'}
                </p>
                <div className="flex items-center justify-center gap-2.5 pt-2 flex-wrap">
                  {(bankSearchQuery || bankTypeFilter !== 'all') && (activeBanks.length > 0 || activeFds.length > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setBankSearchQuery('');
                        setBankTypeFilter('all');
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-strong)] text-[var(--color-text-primary)] text-xs font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Clear Filters</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => (bankTypeFilter === 'fd' ? setIsAddFDOpen(true) : setIsAddBankAccountOpen(true))}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{bankTypeFilter === 'fd' ? 'Add Fixed Deposit' : 'Add Bank Account'}</span>
                  </button>
                </div>
              </div>
            ) : displayMode === 'groups' ? (
              <div className="space-y-4">
                {groupedBankInstitutions.map((grp, idx) => (
                  <BankCardGroup
                    key={grp.bank?.id || `bank-grp-${idx}`}
                    bank={grp.bank}
                    accounts={grp.accounts}
                    fixedDeposits={grp.fixedDeposits}
                    accountVariant="card"
                    onUpdateBalance={(acc) => setSelectedAccountForBalanceUpdate(acc)}
                    onEditAccount={(acc) => setSelectedAccountForEdit(acc)}
                    onViewDetails={(acc) => setSelectedAccountForDetail(acc)}
                    onTransfer={(acc) => {
                      setTransferDefaultBankId(acc.id);
                      setIsBankTransferOpen(true);
                    }}
                    onCloseAccount={(acc) => setLifecycleModal({ mode: 'close', account: acc })}
                    onDeactivateAccount={(acc) => setLifecycleModal({ mode: 'deactivate', account: acc })}
                    onReactivateAccount={(acc) => setLifecycleModal({ mode: 'reactivate', account: acc })}
                    onReopenAccount={(acc) => setLifecycleModal({ mode: 'reopen', account: acc })}
                    onDeleteAccount={(acc) => setLifecycleModal({ mode: 'delete', account: acc })}
                    onPurgeAccount={(acc) => setSelectedAccountForPurge(acc)}
                    onArchiveAccountToggle={(acc) => {
                      const st = normalizeBankStatus(acc.status);
                      setLifecycleModal({ mode: st === 'closed' ? 'reopen' : 'close', account: acc });
                    }}
                    onFDActionClick={(fd, action) => {
                      setSelectedFDForAction(fd);
                      setFdInitialAction(action);
                    }}
                    onFDEdit={(fd) => {
                      setSelectedFDForEdit(fd);
                    }}
                    onFDArchiveToggle={async (fd) => {
                      if (fd.status === 'archived') {
                        await restoreFixedDeposit(fd.id);
                        showToast(`Restored ${fd.name}`);
                      } else {
                        await archiveFixedDeposit(fd.id);
                        showToast(`Archived ${fd.name}`);
                      }
                    }}
                    onDeleteFD={(fd) => {
                      setPendingDelete({
                        type: 'fd',
                        id: fd.id,
                        label: fd.displayName || fd.name,
                        detail: `${fd.institutionName || fd.bankName || 'Fixed Deposit'} · Principal ${formatExactRupee(Number(fd.principal ?? fd.balance ?? 0))}`,
                      });
                    }}
                    onAddAccountToBank={() => setIsAddBankAccountOpen(true)}
                  />
                ))}
              </div>
            ) : displayMode === 'cards' ? (
              <div className="space-y-6">
                {filteredBankAccounts.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between px-0.5">
                      <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--color-text-muted)]">
                        Signature Bank Accounts ({filteredBankAccounts.length})
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {filteredBankAccounts.map((acc) => (
                        <BankAccountCard
                          key={acc.id}
                          account={acc}
                          variant="card"
                          onUpdateBalance={(a) => setSelectedAccountForBalanceUpdate(a)}
                          onEditAccount={(a) => setSelectedAccountForEdit(a)}
                          onViewDetails={(a) => setSelectedAccountForDetail(a)}
                          onTransfer={(a) => {
                            setTransferDefaultBankId(a.id);
                            setIsBankTransferOpen(true);
                          }}
                          onCloseAccount={(a) => setLifecycleModal({ mode: 'close', account: a })}
                          onDeactivateAccount={(a) => setLifecycleModal({ mode: 'deactivate', account: a })}
                          onReactivateAccount={(a) => setLifecycleModal({ mode: 'reactivate', account: a })}
                          onReopenAccount={(a) => setLifecycleModal({ mode: 'reopen', account: a })}
                          onArchiveToggle={(a) => {
                            const st = normalizeBankStatus(a.status);
                            setLifecycleModal({ mode: st === 'closed' ? 'reopen' : 'close', account: a });
                          }}
                          onDeleteAccount={(a) => setLifecycleModal({ mode: 'delete', account: a })}
                          onPurgeAccount={(a) => setSelectedAccountForPurge(a)}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {filteredFixedDeposits.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between px-0.5">
                      <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--color-text-muted)]">
                        Fixed Deposit Certificates ({filteredFixedDeposits.length})
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {filteredFixedDeposits.map((fd) => (
                        <FixedDepositCard
                          key={fd.id}
                          fd={fd}
                          variant="certificate"
                          onActionClick={(item, action) => {
                            setSelectedFDForAction(item);
                            setFdInitialAction(action);
                          }}
                          onEdit={(item) => setSelectedFDForEdit(item)}
                          onArchiveToggle={async (item) => {
                            if (item.status === 'archived') {
                              await restoreFixedDeposit(item.id);
                              showToast(`Restored ${item.name}`);
                            } else {
                              await archiveFixedDeposit(item.id);
                              showToast(`Archived ${item.name}`);
                            }
                          }}
                          onDeleteFD={(item) =>
                            setPendingDelete({
                              type: 'fd',
                              id: item.id,
                              label: item.displayName || item.name,
                              detail: `${item.institutionName || item.bankName || 'Fixed Deposit'} · Principal ${formatExactRupee(Number(item.principal ?? item.balance ?? 0))}`,
                            })
                          }
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : displayMode === 'ledger' ? (
              <div className="rounded-[var(--radius-2xl,1.5rem)] bg-[var(--color-bg-card)] border border-[var(--color-border-default)] overflow-hidden">
                {filteredBankAccounts.length > 0 && (
                  <div>
                    <div className="px-4 py-2.5 border-b border-[var(--color-divider)] bg-[var(--color-bg-subtle)] flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--color-text-muted)]">
                        Bank Accounts Ledger
                      </span>
                      <span className="text-[11px] tabular-nums text-[var(--color-text-dim)]">
                        {filteredBankAccounts.length} {filteredBankAccounts.length === 1 ? 'entry' : 'entries'}
                      </span>
                    </div>
                    <div className="divide-y divide-[var(--color-divider)]">
                      {filteredBankAccounts.map((acc) => (
                        <BankAccountCard
                          key={acc.id}
                          account={acc}
                          variant="ledger"
                          onUpdateBalance={(a) => setSelectedAccountForBalanceUpdate(a)}
                          onEditAccount={(a) => setSelectedAccountForEdit(a)}
                          onViewDetails={(a) => setSelectedAccountForDetail(a)}
                          onTransfer={(a) => {
                            setTransferDefaultBankId(a.id);
                            setIsBankTransferOpen(true);
                          }}
                          onCloseAccount={(a) => setLifecycleModal({ mode: 'close', account: a })}
                          onDeactivateAccount={(a) => setLifecycleModal({ mode: 'deactivate', account: a })}
                          onReactivateAccount={(a) => setLifecycleModal({ mode: 'reactivate', account: a })}
                          onReopenAccount={(a) => setLifecycleModal({ mode: 'reopen', account: a })}
                          onArchiveToggle={(a) => {
                            const st = normalizeBankStatus(a.status);
                            setLifecycleModal({ mode: st === 'closed' ? 'reopen' : 'close', account: a });
                          }}
                          onDeleteAccount={(a) => setLifecycleModal({ mode: 'delete', account: a })}
                          onPurgeAccount={(a) => setSelectedAccountForPurge(a)}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {filteredFixedDeposits.length > 0 && (
                  <div className={filteredBankAccounts.length > 0 ? 'border-t border-[var(--color-border-strong)]' : ''}>
                    <div className="px-4 py-2.5 border-b border-[var(--color-divider)] bg-[var(--color-bg-subtle)] flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--color-text-muted)]">
                        Term Deposits Ledger
                      </span>
                      <span className="text-[11px] tabular-nums text-[var(--color-text-dim)]">
                        {filteredFixedDeposits.length} {filteredFixedDeposits.length === 1 ? 'certificate' : 'certificates'}
                      </span>
                    </div>
                    <div className="divide-y divide-[var(--color-divider)]">
                      {filteredFixedDeposits.map((fd) => (
                        <FixedDepositCard
                          key={fd.id}
                          fd={fd}
                          variant="ledger"
                          onActionClick={(item, action) => {
                            setSelectedFDForAction(item);
                            setFdInitialAction(action);
                          }}
                          onEdit={(item) => setSelectedFDForEdit(item)}
                          onArchiveToggle={async (item) => {
                            if (item.status === 'archived') {
                              await restoreFixedDeposit(item.id);
                              showToast(`Restored ${item.name}`);
                            } else {
                              await archiveFixedDeposit(item.id);
                              showToast(`Archived ${item.name}`);
                            }
                          }}
                          onDeleteFD={(item) =>
                            setPendingDelete({
                              type: 'fd',
                              id: item.id,
                              label: item.displayName || item.name,
                              detail: `${item.institutionName || item.bankName || 'Fixed Deposit'} · Principal ${formatExactRupee(Number(item.principal ?? item.balance ?? 0))}`,
                            })
                          }
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-5">
                {filteredBankAccounts.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--color-text-muted)] px-0.5">
                      Compact Portfolio ({filteredBankAccounts.length})
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {filteredBankAccounts.map((acc) => (
                        <BankAccountCard
                          key={acc.id}
                          account={acc}
                          variant="compact"
                          onUpdateBalance={(a) => setSelectedAccountForBalanceUpdate(a)}
                          onEditAccount={(a) => setSelectedAccountForEdit(a)}
                          onViewDetails={(a) => setSelectedAccountForDetail(a)}
                          onTransfer={(a) => {
                            setTransferDefaultBankId(a.id);
                            setIsBankTransferOpen(true);
                          }}
                          onCloseAccount={(a) => setLifecycleModal({ mode: 'close', account: a })}
                          onDeactivateAccount={(a) => setLifecycleModal({ mode: 'deactivate', account: a })}
                          onReactivateAccount={(a) => setLifecycleModal({ mode: 'reactivate', account: a })}
                          onReopenAccount={(a) => setLifecycleModal({ mode: 'reopen', account: a })}
                          onArchiveToggle={(a) => {
                            const st = normalizeBankStatus(a.status);
                            setLifecycleModal({ mode: st === 'closed' ? 'reopen' : 'close', account: a });
                          }}
                          onDeleteAccount={(a) => setLifecycleModal({ mode: 'delete', account: a })}
                          onPurgeAccount={(a) => setSelectedAccountForPurge(a)}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {filteredFixedDeposits.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--color-text-muted)] px-0.5">
                      Fixed Deposits ({filteredFixedDeposits.length})
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {filteredFixedDeposits.map((fd) => (
                        <FixedDepositCard
                          key={fd.id}
                          fd={fd}
                          variant="certificate"
                          onActionClick={(item, action) => {
                            setSelectedFDForAction(item);
                            setFdInitialAction(action);
                          }}
                          onEdit={(item) => setSelectedFDForEdit(item)}
                          onArchiveToggle={async (item) => {
                            if (item.status === 'archived') {
                              await restoreFixedDeposit(item.id);
                              showToast(`Restored ${item.name}`);
                            } else {
                              await archiveFixedDeposit(item.id);
                              showToast(`Archived ${item.name}`);
                            }
                          }}
                          onDeleteFD={(item) =>
                            setPendingDelete({
                              type: 'fd',
                              id: item.id,
                              label: item.displayName || item.name,
                              detail: `${item.institutionName || item.bankName || 'Fixed Deposit'} · Principal ${formatExactRupee(Number(item.principal ?? item.balance ?? 0))}`,
                            })
                          }
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Past Fixed Deposit Entry Editorial Strip */}
          <div
            data-ui-v2=""
            className="p-4 sm:p-5 rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start sm:items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] flex items-center justify-center text-[var(--color-positive)] shrink-0">
                <PiggyBank className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h4 className="font-display text-base text-[var(--color-text-primary)] leading-snug">
                  Record Existing or Past Fixed Deposits
                </h4>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5 leading-relaxed">
                  Enter opening date, maturity date, interest rate, and optional certificate amount to track accrued yield accurately.
                </p>
              </div>
            </div>
            <button
              type="button"
              id="btn-add-past-fd-helper"
              onClick={() => setIsAddFDOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-elevated)] border border-[var(--color-positive-border)] text-[var(--color-positive)] text-xs font-semibold transition-all cursor-pointer whitespace-nowrap active:scale-[0.98] shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Past FD</span>
            </button>
          </div>

          {/* Bank & Past Net Worth History Ledger */}
          <div
            data-ui-v2=""
            id="bank-history-section"
            className="rounded-[var(--radius-2xl,1.5rem)] bg-[var(--color-bg-card)] border border-[var(--color-border-default)] shadow-[var(--card-shadow)] overflow-hidden"
          >
            <div className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-divider)]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)] flex items-center justify-center text-[var(--color-accent-primary)] shrink-0">
                  <History className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-lg text-[var(--color-text-primary)] leading-tight">
                    Valuation & Balance History
                  </h3>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                    Recorded snapshots and chronological bank balance audit entries
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--color-text-muted)] tabular-nums">
                {snapshots.length} {snapshots.length === 1 ? 'snapshot' : 'snapshots'}
              </span>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              {/* Snapshots Strip */}
              {snapshots.length === 0 ? (
                <div className="py-5 px-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-divider)] text-center">
                  <p className="text-xs text-[var(--color-text-muted)]">
                    No valuation snapshots recorded yet. Periodic snapshots will appear here once captured.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {snapshots.slice(-3).reverse().map((snap) => (
                    <div
                      key={snap.id}
                      className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-divider)] space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[var(--color-text-secondary)] tabular-nums">
                          {snap.dateString || snap.date}
                        </span>
                        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-accent-primary)]">
                          {snap.label || 'Snapshot'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[var(--color-text-dim)] uppercase tracking-[0.14em] block">
                          Net Worth
                        </span>
                        <div className="font-display text-xl text-[var(--color-text-primary)] tabular-nums mt-0.5">
                          {formatRupee(snap.netWorth)}
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-xs pt-2 border-t border-[var(--color-divider)]">
                        <span className="text-[var(--color-text-muted)]">Total Assets</span>
                        <span className="text-[var(--color-positive)] font-semibold tabular-nums">
                          {formatRupee(snap.totalAssets || 0)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Balance Audit Log */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--color-text-muted)]">
                    Recent Balance Audit Events
                  </span>
                  <span className="text-[11px] tabular-nums text-[var(--color-text-dim)]">
                    Showing {Math.min(balanceHistory.length, 5)} of {balanceHistory.length}
                  </span>
                </div>

                {balanceHistory.length === 0 ? (
                  <div className="py-5 px-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-divider)] text-center">
                    <p className="text-xs text-[var(--color-text-muted)]">
                      No balance changes recorded yet. Updates and transfers are logged automatically.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl border border-[var(--color-divider)] divide-y divide-[var(--color-divider)] max-h-60 overflow-y-auto">
                    {balanceHistory.slice(0, 5).map((rec) => {
                      const delta = Number(rec.newBalance || 0) - Number(rec.previousBalance || 0);
                      const isPositive = delta >= 0;
                      return (
                        <div
                          key={rec.id}
                          className="p-3 bg-[var(--color-bg-subtle)]/50 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0 flex items-center gap-2.5 flex-wrap">
                            <span className="text-[var(--color-text-dim)] tabular-nums shrink-0">
                              {new Date(rec.timestamp).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                              })}
                            </span>
                            <span className="text-[var(--color-text-primary)] font-semibold truncate">
                              {rec.entityName || 'Bank Account'}
                            </span>
                            {rec.notes && (
                              <span className="text-[var(--color-text-muted)] text-[11px] truncate max-w-[180px]">
                                {rec.notes}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 tabular-nums shrink-0">
                            <span className="text-[var(--color-text-dim)] line-through">
                              {formatRupee(rec.previousBalance)}
                            </span>
                            <span className="text-[var(--color-text-dim)]">→</span>
                            <span className="text-[var(--color-text-primary)] font-semibold">
                              {formatRupee(rec.newBalance)}
                            </span>
                            <span
                              className={`text-[11px] font-semibold ${
                                isPositive
                                  ? 'text-[var(--color-positive)]'
                                  : 'text-[var(--color-negative)]'
                              }`}
                            >
                              {isPositive ? '+' : ''}
                              {formatRupee(delta)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. PHYSICAL CASH VAULT HERO & ADVANCED DENOMINATIONS (When on 'cash' or 'all') */}
      {/* ========================================================================= */}
      {(activeTab === 'all' || activeTab === 'cash') && (
        <div className="space-y-4 pt-1">
          <SectionHeader
            title="Physical Cash Vaults & Denominations"
            subtitle="Real-time physical note tracking & multi-vault management"
            badge={<Badge variant="success">{formatRupee(totalCashBalance)}</Badge>}
          />

          {/* Main Cash Vault Hero Card */}
          <CashVaultHero
            totalCash={totalCashBalance}
            totalNotes={totalNotesCount}
            totalCoins={totalCoinsCount}
            vaults={activeCash}
            selectedVaultId={selectedCashVaultId}
            onSelectVault={(id) => setSelectedCashVaultId(id)}
            onOpenDenominationEditor={() => setIsDenomEditorOpen(true)}
            onOpenAddVault={() => setIsAddCashVaultOpen(true)}
            onOpenTransfer={() => {
              setCashTransferMode('transfer');
              setIsCashTransferOpen(true);
            }}
            onOpenAtmWithdrawal={() => {
              setCashTransferMode('atm');
              setIsCashTransferOpen(true);
            }}
            lastUpdatedDateString={vaultUpdatedDisplay}
          />

          {/* Cash Analytics: High-value vs Mid vs Small change progress bars */}
          <CashVaultAnalytics
            denominations={displayedDenominations}
            totalCash={currentDisplayCash}
          />

          {/* Full Denominations Inventory with Old / New variant breakdown */}
          <DenominationBreakdownTable
            denominations={displayedDenominations}
            totalCash={currentDisplayCash}
            isEditable={true}
            onUpdateDenomination={handleUpdateSingleDenom}
            onOpenEditAll={() => setIsDenomEditorOpen(true)}
          />
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. DIGITAL WALLETS & STORED VALUE (When on 'wallets' or 'all') */}
      {/* ========================================================================= */}
      {activeTab === 'wallets' && (
        <div className="space-y-5 pt-1 animate-in fade-in duration-200">
          {/* Wallet Dashboard Hero */}
          <WalletDashboardHero
            summary={walletPosition}
            onAddWallet={() => setIsAddWalletOpen(true)}
            onTransfer={() => {
              setWalletTransferInitialWalletId(undefined);
              setWalletTransferInitialMode('bank_to_wallet');
              setIsWalletTransferOpen(true);
            }}
            onViewTransferHistory={() => {
              setSelectedWalletForTransferHistory(null);
              setIsWalletTransferHistoryOpen(true);
            }}
          />

          {/* Step 5D Dedicated Cashback Tracking Section */}
          <CashbackSection
            summary={cashbackSummary}
            wallets={activeWallets}
            transactions={walletTransactions}
            onAddCashback={() => {
              setCashbackModalMode('earn');
              setSelectedWalletForCashback(null);
              setIsCashbackModalOpen(true);
            }}
            onUseCashback={() => {
              setCashbackModalMode('use');
              setSelectedWalletForCashback(null);
              setIsCashbackModalOpen(true);
            }}
            onAdjustCashback={() => {
              setCashbackModalMode('adjust');
              setSelectedWalletForCashback(null);
              setIsCashbackModalOpen(true);
            }}
            onViewHistory={() => setIsCashbackHistoryOpen(true)}
          />

          {/* Wallet Distribution Chart (when multiple wallets exist) */}
          {activeWallets.length > 0 && (
            <WalletDistributionChart wallets={activeWallets} />
          )}

          {/* Search, Filter, Sort & Display Mode Bar */}
          <div
            data-ui-v2=""
            className="flex flex-col gap-3 p-3.5 rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] shadow-[var(--card-shadow)]"
          >
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[var(--color-text-dim)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="wallet-search-input"
                  type="text"
                  value={walletSearchQuery}
                  onChange={(e) => setWalletSearchQuery(e.target.value)}
                  placeholder="Search wallet or provider..."
                  className="w-full min-h-[40px] pl-9 pr-4 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] text-xs focus:outline-none focus:border-[var(--color-border-focus)]"
                />
              </div>

              {/* 3-Mode Wallet Display Switcher */}
              <div
                role="group"
                aria-label="Wallet display mode"
                className="inline-flex items-center p-0.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] shrink-0 self-start sm:self-auto"
              >
                {([
                  { key: 'passes' as const, label: 'Passes', icon: LayoutGrid },
                  { key: 'ledger' as const, label: 'Ledger', icon: List },
                  { key: 'compact' as const, label: 'Compact', icon: Rows3 },
                ]).map(({ key, label, icon: Icon }) => (
                  <button
                    key={key}
                    id={`btn-wallet-mode-${key}`}
                    type="button"
                    onClick={() => handleWalletDisplayModeChange(key)}
                    aria-pressed={walletDisplayMode === key}
                    className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                      walletDisplayMode === key
                        ? 'bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)] shadow-sm'
                        : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Filter Chips & Sort */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--color-divider)]">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {[
                  { key: 'all' as const, label: 'All' },
                  { key: 'active' as const, label: 'Active' },
                  { key: 'archived' as const, label: 'Archived' },
                  { key: 'included' as const, label: 'In Net Worth' },
                  { key: 'excluded' as const, label: 'Excluded' },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setWalletFilter(f.key)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-all border cursor-pointer ${
                      walletFilter === f.key
                        ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border-[var(--color-border-highlight)]'
                        : 'bg-transparent text-[var(--color-text-muted)] border-[var(--color-border-subtle)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="min-w-[150px] shrink-0">
                <SelectField
                  value={walletSortBy}
                  onChange={(val) => setWalletSortBy(val as any)}
                  options={[
                    { value: 'balance_desc', label: 'Highest Balance', badge: 'High', badgeColor: 'purple' },
                    { value: 'balance_asc', label: 'Lowest Balance', badge: 'Low', badgeColor: 'slate' },
                    { value: 'recent', label: 'Recently Updated', badge: 'Time', badgeColor: 'cyan' },
                    { value: 'name', label: 'Name A-Z', badge: 'A-Z', badgeColor: 'blue' },
                  ]}
                  triggerClassName="min-h-[36px] py-1.5 px-3 rounded-xl text-xs"
                />
              </div>
            </div>
          </div>

          {/* Wallets Collection */}
          <div className="space-y-4">
            {filteredWallets.length === 0 ? (
              <div
                id="wallets-empty-state"
                data-ui-v2=""
                className="p-8 rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] text-center space-y-3 shadow-[var(--card-shadow)]"
              >
                <div className="w-11 h-11 rounded-2xl bg-[var(--color-info-soft)] border border-[var(--color-info-border)] flex items-center justify-center text-[var(--color-info)] mx-auto">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div className="font-display text-lg text-[var(--color-text-primary)]">
                  {walletFilter === 'archived'
                    ? 'No archived wallets found'
                    : 'No matching wallets found'}
                </div>
                <p className="text-xs text-[var(--color-text-muted)] max-w-sm mx-auto">
                  {walletFilter === 'archived'
                    ? 'Closed or archived wallets will appear here with preserved audit records.'
                    : 'Add a digital wallet such as Amazon Pay, Paytm, or a dedicated rewards balance.'}
                </p>
                {walletFilter !== 'archived' && (
                  <button
                    type="button"
                    onClick={() => setIsAddWalletOpen(true)}
                    className="min-h-[42px] inline-flex items-center gap-1.5 px-4 rounded-xl bg-[var(--color-accent-primary)] hover:opacity-95 text-[var(--color-accent-contrast)] text-xs font-semibold shadow-sm transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Wallet</span>
                  </button>
                )}
              </div>
            ) : walletDisplayMode === 'passes' ? (
              <div id="wallets-collection-passes" className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {filteredWallets.map((wallet) => (
                  <WalletCard
                    key={wallet.id}
                    wallet={wallet}
                    variant="passes"
                    onTransfer={(w) => {
                      setWalletTransferInitialWalletId(w.id);
                      setWalletTransferInitialMode('bank_to_wallet');
                      setIsWalletTransferOpen(true);
                    }}
                    onUpdateBalance={(w) => setSelectedWalletForBalanceUpdate(w)}
                    onViewHistory={(w) => setSelectedWalletForHistory(w)}
                    onEdit={(w) => setSelectedWalletForEdit(w)}
                    onArchive={(w) => setSelectedWalletForArchive(w)}
                    onRestore={(w) => {
                      restoreWallet(w.id).then(() =>
                        showToast(`✓ Restored ${w.displayName || w.name}`)
                      );
                    }}
                    onDelete={(w) => setPendingDeleteWallet(w)}
                  />
                ))}
              </div>
            ) : (
              <div
                id={`wallets-collection-${walletDisplayMode}`}
                data-ui-v2=""
                className="rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] divide-y divide-[var(--color-divider)] overflow-visible shadow-[var(--card-shadow)]"
              >
                {filteredWallets.map((wallet) => (
                  <WalletCard
                    key={wallet.id}
                    wallet={wallet}
                    variant={walletDisplayMode}
                    onTransfer={(w) => {
                      setWalletTransferInitialWalletId(w.id);
                      setWalletTransferInitialMode('bank_to_wallet');
                      setIsWalletTransferOpen(true);
                    }}
                    onUpdateBalance={(w) => setSelectedWalletForBalanceUpdate(w)}
                    onViewHistory={(w) => setSelectedWalletForHistory(w)}
                    onEdit={(w) => setSelectedWalletForEdit(w)}
                    onArchive={(w) => setSelectedWalletForArchive(w)}
                    onRestore={(w) => {
                      restoreWallet(w.id).then(() =>
                        showToast(`✓ Restored ${w.displayName || w.name}`)
                      );
                    }}
                    onDelete={(w) => setPendingDeleteWallet(w)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* When on 'all' tab, show compact preview with link to full tab */}
      {activeTab === 'all' && (
        <div className="space-y-3 pt-2">
          <SectionHeader
            title="Digital Wallets & Stored Value"
            subtitle="Instant UPI, shopping balances & rewards"
            badge={<Badge variant="purple">{activeWallets.length} Wallets</Badge>}
            actionText="Manage all →"
            onActionClick={() => setActiveTab('wallets')}
          />
          {activeWallets.length === 0 ? (
            <div
              data-ui-v2=""
              className="p-6 rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] text-center space-y-2"
            >
              <p className="text-xs text-[var(--color-text-muted)]">No active digital wallets configured.</p>
              <button
                type="button"
                onClick={() => setIsAddWalletOpen(true)}
                className="text-xs font-semibold text-[var(--color-accent-primary-hover)] hover:opacity-80 cursor-pointer"
              >
                + Add Amazon Pay, Paytm or Cashback Wallet
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {activeWallets.map((w) => (
                <WalletCard
                  key={w.id}
                  wallet={w}
                  variant="passes"
                  onTransfer={(wallet) => {
                    setWalletTransferInitialWalletId(wallet.id);
                    setWalletTransferInitialMode('bank_to_wallet');
                    setIsWalletTransferOpen(true);
                  }}
                  onUpdateBalance={(w) => setSelectedWalletForBalanceUpdate(w)}
                  onViewHistory={(w) => setSelectedWalletForHistory(w)}
                  onEdit={(w) => setSelectedWalletForEdit(w)}
                  onArchive={(w) => setSelectedWalletForArchive(w)}
                  onRestore={(w) => {
                    restoreWallet(w.id).then(() =>
                      showToast(`✓ Restored ${w.displayName || w.name}`)
                    );
                  }}
                  onDelete={(wallet) => setPendingDeleteWallet(wallet)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. KHATABOOK COMMAND CENTER & PERSONAL LEDGER (Step 8B) */}
      {/* ========================================================================= */}
      {(activeTab === 'all' || activeTab === 'khatabook') && (
        <div className="space-y-4 pt-2">
          {activeTab === 'all' && (
            <SectionHeader
              title="Dues & Receivables"
              subtitle="Pending lendings, friend splits, and upcoming payables"
              badge={
                <Badge variant="cyan">
                  {khatabookSummary.personCount} {khatabookSummary.personCount === 1 ? 'Person' : 'People'}
                </Badge>
              }
              actionText="Manage Dues & Receivables →"
              onActionClick={() => setActiveTab('khatabook')}
            />
          )}

          <KhatabookCommandCenter initialFilter="all" />
        </div>
      )}

      {/* ========================================================================= */}
      {/* STEP 4 BANK MODALS */}
      {/* ========================================================================= */}

      {/* Add Bank Account Modal */}
      <AddBankAccountModal
        isOpen={isAddBankAccountOpen}
        onClose={() => setIsAddBankAccountOpen(false)}
        onAccountCreated={(acc) => showToast(`✓ Added ${acc.displayName || acc.name}`)}
      />

      {/* Edit Bank Account Details & Average Balance Modal */}
      <EditBankAccountModal
        isOpen={!!selectedAccountForEdit}
        account={activeAccountForEdit}
        onClose={() => setSelectedAccountForEdit(null)}
        onAccountUpdated={(acc) => showToast(`✓ Updated ${acc.displayName || acc.name}`)}
        onRequestLifecycleChange={(acc) => {
          const st = normalizeBankStatus(acc.status);
          setLifecycleModal({
            mode: st === 'active' ? 'deactivate' : st === 'inactive' ? 'reactivate' : 'reopen',
            account: acc,
          });
        }}
      />

      {/* Comprehensive Bank Account Details & Average Balance Manager Modal */}
      <BankAccountDetailModal
        isOpen={!!selectedAccountForDetail}
        account={activeAccountForDetail}
        onClose={() => setSelectedAccountForDetail(null)}
        onEditAccount={(acc) => {
          setSelectedAccountForDetail(null);
          setSelectedAccountForEdit(acc);
        }}
        onUpdateBalance={(acc) => {
          setSelectedAccountForDetail(null);
          setSelectedAccountForBalanceUpdate(acc);
        }}
        onTransfer={(acc) => {
          setSelectedAccountForDetail(null);
          setTransferDefaultBankId(acc.id);
          setIsBankTransferOpen(true);
        }}
        onCloseAccount={(acc) => {
          setSelectedAccountForDetail(null);
          setSelectedAccountForClosure(acc);
        }}
      />

      {/* Add Fixed Deposit Modal (New & Past Created FDs) */}
      <AddFixedDepositModal
        isOpen={isAddFDOpen}
        onClose={() => setIsAddFDOpen(false)}
        onSuccess={(msg) => showToast(msg)}
      />

      {/* Edit Fixed Deposit Modal */}
      <EditFixedDepositModal
        isOpen={!!selectedFDForEdit}
        onClose={() => setSelectedFDForEdit(null)}
        fd={selectedFDForEdit}
        onSuccess={(msg) => showToast(msg)}
      />

      {/* Internal Fund Transfer Modal */}
      <BankTransferModal
        isOpen={isBankTransferOpen}
        onClose={() => setIsBankTransferOpen(false)}
        defaultSourceBankId={transferDefaultBankId}
      />

      {/* Update Bank Balance Modal */}
      <UpdateBankBalanceModal
        isOpen={!!selectedAccountForBalanceUpdate}
        onClose={() => setSelectedAccountForBalanceUpdate(null)}
        account={selectedAccountForBalanceUpdate}
      />

      {/* Close Bank Account Modal */}
      <CloseBankAccountModal
        isOpen={!!selectedAccountForClosure}
        onClose={() => setSelectedAccountForClosure(null)}
        account={selectedAccountForClosure}
      />

      <BankAccountLifecycleModal
        isOpen={!!lifecycleModal}
        mode={lifecycleModal?.mode || null}
        account={
          lifecycleModal
            ? bankAccounts.find((a) => a.id === lifecycleModal.account.id) || lifecycleModal.account
            : null
        }
        onClose={() => setLifecycleModal(null)}
        onRequestTransfer={(acc) => {
          setTransferDefaultBankId(acc.id);
          setIsBankTransferOpen(true);
        }}
        onSwitchMode={(nextMode) =>
          setLifecycleModal((prev) => (prev ? { ...prev, mode: nextMode } : null))
        }
        onCompleted={(msg) => showToast(msg)}
      />

      {selectedAccountForPurge && (
        <React.Suspense fallback={null}>
          <BankAccountPurgeModal
            isOpen={Boolean(selectedAccountForPurge)}
            account={
              bankAccounts.find((a) => a.id === selectedAccountForPurge.id) ||
              selectedAccountForPurge
            }
            onClose={() => setSelectedAccountForPurge(null)}
            onPurged={(msg) => showToast(msg)}
          />
        </React.Suspense>
      )}

      {/* Fixed Deposit Actions Modal (Withdraw / Renew / Close) */}
      <FDActionModal
        isOpen={!!selectedFDForAction}
        onClose={() => setSelectedFDForAction(null)}
        fd={selectedFDForAction}
        initialAction={fdInitialAction}
      />

      {/* Transfer History Audit Logs Modal */}
      <BankTransferHistoryModal
        isOpen={isTransferHistoryOpen}
        onClose={() => setIsTransferHistoryOpen(false)}
      />

      {/* ========================================================================= */}
      {/* STEP 5 DIGITAL WALLET MODALS */}
      {/* ========================================================================= */}

      {/* Add New Wallet Modal */}
      <AddWalletModal
        isOpen={isAddWalletOpen}
        onClose={() => setIsAddWalletOpen(false)}
        onCreateWallet={async (data) => {
          const w = await addWallet(data);
          showToast(`✓ Created ${w.displayName || w.name}`);
          return w;
        }}
        onAdd={async (data) => {
          const w = await addWallet(data);
          showToast(`✓ Created ${w.displayName || w.name}`);
          return w;
        }}
      />

      {/* Edit Wallet Details Modal */}
      <EditWalletModal
        isOpen={!!selectedWalletForEdit}
        wallet={selectedWalletForEdit}
        onClose={() => setSelectedWalletForEdit(null)}
        onUpdate={async (id, updates) => {
          const w = await updateWallet(id, updates);
          showToast(`✓ Updated ${w.displayName || w.name}`);
          return w;
        }}
      />

      {/* Direct Balance Adjustment Modal */}
      <UpdateWalletBalanceModal
        isOpen={!!selectedWalletForBalanceUpdate}
        wallet={selectedWalletForBalanceUpdate}
        onClose={() => setSelectedWalletForBalanceUpdate(null)}
        onUpdateBalance={async (id, newBal, reason) => {
          const w = await updateWalletBalance(id, newBal, reason);
          showToast(`✓ Stored balance updated`);
          return w;
        }}
      />

      {/* Step 5D Unified Cashback Modal (Earn / Use / Adjust) */}
      <CashbackModal
        isOpen={isCashbackModalOpen}
        initialMode={cashbackModalMode}
        wallets={wallets}
        preselectedWalletId={selectedWalletForCashback?.id}
        onClose={() => {
          setIsCashbackModalOpen(false);
          setSelectedWalletForCashback(null);
        }}
        onRecordEarned={async (walletId, amount, source, date, description) => {
          const res = await recordCashbackEarned(walletId, amount, source, date, description);
          showToast(`✓ Credited ₹${amount.toLocaleString('en-IN')} cashback`);
          return res;
        }}
        onRecordUsed={async (walletId, amount, source, date, description) => {
          const res = await recordCashbackUsed(walletId, amount, source, date, description);
          showToast(`✓ Used ₹${amount.toLocaleString('en-IN')} cashback`);
          return res;
        }}
        onRecordAdjustment={async (walletId, newBalance, source, date, description) => {
          const res = await recordCashbackAdjustment(walletId, newBalance, source, date, description);
          showToast(`✓ Adjusted cashback balance to ₹${newBalance.toLocaleString('en-IN')}`);
          return res;
        }}
      />

      {/* Step 5D Cashback History Modal */}
      <CashbackHistoryModal
        isOpen={isCashbackHistoryOpen}
        onClose={() => setIsCashbackHistoryOpen(false)}
        wallets={wallets}
        transactions={walletTransactions}
      />

      {/* Legacy Cashback / Reward Credit Modal */}
      <AddCashbackModal
        isOpen={!!selectedWalletForCashback && !isCashbackModalOpen}
        wallets={wallets}
        preselectedWalletId={selectedWalletForCashback?.id}
        onClose={() => setSelectedWalletForCashback(null)}
        onAddCashback={async (walletId, amount, reason) => {
          const w = await addCashbackCredit(walletId, amount, reason);
          showToast(`✓ Added ₹${amount.toLocaleString('en-IN')} cashback`);
          return w;
        }}
      />

      {/* Wallet Spend / Redemption Modal */}
      <WalletSpendModal
        isOpen={!!selectedWalletForSpend}
        wallets={wallets}
        preselectedWalletId={selectedWalletForSpend?.id}
        onClose={() => setSelectedWalletForSpend(null)}
        onSpend={async (walletId, amount, purpose) => {
          const w = await recordWalletSpend(walletId, amount, purpose);
          showToast(`✓ Recorded ₹${amount.toLocaleString('en-IN')} spend`);
          return w;
        }}
      />

      {/* Multi-Account Transfer / Top-up Modal */}
      <WalletTransferModal
        isOpen={isWalletTransferOpen}
        wallets={wallets}
        bankAccounts={bankAccounts}
        cashHoldings={cashHoldings}
        initialWalletId={walletTransferInitialWalletId}
        initialMode={walletTransferInitialMode}
        onClose={() => setIsWalletTransferOpen(false)}
        onTransferBankToWallet={async (bankId, walletId, amount, notes) => {
          const res = await transferBankToWallet(bankId, walletId, amount, notes);
          showToast(`✓ Loaded ₹${amount.toLocaleString('en-IN')} into wallet`);
          return res;
        }}
        onTransferWalletToBank={async (walletId, bankId, amount, notes) => {
          const res = await transferWalletToBank(walletId, bankId, amount, notes);
          showToast(`✓ Withdrew ₹${amount.toLocaleString('en-IN')} to bank`);
          return res;
        }}
        onTransferWalletToWallet={async (fromId, toId, amount, notes) => {
          const res = await transferWalletToWallet(fromId, toId, amount, notes);
          showToast(`✓ Transferred ₹${amount.toLocaleString('en-IN')} between wallets`);
          return res;
        }}
        onTransferCashToWallet={async (cashId, walletId, amount, notes) => {
          const res = await transferCashToWallet(cashId, walletId, amount, notes);
          showToast(`✓ Deposited ₹${amount.toLocaleString('en-IN')} cash into wallet`);
          return res;
        }}
        onTransferWalletToCash={async (walletId, cashId, amount, notes) => {
          const res = await transferWalletToCash(walletId, cashId, amount, notes);
          showToast(`✓ Withdrew ₹${amount.toLocaleString('en-IN')} physical cash from wallet`);
          return res;
        }}
      />

      {/* Archive / Close Wallet Modal */}
      <ArchiveWalletModal
        isOpen={!!selectedWalletForArchive}
        wallet={selectedWalletForArchive}
        onClose={() => setSelectedWalletForArchive(null)}
        onArchive={async (id, closureDate, finalBalance, closureNote) => {
          await archiveWallet(id, closureDate, finalBalance, closureNote);
          showToast(`✓ Wallet archived`);
        }}
      />

      {/* Wallet History & Audit Trail Modal */}
      <WalletHistoryModal
        isOpen={!!selectedWalletForHistory}
        wallet={selectedWalletForHistory}
        balanceHistory={balanceHistory}
        walletTransactions={walletTransactions}
        auditEvents={auditEvents}
        transfers={transfers}
        onClose={() => setSelectedWalletForHistory(null)}
      />

      {/* Wallet Transfer History Log Modal (Date | Source | Destination | Amount | Status | Note) */}
      <WalletTransferHistoryModal
        isOpen={isWalletTransferHistoryOpen}
        transfers={transfers}
        walletId={selectedWalletForTransferHistory?.id}
        walletName={selectedWalletForTransferHistory?.displayName || selectedWalletForTransferHistory?.name}
        onClose={() => {
          setIsWalletTransferHistoryOpen(false);
          setSelectedWalletForTransferHistory(null);
        }}
      />

      {/* ========================================================================= */}
      {/* PREVIOUS STEP MODALS */}
      {/* ========================================================================= */}

      {/* Add Generic Account Modal */}
      <AddAccountModal
        isOpen={isAddAccountModalOpen}
        onClose={() => setIsAddAccountModalOpen(false)}
        onSuccess={(msg) => showToast(msg)}
      />

      {/* Add Khatabook Modal */}
      <AddKhatabookModal
        isOpen={isAddKhatabookModalOpen}
        onClose={() => setIsAddKhatabookModalOpen(false)}
        onSuccess={(msg) => showToast(msg)}
      />

      {/* Physical Cash Full Denomination Recount Modal */}
      <CashDenominationEditorModal
        isOpen={isDenomEditorOpen}
        onClose={() => setIsDenomEditorOpen(false)}
        vaultId={selectedCashVaultId === 'all' ? undefined : selectedCashVaultId}
        onSuccess={(msg) => showToast(msg)}
      />

      {/* Create New Cash Vault Modal */}
      <AddCashVaultModal
        isOpen={isAddCashVaultOpen}
        onClose={() => setIsAddCashVaultOpen(false)}
        onSuccess={(msg) => showToast(msg)}
      />

      {/* Cash Transfer & ATM Withdrawal Modal */}
      <CashTransferModal
        isOpen={isCashTransferOpen}
        onClose={() => setIsCashTransferOpen(false)}
        mode={cashTransferMode}
        onSuccess={(msg) => showToast(msg)}
      />

      {/* V3 Delete Confirmation Modal (Bank Account / Fixed Deposit) */}
      {pendingDelete && (
        <div
          id="modal-confirm-delete-banking"
          data-ui-v2=""
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-title"
          onClick={() => !isDeletingEntity && setPendingDelete(null)}
        >
          <div
            className="w-full max-w-md rounded-[var(--radius-2xl,1.5rem)] bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] flex items-center justify-center text-[var(--color-negative)] shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3
                    id="confirm-delete-title"
                    className="font-display text-lg text-[var(--color-text-primary)] leading-tight"
                  >
                    Delete {pendingDelete.type === 'bank' ? 'Bank Account' : 'Fixed Deposit'}?
                  </h3>
                  <p className="text-xs text-[var(--color-text-muted)] mt-1 leading-relaxed">
                    This will permanently remove{' '}
                    <span className="font-semibold text-[var(--color-text-primary)]">
                      {pendingDelete.label}
                    </span>
                    . This action cannot be undone.
                  </p>
                  {pendingDelete.detail && (
                    <p className="text-[11px] text-[var(--color-text-dim)] mt-2 tabular-nums">
                      {pendingDelete.detail}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--color-divider)]">
                <button
                  type="button"
                  id="btn-cancel-delete-banking"
                  disabled={isDeletingEntity}
                  onClick={() => setPendingDelete(null)}
                  className="min-h-[40px] px-4 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-elevated)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  id="btn-confirm-delete-banking"
                  disabled={isDeletingEntity}
                  onClick={async () => {
                    setIsDeletingEntity(true);
                    try {
                      if (pendingDelete.type === 'bank') {
                        await deleteBankAccount(pendingDelete.id);
                        showToast(`Deleted ${pendingDelete.label}`);
                      } else {
                        await deleteFixedDeposit(pendingDelete.id);
                        showToast(`Deleted Fixed Deposit ${pendingDelete.label}`);
                      }
                      setPendingDelete(null);
                    } finally {
                      setIsDeletingEntity(false);
                    }
                  }}
                  className="min-h-[40px] px-4 rounded-xl bg-[var(--color-negative)] hover:opacity-90 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isDeletingEntity ? 'Deleting…' : 'Delete Permanently'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* V3 Delete Confirmation Modal (Digital Wallet) */}
      {pendingDeleteWallet && (
        <div
          id="modal-confirm-delete-wallet"
          data-ui-v2=""
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--color-bg-overlay)] backdrop-blur-sm animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-wallet-title"
          onClick={() => !isDeletingWallet && setPendingDeleteWallet(null)}
        >
          <div
            className="w-full max-w-md rounded-[var(--radius-2xl,1.5rem)] bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] flex items-center justify-center text-[var(--color-negative)] shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3
                    id="confirm-delete-wallet-title"
                    className="font-display text-lg text-[var(--color-text-primary)] leading-tight"
                  >
                    Delete Digital Wallet?
                  </h3>
                  <p className="text-xs text-[var(--color-text-muted)] mt-1 leading-relaxed">
                    This will permanently remove{' '}
                    <span className="font-semibold text-[var(--color-text-primary)]">
                      {pendingDeleteWallet.displayName || pendingDeleteWallet.name}
                    </span>{' '}
                    from your wallets list. This action cannot be undone.
                  </p>
                  <p className="text-[11px] text-[var(--color-text-dim)] mt-2 tabular-nums">
                    Current balance: {formatRupee(Number(pendingDeleteWallet.balance || 0))}
                    {pendingDeleteWallet.includeInNetWorth !== false
                      ? ' · Included in Net Worth'
                      : ' · Excluded from Net Worth'}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--color-divider)]">
                <button
                  type="button"
                  id="btn-cancel-delete-wallet"
                  disabled={isDeletingWallet}
                  onClick={() => setPendingDeleteWallet(null)}
                  className="min-h-[42px] px-4 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  id="btn-confirm-delete-wallet"
                  disabled={isDeletingWallet}
                  onClick={async () => {
                    setIsDeletingWallet(true);
                    try {
                      const label = pendingDeleteWallet.displayName || pendingDeleteWallet.name;
                      await deleteWallet(pendingDeleteWallet.id);
                      showToast(`✓ Deleted wallet ${label}`);
                      setPendingDeleteWallet(null);
                    } finally {
                      setIsDeletingWallet(false);
                    }
                  }}
                  className="min-h-[42px] px-4 rounded-xl bg-[var(--color-negative)] hover:opacity-90 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {isDeletingWallet ? 'Deleting…' : 'Delete Permanently'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div
          data-ui-v2=""
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] px-4 py-2.5 rounded-2xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-highlight)] shadow-[var(--card-shadow-elevated)] text-xs font-semibold text-[var(--color-text-primary)] animate-in fade-in slide-in-from-bottom-3 duration-200"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};
