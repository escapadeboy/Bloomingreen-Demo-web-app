import { Placeholder } from '../components/Placeholder'
import { ScreenHeader } from '../components/ScreenHeader'
import { useProgramme } from '../lib/useProgramme'

export function MapScreen() {
  const { stages } = useProgramme()
  return (
    <>
      <ScreenHeader title="Map" />
      <Placeholder phase={3} title="Thirty acres, in your pocket">
        An illustrated site map with every stage, water, food, first aid and toilets. It opens full screen and works in
        airplane mode.
        <ul className="mt-3 flex flex-wrap gap-2">
          {stages.map((s) => (
            <li key={s.id} className="flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-[13px] text-text">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
              {s.name}
            </li>
          ))}
        </ul>
      </Placeholder>
    </>
  )
}
