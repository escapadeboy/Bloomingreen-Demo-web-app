import { useEffect, useSyncExternalStore } from 'react'
import { logEvent } from './events'

/** One shared <audio> for 30-second Apple Music previews, so only one ever plays. */
const audio = typeof Audio !== 'undefined' ? new Audio() : null
let playingId: string | null = null
let progress = 0
let listening = false // true once the person has pressed play: later cards then start on their own
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

if (audio) {
  audio.preload = 'none'
  audio.addEventListener('timeupdate', () => {
    progress = audio.duration ? audio.currentTime / audio.duration : 0
    emit()
  })
  audio.addEventListener('ended', () => {
    playingId = null
    progress = 0
    emit()
  })
}

export function playPreview(id: string, url: string, source = 'discover') {
  if (!audio) return
  if (playingId === id) return
  audio.src = url
  playingId = id
  progress = 0
  listening = true
  emit()
  audio.play().catch(() => {
    playingId = null
    emit()
  })
  void logEvent('preview', id, source)
}

export function stopPreview() {
  if (!audio) return
  audio.pause()
  playingId = null
  progress = 0
  emit()
}

export function togglePreview(id: string, url: string, source?: string) {
  if (playingId === id) {
    stopPreview()
    listening = false
  } else playPreview(id, url, source)
}

export const isListening = () => listening

const snapshot = () => `${playingId}|${progress.toFixed(3)}`
export function usePreviewState(id: string) {
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    snapshot,
  )
  const [pid, p] = s.split('|')
  return { playing: pid === id, progress: pid === id ? Number(p) : 0 }
}

/** Which preview is playing now, if any. */
export function usePlayingId() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => playingId,
  )
}

/** Stop the preview when a screen unmounts (e.g. switching tabs). */
export function useStopPreviewOnLeave() {
  useEffect(() => stopPreview, [])
}
