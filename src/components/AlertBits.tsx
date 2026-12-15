import type { AlertKind } from '../lib/alerts'
import { timeIST } from '../lib/format'

export const ALERT_COLOR: Record<AlertKind, string> = {
  info: '#A9B96C',
  change: '#E08462',
  weather: '#93B4CF',
  safety: '#D4B06A',
}

export const ALERT_LABEL: Record<AlertKind, string> = {
  info: 'News',
  change: 'Set change',
  weather: 'Weather',
  safety: 'Safety',
}

export function AlertGlyph({ kind, className = 'h-5 w-5' }: { kind: AlertKind; className?: string }) {
  const p = { fill: 'none', stroke: '#161D13', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      {kind === 'change' && (
        <g {...p}>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 7.5V12l3 2" />
        </g>
      )}
      {kind === 'weather' && (
        <g {...p}>
          <path d="M7 15a4 4 0 0 1 .5-8 5 5 0 0 1 9.5 1.5A3.5 3.5 0 0 1 17 15z" />
          <path d="M9 18l-1 2.5M13 18l-1 2.5M17 18l-1 2.5" />
        </g>
      )}
      {kind === 'safety' && (
        <g {...p}>
          <path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z" />
          <path d="M12 8v5M12 16.5v.5" />
        </g>
      )}
      {kind === 'info' && <path d="M20 4C10 4 4 9 4 16c0 1.4.3 2.7.8 4C7 13 11 9.5 16 8c-4 2.5-7 6.5-8.6 12 7.5-.5 12.6-6.5 12.6-16z" fill="#161D13" />}
    </svg>
  )
}

export function ago(iso: string, now = Date.now()) {
  const m = Math.round((now - new Date(iso).getTime()) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  if (m < 60 * 12) return `${Math.round(m / 60)} h ago`
  return timeIST(iso)
}
