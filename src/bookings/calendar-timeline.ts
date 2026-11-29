import type { Interval } from '../api';
import { dayInterval, localParts, localTimeOptions } from '../time';

const tickTimes = ['06:00', '12:00', '18:00'];

export function calendarTimeline(date: string, intervals: Interval[]) {
  const day = dayInterval(date);
  const start = Date.parse(day.startsAt);
  const end = Date.parse(day.endsAt);
  const position = (timestamp: number) => (timestamp - start) / (end - start) * 100;
  const showOffsets = localParts(day.startsAt).offset !== localParts(day.endsAt).offset;
  const ticks = tickTimes.flatMap((label) => {
    const tick = localTimeOptions(date, label)[0];
    return tick ? [{ label, position: position(Date.parse(tick.instant)) }] : [];
  });
  const bookings = intervals.flatMap((interval) => {
    const bookingStart = Date.parse(interval.startsAt);
    const bookingEnd = Date.parse(interval.endsAt);
    const visibleStart = Math.max(start, bookingStart);
    const visibleEnd = Math.min(end, bookingEnd);
    if (visibleStart >= visibleEnd) return [];

    return [{
      interval,
      startsAt: bookingStart < start ? day.startsAt : interval.startsAt,
      endsAt: bookingEnd >= end ? day.endsAt : interval.endsAt,
      endsAtBoundary: visibleEnd === end,
      continuesBefore: bookingStart < start,
      continuesAfter: bookingEnd > end,
      position: position(visibleStart),
      width: position(visibleEnd) - position(visibleStart),
    }];
  }).sort((first, second) => first.position - second.position);

  return { day, ticks, bookings, showOffsets };
}
