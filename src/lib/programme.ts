import { get, set } from 'idb-keyval'
import snapshot from '../data/programme.snapshot.json'
import { supabase } from './supabase'
import type { Programme, ProgrammeItem, Stage } from './types'

const CACHE_KEY = 'programme-v3'
const ITEM_COLUMNS =
  'id, stage_id, day, slot, starts_at, ends_at, title, category, edition, approx_time, tags, blurb, spotify_id, previous_starts_at, hidden, cancelled, org_note'

export const bundledProgramme: Programme = {
  stages: snapshot.stages as Stage[],
  items: snapshot.items as ProgrammeItem[],
  source: 'bundled',
  fetchedAt: snapshot.generated_at,
}

/** Fastest local copy: IndexedDB cache if present, else the snapshot shipped in the build. */
export async function loadLocalProgramme(): Promise<Programme> {
  try {
    const cached = await get<Programme>(CACHE_KEY)
    if (cached?.items?.length) return { ...cached, source: 'cache' }
  } catch {
    /* IndexedDB unavailable (private mode): fall through */
  }
  return bundledProgramme
}

/** Fresh copy from Supabase; stores it in IndexedDB for offline use. Null when offline. */
export async function fetchLiveProgramme(): Promise<Programme | null> {
  if (!supabase) return null
  const [stagesRes, itemsRes] = await Promise.all([
    supabase.from('stages').select('id, name, color, is_music, sort, map_x, map_y').order('sort'),
    supabase.from('programme_items').select(ITEM_COLUMNS).eq('retired', false),
  ])
  if (stagesRes.error || itemsRes.error || !itemsRes.data?.length) {
    console.warn('[bloom] live programme unavailable', stagesRes.error ?? itemsRes.error)
    return null
  }
  const programme: Programme = {
    stages: stagesRes.data as Stage[],
    items: itemsRes.data as ProgrammeItem[],
    source: 'live',
    fetchedAt: new Date().toISOString(),
  }
  try {
    await set(CACHE_KEY, programme)
  } catch {
    /* ignore */
  }
  return programme
}
