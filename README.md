# LINK TO APP
https://green-current.vercel.app/

# Green Current

An EV charging planner for Great Britain with English and Polish interfaces. Compare three days of electricity generation, find the cleanest forecast window for a 1–6 hour charge, and book or cancel a charger.

## Local setup

Run the [API](https://github.com/KosteckHD/codibly_backend) and its PostgreSQL database first. With Node.js 24 and npm, run:

```powershell
npm ci
npm run dev
```

Open `http://localhost:5173`. Vite forwards `/api` to `http://127.0.0.1:3107`, preserving the frontend origin for the booking session. If the API runs on a different port, copy `.env.example` to `.env` and set `API_PROXY_TARGET`.

## Implementation

- The dashboard compares clean share and source mix. Interval counts show partial forecasts. Drivers can use a suggested time to fill the booking form, then choose any available charger and edit the time as needed.
- Forecast days and the recommendation search use `Europe/London`. The interface displays hours in the browser's time zone. The booking form and seven-day availability calendar use local dates, handle clock changes, and send exact instants to the API.
- The request client centralises API errors and deadlines. Changing a selection aborts the previous read. The calendar and booking list refresh after booking or cancellation. Booking ownership follows the browser's first-party, HTTP-only cookie.

## Verification

```powershell
npm run build
npx playwright install chromium
npm test
```

The browser suite mocks the HTTP boundary. It covers missing forecasts, slow responses arriving out of order, windows across midnight, local clock changes and booking conflicts. It also checks that a forecast shown on a different local date submits the same instant, and verifies both themes and languages from 320 to 1440px, keyboard navigation in the chart and the contents of a downloaded calendar event.

## Extras

- **Light and dark themes.** The first visit follows the system theme. An explicit choice is saved in the browser.
- **Responsive layout.** The forecast and booking grids reflow on narrow screens. Both languages retain the full comparison, chart, reservation form and seven-day calendar.
- **English and Polish.** The header switches the language of the interface, including dates, percentages, errors and accessibility labels.
- **Calendar export.** “Add to calendar” downloads a `.ics` file for an active reservation. Import it in your calendar app. The file is a snapshot of the booking. [iCalendar format](https://www.rfc-editor.org/rfc/rfc5545).
- **Custom forecast charts.** Stacked bars compare the daily fuel mix. The selected day has a separate half-hour chart with a keyboard-operable reading control. Dashed marks indicate missing readings and the scale distinguishes them from measured zeroes. Run the current API version for the half-hour chart.

## Hosting

Build with `npm ci` and `npm run build` and serve `dist/` over HTTPS. Configure the frontend host to forward `/api/*` to the deployed API and set the API's `WEB_ORIGIN` to the public frontend origin. This keeps requests and the booking cookie on the same origin.

For submission, verify the public URL, database-backed booking and cancellation, and the half-hour chart on the deployed versions of both repositories.
