import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { CAT_COLOR } from '../components/ActCard'
import { Logo } from '../components/Logo'
import { UndoToast } from '../components/UndoToast'
import { CheckIcon, LeafIcon } from '../components/icons'
import { DAY_LABEL, timeIST } from '../lib/format'
import { addMany, usePlan } from '../lib/plan'
import { startMin } from '../lib/schedule'
import { decodePlan, fetchSharedPlan, isLiveCode } from '../lib/share'
import { useProgramme } from '../lib/useProgramme'

/** A friend's plan, read-only, with one button: copy it into mine. */
export function SharedPlan() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const { items, stages } = useProgramme()
  const mine = usePlan()
  const [copied, setCopied] = useState(false)
  const live = isLiveCode(code)
  const [liveIds, setLiveIds] = useState<string[] | null>(null)
  const [loading, setLoading] = useState(live)
  useEffect(() => {
    if (!live) return
    let on = true
    void fetchSharedPlan(code).then((ids) => {
      if (!on) return
      setLiveIds(ids)
      setLoading(false)
    })
    return () => {
      on = false
    }
  }, [code, live])
  const snapshotIds = useMemo(() => (live ? [] : decodePlan(code)), [code, live])
  const ids = live ? (liveIds ?? []) : snapshotIds
  const picks = items.filter((i) => ids.includes(i.id))
  const stageName = Object.fromEntries(stages.map((s) => [s.id, s.name]))
  const fresh = ids.filter((id) => !mine.includes(id))

  const byDay = ([1, 2, 3] as const).map((d) => ({
    day: d,
    list: picks.filter((i) => i.slot === 'timed' && i.day === d).sort((a, b) => startMin(a) - startMin(b)),
  }))
  const other = picks.filter((i) => i.slot !== 'timed')

  return (
    <div className="px-5 pb-28 pt-[calc(0.75rem+env(safe-area-inset-top))]">
      <div className="flex min-h-11 items-center">
        <Link to="/discover" aria-label="Home">
          <Logo size="sm" />
        </Link>
      </div>
      <h1 className="mt-4 text-[28px] leading-tight">A friend’s plan</h1>
      <p className="mt-1 text-[15px] text-text-soft">
        {loading
          ? 'Opening their plan…'
          : <>
              {picks.length} {picks.length === 1 ? 'pick' : 'picks'} for BiG 7.0. {fresh.length < picks.length && `${picks.length - fresh.length} already in yours.`}
              {live && liveIds && ' This link always shows their latest plan.'}
              {live && !liveIds && ' This plan could not be found. Check the link, or try again when you are online.'}
            </>}
      </p>

      {byDay.map(
        ({ day, list }) =>
          list.length > 0 && (
            <section key={day} className="mt-6">
              <h2 className="font-sans text-[13px] font-semibold uppercase tracking-wider text-text-muted">{DAY_LABEL[day]}</h2>
              <ul className="mt-2 space-y-1.5">
                {list.map((i) => (
                  <li key={i.id} className="flex items-center gap-3 rounded-xl bg-surface px-3 py-2.5">
                    <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: CAT_COLOR[i.category] }} />
                    <span className="w-16 shrink-0 text-[13px] text-text-soft">{timeIST(i.starts_at!)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16px] font-semibold">{i.title}</span>
                      <span className="block text-[13px] text-text-soft">{stageName[i.stage_id!]}</span>
                    </span>
                    {mine.includes(i.id) && <CheckIcon className="h-4 w-4 shrink-0 text-gold" />}
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
      {other.length > 0 && <p className="mt-6 text-[14px] text-text-soft">Also: {other.map((i) => i.title).join(', ')}</p>}
      {!picks.length && <p className="mt-8 text-[15px] text-text-soft">This link doesn’t have any picks we recognise.</p>}

      <UndoToast bottom="calc(6rem + env(safe-area-inset-bottom))" />
      <div className="fixed inset-x-0 bottom-0 mx-auto max-w-md border-t border-line bg-bg/95 px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        {copied && fresh.length === 0 ? (
          <button onClick={() => navigate('/schedule')} className="flex h-14 w-full items-center justify-center gap-2 rounded-full border border-gold text-[17px] font-semibold text-gold">
            <CheckIcon className="h-5 w-5" /> Added. See my plan
          </button>
        ) : !picks.length ? (
          <Link to="/discover" className="flex h-14 w-full items-center justify-center rounded-full bg-gold text-[17px] font-semibold text-ink">
            Discover acts
          </Link>
        ) : (
          <button
            disabled={!fresh.length}
            onClick={() => {
              addMany(fresh)
              setCopied(true)
            }}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-gold text-[17px] font-semibold text-ink disabled:opacity-50"
          >
            <LeafIcon className="h-5 w-5" /> {fresh.length ? `Copy ${fresh.length} to my plan` : 'All already in your plan'}
          </button>
        )}
      </div>
    </div>
  )
}
