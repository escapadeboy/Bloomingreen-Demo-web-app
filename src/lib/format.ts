import type { ProgrammeItem, Stage } from './types'

export const DAY_LABEL = { 1: 'Fri 5 Feb', 2: 'Sat 6 Feb', 3: 'Sun 7 Feb' } as const

/** "4:45 PM" in festival time (IST), whatever the phone's time zone. */
export function timeIST(iso: string) {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }).toUpperCase()
}

/** Start time of a set, with "~" while it is only a sample. */
export const startLabel = (i: ProgrammeItem) => `${i.approx_time ? '~' : ''}${timeIST(i.starts_at!)}`

/** "4:45" without AM/PM, for tight spaces. */
export function shortTime(iso: string) {
  return timeIST(iso).replace(/\s?(AM|PM)$/, '')
}

/** One line under a card's name: when and where. */
export function whenWhere(item: ProgrammeItem, stage?: Stage, withEnd = false) {
  if (item.slot === 'tba') return 'Coming at BiG 7.0 · time TBA'
  if (item.slot === 'all_day') return 'All day, all three days'
  const day = item.day ? DAY_LABEL[item.day] : ''
  let t = item.starts_at ? `${item.approx_time ? '~' : ''}${timeIST(item.starts_at)}` : ''
  if (withEnd && item.starts_at && item.ends_at) t = `${item.approx_time ? '~' : ''}${shortTime(item.starts_at)}–${timeIST(item.ends_at)}`
  return [day, t, stage?.name].filter(Boolean).join(' · ')
}

export function duration(mins: number) {
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return h ? `${h} h${m ? ` ${m}` : ''}` : `${m} min`
}
