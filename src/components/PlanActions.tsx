import { AnimatePresence, motion } from 'framer-motion'
import { useState, type ReactNode } from 'react'
import { CheckIcon, CloseIcon, LeafIcon } from './icons'
import { LeafBurst, haptic } from './LeafBurst'

/**
 * The add interaction, shared by Discover and the schedule's bottom sheet.
 * Before: [leading?] [Add to my plan]. After adding, leaves burst and the gold button splits:
 * a red-outline ✕ (remove) springs out and the rest becomes the secondary action.
 */
export function PlanActions({
  saved,
  onAdd,
  onRemove,
  afterLabel,
  onAfter,
  color,
  leading,
  addLabel = 'Add to my plan',
}: {
  saved: boolean
  onAdd: () => void
  onRemove: () => void
  afterLabel: string
  onAfter: () => void
  color?: string
  leading?: ReactNode
  addLabel?: string
}) {
  const [burst, setBurst] = useState(0)
  const spring = { type: 'spring', stiffness: 520, damping: 34 } as const

  function add() {
    onAdd()
    setBurst((b) => b + 1)
    haptic()
  }

  return (
    <div className="flex items-center gap-3">
      {leading}
      <AnimatePresence initial={false}>
        {saved && (
          <motion.button
            key="remove"
            onClick={onRemove}
            aria-label="Remove from plan"
            className="flex h-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-terracotta bg-bg/60 text-terracotta"
            initial={{ width: 0, opacity: 0, scale: 0.4 }}
            animate={{ width: 56, opacity: 1, scale: 1 }}
            exit={{ width: 0, opacity: 0, scale: 0.4 }}
            transition={spring}
          >
            <CloseIcon className="h-6 w-6 shrink-0" />
          </motion.button>
        )}
      </AnimatePresence>

      <motion.div layout transition={spring} className="relative flex flex-1">
        <motion.button
          layout
          transition={spring}
          onClick={saved ? onAfter : add}
          className={`flex h-14 flex-1 items-center justify-center gap-2 overflow-hidden rounded-full text-[17px] font-semibold transition-colors duration-300 ${
            saved ? 'border-2 border-gold bg-bg/60 text-gold' : 'bg-gold text-ink shadow-[0_6px_0_-2px_#8F7440]'
          }`}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={saved ? 'after' : 'add'}
              className="flex items-center gap-2 whitespace-nowrap"
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              transition={{ duration: 0.16 }}
            >
              {saved ? (
                <>
                  <CheckIcon className="h-5 w-5" /> {afterLabel}
                </>
              ) : (
                <>
                  <LeafIcon className="h-5 w-5 shrink-0" /> {addLabel}
                </>
              )}
            </motion.span>
          </AnimatePresence>
        </motion.button>
        <LeafBurst burst={burst} color={color} />
      </motion.div>
    </div>
  )
}
