import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Source lives in circuit-src/, the compiled app is committed to ../circuit and
// served by the Cloudflare Worker at /circuit/ (Cloudflare has no build step).
export default defineConfig({
  plugins: [react()],
  base: '/circuit/',
  build: { outDir: '../circuit', emptyOutDir: true, target: 'es2022', sourcemap: false },
  worker: { format: 'es' },
})
