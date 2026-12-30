import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router'
import { CompactCard, FeatureCard, MediumCard, SquareCard, WideCard } from '../components/DiscoverCards'
import { LeafIcon } from '../components/icons'
import { Logo } from '../components/Logo'
import { NoticeBar } from '../components/NoticeBar'
import { dayColumns, featuredAct } from '../lib/dayPattern'
import { DAY_LABEL } from '../lib/format'
import { festivalDay, getNow } from '../lib/now'
import { usePlan } from '../lib/plan'
import { dayMinutes, endMin, startMin } from '../lib/schedule'
import type { Category, ProgrammeItem, Stage } from '../lib/types'
import { useProgramme } from '../lib/useProgramme'
import { useStopPreviewOnLeave } from '../lib/usePreview'

/**
 * Discover, first screen: your picks as shortcuts, one featured act, then rows you scroll sideways.
 * The music rows repeat columns of 1, 2 and 4 cards, sized by the festival's own posters.
 * Tap any card to open the swipe screen at that act.
 */
const MAX_PER_ROW = 24
const MAX_SHORTCUTS = 6
const DAY_NAME = { 1: 'Friday', 2: 'Saturday', 3: 'Sunday' } as const

type Kind = 'day' | 'large' | 'wide' | 'square'
type Row = { id: string; title: string; note?: string; cat: Category; kind: Kind; items: ProgrammeItem[] }
const COLUMN_WIDTH = { 1: 'w-[200px]', 2: 'w-[120px]', 4: 'w-[216px]' } as const
const ROW_WIDTH = { large: 'w-[200px]', wide: 'w-[264px]', square: 'w-[144px]' } as const

const byTime = (a: ProgrammeItem, b: ProgrammeItem) => (a.day ?? 9) - (b.day ?? 9) || (a.starts_at ?? '').localeCompare(b.starts_at ?? '')

export function DiscoverHome() {
  const { items, stages } = useProgramme()
  useStopPreviewOnLeave()
  const plan = usePlan()
  const navigate = useNavigate()
  const stageById = useMemo(() => Object.fromEntries(stages.map((s) => [s.id, s])) as Record<string, Stage>, [stages])

  const { picks, feature, rows } = useMemo(() => {
    const open = items.filter((i) => !i.cancelled)
    const out: Row[] = []
    const picks = plan.map((id) => open.find((i) => i.id === id)).filter((i): i is ProgrammeItem => !!i).sort(byTime)

    const now = getNow()
    const today = festivalDay(now)
    if (today) {
      const m = dayMinutes(now.toISOString(), today)
      const live = open.filter((i) => i.slot === 'timed' && i.day === today && startMin(i) <= m && m < endMin(i))
      if (live.length) out.push({ id: 'live', title: 'On now', cat: 'music', kind: 'large', items: live })
    }
    // By day, not by stage: the days are official, the stages are still samples.
    for (const day of [1, 2, 3] as const) {
      const list = open.filter((i) => i.category === 'music' && i.day === day && i.slot === 'timed').sort(byTime)
      if (list.length) out.push({ id: `day-${day}`, title: DAY_NAME[day], note: `${DAY_LABEL[day].slice(4)} · Music`, cat: 'music', kind: 'day', items: list })
    }
    const soon = open.filter((i) => i.category === 'music' && i.slot === 'tba')
    if (soon.length) out.push({ id: 'soon', title: 'Coming at BiG 7.0', note: 'Time TBA', cat: 'music', kind: 'square', items: soon })
    for (const [cat, title] of [['workshop', 'Workshops'], ['experience', 'Experiences'], ['conversation', 'Talks']] as const) {
      const list = open.filter((i) => i.category === cat)
      if (list.length) out.push({ id: cat, title, cat, kind: cat === 'experience' ? 'square' : 'wide', items: list.sort(byTime) })
    }
    return { picks, feature: featuredAct(open, now, today), rows: out }
  }, [items, plan])

  const open = (cat: Category, id?: string) => navigate(`/discover/swipe?cat=${cat}${id ? `&at=${encodeURIComponent(id)}` : ''}`)

  const card = (i: ProgrammeItem) => ({ item: i, stage: stageById[i.stage_id ?? ''], saved: plan.includes(i.id), onOpen: () => open(i.category, i.id) })
  const swipe = (
    <button onClick={() => open('music')} className="flex min-h-12 w-full items-center justify-between bg-gold px-4 text-left text-[15px] font-semibold text-ink -outline-offset-4 focus-visible:outline-ink">
      Swipe through the lineup
      <span aria-hidden className="text-[22px]">›</span>
    </button>
  )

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

      {picks.length > 0 && (
        <ul aria-label="Your picks" className="mt-2 grid grid-cols-2 gap-2 px-5">
          {picks.slice(0, MAX_SHORTCUTS).map((i) => (
            <li key={i.id} className="min-w-0">
              <CompactCard {...card(i)} shortcut />
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 px-5">{feature ? <FeatureCard {...card(feature)}>{swipe}</FeatureCard> : <div className="overflow-hidden rounded-2xl">{swipe}</div>}</div>

      {rows.map((row) => (
        <section key={row.id} aria-label={row.title} className="mt-6">
          <h2 className="px-5">
            <button
              onClick={() => open(row.cat)}
              className="-my-1.5 flex min-h-11 w-full items-center gap-1 text-left"
              aria-label={`${row.title}. See all and swipe through`}
            >
              <span className="font-serif text-[22px] font-semibold leading-tight text-text">{row.title}</span>
              {row.note && <span className="ml-1 text-[13px] font-normal text-text-soft">{row.note}</span>}
              <svg viewBox="0 0 24 24" className="ml-auto h-6 w-6 shrink-0 text-text-soft" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </h2>
          <ul className="mt-3 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [touch-action:pan-x_pan-y]">
            {row.kind === 'day'
              ? dayColumns(row.items, feature?.id).map(({ size, items: column }) => (
                  <li key={column[0].id} className={`shrink-0 snap-start ${COLUMN_WIDTH[size]}`}>
                    {size === 1 ? (
                      <SquareCard {...card(column[0])} />
                    ) : (
                      <ul className="flex flex-col gap-2">
                        {column.map((i) => (
                          <li key={i.id}>{size === 2 ? <MediumCard {...card(i)} /> : <CompactCard {...card(i)} />}</li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))
              : row.items.slice(0, MAX_PER_ROW).map((i) => (
                  <li key={i.id} className={`shrink-0 snap-start ${ROW_WIDTH[row.kind as Exclude<Kind, 'day'>]}`}>
                    {row.kind === 'wide' ? <WideCard {...card(i)} /> : <SquareCard {...card(i)} size={row.kind === 'large' ? 200 : 144} showTime />}
                  </li>
                ))}
            {row.kind !== 'day' && row.items.length > MAX_PER_ROW && (
              <li className="w-[144px] shrink-0 snap-start">
                <button
                  onClick={() => open(row.cat)}
                  className="flex h-[132px] w-full flex-col items-center justify-center rounded-[var(--radius-card)] border border-line bg-[#222B1C] text-[15px] font-semibold text-text"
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
