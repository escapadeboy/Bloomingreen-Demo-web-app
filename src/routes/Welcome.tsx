import { motion } from 'framer-motion'
import { useNavigate } from 'react-router'
import { Logo } from '../components/Logo'
import { StageMark } from '../components/StageMark'
import { getNow } from '../lib/now'
import { usePlan } from '../lib/plan'
import { useProgramme } from '../lib/useProgramme'

export const WELCOME_SEEN_KEY = 'bloom.welcomeSeen'

/**
 * Everyone lands here. A welcome to the village, the basics in a few lines, one button:
 * "Step into the forest" the first time, "View my plan" once something is picked.
 * Motion is slow and quiet: fireflies, a swaying leaf, the vine drawing itself, words rising in.
 */
export function Welcome() {
  const navigate = useNavigate()
  const { stages } = useProgramme()
  const plan = usePlan()
  const hasPlan = plan.length > 0

  function go() {
    localStorage.setItem(WELCOME_SEEN_KEY, '1')
    navigate(hasPlan ? '/schedule' : '/discover')
  }

  const rise = (i: number) => ({
    initial: { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { delay: 0.25 + i * 0.18, duration: 0.8, ease: [0.2, 0.7, 0.2, 1] as const },
  })

  return (
    <main className="relative mx-auto flex min-h-dvh max-w-md flex-col overflow-x-clip px-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-[calc(2.75rem+env(safe-area-inset-top))]">
      {/* Moonlight and fireflies */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="moon-breathe absolute left-1/2 top-[-12%] h-[70%] w-[140%] -translate-x-1/2" style={{ background: 'radial-gradient(50% 50% at 50% 40%, rgba(111,143,191,0.22), transparent 70%)' }} />
        {SPARKS.map((f, i) => (
          <span
            key={i}
            className="firefly absolute h-[4px] w-[4px] rounded-full bg-[#F4DC8A] motion-reduce:hidden"
            style={{ left: `${f.x}%`, top: `${f.y}%`, animationDelay: `${f.d}s`, animationDuration: `${f.t}s` }}
          />
        ))}
      </div>

      <div className="relative text-center">
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.1, ease: [0.2, 0.7, 0.2, 1] }}>
          <Logo size="lg" withName alive />
        </motion.div>
        <DrawnVine />

        <motion.h1 {...rise(1)} className="mt-7 font-serif text-[32px] leading-[1.12] text-text">
          Welcome to the
          <br />
          magical village
        </motion.h1>
        <motion.p {...rise(2)} className="mx-auto mt-3 max-w-[30ch] text-[16px] leading-snug text-text-soft">
          Three days of music, movement and slow mornings under the trees. Come as you are.
        </motion.p>

        {/* The basics, as plain lines */}
        <motion.div {...rise(3)} className="mt-8 space-y-1.5">
          <p className="font-serif text-[22px] text-gold">5 – 7 February 2027</p>
          <p className="text-[16px] text-text">Terrea by Wonderla, Bengaluru</p>
          <Countdown />
        </motion.div>

        <motion.div {...rise(4)} className="mt-7">
          <div className="flex justify-center gap-2.5" aria-hidden>
            {stages.map((s, i) => (
              <motion.span
                key={s.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.1 + i * 0.08, duration: 0.5 }}
              >
                <StageMark id={s.id} color={s.color} className="h-5 w-5" />
              </motion.span>
            ))}
          </div>
          <p className="mx-auto mt-2 max-w-[30ch] text-[15px] text-text-soft">
            {stages.length || 7} stages of live music, workshops, talks and experiences
          </p>
        </motion.div>
      </div>

      <motion.div {...rise(5)} className="sticky bottom-0 mt-auto bg-gradient-to-t from-bg via-bg/95 to-transparent pb-1 pt-8">
        <button
          onClick={go}
          className="h-14 w-full rounded-full bg-gold text-[17px] font-semibold text-ink shadow-[0_6px_0_-2px_#8F7440,0_0_28px_-6px_rgba(212,176,106,0.55)] active:translate-y-0.5"
        >
          {hasPlan ? 'View my plan' : 'Step into the forest'}
        </button>
        {hasPlan ? (
          <button
            onClick={() => navigate('/discover')}
            className="mt-1 flex min-h-11 w-full items-center justify-center text-[15px] font-semibold text-text-soft"
          >
            {plan.length} {plan.length === 1 ? 'pick' : 'picks'} saved · discover more
          </button>
        ) : (
          <p className="mt-3 text-center text-[13px] text-text-muted">A demo on the BiG 6.0 schedule, not the official app.</p>
        )}
      </motion.div>
    </main>
  )
}

/** The vine draws itself from the middle out, then its leaves open. */
function DrawnVine() {
  return (
    <svg viewBox="0 0 280 28" className="mx-auto mt-4 w-52" aria-hidden>
      <motion.path
        d="M4 14 C 60 2, 100 26, 140 14 S 220 2, 276 14"
        fill="none"
        stroke="#A9B96C"
        strokeWidth="1.4"
        strokeOpacity="0.8"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.4, ease: 'easeInOut', delay: 0.3 }}
      />
      {Array.from({ length: 7 }, (_, i) => {
        const x = 22 + i * 39
        const up = i % 2 === 0
        return (
          <motion.path
            key={i}
            d={up ? `M${x} 13 q 6 -12 16 -8 q -6 9 -16 8z` : `M${x} 15 q 6 12 16 8 q -6 -9 -16 -8z`}
            fill={i === 3 ? '#D4B06A' : '#A9B96C'}
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: i === 3 ? 1 : 0.8, scale: 1 }}
            transition={{ delay: 0.5 + i * 0.16, type: 'spring', stiffness: 260, damping: 16 }}
            style={{ transformBox: 'fill-box', transformOrigin: up ? '0% 100%' : '0% 0%' }}
          />
        )
      })}
      <motion.circle cx="140" cy="14" r="4" fill="#E08462" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.5, type: 'spring', stiffness: 400, damping: 14 }} style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />
    </svg>
  )
}

const SPARKS = [
  { x: 8, y: 18, d: 0, t: 10 },
  { x: 86, y: 12, d: -2, t: 12 },
  { x: 72, y: 40, d: -5, t: 9 },
  { x: 14, y: 52, d: -7, t: 13 },
  { x: 92, y: 62, d: -3, t: 11 },
  { x: 30, y: 74, d: -9, t: 10.5 },
  { x: 60, y: 82, d: -4, t: 12.5 },
  { x: 46, y: 30, d: -6, t: 14 },
]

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
