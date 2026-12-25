import React from 'react';
import {
  Wallet,
  Building2,
  Banknote,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { LiquidityHealthAnalysis, FinancialPressureBreakdown } from '../../types';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface LiquidityPressureCardProps {
  liquidity: LiquidityHealthAnalysis;
  pressure: FinancialPressureBreakdown;
  className?: string;
}

export const LiquidityPressureCard: React.FC<LiquidityPressureCardProps> = ({
  liquidity,
  pressure,
  className,
}) => {
  return (
    <div
      id="liquidity-pressure-card"
      className={cn(
        'rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-[#0e1628] via-[#091222] to-[#070d1a] border border-cyan-500/20 shadow-xl space-y-6',
        className
      )}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 mb-0.5">
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
            <span>LIQUIDITY & PRESSURE ANALYSIS</span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-white font-heading">
            Liquid Reserves vs Upcoming Commitments
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={cn(
              'px-3 py-1 rounded-xl text-xs font-mono font-bold border',
              liquidity.status === 'SURPLUS'
                ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800/60'
                : liquidity.status === 'TIGHT'
                ? 'bg-amber-950/60 text-amber-300 border-amber-800/60'
                : 'bg-rose-950/60 text-rose-300 border-rose-800/60'
            )}
          >
            {liquidity.status === 'SURPLUS'
              ? 'Surplus Reserve'
              : liquidity.status === 'TIGHT'
              ? 'Tight Coverage (<1.5×)'
              : 'Deficit Risk (<1.0×)'}
          </span>
        </div>
      </div>

      {/* Available Liquid Funds Breakdown */}
      <div className="space-y-3">
        <div className="text-xs font-mono text-slate-400 uppercase tracking-wider">
          Available Liquid Funds (Immediate Access)
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
            <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
              <span>Bank Accounts</span>
              <Building2 className="w-3.5 h-3.5 text-blue-400" />
            </div>
            <div className="text-sm sm:text-base font-bold text-white font-heading mt-1">
              {formatRupee(liquidity.bankBalance)}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
            <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
              <span>Physical Cash</span>
              <Banknote className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <div className="text-sm sm:text-base font-bold text-white font-heading mt-1">
              {formatRupee(liquidity.cashBalance)}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
            <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
              <span>Digital Wallets</span>
              <Wallet className="w-3.5 h-3.5 text-cyan-400" />
            </div>
            <div className="text-sm sm:text-base font-bold text-white font-heading mt-1">
              {formatRupee(liquidity.walletBalance)}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-emerald-500/30">
            <div className="text-[11px] font-mono text-emerald-400 flex items-center justify-between">
              <span>Total Liquid Funds</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <div className="text-sm sm:text-base font-bold text-emerald-400 font-heading mt-1">
              {formatRupee(liquidity.totalLiquid)}
            </div>
          </div>
        </div>
      </div>

      {/* Commitments & Coverage Ratio Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
        {/* 7-Day Window */}
        <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800/80 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold text-cyan-300">
              NEXT 7 DAYS OBLIGATIONS
            </span>
            <span className="text-sm font-mono font-bold text-white">
              {formatRupee(pressure.totalNext7Days)}
            </span>
          </div>

          <div className="space-y-1.5 text-xs font-mono text-slate-400">
            <div className="flex justify-between">
              <span>SIP Deductions</span>
              <span className="text-slate-200">{formatRupee(pressure.sipsNext7Days)}</span>
            </div>
            <div className="flex justify-between">
              <span>Credit Card Dues</span>
              <span className="text-slate-200">{formatRupee(pressure.creditCardsNext7Days)}</span>
            </div>
            <div className="flex justify-between">
              <span>Recurring Bills</span>
              <span className="text-slate-200">{formatRupee(pressure.billsNext7Days)}</span>
            </div>
            <div className="flex justify-between">
              <span>Khatabook Payables</span>
              <span className="text-slate-200">{formatRupee(pressure.khatabookPayablesNext7Days)}</span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs font-mono">
            <span className="text-slate-400">7-Day Coverage Ratio:</span>
            <span className="text-emerald-400 font-bold">
              {liquidity.coverage7Days !== null ? `${liquidity.coverage7Days}×` : 'No Dues'}
            </span>
          </div>
        </div>

        {/* 30-Day Window */}
        <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800/80 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold text-cyan-300">
              NEXT 30 DAYS OBLIGATIONS
            </span>
            <span className="text-sm font-mono font-bold text-white">
              {formatRupee(pressure.totalNext30Days)}
            </span>
          </div>

          <div className="space-y-1.5 text-xs font-mono text-slate-400">
            <div className="flex justify-between">
              <span>SIP Deductions</span>
              <span className="text-slate-200">{formatRupee(pressure.sipsNext30Days)}</span>
            </div>
            <div className="flex justify-between">
              <span>Credit Card Dues</span>
              <span className="text-slate-200">{formatRupee(pressure.creditCardsNext30Days)}</span>
            </div>
            <div className="flex justify-between">
              <span>Recurring Bills</span>
              <span className="text-slate-200">{formatRupee(pressure.billsNext30Days)}</span>
            </div>
            <div className="flex justify-between">
              <span>Khatabook Payables</span>
              <span className="text-slate-200">{formatRupee(pressure.khatabookPayablesNext30Days)}</span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs font-mono">
            <span className="text-slate-400">30-Day Coverage Ratio:</span>
            <span
              className={cn(
                'font-bold',
                liquidity.coverage30Days === null || liquidity.coverage30Days >= 2.0
                  ? 'text-emerald-400'
                  : liquidity.coverage30Days >= 1.0
                  ? 'text-amber-400'
                  : 'text-rose-400'
              )}
            >
              {liquidity.coverage30Days !== null ? `${liquidity.coverage30Days}×` : 'No Dues'}
            </span>
          </div>
        </div>
      </div>

      {/* Net Buffer Diagnostic */}
      <div className="p-3.5 rounded-2xl bg-slate-900/40 border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono">
        <span className="text-slate-400">
          30-Day Net Liquidity Buffer (Liquid Funds − Total 30-Day Commitments):
        </span>
        <span
          className={cn(
            'font-bold text-sm',
            liquidity.netBuffer30Days >= 0 ? 'text-emerald-400' : 'text-rose-400'
          )}
        >
          {liquidity.netBuffer30Days >= 0 ? '+' : ''}
          {formatRupee(liquidity.netBuffer30Days)}
        </span>
      </div>
    </div>
  );
};
