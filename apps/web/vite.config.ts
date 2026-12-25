import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const apiTarget =
  process.env.API_PROXY_TARGET ??
  `http://127.0.0.1:${process.env.API_PORT ?? '3101'}`

export default defineConfig({
  plugins: [react()],
  // The template worker imports the OpenSCAD build as a module (T7).
  worker: { format: 'es' },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': apiTarget,
      '/health': apiTarget,
    },
  },
})
