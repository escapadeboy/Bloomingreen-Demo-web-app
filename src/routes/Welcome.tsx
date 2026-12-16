import { motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Logo } from '../components/Logo'
import { Vine } from '../components/Vine'
import { Fireflies, isNight } from '../components/Night'
import { StageMark } from '../components/StageMark'
import { getNow } from '../lib/now'
import { usePlan } from '../lib/plan'
import type { Category, ProgrammeItem, Stage } from '../lib/types'
import { useProgramme } from '../lib/useProgramme'

export const WELCOME_SEEN_KEY = 'bloom.welcomeSeen'

/**
 * Everyone lands here. The first card welcomes people to the village; swiping
 * sideways tells them what is on (music, workshops, talks and experiences, the app).
 * One button is always there to jump in.
 */
export function Welcome() {
  const navigate = useNavigate()
  const { stages, items } = useProgramme()
  const plan = usePlan()
  const hasPlan = plan.length > 0
  const night = isNight()
  const track = useRef<HTMLDivElement>(null)
  const [page, setPage] = useState(0)

  const slides = useMemo(() => buildSlides(stages, items), [stages, items])
  const total = slides.length + 1

  useEffect(() => {
    const el = track.current
    if (!el) return
    const onScroll = () => setPage(Math.round(el.scrollLeft / el.clientWidth))
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  const goTo = (i: number) => track.current?.scrollTo({ left: i * track.current.clientWidth, behavior: 'smooth' })

  function enter() {
    localStorage.setItem(WELCOME_SEEN_KEY, '1')
    navigate(hasPlan ? '/schedule' : '/discover')
  }

  return (
    <main className="relative mx-auto flex h-dvh max-w-md flex-col overflow-hidden">
      {/* Moonlight, brighter after dark, and the fireflies */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="moon-breathe absolute left-1/2 top-[-14%] h-[70%] w-[150%] -translate-x-1/2"
          style={{ background: `radial-gradient(50% 50% at 50% 40%, rgba(111,143,191,${night ? 0.26 : 0.16}), transparent 70%)` }}
        />
      </div>
      <Fireflies night={night} count={10} />

      {/* The swipeable story */}
      <div
        ref={track}
        className="no-scrollbar relative flex flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain"
        aria-roledescription="carousel"
        aria-label="About the festival"
      >
        <Slide index={0} total={total}>
          <WelcomeSlide onMore={() => goTo(1)} />
        </Slide>
        {slides.map((s, i) => (
          <Slide key={s.key} index={i + 1} total={total}>
            <InfoSlide slide={s} active={page === i + 1} />
          </Slide>
        ))}
      </div>

      {/* Dots and the one button */}
      <div className="relative px-6 pb-[calc(1.1rem+env(safe-area-inset-bottom))] pt-2">
        <div className="mb-3 flex justify-center gap-1" role="tablist" aria-label="Pages">
          {Array.from({ length: total }, (_, i) => (
            <button
              key={i}
              role="tab"
              aria-selected={page === i}
              aria-label={i === 0 ? 'Welcome' : slides[i - 1].eyebrow}
              onClick={() => goTo(i)}
              className="flex h-11 w-7 items-center justify-center"
            >
              <span
                className={`block h-1.5 rounded-full transition-all duration-300 ${page === i ? 'w-5 bg-gold' : 'w-1.5 bg-text-muted/60'}`}
              />
            </button>
          ))}
        </div>
        <motion.button
          onClick={enter}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.2, duration: 0.7 }}
          className="h-14 w-full rounded-full bg-gold text-[17px] font-semibold text-ink shadow-[0_6px_0_-2px_#8F7440,0_0_28px_-6px_rgba(212,176,106,0.55)] active:translate-y-0.5"
        >
          {hasPlan ? 'View my plan' : 'Step into the forest'}
        </motion.button>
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
      </div>
    </main>
  )
}

function Slide({ index, total, children }: { index: number; total: number; children: React.ReactNode }) {
  return (
    <section
      aria-roledescription="slide"
      aria-label={`${index + 1} of ${total}`}
      className="flex h-full w-full shrink-0 snap-center flex-col overflow-y-auto px-6 pt-[calc(2.5rem+env(safe-area-inset-top))]"
    >
      {children}
    </section>
  )
}

/* ---------- Card 1: the welcome ---------- */

function WelcomeSlide({ onMore }: { onMore: () => void }) {
  const rise = (i: number) => ({
    initial: { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { delay: 0.25 + i * 0.18, duration: 0.8, ease: [0.2, 0.7, 0.2, 1] as const },
  })
  return (
    <div className="my-auto text-center">
      <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.1, ease: [0.2, 0.7, 0.2, 1] }}>
        <Logo size="lg" withName alive />
      </motion.div>
      <DrawnVine />
      <motion.p {...rise(1)} className="mt-6 text-[15px] text-text-soft">
        {greeting()}
      </motion.p>
      <motion.h1 {...rise(1.5)} className="mt-1 font-serif text-[32px] leading-[1.12] text-text">
        Welcome to the
        <br />
        magical village
      </motion.h1>
      <motion.p {...rise(2.5)} className="mx-auto mt-3 max-w-[30ch] text-[16px] leading-snug text-text-soft">
        Three days of music, movement and slow mornings under the trees. Come as you are.
      </motion.p>
      <motion.div {...rise(3.5)} className="mt-7 space-y-1.5">
        <p className="font-serif text-[22px] text-gold">5 – 7 February 2027</p>
        <p className="text-[16px] text-text">Terrea by Wonderla, Bengaluru</p>
        <Countdown />
      </motion.div>
      <motion.button
        {...rise(5)}
        onClick={onMore}
        className="mx-auto mt-6 flex min-h-11 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold text-olive"
      >
        Swipe to see what's on
        <svg viewBox="0 0 16 16" className="nudge-x h-4 w-4" aria-hidden>
          <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </motion.button>
    </div>
  )
}

/* ---------- Cards 2 to 5: what's on ---------- */

interface SlideData {
  key: string
  eyebrow: string
  title: string
  body: string
  stages: Stage[]
  count: string
  examples: string[]
  tint: string
}

function buildSlides(stages: Stage[], items: ProgrammeItem[]): SlideData[] {
  const of = (cats: Category[], stageIds?: string[]) =>
    items.filter((i) => cats.includes(i.category) && (!stageIds || (i.stage_id && stageIds.includes(i.stage_id))))
  const pick = (list: ProgrammeItem[], n = 3) => [...new Set(list.filter((i) => i.slot === 'timed').map((i) => i.title))].slice(0, n)
  const st = (ids: string[]) => stages.filter((s) => ids.includes(s.id))
  const music = of(['music'])
  const work = of(['workshop'])
  const talks = of(['conversation'])
  const exp = of(['experience'])
  return [
    {
      key: 'music',
      eyebrow: 'Music',
      title: 'Two stages, two moods',
      body: 'Bloom Stage keeps the dance floor warm from noon. Bush Stage goes deep into trance and downtempo, all the way to a sunrise set.',
      stages: st(['bloom', 'bush']),
      count: `${music.length} sets across three days`,
      examples: pick(music.filter((i) => i.stage_id === 'bloom'), 2).concat(pick(music.filter((i) => i.stage_id === 'bush'), 2)),
      tint: '#E08462',
    },
    {
      key: 'workshops',
      eyebrow: 'Workshops',
      title: 'Move, breathe, make',
      body: 'Yoga at first light, breathwork, martial arts and slow crafts. Drop in to any session, no experience needed.',
      stages: st(['prana', 'maya', 'leela', 'aix']),
      count: `${work.length} sessions on four stages`,
      examples: pick(work, 4),
      tint: '#A9B96C',
    },
    {
      key: 'talks',
      eyebrow: 'Talks and experiences',
      title: 'Circles, stories and quiet wonders',
      body: 'Sit in on honest conversations, wander into sound journeys and installations, and stay up for the late-night After Experiences.',
      stages: st(['after', 'aix']),
      count: `${talks.length} talks · ${exp.length} experiences`,
      examples: pick(talks, 2).concat(pick(exp, 2)),
      tint: '#C595BA',
    },
    {
      key: 'app',
      eyebrow: 'This app',
      title: 'Your festival, in your pocket',
      body: '',
      stages: [],
      count: '',
      examples: [],
      tint: '#D4B06A',
    },
  ]
}

function InfoSlide({ slide, active }: { slide: SlideData; active: boolean }) {
  const show = (i: number) => ({
    initial: false as const,
    animate: active ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 },
    transition: { delay: active ? 0.1 + i * 0.1 : 0, duration: 0.55, ease: [0.2, 0.7, 0.2, 1] as const },
  })
  return (
    <div className="my-auto">
      {/* A big emblem: the stages this card is about, gently floating */}
      <motion.div {...show(0)} aria-hidden className="mb-8 flex gap-3">
        {(slide.stages.length ? slide.stages : []).map((s, i) => (
          <span
            key={s.id}
            className="float-y flex h-16 w-16 items-center justify-center rounded-full border border-line bg-surface/80"
            style={{ animationDelay: `${i * -1.3}s`, boxShadow: `0 0 30px -8px ${s.color}` }}
          >
            <StageMark id={s.id} color={s.color} className="h-8 w-8" />
          </span>
        ))}
        {slide.key === 'app' && <Vine className="w-44" />}
      </motion.div>
      <div className="relative">
        <div aria-hidden className="absolute -left-10 -top-16 h-56 w-56 rounded-full blur-3xl" style={{ background: slide.tint, opacity: 0.14 }} />
        <motion.p {...show(0)} className="relative text-[13px] font-semibold uppercase tracking-[0.2em]" style={{ color: slide.tint }}>
          {slide.eyebrow}
        </motion.p>
        <motion.h2 {...show(1)} className="relative mt-2 font-serif text-[30px] leading-[1.12] text-text">
          {slide.title}
        </motion.h2>
      </div>

      {slide.key === 'app' ? (
        <ul className="mt-6 space-y-4">
          {APP_POINTS.map((p, i) => (
            <motion.li key={p.title} {...show(2 + i)} className="flex gap-3.5">
              <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold/40 text-gold">
                {p.icon}
              </span>
              <span>
                <span className="block text-[16px] font-semibold text-text">{p.title}</span>
                <span className="block text-[15px] leading-snug text-text-soft">{p.body}</span>
              </span>
            </motion.li>
          ))}
        </ul>
      ) : (
        <>
          <motion.p {...show(2)} className="mt-3 text-[16px] leading-snug text-text-soft">
            {slide.body}
          </motion.p>
          <motion.div {...show(3)} className="mt-6 flex flex-wrap gap-2">
            {slide.stages.map((s) => (
              <span key={s.id} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-surface/70 px-3 text-[14px] text-text">
                <StageMark id={s.id} color={s.color} className="h-4 w-4" />
                {s.name}
              </span>
            ))}
          </motion.div>
          <motion.p {...show(4)} className="mt-6 font-serif text-[20px]" style={{ color: slide.tint }}>
            {slide.count}
          </motion.p>
          {slide.examples.length > 0 && (
            <motion.p {...show(5)} className="mt-1.5 text-[15px] leading-snug text-text-soft">
              Including {slide.examples.join(' · ')}
            </motion.p>
          )}
        </>
      )}
    </div>
  )
}

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
    <path d={d} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const APP_POINTS = [
  { title: 'Discover by listening', body: 'Swipe through 30-second previews of the music.', icon: icon('M9 18V6l10-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm10-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0z') },
  { title: 'Build your plan', body: 'Tap + on anything you like. Clashes are flagged for you.', icon: icon('M12 5v14M5 12h14') },
  { title: 'Find your way', body: 'The map works even when the signal drops.', icon: icon('M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zm0-9a2 2 0 1 0 0-4 2 2 0 0 0 0 4z') },
  { title: 'Hear it first', body: 'Set changes and weather news straight from the organisers.', icon: icon('M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16zm4 4h4') },
]

function greeting() {
  const h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Kolkata' }).format(getNow()))
  if (h >= 5 && h < 12) return 'Good morning, traveller'
  if (h >= 12 && h < 17) return 'Good afternoon, traveller'
  if (h >= 17 && h < 22) return 'Good evening, traveller'
  return 'Still awake, night owl?'
}

/** The vine draws itself, then its leaves open. */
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
