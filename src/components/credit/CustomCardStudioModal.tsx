import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Palette,
  Sparkles,
  Image as ImageIcon,
  Save,
  RotateCcw,
  Copy,
  Trash2,
  ShieldCheck,
  Search,
  AlertTriangle,
  Layers,
} from 'lucide-react';
import type { CreditCard, SavedCustomCardDesign } from '../../types';
import {
  BRAND_FREE_BACKGROUNDS,
  STUDIO_GRADIENTS,
  STUDIO_PATTERNS,
  applyCardStudioConfigOnly,
  buildCardBackgroundStyle,
  buildPatternOverlayCss,
  deleteCustomCardDesignSafely,
  duplicateCustomCardDesign,
  getContrastRatio,
  getSavedCustomCardDesigns,
  pickReadableCardTextColor,
  saveCustomCardDesign,
  type CardStudioConfig,
  type CardStudioMode,
} from '../../features/credit-card-artwork/customCardStudioService';
import { CARD_DESIGN_CATALOG } from '../../features/credit-card-artwork/cardDesignCatalog';
import {
  CUSTOM_ARTWORK_SECURITY_WARNING,
  processLocalCustomArtwork,
} from '../../features/credit-card-artwork/customArtworkUtils';

interface CustomCardStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  card: CreditCard;
  onApply: (updatedCard: CreditCard) => Promise<void> | void;
}

const MODES: Array<{ id: CardStudioMode; label: string; desc: string }> = [
  { id: 'original_product', label: 'Original Artwork', desc: 'CC 01 physical card skin' },
  { id: 'background_only', label: 'Background Only', desc: 'Borrow style, keep real bank' },
  { id: 'custom_design', label: 'Custom Design', desc: 'Colors, pattern & toggles' },
  { id: 'minimal_card', label: 'Minimal Card', desc: 'Clean matte editorial face' },
];

export const CustomCardStudioModal: React.FC<CustomCardStudioModalProps> = ({
  isOpen,
  onClose,
  card,
  onApply,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<CardStudioMode>('background_only');
  const [backgroundPresetId, setBackgroundPresetId] = useState<string>('bf_royal_electric_blue');
  const [primaryColor, setPrimaryColor] = useState('#0f2b6d');
  const [secondaryColor, setSecondaryColor] = useState('#2563eb');
  const [gradientDirection, setGradientDirection] = useState<NonNullable<CardStudioConfig['gradientDirection']>>('to-br');
  const [patternId, setPatternId] = useState<NonNullable<CardStudioConfig['patternId']>>('facets');
  const [textureIntensity, setTextureIntensity] = useState(40);
  const [textColor, setTextColor] = useState('#ffffff');
  const [showIssuerBranding, setShowIssuerBranding] = useState(true);
  const [showProductName, setShowProductName] = useState(true);
  const [showNetworkLogo, setShowNetworkLogo] = useState(true);
  const [showChip, setShowChip] = useState(true);
  const [showContactless, setShowContactless] = useState(true);
  const [showMaskedNumber, setShowMaskedNumber] = useState(true);
  const [orientation, setOrientation] = useState<'horizontal' | 'vertical'>('horizontal');
  const [cornerRadius, setCornerRadius] = useState<'sharp' | 'rounded' | 'soft'>('rounded');
  const [customArtworkDataUrl, setCustomArtworkDataUrl] = useState<string | undefined>(undefined);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'brand_free' | 'issuer_palettes' | 'saved'>('all');
  const [savedDesigns, setSavedDesigns] = useState<SavedCustomCardDesign[]>([]);
  const [presetName, setPresetName] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState<string | undefined>(undefined);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const c = card.cardStudioConfig;
    setMode(c?.mode || 'background_only');
    setBackgroundPresetId(c?.backgroundPresetId || 'bf_royal_electric_blue');
    setPrimaryColor(c?.primaryColor || '#0f2b6d');
    setSecondaryColor(c?.secondaryColor || '#2563eb');
    setGradientDirection(c?.gradientDirection || 'to-br');
    setPatternId(c?.patternId || 'facets');
    setTextureIntensity(c?.textureIntensity ?? 40);
    setTextColor(c?.textColor || '#ffffff');
    setShowIssuerBranding(c?.showIssuerBranding ?? true);
    setShowProductName(c?.showProductName ?? true);
    setShowNetworkLogo(c?.showNetworkLogo ?? true);
    setShowChip(c?.showChip ?? true);
    setShowContactless(c?.showContactless ?? true);
    setShowMaskedNumber(c?.showMaskedNumber ?? true);
    setOrientation(c?.orientation || 'horizontal');
    setCornerRadius(c?.cornerRadius || 'rounded');
    setCustomArtworkDataUrl(card.customArtworkDataUrl);
    setSelectedPresetId(c?.savedDesignId);
    setStatusMsg('');
    setErrorMsg('');
    getSavedCustomCardDesigns().then(setSavedDesigns).catch(() => {});
  }, [isOpen, card]);

  const contrastRatio = useMemo(() => getContrastRatio(primaryColor, textColor), [primaryColor, textColor]);
  const isLightText = useMemo(() => getContrastRatio('#000000', textColor) > getContrastRatio('#ffffff', textColor), [textColor]);

  const filteredBrandFree = useMemo(() => {
    const q = search.trim().toLowerCase();
    return BRAND_FREE_BACKGROUNDS.filter(
      (b) => !q || b.name.toLowerCase().includes(q) || (b.inspiredByIssuer || '').toLowerCase().includes(q) || b.category.includes(q)
    );
  }, [search]);

  const filteredCatalogPalettes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CARD_DESIGN_CATALOG.filter(
      (d) => !q || d.displayLabel.toLowerCase().includes(q) || d.issuerName.toLowerCase().includes(q) || d.colorFamily.includes(q)
    ).slice(0, 24);
  }, [search]);

  if (!isOpen) return null;

  const actualIssuer = card.issuer || card.bankName || 'Bank';
  const actualProduct = card.cardName || 'Credit Card';
  const actualNetwork = (card.cardNetwork || '').toUpperCase() || 'CARD';
  const last4 = (card.lastFourDigits || card.last4 || '').slice(-4);

  const radiusClass = cornerRadius === 'sharp' ? 'rounded-md' : cornerRadius === 'soft' ? 'rounded-[22px]' : 'rounded-2xl';
  const bgStyle =
    mode === 'minimal_card'
      ? `linear-gradient(135deg, ${primaryColor} 0%, ${primaryColor} 100%)`
      : buildCardBackgroundStyle({ mode, primaryColor, secondaryColor, gradientDirection });
  const patternCss = mode === 'minimal_card' ? 'none' : buildPatternOverlayCss(patternId, textureIntensity, isLightText);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    try {
      const processed = await processLocalCustomArtwork(file);
      setCustomArtworkDataUrl(processed);
      setMode('custom_design');
      setStatusMsg('Local artwork validated & EXIF metadata stripped.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSavePreset = async () => {
    setErrorMsg('');
    if (!presetName.trim()) {
      setErrorMsg('Enter a name for your custom preset.');
      return;
    }
    try {
      const saved = await saveCustomCardDesign({
        name: presetName.trim(),
        mode: mode === 'original_product' ? 'custom_design' : mode,
        backgroundPresetId,
        primaryColor,
        secondaryColor,
        gradientDirection,
        patternId,
        textureIntensity,
        textColor,
        showIssuerBranding,
        showProductName,
        showNetworkLogo,
        showChip,
        showContactless,
        showMaskedNumber,
        orientation,
        cornerRadius,
        customArtworkDataUrl,
      });
      setSelectedPresetId(saved.id);
      setPresetName('');
      setSavedDesigns(await getSavedCustomCardDesigns());
      setStatusMsg(`Saved preset "${saved.name}". Reusable on any card without changing card identity.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save preset.');
    }
  };

  const handleApplyPreset = (p: SavedCustomCardDesign) => {
    setMode(p.mode);
    setBackgroundPresetId(p.backgroundPresetId || '');
    if (p.primaryColor) setPrimaryColor(p.primaryColor);
    if (p.secondaryColor) setSecondaryColor(p.secondaryColor);
    if (p.gradientDirection) setGradientDirection(p.gradientDirection);
    if (p.patternId) setPatternId(p.patternId);
    if (p.textureIntensity !== undefined) setTextureIntensity(p.textureIntensity);
    if (p.textColor) setTextColor(p.textColor);
    setShowIssuerBranding(p.showIssuerBranding ?? true);
    setShowProductName(p.showProductName ?? true);
    setShowNetworkLogo(p.showNetworkLogo ?? true);
    setShowChip(p.showChip ?? true);
    setShowContactless(p.showContactless ?? true);
    setShowMaskedNumber(p.showMaskedNumber ?? true);
    setOrientation(p.orientation || 'horizontal');
    setCornerRadius(p.cornerRadius || 'rounded');
    setCustomArtworkDataUrl(p.customArtworkDataUrl);
    setSelectedPresetId(p.id);
    setStatusMsg(`Previewing "${p.name}" on your ${actualIssuer} ${actualProduct}. Financial identity unchanged.`);
  };

  const handleApply = async () => {
    setSaving(true);
    setErrorMsg('');
    try {
      const studioConfig: CardStudioConfig | undefined =
        mode === 'original_product'
          ? undefined
          : {
              mode,
              backgroundPresetId,
              primaryColor,
              secondaryColor,
              gradientDirection,
              patternId,
              textureIntensity,
              textColor,
              showIssuerBranding,
              showProductName,
              showNetworkLogo,
              showChip,
              showContactless,
              showMaskedNumber,
              orientation,
              cornerRadius,
              savedDesignId: selectedPresetId,
            };
      const updated = applyCardStudioConfigOnly(card, studioConfig, {
        dataUrl: mode === 'original_product' ? undefined : customArtworkDataUrl,
        fit: 'cover',
      });
      await onApply(updated);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to apply studio design.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Custom Credit Card Design Studio"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-4xl max-h-[94dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--color-border-strong)] bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)] shadow-[var(--card-shadow-elevated)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-20 flex items-center justify-between px-5 py-4 border-b border-[var(--color-border-subtle)] bg-[var(--color-bg-elevated)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--color-accent-primary-soft)] flex items-center justify-center shrink-0">
              <Palette className="w-4 h-4 text-[var(--color-accent-primary)]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-heading font-semibold truncate">Custom Card Design Studio</h2>
              <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                Identity locked to: <strong>{actualIssuer} {actualProduct}</strong> ({actualNetwork})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close card studio"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--color-text-muted)] hover:bg-[var(--color-bg-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 lg:grid-cols-[1fr_1.1fr] gap-6">
          {/* LEFT: Live Identity-Preserving Preview */}
          <div className="space-y-4">
            <div className="flex items-center justify-center p-4 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] min-h-[240px]">
              <div
                data-testid="cc02-live-card-preview"
                className={`relative overflow-hidden shadow-2xl p-5 flex flex-col justify-between transition-all ${radiusClass} ${
                  orientation === 'vertical' ? 'w-52 aspect-[1/1.586]' : 'w-full max-w-[340px] aspect-[1.586/1]'
                }`}
                style={{ background: bgStyle, color: textColor }}
              >
                {customArtworkDataUrl && mode === 'custom_design' && (
                  <img
                    src={customArtworkDataUrl}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover opacity-85 pointer-events-none"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    backgroundImage: patternCss,
                    backgroundSize: patternId === 'dots' || patternId === 'grid' ? '18px 18px' : undefined,
                  }}
                />
                <div className="relative z-10 flex items-start justify-between gap-2">
                  <div>
                    {showIssuerBranding && (
                      <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] opacity-95">
                        {actualIssuer}
                      </div>
                    )}
                    {showProductName && (
                      <div className="text-sm font-heading font-semibold mt-0.5 leading-tight">
                        {actualProduct}
                      </div>
                    )}
                  </div>
                  {showContactless && (
                    <span className="text-[10px] opacity-80 font-mono">)))</span>
                  )}
                </div>

                {showChip && (
                  <div className="relative z-10 w-10 h-7 rounded-md bg-gradient-to-br from-[#f4df9a] to-[#b88b2a] border border-[#7a5c12]/60 shadow-inner" />
                )}

                <div className="relative z-10 flex items-end justify-between gap-2">
                  {showMaskedNumber ? (
                    <div className="text-xs font-mono tracking-[0.18em] opacity-90">
                      •••• {last4 || '0000'}
                    </div>
                  ) : (
                    <div />
                  )}
                  {showNetworkLogo && actualNetwork !== 'NONE' && (
                    <div className="text-xs font-black italic tracking-wider opacity-95">{actualNetwork}</div>
                  )}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] text-[11px] flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[var(--color-positive)] shrink-0 mt-0.5" />
              <div>
                <strong>Financial Identity Preserved.</strong> Changing artwork never alters your issuer, card name, network, credit limit, balance, auto-pay, or payment history.
                <div className="mt-1 text-[var(--color-text-muted)]">
                  Text contrast ratio: <strong>{contrastRatio}:1</strong> {contrastRatio < 3 ? '(low — pick lighter/darker text)' : '(readable)'}
                </div>
              </div>
            </div>

            {/* Mode selector */}
            <div className="grid grid-cols-2 gap-2">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    mode === m.id
                      ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-primary-soft)]'
                      : 'border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-subtle)]'
                  }`}
                >
                  <div className="text-xs font-semibold">{m.label}</div>
                  <div className="text-[10px] text-[var(--color-text-muted)]">{m.desc}</div>
                </button>
              ))}
            </div>

            {/* Visibility toggles */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
              {[
                { label: 'Issuer Label', val: showIssuerBranding, set: setShowIssuerBranding },
                { label: 'Product Name', val: showProductName, set: setShowProductName },
                { label: 'Network Logo', val: showNetworkLogo, set: setShowNetworkLogo },
                { label: 'EMV Chip', val: showChip, set: setShowChip },
                { label: 'Contactless', val: showContactless, set: setShowContactless },
                { label: 'Masked Last 4', val: showMaskedNumber, set: setShowMaskedNumber },
              ].map((t) => (
                <label key={t.label} className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={t.val}
                    onChange={(e) => t.set(e.target.checked)}
                    className="accent-[var(--color-accent-primary)]"
                  />
                  {t.label}
                </label>
              ))}
            </div>
          </div>

          {/* RIGHT: Artwork Library, Controls & Saved Presets */}
          <div className="space-y-4">
            {errorMsg && (
              <div className="p-2.5 rounded-xl border border-[var(--color-negative)]/40 bg-[var(--color-negative-soft)] text-xs text-[var(--color-negative)] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            {statusMsg && (
              <div className="p-2.5 rounded-xl border border-[var(--color-positive)]/30 bg-[var(--color-positive-soft)] text-xs text-[var(--color-positive)]">
                {statusMsg}
              </div>
            )}

            {/* Background Search & Library Tabs */}
            <div className="space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search backgrounds (SBI, sapphire, AMOLED, metal...)"
                  className="w-full h-9 pl-8 pr-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs focus:outline-none focus:border-[var(--color-accent-primary)]"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'brand_free', label: 'Brand-Free' },
                  { id: 'issuer_palettes', label: 'Card Palettes' },
                  { id: 'saved', label: `Saved (${savedDesigns.length})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategoryFilter(tab.id as typeof categoryFilter)}
                    className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                      categoryFilter === tab.id
                        ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] border-[var(--color-accent-primary)]'
                        : 'border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Swatch Grid */}
            <div className="max-h-40 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-2 pr-1">
              {(categoryFilter === 'all' || categoryFilter === 'brand_free') &&
                filteredBrandFree.map((bf) => (
                  <button
                    key={bf.id}
                    type="button"
                    onClick={() => {
                      setMode('background_only');
                      setBackgroundPresetId(bf.id);
                      setPrimaryColor(bf.primaryColor);
                      setSecondaryColor(bf.secondaryColor);
                      setGradientDirection(bf.gradientDirection);
                      setPatternId(bf.patternId);
                      setTextColor(bf.textColor);
                      setOrientation(bf.orientation);
                      setCustomArtworkDataUrl(undefined);
                      setStatusMsg(`Applied "${bf.name}" background. ${actualIssuer} ${actualProduct} identity preserved.`);
                    }}
                    className={`rounded-xl border p-1.5 text-left cursor-pointer ${
                      backgroundPresetId === bf.id ? 'border-[var(--color-accent-primary)]' : 'border-[var(--color-border-subtle)]'
                    }`}
                  >
                    <div
                      className="h-9 rounded-lg mb-1"
                      style={{
                        background: buildCardBackgroundStyle({
                          mode: 'background_only',
                          primaryColor: bf.primaryColor,
                          secondaryColor: bf.secondaryColor,
                          gradientDirection: bf.gradientDirection,
                        }),
                      }}
                    />
                    <div className="text-[10px] font-semibold truncate">{bf.name}</div>
                  </button>
                ))}

              {(categoryFilter === 'all' || categoryFilter === 'issuer_palettes') &&
                filteredCatalogPalettes.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setMode('background_only');
                      setBackgroundPresetId(cat.id);
                      setPrimaryColor(cat.palette.base);
                      setSecondaryColor(cat.palette.secondary);
                      setTextColor(pickReadableCardTextColor(cat.palette.base, cat.palette.secondary));
                      setPatternId('facets');
                      setCustomArtworkDataUrl(undefined);
                      setStatusMsg(
                        `Borrowed palette only from ${cat.displayLabel}. ${cat.issuerName} branding is NOT copied — card stays ${actualIssuer} ${actualProduct}.`
                      );
                    }}
                    className={`rounded-xl border p-1.5 text-left cursor-pointer ${
                      backgroundPresetId === cat.id ? 'border-[var(--color-accent-primary)]' : 'border-[var(--color-border-subtle)]'
                    }`}
                  >
                    <div
                      className="h-9 rounded-lg mb-1"
                      style={{ background: `linear-gradient(135deg, ${cat.palette.base}, ${cat.palette.secondary})` }}
                    />
                    <div className="text-[10px] font-semibold truncate">{cat.productName}</div>
                    <div className="text-[9px] text-[var(--color-text-dim)] truncate">Palette only · no logo</div>
                  </button>
                ))}

              {categoryFilter === 'saved' &&
                savedDesigns.map((p) => (
                  <div key={p.id} className="rounded-xl border border-[var(--color-border-subtle)] p-1.5 space-y-1">
                    <button
                      type="button"
                      onClick={() => handleApplyPreset(p)}
                      className="w-full text-left cursor-pointer"
                    >
                      <div
                        className="h-9 rounded-lg mb-1"
                        style={{ background: buildCardBackgroundStyle(p) }}
                      />
                      <div className="text-[10px] font-semibold truncate">{p.name}</div>
                    </button>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        title="Duplicate preset"
                        onClick={async () => {
                          await duplicateCustomCardDesign(p.id);
                          setSavedDesigns(await getSavedCustomCardDesigns());
                        }}
                        className="p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        title="Delete unused preset"
                        onClick={async () => {
                          try {
                            await deleteCustomCardDesignSafely(p.id);
                            setSavedDesigns(await getSavedCustomCardDesigns());
                          } catch (err) {
                            setErrorMsg(err instanceof Error ? err.message : 'Cannot delete preset.');
                          }
                        }}
                        className="p-1 text-[var(--color-negative)] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>

            {/* Color & Pattern Controls */}
            <div className="grid grid-cols-3 gap-2.5 text-[11px]">
              <label className="block">
                <span className="text-[10px] text-[var(--color-text-muted)]">Primary</span>
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => {
                    setPrimaryColor(e.target.value);
                    setMode('custom_design');
                  }}
                  className="w-full h-9 rounded-lg bg-transparent cursor-pointer mt-0.5"
                />
              </label>
              <label className="block">
                <span className="text-[10px] text-[var(--color-text-muted)]">Secondary</span>
                <input
                  type="color"
                  value={secondaryColor}
                  onChange={(e) => {
                    setSecondaryColor(e.target.value);
                    setMode('custom_design');
                  }}
                  className="w-full h-9 rounded-lg bg-transparent cursor-pointer mt-0.5"
                />
              </label>
              <label className="block">
                <span className="text-[10px] text-[var(--color-text-muted)]">Text</span>
                <input
                  type="color"
                  value={textColor}
                  onChange={(e) => setTextColor(e.target.value)}
                  className="w-full h-9 rounded-lg bg-transparent cursor-pointer mt-0.5"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] text-[var(--color-text-muted)] mb-1">Pattern</label>
                <select
                  value={patternId}
                  onChange={(e) => {
                    setPatternId(e.target.value as NonNullable<CardStudioConfig['patternId']>);
                    setMode('custom_design');
                  }}
                  className="w-full h-9 px-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs"
                >
                  {STUDIO_PATTERNS.map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-[var(--color-text-muted)] mb-1">Gradient Direction</label>
                <select
                  value={gradientDirection}
                  onChange={(e) => {
                    setGradientDirection(e.target.value as NonNullable<CardStudioConfig['gradientDirection']>);
                    setMode('custom_design');
                  }}
                  className="w-full h-9 px-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs"
                >
                  {STUDIO_GRADIENTS.map((g) => (
                    <option key={g.id} value={g.id}>{g.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-[11px] items-center">
              <label className="col-span-1">
                <span className="text-[10px] text-[var(--color-text-muted)]">Texture ({textureIntensity}%)</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={textureIntensity}
                  onChange={(e) => setTextureIntensity(Number(e.target.value))}
                  className="w-full accent-[var(--color-accent-primary)]"
                />
              </label>
              <select
                value={orientation}
                onChange={(e) => setOrientation(e.target.value as 'horizontal' | 'vertical')}
                className="h-9 px-2 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs"
              >
                <option value="horizontal">Horizontal</option>
                <option value="vertical">Vertical</option>
              </select>
              <select
                value={cornerRadius}
                onChange={(e) => setCornerRadius(e.target.value as 'sharp' | 'rounded' | 'soft')}
                className="h-9 px-2 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs"
              >
                <option value="sharp">Sharp</option>
                <option value="rounded">Rounded</option>
                <option value="soft">Soft</option>
              </select>
            </div>

            {/* Local image upload */}
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
              <div className="min-w-0 text-[10px] text-[var(--color-text-muted)] leading-snug">
                <Layers className="w-3.5 h-3.5 inline mr-1 text-[var(--color-accent-primary)]" />
                {CUSTOM_ARTWORK_SECURITY_WARNING.slice(0, 95)}…
              </div>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleUpload} />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="h-8 px-2.5 rounded-lg border border-[var(--color-border-strong)] text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5" /> Upload
              </button>
            </div>

            {/* Save reusable preset */}
            <div className="flex gap-2">
              <input
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="Save as reusable preset name..."
                className="flex-1 h-9 px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs"
              />
              <button
                type="button"
                onClick={handleSavePreset}
                className="h-9 px-3 rounded-xl border border-[var(--color-border-strong)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Save
              </button>
            </div>

            {/* Footer actions */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--color-border-subtle)]">
              <button
                type="button"
                onClick={() => {
                  setMode('original_product');
                  setCustomArtworkDataUrl(undefined);
                  setSelectedPresetId(undefined);
                }}
                className="h-10 px-3 rounded-xl border border-[var(--color-border-subtle)] text-xs font-semibold inline-flex items-center gap-1.5 text-[var(--color-text-muted)] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Restore Original
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 px-4 rounded-xl border border-[var(--color-border-subtle)] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleApply}
                  data-testid="cc02-apply-design-btn"
                  className="h-10 px-5 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" /> {saving ? 'Applying…' : 'Apply Design'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
