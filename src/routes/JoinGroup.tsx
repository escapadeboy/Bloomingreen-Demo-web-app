import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { goldButton } from '../components/BottomSheet'
import { ErrorText, NameAndColor } from '../components/FriendsSheet'
import { Logo } from '../components/Logo'
import { PersonBadge } from '../components/PersonBadge'
import { PlanList } from '../components/PlanList'
import { UndoToast } from '../components/UndoToast'
import { CheckIcon, LeafIcon } from '../components/icons'
import { joinGroup, MAX_PEOPLE, myName, nameList, parseCode, PEOPLE_COLORS, peekGroup, useFriends, useGroupState, type Peek } from '../lib/friends'
import { addMany, usePlan } from '../lib/plan'
import { useProgramme } from '../lib/useProgramme'

const FRIENDS = '/schedule?view=friends'

/** An invite link: who's planning together, then a name and a colour to join. Or just look at their picks. */
export function JoinGroup() {
  const { code: raw = '' } = useParams()
  const code = parseCode(raw)
  const navigate = useNavigate()
  const [peek, setPeek] = useState<Peek | null | 'offline' | 'loading'>(code ? 'loading' : null)
  const [tries, setTries] = useState(0)
  const [looking, setLooking] = useState(false)

  useEffect(() => {
    if (!code) return
    let on = true
    void peekGroup(code).then((p) => {
      if (!on) return
      if (p && p !== 'offline' && p.joined) navigate(FRIENDS, { replace: true })
      else setPeek(p)
    })
    return () => {
      on = false
    }
  }, [code, navigate, tries])

  return (
    <div className="flex min-h-dvh flex-col px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-[calc(0.75rem+env(safe-area-inset-top))]">
      <div className="flex min-h-11 items-center">
        <Link to="/discover" aria-label="Home"><Logo size="sm" /></Link>
      </div>
      {peek === 'loading' ? (
        <p className="mt-16 text-center text-[15px] text-text-soft" role="status">Opening the invite…</p>
      ) : peek === 'offline' ? (
        <Stuck title="Can’t open the invite right now" text="Check your connection and try again.">
          <button onClick={() => (setPeek('loading'), setTries((n) => n + 1))} className={`${goldButton} mt-6`}>Try again</button>
        </Stuck>
      ) : !peek ? (
        <Stuck title="This invite doesn’t work any more" text="The link may have changed. Ask your friend to send it again from Share on their Schedule.">
          <Link to="/schedule" className={`${goldButton} mt-6`}>Open the schedule</Link>
        </Stuck>
      ) : looking ? (
        <Look peek={peek} onBack={() => setLooking(false)} />
      ) : (
        <Join code={code!} peek={peek} onLook={() => setLooking(true)} onJoined={() => navigate(FRIENDS, { replace: true })} />
      )}
    </div>
  )
}

function Stuck({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="mt-16 text-center">
      <h1 className="text-[26px] leading-tight">{title}</h1>
      <p className="mt-2 text-[15px] text-text-soft">{text}</p>
      {children}
    </div>
  )
}

function Join({ code, peek, onLook, onJoined }: { code: string; peek: Peek; onLook: () => void; onJoined: () => void }) {
  const { members } = peek
  const { others } = useFriends()
  const { group } = useGroupState()
  const [name, setName] = useState(myName)
  const [color, setColor] = useState(() => Math.max(0, PEOPLE_COLORS.findIndex((_, i) => !members.some((m) => m.color === i))))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const full = members.length >= MAX_PEOPLE
  const host = members.find((m) => m.owner) ?? members[0]

  async function go() {
    setBusy(true)
    const err = await joinGroup(code, name.trim(), color)
    setBusy(false)
    setError(err)
    if (!err) onJoined()
  }

  return (
    <form onSubmit={(e) => (e.preventDefault(), void go())} className="flex flex-1 flex-col">
      <div className="mt-6 flex justify-center gap-2">
        {members.map((m) => <PersonBadge key={m.id} person={m} size={members.length > 4 ? 40 : 52} />)}
        {!full && <span aria-hidden className={`flex items-center justify-center rounded-full border-2 border-dashed border-text-muted text-[20px] text-text-soft ${members.length > 4 ? 'h-10 w-10' : 'h-[52px] w-[52px]'}`}>?</span>}
      </div>
      <h1 className="mt-5 break-words text-center text-[28px] leading-tight">{host.name} wants to plan BiG with you</h1>
      <p className="mt-2 text-center text-[15px] text-text-soft">
        {full
          ? 'This group is full: six people is the most. You can still look at their picks.'
          : `${nameList(members)} ${members.length > 1 ? 'are' : 'is'} in. Add your name to see ${members.length > 1 ? 'their' : 'each other’s'} picks on the schedule${members.length > 1 ? ', and show them yours' : ''}.`}
      </p>
      {!full && (
        <>
          <NameAndColor name={name} onName={setName} color={color} onColor={setColor} taken={members} note="Shown to the group and anyone with the link. No account needed." />
          {group && (
            <p className="mt-4 rounded-2xl border border-line bg-surface px-4 py-3 text-[15px] text-text-soft">
              You’ll leave your current group{others.length ? ` with ${nameList(others)}` : ''}. You can be in one at a time.
            </p>
          )}
        </>
      )}
      <ErrorText>{error}</ErrorText>
      <div className="mt-auto pt-8">
        {!full && (
          <button disabled={busy || !name.trim()} className={goldButton}>
            <CheckIcon className="h-5 w-5" /> {busy ? 'Joining…' : 'Join the plan'}
          </button>
        )}
        <button type="button" onClick={onLook} className={full ? goldButton : 'mt-1 min-h-12 w-full text-[15px] font-semibold text-text-soft'}>{full ? 'See their picks' : 'Just look, don’t join'}</button>
      </div>
    </form>
  )
}

/** Their picks as a list, with one button to copy them. */
function Look({ peek, onBack }: { peek: Peek; onBack: () => void }) {
  const { items } = useProgramme()
  const mine = usePlan()
  const ids = items.filter((i) => peek.members.some((m) => m.picks.includes(i.id))).map((i) => i.id)
  const fresh = ids.filter((id) => !mine.includes(id))
  return (
    <>
      <h1 className="mt-4 text-[28px] leading-tight">What {nameList(peek.members)} picked</h1>
      <p className="mt-1 text-[15px] text-text-soft">{ids.length ? `${ids.length} ${ids.length === 1 ? 'pick' : 'picks'} for BiG 7.0. Times marked ~ are samples.` : 'No picks yet.'}</p>
      <PlanList ids={ids} badges={(id) => peek.members.filter((m) => m.picks.includes(id))} />
      <UndoToast bottom="calc(9rem + env(safe-area-inset-bottom))" />
      <div className="sticky bottom-0 -mx-5 mt-auto bg-bg/95 px-5 pb-2 pt-4 backdrop-blur">
        {ids.length > 0 && (
          <button disabled={!fresh.length} onClick={() => addMany(fresh)} className={goldButton}>
            <LeafIcon className="h-5 w-5" /> {fresh.length ? `Copy ${fresh.length} to my plan` : 'All in your plan'}
          </button>
        )}
        <button onClick={onBack} className="mt-1 min-h-12 w-full text-[15px] font-semibold text-gold">Back to joining</button>
      </div>
    </>
  )
}
