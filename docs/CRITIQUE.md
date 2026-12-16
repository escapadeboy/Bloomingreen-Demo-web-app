# Design, interaction and code review · 16 Dec 2026

A full pass over the demo before it goes on GitHub and to other people. Each finding has a severity and a status. **Fixed** means done in this pass.

Severity: **High** = must fix before sharing widely · **Medium** = worth fixing before the organiser demo · **Low** = polish.

## 1. Safety and security

| # | Finding | Severity | Status |
| --- | --- | --- | --- |
| S1 | The dashboard has no key, so anyone with the address can send alerts to every phone, edit the programme, pin notices or reset the demo. | High | **Mitigated.** The database now rate-limits every organiser change, keeps only 50 alerts, and allows one reset per 5 minutes. The dashboard says plainly that it is an open demo. The key must come back before real attendees use it (see README). |
| S2 | Usage logging (`log_event`) accepted unlimited rows from any phone, so a script could fill the database. | Medium | **Fixed.** Capped at 200 events per phone per hour; extra ones are dropped quietly. |
| S3 | No security headers for hosting. | Medium | **Fixed.** `vercel.json` sets a content security policy, blocks framing and sniffing, and turns off camera, mic and location. Every screen was checked under the policy with zero violations. |
| S4 | Secrets. | — | **Clean.** No keys in tracked files or in git history. `.env.local` is ignored. Only the publishable key reaches the browser. |
| S5 | Row-level security. | — | **Clean.** Every table has RLS. Attendees read the programme, alerts and notice, and only their own picks. Organiser writes go through checked database functions. |
| S6 | Text from organisers (alerts, notices, notes) is shown as plain text. React escapes it, and there is no raw HTML anywhere. | — | **Clean.** |
| S7 | External links open in a new tab with `rel="noreferrer"`. | — | **Clean.** |
| S8 | Dependencies. | Low | `npm audit` shows 0 issues in what ships. 4 moderate issues are in build tools only (glob/minimatch), not in the app people download. |
| S9 | Album art and 30-second previews are loaded from Apple Music. This is how Apple's own preview links work, but the art is the artists'. | Medium | **Accepted for the demo** (Nithin, 16 Dec). Covers are now prefetched once and kept on the phone by the service worker. Revisit before a public launch. |

## 2. Design

| # | Finding | Severity | Status |
| --- | --- | --- | --- |
| D1 | Much more motion than the original "one animated element" rule: fireflies, canopy, time-of-day light, swarm, now-playing glow, leaf burst. It reads as alive now, but each new effect makes the next one harder to notice. | Medium | **Decided.** Rule updated in `CLAUDE.md`. Recommendation: no new ambient effects. Spend future motion only on moments people cause (saving, playing). |
| D2 | On Schedule, wandering fireflies show faintly through the see-through cards. It can look like a mark on a card. | Low | **Fixed.** No wandering fireflies on Schedule; light and canopy stay. |
| D3 | Discover has two ways to change category: the chips at the top and the side labels ("‹ Talks", "Workshops ›"). | Low | **Fixed.** Chips name the categories; the side hints are now just quiet chevrons. |
| D4 | Map: the "Maya" label was cut off at the right edge. | Low | **Fixed.** Its label now sits on the left. |
| D5 | Swarm in the Schedule sheet: the ring around the small cover passes over the "Dance · …" line. | Low | **Fixed.** Small covers get a tight ring. |
| D6 | Welcome is now short and calm: dates, countdown, one button, an optional swipe intro. | — | Good. |
| D7 | Contrast: all text pairs pass 4.5:1 in both day and night palettes (checked in Phase 5). | — | Good. |

## 3. Interaction

| # | Finding | Severity | Status |
| --- | --- | --- | --- |
| I1 | "Take back" on an alert removes it from every phone at once, with no confirm or undo. | Medium | **Fixed.** Sending and taking back an alert both ask first (bottom sheet on phones, card on laptops). |
| I2 | Dashboard errors used to say "Couldn't save" even when the database was asking people to slow down. | Low | **Fixed.** It now says "Slow down: too many changes at once." |
| I3 | Welcome intro: the five dots double as 44 px tap targets, and the main button stays on every page. | — | Good. |
| I4 | The + on a card, a clash warning with Review, and Undo on every save all hold up. | — | Good. |
| I5 | The dashboard on a phone is one long scroll. The controls come first, which is right, but there is no way to jump to a section. | Low | **Fixed.** Sticky section bar on phones. |
| I6 | Shared plan links (`/p/:code`) depend on the programme order. If the programme changes, old links may point at different sets. | Medium | **Fixed.** Links are now live (`/p/<8 letters>`): they always show the sharer's current plan from the database. Old links still open. |

## 4. Code

| # | Finding | Severity | Status |
| --- | --- | --- | --- |
| C1 | Type-check and production build pass. | — | Good. |
| C2 | `npm run lint` (oxlint): was about 25 warnings. Most are React "set state inside an effect" and "read a ref during render" patterns in Schedule, Organiser, MapScreen and Swarm. None is a bug today. | Low | **Fixed.** 0 warnings. The fast-refresh hint rule is off (it only affects hot reload in development). |
| C3 | Large files: Schedule (816 lines), MapScreen (738) and Organiser (659). | Low | **Open.** Split into sub-components before Phase 6 features land. |
| C4 | No automated tests. Checks so far are scripted browser runs. | Medium | **Open.** Add a few Playwright smoke tests (open each screen, save a pick, send an alert) before handing over. |
| C5 | The main bundle is about 250 KB gzipped (React, Supabase, framer-motion). On slow 4G the first screen paints in about 1.4 s, and the largest image lands at about 9 s. | Medium | **Open.** Load Supabase after first paint, and give covers fixed sizes and lazy loading. |
| C6 | A plain module-level variable carries the last dashboard error into the message. It works, but it's a shortcut. | Low | **Open.** Move it into component state when Organiser is split up. |
| C7 | The `?now=` override is handy for demos, and it only changes what this browser shows. | — | Fine. |

## What to do next, in order

1. Before sending the link beyond the organisers: decide on album art (S9), and bring the key back if real attendees will use it (S1).
2. Confirm or undo for "Take back" (I1), and stable share links (I6).
3. Smoke tests (C4) and the first-load speed work (C5).
4. Polish: D2, D3, D5, I5, and the lint warnings.
