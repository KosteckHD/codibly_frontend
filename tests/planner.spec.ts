import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const charger = { id: 'charger-a', name: 'Southbank 01', location: 'London' };
const snapshot = { timeZone: 'Europe/London', fetchedAt: '2026-11-27T09:00:00Z', freshness: 'fresh' };
const days = [
  { date: '2026-11-27', expectedSlots: 48, availableSlots: 48, cleanShare: 60, mix: [{ fuel: 'wind', share: 60 }, { fuel: 'gas', share: 40 }] },
  { date: '2026-11-28', expectedSlots: 48, availableSlots: 47, cleanShare: 80, mix: [{ fuel: 'wind', share: 70 }, { fuel: 'solar', share: 10 }, { fuel: 'gas', share: 20 }],
    cleanTimeline: { startsAt: '2026-11-28T00:00:00Z', shares: [0, null, 80.5, ...Array<number>(45).fill(84)] } },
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
  await expect(page.getByText(/Sat,? 28 Nov, 23:00 – Sun,? 29 Nov, 02:00/)).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Duration', exact: true })).toHaveValue('3');
  await expect(page.getByRole('heading', { name: 'Book a charger' })).toBeFocused();
});

test('marks the portion of a cross-midnight recommendation on each day', async ({ page }) => {
  await mockReads(page);
  const nextDay = { ...days[1], date: '2026-11-29',
    cleanTimeline: { startsAt: '2026-11-29T00:00:00Z', shares: Array<number>(48).fill(80) } };
  await page.route('**/api/energy-mix', (route) =>
    route.fulfill({ json: { ...snapshot, days: [...days.slice(0, 2), nextDay] } }),
  );
  await page.goto('/');
  const band = page.locator('.trend-window');
  await expect(page.getByText(/Recommended window · Sat/)).toBeVisible();
  expect(await band.evaluate((element) => Number.parseFloat(element.style.width))).toBeCloseTo(100 / 24);
  await page.getByRole('button', { name: /day after/i }).click();
  expect(await band.evaluate((element) => Number.parseFloat(element.style.width))).toBeCloseTo(200 / 24);
  await page.getByRole('button', { name: /^today/i }).click();
  await expect(band).toHaveCount(0);
});

test('a malformed forecast shows a retry and leaves the booking form usable', async ({ page }) => {
  await mockReads(page);
  let malformed = true;
  await page.route('**/api/energy-mix', (route) =>
    route.fulfill({ json: malformed ? {} : { ...snapshot, days } }),
  );

  await page.goto('/');
  await expect(page.getByRole('alert')).toHaveText('Could not load the electricity mix.');
  await expect(page.getByRole('button', { name: 'Confirm booking' })).toBeEnabled();

  malformed = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: /tomorrow.*cleanest/i })).toBeVisible();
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
  await expect(page.getByRole('alert')).toContainText('This time overlaps an existing booking.');
  await page.getByRole('combobox', { name: 'Language' }).selectOption('pl');
  await expect(page.getByRole('alert')).toHaveText('Ten termin pokrywa się z rezerwacją. Zmień godzinę lub ładowarkę.');
  await page.getByRole('combobox', { name: 'Język' }).selectOption('en');
  await page.getByRole('button', { name: 'Confirm booking' }).click();
  await expect(page.locator('form').getByRole('status')).toContainText('Booking confirmed for');
  await expect(page.getByRole('button', { name: /Sat,? 28 Nov, has bookings/ })).toBeVisible();
  await expect(page.getByText(/This time overlaps an existing booking/)).toHaveCount(0);
  await page.getByRole('button', { name: /Cancel booking at Southbank/ }).click();
  await expect(page.getByText('Booking cancelled.')).toBeVisible();
  await expect(page.getByText('No bookings for this date.')).toBeVisible();
});

test('the calendar follows a manually entered date and can still be browsed separately', async ({ page }) => {
  await mockReads(page);
  const interval = { startsAt: '2026-12-13T14:00:00Z', endsAt: '2026-12-13T16:00:00Z' };
  await page.route('**/api/chargers/*/occupancy?*', (route) => {
    const from = new URL(route.request().url()).searchParams.get('from');
    return route.fulfill({ json: { intervals: from === '2026-12-13T00:00:00Z' ? [interval] : [] } });
  });

  await page.goto('/');
  const date = page.getByLabel('Date', { exact: true });
  const calendar = page.getByRole('region', { name: 'Charger calendar' });
  await date.fill('2026-12-13');
  await expect(calendar.getByRole('button', { name: /Sun,? 13 Dec, has bookings/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(calendar.getByRole('listitem')).toHaveText(/14:00 – 16:00/);

  await date.fill('2026-12-14');
  await expect(calendar.getByRole('button', { name: /Mon,? 14 Dec/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(calendar.getByRole('button', { name: /Sun,? 13 Dec, has bookings/ })).toBeVisible();
  await calendar.getByRole('button', { name: 'Next seven days' }).click();
  await expect(calendar.getByRole('button', { name: /Sun,? 20 Dec/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(date).toHaveValue('2026-12-14');
});

test('the calendar draws each portion of a reservation that crosses midnight', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 850 });
  await mockReads(page);
  await page.route('**/api/chargers/*/occupancy?*', (route) => route.fulfill({ json: { intervals: [
    { startsAt: '2026-11-27T22:30:00Z', endsAt: '2026-11-28T00:30:00Z' },
  ] } }));
  await page.goto('/');
  const calendar = page.getByRole('region', { name: 'Charger calendar' });
  const block = calendar.locator('.calendar-timeline-booking');
  await expect(calendar.getByRole('listitem')).toHaveText('22:30 – 24:00');
  await expect(calendar.getByRole('img', { name: 'Continues into the next day' })).toBeVisible();
  expect(await block.evaluate((element) => Number.parseFloat(element.style.width))).toBeCloseTo(100 * 1.5 / 24);

  await calendar.getByRole('button', { name: /Sat,? 28 Nov, has bookings/ }).click();
  await expect(calendar.getByRole('listitem')).toHaveText('00:00 – 00:30');
  await expect(calendar.getByRole('img', { name: 'Started the previous day' })).toBeVisible();
  expect(await block.evaluate((element) => Number.parseFloat(element.style.width))).toBeCloseTo(100 * 0.5 / 24);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('the calendar scales bookings to short and long local days and distinguishes repeated times', async ({ page }) => {
  await mockReads(page);
  await page.route('**/api/chargers/*/occupancy?*', (route) => route.fulfill({ json: { intervals: [
    { startsAt: '2027-03-28T00:30:00Z', endsAt: '2027-03-28T01:30:00Z' },
    { startsAt: '2027-10-31T00:30:00Z', endsAt: '2027-10-31T01:30:00Z' },
  ] } }));
  await page.goto('/');
  const date = page.getByLabel('Date', { exact: true });
  const calendar = page.getByRole('region', { name: 'Charger calendar' });
  const block = calendar.locator('.calendar-timeline-booking');

  await date.fill('2027-03-28');
  await expect(calendar.getByRole('listitem')).toHaveText('00:30 UTC+00:00 – 02:30 UTC+01:00');
  expect(await block.evaluate((element) => Number.parseFloat(element.style.width))).toBeCloseTo(100 / 23);

  await date.fill('2027-10-31');
  await expect(calendar.getByRole('listitem')).toHaveText('01:30 UTC+01:00 – 01:30 UTC+00:00');
  expect(await block.evaluate((element) => Number.parseFloat(element.style.width))).toBeCloseTo(100 / 25);
});

test('booking summary checks overlaps after midnight and reports when the loaded week cannot confirm availability', async ({ page }) => {
  await mockReads(page);
  const interval = { startsAt: '2026-12-04T00:30:00Z', endsAt: '2026-12-04T01:30:00Z' };
  await page.route('**/api/chargers/*/occupancy?*', (route) => {
    const range = new URL(route.request().url()).searchParams;
    const hasInterval = Date.parse(range.get('from')!) < Date.parse(interval.endsAt) &&
      Date.parse(range.get('to')!) > Date.parse(interval.startsAt);
    return route.fulfill({ json: { intervals: hasInterval ? [interval] : [] } });
  });
  await page.goto('/');
  await page.getByLabel('Date', { exact: true }).fill('2026-12-03');
  const time = page.getByLabel('Start time');
  await time.fill('23:00');
  await expect(page.getByText(/This time overlaps an existing booking/)).toBeVisible();
  await time.fill('22:30');
  await expect(page.getByText('No conflicts in the latest calendar.')).toBeVisible();
  await page.getByRole('button', { name: 'Next seven days' }).click();
  await expect(page.getByText('Availability will be checked when you book.')).toBeVisible();
});

test('booking feedback stays in place when a slot changes from clear to occupied or past', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 850 });
  await mockReads(page);
  await page.route('**/api/chargers/*/occupancy?*', (route) => route.fulfill({ json: { intervals: [
    { startsAt: '2026-11-27T14:00:00Z', endsAt: '2026-11-27T16:00:00Z' },
  ] } }));
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Language' }).selectOption('pl');
  await page.evaluate(() => document.fonts.ready);

  const form = page.locator('form');
  const start = form.getByLabel('Godzina rozpoczęcia');
  const confirm = form.getByRole('button', { name: 'Potwierdź rezerwację' });
  const alert = form.getByRole('alert');
  const layout = () => form.evaluate((element) => ({
    height: element.getBoundingClientRect().height,
    buttonTop: element.querySelector('button')!.getBoundingClientRect().top - element.getBoundingClientRect().top,
  }));

  await start.fill('17:00');
  await expect(form.getByRole('status')).toHaveText('Brak kolizji w aktualnym kalendarzu.');
  const initialLayout = await layout();
  await start.fill('14:30');
  await expect(alert).toHaveText('Ten termin pokrywa się z rezerwacją. Zmień godzinę lub ładowarkę.');
  expect(await layout()).toEqual(initialLayout);

  await start.fill('09:00');
  await confirm.click();
  await expect(alert).toHaveText('Wybierz godzinę rozpoczęcia w przyszłości.');
  await expect(form.getByRole('status')).toBeEmpty();
  expect(await layout()).toEqual(initialLayout);
});

test('completed and cancelled bookings are found in history without booking actions', async ({ page }) => {
  await mockReads(page);
  const booking = { chargerId: charger.id, durationHours: 1, canceledAt: null };
  await page.route('**/api/reservations', (route) => route.fulfill({ json: { reservations: [
    { ...booking, id: 'past', startsAt: '2026-11-26T08:00:00Z', endsAt: '2026-11-26T09:00:00Z' },
    { ...booking, id: 'upcoming', startsAt: '2026-11-28T08:00:00Z', endsAt: '2026-11-28T09:00:00Z' },
    { ...booking, id: 'cancelled', startsAt: '2026-11-29T08:00:00Z', endsAt: '2026-11-29T09:00:00Z', canceledAt: snapshot.fetchedAt },
  ] } }));
  await page.goto('/');
  await expect(page.getByText('Upcoming', { exact: true })).toBeVisible();
  await page.getByText('Booking history (2)', { exact: true }).click();
  const history = page.locator('.booking-history');
  await expect(history.getByText('Completed', { exact: true })).toBeVisible();
  await expect(history.getByText('Cancelled', { exact: true })).toBeVisible();
  await expect(history.getByRole('button')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Cancel booking at/ })).toHaveCount(1);
});

test.describe('browser set to Warsaw time', () => {
  test.use({ timezoneId: 'Europe/Warsaw' });

  test('shows and books the same instant even when the local date changes', async ({ page }) => {
    await mockReads(page);
    await page.route('**/api/session', (route) => route.fulfill({ status: 204 }));
    await page.route('**/api/reservations', (route) => {
      if (route.request().method() === 'GET') return route.fulfill({ json: { reservations: [] } });
      expect(route.request().postDataJSON()).toEqual({
        chargerId: charger.id, startsAt: window.startsAt, durationHours: 3,
      });
      return route.fulfill({ status: 201, json: { reservation: {
        id: 'local-time-booking', chargerId: charger.id, ...window, durationHours: 3, canceledAt: null,
      } } });
    });

    await page.goto('/');
    await expect(page.getByText('Your local time (Europe/Warsaw)')).toBeVisible();
    await expect(page.getByRole('button', { name: /tomorrow.*cleanest/i })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('slider')).toHaveAttribute('aria-valuetext', /01:00 – 01:30 · 0%$/);
    await expect(page.locator('.trend-ticks span').last()).toHaveText('01:00');
    const recommendation = page.getByRole('region', { name: 'Best time to charge' });
    await expect(recommendation.getByText(/Sun,? 29 Nov/)).toBeVisible();
    await expect(recommendation.locator('time')).toHaveText(['00:00', '03:00']);

    const occupancy = page.waitForRequest((request) => {
      const url = new URL(request.url());
      return url.pathname.endsWith('/occupancy') && url.searchParams.get('from') === window.startsAt;
    });
    await page.getByRole('button', { name: 'Use this time' }).click();
    await expect(page.getByLabel('Date', { exact: true })).toHaveValue('2026-11-29');
    await expect(page.getByLabel('Start time')).toHaveValue('00:00');
    await occupancy;
    await expect(page.getByRole('button', { name: /Sun,? 29 Nov/ })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Confirm booking' }).click();
    await expect(page.locator('form').getByRole('status')).toContainText('00:00 – 03:00');
  });

  test('requires a choice for repeated local times and rejects a spring-forward gap', async ({ page }) => {
    await mockReads(page);
    await page.goto('/');
    await page.getByLabel('Date', { exact: true }).fill('2027-10-31');
    await page.getByLabel('Start time').fill('02:30');
    await expect(page.getByLabel('This time occurs twice').getByRole('option', { name: 'UTC+02:00' })).toHaveCount(1);
    await expect(page.getByLabel('This time occurs twice').getByRole('option', { name: 'UTC+01:00' })).toHaveCount(1);

    await page.getByLabel('Date', { exact: true }).fill('2027-03-28');
    await page.getByRole('button', { name: 'Confirm booking' }).click();
    await expect(page.getByRole('alert')).toContainText('This time does not occur');
  });
});

test('language and theme persist, and both layouts fit mobile through desktop', async ({ page }) => {
  await mockReads(page);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Dark theme' }).click();
  await expect(root).toHaveAttribute('data-theme', 'light');

  for (const language of ['en', 'pl'] as const) {
    const label = language === 'en' ? 'Language' : 'Język';
    if (language === 'pl') await page.getByRole('combobox', { name: 'Language' }).selectOption('pl');
    await expect(page.getByRole('combobox', { name: label })).toHaveValue(language);
    for (const theme of ['light', 'dark']) {
      if (await root.getAttribute('data-theme') !== theme) {
        await page.getByRole('button', { name: language === 'en' ? 'Dark theme' : 'Tryb ciemny' }).click();
      }
      await expect(root).toHaveAttribute('data-theme', theme);
      for (const width of [320, 390, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      }
    }
  }

  await expect(page.getByRole('heading', { name: 'Miks energetyczny' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Kalendarz ładowarki' })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 900 });
  await expect(page.getByRole('slider')).toBeVisible();
  const recommendation = await page.getByRole('region', { name: 'Najlepsza pora na ładowanie' }).boundingBox();
  const detail = await page.getByRole('region', { name: /Szczegóły prognozy/ }).boundingBox();
  expect(recommendation!.y + recommendation!.height).toBeLessThan(detail!.y);
  await page.getByRole('link', { name: 'Najlepszy termin' }).click();
  await expect(page).toHaveURL(/#best-time$/);
  await page.reload();
  await expect(root).toHaveAttribute('lang', 'pl-PL');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('heading', { name: 'Zaplanuj czystsze ładowanie.' })).toBeVisible();
});

test('half-hour chart exposes zero, missing data and the next reading to a keyboard user', async ({ page }) => {
  await mockReads(page);
  await page.goto('/');
  const slider = page.getByRole('slider', { name: 'Half-hour interval' });
  await expect(slider).toHaveAttribute('aria-valuetext', /00:00 – 00:30 · 0%$/);
  await slider.press('ArrowRight');
  await expect(slider).toHaveAttribute('aria-valuetext', /00:30 – 01:00 · No data$/);
  await slider.press('ArrowRight');
  await expect(slider).toHaveAttribute('aria-valuetext', /01:00 – 01:30 · 80\.5%$/);
  await page.getByRole('combobox', { name: 'Language' }).selectOption('pl');
  await expect(page.getByRole('slider', { name: 'Półgodzinny przedział' })).toHaveAttribute('aria-valuetext', /80,5\s?%$/);
});

test('calendar export preserves UK clock changes and escapes and folds UTF-8 text', async ({ page }) => {
  await mockReads(page);
  const unicodeName = 'Ładowarka ' + 'Ż'.repeat(40);
  await page.route('**/api/chargers', (route) => route.fulfill({
    json: { chargers: [{ ...charger, name: unicodeName, location: 'A, B; C\\D\nE' }] },
  }));
  await page.route('**/api/reservations', (route) => route.fulfill({
    json: { reservations: [
      { id: 'export-1', chargerId: charger.id, startsAt: '2027-10-31T01:30:00+01:00',
        endsAt: '2027-10-31T01:30:00+00:00', durationHours: 1, canceledAt: null },
      { id: 'cancelled-1', chargerId: charger.id, ...window, durationHours: 3, canceledAt: '2026-11-27T09:00:00Z' },
    ] },
  }));
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Language' }).selectOption('pl');
  const exports = page.getByRole('button', { name: /Dodaj rezerwację ładowarki/ });
  await expect(exports).toHaveCount(1);
  const downloaded = page.waitForEvent('download');
  await exports.click();
  const file = await downloaded;
  expect(file.suggestedFilename()).toBe('green-current-export-1.ics');
  const path = await file.path();
  const contents = await readFile(path, 'utf8');
  const logicalLines = contents.replace(/\r\n /g, '');
  expect(logicalLines).toContain('DTSTART:20271031T003000Z\r\nDTEND:20271031T013000Z\r\n');
  expect(logicalLines).toContain('SUMMARY:Ładowanie samochodu · ' + unicodeName + '\r\n');
  expect(logicalLines).toContain('LOCATION:A\\, B\\; C\\\\D\\nE\r\n');
  expect(contents.split('\r\n').every((line) => Buffer.byteLength(line, 'utf8') <= 75)).toBe(true);
});
