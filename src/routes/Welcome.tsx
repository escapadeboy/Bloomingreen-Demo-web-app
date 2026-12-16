import { useNavigate } from 'react-router'
import { Logo } from '../components/Logo'
import { StageMark } from '../components/StageMark'
import { Vine } from '../components/Vine'
import { getNow } from '../lib/now'
import { useProgramme } from '../lib/useProgramme'

export const WELCOME_SEEN_KEY = 'bloom.welcomeSeen'

/** First visit: a welcome to the village, the basics, and one way in. */
export function Welcome() {
  const navigate = useNavigate()
  const { stages } = useProgramme()
  const enter = () => {
    localStorage.setItem(WELCOME_SEEN_KEY, '1')
    navigate('/discover', { replace: true })
  }

  return (
    <main className="relative mx-auto flex min-h-dvh max-w-md flex-col overflow-x-clip px-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-[calc(2.25rem+env(safe-area-inset-top))]">
      {/* A soft moonlit glow behind the logo */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[60%]" style={{ background: 'radial-gradient(70% 55% at 50% 20%, rgba(111,143,191,0.18), transparent 70%)' }} />

      <div className="relative text-center">
        <Logo size="lg" withName />
        <Vine className="mx-auto mt-4 w-52" />
        <h1 className="mt-6 font-serif text-[30px] leading-[1.15] text-text">
          Welcome to the
          <br />
          magical village
        </h1>
        <p className="mx-auto mt-3 max-w-[30ch] text-[16px] leading-snug text-text-soft">
          Three days of music, movement and slow mornings under the trees. Come as you are.
        </p>
        <Countdown />
      </div>

      {/* The basics */}
      <dl className="relative mt-7 grid grid-cols-2 gap-2.5">
        <Fact label="When" value="5 to 7 Feb 2027" />
        <Fact label="Where" value="Terrea by Wonderla, Bengaluru" />
        <Fact label="Stages" value={`${stages.length || 7} in the forest`}>
          <span className="mt-1.5 flex gap-1" aria-hidden>
            {stages.map((s) => (
              <StageMark key={s.id} id={s.id} color={s.color} className="h-4 w-4" />
            ))}
          </span>
        </Fact>
        <Fact label="Inside" value="Live music, workshops, talks and experiences" />
      </dl>

      {/* Stays in reach on short phones */}
      <div className="sticky bottom-0 mt-auto bg-gradient-to-t from-bg via-bg/95 to-transparent pb-1 pt-8">
        <button
          onClick={enter}
          className="h-14 w-full rounded-full bg-gold text-[17px] font-semibold text-ink shadow-[0_6px_0_-2px_#8F7440] active:translate-y-0.5"
        >
          Step into the forest
        </button>
        <p className="mt-3 text-center text-[13px] text-text-muted">A demo on the BiG 6.0 schedule, not the official app.</p>
      </div>
    </main>
  )
}

function Fact({ label, value, children }: { label: string; value: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-surface/70 p-3">
      <dt className="text-[13px] font-semibold uppercase tracking-wider text-gold">{label}</dt>
      <dd className="mt-0.5 text-[15px] leading-snug text-text">{value}</dd>
      {children}
    </div>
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
  return <p className="mt-4 inline-block rounded-full border border-gold/40 px-4 py-1 font-serif text-[18px] text-gold">{text}</p>
}
