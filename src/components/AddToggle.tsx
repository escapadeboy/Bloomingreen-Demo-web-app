import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { CheckIcon } from './icons'
import { LeafBurst, haptic } from './LeafBurst'

/**
 * The round + on schedule cards and rows. Tap: the ring fills gold, the + turns into a tick and a
 * few leaves float up. Tap again to remove. Its 44 px tap area never opens the card underneath.
 */
export function AddToggle({
  saved,
  onToggle,
  label,
  size = 32,
  onInk = false,
}: {
  saved: boolean
  onToggle: () => void
  label: string
  size?: number
  /** On a saved (stage-coloured) card the filled state is ink, so it shows up. */
  onInk?: boolean
}) {
  const [burst, setBurst] = useState(0)
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        if (!saved) setBurst((b) => b + 1)
        haptic()
        onToggle()
      }}
      onPointerDownCapture={(e) => e.stopPropagation()}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${label} from my plan` : `Add ${label} to my plan`}
      className="relative flex h-11 w-11 shrink-0 items-center justify-center"
    >
      <motion.span
        className="relative flex items-center justify-center rounded-full"
        style={{ width: size, height: size }}
        initial={false}
        animate={{
          backgroundColor: saved ? (onInk ? '#161D13' : '#D4B06A') : 'rgba(22,29,19,0.55)',
          boxShadow: saved ? '0 0 0 2px rgba(212,176,106,0)' : 'inset 0 0 0 2px #D4B06A',
          scale: saved ? [1, 1.22, 1] : 1,
        }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
      >
        <AnimatePresence initial={false} mode="popLayout">
          {saved ? (
            <motion.span
              key="tick"
              initial={{ rotate: -90, scale: 0.3, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={{ rotate: 90, scale: 0.3, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 600, damping: 26 }}
              className={onInk ? 'text-gold' : 'text-ink'}
            >
              <CheckIcon className="h-[18px] w-[18px]" />
            </motion.span>
          ) : (
            <motion.svg
              key="plus"
              viewBox="0 0 24 24"
              className="h-[18px] w-[18px] text-gold"
              initial={{ rotate: 45, scale: 0.3, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={{ rotate: 45, scale: 0.3, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 600, damping: 26 }}
              fill="none"
              stroke="currentColor"
              strokeWidth={2.6}
              strokeLinecap="round"
              aria-hidden
            >
              <path d="M12 5v14M5 12h14" />
            </motion.svg>
          )}
        </AnimatePresence>
      </motion.span>
      <LeafBurst burst={burst} spread={0.45} />
    </button>
  )
}
