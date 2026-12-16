import { useLayoutEffect, useRef } from 'react'
import { BLURBS } from '../data/blurbs'
import { SESSION, TALKS } from '../data/details'
import musicData from '../data/music.json'
import { whenWhere } from '../lib/format'
import { isSaved } from '../lib/plan'
import { togglePreview, usePreviewState } from '../lib/usePreview'
import type { Category, ProgrammeItem, Stage } from '../lib/types'
import { ExternalIcon, PauseIcon, PlayIcon } from './icons'

export type Music = { track: string; artist: string; genre: string; preview: string; art: string; apple: string; appleArtist: string | null }
export const MUSIC = musicData as Record<string, Music | null>

export const CAT_COLOR: Record<Category, string> = {
  music: '#E08462',
  workshop: '#A9B96C',
  experience: '#93B4CF',
  conversation: '#C595BA',
}

/** Card content: art (or category tile), name, when/where, one line, listen links. Minimum, per Echoes. */
export function CardBody({ item, stage, peek = false, withEnd = false }: { item: ProgrammeItem; stage?: Stage; peek?: boolean; withEnd?: boolean }) {
  const music = MUSIC[item.id]
  const { playing, progress } = usePreviewState(item.id)
  const saved = isSaved(item.id)
  const line =
    item.category === 'music'
      ? music
        ? `${music.genre} · “${music.track}”`
        : 'No preview yet'
      : item.category === 'conversation' && TALKS[item.title]
        ? ''
        : (BLURBS[item.title] ?? '')

  // The cover takes whatever height the words leave: measure them, so every card fits its screen.
  const root = useRef<HTMLDivElement>(null)
  const words = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = words.current
    if (!el) return
    const set = () => root.current?.style.setProperty('--words', `${el.offsetHeight + parseFloat(getComputedStyle(el).marginTop) + 16}px`)
    set()
    const ro = new ResizeObserver(set)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <div
      ref={root}
      aria-hidden={peek}
      className={`absolute inset-0 flex flex-col items-center justify-center px-6 text-center ${peek ? 'pointer-events-none scale-[0.96] opacity-0' : ''}`}
    >
      {/* Art */}
      <div className="relative" data-cover={peek ? undefined : item.id}>
        {music ? (
          <img
            src={music.art}
            alt=""
            draggable={false}
            className="cover-size rounded-[var(--radius-card)] object-cover shadow-[0_20px_50px_-12px_rgba(0,0,0,0.7)]"
          />
        ) : item.category === 'music' ? (
          <GeneratedCover title={item.title} color={stage?.color ?? CAT_COLOR.music} />
        ) : (
          <div
            className="glyph-tile flex cover-size items-center justify-center rounded-[var(--radius-card)] border border-line"
            style={{ background: `linear-gradient(150deg, ${(stage?.color ?? CAT_COLOR[item.category])}44, #222B1C 75%)` }}
          >
            <CategoryGlyph category={item.category} color={stage?.color ?? CAT_COLOR[item.category]} />
          </div>
        )}
        {playing && !peek && (
          <span aria-hidden className="absolute left-3 top-3 flex h-7 items-end gap-[3px] rounded-full bg-ink/70 px-2.5 py-1.5 backdrop-blur-sm">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="eq-bar w-[3px] rounded-full bg-gold" style={{ animationDelay: `${i * -0.23}s` }} />
            ))}
          </span>
        )}
        {music && !peek && (
          <button
            onClick={() => togglePreview(item.id, music.preview)}
            onPointerDownCapture={(e) => e.stopPropagation()}
            aria-label={playing ? `Pause ${item.title} preview` : `Play 30-second preview of ${item.title}`}
            className="play-size absolute -bottom-6 left-1/2 flex -translate-x-1/2 items-center justify-center rounded-full bg-text text-ink shadow-lg"
          >
            <svg className="absolute inset-0 -rotate-90" viewBox="0 0 64 64" aria-hidden>
              <circle cx="32" cy="32" r="30" fill="none" stroke="#D4B06A" strokeWidth="4" strokeDasharray={188.5} strokeDashoffset={188.5 * (1 - progress)} strokeLinecap="round" />
            </svg>
            {playing ? <PauseIcon className="h-[44%] w-[44%]" /> : <PlayIcon className="h-[44%] w-[44%]" />}
          </button>
        )}
      </div>

      {/* Words */}
      <div ref={words} className={music ? 'mt-12' : 'mt-7'}>
        <p className="text-[13px] font-semibold uppercase tracking-[0.18em]" style={{ color: CAT_COLOR[item.category] }}>
          {item.edition === '7.0' ? 'Coming at BiG 7.0' : (stage?.name ?? (item.slot === 'all_day' ? 'All day' : ''))}
          {saved && <span className="ml-2 text-gold">· In your plan</span>}
        </p>
        {item.cancelled && <p className="mx-auto mt-2 w-fit rounded-full bg-terracotta-fill px-3 py-0.5 text-[13px] font-bold uppercase tracking-wider text-paper">Cancelled</p>}
        <h2 className={`mt-1.5 leading-[1.08] text-text ${item.title.length > 20 ? 'text-[clamp(24px,7.5cqw,28px)]' : 'text-[32px]'}`}>{item.title}</h2>
        <p className="mt-2 text-[15px] text-text-soft">{whenWhere(item, stage, withEnd)}</p>
        {line && <p className="mx-auto mt-2 line-clamp-2 max-w-[30ch] text-[15px] text-text-soft">{line}</p>}
        {!peek && <SessionFacts item={item} />}
        {item.org_note && (
          <p className="mx-auto mt-2 max-w-[32ch] rounded-xl border border-gold/40 bg-gold/10 px-3 py-1.5 text-[14px] text-text">
            <span className="font-semibold text-gold">Organisers: </span>
            {item.org_note}
          </p>
        )}
        {item.category === 'music' && !peek && (
          <p className="mt-3 flex justify-center gap-4 text-[13px] font-semibold">
            <a
              href={music?.appleArtist ?? `https://music.apple.com/in/search?term=${encodeURIComponent(item.title)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-1 text-text underline-offset-4 hover:underline"
            >
              Apple Music <ExternalIcon className="h-3.5 w-3.5" />
            </a>
            <a
              href={`https://open.spotify.com/search/${encodeURIComponent(music?.artist ?? item.title)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-1 text-text underline-offset-4 hover:underline"
            >
              Spotify <ExternalIcon className="h-3.5 w-3.5" />
            </a>
          </p>
        )}
      </div>
    </div>
  )
}

/** Drawn mark for cards without album art: no photos until the organisers agree. */
export function CategoryGlyph({ category, color }: { category: Category; color: string }) {
  const common = { fill: 'none', stroke: color, strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  return (
    <svg viewBox="0 0 96 96" className="h-28 w-28" aria-hidden>
      {category === 'workshop' && (
        <g {...common}>
          <path d="M30 62c-6-6-6-16 2-22l12-10c3-2 7 1 5 5l-6 9h20c4 0 4 6 0 6H52" />
          <path d="M48 58h14c4 0 4 6 0 6H50M46 64h12c4 0 4 6 0 6H40c-4 0-7-2-10-8" />
          <path d="M66 20l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill={color} />
        </g>
      )}
      {category === 'experience' && (
        <g {...common}>
          <path d="M58 22a28 28 0 1 0 18 42A24 24 0 0 1 58 22z" />
          <path d="M28 30l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" fill={color} />
          <path d="M70 30l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill={color} />
        </g>
      )}
      {category === 'conversation' && (
        <g {...common}>
          <path d="M18 26h40a6 6 0 0 1 6 6v18a6 6 0 0 1-6 6H36l-12 10V56h-6a6 6 0 0 1-6-6V32a6 6 0 0 1 6-6z" />
          <path d="M70 40h6a6 6 0 0 1 6 6v16a6 6 0 0 1-6 6h-4v8l-10-8H50a6 6 0 0 1-6-6v-2" />
        </g>
      )}
      {category === 'music' && (
        <g {...common}>
          <path d="M38 66V28l32-8v38" />
          <circle cx="30" cy="66" r="8" />
          <circle cx="62" cy="58" r="8" />
        </g>
      )}
    </svg>
  )
}


/**
 * A cover drawn in code for acts with no release we could match: sound rings in the
 * stage colour, offset per act so no two look the same.
 */
function GeneratedCover({ title, color }: { title: string; color: string }) {
  let h = 0
  for (const ch of title) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const cx = 70 + (h % 60)
  const cy = 60 + ((h >> 6) % 50)
  const rings = 5 + ((h >> 12) % 4)
  return (
    <div
      aria-hidden
      className="relative cover-size overflow-hidden rounded-[var(--radius-card)] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.7)]"
      style={{ background: `linear-gradient(155deg, ${color}, #2A2418 85%)` }}
    >
      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full">
        {Array.from({ length: rings }, (_, i) => (
          <circle key={i} cx={cx} cy={cy} r={18 + i * 22} fill="none" stroke="#161D13" strokeOpacity={0.5 - i * 0.05} strokeWidth={i % 2 ? 1.2 : 3} />
        ))}
        <circle cx={cx} cy={cy} r={9} fill="#EFE6D2" fillOpacity={0.9} />
      </svg>
    </div>
  )
}

/**
 * Workshops and experiences: who it's for, how long, what to bring.
 * Talks: the question it answers and who's speaking. Marked as sample until the organisers send the real details.
 */
export function SessionFacts({ item, align = 'center' }: { item: ProgrammeItem; align?: 'center' | 'left' }) {
  if (item.category === 'music') return null
  const talk = item.category === 'conversation' ? TALKS[item.title] : undefined
  const session = SESSION[item.title]
  const mins = item.starts_at && item.ends_at ? Math.round((Date.parse(item.ends_at) - Date.parse(item.starts_at)) / 60000) : null
  const long = mins ? (mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)}${mins % 60 ? `h ${mins % 60}m` : mins === 60 ? ' hour' : ' hours'}`) : item.slot === 'all_day' ? 'Drop in any time' : null
  const facts = [session?.level, long, session?.bring && `Bring ${session.bring.charAt(0).toLowerCase()}${session.bring.slice(1)}`].filter(Boolean) as string[]
  const sample = !!(talk || session)
  if (!talk && !facts.length) return null
  const center = align === 'center'
  return (
    <div className={center ? 'mx-auto mt-3 max-w-[32ch]' : 'mt-3'}>
      {talk ? (
        <>
          <p className="font-serif text-[17px] italic leading-snug text-text">“{talk.question}”</p>
          <p className="mt-1.5 text-[14px] leading-snug text-text-soft">
            <span className="font-semibold text-text">{talk.speaker}</span> · {talk.bio}
          </p>
        </>
      ) : (
        <ul className={`flex flex-wrap gap-1.5 ${center ? 'justify-center' : ''}`}>
          {facts.map((f) => (
            <li key={f} className="rounded-full border border-line bg-surface/60 px-2.5 py-0.5 text-[13px] text-text-soft">
              {f}
            </li>
          ))}
        </ul>
      )}
      {sample && <p className="mt-1.5 text-[13px] italic text-text-muted">Sample details</p>}
    </div>
  )
}
