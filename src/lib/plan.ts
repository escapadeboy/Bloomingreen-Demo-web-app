import { useSyncExternalStore } from 'react'
import { logEvent } from './events'
import { ensureAnonymousUser, supabase } from './supabase'

/**
 * My plan: saved item ids. Kept on the phone first (works offline), then synced to the
 * `picks` table so the organiser dashboard can count saves.
 */
const KEY = 'bloom.plan.v1'
const listeners = new Set<() => void>()

function read(): string[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]')
  } catch {
    return []
  }
}
let current: string[] = read()

function write(next: string[]) {
  current = next
  localStorage.setItem(KEY, JSON.stringify(next))
  listeners.forEach((l) => l())
}

export function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const getPlan = () => current

export function usePlan() {
  return useSyncExternalStore(subscribe, getPlan)
}

export const isSaved = (id: string) => current.includes(id)

export function savePick(id: string, source = 'discover') {
  if (isSaved(id)) return
  write([...current, id])
  void logEvent('save', id, source)
  void syncPick(id, true)
}

export function removePick(id: string, source = 'discover') {
  if (!isSaved(id)) return
  write(current.filter((x) => x !== id))
  void logEvent('unsave', id, source)
  void syncPick(id, false)
}

async function syncPick(id: string, add: boolean) {
  if (!supabase) return
  const userId = await ensureAnonymousUser()
  if (!userId) return
  const res = add
    ? await supabase.from('picks').upsert({ user_id: userId, item_id: id }, { onConflict: 'user_id,item_id', ignoreDuplicates: true })
    : await supabase.from('picks').delete().eq('user_id', userId).eq('item_id', id)
  if (res.error) console.warn('[bloom] pick not synced:', res.error.message)
}

/** Push any picks saved while offline (runs on load and when the phone comes back online). */
export async function syncAllPicks() {
  if (!supabase || !current.length) return
  const userId = await ensureAnonymousUser()
  if (!userId) return
  await supabase
    .from('picks')
    .upsert(current.map((item_id) => ({ user_id: userId, item_id })), { onConflict: 'user_id,item_id', ignoreDuplicates: true })
}
