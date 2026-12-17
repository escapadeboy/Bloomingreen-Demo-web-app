// Looks up each Bloom/Bush act on the iTunes Search API (no key needed):
// 30-second Apple Music preview, album art and Apple Music link.
// Writes scripts/music-candidates.json for review. Run: node scripts/lookup-music.mjs
import { readFileSync, writeFileSync } from 'node:fs'

const rows = readFileSync('supabase/programme.csv', 'utf8').trim().split(/\r?\n/).slice(1).map((l) => l.split(','))
const slug = (x) => x.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
const lineup7 = JSON.parse(readFileSync('scripts/lineup-7.json', 'utf8'))
const music = [
  ...rows.filter((r) => r[6] === 'music').map((r) => ({ id: r[0], title: r[5] })),
  ...lineup7.tba.map((t) => ({ id: `big7-${slug(t)}`, title: t })),
]

const searchName = (t) =>
  t.replace(/\s*\(.*?\)\s*/g, ' ').replace(/ Sound Journey$/, '').replace(/ Downtempo$/, '').replace(/^Amrit x Uddhav.*/, 'Uddhav').trim()
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')

const out = {}
for (const m of music) {
  const term = searchName(m.title)
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&attribute=artistTerm&limit=25&country=IN`
  let results = []
  try {
    for (let tries = 0; tries < 4; tries++) {
      const res = await fetch(url)
      const text = await res.text()
      if (text.startsWith('{')) {
        results = JSON.parse(text).results ?? []
        break
      }
      await new Promise((r) => setTimeout(r, 4000 * (tries + 1))) // rate limited: wait and retry
    }
  } catch (e) {
    console.log('ERR', term, e.message)
  }
  const exact = results.filter((r) => norm(r.artistName).split(/&|,|feat/).some(() => norm(r.artistName) === norm(term) || norm(r.artistName).startsWith(norm(term))))
  const pick = exact.find((r) => r.previewUrl) ?? null
  out[m.id] = {
    title: m.title,
    term,
    match: pick && {
      artistName: pick.artistName,
      trackName: pick.trackName,
      collectionName: pick.collectionName,
      genre: pick.primaryGenreName,
      previewUrl: pick.previewUrl,
      artwork: pick.artworkUrl100?.replace('100x100bb', '600x600bb'),
      appleUrl: pick.trackViewUrl?.split('?')[0],
      artistUrl: pick.artistViewUrl?.split('?')[0],
    },
    others: [...new Set(results.slice(0, 6).map((r) => `${r.artistName} / ${r.primaryGenreName}`))],
  }
  console.log(`${m.id.padEnd(24)} ${term.padEnd(20)} -> ${pick ? `${pick.artistName} · ${pick.trackName} · ${pick.primaryGenreName}` : 'NONE  ' + out[m.id].others.slice(0, 3).join(' | ')}`)
  await new Promise((r) => setTimeout(r, 1200))
}
writeFileSync('scripts/music-candidates.json', JSON.stringify(out, null, 2))
