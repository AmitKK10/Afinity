import React, { useState, useMemo, useEffect } from 'react';
import { ErrorBoundary } from '../../components/ui/ErrorBoundary';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Layers,
  RefreshCw,
  Building2,
  CheckCircle2,
  Settings2,
  WifiOff,
  LayoutGrid,
  List,
  TableProperties,
  FolderKanban,
  Trash2,
  X,
} from 'lucide-react';
import { SelectField } from '../../components/ui/SelectionSheet';
import { AddInvestmentModal } from '../../components/forms/AddInvestmentModal';
import { EditInvestmentModal } from '../../components/forms/EditInvestmentModal';
import { UpdateInvestmentPriceModal } from '../../components/forms/UpdateInvestmentPriceModal';
import { InvestmentPriceHistoryModal } from '../../components/forms/InvestmentPriceHistoryModal';
import { AddIPOModal } from '../../components/forms/AddIPOModal';
import { PriceRefreshSettingsModal } from '../../components/financial/PriceRefreshSettingsModal';
import { PriceRefreshSummaryModal } from '../../components/financial/PriceRefreshSummaryModal';
import { InvestmentPortfolioHero } from '../../components/financial/InvestmentPortfolioHero';
import { InvestmentHoldingCard } from '../../components/financial/InvestmentHoldingCard';
import { IPOHoldingCard } from '../../components/financial/IPOHoldingCard';
import { IPOIntelligenceHero } from '../../components/financial/IPOIntelligenceHero';
import { IPOActivityLedger } from '../../components/financial/IPOActivityLedger';
import { GrowwBalanceCard } from '../../components/financial/GrowwBalanceCard';
import { InvestmentAllocationCard } from '../../components/financial/InvestmentAllocationCard';
import { InvestmentTrendChart } from '../../components/financial/InvestmentTrendChart';
import { InvestmentPerformanceSection } from '../../components/financial/InvestmentPerformanceSection';
import { InvestmentDetailModal } from '../../components/financial/InvestmentDetailModal';
import { SIPSafetyDashboard } from '../../components/investments/SIPSafetyDashboard';
import { UpcomingSIPTimeline } from '../../components/investments/UpcomingSIPTimeline';
import { PaymentSafetySection } from '../../components/investments/PaymentSafetySection';
import { SIPModal } from '../../components/investments/SIPModal';
import { SIPDetailModal } from '../../components/investments/SIPDetailModal';
import { DeleteSIPModal } from '../../components/investments/DeleteSIPModal';
import { BankTransferModal } from '../../components/banks/BankTransferModal';
import {
  RecordInvestmentModal,
  InitialInvestmentContributionValues,
} from '../../components/cashflow/RecordInvestmentModal';
import {
  InvestmentHolding,
  IPOApplication,
  PortfolioPriceRefreshSummary,
  SIPRecord,
} from '../../types';
import {
  calculateTotalInvestmentValue,
  calculateTotalInvestedAmount,
  calculateTotalInvestmentProfitLoss,
  calculateTotalIPOBlockedFunds,
  calculateInvestmentValue,
  calculateInvestedAmount,
  calculateInvestmentProfitLoss,
  calculateInvestmentReturnPercentage,
  categorizeHolding,
  getHoldingCategoryCounts,
} from '../../services/calculations';
import { formatRupee, formatRelativeTime } from '../../utils/formatters';
import {
  InvestmentDisplayMode,
  loadInvestmentsDisplayMode,
  saveInvestmentsDisplayMode,
} from '../../utils/investmentsDisplayPrefs';
import {
  IPODisplayMode,
  loadIPODisplayMode,
  saveIPODisplayMode,
} from '../../utils/ipoSipDisplayPrefs';
import { useFinancialData } from '../../context/FinancialDataContext';
import { cn } from '../../utils/cn';

interface InvestmentsPageProps {
  onQuickUpdateClick?: () => void;
  initialTab?: string;
}

type PrimaryTab = 'holdings' | 'sips' | 'upcoming' | 'safety';
type HoldingCategoryTab =
  | 'all'
  | 'stock'
  | 'etf'
  | 'mutual_fund'
  | 'gold'
  | 'unlisted'
  | 'other'
  | 'ipo'
  | 'groww'
  | 'archived';
type SortOption =
  | 'value_desc'
  | 'profit_desc'
  | 'loss_desc'
  | 'return_desc'
  | 'name_asc';

type PendingDeleteTarget =
  | { kind: 'holding'; id: string; label: string }
  | { kind: 'ipo'; id: string; label: string };

const GROUP_LABELS: Record<string, string> = {
  STOCK: 'Direct Equities',
  ETF: 'Exchange Traded Funds',
  MUTUAL_FUND: 'Mutual Funds',
  GOLD: 'Physical Gold',
  SGB: 'Sovereign Gold Bonds',
  UNLISTED_EQUITY: 'Unlisted Equity',
  OTHER: 'Jewellery & Other Assets',
};

const GROUP_ORDER = [
  'STOCK',
  'ETF',
  'MUTUAL_FUND',
  'GOLD',
  'SGB',
  'UNLISTED_EQUITY',
  'OTHER',
];

export const InvestmentsPage: React.FC<InvestmentsPageProps> = ({ initialTab }) => {
  const {
    investments,
    ipoApplications,
    wallets,
    settings,
    snapshots,
    sips,
    activeSIPs,
    sipSafetyReport,
    bankAccounts,
    isOffline,
    isPriceRefreshing,
    lastPriceRefreshSummary,
    refreshInvestmentPrices,
    updateInvestment,
    updateInvestmentPrice,
    archiveInvestment,
    restoreInvestment,
    deleteInvestment,
    addIPOApplication,
    updateIPOApplication,
    archiveIPOApplication,
    restoreIPOApplication,
    deleteIPOApplication,
    toggleSIPStatus,
    deleteSIP,
    refreshSIPSafety,
  } = useFinancialData();

  const [searchParams] = useSearchParams();
  const urlTab = searchParams.get('tab');

  const getInitialTabs = (): {
    primary: PrimaryTab;
    category: HoldingCategoryTab;
  } => {
    const rawTab = initialTab || urlTab;
    if (rawTab === 'sips') return { primary: 'sips', category: 'all' };
    if (rawTab === 'upcoming') return { primary: 'upcoming', category: 'all' };
    if (rawTab === 'safety' || rawTab === 'payment_safety') {
      return { primary: 'safety', category: 'all' };
    }
    if (
      rawTab &&
      [
        'all',
        'stock',
        'etf',
        'mutual_fund',
        'gold',
        'unlisted',
        'other',
        'ipo',
        'groww',
        'archived',
      ].includes(rawTab)
    ) {
      return { primary: 'holdings', category: rawTab as HoldingCategoryTab };
    }
    return { primary: 'holdings', category: 'all' };
  };

  const initialParsed = getInitialTabs();
  const [primaryTab, setPrimaryTab] = useState<PrimaryTab>(initialParsed.primary);
  const [holdingCategory, setHoldingCategory] = useState<HoldingCategoryTab>(
    initialParsed.category
  );

  const [displayMode, setDisplayMode] = useState<InvestmentDisplayMode>(() =>
    loadInvestmentsDisplayMode()
  );
  const [ipoDisplayMode, setIpoDisplayMode] = useState<IPODisplayMode>(() =>
    loadIPODisplayMode()
  );

  const handleDisplayModeChange = (mode: InvestmentDisplayMode) => {
    setDisplayMode(mode);
    saveInvestmentsDisplayMode(mode);
  };

  const handleIpoDisplayModeChange = (mode: IPODisplayMode) => {
    setIpoDisplayMode(mode);
    saveIPODisplayMode(mode);
  };

  useEffect(() => {
    const rawTab = initialTab || urlTab;
    if (rawTab === 'sips') {
      setPrimaryTab('sips');
    } else if (rawTab === 'upcoming') {
      setPrimaryTab('upcoming');
    } else if (rawTab === 'safety' || rawTab === 'payment_safety') {
      setPrimaryTab('safety');
    } else if (
      rawTab &&
      [
        'all',
        'stock',
        'etf',
        'mutual_fund',
        'gold',
        'unlisted',
        'other',
        'ipo',
        'groww',
        'archived',
      ].includes(rawTab)
    ) {
      setPrimaryTab('holdings');
      setHoldingCategory(rawTab as HoldingCategoryTab);
    }
  }, [initialTab, urlTab]);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('value_desc');

  // Modals state
  const [isAddHoldingOpen, setIsAddHoldingOpen] = useState(false);
  const [isAddIpoOpen, setIsAddIpoOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isSummaryModalOpen, setIsSummaryModalOpen] = useState(false);
  const [activeSummary, setActiveSummary] =
    useState<PortfolioPriceRefreshSummary | null>(null);
  const [editingHolding, setEditingHolding] =
    useState<InvestmentHolding | null>(null);
  const [editingIpo, setEditingIpo] = useState<IPOApplication | null>(null);
  const [priceUpdateHolding, setPriceUpdateHolding] =
    useState<InvestmentHolding | null>(null);
  const [historyHolding, setHistoryHolding] =
    useState<InvestmentHolding | null>(null);
  const [detailHolding, setDetailHolding] =
    useState<InvestmentHolding | null>(null);
  const [pendingDelete, setPendingDelete] =
    useState<PendingDeleteTarget | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // SIP Modals State
  const [isAddSIPOpen, setIsAddSIPOpen] = useState(false);
  const [selectedSIPForEdit, setSelectedSIPForEdit] = useState<SIPRecord | null>(
    null
  );
  const [selectedSIPForDetail, setSelectedSIPForDetail] =
    useState<SIPRecord | null>(null);
  const [selectedSIPForDelete, setSelectedSIPForDelete] =
    useState<SIPRecord | null>(null);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferDefaultBankId, setTransferDefaultBankId] = useState<
    string | undefined
  >();

  // Record Investment Contribution Modal
  const [isRecordInvestmentOpen, setIsRecordInvestmentOpen] = useState(false);
  const [recordInvestmentInitialValues, setRecordInvestmentInitialValues] =
    useState<InitialInvestmentContributionValues | null>(null);

  const handleOpenRecordSIPContribution = (sip: SIPRecord) => {
    const linkedBank = bankAccounts.find(
      (b) =>
        b.id === sip.bankAccountId &&
        (b.status || 'active').toLowerCase() !== 'archived' &&
        (b.status || 'active').toLowerCase() !== 'closed'
    );
    setRecordInvestmentInitialValues({
      sipId: sip.id,
      investmentName: sip.fundName,
      investmentType: 'mutual_fund',
      amount: sip.amount,
      sourceType: linkedBank ? 'bank' : undefined,
      sourceId: linkedBank ? linkedBank.id : undefined,
      notes: `SIP installment contribution for ${sip.fundName}`,
    });
    setIsRecordInvestmentOpen(true);
  };

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  const handleManualRefresh = async (force: boolean = false) => {
    try {
      const result = await refreshInvestmentPrices({ force });
      setActiveSummary(result);
      setIsSummaryModalOpen(true);
      if (result.totalUpdated > 0) {
        showToast(`Updated ${result.totalUpdated} investment holding(s)`);
      } else if (result.totalSkippedDueToInterval > 0 && !force) {
        showToast(
          `Quotes are current (${settings.priceRefreshFrequency || 'twice daily'} schedule)`
        );
      } else if (result.totalFailed > 0) {
        showToast('Some quotes retained previous valuations');
      } else {
        showToast('Investment prices are up to date');
      }
    } catch (err: any) {
      showToast(err?.message || 'Quote refresh failed. Retaining current valuations.');
    }
  };

  const handleConvertIPOToHolding = async (ipo: IPOApplication) => {
    try {
      const lots = ipo.lotsApplied || 1;
      const sharesPerLot = ipo.sharesPerLot || 1;
      const totalShares = ipo.allottedQuantity || lots * sharesPerLot;
      const bidPrice = ipo.allottedPrice || ipo.bidPrice || 0;
      const invested =
        ipo.allottedAmount || Math.round(totalShares * bidPrice * 100) / 100;

      await updateIPOApplication(ipo.id, {
        ipoStatus: 'allotted',
        allottedQuantity: totalShares,
        allottedPrice: bidPrice,
        allottedAmount: invested,
      });

      showToast(
        `Converted ${ipo.companyName || ipo.name} to allotted (${totalShares} shares)`
      );
    } catch (err: any) {
      showToast(err?.message || 'Failed to convert IPO');
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    try {
      if (pendingDelete.kind === 'holding') {
        await deleteInvestment(pendingDelete.id);
        showToast(`Deleted ${pendingDelete.label}`);
      } else {
        await deleteIPOApplication(pendingDelete.id);
        showToast(`Deleted IPO record: ${pendingDelete.label}`);
      }
      setPendingDelete(null);
    } catch (err: any) {
      showToast(err?.message || 'Delete failed');
    } finally {
      setIsDeleting(false);
    }
  };

  // Portfolio Partitioning
  const activeHoldings = useMemo(
    () => investments.filter((i) => i.status === 'active' || !i.status),
    [investments]
  );
  const archivedHoldings = useMemo(
    () => investments.filter((i) => i.status === 'archived'),
    [investments]
  );

  const activeIpos = useMemo(
    () => ipoApplications.filter((i) => i.status === 'active' || !i.status),
    [ipoApplications]
  );
  const archivedIpos = useMemo(
    () => ipoApplications.filter((i) => i.status === 'archived'),
    [ipoApplications]
  );

  const growwWallet = useMemo(
    () =>
      wallets.find(
        (w) => w.provider === 'Groww' || w.name.toLowerCase().includes('groww')
      ),
    [wallets]
  );
  const growwCashBalance = growwWallet ? growwWallet.balance : 0;

  const portfolioTotals = useMemo(() => {
    const totalInvested = calculateTotalInvestedAmount(activeHoldings);
    const totalCurrent = calculateTotalInvestmentValue(activeHoldings);
    const plSummary = calculateTotalInvestmentProfitLoss(activeHoldings);
    const ipoBlocked = calculateTotalIPOBlockedFunds(activeIpos);
    const unpricedCount = activeHoldings.filter(
      (h) => Number(h.currentValue || 0) <= 0 && Number(h.currentPrice || 0) <= 0
    ).length;

    return {
      totalInvested,
      totalCurrent,
      totalPL: plSummary.profitLoss,
      returnPct: plSummary.returnPercentage,
      ipoBlocked,
      unpricedCount,
    };
  }, [activeHoldings, activeIpos]);

  const monthlySipCommitment = useMemo(
    () => activeSIPs.reduce((sum, s) => sum + Number(s.amount || 0), 0),
    [activeSIPs]
  );

  const matchesHoldingCategory = (holding: InvestmentHolding, cat: string) => {
    const norm = categorizeHolding(holding);
    switch (cat) {
      case 'all':
        return true;
      case 'stock':
        return norm === 'STOCK';
      case 'etf':
        return norm === 'ETF';
      case 'mutual_fund':
        return norm === 'MUTUAL_FUND';
      case 'gold':
        return norm === 'GOLD' || norm === 'SGB';
      case 'unlisted':
        return norm === 'UNLISTED_EQUITY';
      case 'other':
        return norm === 'OTHER';
      default:
        return true;
    }
  };

  const holdingCounts = useMemo(
    () => getHoldingCategoryCounts(activeHoldings),
    [activeHoldings]
  );
  const { stocksCount, etfCount, mfCount, goldCount, unlistedCount, otherCount } =
    holdingCounts;

  const upcomingPaymentsCount = useMemo(() => {
    const list = sipSafetyReport?.sipEvaluations || sipSafetyReport?.evaluations;
    if (!list) return 0;
    return list.filter(
      (e) =>
        !e.isStopped &&
        (e.daysUntil !== undefined ? e.daysUntil <= 30 : e.daysUntilDeduction <= 30)
    ).length;
  }, [sipSafetyReport]);

  const displayedHoldings = useMemo(() => {
    let list =
      holdingCategory === 'archived' ? [...archivedHoldings] : [...activeHoldings];

    if (holdingCategory !== 'all' && holdingCategory !== 'archived') {
      list = list.filter((i) => matchesHoldingCategory(i, holdingCategory));
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          (i.displayName && i.displayName.toLowerCase().includes(q)) ||
          (i.symbol && i.symbol.toLowerCase().includes(q)) ||
          (i.broker && i.broker.toLowerCase().includes(q)) ||
          (i.platform && i.platform.toLowerCase().includes(q)) ||
          (i.schemeCode && i.schemeCode.toLowerCase().includes(q)) ||
          (i.notes && i.notes.toLowerCase().includes(q))
      );
    }

    list.sort((a, b) => {
      const qtyA = Number(a.quantity !== undefined ? a.quantity : a.unitsHeld || 0);
      const qtyB = Number(b.quantity !== undefined ? b.quantity : b.unitsHeld || 0);
      const valA =
        a.currentValue !== undefined && a.currentValue > 0
          ? Number(a.currentValue)
          : calculateInvestmentValue(qtyA, a.currentPrice || 0);
      const valB =
        b.currentValue !== undefined && b.currentValue > 0
          ? Number(b.currentValue)
          : calculateInvestmentValue(qtyB, b.currentPrice || 0);
      const invA =
        a.investedAmount !== undefined && a.investedAmount > 0
          ? Number(a.investedAmount)
          : calculateInvestedAmount(qtyA, a.averageBuyPrice || 0);
      const invB =
        b.investedAmount !== undefined && b.investedAmount > 0
          ? Number(b.investedAmount)
          : calculateInvestedAmount(qtyB, b.averageBuyPrice || 0);
      const plA = calculateInvestmentProfitLoss(a);
      const plB = calculateInvestmentProfitLoss(b);
      const retA = calculateInvestmentReturnPercentage(invA, valA);
      const retB = calculateInvestmentReturnPercentage(invB, valB);

      switch (sortBy) {
        case 'value_desc':
          return valB - valA;
        case 'profit_desc':
          return plB - plA;
        case 'loss_desc':
          return plA - plB;
        case 'return_desc':
          return retB - retA;
        case 'name_asc':
          return a.name.localeCompare(b.name);
        default:
          return valB - valA;
      }
    });

    return list;
  }, [activeHoldings, archivedHoldings, holdingCategory, searchQuery, sortBy]);

  const groupedHoldings = useMemo(() => {
    const map = new Map<string, InvestmentHolding[]>();
    for (const h of displayedHoldings) {
      const cat = categorizeHolding(h);
      const bucket = map.get(cat) || [];
      bucket.push(h);
      map.set(cat, bucket);
    }
    return GROUP_ORDER.filter((key) => map.has(key)).map((key) => {
      const items = map.get(key) || [];
      const groupVal = calculateTotalInvestmentValue(items);
      return {
        key,
        label: GROUP_LABELS[key] || key,
        items,
        totalValue: groupVal,
      };
    });
  }, [displayedHoldings]);

  const displayedIpos = useMemo(() => {
    let list =
      holdingCategory === 'archived' ? [...archivedIpos] : [...activeIpos];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (i) =>
          (i.companyName || i.name || '').toLowerCase().includes(q) ||
          (i.symbol || '').toLowerCase().includes(q) ||
          (i.bankUsed || '').toLowerCase().includes(q) ||
          (i.applicationNumber || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [activeIpos, archivedIpos, holdingCategory, searchQuery]);

  const categoryTitle =
    holdingCategory === 'archived'
      ? 'Archived Holdings'
      : holdingCategory === 'stock'
      ? 'Direct Equities'
      : holdingCategory === 'etf'
      ? 'Exchange Traded Funds'
      : holdingCategory === 'mutual_fund'
      ? 'Mutual Fund Schemes'
      : holdingCategory === 'gold'
      ? 'Gold & Sovereign Bonds'
      : holdingCategory === 'unlisted'
      ? 'Unlisted Equities'
      : holdingCategory === 'other'
      ? 'Other Holdings'
      : 'Portfolio Holdings';

  const hasSafetyAlert =
    (sipSafetyReport?.insufficientBankAccounts?.length || 0) > 0;

  return (
    <div id="investments-page-root" className="space-y-6 pb-12">
      {/* 1. SIGNATURE WEALTH HERO */}
      <InvestmentPortfolioHero
        totalValuation={portfolioTotals.totalCurrent}
        totalInvested={portfolioTotals.totalInvested}
        totalPnL={portfolioTotals.totalPL}
        totalReturnPct={portfolioTotals.returnPct}
        activeHoldingsCount={activeHoldings.length}
        archivedHoldingsCount={archivedHoldings.length}
        unpricedHoldingsCount={portfolioTotals.unpricedCount}
        growwCashBalance={growwCashBalance}
        activeSipCount={activeSIPs.length}
        monthlySipCommitment={monthlySipCommitment}
        activeIpoCount={activeIpos.length}
        blockedIpoAmount={portfolioTotals.ipoBlocked}
        lastSyncedAt={settings.lastMarketPriceRefreshAt}
        isRefreshingPrices={isPriceRefreshing}
        onAddHolding={() => setIsAddHoldingOpen(true)}
        onRecordInvestment={() => {
          setRecordInvestmentInitialValues(null);
          setIsRecordInvestmentOpen(true);
        }}
        onAddSip={() => setIsAddSIPOpen(true)}
        onTrackIpo={() => setIsAddIpoOpen(true)}
        onRefreshPrices={isOffline ? undefined : () => handleManualRefresh(false)}
      />

      {/* 2. EDITORIAL PRIMARY NAVIGATION TABS */}
      <nav
        aria-label="Investments sections"
        className="flex items-center gap-1 border-b border-[var(--color-divider)] overflow-x-auto"
      >
        {[
          {
            key: 'holdings' as const,
            label: 'Holdings',
            count: activeHoldings.length,
          },
          { key: 'sips' as const, label: 'SIPs', count: sips.length },
          {
            key: 'upcoming' as const,
            label: 'Upcoming Payments',
            count: upcomingPaymentsCount,
          },
          {
            key: 'safety' as const,
            label: 'Payment Safety',
            alert: hasSafetyAlert,
          },
        ].map((tab) => {
          const active = primaryTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              id={`nav-tab-${tab.key}`}
              onClick={() => setPrimaryTab(tab.key)}
              className={cn(
                'relative px-4 min-h-[44px] text-xs sm:text-[13px] font-semibold whitespace-nowrap transition-colors cursor-pointer inline-flex items-center gap-2 shrink-0 border-b-2 -mb-px',
                active
                  ? 'border-[var(--color-accent-primary-hover)] text-[var(--color-text-primary)]'
                  : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              )}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span className="text-[11px] tabular-nums text-[var(--color-text-dim)]">
                  {tab.count}
                </span>
              )}
              {tab.alert && (
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[var(--color-negative)]"
                  aria-label="Attention required"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* 3. HOLDINGS VIEW */}
      {primaryTab === 'holdings' && (
        <div className="space-y-6">
          {/* Market Quote Sync Strip */}
          <div className="af-card rounded-2xl px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-center text-[var(--color-accent-primary-hover)] shrink-0">
                {isOffline ? (
                  <WifiOff className="w-4 h-4 text-[var(--color-warning)]" />
                ) : (
                  <RefreshCw
                    className={cn('w-4 h-4', isPriceRefreshing && 'animate-spin')}
                  />
                )}
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-xs sm:text-[13px] font-semibold text-[var(--color-text-primary)]">
                    {isPriceRefreshing
                      ? 'Updating market quotes…'
                      : isOffline
                      ? 'Offline · Cached Valuations'
                      : 'Market Quote Sync'}
                  </span>
                  <span className="text-[11px] text-[var(--color-text-dim)]">
                    {settings.priceRefreshFrequency === 'once_daily'
                      ? 'Once daily'
                      : settings.priceRefreshFrequency === 'manual_only'
                      ? 'Manual only'
                      : 'Twice daily'}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)] truncate mt-0.5">
                  {settings.lastMarketPriceRefreshAt
                    ? `Last synced ${formatRelativeTime(settings.lastMarketPriceRefreshAt)} via AMFI & exchange endpoints`
                    : 'Using manual entry prices until synced'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              {lastPriceRefreshSummary && (
                <button
                  type="button"
                  id="btn-view-price-report"
                  onClick={() => {
                    setActiveSummary(lastPriceRefreshSummary);
                    setIsSummaryModalOpen(true);
                  }}
                  className="px-3 min-h-[38px] rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] text-xs font-medium transition-colors cursor-pointer"
                >
                  Report
                </button>
              )}

              <button
                type="button"
                id="btn-price-settings"
                onClick={() => setIsSettingsModalOpen(true)}
                aria-label="Price sync settings"
                className="min-h-[38px] min-w-[38px] rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] flex items-center justify-center transition-colors cursor-pointer"
                title="Quote refresh schedule"
              >
                <Settings2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                id="btn-refresh-market-prices"
                disabled={isPriceRefreshing || isOffline}
                onClick={() => handleManualRefresh(false)}
                className="px-3.5 min-h-[38px] rounded-xl bg-[var(--color-accent-primary-soft)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-strong)] text-[var(--color-accent-primary-hover)] text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <RefreshCw
                  className={cn('w-3.5 h-3.5', isPriceRefreshing && 'animate-spin')}
                />
                <span>{isPriceRefreshing ? 'Updating…' : 'Refresh Prices'}</span>
              </button>
            </div>
          </div>

          {/* Asset Category Filter Rail */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {[
              { key: 'all' as const, label: 'All', count: activeHoldings.length },
              { key: 'stock' as const, label: 'Stocks', count: stocksCount },
              { key: 'etf' as const, label: 'ETFs', count: etfCount },
              { key: 'mutual_fund' as const, label: 'Mutual Funds', count: mfCount },
              { key: 'gold' as const, label: 'Gold & SGB', count: goldCount },
              ...(unlistedCount > 0
                ? [{ key: 'unlisted' as const, label: 'Unlisted', count: unlistedCount }]
                : []),
              ...(otherCount > 0
                ? [{ key: 'other' as const, label: 'Other', count: otherCount }]
                : []),
              { key: 'ipo' as const, label: 'IPO Bids', count: activeIpos.length },
              { key: 'groww' as const, label: 'Groww Cash', count: undefined },
              {
                key: 'archived' as const,
                label: 'Archived',
                count: archivedHoldings.length + archivedIpos.length,
              },
            ].map((cat) => {
              const active = holdingCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  id={`cat-${cat.key}`}
                  onClick={() => setHoldingCategory(cat.key)}
                  className={cn(
                    'px-3.5 min-h-[38px] rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer inline-flex items-center gap-1.5 border shrink-0',
                    active
                      ? 'bg-[var(--color-accent-primary)] border-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] font-semibold'
                      : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)]'
                  )}
                >
                  <span>{cat.label}</span>
                  {cat.count !== undefined && (
                    <span
                      className={cn(
                        'text-[10px] tabular-nums',
                        active ? 'opacity-85' : 'text-[var(--color-text-dim)]'
                      )}
                    >
                      {cat.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Analytics Overview (Allocation, Performance, Trend) */}
          {activeHoldings.length > 0 && holdingCategory === 'all' && (
            <div className="space-y-4">
              <InvestmentAllocationCard holdings={activeHoldings} />
              <InvestmentPerformanceSection
                holdings={activeHoldings}
                onSelectHolding={(h) => setDetailHolding(h)}
                onEditHolding={(h) => setEditingHolding(h)}
                onUpdatePrice={(h) => setPriceUpdateHolding(h)}
              />
              <ErrorBoundary
                compact
                fallbackTitle="Portfolio trend chart unavailable"
              >
                <InvestmentTrendChart
                  snapshots={snapshots}
                  currentPortfolioValue={portfolioTotals.totalCurrent}
                />
              </ErrorBoundary>
            </div>
          )}

          {/* Groww Dedicated View */}
          {holdingCategory === 'groww' && (
            <GrowwBalanceCard
              growwWallet={growwWallet}
              holdings={activeHoldings}
            />
          )}

          {/* Holdings Toolbar: Search, Sort & 4-Mode Display Switcher */}
          {holdingCategory !== 'groww' && (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[var(--color-text-dim)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search company, ticker, scheme, broker…"
                  className="w-full pl-9 pr-9 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-border-focus)] transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {holdingCategory !== 'ipo' && (
                <div className="flex items-center gap-2 flex-nowrap">
                  <div className="flex-1 min-w-0 sm:w-48 sm:flex-none shrink">
                    <SelectField
                      value={sortBy}
                      onChange={(val) => setSortBy(val as SortOption)}
                      options={[
                        { value: 'value_desc', label: 'Highest Valuation', badge: 'Value', badgeColor: 'cyan' },
                        { value: 'profit_desc', label: 'Highest Profit', badge: 'P/L', badgeColor: 'emerald' },
                        { value: 'loss_desc', label: 'Highest Loss', badge: 'Loss', badgeColor: 'rose' },
                        { value: 'return_desc', label: 'Highest Return %', badge: 'Return %', badgeColor: 'amber' },
                        { value: 'name_asc', label: 'Name (A–Z)', badge: 'A–Z', badgeColor: 'blue' },
                      ]}
                      triggerClassName="min-h-[42px] px-3 rounded-xl bg-[var(--color-bg-input)] border-[var(--color-border-default)] text-xs"
                    />
                  </div>

                  {/* 4-Mode Display Switcher */}
                  <div
                    role="group"
                    aria-label="Holdings display mode"
                    className="inline-flex items-center p-1 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] shrink-0"
                  >
                    {[
                      {
                        id: 'portfolio' as const,
                        label: 'Portfolio',
                        icon: LayoutGrid,
                      },
                      { id: 'ledger' as const, label: 'Ledger', icon: List },
                      {
                        id: 'terminal' as const,
                        label: 'Terminal',
                        icon: TableProperties,
                      },
                      {
                        id: 'groups' as const,
                        label: 'Groups',
                        icon: FolderKanban,
                      },
                    ].map((m) => {
                      const Icon = m.icon;
                      const active = displayMode === m.id;
                      return (
                        <button
                          key={m.id}
                          id={`btn-inv-mode-${m.id}`}
                          type="button"
                          title={m.label}
                          aria-label={`${m.label} view`}
                          aria-pressed={active}
                          onClick={() => handleDisplayModeChange(m.id)}
                          className={cn(
                            'min-h-[32px] min-w-[34px] px-2.5 rounded-lg inline-flex items-center justify-center gap-1.5 text-[11px] font-medium transition-colors cursor-pointer',
                            active
                              ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] font-semibold'
                              : 'text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)]'
                          )}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span className="hidden xl:inline">{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Holdings List / Grid / Terminal / Groups */}
          {holdingCategory !== 'ipo' && holdingCategory !== 'groww' && (
            <section className="space-y-3.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[var(--color-divider)]">
                <div className="flex items-baseline gap-2.5">
                  <h2 className="text-lg font-display font-medium text-[var(--color-text-primary)] tracking-tight">
                    {categoryTitle}
                  </h2>
                  <span className="text-xs text-[var(--color-text-dim)] tabular-nums">
                    {displayedHoldings.length}{' '}
                    {displayedHoldings.length === 1 ? 'position' : 'positions'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (activeHoldings.length > 0) {
                      setPriceUpdateHolding(activeHoldings[0]);
                    } else {
                      setIsAddHoldingOpen(true);
                    }
                  }}
                  className="text-xs font-semibold text-[var(--color-accent-primary-hover)] hover:underline cursor-pointer"
                >
                  {activeHoldings.length > 0
                    ? 'Update Valuation'
                    : 'Add Holding'}
                </button>
              </div>

              {displayedHoldings.length === 0 ? (
                <div className="af-card rounded-2xl p-10 text-center space-y-3">
                  <Layers className="w-7 h-7 text-[var(--color-text-dim)] mx-auto" />
                  <h4 className="text-base font-display font-medium text-[var(--color-text-primary)]">
                    {searchQuery
                      ? 'No matching holdings found'
                      : holdingCategory === 'archived'
                      ? 'No archived holdings'
                      : 'No holdings in this category'}
                  </h4>
                  <p className="text-xs text-[var(--color-text-muted)] max-w-sm mx-auto">
                    {searchQuery
                      ? 'Try another ticker, fund name, or broker, or clear the search filter.'
                      : 'Add equities, ETFs, mutual funds, gold, SGBs or private holdings to track them here.'}
                  </p>
                  <div className="flex items-center justify-center gap-2 pt-1">
                    {searchQuery ? (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="px-4 min-h-[40px] rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-strong)] text-[var(--color-text-primary)] text-xs font-semibold cursor-pointer"
                      >
                        Clear Search
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIsAddHoldingOpen(true)}
                        className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-xl bg-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-hover)] text-[var(--color-accent-contrast)] text-xs font-semibold cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Add Holding</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : displayMode === 'portfolio' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {displayedHoldings.map((holding) => (
                    <InvestmentHoldingCard
                      key={holding.id}
                      holding={holding}
                      variant="portfolio"
                      isArchived={holdingCategory === 'archived'}
                      onSelect={(h) => setDetailHolding(h)}
                      onUpdatePrice={(h) => setPriceUpdateHolding(h)}
                      onEdit={(h) => setEditingHolding(h)}
                      onViewHistory={(h) => setHistoryHolding(h)}
                      onArchive={async (id) => {
                        await archiveInvestment(id);
                        showToast('Holding archived');
                      }}
                      onRestore={async (id) => {
                        await restoreInvestment(id);
                        showToast('Holding restored');
                      }}
                      onDelete={(id) =>
                        setPendingDelete({
                          kind: 'holding',
                          id,
                          label: holding.displayName || holding.name,
                        })
                      }
                    />
                  ))}
                </div>
              ) : displayMode === 'ledger' ? (
                <div className="af-card rounded-2xl overflow-hidden">
                  {displayedHoldings.map((holding) => (
                    <InvestmentHoldingCard
                      key={holding.id}
                      holding={holding}
                      variant="ledger"
                      isArchived={holdingCategory === 'archived'}
                      onSelect={(h) => setDetailHolding(h)}
                      onUpdatePrice={(h) => setPriceUpdateHolding(h)}
                      onEdit={(h) => setEditingHolding(h)}
                      onViewHistory={(h) => setHistoryHolding(h)}
                      onArchive={async (id) => {
                        await archiveInvestment(id);
                        showToast('Holding archived');
                      }}
                      onRestore={async (id) => {
                        await restoreInvestment(id);
                        showToast('Holding restored');
                      }}
                      onDelete={(id) =>
                        setPendingDelete({
                          kind: 'holding',
                          id,
                          label: holding.displayName || holding.name,
                        })
                      }
                    />
                  ))}
                </div>
              ) : displayMode === 'terminal' ? (
                <div className="af-card rounded-2xl overflow-hidden">
                  <div className="px-3 py-2 border-b border-[var(--color-divider)] bg-[var(--color-bg-subtle)] flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)]">
                    <span className="flex-1 min-w-0">Security / Broker</span>
                    <span className="hidden md:block text-right w-24 shrink-0">
                      Avg Cost
                    </span>
                    <span className="hidden sm:block text-right w-24 shrink-0">
                      LTP / NAV
                    </span>
                    <span className="text-right w-24 sm:w-28 shrink-0">
                      Value / %
                    </span>
                    <span className="w-[40px] sm:w-[72px] shrink-0" />
                  </div>
                  {displayedHoldings.map((holding) => (
                    <InvestmentHoldingCard
                      key={holding.id}
                      holding={holding}
                      variant="terminal"
                      isArchived={holdingCategory === 'archived'}
                      onSelect={(h) => setDetailHolding(h)}
                      onUpdatePrice={(h) => setPriceUpdateHolding(h)}
                      onEdit={(h) => setEditingHolding(h)}
                      onViewHistory={(h) => setHistoryHolding(h)}
                      onArchive={async (id) => {
                        await archiveInvestment(id);
                        showToast('Holding archived');
                      }}
                      onRestore={async (id) => {
                        await restoreInvestment(id);
                        showToast('Holding restored');
                      }}
                      onDelete={(id) =>
                        setPendingDelete({
                          kind: 'holding',
                          id,
                          label: holding.displayName || holding.name,
                        })
                      }
                    />
                  ))}
                </div>
              ) : (
                <div className="space-y-6">
                  {groupedHoldings.map((group) => (
                    <div key={group.key} className="space-y-2.5">
                      <div className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-[var(--color-divider)]">
                        <div className="flex items-baseline gap-2">
                          <h3 className="text-[15px] font-display font-medium text-[var(--color-text-primary)]">
                            {group.label}
                          </h3>
                          <span className="text-[11px] text-[var(--color-text-dim)] tabular-nums">
                            {group.items.length}
                          </span>
                        </div>
                        <span className="text-xs font-semibold text-[var(--color-text-secondary)] tabular-nums">
                          {formatRupee(group.totalValue)}
                        </span>
                      </div>
                      <div className="af-card rounded-2xl overflow-hidden">
                        {group.items.map((holding) => (
                          <InvestmentHoldingCard
                            key={holding.id}
                            holding={holding}
                            variant="ledger"
                            isArchived={holdingCategory === 'archived'}
                            onSelect={(h) => setDetailHolding(h)}
                            onUpdatePrice={(h) => setPriceUpdateHolding(h)}
                            onEdit={(h) => setEditingHolding(h)}
                            onViewHistory={(h) => setHistoryHolding(h)}
                            onArchive={async (id) => {
                              await archiveInvestment(id);
                              showToast('Holding archived');
                            }}
                            onRestore={async (id) => {
                              await restoreInvestment(id);
                              showToast('Holding restored');
                            }}
                            onDelete={(id) =>
                              setPendingDelete({
                                kind: 'holding',
                                id,
                                label: holding.displayName || holding.name,
                              })
                            }
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* IPO Intelligence Center Section */}
          {(holdingCategory === 'all' ||
            holdingCategory === 'ipo' ||
            holdingCategory === 'archived') && (
            <section className="space-y-4 pt-2">
              <IPOIntelligenceHero
                ipos={displayedIpos}
                displayMode={ipoDisplayMode}
                onDisplayModeChange={handleIpoDisplayModeChange}
                onAddIPO={() => setIsAddIpoOpen(true)}
                isArchivedView={holdingCategory === 'archived'}
              />

              {displayedIpos.length === 0 ? (
                <div className="af-card rounded-2xl p-8 text-center space-y-2.5">
                  <Building2 className="w-7 h-7 text-[var(--color-text-dim)] mx-auto" />
                  <h3 className="text-base font-display font-medium text-[var(--color-text-primary)]">
                    {holdingCategory === 'archived'
                      ? 'No archived IPO dossiers'
                      : 'No active IPO applications'}
                  </h3>
                  <p className="text-xs text-[var(--color-text-muted)] max-w-md mx-auto">
                    {holdingCategory === 'archived'
                      ? 'Archived IPO records will appear here for reference.'
                      : 'Log your first ASBA application to track blocked bank liens, allotments, and refunds.'}
                  </p>
                  {holdingCategory !== 'archived' && (
                    <button
                      type="button"
                      onClick={() => setIsAddIpoOpen(true)}
                      className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-hover)] text-[var(--color-accent-contrast)] text-xs font-semibold cursor-pointer mt-1"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Track IPO Bid</span>
                    </button>
                  )}
                </div>
              ) : ipoDisplayMode === 'ledger' ? (
                <div className="af-card rounded-2xl overflow-hidden">
                  {displayedIpos.map((ipo) => (
                    <IPOHoldingCard
                      key={ipo.id}
                      ipo={ipo}
                      variant="ledger"
                      isArchived={holdingCategory === 'archived'}
                      onEdit={(item) => setEditingIpo(item)}
                      onConvertToHolding={handleConvertIPOToHolding}
                      onArchive={async (id) => {
                        await archiveIPOApplication(id);
                        showToast('IPO application archived');
                      }}
                      onRestore={async (id) => {
                        await restoreIPOApplication(id);
                        showToast('IPO restored to active tracker');
                      }}
                      onDelete={(id) =>
                        setPendingDelete({
                          kind: 'ipo',
                          id,
                          label: ipo.companyName || ipo.name,
                        })
                      }
                    />
                  ))}
                </div>
              ) : (
                <div
                  className={cn(
                    'grid gap-4',
                    ipoDisplayMode === 'timeline'
                      ? 'grid-cols-1'
                      : 'grid-cols-1 md:grid-cols-2'
                  )}
                >
                  {displayedIpos.map((ipo) => (
                    <IPOHoldingCard
                      key={ipo.id}
                      ipo={ipo}
                      variant={ipoDisplayMode}
                      isArchived={holdingCategory === 'archived'}
                      onEdit={(item) => setEditingIpo(item)}
                      onConvertToHolding={handleConvertIPOToHolding}
                      onArchive={async (id) => {
                        await archiveIPOApplication(id);
                        showToast('IPO application archived');
                      }}
                      onRestore={async (id) => {
                        await restoreIPOApplication(id);
                        showToast('IPO restored to active tracker');
                      }}
                      onDelete={(id) =>
                        setPendingDelete({
                          kind: 'ipo',
                          id,
                          label: ipo.companyName || ipo.name,
                        })
                      }
                    />
                  ))}
                </div>
              )}

              {displayedIpos.length > 0 && (
                <IPOActivityLedger
                  ipos={displayedIpos}
                  onEdit={holdingCategory === 'archived' ? undefined : (item) => setEditingIpo(item)}
                />
              )}
            </section>
          )}
        </div>
      )}

      {/* 4. SIPs TAB (UI 07+ scope preserved intact) */}
      {primaryTab === 'sips' && (
        <SIPSafetyDashboard
          sips={sips}
          safetyReport={sipSafetyReport}
          bankAccounts={bankAccounts}
          onAddSIP={() => setIsAddSIPOpen(true)}
          onEditSIP={(sip) => setSelectedSIPForEdit(sip)}
          onToggleSIPStatus={async (sip) => {
            const nextStatus = sip.sipStatus === 'active' ? 'stopped' : 'active';
            await toggleSIPStatus(sip.id, nextStatus);
            showToast(
              `SIP ${nextStatus === 'active' ? 'resumed' : 'paused'} for ${sip.fundName}`
            );
          }}
          onDeleteSIP={(sip) => setSelectedSIPForDelete(sip)}
          onViewDetailsSIP={(sip) => setSelectedSIPForDetail(sip)}
          onRefreshSafety={async () => {
            await refreshSIPSafety();
            showToast('Evaluated bank balances for upcoming SIPs');
          }}
          onTransferFunds={(bankId) => {
            setTransferDefaultBankId(bankId);
            setIsTransferModalOpen(true);
          }}
          onRecordSIPContribution={handleOpenRecordSIPContribution}
        />
      )}

      {/* 5. UPCOMING PAYMENTS */}
      {primaryTab === 'upcoming' && (
        <UpcomingSIPTimeline
          evaluations={
            sipSafetyReport?.sipEvaluations || sipSafetyReport?.evaluations || []
          }
          onEditSIP={(sipId) => {
            const found = sips.find((s) => s.id === sipId);
            if (found) setSelectedSIPForEdit(found);
          }}
          onToggleSIPStatus={async (sipId) => {
            const found = sips.find((s) => s.id === sipId);
            if (found) {
              const nextStatus =
                found.sipStatus === 'active' ? 'stopped' : 'active';
              await toggleSIPStatus(found.id, nextStatus);
              showToast(
                `SIP ${nextStatus === 'active' ? 'resumed' : 'paused'} for ${found.fundName}`
              );
            }
          }}
          onAddSIP={() => setIsAddSIPOpen(true)}
          onTransferFunds={(bankId) => {
            setTransferDefaultBankId(bankId);
            setIsTransferModalOpen(true);
          }}
        />
      )}

      {/* 6. PAYMENT SAFETY */}
      {primaryTab === 'safety' && (
        <PaymentSafetySection
          sips={sips}
          safetyReport={sipSafetyReport}
          bankAccounts={bankAccounts}
          onRefreshSafety={async () => {
            await refreshSIPSafety();
            showToast('Evaluated bank balances for upcoming SIPs');
          }}
          onTransferFunds={(bankId) => {
            setTransferDefaultBankId(bankId);
            setIsTransferModalOpen(true);
          }}
          onEditSIP={(sip) => setSelectedSIPForEdit(sip)}
        />
      )}

      {/* 7. MODALS */}
      <SIPDetailModal
        isOpen={!!selectedSIPForDetail}
        sip={selectedSIPForDetail}
        safetyEval={
          selectedSIPForDetail
            ? (
                sipSafetyReport?.sipEvaluations ||
                sipSafetyReport?.evaluations ||
                []
              ).find((e) => e.sipId === selectedSIPForDetail.id)
            : undefined
        }
        onClose={() => setSelectedSIPForDetail(null)}
        onEdit={(sip) => {
          setSelectedSIPForDetail(null);
          setSelectedSIPForEdit(sip);
        }}
        onToggleStatus={async (sip) => {
          const nextStatus = sip.sipStatus === 'active' ? 'stopped' : 'active';
          await toggleSIPStatus(sip.id, nextStatus);
          showToast(
            `SIP ${nextStatus === 'active' ? 'resumed' : 'paused'} for ${sip.fundName}`
          );
        }}
        onDelete={(sip) => {
          setSelectedSIPForDetail(null);
          setSelectedSIPForDelete(sip);
        }}
        onTransferFunds={(bankId) => {
          setTransferDefaultBankId(bankId);
          setIsTransferModalOpen(true);
        }}
        onRecordContribution={handleOpenRecordSIPContribution}
      />

      <InvestmentDetailModal
        isOpen={!!detailHolding}
        holding={detailHolding}
        onClose={() => setDetailHolding(null)}
        onUpdatePrice={(h) => setPriceUpdateHolding(h)}
        onEdit={(h) => setEditingHolding(h)}
        onViewHistory={(h) => setHistoryHolding(h)}
        onArchive={async (id) => {
          await archiveInvestment(id);
          setDetailHolding(null);
          showToast('Holding archived');
        }}
        onRestore={async (id) => {
          await restoreInvestment(id);
          setDetailHolding(null);
          showToast('Holding restored');
        }}
      />

      <AddInvestmentModal
        isOpen={isAddHoldingOpen}
        onClose={() => setIsAddHoldingOpen(false)}
        onSuccess={(msg) => showToast(msg)}
      />

      <EditInvestmentModal
        isOpen={!!editingHolding}
        onClose={() => setEditingHolding(null)}
        holding={editingHolding}
        onSave={async (id, updates) => {
          await updateInvestment(id, updates);
        }}
        onSuccess={(msg) => showToast(msg)}
      />

      <UpdateInvestmentPriceModal
        isOpen={!!priceUpdateHolding}
        onClose={() => setPriceUpdateHolding(null)}
        holding={priceUpdateHolding}
        onUpdatePrice={async (id, newPrice, source) => {
          await updateInvestmentPrice(id, newPrice, source);
        }}
        onSuccess={(msg) => showToast(msg)}
      />

      <InvestmentPriceHistoryModal
        isOpen={!!historyHolding}
        onClose={() => setHistoryHolding(null)}
        holding={historyHolding}
      />

      <PriceRefreshSettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        onForceRefresh={() => handleManualRefresh(true)}
      />

      <PriceRefreshSummaryModal
        isOpen={isSummaryModalOpen}
        onClose={() => setIsSummaryModalOpen(false)}
        summary={activeSummary || lastPriceRefreshSummary}
        onForceRefresh={() => handleManualRefresh(true)}
        onInspectHolding={(id) => {
          const match = investments.find((h) => h.id === id);
          if (match) setPriceUpdateHolding(match);
        }}
      />

      <AddIPOModal
        isOpen={isAddIpoOpen || !!editingIpo}
        onClose={() => {
          setIsAddIpoOpen(false);
          setEditingIpo(null);
        }}
        initialData={editingIpo}
        onSave={async (data) => {
          if (editingIpo) {
            await updateIPOApplication(editingIpo.id, data);
          } else {
            await addIPOApplication(data);
          }
        }}
        onSuccess={(msg) => showToast(msg)}
      />

      <SIPModal
        isOpen={isAddSIPOpen || !!selectedSIPForEdit}
        sipToEdit={selectedSIPForEdit}
        onClose={() => {
          setIsAddSIPOpen(false);
          setSelectedSIPForEdit(null);
        }}
        onSuccess={(msg) => showToast(msg)}
      />

      <DeleteSIPModal
        isOpen={!!selectedSIPForDelete}
        sip={selectedSIPForDelete}
        onClose={() => setSelectedSIPForDelete(null)}
        onConfirmDelete={async (sip) => {
          await deleteSIP(sip.id);
          showToast(`Deleted SIP mandate for ${sip.fundName}`);
        }}
      />

      <BankTransferModal
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        defaultDestinationBankId={transferDefaultBankId}
      />

      <RecordInvestmentModal
        isOpen={isRecordInvestmentOpen}
        onClose={() => {
          setIsRecordInvestmentOpen(false);
          setRecordInvestmentInitialValues(null);
        }}
        initialValues={recordInvestmentInitialValues}
        onSuccess={(details) => {
          showToast(
            `Recorded ${formatRupee(details.amount)} contribution into ${details.investmentName}`
          );
        }}
      />

      {/* V3 Delete Confirmation Modal (replaces window.confirm) */}
      {pendingDelete && (
        <div
          id="modal-confirm-delete-investment"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--color-bg-overlay)] backdrop-blur-sm"
          onClick={() => !isDeleting && setPendingDelete(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm permanent deletion"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] flex items-center justify-center text-[var(--color-negative)] shrink-0">
                <Trash2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-display font-medium text-[var(--color-text-primary)]">
                  Delete {pendingDelete.kind === 'holding' ? 'Holding' : 'IPO Record'}?
                </h3>
                <p className="text-xs text-[var(--color-text-muted)] mt-1 leading-relaxed">
                  Permanently remove{' '}
                  <strong className="text-[var(--color-text-primary)]">
                    {pendingDelete.label}
                  </strong>{' '}
                  from your portfolio. This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--color-divider)]">
              <button
                id="btn-cancel-delete-investment"
                type="button"
                disabled={isDeleting}
                onClick={() => setPendingDelete(null)}
                className="px-4 min-h-[42px] rounded-xl text-xs font-medium border border-[var(--color-border-default)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                id="btn-confirm-delete-investment"
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-4 min-h-[42px] rounded-xl text-xs font-semibold bg-[var(--color-negative-soft)] hover:opacity-90 border border-[var(--color-negative-border)] text-[var(--color-negative)] transition-opacity cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? 'Deleting…' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* V3 Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-2xl text-xs font-semibold text-[var(--color-text-primary)] flex items-center gap-2 max-w-[90vw]"
        >
          <CheckCircle2 className="w-4 h-4 text-[var(--color-positive)] shrink-0" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
