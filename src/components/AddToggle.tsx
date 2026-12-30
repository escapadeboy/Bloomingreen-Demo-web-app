import { motion } from 'framer-motion'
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
  dark = false,
}: {
  saved: boolean
  onToggle: () => void
  label: string
  size?: number
  /** On a saved (stage-coloured) card the filled state is ink, so it shows up. */
  onInk?: boolean
  /** On a card filled by a friend's pick, the + needs a solid dark disc to show up. */
  dark?: boolean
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
          backgroundColor: saved ? (onInk ? '#161D13' : '#D4B06A') : dark ? '#161D13' : 'rgba(22,29,19,0.55)',
          boxShadow: saved ? '0 0 0 2px rgba(212,176,106,0)' : 'inset 0 0 0 2px #D4B06A',
                  }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
      >
        {/* Both icons sit on the same centre; the plus fades out as the tick fades in. */}
        <motion.svg
          viewBox="0 0 24 24"
          className="absolute h-[18px] w-[18px] text-gold"
          initial={false}
          animate={{ opacity: saved ? 0 : 1, scale: saved ? 0.6 : 1 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.6}
          strokeLinecap="round"
          aria-hidden
        >
          <path d="M12 5v14M5 12h14" />
        </motion.svg>
        <motion.span
          className={`absolute flex items-center justify-center ${onInk ? 'text-gold' : 'text-ink'}`}
          initial={false}
          animate={{ opacity: saved ? 1 : 0, scale: saved ? 1 : 0.6 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          aria-hidden
        >
          <CheckIcon className="h-[18px] w-[18px]" />
        </motion.span>
      </motion.span>
      <LeafBurst burst={burst} spread={0.45} />
    </button>
  )
}
