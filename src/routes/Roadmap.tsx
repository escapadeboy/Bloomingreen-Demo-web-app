import { Link } from 'react-router'
import { ScreenHeader } from '../components/ScreenHeader'

type Step = { title: string; body: string }
type Stage = { when: string; label: string; color: string; steps: Step[] }

/** What this demo could grow into. Plain list, read top to bottom like a path through the forest. */
const ROADMAP: Stage[] = [
  {
    when: 'In this demo',
    label: 'Built',
    color: '#D4B06A',
    steps: [
      { title: 'Discover', body: 'Swipe through every act, hear 30 seconds, add with one tap.' },
      { title: 'Your schedule', body: 'All three days by stage, clashes and walking time between picks.' },
      { title: 'Map that works offline', body: 'Stages, water, food and first aid, with the way from one stage to the next.' },
      { title: 'Alerts', body: 'Set-time changes and safety notes from the organisers, straight to the phone.' },
      { title: 'Organiser dashboard', body: 'Which acts people are picking, and sending an alert, from one page.' },
    ],
  },
  {
    when: 'Before BiG 7.0',
    label: 'Next',
    color: '#E08462',
    steps: [
      { title: 'Go live with the real line-up', body: 'Official set times, artist photos and art, once Karloom agrees.' },
      { title: 'Friends', body: 'See which sets your friends picked, and meet up between them.' },
      { title: 'Stay and travel', body: 'Shuttles, parking and camping in one place, with times.' },
      { title: 'Workshop booking', body: 'Hold a spot in workshops with limited places.' },
    ],
  },
  {
    when: 'At the festival',
    label: 'Then',
    color: '#A9B96C',
    steps: [
      { title: 'Safety', body: 'Find a medic, report a problem, and a lost-friend point on the map.' },
    ],
  },
  {
    when: 'BiG 8.0 and on',
    label: 'Later',
    color: '#93B4CF',
    steps: [
      { title: 'Festival recap', body: 'Your three days in one card: sets, stages, walking, to share.' },
      { title: 'Food and cashless', body: 'Menus, queues and paying from the phone.' },
      { title: 'Eco-points', body: 'Points for refills and returned cups, in keeping with Bloom in Green.' },
    ],
  },
]

export function Roadmap() {
  return (
    <>
      <ScreenHeader title="Coming next" />
      <div className="px-5 pb-10">
        <p className="mt-1 text-[15px] text-text-soft">What this demo is, and where it could go with Karloom.</p>
        <ol className="mt-6">
          {ROADMAP.map((stage, k) => (
            <li key={stage.when} className="relative pl-8">
              {/* the path */}
              {k < ROADMAP.length - 1 && (
                <span aria-hidden className="absolute bottom-0 left-[9px] top-3 w-0.5" style={{ background: `linear-gradient(${stage.color}, ${ROADMAP[k + 1].color})` }} />
              )}
              <span aria-hidden className="absolute left-0 top-1 h-5 w-5 rounded-full border-[3px] border-bg" style={{ background: stage.color, boxShadow: `0 0 0 2px ${stage.color}` }} />
              <p className="text-[13px] font-semibold uppercase tracking-wider" style={{ color: stage.color }}>
                {stage.label}
              </p>
              <h2 className="font-serif text-[24px] leading-tight text-text">{stage.when}</h2>
              <ul className="mt-3 space-y-2 pb-8">
                {stage.steps.map((s) => (
                  <li key={s.title} className="rounded-2xl border border-line bg-surface p-4">
                    <h3 className="flex items-center gap-2 text-[16px] font-semibold text-text">
                      <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: stage.color }} />
                      {s.title}
                    </h3>
                    <p className="mt-0.5 text-[15px] text-text-soft">{s.body}</p>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
        <Link to="/discover" className="flex h-14 items-center justify-center rounded-full bg-gold text-[17px] font-semibold text-ink">
          Back to the demo
        </Link>
      </div>
    </>
  )
}
