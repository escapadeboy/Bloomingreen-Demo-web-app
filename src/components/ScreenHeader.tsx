import type { ReactNode } from 'react'
import { Logo } from './Logo'

/** Logo in place of a page title. The section name stays for screen readers; the tab bar shows it visually. */
export function ScreenHeader({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 border-b border-line/60 bg-bg/95 px-5 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur-sm">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <Logo size="sm" />
        {right}
      </div>
      <h1 className="sr-only">{title}</h1>
    </header>
  )
}
