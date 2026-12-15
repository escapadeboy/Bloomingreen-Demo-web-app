// Turns reviewed iTunes matches into src/data/music.json (keyed by programme item id).
// Reviewed by hand on 2026-12-15: only matches we're confident are the BiG act are kept.
import { readFileSync, writeFileSync } from 'node:fs'

const cand = JSON.parse(readFileSync('scripts/music-candidates.json', 'utf8'))

// Wrong-artist matches, dropped (card shows "No preview yet" + Apple Music search link)
const REJECT = new Set(['d1-bush-akaj', 'd3-bush-nitin', 'd3-bloom-snax'])
// Re-searched under a corrected name
const OVERRIDE_TERMS = { 'd3-bush-halya': 'Kalya Scintilla', 'd2-bloom-izadora': 'IZADORÄ' }
// Same artist as another slot
const SAME_AS = { 'd2-bloom-hang-sunrise': 'd1-bloom-hang' }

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
  if (SAME_AS[id]) m = cand[SAME_AS[id]].match
  out[id] = m
    ? { track: m.trackName, artist: m.artistName, genre: m.genre, preview: m.previewUrl, art: m.artwork, apple: m.appleUrl, appleArtist: m.artistUrl ?? null }
    : null
}
writeFileSync('src/data/music.json', JSON.stringify(out, null, 2) + '\n')
console.log(`with preview: ${Object.values(out).filter(Boolean).length} / ${Object.keys(out).length}`)
console.log('without:', Object.entries(out).filter(([, v]) => !v).map(([k]) => k).join(', '))
