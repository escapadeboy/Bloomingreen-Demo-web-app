import type { CSSProperties, ReactNode } from 'react'
import { DAY_LABEL, startLabel } from '../lib/format'
import type { ProgrammeItem, Stage } from '../lib/types'
import { togglePreview, usePreviewState } from '../lib/usePreview'
import { CAT_COLOR, MUSIC } from './ActCard'
import { LeafIcon, PauseIcon, PlayIcon } from './icons'

/** The cards on the Discover overview. Size says how much an act stands out, not what it is. */
export type CardProps = { item: ProgrammeItem; stage?: Stage; saved: boolean; onOpen: () => void }

const FRAME = 'overflow-hidden border border-line'
/** Words on a cover: dark enough behind them to read on any artwork. */
const SCRIM: CSSProperties = { background: 'linear-gradient(to bottom, transparent, rgba(22,29,19,0.84) 32px, rgba(22,29,19,0.96))' }

const dayShort = (i: ProgrammeItem) => (i.day ? DAY_LABEL[i.day].slice(0, 5) : '')
function when(i: ProgrammeItem) {
  if (i.slot === 'tba') return 'Time TBA'
  if (i.slot === 'all_day') return 'All day'
  return [dayShort(i), i.starts_at ? startLabel(i) : ''].filter(Boolean).join(' · ')
}
const genre = (i: ProgrammeItem) => MUSIC[i.id]?.genre ?? ''
const label = (i: ProgrammeItem, saved: boolean) => `${i.title}. ${when(i)}${saved ? '. In your plan' : ''}`

/** Cover art at about the size it is shown. 600 is the size kept on the phone for offline use. */
function Cover({ item, stage, px }: { item: ProgrammeItem; stage?: Stage; px: 200 | 400 | 600 }) {
  const art = MUSIC[item.id]?.art
  if (!art) return <TileArt item={item} color={stage?.color ?? CAT_COLOR[item.category]} />
  return (
    <img
      src={art.replace('600x600', `${px}x${px}`)}
      onError={(e) => {
        if (e.currentTarget.src !== art) e.currentTarget.src = art
      }}
      alt=""
      loading="lazy"
      draggable={false}
      className="h-full w-full object-cover"
    />
  )
}

function SavedLeaf({ small = false }: { small?: boolean }) {
  return (
    <span className={`absolute flex items-center justify-center rounded-full bg-gold text-ink ${small ? 'right-1.5 top-1.5 h-6 w-6' : 'right-2 top-2 h-7 w-7'}`}>
      <LeafIcon className={small ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
    </span>
  )
}

/** One act across the top, with its preview and the way into the swipe screen. */
export function FeatureCard({ item, stage, saved, onOpen, children }: CardProps & { children: ReactNode }) {
  const music = MUSIC[item.id]
  const { playing, progress } = usePreviewState(item.id)
  return (
    <div className={`rounded-[var(--radius-card)] bg-surface ${FRAME}`}>
      <div className="relative h-[280px]">
        <button onClick={onOpen} aria-label={label(item, saved)} className="block h-full w-full text-left -outline-offset-4">
          <Cover item={item} stage={stage} px={600} />
          {saved && <SavedLeaf />}
          <span className="absolute inset-x-0 bottom-0 pb-3.5 pl-4 pr-20 pt-10" style={SCRIM}>
            <span className="line-clamp-2 font-serif text-[26px] font-semibold leading-tight text-text">{item.title}</span>
            <span className="block text-[15px] text-text">{[dayShort(item), genre(item)].filter(Boolean).join(' · ')}</span>
          </span>
        </button>
        {music && (
          <button
            onClick={() => togglePreview(item.id, music.preview)}
            aria-label={playing ? `Pause ${item.title} preview` : `Play 30-second preview of ${item.title}`}
            className="absolute bottom-3.5 right-4 flex h-12 w-12 items-center justify-center rounded-full bg-text text-ink"
          >
            <svg className="absolute inset-0 -rotate-90" viewBox="0 0 64 64" aria-hidden>
              <circle cx="32" cy="32" r="30" fill="none" stroke="#D4B06A" strokeWidth="4" strokeDasharray={188.5} strokeDashoffset={188.5 * (1 - progress)} strokeLinecap="round" />
            </svg>
            {playing ? <PauseIcon className="h-6 w-6" /> : <PlayIcon className="h-6 w-6" />}
          </button>
        )}
      </div>
      {children}
    </div>
  )
}

/** Cover with the words under it: 200 px for a column of one, 144 px for experiences. */
export function SquareCard({ item, stage, saved, onOpen, size = 200, showTime = false }: CardProps & { size?: 144 | 200; showTime?: boolean }) {
  // A long name takes the second line itself, so every column stays the same height.
  const long = size === 200 && item.title.length > 24
  const line = showTime ? when(item) : long ? '' : genre(item)
  return (
    <button onClick={onOpen} aria-label={label(item, saved)} className="block w-full text-left">
      <span className={`relative block rounded-[var(--radius-card)] ${FRAME}`} style={{ height: size }}>
        <Cover item={item} stage={stage} px={size === 200 ? 600 : 400} />
        {saved && <SavedLeaf />}
      </span>
      <span className={`mt-2 block font-semibold leading-snug text-text ${size === 200 ? `${long && !showTime ? 'line-clamp-2' : 'truncate'} text-[17px]` : 'line-clamp-2 text-[15px]'}`}>{item.title}</span>
      {line && <span className="block truncate text-[13px] text-text-soft">{line}</span>}
    </button>
  )
}

/** 120 px cover with the name on it: a column of two. */
export function MediumCard({ item, stage, saved, onOpen }: CardProps) {
  return (
    <button onClick={onOpen} aria-label={label(item, saved)} className={`relative block h-[120px] w-full rounded-2xl text-left ${FRAME}`}>
      <Cover item={item} stage={stage} px={400} />
      {saved && <SavedLeaf small />}
      <span className="absolute inset-x-0 bottom-0 px-2.5 pb-2 pt-8" style={SCRIM}>
        <span className="line-clamp-2 text-[14px] font-semibold leading-tight text-text">{item.title}</span>
      </span>
    </button>
  )
}

/** Small cover beside the name: a column of four, and the shortcuts to saved picks. */
export function CompactCard({ item, stage, saved, onOpen, shortcut = false }: CardProps & { shortcut?: boolean }) {
  const line = shortcut ? '' : genre(item)
  return (
    <button onClick={onOpen} aria-label={label(item, saved)} className={`flex h-14 w-full items-center rounded-xl bg-surface text-left ${FRAME}`}>
      <span className="block h-14 w-14 shrink-0 overflow-hidden">
        <Cover item={item} stage={stage} px={200} />
      </span>
      <span className="min-w-0 flex-1 px-2">
        <span className={`font-semibold leading-tight text-text ${line ? 'block truncate text-[15px]' : 'line-clamp-2 text-[14px]'}`}>{item.title}</span>
        {line && <span className="block truncate text-[13px] leading-tight text-text-soft">{line}</span>}
      </span>
      {saved && !shortcut && <LeafIcon className="mr-2.5 h-4 w-4 shrink-0 text-gold" />}
    </button>
  )
}

/** Wide card for workshops and talks, whose names are long. */
export function WideCard({ item, stage, saved, onOpen }: CardProps) {
  return (
    <button onClick={onOpen} aria-label={label(item, saved)} className={`relative block h-[132px] w-full rounded-[var(--radius-card)] text-left ${FRAME}`}>
      <Cover item={item} stage={stage} px={400} />
      {saved && <SavedLeaf />}
      <span className="absolute inset-x-0 bottom-0 px-3.5 pb-3 pt-8" style={SCRIM}>
        <span className="line-clamp-2 text-[17px] font-semibold leading-tight text-text">{item.title}</span>
        <span className="mt-0.5 block truncate text-[13px] text-text">{when(item)}</span>
      </span>
    </button>
  )
}

/** Cover for acts with no album art: drawn in code, a different motif per category, offset per act. */
function TileArt({ item, color }: { item: ProgrammeItem; color: string }) {
  let h = 0
  for (const ch of item.id + item.title) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const a = h % 100
  const b = (h >> 7) % 100
  const n = 4 + ((h >> 13) % 4)
  const ink = '#161D13'
  let art
  if (item.category === 'music') {
    // Sound rings, off-centre.
    const cx = 60 + a * 0.8
    const cy = 60 + b * 0.6
    art = (
      <>
        {Array.from({ length: n + 1 }, (_, i) => (
          <circle key={i} cx={cx} cy={cy} r={16 + i * 20} fill="none" stroke={ink} strokeOpacity={0.5 - i * 0.05} strokeWidth={i % 2 ? 1.2 : 3} />
        ))}
        <circle cx={cx} cy={cy} r={8} fill="#EFE6D2" fillOpacity={0.9} />
      </>
    )
  } else if (item.category === 'workshop') {
    // Petals fanning from a point: hands making something.
    const cx = 70 + a * 0.6
    const cy = 150 + (b % 30)
    art = (
      <>
        {Array.from({ length: n + 3 }, (_, i) => {
          const ang = -160 + (i * 140) / (n + 2)
          return <ellipse key={i} cx={cx} cy={cy - 52} rx={11} ry={52} fill={ink} fillOpacity={0.22 + (i % 2) * 0.12} transform={`rotate(${ang + 90} ${cx} ${cy})`} />
        })}
        <circle cx={cx} cy={cy} r={7} fill="#EFE6D2" fillOpacity={0.9} />
      </>
    )
  } else if (item.category === 'experience') {
    // A crescent and a scatter of lights.
    const cx = 60 + a
    const cy = 60 + b * 0.5
    art = (
      <>
        <circle cx={cx} cy={cy} r={34} fill="#EFE6D2" fillOpacity={0.88} />
        <circle cx={cx + 14} cy={cy - 6} r={32} fill={color} />
        {Array.from({ length: 9 }, (_, i) => (
          <circle key={i} cx={(h >> i) % 190 + 5} cy={((h >> (i + 3)) * 7) % 190 + 5} r={1.6 + (i % 3)} fill="#EFE6D2" fillOpacity={0.55} />
        ))}
      </>
    )
  } else {
    // Talks: layered waves, like voices.
    art = (
      <>
        {Array.from({ length: n }, (_, i) => {
          const y = 60 + i * 30 + (a % 14)
          return <path key={i} d={`M-10 ${y} q 30 ${-18 - (b % 12)} 60 0 t 60 0 t 60 0 t 60 0`} fill="none" stroke={ink} strokeOpacity={0.5 - i * 0.07} strokeWidth={i % 2 ? 1.4 : 3.2} />
        })}
        <circle cx={150 - (a % 40)} cy={50 + (b % 30)} r={9} fill="#EFE6D2" fillOpacity={0.9} />
      </>
    )
  }
  return (
    <span aria-hidden className="relative block h-full w-full" style={{ background: `linear-gradient(155deg, ${color}, #2A2418 88%)` }}>
      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice">
        {art}
      </svg>
    </span>
  )
}
