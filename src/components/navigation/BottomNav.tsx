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
    { key: 'home', label: 'Home', path: '/', icon: LayoutDashboard },
    { key: 'accounts', label: 'Accounts', path: '/accounts', icon: WalletCards },
    { key: 'update', label: 'Update', path: '#', icon: Plus, isAction: true },
    { key: 'investments', label: 'Invest', path: '/investments', icon: TrendingUp },
    { key: 'credit', label: 'Credit', path: '/credit', icon: CreditCard },
    { key: 'cashflow', label: 'Cashflow', path: '/cashflow', icon: ArrowLeftRight },
  ];

  return (
    <nav
      id="afinity-bottom-nav"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0a0f1e]/95 backdrop-blur-xl border-t border-slate-800/90 px-0.5 sm:px-1 py-1 pb-safe shadow-[0_-8px_30px_rgba(0,0,0,0.6)] select-none"
    >
      <div className="grid grid-cols-6 w-full max-w-lg mx-auto items-end gap-0">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isAction = item.isAction;
          const isActive = !isAction && location.pathname === item.path;

          if (isAction) {
            return (
              <div key={item.key} className="w-full min-w-0 flex flex-col items-center justify-center -mt-3.5 mb-0.5">
                <button
                  type="button"
                  id="bottom-nav-quick-update-btn"
                  onClick={() => {
                    window.dispatchEvent(new CustomEvent('afinity-close-search'));
                    onQuickUpdateClick();
                  }}
                  aria-label="Quick Update Financials"
                  className="w-10 h-10 min-[390px]:w-11 min-[390px]:h-11 rounded-full bg-gradient-to-tr from-blue-600 via-cyan-500 to-emerald-400 p-0.5 shadow-lg shadow-cyan-500/30 flex items-center justify-center transition-transform active:scale-90 hover:scale-105 cursor-pointer shrink-0"
                >
                  <div className="w-full h-full rounded-full bg-[#080d1a] flex items-center justify-center text-cyan-300 hover:text-white">
                    <Plus className="w-5 h-5 min-[390px]:w-[22px] min-[390px]:h-[22px] stroke-[2.8]" />
                  </div>
                </button>
                <span className="text-[9px] min-[380px]:text-[9.5px] min-[410px]:text-[10px] font-bold text-cyan-400 mt-0.5 font-heading leading-tight truncate w-full text-center">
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
              onClick={() => {
                window.dispatchEvent(new CustomEvent('afinity-close-search'));
                navigate(item.path);
              }}
              className={cn(
                'w-full min-w-0 min-h-[44px] flex flex-col items-center justify-center py-1 px-0.5 rounded-lg transition-all cursor-pointer select-none text-center',
                isActive
                  ? 'text-cyan-400 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              )}
            >
              <div className="relative flex items-center justify-center">
                <Icon
                  className={cn(
                    'w-[18px] h-[18px] min-[390px]:w-5 min-[390px]:h-5 transition-transform shrink-0',
                    isActive && 'scale-110 stroke-[2.4] text-cyan-400'
                  )}
                />
                {isActive && (
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,1)]" />
                )}
              </div>
              <span
                className={cn(
                  'text-[9px] min-[380px]:text-[9.5px] min-[410px]:text-[10px] mt-0.5 tracking-tight font-heading leading-tight truncate w-full text-center',
                  isActive ? 'text-cyan-300 font-bold' : 'text-slate-400'
                )}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
