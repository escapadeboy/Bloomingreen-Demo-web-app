import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { BLURBS } from '../data/blurbs'
import musicData from '../data/music.json'
import { Logo } from '../components/Logo'
import { CheckIcon, ChevronDownIcon, ExternalIcon, LeafIcon, PauseIcon, PlayIcon } from '../components/icons'
import { whenWhere } from '../lib/format'
import { isSaved, removePick, savePick, usePlan } from '../lib/plan'
import { isListening, playPreview, stopPreview, togglePreview, usePreviewState, useStopPreviewOnLeave } from '../lib/usePreview'
import { useProgramme } from '../lib/useProgramme'
import type { Category, ProgrammeItem, Stage } from '../lib/types'

type Music = { track: string; artist: string; genre: string; preview: string; art: string; apple: string; appleArtist: string | null }
const MUSIC = musicData as Record<string, Music | null>

const FILTERS: { id: Category; label: string }[] = [
  { id: 'music', label: 'Music' },
  { id: 'workshop', label: 'Workshops' },
  { id: 'experience', label: 'Experiences' },
  { id: 'conversation', label: 'Talks' },
]
const POS_KEY = 'bloom.discover.positions'
const MILESTONE_KEY = 'bloom.discover.milestone5'

const CAT_COLOR: Record<Category, string> = {
  music: '#E08462',
  workshop: '#A9B96C',
  experience: '#93B4CF',
  conversation: '#C595BA',
}

const VAGUE = new Set(Object.entries(BLURBS).filter(([, b]) => b.startsWith('A session from')).map(([t]) => t))

/** Timed sets by day and time, then all-day, then BiG 7.0. Sessions we can't describe yet go last. */
function sortKey(i: ProgrammeItem) {
  const slot = i.slot === 'timed' ? 0 : i.slot === 'all_day' ? 1 : 2
  const vague = VAGUE.has(i.title) || (i.category === 'music' && !MUSIC[i.id]) ? 1 : 0
  return `${vague}-${slot}-${i.day ?? 9}-${i.starts_at ?? ''}-${i.title}`
}

/** Same act playing twice (e.g. a set + a sunrise ceremony) shows once per day/stage, as listed. */
function useDeck(category: Category) {
  const { items } = useProgramme()
  return useMemo(
    () => items.filter((i) => i.category === category).sort((a, b) => sortKey(a).localeCompare(sortKey(b))),
    [items, category],
  )
}

function readPositions(): Partial<Record<Category, number>> {
  try {
    return JSON.parse(sessionStorage.getItem(POS_KEY) ?? '{}')
  } catch {
    return {}
  }
}

export function Discover() {
  useStopPreviewOnLeave()
  const navigate = useNavigate()
  const plan = usePlan()
  const { stages } = useProgramme()
  const stageById = useMemo(() => Object.fromEntries(stages.map((s) => [s.id, s])), [stages])
  const [filter, setFilter] = useState<Category>('music')
  const deck = useDeck(filter)
  // Where you are in each filter's stack, kept for this visit.
  const [positions, setPositions] = useState(readPositions)
  const [dir, setDir] = useState<1 | -1>(1)
  const [milestone, setMilestone] = useState(false)
  const index = Math.min(positions[filter] ?? 0, deck.length)
  const current = deck[index]

  useEffect(() => sessionStorage.setItem(POS_KEY, JSON.stringify(positions)), [positions])

  // Once someone has pressed play, each new music card starts its preview on its own.
  useEffect(() => {
    if (!current) return stopPreview()
    const m = MUSIC[current.id]
    if (m && isListening()) playPreview(current.id, m.preview)
    else stopPreview()
  }, [current])

  const go = useCallback(
    (step: 1 | -1) => {
      const nextIndex = Math.max(0, Math.min(deck.length, index + step))
      if (nextIndex === index) return false
      setDir(step)
      setPositions((p) => ({ ...p, [filter]: nextIndex }))
      return true
    },
    [deck.length, index, filter],
  )

  // Keyboard and mouse wheel on laptops: down = next, up = previous.
  useEffect(() => {
    let last = 0
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'PageDown') go(1)
      if (e.key === 'ArrowUp' || e.key === 'PageUp') go(-1)
    }
    const onWheel = (e: WheelEvent) => {
      const now = Date.now()
      if (Math.abs(e.deltaY) < 25 || now - last < 500) return
      last = now
      go(e.deltaY > 0 ? 1 : -1)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('wheel', onWheel, { passive: true })
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('wheel', onWheel)
    }
  }, [go])

  function toggleSave() {
    if (!current) return
    if (isSaved(current.id)) return removePick(current.id)
    savePick(current.id)
    if (plan.length + 1 === 5 && !localStorage.getItem(MILESTONE_KEY)) {
      localStorage.setItem(MILESTONE_KEY, '1')
      setMilestone(true)
    }
  }

  const music = current ? MUSIC[current.id] : null
  const bgArt = music?.art

  return (
    <div className="relative flex h-[calc(100dvh-3.5rem-env(safe-area-inset-bottom))] flex-col overflow-clip">
      {/* Blurred album art background */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-0 overflow-clip">
        {bgArt ? (
          <div
            key={bgArt}
            className="absolute inset-[-40px] bg-cover bg-center opacity-70 transition-opacity duration-500"
            style={{ backgroundImage: `url(${bgArt})`, filter: 'blur(36px) saturate(1.15)' }}
          />
        ) : (
          current && (
            <div
              className="absolute inset-0"
              style={{ background: `radial-gradient(120% 70% at 50% 25%, ${CAT_COLOR[current.category]}55, transparent 70%)` }}
            />
          )
        )}
        {/* Darken for contrast: text sits on at least bg/80 */}
        <div className="absolute inset-0 bg-gradient-to-b from-bg/55 via-bg/70 to-bg/95" />
      </div>

      {/* Top: logo, saved count, filter */}
      <header className="relative z-10 px-5 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <h1 className="sr-only">Discover</h1>
        <div className="flex min-h-11 items-center justify-between">
          <Logo size="sm" />
          <Link
            to="/schedule?view=mine"
            className="flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[15px] font-semibold text-gold"
            aria-label={`${plan.length} saved. See my plan`}
          >
            <LeafIcon className="h-4 w-4" />
            {plan.length} saved
          </Link>
        </div>
        <div role="tablist" aria-label="What to discover" className="mt-2 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`min-h-11 shrink-0 rounded-full px-3 text-[14px] font-medium ${
                filter === f.id ? 'bg-text text-ink' : 'border border-text/25 bg-bg/40 text-text'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </header>

      {/* Card */}
      <main className="relative z-10 flex min-h-0 flex-1 flex-col">
        {current ? (
          <>
            <div className="relative min-h-0 flex-1">
              <SwipeCard key={current.id} item={current} stage={stageById[current.stage_id ?? '']} enterFrom={dir} onSwipe={go} />
            </div>
            <p aria-live="polite" className="pt-1 text-center text-[13px] text-text-muted">
              {index === 0 ? 'Swipe up for the next one' : `${index + 1} of ${deck.length}`}
            </p>
            <ActionBar item={current} onNext={() => go(1)} onToggle={toggleSave} />
          </>
        ) : (
          <EndOfStack
            label={FILTERS.find((f) => f.id === filter)!.label}
            onBack={() => go(-1)}
            onRestart={() => {
              setDir(1)
              setPositions((p) => ({ ...p, [filter]: 0 }))
            }}
          />
        )}
      </main>

      {milestone && (
        <div className="absolute inset-0 z-30 flex items-end bg-bg/70 p-5 backdrop-blur-sm" role="dialog" aria-label="You’ve picked 5">
          <div className="w-full rounded-[var(--radius-card)] border border-line bg-surface p-6 text-center">
            <LeafIcon className="mx-auto h-8 w-8 text-gold" />
            <h2 className="mt-2 text-2xl">You’ve picked 5</h2>
            <p className="mt-1 text-[15px] text-text-soft">Your day is taking shape. See it on the schedule, with walking time between stages.</p>
            <button
              onClick={() => navigate('/schedule?view=mine')}
              className="mt-5 h-14 w-full rounded-full bg-gold text-[17px] font-semibold text-ink"
            >
              See your day
            </button>
            <button onClick={() => setMilestone(false)} className="mt-2 min-h-11 w-full text-[15px] font-medium text-text-soft">
              Keep exploring
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * The current card. Swipe up = next, down = previous. Swiping only browses:
 * nothing is added to the plan without the button (no accidental saves).
 */
function SwipeCard({
  item,
  stage,
  enterFrom,
  onSwipe,
}: {
  item: ProgrammeItem
  stage?: Stage
  enterFrom: 1 | -1
  onSwipe: (step: 1 | -1) => boolean
}) {
  const y = useMotionValue(0)
  const opacity = useTransform(y, [-260, 0, 260], [0.2, 1, 0.2])
  const done = useRef(false)

  function onDragEnd(_: unknown, info: PanInfo) {
    const step = info.offset.y < -80 || info.velocity.y < -500 ? 1 : info.offset.y > 80 || info.velocity.y > 500 ? -1 : 0
    if (step && !done.current) {
      done.current = true
      animate(y, step === 1 ? -420 : 420, { duration: 0.18, ease: 'easeIn' }).then(() => {
        if (!onSwipe(step as 1 | -1)) {
          done.current = false
          animate(y, 0, { type: 'spring', stiffness: 400, damping: 32 })
        }
      })
    } else animate(y, 0, { type: 'spring', stiffness: 400, damping: 32 })
  }

  return (
    <motion.div
      className="absolute inset-0 touch-none"
      style={{ y, opacity }}
      initial={{ y: enterFrom * 140, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      drag="y"
      dragElastic={0.7}
      onDragEnd={onDragEnd}
    >
      <CardBody item={item} stage={stage} />
    </motion.div>
  )
}

/** Card content: art (or category tile), name, when/where, one line, listen links. Minimum, per Echoes. */
function CardBody({ item, stage, peek = false }: { item: ProgrammeItem; stage?: Stage; peek?: boolean }) {
  const music = MUSIC[item.id]
  const { playing, progress } = usePreviewState(item.id)
  const saved = isSaved(item.id)
  const line =
    item.category === 'music'
      ? music
        ? `${music.genre} · “${music.track}”`
        : 'No preview yet'
      : (BLURBS[item.title] ?? '')

  return (
    <div
      aria-hidden={peek}
      className={`absolute inset-0 flex flex-col items-center justify-center px-6 text-center ${peek ? 'pointer-events-none scale-[0.96] opacity-0' : ''}`}
    >
      {/* Art */}
      <div className="relative">
        {music ? (
          <img
            src={music.art}
            alt=""
            draggable={false}
            className="h-[min(62vw,250px)] w-[min(62vw,250px)] rounded-[var(--radius-card)] object-cover shadow-[0_20px_50px_-12px_rgba(0,0,0,0.7)]"
          />
        ) : (
          <div
            className="flex h-[min(62vw,250px)] w-[min(62vw,250px)] items-center justify-center rounded-[var(--radius-card)] border border-line"
            style={{ background: `linear-gradient(150deg, ${(stage?.color ?? CAT_COLOR[item.category])}44, #222B1C 75%)` }}
          >
            <CategoryGlyph category={item.category} color={stage?.color ?? CAT_COLOR[item.category]} />
          </div>
        )}
        {music && !peek && (
          <button
            onClick={() => togglePreview(item.id, music.preview)}
            onPointerDownCapture={(e) => e.stopPropagation()}
            aria-label={playing ? `Pause ${item.title} preview` : `Play 30-second preview of ${item.title}`}
            className="absolute -bottom-6 left-1/2 flex h-16 w-16 -translate-x-1/2 items-center justify-center rounded-full bg-text text-ink shadow-lg"
          >
            <svg className="absolute inset-0 -rotate-90" viewBox="0 0 64 64" aria-hidden>
              <circle cx="32" cy="32" r="30" fill="none" stroke="#D4B06A" strokeWidth="4" strokeDasharray={188.5} strokeDashoffset={188.5 * (1 - progress)} strokeLinecap="round" />
            </svg>
            {playing ? <PauseIcon className="h-7 w-7" /> : <PlayIcon className="ml-1 h-7 w-7" />}
          </button>
        )}
      </div>

      {/* Words */}
      <div className={music ? 'mt-12' : 'mt-7'}>
        <p className="text-[13px] font-semibold uppercase tracking-[0.18em]" style={{ color: CAT_COLOR[item.category] }}>
          {item.edition === '7.0' ? 'Coming at BiG 7.0' : (stage?.name ?? (item.slot === 'all_day' ? 'All day' : ''))}
          {saved && <span className="ml-2 text-gold">· In your plan</span>}
        </p>
        <h2 className="mt-1.5 text-[32px] leading-[1.08] text-text">{item.title}</h2>
        <p className="mt-2 text-[15px] text-text-soft">{whenWhere(item, stage)}</p>
        {line && <p className="mx-auto mt-2 line-clamp-2 max-w-[30ch] text-[15px] text-text-soft">{line}</p>}
        {item.category === 'music' && !peek && (
          <p className="mt-3 flex justify-center gap-4 text-[13px] font-semibold">
            <a
              href={music?.appleArtist ?? `https://music.apple.com/in/search?term=${encodeURIComponent(item.title)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-1 text-text underline-offset-4 hover:underline"
            >
              Apple Music <ExternalIcon className="h-3.5 w-3.5" />
            </a>
            <a
              href={`https://open.spotify.com/search/${encodeURIComponent(music?.artist ?? item.title)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-1 text-text underline-offset-4 hover:underline"
            >
              Spotify <ExternalIcon className="h-3.5 w-3.5" />
            </a>
          </p>
        )}
      </div>
    </div>
  )
}

/** Drawn mark for cards without album art: no photos until the organisers agree. */
function CategoryGlyph({ category, color }: { category: Category; color: string }) {
  const common = { fill: 'none', stroke: color, strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  return (
    <svg viewBox="0 0 96 96" className="h-28 w-28" aria-hidden>
      {category === 'workshop' && (
        <g {...common}>
          <path d="M30 62c-6-6-6-16 2-22l12-10c3-2 7 1 5 5l-6 9h20c4 0 4 6 0 6H52" />
          <path d="M48 58h14c4 0 4 6 0 6H50M46 64h12c4 0 4 6 0 6H40c-4 0-7-2-10-8" />
          <path d="M66 20l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill={color} />
        </g>
      )}
      {category === 'experience' && (
        <g {...common}>
          <path d="M58 22a28 28 0 1 0 18 42A24 24 0 0 1 58 22z" />
          <path d="M28 30l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" fill={color} />
          <path d="M70 30l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill={color} />
        </g>
      )}
      {category === 'conversation' && (
        <g {...common}>
          <path d="M18 26h40a6 6 0 0 1 6 6v18a6 6 0 0 1-6 6H36l-12 10V56h-6a6 6 0 0 1-6-6V32a6 6 0 0 1 6-6z" />
          <path d="M70 40h6a6 6 0 0 1 6 6v16a6 6 0 0 1-6 6h-4v8l-10-8H50a6 6 0 0 1-6-6v-2" />
        </g>
      )}
      {category === 'music' && (
        <g {...common}>
          <path d="M38 66V28l32-8v38" />
          <circle cx="30" cy="66" r="8" />
          <circle cx="62" cy="58" r="8" />
        </g>
      )}
    </svg>
  )
}

/** Bottom: one strong CTA, plus a quiet Next button for people who don't swipe. */
function ActionBar({ item, onNext, onToggle }: { item: ProgrammeItem; onNext: () => void; onToggle: () => void }) {
  const saved = isSaved(item.id)
  return (
    <div className="relative z-10 px-5 pb-4 pt-2">
      <div className="flex items-center gap-3">
        <button
          onClick={onNext}
          aria-label="Next"
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-text/30 bg-bg/60 text-text"
        >
          <ChevronDownIcon className="h-6 w-6" />
        </button>
        <button
          onClick={onToggle}
          aria-pressed={saved}
          className={`flex h-14 flex-1 items-center justify-center gap-2 rounded-full text-[17px] font-semibold ${
            saved ? 'border border-gold bg-bg/60 text-gold' : 'bg-gold text-ink shadow-[0_6px_0_-2px_#8F7440]'
          }`}
        >
          {saved ? <CheckIcon className="h-5 w-5" /> : <LeafIcon className="h-5 w-5" />}
          {saved ? 'In your plan' : 'Add to my plan'}
        </button>
      </div>
    </div>
  )
}

function EndOfStack({ label, onBack, onRestart }: { label: string; onBack: () => void; onRestart: () => void }) {
  const navigate = useNavigate()
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
      <LeafIcon className="h-10 w-10 text-gold" />
      <h2 className="mt-3 text-[28px] text-text">That’s all the {label.toLowerCase()}</h2>
      <p className="mt-2 text-[15px] text-text-soft">See how your picks fit together, with clashes and walking time.</p>
      <button onClick={() => navigate('/schedule?view=mine')} className="mt-6 h-14 w-full rounded-full bg-gold text-[17px] font-semibold text-ink">
        See my plan
      </button>
      <button onClick={onRestart} className="mt-2 min-h-11 w-full text-[15px] font-medium text-text-soft">
        Start {label.toLowerCase()} again
      </button>
      <button onClick={onBack} className="min-h-11 w-full text-[15px] font-medium text-text-soft">
        Back to the last one
      </button>
    </div>
  )
}
