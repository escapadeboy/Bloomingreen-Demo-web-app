/**
 * Text logo placeholder: "BiG" (Bloom in Green) with a gold leaf as the dot of the i.
 * Swap for the organisers' supplied logo image once they agree.
 */
export function Logo({ size = 'sm', withName = false, alive = false }: { size?: 'sm' | 'md' | 'lg'; withName?: boolean; alive?: boolean }) {
  const lg = size !== 'sm'
  const md = size === 'md'
  return (
    <span className={`inline-flex flex-col ${lg ? 'items-center' : 'items-start'}`} aria-label="BiG, Bloom in Green 7.0">
      <span aria-hidden className="flex items-start leading-none">
        <span
          className={`font-serif font-semibold tracking-[-0.03em] text-text ${md ? 'text-[76px]' : lg ? 'text-[104px]' : 'text-[30px]'}`}
          style={{ fontVariationSettings: '"SOFT" 100, "WONK" 1' }}
        >
          B
          <span className="relative inline-block">
            {'\u0131'}
            <Leaf className={`absolute left-1/2 -translate-x-1/2 text-gold ${alive ? 'leaf-sway' : ''} ${md ? '-top-[1px] h-[22px] w-[22px]' : lg ? '-top-[2px] h-[30px] w-[30px]' : 'top-[1px] h-[10px] w-[10px]'}`} />
          </span>
          G
        </span>
        <span className={`font-serif font-medium text-gold ${md ? 'ml-1.5 mt-2 text-[22px]' : lg ? 'ml-2 mt-3 text-[30px]' : 'ml-1 mt-0.5 text-[13px]'}`}>7.0</span>
      </span>
      {withName && (
        <span className={`font-sans font-medium uppercase tracking-[0.28em] text-text-soft ${lg ? 'mt-2 text-[13px]' : 'text-[13px]'}`}>
          Bloom in Green
        </span>
      )}
    </span>
  )
}

function Leaf({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d="M12 2c5 3 7 8 4.5 13.5C15 19 12 21 12 22c0-1-3-3-4.5-6.5C5 10 7 5 12 2z" fill="currentColor" />
      <path d="M12 6v15" stroke="#161D13" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  )
}
