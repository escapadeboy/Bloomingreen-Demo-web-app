import { useSyncExternalStore } from 'react'
import { supabase } from './supabase'

/** The organisers' pinned notice (one line at the top of Discover, Schedule and Alerts). Live. */
type Notice = { body: string; updated_at: string } | null
let notice: Notice = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const DISMISSED = 'bloom.notice.dismissed'

async function load() {
  if (!supabase) return
  const { data } = await supabase.from('notice').select('body, updated_at').maybeSingle()
  notice = (data as Notice) ?? null
  emit()
}

let started = false
export function startNotice() {
  if (started || !supabase) return
  started = true
  void load()
  supabase.channel('notice').on('postgres_changes', { event: '*', schema: 'public', table: 'notice' }, () => void load()).subscribe()
  window.addEventListener('online', () => void load())
}

export function useNotice() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => notice,
  )
}

export const isDismissed = (n: Notice) => !!n && localStorage.getItem(DISMISSED) === n.updated_at
export function dismissNotice(n: Notice) {
  if (!n) return
  localStorage.setItem(DISMISSED, n.updated_at)
  emit()
}
