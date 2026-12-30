import { motion } from 'framer-motion'
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { useOpenItem } from '../components/ArtistModal'
import { CloseIcon, LeafIcon, PauseIcon, PlayIcon } from '../components/icons'
import { MUSIC } from '../components/ActCard'
import { Logo } from '../components/Logo'
import { StageMark } from '../components/StageMark'
import { AMENITIES, GATE, MAP_H, MAP_W, STAGE_POS, placeOf, type Amenity, type AmenityKind, type Point } from '../data/site'
import { walkMinutes } from '../data/walk'
import { DAY_LABEL, startLabel } from '../lib/format'
import { festivalDay, getNow } from '../lib/now'
import { usePlan } from '../lib/plan'
import { dayMinutes, endMin, minLabel, startMin } from '../lib/schedule'
import { stopPreview, togglePreview, usePreviewState, useStopPreviewOnLeave } from '../lib/usePreview'
import type { ProgrammeItem, Stage } from '../lib/types'
import { useProgramme } from '../lib/useProgramme'
import { discUrl, reactToSvgUrl, svgDataUrl } from '../lib/svgArt'

/* ---------------------------------------------------------------------------------------------
 * Map: an illustrated site plan drawn in code (no official artwork). Drag to move, pinch or
 * scroll to zoom, + / − / fit buttons for people who don't pinch. Tap a stage to see what's on.
 * ?stage=bush focuses a stage; ?stage=bush&from=bloom also draws the walking route.
 * ------------------------------------------------------------------------------------------- */

type View = { x: number; y: number; k: number }
type Time = { day: 1 | 2 | 3; min: number }
type Live = { item: ProgrammeItem; p: number }
/** A walk between two picks in your plan, in order. */
type Leg = { a: string; b: string; walk: number; gap: number; tight: boolean; past: boolean }

const DAY_SHORT = { 1: 'Fri 5', 2: 'Sat 6', 3: 'Sun 7' } as const
const SLIDER_FROM = 6 * 60 // 6 AM
const SLIDER_TO = 27 * 60 // 3 AM the next morning
const BOTTOM_BAR = 156 // time bar
type Layer = 'all' | 'stages' | AmenityKind

const LAYERS: { id: Layer; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'stages', label: 'Stages' },
  { id: 'food', label: 'Food' },
  { id: 'water', label: 'Water' },
  { id: 'firstaid', label: 'First aid' },
  { id: 'toilets', label: 'Toilets' },
]

const TOP = 112 // logo + chips overlay
const MAX_K = 2.6

const shortName = (s: Stage) => (s.id === 'aix' ? 'AIX Lounge' : s.id === 'ambient' ? 'Ambient' : s.name.replace(' Stage', ''))

let siteCache: string | null = null

export function MapScreen() {
  const { stages } = useProgramme()
  const [siteUrl, setSiteUrl] = useState(siteCache)
  useEffect(() => {
    if (siteCache) return
    // Drawn once, outside React's render, then kept for later visits to the map.
    queueMicrotask(() => {
      siteCache = reactToSvgUrl(<SiteArt />, MAP_W, MAP_H)
      setSiteUrl(siteCache)
    })
  }, [])
  const [params, setParams] = useSearchParams()
  const selected = params.get('stage')
  const amenityId = params.get('spot')
  const from = params.get('from')
  const [layer, setLayer] = useState<Layer>('all')
  const { items } = useProgramme()
  const plan = usePlan()
  useStopPreviewOnLeave()

  // The map's clock: now during the festival, else Friday evening. The slider moves it.
  const realNow = getNow()
  const today = festivalDay(realNow)
  const nowMin = today ? dayMinutes(realNow.toISOString(), today) : null
  const [time, setTime] = useState<Time>(() => (today && nowMin != null ? { day: today, min: nowMin } : { day: 1, min: 19 * 60 }))
  const atNow = today === time.day && nowMin != null && Math.abs(time.min - nowMin) < 8

  // What's on at each stage at that time, and how far through it is.
  const live = useMemo(() => {
    const out: Record<string, Live> = {}
    for (const i of items) {
      if (i.slot !== 'timed' || i.day !== time.day || !i.stage_id || i.cancelled) continue
      const a = startMin(i)
      const b = endMin(i)
      if (a <= time.min && time.min < b) out[i.stage_id] = { item: i, p: (time.min - a) / (b - a) }
    }
    return out
  }, [items, time])

  // Tonight's trail: your picks that day, in order, as walks between stages.
  const picks = useMemo(
    () => items.filter((i) => i.slot === 'timed' && i.day === time.day && plan.includes(i.id) && i.stage_id && STAGE_POS[i.stage_id]).sort((a, b) => startMin(a) - startMin(b)),
    [items, plan, time.day],
  )
  const legs = useMemo(() => {
    const out: Leg[] = []
    for (let n = 1; n < picks.length; n++) {
      const prev = picks[n - 1]
      const next = picks[n]
      if (prev.stage_id === next.stage_id) continue
      const walk = walkMinutes(prev.stage_id, next.stage_id)
      const gap = startMin(next) - endMin(prev)
      out.push({ a: prev.stage_id!, b: next.stage_id!, walk, gap, tight: gap < walk, past: startMin(next) <= time.min })
    }
    return out
  }, [picks, time.min])

  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 390, h: 700 })
  const [view, setViewState] = useState<View>({ x: 0, y: 0, k: 0.36 })
  // Gestures read the latest view from here (state can lag a frame behind fast fingers), and
  // finger moves are batched to one update per frame so pinching stays smooth.
  const viewRef = useRef(view)
  const frame = useRef(0)
  const setView = useCallback((v: View | ((v: View) => View)) => {
    cancelAnimationFrame(frame.current)
    viewRef.current = typeof v === 'function' ? v(viewRef.current) : v
    setViewState(viewRef.current)
  }, [])
  const setViewSoon = useCallback((v: View) => {
    viewRef.current = v
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => setViewState(viewRef.current))
  }, [])
  const [animate, setAnimate] = useState(false)
  const fitted = useRef(false)

  const panelOpen = !!selected || !!amenityId
  const bottomInset = selected ? Math.round(size.h * 0.42) : panelOpen ? 120 : BOTTOM_BAR

  const fitView = useCallback(
    (w = size.w, h = size.h): View => {
      const k = Math.min((w - 24) / MAP_W, (h - TOP - BOTTOM_BAR) / MAP_H)
      return { k, x: (w - MAP_W * k) / 2, y: TOP + (h - TOP - BOTTOM_BAR - MAP_H * k) / 2 }
    },
    [size],
  )

  const minK = fitView().k * 0.85

  /** Centre one or two points in the space between the chips and the panel. */
  const focus = useCallback(
    (pts: Point[], bottom: number) => {
      const xs = pts.map((p) => p.x)
      const ys = pts.map((p) => p.y)
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
      const availH = size.h - TOP - bottom
      const k = Math.min(pts.length === 1 ? 0.75 : 1.1, (size.w - 120) / Math.max(1, x1 - x0), (availH - 100) / Math.max(1, y1 - y0))
      const cx = (x0 + x1) / 2
      const cy = (y0 + y1) / 2
      setAnimate(true)
      setView({ k, x: size.w / 2 - cx * k, y: TOP + availH / 2 - cy * k })
    },
    [size, setView],
  )

  // Measure the screen; fit the whole site on first load.
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => {
      const w = el.clientWidth
      const h = el.clientHeight
      setSize({ w, h })
      if (!fitted.current) {
        fitted.current = true
        const k = Math.min((w - 24) / MAP_W, (h - TOP - BOTTOM_BAR) / MAP_H)
        setView({ k, x: (w - MAP_W * k) / 2, y: TOP + (h - TOP - BOTTOM_BAR - MAP_H * k) / 2 })
      }
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [setView])

  // Arriving with ?stage= (from "Way" or "Show on map"): fly there, and fit the route if there is one.
  useEffect(() => {
    if (!selected) return
    const to = placeOf(selected)
    if (!to) return
    const start = placeOf(from)
    // Moving the camera when the address changes is the point of this effect.
    // oxlint-disable-next-line react/set-state-in-effect
    focus(start ? [start, to] : [to], Math.round(size.h * 0.42))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, from, size.w, size.h])

  function select(stageId: string | null, spot?: string) {
    const next = new URLSearchParams(params)
    next.delete('stage')
    next.delete('spot')
    next.delete('from')
    if (stageId) next.set('stage', stageId)
    if (spot) next.set('spot', spot)
    setParams(next, { replace: true })
    if (!stageId) stopPreview()
  }

  /* ---------- gestures: drag, pinch, wheel ---------- */
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{ start: View; d0: number; mid0: Point; p0: Point; moved: boolean } | null>(null)
  const suppressClick = useRef(false)

  const clampView = useCallback(
    (v: View): View => {
      const k = Math.min(MAX_K, Math.max(minK, v.k))
      // Keep at least a quarter of the map on screen.
      const minX = size.w * 0.25 - MAP_W * k
      const maxX = size.w * 0.75
      const minY = size.h * 0.25 - MAP_H * k
      const maxY = size.h * 0.75
      return { k, x: Math.min(maxX, Math.max(minX, v.x)), y: Math.min(maxY, Math.max(minY, v.y)) }
    },
    [minK, size],
  )

  function local(e: { clientX: number; clientY: number }): Point {
    const r = box.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  function beginGesture() {
    const pts = [...pointers.current.values()]
    const mid = pts.length > 1 ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 } : pts[0]
    const d0 = pts.length > 1 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0
    gesture.current = { start: viewRef.current, d0, mid0: mid, p0: pts[0], moved: gesture.current?.moved ?? false }
  }

  function onPointerDown(e: React.PointerEvent) {
    if ((e.target as HTMLElement).closest('[data-overlay]')) return
    pointers.current.set(e.pointerId, local(e))
    suppressClick.current = false
    setAnimate(false)
    // Two fingers: hold both, so the pinch keeps going even when a finger slides over a pin.
    if (pointers.current.size > 1) {
      for (const id of pointers.current.keys()) {
        try {
          box.current?.setPointerCapture(id)
        } catch {
          /* pointer already gone */
        }
      }
    }
    beginGesture()
    if (pointers.current.size > 1) gesture.current!.moved = true // a pinch is never a tap
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return
    pointers.current.set(e.pointerId, local(e))
    const g = gesture.current
    const pts = [...pointers.current.values()]
    if (pts.length > 1 && g.d0) {
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 }
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
      const k = Math.min(MAX_K, Math.max(minK, g.start.k * (d / g.d0)))
      const mx = (g.mid0.x - g.start.x) / g.start.k
      const my = (g.mid0.y - g.start.y) / g.start.k
      g.moved = true
      setViewSoon(clampView({ k, x: mid.x - mx * k, y: mid.y - my * k }))
    } else {
      const dx = pts[0].x - g.p0.x
      const dy = pts[0].y - g.p0.y
      if (!g.moved && Math.hypot(dx, dy) < 6) return
      if (!g.moved) {
        g.moved = true
        box.current?.setPointerCapture(e.pointerId)
      }
      setViewSoon(clampView({ ...g.start, x: g.start.x + dx, y: g.start.y + dy }))
    }
  }

  function onPointerUp(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId)
    if (gesture.current?.moved) suppressClick.current = true
    if (pointers.current.size) beginGesture()
    else gesture.current = null
  }

  // Mouse wheel / trackpad zoom around the cursor (non-passive so the page doesn't scroll).
  useEffect(() => {
    const el = box.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const p = local(e)
      setAnimate(false)
      setView((v) => {
        const k = Math.min(MAX_K, Math.max(minK, v.k * Math.exp(-e.deltaY * 0.0015)))
        return clampView({ k, x: p.x - ((p.x - v.x) / v.k) * k, y: p.y - ((p.y - v.y) / v.k) * k })
      })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [minK, clampView, setView])

  function zoomBy(f: number) {
    setAnimate(true)
    setView((v) => {
      const cx = size.w / 2
      const cy = TOP + (size.h - TOP - bottomInset) / 2
      const k = Math.min(MAX_K, Math.max(minK, v.k * f))
      return clampView({ k, x: cx - ((cx - v.x) / v.k) * k, y: cy - ((cy - v.y) / v.k) * k })
    })
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && panelOpen) select(null)
      if (e.key === '+' || e.key === '=') zoomBy(1.4)
      if (e.key === '-') zoomBy(1 / 1.4)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const toScreen = (p: Point) => ({ left: p.x * view.k + view.x, top: p.y * view.k + view.y })
  const trans = animate ? 'transform 380ms cubic-bezier(.2,.8,.2,1), left 380ms cubic-bezier(.2,.8,.2,1), top 380ms cubic-bezier(.2,.8,.2,1)' : 'none'

  const dim = (kind: 'stage' | AmenityKind) =>
    layer === 'all' || (layer === 'stages' ? kind === 'stage' || kind === 'gate' : kind === layer || kind === 'gate') ? 1 : 0.22

  const routeStart = selected ? placeOf(from) : null
  const routeEnd = selected ? placeOf(selected) : null
  const walk = from && selected ? walkMinutes(from, selected) : 0
  const fromName = from === 'gate' ? 'the entry gate' : stages.find((s) => s.id === from)?.name
  const showTrail = !routeStart && !panelOpen && (layer === 'all' || layer === 'stages') && legs.length > 0

  return (
    <div
      ref={box}
      className="relative h-[calc(100dvh-3.5rem-env(safe-area-inset-bottom)-var(--offline-h,0px))] touch-none select-none overflow-hidden bg-[#141C10]"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClickCapture={(e) => {
        if (suppressClick.current) {
          e.stopPropagation()
          e.preventDefault()
          suppressClick.current = false
        }
      }}
    >
      {/* Forest beyond the fence: two tiled pictures (see lib/svgArt for why they are pictures). */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `url("${OUTER_TILES[0].url}"), url("${OUTER_TILES[1].url}")`,
          backgroundSize: `${OUTER_TILES[0].size * view.k}px, ${OUTER_TILES[1].size * view.k}px`,
          backgroundPosition: `${view.x}px ${view.y}px, ${view.x}px ${view.y}px`,
          transition: animate ? 'background-size 380ms cubic-bezier(.2,.8,.2,1), background-position 380ms cubic-bezier(.2,.8,.2,1)' : 'none',
        }}
      />
      {/* The drawn site: scales with zoom. */}
      {siteUrl && <img
        alt=""
        aria-hidden
        draggable={false}
        src={siteUrl}
        width={MAP_W}
        height={MAP_H}
        className="pointer-events-none absolute left-0 top-0 max-w-none origin-top-left"
        style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`, transition: trans }}
      />}
      <svg
        width={MAP_W}
        height={MAP_H}
        viewBox={`0 0 ${MAP_W} ${MAP_H}`}
        className="absolute left-0 top-0 origin-top-left overflow-visible"
        style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`, transition: trans }}
        aria-hidden
        onClick={() => panelOpen && select(null)}
      >
        {Object.entries(live).map(([id, l]) => STAGE_POS[id] && <LiveGlow key={id} at={STAGE_POS[id]} color={stages.find((s) => s.id === id)?.color ?? '#D4B06A'} big={id === 'bloom'} seed={l.item.id} />)}
        {showTrail && <Trail legs={legs} k={view.k} />}
        {routeStart && routeEnd && <Route a={routeStart} b={routeEnd} k={view.k} />}
      </svg>

      {/* Pins: fixed size on screen, so they stay readable and tappable at any zoom. */}
      <div className="pointer-events-none absolute inset-0">
        {AMENITIES.map((a) => (
          <AmenityPin key={a.id} a={a} pos={toScreen(a)} trans={trans} opacity={dim(a.kind)} active={amenityId === a.id} onTap={() => select(null, a.id)} />
        ))}
        {stages.map((s) => {
          const p = STAGE_POS[s.id]
          if (!p) return null
          return <StagePin key={s.id} stage={s} pos={toScreen(p)} trans={trans} opacity={dim('stage')} active={selected === s.id} live={live[s.id]} showAct={view.k >= 0.3} onTap={() => select(s.id)} />
        })}
        {routeStart && routeEnd && walk > 0 && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-[#93B4CF] px-2.5 py-1 text-[13px] font-bold text-ink shadow-lg"
            style={{ ...toScreen(curveMid(routeStart, routeEnd)), transition: trans }}
          >
            {walk} min walk
          </div>
        )}
        {showTrail &&
          trailLabels(legs).map((l) => (
            <div
              key={`${l.a}-${l.b}`}
              className={`absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full px-2 py-0.5 text-[13px] font-bold shadow-lg ${l.tight ? 'bg-terracotta text-ink' : 'bg-gold text-ink'}`}
              style={{ ...toScreen(curveMid(STAGE_POS[l.a], STAGE_POS[l.b])), transition: trans, opacity: l.past ? 0.45 : 1 }}
            >
              {l.gap < 0 ? `Clash · ${l.walk} min walk` : l.tight ? `Tight · ${l.walk} min walk` : `${l.walk} min`}
            </div>
          ))}
      </div>

      {/* Top: logo, note, layer chips. */}
      <div data-overlay className="absolute inset-x-0 top-0 z-10 bg-gradient-to-b from-bg via-bg/90 to-transparent px-4 pb-4 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <div className="flex items-center justify-between">
          <Logo />
          <span className="text-[13px] text-text-muted">Illustrated · not to scale</span>
        </div>
        <div role="tablist" aria-label="Show on map" className="mt-2 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
          {LAYERS.map((l) => (
            <button
              key={l.id}
              role="tab"
              aria-selected={layer === l.id}
              onClick={() => setLayer(l.id)}
              className={`min-h-11 shrink-0 rounded-full px-3.5 text-[14px] font-medium ${
                layer === l.id ? 'bg-text text-ink' : 'border border-text/25 bg-bg/70 text-text'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {/* Zoom controls (no pinch needed). */}
      <div
        data-overlay
        className="absolute right-3 z-10 flex flex-col gap-2 transition-[bottom] duration-300"
        style={{ bottom: panelOpen ? (selected ? size.h * 0.42 + 12 : 96) : BOTTOM_BAR + 4 }}
      >
        <MapButton label="Zoom in" onClick={() => zoomBy(1.4)}>
          <path d="M12 5v14M5 12h14" />
        </MapButton>
        <MapButton label="Zoom out" onClick={() => zoomBy(1 / 1.4)}>
          <path d="M5 12h14" />
        </MapButton>
        <MapButton
          label="Fit the whole site"
          onClick={() => {
            setAnimate(true)
            setView(fitView())
          }}
        >
          <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
        </MapButton>
      </div>

      {selected && (
        <StagePanel stageId={selected} walk={walk} fromName={fromName} time={time} atNow={atNow} onClose={() => select(null)} />
      )}
      {!selected && amenityId && (
        <AmenityPanel a={AMENITIES.find((a) => a.id === amenityId)} onClose={() => select(null)} />
      )}
      {!panelOpen && (
        <BottomBar
          time={time}
          setTime={setTime}
          today={today}
          nowMin={nowMin}
          atNow={atNow}
          liveCount={Object.keys(live).length}
          stops={picks.length}
        />
      )}
    </div>
  )
}

/* ---------- pins ---------- */
/** Stages near the right edge show their name on the left, so it isn't cut off. */
const LABEL_LEFT = new Set(['maya'])

function StagePin({ stage, pos, trans, opacity, active, live, showAct, onTap }: { stage: Stage; pos: { left: number; top: number }; trans: string; opacity: number; active: boolean; live?: Live; showAct: boolean; onTap: () => void }) {
  return (
    <button
      data-pin
      onClick={onTap}
      aria-label={live ? `${stage.name}: ${live.item.title} is on` : `${stage.name}: see what's on`}
      className={`pointer-events-auto absolute flex min-h-11 -translate-y-1/2 items-center gap-1.5 ${LABEL_LEFT.has(stage.id) ? '-translate-x-[calc(100%-22px)] flex-row-reverse' : '-translate-x-[22px]'}`}
      style={{ ...pos, transition: `${trans}${trans === 'none' ? '' : ', opacity 200ms'}`, opacity }}
    >
      <span
        className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full shadow-[0_4px_14px_rgba(0,0,0,0.55)] ${active ? 'ring-4 ring-text' : 'ring-2 ring-bg'}`}
        style={{ backgroundImage: discUrl(stage.color), backgroundSize: '100% 100%' }}
      >
        <StageMark id={stage.id} color="#161D13" className="h-6 w-6" />
        {live && <ProgressRing p={live.p} color={stage.color} />}
      </span>
      <span className={`flex max-w-[132px] flex-col rounded-2xl px-2 py-0.5 shadow ${LABEL_LEFT.has(stage.id) ? 'items-end' : ''} ${active ? 'bg-text text-ink' : 'bg-bg/85 text-text'}`}>
        <span className="whitespace-nowrap text-[13px] font-bold leading-tight">{shortName(stage)}</span>
        {live && showAct && <span className={`max-w-full truncate text-[13px] leading-tight ${active ? 'text-ink/80' : 'text-text-soft'}`}>{live.item.title}</span>}
      </span>
    </button>
  )
}

const AMENITY_STYLE: Record<AmenityKind, { bg: string; fg: string }> = {
  food: { bg: '#D4B06A', fg: '#161D13' },
  water: { bg: '#93B4CF', fg: '#161D13' },
  firstaid: { bg: '#EFE6D2', fg: '#B5462C' },
  toilets: { bg: '#C595BA', fg: '#161D13' },
  parking: { bg: '#EFE6D2', fg: '#161D13' },
  gate: { bg: '#EFE6D2', fg: '#161D13' },
  isle: { bg: 'transparent', fg: '#EFE6D2' },
}

function AmenityPin({ a, pos, trans, opacity, active, onTap }: { a: Amenity; pos: { left: number; top: number }; trans: string; opacity: number; active: boolean; onTap: () => void }) {
  const st = AMENITY_STYLE[a.kind]
  if (a.kind === 'isle')
    return (
      <button
        data-pin
        onClick={onTap}
        className="pointer-events-auto absolute min-h-11 -translate-x-1/2 -translate-y-1/2 px-2 font-serif text-[15px] italic text-text"
        style={{ ...pos, transition: trans, opacity, textShadow: '0 1px 6px #000' }}
      >
        The Isle
      </button>
    )
  const big = a.kind === 'gate' || a.kind === 'parking'
  return (
    <button
      data-pin
      onClick={onTap}
      aria-label={a.label}
      className="pointer-events-auto absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
      style={{ ...pos, transition: trans, opacity }}
    >
      <span
        className={`flex items-center justify-center rounded-full shadow-[0_3px_10px_rgba(0,0,0,0.5)] ${big ? 'h-9 w-9' : 'h-7 w-7'} ${active ? 'ring-4 ring-text' : 'ring-2 ring-bg'}`}
        style={{ backgroundImage: st.bg === 'transparent' ? undefined : discUrl(st.bg), backgroundSize: '100% 100%', color: st.fg }}
      >
        <AmenityGlyph kind={a.kind} />
      </span>
    </button>
  )
}

function AmenityGlyph({ kind }: { kind: AmenityKind }) {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  if (kind === 'toilets') return <span className="text-[13px] font-extrabold">WC</span>
  if (kind === 'parking') return <span className="text-[17px] font-extrabold">P</span>
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden>
      {kind === 'food' && (
        <g {...p}>
          <path d="M4 12h16a8 8 0 0 1-16 0z" />
          <path d="M9 8c0-2 2-2 2-4M13 8c0-2 2-2 2-4" />
        </g>
      )}
      {kind === 'water' && <path d="M12 3c3 4.5 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 3-6.5 6-11z" fill="currentColor" />}
      {kind === 'firstaid' && <path d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z" fill="currentColor" />}
      {kind === 'gate' && (
        <g {...p}>
          <path d="M4 20V10a8 8 0 0 1 16 0v10" />
          <path d="M9 20v-7h6v7" />
        </g>
      )}
    </svg>
  )
}

function MapButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="flex h-11 w-11 items-center justify-center rounded-full border border-text/25 bg-bg/90 text-text shadow-lg"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {children}
      </svg>
    </button>
  )
}

/* ---------- panels ---------- */
function StagePanel({ stageId, walk, fromName, time, atNow, onClose }: { stageId: string; walk: number; fromName?: string; time: Time; atNow: boolean; onClose: () => void }) {
  const { items, stages } = useProgramme()
  const plan = usePlan()
  const openItem = useOpenItem()
  const stage = stages.find((s) => s.id === stageId)
  const today = festivalDay(getNow())
  const [day, setDay] = useState<1 | 2 | 3>(time.day)
  // "Now" follows the map's clock, so the time slider and this list agree.
  const nowM = time.day === day ? time.min : null

  const list = useMemo(
    () => items.filter((i) => i.stage_id === stageId && i.day === day && i.slot === 'timed').sort((a, b) => startMin(a) - startMin(b)),
    [items, stageId, day],
  )
  const allDay = items.filter((i) => i.stage_id === stageId && i.day === day && i.slot !== 'timed')
  const onNow = nowM == null ? undefined : list.find((i) => startMin(i) <= nowM && endMin(i) > nowM)
  const upNext = nowM == null ? undefined : list.find((i) => startMin(i) > nowM)
  const peek = stage?.is_music ? (onNow ?? upNext) : undefined
  const listRef = useRef<HTMLUListElement>(null)

  // Scroll to what's on now (or next) when the panel opens during the festival.
  useEffect(() => {
    if (nowM == null) return
    const idx = list.findIndex((i) => endMin(i) > nowM)
    const el = listRef.current?.children[Math.max(0, idx)] as HTMLElement | undefined
    el?.scrollIntoView({ block: 'nearest' })
  }, [list, nowM])

  if (!stage) return null
  return (
    <section
      data-overlay
      aria-label={stage.name}
      className="absolute inset-x-0 bottom-0 z-20 flex max-h-[42%] flex-col rounded-t-[24px] border-t border-line bg-surface shadow-[0_-12px_30px_rgba(0,0,0,0.5)]"
      style={{ backgroundImage: `linear-gradient(180deg, ${stage.color}26, transparent 120px)` }}
    >
      <h1 className="sr-only">Map</h1>
      <header className="flex items-start gap-3 px-4 pb-2 pt-3">
        <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={{ background: stage.color }}>
          <StageMark id={stage.id} color="#161D13" className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-serif text-[22px] font-semibold leading-tight text-text">{stage.name}</h2>
          <p className="text-[13px] text-text-soft">
            {walk > 0 && fromName ? (
              <>
                <span className="font-semibold text-[#93B4CF]">{walk} min walk</span> from {fromName}
              </>
            ) : stage.is_music ? (
              (stage.id === 'ambient' ? 'Ambient music' : 'Music stage')
            ) : (
              'Workshops and experiences'
            )}
          </p>
        </div>
        <button onClick={onClose} aria-label="Close" className="-mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-text-soft">
          <CloseIcon className="h-6 w-6" />
        </button>
      </header>
      {peek && MUSIC[peek.id]?.preview && <SoundPeek item={peek} on={peek === onNow} atNow={atNow} />}
      <div className="flex gap-1.5 px-4 pb-2">
        {([1, 2, 3] as const).map((d) => (
          <button
            key={d}
            onClick={() => setDay(d)}
            className={`min-h-9 rounded-full px-3 text-[13px] font-medium ${day === d ? 'bg-text text-ink' : 'border border-text/25 text-text'}`}
          >
            {DAY_LABEL[d].slice(0, 5)}
            {today === d && <span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-terracotta align-middle" />}
          </button>
        ))}
      </div>
      <ul ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-2 pb-3 [touch-action:pan-y]">
        {list.length === 0 && allDay.length === 0 && <li className="px-2 py-3 text-[15px] text-text-soft">Nothing listed here on {DAY_LABEL[day]}.</li>}
        {allDay.map((i) => (
          <li key={i.id}>
            <button onClick={() => openItem(i.id, 'map')} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left">
              <span className="w-[68px] shrink-0 text-[13px] font-semibold text-text-soft">All day</span>
              <span className="truncate text-[15px] text-text">{i.title}</span>
            </button>
          </li>
        ))}
        {list.map((i) => {
          const saved = plan.includes(i.id)
          const live = nowM != null && startMin(i) <= nowM && endMin(i) > nowM
          return (
            <li key={i.id}>
              <button
                onClick={() => openItem(i.id, 'map')}
                className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left ${saved ? 'text-ink' : 'text-text'}`}
                style={saved ? { background: stage.color } : undefined}
              >
                <span className={`w-[78px] shrink-0 whitespace-nowrap font-serif text-[14px] font-semibold ${saved ? 'text-ink' : 'text-text-soft'}`}>{startLabel(i)}</span>
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{i.title}</span>
                {live && (
                  <span className="shrink-0 rounded-full bg-terracotta-fill px-2 py-0.5 text-[13px] font-bold text-paper">{atNow ? 'Now' : 'On'}</span>
                )}
                {saved && <LeafIcon className="h-4 w-4 shrink-0 text-ink/80" />}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

const AMENITY_NOTE: Partial<Record<AmenityKind, string>> = {
  water: 'Free refills. Bring your own bottle, it is a plastic-free festival.',
  food: 'Food stalls and drinks.',
  firstaid: 'Medical team on site through the night.',
  toilets: 'Toilets and hand wash.',
  gate: 'Entry and exit. Wristband check.',
  parking: 'Car and bike parking.',
  isle: 'A small island in the lake.',
}

function AmenityPanel({ a, onClose }: { a?: Amenity; onClose: () => void }) {
  if (!a) return null
  return (
    <section data-overlay className="absolute inset-x-3 bottom-3 z-20 flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 pl-4 shadow-xl">
      <div className="min-w-0 flex-1">
        <h2 className="text-[16px] font-semibold text-text">{a.label}</h2>
        <p className="text-[13px] text-text-soft">{AMENITY_NOTE[a.kind]}</p>
      </div>
      <button onClick={onClose} aria-label="Close" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-text-soft">
        <CloseIcon className="h-5 w-5" />
      </button>
    </section>
  )
}

/* ---------- route ---------- */
function curveCtrl(a: Point, b: Point): Point {
  const mx = (a.x + b.x) / 2
  const my = (a.y + b.y) / 2
  const dx = b.x - a.x
  const dy = b.y - a.y
  return { x: mx - dy * 0.18, y: my + dx * 0.18 }
}
/** Midpoint of the quadratic curve (t = 0.5). */
function curveMid(a: Point, b: Point): Point {
  const c = curveCtrl(a, b)
  return { x: 0.25 * a.x + 0.5 * c.x + 0.25 * b.x, y: 0.25 * a.y + 0.5 * c.y + 0.25 * b.y }
}

function Route({ a, b, k }: { a: Point; b: Point; k: number }) {
  const c = curveCtrl(a, b)
  const d = `M${a.x} ${a.y} Q${c.x} ${c.y} ${b.x} ${b.y}`
  const s = 1 / Math.max(k, 0.3) // keep the line about the same thickness on screen
  return (
    // Keyed on the two ends, so a new route draws itself from where you are to the stage.
    <g key={`${a.x},${a.y}-${b.x},${b.y}`}>
      <motion.path
        d={d}
        fill="none"
        stroke="#93B4CF"
        strokeOpacity="0.28"
        strokeWidth={16 * s}
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.7, ease: [0.3, 0.7, 0.3, 1] }}
      />
      <motion.path
        d={d}
        fill="none"
        stroke="#93B4CF"
        strokeWidth={4 * s}
        strokeLinecap="round"
        strokeDasharray={`${10 * s} ${8 * s}`}
        className="river-flow"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.55, duration: 0.3 }}
      />
      <motion.circle
        cx={a.x}
        cy={a.y}
        r={9 * s}
        fill="#93B4CF"
        stroke="#161D13"
        strokeWidth={3 * s}
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 500, damping: 22 }}
        style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
      />
    </g>
  )
}

/* ---------- the drawn site ---------- */
const LAKE = { cx: 190, cy: 300, rx: 175, ry: 135 }

const PATHS: [Point, Point][] = [
  [GATE, STAGE_POS.aix],
  [GATE, { x: 210, y: 1300 }],
  [STAGE_POS.aix, STAGE_POS.bush],
  [STAGE_POS.aix, STAGE_POS.leela],
  [STAGE_POS.aix, { x: 770, y: 1080 }],
  [STAGE_POS.bush, STAGE_POS.ambient],
  [STAGE_POS.ambient, STAGE_POS.bloom],
  [STAGE_POS.bloom, STAGE_POS.leela],
  [STAGE_POS.bloom, STAGE_POS.maya],
  [STAGE_POS.maya, STAGE_POS.prana],
  [STAGE_POS.leela, STAGE_POS.maya],
  [STAGE_POS.bloom, { x: 360, y: 380 }],
  [STAGE_POS.ambient, { x: 300, y: 500 }],
  [STAGE_POS.bush, { x: 400, y: 790 }],
]

function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const TREES = (() => {
  const r = rng(7)
  const pathPts = PATHS.flatMap(([a, b]) => {
    const c = curveCtrl(a, b)
    return Array.from({ length: 24 }, (_, i) => {
      const t = i / 23
      return { x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y }
    })
  })
  const clear = [...Object.values(STAGE_POS).map((p) => ({ ...p, r: 105 })), ...AMENITIES.map((a) => ({ x: a.x, y: a.y, r: 50 }))]
  const out: { x: number; y: number; r: number; c: number }[] = []
  for (let n = 0; n < 1400 && out.length < 420; n++) {
    const x = 30 + r() * (MAP_W - 60)
    const y = 30 + r() * (MAP_H - 60)
    if (((x - LAKE.cx) / (LAKE.rx + 25)) ** 2 + ((y - LAKE.cy) / (LAKE.ry + 25)) ** 2 < 1) continue
    if (clear.some((p) => Math.hypot(p.x - x, p.y - y) < p.r)) continue
    if (pathPts.some((p) => Math.hypot(p.x - x, p.y - y) < 30)) continue
    if (y > 1230 && x < 330) continue // parking
    out.push({ x, y, r: 12 + r() * 14, c: Math.floor(r() * 4) })
  }
  return out
})()

const TREE_FILL = ['#1E2B17', '#25351C', '#2B3C20', '#213019']

/** Forest beyond the festival fence: two tree tiles of different sizes laid over each other, so the
 * repeat is hard to spot. Trees that cross a tile edge are drawn on the far side too, so tiles join. */
const OUTER_TILES = (() => {
  const fill = ['#18230F', '#1C2814', '#213019', '#1A2513']
  const tile = (seed: number, size: number, n: number, base: string) => {
    const r = rng(seed)
    let body = base ? `<rect width="${size}" height="${size}" fill="${base}"/>` : ''
    for (let t = 0; t < n; t++) {
      const x = r() * size
      const y = r() * size
      const rad = 13 + r() * 16
      const c = fill[Math.floor(r() * 4)]
      for (const dx of [0, -size, size])
        for (const dy of [0, -size, size])
          body += `<circle cx="${(x + dx).toFixed(1)}" cy="${(y + dy).toFixed(1)}" r="${rad.toFixed(1)}" fill="${c}"/><circle cx="${(x + dx - rad * 0.3).toFixed(1)}" cy="${(y + dy - rad * 0.3).toFixed(1)}" r="${(rad * 0.45).toFixed(1)}" fill="#2C3D22" fill-opacity=".5"/>`
    }
    return { size, url: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${body}</svg>`) }
  }
  return [tile(11, 230, 15, ''), tile(23, 370, 22, '#141C10')]
})()

const SITE_EDGE = 'M70 120 C220 30 640 20 900 110 C980 300 990 700 950 1000 C930 1200 860 1370 600 1385 C380 1395 130 1390 60 1280 C20 1000 30 400 70 120 Z'

const SiteArt = memo(function SiteArt() {
  return (
    <g>
      {/* Site ground, with a clear gold fence line so the festival grounds stand out from the forest. */}
      <path d={SITE_EDGE} fill="#1D2818" />
      <path d={SITE_EDGE} fill="none" stroke="#D4B06A" strokeOpacity="0.16" strokeWidth="34" strokeLinejoin="round" />
      <path d={SITE_EDGE} fill="none" stroke="#D4B06A" strokeOpacity="0.9" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="22 14" />
      {/* Stream from the lake. */}
      <path d="M250 420 C300 560 140 640 170 780 C200 920 90 1000 120 1160" fill="none" stroke="#1F3A45" strokeWidth="14" strokeLinecap="round" />
      {/* Lake with The Isle. */}
      <ellipse {...LAKE} fill="#1F3A45" />
      <ellipse cx={LAKE.cx} cy={LAKE.cy} rx={LAKE.rx - 18} ry={LAKE.ry - 16} fill="none" stroke="#2C4D5A" strokeWidth="2" />
      <ellipse cx="175" cy="300" rx="62" ry="40" fill="#2A3A20" />
      <circle cx="160" cy="292" r="14" fill="#33472A" />
      <circle cx="188" cy="306" r="11" fill="#2E4125" />
      {/* Parking. */}
      <rect x="120" y="1250" width="190" height="100" rx="14" fill="#222A1C" stroke="#3A4730" strokeWidth="2" />
      {[150, 180, 210, 240, 270].map((x) => (
        <path key={x} d={`M${x} 1262v32M${x} 1306v32`} stroke="#3A4730" strokeWidth="2" />
      ))}
      {/* Paths. */}
      {PATHS.map(([a, b], i) => {
        const c = curveCtrl(a, b)
        const d = `M${a.x} ${a.y} Q${c.x} ${c.y} ${b.x} ${b.y}`
        return (
          <g key={i}>
            <path d={d} fill="none" stroke="#2E3925" strokeWidth="22" strokeLinecap="round" />
            <path d={d} fill="none" stroke="#3C4A31" strokeWidth="12" strokeLinecap="round" />
          </g>
        )
      })}
      {/* Clearings for each stage. */}
      {Object.entries(STAGE_POS).map(([id, p]) => (
        <circle key={id} cx={p.x} cy={p.y} r={id === 'bloom' ? 92 : 70} fill="#263020" stroke="#34412B" strokeWidth="2" />
      ))}
      {/* Forest. */}
      {TREES.map((t, i) => (
        <g key={i}>
          <circle cx={t.x} cy={t.y} r={t.r} fill={TREE_FILL[t.c]} />
          <circle cx={t.x - t.r * 0.3} cy={t.y - t.r * 0.3} r={t.r * 0.45} fill="#34482A" opacity="0.55" />
        </g>
      ))}
    </g>
  )
})

/* ---------- living map: live glow, trail, sound peek, clock, quick actions ---------- */
function ProgressRing({ p, color }: { p: number; color: string }) {
  const r = 26
  const c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 60 60" className="pointer-events-none absolute -inset-2 h-[60px] w-[60px] -rotate-90" aria-hidden>
      <circle cx="30" cy="30" r={r} fill="none" stroke="#161D13" strokeOpacity="0.55" strokeWidth="3" />
      <circle cx="30" cy="30" r={r} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeDasharray={`${c * Math.max(0.02, p)} ${c}`} />
    </svg>
  )
}

/** A soft pool of the stage's colour while a set is on. Breathes slowly; still under reduced motion. */
function LiveGlow({ at, color, big, seed }: { at: Point; color: string; big: boolean; seed: string }) {
  const id = `glow-${seed}`
  const r = big ? 150 : 120
  return (
    <g>
      <defs>
        <radialGradient id={id}>
          <stop offset="0" stopColor={color} stopOpacity="0.55" />
          <stop offset="0.45" stopColor={color} stopOpacity="0.2" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={at.x} cy={at.y} r={r} fill={`url(#${id})`} className="live-glow" style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />
    </g>
  )
}

/** One label per pair of stages (going back and forth would stack them): the next walk you'll make. */
function trailLabels(legs: Leg[]): Leg[] {
  const byPair = new Map<string, Leg>()
  for (const l of legs) {
    const key = [l.a, l.b].sort().join('|')
    const had = byPair.get(key)
    if (!had || (had.past && !l.past)) byPair.set(key, l)
  }
  return [...byPair.values()]
}

/** Your picks for the day as a dotted gold path, stage to stage. Walks already made fade back. */
function Trail({ legs, k }: { legs: Leg[]; k: number }) {
  const s = 1 / Math.max(k, 0.3)
  return (
    <g>
      {legs.map((l, n) => {
        const a = STAGE_POS[l.a]
        const b = STAGE_POS[l.b]
        const c = curveCtrl(a, b)
        const d = `M${a.x} ${a.y} Q${c.x} ${c.y} ${b.x} ${b.y}`
        const color = l.tight ? '#E08462' : '#D4B06A'
        return (
          <g key={n} opacity={l.past ? 0.4 : 1}>
            <path d={d} fill="none" stroke={color} strokeOpacity="0.22" strokeWidth={12 * s} strokeLinecap="round" />
            <path d={d} fill="none" stroke={color} strokeWidth={5 * s} strokeLinecap="round" strokeDasharray={`${0.5 * s} ${11 * s}`} />
          </g>
        )
      })}
    </g>
  )
}

/** Tap a music stage and hear who's on (or next): the nearest thing to walking past it. */
function SoundPeek({ item, on, atNow }: { item: ProgrammeItem; on: boolean; atNow: boolean }) {
  const m = MUSIC[item.id]!
  const { playing, progress } = usePreviewState(item.id)
  const lead = on ? (atNow ? 'On now' : 'On then') : `Next, ${startLabel(item)}`
  return (
    <button
      onClick={() => togglePreview(item.id, m.preview, 'map')}
      aria-label={playing ? `Pause ${item.title}` : `Hear ${item.title}`}
      className="relative mx-4 mb-2 flex min-h-12 items-center gap-3 overflow-hidden rounded-2xl bg-bg/60 px-2 py-1.5 text-left"
    >
      <span className="absolute inset-y-0 left-0 bg-gold/15" style={{ width: `${progress * 100}%` }} aria-hidden />
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold text-ink">
        {playing ? <PauseIcon className="h-4 w-4" /> : <PlayIcon className="h-4 w-4" />}
      </span>
      <span className="relative min-w-0 flex-1">
        <span className="block text-[13px] text-text-soft">{lead}</span>
        <span className="block truncate text-[15px] font-semibold text-text">
          {item.title} <span className="font-normal text-text-soft">· “{m.track}”</span>
        </span>
      </span>
    </button>
  )
}

function BottomBar(props: {
  time: Time
  setTime: (t: Time) => void
  today: 1 | 2 | 3 | null
  nowMin: number | null
  atNow: boolean
  liveCount: number
  stops: number
}) {
  const { time, setTime, today, nowMin, atNow, liveCount, stops } = props
  const min = Math.min(SLIDER_TO, Math.max(SLIDER_FROM, time.min))
  const status = liveCount ? `${liveCount} ${liveCount === 1 ? 'stage' : 'stages'} on` : 'Quiet hour'
  return (
    <div data-overlay className="absolute inset-x-0 bottom-0 z-10 px-3 pb-3">
      <div className="rounded-2xl border border-line bg-surface/95 px-3 pb-1 pt-2 shadow-[0_-8px_24px_rgba(0,0,0,0.4)] backdrop-blur">
        <div className="flex items-center gap-2">
          <div role="radiogroup" aria-label="Festival day" className="flex shrink-0 gap-0.5">
            {([1, 2, 3] as const).map((d) => (
              <button
                key={d}
                role="radio"
                aria-checked={time.day === d}
                onClick={() => setTime({ day: d, min })}
                className={`min-h-11 whitespace-nowrap rounded-full px-2 text-[13px] font-medium ${time.day === d ? 'bg-text text-ink' : 'text-text-soft'}`}
              >
                {DAY_SHORT[d]}
              </button>
            ))}
          </div>
          <div className="ml-auto min-w-0 text-right">
            <p className="font-serif text-[17px] font-semibold leading-tight text-text">{atNow ? 'Now' : minLabel(min)}</p>
            <p className="truncate text-[13px] leading-tight text-text-soft">
              {status}
              {stops > 1 && <span className="text-gold"> · your trail</span>}
            </p>
          </div>
          {today && nowMin != null && !atNow && (
            <button onClick={() => setTime({ day: today, min: nowMin })} className="min-h-11 shrink-0 rounded-full bg-gold px-3 text-[13px] font-bold text-ink">
              Now
            </button>
          )}
        </div>
        <input
          type="range"
          min={SLIDER_FROM}
          max={SLIDER_TO}
          step={15}
          value={min}
          onChange={(e) => setTime({ day: time.day, min: Number(e.target.value) })}
          aria-label="Time of day"
          aria-valuetext={`${DAY_LABEL[time.day]}, ${minLabel(min)}`}
          className="time-slider h-11 w-full"
        />
        <p className="-mt-1 pb-1 text-center text-[13px] text-text-muted">Demo · sample times, not the official schedule</p>
      </div>
    </div>
  )
}
