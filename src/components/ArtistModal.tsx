import { animate, motion, useMotionValue, type PanInfo } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { logEvent } from '../lib/events'
import { isKeptBoth, isSaved, keepBoth, removePick, savePick, swapPick, usePlan, planLink } from '../lib/plan'
import { minLabel, overlaps, routeFrom, startMin } from '../lib/schedule'
import { startLabel, timeIST } from '../lib/format'
import { stopPreview } from '../lib/usePreview'
import { useProgramme } from '../lib/useProgramme'
import type { ProgrammeItem, Stage } from '../lib/types'
import { CAT_COLOR, CategoryGlyph, MUSIC, SessionFacts } from './ActCard'
import { BadgeStack } from './PersonBadge'
import { nameList, useFriends } from '../lib/friends'
import { PlanActions } from './PlanActions'
import { StageMark } from './StageMark'
import { BLURBS } from '../data/blurbs'
import { TALKS } from '../data/details'
import { whenWhere } from '../lib/format'
import { togglePreview, usePreviewState } from '../lib/usePreview'
import { INSTAGRAM } from '../data/instagram'
import { ExternalIcon, MapIcon, PauseIcon, PlayIcon } from './icons'

const FIRST_SAVE_KEY = 'bloom.firstSaveTip'

/** Open the artist modal from anywhere: adds ?item=…&from=… to the current URL. */
let origin: { rect: DOMRect; at: number } | null = null

export function useOpenItem() {
  const [params, setParams] = useSearchParams()
  return (id: string, from: string) => {
    // Remember the tapped card so the sheet can grow out of it.
    const el = document.activeElement as HTMLElement | null
    const card = el?.closest('[data-card]') ?? el
    if (card && card !== document.body) origin = { rect: card.getBoundingClientRect(), at: Date.now() }
    const next = new URLSearchParams(params)
    next.set('item', id)
    next.set('from', from)
    setParams(next)
  }
}

/**
 * Full-screen artist modal: the Discover card for one act, over whatever screen opened it.
 * Swipe left/right = other sets on at the same time (browse only). Swipe down anywhere on the
 * sheet, tap the handle or tap above it = close.
 * One main button: Add to my plan.
 */
export function ArtistModal() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const id = params.get('item')
  const from = params.get('from') ?? 'schedule'
  const { items, stages } = useProgramme()
  const plan = usePlan()
  const stageById = useMemo(() => Object.fromEntries(stages.map((s) => [s.id, s])), [stages])
  const item = items.find((i) => i.id === id)
  const { others } = useFriends()
  const [tip, setTip] = useState(false)
  const sheetY = useMotionValue(0)
  const dragged = useRef(false)

  // Sets on at the same moment (start of this one), in stage order, for side-swiping.
  const slot = useMemo(() => {
    if (!item || item.slot !== 'timed') return item ? [item] : []
    const t = startMin(item)
    const order = Object.fromEntries(stages.map((s) => [s.id, s.sort]))
    return items
      .filter((i) => i.slot === 'timed' && i.day === item.day && startMin(i) <= t && t < startMin(i) + (new Date(i.ends_at!).getTime() - new Date(i.starts_at!).getTime()) / 60000)
      .sort((a, b) => (order[a.stage_id!] ?? 9) - (order[b.stage_id!] ?? 9))
  }, [item, items, stages])
  const pos = item ? Math.max(0, slot.findIndex((i) => i.id === item.id)) : 0

  useEffect(() => {
    if (id) void logEvent('open_modal', id, from)
  }, [id, from])

  useEffect(() => {
    if (!id) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      if (e.key === 'ArrowRight') step(1)
      if (e.key === 'ArrowLeft') step(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!item) return null

  function close() {
    stopPreview()
    const next = new URLSearchParams(params)
    next.delete('item')
    next.delete('from')
    setParams(next, { replace: true })
  }

  /** Pulled far or fast enough: the sheet carries on down and closes. Otherwise it settles back. */
  function onSheetDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.y > 90 || (info.offset.y > 20 && info.velocity.y > 500)) animate(sheetY, window.innerHeight, { duration: 0.2 }).then(close)
    else animate(sheetY, 0, { type: 'spring', stiffness: 400, damping: 36 })
  }

  function step(dir: 1 | -1) {
    const target = slot[pos + dir]
    if (!target) return false
    const next = new URLSearchParams(params)
    next.set('item', target.id)
    setParams(next, { replace: true })
    return true
  }

  const saved = plan.includes(item.id)
  const going = others.filter((f) => f.picks.includes(item.id))
  const stage = item.stage_id ? stageById[item.stage_id] : undefined
  const pickedItems = items.filter((i) => plan.includes(i.id) && i.slot === 'timed')
  const clashes = item.slot === 'timed' ? pickedItems.filter((p) => p.id !== item.id && p.day === item.day && overlaps(p, item)) : []
  const clash = clashes.find((c) => !(saved && isKeptBoth(item.id, c.id)))

  function toggle() {
    if (!item) return
    if (isSaved(item.id)) return removePick(item.id, 'modal')
    savePick(item.id, going.length ? 'friends' : 'modal')
    if (!localStorage.getItem(FIRST_SAVE_KEY)) {
      localStorage.setItem(FIRST_SAVE_KEY, '1')
      setTip(true)
    }
  }

  return (
    <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label={item.title}>
      {/* Tap anywhere above the sheet to go back */}
      <motion.button
        aria-label="Back to schedule"
        onClick={close}
        className="absolute inset-0 bg-black/55"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.18 }}
      />
      <motion.div
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[88dvh] max-w-md flex-col touch-none overflow-clip rounded-t-[28px] border-t border-line bg-surface"
        initial={sheetStart()}
        animate={{ y: 0, x: 0, scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 38 }}
        style={{ y: sheetY, transformOrigin: '50% 0%' }}
        drag="y"
        dragDirectionLock
        dragConstraints={{ top: 0 }}
        dragElastic={0}
        dragMomentum={false}
        onPointerDownCapture={() => (dragged.current = false)}
        onDragStart={() => (dragged.current = true)}
        onDragEnd={onSheetDragEnd}
        onClickCapture={(e) => {
          // A swipe that began on a button or link is not a tap on it.
          if (!dragged.current) return
          dragged.current = false
          e.preventDefault()
          e.stopPropagation()
        }}
      >
        {/* A wash of the stage colour at the top of the sheet */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-40" style={{ background: `linear-gradient(${stage?.color ?? '#93B4CF'}38, transparent)` }} />

        <button onClick={close} aria-label="Close" className="relative z-10 mx-auto flex h-7 w-24 items-center justify-center">
          <span aria-hidden className="h-1.5 w-10 rounded-full bg-text/40" />
        </button>
        <div className="relative z-10 flex min-h-9 items-center justify-between px-5">
          <span className="text-[13px] font-medium text-text-soft">
            {item.slot === 'timed' && slot.length > 1 ? `${slot.length} on at ${minLabel(startMin(item))} · swipe sideways` : ''}
          </span>
          {slot.length > 1 && (
            <span className="flex gap-1.5" aria-hidden>
              {slot.map((x, i) => (
                <span key={x.id} className={`h-1.5 rounded-full ${i === pos ? 'w-5 bg-text' : 'w-1.5 bg-text/35'}`} />
              ))}
            </span>
          )}
        </div>

        <SwipeableCard key={item.id} onStep={(d) => (slot[pos + d] ? step(d) : false)}>
          <SheetBody item={item} stage={stage} />
        </SwipeableCard>

        <div className="relative z-10 px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
          {going.length > 0 && (
            <div className="mb-3 flex items-center gap-3 rounded-2xl bg-bg/60 px-4 py-3">
              <BadgeStack people={going} size={26} />
              <p className="min-w-0 flex-1 text-[15px] text-text">
                <span className="font-semibold">{nameList(going)}</span> {going.length > 1 ? 'are' : 'is'} going{saved ? ', and so are you' : ''}
              </p>
            </div>
          )}
          {clash && (
            <div className="mb-3 rounded-2xl border border-terracotta/50 bg-bg/60 p-3">
              <p className="text-[15px] text-text">
                <span className="font-semibold text-terracotta">Clashes</span> with {clash.title} ({stageById[clash.stage_id!]?.name}, {startLabel(clash)})
              </p>
              <div className="mt-2 flex gap-2">
                <button onClick={() => swapPick(item.id, clash.id)} className="min-h-11 flex-1 rounded-full border border-text/40 text-[15px] font-semibold text-text">
                  {saved ? 'Keep only this' : 'Swap for this'}
                </button>
                <button
                  onClick={() => {
                    keepBoth(item.id, clash.id)
                    if (!saved) savePick(item.id, 'modal')
                  }}
                  className="min-h-11 flex-1 rounded-full border border-text/40 text-[15px] font-semibold text-text"
                >
                  Keep both
                </button>
              </div>
            </div>
          )}
          <PlanActions
            saved={saved}
            onAdd={toggle}
            onRemove={() => removePick(item.id, 'modal')}
            afterLabel={from === 'schedule' ? 'Back to schedule' : 'View in plan'}
            onAfter={() => (from === 'schedule' ? close() : (close(), navigate(planLink(item))))}
            color={stage?.color}
            addLabel={going.length === 1 && going[0].name.length <= 12 ? `Join ${going[0].name}` : going.length ? 'Join them' : undefined}
          />
          {tip && from !== 'schedule' && (
            <button onClick={() => navigate('/schedule')} className="mt-2 min-h-11 w-full text-[15px] font-medium text-gold underline underline-offset-4">
              Added. See it on the schedule
            </button>
          )}
          {stage && (
            <div className="mt-1 flex justify-center">
              <Link
                to={`/map?stage=${stage.id}&from=${routeFrom(item, items, plan)}`}
                onClick={stopPreview}
                className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-medium text-text-soft underline underline-offset-4"
              >
                <MapIcon className="h-4 w-4" /> Show {stage.name} on map
              </Link>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  )
}

/** Compact sheet content: art and play on the left, name and when/where on the right, one line, listen links. */
function SheetBody({ item, stage }: { item: ProgrammeItem; stage?: Stage }) {
  const music = MUSIC[item.id]
  const { playing, progress } = usePreviewState(item.id)
  const color = stage?.color ?? CAT_COLOR[item.category]
  const line = item.category === 'music' ? (music ? `${music.genre} · “${music.track}”` : 'No preview yet') : item.category === 'conversation' && TALKS[item.title] ? '' : (BLURBS[item.title] ?? '')
  return (
    <div className="px-5 pt-2">
      <div className="flex items-center gap-4">
        <div className="relative h-28 w-28 shrink-0" data-cover={item.id}>
          {music ? (
            <img src={music.art} alt="" draggable={false} className="h-28 w-28 rounded-2xl object-cover shadow-[0_12px_30px_-10px_rgba(0,0,0,0.7)]" />
          ) : (
            <div className="flex h-28 w-28 items-center justify-center rounded-2xl border border-line" style={{ background: `linear-gradient(150deg, ${color}55, #222B1C 80%)` }}>
              <div className="scale-[0.7]">
                <CategoryGlyph category={item.category} color={color} />
              </div>
            </div>
          )}
          {music && (
            <button
              onClick={() => togglePreview(item.id, music.preview)}
              onPointerDownCapture={(e) => e.stopPropagation()}
              aria-label={playing ? `Pause ${item.title} preview` : `Play 30-second preview of ${item.title}`}
              className="absolute -bottom-2 -right-2 flex h-12 w-12 items-center justify-center rounded-full bg-text text-ink shadow-lg"
            >
              <svg className="absolute inset-0 -rotate-90" viewBox="0 0 48 48" aria-hidden>
                <circle cx="24" cy="24" r="22" fill="none" stroke="#D4B06A" strokeWidth="3.5" strokeDasharray={138.2} strokeDashoffset={138.2 * (1 - progress)} strokeLinecap="round" />
              </svg>
              {playing ? <PauseIcon className="h-5 w-5" /> : <PlayIcon className="h-5 w-5" />}
            </button>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[13px] font-semibold uppercase tracking-[0.14em]" style={{ color }}>
            <StageMark id={stage?.id} color={color} className="h-4 w-4" />
            {item.slot === 'tba' ? 'Coming at BiG 7.0' : (stage?.name ?? 'All day')}
          </p>
          <h2 className="mt-2 text-[26px] leading-[1.15] text-text">{item.title}</h2>
          <p className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[15px] leading-snug text-text-soft">
            <span>{whenWhere(item, undefined, true)}</span>
            {item.slot === 'timed' && (
              <span className="whitespace-nowrap rounded-full border border-line px-2 py-px text-[13px] text-text-muted">Sample time and stage</span>
            )}
          </p>
          {item.previous_starts_at && item.previous_starts_at !== item.starts_at && (
            <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-terracotta-fill px-2.5 py-0.5 text-[13px] font-semibold text-paper">
              Moved · was {timeIST(item.previous_starts_at)}
            </p>
          )}
        </div>
      </div>
      {line && <p className="mt-4 text-[15px] leading-snug text-text-soft">{line}</p>}
      <SessionFacts item={item} align="left" />
      {item.category === 'music' && (
        <p className="mt-1 flex flex-wrap gap-x-5 text-[14px] font-semibold">
          <a href={music?.appleArtist ?? `https://music.apple.com/in/search?term=${encodeURIComponent(item.title)}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 text-text">
            Apple Music <ExternalIcon className="h-3.5 w-3.5" />
          </a>
          <a href={`https://open.spotify.com/search/${encodeURIComponent(music?.artist ?? item.title)}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 text-text">
            Spotify <ExternalIcon className="h-3.5 w-3.5" />
          </a>
          {INSTAGRAM[item.title] && (
            <a
              href={`https://www.instagram.com/${INSTAGRAM[item.title]}/`}
              target="_blank"
              rel="noreferrer"
              aria-label={`Instagram: @${INSTAGRAM[item.title]}`}
              className="inline-flex min-h-11 items-center gap-1 text-text"
            >
              Instagram <ExternalIcon className="h-3.5 w-3.5" />
            </a>
          )}
        </p>
      )}
    </div>
  )
}

/** Sideways only; pulling down is handled by the sheet around it. */
function SwipeableCard({ children, onStep }: { children: React.ReactNode; onStep: (dir: 1 | -1) => boolean }) {
  const x = useMotionValue(0)
  const busy = useRef(false)
  const spring = { type: 'spring', stiffness: 400, damping: 32 } as const

  function onDragEnd(_: unknown, info: PanInfo) {
    if (busy.current) return
    const dir = info.offset.x < -80 || info.velocity.x < -500 ? 1 : info.offset.x > 80 || info.velocity.x > 500 ? -1 : 0
    if (dir) {
      busy.current = true
      animate(x, dir * -420, { duration: 0.16, ease: 'easeIn' }).then(() => {
        if (!onStep(dir as 1 | -1)) {
          busy.current = false
          animate(x, 0, spring)
        }
      })
      return
    }
    animate(x, 0, spring)
  }

  return (
    <motion.div
      className="relative z-10 touch-none"
      style={{ x }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
      drag="x"
      dragDirectionLock
      dragElastic={0.7}
      dragMomentum={false}
      onDragEnd={onDragEnd}
    >
      {children}
    </motion.div>
  )
}

export type { ProgrammeItem }

/** The sheet grows out of the card that was tapped (within the last half second); else it slides up. */
function sheetStart() {
  const o = origin
  origin = null
  if (!o || Date.now() - o.at > 600 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return { y: '100%' }
  const vw = window.innerWidth
  const vh = window.innerHeight
  const w = Math.min(vw, 448)
  return {
    x: o.rect.left + o.rect.width / 2 - vw / 2,
    y: o.rect.top - vh * 0.12,
    scale: Math.max(0.2, o.rect.width / w),
    opacity: 0.5,
  }
}
