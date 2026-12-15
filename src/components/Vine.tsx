/** Thin leaf-vine ornament, drawn in SVG (echoes the poster frame without copying it). */
export function Vine({ className = '' }: { className?: string }) {
  const leaves = Array.from({ length: 7 }, (_, i) => i)
  return (
    <svg viewBox="0 0 280 28" className={className} aria-hidden>
      <path d="M4 14 C 60 2, 100 26, 140 14 S 220 2, 276 14" fill="none" stroke="#A9B96C" strokeWidth="1.4" opacity="0.8" />
      {leaves.map((i) => {
        const x = 22 + i * 39
        const up = i % 2 === 0
        return (
          <path
            key={i}
            d={up ? `M${x} 13 q 6 -12 16 -8 q -6 9 -16 8z` : `M${x} 15 q 6 12 16 8 q -6 -9 -16 -8z`}
            fill={i === 3 ? '#D4B06A' : '#A9B96C'}
            opacity={i === 3 ? 1 : 0.8}
          />
        )
      })}
      <circle cx="140" cy="14" r="4" fill="#E08462" />
    </svg>
  )
}
