import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useOpenItem } from '../components/ArtistModal'
import { CAT_COLOR } from '../components/ActCard'
import { Logo } from '../components/Logo'
import { LeafIcon, ListIcon, MapIcon, ShareIcon, TimelineIcon } from '../components/icons'
import { walkMinutes } from '../data/walk'
import { duration, timeIST } from '../lib/format'
import { logEvent } from '../lib/events'
import { festivalDay, getNow } from '../lib/now'
import { isKeptBoth, usePlan } from '../lib/plan'
import { buildAgenda, dayMinutes, endMin, minLabel, overlaps, startMin, type AgendaRow } from '../lib/schedule'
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
const VIEW_KEY = 'bloom.schedule.view'
const scrollMemory: Record<string, { top: number; left: number }> = {}

export function Schedule() {
  const [params, setParams] = useSearchParams()
  const { items, stages } = useProgramme()
  const plan = usePlan()
  const mine = params.get('view') === 'mine'
  const today = festivalDay()
  const day = (Number(params.get('day')) || today || 1) as 1 | 2 | 3
  const [layout, setLayout] = useState<'timeline' | 'list'>(() => (localStorage.getItem(VIEW_KEY) as 'list') ?? 'timeline')
  const [filter, setFilter] = useState<Category | null>(null)
  const stageById = useMemo(() => Object.fromEntries(stages.map((s) => [s.id, s])), [stages])

  const dayItems = useMemo(() => items.filter((i) => i.slot === 'timed' && i.day === day), [items, day])
  const picks = useMemo(() => dayItems.filter((i) => plan.includes(i.id)), [dayItems, plan])
  const planCount = plan.length

  function set(next: Record<string, string | null>) {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) v === null ? p.delete(k) : p.set(k, v)
    setParams(p, { replace: true })
  }

  useEffect(() => localStorage.setItem(VIEW_KEY, layout), [layout])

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
      onScroll={(e) => (scrollMemory[`${mine ? 'mine' : layout}-${day}`] = { top: e.currentTarget.scrollTop, left: e.currentTarget.scrollLeft })}
      className="relative h-[calc(100dvh-3.5rem-env(safe-area-inset-bottom))] overflow-auto overscroll-contain [scrollbar-width:none]"
    >
      <h1 className="sr-only">Schedule</h1>
      {/* Scrolls away: logo and All / My plan */}
      <div className="sticky z-30 flex min-h-11 items-center justify-between gap-2 bg-bg px-4 pt-[calc(0.5rem+env(safe-area-inset-top))]" style={pin}>
        <Logo size="sm" />
        <div role="tablist" aria-label="Show" className="flex rounded-full border border-line bg-surface p-0.5">
          <SegButton active={!mine} onClick={() => set({ view: null })}>
            All
          </SegButton>
          <SegButton active={mine} onClick={() => set({ view: 'mine', at: null, free: null })}>
            My plan <span className={mine ? 'text-ink/70' : 'text-gold'}>({planCount})</span>
          </SegButton>
        </div>
      </div>

      {/* Pinned once you scroll: the day switch (and list toggle or share) */}
      <div className="sticky top-0 z-40 flex items-center gap-2 bg-bg px-4 py-2" style={{ ...pin, height: BAR_H }}>
        <div role="tablist" aria-label="Day" className="flex flex-1 rounded-full border border-line bg-surface p-0.5">
          {DAYS.map((d) => (
            <SegButton key={d.day} active={d.day === day} onClick={() => set({ day: String(d.day), at: null, free: null })} grow>
              {d.label}
              {d.day === today && <span aria-label="today" className="ml-1 inline-block h-1.5 w-1.5 -translate-y-0.5 rounded-full bg-terracotta" />}
            </SegButton>
          ))}
        </div>
        {mine ? (
          <ShareButton plan={plan} />
        ) : (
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
        {!mine && (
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
        {!mine && layout === 'timeline' && <AllDayStrip />}
      </div>

      {mine ? (
        <Agenda day={day} picks={picks} stageById={stageById} onFind={(from, to) => set({ view: null, at: String(from), free: `${from}-${to}` })} />
      ) : layout === 'timeline' ? (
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
  const now = getNow()
  const nowMin = festivalDay(now) === day ? dayMinutes(now.toISOString(), day) : null
  const free = params.get('free')?.split('-').map(Number)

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
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: s.color }} />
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

        {/* "Find something" window */}
        {free && (
          <div
            aria-hidden
            className="absolute rounded-md border border-gold/60 bg-gold/10"
            style={{ top: HEADER_H + PAD + (free[0] - range.from) * PX, height: (free[1] - free[0]) * PX, left: GUTTER, right: 0 }}
          />
        )}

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
  item,
  saved,
  clash,
  playing,
  top,
  left,
  width,
  onOpen,
}: {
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
      className={`absolute z-[2] flex flex-col justify-start overflow-hidden rounded-lg text-left ${saved ? 'bg-gold text-ink' : 'bg-surface-2 text-text'} ${playing ? 'ring-2 ring-terracotta' : ''}`}
      style={{ top: top + 1, left: left + 2, width: width - 4, height: h, borderLeft: `4px solid ${saved ? '#8F7440' : CAT_COLOR[item.category]}` }}
    >
      <span className={`block px-1.5 ${tiny ? 'py-0.5' : 'pt-1'}`}>
        <span
          className={`block font-semibold ${tiny ? 'truncate text-[13px] leading-4' : 'text-[14px] leading-[17px]'}`}
          style={tiny ? undefined : { display: '-webkit-box', WebkitLineClamp: nameLines, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
        >
          {item.title}
        </span>
        {!tiny && (
          <span className={`mt-0.5 flex items-center gap-1 text-[13px] leading-4 ${saved ? 'text-ink/75' : 'text-text-soft'}`}>
            {saved && <LeafIcon className="h-3 w-3" />}
            {item.approx_time ? '~' : ''}
            {timeIST(item.starts_at!).replace(' ', ' ')}
          </span>
        )}
      </span>
      {clash && <span aria-hidden className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-terracotta ring-2 ring-gold" />}
      {changed && !clash && <span aria-hidden className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full border-2 border-dusty bg-bg" />}
      {playing && <span aria-hidden className="absolute bottom-1 right-1 h-2 w-2 animate-ping rounded-full bg-terracotta" />}
    </button>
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
            className={`min-h-9 shrink-0 rounded-full px-3 text-[13px] font-medium ${plan.includes(i.id) ? 'bg-gold text-ink' : 'border border-line bg-surface text-text'}`}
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
                  <button onClick={() => open(i.id, 'schedule')} className="flex min-h-14 w-full items-center gap-3 border-b border-line/60 px-4 py-2 text-left">
                    <span className="w-14 shrink-0 text-[13px] text-text-soft">
                      {i.approx_time ? '~' : ''}
                      {timeIST(i.starts_at!).replace(' ', ' ')}
                    </span>
                    <span className="h-9 w-1 shrink-0 rounded-full" style={{ background: CAT_COLOR[i.category] }} />
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-[16px] font-semibold ${saved ? 'text-gold' : 'text-text'}`}>{i.title}</span>
                      <span className="mt-0.5 inline-flex items-center gap-1 text-[13px] text-text-soft">
                        <span className="h-2 w-2 rounded-full" style={{ background: s?.color }} />
                        {s?.name}
                      </span>
                    </span>
                    {saved && <LeafIcon className="h-5 w-5 shrink-0 text-gold" />}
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

/* ---------- My plan: your picks for the day, with walks, clashes and free time between ---------- */
function Agenda({
  day,
  picks,
  stageById,
  onFind,
}: {
  day: number
  picks: ProgrammeItem[]
  stageById: Record<string, Stage>
  onFind: (from: number, to: number) => void
}) {
  const open = useOpenItem()
  const navigate = useNavigate()
  const rows = buildAgenda(picks)
  const { items } = useProgramme()
  const plan = usePlan()
  const allDayPicks = items.filter((i) => i.slot !== 'timed' && plan.includes(i.id))

  if (!picks.length) {
    return (
      <div className="flex flex-col items-center px-8 pt-16 text-center">
        <LeafIcon className="h-10 w-10 text-gold" />
        <p className="mt-3 text-[17px] text-text">Nothing saved for {['', 'Friday', 'Saturday', 'Sunday'][day]} yet</p>
        <button onClick={() => navigate('/discover')} className="mt-5 h-14 w-full max-w-xs rounded-full bg-gold text-[17px] font-semibold text-ink">
          Start swiping
        </button>
      </div>
    )
  }

  return (
    <div key={day} className="px-4 pb-8 pt-1">
      <ol className="space-y-1">
        {rows.map((r, idx) => (
          <AgendaLine key={idx} row={r} stageById={stageById} onOpen={(id) => open(id, 'schedule')} onFind={onFind} />
        ))}
      </ol>
      {allDayPicks.length > 0 && (
        <p className="mt-4 text-[13px] text-text-muted">
          Also saved: {allDayPicks.map((i) => i.title).join(', ')}
        </p>
      )}
    </div>
  )
}

function AgendaLine({
  row,
  stageById,
  onOpen,
  onFind,
}: {
  row: AgendaRow
  stageById: Record<string, Stage>
  onOpen: (id: string) => void
  onFind: (from: number, to: number) => void
}) {
  if (row.kind === 'walk') {
    return (
      <li className="flex items-center gap-2 py-0.5 pl-[22px]" aria-label={`${row.minutes} minute walk${row.tight ? ', tight' : ''}`}>
        <span aria-hidden className="h-5 border-l-2 border-dotted border-text-muted" />
        <span className="text-[13px] text-text-soft">{row.minutes} min walk</span>
        {row.tight && <span className="rounded-full bg-terracotta/15 px-2 py-0.5 text-[13px] font-semibold text-terracotta">Tight · {Math.max(0, row.gap)} min gap</span>}
      </li>
    )
  }
  if (row.kind === 'free') {
    return (
      <li className="my-1 flex items-center justify-between gap-2 rounded-xl border border-dashed border-line py-0.5 pl-3 pr-1">
        <span className="text-[15px] text-text-soft">
          Free time · <span className="font-semibold text-text">{duration(row.to - row.from)}</span>
        </span>
        <button onClick={() => onFind(row.from, row.to)} className="min-h-11 px-2 text-[15px] font-semibold text-gold underline underline-offset-4">
          Find something
        </button>
      </li>
    )
  }
  const { item, clashWith } = row
  const s = stageById[item.stage_id!]
  const realClash = clashWith.filter((c) => !isKeptBoth(c.id, item.id))
  return (
    <li>
      <button
        onClick={() => onOpen(item.id)}
        className={`flex w-full items-center gap-3 rounded-xl bg-surface px-3 py-2 text-left ${realClash.length ? 'ring-1 ring-terracotta/70' : ''}`}
        style={{ borderLeft: `4px solid ${CAT_COLOR[item.category]}` }}
      >
        <span className="w-[74px] shrink-0 whitespace-nowrap leading-tight">
          <span className="block font-serif text-[16px] text-text">{timeIST(item.starts_at!).replace(' ', '\u2009')}</span>
          <span className="block text-[13px] text-text-muted">to {timeIST(item.ends_at!).replace(/\s?(AM|PM)$/, '')}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-serif text-[17px] leading-snug text-text">{item.title}</span>
          <span className="flex items-center gap-1.5 text-[13px] text-text-soft">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: s?.color }} />
            <span className="truncate">{s?.name}</span>
            {item.previous_starts_at && <span className="shrink-0 text-dusty">· was {timeIST(item.previous_starts_at)}</span>}
          </span>
          {realClash.length > 0 && (
            <span className="block truncate text-[13px] font-semibold text-terracotta">Clash with {realClash.map((c) => c.title).join(', ')} · tap to choose</span>
          )}
        </span>
      </button>
    </li>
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
        to={`/map?stage=${next.stage_id}`}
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
