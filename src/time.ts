import { Temporal } from '@js-temporal/polyfill';
import type { Interval } from './api';

export const UK_ZONE = 'Europe/London';
const dayName = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' });
const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const longDate = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: UK_ZONE });
export const formatPercentage = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 });

export const ukToday = () => Temporal.Now.plainDateISO(UK_ZONE).toString();
export const addDays = (date: string, days: number) => Temporal.PlainDate.from(date).add({ days }).toString();
export const weekday = (date: string) => dayName.format(new Date(date));
export const dateLabel = (date: string) => shortDate.format(new Date(date));
export const fullDateLabel = (date: string) => longDate.format(new Date(date));
export const timeLabel = (instant: string) => clock.format(new Date(instant));

function ukInstant(instant: string) {
  return Temporal.Instant.from(instant).toZonedDateTimeISO(UK_ZONE);
}

export function localParts(instant: string) {
  const zoned = ukInstant(instant);
  return {
    date: zoned.toPlainDate().toString(),
    time: zoned.toPlainTime().toString({ smallestUnit: 'minute' }),
    offset: zoned.offset,
  };
}

export function intervalLabel(interval: Interval) {
  const start = ukInstant(interval.startsAt);
  const end = ukInstant(interval.endsAt);
  const startDate = start.toPlainDate().toString();
  const endDate = end.toPlainDate().toString();
  const spansOffset = start.offset !== end.offset;
  const startTime = timeLabel(interval.startsAt) + (spansOffset ? ' (UTC' + start.offset + ')' : '');
  const endTime = timeLabel(interval.endsAt) + (spansOffset ? ' (UTC' + end.offset + ')' : '');
  return fullDateLabel(startDate) + ', ' + startTime + ' – ' +
    (startDate === endDate ? '' : fullDateLabel(endDate) + ', ') + endTime;
}

export function localTimeOptions(date: string, time: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !time) return [];
  const local = Temporal.PlainDateTime.from(date + 'T' + time);
  const earlier = local.toZonedDateTime(UK_ZONE, { disambiguation: 'earlier' });
  const later = local.toZonedDateTime(UK_ZONE, { disambiguation: 'later' });
  const candidates = earlier.equals(later) ? [earlier] : [earlier, later];
  return candidates.filter((candidate) => candidate.toPlainDateTime().equals(local)).map((candidate) => ({
    instant: candidate.toInstant().toString(),
    label: 'UTC' + candidate.offset,
  }));
}

export function dayStart(date: string) {
  return Temporal.PlainDate.from(date).toZonedDateTime(UK_ZONE).toInstant().toString();
}

export function overlapsDay(interval: Interval, date: string) {
  return Date.parse(interval.startsAt) < Date.parse(dayStart(addDays(date, 1))) &&
    Date.parse(interval.endsAt) > Date.parse(dayStart(date));
}
