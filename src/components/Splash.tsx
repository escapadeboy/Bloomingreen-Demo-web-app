import { useEffect, useState } from 'react'
import { Logo } from './Logo'

/** Logo on every app open: shows for ~1 s, then fades out over the first screen. */
export function Splash() {
  const [gone, setGone] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setGone(true), 1300)
    return () => clearTimeout(t)
  }, [])
  if (gone) return null
  return (
    <div
      aria-hidden
      className="fixed inset-0 z-50 flex items-center justify-center bg-bg"
      style={{ animation: 'splash-out 1.3s ease-out forwards' }}
    >
      <Logo size="lg" withName />
    </div>
  )
}
