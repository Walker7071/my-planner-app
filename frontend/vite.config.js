import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const PUBLIC = ['favicon.svg', 'icon-192.png', 'manifest.webmanifest']

/** Tells sw.js which files make up this version of the program. Fonts for alphabets the planner is not used in are left out. */
const pagesForThePhone = {
  name: 'pages-for-the-phone',
  enforce: 'post',
  apply: 'build',
  generateBundle(_, bundle) {
    const names = Object.keys(bundle).filter((name) => name.startsWith('assets/') && !/cyrillic|greek|vietnamese/.test(name))
    const files = ['/', ...[...PUBLIC, ...names].map((name) => `/${name}`)]
    const source = readFileSync('sw.js', 'utf8')
    const page = bundle['index.html']?.source ?? ''
    const version = createHash('sha256').update(source + files.join() + page + PUBLIC.map((name) => readFileSync(`public/${name}`, 'base64')).join()).digest('hex').slice(0, 12)
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: source.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files)) })
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), pagesForThePhone],
  // The backend serves the built app. It is loaded from the same computer, and the phone keeps it, so one larger file is fine.
  build: { outDir: '../backend/src/main/resources/static', emptyOutDir: true, chunkSizeWarningLimit: 1200, license: { fileName: 'licenses.md' } },
  server: { proxy: { '/api': 'http://127.0.0.1:8765' } },
})
