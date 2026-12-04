# EV Charging Planner frontend

React 19 + TypeScript + Vite. See the [root README](../README.md) for what the app does, the API contract it uses, the design decisions, the extras and how it is deployed.

```bash
npm install
npm run dev        # http://localhost:5173, /api proxied to the backend on :8080
npm run dev:mock   # same, but /api/chargers and /api/reservations come from memory (frontend/dev)
npm test           # vitest
npm run lint       # oxlint
npm run build
```

`VITE_API_URL` sets the backend origin for production builds (leave it empty in dev).

## Code layout (`src/`)

| Folder / file | What is in it |
|---|---|
| `App.tsx`, `AppProviders.tsx` | App shell with the three sections; theme and language providers |
| `components/` | Views (`EnergyMixView`, `ChargingWindow`, `ReservationsView`) and their parts (charts, form, list, `WeekCalendar`) |
| `hooks/` | `useAsyncAction` (loading/error/abort) and the data hooks built on it, `useHashRoute`, `usePersistentState` |
| `lib/` | Framework-free logic: UK time conversion, calendar layout, CSV, reservation validation |
| `i18n/` | English and Polish texts, `translate`, and `describeError` (backend error code to translated message) |
| `theme/` | Dark/light theme provider |
| `api.ts`, `types.ts` | All HTTP calls and their types |
| `dev/` (outside `src/`) | Development-only mock of the reservations API |
