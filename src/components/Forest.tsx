import { lowEnd, useBatteryLow } from '../lib/power'
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { getNow } from '../lib/now'

/* The living forest behind every screen: light that follows the time of day,
   a canopy at the top edge, and fireflies that wander slowly across the page.
   Everything sits behind the content and never takes a tap. */

type Period = 'morning' | 'afternoon' | 'dusk' | 'night'

export function periodOf(d = getNow()): Period {
  const h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Kolkata' }).format(d))
  if (h >= 6 && h < 11) return 'morning'
  if (h >= 11 && h < 16) return 'afternoon'
  if (h >= 16 && h < 19) return 'dusk'
  return 'night'
}

const LIGHT: Record<Period, string> = {
  morning: 'radial-gradient(120% 45% at 50% 0%, rgba(244,226,180,0.10), transparent 70%)',
  afternoon: 'radial-gradient(120% 40% at 50% 0%, rgba(239,230,210,0.04), transparent 70%)',
  dusk: 'radial-gradient(120% 50% at 50% 0%, rgba(224,132,98,0.12), transparent 70%)',
  night: 'radial-gradient(120% 50% at 50% 0%, rgba(111,143,191,0.14), transparent 70%)',
}

const FIREFLY_COUNT: Record<Period, [phone: number, wide: number]> = {
  morning: [4, 6],
  afternoon: [3, 5],
  dusk: [6, 9],
  night: [8, 12],
}

export function usePeriod() {
  const [period, setPeriod] = useState(periodOf)
  useEffect(() => {
    const t = setInterval(() => setPeriod(periodOf()), 60_000)
    return () => clearInterval(t)
  }, [])
  return period
}

/** The whole backdrop, fixed behind the app. Needs a parent with `isolate`. */
export function Forest() {
  const period = usePeriod()
  // The Schedule grid is dense, see-through cards: fireflies there read as marks on the cards.
  const calm = useLocation().pathname.startsWith('/schedule')
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {(Object.keys(LIGHT) as Period[]).map((p) => (
        <div key={p} className="absolute inset-0 transition-opacity duration-[3000ms]" style={{ background: LIGHT[p], opacity: p === period ? 1 : 0 }} />
      ))}
      <Canopy />
      {!calm && <Fireflies period={period} />}
    </div>
  )
}

/** A thin fringe of leaves hanging from the top edge, swaying as if in a light breeze. */
function Canopy() {
  const leaves = [
    { x: 3, l: 6, r: 18 }, { x: 11, l: 2, r: -12 }, { x: 19, l: 8, r: 8 }, { x: 28, l: 3, r: -20 },
    { x: 37, l: 5, r: 14 }, { x: 63, l: 4, r: -8 }, { x: 72, l: 7, r: 16 }, { x: 81, l: 2, r: -14 },
    { x: 89, l: 6, r: 10 }, { x: 97, l: 3, r: -18 },
  ]
  return (
    <svg className="absolute inset-x-0 top-0 mx-auto h-8 w-full max-w-md opacity-60" viewBox="0 0 100 16" preserveAspectRatio="none" aria-hidden>
      {leaves.map((f, i) => (
        <g key={i} className="canopy-sway ambient-soft" style={{ transformOrigin: `${f.x}% 0%`, animationDelay: `${-i * 1.7}s`, animationDuration: `${9 + (i % 4)}s` }}>
          <line x1={f.x} y1={0} x2={f.x} y2={f.l} stroke="#4A5A38" strokeWidth="0.3" />
          <path
            d={`M${f.x} ${f.l} q 1.4 2.4 0 6 q -1.4 -3.6 0 -6z`}
            fill={i % 3 === 0 ? '#56693C' : '#43552F'}
            transform={`rotate(${f.r} ${f.x} ${f.l})`}
          />
        </g>
      ))}
    </svg>
  )
}

/**
 * Fireflies that wander the whole screen on slow random paths (40–90 s a crossing),
 * blinking softly as they go. More of them, and brighter, as the evening deepens.
 * With reduced motion they stay where they are and only glow.
 */
export function Fireflies({ period, className = 'absolute inset-0' }: { period: Period; className?: string }) {
  const host = useRef<HTMLDivElement>(null)
  const [wide, setWide] = useState(() => window.innerWidth >= 768)
  useEffect(() => {
    const on = () => setWide(window.innerWidth >= 768)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  const batteryLow = useBatteryLow()
  const full = FIREFLY_COUNT[period][wide ? 1 : 0]
  const count = batteryLow ? 0 : lowEnd ? Math.ceil(full / 2) : full
  const bright = period === 'night' || period === 'dusk'

  useEffect(() => {
    const el = host.current
    if (!el) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const flies = [...el.querySelectorAll<HTMLElement>('[data-fly]')]
    const anims: Animation[] = []
    let alive = true
    const point = () => ({ x: Math.random() * el.clientWidth, y: Math.random() * el.clientHeight })

    flies.forEach((fly) => {
      let at = point()
      fly.style.transform = `translate3d(${at.x}px, ${at.y}px, 0)`
      if (still) return
      const leg = () => {
        if (!alive) return
        // Three gentle bends on the way to somewhere new
        const path = [at, point(), point(), point()]
        const a = fly.animate(
          path.map((p) => ({ transform: `translate3d(${p.x}px, ${p.y}px, 0)` })),
          { duration: 40_000 + Math.random() * 50_000, easing: 'cubic-bezier(0.45, 0, 0.55, 1)', fill: 'forwards' },
        )
        anims.push(a)
        a.onfinish = () => {
          at = path[path.length - 1]
          leg()
        }
      }
      // Start part-way through so they don't all set off together
      leg()
      anims[anims.length - 1].currentTime = Math.random() * 30_000
    })
    // Nobody is looking while the tab is hidden: pause the paths, resume where they were.
    const onVisibility = () =>
      anims.forEach((a) => {
        if (document.hidden && a.playState === 'running') a.pause()
        else if (!document.hidden && a.playState === 'paused') a.play()
      })
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', onVisibility)
      anims.forEach((a) => a.cancel())
    }
  }, [count])

  return (
    <div ref={host} aria-hidden className={`pointer-events-none overflow-hidden ${className}`}>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} data-fly className="absolute left-0 top-0 will-change-transform">
          <span
            className={`firefly-blink ambient block rounded-full bg-[#F4DC8A] ${bright ? 'firefly-night h-[5px] w-[5px]' : 'firefly-day h-[4px] w-[4px]'}`}
            style={{ animationDelay: `${-i * 1.9}s`, animationDuration: `${4 + (i % 5) * 1.2}s` }}
          />
        </span>
      ))}
    </div>
  )
}
