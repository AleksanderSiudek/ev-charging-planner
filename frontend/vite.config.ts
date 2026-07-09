import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    // W trybie dev: /api/* jest proxy do backendu na localhost:8080
    // Na produkcji (Render) VITE_API_URL wskazuje na domenę backendu
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
})
