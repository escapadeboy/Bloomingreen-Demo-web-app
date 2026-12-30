import './lib/install'
import { inject } from '@vercel/analytics'
import { prefetchArt } from './lib/prefetchArt'
import { MotionConfig } from 'framer-motion'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import './index.css'
import { AppShell } from './components/AppShell'
import { Splash } from './components/Splash'
import { ProgrammeProvider } from './lib/useProgramme'
import { startAlerts } from './lib/alerts'
import { startFriends } from './lib/friends'
import { startNotice } from './lib/notice'
import { logOpenOnce } from './lib/events'
import { getPlan, syncAllPicks } from './lib/plan'
import { Alerts } from './routes/Alerts'
import { Discover } from './routes/Discover'
import { DiscoverHome } from './routes/DiscoverHome'
import { Schedule } from './routes/Schedule'
import { WELCOME_SEEN_KEY, Welcome } from './routes/Welcome'
import { gateWelcomeOnBoot, watchReturns } from './lib/welcomeGate'

// Refreshing, or coming back after 30+ minutes, plays the welcome again (see welcomeGate).
const welcomeOnBoot = import.meta.env.MODE !== 'organiser' && gateWelcomeOnBoot()

function Home() {
  // `npm run dev:organiser` serves the dashboard on its own address (localhost:5181).
  if (import.meta.env.MODE === 'organiser') return <Navigate to={`/organiser${location.hash}`} replace />
  // First visit: the welcome screen. After that, straight into the app (`/welcome` shows it again).
  if (localStorage.getItem(WELCOME_SEEN_KEY)) return <Navigate to={getPlan().length ? '/schedule' : '/discover'} replace />
  return <Welcome />
}

/**
 * After a new release, a page that was already open still points at the old, now-deleted
 * files for Map, Roadmap and the rest. When one of those fails to load, reload once to get
 * the new release instead of showing an error.
 */
const RELOAD_KEY = 'bloom.reloadedForUpdate'
function reloadForUpdate(): boolean {
  const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0)
  if (Date.now() - last < 15_000) return false // already tried: don't loop
  sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
  // Go to where they were heading (e.g. the Map), not back to the page they were on.
  const to = router.state.navigation.location
  if (to) location.assign(to.pathname + to.search + to.hash)
  else location.reload()
  return true
}
window.addEventListener('vite:preloadError', (e) => {
  if (reloadForUpdate()) e.preventDefault()
})
async function load<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (err) {
    if (reloadForUpdate()) return new Promise<T>(() => {}) // the page is reloading
    throw err
  }
}

function RouteError() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-8 text-center">
      <h1 className="font-serif text-2xl text-text">This page didn’t load</h1>
      <p className="mt-2 text-[15px] text-text-soft">The app was probably just updated. Reloading fixes it, and your plan is safe.</p>
      <button onClick={() => location.reload()} className="mt-6 h-12 rounded-full bg-gold px-8 text-[16px] font-semibold text-ink">
        Reload
      </button>
    </div>
  )
}

const router = createBrowserRouter([
  { path: '/', element: <Home /> },
  { path: '/welcome', element: <Welcome /> },
  // Loaded on demand: the dashboard, map and roadmap aren't needed to open the app. (All are precached for offline.)
  { path: '/organiser', lazy: async () => ({ Component: (await load(() => import('./routes/Organiser'))).Organiser }), errorElement: <RouteError /> },
  {
    path: '/p/:code',
    lazy: async () => {
      const { SharedPlan } = await load(() => import('./routes/SharedPlan'))
      return { Component: () => <div className="mx-auto min-h-dvh max-w-md"><SharedPlan /></div> }
    },
    errorElement: <RouteError />,
  },
  {
    path: '/g/:code',
    lazy: async () => {
      const { JoinGroup } = await load(() => import('./routes/JoinGroup'))
      return { Component: () => <div className="mx-auto min-h-dvh max-w-md"><JoinGroup /></div> }
    },
    errorElement: <RouteError />,
  },
  {
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      { path: '/discover', element: <DiscoverHome /> },
      { path: '/discover/swipe', element: <Discover /> },
      { path: '/schedule', element: <Schedule /> },
      { path: '/map', lazy: async () => ({ Component: (await load(() => import('./routes/MapScreen'))).MapScreen }) },
      { path: '/alerts', element: <Alerts /> },
      { path: '/roadmap', lazy: async () => ({ Component: (await load(() => import('./routes/Roadmap'))).Roadmap }) },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])

// One 'open' per visit for the dashboard (not counted for the organiser's own laptop view),
// and live alerts from the organisers.
if (!location.pathname.startsWith('/organiser')) logOpenOnce()
startAlerts()
startNotice()
if (!location.pathname.startsWith('/organiser')) startFriends()
prefetchArt()
// Vercel Web Analytics: page views only, no cookies. Query strings (?now=, ?at=) are dropped,
// and share codes are collapsed so no one's link is recorded.
inject({
  beforeSend: (e) => {
    const u = new URL(e.url)
    u.search = ''
    u.pathname = u.pathname.replace(/^\/([pg])\/[^/]+/, '/$1/[code]')
    return { ...e, url: u.toString() }
  },
})
void syncAllPicks()
if (import.meta.env.MODE !== 'organiser') watchReturns((to) => void router.navigate(to))
window.addEventListener('online', () => void syncAllPicks())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Honour "reduce motion": springs and slides become simple fades. */}
    <MotionConfig reducedMotion="user">
      <ProgrammeProvider>
        <RouterProvider router={router} />
        {/* The welcome has its own logo bloom, so the splash would show the logo twice. */}
        {!welcomeOnBoot && !(location.pathname === '/welcome' || (location.pathname === '/' && !localStorage.getItem(WELCOME_SEEN_KEY))) && <Splash />}
      </ProgrammeProvider>
    </MotionConfig>
  </StrictMode>,
)
