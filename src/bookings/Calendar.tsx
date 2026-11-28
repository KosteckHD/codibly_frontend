import { useCallback, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { apiMessage, loadOccupancy } from '../api';
import { Loading, Problem } from '../Feedback';
import { useLocale } from '../preferences';
import { addDays, dayStart, overlapsDay } from '../time';
import { useResource } from '../useResource';

export function Calendar({ chargerId, initialDay, revision }: { chargerId: string; initialDay: string; revision: number }) {
  const { t, format } = useLocale();
  const [calendar, setCalendar] = useState({ start: initialDay, day: initialDay });
  const days = Array.from({ length: 7 }, (_, index) => addDays(calendar.start, index));
  const from = dayStart(calendar.start);
  const to = dayStart(addDays(calendar.start, 7));
  const load = useCallback((signal: AbortSignal) => loadOccupancy(chargerId, from, to, signal), [chargerId, from, to]);
  const { result, reload } = useResource(load, revision);
  const intervals = result.status === 'ready' ? result.data.intervals : [];
  const selected = intervals.filter((interval) => overlapsDay(interval, calendar.day));

  function moveWeek(offset: number) {
    const start = addDays(calendar.start, offset);
    setCalendar({ start, day: start });
  }

  return (
    <section className="calendar" aria-labelledby="calendar-heading">
      <div className="calendar-heading">
        <div>
          <h3 id="calendar-heading">{t('calendar')}</h3>
          <p>{format.date(calendar.start)} – {format.date(addDays(calendar.start, 6))}</p>
        </div>
        <div className="calendar-navigation">
          <button className="icon-button" type="button" onClick={() => moveWeek(-7)} aria-label={t('previousWeek')}>
            <ChevronLeft size={19} aria-hidden="true" />
          </button>
          <button className="icon-button" type="button" onClick={() => moveWeek(7)} aria-label={t('nextWeek')}>
            <ChevronRight size={19} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="calendar-days" role="group" aria-label={t('calendarSelect')}>
        {days.map((day) => {
          const busy = intervals.some((interval) => overlapsDay(interval, day));
          return (
            <button className="calendar-day" type="button" key={day} aria-pressed={calendar.day === day}
              aria-label={busy ? t('busyDay', { date: format.fullDate(day) }) : format.fullDate(day)}
              onClick={() => setCalendar({ ...calendar, day })}>
              <span>{format.weekday(day)}</span><strong>{Number(day.slice(-2))}</strong>
              <span className={busy ? 'calendar-dot busy' : 'calendar-dot'} aria-hidden="true" />
            </button>
          );
        })}
      </div>
      <div className="calendar-intervals">
        <h4>{format.fullDate(calendar.day)}</h4>
        {result.status === 'loading' ? <Loading label={t('loadingCalendar')} /> : null}
        {result.status === 'error' ? <Problem message={t(apiMessage(result.error, 'calendarFailed'))} retry={reload} /> : null}
        {result.status === 'ready' ? selected.length ? (
          <ul>{selected.map((interval) => <li key={interval.startsAt}>{format.interval(interval)}</li>)}</ul>
        ) : <p>{t('noDayBookings')}</p> : null}
      </div>
    </section>
  );
}
