import { Temporal } from '@js-temporal/polyfill';
import type { Interval } from './api';
import type { Language } from './messages';

export const UK_ZONE = 'Europe/London';
export const locales = { en: 'en-GB', pl: 'pl-PL' } as const;

function dateFormats(locale: string) {
  const day = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
  const short = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const long = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const clock = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: UK_ZONE });
  const percentage = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });
  const duration = new Intl.NumberFormat(locale, { style: 'unit', unit: 'hour', unitDisplay: 'long' });
  const time = (instant: string) => clock.format(new Date(instant));
  const fullDate = (date: string) => long.format(new Date(date));
  const withOffset = (instant: string, offset: string) => time(instant) + ' (UTC' + offset + ')';

  return {
    weekday: (date: string) => day.format(new Date(date)),
    date: (date: string) => short.format(new Date(date)),
    fullDate,
    time,
    percentage: (share: number) => percentage.format(share / 100),
    duration: duration.format,
    interval(interval: Interval, showOffsets = false) {
      const start = localParts(interval.startsAt);
      const end = localParts(interval.endsAt);
      const offsets = showOffsets || start.offset !== end.offset;
      const startTime = offsets ? withOffset(interval.startsAt, start.offset) : time(interval.startsAt);
      const endTime = offsets ? withOffset(interval.endsAt, end.offset) : time(interval.endsAt);
      return fullDate(start.date) + ', ' + startTime + ' – ' +
        (start.date === end.date ? '' : fullDate(end.date) + ', ') + endTime;
    },
  };
}

export const formats: Record<Language, ReturnType<typeof dateFormats>> = {
  en: dateFormats(locales.en),
  pl: dateFormats(locales.pl),
};

export const ukToday = () => Temporal.Now.plainDateISO(UK_ZONE).toString();
export const addDays = (date: string, days: number) => Temporal.PlainDate.from(date).add({ days }).toString();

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
