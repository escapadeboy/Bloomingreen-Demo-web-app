import { UNITS_PER_MIN, placeOf } from './site'

/**
 * Walking minutes between two places (stage ids or 'gate'), from the illustrated map.
 * Estimates for the demo; swap for real distances from the organisers.
 */
export function walkMinutes(a: string | null, b: string | null): number {
  if (!a || !b || a === b) return 0
  const p = placeOf(a)
  const q = placeOf(b)
  if (!p || !q) return 8
  return Math.max(2, Math.round(Math.hypot(p.x - q.x, p.y - q.y) / UNITS_PER_MIN))
}
