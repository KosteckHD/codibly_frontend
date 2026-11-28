import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const charger = { id: 'charger-a', name: 'Southbank 01', location: 'London' };
const snapshot = { timeZone: 'Europe/London', fetchedAt: '2026-11-27T09:00:00Z', freshness: 'fresh' };
const days = [
  { date: '2026-11-27', expectedSlots: 48, availableSlots: 48, cleanShare: 60, mix: [{ fuel: 'wind', share: 60 }, { fuel: 'gas', share: 40 }] },
  { date: '2026-11-28', expectedSlots: 48, availableSlots: 48, cleanShare: 80, mix: [{ fuel: 'wind', share: 70 }, { fuel: 'solar', share: 10 }, { fuel: 'gas', share: 20 }] },
  { date: '2026-11-29', expectedSlots: 48, availableSlots: 0, cleanShare: null, mix: [] },
];
const window = { startsAt: '2026-11-28T23:00:00Z', endsAt: '2026-11-29T02:00:00Z', cleanShare: 82.5 };
const windowResult = { ...snapshot, window, availableSlots: 48, expectedSlots: 96 };

async function mockReads(page: Page) {
  await page.clock.setFixedTime(new Date('2026-11-27T10:00:00Z'));
  await page.route('**/api/energy-mix', (route) => route.fulfill({ json: { ...snapshot, days } }));
  await page.route('**/api/charging-window?*', (route) => route.fulfill({ json: windowResult }));
  await page.route('**/api/chargers', (route) => route.fulfill({ json: { chargers: [charger] } }));
  await page.route('**/api/reservations', (route) => route.fulfill({ json: { reservations: [] } }));
  await page.route('**/api/chargers/*/occupancy?*', (route) => route.fulfill({ json: { intervals: [] } }));
}

test('shows missing coverage and copies a cross-midnight forecast to the booking form', async ({ page }) => {
  await mockReads(page);
  await page.goto('/');
  await expect(page.getByRole('button', { name: /tomorrow.*cleanest/i })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /day after/i }).click();
  await expect(page.getByText('No intervals are available for this day.')).toBeVisible();
  await expect(page.getByText(/Ends Sun,? 29 Nov/)).toBeVisible();
  await page.getByRole('button', { name: 'Use this time' }).click();
  await expect(page.getByLabel('Date', { exact: true })).toHaveValue('2026-11-28');
  await expect(page.getByLabel('Start time')).toHaveValue('23:00');
  await expect(page.getByText(/Sat,? 28 Nov at 23:00 UK time/)).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Duration', exact: true })).toHaveValue('3');
  await expect(page.getByRole('heading', { name: 'Book a charger' })).toBeFocused();
});

test('keeps the newest recommendation when an earlier request is slower', async ({ page }) => {
  await mockReads(page);
  const delayed = Promise.withResolvers<void>();
  const completed = Promise.withResolvers<void>();
  await page.route('**/api/charging-window?durationHours=2', async (route) => {
    await delayed.promise;
    try {
      await route.fulfill({ json: { ...windowResult, window: { ...window, cleanShare: 15 } } });
    } catch {
      // The browser may close the intercepted request when the duration changes.
    } finally {
      completed.resolve();
    }
  });
  await page.route('**/api/charging-window?durationHours=4', (route) =>
    route.fulfill({ json: { ...windowResult, window: { ...window, cleanShare: 92 } } }),
  );
  await page.goto('/');
  await expect(page.getByText('82.5%')).toBeVisible();
  const requested = page.waitForRequest('**/api/charging-window?durationHours=2');
  await page.getByRole('radio', { name: '2h' }).check();
  await requested;
  await page.getByRole('radio', { name: '4h' }).check();
  await expect(page.getByText('92%')).toBeVisible();
  delayed.resolve();
  await completed.promise;
  await expect(page.getByText('92%')).toBeVisible();
  await expect(page.getByText('15%', { exact: true })).toHaveCount(0);
});

test('the shortest duration has a usable empty state', async ({ page }) => {
  await mockReads(page);
  await page.route('**/api/charging-window?durationHours=1', (route) =>
    route.fulfill({ json: { ...windowResult, window: null } }),
  );
  await page.goto('/');
  await page.getByRole('radio', { name: '1h' }).check();
  await expect(page.getByText(/Check again when the forecast updates/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Use this time' })).toHaveCount(0);
});

test('shows a conflict, saves a booking, updates the calendar and cancels', async ({ page }) => {
  await mockReads(page);
  const reservation = { id: 'reservation-1', chargerId: charger.id, ...window, durationHours: 3, canceledAt: null as string | null };
  let exists = false;
  let blocked = true;
  await page.route('**/api/session', (route) => route.fulfill({ status: 204 }));
  await page.route('**/api/reservations', async (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { reservations: exists ? [reservation] : [] } });
    expect(route.request().headers()['x-booking-request']).toBe('1');
    expect(route.request().postDataJSON()).toEqual({
      chargerId: charger.id, startsAt: window.startsAt, durationHours: 3,
    });
    if (blocked) {
      blocked = false;
      return route.fulfill({ status: 409, json: { error: { code: 'CHARGER_OCCUPIED' } } });
    }
    exists = true;
    await route.fulfill({ status: 201, json: { reservation } });
  });
  await page.route('**/api/reservations/reservation-1', (route) => {
    reservation.canceledAt = '2026-11-27T10:00:00Z';
    return route.fulfill({ status: 204 });
  });
  await page.route('**/api/chargers/*/occupancy?*', (route) => route.fulfill({
    json: { intervals: exists && !reservation.canceledAt ? [window] : [] },
  }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Use this time' }).click();
  await page.getByRole('button', { name: 'Confirm booking' }).click();
  await expect(page.getByRole('alert')).toContainText('already booked');
  await page.getByRole('button', { name: 'Confirm booking' }).click();
  await expect(page.locator('form').getByRole('status')).toContainText('Booking confirmed for');
  await expect(page.getByRole('button', { name: /Sat,? 28 Nov, has bookings/ })).toBeVisible();
  await page.getByRole('button', { name: /Cancel booking at Southbank/ }).click();
  await expect(page.getByText('Booking cancelled.')).toBeVisible();
  await expect(page.getByText('No bookings for this date.')).toBeVisible();
});

test('requires a choice for repeated UK times and rejects a spring-forward gap', async ({ page }) => {
  await mockReads(page);
  await page.goto('/');
  await page.getByLabel('Date', { exact: true }).fill('2027-10-31');
  await page.getByLabel('Start time').fill('01:30');
  await expect(page.getByLabel('This time occurs twice').getByRole('option', { name: 'UTC+01:00' })).toHaveCount(1);
  await expect(page.getByLabel('This time occurs twice').getByRole('option', { name: 'UTC+00:00' })).toHaveCount(1);

  await page.getByLabel('Date', { exact: true }).fill('2027-03-28');
  await page.getByRole('button', { name: 'Confirm booking' }).click();
  await expect(page.getByRole('alert')).toContainText('This time does not occur');
});
