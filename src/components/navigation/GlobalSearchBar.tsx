/**
 * Afinity Global Command & Search Engine (UI Redesign 02)
 * Real-time fast omni-search for Banks, Fixed Deposits, Investments,
 * Credit Cards, Digital Wallets, Physical Cash & Khatabook ledgers.
 * Fully theme-aware with Privacy Mode masking and grouped results.
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  X,
  ArrowLeft,
  Building2,
  TrendingUp,
  CreditCard as CreditCardIcon,
  Wallet,
  Coins,
  Users,
  Rocket,
  ChevronRight,
  Clock,
} from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import { useSystemThemeSync } from '../../hooks/useSystemThemeSync';
import { PRIVACY_MASK, formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

export type SearchCategoryFilter =
  | 'all'
  | 'banks'
  | 'investments'
  | 'credit'
  | 'wallets_cash'
  | 'khatabook';

export type SearchEntityCategory =
  | 'bank'
  | 'fd'
  | 'investment'
  | 'sip'
  | 'credit_card'
  | 'wallet'
  | 'cash'
  | 'khatabook'
  | 'ipo';

export interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  category: SearchEntityCategory;
  categoryLabel: string;
  groupKey: Exclude<SearchCategoryFilter, 'all'>;
  groupLabel: string;
  amount?: number;
  amountLabel?: string;
  amountType?: 'asset' | 'liability' | 'neutral';
  route: string;
  state?: Record<string, unknown>;
  icon: React.ComponentType<{ className?: string }>;
  tone: 'accent' | 'positive' | 'warning' | 'negative' | 'info' | 'neutral';
  badge?: string;
  metadata?: string;
}

interface GlobalSearchBarProps {
  className?: string;
}

function getToneBoxStyle(tone: SearchResultItem['tone']): React.CSSProperties {
  switch (tone) {
    case 'positive':
      return {
        backgroundColor: 'var(--color-positive-soft)',
        borderColor: 'var(--color-positive-border)',
        color: 'var(--color-positive)',
      };
    case 'warning':
      return {
        backgroundColor: 'var(--color-warning-soft)',
        borderColor: 'var(--color-warning-border)',
        color: 'var(--color-warning)',
      };
    case 'negative':
      return {
        backgroundColor: 'var(--color-negative-soft)',
        borderColor: 'var(--color-negative-border)',
        color: 'var(--color-negative)',
      };
    case 'info':
      return {
        backgroundColor: 'var(--color-info-soft)',
        borderColor: 'var(--color-info-border)',
        color: 'var(--color-info)',
      };
    case 'accent':
      return {
        backgroundColor: 'var(--color-accent-primary-soft)',
        borderColor: 'var(--color-border-highlight)',
        color: 'var(--color-accent-primary)',
      };
    default:
      return {
        backgroundColor: 'var(--color-bg-subtle)',
        borderColor: 'var(--color-border-default)',
        color: 'var(--color-text-secondary)',
      };
  }
}

export const GlobalSearchBar: React.FC<GlobalSearchBarProps> = ({ className }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { appearance } = useSystemThemeSync();
  const privacyMode = appearance.privacyMode;

  const {
    bankAccounts,
    fixedDeposits,
    investments,
    sips,
    creditCards,
    wallets,
    cashHoldings,
    khatabookEntries,
    ipoApplications,
  } = useFinancialData();

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<SearchCategoryFilter>('all');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const resultsContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setIsOpen(false);
      setQuery('');
      setSelectedIndex(0);
    }
  }, [location.pathname, location.search, location.hash]);

  const closeSearch = useCallback(() => {
    setIsOpen(false);
    setQuery('');
    setSelectedIndex(0);
    if (window.history.state?.isGlobalSearchOverlay) {
      window.history.back();
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    window.history.pushState({ isGlobalSearchOverlay: true }, '');

    const handlePopState = () => {
      setIsOpen(false);
      setQuery('');
      setSelectedIndex(0);
    };

    const handleCloseSearchEvent = () => {
      setIsOpen(false);
      setQuery('');
      setSelectedIndex(0);
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('afinity-close-search', handleCloseSearchEvent);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('afinity-close-search', handleCloseSearchEvent);
    };
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (
        e.key === '/' &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)
      ) {
        e.preventDefault();
        setIsOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    } else {
      setQuery('');
      setActiveCategory('all');
      setSelectedIndex(0);
    }
  }, [isOpen]);

  // Index all financial entities with explicit Privacy Mode masking on sensitive amounts
  const allSearchableItems: SearchResultItem[] = useMemo(() => {
    const items: SearchResultItem[] = [];

    (bankAccounts || []).forEach((acc) => {
      const typeDisplay = acc.accountType
        ? `${acc.accountType.charAt(0).toUpperCase() + acc.accountType.slice(1)} A/C`
        : 'Bank Account';
      const last4Display = acc.last4 ? `•••• ${acc.last4}` : '';
      const bankName = acc.bankName || acc.institutionName || 'Bank';

      items.push({
        id: `bank-${acc.id}`,
        title: acc.name || `${bankName} ${typeDisplay}`,
        subtitle: [bankName, last4Display, typeDisplay].filter(Boolean).join(' • '),
        category: 'bank',
        categoryLabel: 'Bank Account',
        groupKey: 'banks',
        groupLabel: 'Banks & Fixed Deposits',
        amount: acc.balance,
        amountLabel: 'Balance',
        amountType: 'asset',
        route: '/banks',
        state: { targetAccountId: acc.id },
        icon: Building2,
        tone: 'info',
        badge: acc.accountType?.toUpperCase(),
        metadata: `${acc.name} ${bankName} ${acc.last4 || ''} ${acc.ifscCode || ''} ${acc.accountType}`,
      });
    });

    (fixedDeposits || []).forEach((fd) => {
      items.push({
        id: `fd-${fd.id}`,
        title: fd.name || `${fd.bankName} Fixed Deposit`,
        subtitle: `${fd.bankName} • ${fd.interestRate ? `${fd.interestRate}% p.a.` : 'FD'} • Mat: ${
          fd.maturityDate || 'N/A'
        }`,
        category: 'fd',
        categoryLabel: 'Fixed Deposit',
        groupKey: 'banks',
        groupLabel: 'Banks & Fixed Deposits',
        amount: fd.principal || fd.balance,
        amountLabel: 'Principal',
        amountType: 'asset',
        route: '/banks',
        state: { targetFdId: fd.id, initialTab: 'banks' },
        icon: Building2,
        tone: 'warning',
        badge: fd.interestRate ? `${fd.interestRate}% FD` : 'FD',
        metadata: `${fd.name} ${fd.bankName} ${fd.interestRate} fixed deposit maturity`,
      });
    });

    (investments || []).forEach((inv) => {
      const assetTypeDisplay = inv.assetType || inv.type || 'Asset';
      const brokerDisplay = inv.broker || inv.platform || '';
      const symbolDisplay = inv.symbol ? `[${inv.symbol}]` : '';

      items.push({
        id: `inv-${inv.id}`,
        title: inv.name || inv.symbol || 'Investment Holding',
        subtitle: [symbolDisplay, assetTypeDisplay, brokerDisplay].filter(Boolean).join(' • '),
        category: 'investment',
        categoryLabel: 'Investment',
        groupKey: 'investments',
        groupLabel: 'Investments, SIPs & IPOs',
        amount:
          inv.currentValue ||
          (inv.currentPrice && inv.quantity ? inv.currentPrice * inv.quantity : inv.investedAmount),
        amountLabel: 'Valuation',
        amountType: 'asset',
        route: '/investments',
        state: { targetHoldingId: inv.id },
        icon: TrendingUp,
        tone: 'accent',
        badge: inv.symbol || assetTypeDisplay.toUpperCase(),
        metadata: `${inv.name} ${inv.symbol || ''} ${inv.isin || ''} ${inv.broker || ''} ${inv.assetType || ''}`,
      });
    });

    (sips || []).forEach((sip) => {
      const freqDisplay = sip.frequency
        ? `${sip.frequency.charAt(0).toUpperCase() + sip.frequency.slice(1)} SIP`
        : 'Monthly SIP';
      const statusDisplay = sip.sipStatus === 'active' ? 'Active' : 'Stopped';
      const dayDisplay = sip.deductionDay ? `Day ${sip.deductionDay}` : '';

      items.push({
        id: `sip-${sip.id}`,
        title: sip.fundName || 'Mutual Fund SIP',
        subtitle: [freqDisplay, dayDisplay, sip.platform, statusDisplay].filter(Boolean).join(' • '),
        category: 'sip',
        categoryLabel: 'SIP Mandate',
        groupKey: 'investments',
        groupLabel: 'Investments, SIPs & IPOs',
        amount: sip.amount,
        amountLabel: 'Deduction',
        amountType: 'neutral',
        route: '/investments',
        state: { tab: 'sips', targetSipId: sip.id },
        icon: Clock,
        tone: sip.sipStatus === 'active' ? 'positive' : 'neutral',
        badge: sip.sipStatus === 'active' ? 'ACTIVE SIP' : 'STOPPED SIP',
        metadata: `${sip.fundName} ${sip.symbol || ''} ${sip.schemeCode || ''} ${sip.platform || ''} ${sip.category || ''} sip systematic investment`,
      });
    });

    (creditCards || []).forEach((card) => {
      const issuer = card.issuer || card.bankName || 'Card';
      const last4 = card.lastFourDigits ? `•••• ${card.lastFourDigits}` : '';
      const limitDisplay = card.creditLimit
        ? `Limit: ${privacyMode ? PRIVACY_MASK : formatRupee(card.creditLimit, { compact: true })}`
        : '';

      items.push({
        id: `card-${card.id}`,
        title: card.cardName || `${issuer} Credit Card`,
        subtitle: [issuer, last4, limitDisplay].filter(Boolean).join(' • '),
        category: 'credit_card',
        categoryLabel: 'Credit Card',
        groupKey: 'credit',
        groupLabel: 'Credit Cards',
        amount: card.outstanding || card.outstandingBalance || 0,
        amountLabel: 'Outstanding',
        amountType: 'liability',
        route: '/credit',
        state: { targetCardId: card.id },
        icon: CreditCardIcon,
        tone: 'negative',
        badge: card.cardNetwork?.toUpperCase() || 'CARD',
        metadata: `${card.cardName} ${issuer} ${card.lastFourDigits} ${card.cardNetwork || ''} ${card.cardVariant || ''}`,
      });
    });

    (wallets || []).forEach((wallet) => {
      items.push({
        id: `wallet-${wallet.id}`,
        title: wallet.name || `${wallet.providerName || wallet.provider} Wallet`,
        subtitle: `${wallet.providerName || wallet.provider} • ${wallet.owner || 'Self'}`,
        category: 'wallet',
        categoryLabel: 'Digital Wallet',
        groupKey: 'wallets_cash',
        groupLabel: 'Wallets & Physical Cash',
        amount: wallet.balance,
        amountLabel: 'Balance',
        amountType: 'asset',
        route: '/wallets',
        state: { targetWalletId: wallet.id },
        icon: Wallet,
        tone: 'positive',
        badge: 'WALLET',
        metadata: `${wallet.name} ${wallet.provider} ${wallet.providerName || ''} ${wallet.owner || ''}`,
      });
    });

    (cashHoldings || []).forEach((cash) => {
      items.push({
        id: `cash-${cash.id}`,
        title: cash.name || 'Physical Cash Vault',
        subtitle: cash.location
          ? `Locker / Location: ${cash.location}`
          : 'Physical Denominations & Notes',
        category: 'cash',
        categoryLabel: 'Physical Cash',
        groupKey: 'wallets_cash',
        groupLabel: 'Wallets & Physical Cash',
        amount: cash.balance,
        amountLabel: 'Cash Balance',
        amountType: 'asset',
        route: '/cash',
        state: { targetCashId: cash.id },
        icon: Coins,
        tone: 'warning',
        badge: 'CASH',
        metadata: `${cash.name} ${cash.location || ''} physical cash denominations locker`,
      });
    });

    (khatabookEntries || []).forEach((entry) => {
      const isReceivable = (entry.entryType || entry.type || '').toUpperCase() === 'RECEIVABLE';
      const noteText = entry.notes || entry.reason || '';
      items.push({
        id: `khatabook-${entry.id}`,
        title: entry.personName || 'Contact',
        subtitle: `${isReceivable ? 'Receivable (They owe you)' : 'Payable (You owe them)'}${
          noteText ? ` • ${noteText}` : ''
        }`,
        category: 'khatabook',
        categoryLabel: 'Dues & Receivables',
        groupKey: 'khatabook',
        groupLabel: 'Dues & Receivables Ledger',
        amount: entry.remainingAmount ?? entry.amount,
        amountLabel: isReceivable ? 'To Collect' : 'To Pay',
        amountType: isReceivable ? 'asset' : 'liability',
        route: '/dues-receivables',
        state: { targetPerson: entry.personName },
        icon: Users,
        tone: isReceivable ? 'positive' : 'accent',
        badge: isReceivable ? 'RECEIVABLE' : 'PAYABLE',
        metadata: `${entry.personName} ${noteText} ${entry.phone || ''}`,
      });
    });

    (ipoApplications || []).forEach((ipo) => {
      const statusLabel = ipo.ipoStatus || ipo.status || 'APPLIED';
      items.push({
        id: `ipo-${ipo.id}`,
        title: ipo.companyName || ipo.symbol || 'IPO Application',
        subtitle: `Symbol: ${ipo.symbol || 'N/A'} • Status: ${statusLabel} • App #${
          ipo.applicationNumber || 'N/A'
        }`,
        category: 'ipo',
        categoryLabel: 'IPO Application',
        groupKey: 'investments',
        groupLabel: 'Investments, SIPs & IPOs',
        amount: ipo.blockedAmount ?? ipo.applicationAmount,
        amountLabel: 'Amount Blocked',
        amountType: 'neutral',
        route: '/ipo',
        state: { targetIpoId: ipo.id },
        icon: Rocket,
        tone: 'info',
        badge: statusLabel.toUpperCase(),
        metadata: `${ipo.companyName || ''} ${ipo.symbol || ''} ${ipo.applicationNumber || ''} ${statusLabel}`,
      });
    });

    return items;
  }, [
    bankAccounts,
    fixedDeposits,
    investments,
    sips,
    creditCards,
    wallets,
    cashHoldings,
    khatabookEntries,
    ipoApplications,
    privacyMode,
  ]);

  const filteredResults = useMemo(() => {
    let list = allSearchableItems;

    if (activeCategory !== 'all') {
      list = list.filter((item) => item.groupKey === activeCategory);
    }

    const trimmedQuery = query.trim().toLowerCase();
    if (!trimmedQuery) {
      return list;
    }

    return list.filter((item) => {
      const matchTitle = item.title.toLowerCase().includes(trimmedQuery);
      const matchSubtitle = item.subtitle.toLowerCase().includes(trimmedQuery);
      const matchMeta = item.metadata ? item.metadata.toLowerCase().includes(trimmedQuery) : false;
      const matchBadge = item.badge ? item.badge.toLowerCase().includes(trimmedQuery) : false;
      return matchTitle || matchSubtitle || matchMeta || matchBadge;
    });
  }, [allSearchableItems, activeCategory, query]);

  // Group results by category while keeping a continuous flat index for keyboard nav
  const groupedResults = useMemo(() => {
    const groups: Array<{
      key: string;
      label: string;
      items: Array<{ item: SearchResultItem; flatIndex: number }>;
    }> = [];
    const groupMap = new Map<string, number>();

    filteredResults.forEach((item, flatIndex) => {
      const existingIdx = groupMap.get(item.groupKey);
      if (existingIdx !== undefined) {
        groups[existingIdx].items.push({ item, flatIndex });
      } else {
        groupMap.set(item.groupKey, groups.length);
        groups.push({
          key: item.groupKey,
          label: item.groupLabel,
          items: [{ item, flatIndex }],
        });
      }
    });

    return groups;
  }, [filteredResults]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [filteredResults]);

  const handleSelectItem = useCallback(
    (item: SearchResultItem) => {
      setIsOpen(false);
      setQuery('');
      setSelectedIndex(0);
      if (window.history.state?.isGlobalSearchOverlay) {
        navigate(item.route, { state: item.state, replace: true });
      } else {
        navigate(item.route, { state: item.state });
      }
    },
    [navigate]
  );

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < filteredResults.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : filteredResults.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredResults[selectedIndex]) {
        handleSelectItem(filteredResults[selectedIndex]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeSearch();
    }
  };

  useEffect(() => {
    if (resultsContainerRef.current) {
      const activeEl = resultsContainerRef.current.querySelector(
        `[data-search-index="${selectedIndex}"]`
      ) as HTMLElement | null;
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex]);

  const categoryCounts = useMemo(() => {
    return {
      all: allSearchableItems.length,
      banks: allSearchableItems.filter((i) => i.groupKey === 'banks').length,
      investments: allSearchableItems.filter((i) => i.groupKey === 'investments').length,
      credit: allSearchableItems.filter((i) => i.groupKey === 'credit').length,
      wallets_cash: allSearchableItems.filter((i) => i.groupKey === 'wallets_cash').length,
      khatabook: allSearchableItems.filter((i) => i.groupKey === 'khatabook').length,
    };
  }, [allSearchableItems]);

  return (
    <>
      {/* 1. Header Triggers */}
      <div className={cn('relative flex items-center w-full justify-end md:justify-center', className)}>
        {/* Desktop & Tablet Search Bar */}
        <button
          type="button"
          id="global-search-header-trigger"
          data-ui-v2=""
          onClick={() => setIsOpen(true)}
          aria-label="Search accounts, investments, and cards"
          className="hidden lg:flex items-center gap-2.5 px-3 min-h-[40px] rounded-xl border text-xs w-full max-w-[280px] lg:max-w-sm group cursor-pointer transition-colors"
          style={{
            backgroundColor: 'var(--color-bg-input)',
            borderColor: 'var(--color-border-default)',
            color: 'var(--color-text-muted)',
          }}
        >
          <Search
            className="w-3.5 h-3.5 shrink-0 transition-colors group-hover:text-[var(--color-accent-primary)]"
          />
          <span className="flex-1 text-left truncate text-[12px]">
            Search accounts, cards, stocks...
          </span>
          <kbd
            className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border text-[10px] font-mono shrink-0"
            style={{
              backgroundColor: 'var(--color-bg-subtle)',
              borderColor: 'var(--color-border-subtle)',
              color: 'var(--color-text-dim)',
            }}
          >
            <span>⌘</span>
            <span>K</span>
          </kbd>
        </button>

        {/* Mobile Compact Search Trigger */}
        <button
          type="button"
          id="global-search-mobile-trigger"
          data-ui-v2=""
          onClick={() => setIsOpen(true)}
          aria-label="Open Global Search"
          className="lg:hidden af-shell-icon-btn cursor-pointer"
        >
          <Search className="w-[17px] h-[17px]" />
        </button>
      </div>

      {/* 2. Theme-Aware Command Palette Modal (Portaled to body above all shell chrome) */}
      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            id="global-search-overlay"
            data-ui-v2=""
            role="dialog"
            aria-modal="true"
            aria-label="Global Financial Search"
            className="af-modal-overlay fixed inset-0 z-[70] flex items-start justify-center sm:p-4 sm:pt-16"
            onClick={closeSearch}
          >
            <div
              className="af-sheet-surface w-full h-[100dvh] sm:h-auto sm:max-h-[80vh] sm:max-w-2xl sm:rounded-2xl sm:border overflow-hidden flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Input Bar */}
              <div
                className="flex items-center gap-2 px-3 sm:px-4 py-3 border-b pt-safe sm:pt-3"
                style={{
                  backgroundColor: 'var(--color-bg-elevated)',
                  borderBottomColor: 'var(--color-border-default)',
                }}
              >
                <button
                  type="button"
                  id="btn-back-global-search-mobile"
                  onClick={closeSearch}
                  aria-label="Back to previous page"
                  className="sm:hidden af-shell-icon-btn !bg-transparent !border-transparent cursor-pointer shrink-0"
                  title="Back"
                >
                  <ArrowLeft
                    className="w-5 h-5"
                    style={{ color: 'var(--color-accent-primary)' }}
                  />
                </button>

                <Search
                  className="hidden sm:block w-5 h-5 shrink-0"
                  style={{ color: 'var(--color-accent-primary)' }}
                />

                <input
                  ref={inputRef}
                  type="text"
                  id="global-search-input"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleInputKeyDown}
                  placeholder="Search banks, last 4 digits, funds, cards..."
                  className="flex-1 bg-transparent text-base outline-none focus:outline-none focus-visible:outline-none font-medium min-w-0 min-h-[44px]"
                  style={{ color: 'var(--color-text-primary)' }}
                  autoComplete="off"
                  spellCheck="false"
                />

              {query && (
                <button
                  type="button"
                  id="btn-clear-search-text"
                  onClick={() => {
                    setQuery('');
                    setSelectedIndex(0);
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear search text"
                  className="af-shell-icon-btn !bg-transparent !border-transparent cursor-pointer shrink-0"
                  title="Clear text"
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                id="btn-close-global-search"
                onClick={closeSearch}
                aria-label="Close search overlay"
                className="af-btn-secondary inline-flex items-center gap-1.5 px-3 min-h-[40px] text-xs font-semibold cursor-pointer shrink-0"
                title="Close search (Esc)"
              >
                <X className="w-4 h-4" />
                <span className="font-heading hidden min-[380px]:inline">Close</span>
              </button>
            </div>

            {/* Category Filter Chips */}
            <div
              className="flex items-center gap-1.5 px-3.5 py-2.5 border-b overflow-x-auto no-scrollbar"
              style={{
                backgroundColor: 'var(--color-bg-subtle)',
                borderBottomColor: 'var(--color-border-subtle)',
              }}
            >
              {(
                [
                  { key: 'all', label: 'All', count: categoryCounts.all },
                  { key: 'banks', label: 'Banks & FDs', count: categoryCounts.banks },
                  { key: 'investments', label: 'Investments', count: categoryCounts.investments },
                  { key: 'credit', label: 'Credit Cards', count: categoryCounts.credit },
                  { key: 'wallets_cash', label: 'Wallets & Cash', count: categoryCounts.wallets_cash },
                  { key: 'khatabook', label: 'Dues', count: categoryCounts.khatabook },
                ] as const
              ).map((tab) => {
                const isActive = activeCategory === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveCategory(tab.key)}
                    className="min-h-[34px] px-3 rounded-full text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer border font-heading shrink-0"
                    style={
                      isActive
                        ? {
                            backgroundColor: 'var(--color-accent-primary-soft)',
                            borderColor: 'var(--color-border-highlight)',
                            color: 'var(--color-accent-primary)',
                          }
                        : {
                            backgroundColor: 'var(--color-bg-card)',
                            borderColor: 'var(--color-border-subtle)',
                            color: 'var(--color-text-secondary)',
                          }
                    }
                  >
                    <span>{tab.label}</span>
                    <span
                      className="text-[10px] tabular-nums opacity-80"
                      style={{ color: isActive ? 'var(--color-accent-primary)' : 'var(--color-text-muted)' }}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Grouped Results */}
            <div
              ref={resultsContainerRef}
              className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4"
            >
              {groupedResults.length > 0 ? (
                groupedResults.map((group) => (
                  <div key={group.key} className="space-y-1.5">
                    <h4
                      className="text-[10px] font-bold uppercase tracking-wider px-1 font-heading"
                      style={{ color: 'var(--color-text-muted)' }}
                    >
                      {group.label}
                    </h4>
                    <div
                      className="rounded-2xl border overflow-hidden divide-y"
                      style={{
                        backgroundColor: 'var(--color-bg-card)',
                        borderColor: 'var(--color-border-card)',
                      }}
                    >
                      {group.items.map(({ item, flatIndex }, idxInGroup) => {
                        const isSelected = flatIndex === selectedIndex;
                        const Icon = item.icon;
                        const amountColor =
                          item.amountType === 'liability'
                            ? 'var(--color-negative)'
                            : item.amountType === 'asset'
                            ? 'var(--color-positive)'
                            : 'var(--color-text-primary)';

                        return (
                          <div
                            key={item.id}
                            data-search-index={flatIndex}
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => handleSelectItem(item)}
                            onMouseEnter={() => setSelectedIndex(flatIndex)}
                            className="flex items-center justify-between gap-3 px-3.5 py-3 transition-colors cursor-pointer select-none min-h-[60px]"
                            style={{
                              backgroundColor: isSelected
                                ? 'var(--color-accent-primary-soft)'
                                : 'transparent',
                              borderTopColor:
                                idxInGroup > 0 ? 'var(--color-divider)' : undefined,
                            }}
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <span
                                className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
                                style={getToneBoxStyle(item.tone)}
                              >
                                <Icon className="w-[18px] h-[18px]" />
                              </span>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className="text-sm font-semibold font-heading truncate"
                                    style={{ color: 'var(--color-text-primary)' }}
                                  >
                                    {item.title}
                                  </span>
                                  {item.badge && (
                                    <span
                                      className="hidden min-[420px]:inline-block text-[9px] font-bold px-1.5 py-0.5 rounded border font-mono uppercase shrink-0"
                                      style={{
                                        backgroundColor: 'var(--color-bg-subtle)',
                                        borderColor: 'var(--color-border-subtle)',
                                        color: 'var(--color-text-secondary)',
                                      }}
                                    >
                                      {item.badge}
                                    </span>
                                  )}
                                </div>
                                <p
                                  className="text-[11px] truncate mt-0.5"
                                  style={{ color: 'var(--color-text-muted)' }}
                                >
                                  {item.subtitle}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 text-right">
                              {item.amount !== undefined && (
                                <div className="flex flex-col items-end">
                                  <span
                                    className="text-xs sm:text-sm font-bold tabular-nums font-heading"
                                    style={{ color: amountColor }}
                                  >
                                    {formatRupee(item.amount, { maskIfPrivate: privacyMode })}
                                  </span>
                                  {item.amountLabel && (
                                    <span
                                      className="text-[10px] font-medium"
                                      style={{ color: 'var(--color-text-dim)' }}
                                    >
                                      {item.amountLabel}
                                    </span>
                                  )}
                                </div>
                              )}
                              <ChevronRight
                                className="w-4 h-4 shrink-0"
                                style={{
                                  color: isSelected
                                    ? 'var(--color-accent-primary)'
                                    : 'var(--color-text-dim)',
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-12 px-4 text-center space-y-2.5">
                  <div
                    className="w-12 h-12 mx-auto rounded-2xl border flex items-center justify-center"
                    style={{
                      backgroundColor: 'var(--color-bg-subtle)',
                      borderColor: 'var(--color-border-default)',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    <Search className="w-5 h-5" />
                  </div>
                  <h3
                    className="text-sm font-bold font-heading"
                    style={{ color: 'var(--color-text-primary)' }}
                  >
                    {query
                      ? `No results found for “${query}”`
                      : 'Nothing in this category yet'}
                  </h3>
                  <p
                    className="text-xs max-w-sm mx-auto leading-relaxed"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    Try searching with a bank name, last 4 digits, stock symbol, or switch the
                    filter back to All.
                  </p>
                  {activeCategory !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setActiveCategory('all')}
                      className="af-btn-secondary mt-1 px-3.5 min-h-[40px] text-xs font-semibold cursor-pointer"
                    >
                      Show All Records
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div
              className="px-4 py-2.5 border-t flex items-center justify-between text-[11px] pb-safe sm:pb-2.5"
              style={{
                backgroundColor: 'var(--color-bg-elevated)',
                borderTopColor: 'var(--color-border-default)',
                color: 'var(--color-text-muted)',
              }}
            >
              <div className="hidden sm:flex items-center gap-3 select-none">
                <span className="flex items-center gap-1">
                  <kbd
                    className="px-1.5 py-0.5 rounded border text-[10px] font-mono"
                    style={{
                      backgroundColor: 'var(--color-bg-subtle)',
                      borderColor: 'var(--color-border-default)',
                      color: 'var(--color-text-secondary)',
                    }}
                  >
                    ↑ ↓
                  </kbd>
                  <span>Navigate</span>
                </span>
                <span className="flex items-center gap-1">
                  <kbd
                    className="px-1.5 py-0.5 rounded border text-[10px] font-mono"
                    style={{
                      backgroundColor: 'var(--color-bg-subtle)',
                      borderColor: 'var(--color-border-default)',
                      color: 'var(--color-text-secondary)',
                    }}
                  >
                    ↵
                  </kbd>
                  <span>Open</span>
                </span>
                <span className="flex items-center gap-1">
                  <kbd
                    className="px-1.5 py-0.5 rounded border text-[10px] font-mono"
                    style={{
                      backgroundColor: 'var(--color-bg-subtle)',
                      borderColor: 'var(--color-border-default)',
                      color: 'var(--color-text-secondary)',
                    }}
                  >
                    esc
                  </kbd>
                  <span>Close</span>
                </span>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto font-mono text-[11px] tabular-nums">
                {privacyMode && (
                  <span
                    className="text-[10px] font-sans font-semibold px-2 py-0.5 rounded-full border"
                    style={{
                      backgroundColor: 'var(--color-accent-primary-soft)',
                      borderColor: 'var(--color-border-highlight)',
                      color: 'var(--color-accent-primary)',
                    }}
                  >
                    Privacy On
                  </span>
                )}
                <span>
                  {filteredResults.length} {filteredResults.length === 1 ? 'record' : 'records'}
                </span>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};
