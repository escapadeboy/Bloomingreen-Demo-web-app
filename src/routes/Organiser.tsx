import { DemoPill } from '../components/DemoPill'
import { useProgramme } from '../lib/useProgramme'

/** Laptop view for the organisers. Built out in Phase 4. */
export function Organiser() {
  const { items, source } = useProgramme()
  return (
    <main className="mx-auto min-h-dvh max-w-5xl px-8 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-[32px] text-olive-deep">Organiser dashboard</h1>
        <DemoPill />
      </div>
      <div className="mt-6 rounded-[var(--radius-card)] border border-olive/20 bg-paper-deep/60 p-6">
        <p className="text-[13px] font-semibold uppercase tracking-wider text-olive">Coming in phase 4</p>
        <p className="mt-2 text-[15px] text-ink-soft">
          Live opens, previews, saves and shares; the most-saved acts; send an alert; move a set; reset the demo.
        </p>
        <p className="mt-4 text-[13px] text-ink-soft">
          Programme: {items.length} items · source: {source}
        </p>
      </div>
    </main>
  )
}
