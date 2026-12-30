import { MUSIC } from '../components/ActCard'
import { POSTER_LARGE } from '../data/posterNames'
import type { ProgrammeItem } from './types'

export type Column = { size: 1 | 2 | 4; items: ProgrammeItem[] }

/** Acts left after the full rounds of seven, as whole columns, so a row never ends with a gap. */
const TAIL: Column['size'][][] = [[], [1], [2], [1, 2], [4], [1, 4], [2, 4]]

/**
 * One day's acts as columns of 1, 2 and 4 cards, repeating. Names printed large on the posters
 * fill the ones and twos first, the rest fill the fours; when either runs out the other steps in.
 * Acts with a cover go first. `featured` is already at the top of the page, so it goes after the
 * other large names and doesn't lead its own row.
 */
export function dayColumns(items: ProgrammeItem[], featured?: string): Column[] {
  const rank = (i: ProgrammeItem) => (MUSIC[i.id] ? 0 : 1) + (i.id === featured ? 2 : 0)
  const sorted = [...items].sort((a, b) => rank(a) - rank(b))
  const large = sorted.filter((i) => POSTER_LARGE.has(i.id))
  const small = sorted.filter((i) => !POSTER_LARGE.has(i.id))
  const rounds = Array.from({ length: Math.floor(items.length / 7) }, () => [1, 2, 4] as const).flat()
  return [...rounds, ...TAIL[items.length % 7]].map((size) => {
    const [first, second] = size === 4 ? [small, large] : [large, small]
    const own = first.splice(0, size)
    return { size, items: [...own, ...second.splice(0, size - own.length)] }
  })
}

/** The act at the top of Discover: a large poster name with a preview, a new one each day (IST). */
export function featuredAct(items: ProgrammeItem[], now: Date, today: number | null): ProgrammeItem | undefined {
  const pool = items.filter((i) => POSTER_LARGE.has(i.id) && MUSIC[i.id] && !i.cancelled && (i.day ?? 0) >= (today ?? 0)).sort((a, b) => a.id.localeCompare(b.id))
  const date = Math.floor((now.getTime() + 5.5 * 3600_000) / 86_400_000)
  return pool[date % pool.length]
}
