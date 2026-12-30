import planIds from '../data/plan-ids.json'
import { supabase } from './supabase'

/* Links sent before "Plan with friends" (/p/…). New ones are /g/… (see friends.ts); these keep opening. */

/** Short, stable plan codes: each saved id becomes its position in an append-only id list, in base 36. */
const IDS = planIds as string[]

export function decodePlan(code: string): string[] {
  return code
    .split('-')
    .map((s) => IDS[parseInt(s, 36)])
    .filter(Boolean)
}

/* ---------- Live share links ----------
 * /p/<8-letter code> points at the person, not a snapshot: whoever opens it sees
 * their plan as it is now. Old links (numbers and dashes) still open as before.
 */

export const isLiveCode = (code: string) => /^[a-z2-9]{8}$/.test(code)

/** The ids in someone's live plan, or null if the code is unknown or we're offline. */
export async function fetchSharedPlan(code: string): Promise<string[] | null> {
  if (!supabase) return null
  const { data, error } = await supabase.rpc('shared_plan', { p_code: code })
  return error || data == null ? null : (data as string[])
}
