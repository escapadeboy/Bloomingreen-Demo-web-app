import { Outlet } from 'react-router'
import { TabBar } from './TabBar'

/** Attendee layout: phone-width column, content above a fixed bottom tab bar. */
export function AppShell() {
  return (
    <div className="mx-auto min-h-dvh max-w-md pb-[calc(3.5rem+env(safe-area-inset-bottom))]">
      <Outlet />
      <TabBar />
    </div>
  )
}
