export type Category = 'music' | 'workshop' | 'experience' | 'conversation'
export type Slot = 'timed' | 'all_day' | 'tba'

export interface Stage {
  id: string
  name: string
  color: string
  is_music: boolean
  sort: number
  map_x?: number | null
  map_y?: number | null
}

export interface ProgrammeItem {
  id: string
  stage_id: string | null
  day: 1 | 2 | 3 | null
  slot: Slot
  starts_at: string | null
  ends_at: string | null
  title: string
  category: Category
  edition: '6.0' | '7.0'
  approx_time: boolean
  tags: string[]
  blurb: string | null
  spotify_id: string | null
  previous_starts_at: string | null
  /** Organiser controls (absent in the bundled snapshot). */
  hidden?: boolean
  cancelled?: boolean
  org_note?: string | null
}

export interface Programme {
  stages: Stage[]
  items: ProgrammeItem[]
  /** Every item, hidden ones included: for the organiser dashboard only. */
  allItems?: ProgrammeItem[]
  source: 'live' | 'cache' | 'bundled'
  fetchedAt: string
}

export const CATEGORY_LABEL: Record<Category, string> = {
  music: 'Music',
  workshop: 'Workshops',
  experience: 'Experiences',
  conversation: 'Conversations',
}

export const FESTIVAL_DAYS = [
  { day: 1, short: 'Fri 5', date: '2027-02-05' },
  { day: 2, short: 'Sat 6', date: '2027-02-06' },
  { day: 3, short: 'Sun 7', date: '2027-02-07' },
] as const
