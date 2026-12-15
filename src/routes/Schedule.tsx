import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useOpenItem } from '../components/ArtistModal'
import { CAT_COLOR } from '../components/ActCard'
import { Logo } from '../components/Logo'
import { StageMark } from '../components/StageMark'
import { Vine } from '../components/Vine'
import { LeafIcon, ListIcon, MapIcon, ShareIcon, TimelineIcon } from '../components/icons'
import { walkMinutes } from '../data/walk'
import { duration, timeIST } from '../lib/format'
import { logEvent } from '../lib/events'
import { festivalDay, getNow } from '../lib/now'
import { isKeptBoth, usePlan } from '../lib/plan'
import { dayMinutes, endMin, minLabel, overlaps, routeFrom, startMin } from '../lib/schedule'
import { encodePlan } from '../lib/share'
import { useProgramme } from '../lib/useProgramme'
import type { Category, ProgrammeItem, Stage } from '../lib/types'

/* ---------- Sizing (tuned for a 390 px phone) ----------
 * 1.2 px per minute: a 30-min set is 36 px (name + time), 60 min is 72 px (two-line name + time),
 * 90 min is 108 px. A 15-min slot (18 px) still shows its name in 13 px.
 * Stage columns are 92 px: time gutter 38 px + 3.8 columns visible on a phone, the rest a short
 * sideways scroll. With a category filter on, fewer columns stretch to fill the width.
 */
const PX = 1.2
const GUTTER = 38
const MIN_COL = 92
const HEADER_H = 34
const BAR_H = 60 // pinned day bar
const PAD = 12 // room above the first hour label

const FILTERS: { id: Category; label: string }[] = [
  { id: 'music', label: 'Music' },
  { id: 'workshop', label: 'Workshops' },
  { id: 'experience', label: 'Experiences' },
  { id: 'conversation', label: 'Talks' },
]
const DAYS = [
  { day: 1, label: 'Fri 5' },
  { day: 2, label: 'Sat 6' },
  { day: 3, label: 'Sun 7' },
] as const
const scrollMemory: Record<string, { top: number; left: number }> = {}

export function Schedule() {
  const [params, setParams] = useSearchParams()
  const { items, stages } = useProgramme()
  const plan = usePlan()
  const today = festivalDay()
  const day = (Number(params.get('day')) || today || 1) as 1 | 2 | 3
  const [layout, setLayout] = useState<'timeline' | 'list'>('timeline')
  const [filter, setFilter] = useState<Category | null>(null)
  const stageById = useMemo(() => Object.fromEntries(stages.map((s) => [s.id, s])), [stages])

  const dayItems = useMemo(() => items.filter((i) => i.slot === 'timed' && i.day === day), [items, day])
  const planCount = plan.filter((id) => dayItems.some((i) => i.id === id)).length

  function set(next: Record<string, string | null>) {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) v === null ? p.delete(k) : p.set(k, v)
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

  // Rows that scroll away use the visible width and stay put while the grid scrolls sideways.
  const pin = { width, left: 0 } as const

  return (
    <div
      ref={scroller}
      onScroll={(e) => (scrollMemory[`${layout}-${day}`] = { top: e.currentTarget.scrollTop, left: e.currentTarget.scrollLeft })}
      className="relative h-[calc(100dvh-3.5rem-env(safe-area-inset-bottom)-var(--offline-h,0px))] overflow-auto overscroll-contain [scrollbar-width:none]"
    >
      <h1 className="sr-only">Schedule</h1>
      {/* Scrolls away: logo and All / My plan */}
      <div className="sticky z-30 flex min-h-11 items-center justify-between gap-2 bg-bg px-4 pt-[calc(0.5rem+env(safe-area-inset-top))]" style={pin}>
        <Logo size="sm" />
        <div className="flex items-center gap-2">
          <span className="text-[14px] font-semibold text-text-soft">
            <span className="text-text">{planCount}</span> picked today
          </span>
          <ShareButton plan={plan} />
        </div>
      </div>

      {/* Pinned once you scroll: the day switch (and list toggle or share) */}
      <div className="sticky top-0 z-40 flex items-center gap-2 bg-bg px-4 py-2" style={{ ...pin, height: BAR_H }}>
        <div role="tablist" aria-label="Day" className="flex flex-1 rounded-full border border-line bg-surface p-0.5">
          {DAYS.map((d) => (
            <SegButton key={d.day} active={d.day === day} onClick={() => set({ day: String(d.day) })} grow>
              {d.label}
              {d.day === today && <span aria-label="today" className="ml-1 inline-block h-1.5 w-1.5 -translate-y-0.5 rounded-full bg-terracotta" />}
            </SegButton>
          ))}
        </div>
        {(
          <button
            onClick={() => setLayout(layout === 'timeline' ? 'list' : 'timeline')}
            aria-label={layout === 'timeline' ? 'Show as list' : 'Show as timeline'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-text"
          >
            {layout === 'timeline' ? <ListIcon className="h-5 w-5" /> : <TimelineIcon className="h-5 w-5" />}
          </button>
        )}
      </div>

      {/* Scrolls away: filters, next up, all-day */}
      <div className="sticky z-30 bg-bg" style={pin}>
        {(
          <div role="group" aria-label="Filter" className="flex gap-1.5 overflow-x-auto px-4 pb-2 [scrollbar-width:none]">
            {FILTERS.map((f) => {
              const on = filter === f.id
              return (
                <button
                  key={f.id}
                  aria-pressed={on}
                  onClick={() => setFilter(on ? null : f.id)}
                  className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-[14px] font-medium ${
                    on ? 'bg-text text-ink' : 'border border-line bg-surface text-text'
                  }`}
                >
                  <span className="h-2 w-2 rounded-full" style={{ background: CAT_COLOR[f.id] }} />
                  {f.label}
                </button>
              )
            })}
          </div>
        )}
        <NextUp day={day} />
        {plan.length === 0 && (
          <div className="mx-4 mb-2 rounded-2xl border border-dashed border-line px-4 py-3 text-center">
            <Vine className="mx-auto w-40" />
            <p className="mt-1 text-[15px] text-text">Nothing picked yet. The forest is wide open.</p>
            <p className="text-[13px] text-text-soft">
              Tap any card to add it, or{' '}
              <Link to="/discover" className="font-semibold text-gold underline underline-offset-4">
                discover by listening
              </Link>
              .
            </p>
          </div>
        )}
        {layout === 'timeline' && <AllDayStrip />}
      </div>

      {layout === 'timeline' ? (
        <Timeline day={day} items={dayItems} stages={stages} plan={plan} filter={filter} scroller={scroller} width={width} />
      ) : (
        <ListView day={day} items={dayItems} stageById={stageById} plan={plan} filter={filter} scroller={scroller} />
      )}
    </div>
  )
}

function SegButton({ active, onClick, children, grow }: { active: boolean; onClick: () => void; children: React.ReactNode; grow?: boolean }) {
  return (
    <button
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`min-h-10 rounded-full px-3 text-[14px] font-semibold ${grow ? 'flex-1' : ''} ${active ? 'bg-text text-ink' : 'text-text-soft'}`}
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
  scroller,
  width,
}: {
  day: 1 | 2 | 3
  items: ProgrammeItem[]
  stages: Stage[]
  plan: string[]
  filter: Category | null
  scroller: React.RefObject<HTMLDivElement | null>
  width: number
}) {
  const open = useOpenItem()
  const [params] = useSearchParams()
  const grid = useRef<HTMLDivElement>(null)
  const shown = filter ? items.filter((i) => i.category === filter) : items
  const cols = stages.filter((s) => shown.some((i) => i.stage_id === s.id))
  const colW = Math.max(MIN_COL, Math.floor((width - GUTTER) / Math.max(cols.length, 1)))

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
    const gridTop = (grid.current?.offsetTop ?? 0) - BAR_H
    if (at) el.scrollTop = gridTop + (at - range.from) * PX
    else if (scrollMemory[key]) {
      el.scrollTop = scrollMemory[key].top
      el.scrollLeft = scrollMemory[key].left
    } else if (nowMin !== null) el.scrollTop = gridTop + Math.max(0, (nowMin - range.from - 30) * PX)
    else el.scrollTop = 0
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, params.get('at'), isFinite(range.from)])

  return (
      <div ref={grid} className="relative" style={{ width: GUTTER + colW * cols.length, height: HEADER_H + PAD + height + 24 }}>
        {/* Stage names: pinned under the day bar while scrolling down */}
        <div className="sticky z-20 flex border-b border-line bg-bg/95 backdrop-blur-sm" style={{ height: HEADER_H, top: BAR_H }}>
          <div className="sticky left-0 z-10 shrink-0 bg-bg" style={{ width: GUTTER }} />
          {cols.map((s) => (
            <div key={s.id} className="flex shrink-0 items-center gap-1.5 px-1.5" style={{ width: colW }}>
              <StageMark id={s.id} color={s.color} className="h-4 w-4" />
              <span className="truncate text-[13px] font-semibold text-text">{s.name.replace(' Stage', '').replace('After Experiences', 'After')}</span>
            </div>
          ))}
        </div>

        {/* Hour lines */}
        {hours.map((h) => (
          <div key={h} className="absolute border-t border-line/70" style={{ top: HEADER_H + PAD + (h - range.from) * PX, left: GUTTER, right: 0 }} />
        ))}

        {/* Time gutter: sticks to the left while scrolling sideways */}
        <div className="sticky left-0 z-10 bg-bg" style={{ width: GUTTER, height: height + PAD }}>
          {hours.slice(0, -1).map((h) => (
            <span key={h} className="absolute left-0 w-full -translate-y-1/2 pr-1 text-right text-[13px] leading-none text-text-muted" style={{ top: PAD + (h - range.from) * PX }}>
              {minLabel(h, false).replace(' ', ' ').replace('AM', 'a').replace('PM', 'p')}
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
                />
              )
            }),
        )}

        <RiverLines picks={pickedToday.filter((i) => colIndex[i.stage_id!] !== undefined)} colIndex={colIndex} colW={colW} top={HEADER_H + PAD} from={range.from} />

        {/* Now line */}
        {nowMin !== null && nowMin >= range.from && nowMin <= range.to && (
          <div aria-hidden className="absolute z-[1] h-0.5 bg-terracotta" style={{ top: HEADER_H + PAD + (nowMin - range.from) * PX, left: GUTTER - 6, right: 0 }}>
            <span className="absolute -left-1 -top-[5px] h-3 w-3 rounded-full bg-terracotta" />
          </div>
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
}: {
  color: string
  item: ProgrammeItem
  saved: boolean
  clash: boolean
  playing: boolean
  top: number
  left: number
  width: number
  onOpen: () => void
}) {
  const h = Math.max(18, (endMin(item) - startMin(item)) * PX - 3)
  const tiny = h < 30
  const nameLines = tiny ? 1 : Math.max(1, Math.min(4, Math.floor((h - 8 - 16) / 17)))
  const changed = !!item.previous_starts_at
  return (
    <button
      onClick={onOpen}
      aria-label={`${item.title}, ${timeIST(item.starts_at!)}${saved ? ', in your plan' : ''}${clash ? ', clashes' : ''}`}
      className={`absolute z-[2] flex flex-col justify-start overflow-hidden rounded-[10px] text-left ${
        saved ? 'text-ink shadow-[0_4px_14px_-4px_rgba(0,0,0,0.6)]' : 'border border-line bg-surface text-text'
      } ${playing ? 'outline-2 outline-offset-1 outline-text' : ''}`}
      style={{ top: top + 1, left: left + 2, width: width - 4, height: h, background: saved ? color : undefined }}
    >
      <span className={`block px-2 ${tiny ? 'py-0.5' : 'pt-1.5'}`}>
        <span
          className={`block font-semibold ${tiny ? 'truncate text-[13px] leading-4' : 'text-[14px] leading-[17px]'}`}
          style={tiny ? undefined : { display: '-webkit-box', WebkitLineClamp: nameLines, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
        >
          {item.title}
        </span>
        {!tiny && (
          <span className={`mt-0.5 flex items-center gap-1 text-[13px] leading-4 ${saved ? 'text-ink/70' : 'text-text-soft'}`}>
            {saved ? <LeafIcon className="h-3 w-3 text-ink/80" /> : <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ background: CAT_COLOR[item.category] }} />}
            {item.approx_time ? '~' : ''}
            {timeIST(item.starts_at!).replace(' ', '\u2009')}
            {changed && <span className={`font-bold ${saved ? 'text-ink' : 'text-terracotta'}`}>· moved</span>}
          </span>
        )}
      </span>
      {clash && <span aria-hidden className={`absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full ${saved ? 'bg-ink' : 'bg-terracotta'}`} />}
      {changed && !clash && <span aria-hidden className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-dusty" />}
    </button>
  )
}

/**
 * The plan as a river: picked sets joined in time order by a flowing line with the walk between them.
 * Same stage: no walk, so no label. Overlapping picks (a clash) aren't joined; the card dot says so.
 */
function RiverLines({ picks, colIndex, colW, top, from }: { picks: ProgrammeItem[]; colIndex: Record<string, number>; colW: number; top: number; from: number }) {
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
    return [{ key: `${a.id}-${b.id}`, d, walk, tight: walk > gap, mx: (ax + bx) / 2, my: (ay + by) / 2, same: ax === bx }]
  })
  if (!segs.length) return null
  return (
    <>
      <svg aria-hidden className="pointer-events-none absolute inset-0 z-[3] overflow-visible" width="100%" height="100%">
        {segs.map((s) => (
          <g key={s.key}>
            <path d={s.d} fill="none" stroke="#93B4CF" strokeOpacity={0.28} strokeWidth={9} strokeLinecap="round" />
            <path d={s.d} fill="none" stroke="#93B4CF" strokeWidth={2.5} strokeLinecap="round" strokeDasharray="7 9" className="river-flow" />
          </g>
        ))}
      </svg>
      {segs
        .filter((s) => !s.same && s.walk)
        .map((s) => (
          <span
            key={s.key}
            className={`pointer-events-none absolute z-[4] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border px-2 py-0.5 text-[13px] font-semibold ${
              s.tight ? 'border-terracotta bg-bg text-terracotta' : 'border-dusty/60 bg-bg text-dusty'
            }`}
            style={{ left: s.mx, top: s.my }}
          >
            {s.walk} min{s.tight ? ' · tight' : ''}
          </span>
        ))}
    </>
  )
}

/** All-day experiences in one line above the grid. Stays put while the grid scrolls sideways. */
function AllDayStrip() {
  const { items } = useProgramme()
  const open = useOpenItem()
  const plan = usePlan()
  const allDay = items.filter((i) => i.slot === 'all_day')
  if (!allDay.length) return null
  return (
    <div className="border-b border-line px-4 pb-2">
      <p className="text-[13px] font-semibold uppercase tracking-wider text-dusty">All day</p>
      <div className="mt-1 flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
        {allDay.map((i) => (
          <button
            key={i.id}
            onClick={() => open(i.id, 'schedule')}
            className={`min-h-9 shrink-0 rounded-full px-3 text-[13px] font-medium ${plan.includes(i.id) ? 'bg-paper text-ink' : 'border border-line bg-surface text-text'}`}
          >
            {i.title}
          </button>
        ))}
      </div>
    </div>
  )
}

/* ---------- List: same programme, by start time, with a short stage chip ---------- */
function ListView({
  day,
  items,
  stageById,
  plan,
  filter,
  scroller,
}: {
  day: number
  items: ProgrammeItem[]
  stageById: Record<string, Stage>
  plan: string[]
  filter: Category | null
  scroller: React.RefObject<HTMLDivElement | null>
}) {
  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollTop = scrollMemory[`list-${day}`]?.top ?? 0
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day])
  const open = useOpenItem()
  const shown = (filter ? items.filter((i) => i.category === filter) : items).sort((a, b) => startMin(a) - startMin(b))
  const groups = new Map<number, ProgrammeItem[]>()
  shown.forEach((i) => {
    const h = Math.floor(startMin(i) / 60) * 60
    groups.set(h, [...(groups.get(h) ?? []), i])
  })
  return (
    <div key={day} className="pb-6">
      {[...groups.entries()].map(([h, list]) => (
        <section key={h}>
          <h2 style={{ top: BAR_H }} className="sticky z-10 border-b border-line bg-bg/95 px-4 py-1.5 font-sans text-[13px] font-semibold uppercase tracking-wider text-text-muted backdrop-blur-sm">
            {minLabel(h, false)}
          </h2>
          <ul>
            {list.map((i) => {
              const saved = plan.includes(i.id)
              const s = stageById[i.stage_id!]
              return (
                <li key={i.id}>
                  <button onClick={() => open(i.id, 'schedule')} className={`flex min-h-14 w-full items-center gap-3 border-b px-4 py-2 text-left ${saved ? 'border-bg text-ink' : 'border-line/60'}`} style={saved ? { background: s?.color } : undefined}>
                    <span className={`w-14 shrink-0 text-[13px] ${saved ? 'text-ink/70' : 'text-text-soft'}`}>
                      {i.approx_time ? '~' : ''}
                      {timeIST(i.starts_at!).replace(' ', ' ')}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16px] font-semibold">{i.title}</span>
                      <span className={`mt-0.5 inline-flex items-center gap-1 text-[13px] ${saved ? 'text-ink/70' : 'text-text-soft'}`}>
                        <StageMark id={s?.id} color={saved ? '#161D13' : (s?.color ?? '#93B4CF')} className="h-3.5 w-3.5" />
                        {s?.name}
                      </span>
                    </span>
                    {saved && <LeafIcon className="h-5 w-5 shrink-0 text-ink/80" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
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
  if (!next) return null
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
          {timeIST(next.starts_at!)} · {stage?.name} · <span className="font-semibold text-text">{leaveIn <= 0 ? 'leave now' : `leave in ${duration(leaveIn)}`}</span>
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

/* ---------- Share my plan: one link; it opens with "Copy to my plan" ---------- */
function ShareButton({ plan }: { plan: string[] }) {
  const [copied, setCopied] = useState(false)
  async function share() {
    if (!plan.length) return
    const url = `${location.origin}/p/${encodePlan(plan)}`
    void logEvent('share')
    try {
      if (navigator.share) await navigator.share({ title: 'My Bloom in Green plan', url })
      else {
        await navigator.clipboard.writeText(url)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }
    } catch {
      /* cancelled */
    }
  }
  return (
    <button
      onClick={share}
      disabled={!plan.length}
      className="flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-[14px] font-semibold text-text disabled:opacity-50"
    >
      <ShareIcon className="h-4 w-4" />
      {copied ? 'Copied' : 'Share'}
    </button>
  )
}
