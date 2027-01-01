/**
 * Lazy-Loaded Searchable Credit Card Design Gallery Modal (CC 01)
 * Purely manages appearance selection — NEVER touches balances, limits, or accounting records.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Heart,
  ImagePlus,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { CreditCard } from '../../types';
import type {
  CardArtworkOverlayMode,
  CardArtworkTier,
  CardDesignDefinition,
} from '../../features/credit-card-artwork/types';
import {
  CARD_DESIGN_MAP,
  getCardDesignStats,
  getCatalogIssuers,
  getDesignsForProduct,
} from '../../features/credit-card-artwork/cardDesignCatalog';
import {
  resolveCardArtworkMatch,
  searchCardDesigns,
} from '../../features/credit-card-artwork/artworkMatcher';
import {
  getFavoriteCardSkinIds,
  getRecentCardSkinIds,
  recordRecentCardSkinId,
  toggleFavoriteCardSkinId,
} from '../../features/credit-card-artwork/cardDesignPrefs';
import {
  CUSTOM_ARTWORK_SECURITY_WARNING,
  isSafeCustomArtworkDataUrl,
  processLocalCustomArtwork,
} from '../../features/credit-card-artwork/customArtworkUtils';
import { CardArtworkRenderer } from './CardArtworkRenderer';

export interface CardAppearancePatch {
  cardSkinId?: string;
  cardSkinAutoMatch: boolean;
  cardArtworkMode: CardArtworkOverlayMode;
  customArtworkDataUrl?: string;
  customArtworkFit?: 'cover' | 'contain';
  customArtworkBg?: string;
}

interface CardDesignGalleryModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Optional card context for auto-match recommendations & live preview */
  card?: Partial<CreditCard> | null;
  /** Called only when user clicks Apply — strictly appearance-only fields */
  onApply?: (patch: CardAppearancePatch) => void;
  /** Optional standalone browse mode title */
  browseOnly?: boolean;
  privacyMode?: boolean;
}

type GalleryTab =
  | 'recommended'
  | 'priority'
  | 'all'
  | 'favorites'
  | 'recent'
  | 'non_credit'
  | 'generic'
  | 'custom';

function tierLabel(tier: CardArtworkTier): string {
  switch (tier) {
    case 'official_asset':
      return 'Level A · Official Asset';
    case 'high_fidelity':
      return 'Level B · High-Fidelity';
    case 'product_inspired':
      return 'Level C · Product-Inspired';
    default:
      return 'Level D · Generic Fallback';
  }
}

export const CardDesignGalleryModal: React.FC<CardDesignGalleryModalProps> = ({
  isOpen,
  onClose,
  card,
  onApply,
  browseOnly = false,
  privacyMode = false,
}) => {
  const autoMatch = useMemo(
    () =>
      card
        ? resolveCardArtworkMatch({ ...card, cardSkinAutoMatch: true, cardSkinId: undefined })
        : null,
    [card]
  );

  const initialMatch = useMemo(
    () => (card ? resolveCardArtworkMatch(card) : null),
    [card]
  );

  const [tab, setTab] = useState<GalleryTab>(card ? 'recommended' : 'priority');
  const [query, setQuery] = useState('');
  const [issuerId, setIssuerId] = useState('ALL');
  const [network, setNetwork] = useState('ALL');
  const [tier, setTier] = useState('ALL');
  const [orientation, setOrientation] = useState('ALL');
  const [colorFamily, setColorFamily] = useState('ALL');
  const [showFilters, setShowFilters] = useState(false);

  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [recentIds, setRecentIds] = useState<string[]>([]);

  const [selectedSkinId, setSelectedSkinId] = useState<string>(
    initialMatch?.design.id || 'icici_amazon_pay_current'
  );
  const [autoMatchMode, setAutoMatchMode] = useState<boolean>(card?.cardSkinAutoMatch !== false);
  const [overlayMode, setOverlayMode] = useState<CardArtworkOverlayMode>(
    card?.cardArtworkMode || 'original_front'
  );
  const [customDataUrl, setCustomDataUrl] = useState<string | undefined>(
    isSafeCustomArtworkDataUrl(card?.customArtworkDataUrl) ? card?.customArtworkDataUrl : undefined
  );
  const [customFit, setCustomFit] = useState<'cover' | 'contain'>(card?.customArtworkFit || 'cover');
  const [customBg, setCustomBg] = useState<string>(card?.customArtworkBg || '#14171c');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const issuers = useMemo(() => getCatalogIssuers(), []);
  const stats = useMemo(() => getCardDesignStats(), []);

  useEffect(() => {
    if (!isOpen) return;
    setFavoriteIds(getFavoriteCardSkinIds());
    setRecentIds(getRecentCardSkinIds());
    const resolved = card ? resolveCardArtworkMatch(card) : null;
    setSelectedSkinId(resolved?.design.id || 'icici_amazon_pay_current');
    setAutoMatchMode(card?.cardSkinAutoMatch !== false);
    setOverlayMode(card?.cardArtworkMode || 'original_front');
    setCustomDataUrl(
      isSafeCustomArtworkDataUrl(card?.customArtworkDataUrl) ? card?.customArtworkDataUrl : undefined
    );
    setCustomFit(card?.customArtworkFit || 'cover');
    setCustomBg(card?.customArtworkBg || '#14171c');
    setUploadError(null);
    setTab(card ? 'recommended' : 'priority');
  }, [isOpen, card]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const selectedDesign: CardDesignDefinition =
    CARD_DESIGN_MAP[selectedSkinId] ||
    initialMatch?.design ||
    CARD_DESIGN_MAP.generic_obsidian;

  const productSiblings = useMemo(
    () => getDesignsForProduct(selectedDesign.productId),
    [selectedDesign.productId]
  );

  const recommendedList = useMemo(() => {
    const base: CardDesignDefinition[] = [];
    const seen = new Set<string>();
    const add = (d?: CardDesignDefinition) => {
      if (d && !seen.has(d.id)) {
        seen.add(d.id);
        base.push(d);
      }
    };
    if (autoMatch) {
      add(autoMatch.design);
      getDesignsForProduct(autoMatch.design.productId).forEach(add);
      autoMatch.ambiguousCandidates.forEach(add);
    }
    if (initialMatch) add(initialMatch.design);
    if (card?.issuer || card?.bankName) {
      searchCardDesigns(card.issuer || card.bankName || '', { collection: 'all' }).forEach(add);
    }
    if (base.length < 6) {
      searchCardDesigns('', { collection: 'priority' }).slice(0, 12).forEach(add);
    }
    return base;
  }, [autoMatch, initialMatch, card]);

  const filteredDesigns = useMemo(() => {
    if (tab === 'custom') return [];
    if (tab === 'recommended' && !query.trim() && issuerId === 'ALL' && network === 'ALL' && tier === 'ALL' && orientation === 'ALL' && colorFamily === 'ALL') {
      return recommendedList;
    }
    const collection =
      tab === 'recommended'
        ? 'all'
        : tab;
    return searchCardDesigns(query, {
      issuerId,
      network,
      tier,
      orientation,
      colorFamily,
      collection,
      favoriteIds,
      recentIds,
    });
  }, [tab, query, issuerId, network, tier, orientation, colorFamily, favoriteIds, recentIds, recommendedList]);

  if (!isOpen) return null;

  const handleToggleFavorite = (skinId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setFavoriteIds(toggleFavoriteCardSkinId(skinId));
  };

  const handleSelectSkin = (design: CardDesignDefinition) => {
    setSelectedSkinId(design.id);
    setAutoMatchMode(false);
    setCustomDataUrl(undefined);
    setUploadError(null);
  };

  const handleRestoreAutoMatch = () => {
    if (!autoMatch) return;
    setSelectedSkinId(autoMatch.design.id);
    setAutoMatchMode(true);
    setCustomDataUrl(undefined);
    setUploadError(null);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const cleanDataUrl = await processLocalCustomArtwork(file);
      setCustomDataUrl(cleanDataUrl);
      setAutoMatchMode(false);
      setTab('custom');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleApply = () => {
    if (onApply) {
      recordRecentCardSkinId(selectedDesign.id);
      onApply({
        cardSkinId: customDataUrl ? selectedDesign.id : autoMatchMode ? undefined : selectedDesign.id,
        cardSkinAutoMatch: customDataUrl ? false : autoMatchMode,
        cardArtworkMode: overlayMode,
        customArtworkDataUrl: customDataUrl,
        customArtworkFit: customFit,
        customArtworkBg: customBg,
      });
    }
    onClose();
  };

  const last4 = card?.lastFourDigits ? String(card.lastFourDigits).slice(-4) : '';
  const cardholder = card?.cardholderName || '';

  const tabs: Array<{ id: GalleryTab; label: string }> = [
    ...(card ? [{ id: 'recommended' as GalleryTab, label: 'Recommended' }] : []),
    { id: 'priority', label: 'Priority' },
    { id: 'all', label: `All (${stats.totalCreditVariants})` },
    { id: 'favorites', label: `Favorites${favoriteIds.length ? ` (${favoriteIds.length})` : ''}` },
    { id: 'recent', label: 'Recent' },
    { id: 'non_credit', label: 'Non-Credit Refs' },
    { id: 'generic', label: 'Generic' },
    { id: 'custom', label: 'Custom Upload' },
  ];

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Credit Card Design Gallery"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-5xl max-h-[94dvh] sm:max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-2xl overflow-hidden border shadow-2xl"
        style={{
          backgroundColor: 'var(--color-bg-surface)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-primary)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b shrink-0"
          style={{ borderColor: 'var(--color-border-subtle)' }}
        >
          <div className="min-w-0">
            <h2 className="font-serif text-lg sm:text-xl font-semibold tracking-tight truncate">
              {browseOnly ? 'Physical Card Design Library' : 'Choose Card Design'}
            </h2>
            <p className="text-xs truncate" style={{ color: 'var(--color-text-secondary)' }}>
              {stats.byTier.high_fidelity} high-fidelity & {stats.byTier.product_inspired} product-inspired skins · Appearance only, never alters balances or limits
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border transition-colors hover:opacity-80 shrink-0"
            style={{ borderColor: 'var(--color-border-subtle)', color: 'var(--color-text-secondary)' }}
            aria-label="Close gallery"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden flex flex-col lg:flex-row">
          {/* Live Preview Stage */}
          <div
            className="lg:w-[340px] shrink-0 lg:overflow-y-auto p-4 sm:p-5 border-b lg:border-b-0 lg:border-r flex flex-col gap-4"
            style={{
              borderColor: 'var(--color-border-subtle)',
              backgroundColor: 'var(--color-bg-base)',
            }}
          >
            <div className="w-full max-w-[320px] mx-auto">
              <CardArtworkRenderer
                design={selectedDesign}
                last4={last4}
                cardholderName={cardholder}
                overlayMode={overlayMode}
                customArtworkDataUrl={customDataUrl}
                customArtworkFit={customFit}
                customArtworkBg={customBg}
                privacyMode={privacyMode}
                size="md"
                fitInHorizontalFrame
                fallbackLabel={card?.cardName || card?.displayName}
                fallbackIssuer={card?.issuer || card?.bankName}
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{selectedDesign.displayLabel}</div>
                  <div className="text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
                    {selectedDesign.issuerName} · {selectedDesign.generationLabel} ·{' '}
                    {selectedDesign.orientation === 'vertical' ? 'Vertical' : 'Horizontal'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => handleToggleFavorite(selectedDesign.id, e)}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border shrink-0"
                  style={{ borderColor: 'var(--color-border-subtle)' }}
                  aria-label={favoriteIds.includes(selectedDesign.id) ? 'Remove from favorites' : 'Add to favorites'}
                >
                  <Heart
                    className="w-4 h-4"
                    fill={favoriteIds.includes(selectedDesign.id) ? '#ef4444' : 'none'}
                    stroke={favoriteIds.includes(selectedDesign.id) ? '#ef4444' : 'currentColor'}
                  />
                </button>
              </div>
              <div className="text-[11px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                {tierLabel(selectedDesign.artworkTier)}
                {autoMatchMode && !customDataUrl ? ' · Auto-matched' : ''}
              </div>
            </div>

            {/* Network / Generation Variant Switcher */}
            {productSiblings.length > 1 && !customDataUrl && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-secondary)' }}>
                  Variant / Network
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {productSiblings.map((sib) => {
                    const active = sib.id === selectedDesign.id;
                    return (
                      <button
                        key={sib.id}
                        type="button"
                        onClick={() => handleSelectSkin(sib)}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors min-h-[34px]"
                        style={{
                          borderColor: active ? 'var(--color-accent-primary)' : 'var(--color-border-subtle)',
                          backgroundColor: active ? 'var(--color-accent-primary)' : 'var(--color-bg-surface)',
                          color: active ? 'var(--color-accent-contrast)' : 'var(--color-text-primary)',
                        }}
                      >
                        {sib.network.toUpperCase()} · {sib.generationLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Overlay Mode Selector */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-secondary)' }}>
                Card Face Display
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'original_front', label: 'Original' },
                    { id: 'front_masked_last4', label: 'Last 4' },
                    { id: 'informational', label: 'Labeled' },
                  ] as Array<{ id: CardArtworkOverlayMode; label: string }>
                ).map((opt) => {
                  const active = overlayMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setOverlayMode(opt.id)}
                      className="px-2 py-2 rounded-lg text-[11px] font-medium border min-h-[38px] transition-colors"
                      style={{
                        borderColor: active ? 'var(--color-accent-primary)' : 'var(--color-border-subtle)',
                        backgroundColor: active ? 'var(--color-accent-primary)' : 'var(--color-bg-surface)',
                        color: active ? 'var(--color-accent-contrast)' : 'var(--color-text-primary)',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {card && autoMatch && (
              <button
                type="button"
                onClick={handleRestoreAutoMatch}
                className="w-full min-h-[40px] flex items-center justify-center gap-2 rounded-lg border text-xs font-medium transition-colors"
                style={{
                  borderColor: 'var(--color-border-subtle)',
                  color: 'var(--color-text-primary)',
                  backgroundColor: 'var(--color-bg-surface)',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restore Auto-Match
              </button>
            )}
          </div>

          {/* Search, Tabs & Catalog Grid */}
          <div className="flex-1 min-w-0 min-h-0 p-4 sm:p-5 flex flex-col gap-3 lg:overflow-hidden">
            {/* Search & Filter Toggle */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--color-text-secondary)' }}
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search bank, card, network (e.g. Swiggy, Sapphiro RuPay, PhonePe)..."
                  className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border text-sm bg-transparent focus:outline-none"
                  style={{ borderColor: 'var(--color-border-subtle)', color: 'var(--color-text-primary)' }}
                />
              </div>
              <button
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                className="min-h-[44px] px-3 rounded-xl border text-xs font-medium shrink-0"
                style={{
                  borderColor: showFilters ? 'var(--color-accent-primary)' : 'var(--color-border-subtle)',
                  color: 'var(--color-text-primary)',
                }}
              >
                Filters
              </button>
            </div>

            {/* Optional Filter Controls */}
            {showFilters && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 shrink-0">
                <select
                  aria-label="Filter by issuer"
                  value={issuerId}
                  onChange={(e) => setIssuerId(e.target.value)}
                  className="min-h-[40px] rounded-lg border px-2 text-xs"
                  style={{ backgroundColor: 'var(--color-bg-surface)', borderColor: 'var(--color-border-subtle)', color: 'var(--color-text-primary)' }}
                >
                  <option value="ALL">All Issuers</option>
                  {issuers.map((iss) => (
                    <option key={iss.id} value={iss.id}>
                      {iss.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter by network"
                  value={network}
                  onChange={(e) => setNetwork(e.target.value)}
                  className="min-h-[40px] rounded-lg border px-2 text-xs"
                  style={{ backgroundColor: 'var(--color-bg-surface)', borderColor: 'var(--color-border-subtle)', color: 'var(--color-text-primary)' }}
                >
                  <option value="ALL">All Networks</option>
                  <option value="visa">Visa</option>
                  <option value="mastercard">Mastercard</option>
                  <option value="rupay">RuPay</option>
                  <option value="amex">Amex</option>
                  <option value="diners">Diners Club</option>
                </select>
                <select
                  aria-label="Filter by artwork fidelity"
                  value={tier}
                  onChange={(e) => setTier(e.target.value)}
                  className="min-h-[40px] rounded-lg border px-2 text-xs"
                  style={{ backgroundColor: 'var(--color-bg-surface)', borderColor: 'var(--color-border-subtle)', color: 'var(--color-text-primary)' }}
                >
                  <option value="ALL">All Tiers</option>
                  <option value="high_fidelity">Level B · High-Fidelity</option>
                  <option value="product_inspired">Level C · Product-Inspired</option>
                  <option value="generic_fallback">Level D · Generic</option>
                </select>
                <select
                  aria-label="Filter by orientation"
                  value={orientation}
                  onChange={(e) => setOrientation(e.target.value)}
                  className="min-h-[40px] rounded-lg border px-2 text-xs"
                  style={{ backgroundColor: 'var(--color-bg-surface)', borderColor: 'var(--color-border-subtle)', color: 'var(--color-text-primary)' }}
                >
                  <option value="ALL">All Orientations</option>
                  <option value="horizontal">Horizontal</option>
                  <option value="vertical">Vertical</option>
                </select>
                <select
                  aria-label="Filter by color family"
                  value={colorFamily}
                  onChange={(e) => setColorFamily(e.target.value)}
                  className="min-h-[40px] rounded-lg border px-2 text-xs"
                  style={{ backgroundColor: 'var(--color-bg-surface)', borderColor: 'var(--color-border-subtle)', color: 'var(--color-text-primary)' }}
                >
                  <option value="ALL">All Colors</option>
                  <option value="black">Black</option>
                  <option value="blue">Blue</option>
                  <option value="orange">Orange</option>
                  <option value="red">Red</option>
                  <option value="purple">Purple</option>
                  <option value="green">Green</option>
                  <option value="silver">Silver</option>
                  <option value="gold">Gold</option>
                </select>
              </div>
            )}

            {/* Collection Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar shrink-0">
              {tabs.map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className="px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap border shrink-0 min-h-[38px] transition-colors"
                    style={{
                      borderColor: active ? 'var(--color-accent-primary)' : 'var(--color-border-subtle)',
                      backgroundColor: active ? 'var(--color-accent-primary)' : 'transparent',
                      color: active ? 'var(--color-accent-contrast)' : 'var(--color-text-secondary)',
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* Scrollable Tab Body */}
            <div className="flex-1 min-h-0 lg:overflow-y-auto lg:pr-1">
              {/* Custom Artwork Upload View */}
              {tab === 'custom' ? (
                <div className="space-y-4 py-2">
                  <div
                    className="rounded-xl border p-3.5 flex items-start gap-2.5 text-xs leading-relaxed"
                    style={{
                      borderColor: 'rgba(245, 158, 11, 0.35)',
                      backgroundColor: 'rgba(245, 158, 11, 0.08)',
                      color: 'var(--color-text-primary)',
                    }}
                  >
                    <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    <span>{CUSTOM_ARTWORK_SECURITY_WARNING}</span>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleFileChange}
                    className="hidden"
                  />

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading}
                      className="min-h-[44px] px-4 rounded-xl text-xs font-semibold flex items-center gap-2 border transition-opacity"
                      style={{
                        backgroundColor: 'var(--color-accent-primary)',
                        borderColor: 'var(--color-accent-primary)',
                        color: 'var(--color-accent-contrast)',
                      }}
                    >
                      <ImagePlus className="w-4 h-4" />
                      {uploading ? 'Processing locally...' : customDataUrl ? 'Replace Artwork Image' : 'Upload Local Artwork (PNG / JPEG / WebP)'}
                    </button>

                    {customDataUrl && (
                      <button
                        type="button"
                        onClick={() => setCustomDataUrl(undefined)}
                        className="min-h-[44px] px-4 rounded-xl text-xs font-medium flex items-center gap-2 border"
                        style={{ borderColor: 'var(--color-border-subtle)', color: 'var(--color-text-primary)' }}
                      >
                        <Trash2 className="w-4 h-4" />
                        Remove Custom Image
                      </button>
                    )}
                  </div>

                  {uploadError && (
                    <p className="text-xs text-red-500 font-medium">{uploadError}</p>
                  )}

                  {customDataUrl && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-secondary)' }}>
                          Image Fit
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {(['cover', 'contain'] as const).map((fit) => (
                            <button
                              key={fit}
                              type="button"
                              onClick={() => setCustomFit(fit)}
                              className="min-h-[40px] rounded-lg border text-xs font-medium capitalize"
                              style={{
                                borderColor: customFit === fit ? 'var(--color-accent-primary)' : 'var(--color-border-subtle)',
                                backgroundColor: customFit === fit ? 'var(--color-accent-primary)' : 'var(--color-bg-base)',
                                color: customFit === fit ? 'var(--color-accent-contrast)' : 'var(--color-text-primary)',
                              }}
                            >
                              {fit}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-secondary)' }}>
                          Backdrop Tone
                        </div>
                        <div className="flex items-center gap-2">
                          {['#14171c', '#0b2545', '#3b0a18', '#f5f2eb'].map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => setCustomBg(hex)}
                              className="w-9 h-9 rounded-lg border-2"
                              style={{
                                backgroundColor: hex,
                                borderColor: customBg === hex ? 'var(--color-accent-primary)' : 'rgba(255,255,255,0.2)',
                              }}
                              aria-label={`Set backdrop ${hex}`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : filteredDesigns.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <Sparkles className="w-6 h-6 mx-auto opacity-50" />
                  <div className="text-sm font-medium">No matching card designs</div>
                  <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                    Try clearing filters or search another issuer or card name.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 pb-2">
                  {filteredDesigns.map((design) => {
                    const isSelected = !customDataUrl && design.id === selectedDesign.id;
                    const isFav = favoriteIds.includes(design.id);
                    return (
                      <button
                        key={design.id}
                        type="button"
                        onClick={() => handleSelectSkin(design)}
                        className="group text-left rounded-xl p-2 border transition-all flex flex-col gap-2"
                        style={{
                          borderColor: isSelected ? 'var(--color-accent-primary)' : 'var(--color-border-subtle)',
                          backgroundColor: 'var(--color-bg-base)',
                          boxShadow: isSelected ? '0 0 0 1px var(--color-accent-primary)' : undefined,
                        }}
                      >
                        <div className="relative w-full">
                          <CardArtworkRenderer
                            design={design}
                            size="sm"
                            fitInHorizontalFrame
                            privacyMode={privacyMode}
                          />
                        </div>

                        <div className="flex items-start justify-between gap-2 px-0.5">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-xs font-semibold truncate">{design.displayLabel}</span>
                              {isSelected && (
                                <span
                                  className="w-4 h-4 rounded-full inline-flex items-center justify-center shrink-0"
                                  style={{ backgroundColor: 'var(--color-accent-primary)', color: 'var(--color-accent-contrast)' }}
                                  aria-label="Selected design"
                                >
                                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                                </span>
                              )}
                            </div>
                            <div className="text-[10.5px] truncate" style={{ color: 'var(--color-text-secondary)' }}>
                              {design.issuerName} · {design.network.toUpperCase()}
                              {design.orientation === 'vertical' ? ' · Vertical' : ''}
                            </div>
                          </div>
                          <span
                            role="button"
                            tabIndex={0}
                            onClick={(e) => handleToggleFavorite(design.id, e)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleToggleFavorite(design.id);
                              }
                            }}
                            className="p-1 rounded hover:opacity-80 shrink-0"
                            aria-label={isFav ? 'Unfavorite skin' : 'Favorite skin'}
                          >
                            <Heart
                              className="w-3.5 h-3.5"
                              fill={isFav ? '#ef4444' : 'none'}
                              stroke={isFav ? '#ef4444' : 'currentColor'}
                            />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-t shrink-0"
          style={{ borderColor: 'var(--color-border-subtle)', backgroundColor: 'var(--color-bg-surface)' }}
        >
          <span className="text-[11px] hidden sm:inline" style={{ color: 'var(--color-text-secondary)' }}>
            Official assets: {stats.byTier.official_asset} · High-fidelity vector: {stats.byTier.high_fidelity} · Product-inspired: {stats.byTier.product_inspired}
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl border text-xs font-medium"
              style={{ borderColor: 'var(--color-border-subtle)', color: 'var(--color-text-primary)' }}
            >
              {browseOnly ? 'Close' : 'Cancel'}
            </button>
            {!browseOnly && onApply && (
              <button
                type="button"
                onClick={handleApply}
                className="min-h-[44px] px-5 rounded-xl text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--color-accent-primary)',
                  color: 'var(--color-accent-contrast)',
                }}
              >
                Apply Card Design
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CardDesignGalleryModal;
