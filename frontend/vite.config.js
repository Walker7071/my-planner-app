import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // The backend serves the built app. It is loaded from the same computer, so one larger file is fine.
  build: { outDir: '../backend/src/main/resources/static', emptyOutDir: true, chunkSizeWarningLimit: 1200, license: { fileName: 'licenses.md' } },
  server: { proxy: { '/api': 'http://127.0.0.1:8765' } },
})
