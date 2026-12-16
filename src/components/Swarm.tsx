import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { usePlayingId } from '../lib/usePreview'

const COUNT = 9

/**
 * While a preview plays, fireflies drift in from the edges and circle the album
 * cover slowly, like moths to a lamp. When the music stops they fade and scatter.
 * Follows the cover if it moves (a swipe, the sheet opening). Never takes a tap.
 */
export function Swarm() {
  const id = usePlayingId()
  const [target, setTarget] = useState<string | null>(null)
  const host = useRef<HTMLDivElement>(null)
  const anchor = useRef<HTMLDivElement>(null)

  // Keep the swarm mounted a moment after the music stops, so it can fade out.
  if (id && id !== target) setTarget(id)
  const on = !!id && id === target

  // Follow the cover's centre every frame while the swarm is out.
  useEffect(() => {
    if (!target) return
    let raf = 0
    let size = 0
    const tick = () => {
      const covers = [...document.querySelectorAll<HTMLElement>(`[data-cover="${CSS.escape(target)}"]`)]
      // The last one in the page is the one on top (the sheet sits after the deck).
      const el = covers.reverse().find((c) => {
        const r = c.getBoundingClientRect()
        return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth
      })
      const a = anchor.current
      if (a) {
        if (el) {
          const r = el.getBoundingClientRect()
          a.style.transform = `translate3d(${r.left + r.width / 2}px, ${r.top + r.height / 2}px, 0)`
          if (Math.abs(r.width - size) > 2) {
            size = r.width
            a.style.setProperty('--ring', `${r.width / 2}px`)
          }
          a.style.opacity = '1'
        } else a.style.opacity = '0'
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [target])

  // Each firefly flies in from afar, then loops slowly around the ring.
  useEffect(() => {
    const el = host.current
    if (!el || !on) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const ring = () => parseFloat(getComputedStyle(anchor.current!).getPropertyValue('--ring')) || 60
    const anims: Animation[] = []
    let alive = true
    const flies = [...el.querySelectorAll<HTMLElement>('[data-swarm]')]

    flies.forEach((fly, i) => {
      let angle = (i / flies.length) * Math.PI * 2 + Math.random() * 0.5
      const spot = (a: number) => {
        // Big covers get a loose ring; small ones (the sheet) a tight one that stays off nearby text.
        const base = ring()
        const r = base < 80 ? base * (1.04 + Math.random() * 0.16) : base * (1.05 + Math.random() * 0.45)
        return { x: Math.cos(a) * r, y: Math.sin(a) * r }
      }
      const tf = (p: { x: number; y: number }) => `translate3d(${p.x}px, ${p.y}px, 0)`
      let at = spot(angle)
      if (still) {
        fly.style.transform = tf(at)
        fly.style.opacity = '1'
        return
      }
      // Arrive from far away, a little staggered
      const far = { x: Math.cos(angle) * 420, y: Math.sin(angle) * 520 }
      const arrive = fly.animate([{ transform: tf(far), opacity: 0 }, { transform: tf(at), opacity: 1 }], {
        duration: 1800 + i * 160,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards',
      })
      anims.push(arrive)
      const orbit = () => {
        if (!alive) return
        const dir = i % 2 ? 1 : -1
        const steps = [at]
        for (let k = 1; k <= 3; k++) steps.push(spot(angle + dir * k * 0.5))
        angle += dir * 1.5
        const a = fly.animate(steps.map((p) => ({ transform: tf(p), opacity: 1 })), {
          duration: 7000 + Math.random() * 4000,
          easing: 'cubic-bezier(0.45, 0, 0.55, 1)',
          fill: 'forwards',
        })
        anims.push(a)
        a.onfinish = () => {
          at = steps[steps.length - 1]
          orbit()
        }
      }
      arrive.onfinish = orbit
    })
    return () => {
      alive = false
      // Scatter outward and fade, then let go.
      flies.forEach((fly) => {
        const m = new DOMMatrix(getComputedStyle(fly).transform)
        const out = { x: m.m41 * 2.2, y: m.m42 * 2.2 }
        anims.forEach((a) => a.effect && (a.effect as KeyframeEffect).target === fly && a.cancel())
        fly.animate(
          [
            { transform: `translate3d(${m.m41}px, ${m.m42}px, 0)`, opacity: 1 },
            { transform: `translate3d(${out.x}px, ${out.y}px, 0)`, opacity: 0 },
          ],
          { duration: still ? 400 : 1400, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' },
        )
      })
    }
  }, [on, target])

  if (!target) return null
  return createPortal(
    <div ref={host} aria-hidden className="pointer-events-none fixed inset-0 z-[45] overflow-hidden">
      <div ref={anchor} className="absolute left-0 top-0 transition-opacity duration-500" style={{ opacity: 0 }}>
        {Array.from({ length: COUNT }, (_, i) => (
          <span key={i} data-swarm className="absolute -left-[3px] -top-[3px] opacity-0 will-change-transform">
            <span
              className="swarm-blink ambient block h-[6px] w-[6px] rounded-full bg-[#F4DC8A]"
              style={{ animationDelay: `${-i * 0.7}s`, animationDuration: `${2.6 + (i % 4) * 0.6}s` }}
            />
          </span>
        ))}
      </div>
    </div>,
    document.body,
  )
}
