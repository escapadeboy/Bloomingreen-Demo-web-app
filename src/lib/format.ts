import type { ProgrammeItem, Stage } from './types'

const DAY_LABEL = { 1: 'Fri 5 Feb', 2: 'Sat 6 Feb', 3: 'Sun 7 Feb' } as const

/** "4:45 PM" in festival time (IST), whatever the phone's time zone. */
export function timeIST(iso: string) {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }).toUpperCase()
}

/** One line under a card's name: when and where. */
export function whenWhere(item: ProgrammeItem, stage?: Stage) {
  if (item.slot === 'tba') return 'Coming at BiG 7.0 · time TBA'
  if (item.slot === 'all_day') return 'All day, all three days'
  const day = item.day ? DAY_LABEL[item.day] : ''
  const t = item.starts_at ? `${item.approx_time ? '~' : ''}${timeIST(item.starts_at)}` : ''
  return [day, t, stage?.name].filter(Boolean).join(' · ')
}
