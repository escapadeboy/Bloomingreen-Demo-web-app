import { useSyncExternalStore } from 'react'
import { supabase } from './supabase'

export type AlertKind = 'info' | 'change' | 'weather' | 'safety'
export type FestAlert = { id: string; title: string; body: string; kind: AlertKind; item_id: string | null; created_at: string }

const CACHE = 'bloom.alerts.v1'
const SEEN = 'bloom.alerts.seen'

let alerts: FestAlert[] = (() => {
  try {
    return JSON.parse(localStorage.getItem(CACHE) ?? '[]')
  } catch {
    return []
  }
})()
let seen = localStorage.getItem(SEEN) ?? ''
/** The alert to show as a banner: only ones that arrive while the app is open. */
let fresh: FestAlert | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
let state: { alerts: FestAlert[]; seen: string; fresh: FestAlert | null } = { alerts, seen, fresh }
const snapshot = () => state
const update = () => {
  state = { alerts, seen, fresh }
  emit()
}

async function refresh(announce: boolean) {
  if (!supabase) return
  const { data, error } = await supabase.from('alerts').select('id, title, body, kind, item_id, created_at').order('created_at', { ascending: false }).limit(50)
  if (error || !data) return
  const known = new Set(alerts.map((a) => a.id))
  const added = (data as FestAlert[]).filter((a) => !known.has(a.id))
  alerts = data as FestAlert[]
  localStorage.setItem(CACHE, JSON.stringify(alerts))
  if (announce && added.length) fresh = added[0]
  update()
}

let started = false
/** Load alerts and listen for new ones in real time. Call once at app start. */
export function startAlerts() {
  if (started || !supabase) return
  started = true
  void refresh(false)
  supabase
    .channel('alerts')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'alerts' }, () => void refresh(true))
    .subscribe()
  window.addEventListener('online', () => void refresh(true))
}

export function useAlerts() {
  return useSyncExternalStore((l) => {
    listeners.add(l)
    return () => listeners.delete(l)
  }, snapshot)
}

export const unreadCount = (s: typeof state) => s.alerts.filter((a) => a.created_at > s.seen).length

export function markAllSeen() {
  const newest = alerts[0]?.created_at
  if (!newest || newest <= seen) return
  seen = newest
  localStorage.setItem(SEEN, seen)
  update()
}

export function dismissBanner() {
  if (!fresh) return
  fresh = null
  update()
}
