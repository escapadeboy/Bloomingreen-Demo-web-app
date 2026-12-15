import { animate, motion, useMotionValue, type PanInfo } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { logEvent } from '../lib/events'
import { isKeptBoth, isSaved, keepBoth, removePick, savePick, swapPick, usePlan } from '../lib/plan'
import { minLabel, overlaps, startMin } from '../lib/schedule'
import { timeIST } from '../lib/format'
import { stopPreview } from '../lib/usePreview'
import { useProgramme } from '../lib/useProgramme'
import type { ProgrammeItem } from '../lib/types'
import { CardBody, MUSIC } from './ActCard'
import { CheckIcon, CloseIcon, LeafIcon, MapIcon } from './icons'

const FIRST_SAVE_KEY = 'bloom.firstSaveTip'

/** Open the artist modal from anywhere: adds ?item=…&from=… to the current URL. */
export function useOpenItem() {
  const [params, setParams] = useSearchParams()
  return (id: string, from: string) => {
    const next = new URLSearchParams(params)
    next.set('item', id)
    next.set('from', from)
    setParams(next)
  }
}

/**
 * Full-screen artist modal: the Discover card for one act, over whatever screen opened it.
 * Swipe left/right = other sets on at the same time (browse only). Swipe down or ✕ = close.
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
  const [tip, setTip] = useState(false)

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

  function step(dir: 1 | -1) {
    const target = slot[pos + dir]
    if (!target) return false
    const next = new URLSearchParams(params)
    next.set('item', target.id)
    setParams(next, { replace: true })
    return true
  }

  const saved = plan.includes(item.id)
  const stage = item.stage_id ? stageById[item.stage_id] : undefined
  const pickedItems = items.filter((i) => plan.includes(i.id) && i.slot === 'timed')
  const clashes = item.slot === 'timed' ? pickedItems.filter((p) => p.id !== item.id && p.day === item.day && overlaps(p, item)) : []
  const clash = clashes.find((c) => !(saved && isKeptBoth(item.id, c.id)))
  const art = MUSIC[item.id]?.art

  function toggle() {
    if (!item) return
    if (isSaved(item.id)) return removePick(item.id, 'modal')
    savePick(item.id, 'modal')
    if (!localStorage.getItem(FIRST_SAVE_KEY)) {
      localStorage.setItem(FIRST_SAVE_KEY, '1')
      setTip(true)
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={item.title} className="fixed inset-0 z-40 flex flex-col overflow-clip bg-bg">
      {/* Blurred art behind */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-clip">
        {art && (
          <div key={art} className="absolute inset-[-40px] bg-cover bg-center opacity-60" style={{ backgroundImage: `url(${art})`, filter: 'blur(36px)' }} />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-bg/60 via-bg/75 to-bg/95" />
      </div>

      {/* Top bar: handle, same-time dots, close */}
      <div className="relative z-10 mx-auto w-full max-w-md px-4 pt-[calc(0.5rem+env(safe-area-inset-top))]">
        <div aria-hidden className="mx-auto h-1.5 w-10 rounded-full bg-text/30" />
        <div className="mt-1 flex min-h-11 items-center justify-between">
          <span className="text-[13px] font-medium text-text-soft">
            {item.slot === 'timed' && slot.length > 1 ? `${slot.length} on at ${minLabel(startMin(item))} · swipe to see` : ''}
          </span>
          <button onClick={close} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full bg-bg/60 text-text">
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>
        {slot.length > 1 && (
          <div className="flex justify-center gap-1.5" aria-hidden>
            {slot.map((s, i) => (
              <span key={s.id} className={`h-1.5 rounded-full ${i === pos ? 'w-5 bg-gold' : 'w-1.5 bg-text/35'}`} />
            ))}
          </div>
        )}
      </div>

      {/* Card: drag sideways to browse same-time sets, down to close */}
      <SwipeableCard key={item.id} onClose={close} onStep={(d) => (slot[pos + d] ? step(d) : false)}>
        <CardBody item={item} stage={stage} withEnd />
      </SwipeableCard>

      {/* Sticky bottom: clash, main action, map */}
      <div className="relative z-10 mx-auto w-full max-w-md px-5 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        {clash && (
          <div className="mb-3 rounded-2xl border border-terracotta/50 bg-bg/80 p-3 text-left">
            <p className="text-[15px] text-text">
              <span className="font-semibold text-terracotta">Clashes</span> with {clash.title} ({stageById[clash.stage_id!]?.name}, {timeIST(clash.starts_at!)})
            </p>
            <div className="mt-2 flex gap-2">
              <button
                onClick={() => swapPick(item.id, clash.id)}
                className="min-h-11 flex-1 rounded-full border border-text/40 text-[15px] font-semibold text-text"
              >
                {saved ? `Drop ${shorten(clash.title)}` : `Swap for this`}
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
        <button
          onClick={toggle}
          aria-pressed={saved}
          className={`flex h-14 w-full items-center justify-center gap-2 rounded-full text-[17px] font-semibold ${
            saved ? 'border border-gold bg-bg/70 text-gold' : 'bg-gold text-ink shadow-[0_6px_0_-2px_#8F7440]'
          }`}
        >
          {saved ? <CheckIcon className="h-5 w-5" /> : <LeafIcon className="h-5 w-5" />}
          {saved ? 'In your plan' : 'Add to my plan'}
        </button>
        {tip && (
          <button
            onClick={() => navigate('/schedule?view=mine')}
            className="mt-2 min-h-11 w-full text-[15px] font-medium text-gold underline underline-offset-4"
          >
            Saved. See your day in My plan
          </button>
        )}
        <div className="mt-1 flex items-center justify-center gap-6">
          {saved && !tip && (
            <button onClick={toggle} className="min-h-11 text-[15px] font-medium text-text-soft underline underline-offset-4">
              Remove
            </button>
          )}
          {stage && (
            <Link
              to={`/map?stage=${stage.id}`}
              onClick={stopPreview}
              className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-medium text-text-soft underline underline-offset-4"
            >
              <MapIcon className="h-4 w-4" /> Show on map
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}

function SwipeableCard({ children, onClose, onStep }: { children: React.ReactNode; onClose: () => void; onStep: (dir: 1 | -1) => boolean }) {
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const busy = useRef(false)
  const spring = { type: 'spring', stiffness: 400, damping: 32 } as const

  function onDragEnd(_: unknown, info: PanInfo) {
    if (busy.current) return
    if (info.offset.y > 120 || info.velocity.y > 700) {
      busy.current = true
      animate(y, 700, { duration: 0.2 }).then(onClose)
      return
    }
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
    animate(y, 0, spring)
  }

  return (
    <motion.div
      className="relative z-10 mx-auto w-full max-w-md min-h-0 flex-1 touch-none"
      style={{ x, y }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
      drag
      dragDirectionLock
      dragElastic={0.7}
      dragMomentum={false}
      onDragEnd={onDragEnd}
    >
      {children}
    </motion.div>
  )
}

function shorten(t: string) {
  return t.length > 16 ? `${t.slice(0, 15)}…` : t
}

export type { ProgrammeItem }
