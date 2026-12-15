import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { dismissBanner, markAllSeen, useAlerts } from '../lib/alerts'
import { logEvent } from '../lib/events'
import { ALERT_COLOR, ALERT_LABEL, AlertGlyph } from './AlertBits'
import { useOpenItem } from './ArtistModal'
import { CloseIcon } from './icons'

/** A new alert from the organisers drops in at the top of any screen. Tap to open it. */
export function AlertBanner() {
  const { fresh } = useAlerts()
  const navigate = useNavigate()
  const openItem = useOpenItem()

  useEffect(() => {
    if (!fresh) return
    navigator.vibrate?.([20, 60, 20])
    const t = setTimeout(dismissBanner, 9000)
    return () => clearTimeout(t)
  }, [fresh])

  function open() {
    if (!fresh) return
    dismissBanner()
    if (fresh.item_id) {
      void logEvent('open_modal', fresh.item_id, 'alert')
      openItem(fresh.item_id, 'alert')
    } else {
      markAllSeen()
      navigate('/alerts')
    }
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(0.5rem+env(safe-area-inset-top)+var(--offline-h,0px))] z-[65] mx-auto max-w-md px-3">
      <AnimatePresence>
        {fresh && (
          <motion.div
            key={fresh.id}
            role="alert"
            initial={{ y: -90, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -90, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.6, bottom: 0 }}
            onDragEnd={(_, i) => i.offset.y < -30 && dismissBanner()}
            className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-line bg-paper p-3 text-ink shadow-[0_14px_36px_-8px_rgba(0,0,0,0.75)]"
          >
            <button onClick={open} className="flex min-w-0 flex-1 items-start gap-3 text-left">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ background: ALERT_COLOR[fresh.kind] }}>
                <AlertGlyph kind={fresh.kind} />
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold uppercase tracking-wider text-ink/60">{ALERT_LABEL[fresh.kind]} · from the organisers</span>
                <span className="block text-[16px] font-semibold leading-snug">{fresh.title}</span>
                <span className="line-clamp-2 block text-[14px] text-ink/75">{fresh.body}</span>
              </span>
            </button>
            <button onClick={dismissBanner} aria-label="Dismiss" className="-m-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink/60">
              <CloseIcon className="h-5 w-5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
