import { motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { MUSIC } from '../components/ActCard'
import { LeafBurst, haptic } from '../components/LeafBurst'
import { Logo } from '../components/Logo'
import { CheckIcon } from '../components/icons'
import { getNow } from '../lib/now'
import { savePick } from '../lib/plan'
import { DAY_LABEL, timeIST } from '../lib/format'
import { useProgramme } from '../lib/useProgramme'
import { startMin } from '../lib/schedule'

export const WELCOME_SEEN_KEY = 'bloom.welcomeSeen'

/**
 * First visit: one screen, one decision. Pick an act and you're in, with your first pick saved.
 * "Step into the forest" goes in without picking; "Just show me the schedule" skips to the timetable.
 */
export function Welcome() {
  const navigate = useNavigate()
  const { items, stages } = useProgramme()
  const [picked, setPicked] = useState<string | null>(null)

  // One evening act per day, each with album art: the latest one that has art.
  const picks = useMemo(
    () =>
      ([1, 2, 3] as const)
        .map((d) =>
          items
            .filter((i) => i.day === d && i.category === 'music' && i.slot === 'timed' && MUSIC[i.id])
            .sort((a, b) => startMin(b) - startMin(a))[0],
        )
        .filter(Boolean),
    [items],
  )

  function enter(to: string) {
    localStorage.setItem(WELCOME_SEEN_KEY, '1')
    navigate(to, { replace: true })
  }

  function pick(id: string) {
    if (picked) return
    setPicked(id)
    haptic()
    localStorage.setItem('bloom.milestone.1', '1') // the burst here is the first-pick moment
    savePick(id, 'welcome')
    setTimeout(() => enter('/discover'), 900)
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-[calc(2rem+env(safe-area-inset-top))]">
      <div className="text-center">
        <Logo size="lg" withName />
        <Countdown />
        <p className="mt-1 text-[15px] text-text-soft">5–7 Feb 2027 · Terrea by Wonderla, Bengaluru</p>
      </div>

      <h2 className="mt-8 text-center font-serif text-[24px] leading-tight text-text">Pick one to start your festival</h2>
      <p className="mt-1 text-center text-[15px] text-text-soft">One tap and it’s in your plan.</p>

      <ul className="mt-5 space-y-2.5">
        {picks.map((i) => {
          const m = MUSIC[i.id]!
          const stage = stages.find((s) => s.id === i.stage_id)
          const on = picked === i.id
          return (
            <li key={i.id}>
              <motion.button
                onClick={() => pick(i.id)}
                disabled={!!picked && !on}
                animate={{ opacity: picked && !on ? 0.35 : 1, scale: on ? 1.02 : 1 }}
                className="relative flex w-full items-center gap-3 rounded-2xl p-2 pr-3 text-left"
                style={{
                  background: `linear-gradient(90deg, ${stage?.color ?? '#D4B06A'}33, ${stage?.color ?? '#D4B06A'}12)`,
                  boxShadow: on ? 'inset 0 0 0 2px #D4B06A' : undefined,
                }}
                aria-label={`Add ${i.title}, ${DAY_LABEL[i.day as 1 | 2 | 3]} ${timeIST(i.starts_at!)}, ${stage?.name ?? ''}`}
              >
                <img src={m.art} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px] font-semibold text-text">{i.title}</span>
                  <span className="block truncate text-[14px] text-text-soft">
                    {DAY_LABEL[i.day as 1 | 2 | 3]} · {timeIST(i.starts_at!)} · {m.genre}
                  </span>
                </span>
                <span className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${on ? 'bg-gold text-ink' : 'border-2 border-gold text-gold'}`}>
                  {on ? (
                    <CheckIcon className="h-5 w-5" />
                  ) : (
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" aria-hidden>
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  )}
                  {on && <LeafBurst burst={1} />}
                </span>
              </motion.button>
            </li>
          )
        })}
      </ul>

      <div className="mt-auto pt-8">
        <button
          onClick={() => enter('/discover')}
          className="h-14 w-full rounded-full bg-gold text-[17px] font-semibold text-ink shadow-[0_6px_0_-2px_#8F7440] active:translate-y-0.5"
        >
          Step into the forest
        </button>
        <Link
          to="/schedule"
          onClick={() => localStorage.setItem(WELCOME_SEEN_KEY, '1')}
          replace
          className="mt-1 flex min-h-11 items-center justify-center text-[15px] font-semibold text-text-soft underline underline-offset-4"
        >
          Just show me the schedule
        </Link>
        <p className="mt-1 text-center text-[13px] text-text-muted">A demo on the BiG 6.0 schedule, not the official app.</p>
      </div>
    </main>
  )
}

/** "52 days to go", or which day it is during the festival. */
function Countdown() {
  const now = getNow()
  const start = new Date('2027-02-05T06:00:00+05:30').getTime()
  const end = new Date('2027-02-08T03:00:00+05:30').getTime()
  const t = now.getTime()
  let text: string
  if (t < start) {
    const days = Math.ceil((start - t) / 86_400_000)
    text = days === 1 ? 'Tomorrow. The forest is ready' : `${days} days to go`
  } else if (t < end) text = `Day ${Math.min(3, Math.floor((t - start) / 86_400_000) + 1)} is on`
  else text = 'See you at BiG 8.0'
  return <p className="mt-5 font-serif text-[26px] leading-tight text-gold">{text}</p>
}
