/**
 * When the welcome animation plays again for people who have seen it:
 * - on a refresh (pull-to-refresh or the reload button), and
 * - when they come back after 30 minutes or more away.
 * Coming back within that time (a quick look at messages) lands them where they were.
 * Shared plan links, the organiser dashboard and the reload after an app update never replay it.
 */
export const AWAY_MS = 30 * 60_000
const ACTIVE_KEY = 'bloom.lastActive'
const SEEN_KEY = 'bloom.welcomeSeen'
const UPDATE_RELOAD_KEY = 'bloom.reloadedForUpdate'

const markActive = () => localStorage.setItem(ACTIVE_KEY, String(Date.now()))

/** Where to go after the welcome: a path inside the app, never another site. */
export function safeNext(next: string | null): string | null {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/welcome') ? next : null
}

function replayable(path: string) {
  return !(path === '/welcome' || path.startsWith('/p/') || path.startsWith('/g/') || path.startsWith('/organiser'))
}

function toWelcome(from: string) {
  return `/welcome?next=${encodeURIComponent(from)}`
}

/** Call once, before the router starts. Returns true if it sent the visitor to the welcome. */
export function gateWelcomeOnBoot(): boolean {
  const seen = !!localStorage.getItem(SEEN_KEY)
  const last = Number(localStorage.getItem(ACTIVE_KEY) ?? 0)
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  const updateReload = Date.now() - Number(sessionStorage.getItem(UPDATE_RELOAD_KEY) ?? 0) < 15_000
  const refreshed = nav?.type === 'reload' && !updateReload
  const away = last > 0 && Date.now() - last >= AWAY_MS
  markActive()
  const path = location.pathname + location.search + location.hash
  if (!seen || !replayable(location.pathname) || !(refreshed || away)) return false
  history.replaceState(null, '', toWelcome(path))
  return true
}

/**
 * While the app stays open in the background: note when it was last in view, and if it comes
 * back after the away time, show the welcome. `go` is the router's navigate.
 */
export function watchReturns(go: (to: string) => void) {
  const beat = setInterval(() => document.visibilityState === 'visible' && markActive(), 60_000)
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') return markActive()
    const last = Number(localStorage.getItem(ACTIVE_KEY) ?? 0)
    markActive()
    if (!localStorage.getItem(SEEN_KEY) || !replayable(location.pathname)) return
    if (last > 0 && Date.now() - last >= AWAY_MS) go(toWelcome(location.pathname + location.search + location.hash))
  }
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pagehide', markActive)
  return () => {
    clearInterval(beat)
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('pagehide', markActive)
  }
}
