import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { Interval } from '../api';
import { useLocale } from '../preferences';
import { localParts } from '../time';
import { calendarTimeline } from './calendar-timeline';

export function CalendarTimeline({ date, intervals }: { date: string; intervals: Interval[] }) {
  const { t, format } = useLocale();
  const { day, bookings, ticks, showOffsets } = calendarTimeline(date, intervals);

  function timeLabel(instant: string, label = format.time(instant)) {
    return showOffsets ? label + ' UTC' + localParts(instant).offset : label;
  }

  return (
    <>
      <div className="calendar-detail-heading">
        <h4>{format.fullDate(date)}</h4>
        {bookings.length ? (
          <div className="calendar-legend">
            <span><span className="calendar-open-mark" aria-hidden="true" />{t('calendarOpen')}</span>
            <span><span className="calendar-booked-mark" aria-hidden="true" />{t('calendarOccupied')}</span>
          </div>
        ) : null}
      </div>
      <div className="calendar-timeline" aria-hidden="true">
        <div className="calendar-timeline-track">
          {ticks.map((tick) => (
            <span className="calendar-timeline-rule" key={tick.label} style={{ left: tick.position + '%' }} />
          ))}
          {bookings.map((booking) => (
            <span className="calendar-timeline-booking" key={booking.interval.startsAt}
              style={{ left: booking.position + '%', width: booking.width + '%' }} />
          ))}
        </div>
        <div className="calendar-timeline-ticks">
          <span>{format.time(day.startsAt)}</span>
          {ticks.map((tick) => <span key={tick.label} style={{ left: tick.position + '%' }}>{tick.label}</span>)}
          <span>24:00</span>
        </div>
      </div>
      {bookings.length ? (
        <ul className="calendar-booking-chips" role="list" aria-label={t('calendarOccupied')}>
          {bookings.map((booking) => (
            <li key={booking.interval.startsAt}>
              {booking.continuesBefore ? <ArrowLeft role="img" aria-label={t('calendarContinuesBefore')} size={14} /> : null}
              <span>
                <time dateTime={booking.startsAt}>{timeLabel(booking.startsAt)}</time>
                {' – '}
                <time dateTime={booking.endsAt}>{timeLabel(booking.endsAt, booking.endsAtBoundary ? '24:00' : undefined)}</time>
              </span>
              {booking.continuesAfter ? <ArrowRight role="img" aria-label={t('calendarContinuesAfter')} size={14} /> : null}
            </li>
          ))}
        </ul>
      ) : <p className="calendar-empty">{t('noDayBookings')}</p>}
    </>
  );
}
