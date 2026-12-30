import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Logo } from '../components/Logo'
import { Fireflies, usePeriod } from '../components/Forest'
import { isNight } from '../components/Night'
import { getNow } from '../lib/now'
import { usePlan } from '../lib/plan'
import { safeNext } from '../lib/welcomeGate'

export const WELCOME_SEEN_KEY = 'bloom.welcomeSeen'

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The first screen. The logo blooms, then the four things the app does appear one by one,
 * and one button leads into Discover. A tap anywhere shows it all at once; with reduced motion
 * it simply shows. It plays again after a refresh or 30+ minutes away (lib/welcomeGate), then
 * the button returns people to where they were.
 */
export function Welcome() {
  const navigate = useNavigate()
  const plan = usePlan()
  const hasPlan = plan.length > 0
  const night = isNight()
  const period = usePeriod()
  // ?next= means a refresh or a long time away sent them here: play it again, then go back.
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const [skipped, setSkipped] = useState(() => still() || (!next && !!localStorage.getItem(WELCOME_SEEN_KEY)))

  // The button stays truly hidden until its moment, so nothing of it can show early.
  const [ctaOn, setCtaOn] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setCtaOn(true), 4700)
    return () => clearTimeout(t)
  }, [])

  function enter() {
    localStorage.setItem(WELCOME_SEEN_KEY, '1')
    navigate(next ?? (hasPlan ? '/schedule' : '/discover'), { replace: !!next })
  }

  // Each step waits for the one before. Skipped: no waiting, nothing moves.
  const at = (t: number, dur = 0.9) => ({
    initial: skipped ? (false as const) : { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    transition: { delay: skipped ? 0 : t, duration: skipped ? 0 : dur, ease: [0.22, 1, 0.36, 1] as const },
  })

  return (
    <main className="relative mx-auto flex h-dvh max-w-md flex-col overflow-hidden" onPointerDown={() => !skipped && setSkipped(true)}>
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="moon-breathe ambient absolute left-1/2 top-[-14%] h-[70%] w-[150%] -translate-x-1/2"
          style={{ background: `radial-gradient(50% 50% at 50% 40%, rgba(111,143,191,${night ? 0.26 : 0.16}), transparent 70%)` }}
        />
      </div>
      <Fireflies period={period} />

      {/* key: tapping to skip remounts the sequence in its finished state */}
      <section key={skipped ? 'done' : 'play'} className="relative flex flex-1 flex-col overflow-y-auto px-6 pt-[calc(1.5rem+env(safe-area-inset-top))]">
        <div className="my-auto py-4">
          {/* The bloom: a ring of light opens behind the logo as it arrives */}
          <div className="relative text-center">
            {!skipped && (
              <motion.span
                aria-hidden
                className="absolute left-1/2 top-[44%] h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{ background: 'radial-gradient(closest-side, rgba(212,176,106,0.55), rgba(212,176,106,0) 70%)' }}
                initial={{ opacity: 0, scale: 0.2 }}
                animate={{ opacity: [0, 0.9, 0], scale: [0.2, 1.4, 2.2] }}
                transition={{ duration: 2.4, ease: 'easeOut' }}
              />
            )}
            <motion.div
              className="relative"
              initial={skipped ? false : { opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: skipped ? 0 : 1.4, ease: [0.2, 0.7, 0.2, 1] }}
            >
              <Logo size="md" withName alive />
            </motion.div>
            <DrawnVine instant={skipped} />
          </div>

          <motion.div {...at(1.9)} className="mt-3 text-center">
            <p className="font-serif text-[24px] text-gold">5 – 7 February 2027</p>
            <div className="mt-1">
              <Countdown />
            </div>
          </motion.div>

          <ul className="mt-7 space-y-4">
            {APP_POINTS.map((p, i) => (
              <motion.li key={p.title} {...at(2.5 + i * 0.5)} className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold/40 text-gold">{p.icon}</span>
                <span>
                  <span className="block text-[16px] font-semibold text-text">{p.title}</span>
                  <span className="block text-[15px] leading-snug text-text-soft">{p.body}</span>
                </span>
              </motion.li>
            ))}
          </ul>
        </div>
      </section>

      <motion.div {...at(4.7, 0.7)} style={{ visibility: skipped || ctaOn ? 'visible' : 'hidden' }} className="relative px-6 pb-[calc(1.1rem+env(safe-area-inset-bottom))] pt-2">
        <button
          onClick={enter}
          className="h-14 w-full rounded-full bg-gold text-[17px] font-semibold text-ink shadow-[0_6px_0_-2px_#8F7440,0_0_28px_-6px_rgba(212,176,106,0.55)] active:translate-y-0.5"
        >
          {hasPlan ? 'View my plan' : 'Step into the forest'}
        </button>
        {hasPlan ? (
          <button onClick={() => navigate('/discover')} className="mt-1 flex min-h-11 w-full items-center justify-center text-[15px] font-semibold text-text-soft">
            {plan.length} {plan.length === 1 ? 'pick' : 'picks'} in your plan · discover more
          </button>
        ) : (
          <p className="mt-3 text-center text-[13px] text-text-muted">A demo with the BiG 7.0 lineup by day and sample times, not the official app.</p>
        )}
      </motion.div>
    </main>
  )
}

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
    <path d={d} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const APP_POINTS = [
  { title: 'Discover by listening', body: 'Swipe through 30-second previews.', icon: icon('M9 18V6l10-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm10-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0z') },
  { title: 'Build your plan', body: 'Tap + on anything you like.', icon: icon('M12 5v14M5 12h14') },
  { title: 'Find your way', body: 'The map works without signal.', icon: icon('M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zm0-9a2 2 0 1 0 0-4 2 2 0 0 0 0 4z') },
  { title: 'Hear it first', body: 'Set changes and news, live.', icon: icon('M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16zm4 4h4') },
]

/** The vine draws itself, then its leaves open. */
function DrawnVine({ instant = false }: { instant?: boolean }) {
  return (
    <svg viewBox="0 0 280 28" className="mx-auto mt-4 w-52" aria-hidden>
      <motion.path
        d="M4 14 C 60 2, 100 26, 140 14 S 220 2, 276 14"
        fill="none"
        stroke="#A9B96C"
        strokeWidth="1.4"
        strokeOpacity="0.8"
        initial={instant ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.4, ease: 'easeInOut', delay: 0.9 }}
      />
      {Array.from({ length: 7 }, (_, i) => {
        const x = 22 + i * 39
        const up = i % 2 === 0
        return (
          <motion.path
            key={i}
            d={up ? `M${x} 13 q 6 -12 16 -8 q -6 9 -16 8z` : `M${x} 15 q 6 12 16 8 q -6 -9 -16 -8z`}
            fill={i === 3 ? '#D4B06A' : '#A9B96C'}
            initial={instant ? false : { opacity: 0, scale: 0 }}
            animate={{ opacity: i === 3 ? 1 : 0.8, scale: 1 }}
            transition={{ delay: 1.1 + i * 0.12, type: 'spring', stiffness: 260, damping: 16 }}
            style={{ transformBox: 'fill-box', transformOrigin: up ? '0% 100%' : '0% 0%' }}
          />
        )
      })}
      <motion.circle cx="140" cy="14" r="4" fill="#E08462" initial={instant ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 2.0, type: 'spring', stiffness: 400, damping: 14 }} style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />
    </svg>
  )
}

/** "51 days to go", or which day it is during the festival. */
function Countdown() {
  const t = getNow().getTime()
  const start = new Date('2027-02-05T06:00:00+05:30').getTime()
  const end = new Date('2027-02-08T03:00:00+05:30').getTime()
  let text: string
  if (t < start) {
    const days = Math.ceil((start - t) / 86_400_000)
    text = days === 1 ? 'The gates open tomorrow' : `${days} days to go`
  } else if (t < end) text = `Day ${Math.min(3, Math.floor((t - start) / 86_400_000) + 1)} is on`
  else text = 'See you at BiG 8.0'
  return <p className="text-[14px] font-semibold uppercase tracking-[0.18em] text-terracotta">{text}</p>
}
