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
| GET    | `/api/energy-mix`                 | Returns `List<DayMixDto>` for the next 3 days   |
| GET    | `/api/charging-window?hours=N`    | Returns the optimal `N`-hour charging window (`N` in 1–6) |

Clean fuels: `biomass`, `nuclear`, `hydro`, `wind`, `solar`.

## Running locally

### Backend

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

After the backend is deployed, set `VITE_API_URL` in `render.yaml` (or the Render dashboard) to its public URL so the frontend build points at it.
