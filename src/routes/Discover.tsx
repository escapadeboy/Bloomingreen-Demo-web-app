import { DataCheck } from '../components/DataCheck'
import { Placeholder } from '../components/Placeholder'
import { ScreenHeader } from '../components/ScreenHeader'
import { useProgramme } from '../lib/useProgramme'
import { CATEGORY_LABEL, type Category } from '../lib/types'

const CAT_ORDER: Category[] = ['music', 'workshop', 'experience', 'conversation']

export function Discover() {
  const { items } = useProgramme()
  return (
    <>
      <ScreenHeader title="Discover" />
      <Placeholder phase={1} title="Swipe to find your Bloom">
        Full-screen cards for every act and session. Swipe right to save, left to skip, and hear a 30-second preview of
        every Bloom and Bush Stage act.
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {CAT_ORDER.map((c) => (
            <li key={c} className="rounded-xl bg-surface-2 px-3 py-2 text-text">
              <span className="font-serif text-lg">{items.filter((i) => i.category === c).length}</span>{' '}
              <span className="text-[13px] text-text-muted">{CATEGORY_LABEL[c]}</span>
            </li>
          ))}
        </ul>
      </Placeholder>
      <DataCheck />
    </>
  )
}
