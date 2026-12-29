import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Banknote,
  Building2,
  CreditCard as CreditCardIcon,
  TrendingUp,
  HandCoins,
  CheckCircle2,
  ArrowRight,
  ChevronDown,
  AlertCircle,
  RefreshCw,
  Zap,
  AlertTriangle,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { BottomSheet } from '../ui/BottomSheet';
import { FinancialAmountInput } from '../ui/FinancialAmountInput';
import { SelectField } from '../ui/SelectionSheet';
import { PriceRefreshSummaryModal } from './PriceRefreshSummaryModal';
import { useFinancialData } from '../../context/FinancialDataContext';
import { useSystemThemeSync } from '../../hooks/useSystemThemeSync';
import { sanitizeQuickActionOrder } from '../../services/themeEngine';
import { formatRupee } from '../../utils/formatters';
import { marketPriceService } from '../../services/marketPrice/marketPriceService';
import { resolveUnlistedSecurity } from '../../services/marketPrice/indianMarketDirectory';
import {
  MarketPriceResult,
  PortfolioPriceRefreshSummary,
  PriceRefreshFailureItem,
} from '../../types';
import { cn } from '../../utils/cn';

interface QuickUpdateSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (type: string, message: string) => void;
}

type QuickTabKey = 'cash' | 'bank' | 'card' | 'investment' | 'khatabook';

function getTabToneStyle(key: QuickTabKey, active: boolean): React.CSSProperties {
  if (!active) {
    return {
      color: 'var(--color-text-secondary)',
      backgroundColor: 'transparent',
      borderColor: 'transparent',
    };
  }
  switch (key) {
    case 'cash':
      return {
        color: 'var(--color-warning)',
        backgroundColor: 'var(--color-warning-soft)',
        borderColor: 'var(--color-warning-border)',
      };
    case 'bank':
      return {
        color: 'var(--color-info)',
        backgroundColor: 'var(--color-info-soft)',
        borderColor: 'var(--color-info-border)',
      };
    case 'card':
      return {
        color: 'var(--color-negative)',
        backgroundColor: 'var(--color-negative-soft)',
        borderColor: 'var(--color-negative-border)',
      };
    case 'investment':
      return {
        color: 'var(--color-positive)',
        backgroundColor: 'var(--color-positive-soft)',
        borderColor: 'var(--color-positive-border)',
      };
    case 'khatabook':
      return {
        color: 'var(--color-accent-primary)',
        backgroundColor: 'var(--color-accent-primary-soft)',
        borderColor: 'var(--color-border-highlight)',
      };
  }
}

export const QuickUpdateSheet: React.FC<QuickUpdateSheetProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const {
    cashHoldings,
    bankAccounts,
    creditCards,
    investments,
    khatabookEntries,
    updateCashDenominations,
    updateBankAccount,
    updateCreditCard,
    updateInvestment,
    updateInvestmentPrice,
    updateKhatabookEntry,
    refreshInvestmentPrices,
    isPriceRefreshing,
    lastPriceRefreshSummary,
  } = useFinancialData();
  const { appearance } = useSystemThemeSync();
  const privacyMode = appearance.privacyMode;
  const preferredQuickOrder = useMemo(
    () => sanitizeQuickActionOrder(appearance.quickActionOrder),
    [appearance.quickActionOrder]
  );

  const [activeTab, setActiveTab] = useState<QuickTabKey>(() => preferredQuickOrder[0] || 'cash');
  const [selectedEntityId, setSelectedEntityId] = useState<string>('');
  const [updatedAmount, setUpdatedAmount] = useState<string>('');
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const isSubmittingRef = useRef<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Live Market Price State inside QuickUpdateSheet
  const [isSyncingPortfolio, setIsSyncingPortfolio] = useState<boolean>(false);
  const [syncSummary, setSyncSummary] = useState<PortfolioPriceRefreshSummary | null>(null);
  const [isInspectFailedOpen, setIsInspectFailedOpen] = useState<boolean>(false);
  const [isFullReportModalOpen, setIsFullReportModalOpen] = useState<boolean>(false);
  const [isFetchingSingleLive, setIsFetchingSingleLive] = useState<boolean>(false);
  const [singleLiveResult, setSingleLiveResult] = useState<MarketPriceResult | null>(null);

  // Active entities
  const activeCash = useMemo(() => cashHoldings.filter((c) => c.status === 'active'), [cashHoldings]);
  const activeBanks = useMemo(() => bankAccounts.filter((b) => b.status === 'active'), [bankAccounts]);
  const activeCards = useMemo(() => creditCards.filter((c) => c.status === 'active'), [creditCards]);
  const activeInvs = useMemo(() => investments.filter((i) => i.status === 'active'), [investments]);
  const activeKb = useMemo(
    () => khatabookEntries.filter((k) => k.status === 'active' && !k.isSettled),
    [khatabookEntries]
  );

  // Currently selected holding object
  const selectedHolding = useMemo(
    () => activeInvs.find((i) => i.id === selectedEntityId) || null,
    [activeInvs, selectedEntityId]
  );

  // Cash denomination state
  const [denominations, setDenominations] = useState<{ [denom: number]: number }>({
    500: 42,
    200: 12,
    100: 10,
    50: 2,
  });

  // Set default selected entities on tab change or data load
  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage(null);
    setUpdatedAmount('');
    setSingleLiveResult(null);

    if (activeTab === 'cash') {
      if (activeCash.length > 0) {
        const defaultCash = activeCash[0];
        setSelectedEntityId(defaultCash.id);
        const denomMap: { [denom: number]: number } = { 500: 0, 200: 0, 100: 0, 50: 0 };
        defaultCash.denominations?.forEach((d) => {
          denomMap[d.denomination] = d.count;
        });
        setDenominations(denomMap);
      } else {
        setSelectedEntityId('');
      }
    } else if (activeTab === 'bank') {
      if (activeBanks.length > 0) {
        setSelectedEntityId(activeBanks[0].id);
        setUpdatedAmount(String(activeBanks[0].balance));
      } else {
        setSelectedEntityId('');
      }
    } else if (activeTab === 'card') {
      if (activeCards.length > 0) {
        setSelectedEntityId(activeCards[0].id);
        setUpdatedAmount(String(activeCards[0].outstandingBalance));
      } else {
        setSelectedEntityId('');
      }
    } else if (activeTab === 'investment') {
      if (activeInvs.length > 0) {
        setSelectedEntityId(activeInvs[0].id);
        setUpdatedAmount(String(activeInvs[0].currentValue));
      } else {
        setSelectedEntityId('');
      }
    } else if (activeTab === 'khatabook') {
      if (activeKb.length > 0) {
        setSelectedEntityId(activeKb[0].id);
        setUpdatedAmount(String(activeKb[0].amount));
      } else {
        setSelectedEntityId('');
      }
    }
  }, [isOpen, activeTab, cashHoldings, bankAccounts, creditCards, investments, khatabookEntries]);

  // Sync summary with context if available
  useEffect(() => {
    if (lastPriceRefreshSummary) {
      setSyncSummary(lastPriceRefreshSummary);
    }
  }, [lastPriceRefreshSummary]);

  const calculateCashTotal = () => {
    return Object.entries(denominations).reduce(
      (sum, [denom, count]) => sum + Number(denom) * Number(count),
      0
    );
  };

  const handleDenomChange = (denom: number, delta: number) => {
    setDenominations((prev) => ({
      ...prev,
      [denom]: Math.max(0, (prev[denom] || 0) + delta),
    }));
  };

  // Trigger live market price query for single selected holding
  const handleFetchSingleHoldingLivePrice = async () => {
    if (!selectedHolding) return;
    setIsFetchingSingleLive(true);
    setErrorMessage(null);
    setSingleLiveResult(null);

    try {
      const provider = marketPriceService.getProvider();
      const rawType = (selectedHolding.assetType || selectedHolding.type || 'STOCK')
        .toString()
        .toUpperCase();

      const isUnlistedHolding =
        rawType === 'UNLISTED_EQUITY' ||
        rawType === 'IPO' ||
        selectedHolding.priceStatus === 'unlisted' ||
        !!resolveUnlistedSecurity(selectedHolding.displayName || '') ||
        !!resolveUnlistedSecurity(selectedHolding.name || '') ||
        !!resolveUnlistedSecurity(selectedHolding.symbol || '');

      if (isUnlistedHolding) {
        setErrorMessage(
          rawType === 'IPO'
            ? 'This IPO holding is awaiting secondary market listing. Live exchange quotes are unavailable.'
            : `${selectedHolding.displayName || selectedHolding.name} is an unlisted equity (Pre-IPO) traded in private/grey markets. Public exchange quote is unavailable. Existing manual valuation retained.`
        );
        setIsFetchingSingleLive(false);
        return;
      }

      let res: MarketPriceResult;

      if (rawType === 'MUTUAL_FUND' || rawType === 'MUTUAL_FUNDS') {
        const codeOrName =
          selectedHolding.schemeCode || selectedHolding.symbol || selectedHolding.name;
        res = await provider.getMutualFundNAV(codeOrName, selectedHolding.name);
      } else if (rawType === 'GOLD' || rawType === 'SGB') {
        res = await provider.getGoldPrice(selectedHolding.unit || 'GRAM');
      } else if (rawType === 'ETF' && provider.getEtfPrice) {
        res = await provider.getEtfPrice(selectedHolding.symbol || selectedHolding.name);
      } else {
        res = await provider.getStockPrice(selectedHolding.symbol || selectedHolding.name);
      }

      setSingleLiveResult(res);

      if (res.isSuccess && res.price > 0) {
        const validation = marketPriceService.validateSecurityPriceResult(selectedHolding, res);
        if (!validation.isValid) {
          setErrorMessage(
            validation.reason || 'Security validation rejected: Mismatched price received.'
          );
          setSingleLiveResult(null);
          return;
        }

        const qty = Number(
          selectedHolding.quantity !== undefined
            ? selectedHolding.quantity
            : selectedHolding.unitsHeld || 1
        );
        const calculatedVal = Math.round(qty * res.price * 100) / 100;
        setUpdatedAmount(String(calculatedVal));
      } else {
        setErrorMessage(
          res.errorMessage ||
            `Could not fetch live quote for ${
              selectedHolding.displayName || selectedHolding.name
            }. Existing valuation retained.`
        );
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to query live market quote provider'
      );
    } finally {
      setIsFetchingSingleLive(false);
    }
  };

  // Trigger full portfolio refresh with independent reporting
  const handleSyncAllPortfolioLive = async () => {
    setIsSyncingPortfolio(true);
    setErrorMessage(null);
    try {
      const result = await refreshInvestmentPrices({ force: true });
      setSyncSummary(result);
      if (result.totalFailed > 0) {
        setIsInspectFailedOpen(true);
      }
      if (selectedEntityId) {
        const fresh = investments.find((i) => i.id === selectedEntityId);
        if (fresh) {
          setUpdatedAmount(String(fresh.currentValue));
        }
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Portfolio sync failed. Retaining manual prices.'
      );
    } finally {
      setIsSyncingPortfolio(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || isSubmitted) return;
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      if (activeTab === 'cash') {
        const selectedCash = activeCash.find((c) => c.id === selectedEntityId) || activeCash[0];
        if (!selectedCash) throw new Error('No cash holding available to update');

        const denomArray = Object.entries(denominations).map(([denom, count]) => ({
          denomination: Number(denom),
          count: Number(count),
        }));

        await updateCashDenominations(selectedCash.id, denomArray);
        setIsSubmitted(true);
        setTimeout(() => {
          setIsSubmitted(false);
          onClose();
          onSuccess?.(
            activeTab,
            `✓ Cash vault balance updated to ${formatRupee(calculateCashTotal(), {
              maskIfPrivate: privacyMode,
            })}`
          );
        }, 600);
      } else {
        const rawAmt = updatedAmount.trim();
        const parsed = rawAmt === '' || rawAmt === '-' ? 0 : parseFloat(rawAmt);
        if (isNaN(parsed)) {
          setErrorMessage('Please enter a valid numeric amount');
          return;
        }

        if (activeTab === 'bank') {
          const bank = activeBanks.find((b) => b.id === selectedEntityId);
          if (!bank) throw new Error('No bank account selected');
          await updateBankAccount(bank.id, { balance: parsed });
          onSuccess?.(
            activeTab,
            `✓ ${bank.name} balance updated to ${formatRupee(parsed, {
              maskIfPrivate: privacyMode,
            })}`
          );
        } else if (activeTab === 'card') {
          const card = activeCards.find((c) => c.id === selectedEntityId);
          if (!card) throw new Error('No credit card selected');
          await updateCreditCard(card.id, { outstandingBalance: parsed });
          onSuccess?.(
            activeTab,
            `✓ ${card.cardName} dues updated to ${formatRupee(parsed, {
              maskIfPrivate: privacyMode,
            })}`
          );
        } else if (activeTab === 'investment') {
          const inv = activeInvs.find((i) => i.id === selectedEntityId);
          if (!inv) throw new Error('No investment holding selected');

          if (singleLiveResult && singleLiveResult.isSuccess && singleLiveResult.price > 0) {
            const now = new Date().toISOString();
            await updateInvestmentPrice(inv.id, singleLiveResult.price, singleLiveResult.source, {
              priceUpdatedAt: now,
              priceAsOfDate: singleLiveResult.asOfDate || now,
              priceFetchedAt: singleLiveResult.fetchedAt || now,
              priceStatus: 'updated',
              dayChange: singleLiveResult.changeAmount,
              dayChangePercentage: singleLiveResult.changePercentage,
            });
          } else {
            await updateInvestment(inv.id, { currentValue: parsed });
          }

          onSuccess?.(
            activeTab,
            `✓ ${inv.displayName || inv.name} valuation updated to ${formatRupee(parsed, {
              maskIfPrivate: privacyMode,
            })}`
          );
        } else if (activeTab === 'khatabook') {
          const kb = activeKb.find((k) => k.id === selectedEntityId);
          if (!kb) throw new Error('No pending Dues & Receivables entry selected');
          await updateKhatabookEntry(kb.id, { amount: parsed });
          onSuccess?.(
            activeTab,
            `✓ ${kb.personName} updated to ${formatRupee(parsed, {
              maskIfPrivate: privacyMode,
            })}`
          );
        }

        setIsSubmitted(true);
        setTimeout(() => {
          setIsSubmitted(false);
          onClose();
        }, 600);
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Update failed');
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const baseUpdateTabs: ReadonlyArray<{
    key: QuickTabKey;
    label: string;
    group: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { key: 'cash', label: 'Cash', group: 'Daily', icon: Banknote },
    { key: 'bank', label: 'Bank', group: 'Daily', icon: Building2 },
    { key: 'card', label: 'Cards', group: 'Obligations', icon: CreditCardIcon },
    { key: 'investment', label: 'Invest', group: 'Wealth', icon: TrendingUp },
    { key: 'khatabook', label: 'Dues', group: 'Obligations', icon: HandCoins },
  ];
  const updateTabs = useMemo(
    () =>
      preferredQuickOrder
        .map((key) => baseUpdateTabs.find((tab) => tab.key === key))
        .filter((tab): tab is (typeof baseUpdateTabs)[number] => Boolean(tab)),
    [preferredQuickOrder]
  );

  const isCurrentTabEmpty =
    (activeTab === 'cash' && activeCash.length === 0) ||
    (activeTab === 'bank' && activeBanks.length === 0) ||
    (activeTab === 'card' && activeCards.length === 0) ||
    (activeTab === 'investment' && activeInvs.length === 0) ||
    (activeTab === 'khatabook' && activeKb.length === 0);

  return (
    <>
      <BottomSheet
        isOpen={isOpen}
        disableClose={isSubmitting}
        closeOnBackdrop={!isSubmitting}
        closeOnEscape={!isSubmitting}
        onClose={() => {
          if (isSubmitting) return;
          onClose();
        }}
        title="Quick Action Center"
        subtitle="Update balances, count cash notes, or sync live market quotes"
      >
        <div data-ui-v2="" className="space-y-4">
          {/* Grouped Action Switcher */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-0.5">
              <span
                className="text-[10px] font-bold uppercase tracking-wider font-heading"
                style={{ color: 'var(--color-text-muted)' }}
              >
                Choose Update Action
              </span>
              <span
                className="text-[10px] font-medium"
                style={{ color: 'var(--color-text-dim)' }}
              >
                Daily · Obligations · Wealth
              </span>
            </div>
            <div
              className="grid grid-cols-5 gap-1 p-1 rounded-2xl border"
              role="tablist"
              aria-label="Quick update categories"
              style={{
                backgroundColor: 'var(--color-bg-subtle)',
                borderColor: 'var(--color-border-subtle)',
              }}
            >
              {updateTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setActiveTab(tab.key);
                      setUpdatedAmount('');
                      setSingleLiveResult(null);
                      setErrorMessage(null);
                    }}
                    className="min-h-[54px] py-2 px-1 rounded-xl border text-[11px] font-bold transition-all flex flex-col items-center justify-center gap-1 cursor-pointer select-none font-heading text-center"
                    style={getTabToneStyle(tab.key, isActive)}
                  >
                    <Icon className="w-[18px] h-[18px] shrink-0" />
                    <span className="truncate w-full leading-none">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMessage && (
              <div
                role="alert"
                className="p-3 rounded-2xl border text-xs flex items-start gap-2.5"
                style={{
                  backgroundColor: 'var(--color-negative-soft)',
                  borderColor: 'var(--color-negative-border)',
                  color: 'var(--color-negative)',
                }}
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="leading-snug" style={{ color: 'var(--color-text-primary)' }}>
                  <strong style={{ color: 'var(--color-negative)' }}>Notice: </strong>
                  <span>{errorMessage}</span>
                </div>
              </div>
            )}

            {/* Tab 1: Cash & Denominations Counter */}
            {activeTab === 'cash' && (
              <div className="space-y-3">
                {activeCash.length > 1 && (
                  <SelectField
                    label="Select Cash Vault"
                    value={selectedEntityId}
                    onChange={(id) => {
                      setSelectedEntityId(id);
                      const sel = activeCash.find((c) => c.id === id);
                      if (sel) {
                        const denomMap: { [denom: number]: number } = {
                          500: 0,
                          200: 0,
                          100: 0,
                          50: 0,
                        };
                        sel.denominations?.forEach((d) => {
                          denomMap[d.denomination] = d.count;
                        });
                        setDenominations(denomMap);
                      }
                    }}
                    options={activeCash.map((c) => ({
                      value: c.id,
                      label: c.name,
                      sublabel: c.location || 'Physical Cash',
                      badge: formatRupee(c.balance, { maskIfPrivate: privacyMode }),
                      badgeColor: 'emerald' as const,
                    }))}
                  />
                )}

                <div
                  className="p-4 rounded-2xl border flex items-center justify-between gap-3"
                  style={{
                    background: 'var(--gradient-hero)',
                    borderColor: 'var(--color-warning-border)',
                  }}
                >
                  <div>
                    <span
                      className="text-xs font-medium block"
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      Calculated Cash Total
                    </span>
                    <div
                      className="text-2xl font-extrabold tabular-nums font-heading mt-0.5"
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      {formatRupee(calculateCashTotal(), { maskIfPrivate: privacyMode })}
                    </div>
                  </div>
                  <span
                    className="text-[10px] px-2.5 py-1 rounded-full border font-bold font-heading shrink-0"
                    style={{
                      backgroundColor: 'var(--color-warning-soft)',
                      borderColor: 'var(--color-warning-border)',
                      color: 'var(--color-warning)',
                    }}
                  >
                    Live Counter
                  </span>
                </div>

                <div className="space-y-2">
                  <span
                    className="text-xs font-semibold block"
                    style={{ color: 'var(--color-text-secondary)' }}
                  >
                    Physical Note Counter
                  </span>
                  <div
                    className="rounded-2xl border overflow-hidden divide-y"
                    style={{
                      backgroundColor: 'var(--color-bg-card)',
                      borderColor: 'var(--color-border-card)',
                    }}
                  >
                    {[500, 200, 100, 50].map((denom, idx) => (
                      <div
                        key={denom}
                        className="flex items-center justify-between px-3.5 py-2.5"
                        style={idx > 0 ? { borderTopColor: 'var(--color-divider)' } : undefined}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-14 font-mono font-bold text-sm tabular-nums"
                            style={{ color: 'var(--color-text-primary)' }}
                          >
                            ₹{denom}
                          </span>
                          <span
                            className="text-xs tabular-nums truncate"
                            style={{ color: 'var(--color-text-muted)' }}
                          >
                            = {formatRupee(denom * (denominations[denom] || 0), { maskIfPrivate: privacyMode })}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            aria-label={`Decrease ₹${denom} notes`}
                            onClick={() => handleDenomChange(denom, -1)}
                            className="af-btn-secondary w-9 h-9 rounded-xl font-bold flex items-center justify-center text-base cursor-pointer"
                          >
                            −
                          </button>
                          <span
                            className="w-10 text-center font-mono font-bold text-sm tabular-nums"
                            style={{ color: 'var(--color-text-primary)' }}
                          >
                            {denominations[denom] || 0}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase ₹${denom} notes`}
                            onClick={() => handleDenomChange(denom, 1)}
                            className="af-btn-secondary w-9 h-9 rounded-xl font-bold flex items-center justify-center text-base cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Bank Account Update */}
            {activeTab === 'bank' && (
              <div className="space-y-3">
                {activeBanks.length === 0 ? (
                  <div
                    className="p-3.5 rounded-2xl border text-xs flex items-center gap-2"
                    style={{
                      backgroundColor: 'var(--color-bg-subtle)',
                      borderColor: 'var(--color-border-subtle)',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>No active bank accounts found.</span>
                  </div>
                ) : (
                  <SelectField
                    label="Select Bank Account"
                    value={selectedEntityId}
                    onChange={(id) => {
                      setSelectedEntityId(id);
                      const sel = activeBanks.find((b) => b.id === id);
                      if (sel) setUpdatedAmount(String(sel.balance));
                    }}
                    options={activeBanks.map((b) => ({
                      value: b.id,
                      label: b.name,
                      sublabel: `${b.accountNumberMasked || 'Account'} (${b.institutionName || b.bankName || 'Bank'})`,
                      badge: formatRupee(b.balance, { maskIfPrivate: privacyMode }),
                      badgeColor: 'blue' as const,
                    }))}
                  />
                )}

                <div>
                  <div className="flex items-center justify-between mb-1.5 gap-2">
                    <label
                      htmlFor="input-quick-update-bank"
                      className="text-xs font-semibold"
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      New Closing Balance (₹)
                    </label>
                    <span
                      className="text-[10px] font-medium"
                      style={{ color: 'var(--color-info)' }}
                    >
                      Supports negative balance
                    </span>
                  </div>
                  <FinancialAmountInput
                    id="input-quick-update-bank"
                    disabled={activeBanks.length === 0}
                    placeholder="e.g. 92500 or -5000"
                    value={updatedAmount}
                    onChange={setUpdatedAmount}
                    allowNegative={true}
                    currencySymbol="₹"
                    inputClassName="p-3.5 rounded-xl text-base disabled:opacity-50"
                  />
                </div>
              </div>
            )}

            {/* Tab 3: Credit Card Dues Update */}
            {activeTab === 'card' && (
              <div className="space-y-3">
                {activeCards.length === 0 ? (
                  <div
                    className="p-3.5 rounded-2xl border text-xs flex items-center gap-2"
                    style={{
                      backgroundColor: 'var(--color-bg-subtle)',
                      borderColor: 'var(--color-border-subtle)',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>No active credit cards found.</span>
                  </div>
                ) : (
                  <SelectField
                    label="Select Credit Card"
                    value={selectedEntityId}
                    onChange={(id) => {
                      setSelectedEntityId(id);
                      const sel = activeCards.find((c) => c.id === id);
                      if (sel) setUpdatedAmount(String(sel.outstandingBalance));
                    }}
                    options={activeCards.map((c) => ({
                      value: c.id,
                      label: `${c.bankName || ''} ${c.cardName}`,
                      sublabel: `Card ending •••• ${c.lastFourDigits}`,
                      badge: formatRupee(c.outstandingBalance, { maskIfPrivate: privacyMode }),
                      badgeColor: 'rose' as const,
                    }))}
                  />
                )}

                <div>
                  <div className="flex items-center justify-between mb-1.5 gap-2">
                    <label
                      htmlFor="input-quick-update-card"
                      className="text-xs font-semibold"
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      Updated Outstanding / Bill (₹)
                    </label>
                    <span
                      className="text-[10px] font-medium"
                      style={{ color: 'var(--color-negative)' }}
                    >
                      Refunds can be negative
                    </span>
                  </div>
                  <FinancialAmountInput
                    id="input-quick-update-card"
                    disabled={activeCards.length === 0}
                    placeholder="e.g. 15200"
                    value={updatedAmount}
                    onChange={setUpdatedAmount}
                    allowNegative={true}
                    currencySymbol="₹"
                    inputClassName="p-3.5 rounded-xl text-base disabled:opacity-50"
                  />
                </div>
              </div>
            )}

            {/* Tab 4: Investments Valuation & Live Market Sync */}
            {activeTab === 'investment' && (
              <div className="space-y-3.5">
                {/* Portfolio Market Price Sync Card */}
                <div
                  className="p-3.5 rounded-2xl border space-y-2.5"
                  style={{
                    background: 'var(--gradient-surface)',
                    borderColor: 'var(--color-info-border)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Zap
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: 'var(--color-info)' }}
                        />
                        <span
                          className="font-bold text-xs font-heading truncate"
                          style={{ color: 'var(--color-text-primary)' }}
                        >
                          Live Market Quotes Sync
                        </span>
                      </div>
                      <span
                        className="text-[10px] block truncate mt-0.5"
                        style={{ color: 'var(--color-text-muted)' }}
                      >
                        AMFI (Mutual Funds) • NSE/BSE • IBJA Gold
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleSyncAllPortfolioLive}
                      disabled={isSyncingPortfolio || isPriceRefreshing}
                      className="af-btn-primary px-3 min-h-[38px] text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      <RefreshCw
                        className={cn(
                          'w-3.5 h-3.5',
                          (isSyncingPortfolio || isPriceRefreshing) && 'animate-spin'
                        )}
                      />
                      <span>
                        {isSyncingPortfolio || isPriceRefreshing ? 'Syncing...' : 'Sync All'}
                      </span>
                    </button>
                  </div>

                  {syncSummary && (
                    <div
                      className="pt-2.5 border-t space-y-2"
                      style={{ borderTopColor: 'var(--color-divider)' }}
                    >
                      <div className="grid grid-cols-3 gap-1.5 text-center">
                        <div
                          className="p-2 rounded-xl border text-[10px]"
                          style={{
                            backgroundColor: 'var(--color-bg-subtle)',
                            borderColor: 'var(--color-border-subtle)',
                          }}
                        >
                          <span style={{ color: 'var(--color-text-muted)' }} className="block">
                            Queried
                          </span>
                          <span
                            className="font-bold font-mono text-xs tabular-nums"
                            style={{ color: 'var(--color-text-primary)' }}
                          >
                            {syncSummary.totalAttempted}
                          </span>
                        </div>

                        <div
                          className="p-2 rounded-xl border text-[10px]"
                          style={{
                            backgroundColor: 'var(--color-positive-soft)',
                            borderColor: 'var(--color-positive-border)',
                          }}
                        >
                          <span style={{ color: 'var(--color-positive)' }} className="block">
                            Verified
                          </span>
                          <span
                            className="font-bold font-mono text-xs tabular-nums"
                            style={{ color: 'var(--color-positive)' }}
                          >
                            {syncSummary.totalSuccess !== undefined
                              ? syncSummary.totalSuccess
                              : syncSummary.totalUpdated + syncSummary.totalUnchanged}
                          </span>
                        </div>

                        <div
                          className="p-2 rounded-xl border text-[10px]"
                          style={
                            syncSummary.totalFailed > 0
                              ? {
                                  backgroundColor: 'var(--color-warning-soft)',
                                  borderColor: 'var(--color-warning-border)',
                                  color: 'var(--color-warning)',
                                }
                              : {
                                  backgroundColor: 'var(--color-bg-subtle)',
                                  borderColor: 'var(--color-border-subtle)',
                                  color: 'var(--color-text-muted)',
                                }
                          }
                        >
                          <span className="block">Retained</span>
                          <span className="font-bold font-mono text-xs tabular-nums">
                            {syncSummary.totalFailed}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] gap-2">
                        <span
                          className="flex items-center gap-1 min-w-0"
                          style={{ color: 'var(--color-text-secondary)' }}
                        >
                          {syncSummary.isCompleteSuccess ? (
                            <CheckCircle2
                              className="w-3.5 h-3.5 shrink-0"
                              style={{ color: 'var(--color-positive)' }}
                            />
                          ) : syncSummary.totalFailed > 0 ? (
                            <AlertTriangle
                              className="w-3.5 h-3.5 shrink-0"
                              style={{ color: 'var(--color-warning)' }}
                            />
                          ) : (
                            <ShieldCheck
                              className="w-3.5 h-3.5 shrink-0"
                              style={{ color: 'var(--color-info)' }}
                            />
                          )}
                          <span className="truncate">
                            {syncSummary.statusHeadline || 'Sync completed'}
                          </span>
                        </span>

                        <button
                          type="button"
                          onClick={() => setIsFullReportModalOpen(true)}
                          className="font-bold text-[10px] hover:underline cursor-pointer flex items-center gap-0.5 shrink-0"
                          style={{ color: 'var(--color-accent-primary)' }}
                        >
                          <span>Full Report</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </button>
                      </div>

                      {syncSummary.failedHoldings && syncSummary.failedHoldings.length > 0 && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => setIsInspectFailedOpen(!isInspectFailedOpen)}
                            className="w-full py-2 px-2.5 rounded-xl border text-[10px] font-bold flex items-center justify-between cursor-pointer transition-colors"
                            style={{
                              backgroundColor: 'var(--color-warning-soft)',
                              borderColor: 'var(--color-warning-border)',
                              color: 'var(--color-warning)',
                            }}
                          >
                            <span className="flex items-center gap-1.5">
                              <AlertCircle className="w-3 h-3 shrink-0" />
                              <span>
                                Inspect {syncSummary.failedHoldings.length} Failed / Retained Assets
                              </span>
                            </span>
                            <ChevronDown
                              className={cn(
                                'w-3 h-3 transition-transform',
                                isInspectFailedOpen && 'rotate-180'
                              )}
                            />
                          </button>

                          {isInspectFailedOpen && (
                            <div className="mt-1.5 space-y-1.5 max-h-36 overflow-y-auto pr-1">
                              {syncSummary.failedHoldings.map(
                                (fh: PriceRefreshFailureItem, idx: number) => (
                                  <div
                                    key={fh.id || idx}
                                    className="p-2.5 rounded-xl border text-[11px] space-y-0.5"
                                    style={{
                                      backgroundColor: 'var(--color-bg-card)',
                                      borderColor: 'var(--color-warning-border)',
                                    }}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span
                                        className="font-bold truncate"
                                        style={{ color: 'var(--color-text-primary)' }}
                                      >
                                        {fh.name}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (fh.id && fh.id !== 'system' && fh.id !== 'network') {
                                            setSelectedEntityId(fh.id);
                                            const h = activeInvs.find((i) => i.id === fh.id);
                                            if (h) setUpdatedAmount(String(h.currentValue));
                                          }
                                        }}
                                        className="text-[10px] font-bold hover:underline cursor-pointer shrink-0"
                                        style={{ color: 'var(--color-accent-primary)' }}
                                      >
                                        Select
                                      </button>
                                    </div>
                                    <span
                                      className="text-[10px] block leading-tight"
                                      style={{ color: 'var(--color-warning)' }}
                                    >
                                      {fh.reason}
                                    </span>
                                  </div>
                                )
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Holding Selection */}
                {activeInvs.length === 0 ? (
                  <div
                    className="p-3.5 rounded-2xl border text-xs flex items-center gap-2"
                    style={{
                      backgroundColor: 'var(--color-bg-subtle)',
                      borderColor: 'var(--color-border-subtle)',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>No active investment holdings found.</span>
                  </div>
                ) : (
                  <SelectField
                    label="Select Holding / Fund to Update"
                    value={selectedEntityId}
                    onChange={(id) => {
                      setSelectedEntityId(id);
                      setSingleLiveResult(null);
                      const sel = activeInvs.find((i) => i.id === id);
                      if (sel) setUpdatedAmount(String(sel.currentValue));
                    }}
                    options={activeInvs.map((i) => ({
                      value: i.id,
                      label: i.displayName || i.name,
                      sublabel: `${i.platform || 'Portfolio'} • ${i.type || i.assetType || 'Asset'}`,
                      badge: formatRupee(i.currentValue, { maskIfPrivate: privacyMode }),
                      badgeColor: 'emerald' as const,
                    }))}
                    showSearch={activeInvs.length > 5}
                  />
                )}

                {/* Selected Holding Diagnostics & Single Live Query */}
                {selectedHolding && (
                  <div
                    className="p-3 rounded-2xl border space-y-2"
                    style={{
                      backgroundColor: 'var(--color-bg-subtle)',
                      borderColor: 'var(--color-border-subtle)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <span
                          className="text-[10px] block"
                          style={{ color: 'var(--color-text-muted)' }}
                        >
                          Current Recorded Price
                        </span>
                        <span
                          className="font-mono font-bold text-sm tabular-nums"
                          style={{ color: 'var(--color-text-primary)' }}
                        >
                          {Number(selectedHolding.currentPrice || 0) > 0
                            ? formatRupee(Number(selectedHolding.currentPrice), {
                                decimals: 2,
                                maskIfPrivate: privacyMode,
                              })
                            : 'Price unavailable'}
                        </span>
                        <span
                          className="text-[10px] block"
                          style={{ color: 'var(--color-text-dim)' }}
                        >
                          Source: {selectedHolding.priceSource || 'MANUAL'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={handleFetchSingleHoldingLivePrice}
                        disabled={isFetchingSingleLive}
                        className="af-btn-secondary px-3 min-h-[38px] text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                        style={{
                          borderColor: 'var(--color-info-border)',
                          color: 'var(--color-info)',
                        }}
                      >
                        <Zap
                          className={cn(
                            'w-3.5 h-3.5',
                            isFetchingSingleLive && 'animate-spin'
                          )}
                        />
                        <span>{isFetchingSingleLive ? 'Querying...' : 'Fetch NAV'}</span>
                      </button>
                    </div>

                    {singleLiveResult && singleLiveResult.isSuccess && (
                      <div
                        className="p-2.5 rounded-xl border text-xs flex items-center justify-between"
                        style={{
                          backgroundColor: 'var(--color-positive-soft)',
                          borderColor: 'var(--color-positive-border)',
                          color: 'var(--color-positive)',
                        }}
                      >
                        <span className="flex items-center gap-1.5 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Live NAV ({singleLiveResult.providerName})</span>
                        </span>
                        <span className="font-mono font-bold tabular-nums">
                          {formatRupee(singleLiveResult.price, {
                            decimals: 2,
                            maskIfPrivate: privacyMode,
                          })}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="input-quick-update-invest"
                    className="text-xs font-semibold block mb-1.5"
                    style={{ color: 'var(--color-text-secondary)' }}
                  >
                    Portfolio Valuation (₹) *
                  </label>
                  <FinancialAmountInput
                    id="input-quick-update-invest"
                    disabled={activeInvs.length === 0}
                    placeholder="e.g. 115000"
                    value={updatedAmount}
                    onChange={setUpdatedAmount}
                    allowNegative={false}
                    currencySymbol="₹"
                    min={0}
                    inputClassName="p-3.5 rounded-xl text-base disabled:opacity-50"
                  />
                </div>
              </div>
            )}

            {/* Tab 5: Dues & Receivables Ledger Update */}
            {activeTab === 'khatabook' && (
              <div className="space-y-3">
                {activeKb.length === 0 ? (
                  <div
                    className="p-3.5 rounded-2xl border text-xs flex flex-col gap-1"
                    style={{
                      backgroundColor: 'var(--color-accent-primary-soft)',
                      borderColor: 'var(--color-border-highlight)',
                      color: 'var(--color-text-primary)',
                    }}
                  >
                    <div
                      className="flex items-center gap-1.5 font-semibold"
                      style={{ color: 'var(--color-accent-primary)' }}
                    >
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>No pending dues or receivables</span>
                    </div>
                    <p
                      className="text-[11px] leading-relaxed"
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      All ledger entries are settled or none exist yet. Add a new entry from
                      Accounts &rarr; Dues &amp; Receivables.
                    </p>
                  </div>
                ) : (
                  <>
                    <SelectField
                      label="Select Person / Record"
                      value={selectedEntityId}
                      onChange={(id) => {
                        setSelectedEntityId(id);
                        const sel = activeKb.find((k) => k.id === id);
                        if (sel) setUpdatedAmount(String(sel.amount));
                      }}
                      options={activeKb.map((k) => ({
                        value: k.id,
                        label: k.personName,
                        sublabel: k.type === 'receivable' ? 'You get' : 'You owe',
                        badge: formatRupee(k.amount, { maskIfPrivate: privacyMode }),
                        badgeColor:
                          k.type === 'receivable' ? ('emerald' as const) : ('rose' as const),
                      }))}
                      showSearch={activeKb.length > 5}
                    />

                    <div>
                      <label
                        htmlFor="input-quick-update-khatabook"
                        className="text-xs font-semibold block mb-1.5"
                        style={{ color: 'var(--color-text-secondary)' }}
                      >
                        New Pending Balance (₹)
                      </label>
                      <FinancialAmountInput
                        id="input-quick-update-khatabook"
                        placeholder="e.g. 20000 or 0 if settled"
                        value={updatedAmount}
                        onChange={setUpdatedAmount}
                        allowNegative={false}
                        currencySymbol="₹"
                        min={0}
                        inputClassName="p-3.5 rounded-xl text-base"
                      />
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting || isSubmitted || isCurrentTabEmpty}
              className={cn(
                'w-full min-h-[48px] py-3 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer font-heading mt-2 disabled:opacity-50 disabled:cursor-not-allowed',
                !isSubmitted && 'af-btn-primary'
              )}
              style={
                isSubmitted
                  ? {
                      backgroundColor: 'var(--color-positive)',
                      color: '#ffffff',
                    }
                  : undefined
              }
            >
              {isSubmitted ? (
                <>
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Saved to Local Vault!</span>
                </>
              ) : isSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <span>Save &amp; Update Valuation</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </BottomSheet>

      {/* Standalone Full Price Refresh Diagnostic Report Modal */}
      <PriceRefreshSummaryModal
        isOpen={isFullReportModalOpen}
        onClose={() => setIsFullReportModalOpen(false)}
        summary={syncSummary}
        onForceRefresh={handleSyncAllPortfolioLive}
        onInspectHolding={(holdingId) => {
          setSelectedEntityId(holdingId);
          const h = activeInvs.find((i) => i.id === holdingId);
          if (h) setUpdatedAmount(String(h.currentValue));
        }}
      />
    </>
  );
};
