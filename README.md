# Energy Mix App

Web app showing the UK electricity generation mix (via the [Carbon Intensity API](https://carbonintensity.org.uk/)) and finding the optimal time window to charge an EV based on clean energy availability.

## Stack

- **Backend**: Java 21, Spring Boot 3.3, Maven
- **Frontend**: React 19, TypeScript, Vite, Chart.js

## Features

- Energy mix for today / tomorrow / day after tomorrow, broken down per fuel type, with a clean-energy percentage per day.
- Optimal EV charging window: given a duration (1–6h), finds the window in the next 48h with the highest average clean-energy percentage.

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
| 405    | `METHOD_NOT_ALLOWED`                     | Anything but GET                                       |
| 502    | `UPSTREAM_UNAVAILABLE`                   | Carbon Intensity API failed, timed out or sent too little data |
| 500    | `INTERNAL_ERROR`                         | Our own bug (details are logged, never returned)       |

## Design notes

- **UK time zone.** Intervals are grouped by their date in `Europe/London`, not UTC, so "today" is correct during BST. The frontend also displays times in UK time.
- **Resilient upstream client.** `CarbonIntensityClient` has connect/read timeouts, turns HTTP errors, timeouts, malformed JSON and empty bodies into one `UpstreamUnavailableException` (HTTP 502), and caches successful responses for 10 minutes (Caffeine), so page loads don't hit the API every time. Failures are never cached.
- **Gaps in the data.** The charging-window search only considers windows made of consecutive intervals, and fails with a 502 (not a crash) if the API returns fewer intervals than the window needs.
- **API boundary quirk.** The Carbon Intensity API also returns the interval that *ends* at `from`; the client hides this by nudging the start by one minute, so callers just ask for "intervals between A and B".
- **Declarative validation.** The 1–6 range is `@Min`/`@Max` on the controller parameter, so it is visible in the endpoint signature.
- **Typed fuels.** `FuelType` is an enum that knows whether it is clean; an unknown fuel from the API maps to `OTHER` instead of breaking parsing. The frontend has the matching `FuelType` union.
- **Frontend data fetching.** `useAsyncAction` is the single loading/error state machine behind `useEnergyMix` and `useChargingWindow`. It aborts the previous request when a new one starts and on unmount. Users see a skeleton while loading and a plain-language message (with *Try again*) on failure, never raw HTTP codes.

## Configuration

Backend settings live in `application.properties` and can be overridden with environment variables (Spring relaxed binding), so the same JAR runs in every environment.

| Property                          | Environment variable                  | Default                                  |
|-----------------------------------|----------------------------------------|-------------------------------------------|
| `server.port`                     | `PORT`                                 | `8080`                                    |
| `energymix.carbon-api.base-url`   | `ENERGYMIX_CARBONAPI_BASEURL`          | `https://api.carbonintensity.org.uk`      |
| `energymix.carbon-api.connect-timeout` / `read-timeout` | `ENERGYMIX_CARBONAPI_CONNECTTIMEOUT` / `..._READTIMEOUT` | `2s` / `5s` |
| `energymix.cors.allowed-origins`  | `ENERGYMIX_CORS_ALLOWED_ORIGINS` (comma-separated) | `http://localhost:5173`      |
| `energymix.zone`                  | `ENERGYMIX_ZONE`                       | `Europe/London`                           |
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
npm run dev
```

Runs on `http://localhost:5173`, proxied to the backend in dev.

### Tests

```bash
cd backend && mvn test
cd frontend && npm test
```

## Deployment

`render.yaml` at the repo root configures two Render.com services:

- `energy-mix-backend` — Docker web service built from `backend/Dockerfile`
- `energy-mix-frontend` — static site built from `frontend/`

After the backend is deployed, set `VITE_API_URL` in `render.yaml` (or the Render dashboard) to its public URL so the frontend build points at it, and set `ENERGYMIX_CORS_ALLOWED_ORIGINS` on the backend to the frontend's public URL. Render provides `PORT` automatically.
