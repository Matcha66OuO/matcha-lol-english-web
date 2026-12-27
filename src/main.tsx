import {installAnalytics} from "./services/analyticsService"
import { StrictMode, useEffect, useState, type ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './arena.css'
import { installSoundUnlock } from './engine/sfx'
import { ErrorBoundary, purgeCacheAndReload } from './components/ErrorBoundary.tsx'

// Lazy bank boundary: App statically pulls the engine, views and the whole
// question bank (~519 kB gzip across 10 chunks, ~73% of the old preload
// shell), so it loads via dynamic import instead of a static entry import.
// The shell below paints first; the bank fetch starts immediately in
// parallel and never blocks that paint. Storage safety is structural, not
// a runtime flag: nothing in this entry imports storage/wordBank, and
// loadProgress/saveProgress only exist inside App, which cannot mount
// until the bank module graph has fully evaluated -- so save sanitize can
// never run against a partially loaded bank and delete/overwrite IDs.
// (An ID manifest was rejected: ~22 kB gzip of duplicated IDs in the shell
// buys nothing once sanitize is deferred behind this boundary.)
// Offline safety is unchanged: vite.config.ts still shell-precaches every
// JS chunk (bank included) and the worker fails install if one is missing.
installSoundUnlock()
installAnalytics()
const appPromise = import('./App.tsx')
// The boot component attaches its own handlers after first paint; swallow
// here so an early chunk failure is not an unhandled rejection meanwhile.
void appPromise.catch(() => {})

// Poisoned-cache recovery (purgeCacheAndReload, shared with the error
// boundary) deletes only this deployment's Cache Storage entries --
// never localStorage, so progress is untouched -- and reloads online to
// refetch a clean shell. Only offered online: purging while offline
// would throw away the chunks that might still boot.

// eslint-disable-next-line react/only-export-components -- entry shell, no exports by design
function Boot() {
  const [App, setApp] = useState<ComponentType | null>(null)
  const [failed, setFailed] = useState(false)
  const [slow, setSlow] = useState(false)
  const [online, setOnline] = useState(() => navigator.onLine)
  const [confirmPurge, setConfirmPurge] = useState(false)
  useEffect(() => {
    let alive = true
    appPromise.then(
      (module) => { if (alive) setApp(() => module.default) },
      () => {
        if (!alive) return
        setFailed(true)
        // A chunk failure can be a mixed-version shell (deploy rotated the
        // chunks this shell references): force an unthrottled worker
        // update check so a new worker can take over and offer its reload,
        // instead of the plain reload button looping on the old shell
        // until the 15-minute throttle expires. The flag covers the race
        // where registration has not resolved yet.
        ;(window as Window & { __matchaBootFailed?: boolean }).__matchaBootFailed = true
        window.dispatchEvent(new Event('matcha-boot-failed'))
      },
    )
    // A stalled chunk fetch (no service worker yet, dead connection) never
    // rejects, so without this the shell would say "loading" forever with
    // no escape; the index.html hint is already removed by then. Slow is
    // not failed -- the import may still land -- so keep loading, just
    // explain and offer reload. Graded by connection like the worker's
    // fetch timeouts: the bank chunks legitimately need well over 15s on
    // 2G/3G, and offering reload/purge mid-download invites restarting
    // it from zero on exactly the link that can least afford it.
    const conn = (navigator as Navigator & {
      connection?: { effectiveType?: string; saveData?: boolean }
    }).connection
    const slowMs = conn?.saveData || /2g/.test(conn?.effectiveType ?? '') ? 45000
      : /3g/.test(conn?.effectiveType ?? '') ? 30000 : 15000
    const slowTimer = window.setTimeout(() => { if (alive) setSlow(true) }, slowMs)
    const syncOnline = () => setOnline(navigator.onLine)
    window.addEventListener('online', syncOnline)
    window.addEventListener('offline', syncOnline)
    return () => {
      alive = false
      window.clearTimeout(slowTimer)
      window.removeEventListener('online', syncOnline)
      window.removeEventListener('offline', syncOnline)
    }
  }, [])
  if (App) return <App />
  // Inline styles (like the index.html boot placeholder this replaces) so
  // the loading/error shell renders even if the CSS chunk is the failure.
  // A failed bank chunk never touches localStorage: progress stays intact
  // and reload is the retry, matching the boot placeholder's contract.
  const buttonStyle = { minHeight: 44, padding: '0 18px', borderRadius: 8, font: 'inherit', fontWeight: 700, fontSize: 14, cursor: 'pointer' } as const
  return (
    <main id={failed ? undefined : 'matcha-boot-loading'} role="status" style={{ position: 'fixed', inset: 0, display: 'grid', placeContent: 'center', justifyItems: 'center', gap: 10, boxSizing: 'border-box', padding: 'max(24px, env(safe-area-inset-top)) max(24px, env(safe-area-inset-right)) max(24px, env(safe-area-inset-bottom)) max(24px, env(safe-area-inset-left))', textAlign: 'center', background: 'radial-gradient(ellipse at 65% -3%, #172237 0, transparent 55%), #050912', color: '#f0e6d2', fontFamily: 'Inter, "Noto Sans TC", system-ui, sans-serif' }}>
      <strong style={{ color: '#e8c778', letterSpacing: 3, fontSize: 20 }}>喵上王者</strong>
      <p style={{ margin: 0, color: '#a4afc1', fontSize: 13, lineHeight: 1.6, maxWidth: 320 }}>
        {failed
          ? '題庫載入失敗，可能目前離線且快取不完整。你的本機進度沒有遺失，連上網路後重新載入即可。'
          : slow
            ? '載入時間較久，可能網路不穩或快取不完整。你的本機進度沒有遺失，可以再等一下，或重新載入。'
            : 'Matcha 正在準備題目…'}
      </p>
      {(failed || slow) && (
        <button type="button" onClick={() => window.location.reload()} style={{ ...buttonStyle, border: '1px solid #c89b3c', color: '#0a1428', background: 'linear-gradient(140deg, #f9e1a3, #dfb358 65%, #c89b3c)' }}>
          重新載入
        </button>
      )}
      {/* Slow as well as failed: the index.html placeholder offered the
          purge at 8s, but once this shell replaced it a stalled (never
          rejecting) bank chunk lost that escape and only reload remained,
          which cache-first can loop on the same poisoned entry. */}
      {(failed || slow) && online && (
        <button type="button" onClick={() => { if (confirmPurge) void purgeCacheAndReload(); else setConfirmPurge(true) }} style={{ ...buttonStyle, border: '1px solid rgba(200,155,60,.55)', color: '#f0e6d2', background: 'transparent' }}>
          {confirmPurge ? '確認清除快取並重載（進度不刪）' : '清除離線快取後重載'}
        </button>
      )}
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary label="畫面載入失敗">
      <Boot />
    </ErrorBoundary>
  </StrictMode>,
)

// The inline boot placeholder in index.html covers the window before this
// bundle runs (or forever, if the bundle chunk itself cannot load offline).
// render() is concurrent and may not commit on the next frame on a slow
// phone, so wait until the root actually has children instead of flashing
// a blank dark screen; if it never mounts, the placeholder's offline hint
// (8s timer in index.html) is exactly what should stay up.
{
  // No deadline: a hard 30s cutoff left the placeholder covering the app
  // forever when the first commit landed after it (backgrounded tab where
  // rAF never ran, extreme jank on a low-end phone). A 250ms poll is
  // negligible and stops as soon as the root has children.
  const removeBoot = () => {
    if (document.getElementById('root')?.childElementCount) {
      document.getElementById('boot-fallback')?.remove()
      window.clearInterval(bootTimer)
    }
  }
  const bootTimer = window.setInterval(removeBoot, 250)
  requestAnimationFrame(removeBoot)
}

// Installed PWAs hold progress + the offline cache on-device; ask for
// persistent storage so storage-pressure eviction does not silently wipe
// both. Only in standalone mode: browsers may prompt for persist() in a
// regular tab, and casual visitors should not get a permission dialog.
const requestPersistentStorage = () => { void navigator.storage?.persist?.().catch(() => {}) }
if (window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true) {
  requestPersistentStorage()
}

// Capture the install prompt before the lazy profile view mounts; the
// profile page offers one-tap install from this deferred event.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  ;(window as Window & { __matchaInstallPrompt?: Event }).__matchaInstallPrompt = event
  window.dispatchEvent(new Event('matcha-install-ready'))
})
window.addEventListener('appinstalled', () => {
  delete (window as Window & { __matchaInstallPrompt?: Event }).__matchaInstallPrompt
  window.dispatchEvent(new Event('matcha-install-ready'))
  // Just installed from this tab: the standalone check above already ran
  // (and skipped), so ask now or the installed app waits for its first
  // standalone launch to protect progress + cache from eviction.
  requestPersistentStorage()
})

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // Register immediately: waiting for load lets slow font CSS delay the
  // install until after the user may already have closed the tab.
  (() => {
    // The worker skip-waits and claims clients, so without a prompt a phone
    // can keep running the old bundle against new cached chunks until the
    // PWA is fully killed. Offer a one-tap reload when an update takes
    // over; progress is already persisted on every answer.
    let hadController = !!navigator.serviceWorker.controller
    let firstClaimSeen = hadController
    let prompted = false
    let updateReady = false
    let updateTimer = 0
    const showUpdate = () => {
      if (!hadController || prompted || !updateReady) return
      // The fixed bar covers the top of the question on a phone; landing
      // it mid-countdown can hide the stem against the clock, and it
      // covered untimed/placement questions (no countdown element) and
      // the achievement toast the same way. Defer while any question is
      // unanswered or a toast is up, then re-offer. Also defer over the
      // boot loading shell: reloading mid-bank-download only restarts it.
      // (The boot *failed* shell has no such id and the placeholder is
      // already removed by then, so the update reload -- its actual fix --
      // is offered there immediately.)
      if (document.getElementById('matcha-boot-loading') ||
          document.getElementById('boot-fallback') ||
          document.querySelector('.countdown') ||
          document.querySelector('.answer-option:not(:disabled), .achievement-toast')) {
        window.clearTimeout(updateTimer)
        updateTimer = window.setTimeout(showUpdate, 4000)
        return
      }
      prompted = true
      const bar = document.createElement('div')
      bar.id = 'matcha-update-bar'
      bar.setAttribute('role', 'status')
      bar.style.cssText = 'position:fixed;left:max(12px,env(safe-area-inset-left));right:max(12px,env(safe-area-inset-right));top:calc(12px + env(safe-area-inset-top));z-index:9999;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:space-between;max-height:calc(100dvh - 24px - env(safe-area-inset-top) - env(safe-area-inset-bottom));overflow-y:auto;padding:12px 14px;border:1px solid rgba(200,155,60,.55);border-radius:14px;background:#0a1428;color:#f0e6d2;font:600 14px system-ui,sans-serif;box-shadow:0 12px 32px rgba(0,0,0,.45)'
      const text = document.createElement('span')
      text.style.cssText = 'flex:1 1 190px;min-width:0;line-height:1.45'
      text.textContent = '新版已下載，重新載入後生效（進度已保存）'
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = '重新載入'
      button.style.cssText = 'min-height:44px;padding:0 16px;border:0;border-radius:10px;background:#c89b3c;color:#14100a;font:700 14px system-ui,sans-serif'
      button.addEventListener('click', () => window.location.reload())
      const close=document.createElement('button');close.type='button';close.textContent='稍後';close.style.cssText='min-height:44px;padding:0 10px;border:0;background:transparent;color:#f0e6d2;font:600 14px system-ui';close.addEventListener('click',()=>{prompted=false;bar.remove();window.clearTimeout(updateTimer);updateTimer=window.setTimeout(showUpdate,5*60*1000)});bar.append(text,button,close)
      document.body.append(bar)
    }
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // A session that started uncontrolled gets its first claim from the
      // initial install; only later takeovers are updates worth prompting.
      // Gating on the load-time controller forever silenced the prompt in
      // resident PWAs that started on first visit.
      if (!firstClaimSeen) { firstClaimSeen = true; hadController = true; return }
      updateReady = true; showUpdate()
    })
    // Dismissing with 稍後 must not strand a resident PWA on the old bundle:
    // re-offer on return to foreground, and on a 5-minute timer for users
    // who never leave the app (showUpdate itself defers over questions).
    document.addEventListener('visibilitychange', () => { if (!document.hidden) showUpdate() })
    // The bar may already be up when a question starts (or an achievement
    // toast lands under it); it would cover the stem (against the clock
    // in timed/990 play) or the toast. Pull it down as
    // soon as an unanswered question appears and re-offer afterwards.
    // Throttled to one check per frame: the observer fires for every DOM
    // mutation in the app (toasts, countdown ticks, list renders), and
    // two subtree querySelectors per mutation batch is real jank on a
    // low-end phone during a timed question.
    let barCheckQueued = false
    new MutationObserver(() => {
      if (barCheckQueued || !document.getElementById('matcha-update-bar')) return
      barCheckQueued = true
      requestAnimationFrame(() => {
        barCheckQueued = false
        const bar = document.getElementById('matcha-update-bar')
        if (bar && (document.querySelector('.countdown') ||
            document.querySelector('.answer-option:not(:disabled), .achievement-toast'))) {
          bar.remove()
          prompted = false
          window.clearTimeout(updateTimer)
          updateTimer = window.setTimeout(showUpdate, 4000)
        }
      })
    }).observe(document.body, { childList: true, subtree: true })
    // First visit loads fonts before the worker controls the page, so the
    // font CSS/woff2 bypass the SW cache and the first offline launch
    // falls back to system fonts. Once controlled, re-fetch exactly the
    // font URLs this page already used (resource timing): the worker
    // stores them, the browser serves the repeats from its HTTP cache
    // (gstatic files are immutable), and no unused Noto subset is pulled.
    // A second pass catches subsets still in flight at fonts.ready;
    // later subsets load through the worker and cache themselves.
    const warmedFonts = new Set<string>()
    const warmFontCache = () => {
      if (!navigator.serviceWorker.controller) return
      const urls = new Set<string>()
      const fontLinks = new Map<string, HTMLLinkElement>()
      document.querySelectorAll<HTMLLinkElement>('link[href*="fonts.googleapis.com"]')
        .forEach((link) => { urls.add(link.href); fontLinks.set(link.href, link) })
      performance.getEntriesByType('resource').forEach((entry) => {
        if (/^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com)\//.test(entry.name)) urls.add(entry.name)
      })
      urls.forEach((url) => {
        if (warmedFonts.has(url)) return
        warmedFonts.add(url)
        void fetch(url, { mode: 'cors', credentials: 'omit' }).then((response) => {
          // The worker stored its own clone; cancel this copy so the
          // connection is not held open by an unread body on a thin link.
          void response.body?.cancel().catch(() => {})
          if (!response.ok) { warmedFonts.delete(url); return }
          // If the original preload link failed/stalled before the worker
          // controlled the page, its onload never fired and rel is still
          // 'preload': the CSS is now in the SW cache but nothing applies
          // it until the next reload. Flip it to a stylesheet so fonts
          // recover in-session when connectivity returns.
          const link = fontLinks.get(url)
          if (link && link.rel === 'preload') link.rel = 'stylesheet'
        }).catch(() => warmedFonts.delete(url))
      })
    }
    const scheduleFontWarm = () => {
      void document.fonts?.ready.then(() => {
        warmFontCache()
        window.setTimeout(warmFontCache, 8000)
      }).catch(() => {})
    }
    if (navigator.serviceWorker.controller) scheduleFontWarm()
    else navigator.serviceWorker.addEventListener('controllerchange', scheduleFontWarm, { once: true })
    // Connectivity returning after the two scheduled passes (tunnel, portal
    // sign-in) otherwise leaves a failed font preload unapplied and the
    // font CSS uncached until the next reload; failed URLs were removed
    // from warmedFonts, so re-running the warm-up retries exactly those.
    window.addEventListener('online', warmFontCache)
    let registerRetries = 0
    const registerWorker = () => {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`,{updateViaCache:'none'}).then((registration) => {
      registerRetries = 0
      // Installed PWAs can stay resident for days; check for a new worker
      // and re-trigger the deferred offline pack whenever the app returns
      // to the foreground or regains connectivity, not only on first load.
      // updateViaCache:'none' makes every update() a network fetch of
      // sw.js; foregrounding the app repeatedly on Data Saver should not
      // re-download it each time. Throttle to 15 minutes (timestamp only
      // on success, so an offline attempt does not suppress the check
      // when connectivity returns); the hourly tick still catches updates
      // in a resident PWA. CACHE_DEFERRED posts stay unthrottled: the
      // worker no-ops without network once the offline pack is complete.
      let lastUpdateCheck = 0
      const refresh = (force = false) => {
        if (force || Date.now() - lastUpdateCheck >= 15 * 60 * 1000) {
          void registration.update()
            .then(() => { lastUpdateCheck = Date.now() })
            .catch(() => {})
        }
        // Active worker only: posting to an installing worker races its
        // shell precache (and can resurrect a failed install's cache);
        // activate runs the pack pass itself when there is no active one.
        registration.active?.postMessage({ type: 'CACHE_DEFERRED' })
      }
      // update() resolving only proves sw.js was fetched, not that the
      // worker installed: a first install that then fails on a critical
      // precache asset (link dropped mid-download) left no active
      // worker at all, yet the success timestamp throttled the next
      // check for 15 minutes -- connectivity returning in between
      // fired 'online', refresh() skipped the check, and a resident
      // PWA stayed without offline capability until the throttle or
      // hourly tick expired (or the user closed it believing the pack
      // was ready). A worker going redundant with still no active
      // worker is exactly that stranded state, so clear the throttle
      // and let the next online/foreground/hourly refresh retry at
      // once. While an install is pending, or an old worker is still
      // active, the throttle stands as before.
      const trackInstalling = (worker: ServiceWorker | null) => {
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'redundant' && !registration.active) lastUpdateCheck = 0
        })
      }
      trackInstalling(registration.installing)
      registration.addEventListener('updatefound', () => trackInstalling(registration.installing))
      refresh()
      // Boot chunk failure = possible mixed-version shell: check for a new
      // worker now, not after the throttle (see Boot).
      if ((window as Window & { __matchaBootFailed?: boolean }).__matchaBootFailed) refresh(true)
      window.addEventListener('matcha-boot-failed', () => refresh(true))
      document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh() })
      window.addEventListener('online', () => refresh())
      // No background wake-ups: the visibility handler refreshes on return.
      window.setInterval(() => { if (!document.hidden) refresh() }, 60 * 60 * 1000)
    }).catch(() => {
      // Online play remains available if this origin disallows service
      // workers, but a transient failure (sw.js fetch dropped, deploy
      // mid-flight) must not strand a resident PWA on the old worker
      // with no update checks ever again. Retrying only on 'online'
      // stranded it whenever the failure was the server's (a 500/404
      // while already online fires no online event until the link
      // actually drops and returns, which a resident PWA may never
      // see), so arm a timed retry too -- backoff capped at the
      // 15-minute update throttle so a permanently missing sw.js is
      // not re-fetched on Data Saver every minute. Whichever fires
      // first disarms the other: each failure re-arms exactly one
      // retry, and a double registration would stack duplicate
      // refresh listeners/intervals.
      let registerRetryTimer = 0
      const retryRegister = () => {
        window.clearTimeout(registerRetryTimer)
        window.removeEventListener('online', retryRegister)
        registerWorker()
      }
      registerRetryTimer = window.setTimeout(retryRegister,
        Math.min(15 * 60 * 1000, 60 * 1000 * 2 ** registerRetries))
      registerRetries += 1
      window.addEventListener('online', retryRegister)
    })
    }
    registerWorker()
  })()
}
