import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { NavLink, useLocation } from 'react-router'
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
  const unread = unreadCount(useAlerts())
  const loc = useLocation()
  const scheduleTab = useRef<HTMLAnchorElement>(null)
  const [flights, setFlights] = useState<Flight[]>([])
  const [bounce, setBounce] = useState(0)
  const [ring, setRing] = useState(0)
  const lastUnread = useRef(unread)

  // A save anywhere but Schedule: a leaf flies to the Schedule tab, which gives a little hop.
  useEffect(() => {
    const onSaved = (e: Event) => {
      if (loc.pathname.startsWith('/schedule')) return
      const { x, y } = (e as CustomEvent<{ x: number | null; y: number | null }>).detail
      const t = scheduleTab.current?.getBoundingClientRect()
      if (!t || x == null || y == null || matchMedia('(prefers-reduced-motion: reduce)').matches) return setBounce((b) => b + 1)
      const n = Date.now()
      setFlights((f) => [...f, { n, x, y, tx: t.left + t.width / 2, ty: t.top + 14 }])
      setTimeout(() => {
        setFlights((f) => f.filter((g) => g.n !== n))
        setBounce((b) => b + 1)
      }, 620)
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
              to={to}
              className={({ isActive }) =>
                `flex min-h-14 flex-col items-center justify-center gap-0.5 text-[13px] font-medium ${
                  isActive ? 'text-gold' : 'text-text-muted'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="relative flex h-7 w-12 items-center justify-center rounded-full">
                    {isActive && (
                      <motion.span
                        layoutId="tab-pill"
                        className="absolute inset-0 rounded-full bg-gold/15"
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
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
      {/* Portalled: the bar's blur would otherwise trap position:fixed inside it */}
      {createPortal(flights.map((f) => (
        <motion.svg
          key={f.n}
          aria-hidden
          viewBox="0 0 20 20"
          className="pointer-events-none fixed left-0 top-0 z-50 h-6 w-6"
          initial={{ x: f.x - 12, y: f.y - 12, scale: 1.2, rotate: 0, opacity: 1 }}
          animate={{ x: [f.x - 12, (f.x + f.tx) / 2 - 12, f.tx - 12], y: [f.y - 12, Math.min(f.y, f.ty) - 140, f.ty - 12], scale: [1.2, 1, 0.6], rotate: 220, opacity: [1, 1, 0.9] }}
          transition={{ duration: 0.6, ease: 'easeIn' }}
        >
          <path d="M3 17C3 9 8 3 17 3c0 9-6 14-14 14z" fill="#D4B06A" />
        </motion.svg>
      )), document.body)}
    </nav>
  )
}
