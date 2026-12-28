import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { KhatabookEntry } from '../../types';
import { useFinancialData } from '../../context/FinancialDataContext';
import { formatRupee, formatFinancialDate } from '../../utils/formatters';
import {
  normalizeKhatabookType,
  getKhatabookOriginalAmount,
  getKhatabookPaidAmount,
  getKhatabookRemainingAmount,
} from '../../services/calculations';
import {
  getEntryRelationshipKind,
  getKhatabookStatusMeta,
} from '../../utils/khatabookStudio';

interface KhatabookHistoryModalProps {
  isOpen: boolean;
  entry: KhatabookEntry | null;
  onClose: () => void;
}

export const KhatabookHistoryModal: React.FC<KhatabookHistoryModalProps> = ({
  isOpen,
  entry,
  onClose,
}) => {
  const { balanceHistory, auditEvents, transfers } = useFinancialData();

  if (!entry) return null;

  const isReceivable = normalizeKhatabookType(entry.entryType || entry.type) === 'RECEIVABLE';
  const original = getKhatabookOriginalAmount(entry);
  const paid = getKhatabookPaidAmount(entry);
  const remaining = getKhatabookRemainingAmount(entry);
  const statusMeta = getKhatabookStatusMeta(entry);

  const entryHistories = balanceHistory
    .filter((h) => h.entityType === 'khatabook' && h.entityId === entry.id)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const entryAudits = auditEvents
    .filter((a) => a.entityId === entry.id || a.metadata?.khatabookEntryId === entry.id)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const relatedTransfers = (transfers || [])
    .filter((t) => t.notes?.includes(entry.id) || (entry.personName && t.notes?.includes(entry.personName)))
    .sort(
      (a, b) =>
        new Date(b.timestamp || (b as unknown as { date?: string }).date || 0).getTime() -
        new Date(a.timestamp || (a as unknown as { date?: string }).date || 0).getTime()
    );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      id="khatabook-history-modal"
      title="Settlement & Audit Ledger"
      subtitle={`Traceable history for ${entry.personName}`}
    >
      <div className="space-y-5 text-xs" data-ui-v2="true">
        {/* Entry Summary */}
        <div className="p-4 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: isReceivable ? 'var(--color-positive-soft)' : 'var(--color-negative-soft)',
                  borderColor: isReceivable ? 'var(--color-positive-border)' : 'var(--color-negative-border)',
                  color: isReceivable ? 'var(--color-positive)' : 'var(--color-negative)',
                }}
              >
                {isReceivable ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
              </div>
              <div className="min-w-0">
                <div className="font-heading text-sm font-semibold text-[var(--color-text-primary)] truncate">
                  {entry.personName}
                </div>
                <div className="text-[11px] text-[var(--color-text-muted)]">
                  {getEntryRelationshipKind(entry)}
                  {entry.date ? ` · ${formatFinancialDate(entry.date)}` : ''}
                </div>
              </div>
            </div>
            <span className="text-[11px] font-semibold shrink-0" style={{ color: statusMeta.colorVar }}>
              {statusMeta.label}
            </span>
          </div>

          <div className="grid grid-cols-3 divide-x divide-[var(--color-divider)] pt-2.5 border-t border-[var(--color-divider)] text-center af-tabular-num">
            <div>
              <span className="text-[10.5px] text-[var(--color-text-dim)] block">Original</span>
              <span className="font-semibold text-[var(--color-text-primary)]">{formatRupee(original)}</span>
            </div>
            <div>
              <span className="text-[10.5px] text-[var(--color-text-dim)] block">Total Settled</span>
              <span className="font-semibold" style={{ color: 'var(--color-positive)' }}>
                {formatRupee(paid)}
              </span>
            </div>
            <div>
              <span className="text-[10.5px] text-[var(--color-text-dim)] block">Remaining</span>
              <span
                className="font-semibold"
                style={{ color: isReceivable ? 'var(--color-positive)' : 'var(--color-negative)' }}
              >
                {formatRupee(remaining)}
              </span>
            </div>
          </div>
        </div>

        {/* Settlement & Audit Timeline */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-[var(--color-text-secondary)] font-semibold">
            <ShieldCheck className="w-4 h-4 text-[var(--color-accent-primary)]" />
            <span>Balance Transitions &amp; Audit Events</span>
          </div>

          {entryHistories.length === 0 && entryAudits.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[var(--color-bg-subtle)] border border-dashed border-[var(--color-border-subtle)] text-center space-y-1.5">
              <Clock className="w-6 h-6 mx-auto text-[var(--color-text-dim)]" />
              <p className="text-xs font-medium text-[var(--color-text-secondary)]">
                No settlements recorded yet for this entry.
              </p>
              <p className="text-[11px] text-[var(--color-text-dim)]">
                Recorded partial and full settlements will appear here with exact balance transitions.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--color-divider)] rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] overflow-hidden">
              {entryHistories.map((hist, idx) => (
                <div key={hist.id || idx} className="p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--color-positive)' }} />
                      {isReceivable ? 'Received Settlement' : 'Paid Settlement'}
                    </span>
                    <span className="text-[var(--color-text-dim)] af-tabular-num">
                      {new Date(hist.timestamp).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs af-tabular-num">
                    <span className="text-[var(--color-text-muted)]">
                      {formatRupee(hist.previousBalance)} → {formatRupee(hist.newBalance)}
                    </span>
                    <span className="font-semibold" style={{ color: 'var(--color-positive)' }}>
                      {formatRupee(Math.abs(hist.changeAmount))}
                    </span>
                  </div>
                  {hist.notes && (
                    <p className="text-[11px] text-[var(--color-text-dim)]">{hist.notes}</p>
                  )}
                </div>
              ))}

              {entryAudits.map((aud, idx) => (
                <div key={aud.id || idx} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-[var(--color-text-secondary)]">
                    <FileText className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                    <span>{aud.type.replace(/_/g, ' ')}</span>
                  </span>
                  <span className="text-[var(--color-text-dim)] af-tabular-num">
                    {new Date(aud.timestamp).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}

          {relatedTransfers.length > 0 && (
            <div className="space-y-2 pt-2">
              <h4 className="af-editorial-eyebrow text-[var(--color-text-dim)]">
                Linked Account Transfers
              </h4>
              <div className="divide-y divide-[var(--color-divider)] rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] overflow-hidden">
                {relatedTransfers.map((trf) => (
                  <div key={trf.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-[11px]">
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--color-text-primary)] truncate">
                        {isReceivable ? `Deposited into ${trf.toEntityName}` : `Paid from ${trf.fromEntityName}`}
                      </div>
                      {trf.notes && (
                        <div className="text-[var(--color-text-dim)] truncate">{trf.notes}</div>
                      )}
                    </div>
                    <div className="text-right shrink-0 af-tabular-num">
                      <div className="font-semibold" style={{ color: isReceivable ? 'var(--color-positive)' : 'var(--color-negative)' }}>
                        {isReceivable ? '+' : '−'}
                        {formatRupee(trf.amount)}
                      </div>
                      <div className="text-[10px] text-[var(--color-text-dim)]">
                        {new Date(trf.timestamp).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};
