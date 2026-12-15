import { walkMinutes } from '../data/walk'
import type { ProgrammeItem } from './types'

const DAY_DATE = { 1: '2027-02-05', 2: '2027-02-06', 3: '2027-02-07' } as const

/** Minutes since midnight at the start of the festival day (so 01:30 the next morning = 1530). */
export function dayMinutes(iso: string, day: 1 | 2 | 3) {
  return Math.round((new Date(iso).getTime() - new Date(`${DAY_DATE[day]}T00:00:00+05:30`).getTime()) / 60000)
}

export function startMin(i: ProgrammeItem) {
  return dayMinutes(i.starts_at!, i.day!)
}
export function endMin(i: ProgrammeItem) {
  return dayMinutes(i.ends_at!, i.day!)
}

export const overlaps = (a: ProgrammeItem, b: ProgrammeItem) => startMin(a) < endMin(b) && startMin(b) < endMin(a)

/** "9 PM", "12:30 AM" from day-minutes. */
export function minLabel(m: number, withMinutes = true) {
  const h24 = Math.floor(m / 60) % 24
  const mm = m % 60
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  const ap = h24 < 12 ? 'AM' : 'PM'
  return withMinutes && mm ? `${h12}:${String(mm).padStart(2, '0')} ${ap}` : `${h12} ${ap}`
}

export type AgendaRow =
  | { kind: 'item'; item: ProgrammeItem; clashWith: ProgrammeItem[]; tight: boolean }
  | { kind: 'walk'; minutes: number; gap: number; tight: boolean }
  | { kind: 'free'; from: number; to: number }

/**
 * My plan for one day, in order, with what sits between picks:
 * a walk line (shown once, only when the stage changes), "Tight" when the gap is shorter than the walk,
 * "Clash" when picks overlap, and "Free time" when a gap is over 45 minutes.
 */
export function buildAgenda(picks: ProgrammeItem[]): AgendaRow[] {
  const sorted = [...picks].sort((a, b) => startMin(a) - startMin(b) || endMin(a) - endMin(b))
  const rows: AgendaRow[] = []
  sorted.forEach((item, i) => {
    const prev = sorted[i - 1]
    const clashWith = sorted.filter((o) => o.id !== item.id && overlaps(o, item))
    if (prev && !overlaps(prev, item)) {
      const gap = startMin(item) - endMin(prev)
      const walk = walkMinutes(prev.stage_id, item.stage_id)
      if (walk) rows.push({ kind: 'walk', minutes: walk, gap, tight: gap < walk })
      if (gap - walk > 45) rows.push({ kind: 'free', from: endMin(prev) + walk, to: startMin(item) })
    }
    const prevGap = prev && !overlaps(prev, item) ? startMin(item) - endMin(prev) : Infinity
    rows.push({ kind: 'item', item, clashWith, tight: prev ? prevGap < walkMinutes(prev.stage_id, item.stage_id) : false })
  })
  return rows
}

/**
 * Where you'd be walking from to reach `item`: the stage of your previous pick that day
 * (the one that ends last before this starts), else the entry gate.
 */
export function routeFrom(item: ProgrammeItem, items: ProgrammeItem[], plan: string[]): string {
  if (item.slot !== 'timed' || !item.day) return 'gate'
  const before = items
    .filter((i) => i.id !== item.id && i.slot === 'timed' && i.day === item.day && plan.includes(i.id) && startMin(i) < startMin(item))
    .sort((a, b) => endMin(a) - endMin(b))
    .at(-1)
  return before?.stage_id && before.stage_id !== item.stage_id ? before.stage_id : 'gate'
}
