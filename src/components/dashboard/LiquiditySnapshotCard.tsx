import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Wallet,
  Building2,
  Banknote,
  Smartphone,
  ShieldCheck,
  CreditCard,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface LiquiditySnapshotCardProps {
  bankTotal: number;
  cashTotal: number;
  walletTotal: number;
  liquidTotal: number;
  creditCardTotal: number;
  bankCount: number;
  walletCount: number;
  onOpenCashModal?: () => void;
  className?: string;
}

export const LiquiditySnapshotCard: React.FC<LiquiditySnapshotCardProps> = ({
  bankTotal,
  cashTotal,
  walletTotal,
  liquidTotal,
  creditCardTotal,
  bankCount,
  walletCount,
  onOpenCashModal,
  className,
}) => {
  const navigate = useNavigate();

  return (
    <div
      id="liquidity-snapshot-card"
      className={cn(
        'rounded-3xl p-4 sm:p-5 bg-gradient-to-br from-[#0a1426] via-[#091222] to-[#070c18] border border-cyan-500/30 shadow-xl space-y-4',
        className
      )}
    >
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-2xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 flex-shrink-0">
            <Wallet className="w-4 h-4 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider font-heading">
                Available Liquid Money
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-950 border border-cyan-800 text-cyan-300 font-mono">
                Immediate Access
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Unencumbered liquid cash across banks, physical cash vault, and wallets
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/accounts')}
          className="text-xs font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 transition-colors self-start sm:self-auto cursor-pointer"
        >
          <span>View All Accounts</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Hero Liquid Total Highlight */}
      <div className="p-4 rounded-2xl bg-slate-900/80 border border-cyan-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[10.5px] font-semibold text-slate-400 uppercase tracking-wider block font-heading">
            Total Accessible Liquid Capital
          </span>
          <div className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight mt-0.5">
            ₹{formatRupee(liquidTotal)}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-950/60 border border-emerald-800/50 text-emerald-300">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span className="font-semibold">Direct Liquidity</span>
          </div>
        </div>
      </div>

      {/* 3 Pillars: Bank, Cash, Wallets (Requirement 4) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
        {/* Bank Balances */}
        <div
          onClick={() => navigate('/accounts')}
          className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-blue-500/40 transition-all cursor-pointer group flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1.5">
            <span className="flex items-center gap-1.5 font-bold font-heading text-slate-300">
              <Building2 className="w-3.5 h-3.5 text-blue-400" />
              <span>Bank Accounts</span>
            </span>
            <span className="text-[10px] font-mono text-slate-500">
              {bankCount} {bankCount === 1 ? 'account' : 'accounts'}
            </span>
          </div>
          <div className="text-lg font-bold font-mono text-white mt-1">
            ₹{formatRupee(bankTotal)}
          </div>
          <span className="text-[10px] text-slate-500 mt-1">
            Operational checking &amp; savings
          </span>
        </div>

        {/* Physical Cash Vault */}
        <div
          onClick={onOpenCashModal}
          className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-amber-500/40 transition-all cursor-pointer group flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1.5">
            <span className="flex items-center gap-1.5 font-bold font-heading text-slate-300">
              <Banknote className="w-3.5 h-3.5 text-amber-400" />
              <span>Physical Cash</span>
            </span>
            <span className="text-[10px] font-mono text-amber-400/80 group-hover:underline">
              Recount
            </span>
          </div>
          <div className="text-lg font-bold font-mono text-white mt-1">
            ₹{formatRupee(cashTotal)}
          </div>
          <span className="text-[10px] text-slate-500 mt-1">
            Cash vault &amp; hand denominations
          </span>
        </div>

        {/* Digital Wallets */}
        <div
          onClick={() => navigate('/accounts')}
          className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-teal-500/40 transition-all cursor-pointer group flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1.5">
            <span className="flex items-center gap-1.5 font-bold font-heading text-slate-300">
              <Smartphone className="w-3.5 h-3.5 text-teal-400" />
              <span>Digital Wallets</span>
            </span>
            <span className="text-[10px] font-mono text-slate-500">
              {walletCount} {walletCount === 1 ? 'wallet' : 'wallets'}
            </span>
          </div>
          <div className="text-lg font-bold font-mono text-white mt-1">
            ₹{formatRupee(walletTotal)}
          </div>
          <span className="text-[10px] text-slate-500 mt-1">
            Fast UPI &amp; prepaid store balances
          </span>
        </div>
      </div>

      {/* Credit Card Dues Separation Notice (Requirement 4: Held separate from liquid assets) */}
      <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-slate-400">
          <CreditCard className="w-3.5 h-3.5 text-purple-400 shrink-0" />
          <span>
            Credit Card Outstanding: <strong className="text-purple-300 font-mono">₹{formatRupee(creditCardTotal)}</strong>
          </span>
        </div>
        <span className="text-[10.5px] text-slate-500 font-mono">
          Held separate • Operating liability, not an immediate cash deduction
        </span>
      </div>
    </div>
  );
};
