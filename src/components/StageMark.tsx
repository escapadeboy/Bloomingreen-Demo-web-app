/**
 * A small drawn mark per stage, so each stage has a personality.
 * Bloom: a flower. Bush: a leafy bush. Prana: breath / flame. Maya: a wave of illusion.
 * Leela: a kite (play). AIX: a spark of ideas. Ambient: a crescent moon.
 */
export function StageMark({ id, color, className = 'h-4 w-4' }: { id: string | null | undefined; color: string; className?: string }) {
  const p = { fill: 'none', stroke: color, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden>
      {id === 'bloom' && (
        <g>
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx="12" cy="6.8" rx="3.2" ry="4.6" fill={color} opacity="0.9" transform={`rotate(${a} 12 12)`} />
          ))}
          <circle cx="12" cy="12" r="2.6" fill="#161D13" />
        </g>
      )}
      {id === 'bush' && (
        <g>
          <path d="M4 18c-2-3 0-7 4-7 0-4 6-5 8-2 4-1 6 3 4 6 1 2 0 3-2 3H6c-1 0-1.6 0-2 0z" fill={color} />
          <path d="M12 21v-4" {...p} />
        </g>
      )}
      {id === 'prana' && <path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 0 2 1 3 2 3 0-3 0-5 1-8z" fill={color} />}
      {id === 'maya' && (
        <g {...p}>
          <path d="M3 9c3-3 6 3 9 0s6-3 9 0" />
          <path d="M3 15c3-3 6 3 9 0s6-3 9 0" />
        </g>
      )}
      {id === 'leela' && (
        <g>
          <path d="M12 2l7 8-7 8-7-8z" fill={color} />
          <path d="M12 18c0 2-2 2-1 4" {...p} />
        </g>
      )}
      {id === 'aix' && <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" fill={color} />}
      {id === 'ambient' && <path d="M15 3a9 9 0 1 0 6 14A8 8 0 0 1 15 3z" fill={color} />}
      {!['bloom', 'bush', 'prana', 'maya', 'leela', 'aix', 'ambient'].includes(id ?? '') && <circle cx="12" cy="12" r="5" fill={color} />}
    </svg>
  )
}
