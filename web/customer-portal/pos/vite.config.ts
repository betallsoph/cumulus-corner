import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'safari16',
  },
  server: {
    host: true,
    port: 5173,
  },
  test: {
    passWithNoTests: true,
  },
})