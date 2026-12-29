import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Info,
  Bell,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { SmartInsight, InsightSeverity } from '../../types';
import { cn } from '../../utils/cn';

interface SmartInsightsFeedProps {
  insights: SmartInsight[];
  className?: string;
}

export const SmartInsightsFeed: React.FC<SmartInsightsFeedProps> = ({ insights, className }) => {
  const navigate = useNavigate();
  const [selectedSeverity, setSelectedSeverity] = useState<InsightSeverity | 'ALL'>('ALL');

  const filteredInsights = useMemo(() => {
    if (selectedSeverity === 'ALL') return insights;
    return insights.filter((ins) => ins.severity === selectedSeverity);
  }, [insights, selectedSeverity]);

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
          container: 'border-[var(--color-warning-border)] bg-[var(--color-warning-soft)]',
          text: 'text-[var(--color-warning)]',
          indicator: 'bg-[var(--color-warning)]',
          icon: AlertTriangle,
          label: 'Attention',
        };
      case 'NOTICE':
        return {
          container: 'border-[var(--color-border-strong)] bg-[var(--color-bg-subtle)]',
          text: 'text-[var(--color-info)]',
          indicator: 'bg-[var(--color-info)]',
          icon: Bell,
          label: 'Notice',
        };
      case 'INFO':
      default:
        return {
          container: 'border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)]',
          text: 'text-[var(--color-text-secondary)]',
          indicator: 'bg-[var(--color-text-muted)]',
          icon: Info,
          label: 'Observation',
        };
    }
  };

  return (
    <section id="smart-insights-feed" className={cn('space-y-4', className)}>
      {/* Header & Filter */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] font-heading tracking-tight">
            Factual Financial Insights{' '}
            <span className="text-xs font-normal text-[var(--color-text-muted)] tabular-nums">
              ({filteredInsights.length})
            </span>
          </h2>
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
            Deterministic rule-based observations derived strictly from recorded cashflow, budgets, and obligations
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] rounded-xl overflow-x-auto max-w-full min-w-0 self-start sm:self-auto">
          {[
            { key: 'ALL' as const, label: `All (${severityCounts.total})` },
            { key: 'ATTENTION' as const, label: `Attention (${severityCounts.attention})` },
            { key: 'NOTICE' as const, label: `Notice (${severityCounts.notice})` },
            { key: 'INFO' as const, label: `Info (${severityCounts.info})` },
          ].map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setSelectedSeverity(opt.key)}
              className={cn(
                'px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0',
                selectedSeverity === opt.key
                  ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] font-semibold'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Insights Grid */}
      {filteredInsights.length === 0 ? (
        <div className="af-card p-8 rounded-2xl border border-[var(--color-border-subtle)] text-center space-y-2">
          <CheckCircle2 className="w-7 h-7 text-[var(--color-positive)] mx-auto" />
          <p className="text-sm font-semibold text-[var(--color-text-primary)]">
            No items match the selected filter
          </p>
          <p className="text-xs text-[var(--color-text-muted)]">
            All monitored parameters remain within conservative ranges.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredInsights.map((insight) => {
            const style = getSeverityStyle(insight.severity);

            return (
              <article
                key={insight.id}
                className={cn(
                  'rounded-2xl p-4 sm:p-5 border transition-colors flex flex-col justify-between gap-3',
                  style.container
                )}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-medium">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', style.indicator)} />
                      <span className={style.text}>{style.label}</span>
                      <span aria-hidden="true" className="text-[var(--color-text-dim)]">·</span>
                      <span className="text-[var(--color-text-muted)] truncate">{insight.category}</span>
                    </div>

                    {insight.metric?.delta && (
                      <span className={cn('font-semibold tabular-nums shrink-0', style.text)}>
                        {insight.metric.delta}
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm font-semibold text-[var(--color-text-primary)] font-heading leading-snug">
                    {insight.title}
                  </h3>

                  <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                    {insight.description}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-[var(--color-border-subtle)] flex items-center justify-between gap-2 text-xs">
                  {insight.metric ? (
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[var(--color-text-muted)] truncate">{insight.metric.label}:</span>
                      <span className="font-semibold text-[var(--color-text-primary)] tabular-nums shrink-0">
                        {insight.metric.value}
                      </span>
                    </div>
                  ) : (
                    <span />
                  )}

                  {insight.actionPath && (
                    <button
                      type="button"
                      onClick={() => navigate(insight.actionPath!)}
                      className="inline-flex items-center gap-1 text-[var(--color-info)] hover:underline font-semibold cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      <span>{insight.actionText || 'Inspect'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
