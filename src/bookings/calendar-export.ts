import type { Reservation } from '../api';

const encoder = new TextEncoder();

function utcStamp(value: string) {
  return new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeText(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/[,;]/g, '\\$&');
}

function foldLine(value: string) {
  let result = '';
  let lineLength = 0;
  for (const character of value) {
    const size = encoder.encode(character).length;
    if (lineLength + size > 75) {
      result += '\r\n ';
      lineLength = 1;
    }
    result += character;
    lineLength += size;
  }
  return result;
}

export function downloadReservation(reservation: Reservation, title: string, location: string) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Green Current//EV Charging Planner//EN',
    'BEGIN:VEVENT',
    'UID:' + escapeText(reservation.id) + '@green-current',
    'DTSTAMP:' + utcStamp(new Date().toISOString()),
    'DTSTART:' + utcStamp(reservation.startsAt),
    'DTEND:' + utcStamp(reservation.endsAt),
    'SUMMARY:' + escapeText(title),
    'LOCATION:' + escapeText(location),
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  const contents = lines.map(foldLine).join('\r\n') + '\r\n';
  const url = URL.createObjectURL(new Blob([contents], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'green-current-' + reservation.id + '.ics';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
