import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync } from 'node:fs'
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
            // Vendor code changes far less often than app/bank code; separate
            // chunks let phones keep it cached across updates instead of
            // re-downloading React/Framer with every release. Split by
            // library, not one vendor blob: adding an icon (lucide) or
            // bumping framer-motion must not invalidate the hashed React
            // chunk the service worker would otherwise copy from the
            // previous cache for free on a Data Saver update. All three are
            // static entry dependencies, so all three stay modulepreloaded
            // and shell-precached (see shellFiles below); this only changes
            // cache granularity, never what boot needs.
            { name: 'vendor-react', test: /\/node_modules\/(?:react|react-dom|scheduler)\// },
            { name: 'vendor-motion', test: /\/node_modules\/(?:framer-motion|motion-dom|motion-utils)\// },
            { name: 'vendor-icons', test: /\/node_modules\/lucide-react\// },
            { name: 'toeic-vocab', test: /\/toeicVocab\.json$/ },
            { name: 'word-examples', test: /\/wordExamples\.json$/ },
            { name: 'word-frequency', test: /\/wordFrequency\.json$/ },
            { name: 'saved-legacy-items', test: /\/legacyWordBank\.ts$/ },
            { name: 'toeic-grammar', test: /\/toeicGrammar\.json$/ },
            { name: 'toeic-more', test: /\/toeicMore\.json$/ },
            { name: 'listening-manifest', test: /\/listeningAudioManifest\.json$/ },
            { name: 'toeic-part2', test: /\/toeicPart2\.json$/ },
            { name: 'toeic-paraphrase', test: /\/toeicParaphrase\.json$/ },
            { name: 'toeic-listening-foundation', test: /\/toeicListeningFoundation\.json$/ },
            { name: 'toeic-listening-advanced', test: /\/toeicListeningAdvanced\.json$/ },
            { name: 'toeic-reading-foundation', test: /\/toeicReadingFoundation\.json$/ },
            { name: 'toeic-reading-advanced', test: /\/toeicReadingAdvanced\.json$/ },
            { name: 'toeic-long', test: /\/toeicLong\.json$/ },
            { name: 'toeic-mid', test: /\/toeicMid\.json$/ },
            { name: 'toeic-reads', test: /\/toeicReads\.json$/ },
            { name: 'toeic-starter', test: /\/toeicStarter\.json$/ },
            { name: 'toeic-bridge', test: /\/toeicBridge\.json$/ },
            { name: 'route', test: /\/route\.json$/ },
            { name: 'toeic-word-skills', test: /\/toeicWordSkills\.json$/ },
            { name: 'sentence-zh', test: /\/sentenceZh\.json$/ },
            { name: 'option-zh', test: /\/optionZh\.json$/ },
            { name: 'brawl-sets', test: /\/brawlSets\.json$/ },
            { name: 'brawl-traps', test: /\/brawlTraps\.json$/ },
            { name: 'mock-exams', test: /\/data\/mock\/[^/]+\.json$/ },
            { name: 'mock-audio', test: /\/mockAudio\.json$/ },
            { name: 'recall-examples', test: /\/recallExamples\.json$/ },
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
      // order:'post' is load-bearing: vite:build-html emits index.html
      // into the bundle from its own (normal-order) generateBundle, and
      // user plugins run before it. Without post this hook saw no
      // index.html at all, so the shell HTML never entered the cache
      // version hash below -- an index.html-only change (boot shell,
      // font link, meta) shipped a byte-identical sw.js, no update
      // ever installed, and phones served the old shell cache-first
      // until some chunk happened to change.
      generateBundle: {
        order: 'post',
        handler(_, bundle) {
          const worker = readFileSync(new URL('./src/offline-worker.js', import.meta.url), 'utf8')
          // Scan public/ instead of hard-coding its contents: a hand-kept list
          // drifts the first time an icon/manifest asset is added or renamed,
          // and the new file then 504s offline while the version hash (which
          // only covered listed files) never even changes. Only the manifest
          // and the small boot/install icons ride in the shell; the 512px and
          // maskable install artwork (~130 kB gzip together) defers with the
          // background image. Neither is fetched to boot or play: the browser
          // copies install icons at install time, the 192px icon kept in the
          // shell covers install criteria and manifest shortcuts, and the
          // deferred pass (or the fetch handler, on demand) still caches the
          // large icons for offline completeness. Any other public file also
          // defers so a large extra asset cannot bloat first install on a
          // thin mobile link.
          const publicRoot = new URL('./public/', import.meta.url)
          const publicUrl = (rel: string) =>
            new URL(rel.split('/').map(encodeURIComponent).join('/'), publicRoot)
          const publicAssets: string[] = []
          const walkPublic = (dir: string) => {
            for (const name of readdirSync(dir ? publicUrl(dir) : publicRoot).sort()) {
              if (name.startsWith('.')) continue
              const rel = dir ? `${dir}/${name}` : name
              if (statSync(publicUrl(rel)).isDirectory()) walkPublic(rel)
              // Keep the listening library and the music on demand, outside automatic offline downloads.
              else if (!/^audio\/(?:listening|music)\/.*\.mp3$/.test(rel)) publicAssets.push(rel)
            }
          }
          walkPublic('')
          // A public/index.html or public/sw.js collides with the generated
          // shell/worker: the precache list then carries index.html twice
          // (shell + deferred, inflating the offline-pack count) or the
          // emitted worker silently fights the copied one. Fail loudly.
          for (const file of publicAssets)
            if (file === 'index.html' || file === 'sw.js')
              throw new Error(`public/${file} collides with the generated ${file}`)
          const shellPublic = publicAssets.filter((file) =>
            /^(?:manifest\.webmanifest|icon\.svg|icon-192\.png|apple-touch-icon\.png)$/.test(file))
          // The shell list is a filter, so renaming/removing one of these
          // silently shrank the precache (manifest icons then 504 offline
          // and install criteria break) with no build signal. Require the
          // boot/install set the worker and manifest assume.
          for (const required of ['manifest.webmanifest', 'icon.svg', 'icon-192.png', 'apple-touch-icon.png'])
            if (!shellPublic.includes(required))
              throw new Error(`shell public asset missing from public/: ${required}`)
          const bundleFiles = Object.keys(bundle).filter((file) => file !== 'index.html' && !file.endsWith('.map'))
          // Question-bank chunks load via dynamic import (main.tsx Boot), so
          // they are no longer modulepreloaded and the shell paints first --
          // but they are still boot-critical offline: without them the app
          // can only show its loading/error shell. Precaching stays shell,
          // never deferred; lazy only changes first-paint order, not the
          // offline pack. Do not "optimise" them into deferred.
          // Every JS/CSS chunk is boot- or tab-critical offline: the entry imports
          // rolldown-runtime and lazy views load on tab switch / manifest shortcut.
          // Classifying by name once left the runtime deferred, so Data Saver
          // installs succeeded yet could not boot offline. Only images defer
          // (background + large install icons); JS/CSS never does.
          // Match by extension anywhere, not assets/<flat>: a nested chunk or
          // .mjs/.wasm/.json asset emitted by a future build change must not
          // silently drop into deferred and break offline boot on Data Saver.
          const shellFiles = bundleFiles.filter((file) => /\.(?:js|mjs|css|json|wasm)$/.test(file))
          const files = {
            shell: ['index.html', ...shellFiles, ...shellPublic],
            deferred: [
              ...bundleFiles.filter((file) => !shellFiles.includes(file)),
              ...publicAssets.filter((file) => !shellPublic.includes(file)),
            ],
          }
          // A public file landing on a bundle output path (public/assets/
          // <chunk>.js) collides in dist the same way public/index.html
          // does: which bytes win is copy-order luck, and the precache
          // list carries the path twice, inflating the offline-pack count
          // the worker reports complete. Fail loudly like the shell/worker
          // collision above.
          for (const file of publicAssets)
            if (bundleFiles.includes(file))
              throw new Error(`public/${file} collides with the bundle output ${file}`)
          // The worker's isOwnShell accepts a shell only when every
          // assets/... reference in it is precached; a reference the
          // precache lists do not carry (a hand-added script/link in
          // index.html, a chunk emitted after this hook) makes every
          // install reject its own shell and strands phones on the old
          // worker. Mirror that check here so the build fails instead.
          const shellEntry = bundle['index.html']
          const shellHtml = shellEntry && shellEntry.type === 'asset'
            ? typeof shellEntry.source === 'string'
              ? shellEntry.source
              : new TextDecoder().decode(shellEntry.source)
            : ''
          const shellRefs = shellHtml.match(/assets\/[A-Za-z0-9._/-]+/g) || []
          if (!shellRefs.length)
            throw new Error('offline shell index.html references no assets/ chunk the worker can recognise')
          for (const ref of shellRefs)
            if (!files.shell.includes(ref) && !files.deferred.includes(ref))
              throw new Error(`shell reference missing from the offline precache: ${ref}`)
          // A shell with no JS chunk can only ever show the boot placeholder
          // offline; fail the build instead of shipping that worker. Same
          // for CSS: without it the offline shell boots unstyled with a
          // broken bottom nav, which reads as a white screen on a phone.
          if (!shellFiles.some((file) => /\.(?:js|mjs)$/.test(file)))
            throw new Error('offline shell has no JS chunk to precache')
          if (!shellFiles.some((file) => /\.css$/.test(file)))
            throw new Error('offline shell has no CSS chunk to precache')
          // The worker's isOwnShell recognises shell asset references with
          // a conservative filename charset; a chunk name outside it (a '+'
          // or '%' from a future file rename) would make every install
          // reject its own shell and strand phones on the old worker.
          // Fail the build here instead of shipping that worker.
          for (const file of [...files.shell, ...files.deferred])
            if (!/^[A-Za-z0-9._/-]+$/.test(file))
              throw new Error(`precache filename outside the worker shell charset: ${file}`)
          // isOwnShell recognises the shell by its assets/... references;
          // a future assetsDir change emitting chunks at the root would
          // make every install reject its own shell (refs empty or not in
          // the precache list) and strand phones on the old worker.
          for (const file of shellFiles)
            if (!file.startsWith('assets/'))
              throw new Error(`shell chunk outside assets/ breaks worker shell recognition: ${file}`)
          // The worker treats only assets/<name>-<hash8+>.<ext> as immutable:
          // cross-version copy/fallback, no-revalidate precache and the
          // resident-old-page chunk rescue all key on that shape. A future
          // assetFileNames change emitting unhashed bundle files would
          // silently lose every one of those (old page 504s its chunks
          // after an update, shell re-downloads on thin links). Mirror
          // the worker's hashedAsset pattern and fail the build instead.
          const hashedAsset = /(?:^|\/)assets\/[^/]*-[A-Za-z0-9_-]{8,}\.(?!map$)[A-Za-z0-9]+$/
          for (const file of bundleFiles)
            if (file.startsWith('assets/') && !hashedAsset.test(file))
              throw new Error(`bundle asset outside the worker hashed-asset shape: ${file}`)
          // The converse for public/: the worker treats a hashed-shaped
          // name as content-addressed (copies it from the previous
          // version's cache, never revalidates), but a public file's
          // name is hand-chosen, not a content hash -- a
          // public/assets/banner-20261223.png whose bytes later change
          // under the same name would keep serving the previous
          // version's copy from cache-first storage forever, even
          // though the version hash above rolls. Rename it instead.
          for (const file of publicAssets)
            if (hashedAsset.test(file))
              throw new Error(`public asset name looks content-hashed but is not: ${file} (rename it; the worker would never refetch it)`)
          const version = createHash('sha256').update(worker).update(JSON.stringify(files))
          for (const file of publicAssets) version.update(readFileSync(publicUrl(file)))
          // Hash bundle contents, not only their (hashed) filenames: an
          // unhashed or hash-colliding output change must still roll the
          // cache version, or phones keep serving the old bytes cache-first
          // under a version that claims to be current.
          for (const file of Object.keys(bundle).sort()) {
            // Sourcemaps are neither precached nor fetched to play; hashing
            // them rolled the cache version (and re-precached the whole
            // shell on thin links) for a map-only change.
            if (file.endsWith('.map')) continue
            const entry = bundle[file]
            version.update(file)
            version.update(entry.type === 'chunk' ? entry.code : entry.source)
          }
          // Replacer functions, not replacement strings: a filename containing
          // a $-pattern ($&, $') would otherwise be expanded by String.replace
          // and silently corrupt the emitted worker.
          const source = worker
            .replace('__CACHE_VERSION__', () => version.digest('hex').slice(0, 16))
            .replace('"__PRECACHE_FILES__"', () => JSON.stringify(files))
          // A silent no-op replacement ships a worker that throws on evaluation.
          if (source.includes('__CACHE_VERSION__') || source.includes('__PRECACHE_FILES__'))
            throw new Error('offline worker placeholder replacement failed')
          this.emitFile({ type: 'asset', fileName: 'sw.js', source })
        },
      },
    },
  ],
})
