import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'toeic-vocab', test: /\/toeicVocab\.json$/ },
            { name: 'saved-legacy-items', test: /\/legacyWordBank\.ts$/ },
            { name: 'toeic-grammar', test: /\/toeicGrammar\.json$/ },
            { name: 'toeic-part2', test: /\/toeicPart2\.json$/ },
            { name: 'toeic-paraphrase', test: /\/toeicParaphrase\.json$/ },
          ],
        },
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'matcha-offline-shell',
      apply: 'build',
      generateBundle(_, bundle) {
        const worker = readFileSync(new URL('./src/offline-worker.js', import.meta.url), 'utf8')
        const publicAssets = ['manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable.png', 'apple-touch-icon.png']
        const files = ['index.html', ...Object.keys(bundle).filter((file) => file !== 'index.html'), ...publicAssets]
        const version = createHash('sha256').update(worker).update(JSON.stringify(files))
        for (const file of publicAssets) version.update(readFileSync(new URL(`./public/${file}`, import.meta.url)))
        const html = bundle['index.html']
        if (html?.type === 'asset') version.update(html.source)
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: worker
            .replace('__CACHE_VERSION__', version.digest('hex').slice(0, 16))
            .replace('"__PRECACHE_FILES__"', JSON.stringify(files)),
        })
      },
    },
  ],
})
