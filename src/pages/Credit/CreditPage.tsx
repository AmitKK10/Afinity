/**
 * CreditPage.tsx — Premium V3 Credit Card Command Center
 * Orchestrates the Private Banking Editorial Credit Hero, 3 sub-views (Command Center,
 * Billing Cycles, Shared Pools), 4 persisted display modes (Signature, Ledger, Terminal, Groups),
 * live search/filter/sort, Payment Safety, Historical Utilization, Detail Dossier, and
 * accessible V3 confirmation modals (zero native window.confirm dialogs).
 */

import React, { useState, useMemo, useEffect, useCallback, Suspense, lazy } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CreditCard as CreditCardIcon,
  Search,
  Layers,
  Sparkles,
  Plus,
  Calendar,
  LayoutGrid,
  List,
  Rows3,
  FolderKanban,
  TrendingDown,
  Palette,
} from 'lucide-react';
import type { CardAppearancePatch } from '../../components/credit/CardDesignGalleryModal';

const CardDesignGalleryModal = lazy(() =>
  import('../../components/credit/CardDesignGalleryModal').then((m) => ({
    default: m.CardDesignGalleryModal,
  }))
);
const CustomCardStudioModal = lazy(() =>
  import('../../components/credit/CustomCardStudioModal').then((m) => ({
    default: m.CustomCardStudioModal,
  }))
);
import { ErrorBoundary } from '../../components/ui/ErrorBoundary';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { CreditDashboardHero, NearestDueSpotlight } from '../../components/financial/CreditDashboardHero';
import { CreditCardItem } from '../../components/financial/CreditCardItem';
import { CreditCardDetailModal } from '../../components/financial/CreditCardDetailModal';
import { CreditConfirmModal } from '../../components/financial/CreditConfirmModal';
import { CreditUpcomingQueue } from '../../components/financial/CreditUpcomingQueue';
import { CreditPaymentSafetySection } from '../../components/financial/CreditPaymentSafetySection';
import { CreditBreakdownSection } from '../../components/financial/CreditBreakdownSection';
import { CreditHistoricalUtilization } from '../../components/financial/CreditHistoricalUtilization';
import { SharedLimitSection } from '../../components/financial/SharedLimitSection';
import { SharedLimitGroupCard } from '../../components/financial/SharedLimitGroupCard';
import { CreditBillingSummaryView } from '../../components/financial/CreditBillingSummaryView';
import { AddCreditCardModal } from '../../components/forms/AddCreditCardModal';
import { EditCreditCardModal } from '../../components/forms/EditCreditCardModal';
import { UpdateOutstandingModal } from '../../components/forms/UpdateOutstandingModal';
import { RecordCardPaymentModal } from '../../components/forms/RecordCardPaymentModal';
import { CardHistoryModal } from '../../components/forms/CardHistoryModal';
import { ManageSharedGroupModal } from '../../components/forms/ManageSharedGroupModal';
import { BankTransferModal } from '../../components/banks/BankTransferModal';
import { SelectField } from '../../components/ui/SelectionSheet';
import { useFinancialData } from '../../context/FinancialDataContext';
import { CreditCard, CreditLimitGroup } from '../../types';
import { calculateCardBillingCycle } from '../../services/calculations';
import { creditSafetyService } from '../../services/creditSafetyService';
import {
  CreditCardDisplayMode,
  loadCreditDisplayMode,
  saveCreditDisplayMode,
} from '../../utils/creditCardsDisplayPrefs';

interface CreditPageProps {
  onQuickUpdateClick: () => void;
  initialTab?: 'all' | 'self' | 'parent' | 'managed_by_me' | 'due_soon' | 'overdue' | 'shared_pools' | 'archived';
  initialViewMode?: 'command_center' | 'billing' | 'shared_pools';
}

export const CreditPage: React.FC<CreditPageProps> = ({
  initialTab,
  initialViewMode,
}) => {
  const {
    creditCards,
    creditLimitGroups,
    creditPosition,
    bankAccounts,
    sips,
    snapshots,
    archiveCreditCard,
    restoreCreditCard,
    deleteCreditCard,
    updateCreditCard,
  } = useFinancialData();

  const [searchParams] = useSearchParams();
  const urlTab = searchParams.get('tab') as CreditPageProps['initialTab'] | null;
  const urlView = searchParams.get('view') as CreditPageProps['initialViewMode'] | null;

  const [viewMode, setViewMode] = useState<'command_center' | 'billing' | 'shared_pools'>(
    initialViewMode ||
      (urlView && ['command_center', 'billing', 'shared_pools'].includes(urlView)
        ? urlView
        : 'command_center')
  );

  // 4 persisted display modes (Signature, Ledger, Terminal, Groups)
  const [displayMode, setDisplayMode] = useState<CreditCardDisplayMode>(() => loadCreditDisplayMode());
  const handleDisplayModeChange = useCallback((mode: CreditCardDisplayMode) => {
    setDisplayMode(mode);
    saveCreditDisplayMode(mode);
  }, []);

  const [filterTab, setFilterTab] = useState<
    'all' | 'self' | 'parent' | 'managed_by_me' | 'due_soon' | 'overdue' | 'shared_pools' | 'archived'
  >(
    initialTab ||
      (urlTab &&
      ['all', 'self', 'parent', 'managed_by_me', 'due_soon', 'overdue', 'shared_pools', 'archived'].includes(
        urlTab
      )
        ? urlTab
        : 'all')
  );

  useEffect(() => {
    if (initialTab) setFilterTab(initialTab);
    else if (
      urlTab &&
      ['all', 'self', 'parent', 'managed_by_me', 'due_soon', 'overdue', 'shared_pools', 'archived'].includes(
        urlTab
      )
    ) {
      setFilterTab(urlTab);
    }
  }, [initialTab, urlTab]);

  useEffect(() => {
    if (initialViewMode) setViewMode(initialViewMode);
    else if (urlView && ['command_center', 'billing', 'shared_pools'].includes(urlView)) {
      setViewMode(urlView);
    }
  }, [initialViewMode, urlView]);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'outstanding_desc' | 'utilization_desc' | 'due_date' | 'name_asc'>(
    'outstanding_desc'
  );

  // Modal States
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [cardToPay, setCardToPay] = useState<CreditCard | null>(null);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferDestinationBankId, setTransferDestinationBankId] = useState<string | undefined>(undefined);
  const [isManageGroupModalOpen, setIsManageGroupModalOpen] = useState(false);
  const [selectedGroupToEdit, setSelectedGroupToEdit] = useState<CreditLimitGroup | null>(null);

  const [cardForDetail, setCardForDetail] = useState<CreditCard | null>(null);
  const [cardToUpdate, setCardToUpdate] = useState<CreditCard | null>(null);
  const [cardToEdit, setCardToEdit] = useState<CreditCard | null>(null);
  const [cardForHistory, setCardForHistory] = useState<CreditCard | null>(null);
  const [isDesignLibraryOpen, setIsDesignLibraryOpen] = useState(false);
  const [studioTargetCard, setStudioTargetCard] = useState<CreditCard | null>(null);

  // Accessible Confirmation Dialog Targets (replaces window.confirm)
  const [cardToArchiveConfirm, setCardToArchiveConfirm] = useState<CreditCard | null>(null);
  const [cardToDeleteConfirm, setCardToDeleteConfirm] = useState<CreditCard | null>(null);
  const [isConfirmBusy, setIsConfirmBusy] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  }, []);

  // Authoritative safety & hero telemetry
  const activeCards = useMemo(
    () => creditCards.filter((c) => c.status === 'active'),
    [creditCards]
  );
  const archivedCardsCount = useMemo(
    () => creditCards.filter((c) => c.status === 'archived').length,
    [creditCards]
  );
  const activeGroups = useMemo(
    () => creditLimitGroups.filter((g) => g.status !== 'archived'),
    [creditLimitGroups]
  );

  const safetyReport = useMemo(
    () => creditSafetyService.evaluateCreditCardSafety(creditCards, bankAccounts),
    [creditCards, bankAccounts]
  );

  const autoPayCoverage = useMemo(() => {
    const enabled = activeCards.filter((c) => c.autoPay === true || c.isAutoPayEnabled === true);
    const coveredAmount = enabled.reduce(
      (sum, c) => sum + Math.max(0, Number(c.outstanding !== undefined ? c.outstanding : c.outstandingBalance || 0)),
      0
    );
    return { enabledCount: enabled.length, totalActive: activeCards.length, coveredAmount };
  }, [activeCards]);

  const { nearestDue, overdueCount, overLimitCount } = useMemo(() => {
    let overdue = 0;
    let overLimit = 0;
    let nearest: NearestDueSpotlight | null = null;

    activeCards.forEach((card) => {
      const out = Number(card.outstanding !== undefined ? card.outstanding : card.outstandingBalance || 0);
      const limit = Number(card.creditLimit || 0);
      if (limit > 0 && out > limit) overLimit += 1;

      const hasDay = Boolean(card.statementDay || card.billingCycleDate);
      if (out > 0 && hasDay) {
        const cycle = calculateCardBillingCycle(card);
        if (cycle.isOverdue) overdue += 1;
        if (!nearest || cycle.daysUntilDue < nearest.cycle.daysUntilDue) {
          nearest = { card, cycle, outstanding: out };
        }
      }
    });

    return { nearestDue: nearest, overdueCount: overdue, overLimitCount: overLimit };
  }, [activeCards]);

  const findSharedGroup = useCallback(
    (card: CreditCard): CreditLimitGroup | null =>
      creditLimitGroups.find(
        (g) =>
          g.status !== 'archived' &&
          (g.id === card.creditLimitGroupId ||
            g.id === card.sharedLimitGroupId ||
            g.cardIds?.includes(card.id))
      ) || null,
    [creditLimitGroups]
  );

  const findLinkedBank = useCallback(
    (card: CreditCard) =>
      bankAccounts.find(
        (b) => b.id === card.paymentBankAccountId || (b.bankId && b.bankId === card.paymentBankAccountId)
      ) || null,
    [bankAccounts]
  );

  // Confirm handlers
  const handleArchiveAction = async (card: CreditCard) => {
    if (card.status === 'archived') {
      await restoreCreditCard(card.id);
      showToast(`Restored card: ${card.displayName || card.cardName}`);
    } else {
      setCardToArchiveConfirm(card);
    }
  };

  const confirmArchiveCard = async () => {
    if (!cardToArchiveConfirm || isConfirmBusy) return;
    setIsConfirmBusy(true);
    try {
      await archiveCreditCard(cardToArchiveConfirm.id);
      showToast(`Archived card: ${cardToArchiveConfirm.displayName || cardToArchiveConfirm.cardName}`);
      setCardToArchiveConfirm(null);
    } finally {
      setIsConfirmBusy(false);
    }
  };

  const confirmDeleteCard = async () => {
    if (!cardToDeleteConfirm || isConfirmBusy) return;
    setIsConfirmBusy(true);
    try {
      const label = cardToDeleteConfirm.displayName || cardToDeleteConfirm.cardName || 'card';
      await deleteCreditCard(cardToDeleteConfirm.id);
      showToast(`Deleted card: ${label}`);
      setCardToDeleteConfirm(null);
    } finally {
      setIsConfirmBusy(false);
    }
  };

  const handleUpdateAppearance = useCallback(
    async (cardId: string, patch: CardAppearancePatch) => {
      const updated = await updateCreditCard(cardId, {
        cardSkinId: patch.cardSkinId,
        cardSkinAutoMatch: patch.cardSkinAutoMatch,
        cardArtworkMode: patch.cardArtworkMode,
        customArtworkDataUrl: patch.customArtworkDataUrl,
        customArtworkFit: patch.customArtworkFit,
        customArtworkBg: patch.customArtworkBg,
      });
      setCardForDetail((prev) => (prev && prev.id === cardId ? updated : prev));
      showToast('Updated card design (appearance only)');
    },
    [updateCreditCard, showToast]
  );

  // Filtered & Sorted Cards
  const processedCards = useMemo(() => {
    return creditCards
      .filter((card) => {
        if (filterTab === 'archived') {
          if (card.status !== 'archived') return false;
        } else {
          if (card.status === 'archived') return false;

          if (filterTab === 'self') {
            if (String(card.owner || '').toUpperCase() !== 'SELF') return false;
          } else if (filterTab === 'parent') {
            if (String(card.owner || '').toUpperCase() !== 'PARENT') return false;
          } else if (filterTab === 'managed_by_me') {
            const m = String(card.managedBy || (card.owner === 'SELF' ? 'ME' : 'ME')).toUpperCase();
            const iPay = card.iPayThisCard !== undefined ? card.iPayThisCard : m === 'ME' || m === 'SELF';
            if (!iPay) return false;
          } else if (filterTab === 'shared_pools') {
            if (!card.creditLimitGroupId && !card.sharedLimitGroupId) return false;
          } else if (filterTab === 'due_soon') {
            const hasDay = Boolean(card.statementDay || card.billingCycleDate);
            const cycle = calculateCardBillingCycle(card);
            const out = Number(card.outstanding !== undefined ? card.outstanding : card.outstandingBalance || 0);
            if (!hasDay || out <= 0 || cycle.isOverdue || cycle.daysUntilDue > 7) return false;
          } else if (filterTab === 'overdue') {
            const hasDay = Boolean(card.statementDay || card.billingCycleDate);
            const cycle = calculateCardBillingCycle(card);
            const out = Number(card.outstanding !== undefined ? card.outstanding : card.outstandingBalance || 0);
            if (!hasDay || out <= 0 || !cycle.isOverdue) return false;
          }
        }

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const name = `${card.cardName || ''} ${card.displayName || ''} ${card.name || ''} ${card.cardNickname || ''}`.toLowerCase();
          const issuer = `${card.issuer || ''} ${card.bankName || ''}`.toLowerCase();
          const digits = String(card.lastFourDigits || '');
          const owner = String(card.owner || '').toLowerCase();
          return name.includes(q) || issuer.includes(q) || digits.includes(q) || owner.includes(q);
        }

        return true;
      })
      .sort((a, b) => {
        const outA = Number(a.outstanding !== undefined ? a.outstanding : a.outstandingBalance || 0);
        const outB = Number(b.outstanding !== undefined ? b.outstanding : b.outstandingBalance || 0);

        if (sortBy === 'outstanding_desc') return outB - outA;
        if (sortBy === 'utilization_desc') {
          const utilA = a.creditLimit > 0 ? (outA / a.creditLimit) * 100 : 0;
          const utilB = b.creditLimit > 0 ? (outB / b.creditLimit) * 100 : 0;
          return utilB - utilA;
        }
        if (sortBy === 'due_date') {
          return calculateCardBillingCycle(a).daysUntilDue - calculateCardBillingCycle(b).daysUntilDue;
        }
        if (sortBy === 'name_asc') {
          return (a.displayName || a.cardName || a.name || '').localeCompare(
            b.displayName || b.cardName || b.name || ''
          );
        }
        return 0;
      });
  }, [creditCards, filterTab, searchQuery, sortBy]);

  const standaloneCards = useMemo(
    () => processedCards.filter((c) => !findSharedGroup(c)),
    [processedCards, findSharedGroup]
  );

  const openPayModal = (card: CreditCard | null = null) => {
    setCardToPay(card);
    setIsPayModalOpen(true);
  };

  const displayModes: Array<{ key: CreditCardDisplayMode; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { key: 'signature', label: 'Signature', icon: LayoutGrid },
    { key: 'ledger', label: 'Ledger', icon: List },
    { key: 'terminal', label: 'Terminal', icon: Rows3 },
    { key: 'groups', label: 'Groups', icon: FolderKanban },
  ];

  const cardForDetailGroup = cardForDetail ? findSharedGroup(cardForDetail) : null;
  const cardForDetailBank = cardForDetail ? findLinkedBank(cardForDetail) : null;

  return (
    <div id="afinity-credit-command-center" className="space-y-6 pb-20 sm:pb-16">
      {/* 1. Flagship Credit Command Center Hero */}
      <CreditDashboardHero
        creditPosition={creditPosition}
        safetyReport={safetyReport}
        nearestDue={nearestDue}
        autoPayCoverage={autoPayCoverage}
        overdueCount={overdueCount}
        overLimitCount={overLimitCount}
        onAddCardClick={() => setIsAddModalOpen(true)}
        onManageGroupsClick={() => {
          setSelectedGroupToEdit(null);
          setIsManageGroupModalOpen(true);
        }}
        onPayCardClick={() => openPayModal(null)}
        onExportPdfClick={() => {
          window.dispatchEvent(new CustomEvent('afinity-open-pdf-export', { detail: { category: 'credit' } }));
        }}
        onJumpToSafety={() => {
          setViewMode('command_center');
          setTimeout(() => {
            document.getElementById('credit-payment-safety-section')?.scrollIntoView({ behavior: 'smooth' });
          }, 80);
        }}
        onJumpToBilling={() => setViewMode('billing')}
      />

      {/* 2. Top-Level Sub-View Navigation */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-1.5 bg-[var(--color-bg-card)] rounded-2xl border border-[var(--color-border-default)]">
        <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1 min-w-0">
          {[
            { key: 'command_center' as const, label: 'Command Center', shortLabel: 'Overview', icon: LayoutGrid },
            { key: 'billing' as const, label: 'Billing Cycles', shortLabel: 'Billing', icon: Calendar },
            { key: 'shared_pools' as const, label: `Shared Pools (${activeGroups.length})`, shortLabel: `Pools (${activeGroups.length})`, icon: Layers },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = viewMode === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                id={`credit-view-tab-${tab.key}`}
                onClick={() => setViewMode(tab.key)}
                className={`min-h-[40px] px-2 sm:px-3.5 rounded-xl text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer font-heading inline-flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap min-w-0 ${
                  active
                    ? 'bg-[var(--color-accent-primary)] text-[var(--color-text-inverse)]'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{tab.label}</span>
                <span className="sm:hidden truncate">{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <button
            type="button"
            id="credit-browse-designs-btn"
            onClick={() => setIsDesignLibraryOpen(true)}
            className="af-btn-secondary flex-1 sm:flex-none min-h-[40px] px-3 sm:px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer font-heading whitespace-nowrap"
          >
            <Palette className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0" />
            <span>Card Designs</span>
          </button>
          {creditCards.length > 0 && (
            <button
              type="button"
              id="credit-open-custom-studio-btn"
              onClick={() => setStudioTargetCard(creditCards.find((c) => c.status !== 'archived') || creditCards[0])}
              className="af-btn-secondary flex-1 sm:flex-none min-h-[40px] px-3 sm:px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer font-heading whitespace-nowrap"
            >
              <Palette className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0" />
              <span>Card Studio</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => openPayModal(null)}
            className="af-btn-secondary flex-1 sm:flex-none min-h-[40px] px-3 sm:px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer font-heading whitespace-nowrap"
          >
            <TrendingDown className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0" />
            <span>Pay Any Card</span>
          </button>
        </div>
      </div>

      {/* Sub-View: Billing Cycles */}
      {viewMode === 'billing' && (
        <CreditBillingSummaryView
          creditCards={creditCards}
          onPayBill={(card) => openPayModal(card)}
          onSelectCard={(card) => setCardForDetail(card)}
        />
      )}

      {/* Sub-View: Dedicated Shared Pools */}
      {viewMode === 'shared_pools' && (
        <SharedLimitSection
          groups={creditLimitGroups}
          creditCards={creditCards}
          onAddGroup={() => {
            setSelectedGroupToEdit(null);
            setIsManageGroupModalOpen(true);
          }}
          onEditGroup={(group) => {
            setSelectedGroupToEdit(group);
            setIsManageGroupModalOpen(true);
          }}
          onSelectCard={(card) => setCardForDetail(card)}
        />
      )}

      {/* Sub-View: Unified Command Center */}
      {viewMode === 'command_center' && (
        <div className="space-y-6">
          {/* Card Portfolio Directory First — Immediately Scannable */}
          <div className="space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 min-w-0">
              <SectionHeader
                title="Credit Card Collection"
                subtitle={`${activeCards.length} active ${activeCards.length === 1 ? 'card' : 'cards'} · ${activeGroups.length} shared ${activeGroups.length === 1 ? 'pool' : 'pools'}`}
                actionText="Add Card"
                onActionClick={() => setIsAddModalOpen(true)}
              />

              {/* 4 Persisted Display Mode Switcher */}
              <div
                id="credit-display-mode-switcher"
                role="group"
                aria-label="Card display mode"
                className="grid grid-cols-4 sm:inline-flex w-full sm:w-auto max-w-full min-w-0 p-1 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] self-start lg:self-auto"
              >
                {displayModes.map((mode) => {
                  const Icon = mode.icon;
                  const active = displayMode === mode.key;
                  return (
                    <button
                      key={mode.key}
                      type="button"
                      id={`credit-mode-${mode.key}`}
                      aria-pressed={active}
                      onClick={() => handleDisplayModeChange(mode.key)}
                      className={`min-h-[42px] sm:min-h-[38px] px-1 sm:px-3 py-1.5 sm:py-0 rounded-lg text-[10px] sm:text-xs font-semibold flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 cursor-pointer font-heading transition-colors whitespace-nowrap min-w-0 ${
                        active
                          ? 'bg-[var(--color-bg-subtle)] text-[var(--color-text-primary)] border border-[var(--color-border-strong)]'
                          : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-transparent'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate max-w-full">{mode.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Search & Sort Controls */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[var(--color-text-dim)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  aria-label="Search credit cards"
                  placeholder="Search card name, issuer, nickname, last 4 digits..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                />
              </div>

              <div className="w-full sm:w-56">
                <SelectField
                  value={sortBy}
                  onChange={(val) =>
                    setSortBy(val as 'outstanding_desc' | 'utilization_desc' | 'due_date' | 'name_asc')
                  }
                  options={[
                    { value: 'outstanding_desc', label: 'Highest Outstanding', sublabel: 'Sort by liability' },
                    { value: 'utilization_desc', label: 'Highest Utilization', sublabel: 'Sort by limit %' },
                    { value: 'due_date', label: 'Nearest Due Date', sublabel: 'Sort by urgency' },
                    { value: 'name_asc', label: 'Card Name (A–Z)', sublabel: 'Alphabetical' },
                  ]}
                  triggerClassName="min-h-[44px] px-3 rounded-xl bg-[var(--color-bg-card)] border-[var(--color-border-default)] text-xs"
                />
              </div>
            </div>

            {/* Filter Strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {[
                { key: 'all' as const, label: `All Active (${activeCards.length})` },
                { key: 'self' as const, label: `Self (${activeCards.filter((c) => String(c.owner).toUpperCase() === 'SELF').length})` },
                { key: 'parent' as const, label: `Parent (${activeCards.filter((c) => String(c.owner).toUpperCase() === 'PARENT').length})` },
                { key: 'managed_by_me' as const, label: 'I Pay' },
                { key: 'due_soon' as const, label: 'Due Soon' },
                { key: 'overdue' as const, label: overdueCount > 0 ? `Overdue (${overdueCount})` : 'Overdue' },
                { key: 'shared_pools' as const, label: 'In Pool' },
                { key: 'archived' as const, label: `Archived (${archivedCardsCount})` },
              ].map((tab) => {
                const active = filterTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilterTab(tab.key)}
                    className={`whitespace-nowrap shrink-0 min-h-[38px] px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer font-heading border ${
                      active
                        ? 'bg-[var(--color-accent-primary)] text-[var(--color-text-inverse)] border-[var(--color-accent-primary)]'
                        : 'bg-[var(--color-bg-card)] text-[var(--color-text-secondary)] border-[var(--color-border-default)] hover:border-[var(--color-border-strong)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Cards Presentation Area */}
            {processedCards.length === 0 ? (
              <div className="p-10 rounded-2xl bg-[var(--color-bg-card)] border border-dashed border-[var(--color-border-default)] text-center space-y-3">
                <CreditCardIcon className="w-9 h-9 text-[var(--color-text-dim)] mx-auto" />
                <p className="text-[var(--color-text-primary)] font-semibold font-heading text-sm">
                  {creditCards.length === 0 ? 'No credit cards added yet' : 'No credit cards match this filter'}
                </p>
                <p className="text-[var(--color-text-muted)] text-xs max-w-sm mx-auto leading-relaxed">
                  {searchQuery
                    ? `No cards matching "${searchQuery}". Try clearing your search.`
                    : filterTab === 'archived'
                    ? 'You have no archived cards.'
                    : 'Add your first card to track balances, deduplicated limits, billing deadlines, and local payment safety.'}
                </p>
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(true)}
                  className="af-btn-primary inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer font-heading"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Credit Card</span>
                </button>
              </div>
            ) : displayMode === 'groups' ? (
              <div id="credit-cards-groups-view" className="space-y-5">
                {activeGroups.map((group) => {
                  const members = processedCards.filter((c) => findSharedGroup(c)?.id === group.id);
                  if (members.length === 0 && searchQuery.trim()) return null;
                  return (
                    <SharedLimitGroupCard
                      key={group.id}
                      group={group}
                      memberCards={members}
                      onEditGroup={(g) => {
                        setSelectedGroupToEdit(g);
                        setIsManageGroupModalOpen(true);
                      }}
                      onCardClick={(c) => setCardForDetail(c)}
                    />
                  );
                })}

                {standaloneCards.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
                      Standalone Credit Cards ({standaloneCards.length})
                    </h4>
                    <div className="space-y-3">
                      {standaloneCards.map((card) => (
                        <CreditCardItem
                          key={card.id}
                          card={card}
                          allCards={creditCards}
                          sharedGroup={null}
                          linkedBank={findLinkedBank(card)}
                          variant="ledger"
                          onSelectCard={(c) => setCardForDetail(c)}
                          onPayBill={(c) => openPayModal(c)}
                          onUpdateOutstanding={(c) => setCardToUpdate(c)}
                          onViewHistory={(c) => setCardForHistory(c)}
                          onEdit={(c) => setCardToEdit(c)}
                          onArchive={handleArchiveAction}
                          onDelete={(c) => setCardToDeleteConfirm(c)}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div
                id={`credit-cards-${displayMode}-view`}
                className={
                  displayMode === 'signature'
                    ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4'
                    : displayMode === 'ledger'
                    ? 'space-y-3'
                    : 'space-y-2'
                }
              >
                {processedCards.map((card) => (
                  <CreditCardItem
                    key={card.id}
                    card={card}
                    allCards={creditCards}
                    sharedGroup={findSharedGroup(card)}
                    linkedBank={findLinkedBank(card)}
                    variant={displayMode}
                    onSelectCard={(c) => setCardForDetail(c)}
                    onPayBill={(c) => openPayModal(c)}
                    onUpdateOutstanding={(c) => setCardToUpdate(c)}
                    onViewHistory={(c) => setCardForHistory(c)}
                    onEdit={(c) => setCardToEdit(c)}
                    onArchive={handleArchiveAction}
                    onDelete={(c) => setCardToDeleteConfirm(c)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Upcoming Payment Center */}
          <CreditUpcomingQueue
            creditCards={creditCards}
            onPayBill={(card) => openPayModal(card)}
            onSelectCard={(card) => setCardForDetail(card)}
          />

          {/* Payment Safety & Combined SIP + Credit Card Funding Check */}
          <CreditPaymentSafetySection
            creditCards={creditCards}
            bankAccounts={bankAccounts}
            sips={sips}
            onTransferFunds={(bankId) => {
              setTransferDestinationBankId(bankId);
              setIsTransferModalOpen(true);
            }}
            onPayCard={(card) => openPayModal(card)}
            onSelectCard={(card) => setCardForDetail(card)}
          />

          {/* Historical Utilization & Balance Trend */}
          <ErrorBoundary compact fallbackTitle="Utilization trend chart unavailable">
            <CreditHistoricalUtilization
              snapshots={snapshots}
              creditCards={creditCards}
              creditLimitGroups={creditLimitGroups}
              currentUtilization={creditPosition.totalUtilization}
            />
          </ErrorBoundary>

          {/* Exposure Breakdown */}
          <CreditBreakdownSection creditPosition={creditPosition} />

          {/* Shared Pools Snapshot (when not already in Groups display mode) */}
          {displayMode !== 'groups' && activeGroups.length > 0 && (
            <SharedLimitSection
              groups={creditLimitGroups}
              creditCards={creditCards}
              onAddGroup={() => {
                setSelectedGroupToEdit(null);
                setIsManageGroupModalOpen(true);
              }}
              onEditGroup={(group) => {
                setSelectedGroupToEdit(group);
                setIsManageGroupModalOpen(true);
              }}
              onSelectCard={(card) => setCardForDetail(card)}
            />
          )}
        </div>
      )}

      {/* Modals */}
      <CreditCardDetailModal
        isOpen={Boolean(cardForDetail)}
        card={cardForDetail}
        allCards={creditCards}
        sharedGroup={cardForDetailGroup}
        linkedBank={cardForDetailBank}
        onClose={() => setCardForDetail(null)}
        onPayBill={(c) => openPayModal(c)}
        onUpdateOutstanding={(c) => setCardToUpdate(c)}
        onViewHistory={(c) => setCardForHistory(c)}
        onEdit={(c) => setCardToEdit(c)}
        onArchive={handleArchiveAction}
        onDelete={(c) => setCardToDeleteConfirm(c)}
        onUpdateAppearance={handleUpdateAppearance}
      />

      {isDesignLibraryOpen && (
        <Suspense fallback={null}>
          <CardDesignGalleryModal
            isOpen={isDesignLibraryOpen}
            onClose={() => setIsDesignLibraryOpen(false)}
            browseOnly
          />
        </Suspense>
      )}

      {studioTargetCard && (
        <Suspense fallback={null}>
          <CustomCardStudioModal
            isOpen={Boolean(studioTargetCard)}
            card={studioTargetCard}
            onClose={() => setStudioTargetCard(null)}
            onApply={async (updated) => {
              await updateCreditCard(studioTargetCard.id, {
                cardStudioConfig: updated.cardStudioConfig,
                customArtworkDataUrl: updated.customArtworkDataUrl,
                customArtworkFit: updated.customArtworkFit,
              });
              showToast(`Updated artwork for ${studioTargetCard.issuer} ${studioTargetCard.cardName} (financial identity unchanged).`);
            }}
          />
        </Suspense>
      )}

      <RecordCardPaymentModal
        isOpen={isPayModalOpen}
        card={cardToPay}
        onClose={() => {
          setIsPayModalOpen(false);
          setCardToPay(null);
        }}
        onSuccess={showToast}
      />

      <AddCreditCardModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={showToast}
      />

      <EditCreditCardModal
        isOpen={Boolean(cardToEdit)}
        card={cardToEdit}
        onClose={() => setCardToEdit(null)}
        onSuccess={showToast}
      />

      <UpdateOutstandingModal
        isOpen={Boolean(cardToUpdate)}
        card={cardToUpdate}
        onClose={() => setCardToUpdate(null)}
        onSuccess={showToast}
      />

      <CardHistoryModal
        isOpen={Boolean(cardForHistory)}
        card={cardForHistory}
        onClose={() => setCardForHistory(null)}
      />

      <ManageSharedGroupModal
        isOpen={isManageGroupModalOpen}
        groupToEdit={selectedGroupToEdit}
        onClose={() => {
          setIsManageGroupModalOpen(false);
          setSelectedGroupToEdit(null);
        }}
        onSuccess={showToast}
      />

      <BankTransferModal
        isOpen={isTransferModalOpen}
        onClose={() => {
          setIsTransferModalOpen(false);
          setTransferDestinationBankId(undefined);
        }}
        defaultDestinationBankId={transferDestinationBankId}
      />

      {/* Accessible Archive Confirmation Dialog */}
      <CreditConfirmModal
        isOpen={Boolean(cardToArchiveConfirm)}
        onClose={() => setCardToArchiveConfirm(null)}
        onConfirm={confirmArchiveCard}
        title="Archive Credit Card?"
        description={
          cardToArchiveConfirm
            ? `Archive "${cardToArchiveConfirm.displayName || cardToArchiveConfirm.cardName}"? You can restore it anytime from the Archived tab.`
            : ''
        }
        impactNote="Archived cards are excluded from active outstanding liability totals, utilization calculations, and shared pool exposure. Historical records remain preserved."
        confirmLabel="Archive Card"
        tone="warning"
        isProcessing={isConfirmBusy}
        id="confirm-archive-card-modal"
      />

      {/* Accessible Delete Confirmation Dialog */}
      <CreditConfirmModal
        isOpen={Boolean(cardToDeleteConfirm)}
        onClose={() => setCardToDeleteConfirm(null)}
        onConfirm={confirmDeleteCard}
        title="Delete Credit Card?"
        description={
          cardToDeleteConfirm
            ? `Permanently delete "${cardToDeleteConfirm.displayName || cardToDeleteConfirm.cardName}"?`
            : ''
        }
        impactNote="This permanently removes the card record from your portfolio and updates liability and shared pool totals. Consider archiving instead if you want to retain past context."
        confirmLabel="Delete Permanently"
        tone="danger"
        isProcessing={isConfirmBusy}
        id="confirm-delete-card-modal"
      />

      {/* Theme-Aware Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 sm:bottom-8 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-strong)] shadow-xl text-xs font-semibold text-[var(--color-text-primary)] flex items-center gap-2 max-w-[92vw]"
        >
          <Sparkles className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
