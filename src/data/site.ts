/**
 * Illustrated site plan for the demo (Terrea, ~30 acres). Positions are in map units on a
 * 1000 × 1400 canvas and are NOT surveyed: they are a plausible layout until the organisers
 * share the real plan. Walking minutes (walk.ts) are derived from these positions.
 */
export const MAP_W = 1000
export const MAP_H = 1400
/** Map units per minute of walking on forest paths (~4 km/h, with detours). */
export const UNITS_PER_MIN = 70

export type Point = { x: number; y: number }

export const STAGE_POS: Record<string, Point> = {
  bloom: { x: 520, y: 560 },
  bush: { x: 290, y: 960 },
  prana: { x: 780, y: 260 },
  maya: { x: 820, y: 470 },
  leela: { x: 690, y: 760 },
  aix: { x: 560, y: 1010 },
  ambient: { x: 260, y: 640 },
}

export const GATE: Point = { x: 500, y: 1300 }

export type AmenityKind = 'food' | 'water' | 'firstaid' | 'toilets' | 'parking' | 'gate' | 'isle'

export type Amenity = { id: string; kind: AmenityKind; label: string; x: number; y: number }

export const AMENITIES: Amenity[] = [
  { id: 'gate', kind: 'gate', label: 'Entry gate', ...GATE },
  { id: 'parking', kind: 'parking', label: 'Parking', x: 210, y: 1300 },
  { id: 'isle', kind: 'isle', label: 'The Isle', x: 175, y: 300 },
  { id: 'food-court', kind: 'food', label: 'Food court', x: 770, y: 1080 },
  { id: 'food-grove', kind: 'food', label: 'Grove kitchens', x: 400, y: 790 },
  { id: 'food-cafe', kind: 'food', label: 'Lakeside café', x: 360, y: 380 },
  { id: 'water-1', kind: 'water', label: 'Water refill', x: 640, y: 390 },
  { id: 'water-2', kind: 'water', label: 'Water refill', x: 420, y: 1120 },
  { id: 'water-3', kind: 'water', label: 'Water refill', x: 850, y: 880 },
  { id: 'water-4', kind: 'water', label: 'Water refill', x: 300, y: 500 },
  { id: 'aid-1', kind: 'firstaid', label: 'First aid', x: 620, y: 1190 },
  { id: 'aid-2', kind: 'firstaid', label: 'First aid', x: 450, y: 330 },
  { id: 'wc-1', kind: 'toilets', label: 'Toilets', x: 890, y: 640 },
  { id: 'wc-2', kind: 'toilets', label: 'Toilets', x: 170, y: 860 },
  { id: 'wc-3', kind: 'toilets', label: 'Toilets', x: 700, y: 1200 },
  { id: 'wc-4', kind: 'toilets', label: 'Toilets', x: 620, y: 170 },
]

export function placeOf(id: string | null | undefined): Point | null {
  if (!id) return null
  if (id === 'gate') return GATE
  return STAGE_POS[id] ?? null
}
