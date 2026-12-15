import { ensureAnonymousUser, supabase } from './supabase'

export type EventKind = 'open' | 'preview' | 'save' | 'unsave' | 'share' | 'open_modal'

/** Fire-and-forget analytics for the organiser dashboard. Nothing personal is stored. */
export async function logEvent(kind: EventKind, itemId?: string, source?: string) {
  if (!supabase) return
  const userId = await ensureAnonymousUser()
  if (!userId) return
  const { error } = await supabase.from('events').insert({ kind, item_id: itemId ?? null, source: source ?? null })
  if (error) console.warn('[bloom] event not logged:', error.message)
}
