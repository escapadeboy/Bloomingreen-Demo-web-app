import { useSyncExternalStore } from 'react'
import { logEvent } from './events'
import { ensureAnonymousUser, supabase } from './supabase'
import snapshot from '../data/programme.snapshot.json'

const TITLE: Record<string, string> = Object.fromEntries((snapshot.items as { id: string; title: string }[]).map((i) => [i.id, i.title]))
const title = (id: string) => TITLE[id] ?? 'that'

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

/** Where "View in plan" goes: My plan, on the item's day, scrolled to the item and lit up. */
export const planLink = (item: { id: string; day: number | null; slot: string }) =>
  item.slot === 'timed' && item.day ? `/schedule?day=${item.day}&view=mine&focus=${encodeURIComponent(item.id)}` : '/schedule?view=mine'

export function usePlan() {
  return useSyncExternalStore(subscribe, getPlan)
}

export const isSaved = (id: string) => current.includes(id)

export function savePick(id: string, source = 'discover') {
  if (isSaved(id)) return
  recordUndo(`Added ${title(id)}`)
  // Where the tap came from, so a leaf can fly from there to the Schedule tab.
  const el = document.activeElement as HTMLElement | null
  const r = el && el !== document.body ? el.getBoundingClientRect() : null
  addRaw(id, source)
  window.dispatchEvent(new CustomEvent('bloom:saved', { detail: { id, x: r ? r.left + r.width / 2 : null, y: r ? r.top + r.height / 2 : null } }))
}

function addRaw(id: string, source: string) {
  if (isSaved(id)) return
  write([...current, id])
  void logEvent('save', id, source)
  void syncPick(id, true)
}

export function removePick(id: string, source = 'discover') {
  if (!isSaved(id)) return
  recordUndo(`Removed ${title(id)}`)
  removeRaw(id, source)
}

function removeRaw(id: string, source: string) {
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

/**
 * The lineup changed: forget picks that are no longer in it, here and on the server. `lineup` must be
 * the full live list, with anything an organiser has only hidden still in it, so those picks survive.
 * The lineup shipped with this build counts too, in case a slow network hands us an older copy.
 */
export async function dropOldPicks(lineup: { id: string }[]) {
  const ids = new Set([...lineup.map((i) => i.id), ...Object.keys(TITLE)])
  const gone = current.filter((id) => !ids.has(id))
  if (!gone.length) return
  write(current.filter((id) => ids.has(id)))
  // A sync that started before this one would put them back, so let it finish first.
  await syncing
  const userId = await ensureAnonymousUser()
  if (!supabase || !userId) return
  const { error } = await supabase.from('picks').delete().eq('user_id', userId).in('item_id', gone)
  if (error) console.warn('[bloom] old picks not cleared:', error.message)
}

let syncing: Promise<void> = Promise.resolve()

/** Push any picks saved while offline (runs on load and when the phone comes back online). */
export function syncAllPicks() {
  syncing = syncing.then(pushPicks, pushPicks)
  return syncing
}

async function pushPicks() {
  if (!supabase || !current.length) return
  const userId = await ensureAnonymousUser()
  if (!userId) return
  await supabase
    .from('picks')
    .upsert(current.map((item_id) => ({ user_id: userId, item_id })), { onConflict: 'user_id,item_id', ignoreDuplicates: true })
}

/* "Keep both" on a clash: remembered so the warning softens instead of nagging. */
const KEEP_KEY = 'bloom.keepBoth'
const pairKey = (a: string, b: string) => [a, b].sort().join('|')
function readKeep(): string[] {
  try {
    return JSON.parse(localStorage.getItem(KEEP_KEY) ?? '[]')
  } catch {
    return []
  }
}
export function keepBoth(a: string, b: string) {
  recordUndo(`Keeping both ${title(a)} and ${title(b)}`)
  const k = pairKey(a, b)
  const cur = readKeep()
  if (!cur.includes(k)) localStorage.setItem(KEEP_KEY, JSON.stringify([...cur, k]))
  listeners.forEach((l) => l())
}
export const isKeptBoth = (a: string, b: string) => readKeep().includes(pairKey(a, b))

/** Swap: keep this one, drop the one it clashes with. */
export function swapPick(keepId: string, dropId: string, source = 'modal') {
  recordUndo(`Swapped ${title(dropId)} for ${title(keepId)}`)
  removeRaw(dropId, source)
  addRaw(keepId, source)
}

export function addMany(ids: string[], source = 'share') {
  recordUndo(`Copied ${ids.length} ${ids.length === 1 ? 'pick' : 'picks'} to your plan`)
  ids.forEach((id) => addRaw(id, source))
}

/* ---------- Undo: every plan change can be taken back for a few seconds ---------- */
type UndoEntry = { id: number; message: string; plan: string[]; keep: string[]; action?: { label: string; run: () => void }; warn?: boolean }
let undoEntry: UndoEntry | null = null
const undoListeners = new Set<() => void>()
let seq = 0

function recordUndo(message: string) {
  undoEntry = { id: ++seq, message, plan: [...current], keep: readKeep() }
  undoListeners.forEach((l) => l())
}

/** Re-word the toast for the change just made, e.g. "Clashes with Akira" with a Review button. */
export function annotateUndo(message: string, action?: { label: string; run: () => void }) {
  if (!undoEntry) return
  undoEntry = { ...undoEntry, message, action, warn: true }
  undoListeners.forEach((l) => l())
}

/** Re-word the toast without the warning dot, e.g. for a milestone. */
export function relabelUndo(message: string) {
  if (!undoEntry) return
  undoEntry = { ...undoEntry, message }
  undoListeners.forEach((l) => l())
}

export function useUndo() {
  return useSyncExternalStore(
    (l) => {
      undoListeners.add(l)
      return () => undoListeners.delete(l)
    },
    () => undoEntry,
  )
}

export function dismissUndo(id: number) {
  if (undoEntry?.id !== id) return
  undoEntry = null
  undoListeners.forEach((l) => l())
}

/** Put the plan back exactly as it was before the last change. */
export function undo() {
  const e = undoEntry
  if (!e) return
  current.filter((x) => !e.plan.includes(x)).forEach((x) => removeRaw(x, 'undo'))
  e.plan.filter((x) => !current.includes(x)).forEach((x) => addRaw(x, 'undo'))
  localStorage.setItem(KEEP_KEY, JSON.stringify(e.keep))
  undoEntry = null
  undoListeners.forEach((l) => l())
  listeners.forEach((l) => l())
}
