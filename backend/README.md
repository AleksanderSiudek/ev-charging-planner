# Energy Mix backend

Spring Boot 3.3 REST API (Java 21, Maven). It reads the UK generation mix from the [Carbon Intensity API](https://carbonintensity.org.uk/) and exposes the average mix per day and the cleanest EV charging window. It also stores chargers and reservations in PostgreSQL and enforces the booking rules (1–6 hours, not in the past, no overlap per charger).

The endpoints and error format are in the [root README](../README.md#api). This file covers how to run and navigate the backend.

## Database

The backend stores chargers and reservations in PostgreSQL (hosted on [Neon](https://neon.tech)). Spring Data JPA (Hibernate) reads and writes the data, and **Flyway** owns the schema: every change is a numbered SQL file in `src/main/resources/db/migration/` (`V1__create_chargers.sql`, `V2__seed_chargers.sql`, `V3__create_reservations.sql`) that runs automatically at startup and is recorded in the database. Hibernate only validates that the entities match (`ddl-auto=validate`), it never changes the schema.

**Create the database (about 5 minutes):**

1. Sign up at neon.tech and create a project, choosing a region close to you (and to your Render service).
2. Open the project's *Connection details* and pick the **direct** connection (not the "pooled" one), because Flyway needs a normal connection.
3. Turn the details into the three settings below. The JDBC URL is the host and database name, with `jdbc:postgresql://` in front and `?sslmode=require` at the end.

| Environment variable           | Example                                                              |
|--------------------------------|-----------------------------------------------------------------------|
| `SPRING_DATASOURCE_URL`        | `jdbc:postgresql://ep-example-123.eu-central-1.aws.neon.tech/neondb?sslmode=require` |
| `SPRING_DATASOURCE_USERNAME`   | the role name from Neon                                               |
| `SPRING_DATASOURCE_PASSWORD`   | the password from Neon                                                |

These are secrets: export them in your terminal (or your IDE's run configuration) and enter them in the Render dashboard. Never write them into a file in the repository. The Neon free tier pauses an idle database, so the first request after a pause can take a second or two.

**Tests never use Neon.** They run on an in-memory H2 database in PostgreSQL mode (`src/test/resources/config/application.properties`), so `mvn test` needs no network and no Docker. Keep the migrations to plain, portable SQL so they run on both H2 and PostgreSQL.

## Run

Requires **JDK 21**. Newer JDKs break Mockito on Spring Boot 3.3, so use 21 for the tests too. Running the app needs the three database variables above.

```bash
export SPRING_DATASOURCE_URL=... SPRING_DATASOURCE_USERNAME=... SPRING_DATASOURCE_PASSWORD=...
mvn spring-boot:run     # http://localhost:8080
mvn test                # no database needed
```

With Docker (the same image Render builds):

```bash
docker build -t energy-mix-backend .
docker run -p 8080:8080 energy-mix-backend
```

The port comes from `PORT` (default 8080). Everything else is configured through `application.properties` or the environment variables below.

## Configuration

Settings live in `application.properties` and can be overridden with environment variables.

| Property                          | Environment variable                  | Default                                  |
|-----------------------------------|----------------------------------------|-------------------------------------------|
| `server.port`                     | `PORT`                                 | `8080`                                    |
| `energymix.carbon-api.base-url`   | `ENERGYMIX_CARBONAPI_BASEURL`          | `https://api.carbonintensity.org.uk`      |
| `energymix.carbon-api.connect-timeout` / `read-timeout` | `ENERGYMIX_CARBONAPI_CONNECTTIMEOUT` / `..._READTIMEOUT` | `2s` / `5s` |
| `energymix.cors.allowed-origins`  | `ENERGYMIX_CORS_ALLOWED_ORIGINS` (comma-separated) | `http://localhost:5173`      |
| `energymix.zone`                  | `ENERGYMIX_ZONE`                       | `Europe/London`                           |
| `spring.datasource.url` / `username` / `password` | `SPRING_DATASOURCE_URL` / `_USERNAME` / `_PASSWORD` | local PostgreSQL; set the real values (Neon) in the environment |
| `spring.cache.caffeine.spec`      | `SPRING_CACHE_CAFFEINE_SPEC`           | `maximumSize=100,expireAfterWrite=10m`    |

## Code layout

| Package (`com.energymix`) | Responsibility |
|---|---|
| `controller` | HTTP layer only: request validation (`@Valid`, `@Min`/`@Max`), status codes and delegating to the service |
| `service` | Business logic: grouping by UK date, daily averages, best-window search (`EnergyService`) and the booking rules (`ReservationService`) |
| `repository` | Spring Data repositories for chargers and reservations, incl. the overlap query |
| `client` | The only class that talks to the Carbon Intensity API: timeouts, error translation, caching |
| `exception` | `ApiError` (the one error body), `ErrorCode` and `GlobalExceptionHandler` |
| `config` | Typed settings (`EnergyMixProperties`), CORS (GET, POST, DELETE), `RestClient` and `Clock` beans |
| `model` | `FuelType` enum, API response records (`model.api`), our request/response DTOs (`model.dto`) and the JPA entities `Charger` and `Reservation` (`model.entity`) |

## Decisions worth knowing

- **Best window by simple search.** Every possible window of the 30-minute intervals is summed and the best one wins (the earliest on a tie). With at most 96 intervals and 12 per window that is a few hundred additions, so I chose the obvious loop over a cleverer running sum. A window is accepted only if its intervals are consecutive, so gaps in the API data can never produce a wrong answer.
- **UK local dates.** "Today" and the per-day grouping use `Europe/London`, not UTC, so they stay correct during summer time.
- **Failures are not our 500.** If the Carbon Intensity API fails, times out or returns too little data, the client answers 502 `UPSTREAM_UNAVAILABLE`. Successful responses are cached for 10 minutes; failures are never cached.
- **One error shape.** Every error, including framework ones such as an unknown path, goes through `GlobalExceptionHandler` and comes out as `ApiError`.
- **Injectable time.** The services take a `Clock`, so tests can fix "now".
- **Overlap rule in one query.** Two reservations of the same charger overlap when `existing.start < newEnd && existing.end > newStart` (`ReservationRepository`). The comparisons are strict, so back-to-back bookings are allowed. The database does the check (`exists`), so we never load reservations just to compare them in Java.
- **No double booking under concurrency.** Check-then-insert is a race: two simultaneous requests could both see a free slot. `create` first loads the charger with a pessimistic write lock (`ChargerRepository.findByIdForUpdate`), so bookings of the same charger run one after another inside a transaction, while other chargers are not blocked. A database exclusion constraint would be the stricter alternative, but it is PostgreSQL-only and the tests run on H2.
- **Order of the checks.** Unknown charger (404), then start in the past (400), then overlap (409), so a request that is wrong in several ways always gets the same, most basic error first.
- **The database guards the basics too.** `V3` has `check (end_time > start_time)` and a foreign key to the charger; Java validates first so users get clear messages.
- **Instants everywhere.** Times are stored as `timestamp with time zone` and exchanged as UTC ISO instants; the UK time zone is a display concern of the frontend.
- **Validation at the edge.** `CreateReservationRequest` carries the Bean Validation rules (1–6 hours, name 1–50 characters, required fields). Fractional hours such as `2.5` are rejected (`accept-float-as-int=false`) instead of being silently truncated. Failures use the same `ApiError` body with code `INVALID_PARAMETER`.
- **No user accounts.** A reservation carries a free-text `driverName`; "my reservations" is a frontend filter on the name saved in the browser.

## What the tests cover

| Test class | Why it exists |
|---|---|
| `EnergyServiceTest` | The core logic: averages, clean-energy sum, UK date grouping (winter and summer), window search incl. crossing midnight, ties, gaps, too little data, and which time range is requested |
| `CarbonIntensityClientTest` | The real API JSON shape parses, every kind of upstream failure becomes `UpstreamUnavailableException`, and bad data (negative or over-100 shares, empty mix, wrong interval length, out-of-range or duplicate intervals, missing timestamps) is dropped or rejected instead of distorting results |
| `CarbonIntensityClientCachingTest` | The API is called once for repeated requests, and failures are not cached |
| `EnergyControllerTest` | The HTTP contract: JSON shape, all invalid `hours` values give a 400 with the same error body, 502/500/404/405 use the same shape |
| `ReservationServiceTest` | The booking rules, on the real service and repositories with an in-memory database seeded by the migrations and a fixed clock. This is where a mistake means a double-booked charger, so it covers every kind of overlap (partial on either side, containing, contained, identical), back-to-back bookings, the same time on another charger, a start in the past (and exactly now), an unknown charger, sorting and cancelling (which must free the slot) |
| `ReservationControllerTest` | The reservation HTTP contract with the service mocked: 201/204/200, every invalid body (duration 0, 7, 2.5, text, blank or 51-character name, missing fields, bad timestamp, broken JSON) gives a 400 and never reaches the service, and 404/409/400 each carry their own `code` |
| `EnergyMixApplicationTests` | The whole Spring context starts and the configuration binds |

I tested the rules against a real (in-memory) database rather than mocking the repository, because the overlap rule lives in a query: with a mock, a swapped comparison would still pass. The concurrency lock is not covered by a test (H2 in a single transaction cannot reproduce the race reliably); it is described under *Decisions*.
