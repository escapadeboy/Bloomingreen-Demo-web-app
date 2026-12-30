import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Logo } from '../components/Logo'
import { PlanList } from '../components/PlanList'
import { UndoToast } from '../components/UndoToast'
import { CheckIcon, LeafIcon } from '../components/icons'
import { addMany, usePlan } from '../lib/plan'
import { decodePlan, fetchSharedPlan, isLiveCode } from '../lib/share'
import { useProgramme } from '../lib/useProgramme'

/** A plan shared with an older link (/p/…), read-only, with one button: copy it into mine. */
export function SharedPlan() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const { items } = useProgramme()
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
  const fresh = ids.filter((id) => !mine.includes(id))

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

      <PlanList ids={ids} />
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
