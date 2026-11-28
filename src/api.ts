import type { Message } from './messages';

export type CleanTimeline = { startsAt: string; shares: (number | null)[] };

export type EnergyDay = {
  date: string;
  expectedSlots: number;
  availableSlots: number;
  cleanShare: number | null;
  cleanTimeline?: CleanTimeline;
  mix: { fuel: string; share: number }[];
};

export type Coverage = Pick<EnergyDay, 'expectedSlots' | 'availableSlots'>;
type ForecastMetadata = { timeZone: string; fetchedAt: string; freshness: 'fresh' | 'stale' };
export type Interval = { startsAt: string; endsAt: string };
export type ChargingWindow = Interval & { cleanShare: number };
export type Charger = { id: string; name: string; location: string };
export type Reservation = Interval & {
  id: string;
  chargerId: string;
  durationHours: number;
  canceledAt: string | null;
};

class ApiError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

const knownErrors = new Map<string, Message>([
  ['CHARGER_OCCUPIED', 'chargerOccupied'],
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

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' });
  if (options.method) headers.set('X-Booking-Request', '1');
  if (options.body) headers.set('Content-Type', 'application/json');
  const timeout = AbortSignal.timeout(10_000);
  const signal = options.signal ? AbortSignal.any([timeout, options.signal]) : timeout;
  const response = await fetch('/api' + path, { ...options, headers, signal, credentials: 'same-origin' });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: { code?: string } } | null;
    throw new ApiError(body?.error?.code ?? 'HTTP_ERROR');
  }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>;
}

export const loadEnergy = (signal: AbortSignal) =>
  request<ForecastMetadata & { days: EnergyDay[] }>('/energy-mix', { signal });

export const loadWindow = (durationHours: number, signal: AbortSignal) =>
  request<ForecastMetadata & Coverage & { window: ChargingWindow | null }>(
    '/charging-window?durationHours=' + durationHours, { signal },
  );

export const loadChargers = (signal: AbortSignal) => request<{ chargers: Charger[] }>('/chargers', { signal });
export const loadReservations = (signal: AbortSignal) => request<{ reservations: Reservation[] }>('/reservations', { signal });

export function loadOccupancy(chargerId: string, from: string, to: string, signal: AbortSignal) {
  const query = new URLSearchParams({ from, to });
  return request<{ intervals: Interval[] }>('/chargers/' + encodeURIComponent(chargerId) + '/occupancy?' + query, { signal });
}

export async function createReservation(booking: { chargerId: string; startsAt: string; durationHours: number }) {
  await request<void>('/session', { method: 'POST' });
  return request<{ reservation: Reservation }>('/reservations', { method: 'POST', body: JSON.stringify(booking) });
}

export const cancelReservation = (id: string) =>
  request<void>('/reservations/' + encodeURIComponent(id), { method: 'DELETE' });
