import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Info,
  Bell,
  ArrowRight,
  Filter,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { SmartInsight, InsightSeverity, InsightCategory } from '../../types';
import { cn } from '../../utils/cn';

interface SmartInsightsFeedProps {
  insights: SmartInsight[];
  className?: string;
}

export const SmartInsightsFeed: React.FC<SmartInsightsFeedProps> = ({ insights, className }) => {
  const navigate = useNavigate();
  const [selectedSeverity, setSelectedSeverity] = useState<InsightSeverity | 'ALL'>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<InsightCategory | 'ALL'>('ALL');

  const filteredInsights = useMemo(() => {
    return insights.filter((ins) => {
      const matchSeverity = selectedSeverity === 'ALL' || ins.severity === selectedSeverity;
      const matchCategory = selectedCategory === 'ALL' || ins.category === selectedCategory;
      return matchSeverity && matchCategory;
    });
  }, [insights, selectedSeverity, selectedCategory]);

  const severityCounts = useMemo(() => {
    let attention = 0;
    let notice = 0;
    let info = 0;
    for (const ins of insights) {
      if (ins.severity === 'ATTENTION') attention++;
      else if (ins.severity === 'NOTICE') notice++;
      else info++;
    }
    return { attention, notice, info, total: insights.length };
  }, [insights]);

  const getSeverityStyle = (severity: InsightSeverity) => {
    switch (severity) {
      case 'ATTENTION':
        return {
          border: 'border-amber-500/30 bg-amber-950/20',
          text: 'text-amber-400',
          indicator: 'bg-amber-400',
          icon: AlertTriangle,
          label: 'Attention Required',
        };
      case 'NOTICE':
        return {
          border: 'border-cyan-500/30 bg-cyan-950/20',
          text: 'text-cyan-400',
          indicator: 'bg-cyan-400',
          icon: Bell,
          label: 'Notice / Trend',
        };
      case 'INFO':
      default:
        return {
          border: 'border-slate-800 bg-slate-900/40',
          text: 'text-slate-400',
          indicator: 'bg-slate-400',
          icon: Info,
          label: 'Factual Observation',
        };
    }
  };

  return (
    <div id="smart-insights-feed" className={cn('space-y-4', className)}>
      {/* Header & Interactive Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white font-heading flex items-center gap-2">
            <span>Factual Financial Insights</span>
            <span className="text-xs font-mono font-normal text-slate-400">
              ({filteredInsights.length} recorded)
            </span>
          </h2>
          <p className="text-xs text-slate-400">
            Rule-based observations generated deterministically from recorded cashflow, budgets, and debts
          </p>
        </div>

        {/* Severity Filter Segmented Control */}
        <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl overflow-x-auto self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSelectedSeverity('ALL')}
            className={cn(
              'px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap',
              selectedSeverity === 'ALL'
                ? 'bg-slate-800 text-white font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            )}
          >
            All ({severityCounts.total})
          </button>
          <button
            type="button"
            onClick={() => setSelectedSeverity('ATTENTION')}
            className={cn(
              'px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5',
              selectedSeverity === 'ATTENTION'
                ? 'bg-amber-950/60 text-amber-300 font-semibold border border-amber-800/60'
                : 'text-slate-400 hover:text-amber-300'
            )}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
            Attention ({severityCounts.attention})
          </button>
          <button
            type="button"
            onClick={() => setSelectedSeverity('NOTICE')}
            className={cn(
              'px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5',
              selectedSeverity === 'NOTICE'
                ? 'bg-cyan-950/60 text-cyan-300 font-semibold border border-cyan-800/60'
                : 'text-slate-400 hover:text-cyan-300'
            )}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
            Notice ({severityCounts.notice})
          </button>
          <button
            type="button"
            onClick={() => setSelectedSeverity('INFO')}
            className={cn(
              'px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap',
              selectedSeverity === 'INFO'
                ? 'bg-slate-800 text-slate-200 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            )}
          >
            Info ({severityCounts.info})
          </button>
        </div>
      </div>

      {/* Insights List */}
      {filteredInsights.length === 0 ? (
        <div className="p-8 rounded-2xl bg-slate-900/30 border border-slate-800/60 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
          <p className="text-sm font-semibold text-white">No active items match the selected filter</p>
          <p className="text-xs text-slate-400">All current parameters remain within expected operational ranges.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredInsights.map((insight) => {
            const style = getSeverityStyle(insight.severity);
            const Icon = style.icon;

            return (
              <div
                key={insight.id}
                className={cn(
                  'rounded-2xl p-4 border transition-all duration-200 flex flex-col justify-between space-y-3 group hover:border-slate-700',
                  style.border
                )}
              >
                <div>
                  {/* Metadata Kicker (Zero-Pill Discipline) */}
                  <div className="flex items-center justify-between text-xs font-mono text-slate-400 mb-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className={cn('w-1.5 h-1.5 rounded-full', style.indicator)} />
                      <span className={style.text}>{style.label}</span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="text-slate-400">{insight.category}</span>
                    </div>

                    {insight.metric?.delta && (
                      <span className={cn('font-bold', style.text)}>
                        {insight.metric.delta}
                      </span>
                    )}
                  </div>

                  {/* Title */}
                  <h3 className="text-sm font-bold text-white font-heading group-hover:text-cyan-200 transition-colors">
                    {insight.title}
                  </h3>

                  {/* Factual Description */}
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    {insight.description}
                  </p>
                </div>

                {/* Footer Metric and Action */}
                <div className="pt-2 border-t border-slate-800/60 flex items-center justify-between text-xs">
                  {insight.metric ? (
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500 font-mono">{insight.metric.label}:</span>
                      <span className="font-mono font-bold text-white">{insight.metric.value}</span>
                    </div>
                  ) : (
                    <span />
                  )}

                  {insight.actionPath && (
                    <button
                      type="button"
                      onClick={() => navigate(insight.actionPath!)}
                      className="inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300 font-medium font-heading transition-colors cursor-pointer group-hover:translate-x-0.5"
                    >
                      <span>{insight.actionText || 'View Details'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
