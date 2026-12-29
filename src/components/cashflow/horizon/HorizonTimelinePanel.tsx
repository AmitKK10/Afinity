import React, { useMemo } from 'react';
import { CalendarDays } from 'lucide-react';
import { ScheduledEventOccurrence } from '../../../types';
import { formatRupee } from '../../../utils/formatters';
import {
  bucketOccurrencesByHorizon,
  buildWeeklyAgenda,
} from '../../../utils/financialHorizon';
import { HorizonOccurrenceRow } from './HorizonOccurrenceRow';
import { cn } from '../../../utils/cn';

interface HorizonTimelinePanelProps {
  occurrences: ScheduledEventOccurrence[];
  todayKey: string;
  selectedDateKey: string;
  onSelectDate: (dateKey: string) => void;
  showWeeklyStrip?: boolean;
  onRecord?: (occ: ScheduledEventOccurrence) => void;
  onSkip?: (occ: ScheduledEventOccurrence) => void;
  onUnskip?: (occ: ScheduledEventOccurrence) => void;
  onInspectTransaction?: (occ: ScheduledEventOccurrence) => void;
  onOpenDetails?: (occ: ScheduledEventOccurrence) => void;
}

export const HorizonTimelinePanel: React.FC<HorizonTimelinePanelProps> = ({
  occurrences,
  todayKey,
  selectedDateKey,
  onSelectDate,
  showWeeklyStrip = true,
  onRecord,
  onSkip,
  onUnskip,
  onInspectTransaction,
  onOpenDetails,
}) => {
  const weeklyDays = useMemo(
    () => buildWeeklyAgenda(todayKey, occurrences, todayKey),
    [todayKey, occurrences]
  );

  const buckets = useMemo(
    () => bucketOccurrencesByHorizon(occurrences, todayKey).filter((b) => b.items.length > 0),
    [occurrences, todayKey]
  );

  return (
    <div id="financial-horizon-timeline" className="space-y-5">
      {/* Compact 7-Day Weekly Agenda Strip */}
      {showWeeklyStrip && (
        <section className="af-card rounded-3xl p-4 sm:p-5 space-y-3" aria-label="Next 7 days agenda strip">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="af-editorial-eyebrow text-[var(--color-text-muted)] block">
                Weekly Strip
              </span>
              <h3 className="font-heading text-lg font-semibold text-[var(--color-text-primary)]">
                Next 7 Days
              </h3>
            </div>
            <span className="text-xs text-[var(--color-text-dim)]">
              Tap a day to inspect
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {weeklyDays.map((day) => {
              const selected = day.dateKey === selectedDateKey;
              const count = day.occurrences.length;
              return (
                <button
                  key={day.dateKey}
                  type="button"
                  onClick={() => onSelectDate(day.dateKey)}
                  className={cn(
                    'min-w-0 overflow-hidden p-1.5 sm:p-3 rounded-xl border text-center transition-colors cursor-pointer flex flex-col items-center gap-1',
                    selected
                      ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-primary-soft)]'
                      : day.isToday
                      ? 'border-[var(--color-border-strong)] bg-[var(--color-bg-subtle)]'
                      : 'border-[var(--color-divider)] hover:bg-[var(--color-bg-subtle)]'
                  )}
                >
                  <span className="text-[10px] font-medium text-[var(--color-text-muted)]">
                    <span className="sm:hidden">{day.weekdayLabel[0]}</span>
                    <span className="hidden sm:inline">{day.weekdayLabel}</span>
                  </span>
                  <span
                    className={cn(
                      'font-heading text-sm sm:text-lg font-semibold af-tabular-num leading-none',
                      selected || day.isToday
                        ? 'text-[var(--color-accent-primary)]'
                        : 'text-[var(--color-text-primary)]'
                    )}
                  >
                    {day.dayNumber}
                  </span>
                  <span className="text-[10px] text-[var(--color-text-dim)] af-tabular-num truncate max-w-full">
                    <span className="sm:hidden">{count > 0 ? count : '—'}</span>
                    <span className="hidden sm:inline">{count > 0 ? `${count} item${count === 1 ? '' : 's'}` : '—'}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 6 Mutually Exclusive Chronological Buckets */}
      {buckets.length === 0 ? (
        <div className="af-card rounded-3xl py-14 px-6 text-center space-y-2">
          <CalendarDays className="w-8 h-8 text-[var(--color-text-dim)] mx-auto" aria-hidden="true" />
          <h3 className="font-heading text-lg font-semibold text-[var(--color-text-primary)]">
            No scheduled events match your filters
          </h3>
          <p className="text-xs text-[var(--color-text-muted)] max-w-md mx-auto">
            Try widening your date window, resetting filters, or adding a recurring bill, salary, or transfer rule.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {buckets.map((bucket) => {
            const isOverdueBucket = bucket.key === 'overdue' && bucket.pendingOutflow > 0;
            return (
              <section
                key={bucket.key}
                id={`horizon-bucket-${bucket.key}`}
                className="af-card rounded-3xl p-4 sm:p-6 space-y-3"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[var(--color-divider)]">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <h3
                      className="font-heading text-lg font-semibold"
                      style={{
                        color: isOverdueBucket
                          ? 'var(--color-negative)'
                          : 'var(--color-text-primary)',
                      }}
                    >
                      {bucket.label}
                    </h3>
                    <span className="text-xs text-[var(--color-text-dim)]">
                      {bucket.sublabel} · {bucket.items.length} event{bucket.items.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs af-tabular-num">
                    {bucket.expectedInflow > 0 && (
                      <span className="font-semibold text-[var(--color-positive)]">
                        +{formatRupee(bucket.expectedInflow)} in
                      </span>
                    )}
                    {bucket.pendingOutflow > 0 && (
                      <span className="font-semibold text-[var(--color-text-primary)]">
                        −{formatRupee(bucket.pendingOutflow)} due
                      </span>
                    )}
                  </div>
                </div>

                <div className="divide-y divide-[var(--color-divider)]">
                  {bucket.items.map((occ) => (
                    <HorizonOccurrenceRow
                      key={occ.id}
                      occurrence={occ}
                      onRecord={onRecord}
                      onSkip={onSkip}
                      onUnskip={onUnskip}
                      onInspectTransaction={onInspectTransaction}
                      onOpenDetails={onOpenDetails}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
