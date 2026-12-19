import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { dismissUndo, undo, useUndo } from '../lib/plan'

/** "Added Izadora · Undo" for 5 seconds after any change to the plan. Sits just above the tab bar. */
export function UndoToast({ bottom: initialBottom = 'calc(4.25rem + env(safe-area-inset-bottom))' }: { bottom?: string }) {
  let bottom = initialBottom
  const entry = useUndo()
  // With the bottom sheet open, show it at the top so it never covers the sheet's buttons.
  const loc = useLocation()
  const sheetOpen = new URLSearchParams(loc.search).has('item')
  // On Discover, sit above the action buttons instead of over them.
  if (loc.pathname === '/discover/swipe' || loc.pathname === '/schedule') bottom = 'calc(8.75rem + env(safe-area-inset-bottom))'
  useEffect(() => {
    if (!entry) return
    const t = setTimeout(() => dismissUndo(entry.id), entry.action ? 7000 : 5000)
    return () => clearTimeout(t)
  }, [entry])

  return (
    <div className="pointer-events-none fixed inset-x-0 z-[60] mx-auto max-w-md px-4" style={sheetOpen ? { top: 'calc(0.75rem + env(safe-area-inset-top))' } : { bottom }} aria-live="polite">
      <AnimatePresence>
        {entry && (
          <motion.div
            key={entry.id}
            initial={{ y: sheetOpen ? -24 : 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: sheetOpen ? -24 : 24, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 36 }}
            className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-paper py-1.5 pl-4 pr-1.5 text-ink shadow-[0_10px_30px_-8px_rgba(0,0,0,0.7)]"
          >
            {entry.warn && <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full bg-terracotta-fill" />}
            <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{entry.message}</span>
            {entry.action && (
              <button
                onClick={() => {
                  entry.action!.run()
                  dismissUndo(entry.id)
                }}
                className="min-h-11 shrink-0 rounded-full bg-ink px-4 text-[15px] font-bold text-paper"
              >
                {entry.action.label}
              </button>
            )}
            <button onClick={undo} className="min-h-11 shrink-0 rounded-full px-4 text-[15px] font-bold text-terracotta-fill">
              Undo
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
