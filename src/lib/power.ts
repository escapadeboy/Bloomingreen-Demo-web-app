import { useEffect, useState } from 'react'

type Battery = EventTarget & { level: number; charging: boolean }
const nav = navigator as Navigator & { deviceMemory?: number; getBattery?: () => Promise<Battery> }

/** Older or low-memory phones get a lighter forest: half the fireflies. */
export const lowEnd = (nav.deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency ?? 8) <= 4

/**
 * True when the phone is almost out of battery and not charging (Chrome on Android reports this).
 * The wandering fireflies stop then; everything else in the app is unchanged.
 */
export function useBatteryLow() {
  const [low, setLow] = useState(false)
  useEffect(() => {
    let battery: Battery | undefined
    let alive = true
    const update = () => battery && alive && setLow(battery.level < 0.2 && !battery.charging)
    nav.getBattery?.().then((b) => {
      battery = b
      update()
      b.addEventListener('levelchange', update)
      b.addEventListener('chargingchange', update)
    }).catch(() => {})
    return () => {
      alive = false
      battery?.removeEventListener('levelchange', update)
      battery?.removeEventListener('chargingchange', update)
    }
  }, [])
  return low
}
