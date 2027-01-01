/**
 * Unified Physical Credit Card Artwork Renderer (CC 01)
 * Single source of truth for rendering authentic, theme-independent physical card faces
 * across Signature, Ledger, Terminal, Groups, Detail Sheet, Add/Edit Modals, Home, and Gallery.
 */

import React from 'react';
import type {
  CardArtworkOverlayMode,
  CardDesignDefinition,
  CardLayoutSpec,
  CardNetworkId,
} from '../../features/credit-card-artwork/types';
import { isSafeCustomArtworkDataUrl } from '../../features/credit-card-artwork/customArtworkUtils';
import { CardSurfaceArtwork } from './CardSurfaceArtwork';

export interface CardArtworkRendererProps {
  design: CardDesignDefinition;
  /** Optional last 4 digits (only shown in front_masked_last4 / informational modes) */
  last4?: string;
  /** Optional cardholder name (only shown in informational mode) */
  cardholderName?: string;
  /** Optional user-selected overlay mode */
  overlayMode?: CardArtworkOverlayMode;
  /** Optional local custom artwork override (validated strictly as safe base64 PNG/JPEG/WebP) */
  customArtworkDataUrl?: string;
  customArtworkFit?: 'cover' | 'contain';
  customArtworkBg?: string;
  /** Privacy mode masks sensitive digits and holder names */
  privacyMode?: boolean;
  /** Size preset */
  size?: 'xs' | 'sm' | 'md' | 'lg';
  /** Minimal thumbnail mode (for compact Ledger/Terminal rows — strips tiny unreadable text) */
  minimal?: boolean;
  /**
   * When true, vertical cards (like PhonePe SBI) stand upright inside an ISO horizontal stage
   * so card grids keep perfectly aligned row heights without stretching or cropping.
   */
  fitInHorizontalFrame?: boolean;
  /** Optional override for issuer/product label on generic fallback cards */
  fallbackLabel?: string;
  fallbackIssuer?: string;
  /** Optional status indicator (e.g. inactive card desaturation) */
  inactive?: boolean;
  className?: string;
}

const ChipSvg: React.FC<{ finish: CardDesignDefinition['palette']['chipFinish']; compact?: boolean; micro?: boolean }> = ({
  finish,
  compact,
  micro,
}) => {
  if (finish === 'none') return null;
  const palettes = {
    gold: { bg1: '#f4df9a', bg2: '#c59b38', line: '#7a5c12' },
    dark_gold: { bg1: '#d9b86c', bg2: '#9a7324', line: '#523b0d' },
    silver: { bg1: '#eef2f6', bg2: '#a8b4c2', line: '#525f6d' },
    black: { bg1: '#4b5563', bg2: '#1f2937', line: '#9ca3af' },
  };
  const p = palettes[finish] || palettes.gold;
  const w = micro ? 16 : compact ? 24 : 34;
  const h = micro ? 12 : compact ? 18 : 26;
  return (
    <svg width={w} height={h} viewBox="0 0 38 28" aria-hidden="true" className="block shrink-0 drop-shadow-sm">
      <defs>
        <linearGradient id={`chip-${finish}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={p.bg1} />
          <stop offset="50%" stopColor={p.bg2} />
          <stop offset="100%" stopColor={p.bg1} />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="36" height="26" rx="5" fill={`url(#chip-${finish})`} stroke={p.line} strokeWidth="0.8" />
      <path d="M 1 10 H 13 M 25 10 H 37 M 1 18 H 13 M 25 18 H 37 M 13 1 V 27 M 25 1 V 27 M 13 14 H 25" stroke={p.line} strokeWidth="0.8" strokeOpacity="0.65" fill="none" />
      <rect x="13" y="8" width="12" height="12" rx="2.5" fill="none" stroke={p.line} strokeWidth="0.8" strokeOpacity="0.65" />
    </svg>
  );
};

const ContactlessIcon: React.FC<{ color?: string; className?: string; compact?: boolean }> = ({
  color = 'rgba(255,255,255,0.78)',
  className = '',
  compact,
}) => (
  <svg width={compact ? 11 : 15} height={compact ? 11 : 15} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
    <path d="M8.5 8.5a6.5 6.5 0 0 1 0 7" stroke={color} strokeWidth="1.9" strokeLinecap="round" />
    <path d="M12 6a10 10 0 0 1 0 12" stroke={color} strokeWidth="1.9" strokeLinecap="round" />
    <path d="M15.5 3.5a13.5 13.5 0 0 1 0 17" stroke={color} strokeWidth="1.9" strokeLinecap="round" />
  </svg>
);

const NetworkMark: React.FC<{
  network: CardNetworkId;
  tone: 'light' | 'dark';
  tierWordmark?: string;
  compact?: boolean;
}> = ({ network, tone, tierWordmark, compact }) => {
  const fg = tone === 'dark' ? '#0f172a' : '#ffffff';
  const sub = tone === 'dark' ? 'rgba(15,23,42,0.72)' : 'rgba(255,255,255,0.78)';

  if (network === 'none') return null;

  if (network === 'mastercard') {
    const r = compact ? 5.5 : 10;
    const h = compact ? 12 : 22;
    return (
      <div className="flex flex-col items-end leading-none select-none">
        <svg width={compact ? 20 : 36} height={h} viewBox="0 0 38 24" aria-label="Mastercard">
          <circle cx="14" cy="12" r={r} fill="#eb001b" fillOpacity="0.95" />
          <circle cx="24" cy="12" r={r} fill="#f79e1b" fillOpacity="0.92" />
        </svg>
        {!compact && (
          <span
            className="text-[7px] font-semibold tracking-[0.14em] uppercase mt-0.5"
            style={{ color: sub }}
          >
            {tierWordmark && /world/i.test(tierWordmark) ? 'world' : 'mastercard'}
          </span>
        )}
      </div>
    );
  }

  if (network === 'visa') {
    return (
      <div className="flex flex-col items-end leading-none select-none">
        <span
          className={compact ? 'text-[9px] font-black italic tracking-tight' : 'text-[19px] font-black italic tracking-tight'}
          style={{ color: fg, fontFamily: 'system-ui, -apple-system, sans-serif' }}
        >
          VISA
        </span>
        {!compact && tierWordmark && (
          <span className="text-[6.5px] font-semibold tracking-[0.18em] uppercase -mt-0.5" style={{ color: sub }}>
            {tierWordmark}
          </span>
        )}
      </div>
    );
  }

  if (network === 'rupay') {
    return (
      <div className="flex flex-col items-end leading-none select-none">
        <div className="flex items-center gap-0.5">
          <span
            className={compact ? 'text-[8px] font-extrabold italic tracking-tight' : 'text-[15px] font-extrabold italic tracking-tight'}
            style={{ color: fg }}
          >
            RuPay
          </span>
          {!compact && (
            <svg width="10" height="12" viewBox="0 0 12 16" aria-hidden="true" className="-ml-0.5">
              <polygon points="1,1 7,8 1,15 4,15 10,8 4,1" fill="#f37021" />
              <polygon points="5,1 11,8 5,15 7.5,15 12,8 7.5,1" fill="#00a651" />
            </svg>
          )}
        </div>
        {!compact && tierWordmark && (
          <span className="text-[6.5px] font-bold tracking-[0.2em] uppercase mt-0.5" style={{ color: sub }}>
            {tierWordmark}
          </span>
        )}
      </div>
    );
  }

  if (network === 'amex') {
    return (
      <div
        className="px-1.5 py-0.5 rounded-[3px] border text-center leading-none select-none"
        style={{
          backgroundColor: '#006fcf',
          borderColor: 'rgba(255,255,255,0.45)',
          color: '#ffffff',
        }}
      >
        <div className={compact ? 'text-[6px] font-black tracking-wider' : 'text-[8px] font-black tracking-[0.12em]'}>
          AMEX
        </div>
      </div>
    );
  }

  if (network === 'diners') {
    return (
      <div className="flex items-center gap-1 select-none">
        <svg width={compact ? 14 : 22} height={compact ? 14 : 22} viewBox="0 0 24 24" aria-label="Diners Club">
          <circle cx="12" cy="12" r="10" fill="none" stroke={fg} strokeWidth="1.6" />
          <path d="M9 6.5a5.5 5.5 0 0 0 0 11V6.5zM15 6.5v11a5.5 5.5 0 0 0 0-11z" fill={fg} />
        </svg>
        {!compact && (
          <span className="text-[6.5px] font-semibold uppercase tracking-[0.14em]" style={{ color: sub }}>
            Diners Club
          </span>
        )}
      </div>
    );
  }

  if (network === 'priority_pass') {
    return (
      <span className="text-[8px] font-semibold uppercase tracking-[0.18em]" style={{ color: '#d4af37' }}>
        LOUNGE
      </span>
    );
  }

  return null;
};

const CoBrandMark: React.FC<{
  mark: CardLayoutSpec['coBrandMark'];
  toneColor: string;
  subColor: string;
  isVert?: boolean;
  compact?: boolean;
}> = ({ mark, toneColor, subColor, isVert, compact }) => {
  if (!mark || mark === 'none') return null;

  switch (mark) {
    case 'amazon_pay':
      return (
        <div className="flex flex-col items-start select-none leading-none whitespace-nowrap">
          <div className="flex items-baseline gap-0.5">
            <span className={compact ? 'text-[11px] font-bold tracking-tight' : 'text-[18px] sm:text-[20px] font-bold tracking-tight'} style={{ color: '#ffffff' }}>
              amazon
            </span>
            <span className={compact ? 'text-[10px] font-light tracking-tight' : 'text-[16px] sm:text-[18px] font-light tracking-tight'} style={{ color: '#e5e7eb' }}>
              pay
            </span>
          </div>
          <svg width={compact ? 50 : 82} height={compact ? 7 : 11} viewBox="0 0 92 14" aria-hidden="true" className="-mt-0.5 ml-0.5">
            <path d="M 3 3 Q 38 14 78 4" fill="none" stroke="#ff9900" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M 71 2.5 L 80 3.5 L 76 11" fill="none" stroke="#ff9900" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      );

    case 'swiggy':
      return (
        <div className="flex items-center gap-1 select-none whitespace-nowrap">
          <svg width={compact ? 12 : 17} height={compact ? 15 : 21} viewBox="0 0 24 30" aria-hidden="true">
            <path
              d="M12 1C6.5 1 2 5.4 2 10.9c0 6.8 8.3 16.5 9.2 17.6a1 1 0 0 0 1.6 0C13.7 27.4 22 17.7 22 10.9 22 5.4 17.5 1 12 1zm0 13.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"
              fill="#ffffff"
            />
          </svg>
          <span className={compact ? 'text-[11px] font-extrabold tracking-tight text-white' : 'text-[15px] font-extrabold tracking-tight text-white'}>Swiggy</span>
        </div>
      );

    case 'tata_neu':
      return (
        <div className="flex items-baseline gap-1 select-none leading-none whitespace-nowrap">
          <span className={compact ? 'text-[7px] font-bold tracking-[0.2em] uppercase' : 'text-[10px] font-bold tracking-[0.22em] uppercase'} style={{ color: subColor }}>
            TATA
          </span>
          <span className={compact ? 'text-[12px] font-black tracking-tight' : 'text-[18px] font-black tracking-tight'} style={{ color: '#ffffff' }}>
            Neu
          </span>
        </div>
      );

    case 'phonepe':
      return (
        <div className="flex items-center gap-1 select-none whitespace-nowrap max-w-full min-w-0">
          <div className={isVert ? 'w-3.5 h-3.5 rounded-full flex items-center justify-center font-black text-[8px] text-white shrink-0' : 'w-6 h-6 rounded-full flex items-center justify-center font-black text-[13px] text-white shrink-0'} style={{ backgroundColor: '#5f259f' }}>
            पे
          </div>
          <span className={isVert ? 'text-[9px] font-bold tracking-tight text-white leading-none' : 'text-[15px] font-bold tracking-tight text-white'}>
            PhonePe
          </span>
        </div>
      );

    case 'hpcl':
      return (
        <span className="text-[11px] font-black tracking-[0.14em] uppercase" style={{ color: '#ffffff' }}>
          HP Pay
        </span>
      );

    case 'bpcl':
      return (
        <span className="text-[11px] font-black tracking-[0.14em] uppercase" style={{ color: '#fde047' }}>
          BPCL
        </span>
      );

    case 'flipkart':
      return (
        <span className="text-[13px] font-black italic tracking-tight" style={{ color: '#fde047' }}>
          Flipkart
        </span>
      );

    case 'airtel':
      return (
        <span className="text-[15px] font-extrabold tracking-tight" style={{ color: '#ffffff' }}>
          airtel
        </span>
      );

    case 'makemytrip':
      return (
        <span className="text-[12px] font-extrabold tracking-tight" style={{ color: '#ffffff' }}>
          make<span style={{ color: '#ef4444' }}>my</span>trip
        </span>
      );

    case 'bankbazaar':
      return (
        <span className="text-[9px] font-bold uppercase tracking-[0.14em]" style={{ color: toneColor }}>
          × bankbazaar
        </span>
      );

    case 'zet':
      return (
        <span className="text-[17px] font-black tracking-[0.16em]" style={{ color: '#22d3ee' }}>
          ZET
        </span>
      );

    case 'pixel':
      return (
        <span className="text-[16px] font-black tracking-[0.2em]" style={{ color: toneColor }}>
          PIXEL
        </span>
      );

    default:
      return null;
  }
};

const IssuerLockup: React.FC<{
  emblem: CardLayoutSpec['issuerEmblem'];
  issuerName: string;
  color: string;
  subColor: string;
  hideText?: boolean;
  compact?: boolean;
}> = ({ emblem, issuerName, color, subColor, hideText, compact }) => {
  const shortLabel = (() => {
    switch (emblem) {
      case 'icici':
        return 'ICICI Bank';
      case 'hdfc':
        return 'HDFC BANK';
      case 'sbi':
        return 'SBI Card';
      case 'axis':
        return 'AXIS BANK';
      case 'kotak':
        return 'kotak';
      case 'idfc':
        return 'IDFC FIRST';
      case 'indusind':
        return 'IndusInd';
      case 'rbl':
        return 'RBLBANK';
      case 'yes':
        return 'YES BANK';
      case 'bandhan':
        return 'Bandhan Bank';
      case 'federal':
        return 'FEDERAL BANK';
      case 'onecard':
        return 'OneCard';
      case 'scapia':
        return 'scapia';
      case 'au':
        return 'AU';
      case 'hsbc':
        return 'HSBC';
      case 'sc':
        return 'Standard Chartered';
      case 'amex':
        return 'AMERICAN EXPRESS';
      case 'pnb':
        return 'PNB';
      case 'bob':
        return 'Bank of Baroda';
      case 'canara':
        return 'Canara Bank';
      case 'union':
        return 'Union Bank';
      case 'sbm':
        return 'SBM Bank';
      case 'roar':
        return 'roarbank';
      case 'fi':
        return 'Fi';
      case 'priority_pass':
        return 'PRIORITY PASS';
      default:
        return issuerName;
    }
  })();

  if (hideText && emblem === 'generic') return null;

  return (
    <div className="flex items-center gap-1 select-none whitespace-nowrap shrink-0">
      {emblem === 'hdfc' && (
        <span className={compact ? 'inline-flex w-2.5 h-2.5 rounded-[1px] items-center justify-center bg-[#ed232a] shrink-0' : 'inline-flex w-3.5 h-3.5 rounded-[1px] items-center justify-center bg-[#ed232a] shrink-0'}>
          <span className={compact ? 'w-1 h-1 bg-[#004c8f]' : 'w-1.5 h-1.5 bg-[#004c8f] ring-1 ring-white'} />
        </span>
      )}
      {emblem === 'icici' && (
        <span className={compact ? 'inline-flex w-2.5 h-2.5 rounded-full items-center justify-center shrink-0' : 'inline-flex w-3.5 h-3.5 rounded-full items-center justify-center shrink-0'} style={{ background: 'linear-gradient(135deg,#f37e20,#b91c1c)' }}>
          <span className={compact ? 'text-[5.5px] font-black text-white leading-none' : 'text-[7px] font-black text-white leading-none'}>i</span>
        </span>
      )}
      {emblem === 'sbi' && (
        <span className={compact ? 'inline-flex w-2.5 h-2.5 rounded-full items-center justify-center bg-[#00a9e0] shrink-0' : 'inline-flex w-3.5 h-3.5 rounded-full items-center justify-center bg-[#00a9e0] shrink-0'}>
          <span className={compact ? 'w-1 h-1 rounded-full bg-white' : 'w-1.5 h-1.5 rounded-full bg-white translate-y-[0.5px]'} />
        </span>
      )}
      {emblem === 'axis' && (
        <span className="inline-block w-0 h-0 border-l-[5px] border-r-[5px] border-b-[9px] border-l-transparent border-r-transparent border-b-[#ffffff] shrink-0 opacity-95" />
      )}
      {emblem === 'hsbc' && (
        <svg width={compact ? 12 : 16} height={compact ? 8 : 10} viewBox="0 0 20 10" aria-hidden="true" className="shrink-0">
          <polygon points="0,5 5,0 5,10" fill="#db0011" />
          <polygon points="20,5 15,0 15,10" fill="#db0011" />
          <rect x="5" y="0" width="10" height="10" fill="#ffffff" />
          <polygon points="5,0 10,5 5,10" fill="#db0011" />
          <polygon points="15,0 10,5 15,10" fill="#db0011" />
        </svg>
      )}
      {!hideText && (
        <span
          className={compact ? 'text-[7.5px] font-bold tracking-[0.04em] leading-none whitespace-nowrap' : 'text-[10px] sm:text-[11px] font-bold tracking-[0.06em] leading-none whitespace-nowrap'}
          style={{ color }}
        >
          {shortLabel}
        </span>
      )}
      {!hideText && emblem === 'generic' && (
        <span className={compact ? 'text-[6px] font-medium uppercase tracking-[0.1em]' : 'text-[8px] font-medium uppercase tracking-[0.12em]'} style={{ color: subColor }}>
          CARD
        </span>
      )}
    </div>
  );
};

export const CardArtworkRenderer: React.FC<CardArtworkRendererProps> = ({
  design,
  last4,
  cardholderName,
  overlayMode = 'original_front',
  customArtworkDataUrl,
  customArtworkFit = 'cover',
  customArtworkBg = '#14171c',
  privacyMode = false,
  size = 'md',
  minimal = false,
  fitInHorizontalFrame = true,
  fallbackLabel,
  fallbackIssuer,
  inactive = false,
  className = '',
}) => {
  const { palette, layout, orientation } = design;
  const isVert = orientation === 'vertical';
  const hasSafeCustom = isSafeCustomArtworkDataUrl(customArtworkDataUrl);
  const displayLast4 = privacyMode ? '••••' : last4 ? last4.slice(-4) : '';
  const displayHolder = privacyMode ? 'CARDHOLDER' : (cardholderName || '').toUpperCase();

  const productTitle =
    design.artworkTier === 'generic_fallback' && fallbackLabel
      ? fallbackLabel
      : layout.productWordmark || design.productName;

  const issuerLabel =
    design.artworkTier === 'generic_fallback' && fallbackIssuer
      ? fallbackIssuer
      : design.issuerName;

  const radiusClass = minimal
    ? 'rounded-[5px]'
    : size === 'sm'
      ? 'rounded-[10px]'
      : 'rounded-[14px]';

  const cardInner = (
    <div
      className={`relative w-full h-full overflow-hidden select-none ${radiusClass} ${
        inactive ? 'grayscale-[0.55] opacity-80' : ''
      }`}
      style={{
        boxShadow: minimal
          ? '0 2px 6px rgba(0,0,0,0.32)'
          : '0 14px 32px -12px rgba(0,0,0,0.58), 0 2px 6px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.2)',
        border: `1px solid ${palette.borderTint || 'rgba(255,255,255,0.16)'}`,
        color: palette.text,
        backgroundColor: hasSafeCustom ? customArtworkBg : palette.base,
        // Prevent global theme CSS rules from inverting or recoloring card faces
        colorScheme: 'dark',
      }}
      data-card-skin-id={design.id}
      data-card-orientation={orientation}
      data-card-tier={design.artworkTier}
    >
      {/* Layer 1: Authentic Product Surface Artwork OR Local Custom Artwork */}
      {hasSafeCustom ? (
        <img
          src={customArtworkDataUrl}
          alt={`${productTitle} custom card artwork`}
          className={`absolute inset-0 w-full h-full ${customArtworkFit === 'contain' ? 'object-contain' : 'object-cover'}`}
          draggable={false}
        />
      ) : (
        <CardSurfaceArtwork
          patternId={design.patternId}
          palette={palette}
          finish={layout.finish}
          orientation={orientation}
        />
      )}

      {/* Layer 2: Minimal Thumbnail Mode (clean micro-preview for Ledger/Terminal) */}
      {minimal && !hasSafeCustom && (
        <div className="relative z-10 w-full h-full p-1.5 flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <ChipSvg finish={layout.finish === 'metallic' ? 'silver' : palette.chipFinish} micro />
          </div>
          <div className="flex items-end justify-end">
            <NetworkMark network={design.network} tone={layout.networkTone} compact />
          </div>
        </div>
      )}

      {/* Layer 3: Full Authentic Physical Card Face */}
      {!minimal && !hasSafeCustom && !isVert && (
        <div className="relative z-10 w-full h-full p-[6.2%] flex flex-col justify-between">
          {/* Top Zone: Issuer + Co-brand / Contactless */}
          <div className="flex items-start justify-between gap-1.5">
            <div className="min-w-0 flex flex-col items-start gap-0.5">
              {layout.issuerPosition === 'top-left' && (
                <IssuerLockup
                  emblem={layout.issuerEmblem}
                  issuerName={issuerLabel}
                  color={palette.text}
                  subColor={palette.subtext}
                  hideText={layout.hideIssuerText}
                  compact={size === 'sm'}
                />
              )}
              {layout.productPosition === 'top-left' && (
                <div className="flex items-center gap-1">
                  <CoBrandMark mark={layout.coBrandMark} toneColor={palette.text} subColor={palette.subtext} compact={size === 'sm'} />
                  {(!layout.coBrandMark || layout.coBrandMark === 'none') && (
                    <span className={size === 'sm' ? 'text-[10px] font-bold tracking-tight leading-none' : 'text-[15px] font-bold tracking-tight leading-none'} style={{ color: palette.text }}>
                      {productTitle}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {layout.issuerPosition === 'top-right' && (
                <IssuerLockup
                  emblem={layout.issuerEmblem}
                  issuerName={issuerLabel}
                  color={palette.text}
                  subColor={palette.subtext}
                  hideText={layout.hideIssuerText}
                  compact={size === 'sm'}
                />
              )}
              {layout.productPosition === 'top-right' && (
                <div className="text-right">
                  {layout.coBrandMark && layout.coBrandMark !== 'none' ? (
                    <CoBrandMark mark={layout.coBrandMark} toneColor={palette.text} subColor={palette.subtext} compact={size === 'sm'} />
                  ) : (
                    <div className={size === 'sm' ? 'text-[9.5px] font-semibold tracking-tight leading-none' : 'text-[14px] sm:text-[16px] font-semibold tracking-tight leading-none'} style={{ color: palette.text }}>
                      {productTitle}
                    </div>
                  )}
                </div>
              )}
              {layout.contactlessPosition === 'top-right' && (
                <ContactlessIcon color={palette.contactlessColor || palette.subtext} compact={size === 'sm'} />
              )}
            </div>
          </div>

          {/* Mid Zone: EMV Chip + Center Product Wordmark */}
          <div className="flex items-center justify-between gap-2 my-auto py-0.5">
            <div className="flex items-center gap-1.5">
              {layout.chipPosition !== 'none' && <ChipSvg finish={palette.chipFinish} compact={size === 'sm'} />}
              {layout.contactlessPosition === 'beside-chip' && (
                <ContactlessIcon color={palette.contactlessColor || palette.subtext} compact={size === 'sm'} />
              )}
            </div>

            {layout.productPosition === 'center' && (
              <div className="text-center mx-auto pr-2">
                {layout.coBrandMark && layout.coBrandMark !== 'none' ? (
                  <CoBrandMark mark={layout.coBrandMark} toneColor={palette.text} subColor={palette.subtext} compact={size === 'sm'} />
                ) : (
                  <span className={size === 'sm' ? 'text-[11px] font-bold tracking-tight leading-none' : 'text-[18px] sm:text-[20px] font-bold tracking-tight leading-none'} style={{ color: palette.text }}>
                    {productTitle}
                  </span>
                )}
              </div>
            )}

            {layout.productPosition === 'center-left' && (
              <div className="flex-1 pl-1.5">
                {layout.coBrandMark && layout.coBrandMark !== 'none' ? (
                  <CoBrandMark mark={layout.coBrandMark} toneColor={palette.text} subColor={palette.subtext} compact={size === 'sm'} />
                ) : (
                  <span className={size === 'sm' ? 'text-[10.5px] font-bold tracking-tight leading-none' : 'text-[16px] sm:text-[18px] font-bold tracking-tight leading-none'} style={{ color: palette.text }}>
                    {productTitle}
                  </span>
                )}
              </div>
            )}

            {layout.contactlessPosition === 'mid-right' && (
              <ContactlessIcon color={palette.contactlessColor || palette.subtext} compact={size === 'sm'} />
            )}
          </div>

          {/* Optional Overlay Zone (masked last 4 / informational) — kept ultra-clean */}
          {(overlayMode === 'front_masked_last4' || overlayMode === 'informational') && (
            <div className="flex items-center justify-between gap-2 pb-0.5">
              {displayLast4 ? (
                <span
                  className={size === 'sm' ? 'text-[8.5px] tracking-[0.18em] font-medium tabular-nums' : 'text-[11px] sm:text-[12px] tracking-[0.22em] font-medium tabular-nums'}
                  style={{ color: palette.text, opacity: 0.88 }}
                >
                  •••• {displayLast4}
                </span>
              ) : (
                <span />
              )}
              {overlayMode === 'informational' && displayHolder && (
                <span
                  className={size === 'sm' ? 'text-[6.5px] font-semibold tracking-[0.12em] truncate max-w-[55%]' : 'text-[8.5px] font-semibold tracking-[0.14em] truncate max-w-[55%]'}
                  style={{ color: palette.subtext }}
                >
                  {displayHolder}
                </span>
              )}
            </div>
          )}

          {/* Bottom Zone: Product wordmark (if bottom-left) + Network Emblem */}
          <div className="flex items-end justify-between gap-1.5">
            <div className="min-w-0">
              {layout.productPosition === 'bottom-left' && (
                <div className="flex flex-col leading-tight">
                  {layout.coBrandMark && layout.coBrandMark !== 'none' ? (
                    <CoBrandMark mark={layout.coBrandMark} toneColor={palette.text} subColor={palette.subtext} compact={size === 'sm'} />
                  ) : (
                    <span className={size === 'sm' ? 'text-[10px] font-bold tracking-tight truncate' : 'text-[15px] sm:text-[17px] font-bold tracking-tight truncate'} style={{ color: palette.text }}>
                      {productTitle}
                    </span>
                  )}
                  {layout.tierWordmark && layout.productPosition === 'bottom-left' && design.network !== 'rupay' && (
                    <span className={size === 'sm' ? 'text-[6px] font-semibold uppercase tracking-[0.12em]' : 'text-[8px] font-semibold uppercase tracking-[0.16em]'} style={{ color: palette.subtext }}>
                      {layout.tierWordmark}
                    </span>
                  )}
                </div>
              )}
              {layout.issuerPosition === 'bottom-left' && (
                <IssuerLockup
                  emblem={layout.issuerEmblem}
                  issuerName={issuerLabel}
                  color={palette.text}
                  subColor={palette.subtext}
                  compact={size === 'sm'}
                />
              )}
              {layout.networkPosition === 'bottom-left' && (
                <NetworkMark network={design.network} tone={layout.networkTone} tierWordmark={layout.tierWordmark} compact={size === 'sm'} />
              )}
            </div>

            <div className="shrink-0 flex items-end justify-end">
              {layout.networkPosition === 'bottom-right' && (
                <NetworkMark network={design.network} tone={layout.networkTone} tierWordmark={layout.tierWordmark} compact={size === 'sm'} />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Layer 4: Authentic VERTICAL Physical Card Face (e.g. PhonePe SBI Select Black / Purple) */}
      {!minimal && !hasSafeCustom && isVert && (
        <div className="relative z-10 w-full h-full p-[7.5%] flex flex-col justify-between items-stretch overflow-hidden">
          <div className="flex items-center justify-between gap-1">
            <IssuerLockup
              emblem={layout.issuerEmblem}
              issuerName={issuerLabel}
              color={palette.text}
              subColor={palette.subtext}
              compact
            />
            <ContactlessIcon color={palette.contactlessColor || palette.subtext} compact className="shrink-0" />
          </div>

          <div className="my-auto flex flex-col items-start gap-2 min-w-0">
            {layout.chipPosition !== 'none' && <ChipSvg finish={palette.chipFinish} compact />}
            <div className="pt-0.5 min-w-0 max-w-full">
              {layout.coBrandMark && layout.coBrandMark !== 'none' ? (
                <CoBrandMark mark={layout.coBrandMark} toneColor={palette.text} subColor={palette.subtext} isVert />
              ) : null}
              <div className="text-[9px] font-bold tracking-[0.05em] mt-1 leading-tight break-words" style={{ color: palette.text }}>
                {productTitle}
              </div>
              {layout.tierWordmark && (
                <div className="text-[7px] font-semibold uppercase tracking-[0.14em]" style={{ color: palette.subtext }}>
                  {layout.tierWordmark}
                </div>
              )}
            </div>
          </div>

          {(overlayMode === 'front_masked_last4' || overlayMode === 'informational') && displayLast4 && (
            <div className="text-[8.5px] tracking-[0.16em] font-medium tabular-nums mb-1" style={{ color: palette.text, opacity: 0.9 }}>
              •••• {displayLast4}
            </div>
          )}

          <div className="flex items-end justify-end">
            <NetworkMark network={design.network} tone={layout.networkTone} tierWordmark={layout.tierWordmark} compact />
          </div>
        </div>
      )}

      {/* Layer 5: Optional clean overlay badge when custom uploaded artwork uses masked last4 */}
      {!minimal && hasSafeCustom && (overlayMode === 'front_masked_last4' || overlayMode === 'informational') && displayLast4 && (
        <div
          className="absolute bottom-2.5 left-3.5 z-10 px-2 py-0.5 rounded bg-black/55 backdrop-blur-sm text-[11px] font-medium tracking-[0.2em] text-white tabular-nums"
        >
          •••• {displayLast4}
        </div>
      )}
    </div>
  );

  // Fit vertical cards upright on a sleek ISO horizontal stage when embedded in horizontal grids
  if (isVert && fitInHorizontalFrame) {
    return (
      <div
        className={`relative w-full aspect-[1.586/1] flex items-center justify-center overflow-hidden ${radiusClass} ${className}`}
        style={{
          background:
            design.id.includes('black')
              ? 'radial-gradient(circle at 50% 45%, #231e30 0%, #0d0d11 100%)'
              : 'radial-gradient(circle at 50% 45%, #4a1f73 0%, #170a28 100%)',
          border: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <div className="h-[88%] aspect-[1/1.586]">{cardInner}</div>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full ${isVert ? 'aspect-[1/1.586]' : 'aspect-[1.586/1]'} ${className}`}
    >
      {cardInner}
    </div>
  );
};

export default CardArtworkRenderer;
