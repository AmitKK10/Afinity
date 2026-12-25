import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  WalletCards,
  TrendingUp,
  CreditCard,
  ArrowLeftRight,
  Plus,
} from 'lucide-react';
import { cn } from '../../utils/cn';

interface BottomNavProps {
  onQuickUpdateClick: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ onQuickUpdateClick }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = [
    { key: 'home', label: 'Home', path: '/', icon: LayoutDashboard, matchPaths: ['/', '/dashboard', '/home'] },
    { key: 'accounts', label: 'Accounts', path: '/accounts', icon: WalletCards, matchPaths: ['/accounts', '/banks', '/cash', '/cash-denominations', '/wallets', '/khatabook', '/dues-receivables'] },
    { key: 'update', label: 'Update', path: '#', icon: Plus, isAction: true, matchPaths: [] },
    { key: 'investments', label: 'Invest', path: '/investments', icon: TrendingUp, matchPaths: ['/investments', '/portfolio', '/ipo', '/ipo-tracker'] },
    { key: 'credit', label: 'Credit', path: '/credit', icon: CreditCard, matchPaths: ['/credit', '/credit-cards', '/creditcards'] },
    { key: 'cashflow', label: 'Cashflow', path: '/cashflow', icon: ArrowLeftRight, matchPaths: ['/cashflow', '/cashflow/upcoming', '/cashflow/analytics'] },
  ];

  return (
    <nav
      id="afinity-bottom-nav"
      aria-label="Primary mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 backdrop-blur-xl border-t px-1 pt-1 pb-safe select-none"
      style={{
        backgroundColor: 'var(--color-bg-header)',
        borderTopColor: 'var(--color-border-default)',
      }}
    >
      <div className="grid grid-cols-6 w-full max-w-lg mx-auto items-end">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isAction = item.isAction;
          const isActive = !isAction && item.matchPaths.includes(location.pathname);

          if (isAction) {
            return (
              <div key={item.key} className="w-full min-w-0 flex flex-col items-center justify-center -mt-3 mb-0.5">
                <button
                  type="button"
                  id="bottom-nav-quick-update-btn"
                  onClick={() => {
                    window.dispatchEvent(new CustomEvent('afinity-close-search'));
                    onQuickUpdateClick();
                  }}
                  aria-label="Quick Update Financials"
                  className="af-btn-primary w-11 h-11 rounded-2xl flex items-center justify-center shadow-lg cursor-pointer shrink-0"
                >
                  <Plus className="w-5 h-5 stroke-[2.6]" />
                </button>
                <span
                  className="text-[10px] font-semibold mt-0.5 font-heading leading-tight truncate w-full text-center"
                  style={{ color: 'var(--color-accent-primary)' }}
                >
                  Update
                </span>
              </div>
            );
          }

          return (
            <button
              key={item.key}
              type="button"
              id={`bottom-nav-${item.key}`}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                window.dispatchEvent(new CustomEvent('afinity-close-search'));
                navigate(item.path);
              }}
              className={cn(
                'relative w-full min-w-0 min-h-[44px] flex flex-col items-center justify-center py-1 px-0.5 rounded-xl transition-colors cursor-pointer select-none text-center',
                isActive ? 'font-semibold' : 'opacity-75 hover:opacity-100'
              )}
              style={{
                color: isActive ? 'var(--color-accent-primary-hover)' : 'var(--color-text-secondary)',
              }}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0.5 left-1/2 -translate-x-1/2 w-5 h-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--color-accent-primary)' }}
                />
              )}
              <Icon className={cn('w-[19px] h-[19px] shrink-0 transition-transform', isActive && 'scale-105 stroke-[2.25]')} />
              <span className="text-[10px] mt-1 tracking-tight font-heading leading-none truncate w-full text-center">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
