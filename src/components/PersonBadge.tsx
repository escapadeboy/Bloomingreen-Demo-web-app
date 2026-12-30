import { colorOf, initial, type Friend } from '../lib/friends'

/** A person in the group: their letter on their colour, ringed in ink so it reads on any card. */
export function PersonBadge({ person, size = 20 }: { person: Pick<Friend, 'name' | 'color'>; size?: number }) {
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 select-none items-center justify-center rounded-full font-bold leading-none text-ink"
      style={{ width: size, height: size, fontSize: Math.max(13, Math.round(size * 0.42)), background: colorOf(person), boxShadow: '0 0 0 2px #161D13' }}
    >
      {initial(person.name)}
    </span>
  )
}

/** Up to three badges in a row; more than that becomes two and a count. */
export function BadgeStack({ people, size = 17 }: { people: Friend[]; size?: number }) {
  if (!people.length) return null
  const shown = people.length > 3 ? people.slice(0, 2) : people
  return (
    <span className={`flex items-center ${people.length > 3 ? '-space-x-1' : 'gap-px'}`}>
      {shown.map((p) => (
        <PersonBadge key={p.id} person={p} size={size} />
      ))}
      {people.length > shown.length && (
        <span aria-hidden className="inline-flex items-center justify-center rounded-full bg-ink px-1 text-[13px] font-bold leading-none text-text" style={{ height: size }}>
          +{people.length - shown.length}
        </span>
      )}
      <span className="sr-only">Going: {people.map((p) => p.name).join(', ')}</span>
    </span>
  )
}
