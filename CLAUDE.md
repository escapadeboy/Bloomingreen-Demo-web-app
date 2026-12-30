# Bloom in Green 7.0 · Demo app

A mobile-first web app that shows the Bloom in Green organisers (Karloom Entertainment) what their attendee app could feel like at BiG 7.0, 5–7 Feb 2027, Terrea by Wonderla, Bengaluru. It is a **demo**, sent only to the organisers.

Plan (source of truth): https://claude.ai/artifact/SKm12eQQsc6mQDwfREKoqX

## Stack and commands
- Vite + React + TypeScript + Tailwind v4, React Router, framer-motion, idb-keyval
- Supabase (project `bloomingreen-demo`, Mumbai) for data; Vercel for hosting (later)
- `npm run dev` (app, :5180) · `npm run dev:organiser` (dashboard, :5181) · `npm run build` · `npm run seed:build` (regenerates `supabase/seed.sql` and `src/data/programme.snapshot.json` from `supabase/programme.csv`)
- Migrations live in `supabase/migrations/`; apply them in order.

## Rules
- Mobile-first at 390 px; check 1280 px for the organiser dashboard.
- 13 px text floor (15 px body); 44 px tap targets; one main action per screen; no hover-only actions.
- Motion is slow, smooth and subtle (6 s+ loops, sine easing, small moves). Ambient: wandering fireflies, time-of-day light, canopy, swarm around a playing cover. Under reduced motion loops stop; fireflies only glow.
- Plain section names: Discover, Schedule, Map, Alerts.
- Dark "forest at night" theme by default; all text at least 4.5:1 contrast. The BiG text logo replaces page titles; Welcome says it is a demo.
- **Bloom Stage**, **Bush Stage** and the **Ambient Listening Room** are music. Every other stage is workshops, talks or experiences.
- Days are official (festival's day-wise posts, 30 Dec 2026). Times and stages are samples: show times with "~" (`approx_time`) and say so near them. Items with no day yet say "Coming at BiG 7.0 · time TBA".
- Sample times are staggered: events on neighbouring schedule columns never share a start or an end time (`npm run seed:build` checks this).
- Never invent speakers or details for real 7.0 sessions.
- No official poster art, logo or artist photos until the organisers agree. Draw motifs in code/SVG.

## Data rules
- Programme comes from Supabase, cached in IndexedDB, with the bundled snapshot as first-load/offline fallback.
- Demo: the organiser dashboard is open (no key) with database rate limits. Restore the key before real use.
- Never put the service-role key in client code. `.env.local` holds only the publishable key.
- Every table has RLS. Organiser writes go through `private.is_organiser()`.
- Plan with friends (`src/lib/friends.ts`, `plan_groups` migration): friends' picks are only read through `my_group()` / `peek_group()`; never expose user ids. Each person has a badge colour; cards keep their stage colour. Friend notifications use a tint of the sender's colour, never white.
- Times past midnight belong to the festival day before (the CSV writes them as 24:00–27:00).

## Workflow
- Build one phase at a time (0 Foundation → 5 Polish). Show screenshots at 390 px and 1280 px, then stop for Nithin's OK before the next phase.
- Repo: github.com/escapadeboy/Bloomingreen-Demo-web-app. Vercel comes later.

## Design tokens
Dark theme: bg #161D13 · surface #222B1C · text #EFE6D2 · gold #D4B06A (primary, saved) · terracotta #E08462 · olive #A9B96C · dusty blue #93B4CF · plum #C595BA. Poster originals (#5B6A2E, #A4472A) only as fills behind light text.
Fonts: Fraunces (headings, names, times), DM Sans (body).

## Commit messages
Conventional Commits, one change per commit: `type(scope): summary` in the imperative, under 72 characters, then an optional body saying why.
- Types: `feat` (new for users), `fix`, `style` (looks only), `perf`, `refactor`, `docs`, `test`, `chore` (tooling, deps), `db` (Supabase migration).
- Scopes: `welcome`, `discover`, `schedule`, `map`, `alerts`, `dashboard`, `share`, `forest`, `pwa`, `supabase`, `repo`.
- Example: `feat(dashboard): confirm before sending an alert`.
