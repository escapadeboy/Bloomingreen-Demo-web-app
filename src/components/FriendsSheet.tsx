import qrcode from 'qrcode-generator'
import { useId, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { logEvent } from '../lib/events'
import {
  createGroup, groupUrl, initial, leaveGroup, MAX_PEOPLE, myName, nameList, parseCode, PEOPLE_COLORS, prettyCode, removeMember, toggleMute, updateMe,
  useFriends, useGroupState, type Friend,
} from '../lib/friends'
import { BottomSheet, goldButton, lineButton } from './BottomSheet'
import { CheckIcon, CopyIcon, ShareIcon } from './icons'
import { PersonBadge } from './PersonBadge'

export type FriendsStep = 'invite' | 'people' | 'code'

/** Share on the Schedule: name and colour first, then the invite. Also who's in the group, and leaving it. */
export function FriendsSheet({ step, onStep, onClose }: { step: FriendsStep | null; onStep: (s: FriendsStep) => void; onClose: () => void }) {
  const { inGroup } = useFriends()
  return (
    <BottomSheet open={!!step} label="Plan with friends" onClose={onClose}>
      {step === 'code' ? <EnterCode onBack={() => onStep('invite')} /> : !inGroup ? <Start onCode={() => onStep('code')} /> : step === 'people' ? <People onInvite={() => onStep('invite')} onLeft={onClose} /> : <Invite onPeople={() => onStep('people')} />}
    </BottomSheet>
  )
}

const H2 = ({ children }: { children: React.ReactNode }) => <h2 className="text-[26px] leading-tight text-text">{children}</h2>
export const ErrorText = ({ children }: { children: string | null }) => (children ? <p role="alert" className="mt-3 text-[15px] font-medium text-terracotta">{children}</p> : null)

/** Name and colour, used when starting a group, joining one and changing yours. `taken` colours can't be picked. */
export function NameAndColor({ name, onName, color, onColor, taken = [], note }: { name: string; onName: (v: string) => void; color: number; onColor: (c: number) => void; taken?: Friend[]; note: string }) {
  const id = useId()
  return (
    <>
      <label htmlFor={id} className="mt-5 block text-[14px] font-semibold text-text">Your name</label>
      <input
        id={id}
        value={name}
        onChange={(e) => onName(e.target.value)}
        maxLength={20}
        autoComplete="nickname"
        enterKeyHint="done"
        placeholder="Name or nickname"
        className="mt-1.5 h-14 w-full rounded-2xl border border-line bg-bg px-4 text-[17px] text-text outline-none placeholder:text-text-muted focus:border-gold"
      />
      <p className="mt-1.5 text-[13px] text-text-soft">{note}</p>
      <div role="radiogroup" aria-label="Your colour" className="mt-4">
        <p className="text-[14px] font-semibold text-text">Your colour</p>
        <div className="mt-2 flex justify-between">
          {PEOPLE_COLORS.map((c, i) => {
            const by = taken.find((t) => t.color === i)
            const on = color === i
            return (
              <button
                key={c.hex}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={by ? `${c.name}, taken by ${by.name}` : c.name}
                disabled={!!by}
                onClick={() => onColor(i)}
                className="flex h-11 w-11 items-center justify-center rounded-full text-[16px] font-bold text-ink transition-shadow disabled:opacity-40"
                style={{ background: c.hex, boxShadow: on ? '0 0 0 3px #222B1C, 0 0 0 5px #EFE6D2' : undefined }}
              >
                {by ? initial(by.name) : on ? (name.trim() ? initial(name) : <CheckIcon className="h-5 w-5" />) : ''}
              </button>
            )
          })}
        </div>
      </div>
    </>
  )
}

function Start({ onCode }: { onCode: () => void }) {
  const [name, setName] = useState(myName)
  const [color, setColor] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function go() {
    setBusy(true)
    setError(await createGroup(name.trim(), color))
    setBusy(false)
  }
  return (
    <form onSubmit={(e) => (e.preventDefault(), void go())}>
      <H2>Plan with friends</H2>
      <p className="mt-1 text-[15px] text-text-soft">Everyone keeps their own plan. You see each other’s picks on one schedule.</p>
      <NameAndColor name={name} onName={setName} color={color} onColor={setColor} note="Shown to anyone with your link. A nickname is fine." />
      <ErrorText>{error}</ErrorText>
      <button disabled={busy || !name.trim()} className={`${goldButton} mt-6`}>{busy ? 'Making your link…' : 'Make my link'}</button>
      <button type="button" onClick={onCode} className="mt-1 min-h-12 w-full text-[15px] font-semibold text-gold">I have a friend’s code</button>
    </form>
  )
}

function EnterCode({ onBack }: { onBack: () => void }) {
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const id = useId()
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const code = parseCode(text)
        if (code) navigate(`/g/${code}`)
        else setError('A code has 8 letters and numbers, like K7MQ 2XPR.')
      }}
    >
      <H2>Join with a code</H2>
      <label htmlFor={id} className="mt-1 block text-[15px] text-text-soft">Your friend can find it under Share.</label>
      <input
        id={id}
        value={text}
        onChange={(e) => (setText(e.target.value), setError(null))}
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder="K7MQ 2XPR"
        className="mt-4 h-14 w-full rounded-2xl border border-line bg-bg px-4 text-[20px] font-semibold uppercase tracking-[0.12em] text-text outline-none placeholder:text-text-muted/60 focus:border-gold"
      />
      <ErrorText>{error}</ErrorText>
      <button disabled={!text.trim()} className={`${goldButton} mt-5`}>Continue</button>
      <button type="button" onClick={onBack} className="mt-1 min-h-12 w-full text-[15px] font-semibold text-text-soft">Back</button>
    </form>
  )
}

function Invite({ onPeople }: { onPeople: () => void }) {
  const { group } = useGroupState()
  const { others } = useFriends()
  const [copied, setCopied] = useState<'code' | 'link' | null>(null)
  const [logged, setLogged] = useState(false)
  if (!group) return null
  const url = groupUrl(group.code)
  const text = `Plan Bloom in Green with me: ${url}`
  const full = group.members.length >= MAX_PEOPLE
  /** Counted once each time the sheet is used, for the dashboard's "Plans shared". */
  const log = () => {
    if (!logged) void logEvent('share')
    setLogged(true)
  }
  async function copy(what: 'code' | 'link') {
    log()
    try {
      await navigator.clipboard.writeText(what === 'code' ? prettyCode(group!.code) : url)
      setCopied(what)
      setTimeout(() => setCopied(null), 2000)
    } catch {
      /* clipboard blocked: the code and QR are still on screen */
    }
  }
  return (
    <div>
      <H2>Invite your friends</H2>
      {full ? (
        <p className="mt-1 text-[15px] text-text-soft">Your group is full. Six people is the most.</p>
      ) : (
        <>
          <p className="mt-1 text-[15px] text-text-soft">Next to you? Let them scan this.</p>
          <QrCode text={url} />
          <p className="mt-3 text-center text-[13px] text-text-soft">Or share this code</p>
          <div className="mt-1.5 flex items-center justify-between rounded-2xl bg-bg py-1.5 pl-5 pr-1.5">
            <span className="select-all text-[20px] font-bold tracking-[0.14em] text-gold">{prettyCode(group.code)}</span>
            <button onClick={() => void copy('code')} aria-label="Copy the code" className="flex h-11 min-w-[6.5rem] items-center justify-center gap-2 rounded-xl border border-line px-3 text-[15px] font-semibold text-text">
              {copied === 'code' ? <CheckIcon className="h-4 w-4 text-gold" /> : <CopyIcon className="h-4 w-4" />}
              {copied === 'code' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" onClick={log} className={`${goldButton} mt-4`}>Send on WhatsApp</a>
          <div className="mt-2.5 flex gap-2.5">
            <button onClick={() => void copy('link')} className={`${lineButton} flex-1`}>{copied === 'link' ? <><CheckIcon className="h-4 w-4 text-gold" /> Copied</> : 'Copy link'}</button>
            {'share' in navigator && (
              <button
                onClick={() => {
                  log()
                  navigator.share({ title: 'Plan Bloom in Green with me', url }).catch(() => {})
                }}
                className={`${lineButton} flex-1`}
              >
                <ShareIcon className="h-4 w-4" /> More apps
              </button>
            )}
          </div>
        </>
      )}
      <button onClick={onPeople} className="mt-3 flex min-h-12 w-full items-center justify-center text-[15px] font-semibold text-gold">
        {others.length ? `In your group: you, ${nameList(others)}` : 'Your name, colour and group'}
      </button>
    </div>
  )
}

function QrCode({ text }: { text: string }) {
  const { d, n } = useMemo(() => {
    const qr = qrcode(0, 'M')
    qr.addData(text)
    qr.make()
    const n = qr.getModuleCount()
    let d = ''
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`
    return { d, n }
  }, [text])
  return (
    <svg role="img" aria-label="QR code with your invite link" viewBox={`-3 -3 ${n + 6} ${n + 6}`} shapeRendering="crispEdges" className="mx-auto mt-3 block h-[min(208px,28dvh)] rounded-2xl bg-paper">
      <path d={d} fill="#161D13" />
    </svg>
  )
}

function People({ onInvite, onLeft }: { onInvite: () => void; onLeft: () => void }) {
  const { muted } = useGroupState()
  const { me, others } = useFriends()
  const [name, setName] = useState(me?.name ?? '')
  const [color, setColor] = useState(me?.color ?? 0)
  const [asking, setAsking] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!me) return null
  const changed = name.trim() !== me.name || color !== me.color
  async function run(p: Promise<string | null>, done?: () => void) {
    setBusy(true)
    const err = await p
    setBusy(false)
    setError(err)
    setAsking(null)
    if (!err) done?.()
  }
  return (
    <div>
      <H2>Your group</H2>
      {others.length > 0 && (
        <ul className="mt-3 divide-y divide-line/60">
          {others.map((p) => (
            <li key={p.id} className="py-1.5">
              <div className="flex min-h-11 items-center gap-3">
                <PersonBadge person={p} size={28} />
                <span className="min-w-0 flex-1 truncate text-[16px] font-semibold text-text">{p.name}</span>
                <button onClick={() => toggleMute(p.id)} aria-pressed={muted.includes(p.id)} aria-label={`${muted.includes(p.id) ? 'Unmute' : 'Mute'} nudges from ${p.name}`} className="min-h-11 rounded-full px-3 text-[14px] font-semibold text-text-soft">
                  {muted.includes(p.id) ? 'Unmute' : 'Mute'}
                </button>
                {me.owner && (
                  <button onClick={() => setAsking(asking === p.id ? null : p.id)} aria-label={`Remove ${p.name}`} className="min-h-11 rounded-full px-2 text-[14px] font-semibold text-terracotta">
                    Remove
                  </button>
                )}
              </div>
              {asking === p.id && (
                <Ask text={`${p.name} will stop seeing the group. Your link and code change too, so the old ones stop working.`} yes={`Remove ${p.name}`} busy={busy} onYes={() => void run(removeMember(p.id))} onNo={() => setAsking(null)} />
              )}
            </li>
          ))}
        </ul>
      )}
      <NameAndColor name={name} onName={setName} color={color} onColor={setColor} taken={others} note="Your friends see this name." />
      <ErrorText>{error}</ErrorText>
      {changed ? (
        <button disabled={busy || !name.trim()} onClick={() => void run(updateMe(name.trim(), color), onInvite)} className={`${goldButton} mt-6`}>Save changes</button>
      ) : (
        <button onClick={onInvite} className={`${goldButton} mt-6`}>Invite someone</button>
      )}
      {asking === 'leave' ? (
        <Ask text="Your friends will stop seeing your picks. Your own plan stays." yes="Leave the group" busy={busy} onYes={() => void run(leaveGroup(), onLeft)} onNo={() => setAsking(null)} />
      ) : (
        <button onClick={() => setAsking('leave')} className="mt-1 min-h-12 w-full text-[15px] font-semibold text-terracotta">Leave the group</button>
      )}
    </div>
  )
}

function Ask({ text, yes, busy, onYes, onNo }: { text: string; yes: string; busy: boolean; onYes: () => void; onNo: () => void }) {
  return (
    <div className="my-2 rounded-2xl border border-terracotta/50 bg-bg/60 p-3">
      <p className="text-[15px] text-text">{text}</p>
      <div className="mt-2 flex gap-2">
        <button onClick={onNo} className="min-h-11 flex-1 rounded-full border border-line text-[15px] font-semibold text-text">Cancel</button>
        <button onClick={onYes} disabled={busy} className="min-h-11 flex-1 rounded-full border border-terracotta text-[15px] font-semibold text-terracotta disabled:opacity-50">{yes}</button>
      </div>
    </div>
  )
}
