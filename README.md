# Green Current

An English-language EV charging planner for Great Britain. Compare three days of electricity generation, find the cleanest forecast window for a 1–6 hour charge, and book or cancel a charger.

## Local setup

Run the [API](https://github.com/KosteckHD/codibly_backend) and its PostgreSQL database first. With Node.js 24 and npm, run:

```powershell
npm ci
npm run dev
```

Open `http://localhost:5173`. Vite forwards `/api` to `http://127.0.0.1:3107`, preserving the frontend origin for the booking session. If the API runs on a different port, copy `.env.example` to `.env` and set `API_PROXY_TARGET`.

## Implementation

- The dashboard compares clean share and source mix. Interval counts show partial forecasts. Drivers can use a suggested time to fill the booking form, then choose any available charger and edit the time as needed.
- The availability calendar shows seven UK calendar days at a time. The booking form detects UK clock changes and distinguishes the two occurrences of a repeated local time.
- The request client centralises API errors and deadlines. Changing a selection aborts the previous read. The calendar and booking list refresh after booking or cancellation. Booking ownership follows the browser's first-party, HTTP-only cookie.

## Verification

```powershell
npm run build
npx playwright install chromium
npm test
```

The browser suite mocks just the HTTP boundary. It prioritises missing forecast coverage, an older recommendation arriving late, a recommendation that crosses midnight, the UK clock change, and a booking conflict followed by a successful booking and cancellation. These scenarios exercise the state transitions a driver relies on when choosing and reserving a charge.

## Hosting

Build with `npm ci` and `npm run build` and serve `dist/` over HTTPS. Configure the frontend host to forward `/api/*` to the deployed API and set the API's `WEB_ORIGIN` to the public frontend origin. This keeps requests and the booking cookie on the same origin.
