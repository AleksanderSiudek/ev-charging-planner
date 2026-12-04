import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { mockReservationApi } from './dev/mockReservationApi.ts'

export default defineConfig({
  plugins: [
    react(),
    // `npm run dev:mock`: serve /api/chargers and /api/reservations from memory (dev only).
    ...(process.env.MOCK_RESERVATIONS ? [mockReservationApi()] : []),
  ],
  server: {
    // In dev, /api/* is proxied to the backend on localhost:8080.
    // In production, VITE_API_URL points at the backend's domain instead.
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
})
