import { useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { apiMessage, loadOccupancy } from '../api';
import { Loading, Problem } from '../Feedback';
import { useLocale } from '../preferences';
import { addDays, dayInterval, dayStart, overlaps } from '../time';
import { useResource } from '../useResource';
import { CalendarTimeline } from './CalendarTimeline';

export const CALENDAR_DAYS = 7;
export type CalendarView = { start: string; day: string };

export function useCalendarOccupancy(chargerId: string, start: string, revision: number) {
  const from = dayStart(start);
  // Include the next morning for a booking starting on the last visible day.
  const to = dayStart(addDays(start, CALENDAR_DAYS + 1));
  const load = useCallback((signal: AbortSignal) => loadOccupancy(chargerId, from, to, signal), [chargerId, from, to]);
  return { from, to, ...useResource(load, revision) };
}

export type CalendarOccupancy = ReturnType<typeof useCalendarOccupancy>;

export function Calendar({ view, onViewChange, occupancy }: {
  view: CalendarView;
  onViewChange: (view: CalendarView) => void;
  occupancy: CalendarOccupancy;
}) {
  const { t, format } = useLocale();
  const days = Array.from({ length: CALENDAR_DAYS }, (_, index) => addDays(view.start, index));
  const { result, reload } = occupancy;
  const intervals = result.status === 'ready' ? result.data.intervals : [];

  function moveWeek(direction: -1 | 1) {
    const start = addDays(view.start, direction * CALENDAR_DAYS);
    onViewChange({ start, day: start });
  }

  return (
    <section className="calendar" aria-labelledby="calendar-heading">
      <div className="calendar-heading">
        <div>
          <h3 id="calendar-heading">{t('calendar')}</h3>
          <p>{format.date(view.start)} – {format.date(addDays(view.start, CALENDAR_DAYS - 1))}</p>
        </div>
        <div className="calendar-navigation">
          <button className="icon-button" type="button" onClick={() => moveWeek(-1)} aria-label={t('previousWeek')}>
            <ChevronLeft size={19} aria-hidden="true" />
          </button>
          <button className="icon-button" type="button" onClick={() => moveWeek(1)} aria-label={t('nextWeek')}>
            <ChevronRight size={19} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="calendar-days" role="group" aria-label={t('calendarSelect')}>
        {days.map((day) => {
          const bounds = dayInterval(day);
          const busy = intervals.some((interval) => overlaps(interval, bounds));
          return (
            <button className="calendar-day" type="button" key={day} aria-pressed={view.day === day}
              aria-label={busy ? t('busyDay', { date: format.fullDate(day) }) : format.fullDate(day)}
              onClick={() => onViewChange({ ...view, day })}>
              <span>{format.weekday(day)}</span><strong>{Number(day.slice(-2))}</strong>
              <span className={busy ? 'calendar-dot busy' : 'calendar-dot'} aria-hidden="true" />
            </button>
          );
        })}
      </div>
      <div className="calendar-intervals">
        {result.status !== 'ready' ? <h4>{format.fullDate(view.day)}</h4> : null}
        {result.status === 'loading' ? <Loading label={t('loadingCalendar')} /> : null}
        {result.status === 'error' ? <Problem message={t(apiMessage(result.error, 'calendarFailed'))} retry={reload} /> : null}
        {result.status === 'ready' ? <CalendarTimeline date={view.day} intervals={intervals} /> : null}
      </div>
    </section>
  );
}
