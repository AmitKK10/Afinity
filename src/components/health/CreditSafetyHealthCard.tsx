import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CreditCard,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Calendar,
} from 'lucide-react';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface CreditSafetyHealthCardProps {
  creditHealth: {
    totalLimit: number;
    totalOutstanding: number;
    utilizationPct: number;
    nearestDueCardName?: string;
    nearestDueDate?: string;
    nearestDueAmount?: number;
    safetyStatus: string;
  };
  className?: string;
}

export const CreditSafetyHealthCard: React.FC<CreditSafetyHealthCardProps> = ({
  creditHealth,
  className,
}) => {
  const navigate = useNavigate();
  const availableCredit = Math.max(0, creditHealth.totalLimit - creditHealth.totalOutstanding);

  return (
    <div
      id="credit-safety-health-card"
      className={cn(
        'rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-[#0e1628] via-[#091222] to-[#070d1a] border border-cyan-500/20 shadow-xl space-y-5',
        className
      )}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 mb-0.5">
            <CreditCard className="w-4 h-4 text-cyan-400" />
            <span>CREDIT OBLIGATIONS & PAYMENT SAFETY</span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-white font-heading">
            Card Liabilities & Utilization Diagnostics
          </h2>
        </div>

        <button
          type="button"
          onClick={() => navigate('/credit')}
          className="text-xs font-mono text-cyan-400 hover:text-cyan-300 flex items-center gap-1 self-start sm:self-auto cursor-pointer"
        >
          <span>Credit Cards Hub</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 3 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="text-[11px] font-mono text-slate-400">Total Outstanding</div>
          <div className="text-lg font-bold text-white font-heading mt-1">
            {formatRupee(creditHealth.totalOutstanding)}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">
            Available: {formatRupee(availableCredit)}
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="text-[11px] font-mono text-slate-400">Total Credit Limit</div>
          <div className="text-lg font-bold text-white font-heading mt-1">
            {formatRupee(creditHealth.totalLimit)}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">
            Across active cards
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="text-[11px] font-mono text-slate-400">Limit Utilization</div>
          <div
            className={cn(
              'text-lg font-bold font-heading mt-1',
              creditHealth.utilizationPct > 50
                ? 'text-rose-400'
                : creditHealth.utilizationPct > 30
                ? 'text-amber-400'
                : 'text-emerald-400'
            )}
          >
            {creditHealth.utilizationPct}%
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">
            {creditHealth.utilizationPct <= 30 ? 'Optimal (≤30%)' : 'Elevated (>30%)'}
          </div>
        </div>
      </div>

      {/* Utilization Bar */}
      <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800/80 space-y-2">
        <div className="flex items-center justify-between text-xs font-mono">
          <span className="text-slate-400">Credit Utilization Gauge</span>
          <span className="text-white font-semibold">{creditHealth.utilizationPct}%</span>
        </div>
        <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
          <div
            className={cn(
              'h-full rounded-full transition-all',
              creditHealth.utilizationPct > 50
                ? 'bg-rose-500'
                : creditHealth.utilizationPct > 30
                ? 'bg-amber-500'
                : 'bg-emerald-500'
            )}
            style={{ width: `${Math.min(100, creditHealth.utilizationPct)}%` }}
          />
        </div>
      </div>

      {/* Nearest Payment Due & Safety Status */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <div className="p-3.5 rounded-2xl bg-slate-900/40 border border-slate-800/80 flex items-center justify-between text-xs font-mono">
          <div>
            <div className="text-slate-500 text-[11px] uppercase tracking-wider">Nearest Card Due</div>
            <div className="text-white font-bold mt-0.5">
              {creditHealth.nearestDueCardName || 'No immediate dues'}
            </div>
            {creditHealth.nearestDueDate && (
              <div className="text-slate-400 text-[11px] mt-0.5">
                Due: {creditHealth.nearestDueDate}
              </div>
            )}
          </div>
          {creditHealth.nearestDueAmount !== undefined && (
            <div className="text-right">
              <span className="text-amber-400 font-bold text-sm">
                {formatRupee(creditHealth.nearestDueAmount)}
              </span>
            </div>
          )}
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900/40 border border-slate-800/80 flex items-center justify-between text-xs font-mono">
          <div>
            <div className="text-slate-500 text-[11px] uppercase tracking-wider">Auto-Pay Safety Status</div>
            <div className="text-white font-bold mt-0.5">
              {creditHealth.safetyStatus === 'SUFFICIENT' || creditHealth.safetyStatus === 'SAFE'
                ? 'Bank Balance Sufficient'
                : creditHealth.safetyStatus === 'INSUFFICIENT' || creditHealth.safetyStatus === 'DEFICIT'
                ? 'Auto-Pay Shortfall Risk'
                : 'No Auto-Pay Due'}
            </div>
          </div>
          <span
            className={cn(
              'w-3 h-3 rounded-full',
              creditHealth.safetyStatus === 'SUFFICIENT' || creditHealth.safetyStatus === 'SAFE'
                ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
                : creditHealth.safetyStatus === 'INSUFFICIENT' || creditHealth.safetyStatus === 'DEFICIT'
                ? 'bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.8)]'
                : 'bg-slate-400'
            )}
          />
        </div>
      </div>
    </div>
  );
};
