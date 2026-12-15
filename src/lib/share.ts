import snapshot from '../data/programme.snapshot.json'

/** Short, stable plan codes: each saved id becomes its position in the sorted id list, in base 36. */
const IDS = (snapshot.items as { id: string }[]).map((i) => i.id).sort()

export function encodePlan(ids: string[]) {
  return ids
    .map((id) => IDS.indexOf(id))
    .filter((n) => n >= 0)
    .sort((a, b) => a - b)
    .map((n) => n.toString(36))
    .join('-')
}

export function decodePlan(code: string): string[] {
  return code
    .split('-')
    .map((s) => IDS[parseInt(s, 36)])
    .filter(Boolean)
}
