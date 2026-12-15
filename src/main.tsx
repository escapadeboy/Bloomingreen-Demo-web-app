import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import './index.css'
import { AppShell } from './components/AppShell'
import { Splash } from './components/Splash'
import { ProgrammeProvider } from './lib/useProgramme'
import { logEvent } from './lib/events'
import { syncAllPicks } from './lib/plan'
import { Alerts } from './routes/Alerts'
import { Discover } from './routes/Discover'
import { MapScreen } from './routes/MapScreen'
import { Organiser } from './routes/Organiser'
import { Roadmap } from './routes/Roadmap'
import { Schedule } from './routes/Schedule'
import { SharedPlan } from './routes/SharedPlan'
import { Welcome, WELCOME_SEEN_KEY } from './routes/Welcome'

function Home() {
  return localStorage.getItem(WELCOME_SEEN_KEY) ? <Navigate to="/discover" replace /> : <Welcome />
}

const router = createBrowserRouter([
  { path: '/', element: <Home /> },
  { path: '/welcome', element: <Welcome /> },
  { path: '/organiser', element: <Organiser /> },
  { path: '/p/:code', element: <div className="mx-auto min-h-dvh max-w-md"><SharedPlan /></div> },
  {
    element: <AppShell />,
    children: [
      { path: '/discover', element: <Discover /> },
      { path: '/schedule', element: <Schedule /> },
      { path: '/map', element: <MapScreen /> },
      { path: '/alerts', element: <Alerts /> },
      { path: '/roadmap', element: <Roadmap /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])

// Signs in anonymously (if enabled in Supabase) and records one 'open' per page load.
void logEvent('open')
void syncAllPicks()
window.addEventListener('online', () => void syncAllPicks())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ProgrammeProvider>
      <RouterProvider router={router} />
      <Splash />
    </ProgrammeProvider>
  </StrictMode>,
)
