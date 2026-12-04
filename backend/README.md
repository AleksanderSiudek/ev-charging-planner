# Energy Mix backend

Spring Boot 3.3 REST API (Java 21, Maven). It reads the UK generation mix from the [Carbon Intensity API](https://carbonintensity.org.uk/) and exposes two endpoints: the average mix per day and the cleanest EV charging window.

The endpoints, error format and configuration options are documented in the [root README](../README.md#api). This file covers how to run and navigate the backend.

## Run

Requires **JDK 21**. Newer JDKs break Mockito on Spring Boot 3.3, so use 21 for the tests too.

```bash
mvn spring-boot:run     # http://localhost:8080
mvn test
```

With Docker (the same image Render builds):

```bash
docker build -t energy-mix-backend .
docker run -p 8080:8080 energy-mix-backend
```

The port comes from `PORT` (default 8080). Everything else is configured through `application.properties` or `ENERGYMIX_*` environment variables, see [Configuration](../README.md#configuration).

## Code layout

| Package (`com.energymix`) | Responsibility |
|---|---|
| `controller` | HTTP layer only: parameter validation (`@Min`/`@Max`) and delegating to the service |
| `service` | Business logic: grouping by UK date, daily averages, sliding-window search |
| `client` | The only class that talks to the Carbon Intensity API: timeouts, error translation, caching |
| `exception` | `ApiError` (the one error body), `ErrorCode` and `GlobalExceptionHandler` |
| `config` | Typed settings (`EnergyMixProperties`), CORS, `RestClient` and `Clock` beans |
| `model` | `FuelType` enum, API response records (`model.api`) and our response DTOs (`model.dto`) |

## Decisions worth knowing

- **Sliding window.** The charging window is found in one pass over the 30-minute intervals, so it is linear in the number of intervals. A window is accepted only if its intervals are consecutive, so gaps in the API data can never produce a wrong answer.
- **UK local dates.** "Today" and the per-day grouping use `Europe/London`, not UTC, so they stay correct during summer time.
- **Failures are not our 500.** If the Carbon Intensity API fails, times out or returns too little data, the client answers 502 `UPSTREAM_UNAVAILABLE`. Successful responses are cached for 10 minutes; failures are never cached.
- **One error shape.** Every error, including framework ones such as an unknown path, goes through `GlobalExceptionHandler` and comes out as `ApiError`.
- **Injectable time.** The service takes a `Clock`, so tests can fix "now".

## What the tests cover

| Test class | Why it exists |
|---|---|
| `EnergyServiceTest` | The core logic: averages, clean-energy sum, UK date grouping (winter and summer), window search incl. crossing midnight, ties, gaps, too little data, and which time range is requested |
| `CarbonIntensityClientTest` | The real API JSON shape parses, and every kind of upstream failure becomes `UpstreamUnavailableException` |
| `CarbonIntensityClientCachingTest` | The API is called once for repeated requests, and failures are not cached |
| `EnergyControllerTest` | The HTTP contract: JSON shape, all invalid `hours` values give a 400 with the same error body, 502/500/404/405 use the same shape |
| `EnergyMixApplicationTests` | The whole Spring context starts and the configuration binds |
