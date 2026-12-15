import type { ReactNode } from 'react'
import { DemoPill } from './DemoPill'

export function ScreenHeader({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 bg-paper/95 px-5 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur-sm">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[28px] leading-tight text-ink">{title}</h1>
        {right}
      </div>
      <DemoPill className="mt-2" />
    </header>
  )
}
