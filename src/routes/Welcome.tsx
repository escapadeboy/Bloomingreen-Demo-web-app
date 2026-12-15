import { useNavigate } from 'react-router'
import { Logo } from '../components/Logo'
import { Vine } from '../components/Vine'
import { AlertsIcon, DiscoverIcon, MapIcon, ScheduleIcon } from '../components/icons'

export const WELCOME_SEEN_KEY = 'bloom.welcomeSeen'

const LINES = [
  { Icon: DiscoverIcon, title: 'Discover', text: 'Swipe through acts and workshops, hear a preview, save what you love.' },
  { Icon: ScheduleIcon, title: 'Schedule', text: 'The whole programme, or just your picks, with clashes and walking time.' },
  { Icon: MapIcon, title: 'Map', text: 'Thirty acres of forest, every stage, water and first aid. Works offline.' },
  { Icon: AlertsIcon, title: 'Alerts', text: 'Set changes and weather news from the organisers, as they happen.' },
]

export function Welcome() {
  const navigate = useNavigate()
  const start = () => {
    localStorage.setItem(WELCOME_SEEN_KEY, '1')
    navigate('/discover', { replace: true })
  }
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent)

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(2.5rem+env(safe-area-inset-top))]">
      <div className="text-center">
        <Logo size="lg" withName />
        <Vine className="mx-auto mt-5 w-56" />
        <p className="mt-4 text-[13px] font-semibold uppercase tracking-[0.2em] text-terracotta">5 · 6 · 7 February 2027</p>
        <p className="mt-1 text-[15px] text-text-soft">Terrea by Wonderla, Bengaluru</p>
      </div>

      <ul className="mt-9 space-y-4">
        {LINES.map(({ Icon, title, text }) => (
          <li key={title} className="flex gap-3">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-2 text-gold">
              <Icon className="h-5 w-5" />
            </span>
            <p className="text-[15px] leading-snug text-text">
              <span className="font-semibold">{title}.</span> <span className="text-text-soft">{text}</span>
            </p>
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-8">
        <button
          onClick={start}
          className="h-14 w-full rounded-full bg-gold text-[17px] font-semibold text-ink shadow-[0_6px_0_-2px_#8F7440] active:translate-y-0.5"
        >
          Start swiping
        </button>
        <p className="mt-3 text-center text-[13px] text-text-muted">
          Tip: {isIOS ? 'tap Share, then “Add to Home Screen”' : 'open the browser menu and tap “Add to home screen”'} to keep
          it one tap away.
        </p>
        <p className="mt-2 text-center text-[13px] text-text-muted">A demo on the BiG 6.0 schedule, not the official app.</p>
      </div>
    </main>
  )
}
