import type { RealtimeChannel } from '@supabase/supabase-js'
import { useMemo, useSyncExternalStore } from 'react'
import { syncAllPicks, usePlan } from './plan'
import { ensureAnonymousUser, supabase } from './supabase'

/**
 * Plan with friends: a group of up to six people who see each other's picks on the Schedule.
 * The group is kept on the phone (so it opens offline) and refreshed from Supabase. Changes arrive
 * on the group's private realtime channel; a phone that missed some reloads the group when it is
 * opened again. Friends are only known by a member id, a name and a colour.
 */
export type Friend = { id: string; name: string; color: number; owner: boolean; picks: string[] }
export type Nudge = { id: string; member: string; body: string; item_id: string | null; is_reply: boolean; created_at: string }
type Group = { code: string; topic: string; me: string; members: Friend[]; nudges: Nudge[] }
/** What the banner at the top shows: a nudge, or someone joining. */
export type Fresh = { kind: 'nudge'; nudge: Nudge } | { kind: 'joined'; member: string }

export const MAX_PEOPLE = 6
export const NUDGE_MAX = 100
export const NUDGE_WAIT_MS = 30_000

/** One colour per person. None is a stage's shade, and each carries dark text at 8:1 or better. */
export const PEOPLE_COLORS = [
  { hex: '#7FC4FF', name: 'Blue' },
  { hex: '#FFB067', name: 'Orange' },
  { hex: '#FF9CCB', name: 'Pink' },
  { hex: '#BFA8FF', name: 'Violet' },
  { hex: '#5FDCC2', name: 'Teal' },
  { hex: '#D9F26B', name: 'Lime' },
] as const
export const colorOf = (f: Pick<Friend, 'color'>) => PEOPLE_COLORS[f.color]?.hex ?? '#7FC4FF'
export const initial = (name: string) => (Array.from(name.trim())[0] ?? '?').toUpperCase()

const CACHE = 'bloom.group.v1'
const NAME = 'bloom.myName'
const MUTED = 'bloom.group.muted'
const SEEN = 'bloom.nudges.seen'
const SHOWN = 'bloom.nudges.shown'

function readJson<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? 'null') as T) ?? fallback
  } catch {
    return fallback
  }
}

type State = { group: Group | null; muted: string[]; seen: string; fresh: Fresh | null; /** Taken out by whoever started the group. */ removed: boolean }
let state: State = { group: readJson<Group | null>(CACHE, null), muted: readJson<string[]>(MUTED, []), seen: localStorage.getItem(SEEN) ?? '', fresh: null, removed: false }
const listeners = new Set<() => void>()
function set(next: Partial<State>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useGroupState = () => useSyncExternalStore(subscribe, () => state)
export const myName = () => localStorage.getItem(NAME) ?? ''
const rememberName = (name: string) => localStorage.setItem(NAME, name)

/** The group with me first, and my own picks straight from this phone so a tap shows at once. */
export function useFriends() {
  const { group } = useGroupState()
  const plan = usePlan()
  return useMemo(() => {
    if (!group) return { inGroup: false, me: null, others: [] as Friend[], people: [] as Friend[] }
    const mine = group.members.find((m) => m.id === group.me)
    const me = mine ? { ...mine, picks: plan } : null
    const others = group.members.filter((m) => m.id !== group.me)
    return { inGroup: true, me, others, people: me ? [me, ...others] : others }
  }, [group, plan])
}

/** "Asha", "Asha and Dev", "Asha, Dev and Mia" */
export function nameList(people: { name: string }[]) {
  const n = people.map((p) => p.name)
  return n.length < 2 ? (n[0] ?? '') : `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`
}

/* ---------- Loading and live updates ---------- */

let channel: RealtimeChannel | null = null
let channelTopic = ''

function store(group: Group | null) {
  if (group) localStorage.setItem(CACHE, JSON.stringify(group))
  else localStorage.removeItem(CACHE)
  set({ group })
}

/** Take a fresh copy of the group from the server, and listen on its (possibly new) channel. */
function apply(group: Group | null) {
  store(group)
  void listen(group?.topic ?? '')
  if (!group) return
  // Nudges that came while the app was closed: show the newest one once.
  const shown = localStorage.getItem(SHOWN) ?? ''
  const missed = group.nudges.find((n) => n.member !== group.me && !state.muted.includes(n.member) && n.created_at > shown && n.created_at > state.seen)
  if (missed) show({ kind: 'nudge', nudge: missed })
}

function show(fresh: Fresh) {
  if (fresh.kind === 'nudge' && fresh.nudge.created_at > (localStorage.getItem(SHOWN) ?? '')) localStorage.setItem(SHOWN, fresh.nudge.created_at)
  // One at a time: a reply must not push away a nudge that is still waiting for an answer.
  if (state.fresh) waiting.push(fresh)
  else set({ fresh })
}
const waiting: Fresh[] = []
export const dismissFresh = () => state.fresh && set({ fresh: waiting.shift() ?? null })

async function listen(topic: string) {
  if (!supabase || topic === channelTopic) return
  channelTopic = topic
  if (channel) void supabase.removeChannel(channel)
  channel = null
  if (!topic) return
  await supabase.realtime.setAuth()
  if (channelTopic !== topic) return
  let joinedBefore = false
  channel = supabase
    .channel(topic, { config: { private: true } })
    .on('broadcast', { event: 'pick' }, ({ payload }) => onPick(payload as { member: string; item: string; on: boolean }))
    .on('broadcast', { event: 'members' }, ({ payload }) => void onMembers((payload as { joined?: string }).joined))
    .on('broadcast', { event: 'nudge' }, ({ payload }) => onNudge(payload as Nudge))
    .subscribe((status) => {
      if (status !== 'SUBSCRIBED') return
      // Back after a dropped connection: catch up on what was missed.
      if (joinedBefore) void refreshGroup()
      joinedBefore = true
    })
}

function onPick({ member, item, on }: { member: string; item: string; on: boolean }) {
  const g = state.group
  if (!g || member === g.me) return
  store({
    ...g,
    members: g.members.map((m) => (m.id !== member ? m : { ...m, picks: on ? [...new Set([...m.picks, item])] : m.picks.filter((p) => p !== item) })),
  })
}

async function onMembers(joined?: string) {
  await refreshGroup()
  if (joined && state.group && joined !== state.group.me && state.group.members.some((m) => m.id === joined)) show({ kind: 'joined', member: joined })
}

function onNudge(n: Nudge) {
  const g = state.group
  if (!g || g.nudges.some((x) => x.id === n.id)) return
  store({ ...g, nudges: [n, ...g.nudges].slice(0, 50) })
  if (n.member !== g.me && !state.muted.includes(n.member)) show({ kind: 'nudge', nudge: n })
}

let lastRefresh = 0
export async function refreshGroup() {
  if (!supabase || !(await ensureAnonymousUser())) return
  lastRefresh = Date.now()
  const { data, error } = await supabase.rpc('my_group')
  if (error) return
  if (!data && state.group) set({ removed: true })
  apply(data as Group | null)
}

let started = false
/** Call once at app start. Phones that never joined a group do nothing. */
export function startFriends() {
  if (started || !supabase) return
  started = true
  const again = () => {
    if (state.group && document.visibilityState === 'visible' && Date.now() - lastRefresh > 3000) void refreshGroup()
  }
  again()
  document.addEventListener('visibilitychange', again)
  window.addEventListener('online', again)
}

/* ---------- Making, joining and leaving ---------- */

export const OFFLINE = 'You need a connection for this. Try again when you have signal.'

/** Plain words for what went wrong. */
function explain(message: string) {
  if (/group full/.test(message)) return 'This group is full. Six people is the most.'
  if (/not found/.test(message)) return 'That code doesn’t match a group. Check it with your friend.'
  if (/name needed/.test(message)) return 'Add a name first.'
  if (/Slow down/.test(message)) return 'That’s a lot at once. Try again in a minute.'
  return navigator.onLine ? 'That didn’t work. Try again.' : OFFLINE
}

/** Calls a group function. Resolves to an error to show, or null when it worked. */
async function call(fn: string, args: Record<string, unknown>): Promise<string | null> {
  if (!supabase || !(await ensureAnonymousUser())) return OFFLINE
  const { data, error } = await supabase.rpc(fn, args)
  if (error) return explain(error.message)
  set({ removed: false })
  apply(data as Group | null)
  return null
}

export async function createGroup(name: string, color: number) {
  await syncAllPicks()
  const err = await call('create_group', { p_name: name, p_color: color })
  if (!err) rememberName(name)
  return err
}
export async function joinGroup(code: string, name: string, color: number) {
  await syncAllPicks()
  const err = await call('join_group', { p_code: code, p_name: name, p_color: color })
  if (!err) rememberName(name)
  return err
}
export async function updateMe(name: string, color: number) {
  const err = await call('update_me', { p_name: name, p_color: color })
  if (!err) rememberName(name)
  return err
}
export const removeMember = (id: string) => call('remove_member', { p_member: id })
export const leaveGroup = () => call('leave_group', {})

export type Peek = { joined: boolean; members: Friend[] }
/** What a link shows before joining. `null` = no such group, `'offline'` = could not ask. */
export async function peekGroup(code: string): Promise<Peek | null | 'offline'> {
  if (!supabase || !(await ensureAnonymousUser())) return 'offline'
  const { data, error } = await supabase.rpc('peek_group', { p_code: code })
  return error ? 'offline' : (data as Peek | null)
}

export const groupUrl = (code: string) => `${location.origin}/g/${code}`
/** K7MQ 2XPR: easier to read out. */
export const prettyCode = (code: string) => `${code.slice(0, 4)} ${code.slice(4)}`.toUpperCase()
/** Accepts the code with spaces or capitals, or a whole pasted link. */
export function parseCode(text: string): string | null {
  const t = (text.match(/\/g\/([a-z0-9]+)/i)?.[1] ?? text).toLowerCase().replace(/[^a-z0-9]/g, '')
  return /^[a-z2-9]{8}$/.test(t) ? t : null
}

/* ---------- Nudges ---------- */

let lastNudge = 0
export const nudgeWait = () => Math.max(0, lastNudge + NUDGE_WAIT_MS - Date.now())

export async function sendNudge(body: string, itemId: string | null, reply = false): Promise<string | null> {
  if (!supabase || !(await ensureAnonymousUser())) return OFFLINE
  const { data, error } = await supabase.rpc('send_nudge', { p_body: body, p_item: itemId, p_reply: reply })
  if (error) return /Slow down/.test(error.message) ? 'You can send a nudge every 30 seconds. Try again in a moment.' : explain(error.message)
  if (!reply) lastNudge = Date.now()
  onNudge(data as Nudge)
  return null
}

export function toggleMute(id: string) {
  const muted = state.muted.includes(id) ? state.muted.filter((m) => m !== id) : [...state.muted, id]
  localStorage.setItem(MUTED, JSON.stringify(muted))
  set({ muted })
}

/** Nudges to list in Alerts: other people's, minus anyone muted. */
export const nudgesFor = (s: State) => (s.group ? s.group.nudges.filter((n) => n.member !== s.group!.me && !s.muted.includes(n.member)) : [])
export const unreadNudges = (s: State) => nudgesFor(s).filter((n) => n.created_at > s.seen).length
export function markNudgesSeen() {
  const newest = state.group?.nudges[0]?.created_at
  if (!newest || newest <= state.seen) return
  localStorage.setItem(SEEN, newest)
  set({ seen: newest })
}
