import { animate, AnimatePresence, motion, useDragControls, useMotionValue, type PanInfo } from 'framer-motion'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/**
 * A sheet from the bottom. Swipe it down, tap above it or press Escape to close. When its content is
 * taller than the screen it scrolls, and the swipe works from the handle. It rises with the keyboard.
 */
export function BottomSheet({ open, label, onClose, children }: { open: boolean; label: string; onClose: () => void; children: ReactNode }) {
  return createPortal(<AnimatePresence>{open && <Sheet label={label} onClose={onClose}>{children}</Sheet>}</AnimatePresence>, document.body)
}

function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const y = useMotionValue(0)
  const drag = useDragControls()
  const body = useRef<HTMLDivElement>(null)
  const [fits, setFits] = useState(true)
  const [keyboard, setKeyboard] = useState(0)
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    const el = body.current
    if (!el) return
    const measure = () => setFits(el.scrollHeight <= el.clientHeight + 1)
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    if (el.firstElementChild) ro.observe(el.firstElementChild)
    return () => ro.disconnect()
  }, [])

  // iPhones lay the keyboard over the page instead of shrinking it: lift the sheet above it.
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const onResize = () => setKeyboard(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)))
    vv.addEventListener('resize', onResize)
    vv.addEventListener('scroll', onResize)
    return () => {
      vv.removeEventListener('resize', onResize)
      vv.removeEventListener('scroll', onResize)
    }
  }, [])

  function onDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.y > 90 || (info.offset.y > 20 && info.velocity.y > 500)) close.current()
    else animate(y, 0, { type: 'spring', stiffness: 400, damping: 36 })
  }

  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label={label}>
      <motion.button
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-black/60"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
      />
      <motion.div
        className="absolute inset-x-0 mx-auto flex max-w-md flex-col rounded-t-[28px] border-t border-line bg-surface"
        style={{ y, bottom: keyboard, maxHeight: `calc(94dvh - ${keyboard}px)`, touchAction: fits ? 'none' : undefined }}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', stiffness: 420, damping: 40 }}
        drag="y"
        dragListener={fits}
        dragControls={drag}
        dragConstraints={{ top: 0 }}
        dragElastic={0}
        dragMomentum={false}
        onDragEnd={onDragEnd}
      >
        <button onClick={onClose} onPointerDown={(e) => drag.start(e)} aria-label="Close" className="mx-auto flex h-8 w-28 shrink-0 touch-none items-center justify-center">
          <span aria-hidden className="h-1.5 w-10 rounded-full bg-text/40" />
        </button>
        <div ref={body} className={`min-h-0 px-5 ${fits ? 'overflow-hidden' : 'overflow-y-auto overscroll-contain'}`}>
          <div className="pb-[calc(1.25rem+env(safe-area-inset-bottom))]">{children}</div>
        </div>
      </motion.div>
    </div>
  )
}

export const goldButton =
  'flex h-14 w-full items-center justify-center gap-2 rounded-full bg-gold text-[17px] font-semibold text-ink transition-opacity disabled:opacity-50'
export const lineButton = 'flex min-h-12 items-center justify-center gap-2 rounded-full border border-line px-4 text-[15px] font-semibold text-text'
