# Energy Mix frontend

React 19 + TypeScript + Vite. See the [root README](../README.md) for what the app does, how to run it and how it is deployed.

```bash
npm install
npm run dev     # http://localhost:5173, /api proxied to the backend on :8080
npm test        # vitest
npm run lint    # oxlint
npm run build
```

`VITE_API_URL` sets the backend origin for production builds (leave it empty in dev).
