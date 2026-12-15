import { useNavigate } from 'react-router'
import { DemoPill } from '../components/DemoPill'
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
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(1.5rem+env(safe-area-inset-top))]">
      <DemoPill className="self-start" />

      <div className="mt-10 text-center">
        <p className="text-[13px] font-semibold uppercase tracking-[0.2em] text-terracotta">5 · 6 · 7 February 2027</p>
        <h1 className="mt-3 text-[44px] leading-[1.02] text-olive-deep">
          Bloom
          <br />
          <span className="italic text-terracotta">in</span> Green
        </h1>
        <p className="mt-2 font-serif text-2xl text-gold">7.0</p>
        <Vine className="mx-auto mt-4 w-56" />
        <p className="mt-3 text-[15px] text-ink-soft">Terrea by Wonderla, Bengaluru</p>
      </div>

      <ul className="mt-8 space-y-4">
        {LINES.map(({ Icon, title, text }) => (
          <li key={title} className="flex gap-3">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-olive/10 text-olive-deep">
              <Icon className="h-5 w-5" />
            </span>
            <p className="text-[15px] leading-snug text-ink">
              <span className="font-semibold">{title}.</span> <span className="text-ink-soft">{text}</span>
            </p>
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-8">
        <button
          onClick={start}
          className="h-14 w-full rounded-full bg-olive text-[17px] font-semibold text-paper shadow-[0_6px_0_-2px_var(--color-olive-deep)] active:translate-y-0.5"
        >
          Start swiping
        </button>
        <p className="mt-3 text-center text-[13px] text-ink-soft">
          Tip: {isIOS ? 'tap Share, then “Add to Home Screen”' : 'open the browser menu and tap “Add to home screen”'} to keep
          it one tap away.
        </p>
      </div>
    </main>
  )
}
