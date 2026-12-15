import type { ReactNode } from 'react'

/** Phase 0 stand-in for screens built in later phases. */
export function Placeholder({ phase, title, children }: { phase: number; title: string; children?: ReactNode }) {
  return (
    <div className="mx-5 mt-4 rounded-[var(--radius-card)] border border-olive/20 bg-paper-deep/60 p-5">
      <p className="text-[13px] font-semibold uppercase tracking-wider text-olive">Coming in phase {phase}</p>
      <h2 className="mt-1 text-xl text-ink">{title}</h2>
      {children && <div className="mt-3 text-[15px] text-ink-soft">{children}</div>}
    </div>
  )
}
