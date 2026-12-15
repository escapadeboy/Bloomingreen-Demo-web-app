import { NavLink } from 'react-router'
import { AlertsIcon, DiscoverIcon, MapIcon, ScheduleIcon } from './icons'

const TABS = [
  { to: '/discover', label: 'Discover', Icon: DiscoverIcon },
  { to: '/schedule', label: 'Schedule', Icon: ScheduleIcon },
  { to: '/map', label: 'Map', Icon: MapIcon },
  { to: '/alerts', label: 'Alerts', Icon: AlertsIcon },
]

export function TabBar() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-olive/15 bg-paper/95 backdrop-blur-sm"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <ul className="mx-auto flex max-w-md justify-around">
        {TABS.map(({ to, label, Icon }) => (
          <li key={to} className="flex-1">
            <NavLink
              to={to}
              className={({ isActive }) =>
                `flex min-h-14 flex-col items-center justify-center gap-0.5 text-[13px] font-medium ${
                  isActive ? 'text-olive-deep' : 'text-ink-soft'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`flex h-7 w-12 items-center justify-center rounded-full ${isActive ? 'bg-olive/12' : ''}`}
                  >
                    <Icon className="h-[22px] w-[22px]" />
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
