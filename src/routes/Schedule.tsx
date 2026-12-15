import { DataCheck } from '../components/DataCheck'
import { Placeholder } from '../components/Placeholder'
import { ScreenHeader } from '../components/ScreenHeader'
import { useProgramme } from '../lib/useProgramme'
import { FESTIVAL_DAYS } from '../lib/types'

export function Schedule() {
  const { items } = useProgramme()
  return (
    <>
      <ScreenHeader title="Schedule" />
      <Placeholder phase={2} title="The whole programme, or just your plan">
        One day toggle and an All / My plan switch, with clashes, walking time and free time between your picks.
        <ul className="mt-3 grid grid-cols-3 gap-2">
          {FESTIVAL_DAYS.map((d) => (
            <li key={d.day} className="rounded-xl bg-surface-2 px-3 py-2 text-center">
              <span className="block font-serif text-lg text-text">
                {items.filter((i) => i.day === d.day && i.slot === 'timed').length}
              </span>
              <span className="text-[13px] text-text-muted">{d.short} Feb</span>
            </li>
          ))}
        </ul>
      </Placeholder>
      <DataCheck />
    </>
  )
}
