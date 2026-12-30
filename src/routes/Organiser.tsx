import { ConfirmSheet } from '../components/ConfirmSheet'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ALERT_COLOR, ALERT_LABEL, AlertGlyph, ago } from '../components/AlertBits'
import { Logo } from '../components/Logo'
import { StageMark } from '../components/StageMark'
import { useAlerts, type AlertKind } from '../lib/alerts'
import { useNotice } from '../lib/notice'
import { DAY_LABEL, timeIST } from '../lib/format'
import { supabase } from '../lib/supabase'
import type { ProgrammeItem } from '../lib/types'
import { useProgramme } from '../lib/useProgramme'

/* ---------------------------------------------------------------------------------------------
 * Organiser dashboard (laptop). No login screen for the demo: it opens from a private link
 * (/organiser#key=…). The key is kept on this laptop and checked by the database on every action.
 * ------------------------------------------------------------------------------------------- */

const KEY_STORE = 'bloom.orgkey'
const DAY_DATE = { 1: '2027-02-05', 2: '2027-02-06', 3: '2027-02-07' } as const

type Stats = {
  devices: number
  opens: number
  previews: number
  saves: number
  shares: number
  top: { item_id: string; net: number; previews: number }[]
  paths: Record<string, number>
}

/** Demo: the dashboard opens without a key (the database allows it too). Set false to bring the key back. */
const DEMO_OPEN = true

/* The demo dashboard is open, so the database limits how fast things change.
   When it says "slow down", show that instead of a generic error. */
let lastError = ''
async function rpcNote(fn: string, args: Record<string, unknown>) {
  const res = await supabase!.rpc(fn, args)
  lastError = res.error?.message ?? ''
  return res
}
function slowText() {
  return lastError.startsWith('Slow down') ? 'Slow down: too many changes at once. Try again in a minute.' : null
}

function useOrgKey() {
  const [key, setKey] = useState(() => {
    if (DEMO_OPEN) return 'demo-open'
    const m = location.hash.match(/key=([\w-]+)/)
    if (m) {
      localStorage.setItem(KEY_STORE, m[1])
      history.replaceState(null, '', location.pathname)
      return m[1]
    }
    return localStorage.getItem(KEY_STORE) ?? ''
  })
  return [key, setKey] as const
}

export function Organiser() {
  const [key, setKey] = useOrgKey()
  const [stats, setStats] = useState<Stats | null>(null)
  const [groups, setGroups] = useState<{ groups: number; people: number } | null>(null)
  const [denied, setDenied] = useState(false)
  const [updated, setUpdated] = useState<number | null>(null)
  const [clock, setClock] = useState(() => Date.now())

  // Plan with friends: how many groups and people. Totals only.
  useEffect(() => {
    if (!key || !supabase) return
    const load = async () => {
      const { data } = await supabase!.rpc('org_group_stats', { p_key: key })
      if (data) setGroups(data as { groups: number; people: number })
    }
    void load()
    const t = setInterval(load, 15_000)
    return () => clearInterval(t)
  }, [key])

  // Live numbers: refresh every 2 seconds.
  useEffect(() => {
    if (!key || !supabase) return
    let stop = false
    const load = async () => {
      const { data, error } = await supabase!.rpc('org_stats', { p_key: key })
      if (stop) return
      if (error) {
        if (error.message.includes('organisers only')) setDenied(true)
        return
      }
      setDenied(false)
      setStats(data as Stats)
      setUpdated(Date.now())
    }
    void load()
    const t = setInterval(load, 2000)
    const s = setInterval(() => setClock(Date.now()), 1000)
    return () => {
      stop = true
      clearInterval(t)
      clearInterval(s)
    }
  }, [key])

  if (!key || denied) return <KeyGate denied={denied} onKey={(k) => { localStorage.setItem(KEY_STORE, k); setKey(k); setDenied(false) }} />

  const secs = updated ? Math.max(0, Math.round((clock - updated) / 1000)) : null
  return (
    <main className="mx-auto min-h-dvh max-w-6xl px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 items-center gap-3 sm:gap-5">
          <span className="shrink-0">
            <Logo />
          </span>
          <div>
            <h1 className="font-serif text-[22px] leading-tight text-text sm:text-[26px]">Organiser dashboard</h1>
            <p className="text-[13px] text-text-muted">Open demo: anyone with this link can make changes · totals only, nothing personal</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-2 text-[13px] text-text-soft">
            <span className={`h-2.5 w-2.5 rounded-full ${secs != null && secs < 6 ? 'bg-olive' : 'bg-text-muted'}`} />
            {secs == null ? 'Connecting…' : secs < 6 ? 'Live' : `Updated ${secs}s ago`}
          </span>
          <ResetButton orgKey={key} />
        </div>
      </header>
      <SectionBar />

      <section className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:mt-6 lg:grid-cols-4">
        <Tile label="Phones" value={stats?.devices} hint="devices that opened the app" />
        <Tile label="Previews played" value={stats?.previews} hint="30-second listens" />
        <Tile label="Saved to plans" value={stats?.saves} hint="adds minus removes" accent />
        <Tile label="Plans shared" value={stats?.shares} hint={groups ? `share links sent · ${groups.people} people in ${groups.groups} ${groups.groups === 1 ? 'group' : 'groups'}` : 'share links sent'} />
      </section>

      {/* Phone: the actions come first. Laptop: numbers left, actions right. */}
      <div className="mt-5 grid grid-cols-1 gap-4 lg:mt-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-6">
        <div className="flex flex-col gap-4 lg:gap-6">
          <MostSaved stats={stats} />
          <Paths stats={stats} />
        </div>
        <div className="order-first flex flex-col gap-4 lg:order-none lg:gap-6">
          <PinnedNotice orgKey={key} />
          <SendAlert orgKey={key} />
          <WhatTheySee orgKey={key} />
          <MoveSet orgKey={key} />
          <RecentAlerts orgKey={key} />
        </div>
      </div>
    </main>
  )
}

/* ---------- pieces ---------- */
const sectionId = (title: string) => 'sec-' + title.toLowerCase().replace(/[^a-z]+/g, '-')

/** Phones: a sticky row of jumps to each section, since the page is one long scroll. */
const SECTIONS = [
  ['Notice', 'Pinned notice'],
  ['Alert', 'Send an alert to every phone'],
  ['What they see', 'What attendees see'],
  ['Move a set', 'Move a set'],
  ['Sent', 'Sent'],
  ['Numbers', 'Most saved'],
] as const
function SectionBar() {
  return (
    <nav aria-label="Sections" className="sticky top-0 z-20 -mx-4 mt-4 bg-bg/90 px-4 py-2 backdrop-blur-md sm:-mx-6 sm:px-6 lg:hidden">
      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        {SECTIONS.map(([label, title]) => (
          <button
            key={label}
            onClick={() => document.getElementById(sectionId(title))?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            className="min-h-11 shrink-0 rounded-full border border-line bg-surface px-3.5 text-[14px] text-text-soft"
          >
            {label}
          </button>
        ))}
      </div>
    </nav>
  )
}

function Card({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section id={sectionId(title)} className="scroll-mt-20 rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 className="text-[13px] font-semibold uppercase tracking-wider text-text-soft">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  )
}

function Tile({ label, value, hint, accent }: { label: string; value?: number; hint: string; accent?: boolean }) {
  return (
    <div className={`rounded-[var(--radius-card)] border p-4 sm:p-5 ${accent ? 'border-gold/50 bg-gold/10' : 'border-line bg-surface'}`}>
      <p className="text-[13px] font-semibold uppercase tracking-wider text-text-soft">{label}</p>
      <p className={`mt-1 font-serif text-[34px] leading-none sm:text-[44px] tabular-nums ${accent ? 'text-gold' : 'text-text'}`}>{value ?? '–'}</p>
      <p className="mt-2 text-[13px] text-text-muted">{hint}</p>
    </div>
  )
}

function MostSaved({ stats }: { stats: Stats | null }) {
  const { allItems: items = [], stages } = useProgramme()
  const rows = stats?.top ?? []
  const max = Math.max(1, ...rows.map((r) => r.net))
  return (
    <Card title="Most saved" right={<span className="text-[13px] text-text-muted">updates as phones save</span>}>
      {rows.length === 0 ? (
        <p className="py-6 text-center text-[15px] text-text-soft">No saves yet. Open the app on a phone and add an act: it appears here within two seconds.</p>
      ) : (
        <ol className="flex flex-col gap-1">
          {rows.map((r, i) => {
            const it = items.find((x) => x.id === r.item_id)
            const st = stages.find((s) => s.id === it?.stage_id)
            return (
              <li key={r.item_id} className="grid grid-cols-[20px_minmax(0,1fr)_48px] items-center gap-2 rounded-lg px-1 py-1.5 sm:grid-cols-[24px_minmax(0,1fr)_120px_56px] sm:gap-3">
                <span className="font-serif text-[15px] text-text-muted">{i + 1}</span>
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold text-text">{it?.title ?? r.item_id}</span>
                  <span className="flex items-center gap-1 text-[13px] text-text-soft">
                    {st && <StageMark id={st.id} color={st.color} className="h-3.5 w-3.5" />}
                    {st?.name ?? 'All day'} {it?.starts_at && `· ${DAY_LABEL[it.day!].slice(0, 5)} ${timeIST(it.starts_at)}`}
                  </span>
                </span>
                <span className="hidden h-2.5 overflow-hidden rounded-full bg-bg sm:block">
                  <span className="block h-full rounded-full" style={{ width: `${(r.net / max) * 100}%`, background: st?.color ?? '#D4B06A' }} />
                </span>
                <span className="text-right text-[14px] tabular-nums text-text">
                  <b>{r.net}</b>
                  <span className="block text-[13px] text-text-muted">{r.previews} ▶</span>
                </span>
              </li>
            )
          })}
        </ol>
      )}
    </Card>
  )
}

const PATH_LABEL: Record<string, string> = { schedule: 'Schedule', map: 'Map', alert: 'Alerts', share: 'Shared plans', next_up: 'Next up', discover: 'Discover', nudge: 'Nudges' }

function Paths({ stats }: { stats: Stats | null }) {
  const entries = Object.entries(stats?.paths ?? {}).sort((a, b) => b[1] - a[1])
  const total = entries.reduce((n, [, v]) => n + v, 0)
  return (
    <Card title="Where people open acts from">
      {total === 0 ? (
        <p className="text-[15px] text-text-soft">Shows which screens lead people to an act: Schedule, Map, Alerts, shared plans.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {entries.map(([k, v]) => (
            <span key={k} className="rounded-full border border-line bg-bg px-3 py-1.5 text-[14px] text-text">
              {PATH_LABEL[k] ?? k} <b className="ml-1 tabular-nums">{Math.round((v / total) * 100)}%</b>
            </span>
          ))}
        </div>
      )}
    </Card>
  )
}

const TEMPLATES: { kind: AlertKind; title: string; body: string }[] = [
  { kind: 'weather', title: 'Rain shower at 4 PM', body: 'Workshops at Leela and Maya move into the big tent until it passes.' },
  { kind: 'info', title: 'Shuttle to Bengaluru at 1 AM', body: 'Last shuttle leaves from the entry gate. Be there by 12:45.' },
  { kind: 'safety', title: 'Stay hydrated', body: 'It is warm today. Free water refills are marked on the map.' },
]

function SendAlert({ orgKey }: { orgKey: string }) {
  const [kind, setKind] = useState<AlertKind>('weather')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [asking, setAsking] = useState(false)

  async function send() {
    if (!supabase || !title.trim()) return
    setAsking(false)
    setState('sending')
    const { error } = await rpcNote('org_send_alert', { p_key: orgKey, p_title: title.trim(), p_body: body.trim(), p_kind: kind, p_item: null })
    setState(error ? 'error' : 'sent')
    if (!error) {
      setTitle('')
      setBody('')
      setTimeout(() => setState('idle'), 2500)
    }
  }

  return (
    <Card title="Send an alert to every phone">
      <div className="mb-3 flex flex-wrap gap-2">
        {TEMPLATES.map((t) => (
          <button
            key={t.title}
            onClick={() => {
              setKind(t.kind)
              setTitle(t.title)
              setBody(t.body)
            }}
            className="min-h-11 rounded-full border border-line bg-bg px-3 text-[13px] text-text-soft hover:text-text"
          >
            {t.title}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {(['info', 'change', 'weather', 'safety'] as AlertKind[]).map((k) => (
          <button
            key={k}
            onClick={() => setKind(k)}
            className={`min-h-11 rounded-full px-3 text-[13px] font-medium ${kind === k ? 'text-ink' : 'border border-line text-text-soft'}`}
            style={kind === k ? { background: ALERT_COLOR[k] } : undefined}
          >
            {ALERT_LABEL[k]}
          </button>
        ))}
      </div>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={80}
        placeholder="Headline, e.g. Rain shower at 4 PM"
        className="mt-3 h-11 w-full rounded-xl border border-line bg-bg px-3 text-[15px] text-text placeholder:text-text-muted"
      />
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={280}
        rows={2}
        placeholder="What should people do?"
        className="mt-2 w-full resize-none rounded-xl border border-line bg-bg px-3 py-2 text-[15px] text-text placeholder:text-text-muted"
      />
      {/* What it looks like on a phone. */}
      <div className="mt-3 rounded-2xl bg-bg p-3">
        <p className="mb-2 text-[13px] text-text-muted">Preview on a phone</p>
        <div className="flex items-start gap-3 rounded-2xl bg-paper p-3 text-ink">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ background: ALERT_COLOR[kind] }}>
            <AlertGlyph kind={kind} />
          </span>
          <span className="min-w-0">
            <span className="block text-[13px] font-semibold uppercase tracking-wider text-ink/60">{ALERT_LABEL[kind]} · from the organisers</span>
            <span className="block text-[16px] font-semibold">{title || 'Your headline'}</span>
            <span className="block text-[14px] text-ink/75">{body || 'Details appear here.'}</span>
          </span>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-end gap-3">
        {state === 'sent' && <span className="text-[14px] font-semibold text-olive">Sent to every phone</span>}
        {state === 'error' && <span className="text-[14px] font-semibold text-terracotta">{slowText() ?? "Couldn't send. Check the connection."}</span>}
        <button
          onClick={() => setAsking(true)}
          disabled={!title.trim() || state === 'sending'}
          className="min-h-11 rounded-full bg-gold px-6 text-[15px] font-semibold text-ink disabled:opacity-40"
        >
          {state === 'sending' ? 'Sending…' : 'Send alert'}
        </button>
      </div>
      <ConfirmSheet
        open={asking}
        title="Send this to every phone?"
        confirmLabel="Send to every phone"
        onConfirm={send}
        onCancel={() => setAsking(false)}
      >
        <p>Everyone with the app gets it straight away, with a ping. You can take it back later, but some people will already have seen it.</p>
        <div className="mt-3 flex items-start gap-3 rounded-2xl bg-paper p-3 text-ink">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ background: ALERT_COLOR[kind] }}>
            <AlertGlyph kind={kind} />
          </span>
          <span className="min-w-0">
            <span className="block text-[13px] font-semibold uppercase tracking-wider text-ink/60">{ALERT_LABEL[kind]} · from the organisers</span>
            <span className="block text-[16px] font-semibold">{title}</span>
            {body && <span className="block text-[14px] text-ink/75">{body}</span>}
          </span>
        </div>
      </ConfirmSheet>
    </Card>
  )
}

/** HH:MM on a festival day → ISO in IST. Times before 6 AM belong to the night of that day. */
function toIso(day: 1 | 2 | 3, hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  const d = new Date(`${DAY_DATE[day]}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+05:30`)
  if (h < 6) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString()
}
const toHHMM = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' })

function MoveSet({ orgKey }: { orgKey: string }) {
  const { allItems: items = [], stages } = useProgramme()
  const [day, setDay] = useState<1 | 2 | 3>(2)
  const options = useMemo(
    () =>
      items
        .filter((i) => i.slot === 'timed' && i.day === day)
        .sort((a, b) => (a.starts_at! < b.starts_at! ? -1 : 1)),
    [items, day],
  )
  const [itemId, setItemId] = useState('')
  const item: ProgrammeItem | undefined = options.find((i) => i.id === itemId) ?? options[0]
  const [time, setTime] = useState('')
  const [notify, setNotify] = useState(true)
  const [state, setState] = useState<'idle' | 'moving' | 'moved' | 'error'>('idle')

  const src = `${item?.id}|${item?.starts_at}`
  const [seenSrc, setSeenSrc] = useState('')
  if (src !== seenSrc) {
    setSeenSrc(src)
    if (item?.starts_at) setTime(toHHMM(item.starts_at))
  }

  async function move() {
    if (!supabase || !item || !time) return
    setState('moving')
    const { error } = await rpcNote('org_move_item', { p_key: orgKey, p_item: item.id, p_starts: toIso(day, time), p_notify: notify })
    setState(error ? 'error' : 'moved')
    if (!error) setTimeout(() => setState('idle'), 2500)
  }

  const stage = stages.find((s) => s.id === item?.stage_id)
  const unchanged = item?.starts_at && toHHMM(item.starts_at) === time
  return (
    <Card title="Move a set">
      <div className="flex flex-wrap gap-1.5">
        {([1, 2, 3] as const).map((d) => (
          <button
            key={d}
            onClick={() => {
              setDay(d)
              setItemId('')
            }}
            className={`min-h-11 rounded-full px-3 text-[13px] font-medium ${day === d ? 'bg-text text-ink' : 'border border-line text-text-soft'}`}
          >
            {DAY_LABEL[d]}
          </button>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_120px]">
        <select
          value={item?.id ?? ''}
          onChange={(e) => setItemId(e.target.value)}
          className="h-11 w-full min-w-0 rounded-xl border border-line bg-bg px-3 text-[15px] text-text"
          aria-label="Set to move"
        >
          {options.map((i) => (
            <option key={i.id} value={i.id}>
              {timeIST(i.starts_at!)} · {i.title} ({stages.find((s) => s.id === i.stage_id)?.name})
            </option>
          ))}
        </select>
        <input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          aria-label="New start time"
          className="h-11 rounded-xl border border-line bg-bg px-3 text-[15px] text-text [color-scheme:dark]"
        />
      </div>
      {item && (
        <p className="mt-2 flex items-center gap-1.5 text-[14px] text-text-soft">
          {stage && <StageMark id={stage.id} color={stage.color} className="h-4 w-4" />}
          {stage?.name} · now {timeIST(item.starts_at!)}
          {item.previous_starts_at && <span className="text-terracotta">· already moved (was {timeIST(item.previous_starts_at)})</span>}
        </p>
      )}
      <label className="mt-3 flex min-h-11 items-center gap-2 text-[15px] text-text">
        <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="h-5 w-5 accent-[#D4B06A]" />
        Also send a "Set change" alert to every phone
      </label>
      <div className="mt-2 flex items-center justify-end gap-3">
        {state === 'moved' && <span className="text-[14px] font-semibold text-olive">Moved. Phones update now.</span>}
        {state === 'error' && <span className="text-[14px] font-semibold text-terracotta">{slowText() ?? "Couldn't move it."}</span>}
        <button onClick={move} disabled={!item || !time || !!unchanged || state === 'moving'} className="min-h-11 rounded-full bg-gold px-6 text-[15px] font-semibold text-ink disabled:opacity-40">
          {state === 'moving' ? 'Moving…' : 'Move set'}
        </button>
      </div>
    </Card>
  )
}

function RecentAlerts({ orgKey }: { orgKey: string }) {
  const { alerts } = useAlerts()
  const [busy, setBusy] = useState<string | null>(null)
  const [asking, setAsking] = useState<{ id: string; title: string } | null>(null)
  if (!alerts.length) return null
  async function takeBack(id: string) {
    setAsking(null)
    setBusy(id)
    await supabase?.rpc('org_delete_alert', { p_key: orgKey, p_id: id })
    setBusy(null)
  }
  return (
    <Card title="Sent" right={<span className="text-[13px] text-text-muted">take one back if it was a mistake</span>}>
      <ul className="flex flex-col gap-2">
        {alerts.slice(0, 6).map((a) => (
          <li key={a.id} className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full" style={{ background: ALERT_COLOR[a.kind] }}>
              <AlertGlyph kind={a.kind} className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold text-text">{a.title}</span>
              <span className="text-[13px] text-text-muted">{ago(a.created_at)}</span>
            </span>
            <button
              onClick={() => setAsking({ id: a.id, title: a.title })}
              disabled={busy === a.id}
              className="min-h-11 shrink-0 rounded-full border border-line px-3 text-[13px] font-semibold text-text-soft disabled:opacity-40"
            >
              {busy === a.id ? 'Removing…' : 'Take back'}
            </button>
          </li>
        ))}
      </ul>
      <ConfirmSheet
        open={!!asking}
        title="Take this alert back?"
        confirmLabel="Take it back"
        danger
        onConfirm={() => asking && takeBack(asking.id)}
        onCancel={() => setAsking(null)}
      >
        <p>
          “{asking?.title}” disappears from every phone. People who already read it won’t be told it was removed.
        </p>
      </ConfirmSheet>
    </Card>
  )
}

/* ---------- Control what attendees see ---------- */

function PinnedNotice({ orgKey }: { orgKey: string }) {
  const n = useNotice()
  const [text, setText] = useState('')
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [seenBody, setSeenBody] = useState<string | undefined>(undefined)
  if ((n?.body ?? '') !== seenBody) {
    setSeenBody(n?.body ?? '')
    setText(n?.body ?? '')
  }
  async function save(body: string) {
    if (!supabase) return
    setState('saving')
    const { error } = await rpcNote('org_set_notice', { p_key: orgKey, p_body: body })
    setState(error ? 'error' : 'saved')
    if (!error) setTimeout(() => setState('idle'), 2000)
  }
  return (
    <Card title="Pinned notice" right={<span className={`text-[13px] font-semibold ${n ? 'text-olive' : 'text-text-muted'}`}>{n ? 'Showing on phones' : 'Off'}</span>}>
      <p className="mb-2 text-[14px] text-text-soft">One line at the top of Discover, Schedule and Alerts. Quieter than an alert: no ping.</p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={160}
        rows={2}
        placeholder="e.g. Gates open at 11 AM. Carry a refillable bottle."
        className="w-full resize-none rounded-xl border border-line bg-bg px-3 py-2 text-[15px] text-text placeholder:text-text-muted"
      />
      <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
        <span className="mr-auto text-[13px] text-text-muted">{text.length}/160</span>
        {state === 'saved' && <span className="text-[14px] font-semibold text-olive">Updated on every phone</span>}
        {state === 'error' && <span className="text-[14px] font-semibold text-terracotta">{slowText() ?? "Couldn't save."}</span>}
        {n && (
          <button onClick={() => save('')} className="min-h-11 rounded-full border border-line px-4 text-[15px] font-semibold text-text-soft">
            Remove
          </button>
        )}
        <button
          onClick={() => save(text)}
          disabled={!text.trim() || text.trim() === n?.body || state === 'saving'}
          className="min-h-11 rounded-full bg-gold px-6 text-[15px] font-semibold text-ink disabled:opacity-40"
        >
          {n ? 'Update' : 'Pin it'}
        </button>
      </div>
    </Card>
  )
}

function WhatTheySee({ orgKey }: { orgKey: string }) {
  const { allItems = [], stages } = useProgramme()
  const [q, setQ] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const changed = allItems.filter((i) => i.hidden || i.cancelled || i.org_note)
  const found = q.trim().length >= 2 ? allItems.filter((i) => i.title.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8) : []
  const list = [...changed, ...found.filter((f) => !changed.some((c) => c.id === f.id))]
  return (
    <Card title="What attendees see" right={<span className="text-[13px] text-text-muted">{changed.length ? `${changed.length} changed` : 'all as planned'}</span>}>
      <p className="mb-2 text-[14px] text-text-soft">Hide a set from the app, mark it cancelled, or add a short note people see on its card.</p>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Find an act, workshop or experience"
        className="h-11 w-full rounded-xl border border-line bg-bg px-3 text-[15px] text-text placeholder:text-text-muted"
      />
      {list.length > 0 && (
        <ul className="mt-2 flex flex-col divide-y divide-line">
          {list.map((i) => (
            <ItemControl key={i.id} item={i} stage={stages.find((s) => s.id === i.stage_id)} orgKey={orgKey} open={openId === i.id} onOpen={() => setOpenId(openId === i.id ? null : i.id)} />
          ))}
        </ul>
      )}
      {q.trim().length >= 2 && found.length === 0 && <p className="mt-3 text-[14px] text-text-muted">Nothing called that.</p>}
    </Card>
  )
}

function ItemControl({ item, stage, orgKey, open, onOpen }: { item: ProgrammeItem; stage?: { id: string; name: string; color: string }; orgKey: string; open: boolean; onOpen: () => void }) {
  const [hidden, setHidden] = useState(!!item.hidden)
  const [cancelled, setCancelled] = useState(!!item.cancelled)
  const [note, setNote] = useState(item.org_note ?? '')
  const [notify, setNotify] = useState(true)
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const src = `${item.hidden}|${item.cancelled}|${item.org_note}`
  const [seenSrc, setSeenSrc] = useState(src)
  if (src !== seenSrc) {
    setSeenSrc(src)
    setHidden(!!item.hidden)
    setCancelled(!!item.cancelled)
    setNote(item.org_note ?? '')
  }
  const dirty = hidden !== !!item.hidden || cancelled !== !!item.cancelled || note.trim() !== (item.org_note ?? '')
  async function save() {
    if (!supabase) return
    setState('saving')
    const { error } = await rpcNote('org_update_item', { p_key: orgKey, p_item: item.id, p_hidden: hidden, p_cancelled: cancelled, p_note: note, p_notify: notify })
    setState(error ? 'error' : 'saved')
    if (!error) setTimeout(() => setState('idle'), 2000)
  }
  const status = item.hidden ? 'Hidden' : item.cancelled ? 'Cancelled' : item.org_note ? 'Note' : null
  return (
    <li className="py-1">
      <button onClick={onOpen} aria-expanded={open} className="flex min-h-11 w-full items-center gap-2 text-left">
        {stage && <StageMark id={stage.id} color={stage.color} className="h-4 w-4 shrink-0" />}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold text-text">{item.title}</span>
          <span className="block truncate text-[13px] text-text-muted">
            {stage?.name ?? (item.slot === 'all_day' ? 'All day' : 'BiG 7.0')}
            {item.starts_at && item.day ? ` · ${DAY_LABEL[item.day].slice(0, 5)} ${timeIST(item.starts_at)}` : ''}
          </span>
        </span>
        {status && (
          <span className={`shrink-0 rounded-full px-2.5 text-[13px] font-semibold leading-6 ${status === 'Note' ? 'bg-gold/15 text-gold' : 'bg-terracotta/15 text-terracotta'}`}>{status}</span>
        )}
      </button>
      {open && (
        <div className="mb-2 mt-1 rounded-2xl bg-bg p-3">
          <div className="flex flex-wrap gap-2">
            <Toggle on={!hidden} onChange={(v) => setHidden(!v)} label={hidden ? 'Hidden from the app' : 'Shown in the app'} />
            <Toggle on={cancelled} onChange={setCancelled} label={cancelled ? 'Cancelled' : 'Going ahead'} warn />
          </div>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={120}
            placeholder="Note on the card, e.g. Bring a yoga mat"
            className="mt-2 h-11 w-full rounded-xl border border-line bg-surface px-3 text-[15px] text-text placeholder:text-text-muted"
          />
          {cancelled && !item.cancelled && (
            <label className="mt-2 flex min-h-11 items-center gap-2 text-[15px] text-text">
              <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="h-5 w-5 accent-[#D4B06A]" />
              Also send a "cancelled" alert to every phone
            </label>
          )}
          <div className="mt-2 flex items-center justify-end gap-3">
            {state === 'saved' && <span className="text-[14px] font-semibold text-olive">Phones update now</span>}
            {state === 'error' && <span className="text-[14px] font-semibold text-terracotta">{slowText() ?? "Couldn't save."}</span>}
            <button onClick={save} disabled={!dirty || state === 'saving'} className="min-h-11 rounded-full bg-gold px-6 text-[15px] font-semibold text-ink disabled:opacity-40">
              {state === 'saving' ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      )}
    </li>
  )
}

function Toggle({ on, onChange, label, warn }: { on: boolean; onChange: (v: boolean) => void; label: string; warn?: boolean }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={`flex min-h-11 items-center gap-2 rounded-full border px-3 text-[14px] font-semibold ${
        on ? (warn ? 'border-terracotta/60 text-terracotta' : 'border-olive/60 text-olive') : 'border-line text-text-soft'
      }`}
    >
      <span className={`relative h-5 w-9 rounded-full transition-colors ${on ? (warn ? 'bg-terracotta' : 'bg-olive') : 'bg-line'}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-paper transition-all ${on ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
      {label}
    </button>
  )
}

function ResetButton({ orgKey }: { orgKey: string }) {
  const [armed, setArmed] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(t)
  }, [armed])
  async function reset() {
    if (!armed) return setArmed(true)
    setBusy(true)
    await supabase?.rpc('org_reset_demo', { p_key: orgKey })
    setBusy(false)
    setArmed(false)
  }
  return (
    <button
      onClick={reset}
      className={`min-h-11 rounded-full px-4 text-[14px] font-semibold ${armed ? 'bg-terracotta-fill text-paper' : 'border border-line text-text-soft'}`}
    >
      {busy ? 'Resetting…' : armed ? 'Tap again to clear everything' : 'Reset demo'}
    </button>
  )
}

function KeyGate({ denied, onKey }: { denied: boolean; onKey: (k: string) => void }) {
  const [v, setV] = useState('')
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <Logo size="lg" />
      <h1 className="mt-6 font-serif text-[26px] text-text">Organiser dashboard</h1>
      <p className="mt-2 text-[15px] text-text-soft">
        {denied ? "That organiser link didn't work. Paste the key from your link." : 'Open this page from your organiser link, or paste its key.'}
      </p>
      <form
        className="mt-5 flex w-full gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (v.trim()) onKey(v.trim())
        }}
      >
        <input value={v} onChange={(e) => setV(e.target.value)} placeholder="Organiser key" className="h-11 flex-1 rounded-xl border border-line bg-surface px-3 text-[15px] text-text" />
        <button className="min-h-11 rounded-full bg-gold px-5 text-[15px] font-semibold text-ink">Open</button>
      </form>
    </main>
  )
}
