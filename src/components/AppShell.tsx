import { Outlet } from 'react-router'
import { AlertBanner } from './AlertBanner'
import { ArtistModal } from './ArtistModal'
import { Forest } from './Forest'
import { Swarm } from './Swarm'
import { NudgeBanner } from './Nudge'
import { Milestones, NightMode } from './Night'
import { OfflineBanner } from './OfflineBanner'
import { TabBar } from './TabBar'
import { UndoToast } from './UndoToast'

/** Attendee layout: phone-width column, content above a fixed bottom tab bar. The artist modal opens over any tab. */
export function AppShell() {
  return (
    <div className="relative isolate mx-auto min-h-dvh max-w-md pb-[calc(3.5rem+env(safe-area-inset-bottom))]">
      <Forest />
      <OfflineBanner />
      <Outlet />
      <TabBar />
      <ArtistModal />
      <UndoToast />
      <AlertBanner />
      <NudgeBanner />
      <NightMode />
      <Milestones />
      <Swarm />
    </div>
  )
}
