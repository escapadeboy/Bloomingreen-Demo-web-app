# Bloom in Green 7.0 · Demo app

A mobile-first demo of what an attendee app for **Bloom in Green 7.0** (5–7 Feb 2027, Terrea by Wonderla, Bengaluru) could feel like, plus a small organiser dashboard. Built to show the organisers, Karloom Entertainment.

> **This is not the official BiG app.** The BiG 7.0 lineup and its days come from the festival's own posts (30 Dec 2026). Set times and stages are samples, shown with a "~". Music previews and album art are loaded from Apple Music and belong to their owners.

## What's inside

**Attendee app** (phone first)

| Screen | What it does |
| --- | --- |
| Welcome | Landing page: dates, countdown, a short swipeable intro. "View my plan" once you have picks. |
| Discover | Browse by day, with card size following the festival posters. Swipe through acts, workshops, experiences and talks. Play 30-second previews, add to your plan. |
| Schedule | Timeline or list per day, stage colours, + to add, clash warnings, "My plan" filter. **Plan with friends:** Share makes a link, QR code and code for a group of up to six; the Friends tab shows everyone's picks with a badge each, live, and members can nudge each other. |
| Map | Illustrated site map with stages and amenities. Works offline. |
| Alerts | Messages from the organisers, live, and nudges from friends. |

Ambient touches: fireflies that wander behind the content (brighter at night), light that follows the time of day, fireflies that gather around a cover while it plays.

**Organiser dashboard** (`/organiser`, phone and laptop)

- Totals only: phones, previews, saves, shares, most saved, where people open acts from. No personal data.
- Pinned notice at the top of the app.
- Send an alert to every phone; take an alert back.
- Hide a set, mark it cancelled, add a short note; move a set to a new time.
- Reset demo.

## Run it locally

Needs Node 20+.

```bash
npm install
cp .env.example .env.local      # then fill in your Supabase URL and publishable key
npm run dev                     # attendee app  → http://localhost:5180
npm run dev:organiser           # dashboard     → http://localhost:5181
```

Add `?now=2027-02-06T20:30:00%2B05:30` to any address to pretend it is a given festival moment (night mode, "on now", countdown).

| Command | What it does |
| --- | --- |
| `npm run dev` / `npm run dev:organiser` | Dev servers for the app and the dashboard |
| `npm run build` | Type-check and build to `dist/` |
| `npm run lint` | Lint with oxlint |
| `npm run seed:build` | Rebuild `supabase/seed.sql` and `src/data/programme.snapshot.json` from `supabase/programme.csv` |

## Database (Supabase)

1. Create a Supabase project and turn on **Anonymous sign-ins** (Authentication → Sign In / Providers).
2. Run the files in `supabase/migrations/` in order, then `supabase/seed.sql`.
3. Put the project URL and **publishable (anon) key** in `.env.local`. Never the service-role key.

The app reads the programme from Supabase, caches it on the phone, and falls back to the bundled snapshot when offline.

## Deploy (Vercel)

Import the repo, keep the Vite defaults, and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as environment variables. `vercel.json` handles page routing and sets security headers (content security policy, no framing, no sniffing).

## Security notes

- Only the publishable key reaches the browser. `.env.local` is git-ignored.
- Every table has row-level security. Attendees can read the programme, alerts and notice, and only their own picks.
- Plan with friends: names, colours and nudges are only reachable through database functions, and live updates run on a private channel per group. Anyone with an invite link can see that group's names and picks. Nudges are kept for a day.
- Organiser changes go through database functions, not direct table writes.
- **Demo mode: the dashboard needs no key.** Anyone who has the address can use it. To keep that safe the database rate-limits changes (6 alerts a minute, 10 notice changes, 30 programme edits, one reset every 5 minutes), keeps only the latest 50 alerts, and caps usage logging at 200 events per phone per hour. See `supabase/migrations/20261216000006_demo_guardrails.sql`.
- **Before real use, bring the key back:** restore `private.org_ok()` from `20261215000003_alerts_dashboard.sql` and set `DEMO_OPEN = false` in `src/routes/Organiser.tsx`.

## Project layout

```
src/
  routes/        one file per screen (Welcome, Discover, Schedule, MapScreen, Alerts, Organiser, …)
  components/    shared pieces (ActCard, ArtistModal, TabBar, Forest, Swarm, …)
  lib/           data, plan, previews, alerts, notice, time helpers
  data/          bundled programme snapshot (offline fallback)
supabase/        migrations, seed and the source CSV
scripts/         seed and music-lookup builders
docs/            screenshots and the design and code review
```

## Commits

We use [Conventional Commits](https://www.conventionalcommits.org): `type(scope): summary`, for example `feat(schedule): add clash warning` or `fix(map): keep the Maya label on screen`. Types and scopes are listed in `CLAUDE.md`.

Design and build rules live in `CLAUDE.md`. The latest review is in `docs/CRITIQUE.md`.
