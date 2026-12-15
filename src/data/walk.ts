/**
 * Walking minutes between stages. Estimated for the demo (30-acre site, ~4 km/h on forest paths);
 * Phase 3's map places the pins to match. Swap for real distances from the organisers.
 */
const W: Record<string, Record<string, number>> = {
  bloom: { bush: 6, prana: 8, maya: 9, leela: 7, aix: 5, after: 4 },
  bush: { prana: 10, maya: 11, leela: 9, aix: 7, after: 5 },
  prana: { maya: 3, leela: 5, aix: 6, after: 9 },
  maya: { leela: 4, aix: 6, after: 10 },
  leela: { aix: 4, after: 8 },
  aix: { after: 6 },
}

export function walkMinutes(a: string | null, b: string | null): number {
  if (!a || !b || a === b) return 0
  return W[a]?.[b] ?? W[b]?.[a] ?? 8
}
