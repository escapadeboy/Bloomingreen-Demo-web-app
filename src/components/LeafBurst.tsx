import { motion } from 'framer-motion'

/**
 * A handful of leaves that pop out of the add button, in the stage's colour.
 * Change `burst` (a counter) to fire it. Small and short (under a second), so it plays even with
 * reduced motion on: it's feedback, not movement across the screen.
 */
export function LeafBurst({ burst, color = '#D4B06A', spread = 1 }: { burst: number; color?: string; spread?: number }) {
  if (!burst) return null
  const leaves = Array.from({ length: 9 }, (_, i) => {
    const angle = (-160 + (i * 140) / 8) * (Math.PI / 180) // fan upwards
    const dist = (70 + (i % 3) * 22) * spread
    return { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, r: (i % 2 ? 1 : -1) * (90 + i * 25), c: i % 3 === 1 ? '#A9B96C' : color }
  })
  return (
    <span key={burst} aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-20">
      {leaves.map((l, i) => (
        <motion.svg
          key={i}
          viewBox="0 0 20 20"
          className="absolute -left-2.5 -top-2.5 h-5 w-5"
          initial={{ x: 0, y: 0, opacity: 1, scale: 0.4, rotate: 0 }}
          animate={{ x: l.x, y: l.y + 30 * spread, opacity: 0, scale: 1, rotate: l.r }}
          transition={{ duration: 0.9, ease: [0.2, 0.7, 0.3, 1] }}
        >
          <path d="M3 17C3 9 8 3 17 3c0 9-6 14-14 14z" fill={l.c} />
          <path d="M4 16 12 8" stroke="#161D13" strokeOpacity="0.35" strokeWidth="1.2" fill="none" />
        </motion.svg>
      ))}
    </span>
  )
}

/** A short tap on phones that support it. */
export function haptic() {
  try {
    navigator.vibrate?.(12)
  } catch {
    /* not supported */
  }
}
