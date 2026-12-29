import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  LayoutDashboard,
  WalletCards,
  TrendingUp,
  CreditCard,
  ArrowLeftRight,
  Plus,
} from 'lucide-react';
import { useSystemThemeSync } from '../../hooks/useSystemThemeSync';
import { useMotionConfig } from '../ui/Effects';
import {
  MOBILE_PRIMARY_NAV,
  PrimaryNavItem,
  isRouteActive,
} from '../../utils/navigationConfig';
import { preloadRouteByPath } from '../../utils/routePreload';
import { sanitizePrimaryNavDestinations } from '../../services/themeEngine';
import { cn } from '../../utils/cn';

interface BottomNavProps {
  onQuickUpdateClick: () => void;
}

const NAV_ICONS: Record<PrimaryNavItem['key'], React.FC<{ className?: string }>> = {
  home: LayoutDashboard,
  accounts: WalletCards,
  update: Plus,
  investments: TrendingUp,
  credit: CreditCard,
  cashflow: ArrowLeftRight,
};

/**
 * V3 Asymmetric Luxury Mobile Dock
 * Groups the primary ledger destinations in a refined translucent rail
 * paired with a separate sculpted Quick Update trigger anchored on the
 * ergonomic thumb-right edge. Preserves all 6 MOBILE_PRIMARY_NAV keys and IDs.
 */
export const BottomNav: React.FC<BottomNavProps> = ({ onQuickUpdateClick }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { appearance } = useSystemThemeSync();
  const { canAnimate } = useMotionConfig();

  const navStyle = appearance.navigationStyle ?? 'floating';
  const showLabels = appearance.showNavLabels !== false && navStyle !== 'compact';
  const isClassic = navStyle === 'classic';
  const isCompact = navStyle === 'compact';

  const closeSearch = () => {
    window.dispatchEvent(new CustomEvent('afinity-close-search'));
  };

  const allowedKeys = sanitizePrimaryNavDestinations(appearance.primaryNavDestinations);
  const allNavDestinations = MOBILE_PRIMARY_NAV.filter((item) => !item.isAction);
  const navDestinations = allowedKeys
    .map((key) => allNavDestinations.find((item) => item.key === key))
    .filter((item): item is PrimaryNavItem => Boolean(item));
  const actionItem = MOBILE_PRIMARY_NAV.find((item) => item.isAction);

  return (
    <nav
      id="afinity-bottom-nav"
      data-ui-v2=""
      data-nav-style={navStyle}
      aria-label="Primary mobile navigation"
      className={cn(
        'md:hidden af-nav-container select-none',
        `af-nav-${navStyle}`
      )}
    >
      <div
        className={cn(
          'flex items-center gap-1.5 min-[360px]:gap-2 mx-auto w-full min-w-0',
          isClassic
            ? 'max-w-none bg-[var(--color-bg-nav)] border-t border-[var(--color-border-default)] px-2 min-[360px]:px-2.5 pt-2 pb-[max(env(safe-area-inset-bottom,0px),0.5rem)] pointer-events-auto backdrop-blur-[var(--af-glass-blur,10px)]'
            : isCompact
            ? 'max-w-[26rem]'
            : 'max-w-[29rem]'
        )}
      >
        {/* Main Editorial Rail: 5 Primary Destinations */}
        <div
          className={cn(
            'flex-1 min-w-0 flex items-center justify-between gap-0 min-[360px]:gap-0.5',
            isClassic
              ? 'bg-transparent border-0 p-0 shadow-none'
              : 'af-nav-dock'
          )}
        >
          {navDestinations.map((item) => {
            const Icon = NAV_ICONS[item.key];
            const isActive = isRouteActive(location.pathname, item.matchPaths);

            return (
              <button
                key={item.key}
                type="button"
                id={`bottom-nav-${item.key}`}
                aria-label={item.label}
                title={item.label}
                aria-current={isActive ? 'page' : undefined}
                onPointerEnter={() => preloadRouteByPath(item.path)}
                onFocus={() => preloadRouteByPath(item.path)}
                onClick={() => {
                  closeSearch();
                  navigate(item.path);
                }}
                className={cn(
                  'relative flex-1 min-w-0 flex flex-col items-center justify-center rounded-2xl transition-colors cursor-pointer select-none text-center',
                  isCompact ? 'min-h-[42px] py-1.5' : 'min-h-[44px] min-[360px]:min-h-[48px] py-1.5 px-0.5',
                  isActive ? 'font-semibold' : 'opacity-78 hover:opacity-100'
                )}
                style={{
                  color: isActive
                    ? 'var(--color-accent-primary-hover)'
                    : 'var(--color-text-secondary)',
                }}
              >
                {isActive &&
                  (canAnimate ? (
                    <motion.span
                      layoutId="af-bottom-nav-active"
                      aria-hidden="true"
                      transition={{ type: 'spring', stiffness: 460, damping: 34, mass: 0.7 }}
                      className={cn(
                        'af-nav-active-pill absolute inset-x-0.5 inset-y-0.5 -z-0',
                        isCompact ? 'rounded-full' : 'rounded-xl'
                      )}
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'af-nav-active-pill absolute inset-x-0.5 inset-y-0.5 -z-0',
                        isCompact ? 'rounded-full' : 'rounded-xl'
                      )}
                    />
                  ))}

                <Icon
                  className={cn(
                    'relative z-10 shrink-0 transition-transform duration-150',
                    isCompact ? 'w-[18px] h-[18px]' : 'w-[18px] h-[18px]',
                    isActive ? 'stroke-[2.2]' : 'stroke-[1.75]'
                  )}
                />
                {showLabels && (
                  <span className="af-nav-label relative z-10 hidden min-[350px]:block text-[9px] min-[390px]:text-[9.5px] mt-1 tracking-[0.015em] leading-none truncate w-full text-center font-medium">
                    {item.shortLabel}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Separate Asymmetric Right-Edge Quick Update Trigger */}
        {actionItem && (
          <button
            type="button"
            id="bottom-nav-quick-update-btn"
            onClick={() => {
              closeSearch();
              onQuickUpdateClick();
            }}
            aria-label="Quick Update Financials"
            title="Quick Update Financials"
            className={cn(
              'af-btn-primary pointer-events-auto flex flex-col items-center justify-center shrink-0 cursor-pointer border',
              isCompact
                ? 'w-11 h-11 min-[360px]:w-12 min-[360px]:h-12 rounded-full'
                : isClassic
                ? 'w-11 h-11 min-[360px]:w-12 min-[360px]:h-12 rounded-xl'
                : 'w-11 h-11 min-[360px]:w-[54px] min-[360px]:h-[54px] rounded-2xl min-[360px]:rounded-[1.25rem]'
            )}
            style={{
              borderColor: 'var(--color-border-highlight)',
              boxShadow: 'var(--card-shadow-elevated)',
            }}
          >
            <Plus className="w-5 h-5 stroke-[2.4]" />
          </button>
        )}
      </div>
    </nav>
  );
};
