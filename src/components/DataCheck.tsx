import { useProgramme } from '../lib/useProgramme'

const SOURCE_LABEL = { live: 'Live from Supabase', cache: 'Saved on this phone', bundled: 'Built-in copy' }

/** Small proof that the programme loaded, and from where. */
export function DataCheck() {
  const { items, stages, source } = useProgramme()
  const timed = items.filter((i) => i.slot === 'timed').length
  const allDay = items.filter((i) => i.slot === 'all_day').length
  const tba = items.filter((i) => i.slot === 'tba').length
  return (
    <p className="mx-5 mt-4 text-[13px] text-text-muted">
      {timed} sets across {stages.length} stages · {allDay} all-day · {tba} coming at BiG 7.0
      <br />
      <span className="inline-flex items-center gap-1.5">
        <span className={`h-2 w-2 rounded-full ${source === 'live' ? 'bg-olive' : 'bg-gold'}`} />
        {SOURCE_LABEL[source]}
      </span>
    </p>
  )
}
