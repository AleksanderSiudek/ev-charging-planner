# EV Charging Planner

![CI](https://github.com/AleksanderSiudek/ev-charging-planner/actions/workflows/ci.yml/badge.svg)

Web app for electric-car drivers in the UK. It shows how green the electricity mix is over the next three days (data from the [Carbon Intensity API](https://carbonintensity.org.uk/)), finds the cleanest time to charge and lets you reserve a charger.

- **Backend:** Java 21, Spring Boot 3.3, Maven, PostgreSQL (Neon), Flyway
- **Frontend:** React 19, TypeScript, Vite, Chart.js
- **Live app:** https://energy-mix-frontend-d4cf.onrender.com (free tier: the first request after a break can take up to a minute while the backend wakes up)

The two apps live in `backend/` and `frontend/` and only talk over the HTTP API. More detail in [`backend/README.md`](backend/README.md) and [`frontend/README.md`](frontend/README.md).

## Running locally

Backend (JDK 21; the three database variables are described in [`backend/README.md`](backend/README.md#database)):

```bash
cd backend
export SPRING_DATASOURCE_URL=... SPRING_DATASOURCE_USERNAME=... SPRING_DATASOURCE_PASSWORD=...
mvn spring-boot:run      # http://localhost:8080
```

Frontend:

```bash
cd frontend
npm install
npm run dev              # http://localhost:5173, /api is proxied to the backend
npm run dev:mock         # chargers and reservations from memory, no database needed
```

Tests: `cd backend && mvn verify` and `cd frontend && npm run test:coverage`. Both fail when a class or file drops below 80% coverage.

## API

| Method | Path                          | Description                                          |
|--------|-------------------------------|------------------------------------------------------|
| GET    | `/api/energy-mix`             | Average mix per fuel and clean-energy share for today and the next 2 days |
| GET    | `/api/charging-window?hours=N`| Cleanest `N`-hour window (1-6) in the next 48 h      |
| GET    | `/api/chargers`               | All chargers (3 are seeded by a migration)           |
| GET    | `/api/reservations`           | All reservations, sorted by start time               |
| POST   | `/api/reservations`           | Create a reservation (`chargerId`, `startTime`, `durationHours`, `driverName`) |
| DELETE | `/api/reservations/{id}`      | Cancel a reservation                                 |

Clean energy means biomass, nuclear, hydro, wind and solar. Every error has the same body, `{timestamp, status, code, message}`. Codes worth knowing: `INVALID_PARAMETER` (400), `RESERVATION_IN_PAST` (400), `NOT_FOUND` (404), `SLOT_TAKEN` (409), `UPSTREAM_UNAVAILABLE` (502).

## Main decisions

- **Booking rules live in the backend.** A reservation lasts 1-6 hours, cannot start in the past and cannot overlap another one on the same charger (back-to-back is fine). The frontend repeats the checks only to give quick feedback. To stop two people booking the same slot at once, `create` locks the charger row first.
- **PostgreSQL with Flyway.** The schema is versioned SQL in `db/migration`, Hibernate only validates it. Tests run on in-memory H2 so they need no network.
- **UK time.** Days are grouped by their date in `Europe/London`, not UTC, so "today" is right during summer time. The frontend shows and accepts times in UK time too.
- **The upstream API is not trusted.** The client drops intervals that are malformed, duplicated or out of range, and answers 502 if nothing usable is left. The best-window search only accepts windows made of consecutive intervals, so gaps in the data cannot give a wrong answer. Successful responses are cached for 10 minutes.
- **Best window starts at the next half hour**, so it is never in the past and "Reserve this window" always works.
- **Own week calendar** instead of a library: it only has to show reservations per charger, so it is small and its layout logic is unit-tested.
- **Errors are translated by their `code`**, so the same problem reads the same, in the right language, everywhere.

## Extras

- Dark and light theme, English and Polish, responsive layout
- Comparison of the three days (summary tiles, a pie chart per day, one stacked chart)
- "Reserve this window" pre-fills the reservation form with the best window
- Week calendar, "only mine" and "show past" filters, cancel with confirmation
- CSV export of reservations (UTF-8 with BOM for Excel, cells escaped against formula injection)

## What is tested and why

- **Backend:** the booking rules first, because a mistake there means a double-booked charger. They run against a real in-memory database, not a mocked repository, since the overlap rule is a query. Then the energy logic (averages, window search across midnight, ties, gaps), the upstream client (bad data, failures, caching) and the HTTP contract (every invalid input gives a 400 with the same body).
- **Frontend:** pure logic with the nasty cases (UK time across clock changes, calendar layout, validation, CSV escaping), then the user flows with the API mocked (reserve, taken slot, cancel, retry, pre-filled form).
- **Not tested on purpose:** Chart.js drawing and pixel-level layout (checked by hand in a browser), and the concurrent-booking race, which cannot be reproduced reliably in one in-memory test.

## Known limitations

- **No user accounts.** A reservation only has a free-text `driverName`, and "my reservations" is a filter in the browser. Anyone can cancel any reservation. The next step would be sign-in and an owner on each reservation.
- **`GET /api/reservations` returns everything**, with no paging. Fine for a few chargers; I would add a date range for real traffic.
- **Cancelling deletes the row**, so there is no history.
- **Free tiers sleep.** The first request after a break to Render or Neon can take several seconds.

## Deployment

`render.yaml` defines two Render services: the backend as a Docker web service and the frontend as a static site. The database credentials are entered in the Render dashboard, not in the repository. After the first deploy set `VITE_API_URL` (frontend) to the backend URL and `ENERGYMIX_CORS_ALLOWED_ORIGINS` (backend) to the frontend URL.
