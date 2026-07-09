import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    // In dev, /api/* is proxied to the backend on localhost:8080.
    // In production (Render), VITE_API_URL points at the backend's domain instead.
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
})
