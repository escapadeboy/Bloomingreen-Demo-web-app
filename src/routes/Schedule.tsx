import { InstallNudge } from '../components/InstallNudge'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useOpenItem } from '../components/ArtistModal'
import { FriendsSheet, type FriendsStep } from '../components/FriendsSheet'
import { NudgeSheet } from '../components/Nudge'
import { BadgeStack, PersonBadge } from '../components/PersonBadge'
import { AddToggle } from '../components/AddToggle'
import { NoticeBar } from '../components/NoticeBar'
import { MUSIC } from '../components/ActCard'
import { Logo } from '../components/Logo'
import { StageMark } from '../components/StageMark'
import { Vine } from '../components/Vine'
import { CheckIcon, ListIcon, MapIcon, NudgeIcon, ShareIcon, TimelineIcon } from '../components/icons'
import { walkMinutes } from '../data/walk'
import { duration, startLabel, timeIST } from '../lib/format'
import { festivalDay, getNow } from '../lib/now'
import { annotateUndo, isKeptBoth, removePick, savePick, usePlan } from '../lib/plan'
import { dayMinutes, endMin, overlaps, routeFrom, startMin } from '../lib/schedule'
import { colorOf, nameList, useFriends, useGroupState, type Friend } from '../lib/friends'
import { useProgramme } from '../lib/useProgramme'
import type { Category, ProgrammeItem, Stage } from '../lib/types'

/* ---------- Sizing (tuned for a 390 px phone) ----------
 * 1.2 px per minute: a 30-min set is 36 px (name + time), 60 min is 72 px (two-line name + time),
 * 90 min is 108 px. A 15-min slot (18 px) still shows its name in 13 px.
 * Stage columns are 92 px: time gutter 38 px + 3.8 columns visible on a phone, the rest a short
 * sideways scroll. With a category filter on, fewer columns stretch to fill the width.
 */
const PX = 1.2
const GUTTER = 46
const MIN_COL = 92
const HEADER_H = 44
const BAR_H = 60 // pinned bar: which plan, nudge, list or timeline
const KEY_H = 54 // under it with friends: who is who
const PAD = 12 // room above the first hour label

const DAYS = [
  { day: 1, label: 'Fri 5' },
  { day: 2, label: 'Sat 6' },
  { day: 3, label: 'Sun 7' },
] as const
const scrollMemory: Record<string, { top: number; left: number }> = {}
const VIEW_KEY = 'bloom.schedule.view'
const TOGGLE_TIP_KEY = 'bloom.tip.planToggle'

/** My plan, everyone's in my group, or the whole lineup. */
type View = 'mine' | 'friends' | 'all'
const asView = (v: string | null): View | null => (v === 'mine' || v === 'friends' || v === 'all' ? v : null)

export function Schedule() {
  const [params, setParams] = useSearchParams()
  const { items, stages } = useProgramme()
  const plan = usePlan()
  const today = festivalDay()
  const day = (Number(params.get('day')) || today || 1) as 1 | 2 | 3
  const [layout, setLayout] = useState<'timeline' | 'list'>('timeline')
  const filter: Category | null = null
  // A link can ask for a view; otherwise the last choice this visit, else My plan when there are picks.
  const [view, setViewState] = useState<View>(() => asView(params.get('view') ?? sessionStorage.getItem(VIEW_KEY)) ?? (plan.length ? 'mine' : 'all'))
  const setView = (v: View) => {
    sessionStorage.setItem(VIEW_KEY, v)
    setViewState(v)
    setTip(false)
  }
  const wanted = params.get('view')
  const [lastWanted, setLastWanted] = useState(wanted)
  if (wanted !== lastWanted) {
    setLastWanted(wanted)
    const v = asView(wanted)
    if (v) setViewState(v)
  }
  const mine = view === 'mine'
  // Plan with friends: whose picks to show, and who is going to each act.
  const { inGroup, people, others } = useFriends()
  const [step, setStep] = useState<FriendsStep | null>(null)
  const [nudging, setNudging] = useState(false)
  const [soloId, setSoloId] = useState<string | null>(null)
  const solo = people.find((p) => p.id === soloId)
  const withFriends = view === 'friends' && inGroup
  const barH = BAR_H + (withFriends ? KEY_H : 0)
  const crowd: Crowd = useMemo(() => {
    const going = (list: Friend[], id: string) => list.filter((p) => p.picks.includes(id))
    return {
      badges: (id) => going(withFriends ? people : others, id),
      filled: (id) => (withFriends ? going(people, id).length > 0 : plan.includes(id)),
      shown: (id) => (withFriends ? going(solo ? [solo] : people, id).length > 0 : view !== 'mine' || plan.includes(id)),
      river: !withFriends || !solo || solo === people[0],
    }
  }, [withFriends, people, others, plan, solo, view])
  // The card "View in plan" pointed at: scrolled to and lit up once.
  const focus = params.get('focus')
  const [glow, setGlow] = useState<{ id: string; n: number } | null>(null)
  const onFocused = (id: string) => {
    setGlow((g) => ({ id, n: (g?.n ?? 0) + 1 }))
    set({ focus: null })
  }
  // First time in My plan with picks: a small tip points at the switch.
  const [tip, setTip] = useState(false)
  useEffect(() => {
    if (!mine || !plan.length || localStorage.getItem(TOGGLE_TIP_KEY)) return
    const show = setTimeout(() => {
      localStorage.setItem(TOGGLE_TIP_KEY, '1')
      setTip(true)
    }, 900)
    const hide = setTimeout(() => setTip(false), 7500)
    return () => {
      clearTimeout(show)
      clearTimeout(hide)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine])
  // Which way the day changed, so the new day slides in from that side.
  const [shownDay, setShownDay] = useState(day)
  const [dayDir, setDayDir] = useState(0)
  if (day !== shownDay) {
    setDayDir(day > shownDay ? 1 : -1)
    setShownDay(day)
  }
  const stageById = useMemo(() => Object.fromEntries(stages.map((s) => [s.id, s])), [stages])

  const dayItems = useMemo(() => items.filter((i) => i.slot === 'timed' && i.day === day), [items, day])
  // Picks per day, so a day with picks is findable from the day bar.
  const perDay = useMemo(() => {
    const c: Record<number, number> = {}
    for (const i of items) if (i.slot === 'timed' && i.day && crowd.filled(i.id)) c[i.day] = (c[i.day] ?? 0) + 1
    return c
  }, [items, crowd])
  const sharedToday = dayItems.filter((i) => people.filter((p) => p.picks.includes(i.id)).length > 1).length
  const status = useMemo(() => planStatus(dayItems.filter((i) => plan.includes(i.id))), [dayItems, plan])
  const open = useOpenItem()
  const [shake, setShake] = useState<{ ids: string[]; n: number }>({ ids: [], n: 0 })

  /** The + on a card: add or remove in place. A new clash shakes both cards and offers Review. */
  function togglePick(item: ProgrammeItem) {
    if (plan.includes(item.id)) return removePick(item.id, 'schedule')
    savePick(item.id, withFriends && crowd.filled(item.id) ? 'friends' : 'schedule')
    const others = dayItems.filter((o) => o.id !== item.id && plan.includes(o.id) && overlaps(o, item) && !isKeptBoth(o.id, item.id))
    if (others.length) {
      annotateUndo(`Clashes with ${others[0].title}`, { label: 'Review', run: () => open(item.id, 'schedule') })
      setShake((s) => ({ ids: [item.id, ...others.map((o) => o.id)], n: s.n + 1 }))
    }
  }

  function set(next: Record<string, string | null>) {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) {
      if (v === null) p.delete(k)
      else p.set(k, v)
    }
    setParams(p, { replace: true })
  }

  const scroller = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(390)
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    setWidth(el.clientWidth)
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // More stages to the right? (timeline only)
  const [more, setMore] = useState(false)
  const checkMore = () => {
    const el = scroller.current
    setMore(!!el && layout === 'timeline' && el.scrollWidth - el.clientWidth - el.scrollLeft > 8)
  }
  useEffect(() => {
    const el = scroller.current
    const grid = el?.querySelector('[data-grid]')
    if (!el || !grid) return
    const ro = new ResizeObserver(() => {
      setMore(layout === 'timeline' && el.scrollWidth - el.clientWidth - el.scrollLeft > 8)
    })
    ro.observe(grid)
    ro.observe(el)
    return () => ro.disconnect()
  }, [layout, day, width, view])

  // Rows that scroll away use the visible width and stay put while the grid scrolls sideways.
  const pin = { width, left: 0 } as const

  return (
    <div
      ref={scroller}
      onScroll={(e) => {
        scrollMemory[`${layout}-${day}`] = { top: e.currentTarget.scrollTop, left: e.currentTarget.scrollLeft }
        checkMore()
      }}
      className="relative h-[calc(100dvh-3.5rem-env(safe-area-inset-bottom)-var(--offline-h,0px))] overflow-auto overscroll-contain [scrollbar-width:none]"
    >
      <h1 className="sr-only">Schedule</h1>
      {/* A soft edge on the right while more stages wait off-screen: the grid scrolls sideways. */}
      <div aria-hidden className="pointer-events-none sticky top-0 z-[25] h-0" style={pin}>
        <div
          className="absolute right-0 top-0 w-10 bg-gradient-to-l from-bg to-transparent transition-opacity duration-500"
          style={{ height: 'calc(100dvh - 3.5rem - env(safe-area-inset-bottom))', opacity: more ? 0.9 : 0 }}
        />
      </div>
      {/* Scrolls away: logo and All / My plan */}
      <div className="sticky z-30 flex min-h-11 items-center justify-between gap-2 bg-bg px-4 pt-[calc(0.5rem+env(safe-area-inset-top))]" style={pin}>
        <Logo size="sm" />
        <div className="flex items-center gap-2">
          {withFriends && others.length ? (
            <span className="text-[13px] font-semibold text-text-soft"><span className="text-text">{sharedToday}</span> shared on {DAY_NAME[day]}</span>
          ) : (
            <PlanStatus {...status} />
          )}
          <button onClick={() => setStep('invite')} className="flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-[14px] font-semibold text-text">
            <ShareIcon className="h-4 w-4" /> Share
          </button>
        </div>
      </div>

      {/* Pinned once you scroll: My plan and the list toggle */}
      <div className="sticky top-0 z-40 bg-bg" style={{ ...pin, height: barH }}>
      <div className="flex items-center gap-2 px-4 py-2" style={{ height: BAR_H }}>
        <div className="relative">
          <PlanSwitch view={view} count={plan.length} onChange={setView} />
          <AnimatePresence>
            {tip && (
              <motion.button
                onClick={() => setTip(false)}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
                className="absolute left-0 top-full z-50 mt-2 w-64 rounded-2xl bg-text px-4 py-3 text-left text-[14px] leading-snug text-ink shadow-[0_12px_30px_-8px_rgba(0,0,0,0.8)]"
              >
                <span aria-hidden className="absolute -top-1.5 right-6 h-3 w-3 rotate-45 bg-text" />
                <span className="font-semibold">This is your plan.</span> Tap <span className="font-semibold">All</span> to see everything that’s on.
              </motion.button>
            )}
          </AnimatePresence>
        </div>
        <span className="flex-1" />
        {others.length > 0 && (
          <button onClick={() => setNudging(true)} aria-label="Nudge your friends" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-text">
            <NudgeIcon className="h-5 w-5" />
          </button>
        )}
        <button
          onClick={() => setLayout(layout === 'timeline' ? 'list' : 'timeline')}
          aria-label={layout === 'timeline' ? 'Show as list' : 'Show as timeline'}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-text"
        >
          {layout === 'timeline' ? <ListIcon className="h-5 w-5" /> : <TimelineIcon className="h-5 w-5" />}
        </button>
      </div>
      {withFriends && <PeopleKey people={people} items={items} solo={solo?.id ?? null} onSolo={setSoloId} onAdd={() => setStep('invite')} />}
      </div>

      {/* Days: a floating bar just above the tabs, always in reach of a thumb */}
      <div className="pointer-events-none fixed inset-x-0 z-40 mx-auto flex max-w-md justify-center px-6" style={{ bottom: 'calc(4.25rem + env(safe-area-inset-bottom))' }}>
        <div role="tablist" aria-label="Day" className="pointer-events-auto flex w-full max-w-[20rem] rounded-full border border-line bg-surface/95 p-1 shadow-[0_12px_30px_-8px_rgba(0,0,0,0.8)] backdrop-blur-md">
          {DAYS.map((d) => (
            <SegButton key={d.day} active={d.day === day} onClick={() => set({ day: String(d.day) })} grow>
              {d.label}
              {perDay[d.day] ? <span aria-label={`${perDay[d.day]} picked`} className={`ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[13px] font-bold leading-none ${d.day === day ? 'bg-ink/15 text-ink' : 'bg-gold/20 text-gold'}`}>{perDay[d.day]}</span> : null}
              {d.day === today && <span aria-label="today" className="ml-1 inline-block h-1.5 w-1.5 -translate-y-0.5 rounded-full bg-terracotta" />}
            </SegButton>
          ))}
        </div>
      </div>

      {/* Scrolls away: filters, next up, all-day */}
      <div className="sticky z-30 bg-bg" style={pin}>
        <NoticeBar className="mx-4 mb-2" />
        <NextUp day={day} />
        <InstallNudge className="mx-4 mb-2" />
        {view !== 'friends' && <UnscheduledPicks />}
        {view !== 'friends' && plan.length === 0 && (
          <div className="mx-4 mb-2 rounded-2xl border border-dashed border-line px-4 py-3 text-center">
            <Vine className="mx-auto w-40" />
            <p className="mt-1 text-[15px] text-text">Nothing picked yet. The forest is wide open.</p>
            <p className="text-[13px] text-text-soft">
              Tap any card to add it, or{' '}
              <Link to="/discover/swipe" className="font-semibold text-gold underline underline-offset-4">
                discover by listening
              </Link>
              .
            </p>
          </div>
        )}
      </div>

      {view === 'friends' && !inGroup ? (
        <NoGroupYet onInvite={() => setStep('invite')} onCode={() => setStep('code')} />
      ) : (
      <motion.div
        key={`${layout}-${day}`}
        initial={dayDir ? { x: dayDir * 48, opacity: 0 } : { opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.24, ease: 'easeOut' }}
      >
        {layout === 'timeline' ? (
          <Timeline day={day} items={dayItems} stages={stages} plan={plan} filter={filter} crowd={crowd} barH={barH} scroller={scroller} width={width} onToggle={togglePick} shake={shake} focus={focus} onFocused={onFocused} glow={glow} />
        ) : (
          <ListView day={day} items={dayItems} stageById={stageById} plan={plan} filter={filter} crowd={crowd} barH={barH} scroller={scroller} onToggle={togglePick} shake={shake} focus={focus} onFocused={onFocused} glow={glow} />
        )}
      </motion.div>
      )}
      <FriendsSheet step={step} onStep={setStep} onClose={() => setStep(null)} />
      <NudgeSheet open={nudging} day={day} onClose={() => setNudging(false)} />
      {/* The 7.0 lineup and days are real, the times and stages are not yet: say so where people read times. */}
      <p className="px-6 pb-20 pt-6 text-center text-[13px] text-text-muted">Demo · days are official. Times and stages are samples until BiG shares them.</p>
    </div>
  )
}

/** Who is going to each act, and which cards the current view fills in and shows. */
type Crowd = {
  badges: (id: string) => Friend[]
  filled: (id: string) => boolean
  shown: (id: string) => boolean
  /** Draw my route between picks? Not while looking at one friend. */
  river: boolean
}
const DAY_NAME = { 1: 'Friday', 2: 'Saturday', 3: 'Sunday' } as const

/** Who is who: colour, name and number of picks. Tap a name to see only their picks; + invites. */
function PeopleKey({ people, items, solo, onSolo, onAdd }: { people: Friend[]; items: ProgrammeItem[]; solo: string | null; onSolo: (id: string | null) => void; onAdd: () => void }) {
  const count = (p: Friend) => items.filter((i) => p.picks.includes(i.id)).length
  return (
    <div role="group" aria-label="People in your group" className="flex items-center gap-1.5 overflow-x-auto px-4 pb-2.5 [scrollbar-width:none]" style={{ height: KEY_H }}>
      {people.map((p, k) => (
        <button
          key={p.id}
          aria-pressed={solo === p.id}
          aria-label={`${k ? p.name : 'You'}, ${count(p)} picks. ${solo === p.id ? 'Show everyone' : 'Show only these'}`}
          onClick={() => onSolo(solo === p.id ? null : p.id)}
          className="flex h-11 shrink-0 items-center gap-2 rounded-full border bg-surface pl-2 pr-3 text-[14px] font-semibold text-text transition-opacity duration-300"
          style={{ borderColor: solo === p.id ? colorOf(p) : 'transparent', opacity: solo && solo !== p.id ? 0.55 : 1 }}
        >
          <PersonBadge person={p} size={24} />
          <span className="max-w-[6.5rem] truncate">{k ? p.name : 'You'}</span>
          <span className="text-text-soft">{count(p)}</span>
        </button>
      ))}
      <button onClick={onAdd} aria-label="Invite friends" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-dashed border-text-muted text-text">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
      </button>
      {people.length === 1 && <span className="shrink-0 pl-1 text-[13px] text-text-soft">Friends will show up here</span>}
    </div>
  )
}

/** The Friends tab before there is a group. */
function NoGroupYet({ onInvite, onCode }: { onInvite: () => void; onCode: () => void }) {
  const { removed } = useGroupState()
  return (
    <div className="sticky left-0 flex flex-col items-center px-8 pb-24 pt-12 text-center">
      <Vine className="w-40 text-olive" />
      <h2 className="mt-4 text-[24px] leading-tight text-text">Plan BiG with your friends</h2>
      <p className="mt-2 max-w-[32ch] text-[15px] text-text-soft">
        {removed ? 'You’re no longer in that group. Your own plan is safe.' : 'See who’s going to what, join each other’s picks and send a nudge when it’s time to move.'}
      </p>
      <button onClick={onInvite} className="mt-6 h-14 w-full max-w-xs rounded-full bg-gold text-[17px] font-semibold text-ink">Invite friends</button>
      <button onClick={onCode} className="mt-1 min-h-12 text-[15px] font-semibold text-gold">I have a friend’s code</button>
    </div>
  )
}

/** My plan | Friends | All. The gold side slides to the one you're on. */
function PlanSwitch({ view, count, onChange }: { view: View; count: number; onChange: (v: View) => void }) {
  const opts: { on: View; label: string }[] = [
    { on: 'mine', label: count ? `My plan · ${count}` : 'My plan' },
    { on: 'friends', label: 'Friends' },
    { on: 'all', label: 'All' },
  ]
  return (
    <div role="radiogroup" aria-label="Show" className="flex rounded-full border border-gold/50 bg-surface p-0.5">
      {opts.map((o) => {
        const active = o.on === view
        return (
          <button
            key={o.on}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.on)}
            className={`relative flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[14px] font-semibold transition-colors duration-300 ${active ? 'text-ink' : 'text-gold'}`}
          >
            {active && (
              <motion.span layoutId="plan-switch" className="absolute inset-0 rounded-full bg-gold" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />
            )}
            <span className="relative flex items-center gap-1.5">
              {o.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}

function SegButton({ active, onClick, children, grow }: { active: boolean; onClick: () => void; children: React.ReactNode; grow?: boolean }) {
  return (
    <button
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`min-h-11 rounded-full px-3 text-[14px] font-semibold ${grow ? 'flex-1' : ''} ${active ? 'bg-text text-ink' : 'text-text-soft'}`}
    >
      {children}
    </button>
  )
}

/* ---------- Timeline: stages across, time down; stage names and times stay pinned ---------- */
function Timeline({
  day,
  items,
  stages,
  plan,
  filter,
  crowd,
  barH,
  scroller,
  width,
  onToggle,
  shake,
  focus,
  onFocused,
  glow,
}: {
  focus: string | null
  onFocused: (id: string) => void
  glow: { id: string; n: number } | null
  day: 1 | 2 | 3
  items: ProgrammeItem[]
  stages: Stage[]
  plan: string[]
  filter: Category | null
  crowd: Crowd
  barH: number
  scroller: React.RefObject<HTMLDivElement | null>
  width: number
  onToggle: (item: ProgrammeItem) => void
  shake: { ids: string[]; n: number }
}) {
  const open = useOpenItem()
  const [params] = useSearchParams()
  const grid = useRef<HTMLDivElement>(null)
  const shown = filter ? items.filter((i) => i.category === filter) : items
  const cols = stages.filter((s) => shown.some((i) => i.stage_id === s.id))
  const allDay = useProgramme().items.filter((i) => i.slot === 'all_day' && (i.day == null || i.day === day))
  const nCols = cols.length + (allDay.length ? 1 : 0)
  const colW = Math.max(MIN_COL, Math.floor((width - GUTTER) / Math.max(nCols, 1)))

  // Day range, rounded to whole hours.
  const range = useMemo(() => {
    const base = shown.length ? shown : items
    const starts = base.map(startMin)
    const ends = base.map(endMin)
    return { from: Math.floor(Math.min(...starts) / 60) * 60, to: Math.ceil(Math.max(...ends) / 60) * 60 }
  }, [shown, items])
  const height = (range.to - range.from) * PX
  const hours = Array.from({ length: (range.to - range.from) / 60 + 1 }, (_, i) => range.from + i * 60)

  const pickedToday = items.filter((i) => plan.includes(i.id))
  const colIndex = Object.fromEntries(cols.map((c, ci) => [c.id, ci])) as Record<string, number>
  const now = getNow()
  const nowMin = festivalDay(now) === day ? dayMinutes(now.toISOString(), day) : null

  // Where to start: a "Find something" time, else where you were, else now, else the top.
  // (useEffect, not layout: the scroller's ref is attached after this child's layout effects.)
  useEffect(() => {
    const el = scroller.current
    if (!el || !isFinite(range.from)) return
    const at = Number(params.get('at'))
    const key = `timeline-${day}`
    const gridTop = (grid.current?.offsetTop ?? 0) - barH
    const target = focus ? items.find((i) => i.id === focus) : undefined
    if (target && colIndex[target.stage_id!] !== undefined) {
      // Put the card in the middle of the screen: its time down, its stage across.
      const cardTop = gridTop + HEADER_H + PAD + (startMin(target) - range.from) * PX
      const cardH = (endMin(target) - startMin(target)) * PX
      const cardLeft = GUTTER + colIndex[target.stage_id!] * colW
      el.scrollTo({
        top: Math.max(0, cardTop - (el.clientHeight - cardH) / 2 + barH / 2),
        left: Math.max(0, cardLeft - (el.clientWidth - colW) / 2),
        behavior: 'instant',
      })
      onFocused(target.id)
    } else if (at) el.scrollTo({ top: gridTop + (at - range.from) * PX, behavior: 'instant' })
    else if (scrollMemory[key]) el.scrollTo({ top: scrollMemory[key].top, left: scrollMemory[key].left, behavior: 'instant' })
    else if (nowMin !== null) el.scrollTo({ top: gridTop + Math.max(0, (nowMin - range.from - 30) * PX), behavior: 'instant' })
    else el.scrollTo({ top: 0, behavior: 'instant' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, params.get('at'), focus, isFinite(range.from)])

  return (
      <div ref={grid} data-grid className="relative" style={{ width: GUTTER + colW * nCols, height: HEADER_H + PAD + height + 110 }}>
        {/* Stage names: pinned under the day bar while scrolling down */}
        <div className="sticky z-20 flex items-center bg-bg/95 backdrop-blur-sm" style={{ height: HEADER_H, top: barH }}>
          <div className="sticky left-0 z-10 h-full shrink-0 bg-bg" style={{ width: GUTTER }} />
          {cols.map((s) => (
            <div key={s.id} className="shrink-0 px-[3px]" style={{ width: colW }}>
              <div
                className="flex h-8 items-center justify-center gap-1 rounded-full px-1 text-ink shadow-[0_4px_14px_-6px_rgba(0,0,0,0.7)]"
                style={{ background: s.color }}
              >
                <StageMark id={s.id} color="#161D13" className="h-4 w-4" />
                <span className="truncate text-[13px] font-bold">{s.name.replace(' Stage', '').replace(' Listening Room', '').replace(' Lounge', '')}</span>
              </div>
            </div>
          ))}
          {allDay.length > 0 && (
            <div className="shrink-0 px-[3px]" style={{ width: colW }}>
              <div className="flex h-8 items-center justify-center rounded-full border border-dusty/50 px-2 text-[13px] font-bold text-dusty">All day</div>
            </div>
          )}
        </div>

        {/* All day: one card down the whole day, just a list to read */}
        {allDay.length > 0 && (
          <div
            className="absolute z-[2] overflow-hidden rounded-[12px] px-2 py-2"
            style={{ top: HEADER_H + PAD + 1, left: GUTTER + cols.length * colW + 3, width: colW - 6, height: height - 3, background: 'linear-gradient(180deg, #93B4CF2E, #93B4CF14)' }}
          >
            <p className="text-[13px] font-semibold text-dusty">Open all day</p>
            <ul className="mt-1.5 space-y-2.5">
              {allDay.map((i) => (
                <li key={i.id} className="text-[14px] font-semibold leading-[17px] text-text">
                  {i.title}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Lanes: each stage owns its colour all the way down */}
        {cols.map((s, ci) => (
          <div
            key={`lane-${s.id}`}
            aria-hidden
            className="absolute"
            style={{
              top: HEADER_H,
              left: GUTTER + ci * colW + 1,
              width: colW - 2,
              bottom: 0,
              background: `linear-gradient(180deg, ${s.color}1F, ${s.color}0D 30%, ${s.color}0D 70%, ${s.color}1A)`,
            }}
          />
        ))}

        {/* Hour lines */}
        {hours.map((h) => (
          <div key={h} className="absolute border-t border-dashed border-line/45" style={{ top: HEADER_H + PAD + (h - range.from) * PX, left: GUTTER, right: 0 }} />
        ))}

        {/* Time gutter: sticks to the left while scrolling sideways */}
        <div className="sticky left-0 z-10 bg-bg" style={{ width: GUTTER, height: height + PAD }}>
          {/* Sky strip: dawn peach, day gold, dusk plum, night blue, down the day */}
          <div aria-hidden className="absolute right-0 w-[3px] rounded-full opacity-80" style={{ top: PAD, height, background: skyGradient(range.from, range.to) }} />
          {nowMin !== null && nowMin >= range.from && nowMin <= range.to && (
            <span aria-hidden className="absolute right-0 z-[1] flex -translate-y-1/2 items-center" style={{ top: PAD + (nowMin - range.from) * PX }}>
              <span className="rounded-full bg-gold px-1 text-[13px] font-bold leading-4 text-ink">NOW</span>
              <span className="-ml-0.5 h-2.5 w-2.5 rounded-full bg-gold shadow-[0_0_10px_3px_rgba(212,176,106,0.7)]" />
            </span>
          )}
          {hours.slice(0, -1).map((h) => (
            <span key={h} className="absolute left-0 w-full -translate-y-1/2 pr-2 text-right font-serif text-[14px] leading-none text-text-soft" style={{ top: PAD + (h - range.from) * PX }}>
              {hourNum(h)}
              <span className="ml-px font-sans text-[13px] text-text-muted">{hourAmPm(h)}</span>
            </span>
          ))}
        </div>

        {/* Cards */}
        {cols.map((s, ci) =>
          shown
            .filter((i) => i.stage_id === s.id)
            .map((i) => {
              const clash = plan.includes(i.id) && pickedToday.some((o) => o.id !== i.id && overlaps(o, i) && !isKeptBoth(o.id, i.id))
              const playing = nowMin !== null && startMin(i) <= nowMin && nowMin < endMin(i)
              return (
                <TimelineCard
                  key={i.id}
                  color={s.color}
                  item={i}
                  saved={plan.includes(i.id)}
                  clash={clash}
                  playing={playing}
                  top={HEADER_H + PAD + (startMin(i) - range.from) * PX}
                  left={GUTTER + ci * colW}
                  width={colW}
                  onOpen={() => open(i.id, 'schedule')}
                  onToggle={() => onToggle(i)}
                  shakeKey={shake.ids.includes(i.id) ? shake.n : 0}
                  hidden={!crowd.shown(i.id)}
                  filled={crowd.filled(i.id)}
                  people={crowd.badges(i.id)}
                  glowKey={glow?.id === i.id ? glow.n : 0}
                />
              )
            }),
        )}

        {crowd.river && <RiverLines
          picks={pickedToday.filter((i) => colIndex[i.stage_id!] !== undefined)}
          colIndex={colIndex}
          colW={colW}
          top={HEADER_H + PAD}
          from={range.from}
          colorOf={(id) => cols.find((c) => c.id === id)?.color ?? '#93B4CF'}
        />}

        {/* Now line */}
        {nowMin !== null && nowMin >= range.from && nowMin <= range.to && (
          <div aria-hidden className="pointer-events-none absolute z-[5] h-0.5 bg-gold/80 shadow-[0_0_8px_1px_rgba(212,176,106,0.6)]" style={{ top: HEADER_H + PAD + (nowMin - range.from) * PX, left: GUTTER, right: 0 }} />
        )}
      </div>
  )
}

/** A schedule card answers three things at a glance: what, when, is it mine. Everything else is in the modal. */
function TimelineCard({
  color,
  item,
  saved,
  clash,
  playing,
  top,
  left,
  width,
  onOpen,
  onToggle,
  shakeKey,
  hidden = false,
  glowKey = 0,
  filled,
  people,
}: {
  /** In stage colour: in my plan, or on the Friends tab in anyone's. */
  filled: boolean
  people: Friend[]
  glowKey?: number
  color: string
  item: ProgrammeItem
  saved: boolean
  clash: boolean
  playing: boolean
  top: number
  left: number
  width: number
  onOpen: () => void
  onToggle: () => void
  shakeKey: number
  hidden?: boolean
}) {
  const h = Math.max(18, (endMin(item) - startMin(item)) * PX - 3)
  const tiny = h < 30
  // Sets of 45 min or more have room for the + ; shorter ones open the sheet on tap.
  const off = !!item.cancelled
  const withAdd = h >= 50 && !off
  // Tall cards keep the + at the bottom so long names get the full width.
  const addLow = h >= 66
  // Badges sit in the bottom left, level with a low +; shorter cards have them bottom right.
  const badgeRow = people.length > 0 && addLow
  const clashLabel = clash && h >= (badgeRow ? 100 : 80)
  const nameLines = tiny ? 1 : Math.max(1, Math.min(4, Math.floor((h - 8 - 16 - (clashLabel ? 22 : 0) - (badgeRow ? 20 : 0)) / 17)))
  const changed = !!item.previous_starts_at
  return (
    <div
      key={shakeKey}
      data-card
      aria-hidden={hidden || undefined}
      className={`absolute z-[2] overflow-hidden rounded-[12px] ${hidden ? 'pointer-events-none' : ''} ${filled ? 'text-ink' : 'text-text'} ${playing ? 'now-playing' : ''} ${shakeKey ? 'shake' : ''}`}
      style={{
        top: top + 1,
        left: left + 3,
        width: width - 6,
        height: h,
        background: filled ? color : `linear-gradient(180deg, ${color}3D, ${color}24)`,
        boxShadow: filled ? `0 0 0 1px ${color}, 0 8px 22px -8px ${color}` : undefined,
        transition: 'background 250ms ease-out, box-shadow 250ms ease-out, opacity 300ms ease-out, transform 300ms ease-out',
        opacity: hidden ? 0.08 : 1,
        transform: hidden ? 'scale(0.92)' : undefined,
        filter: off ? 'grayscale(0.8)' : undefined,
        ['--glow' as string]: color,
      }}
    >
      <button
        onClick={onOpen}
        aria-label={`${item.title}, ${startLabel(item)}${saved ? ', in your plan' : ''}${clash ? ', clashes' : ''}${people.length ? `, going: ${nameList(people)}` : ''}. Open details`}
        className="absolute inset-0"
      />
      {glowKey > 0 && <span key={glowKey} aria-hidden className="focus-glow pointer-events-none absolute inset-0 z-10 rounded-[12px]" />}
      <span className={`pointer-events-none relative block px-2 ${tiny ? 'py-0.5' : 'pt-1'}`}>
        <span
          className={`block font-semibold ${tiny ? 'truncate text-[13px] leading-4' : 'text-[14px] leading-[17px]'} ${withAdd && !addLow ? 'pr-[30px]' : !withAdd && (saved || people.length) ? 'pr-5' : ''}`}
          style={tiny ? undefined : { display: '-webkit-box', WebkitLineClamp: nameLines, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
        >
          <span className={off ? 'line-through decoration-2' : ''}>{item.title}</span>
        </span>
        {!tiny && off && <span className="mt-0.5 inline-block rounded-full bg-ink px-2 text-[13px] font-bold leading-5 text-terracotta">Cancelled</span>}
        {!tiny && !off && (
          <span className="mt-0.5 flex items-center gap-1 text-[13px] font-semibold leading-4" style={{ color: filled ? 'var(--color-ink)' : lift(color) }}>
            {item.approx_time ? '~' : ''}
            {timeIST(item.starts_at!).replace(':00', '').replace(' ', '\u2009')}
            {changed && <span className={`font-bold ${filled ? 'text-ink' : 'text-terracotta'}`}>· moved</span>}
          </span>
        )}
      </span>
      {people.length > 0 && !tiny && (
        <span className={`pointer-events-none absolute z-[1] bottom-1.5 ${addLow ? 'left-1.5' : 'right-1.5'}`}>
          <BadgeStack people={people} />
        </span>
      )}
      {withAdd ? (
        <span className={`absolute -right-1.5 ${addLow ? '-bottom-1.5' : '-top-1.5'}`}>
          <AddToggle saved={saved} onToggle={onToggle} label={item.title} size={26} onInk dark={filled} />
        </span>
      ) : (
        saved && (
          <span aria-hidden className="pointer-events-none absolute right-1 top-1 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-ink text-gold">
            <CheckIcon className="h-3 w-3" />
          </span>
        )
      )}
      {clash &&
        (clashLabel ? (
          <span className={`pointer-events-none absolute left-1.5 rounded-full bg-ink px-2 text-[13px] font-bold leading-5 text-terracotta ${badgeRow ? 'bottom-[27px]' : 'bottom-1.5'}`}>Clash</span>
        ) : (
          <span aria-hidden className={`pointer-events-none absolute right-1 h-3 w-3 rounded-full border-2 border-ink bg-terracotta ${people.length && !addLow ? 'top-1/2 -translate-y-1/2' : 'bottom-1'}`} />
        ))}
      {changed && !clash && !saved && !withAdd && <span aria-hidden className="pointer-events-none absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-dusty" />}
    </div>
  )
}

/**
 * The plan as a river: picked sets joined in time order by a flowing line with the walk between them.
 * Same stage: no walk, so no label. Overlapping picks (a clash) aren't joined; the card dot says so.
 */
function RiverLines({
  picks,
  colIndex,
  colW,
  top,
  from,
  colorOf,
}: {
  picks: ProgrammeItem[]
  colIndex: Record<string, number>
  colW: number
  top: number
  from: number
  colorOf: (stageId: string) => string
}) {
  const sorted = [...picks].sort((a, b) => startMin(a) - startMin(b))
  const segs = sorted.slice(1).flatMap((b, k) => {
    const a = sorted[k]
    if (overlaps(a, b)) return []
    const ax = GUTTER + colIndex[a.stage_id!] * colW + colW / 2
    const bx = GUTTER + colIndex[b.stage_id!] * colW + colW / 2
    const ay = top + (endMin(a) - from) * PX - 2
    const by = top + (startMin(b) - from) * PX + 1
    const walk = walkMinutes(a.stage_id, b.stage_id)
    const gap = startMin(b) - endMin(a)
    const bend = Math.max(22, (by - ay) / 2)
    const d = ax === bx ? `M${ax},${ay} L${bx},${by}` : `M${ax},${ay} C${ax},${ay + bend} ${bx},${by - bend} ${bx},${by}`
    return [{ key: `${a.id}-${b.id}`, d, walk, tight: walk > gap, mx: (ax + bx) / 2, my: (ay + by) / 2, same: ax === bx, color: colorOf(b.stage_id!) }]
  })
  if (!segs.length) return null
  return (
    <>
      <svg aria-hidden className="pointer-events-none absolute inset-0 z-[3] overflow-visible" width="100%" height="100%">
        {segs.map((s) => (
          <g key={s.key}>
            <path d={s.d} fill="none" stroke={s.color} strokeOpacity={0.3} strokeWidth={10} strokeLinecap="round" />
            <path d={s.d} fill="none" stroke={s.color} strokeWidth={2.5} strokeLinecap="round" strokeDasharray="7 9" className="river-flow" />
          </g>
        ))}
      </svg>
      {segs
        .filter((s) => !s.same && s.walk)
        .map((s) => (
          <span
            key={s.key}
            className={`pointer-events-none absolute z-[4] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border px-2 py-0.5 text-[13px] font-semibold ${
              s.tight ? 'border-terracotta bg-bg text-terracotta' : 'bg-bg'
            }`}
            style={{ left: s.mx, top: s.my, ...(s.tight ? {} : { color: s.color, borderColor: s.color }) }}
          >
            {s.walk} min{s.tight ? ' · tight' : ''}
          </span>
        ))}
    </>
  )
}

/* ---------- List: same programme, by start time; big times, stage pills, the + on the right ---------- */
function ListView({
  day,
  items,
  stageById,
  plan,
  filter,
  crowd,
  barH,
  scroller,
  onToggle,
  shake,
  focus,
  onFocused,
  glow,
}: {
  focus: string | null
  onFocused: (id: string) => void
  glow: { id: string; n: number } | null
  day: number
  items: ProgrammeItem[]
  stageById: Record<string, Stage>
  plan: string[]
  filter: Category | null
  crowd: Crowd
  barH: number
  scroller: React.RefObject<HTMLDivElement | null>
  onToggle: (item: ProgrammeItem) => void
  shake: { ids: string[]; n: number }
}) {
  useEffect(() => {
    const el = scroller.current
    const row = focus ? el?.querySelector<HTMLElement>(`[data-id="${CSS.escape(focus)}"]`) : null
    if (el && row) {
      el.scrollTo({ top: Math.max(0, row.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - (el.clientHeight - row.offsetHeight) / 2), behavior: 'instant' })
      onFocused(focus!)
    } else el?.scrollTo({ top: scrollMemory[`list-${day}`]?.top ?? 0, behavior: 'instant' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, focus])
  const open = useOpenItem()
  const shown = (filter ? items.filter((i) => i.category === filter) : items)
    .filter((i) => crowd.shown(i.id))
    .sort((a, b) => startMin(a) - startMin(b))
  const picks = items.filter((i) => plan.includes(i.id))
  const groups = new Map<number, ProgrammeItem[]>()
  shown.forEach((i) => {
    const h = Math.floor(startMin(i) / 60) * 60
    groups.set(h, [...(groups.get(h) ?? []), i])
  })
  return (
    <div key={day} className="pb-28">
      {[...groups.entries()].map(([h, list]) => (
        <section key={h}>
          <h2 style={{ top: barH }} className="sticky z-10 flex items-center gap-2 bg-bg/95 px-4 py-1.5 backdrop-blur-sm">
            <span className="h-2 w-2 rounded-full" style={{ background: skyAt(h) }} />
            <span className="font-serif text-[15px] text-text-soft">
              {hourNum(h)}
              <span className="ml-0.5 font-sans text-[12px] text-text-muted">{hourAmPm(h)}</span>
            </span>
            <span className="h-px flex-1 border-t border-dashed border-line/60" />
          </h2>
          <ul className="space-y-1.5 px-3 pb-2">
            {list.map((i) => {
              const saved = plan.includes(i.id)
              const filled = crowd.filled(i.id)
              const s = stageById[i.stage_id!]
              const color = s?.color ?? '#93B4CF'
              const clash = saved && picks.some((o) => o.id !== i.id && overlaps(o, i) && !isKeptBoth(o.id, i.id))
              const genre = i.category === 'music' ? MUSIC[i.id]?.genre : undefined
              const shakeKey = shake.ids.includes(i.id) ? shake.n : 0
              return (
                <li
                  data-card
                  data-id={i.id}
                  key={`${i.id}-${shakeKey}`}
                  className={`relative flex items-center overflow-hidden rounded-2xl ${shakeKey ? 'shake' : ''}`}
                  style={{
                    background: filled ? `linear-gradient(90deg, ${color}55, ${color}26)` : `linear-gradient(90deg, ${color}2A, ${color}10)`,
                    boxShadow: saved ? `inset 0 0 0 1.5px #D4B06A, 0 8px 20px -12px ${color}` : undefined,
                    transition: 'background 250ms ease-out, box-shadow 250ms ease-out',
                  }}
                >
                  <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ background: color }} />
                  {glow?.id === i.id && <span key={glow.n} aria-hidden className="focus-glow pointer-events-none absolute inset-0 z-10 rounded-2xl" />}
                  <button onClick={() => open(i.id, 'schedule')} className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2 pl-4 text-left">
                    <span className="w-[3.9rem] shrink-0 font-serif text-[20px] leading-none text-text">
                      {i.approx_time ? '~' : ''}
                      {timeIST(i.starts_at!).replace(/ ?[AP]M/i, '')}
                      <span className="mt-0.5 block font-sans text-[12px] text-text-muted">{/AM/i.test(timeIST(i.starts_at!)) ? 'am' : 'pm'}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-[16px] font-semibold text-text ${i.cancelled ? 'line-through decoration-2 opacity-70' : ''}`}>{i.title}</span>
                      <span className="mt-1 flex items-center gap-1.5">
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 text-[13px] font-bold leading-5 text-ink" style={{ background: color }}>
                          <StageMark id={s?.id} color="#161D13" className="h-3 w-3" />
                          {s?.name.replace(' Stage', '').replace(' Lounge', '').replace(' Listening Room', '')}
                        </span>
                        {i.cancelled ? (
                          <span className="truncate text-[13px] font-bold text-terracotta">Cancelled</span>
                        ) : clash ? (
                          <span className="truncate text-[13px] font-bold text-terracotta">Clash</span>
                        ) : (
                          <span className="truncate text-[13px] font-medium" style={{ color }}>
                            {genre ?? CAT_LABEL[i.category]}
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                  <span className="pointer-events-none"><BadgeStack people={crowd.badges(i.id)} size={20} /></span>
                  <span className={`pr-1.5 ${i.cancelled ? 'invisible' : ''}`}>
                    <AddToggle saved={saved} onToggle={() => onToggle(i)} label={i.title} />
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

const CAT_LABEL: Record<Category, string> = { music: 'Live music', workshop: 'Workshop', experience: 'Experience', conversation: 'Talk' }

/** "5 picks · 1 clash · 1 tight" for the day, in the header. */
function planStatus(picks: ProgrammeItem[]) {
  const sorted = [...picks].sort((a, b) => startMin(a) - startMin(b))
  let clashes = 0
  let tight = 0
  sorted.forEach((a, k) => {
    sorted.slice(k + 1).forEach((b) => {
      if (overlaps(a, b) && !isKeptBoth(a.id, b.id)) clashes++
    })
    const b = sorted[k + 1]
    if (b && !overlaps(a, b) && walkMinutes(a.stage_id, b.stage_id) > startMin(b) - endMin(a)) tight++
  })
  return { picks: picks.length, clashes, tight }
}

function PlanStatus({ picks, clashes, tight }: { picks: number; clashes: number; tight: number }) {
  return (
    <span className="text-[13px] font-semibold text-text-soft" aria-live="polite">
      <span className="text-text">{picks}</span> {picks === 1 ? 'pick' : 'picks'}
      {clashes > 0 && (
        <>
          {' · '}
          <span className="text-terracotta">{clashes} clash{clashes > 1 ? 'es' : ''}</span>
        </>
      )}
      {tight > 0 && (
        <>
          {' · '}
          <span className="text-gold">{tight} tight</span>
        </>
      )}
    </span>
  )
}

/* ---------- Next up (festival days only; ?now=… for the demo) ---------- */
function NextUp({ day }: { day: number }) {
  const { items, stages } = useProgramme()
  const plan = usePlan()
  const now = getNow()
  const today = festivalDay(now)
  if (today !== day) return null
  const nowM = dayMinutes(now.toISOString(), today)
  const picks = items.filter((i) => i.slot === 'timed' && i.day === today && plan.includes(i.id)).sort((a, b) => startMin(a) - startMin(b))
  const next = picks.find((i) => startMin(i) >= nowM)
  if (!next) {
    const last = picks.at(-1)
    if (!last || endMin(last) > nowM) return null
    return <EndOfDay day={today} picks={picks} tomorrow={items.filter((i) => i.slot === 'timed' && i.day === today + 1 && plan.includes(i.id)).sort((x, y) => startMin(x) - startMin(y))[0]} />
  }
  const current = picks.filter((i) => startMin(i) < nowM && endMin(i) > nowM).at(-1)
  const walk = walkMinutes(current?.stage_id ?? null, next.stage_id)
  const leaveIn = startMin(next) - nowM - walk
  const stage = stages.find((s) => s.id === next.stage_id)
  return (
    <div className="mx-4 mb-2 flex items-center gap-2 rounded-xl border border-terracotta/40 bg-surface py-1.5 pl-3 pr-1.5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] text-text">
          <span className="text-[13px] font-semibold uppercase tracking-wider text-terracotta">Next </span>
          <span className="font-semibold">{next.title}</span>
        </p>
        <p className="truncate text-[13px] text-text-soft">
          {startLabel(next)} · {stage?.name} · <span className="font-semibold text-text">{leaveIn <= 0 ? 'leave now' : `leave in ${duration(leaveIn)}`}</span>
        </p>
      </div>
      <Link
        to={`/map?stage=${next.stage_id}&from=${current?.stage_id ?? routeFrom(next, items, plan)}`}
        aria-label="Show the way on the map"
        className="flex min-h-11 shrink-0 items-center gap-1 rounded-full border border-text/30 px-3 text-[14px] font-semibold text-text"
      >
        <MapIcon className="h-4 w-4" /> Way
      </Link>
    </div>
  )
}

/* ---------- End of the day: a small summary once your last pick has finished ---------- */
function EndOfDay({ day, picks, tomorrow }: { day: number; picks: ProgrammeItem[]; tomorrow?: ProgrammeItem }) {
  const minutes = picks.reduce((n, i) => n + endMin(i) - startMin(i), 0)
  const walked = picks.slice(1).reduce((n, i, k) => n + walkMinutes(picks[k].stage_id, i.stage_id), 0)
  const stagesSeen = new Set(picks.map((i) => i.stage_id)).size
  const dayName = ['Friday', 'Saturday', 'Sunday'][day - 1]
  return (
    <div className="relative mx-4 mb-2 overflow-hidden rounded-2xl border border-gold/40 p-4" style={{ background: 'linear-gradient(160deg, #2A3350, #1A221D 70%)' }}>
      <svg aria-hidden viewBox="0 0 40 40" className="absolute right-3 top-3 h-9 w-9">
        <path d="M27 6a14 14 0 1 0 7 22A12 12 0 0 1 27 6z" fill="#F4DC8A" />
      </svg>
      <p className="text-[13px] font-semibold uppercase tracking-wider text-gold">{dayName}, done</p>
      <p className="mt-1 pr-10 font-serif text-[22px] leading-tight text-text">
        {picks.length} {picks.length === 1 ? 'set' : 'sets'} across {stagesSeen} {stagesSeen === 1 ? 'stage' : 'stages'}, {duration(minutes)} in all
      </p>
      <p className="mt-1 text-[14px] text-text-soft">
        {walked > 0 ? `About ${walked} min walking between them. ` : ''}
        {tomorrow ? (
          <>
            Tomorrow starts with <span className="font-semibold text-text">{tomorrow.title}</span> at {startLabel(tomorrow)}.
          </>
        ) : day < 3 ? (
          'Nothing picked for tomorrow yet.'
        ) : (
          'That’s BiG 7.0. Thank you for coming.'
        )}
      </p>
    </div>
  )
}

/** "10" and "am" for the time gutter (minutes may run past 24:00). */
function hourNum(m: number) {
  const h = Math.floor(m / 60) % 24
  return String(h % 12 === 0 ? 12 : h % 12)
}
function hourAmPm(m: number) {
  return Math.floor(m / 60) % 24 < 12 ? 'am' : 'pm'
}

/** Colour of the sky for a minute of the festival day. */
function skyAt(m: number) {
  const h = (m / 60) % 24
  if (h >= 5 && h < 8) return '#E8A27A' // dawn
  if (h >= 8 && h < 16) return '#D4B06A' // day
  if (h >= 16 && h < 19) return '#C595BA' // dusk
  return '#6F8FBF' // night
}
function skyGradient(from: number, to: number) {
  const stops: string[] = []
  for (let m = from; m <= to; m += 30) stops.push(`${skyAt(m)} ${(((m - from) / Math.max(1, to - from)) * 100).toFixed(1)}%`)
  return `linear-gradient(180deg, ${stops.join(', ')})`
}

/** A stage colour mixed 30% toward the cream text, so small times on tinted cards stay above 4.5:1. */
function lift(hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const t = [0xef, 0xe6, 0xd2]
  return `rgb(${c.map((v, i) => Math.round(v * 0.7 + t[i] * 0.3)).join(',')})`
}

/**
 * Saved items that have no slot in the timeline: announced for BiG 7.0 with the time still to come,
 * or open all day. They are in your plan, so they show here instead of silently missing from the grid.
 */
function UnscheduledPicks() {
  const { items, stages } = useProgramme()
  const plan = usePlan()
  const open = useOpenItem()
  const [expanded, setExpanded] = useState(false)
  const loose = items.filter((i) => plan.includes(i.id) && i.slot !== 'timed')
  if (!loose.length) return null
  const stageName = (id: string | null) => stages.find((x) => x.id === id)?.name
  return (
    <div className="mx-4 mb-2 rounded-2xl border border-gold/40 bg-surface">
      <button
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        className="flex min-h-11 w-full items-center justify-between gap-2 px-4 py-2 text-left"
      >
        <span className="text-[15px] text-text">
          <span className="font-semibold">{loose.length} {loose.length === 1 ? 'pick' : 'picks'}</span> without a set time
        </span>
        <span className="text-[14px] font-semibold text-gold">{expanded ? 'Hide' : 'Show'}</span>
      </button>
      {expanded && (
        <ul className="border-t border-line px-2 pb-2">
          {loose.map((i) => (
            <li key={i.id} className="flex items-center gap-1">
              <button data-card onClick={() => open(i.id, 'schedule')} className="min-h-11 min-w-0 flex-1 rounded-xl px-2 py-1 text-left">
                <span className="block truncate text-[15px] font-semibold text-text">{i.title}</span>
                <span className="block truncate text-[13px] text-text-soft">
                  {i.slot === 'tba' ? 'Coming at BiG 7.0 · time TBA' : i.slot === 'all_day' ? `All day${stageName(i.stage_id) ? ` · ${stageName(i.stage_id)}` : ''}` : stageName(i.stage_id) ?? ''}
                </span>
              </button>
              <button onClick={() => removePick(i.id, 'schedule')} aria-label={`Remove ${i.title} from my plan`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[18px] text-text-soft">
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
