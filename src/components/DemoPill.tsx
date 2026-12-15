/** Shown on every screen: this is a demo running on last edition's schedule. */
export function DemoPill({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-olive/30 bg-paper/90 px-2.5 py-1 text-[13px] font-medium text-olive-deep ${className}`}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-terracotta" />
      Demo · BiG 6.0 schedule
    </span>
  )
}
