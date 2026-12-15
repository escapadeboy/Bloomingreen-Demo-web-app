import { motion } from 'framer-motion'
import { NavLink } from 'react-router'
import { unreadCount, useAlerts } from '../lib/alerts'
import { AlertsIcon, DiscoverIcon, MapIcon, ScheduleIcon } from './icons'

const TABS = [
  { to: '/discover', label: 'Discover', Icon: DiscoverIcon },
  { to: '/schedule', label: 'Schedule', Icon: ScheduleIcon },
  { to: '/map', label: 'Map', Icon: MapIcon },
  { to: '/alerts', label: 'Alerts', Icon: AlertsIcon },
]

export function TabBar() {
  const unread = unreadCount(useAlerts())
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
                      className="relative"
                      animate={{ scale: isActive ? [1, 1.18, 1] : 1 }}
                      transition={{ duration: 0.3, ease: 'easeOut' }}
                    >
                      <Icon className="h-[22px] w-[22px]" />
                    </motion.span>
                    {to === '/alerts' && unread > 0 && (
                      <span className="absolute -top-1.5 right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-terracotta-fill px-1 text-[13px] font-bold leading-none text-paper">
                        {unread}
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
    </nav>
  )
}
