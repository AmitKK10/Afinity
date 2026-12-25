import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowRight,
  Users,
} from 'lucide-react';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface CounterpartyExposureCardProps {
  receivablesPayables: {
    totalReceivables: number;
    totalPayables: number;
    netPosition: number;
    unsettledCount: number;
    topCounterparties: Array<{ name: string; amount: number; type: 'RECEIVABLE' | 'PAYABLE' }>;
  };
  className?: string;
}

export const CounterpartyExposureCard: React.FC<CounterpartyExposureCardProps> = ({
  receivablesPayables,
  className,
}) => {
  const navigate = useNavigate();
  const isNetPositive = receivablesPayables.netPosition >= 0;

  return (
    <div
      id="counterparty-exposure-card"
      className={cn(
        'rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-[#0e1628] via-[#091222] to-[#070d1a] border border-cyan-500/20 shadow-xl space-y-5',
        className
      )}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 mb-0.5">
            <BookOpen className="w-4 h-4 text-cyan-400" />
            <span>KHATABOOK & COUNTERPARTY EXPOSURE</span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-white font-heading">
            Receivables & Payables Ledger
          </h2>
        </div>

        <button
          type="button"
          onClick={() => navigate('/accounts?tab=khatabook')}
          className="text-xs font-mono text-cyan-400 hover:text-cyan-300 flex items-center gap-1 self-start sm:self-auto cursor-pointer"
        >
          <span>Open Khatabook</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 3 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="text-[11px] font-mono text-emerald-400 flex items-center justify-between">
            <span>To Collect (Receivable)</span>
            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="text-lg font-bold text-emerald-400 font-heading mt-1">
            {formatRupee(receivablesPayables.totalReceivables)}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">
            Cash lent / dues owed to you
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="text-[11px] font-mono text-rose-400 flex items-center justify-between">
            <span>To Pay (Payable)</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-rose-400" />
          </div>
          <div className="text-lg font-bold text-rose-400 font-heading mt-1">
            {formatRupee(receivablesPayables.totalPayables)}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">
            Liabilities owed to peers
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="text-[11px] font-mono text-slate-400">Net Due Position</div>
          <div
            className={cn(
              'text-lg font-bold font-heading mt-1',
              isNetPositive ? 'text-emerald-400' : 'text-rose-400'
            )}
          >
            {isNetPositive ? '+' : ''}
            {formatRupee(receivablesPayables.netPosition)}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">
            {receivablesPayables.unsettledCount} unsettled records
          </div>
        </div>
      </div>

      {/* Top Counterparty Balances */}
      {receivablesPayables.topCounterparties.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="text-xs font-mono text-slate-400 uppercase tracking-wider">
            Primary Counterparty Exposure
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {receivablesPayables.topCounterparties.map((cp) => {
              const isRec = cp.type === 'RECEIVABLE';
              return (
                <div
                  key={cp.name}
                  className="p-3 rounded-xl bg-slate-900/40 border border-slate-800/80 flex items-center justify-between text-xs font-mono"
                >
                  <div className="flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-slate-500" />
                    <span className="font-bold text-white">{cp.name}</span>
                  </div>
                  <span
                    className={cn(
                      'font-bold',
                      isRec ? 'text-emerald-400' : 'text-rose-400'
                    )}
                  >
                    {isRec ? '+ To Collect ' : '− To Pay '}
                    {formatRupee(cp.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
