import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Relative paths, so dist/ works from any folder on a static host.
  base: './',
  plugins: [react()],
})
