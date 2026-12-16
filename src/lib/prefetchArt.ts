import musicData from '../data/music.json'

/**
 * Once the app has settled, quietly fetch every album cover so the service worker
 * keeps them on the phone (cache-first, 60 days). After that, covers show at once,
 * offline too. Skipped on Data Saver or slow connections, and only once a week.
 */
export function prefetchArt() {
  if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  if (conn?.saveData || /2g|3g/.test(conn?.effectiveType ?? '')) return
  const KEY = 'bloom.artPrefetched'
  if (Date.now() - Number(localStorage.getItem(KEY) ?? 0) < 7 * 86_400_000) return

  const urls = Object.values(musicData as Record<string, { art?: string } | null>)
    .map((m) => m?.art)
    .filter((u): u is string => !!u)
  const idle = (fn: () => void) =>
    'requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 4000 }) : setTimeout(fn, 1500)

  let i = 0
  const next = () => {
    // A few at a time, so it never competes with what the person is doing.
    for (let n = 0; n < 3 && i < urls.length; n++, i++) {
      const img = new Image()
      img.decoding = 'async'
      img.src = urls[i]
    }
    if (i < urls.length) idle(next)
    else localStorage.setItem(KEY, String(Date.now()))
  }
  setTimeout(() => idle(next), 5000)
}
