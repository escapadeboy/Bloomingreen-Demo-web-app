/**
 * SAMPLE details, written by us to show the card layout. None of this comes from the organisers:
 * the cards say "Sample details" until they send the real level, kit list and speakers.
 * How long a session runs is real: it comes from the programme times.
 */
export type Level = 'Beginners welcome' | 'All levels' | 'Some experience helps'
export type SessionDetails = { level: Level; bring?: string }
export type TalkDetails = { question: string; speaker: string; bio: string }

export const SESSION: Record<string, SessionDetails> = {
  'Breathwork and Ice Bath': { level: 'Some experience helps', bring: 'A towel and dry clothes' },
  'Cacao and Ecstatic Dance': { level: 'All levels', bring: 'A water bottle' },
  'Shamanic Journey': { level: 'All levels', bring: 'A blanket' },
}

/** Empty on purpose: the 7.0 talks are real and named, so no invented speakers beside them. */
export const TALKS: Record<string, TalkDetails> = {}
