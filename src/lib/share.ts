import snapshot from '../data/programme.snapshot.json'
import { ensureAnonymousUser, supabase } from './supabase'
import { syncAllPicks } from './plan'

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

/* ---------- Live share links ----------
 * /p/<8-letter code> points at the person, not a snapshot: whoever opens it sees
 * their plan as it is now. Old links (numbers and dashes) still open as before.
 */

export const isLiveCode = (code: string) => /^[a-z2-9]{8}$/.test(code)

/** My share code, created once on the server. Null when offline. */
export async function myShareCode(): Promise<string | null> {
  if (!supabase) return null
  if (!(await ensureAnonymousUser())) return null
  await syncAllPicks()
  const { data, error } = await supabase.rpc('share_my_plan')
  return error ? null : (data as string)
}

/** The ids in someone's live plan, or null if the code is unknown or we're offline. */
export async function fetchSharedPlan(code: string): Promise<string[] | null> {
  if (!supabase) return null
  const { data, error } = await supabase.rpc('shared_plan', { p_code: code })
  return error || data == null ? null : (data as string[])
}
