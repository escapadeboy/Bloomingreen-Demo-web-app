import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useId, useState } from 'react'
import { useNavigate } from 'react-router'
import { startLabel } from '../lib/format'
import { colorOf, dismissFresh, nameList, NUDGE_MAX, nudgeWait, sendNudge, useFriends, useGroupState } from '../lib/friends'
import { festivalDay, getNow } from '../lib/now'
import { usePlan } from '../lib/plan'
import { useProgramme } from '../lib/useProgramme'
import { useOpenItem } from './ArtistModal'
import { BottomSheet, goldButton } from './BottomSheet'
import { ErrorText } from './FriendsSheet'
import { haptic } from './LeafBurst'
import { CloseIcon } from './icons'
import { PersonBadge } from './PersonBadge'

type Suggestion = { text: string; item: string | null }

/** Ready-made starts for a nudge, led by the next act in my plan (the day being looked at, before the festival). */
function useSuggestions(day: number): Suggestion[] {
  const { items, stages } = useProgramme()
  const plan = usePlan()
  const now = getNow()
  const today = festivalDay(now)
  const mine = items.filter((i) => i.slot === 'timed' && !i.cancelled && plan.includes(i.id) && i.day === (today || day)).sort((a, b) => a.starts_at!.localeCompare(b.starts_at!))
  const next = today ? mine.find((i) => new Date(i.ends_at!) > now) : mine[0]
  const stage = next && stages.find((s) => s.id === next.stage_id)
  return [
    ...(next ? [{ text: `Heading to ${next.title}, ${startLabel(next).replace(':00', '')}`, item: next.id }] : []),
    { text: 'Where are you?', item: null },
    ...(stage ? [{ text: `Meet at ${stage.name}`, item: null }] : []),
    { text: 'Save me a spot', item: null },
    { text: 'Food break?', item: null },
  ].filter((s) => s.text.length <= NUDGE_MAX)
}

/** Type a message to the group, or tap a suggestion to start from it. */
export function NudgeSheet({ open, day, onClose }: { open: boolean; day: number; onClose: () => void }) {
  return (
    <BottomSheet open={open} label="Nudge your friends" onClose={onClose}>
      <NudgeForm day={day} onSent={onClose} />
    </BottomSheet>
  )
}

function NudgeForm({ day, onSent }: { day: number; onSent: () => void }) {
  const { others } = useFriends()
  const suggestions = useSuggestions(day)
  const [text, setText] = useState('')
  const [item, setItem] = useState<Suggestion | null>(null)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const id = useId()
  const [wait, setWait] = useState(() => nudgeWait())
  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait(nudgeWait()), 1000)
    return () => clearTimeout(t)
  }, [wait])

  async function send() {
    const body = text.trim()
    if (!body || busy) return
    setBusy(true)
    // The act stays linked only while its suggestion is still in the message.
    const err = await sendNudge(body, item && body.includes(item.text) ? item.item : null)
    setBusy(false)
    setError(err)
    if (err) return
    haptic()
    setSent(true)
    setTimeout(onSent, 900)
  }

  return (
    <form onSubmit={(e) => (e.preventDefault(), void send())}>
      <h2 className="text-[26px] leading-tight text-text">Nudge your friends</h2>
      <label htmlFor={id} className="mt-1 block text-[15px] text-text-soft">Goes to {nameList(others)}.</label>
      <div className="mt-4 rounded-2xl border border-line bg-bg px-4 pb-2 pt-3 focus-within:border-gold">
        <textarea
          id={id}
          autoFocus
          rows={2}
          value={text}
          maxLength={NUDGE_MAX}
          enterKeyHint="send"
          placeholder="Write a message"
          onChange={(e) => (setText(e.target.value.replace(/\n/g, ' ')), setError(null))}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
            e.preventDefault()
            if (wait <= 0) void send()
          }}
          className="block w-full resize-none bg-transparent text-[17px] leading-snug text-text outline-none placeholder:text-text-muted"
        />
        <p className="text-right text-[13px] text-text-soft" aria-live="off">{text.length}/{NUDGE_MAX}</p>
      </div>
      <p className="mt-4 text-[13px] font-semibold text-text-soft">Or start with one of these</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {suggestions.map((s) => (
          <button
            key={s.text}
            type="button"
            onClick={() => (setText(s.text), setItem(s), setError(null))}
            className={`min-h-11 max-w-full truncate rounded-full border px-4 text-[15px] ${text === s.text ? 'border-gold text-gold' : 'border-line text-text'}`}
          >
            {s.text}
          </button>
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
      <button disabled={busy || sent || !text.trim() || wait > 0} className={`${goldButton} mt-5`}>
        {sent ? 'Sent' : busy ? 'Sending…' : wait > 0 ? `Next nudge in ${Math.ceil(wait / 1000)} s` : 'Send nudge'}
      </button>
    </form>
  )
}

/** A light tint of a colour, for the notification: dark text on it stays well above 4.5:1. */
const tint = (hex: string) => `color-mix(in srgb, ${hex} 50%, white)`

/** A friend's nudge (or a friend joining) drops in at the top of any screen, in a tint of their colour. */
export function NudgeBanner() {
  const { fresh, group } = useGroupState()
  const { items } = useProgramme()
  const navigate = useNavigate()
  const openItem = useOpenItem()
  const [failed, setFailed] = useState<{ key: string | null; text: string } | null>(null)
  const from = group?.members.find((m) => m.id === (fresh?.kind === 'nudge' ? fresh.nudge.member : fresh?.member))
  const brief = fresh?.kind !== 'nudge' || fresh.nudge.is_reply
  const key = fresh ? (fresh.kind === 'nudge' ? fresh.nudge.id : `joined-${fresh.member}`) : null

  useEffect(() => {
    if (!key) return
    navigator.vibrate?.([20, 60, 20])
    const t = setTimeout(dismissFresh, brief ? 5000 : 12_000)
    return () => clearTimeout(t)
  }, [key, brief])

  const nudge = fresh?.kind === 'nudge' ? fresh.nudge : null
  const item = nudge?.item_id ? items.find((i) => i.id === nudge.item_id) : undefined
  async function reply(text: string) {
    const err = await sendNudge(text, null, true)
    if (err) setFailed({ key, text: err })
    else dismissFresh()
  }
  const chip = 'flex min-h-11 flex-1 items-center justify-center whitespace-nowrap rounded-full px-2 text-[14px] font-semibold'

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(0.5rem+env(safe-area-inset-top)+var(--offline-h,0px))] z-[75] mx-auto max-w-md px-3">
      <AnimatePresence>
        {fresh && from && (
          <motion.div
            key={key}
            role="alert"
            initial={{ y: -120, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -120, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.6, bottom: 0 }}
            onDragEnd={(_, i) => i.offset.y < -30 && dismissFresh()}
            className="pointer-events-auto touch-none rounded-2xl p-3 text-ink shadow-[0_14px_36px_-8px_rgba(0,0,0,0.75)]"
            style={{ background: tint(colorOf(from)) }}
          >
            <div className="flex items-start gap-3">
              <PersonBadge person={from} size={36} />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-ink/80">{nudge ? (nudge.is_reply ? `${from.name} replied` : `Nudge from ${from.name}`) : 'Plan with friends'}</p>
                <p className="break-words text-[16px] font-semibold leading-snug">{nudge ? nudge.body : `${from.name} joined your group`}</p>
              </div>
              <button onClick={dismissFresh} aria-label="Dismiss" className="-m-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink/70">
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>
            {failed?.key === key && <p className="mt-2 text-[14px] font-medium">{failed?.text}</p>}
            {nudge && !nudge.is_reply && (
              <div className="mt-2.5 flex gap-2">
                <button onClick={() => void reply('On my way')} className={`${chip} bg-ink text-text`}>On my way</button>
                <button onClick={() => void reply('Can’t make it')} className={`${chip} border border-ink/35`}>Can’t make it</button>
                {item && (
                  <button onClick={() => (dismissFresh(), openItem(item.id, 'nudge'))} className={`${chip} border border-ink/35`}>See act</button>
                )}
              </div>
            )}
            {!nudge && (
              <button onClick={() => (dismissFresh(), navigate('/schedule?view=friends'))} className={`${chip} mt-2.5 w-full border border-ink/35`}>See their picks</button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
