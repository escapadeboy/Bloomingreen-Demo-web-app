import { DAY_LABEL, startLabel } from '../lib/format'
import type { Friend } from '../lib/friends'
import { usePlan } from '../lib/plan'
import { startMin } from '../lib/schedule'
import { useProgramme } from '../lib/useProgramme'
import { CAT_COLOR } from './ActCard'
import { BadgeStack } from './PersonBadge'
import { CheckIcon } from './icons'

/** Someone's picks by day, to read before joining or copying. A tick marks the ones already in my plan. */
export function PlanList({ ids, badges }: { ids: string[]; badges?: (id: string) => Friend[] }) {
  const { items, stages } = useProgramme()
  const mine = usePlan()
  const picks = items.filter((i) => ids.includes(i.id))
  const stageName = Object.fromEntries(stages.map((s) => [s.id, s.name]))
  const byDay = ([1, 2, 3] as const).map((d) => ({
    day: d,
    list: picks.filter((i) => i.slot === 'timed' && i.day === d).sort((a, b) => startMin(a) - startMin(b)),
  }))
  const other = picks.filter((i) => i.slot !== 'timed')
  return (
    <>
      {byDay.map(
        ({ day, list }) =>
          list.length > 0 && (
            <section key={day} className="mt-6">
              <h2 className="font-sans text-[13px] font-semibold uppercase tracking-wider text-text-muted">{DAY_LABEL[day]}</h2>
              <ul className="mt-2 space-y-1.5">
                {list.map((i) => (
                  <li key={i.id} className="flex items-center gap-3 rounded-xl bg-surface px-3 py-2.5">
                    <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: CAT_COLOR[i.category] }} />
                    <span className="w-16 shrink-0 text-[13px] text-text-soft">{startLabel(i)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16px] font-semibold">{i.title}</span>
                      <span className="block text-[13px] text-text-soft">{stageName[i.stage_id!]}</span>
                    </span>
                    {badges && <BadgeStack people={badges(i.id)} size={20} />}
                    {mine.includes(i.id) && <CheckIcon className="h-4 w-4 shrink-0 text-gold" />}
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
      {other.length > 0 && <p className="mt-6 text-[14px] text-text-soft">Also: {other.map((i) => i.title).join(', ')}</p>}
    </>
  )
}
