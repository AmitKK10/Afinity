/**
 * Bespoke Physical Credit Card Surface Artwork (CC 01)
 * Pure SVG/CSS vector artwork tuned individually per product patternId.
 * Theme-independent: physical card colors never shift with Afinity's UI theme.
 */

import React, { useId } from 'react';
import type { CardColorPalette, CardPatternId, CardSurfaceFinish } from '../../features/credit-card-artwork/types';

interface CardSurfaceArtworkProps {
  patternId: CardPatternId;
  palette: CardColorPalette;
  finish: CardSurfaceFinish;
  orientation: 'horizontal' | 'vertical';
}

export const CardSurfaceArtwork: React.FC<CardSurfaceArtworkProps> = ({
  patternId,
  palette,
  finish,
  orientation,
}) => {
  const uid = useId().replace(/:/g, '');
  const isVert = orientation === 'vertical';
  const vb = isVert ? '0 0 270 428' : '0 0 428 270';
  const W = isVert ? 270 : 428;
  const H = isVert ? 428 : 270;

  const baseAngle = palette.gradientAngle || (isVert ? '160deg' : '135deg');
  const baseBg = palette.tertiary
    ? `linear-gradient(${baseAngle}, ${palette.base} 0%, ${palette.secondary} 52%, ${palette.tertiary} 100%)`
    : `linear-gradient(${baseAngle}, ${palette.base} 0%, ${palette.secondary} 100%)`;

  const renderPattern = () => {
    switch (patternId) {
      case 'amazon_pay_matte':
        return (
          <>
            <defs>
              <radialGradient id={`ap-glow-${uid}`} cx="78%" cy="35%" r="65%">
                <stop offset="0%" stopColor="#2e3239" stopOpacity="0.65" />
                <stop offset="55%" stopColor="#191b1f" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#090a0c" stopOpacity="0.7" />
              </radialGradient>
              <linearGradient id={`ap-band-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.06" />
                <stop offset="45%" stopColor="#ffffff" stopOpacity="0.01" />
                <stop offset="100%" stopColor="#ff9900" stopOpacity="0.05" />
              </linearGradient>
              <pattern id={`ap-micro-${uid}`} width="6" height="6" patternUnits="userSpaceOnUse">
                <rect width="6" height="6" fill="transparent" />
                <circle cx="1.5" cy="1.5" r="0.45" fill="#ffffff" fillOpacity="0.03" />
                <circle cx="4.5" cy="4.5" r="0.45" fill="#000000" fillOpacity="0.18" />
              </pattern>
            </defs>
            <rect width={W} height={H} fill={`url(#ap-glow-${uid})`} />
            <rect width={W} height={H} fill={`url(#ap-micro-${uid})`} />
            {/* Signature matte charcoal oblique facet across lower right */}
            <path d="M 165 270 L 428 115 L 428 270 Z" fill="#101215" fillOpacity="0.55" />
            <path d="M 0 0 L 290 0 L 120 270 L 0 270 Z" fill={`url(#ap-band-${uid})`} />
            {/* Subtle brushed metallic hairline */}
            <line x1="0" y1="196" x2="428" y2="62" stroke="#ffffff" strokeOpacity="0.05" strokeWidth="1" />
            {/* Large tonal watermark smile curve in dark charcoal */}
            <path
              d="M 178 192 Q 275 232 372 178"
              fill="none"
              stroke="#ff9900"
              strokeOpacity="0.18"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <path
              d="M 358 175 L 376 176 L 368 193"
              fill="none"
              stroke="#ff9900"
              strokeOpacity="0.18"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        );

      case 'amazon_pay_classic':
        return (
          <>
            <defs>
              <linearGradient id={`apc-s-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#323842" stopOpacity="0.55" />
                <stop offset="50%" stopColor="#14171c" stopOpacity="0.1" />
                <stop offset="100%" stopColor="#ff9900" stopOpacity="0.12" />
              </linearGradient>
            </defs>
            <rect width={W} height={H} fill={`url(#apc-s-${uid})`} />
            <path d="M -20 230 L 450 40 L 450 88 L -20 278 Z" fill="#ffffff" fillOpacity="0.045" />
            <path d="M 240 270 L 428 155 L 428 270 Z" fill="#ff9900" fillOpacity="0.08" />
          </>
        );

      case 'swiggy_fine_lines':
        return (
          <>
            <defs>
              <radialGradient id={`sw-org-${uid}`} cx="12%" cy="18%" r="72%">
                <stop offset="0%" stopColor="#ff6a1a" stopOpacity="0.98" />
                <stop offset="44%" stopColor="#f14c22" stopOpacity="0.82" />
                <stop offset="78%" stopColor="#7a2a8f" stopOpacity="0.0" />
              </radialGradient>
              <radialGradient id={`sw-blu-${uid}`} cx="96%" cy="94%" r="78%">
                <stop offset="0%" stopColor="#1e3a9a" stopOpacity="0.98" />
                <stop offset="46%" stopColor="#4f2282" stopOpacity="0.88" />
                <stop offset="85%" stopColor="#9c2c6c" stopOpacity="0.0" />
              </radialGradient>
            </defs>
            <rect width={W} height={H} fill="#6c2a8a" />
            <rect width={W} height={H} fill={`url(#sw-org-${uid})`} />
            <rect width={W} height={H} fill={`url(#sw-blu-${uid})`} />
            {/* Iconic Swiggy HDFC ultra-fine radiating wave lines */}
            <g fill="none" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="0.9">
              {Array.from({ length: 18 }).map((_, i) => {
                const r = 72 + i * 19;
                return (
                  <path
                    key={i}
                    d={`M ${-25 + i * 8} ${H + 18} Q ${W * 0.48} ${H - r * 0.72} ${W + 28} ${H * 0.14 - i * 6 + r * 0.18}`}
                  />
                );
              })}
            </g>
            {/* Secondary warm amber fine arcs top-left */}
            <g fill="none" stroke="#ffd29d" strokeOpacity="0.18" strokeWidth="0.8">
              {Array.from({ length: 10 }).map((_, i) => (
                <circle key={i} cx="26" cy="22" r={42 + i * 24} />
              ))}
            </g>
          </>
        );

      case 'sapphiro_facets':
      case 'sapphiro_rupay_prisms':
      case 'sapphiro_amex_cobalt': {
        const isRupay = patternId === 'sapphiro_rupay_prisms';
        const isAmex = patternId === 'sapphiro_amex_cobalt';
        const f1 = isRupay ? '#38bdf8' : isAmex ? '#3b82f6' : '#60a5fa';
        const f2 = isRupay ? '#0ea5e9' : isAmex ? '#1d4ed8' : '#2563eb';
        const f3 = isRupay ? '#0284c7' : isAmex ? '#1e3a8a' : '#1e40af';
        return (
          <>
            <defs>
              <radialGradient id={`sap-r-${uid}`} cx="78%" cy="42%" r="65%">
                <stop offset="0%" stopColor={f1} stopOpacity="0.48" />
                <stop offset="100%" stopColor="#051329" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width={W} height={H} fill={`url(#sap-r-${uid})`} />
            {/* Crystalline sapphire prism facets */}
            <polygon points="210,0 355,0 285,112" fill={f1} fillOpacity="0.26" />
            <polygon points="355,0 428,0 428,125 285,112" fill={f2} fillOpacity="0.34" />
            <polygon points="285,112 428,125 362,226" fill={f1} fillOpacity="0.22" />
            <polygon points="285,112 362,226 226,204" fill={f3} fillOpacity="0.42" />
            <polygon points="210,0 285,112 162,92" fill="#e0f2fe" fillOpacity="0.11" />
            <polygon points="162,92 285,112 226,204" fill={f2} fillOpacity="0.2" />
            <polygon points="226,204 362,226 300,270 185,270" fill={f1} fillOpacity="0.18" />
            <polygon points="362,226 428,125 428,270 300,270" fill="#0c4a6e" fillOpacity="0.45" />
            <polygon points="0,190 162,92 185,270 0,270" fill="#082f49" fillOpacity="0.28" />
            {/* Crisp specular facet edges */}
            <g stroke="#bae6fd" strokeOpacity="0.28" strokeWidth="0.7" fill="none">
              <polyline points="210,0 285,112 428,125" />
              <polyline points="355,0 285,112 226,204 362,226 428,125" />
              <line x1="162" y1="92" x2="285" y2="112" />
              <line x1="226" y1="204" x2="300" y2="270" />
            </g>
          </>
        );
      }

      case 'coral_planet_orbit':
        return (
          <>
            <defs>
              <radialGradient id={`cor-orb-${uid}`} cx="78%" cy="62%" r="48%">
                <stop offset="0%" stopColor="#ff7a45" stopOpacity="0.95" />
                <stop offset="48%" stopColor="#ea4d2b" stopOpacity="0.65" />
                <stop offset="78%" stopColor="#9b1c26" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#0e1c36" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width={W} height={H} fill={`url(#cor-orb-${uid})`} />
            {/* Sweeping orbital rings */}
            <g fill="none" stroke="#ff9c6e" strokeOpacity="0.32">
              <ellipse cx="348" cy="180" rx="145" ry="42" transform="rotate(-24 348 180)" strokeWidth="1.2" />
              <ellipse cx="348" cy="180" rx="178" ry="54" transform="rotate(-24 348 180)" strokeWidth="0.8" />
              <ellipse cx="348" cy="180" rx="112" ry="30" transform="rotate(-24 348 180)" strokeWidth="0.9" />
            </g>
            <circle cx="332" cy="166" r="68" fill="#ff6f42" fillOpacity="0.22" />
            <circle cx="332" cy="166" r="46" fill="#ff8f66" fillOpacity="0.26" />
          </>
        );

      case 'rubyx_facets':
        return (
          <>
            <polygon points="180,0 428,0 428,150 265,128" fill="#be123c" fillOpacity="0.35" />
            <polygon points="265,128 428,150 428,270 295,270" fill="#881337" fillOpacity="0.5" />
            <polygon points="180,0 265,128 118,270 0,270 0,130" fill="#4c0519" fillOpacity="0.4" />
            <polygon points="265,128 345,28 428,118" fill="#fb7185" fillOpacity="0.18" />
            <g stroke="#fda4af" strokeOpacity="0.25" strokeWidth="0.8" fill="none">
              <polyline points="180,0 265,128 428,150" />
              <line x1="265" y1="128" x2="118" y2="270" />
              <line x1="265" y1="128" x2="295" y2="270" />
              <line x1="345" y1="28" x2="265" y2="128" />
            </g>
          </>
        );

      case 'icici_hpcl_ribbon':
        return (
          <>
            <path d="M 190 0 L 295 0 L 145 270 L 40 270 Z" fill="#dc2626" fillOpacity="0.65" />
            <path d="M 295 0 L 336 0 L 186 270 L 145 270 Z" fill="#f8fafc" fillOpacity="0.28" />
            <path d="M 336 0 L 428 0 L 428 270 L 186 270 Z" fill="#1e3a8a" fillOpacity="0.38" />
          </>
        );

      case 'sbi_cashback_yellow_arc':
        return (
          <>
            <defs>
              <radialGradient id={`sbic-g-${uid}`} cx="85%" cy="18%" r="70%">
                <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#0b2563" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width={W} height={H} fill={`url(#sbic-g-${uid})`} />
            {/* Iconic bold yellow-gold sweeping curve & accent disc */}
            <path d="M 255 270 Q 262 118 428 84 L 428 270 Z" fill="#ffd21f" fillOpacity="0.96" />
            <path d="M 296 270 Q 308 158 428 134 L 428 270 Z" fill="#f59e0b" fillOpacity="0.52" />
            <circle cx="316" cy="84" r="34" fill="#ffe066" fillOpacity="0.92" />
            <path d="M 0 218 Q 160 198 295 270 L 0 270 Z" fill="#0d47a1" fillOpacity="0.45" />
            {/* Crisp diagonal light sweep */}
            <line x1="215" y1="0" x2="368" y2="270" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="1" />
          </>
        );

      case 'sbi_cashback_silver_gen1':
        return (
          <>
            <defs>
              <linearGradient id={`sbis-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#e2e8f0" stopOpacity="0.95" />
                <stop offset="48%" stopColor="#cbd5e1" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.95" />
              </linearGradient>
            </defs>
            <rect width={W} height={H} fill={`url(#sbis-${uid})`} />
            <path d="M 250 0 L 428 0 L 428 270 L 145 270 Z" fill="#6366f1" fillOpacity="0.14" />
            <path d="M 298 0 L 428 0 L 428 165 Z" fill="#38bdf8" fillOpacity="0.18" />
            <path d="M 0 185 Q 190 130 428 210 L 428 270 L 0 270 Z" fill="#475569" fillOpacity="0.1" />
          </>
        );

      case 'sbi_simplyclick_grid':
        return (
          <>
            <defs>
              <pattern id={`sclick-${uid}`} width="22" height="22" patternUnits="userSpaceOnUse">
                <path d="M 22 0 L 0 0 0 22" fill="none" stroke="#93c5fd" strokeOpacity="0.13" strokeWidth="0.7" />
              </pattern>
            </defs>
            <rect width={W} height={H} fill={`url(#sclick-${uid})`} />
            <path d="M 235 0 L 428 0 L 428 210 Z" fill="#06b6d4" fillOpacity="0.2" />
            <polygon points="300,115 390,72 346,162 332,132" fill="#38bdf8" fillOpacity="0.45" />
            <line x1="160" y1="270" x2="388" y2="74" stroke="#67e8f9" strokeOpacity="0.32" strokeWidth="1.2" />
          </>
        );

      case 'phonepe_select_black_vert':
        return (
          <>
            <defs>
              <linearGradient id={`ppb-v-${uid}`} x1="0" y1="0" x2="0.8" y2="1">
                <stop offset="0%" stopColor="#1d1c24" stopOpacity="0.98" />
                <stop offset="60%" stopColor="#0e0e13" stopOpacity="0.99" />
                <stop offset="100%" stopColor="#2c1654" stopOpacity="0.95" />
              </linearGradient>
            </defs>
            <rect width={W} height={H} fill={`url(#ppb-v-${uid})`} />
            {/* Vertical metallic satin ribbons */}
            <path d="M 162 0 L 222 0 L 146 428 L 86 428 Z" fill="#5f259f" fillOpacity="0.24" />
            <path d="M 0 278 Q 135 232 270 296 L 270 428 L 0 428 Z" fill="#5f259f" fillOpacity="0.28" />
            <line x1="0" y1="278" x2="270" y2="215" stroke="#a78bfa" strokeOpacity="0.26" strokeWidth="1.1" />
            <line x1="36" y1="0" x2="36" y2="428" stroke="#ffffff" strokeOpacity="0.06" strokeWidth="1" />
          </>
        );

      case 'phonepe_purple_vert':
        return (
          <>
            <defs>
              <radialGradient id={`ppp-v-${uid}`} cx="50%" cy="32%" r="68%">
                <stop offset="0%" stopColor="#8b3dff" stopOpacity="0.55" />
                <stop offset="65%" stopColor="#4c1d95" stopOpacity="0.15" />
                <stop offset="100%" stopColor="#240a40" stopOpacity="0.6" />
              </radialGradient>
            </defs>
            <rect width={W} height={H} fill={`url(#ppp-v-${uid})`} />
            <circle cx="220" cy="110" r="128" fill="#c084fc" fillOpacity="0.16" />
            <path d="M 0 318 Q 135 248 270 302 L 270 428 L 0 428 Z" fill="#a855f7" fillOpacity="0.26" />
            <path d="M 0 338 Q 135 276 270 326" fill="none" stroke="#f3e8ff" strokeOpacity="0.28" strokeWidth="1" />
          </>
        );

      case 'hdfc_moneyback_plus_geo':
        return (
          <>
            <defs>
              <pattern id={`mb-dots-${uid}`} width="14" height="14" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="0.9" fill="#93c5fd" fillOpacity="0.16" />
              </pattern>
            </defs>
            <rect width={W} height={H} fill={`url(#mb-dots-${uid})`} />
            {/* Signature HDFC crimson & royal-blue geometric blocks */}
            <polygon points="248,0 428,0 428,155 298,92" fill="#d9232d" fillOpacity="0.88" />
            <polygon points="298,92 428,155 428,270 250,270" fill="#1d4ed8" fillOpacity="0.62" />
            <polygon points="200,270 340,140 388,270" fill="#ef4444" fillOpacity="0.32" />
            <polygon points="0,196 150,270 0,270" fill="#d9232d" fillOpacity="0.45" />
            <line x1="248" y1="0" x2="298" y2="92" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1" />
          </>
        );

      case 'hdfc_freedom_mosaic':
        return (
          <>
            <rect x="240" y="18" width="76" height="76" rx="10" fill="#ef4444" fillOpacity="0.58" />
            <rect x="328" y="42" width="78" height="78" rx="10" fill="#f59e0b" fillOpacity="0.48" />
            <rect x="278" y="112" width="84" height="84" rx="10" fill="#06b6d4" fillOpacity="0.48" />
            <rect x="352" y="168" width="66" height="66" rx="10" fill="#10b981" fillOpacity="0.4" />
            <rect x="184" y="176" width="76" height="76" rx="10" fill="#3b82f6" fillOpacity="0.38" />
          </>
        );

      case 'hdfc_tata_neu_infinity_wave':
      case 'hdfc_tata_neu_plus_arc': {
        const isInf = patternId === 'hdfc_tata_neu_infinity_wave';
        return (
          <>
            <defs>
              <radialGradient id={`tn-g-${uid}`} cx="80%" cy="22%" r="72%">
                <stop offset="0%" stopColor={isInf ? '#c026d3' : '#22d3ee'} stopOpacity="0.55" />
                <stop offset="55%" stopColor={isInf ? '#4c1d95' : '#6d28d9'} stopOpacity="0.2" />
                <stop offset="100%" stopColor="#0f0720" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width={W} height={H} fill={`url(#tn-g-${uid})`} />
            <path
              d="M -20 220 C 120 130, 260 255, 448 88"
              fill="none"
              stroke={isInf ? '#e879f9' : '#38bdf8'}
              strokeOpacity="0.65"
              strokeWidth="12"
            />
            <path
              d="M -20 238 C 120 148, 260 273, 448 106"
              fill="none"
              stroke={isInf ? '#38bdf8' : '#f472b6'}
              strokeOpacity="0.45"
              strokeWidth="4"
            />
            <path
              d="M 110 270 C 210 175, 315 215, 448 165"
              fill="none"
              stroke="#fbbf24"
              strokeOpacity={isInf ? '0.45' : '0.28'}
              strokeWidth="2.5"
            />
          </>
        );
      }

      case 'hdfc_millennia_prism':
        return (
          <>
            <polygon points="180,270 428,48 428,270" fill="#1e40af" fillOpacity="0.42" />
            <polygon points="270,0 428,0 428,155" fill="#dc2626" fillOpacity="0.42" />
            <polygon points="240,145 368,36 428,195" fill="#38bdf8" fillOpacity="0.18" />
          </>
        );

      case 'hdfc_regalia_gold_crest':
        return (
          <>
            <rect x="14" y="14" width="400" height="242" rx="14" fill="none" stroke="#eab308" strokeOpacity="0.45" strokeWidth="1.2" />
            <path d="M 280 0 Q 345 128 428 210 L 428 0 Z" fill="#ca8a04" fillOpacity="0.24" />
            <circle cx="348" cy="118" r="76" fill="none" stroke="#fde047" strokeOpacity="0.22" strokeWidth="1" />
            <circle cx="348" cy="118" r="56" fill="none" stroke="#fde047" strokeOpacity="0.16" strokeWidth="0.8" />
          </>
        );

      case 'hdfc_infinia_brushed':
      case 'hdfc_diners_black_metal':
      case 'sbi_aurum_metal':
      case 'yes_marquee_brushed':
      case 'onecard_metal_minimal':
        return (
          <>
            <defs>
              <linearGradient id={`met-s-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.12" />
                <stop offset="32%" stopColor="#ffffff" stopOpacity="0.02" />
                <stop offset="68%" stopColor={palette.accent} stopOpacity="0.14" />
                <stop offset="100%" stopColor="#000000" stopOpacity="0.25" />
              </linearGradient>
              <pattern id={`met-l-${uid}`} width="428" height="3" patternUnits="userSpaceOnUse">
                <line x1="0" y1="0" x2="428" y2="0" stroke="#ffffff" strokeOpacity="0.035" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width={W} height={H} fill={`url(#met-l-${uid})`} />
            <rect width={W} height={H} fill={`url(#met-s-${uid})`} />
            <rect
              x="12"
              y="12"
              width={W - 24}
              height={H - 24}
              rx="12"
              fill="none"
              stroke={palette.accent}
              strokeOpacity="0.34"
              strokeWidth="0.9"
            />
          </>
        );

      case 'bandhan_ignite_rays':
        return (
          <>
            <g fill="#f97316" fillOpacity="0.28">
              <polygon points="390,270 180,0 245,0" />
              <polygon points="390,270 280,0 352,0" />
              <polygon points="390,270 390,0 428,0 428,110" />
            </g>
            <circle cx="385" cy="238" r="88" fill="#fb923c" fillOpacity="0.3" />
            <circle cx="385" cy="238" r="52" fill="#fde047" fillOpacity="0.22" />
          </>
        );

      case 'yes_finbooster_bars':
        return (
          <>
            <defs>
              <pattern id={`yfb-g-${uid}`} width="24" height="24" patternUnits="userSpaceOnUse">
                <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#38bdf8" strokeOpacity="0.09" strokeWidth="0.7" />
              </pattern>
            </defs>
            <rect width={W} height={H} fill={`url(#yfb-g-${uid})`} />
            <rect x="248" y="185" width="26" height="85" rx="4" fill="#0ea5e9" fillOpacity="0.45" />
            <rect x="286" y="148" width="26" height="122" rx="4" fill="#14b8a6" fillOpacity="0.58" />
            <rect x="324" y="106" width="26" height="164" rx="4" fill="#10b981" fillOpacity="0.68" />
            <rect x="362" y="64" width="26" height="206" rx="4" fill="#fbbf24" fillOpacity="0.74" />
            <polyline points="248,170 299,128 337,88 386,42" fill="none" stroke="#fef08a" strokeOpacity="0.55" strokeWidth="2" />
          </>
        );

      case 'rbl_savemax_shield':
        return (
          <>
            <path d="M 332 42 L 404 72 L 404 148 Q 404 202 332 232 Q 260 202 260 148 L 260 72 Z" fill="#10b981" fillOpacity="0.22" stroke="#34d399" strokeOpacity="0.45" strokeWidth="1.2" />
            <path d="M 332 68 L 382 88 L 382 142 Q 382 182 332 204 Q 282 182 282 142 L 282 88 Z" fill="#0d9488" fillOpacity="0.26" />
          </>
        );

      case 'axis_rewards_chevron':
      case 'axis_magnus_burgundy':
      case 'axis_select_lines':
        return (
          <>
            <g fill="none" stroke={palette.accent} strokeOpacity="0.32" strokeWidth="2">
              <polyline points="255,0 355,135 255,270" />
              <polyline points="295,0 395,135 295,270" />
              <polyline points="335,0 435,135 335,270" />
            </g>
            <polygon points="315,0 428,0 428,270 315,270 400,135" fill="#ffffff" fillOpacity="0.06" />
          </>
        );

      case 'axis_flipkart_split':
        return (
          <>
            <path d="M 220 0 L 428 0 L 428 270 L 145 270 Z" fill="#facc15" fillOpacity="0.22" />
            <path d="M 268 0 L 428 0 L 428 190 L 210 190 Z" fill="#0284c7" fillOpacity="0.35" />
          </>
        );

      case 'axis_airtel_wave':
        return (
          <>
            <path d="M 0 182 Q 170 96 428 188 L 428 270 L 0 270 Z" fill="#dc2626" fillOpacity="0.45" />
            <path d="M 0 208 Q 170 132 428 214 L 428 270 L 0 270 Z" fill="#991b1b" fillOpacity="0.58" />
          </>
        );

      case 'kotak_811_slash':
        return (
          <>
            <polygon points="225,0 428,0 428,270 130,270" fill="#dc2626" fillOpacity="0.88" />
            <polygon points="205,0 232,0 136,270 110,270" fill="#ffffff" fillOpacity="0.7" />
          </>
        );

      case 'pnb_rupay_maroon_frame':
        return (
          <>
            <rect x="13" y="13" width="402" height="244" rx="14" fill="none" stroke="#f59e0b" strokeOpacity="0.62" strokeWidth="1.5" />
            <rect x="20" y="20" width="388" height="230" rx="10" fill="none" stroke="#fde047" strokeOpacity="0.24" strokeWidth="0.7" />
            <circle cx="348" cy="135" r="78" fill="#fbbf24" fillOpacity="0.09" />
          </>
        );

      case 'roarbank_volt_slash':
        return (
          <>
            <polygon points="270,0 330,0 190,270 130,270" fill="#b8f500" fillOpacity="0.82" />
            <polygon points="342,0 364,0 224,270 202,270" fill="#b8f500" fillOpacity="0.28" />
          </>
        );

      case 'sbm_zet_shard':
        return (
          <>
            <polygon points="270,18 408,118 320,252 214,164" fill="#22d3ee" fillOpacity="0.25" />
            <polygon points="320,252 408,118 428,225" fill="#8b5cf6" fillOpacity="0.34" />
            <polyline points="270,18 408,118 320,252 214,164 270,18" fill="none" stroke="#67e8f9" strokeOpacity="0.4" strokeWidth="0.9" />
          </>
        );

      case 'federal_scapia_wave':
        return (
          <>
            <path d="M -10 175 Q 150 92 270 190 T 450 130 L 450 270 L -10 270 Z" fill="#fb923c" fillOpacity="0.45" />
            <path d="M -10 212 Q 160 138 290 218 T 450 185 L 450 270 L -10 270 Z" fill="#f97316" fillOpacity="0.58" />
          </>
        );

      case 'amex_platinum_centurion':
      case 'amex_platinum_travel':
      case 'amex_mrcc_gold_frame':
      case 'amex_gold_charge':
      case 'amex_smartearn_navy':
        return (
          <>
            <rect x="14" y="14" width="400" height="242" rx="10" fill="none" stroke={palette.accent} strokeOpacity="0.65" strokeWidth="2.5" />
            <rect x="22" y="22" width="384" height="226" rx="7" fill="none" stroke={palette.accent} strokeOpacity="0.32" strokeWidth="0.9" />
            <circle cx="214" cy="135" r="72" fill="none" stroke={palette.accent} strokeOpacity="0.16" strokeWidth="1.2" />
            <circle cx="214" cy="135" r="56" fill="none" stroke={palette.accent} strokeOpacity="0.12" strokeWidth="0.8" />
          </>
        );

      case 'priority_pass_gold_line':
        return (
          <>
            <line x1="0" y1="68" x2="428" y2="68" stroke="#d4af37" strokeOpacity="0.5" strokeWidth="1" />
            <path d="M 270 270 L 428 112 L 428 270 Z" fill="#d4af37" fillOpacity="0.14" />
          </>
        );

      case 'fi_debit_emerald':
        return (
          <>
            <circle cx="348" cy="112" r="96" fill="#34d399" fillOpacity="0.22" />
            <circle cx="390" cy="212" r="72" fill="#0d9488" fillOpacity="0.3" />
          </>
        );

      case 'generic_clean':
        return (
          <>
            <path d="M 210 270 L 428 85 L 428 270 Z" fill="#ffffff" fillOpacity="0.04" />
            <line x1="0" y1="210" x2="428" y2="65" stroke="#ffffff" strokeOpacity="0.06" strokeWidth="1" />
          </>
        );

      default:
        // Elegant product-accented geometric contour for remaining popular cards
        return (
          <>
            <path d={`M ${W * 0.42} ${H} Q ${W * 0.62} ${H * 0.34} ${W + 10} ${H * 0.22} L ${W + 10} ${H} Z`} fill={palette.accent} fillOpacity="0.2" />
            <path d={`M ${W * 0.56} ${H} Q ${W * 0.72} ${H * 0.52} ${W + 10} ${H * 0.42} L ${W + 10} ${H} Z`} fill="#ffffff" fillOpacity="0.06" />
            <circle cx={W * 0.84} cy={H * 0.28} r={Math.min(W, H) * 0.26} fill={palette.accent} fillOpacity="0.1" />
          </>
        );
    }
  };

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none select-none" style={{ background: baseBg }}>
      <svg
        viewBox={vb}
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        aria-hidden="true"
      >
        {renderPattern()}
      </svg>

      {/* Surface finish micro-physics layer */}
      {finish === 'gloss' && (
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(125deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.03) 38%, rgba(255,255,255,0) 60%, rgba(0,0,0,0.16) 100%)',
          }}
        />
      )}
      {finish === 'metallic' && (
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(115deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.02) 26%, rgba(255,255,255,0.11) 52%, rgba(0,0,0,0.18) 100%)',
          }}
        />
      )}
      {finish === 'brushed_metal' && (
        <div
          className="absolute inset-0"
          style={{
            background: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 1px, transparent 1px, transparent 3px), linear-gradient(135deg, rgba(255,255,255,0.12) 0%, transparent 45%, rgba(0,0,0,0.22) 100%)',
          }}
        />
      )}
      {finish === 'satin' && (
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(145deg, rgba(255,255,255,0.1) 0%, transparent 42%, rgba(0,0,0,0.14) 100%)',
          }}
        />
      )}
      {finish === 'matte' && (
        <div
          className="absolute inset-0"
          style={{
            background: 'radial-gradient(circle at 22% 18%, rgba(255,255,255,0.07) 0%, transparent 55%), linear-gradient(180deg, transparent 55%, rgba(0,0,0,0.22) 100%)',
          }}
        />
      )}
      {finish === 'carbon' && (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: 'repeating-linear-gradient(45deg, rgba(255,255,255,0.035) 0px, rgba(255,255,255,0.035) 2px, transparent 2px, transparent 6px)',
          }}
        />
      )}
    </div>
  );
};

export default CardSurfaceArtwork;
