import { useSyncExternalStore } from 'react'

/**
 * "Add to home screen". Android/Chrome hands us a prompt we can open with one tap;
 * iPhone Safari has no prompt, so we show the two steps instead.
 * Asked at most twice: at 5 picks, and again at 10 if they said "Not now".
 */
type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

const KEY = 'bloom.install'
let deferred: PromptEvent | null = null
let installed =
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true)
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // we ask at a better moment
    deferred = e as PromptEvent
    emit()
  })
  window.addEventListener('appinstalled', () => {
    installed = true
    deferred = null
    emit()
  })
}

const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
export const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && typeof document !== 'undefined' && 'ontouchend' in document)

type Dismissed = { times: number; at: number }
function dismissed(): Dismissed {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '') as Dismissed
  } catch {
    return { times: 0, at: 0 }
  }
}

/** "Not now" asks once more at 10 picks; "Done" (they followed the iPhone steps) never asks again. */
export function dismissInstall(picks: number, forever = false) {
  localStorage.setItem(KEY, JSON.stringify({ times: forever ? 2 : dismissed().times + 1, at: picks }))
  emit()
}

/** 'prompt' (one-tap install), 'ios' (show the steps), or null (don't ask). */
export function installMode(picks: number): 'prompt' | 'ios' | null {
  if (installed) return null
  const d = dismissed()
  if (d.times >= 2) return null
  const due = d.times === 0 ? picks >= 5 : picks >= 10 && picks > d.at
  if (!due) return null
  if (deferred) return 'prompt'
  if (isIOS) return 'ios'
  return null
}

export async function promptInstall() {
  if (!deferred) return false
  await deferred.prompt()
  const { outcome } = await deferred.userChoice
  deferred = null
  emit()
  return outcome === 'accepted'
}

let version = 0
subs.add(() => version++)
/** Re-renders when the install state changes; returns the mode for this many picks. */
export function useInstallMode(picks: number) {
  useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => version,
  )
  return installMode(picks)
}
