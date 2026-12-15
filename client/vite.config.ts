import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Si el 5173 está ocupado, falla en vez de saltar al 5174 (Google solo autoriza el 5173).
    strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:3000' },
  },
})
