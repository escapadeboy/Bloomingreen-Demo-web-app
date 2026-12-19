import { createElement, type ReactElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'

/**
 * Some phone browsers "force dark mode" on web pages and recolour inline SVG and CSS colours, which
 * turned the map's dark forest into pale blobs. Pictures are left alone by those modes, so the map's
 * drawn art is turned into an image (once) and shown as an <img> / CSS background instead.
 */
const SVG_NS = 'http://www.w3.org/2000/svg'

export const svgDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

/** Render a React SVG fragment once, off-screen, and return it as an image address. */
export function reactToSvgUrl(node: ReactElement, w: number, h: number): string {
  const host = document.createElement('div')
  const root = createRoot(host)
  flushSync(() => root.render(createElement('svg', { xmlns: SVG_NS, width: w, height: h, viewBox: `0 0 ${w} ${h}` }, node)))
  const markup = host.innerHTML
  root.unmount()
  return svgDataUrl(markup)
}

const discs = new Map<string, string>()
/** A flat coloured disc as an image address, for pin backgrounds that must keep their colour. */
export function discUrl(color: string): string {
  let url = discs.get(color)
  if (!url) {
    url = `url("${svgDataUrl(`<svg xmlns="${SVG_NS}" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" fill="${color}"/></svg>`)}")`
    discs.set(color, url)
  }
  return url
}
