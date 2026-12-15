import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ALERT_COLOR, ALERT_LABEL, AlertGlyph, ago } from '../components/AlertBits'
import { Logo } from '../components/Logo'
import { StageMark } from '../components/StageMark'
import { useAlerts, type AlertKind } from '../lib/alerts'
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

function useOrgKey() {
  const [key, setKey] = useState(() => {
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
  const [denied, setDenied] = useState(false)
  const [updated, setUpdated] = useState<number | null>(null)
  const [, tick] = useState(0)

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
    const s = setInterval(() => tick((n) => n + 1), 1000)
    return () => {
      stop = true
      clearInterval(t)
      clearInterval(s)
    }
  }, [key])

  if (!key || denied) return <KeyGate denied={denied} onKey={(k) => { localStorage.setItem(KEY_STORE, k); setKey(k); setDenied(false) }} />

  const secs = updated ? Math.round((Date.now() - updated) / 1000) : null
  return (
    <main className="mx-auto min-h-dvh max-w-6xl px-8 py-7">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-5">
          <Logo />
          <div>
            <h1 className="font-serif text-[26px] leading-tight text-text">Organiser dashboard</h1>
            <p className="text-[13px] text-text-muted">Demo · BiG 6.0 schedule on 7.0 dates · totals only, nothing personal</p>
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

      <section className="mt-6 grid grid-cols-4 gap-4">
        <Tile label="Phones" value={stats?.devices} hint="devices that opened the app" />
        <Tile label="Previews played" value={stats?.previews} hint="30-second listens" />
        <Tile label="Saved to plans" value={stats?.saves} hint="adds minus removes" accent />
        <Tile label="Plans shared" value={stats?.shares} hint="share links sent" />
      </section>

      <div className="mt-6 grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-6">
        <div className="flex flex-col gap-6">
          <MostSaved stats={stats} />
          <Paths stats={stats} />
        </div>
        <div className="flex flex-col gap-6">
          <SendAlert orgKey={key} />
          <MoveSet orgKey={key} />
          <RecentAlerts />
        </div>
      </div>
    </main>
  )
}

/* ---------- pieces ---------- */
function Card({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[13px] font-semibold uppercase tracking-wider text-text-soft">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  )
}

function Tile({ label, value, hint, accent }: { label: string; value?: number; hint: string; accent?: boolean }) {
  return (
    <div className={`rounded-[var(--radius-card)] border p-5 ${accent ? 'border-gold/50 bg-gold/10' : 'border-line bg-surface'}`}>
      <p className="text-[13px] font-semibold uppercase tracking-wider text-text-soft">{label}</p>
      <p className={`mt-1 font-serif text-[44px] leading-none tabular-nums ${accent ? 'text-gold' : 'text-text'}`}>{value ?? '–'}</p>
      <p className="mt-2 text-[13px] text-text-muted">{hint}</p>
    </div>
  )
}

function MostSaved({ stats }: { stats: Stats | null }) {
  const { items, stages } = useProgramme()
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
              <li key={r.item_id} className="grid grid-cols-[24px_minmax(0,1fr)_120px_56px] items-center gap-3 rounded-lg px-1 py-1.5">
                <span className="font-serif text-[15px] text-text-muted">{i + 1}</span>
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold text-text">{it?.title ?? r.item_id}</span>
                  <span className="flex items-center gap-1 text-[13px] text-text-soft">
                    {st && <StageMark id={st.id} color={st.color} className="h-3.5 w-3.5" />}
                    {st?.name ?? 'All day'} {it?.starts_at && `· ${DAY_LABEL[it.day!].slice(0, 5)} ${timeIST(it.starts_at)}`}
                  </span>
                </span>
                <span className="h-2.5 overflow-hidden rounded-full bg-bg">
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

const PATH_LABEL: Record<string, string> = { schedule: 'Schedule', map: 'Map', alert: 'Alerts', share: 'Shared plans', next_up: 'Next up', discover: 'Discover' }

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

  async function send() {
    if (!supabase || !title.trim()) return
    setState('sending')
    const { error } = await supabase.rpc('org_send_alert', { p_key: orgKey, p_title: title.trim(), p_body: body.trim(), p_kind: kind, p_item: null })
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
            className="min-h-9 rounded-full border border-line bg-bg px-3 text-[13px] text-text-soft hover:text-text"
          >
            {t.title}
          </button>
        ))}
      </div>
      <div className="flex gap-1.5">
        {(['info', 'change', 'weather', 'safety'] as AlertKind[]).map((k) => (
          <button
            key={k}
            onClick={() => setKind(k)}
            className={`min-h-9 rounded-full px-3 text-[13px] font-medium ${kind === k ? 'text-ink' : 'border border-line text-text-soft'}`}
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
        {state === 'error' && <span className="text-[14px] font-semibold text-terracotta">Couldn't send. Check the connection.</span>}
        <button
          onClick={send}
          disabled={!title.trim() || state === 'sending'}
          className="min-h-11 rounded-full bg-gold px-6 text-[15px] font-semibold text-ink disabled:opacity-40"
        >
          {state === 'sending' ? 'Sending…' : 'Send alert'}
        </button>
      </div>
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
  const { items, stages } = useProgramme()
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

  useEffect(() => {
    if (item?.starts_at) setTime(toHHMM(item.starts_at))
  }, [item?.id, item?.starts_at])

  async function move() {
    if (!supabase || !item || !time) return
    setState('moving')
    const { error } = await supabase.rpc('org_move_item', { p_key: orgKey, p_item: item.id, p_starts: toIso(day, time), p_notify: notify })
    setState(error ? 'error' : 'moved')
    if (!error) setTimeout(() => setState('idle'), 2500)
  }

  const stage = stages.find((s) => s.id === item?.stage_id)
  const unchanged = item?.starts_at && toHHMM(item.starts_at) === time
  return (
    <Card title="Move a set">
      <div className="flex gap-1.5">
        {([1, 2, 3] as const).map((d) => (
          <button
            key={d}
            onClick={() => {
              setDay(d)
              setItemId('')
            }}
            className={`min-h-9 rounded-full px-3 text-[13px] font-medium ${day === d ? 'bg-text text-ink' : 'border border-line text-text-soft'}`}
          >
            {DAY_LABEL[d]}
          </button>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_120px] gap-2">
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
        {state === 'error' && <span className="text-[14px] font-semibold text-terracotta">Couldn't move it.</span>}
        <button onClick={move} disabled={!item || !time || !!unchanged || state === 'moving'} className="min-h-11 rounded-full bg-gold px-6 text-[15px] font-semibold text-ink disabled:opacity-40">
          {state === 'moving' ? 'Moving…' : 'Move set'}
        </button>
      </div>
    </Card>
  )
}

function RecentAlerts() {
  const { alerts } = useAlerts()
  if (!alerts.length) return null
  return (
    <Card title="Sent">
      <ul className="flex flex-col gap-2">
        {alerts.slice(0, 5).map((a) => (
          <li key={a.id} className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full" style={{ background: ALERT_COLOR[a.kind] }}>
              <AlertGlyph kind={a.kind} className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-semibold text-text">{a.title}</span>
              <span className="text-[13px] text-text-muted">{ago(a.created_at)}</span>
            </span>
          </li>
        ))}
      </ul>
    </Card>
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
      {busy ? 'Resetting…' : armed ? 'Click again: clear saves, alerts and moved times' : 'Reset demo'}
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
