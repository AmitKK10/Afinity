import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Target,
  ArrowRight,
  CheckCircle2,
  Calendar,
  Layers,
} from 'lucide-react';
import { GoalWithProgress } from '../../types';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface GoalRunwayCardProps {
  goalHealth: {
    activeCount: number;
    achievedCount: number;
    totalTarget: number;
    totalAccumulated: number;
    overallProgressPct: number;
    goals: GoalWithProgress[];
  };
  className?: string;
}

export const GoalRunwayCard: React.FC<GoalRunwayCardProps> = ({
  goalHealth,
  className,
}) => {
  const navigate = useNavigate();

  return (
    <div
      id="goal-runway-card"
      className={cn(
        'rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-[#0e1628] via-[#091222] to-[#070d1a] border border-cyan-500/20 shadow-xl space-y-5',
        className
      )}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 mb-0.5">
            <Target className="w-4 h-4 text-cyan-400" />
            <span>FINANCIAL GOALS & RUNWAY</span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-white font-heading">
            Goal Accumulation Pacing
          </h2>
        </div>

        <button
          type="button"
          onClick={() => navigate('/cashflow')}
          className="text-xs font-mono text-cyan-400 hover:text-cyan-300 flex items-center gap-1 self-start sm:self-auto cursor-pointer"
        >
          <span>Goals Hub</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Aggregate Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="text-[11px] font-mono text-slate-400">Active Goals</div>
          <div className="text-lg font-bold text-white font-heading mt-1">
            {goalHealth.activeCount}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">
            {goalHealth.achievedCount} completed
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="text-[11px] font-mono text-slate-400">Total Target Corpus</div>
          <div className="text-lg font-bold text-white font-heading mt-1">
            {formatRupee(goalHealth.totalTarget)}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">Combined sum</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="text-[11px] font-mono text-slate-400">Total Accumulated</div>
          <div className="text-lg font-bold text-emerald-400 font-heading mt-1">
            {formatRupee(goalHealth.totalAccumulated)}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">
            Saved + Contributed
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="text-[11px] font-mono text-slate-400">Overall Progress</div>
          <div className="text-lg font-bold text-cyan-300 font-heading mt-1">
            {goalHealth.overallProgressPct}%
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">Combined completion</div>
        </div>
      </div>

      {/* Goals List */}
      <div className="space-y-3 pt-1">
        {goalHealth.goals.map((g) => (
          <div
            key={g.id}
            className="p-3.5 sm:p-4 rounded-2xl bg-slate-900/40 border border-slate-800/80 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: g.color || '#06b6d4' }}
                />
                <span className="text-xs sm:text-sm font-bold text-white font-heading">
                  {g.name}
                </span>
                {g.isAchieved && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-emerald-950/60 border border-emerald-800/60 text-emerald-300 font-bold">
                    Achieved
                  </span>
                )}
              </div>

              <div className="text-xs font-mono font-bold text-cyan-300">
                {g.percentage}%
              </div>
            </div>

            {/* Progress bar */}
            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.min(100, g.percentage)}%`,
                  backgroundColor: g.color || '#06b6d4',
                }}
              />
            </div>

            <div className="flex items-center justify-between text-xs font-mono text-slate-400">
              <span>
                Progress: <strong className="text-white">{formatRupee(g.totalProgress)}</strong> of {formatRupee(g.targetAmount)}
              </span>
              <span>
                {g.targetDate ? `Target: ${g.targetDate}` : `Remaining: ${formatRupee(g.remainingAmount)}`}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
