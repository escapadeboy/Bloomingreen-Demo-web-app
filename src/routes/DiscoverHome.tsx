import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router'
import { CAT_COLOR, CategoryGlyph, MUSIC } from '../components/ActCard'
import { LeafIcon } from '../components/icons'
import { Logo } from '../components/Logo'
import { NoticeBar } from '../components/NoticeBar'
import { DAY_LABEL, timeIST } from '../lib/format'
import { festivalDay, getNow } from '../lib/now'
import { usePlan } from '../lib/plan'
import { dayMinutes, endMin, startMin } from '../lib/schedule'
import type { Category, ProgrammeItem, Stage } from '../lib/types'
import { useProgramme } from '../lib/useProgramme'

/**
 * Discover, first screen: what's happening, in rows you scroll sideways. Tap any card to open
 * the swipe screen at that act. One button at the top starts swiping from the beginning.
 */
const MAX_PER_ROW = 14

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
    for (const stageId of ['bloom', 'bush']) {
      const list = open.filter((i) => i.category === 'music' && i.stage_id === stageId && i.slot === 'timed').sort(byTime)
      if (list.length) out.push({ id: stageId, title: stageById[stageId]?.name ?? stageId, note: 'Music', cat: 'music', items: list })
    }
    const soon = open.filter((i) => i.category === 'music' && i.slot === 'tba')
    if (soon.length) out.push({ id: 'soon', title: 'Coming at BiG 7.0', note: 'Time TBA', cat: 'music', items: soon })
    for (const [cat, title] of [['workshop', 'Workshops'], ['experience', 'Experiences'], ['conversation', 'Talks']] as const) {
      const list = open.filter((i) => i.category === cat)
      if (list.length) out.push({ id: cat, title, cat, items: list.sort(byTime) })
    }
    return out
  }, [items, plan, stageById])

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
          <div className="flex items-baseline justify-between px-5">
            <h2 className="font-serif text-[22px] font-semibold leading-tight text-text">
              {row.title}
              {row.note && <span className="ml-2 font-sans text-[13px] font-normal text-text-soft">{row.note}</span>}
            </h2>
          </div>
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
        : [item.day ? DAY_LABEL[item.day].slice(0, 5) : '', item.starts_at ? timeIST(item.starts_at) : ''].filter(Boolean).join(' · ')
  return (
    <button onClick={onOpen} className="block w-full text-left" aria-label={`${item.title}. ${when}${saved ? '. In your plan' : ''}`}>
      <span className="relative block h-[144px] w-[144px] overflow-hidden rounded-[var(--radius-card)] border border-line">
        {music ? (
          <img src={music.art} alt="" loading="lazy" draggable={false} className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center" style={{ background: `linear-gradient(150deg, ${color}44, #222B1C 75%) #161D13` }}>
            <CategoryGlyph category={item.category} color={color} />
          </span>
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
