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
import { startNotice } from './lib/notice'
import { logOpenOnce } from './lib/events'
import { syncAllPicks } from './lib/plan'
import { Alerts } from './routes/Alerts'
import { Discover } from './routes/Discover'
import { Schedule } from './routes/Schedule'
import { Welcome } from './routes/Welcome'

function Home() {
  // `npm run dev:organiser` serves the dashboard on its own address (localhost:5181).
  if (import.meta.env.MODE === 'organiser') return <Navigate to={`/organiser${location.hash}`} replace />
  // Everyone lands on the welcome screen; its button adapts for people with a plan.
  return <Welcome />
}

const router = createBrowserRouter([
  { path: '/', element: <Home /> },
  { path: '/welcome', element: <Welcome /> },
  // Loaded on demand: the dashboard, map and roadmap aren't needed to open the app. (All are precached for offline.)
  { path: '/organiser', lazy: async () => ({ Component: (await import('./routes/Organiser')).Organiser }) },
  {
    path: '/p/:code',
    lazy: async () => {
      const { SharedPlan } = await import('./routes/SharedPlan')
      return { Component: () => <div className="mx-auto min-h-dvh max-w-md"><SharedPlan /></div> }
    },
  },
  {
    element: <AppShell />,
    children: [
      { path: '/discover', element: <Discover /> },
      { path: '/schedule', element: <Schedule /> },
      { path: '/map', lazy: async () => ({ Component: (await import('./routes/MapScreen')).MapScreen }) },
      { path: '/alerts', element: <Alerts /> },
      { path: '/roadmap', lazy: async () => ({ Component: (await import('./routes/Roadmap')).Roadmap }) },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])

// One 'open' per visit for the dashboard (not counted for the organiser's own laptop view),
// and live alerts from the organisers.
if (!location.pathname.startsWith('/organiser')) logOpenOnce()
startAlerts()
startNotice()
prefetchArt()
// Vercel Web Analytics: page views only, no cookies. Query strings (?now=, ?at=) are dropped,
// and share codes are collapsed so no one's link is recorded.
inject({
  beforeSend: (e) => {
    const u = new URL(e.url)
    u.search = ''
    u.pathname = u.pathname.replace(/^\/p\/[^/]+/, '/p/[code]')
    return { ...e, url: u.toString() }
  },
})
void syncAllPicks()
window.addEventListener('online', () => void syncAllPicks())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Honour "reduce motion": springs and slides become simple fades. */}
    <MotionConfig reducedMotion="user">
      <ProgrammeProvider>
        <RouterProvider router={router} />
        <Splash />
      </ProgrammeProvider>
    </MotionConfig>
  </StrictMode>,
)
