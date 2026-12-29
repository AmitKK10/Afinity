import React, { useState, useMemo, useEffect } from 'react';
import { ArrowRight } from 'lucide-react';
import { FinancialSnapshot } from '../../types';
import { calculateSnapshotChange } from '../../services/calculations';
import { formatRupee, formatSignedRupee, formatSignedPercentage } from '../../utils/formatters';
import { Modal } from '../ui/Modal';
import { SelectField } from '../ui/SelectionSheet';
import { cn } from '../../utils/cn';

interface CompareSnapshotsModalProps {
  isOpen: boolean;
  onClose: () => void;
  snapshots: FinancialSnapshot[];
  initialSnapA?: FinancialSnapshot | null;
  initialSnapB?: FinancialSnapshot | null;
}

export const CompareSnapshotsModal: React.FC<CompareSnapshotsModalProps> = ({
  isOpen,
  onClose,
  snapshots,
  initialSnapA,
  initialSnapB,
}) => {
  const sorted = useMemo(() => {
    return [...snapshots].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [snapshots]);

  const [snapAId, setSnapAId] = useState<string>(initialSnapA?.id || sorted[0]?.id || '');
  const [snapBId, setSnapBId] = useState<string>(initialSnapB?.id || sorted[1]?.id || sorted[0]?.id || '');

  useEffect(() => {
    if (!isOpen) return;
    setSnapAId(initialSnapA?.id || sorted[0]?.id || '');
    setSnapBId(initialSnapB?.id || sorted[1]?.id || sorted[0]?.id || '');
  }, [isOpen, initialSnapA, initialSnapB, sorted]);

  const snapshotA = snapshots.find((s) => s.id === snapAId) || sorted[0];
  const snapshotB = snapshots.find((s) => s.id === snapBId) || sorted[1] || sorted[0];

  const comparison = useMemo(() => {
    if (!snapshotA || !snapshotB) return null;
    return calculateSnapshotChange(snapshotA, snapshotB, 'custom' as never);
  }, [snapshotA, snapshotB]);

  if (!isOpen) return null;

  const pctAvailable =
    comparison && Number.isFinite(comparison.baselineNetWorth) && comparison.baselineNetWorth > 0;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Compare Valuation Snapshots" maxWidth="max-w-2xl">
      <div className="space-y-5 text-xs" data-ui-v2="true">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <SelectField
            label="Snapshot A (Target / Newer)"
            value={snapAId}
            onChange={(val) => setSnapAId(val)}
            options={sorted.map((s) => ({
              value: s.id,
              label: `${s.dateString || s.date} — ${s.label || s.snapshotType || 'Snapshot'}`,
              sublabel: `${s.note ? `${s.note} · ` : ''}Net Worth`,
              badge: formatRupee(s.netWorth ?? s.totalNetWorth ?? 0),
              badgeColor: 'cyan' as const,
            }))}
            showSearch={sorted.length > 5}
            triggerClassName="p-2.5 rounded-xl bg-[var(--color-bg-card)] border-[var(--color-border-default)] text-xs"
          />

          <SelectField
            label="Snapshot B (Baseline / Reference)"
            value={snapBId}
            onChange={(val) => setSnapBId(val)}
            options={sorted.map((s) => ({
              value: s.id,
              label: `${s.dateString || s.date} — ${s.label || s.snapshotType || 'Snapshot'}`,
              sublabel: `${s.note ? `${s.note} · ` : ''}Baseline Net Worth`,
              badge: formatRupee(s.netWorth ?? s.totalNetWorth ?? 0),
              badgeColor: 'slate' as const,
            }))}
            showSearch={sorted.length > 5}
            triggerClassName="p-2.5 rounded-xl bg-[var(--color-bg-card)] border-[var(--color-border-default)] text-xs"
          />
        </div>

        {comparison && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="af-editorial-eyebrow text-[var(--color-text-muted)]">
                  Net Worth Progression
                </span>
                <span
                  className={cn(
                    'text-xs font-semibold af-tabular-num',
                    comparison.netWorthChangeAmount > 0
                      ? 'text-[var(--color-positive)]'
                      : comparison.netWorthChangeAmount < 0
                      ? 'text-[var(--color-negative)]'
                      : 'text-[var(--color-text-secondary)]'
                  )}
                >
                  {formatSignedRupee(comparison.netWorthChangeAmount)}{' '}
                  ({pctAvailable ? formatSignedPercentage(comparison.netWorthChangePercentage) : 'N/A'})
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-3 af-tabular-num">
                <div className="p-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)]">
                  <span className="text-[11px] text-[var(--color-text-muted)] block">Baseline (B)</span>
                  <span className="font-display text-lg font-medium text-[var(--color-text-primary)]">
                    {formatRupee(comparison.baselineNetWorth)}
                  </span>
                </div>
                <ArrowRight className="w-4 h-4 text-[var(--color-text-muted)] mx-auto hidden sm:block" aria-hidden="true" />
                <div className="p-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)]">
                  <span className="text-[11px] text-[var(--color-text-muted)] block">Target (A)</span>
                  <span className="font-display text-lg font-medium text-[var(--color-info)]">
                    {formatRupee(comparison.currentNetWorth)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--color-text-secondary)] pt-1 af-tabular-num">
                <span>
                  Assets: {formatRupee(comparison.baselineAssets)} →{' '}
                  <strong className="text-[var(--color-positive)]">{formatRupee(comparison.currentAssets)}</strong>
                </span>
                <span>
                  Liabilities: {formatRupee(comparison.baselineLiabilities)} →{' '}
                  <strong className="text-[var(--color-negative)]">{formatRupee(comparison.currentLiabilities)}</strong>
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider font-heading">
                Category Movements (A vs B)
              </h4>
              <div className="max-h-60 overflow-y-auto divide-y divide-[var(--color-divider)] rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)]">
                {comparison.contributionsList.map((item) => (
                  <div
                    key={item.categoryKey}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-[var(--color-text-primary)] block truncate">
                        {item.categoryLabel}
                      </span>
                      <span className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                        {formatRupee(item.baselineValue)} → {formatRupee(item.currentValue)}
                      </span>
                    </div>
                    <div className="text-right shrink-0 af-tabular-num">
                      <span className="text-[10px] text-[var(--color-text-muted)] block">NW Impact</span>
                      <span
                        className={cn(
                          'font-semibold',
                          item.impactOnNetWorth > 0
                            ? 'text-[var(--color-positive)]'
                            : item.impactOnNetWorth < 0
                            ? 'text-[var(--color-negative)]'
                            : 'text-[var(--color-text-muted)]'
                        )}
                      >
                        {formatSignedRupee(item.impactOnNetWorth)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-end pt-2 border-t border-[var(--color-divider)]">
          <button
            type="button"
            onClick={onClose}
            className="af-btn-secondary min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
};
