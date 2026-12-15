import { useEffect, useSyncExternalStore } from 'react'

const subscribe = (cb: () => void) => {
  window.addEventListener('online', cb)
  window.addEventListener('offline', cb)
  return () => {
    window.removeEventListener('online', cb)
    window.removeEventListener('offline', cb)
  }
}
export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine)

/**
 * A thin strip at the top when there's no signal. It takes its own space (screens shrink by
 * --offline-h) so it never covers anything. Everything still works from the saved copy.
 */
export function OfflineBanner() {
  const online = useOnline()
  useEffect(() => {
    document.documentElement.style.setProperty('--offline-h', online ? '0px' : '30px')
  }, [online])
  if (online) return null
  return (
    <div role="status" className="flex h-[30px] items-center justify-center gap-1.5 bg-[#93B4CF] px-3 text-[13px] font-semibold text-ink">
      <span className="h-1.5 w-1.5 rounded-full bg-ink" />
      Offline · saved copy · previews need signal
    </div>
  )
}
