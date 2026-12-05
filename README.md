# EV Charging Planner

Web app for electric-car drivers in the UK: see how green the electricity mix is over the next days (via the [Carbon Intensity API](https://carbonintensity.org.uk/)), find the cleanest time to charge, and reserve a charger.

## Stack

- **Backend**: Java 21, Spring Boot 3.3, Maven
- **Frontend**: React 19, TypeScript, Vite, Chart.js (no UI framework, router or calendar library)

The two apps live in `backend/` and `frontend/`; each has its own README, build, tests and deployment, and they only communicate over the HTTP API below.

## Features

- Energy mix for today / tomorrow / day after tomorrow, broken down per fuel type, with a clean-energy percentage per day. The cleanest day is highlighted and the three days can be compared side by side.
- Optimal EV charging window: given a duration (1–6h), finds the window in the next 48h with the highest average clean-energy percentage, and offers to reserve it in one click.
- Charger reservations: pick a charger, a start time and 1–6 hours; see reservations in a week calendar and a list; cancel them; export them to CSV.
- Dark and light theme, English and Polish, responsive layout (phone to desktop).

## API

| Method | Path                             | Description                                    |
|--------|-----------------------------------|-------------------------------------------------|
| GET    | `/api/energy-mix`                 | Returns the average mix for today and the next 2 days |
| GET    | `/api/charging-window?hours=N`    | Returns the optimal `N`-hour charging window (`N` in 1–6) |

Clean fuels: `biomass`, `nuclear`, `hydro`, `wind`, `solar` (`FuelType.isClean()`).

```json
// GET /api/energy-mix
[{ "date": "2026-12-04",
   "fuelAverages": { "biomass": 7.1, "gas": 52.3, "nuclear": 10.4, "wind": 19.0, "...": 0 },
   "cleanEnergyPercentage": 39.0 }]

// GET /api/charging-window?hours=3
{ "startDateTime": "2026-12-05T02:00:00Z",
  "endDateTime": "2026-12-05T05:00:00Z",
  "averageCleanEnergyPercentage": 72.4 }
```

### Errors

Every failure, including framework errors such as an unknown path, returns the same body:

```json
{ "timestamp": "2026-12-04T12:24:42Z", "status": 400, "code": "INVALID_PARAMETER",
  "message": "hours must be less than or equal to 6" }
```

| Status | `code`                                  | When                                                   |
|--------|------------------------------------------|---------------------------------------------------------|
| 400    | `INVALID_PARAMETER` / `MISSING_PARAMETER` | `hours` missing, not an integer, or outside 1–6        |
| 404    | `NOT_FOUND`                              | Unknown path                                           |
| 405    | `METHOD_NOT_ALLOWED`                     | A method the endpoint does not support (e.g. `POST /api/energy-mix`) |
| 502    | `UPSTREAM_UNAVAILABLE`                   | Carbon Intensity API failed, timed out or sent too little data |
| 500    | `INTERNAL_ERROR`                         | Our own bug (details are logged, never returned)       |

### Chargers and reservations

The backend implements this contract and stores the data in PostgreSQL (Neon). `npm run dev:mock` (see below) serves the same API from memory, so the frontend can be developed without a database.

| Method | Path                       | Success | Description                                  |
|--------|-----------------------------|---------|-----------------------------------------------|
| GET    | `/api/chargers`             | 200     | All chargers (at least 3 are seeded in the database) |
| GET    | `/api/reservations`         | 200     | All reservations, sorted by `startTime`       |
| POST   | `/api/reservations`         | 201     | Create a reservation, returns it              |
| DELETE | `/api/reservations/{id}`    | 204     | Cancel a reservation                          |

```json
// GET /api/chargers
[{ "id": 1, "name": "Charger A1", "location": "Kings Cross, London" }]

// POST /api/reservations   (request)
{ "chargerId": 1, "startTime": "2026-12-05T02:30:00Z", "durationHours": 2, "driverName": "Alex Driver" }

// POST /api/reservations   (201 response) and the items of GET /api/reservations
{ "id": 7, "chargerId": 1, "chargerName": "Charger A1", "driverName": "Alex Driver",
  "startTime": "2026-12-05T02:30:00Z", "endTime": "2026-12-05T04:30:00Z" }
```

Rules the backend enforces (the frontend mirrors them only to give feedback before sending):

| Status | `code`                | When                                                                            |
|--------|-----------------------|----------------------------------------------------------------------------------|
| 400    | `INVALID_PARAMETER`   | `durationHours` is not a whole number 1–6, `driverName` is blank or over 50 characters, `startTime` is not an ISO instant |
| 400    | `RESERVATION_IN_PAST` | `startTime` is before now                                                       |
| 404    | `NOT_FOUND`           | Unknown `chargerId`, or `DELETE` of an unknown reservation                      |
| 409    | `SLOT_TAKEN`          | The same charger is already reserved in an overlapping time range               |

Two reservations overlap when `start < otherEnd && end > otherStart`, so back-to-back reservations are fine and different chargers can be booked at the same time. Errors use the same body as above. For browsers on another origin, CORS must allow `GET`, `POST` and `DELETE`.

There are no user accounts: a reservation carries a free-text `driverName`, and "my reservations" in the UI means the ones made under the name saved in that browser.

## Design notes

- **PostgreSQL on Neon, schema owned by Flyway.** The task asks for a relational cloud database; Neon's free tier is plain PostgreSQL. Schema changes are versioned SQL files that run at startup, and Hibernate only validates them, so the database cannot drift from the code. Chargers are seeded by a migration. Details in [`backend/README.md`](backend/README.md).
- **Booking rules live in the backend.** Overlap, past start and 1–6 hours are enforced in `ReservationService` (the frontend only mirrors them for quick feedback), and concurrent bookings of one charger are serialised with a row lock, so two drivers cannot get the same slot.
- **Backend tests: rules first.** The most valuable tests are the booking rules against a real in-memory database (every overlap shape, back-to-back, different chargers, past start), then the HTTP contract and input validation; see [the backend test list](backend/README.md#what-the-tests-cover). Frontend reasoning is under [Frontend](#what-the-frontend-tests-cover-and-why).
- **UK time zone.** Intervals are grouped by their date in `Europe/London`, not UTC, so "today" is correct during BST. The frontend also displays times in UK time.
- **Resilient upstream client.** `CarbonIntensityClient` has connect/read timeouts, turns HTTP errors, timeouts, malformed JSON and empty bodies into one `UpstreamUnavailableException` (HTTP 502), and caches successful responses for 10 minutes (Caffeine), so page loads don't hit the API every time. Failures are never cached.
- **The upstream is not trusted blindly.** `CarbonIntensityClient` keeps only well-formed intervals: shares between 0 and 100, a non-empty mix, exactly 30 minutes long, inside the requested range, no duplicates. Anything else is dropped (and logged) instead of silently distorting an average, and if nothing usable is left the client answers 502.
- **The best window can always be reserved.** The search starts at the next half-hour boundary, not at the interval that is already running, so the suggested start is never in the past and "Reserve this window" cannot be refused for that reason. The tests pin the boundary cases (mid-interval, exactly on the boundary, a fraction of a second after it).
- **Gaps in the data.** The charging-window search only considers windows made of consecutive intervals, and fails with a 502 (not a crash) if the API returns fewer intervals than the window needs.
- **API boundary quirk.** The Carbon Intensity API also returns the interval that *ends* at `from`; the client hides this by nudging the start by one minute, so callers just ask for "intervals between A and B".
- **Declarative validation.** The 1–6 range is `@Min`/`@Max` on the controller parameter, so it is visible in the endpoint signature.
- **Typed fuels.** `FuelType` is an enum that knows whether it is clean; an unknown fuel from the API maps to `OTHER` instead of breaking parsing. The frontend has the matching `FuelType` union.
- **Frontend data fetching.** `useAsyncAction` is the single loading/error state machine behind every request (`useEnergyMix`, `useChargingWindow`, `useChargers`, `useReservations`). It aborts the previous request when a new one starts and on unmount. Users see a skeleton while loading and a plain-language message (with *Try again*) on failure, never raw HTTP codes.

## Conscious trade-offs and known limitations

Things I decided not to do (or to do in the simplest way), with the reason and what I would change next.

1. **No user accounts.** A reservation carries a free-text `driverName`, and "my reservations" is a frontend filter on the name saved in the browser. So anyone can book under any name and cancel any reservation they know the id of. The task does not ask for authentication, and adding it would change the API and the UI; next step would be sign-in, an owner on each reservation and a 403 for other people's reservations.
2. **Double booking is prevented by a row lock, not by the database alone.** The overlap check plus a pessimistic lock on the charger serialises bookings of one charger. A PostgreSQL exclusion constraint (`btree_gist`) would make it impossible at the data level, but it is PostgreSQL-only and the tests run on H2. The concurrency itself is not covered by an automated test, because it cannot be reproduced reliably in a single in-memory test.
3. **`GET /api/reservations` returns everything.** No pagination or date filter: with a handful of chargers the list is small, and the frontend needs all of it for the calendar. With real traffic I would add a `from`/`to` range.
4. **Any start time, any date.** The API accepts any instant that is not in the past and sets no upper limit on how far ahead one can book; the 1–6 whole hours rule is the only length rule. Opening hours, slot alignment or a booking horizon were not in the task.
5. **Cancelling deletes the row.** There is no history or soft delete, so a cancelled reservation cannot be audited later. For a demo this keeps the schema and the queries simple.
6. **Chargers are read-only.** They are seeded by a migration and there is no API to add or edit them.
7. **Stale data is never shown.** Successful Carbon Intensity responses are cached for 10 minutes, but if the API fails the app reports a 502 instead of serving older data, because a "best time to charge" computed from outdated forecasts would be misleading.
8. **No rate limiting.** Nothing protects the API from a client that floods it; a production deployment would put that in front (gateway or a filter).
9. **Free tiers.** The database (Neon) and the web service pause when idle, so the first request after a break can take a few seconds.
10. **The dev mock is not a backend.** `npm run dev:mock` follows the contract but keeps data in memory and is development tooling only; it does not reproduce every rule (for example the lock) and must never be deployed.

## Frontend

### Decisions

- **Everything is UK time.** Chargers and energy data are in the UK, so times are shown, and reservation start times are entered, in UK time (GMT/BST). `ukLocalToIso` converts what a user types into a UTC instant for the API and handles the clock-change days; the zone label is always "GMT"/"BST", also in Polish.
- **Errors are translated by code, not by text.** The backend's error `code` (e.g. `SLOT_TAKEN`) selects a translated message, so a taken slot reads the same, and in the right language, wherever it happens. Unknown client errors show the backend's message; anything else gets a generic one.
- **Own week calendar** instead of a calendar library: it needs to do one thing (show reservations by charger, splitting those that cross midnight and placing overlapping ones side by side), which keeps the bundle small and the layout code unit-tested (`lib/calendar.ts`).
- **Hash routes** (`#/mix`, `#/window`, `#/reservations`) in a 15-line hook: no router dependency, and deep links work on any static host.
- **Client-side validation mirrors the backend rules** for fast feedback, but the backend stays the authority; every server error is still shown properly.
- **Typed translations.** The Polish dictionary is typed against the English one, so a missing key is a compile error; a test also checks both languages use the same `{placeholders}`.

### Extras beyond the requirements

- Dark and light theme (follows the system, remembered per browser).
- English and Polish, switchable at runtime (follows the browser language at first, remembered).
- Responsive layout: phone to desktop, the reservation table turns into cards on small screens.
- Comparison of the three days: summary tiles with the cleanest day marked, a pie chart per day, and a stacked chart with all three side by side.
- "Reserve this window": the best charging window pre-fills the reservation form.
- CSV export of the reservations that are currently shown (UTF-8 with BOM for Excel; cells are escaped so a name like `=HYPERLINK(...)` cannot run as a formula).
- Calendar highlights your own reservations; "only mine" and "show past" filters; cancel asks for confirmation.
- Accessibility basics: labelled fields with linked error messages, `aria-live` status/alert messages, keyboard focus styles, reduced-motion support.

### Running it without the reservations backend

```bash
cd frontend
npm run dev:mock
```

serves `/api/chargers` and `/api/reservations` from memory (3 chargers and a few sample reservations, reset on restart), following the contract above, while `/api/energy-mix` and `/api/charging-window` still go to the real backend on port 8080. It is development tooling (`frontend/dev/`) and is not part of the production build.

### What the frontend tests cover, and why

- **Pure logic, with the nasty cases** (`lib/`): UK-time conversion across both clock changes, week/calendar layout (midnight splits, overlaps), validation, CSV escaping. A mistake here silently books the wrong slot or exports a wrong file, and these functions are quick to test thoroughly.
- **User flows with the API mocked** (components and views): create a reservation, a taken slot, validation errors, cancel with confirmation, retry after a failure, pre-filling from the best window, theme and language switching. These are the behaviours a user would notice breaking.
- **Request handling** (`api`, `useAsyncAction`): error mapping, aborting superseded requests, no state updates after unmount.
- **Translations:** both languages have the same keys and placeholders.
- **Not unit-tested on purpose:** Chart.js drawing (third-party, mocked in tests) and pixel-level layout, which was checked in a real browser at phone and desktop widths.

## Configuration

Backend settings live in `application.properties` and can be overridden with environment variables (Spring relaxed binding), so the same JAR runs in every environment.

| Property                          | Environment variable                  | Default                                  |
|-----------------------------------|----------------------------------------|-------------------------------------------|
| `server.port`                     | `PORT`                                 | `8080`                                    |
| `energymix.carbon-api.base-url`   | `ENERGYMIX_CARBONAPI_BASEURL`          | `https://api.carbonintensity.org.uk`      |
| `energymix.carbon-api.connect-timeout` / `read-timeout` | `ENERGYMIX_CARBONAPI_CONNECTTIMEOUT` / `..._READTIMEOUT` | `2s` / `5s` |
| `energymix.cors.allowed-origins`  | `ENERGYMIX_CORS_ALLOWED_ORIGINS` (comma-separated) | `http://localhost:5173`      |
| `energymix.zone`                  | `ENERGYMIX_ZONE`                       | `Europe/London`                           |
| `spring.datasource.url` / `username` / `password` | `SPRING_DATASOURCE_URL` / `_USERNAME` / `_PASSWORD` | a throw-away local PostgreSQL; set the real values (Neon) in the environment, never in the repo |
| `spring.cache.caffeine.spec`      | `SPRING_CACHE_CAFFEINE_SPEC`           | `maximumSize=100,expireAfterWrite=10m`    |

Frontend: `VITE_API_URL` (backend origin for production builds; empty in dev).

## Running locally

### Backend

Requires JDK 21 (the Mockito version in Spring Boot 3.3 does not support newer JDKs, so run the tests on 21).

```bash
cd backend
mvn spring-boot:run
```

Runs on `http://localhost:8080`.

### Frontend

```bash
cd frontend
npm install
npm run dev        # needs the backend on :8080
npm run dev:mock   # same, but chargers/reservations are served from memory
```

Runs on `http://localhost:5173`, proxied to the backend in dev.

### Tests

```bash
cd backend && mvn test
cd frontend && npm test
```

Coverage (both fail below 80%, so a drop is noticed):

```bash
cd backend && mvn verify          # JaCoCo: every class >= 80% of instructions; report in target/site/jacoco/index.html
cd frontend && npm run test:coverage   # Vitest/v8: every file >= 80% of lines and statements
```

The only things left out of the measurement are the two entry points that contain no logic: `EnergyMixApplication` (just `SpringApplication.run`) and `main.tsx` (mounts `<App />`). Coverage only says that code ran, so the tests also assert the results; see the test lists for what each one protects.

## Deployment

`render.yaml` at the repo root configures two Render.com services:

- `energy-mix-backend` — Docker web service built from `backend/Dockerfile`
- `energy-mix-frontend` — static site built from `frontend/`

The database is a free Neon PostgreSQL project. Its three connection settings (`SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`) are entered once in the Render dashboard for the backend service and are not stored in the repository; Flyway creates the tables and seeds the chargers on the first start.

After the backend is deployed, set `VITE_API_URL` in `render.yaml` (or the Render dashboard) to its public URL so the frontend build points at it, and set `ENERGYMIX_CORS_ALLOWED_ORIGINS` on the backend to the frontend's public URL. Render provides `PORT` automatically.
