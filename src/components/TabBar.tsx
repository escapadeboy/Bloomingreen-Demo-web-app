import { walkMinutes } from '../data/walk'
import { festivalDay, getNow } from '../lib/now'
import { usePlan } from '../lib/plan'
import { dayMinutes, endMin, routeFrom, startMin } from '../lib/schedule'
import { useProgramme } from '../lib/useProgramme'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { NavLink, useLocation } from 'react-router'
import { unreadNudges, useGroupState } from '../lib/friends'
import { unreadCount, useAlerts } from '../lib/alerts'
import { AlertsIcon, DiscoverIcon, MapIcon, ScheduleIcon } from './icons'

const TABS = [
  { to: '/discover', label: 'Discover', Icon: DiscoverIcon },
  { to: '/schedule', label: 'Schedule', Icon: ScheduleIcon },
  { to: '/map', label: 'Map', Icon: MapIcon },
  { to: '/alerts', label: 'Alerts', Icon: AlertsIcon },
]

type Flight = { n: number; x: number; y: number; tx: number; ty: number }

export function TabBar() {
  const unread = unreadCount(useAlerts()) + unreadNudges(useGroupState())
  const loc = useLocation()
  const scheduleTab = useRef<HTMLAnchorElement>(null)
  const [flights, setFlights] = useState<Flight[]>([])
  const [bounce, setBounce] = useState(0)
  const [ring, setRing] = useState(0)
  const lastUnread = useRef(unread)
  const go = useNextWalk()
  const [tip, setTip] = useState(false)

  // A save anywhere (Schedule included): a leaf drifts down to the Schedule tab, which gives a little hop.
  // The very first time, a small tip says that's where picks live.
  useEffect(() => {
    const onSaved = (e: Event) => {
      const onSchedule = loc.pathname.startsWith('/schedule')
      if (!onSchedule && !localStorage.getItem(TIP_KEY)) {
        localStorage.setItem(TIP_KEY, '1')
        setTimeout(() => setTip(true), 1500)
      }
      const { x, y } = (e as CustomEvent<{ x: number | null; y: number | null }>).detail
      const t = scheduleTab.current?.getBoundingClientRect()
      if (!t || x == null || y == null || matchMedia('(prefers-reduced-motion: reduce)').matches) return setBounce((b) => b + 1)
      const n = Date.now()
      setFlights((f) => [...f, { n, x, y, tx: t.left + t.width / 2, ty: t.top + 14 }])
      setTimeout(() => {
        setFlights((f) => f.filter((g) => g.n !== n))
        setBounce((b) => b + 1)
      }, LEAF_MS)
    }
    window.addEventListener('bloom:saved', onSaved)
    return () => window.removeEventListener('bloom:saved', onSaved)
  }, [loc.pathname])

  // A new alert: the bell swings.
  useEffect(() => {
    if (unread > lastUnread.current) setRing((r) => r + 1)
    lastUnread.current = unread
  }, [unread])

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur-sm"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <ul className="mx-auto flex max-w-md justify-around">
        {TABS.map(({ to, label, Icon }) => (
          <li key={to} className="flex-1">
            <NavLink
              ref={to === '/schedule' ? scheduleTab : undefined}
              to={to === '/map' && go ? go.href : to}
              onClick={to === '/schedule' ? () => setTip(false) : undefined}
              aria-label={to === '/map' && go ? go.aria : undefined}
              className={({ isActive }) =>
                `flex min-h-14 flex-col items-center justify-center gap-0.5 text-[13px] ${
                  isActive ? 'font-semibold text-gold' : 'font-medium text-text-soft'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="relative flex h-7 w-12 items-center justify-center rounded-full">
                    {isActive && (
                      <motion.span
                        layoutId="tab-pill"
                        className="absolute inset-0 rounded-full bg-gold/20 ring-1 ring-gold/35"
                        transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                      />
                    )}
                    <motion.span
                      key={to === '/schedule' ? `b${bounce}` : to === '/alerts' ? `r${ring}` : 'i'}
                      className="relative"
                      style={{ transformOrigin: to === '/alerts' ? '50% 10%' : '50% 50%' }}
                      initial={false}
                      animate={
                        to === '/schedule' && bounce
                          ? { y: [0, -7, 0, -2, 0], scale: 1 }
                          : to === '/alerts' && ring
                            ? { rotate: [0, 16, -13, 9, -5, 0], scale: 1 }
                            : { scale: isActive ? [1, 1.18, 1] : 1 }
                      }
                      transition={{ duration: to === '/alerts' && ring ? 0.7 : 0.4, ease: 'easeOut' }}
                    >
                      <Icon className="h-[22px] w-[22px]" />
                    </motion.span>
                    {to === '/map' && go && (
                      <span aria-hidden className="absolute -top-0.5 right-1.5 h-2.5 w-2.5 rounded-full bg-terracotta shadow-[0_0_8px_2px_rgba(224,132,98,0.6)]" />
                    )}
                    {to === '/alerts' && unread > 0 && (
                      <span className="absolute -top-1.5 right-0.5 flex h-5 min-w-5 items-center justify-center overflow-hidden rounded-full bg-terracotta-fill px-1 text-[13px] font-bold leading-none text-paper">
                        <AnimatePresence mode="popLayout" initial={false}>
                          <motion.span key={unread} initial={{ y: 12 }} animate={{ y: 0 }} exit={{ y: -12 }} transition={{ type: 'spring', stiffness: 600, damping: 30 }}>
                            {unread}
                          </motion.span>
                        </AnimatePresence>
                      </span>
                    )}
                  </span>
                  {to === '/map' && go ? <span className="text-terracotta">{go.label}</span> : label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
      <AnimatePresence>
        {tip && (
          <motion.button
            onClick={() => setTip(false)}
            onAnimationComplete={() => setTimeout(() => setTip(false), 7000)}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.5, ease: [0.45, 0, 0.55, 1] }}
            className="absolute bottom-[calc(100%+10px)] left-[37.5%] -translate-x-1/2 whitespace-nowrap rounded-full bg-paper px-4 py-2 text-[14px] font-semibold text-ink shadow-xl"
          >
            Your picks live here
            <span aria-hidden className="absolute left-1/2 top-full -translate-x-1/2 border-x-[7px] border-t-[7px] border-x-transparent border-t-paper" />
          </motion.button>
        )}
      </AnimatePresence>
      {/* Portalled: the bar's blur would otherwise trap position:fixed inside it */}
      {createPortal(flights.map((f) => (
        <motion.svg
          key={f.n}
          aria-hidden
          viewBox="0 0 20 20"
          className="pointer-events-none fixed left-0 top-0 z-50 h-6 w-6"
          initial={{ x: f.x - 12, y: f.y - 12, scale: 1.15, rotate: 0, opacity: 1 }}
          animate={fall(f)}
          transition={{ duration: LEAF_MS / 1000, ease: 'linear' }}
        >
          <path d="M3 17C3 9 8 3 17 3c0 9-6 14-14 14z" fill="#D4B06A" />
        </motion.svg>
      )), document.body)}
    </nav>
  )
}

const TIP_KEY = 'bloom.tip.schedule'
/** How long the leaf takes to drift down to the Schedule tab. */
const LEAF_MS = 1900

/**
 * A falling leaf: it lifts off the button, then drifts down to the tab,
 * swinging side to side and tilting with each swing, like a real leaf.
 */
function fall(f: { x: number; y: number; tx: number; ty: number }) {
  const N = 8
  const top = Math.min(f.y, f.ty) - 120
  const xs: number[] = []
  const ys: number[] = []
  const rot: number[] = []
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const side = i === 0 || i === N ? 0 : (i % 2 ? 1 : -1) * 34 * (1 - t * 0.6)
    xs.push(f.x + (f.tx - f.x) * t + side - 12)
    // Up quickly, then a slow, gently easing fall.
    const y = t < 0.18 ? f.y + (top - f.y) * Math.sin((t / 0.18) * (Math.PI / 2)) : top + (f.ty - top) * (1 - Math.cos(((t - 0.18) / 0.82) * (Math.PI / 2)))
    ys.push(y - 12)
    rot.push(i === 0 ? 0 : side * 0.9)
  }
  return { x: xs, y: ys, rotate: rot, scale: [1.15, 1.1, 1, 1, 0.95, 0.9, 0.85, 0.8, 0.7], opacity: [1, 1, 1, 1, 1, 1, 1, 1, 0.9] }
}

/** During the festival: when a pick starts within 30 minutes, the Map tab says how far the walk is. */
function useNextWalk() {
  const { items, stages } = useProgramme()
  const plan = usePlan()
  const [, setTick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 30_000)
    return () => clearInterval(t)
  }, [])
  const now = getNow()
  const today = festivalDay(now)
  if (!today) return null
  const nowM = dayMinutes(now.toISOString(), today)
  const picks = items.filter((i) => i.slot === 'timed' && i.day === today && plan.includes(i.id) && !i.cancelled).sort((a, b) => startMin(a) - startMin(b))
  const next = picks.find((i) => startMin(i) >= nowM && startMin(i) - nowM <= 30)
  if (!next?.stage_id) return null
  const current = picks.filter((i) => startMin(i) < nowM && endMin(i) > nowM).at(-1)
  const from = current?.stage_id ?? routeFrom(next, items, plan)
  const walk = walkMinutes(from, next.stage_id)
  const stage = stages.find((x) => x.id === next.stage_id)
  const startsIn = startMin(next) - nowM
  return {
    href: `/map?stage=${next.stage_id}&from=${from}`,
    label: walk ? `Walk ${walk}m` : (stage?.name.split(' ')[0] ?? 'Map'),
    aria: `Map: ${next.title} at ${stage?.name ?? 'the stage'} starts in ${startsIn} minutes${walk ? `, about ${walk} minutes' walk` : ''}`,
  }
}
