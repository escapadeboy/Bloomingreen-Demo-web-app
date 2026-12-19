import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { BLURBS } from '../data/blurbs'
import { NoticeBar } from '../components/NoticeBar'
import { Logo } from '../components/Logo'
import { Vine } from '../components/Vine'
import { ChevronDownIcon, LeafIcon } from '../components/icons'
import { CAT_COLOR, CardBody, MUSIC } from '../components/ActCard'
import { PlanActions } from '../components/PlanActions'
import { isSaved, removePick, savePick, usePlan, planLink } from '../lib/plan'
import { isListening, playPreview, stopPreview, useStopPreviewOnLeave } from '../lib/usePreview'
import { useProgramme } from '../lib/useProgramme'
import type { Category, ProgrammeItem, Stage } from '../lib/types'


/** The card does a small "it moves" nudge once per session. */
const HINT_KEY = 'bloom.discover.hinted'

const FILTERS: { id: Category; label: string }[] = [
  { id: 'music', label: 'Music' },
  { id: 'workshop', label: 'Workshops' },
  { id: 'experience', label: 'Experiences' },
  { id: 'conversation', label: 'Talks' },
]
const POS_KEY = 'bloom.discover.positions'
const MILESTONE_KEY = 'bloom.discover.milestone5'


const VAGUE = new Set(Object.entries(BLURBS).filter(([, b]) => b.startsWith('A session from')).map(([t]) => t))

/** Timed sets by day and time, then all-day, then BiG 7.0. Sessions we can't describe yet go last. */
/**
 * Discovery order is random, not by time: a fresh shuffle each visit (kept for the session so
 * swiping back and the saved place still work). Sessions we can't describe yet still go last.
 */
const SEED_KEY = 'bloom.discover.seed'
function sessionSeed() {
  let seed = Number(sessionStorage.getItem(SEED_KEY))
  if (!seed) {
    seed = Math.floor(Math.random() * 2 ** 31) + 1
    sessionStorage.setItem(SEED_KEY, String(seed))
  }
  return seed
}
/** Stable pseudo-random number per item for this session's seed. */
function rank(id: string, seed: number) {
  let h = seed
  for (let k = 0; k < id.length; k++) h = Math.imul(h ^ id.charCodeAt(k), 2654435761) >>> 0
  h ^= h >>> 16
  return Math.imul(h, 2246822507) >>> 0
}
const isVague = (i: ProgrammeItem) => VAGUE.has(i.title) || (i.category === 'music' && !MUSIC[i.id])

function useDeck(category: Category) {
  const { items } = useProgramme()
  return useMemo(() => {
    const seed = sessionSeed()
    return items
      .filter((i) => i.category === category && !i.cancelled)
      .sort((a, b) => Number(isVague(a)) - Number(isVague(b)) || rank(a.id, seed) - rank(b.id, seed))
  }, [items, category])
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
  // Arriving from the Discover home: ?cat= picks the stack, ?at= the act to start on.
  const [params, setParams] = useSearchParams()
  const startCat = params.get('cat')
  const startAt = params.get('at')
  const [filter, setFilter] = useState<Category>(() => (FILTERS.some((f) => f.id === startCat) ? (startCat as Category) : 'music'))
  const deck = useDeck(filter)
  // Where you are in each filter's stack, kept for this visit.
  const [positions, setPositions] = useState(readPositions)
  const [enter, setEnter] = useState<{ axis: 'x' | 'y'; dir: 1 | -1 }>({ axis: 'y', dir: 1 })
  const chipRefs = useRef<Partial<Record<Category, HTMLButtonElement | null>>>({})
  const [milestone, setMilestone] = useState(false)
  // During the first-card nudge the next chip glows once, so sideways reads as categories.
  const [chipHint, setChipHint] = useState(false)
  const [hinted, setHinted] = useState(() => !!sessionStorage.getItem(HINT_KEY))
  // Endless: positions wrap round, so there is always a next card.
  const index = deck.length ? (((positions[filter] ?? 0) % deck.length) + deck.length) % deck.length : 0
  const current = deck[index]

  useEffect(() => sessionStorage.setItem(POS_KEY, JSON.stringify(positions)), [positions])

  // Start on the act that was tapped, then drop ?at= so swiping and refreshing behave normally.
  useEffect(() => {
    if (!startAt || !deck.length) return
    const at = deck.findIndex((i) => i.id === startAt)
    if (at >= 0) {
      // Moving to the tapped card is the point of this effect.
      // oxlint-disable-next-line react/set-state-in-effect
      setPositions((p) => ({ ...p, [filter]: at }))
    }
    const next = new URLSearchParams(params)
    next.delete('at')
    setParams(next, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startAt, deck])

  // Once someone has pressed play, each new music card starts its preview on its own.
  useEffect(() => {
    if (!current) return stopPreview()
    const m = MUSIC[current.id]
    if (m && isListening()) playPreview(current.id, m.preview)
    else stopPreview()
  }, [current])

  const go = useCallback(
    (step: 1 | -1) => {
      if (deck.length < 2) return false
      const nextIndex = (index + step + deck.length) % deck.length
      setEnter({ axis: 'y', dir: step })
      setPositions((p) => ({ ...p, [filter]: nextIndex }))
      return true
    },
    [deck.length, index, filter],
  )

  /** Sideways: the next or previous category. Each keeps its own place. */
  const switchCategory = useCallback(
    (step: 1 | -1) => {
      // Loops: Talks → Music and Music → Talks.
      const i = (FILTERS.findIndex((f) => f.id === filter) + step + FILTERS.length) % FILTERS.length
      setEnter({ axis: 'x', dir: step })
      setFilter(FILTERS[i].id)
      return true
    },
    [filter],
  )

  useEffect(() => {
    chipRefs.current[filter]?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [filter])

  // Keyboard and mouse wheel on laptops: down = next, up = previous; left/right = category.
  useEffect(() => {
    let last = 0
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'PageDown') go(1)
      if (e.key === 'ArrowUp' || e.key === 'PageUp') go(-1)
      if (e.key === 'ArrowRight') switchCategory(1)
      if (e.key === 'ArrowLeft') switchCategory(-1)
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
  }, [go, switchCategory])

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
    <div className="relative flex h-[calc(100dvh-3.5rem-env(safe-area-inset-bottom)-var(--offline-h,0px))] flex-col overflow-clip">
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
        <NoticeBar className="mb-2" />
        <div className="flex min-h-11 items-center justify-between">
          <div className="flex items-center gap-1">
            <Link to="/discover" aria-label="Back to Discover overview" className="-ml-3 flex h-11 w-11 items-center justify-center rounded-full text-text-soft">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </Link>
            <Logo size="sm" />
          </div>
          <Link
            to="/schedule"
            className="flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[15px] font-semibold text-gold"
            aria-label={`${plan.length} ${plan.length === 1 ? 'pick' : 'picks'}. See my plan`}
          >
            <LeafIcon className="h-4 w-4" />
            {plan.length} {plan.length === 1 ? 'pick' : 'picks'}
          </Link>
        </div>
        <div role="tablist" aria-label="What to discover" className="mt-2 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              ref={(el) => {
                chipRefs.current[f.id] = el
              }}
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => {
                const step = FILTERS.findIndex((x) => x.id === f.id) > FILTERS.findIndex((x) => x.id === filter) ? 1 : -1
                setEnter({ axis: 'x', dir: step })
                setFilter(f.id)
              }}
              className={`min-h-11 shrink-0 rounded-full px-3 text-[14px] font-medium transition-[border-color,box-shadow] duration-500 ${
                filter === f.id
                  ? 'bg-text text-ink'
                  : chipHint && f.id === FILTERS[(FILTERS.findIndex((x) => x.id === filter) + 1) % FILTERS.length].id
                    ? 'border border-gold bg-bg/40 text-text shadow-[0_0_0_3px_rgba(212,176,106,0.25)]'
                    : 'border border-text/25 bg-bg/40 text-text'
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
            <div className="card-stage relative min-h-0 flex-1">
              <SwipeCard
                key={current.id}
                item={current}
                stage={stageById[current.stage_id ?? '']}
                enter={enter}
                onSwipe={go}
                onCategory={switchCategory}
                hint={!hinted}
                onSideways={setChipHint}
                onHinted={() => {
                  sessionStorage.setItem(HINT_KEY, '1')
                  setHinted(true)
                }}
              />
            </div>
            {/* A sliver of the next card peeks up from below: swipe up for it. */}
            {deck.length > 1 && (
              <div aria-hidden className="mx-auto h-2.5 w-[78%] rounded-t-2xl border border-b-0 border-line bg-surface/70" />
            )}
            {/* A small chevron that drifts down and back: more cards below. */}
            <div aria-hidden className="flex justify-center text-text-muted">
              <ChevronDownIcon className="h-5 w-5 opacity-70 motion-safe:animate-[nudge_2.4s_ease-in-out_infinite]" />
            </div>
            {index === 0 && (
              <p className="text-center text-[13px] text-text-muted">
                Swipe up for the next one
              </p>
            )}
            <ActionBar key={current.id} item={current} color={stageById[current.stage_id ?? '']?.color ?? CAT_COLOR[current.category]} onToggle={toggleSave} />
          </>
        ) : (
          <motion.div
            key={`end-${filter}`}
            className="flex min-h-0 flex-1 touch-pan-y flex-col"
            drag="x"
            dragSnapToOrigin
            dragElastic={0.5}
            onDragEnd={(_, info) => {
              if (info.offset.x < -80) switchCategory(1)
              else if (info.offset.x > 80) switchCategory(-1)
            }}
          >
          <EndOfStack
            label={FILTERS.find((f) => f.id === filter)!.label}
            onBack={() => go(-1)}
            onRestart={() => {
              setEnter({ axis: 'y', dir: 1 })
              setPositions((p) => ({ ...p, [filter]: 0 }))
            }}
          />
          </motion.div>
        )}
      </main>

      {milestone && (
        <div className="absolute inset-0 z-30 flex items-end bg-bg/70 p-5 backdrop-blur-sm" role="dialog" aria-label="You’ve picked 5">
          <div className="w-full rounded-[var(--radius-card)] border border-line bg-surface p-6 text-center">
            <LeafIcon className="mx-auto h-8 w-8 text-gold" />
            <h2 className="mt-2 text-2xl">You’ve picked 5</h2>
            <p className="mt-1 text-[15px] text-text-soft">Your day is taking shape. See it on the schedule, with walking time between stages.</p>
            <button
              onClick={() => navigate('/schedule')}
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
  enter,
  onSwipe,
  onCategory,
  hint = false,
  onHinted,
  onSideways,
}: {
  item: ProgrammeItem
  stage?: Stage
  enter: { axis: 'x' | 'y'; dir: 1 | -1 }
  onSwipe: (step: 1 | -1) => boolean
  onCategory: (step: 1 | -1) => boolean
  hint?: boolean
  onHinted?: () => void
  onSideways?: (on: boolean) => void
}) {
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const opacityY = useTransform(y, [-260, 0, 260], [0.2, 1, 0.2])
  const opacityX = useTransform(x, [-260, 0, 260], [0.2, 1, 0.2])
  const opacity = useTransform(() => Math.min(opacityX.get(), opacityY.get()))
  const done = useRef(false)
  const spring = { type: 'spring', stiffness: 400, damping: 32 } as const
  const touched = useRef(false)

  // Once per session: lift the card a little, then slide it a little left, so people
  // see it can be swiped both ways. Skipped for reduced motion or once they touch it.
  useEffect(() => {
    if (!hint) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return onHinted?.()
    let alive = true
    const nudge = (v: typeof x, to: number) =>
      alive && !touched.current
        ? animate(v, [0, to, 0], { duration: 0.9, ease: 'easeInOut', times: [0, 0.45, 1] }).then(() => undefined)
        : Promise.resolve()
    const t = setTimeout(async () => {
      await nudge(y, -34)
      await new Promise((r) => setTimeout(r, 350))
      onSideways?.(true)
      await nudge(x, -40)
      onSideways?.(false)
      if (alive) onHinted?.()
    }, 1100)
    return () => {
      alive = false
      onSideways?.(false)
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hint])

  function onDragEnd(_: unknown, info: PanInfo) {
    if (done.current) return
    const horizontal = Math.abs(info.offset.x) > Math.abs(info.offset.y)
    if (horizontal) {
      // Left = next category, right = previous category.
      const step = info.offset.x < -80 || info.velocity.x < -500 ? 1 : info.offset.x > 80 || info.velocity.x > 500 ? -1 : 0
      if (step) {
        done.current = true
        animate(x, step === 1 ? -420 : 420, { duration: 0.18, ease: 'easeIn' }).then(() => {
          if (!onCategory(step as 1 | -1)) {
            done.current = false
            animate(x, 0, spring)
          }
        })
        return
      }
    } else {
      // Up = next in this category, down = previous.
      const step = info.offset.y < -80 || info.velocity.y < -500 ? 1 : info.offset.y > 80 || info.velocity.y > 500 ? -1 : 0
      if (step) {
        done.current = true
        animate(y, step === 1 ? -420 : 420, { duration: 0.18, ease: 'easeIn' }).then(() => {
          if (!onSwipe(step as 1 | -1)) {
            done.current = false
            animate(y, 0, spring)
          }
        })
        return
      }
    }
    animate(x, 0, spring)
    animate(y, 0, spring)
  }

  return (
    <motion.div
      className="absolute inset-0 touch-none"
      style={{ x, y, opacity }}
      initial={enter.axis === 'x' ? { x: enter.dir * 160, opacity: 0 } : { y: enter.dir * 140, opacity: 0 }}
      animate={{ x: 0, y: 0, opacity: 1 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      drag
      dragDirectionLock
      dragElastic={0.7}
      dragMomentum={false}
      onDragStart={() => (touched.current = true)}
      onDragEnd={onDragEnd}
    >
      <CardBody item={item} stage={stage} />
    </motion.div>
  )
}

/** Bottom: one strong CTA, plus a quiet Next button for people who don't swipe. */
/** Bottom row: [next] plus the shared add interaction (Add → ✕ + View in plan). */
function ActionBar({ item, color, onToggle }: { item: ProgrammeItem; color: string; onToggle: () => void }) {
  const navigate = useNavigate()
  const saved = isSaved(item.id)
  return (
    <div className="relative z-10 px-5 pb-4 pt-2">
      <PlanActions
        saved={saved}
        onAdd={onToggle}
        onRemove={onToggle}
        afterLabel="View in plan"
        onAfter={() => navigate(planLink(item))}
        color={color}
      />
    </div>
  )
}

function EndOfStack({ label, onBack, onRestart }: { label: string; onBack: () => void; onRestart: () => void }) {
  const navigate = useNavigate()
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
      <Vine className="w-56" />
      <h2 className="mt-4 text-[28px] text-text">You’ve wandered through all the {label.toLowerCase()}</h2>
      <p className="mt-2 text-[15px] text-text-soft">Your picks are waiting on the schedule, joined up with the walk between stages.</p>
      <button onClick={() => navigate('/schedule')} className="mt-6 h-14 w-full rounded-full bg-gold text-[17px] font-semibold text-ink">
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
