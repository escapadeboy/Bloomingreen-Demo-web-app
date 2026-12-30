import { useEffect } from 'react'
import { Link } from 'react-router'
import { ALERT_COLOR, ALERT_LABEL, AlertGlyph, ago } from '../components/AlertBits'
import { useOpenItem } from '../components/ArtistModal'
import { PersonBadge } from '../components/PersonBadge'
import { colorOf, markNudgesSeen, nudgesFor, useGroupState } from '../lib/friends'
import { Logo } from '../components/Logo'
import { Vine } from '../components/Vine'
import { markAllSeen, useAlerts } from '../lib/alerts'
import { logEvent } from '../lib/events'
import { useProgramme } from '../lib/useProgramme'

/** News from the organisers, newest first. New ones carry a dot until you've seen them. */
export function Alerts() {
  const { alerts, seen } = useAlerts()
  const friends = useGroupState()
  const nudges = nudgesFor(friends)
  const { items } = useProgramme()
  const openItem = useOpenItem()
  // Remember what was unread when the screen opened, so the dots stay visible this visit.
  const seenAtOpen = seen

  useEffect(() => {
    const t = setTimeout(markAllSeen, 600)
    return () => clearTimeout(t)
  }, [alerts.length])
  useEffect(() => {
    const t = setTimeout(markNudgesSeen, 600)
    return () => clearTimeout(t)
  }, [nudges.length])

  return (
    <div className="px-4 pb-8 pt-[calc(0.75rem+env(safe-area-inset-top))]">
      <h1 className="sr-only">Alerts</h1>
      <div className="flex items-center justify-between">
        <Logo />
        {!nudges.length && <span className="text-[13px] text-text-muted">From the organisers</span>}
      </div>

      {nudges.length > 0 && (
        <>
          <h2 className="mt-4 font-sans text-[14px] font-semibold text-text-soft">Friends · last 24 hours</h2>
          <ul className="mt-2 flex flex-col gap-2">
            {nudges.map((n) => {
              const from = friends.group!.members.find((m) => m.id === n.member)
              const item = n.item_id ? items.find((i) => i.id === n.item_id) : undefined
              if (!from) return null
              return (
                <li key={n.id} className="flex items-start gap-3 rounded-2xl border border-line bg-surface/60 p-3">
                  <PersonBadge person={from} size={32} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-[13px] text-text-muted">
                      <span className="font-semibold" style={{ color: colorOf(from) }}>{from.name}</span>· {ago(n.created_at)}
                      {n.created_at > friends.seen && <span className="ml-auto h-2.5 w-2.5 rounded-full bg-terracotta" aria-label="New" />}
                    </span>
                    <span className="block break-words text-[16px] leading-snug text-text">{n.body}</span>
                    {item && (
                      <button onClick={() => openItem(item.id, 'nudge')} className="min-h-11 text-[14px] font-semibold text-gold underline underline-offset-4">
                        See {item.title}
                      </button>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
          <h2 className="mt-6 font-sans text-[14px] font-semibold text-text-soft">From the organisers</h2>
        </>
      )}

      {alerts.length === 0 ? (
        <div className={`${nudges.length ? 'mt-6' : 'mt-16'} flex flex-col items-center text-center`}>
          <Vine className="h-16 w-40 text-olive" />
          <p className="mt-4 font-serif text-[22px] text-text">All quiet in the forest.</p>
          <p className="mt-1 max-w-[28ch] text-[15px] text-text-soft">Set changes, weather and shuttle news will land here, and pop up on any screen.</p>
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-2.5">
          {alerts.map((a) => {
            const unread = a.created_at > seenAtOpen
            const item = a.item_id ? items.find((i) => i.id === a.item_id) : undefined
            const body = (
              <>
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={{ background: ALERT_COLOR[a.kind] }}>
                  <AlertGlyph kind={a.kind} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-[13px] text-text-muted">
                    <span className="font-semibold uppercase tracking-wider" style={{ color: ALERT_COLOR[a.kind] }}>
                      {ALERT_LABEL[a.kind]}
                    </span>
                    · {ago(a.created_at)}
                    {unread && <span className="ml-auto h-2.5 w-2.5 rounded-full bg-terracotta" aria-label="New" />}
                  </span>
                  <span className="mt-0.5 block text-[16px] font-semibold leading-snug text-text">{a.title}</span>
                  <span className="mt-0.5 block text-[15px] text-text-soft">{a.body}</span>
                  {item && <span className="mt-1.5 inline-block text-[14px] font-semibold text-gold underline underline-offset-4">Open {item.title}</span>}
                </span>
              </>
            )
            return (
              <li key={a.id}>
                {item ? (
                  <button
                    onClick={() => {
                      void logEvent('open_modal', item.id, 'alert')
                      openItem(item.id, 'alert')
                    }}
                    className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left ${unread ? 'border-terracotta/50 bg-surface' : 'border-line bg-surface/60'}`}
                  >
                    {body}
                  </button>
                ) : (
                  <div className={`flex items-start gap-3 rounded-2xl border p-3.5 ${unread ? 'border-terracotta/50 bg-surface' : 'border-line bg-surface/60'}`}>{body}</div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <Link to="/roadmap" className="mt-6 inline-flex min-h-11 items-center text-[15px] font-semibold text-gold underline underline-offset-4">
        What's coming next →
      </Link>
    </div>
  )
}
