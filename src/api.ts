import * as z from 'zod/mini';
import type { Message } from './messages';

const instant = z.union([z.iso.datetime({ offset: true }), z.iso.datetime({ offset: true, precision: -1 })]);
const share = z.number().check(z.minimum(0), z.maximum(100));
const duration = z.int().check(z.minimum(1), z.maximum(6));
const coverage = {
  expectedSlots: z.int().check(z.minimum(1)),
  availableSlots: z.int().check(z.minimum(0)),
};
const forecastMetadata = {
  timeZone: z.literal('Europe/London'),
  fetchedAt: instant,
  freshness: z.enum(['fresh', 'stale']),
};
const cleanTimeline = z.object({ startsAt: instant, shares: z.array(z.nullable(share)) });
const energyDay = z.object({
  date: z.iso.date(),
  ...coverage,
  cleanShare: z.nullable(share),
  cleanTimeline: z.optional(cleanTimeline),
  mix: z.array(z.object({ fuel: z.string(), share })),
});
const interval = z.object({ startsAt: instant, endsAt: instant });
const chargingWindow = z.extend(interval, { cleanShare: share });
const charger = z.object({ id: z.string(), name: z.string(), location: z.string() });
const reservation = z.extend(interval, {
  id: z.string(),
  chargerId: z.string(),
  durationHours: duration,
  canceledAt: z.nullable(instant),
});

const energyResponse = z.object({ ...forecastMetadata, days: z.array(energyDay).check(z.length(3)) });
const windowResponse = z.object({ ...forecastMetadata, ...coverage, window: z.nullable(chargingWindow) });
const chargersResponse = z.object({ chargers: z.array(charger) });
const reservationsResponse = z.object({ reservations: z.array(reservation) });
const occupancyResponse = z.object({ intervals: z.array(interval) });
const reservationResponse = z.object({ reservation });
const errorResponse = z.object({ error: z.object({ code: z.string() }) });
const noContent = z.undefined();

export type CleanTimeline = z.infer<typeof cleanTimeline>;
export type EnergyDay = z.infer<typeof energyDay>;
export type Interval = z.infer<typeof interval>;
export type ChargingWindow = z.infer<typeof chargingWindow>;
export type Charger = z.infer<typeof charger>;
export type Reservation = z.infer<typeof reservation>;
export type BookingInput = Pick<Reservation, 'chargerId' | 'startsAt' | 'durationHours'>;

class ApiError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

const knownErrors = new Map<string, Message>([
  ['CHARGER_OCCUPIED', 'availabilityConflict'],
  ['CHARGER_NOT_FOUND', 'chargerMissing'],
  ['FORECAST_UNAVAILABLE', 'forecastUnavailable'],
  ['INVALID_INPUT', 'invalidInput'],
  ['RESERVATION_NOT_FOUND', 'reservationMissing'],
  ['SESSION_REQUIRED', 'sessionRequired'],
  ['START_IN_PAST', 'past'],
]);

export function apiMessage(error: unknown, fallback: Message) {
  return error instanceof ApiError ? knownErrors.get(error.code) ?? fallback : fallback;
}

async function request<T>(path: string, schema: z.ZodMiniType<T>, options: RequestInit = {}): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' });
  if (options.method) headers.set('X-Booking-Request', '1');
  if (options.body) headers.set('Content-Type', 'application/json');
  const timeout = AbortSignal.timeout(10_000);
  const signal = options.signal ? AbortSignal.any([timeout, options.signal]) : timeout;
  const response = await fetch('/api' + path, { ...options, headers, signal, credentials: 'same-origin' });
  if (!response.ok) {
    const body = errorResponse.safeParse(await response.json().catch(() => null));
    throw new ApiError(body.success ? body.data.error.code : 'HTTP_ERROR');
  }
  const body: unknown = response.status === 204 ? undefined : await response.json();
  return schema.parse(body);
}

export const loadEnergy = (signal: AbortSignal) =>
  request('/energy-mix', energyResponse, { signal });

export const loadWindow = (durationHours: number, signal: AbortSignal) =>
  request('/charging-window?durationHours=' + durationHours, windowResponse, { signal });

export const loadChargers = (signal: AbortSignal) => request('/chargers', chargersResponse, { signal });
export const loadReservations = (signal: AbortSignal) => request('/reservations', reservationsResponse, { signal });

export function loadOccupancy(chargerId: string, from: string, to: string, signal: AbortSignal) {
  const query = new URLSearchParams({ from, to });
  return request('/chargers/' + encodeURIComponent(chargerId) + '/occupancy?' + query, occupancyResponse, { signal });
}

export async function createReservation(booking: BookingInput) {
  await request('/session', noContent, { method: 'POST' });
  return request('/reservations', reservationResponse, { method: 'POST', body: JSON.stringify(booking) });
}

export const cancelReservation = (id: string) =>
  request('/reservations/' + encodeURIComponent(id), noContent, { method: 'DELETE' });
