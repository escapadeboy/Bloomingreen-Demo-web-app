import { supabase } from './supabase'

export type EventKind = 'open' | 'preview' | 'save' | 'unsave' | 'share' | 'open_modal'

const DEVICE_KEY = 'bloom.device'

/** A random id per phone, so the dashboard can count devices. Not linked to any person. */
export function deviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY)
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem(DEVICE_KEY, id)
  }
  return id
}

/** Fire-and-forget analytics for the organiser dashboard. Nothing personal is stored. */
export async function logEvent(kind: EventKind, itemId?: string, source?: string) {
  if (!supabase || !navigator.onLine) return
  const { error } = await supabase.rpc('log_event', { p_device: deviceId(), p_kind: kind, p_item: itemId ?? null, p_source: source ?? null })
  if (error) console.warn('[bloom] event not logged:', error.message)
}

/** One 'open' per visit. */
export function logOpenOnce() {
  if (sessionStorage.getItem('bloom.opened')) return
  sessionStorage.setItem('bloom.opened', '1')
  void logEvent('open')
}
