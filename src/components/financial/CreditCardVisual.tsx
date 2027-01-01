/**
 * CreditCardVisual.tsx — Authentic Physical Credit Card Visual (CC 01)
 * Delegates to the single unified theme-independent CardArtworkRenderer +
 * deterministic product artwork matcher so every view renders identical,
 * recognizable physical card skins without altering financial data.
 */

import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { CreditCard, CardVisualPreset } from '../../types';
import { resolveCardArtworkMatch } from '../../features/credit-card-artwork/artworkMatcher';
import {
  buildCardBackgroundStyle,
  buildPatternOverlayCss,
  getContrastRatio,
  resolveCardStudioPresentation,
} from '../../features/credit-card-artwork/customCardStudioService';
import { isSafeCustomArtworkDataUrl } from '../../features/credit-card-artwork/customArtworkUtils';
import { CardArtworkRenderer } from '../credit/CardArtworkRenderer';
import { cn } from '../../utils/cn';

interface CreditCardVisualProps {
  card: Partial<CreditCard>;
  preset?: CardVisualPreset;
  className?: string;
  onClick?: () => void;
  showDetails?: boolean;
  showPrivacyNote?: boolean;
  minimal?: boolean;
  size?: 'sm' | 'md' | 'lg';
  privacyMode?: boolean;
}

export const CreditCardVisual: React.FC<CreditCardVisualProps> = ({
  card,
  className,
  onClick,
  showDetails = true,
  showPrivacyNote = false,
  minimal = false,
  size = 'md',
  privacyMode = false,
}) => {
  const match = resolveCardArtworkMatch(card);
  const last4 = card.lastFourDigits ? String(card.lastFourDigits).slice(-4) : '';
  const holder =
    card.cardholderName ||
    (card.owner === 'PARENT' || card.owner === 'Parent' ? "PARENT'S CARD" : '');

  const overlayMode =
    card.cardArtworkMode ||
    (showDetails ? 'original_front' : 'original_front');

  const studioCfg = card.cardStudioConfig;
  const useStudioFace = Boolean(studioCfg && studioCfg.mode && studioCfg.mode !== 'original_product');

  let visualNode: React.ReactNode;
  if (useStudioFace && studioCfg) {
    const resolved = resolveCardStudioPresentation({
      issuer: card.issuer || card.bankName || 'Credit Card',
      bankName: card.bankName,
      cardName: card.cardName || card.displayName || card.name || 'Card',
      cardNetwork: card.cardNetwork,
      lastFourDigits: last4,
      cardSkinId: card.cardSkinId,
      cardVariant: card.cardVariant,
      cardStudioConfig: studioCfg,
    });
    const eff = resolved.effectiveConfig;
    const primary = resolved.borrowedBackgroundPalette?.primaryColor || eff.primaryColor || '#0f2b6d';
    const secondary = resolved.borrowedBackgroundPalette?.secondaryColor || eff.secondaryColor || '#2563eb';
    const textColor = resolved.borrowedBackgroundPalette?.textColor || eff.textColor || '#ffffff';
    const patternId = resolved.borrowedBackgroundPalette?.patternId || eff.patternId || 'none';
    const isLightText = getContrastRatio('#000000', textColor) > getContrastRatio('#ffffff', textColor);
    const radiusClass = eff.cornerRadius === 'sharp' ? 'rounded-md' : eff.cornerRadius === 'soft' ? 'rounded-[20px]' : 'rounded-[14px]';
    const bgCss =
      resolved.mode === 'minimal_card'
        ? primary
        : buildCardBackgroundStyle({
            mode: resolved.mode,
            primaryColor: primary,
            secondaryColor: secondary,
            gradientDirection: resolved.borrowedBackgroundPalette?.gradientDirection || eff.gradientDirection || 'to-br',
          });
    const patternCss =
      resolved.mode === 'minimal_card'
        ? 'none'
        : buildPatternOverlayCss(patternId, eff.textureIntensity ?? 38, isLightText);
    const safeImg = isSafeCustomArtworkDataUrl(card.customArtworkDataUrl) ? card.customArtworkDataUrl : null;

    visualNode = (
      <div
        data-testid="cc02-studio-card-face"
        className={cn(
          'relative w-full aspect-[1.586/1] overflow-hidden shadow-lg flex flex-col justify-between',
          minimal ? 'p-2.5' : size === 'sm' ? 'p-3.5' : 'p-4 sm:p-5',
          radiusClass,
          card.status === 'archived' && 'grayscale opacity-70'
        )}
        style={{ background: bgCss, color: textColor }}
      >
        {safeImg && resolved.mode === 'custom_design' && (
          <img
            src={safeImg}
            alt=""
            className={cn(
              'absolute inset-0 w-full h-full pointer-events-none opacity-85',
              card.customArtworkFit === 'contain' ? 'object-contain' : 'object-cover'
            )}
          />
        )}
        {patternCss !== 'none' && (
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundImage: patternCss,
              backgroundSize: patternId === 'dots' || patternId === 'grid' ? '18px 18px' : undefined,
            }}
          />
        )}
        <div className="relative z-10 flex items-start justify-between gap-2">
          <div className="min-w-0">
            {(eff.showIssuerBranding ?? true) && (
              <div className={cn('font-extrabold uppercase tracking-[0.14em] truncate opacity-95', minimal ? 'text-[7px]' : 'text-[10px]')}>
                {resolved.actualIssuer}
              </div>
            )}
            {(eff.showProductName ?? true) && !minimal && (
              <div className="text-xs sm:text-sm font-heading font-semibold truncate mt-0.5 leading-tight">
                {resolved.actualCardName}
              </div>
            )}
          </div>
          {(eff.showContactless ?? true) && !minimal && (
            <span className="text-[10px] font-mono opacity-80 shrink-0">)))</span>
          )}
        </div>
        {(eff.showChip ?? true) && (
          <div
            className={cn(
              'relative z-10 rounded bg-gradient-to-br from-[#f4df9a] to-[#b88b2a] border border-[#7a5c12]/60',
              minimal ? 'w-5 h-3.5' : 'w-9 h-6'
            )}
          />
        )}
        <div className="relative z-10 flex items-end justify-between gap-2">
          {(eff.showMaskedNumber ?? true) && !minimal ? (
            <span className="text-[11px] font-mono tracking-[0.16em] opacity-90">
              {privacyMode ? '•••• ••••' : `•••• ${last4 || '0000'}`}
            </span>
          ) : (
            <span />
          )}
          {(eff.showNetworkLogo ?? true) && resolved.actualNetwork !== 'none' && (
            <span className={cn('font-black italic uppercase tracking-wider opacity-95', minimal ? 'text-[7px]' : 'text-xs')}>
              {resolved.actualNetwork}
            </span>
          )}
        </div>
      </div>
    );
  } else {
    visualNode = (
      <CardArtworkRenderer
        design={match.design}
        last4={last4}
        cardholderName={holder}
        overlayMode={overlayMode}
        customArtworkDataUrl={card.customArtworkDataUrl}
        customArtworkFit={card.customArtworkFit}
        customArtworkBg={card.customArtworkBg}
        privacyMode={privacyMode}
        size={size}
        minimal={minimal}
        fitInHorizontalFrame
        fallbackLabel={card.cardName || card.displayName || card.name}
        fallbackIssuer={card.issuer || card.bankName}
        inactive={card.status === 'archived'}
      />
    );
  }

  const content = (
    <div className={cn('w-full', onClick && 'cursor-pointer transition-transform duration-200 hover:scale-[1.01] active:scale-[0.99]', className)}>
      {visualNode}

      {showPrivacyNote && !minimal && (
        <div className="mt-2 flex items-center justify-center gap-1.5 text-[10px] text-[var(--color-text-dim)]">
          <ShieldCheck className="w-3 h-3 text-[var(--color-positive)] shrink-0" />
          <span>Full card numbers & CVV are never stored. Artwork stays local.</span>
        </div>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="block w-full text-left bg-transparent border-0 p-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-primary)] rounded-[14px]"
        aria-label={`View ${card.displayName || card.cardName || match.design.displayLabel}`}
      >
        {content}
      </button>
    );
  }

  return content;
};

export default CreditCardVisual;
