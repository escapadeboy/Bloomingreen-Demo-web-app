/**
 * Festival "now". For the demo walkthrough, ?now=2027-02-06T16:20 (IST) pretends it's that moment,
 * so Next up and the now line can be shown before the festival. Kept for the session.
 */
const KEY = 'bloom.demoNow'

export function getNow(): Date {
  const fromUrl = new URLSearchParams(location.search).get('now')
  if (fromUrl) sessionStorage.setItem(KEY, fromUrl)
  const demo = sessionStorage.getItem(KEY)
  if (demo) {
    const d = new Date(demo.includes('+') || demo.endsWith('Z') ? demo : `${demo}+05:30`)
    if (!isNaN(d.getTime())) return d
  }
  return new Date()
}

/** Festival day (1–3) if now falls inside it (06:00 that day to 03:00 the next), else null. */
export function festivalDay(now = getNow()): 1 | 2 | 3 | null {
  for (const [day, date] of [[1, '2027-02-05'], [2, '2027-02-06'], [3, '2027-02-07']] as const) {
    const start = new Date(`${date}T06:00:00+05:30`).getTime()
    if (now.getTime() >= start && now.getTime() < start + 21 * 3600_000) return day
  }
  return null
}
