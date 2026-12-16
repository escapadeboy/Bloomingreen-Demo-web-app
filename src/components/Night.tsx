import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { getPlan, relabelUndo } from '../lib/plan'
import { getNow } from '../lib/now'

/** Evening in Bengaluru: 6 PM to 6 AM, festival time (so ?now= works for the demo). */
export function isNight(d = getNow()) {
  const h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Kolkata' }).format(d))
  return h >= 18 || h < 6
}

/** After 6 PM the app turns a shade deeper and bluer, and a few fireflies drift about. */
export function NightMode() {
  const [night, setNight] = useState(isNight)
  useEffect(() => {
    const t = setInterval(() => setNight(isNight()), 60_000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    document.documentElement.classList.toggle('night', night)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', night ? '#0F1512' : '#161D13')
  }, [night])
  return <Fireflies night={night} className="fixed z-[35]" />
}

/**
 * Fireflies are always out: faint by day, brighter and a little bigger after dark.
 * Hidden when the phone asks for reduced motion.
 */
export function Fireflies({ night = isNight(), className = 'absolute', count = 8 }: { night?: boolean; className?: string; count?: number }) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none inset-0 overflow-hidden transition-opacity duration-[2000ms] motion-reduce:hidden ${className}`}
      style={{ opacity: night ? 1 : 0.4 }}
    >
      {FIREFLIES.slice(0, count).map((f, i) => (
        <span
          key={i}
          className={`firefly absolute rounded-full bg-[#F4DC8A] ${night ? 'firefly-night h-[5px] w-[5px]' : 'h-[4px] w-[4px]'}`}
          style={{ left: `${f.x}%`, top: `${f.y}%`, animationDelay: `${f.d}s`, animationDuration: `${f.t}s` }}
        />
      ))}
    </div>
  )
}

const FIREFLIES = [
  { x: 12, y: 22, d: 0, t: 9 },
  { x: 78, y: 14, d: -3, t: 11 },
  { x: 64, y: 58, d: -6, t: 10 },
  { x: 22, y: 70, d: -2, t: 12 },
  { x: 88, y: 80, d: -8, t: 9.5 },
  { x: 42, y: 38, d: -5, t: 13 },
  { x: 30, y: 88, d: -9, t: 10.5 },
  { x: 92, y: 40, d: -4, t: 12.5 },
  { x: 6, y: 50, d: -7, t: 14 },
  { x: 55, y: 8, d: -1, t: 11.5 },
]

/* ---------- Milestones: the 1st, 5th and 10th pick get a shower of leaves ---------- */
const MILESTONES: Record<number, string> = {
  1: 'First pick. It begins',
  5: 'Five picks. Taking shape',
  10: 'Ten picks. A proper festival',
}

export function Milestones() {
  const [shower, setShower] = useState(0)
  useEffect(() => {
    const onSaved = () => {
      const n = getPlan().length
      const key = `bloom.milestone.${n}`
      if (!MILESTONES[n] || localStorage.getItem(key)) return
      localStorage.setItem(key, '1')
      relabelUndo(MILESTONES[n])
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setShower((s) => s + 1)
    }
    window.addEventListener('bloom:saved', onSaved)
    return () => window.removeEventListener('bloom:saved', onSaved)
  }, [])
  return (
    <AnimatePresence>
      {shower > 0 && (
        <motion.div
          key={shower}
          aria-hidden
          className="pointer-events-none fixed inset-0 z-[70] overflow-hidden"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onAnimationComplete={() => setTimeout(() => setShower(0), 2200)}
        >
          {Array.from({ length: 22 }, (_, i) => {
            const x = (i * 37) % 100
            const drift = ((i * 53) % 60) - 30
            return (
              <motion.svg
                key={i}
                viewBox="0 0 20 20"
                className="absolute -top-8 h-5 w-5"
                style={{ left: `${x}%` }}
                initial={{ y: 0, x: 0, rotate: 0, opacity: 0 }}
                animate={{ y: '105vh', x: drift, rotate: (i % 2 ? 1 : -1) * 320, opacity: [0, 1, 1, 0.6] }}
                transition={{ duration: 1.8 + (i % 5) * 0.18, delay: (i % 7) * 0.07, ease: [0.3, 0.1, 0.5, 1] }}
              >
                <path d="M3 17C3 9 8 3 17 3c0 9-6 14-14 14z" fill={i % 3 === 1 ? '#A9B96C' : i % 3 === 2 ? '#E08462' : '#D4B06A'} />
              </motion.svg>
            )
          })}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
