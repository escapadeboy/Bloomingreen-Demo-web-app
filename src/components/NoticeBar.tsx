import { dismissNotice, isDismissed, useNotice } from '../lib/notice'
import { CloseIcon } from './icons'

/** The organisers' pinned line. Hidden once dismissed, until they change it. */
export function NoticeBar({ className = '' }: { className?: string }) {
  const n = useNotice()
  if (!n || isDismissed(n)) return null
  return (
    <div role="status" className={`flex items-start gap-2 rounded-2xl border border-gold/40 bg-gold/10 py-2 pl-3 pr-1 ${className}`}>
      <span className="min-w-0 flex-1 pt-1.5">
        <span className="block text-[13px] font-semibold uppercase tracking-wider text-gold">From the organisers</span>
        <span className="block text-[15px] text-text">{n.body}</span>
      </span>
      <button onClick={() => dismissNotice(n)} aria-label="Hide this notice" className="flex h-11 w-11 shrink-0 items-center justify-center text-text-soft">
        <CloseIcon className="h-5 w-5" />
      </button>
    </div>
  )
}
