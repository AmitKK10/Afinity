import React, { useMemo, useState } from 'react';
import { X, Copy, Check, Download, Printer, MessageCircle, FileSpreadsheet } from 'lucide-react';
import type { KhatabookContact, KhatabookEntry } from '../../types';
import {
  buildPersonStatement,
  formatPersonStatementCsv,
  formatPersonStatementText,
  getKhataEntryOriginal,
  getKhataEntryRemaining,
  getKhataEntryType,
} from '../../services/personalKhataService';
import { formatRupee, getGlobalDisplayPreferences, PRIVACY_MASK } from '../../utils/formatters';
import { copyTextSafely } from '../../utils/cashflowDisplayPrefs';

interface KhataStatementModalProps {
  isOpen: boolean;
  onClose: () => void;
  contact: KhatabookContact;
  entries: KhatabookEntry[];
  onOpenWhatsApp?: (amount: number, description: string) => void;
}

export const KhataStatementModal: React.FC<KhataStatementModalProps> = ({
  isOpen,
  onClose,
  contact,
  entries,
  onOpenWhatsApp,
}) => {
  const privacyMode = Boolean(getGlobalDisplayPreferences().privacyMode);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [copied, setCopied] = useState(false);

  const statement = useMemo(
    () => buildPersonStatement(contact.name, entries, startDate, endDate),
    [contact.name, entries, startDate, endDate]
  );

  if (!isOpen) return null;

  const f = (v: number) => (privacyMode ? `₹${PRIVACY_MASK}` : formatRupee(v, { maskIfPrivate: false }));

  const handleCopy = async () => {
    const ok = await copyTextSafely(formatPersonStatementText(statement, privacyMode));
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleCsv = () => {
    const csv = formatPersonStatementCsv(statement, privacyMode);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `khata-statement-${contact.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    const win = window.open('', '_blank', 'width=800,height=900');
    if (!win) return;
    const text = formatPersonStatementText(statement, privacyMode)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    win.document.write(
      `<!doctype html><html><head><title>Khata Statement - ${contact.name.replace(/</g, '')}</title><style>body{font-family:system-ui,sans-serif;padding:32px;color:#111}pre{white-space:pre-wrap;font-family:ui-monospace,monospace;font-size:13px;line-height:1.5}</style></head><body><pre>${text}</pre></body></html>`
    );
    win.document.close();
    win.print();
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Person-wise Statement"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--color-border-strong)] bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)] shadow-[var(--card-shadow-elevated)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b border-[var(--color-border-subtle)] bg-[var(--color-bg-elevated)]">
          <div>
            <h2 className="text-base font-heading font-semibold">Statement — {contact.name}</h2>
            <p className="text-[11px] text-[var(--color-text-muted)]">Only includes this person's records</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close statement dialog"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--color-text-muted)] hover:bg-[var(--color-bg-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] mb-1">
                From
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] mb-1">
                To
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            {[
              { label: 'Opening Receivable', val: statement.openingReceivable, tone: '' },
              { label: 'Opening Payable', val: statement.openingPayable, tone: '' },
              { label: 'New Receivables', val: statement.newReceivables, tone: 'text-[var(--color-positive)]' },
              { label: 'New Payables', val: statement.newPayables, tone: 'text-[var(--color-negative)]' },
              { label: 'Closing Receivable', val: statement.closingReceivable, tone: 'text-[var(--color-positive)] font-bold' },
              { label: 'Closing Payable', val: statement.closingPayable, tone: 'text-[var(--color-negative)] font-bold' },
            ].map((k) => (
              <div key={k.label} className="p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
                <div className="text-[10px] text-[var(--color-text-muted)]">{k.label}</div>
                <div className={`text-sm font-semibold mt-0.5 tabular-nums ${k.tone}`}>{f(k.val)}</div>
              </div>
            ))}
          </div>

          <div className="max-h-64 overflow-y-auto rounded-xl border border-[var(--color-border-subtle)] divide-y divide-[var(--color-divider)]">
            {statement.entries.length === 0 ? (
              <p className="p-4 text-xs text-center text-[var(--color-text-muted)]">No transactions in this period.</p>
            ) : (
              statement.entries.map((e) => {
                const t = getKhataEntryType(e);
                return (
                  <div key={e.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{e.notes || e.reason || 'Khata Entry'}</div>
                      <div className="text-[10px] text-[var(--color-text-muted)]">
                        {(e.date || '').slice(0, 10)} · {t}
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <div className={t === 'RECEIVABLE' ? 'text-[var(--color-positive)] font-semibold' : 'text-[var(--color-negative)] font-semibold'}>
                        {f(getKhataEntryOriginal(e))}
                      </div>
                      <div className="text-[10px] text-[var(--color-text-muted)]">Rem: {f(getKhataEntryRemaining(e))}</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="h-10 px-3.5 rounded-xl border border-[var(--color-border-strong)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--color-bg-subtle)]"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[var(--color-positive)]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Text'}
            </button>
            {onOpenWhatsApp && (
              <button
                type="button"
                onClick={() => onOpenWhatsApp(statement.closingReceivable || statement.closingPayable, `Statement (${statement.startDate} to ${statement.endDate})`)}
                className="h-10 px-3.5 rounded-xl bg-[#16a34a] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5" /> Share on WhatsApp
              </button>
            )}
            <button
              type="button"
              onClick={handleCsv}
              className="h-10 px-3.5 rounded-xl border border-[var(--color-border-subtle)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--color-bg-subtle)]"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> CSV <Download className="w-3 h-3 opacity-60" />
            </button>
            <button
              type="button"
              onClick={handlePrintPdf}
              className="h-10 px-3.5 rounded-xl border border-[var(--color-border-subtle)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--color-bg-subtle)]"
            >
              <Printer className="w-3.5 h-3.5" /> Print / PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
