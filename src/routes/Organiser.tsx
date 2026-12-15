import { Logo } from '../components/Logo'
import { useProgramme } from '../lib/useProgramme'

/** Laptop view for the organisers. Built out in Phase 4. */
export function Organiser() {
  const { items, source } = useProgramme()
  return (
    <main className="mx-auto min-h-dvh max-w-5xl px-8 py-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Logo size="sm" />
          <h1 className="text-[28px] text-text">Organiser dashboard</h1>
        </div>
        <span className="text-[13px] text-text-muted">Demo</span>
      </div>
      <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-6">
        <p className="text-[13px] font-semibold uppercase tracking-wider text-olive">Coming in phase 4</p>
        <p className="mt-2 text-[15px] text-text-soft">
          Live opens, previews, saves and shares; the most-saved acts; send an alert; move a set; reset the demo.
        </p>
        <p className="mt-4 text-[13px] text-text-muted">
          Programme: {items.length} items · source: {source}
        </p>
      </div>
    </main>
  )
}
