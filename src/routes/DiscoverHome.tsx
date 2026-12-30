import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router'
import { CAT_COLOR, MUSIC } from '../components/ActCard'
import { LeafIcon } from '../components/icons'
import { Logo } from '../components/Logo'
import { NoticeBar } from '../components/NoticeBar'
import { DAY_LABEL, startLabel } from '../lib/format'
import { festivalDay, getNow } from '../lib/now'
import { usePlan } from '../lib/plan'
import { dayMinutes, endMin, startMin } from '../lib/schedule'
import type { Category, ProgrammeItem, Stage } from '../lib/types'
import { useProgramme } from '../lib/useProgramme'

/**
 * Discover, first screen: what's happening, in rows you scroll sideways. Tap any card to open
 * the swipe screen at that act. One button at the top starts swiping from the beginning.
 */
const MAX_PER_ROW = 24
const DAY_NAME = { 1: 'Friday', 2: 'Saturday', 3: 'Sunday' } as const

type Row = { id: string; title: string; note?: string; cat: Category; items: ProgrammeItem[] }

const byTime = (a: ProgrammeItem, b: ProgrammeItem) => (a.day ?? 9) - (b.day ?? 9) || (a.starts_at ?? '').localeCompare(b.starts_at ?? '')

export function DiscoverHome() {
  const { items, stages } = useProgramme()
  const plan = usePlan()
  const navigate = useNavigate()
  const stageById = useMemo(() => Object.fromEntries(stages.map((s) => [s.id, s])) as Record<string, Stage>, [stages])

  const rows = useMemo(() => {
    const open = items.filter((i) => !i.cancelled)
    const out: Row[] = []
    const picks = plan.map((id) => open.find((i) => i.id === id)).filter((i): i is ProgrammeItem => !!i)
    if (picks.length) out.push({ id: 'picks', title: 'Your picks', cat: 'music', items: picks.sort(byTime) })

    const now = getNow()
    const today = festivalDay(now)
    if (today) {
      const m = dayMinutes(now.toISOString(), today)
      const live = open.filter((i) => i.slot === 'timed' && i.day === today && startMin(i) <= m && m < endMin(i))
      if (live.length) out.push({ id: 'live', title: 'On now', cat: 'music', items: live })
    }
    // By day, not by stage: the days are official, the stages are still samples.
    for (const day of [1, 2, 3] as const) {
      const list = open.filter((i) => i.category === 'music' && i.day === day && i.slot === 'timed').sort(byTime)
      if (list.length) out.push({ id: `day-${day}`, title: DAY_NAME[day], note: `${DAY_LABEL[day].slice(4)} · Music`, cat: 'music', items: list })
    }
    const soon = open.filter((i) => i.category === 'music' && i.slot === 'tba')
    if (soon.length) out.push({ id: 'soon', title: 'Coming at BiG 7.0', note: 'Time TBA', cat: 'music', items: soon })
    for (const [cat, title] of [['workshop', 'Workshops'], ['experience', 'Experiences'], ['conversation', 'Talks']] as const) {
      const list = open.filter((i) => i.category === cat)
      if (list.length) out.push({ id: cat, title, cat, items: list.sort(byTime) })
    }
    return out
  }, [items, plan])

  const open = (cat: Category, id?: string) => navigate(`/discover/swipe?cat=${cat}${id ? `&at=${encodeURIComponent(id)}` : ''}`)

  return (
    <div className="min-h-[calc(100dvh-3.5rem-env(safe-area-inset-bottom))] pb-8">
      <header className="px-5 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <h1 className="sr-only">Discover</h1>
        <NoticeBar className="mb-2" />
        <div className="flex min-h-11 items-center justify-between">
          <Logo size="sm" />
          <Link
            to="/schedule"
            className="flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[15px] font-semibold text-gold"
            aria-label={`${plan.length} ${plan.length === 1 ? 'pick' : 'picks'}. See my plan`}
          >
            <LeafIcon className="h-4 w-4" />
            {plan.length} {plan.length === 1 ? 'pick' : 'picks'}
          </Link>
        </div>
      </header>

      <button
        onClick={() => open('music')}
        className="mx-5 mt-3 flex min-h-14 w-[calc(100%-2.5rem)] items-center justify-between gap-3 rounded-2xl border border-gold/40 bg-[#262719] px-4 py-2.5 text-left"
      >
        <span>
          <span className="block font-serif text-[18px] font-semibold text-text">Swipe through the lineup</span>
          <span className="block text-[13px] text-text-soft">Hear a 30-second preview of each act</span>
        </span>
        <span aria-hidden className="text-[22px] text-gold">›</span>
      </button>

      {rows.map((row) => (
        <section key={row.id} aria-label={row.title} className="mt-6">
          <h2 className="px-5">
            <button
              onClick={() => (row.id === 'picks' ? navigate('/schedule') : open(row.cat))}
              className="-my-1.5 flex min-h-11 w-full items-center gap-1 text-left"
              aria-label={row.id === 'picks' ? 'Your picks. Open my plan' : `${row.title}. See all and swipe through`}
            >
              <span className="font-serif text-[22px] font-semibold leading-tight text-text">{row.title}</span>
              {row.note && <span className="ml-1 text-[13px] font-normal text-text-soft">{row.note}</span>}
              <svg viewBox="0 0 24 24" className="ml-auto h-6 w-6 shrink-0 text-text-soft" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </h2>
          <ul className="mt-3 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [touch-action:pan-x_pan-y]">
            {row.items.slice(0, MAX_PER_ROW).map((i) => (
              <li key={i.id} className="w-[144px] shrink-0 snap-start">
                <ActTile item={i} stage={stageById[i.stage_id ?? '']} saved={plan.includes(i.id)} onOpen={() => open(i.category, i.id)} />
              </li>
            ))}
            {row.items.length > MAX_PER_ROW && (
              <li className="w-[144px] shrink-0 snap-start">
                <button
                  onClick={() => open(row.cat)}
                  className="flex h-[144px] w-full flex-col items-center justify-center rounded-[var(--radius-card)] border border-line bg-[#222B1C] text-[15px] font-semibold text-text"
                >
                  See all {row.items.length}
                  <span className="mt-1 text-[13px] font-normal text-text-soft">swipe through</span>
                </button>
              </li>
            )}
            <li aria-hidden className="w-2 shrink-0" />
          </ul>
        </section>
      ))}
    </div>
  )
}

function ActTile({ item, stage, saved, onOpen }: { item: ProgrammeItem; stage?: Stage; saved: boolean; onOpen: () => void }) {
  const music = MUSIC[item.id]
  const color = stage?.color ?? CAT_COLOR[item.category]
  const when =
    item.slot === 'tba'
      ? 'Time TBA'
      : item.slot === 'all_day'
        ? 'All day'
        : [item.day ? DAY_LABEL[item.day].slice(0, 5) : '', item.starts_at ? startLabel(item) : ''].filter(Boolean).join(' · ')
  return (
    <button onClick={onOpen} className="block w-full text-left" aria-label={`${item.title}. ${when}${saved ? '. In your plan' : ''}`}>
      <span className="relative block h-[144px] w-[144px] overflow-hidden rounded-[var(--radius-card)] border border-line">
        {music ? (
          <img src={music.art} alt="" loading="lazy" draggable={false} className="h-full w-full object-cover" />
        ) : (
          <TileArt item={item} color={color} />
        )}
        {saved && (
          <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-gold text-ink">
            <LeafIcon className="h-4 w-4" />
          </span>
        )}
      </span>
      <span className="mt-2 block line-clamp-2 text-[15px] font-semibold leading-snug text-text">{item.title}</span>
      <span className="block truncate text-[13px] text-text-soft">{when}</span>
    </button>
  )
}

/** Cover for acts with no album art: drawn in code, a different motif per category, offset per act. */
function TileArt({ item, color }: { item: ProgrammeItem; color: string }) {
  let h = 0
  for (const ch of item.id + item.title) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const a = h % 100
  const b = (h >> 7) % 100
  const n = 4 + ((h >> 13) % 4)
  const ink = '#161D13'
  let art
  if (item.category === 'music') {
    // Sound rings, off-centre.
    const cx = 60 + a * 0.8
    const cy = 60 + b * 0.6
    art = (
      <>
        {Array.from({ length: n + 1 }, (_, i) => (
          <circle key={i} cx={cx} cy={cy} r={16 + i * 20} fill="none" stroke={ink} strokeOpacity={0.5 - i * 0.05} strokeWidth={i % 2 ? 1.2 : 3} />
        ))}
        <circle cx={cx} cy={cy} r={8} fill="#EFE6D2" fillOpacity={0.9} />
      </>
    )
  } else if (item.category === 'workshop') {
    // Petals fanning from a point: hands making something.
    const cx = 70 + a * 0.6
    const cy = 150 + (b % 30)
    art = (
      <>
        {Array.from({ length: n + 3 }, (_, i) => {
          const ang = -160 + (i * 140) / (n + 2)
          return <ellipse key={i} cx={cx} cy={cy - 52} rx={11} ry={52} fill={ink} fillOpacity={0.22 + (i % 2) * 0.12} transform={`rotate(${ang + 90} ${cx} ${cy})`} />
        })}
        <circle cx={cx} cy={cy} r={7} fill="#EFE6D2" fillOpacity={0.9} />
      </>
    )
  } else if (item.category === 'experience') {
    // A crescent and a scatter of lights.
    const cx = 60 + a
    const cy = 60 + b * 0.5
    art = (
      <>
        <circle cx={cx} cy={cy} r={34} fill="#EFE6D2" fillOpacity={0.88} />
        <circle cx={cx + 14} cy={cy - 6} r={32} fill={color} />
        {Array.from({ length: 9 }, (_, i) => (
          <circle key={i} cx={(h >> i) % 190 + 5} cy={((h >> (i + 3)) * 7) % 190 + 5} r={1.6 + (i % 3)} fill="#EFE6D2" fillOpacity={0.55} />
        ))}
      </>
    )
  } else {
    // Talks: layered waves, like voices.
    art = (
      <>
        {Array.from({ length: n }, (_, i) => {
          const y = 60 + i * 30 + (a % 14)
          return <path key={i} d={`M-10 ${y} q 30 ${-18 - (b % 12)} 60 0 t 60 0 t 60 0 t 60 0`} fill="none" stroke={ink} strokeOpacity={0.5 - i * 0.07} strokeWidth={i % 2 ? 1.4 : 3.2} />
        })}
        <circle cx={150 - (a % 40)} cy={50 + (b % 30)} r={9} fill="#EFE6D2" fillOpacity={0.9} />
      </>
    )
  }
  return (
    <span aria-hidden className="relative block h-full w-full" style={{ background: `linear-gradient(155deg, ${color}, #2A2418 88%)` }}>
      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice">
        {art}
      </svg>
    </span>
  )
}
