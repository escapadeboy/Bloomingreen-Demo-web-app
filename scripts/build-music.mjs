// Turns reviewed iTunes matches into src/data/music.json (keyed by programme item id).
// Reviewed by hand on 2026-12-15, and again on 2026-12-17 for the BiG 7.0 lineup:
// only matches we're confident are the BiG act are kept.
import { readFileSync, writeFileSync } from 'node:fs'

const cand = JSON.parse(readFileSync('scripts/music-candidates.json', 'utf8'))

// Wrong-artist matches, dropped (card shows "No preview yet" + Apple Music search link)
const REJECT = new Set([
  'big7-shivhari', // Shiv-Hari, the Bollywood duo (the BiG act is @shivharishankar)
  'd1-bush-br-do', // an esports collab, not the Italian act
  'big7-sub-t', // Sub*T, a rock band
  'big7-xlr8r', // X.L.R.8.R, a metal band
  'big7-vishnu-sharma', // not clearly the BiG act
])
// Re-searched under a corrected name
const OVERRIDE_TERMS = { 'big7-the-tapi-project': 'The Tapi Project' }
// Same artist as another slot
const SAME_AS = {
  'd3-bloom-desert-dwellers': 'd1-bloom-desert-dwellers',
  'd1-ambient-akira': 'd2-bloom-akira',
  'd2-ambient-shivhari': 'big7-shivhari',
}

async function lookup(term) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=10&country=IN`
  const res = await (await fetch(url)).json()
  const r = res.results.find((x) => x.previewUrl && x.artistName.toLowerCase().startsWith(term.toLowerCase().slice(0, 5)))
  return r && {
    artistName: r.artistName, trackName: r.trackName, genre: r.primaryGenreName, previewUrl: r.previewUrl,
    artwork: r.artworkUrl100.replace('100x100bb', '600x600bb'), appleUrl: r.trackViewUrl.split('?')[0], artistUrl: r.artistViewUrl?.split('?')[0],
  }
}

const out = {}
for (const [id, c] of Object.entries(cand)) {
  let m = REJECT.has(id) ? null : c.match
  if (OVERRIDE_TERMS[id]) m = await lookup(OVERRIDE_TERMS[id])
  out[id] = m
    ? { track: m.trackName, artist: m.artistName, genre: m.genre, preview: m.previewUrl, art: m.artwork, apple: m.appleUrl, appleArtist: m.artistUrl ?? null }
    : null
}
for (const [id, from] of Object.entries(SAME_AS)) out[id] = out[from]
writeFileSync('src/data/music.json', JSON.stringify(out, null, 2) + '\n')
console.log(`with preview: ${Object.values(out).filter(Boolean).length} / ${Object.keys(out).length}`)
console.log('without:', Object.entries(out).filter(([, v]) => !v).map(([k]) => k).join(', '))
