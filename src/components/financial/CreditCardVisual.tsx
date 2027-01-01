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

  const content = (
    <div className={cn('w-full', onClick && 'cursor-pointer transition-transform duration-200 hover:scale-[1.01] active:scale-[0.99]', className)}>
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
