import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { bundledProgramme, fetchLiveProgramme, loadLocalProgramme } from './programme'
import { dropOldPicks } from './plan'
import { supabase } from './supabase'
import type { Programme } from './types'

const ProgrammeContext = createContext<Programme>(bundledProgramme)

export function ProgrammeProvider({ children }: { children: ReactNode }) {
  const [programme, setProgramme] = useState<Programme>(bundledProgramme)

  useEffect(() => {
    let cancelled = false
    loadLocalProgramme().then((p) => !cancelled && setProgramme((cur) => (cur.source === 'live' ? cur : p)))
    const load = async () => {
      const p = await fetchLiveProgramme()
      if (cancelled || !p) return
      setProgramme(p)
      void dropOldPicks(p.items)
    }
    void load()
    // Organiser edits (a moved set) arrive live: refetch the programme when it changes.
    let timer: ReturnType<typeof setTimeout> | undefined
    const channel = supabase
      ?.channel('programme')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'programme_items' }, () => {
        clearTimeout(timer)
        timer = setTimeout(load, 300)
      })
      .subscribe()
    const onOnline = () => void load()
    window.addEventListener('online', onOnline)
    return () => {
      cancelled = true
      clearTimeout(timer)
      window.removeEventListener('online', onOnline)
      if (channel) void supabase?.removeChannel(channel)
    }
  }, [])

  // Attendees never see items an organiser has hidden; the dashboard reads allItems.
  const value = useMemo(() => ({ ...programme, allItems: programme.items, items: programme.items.filter((i) => !i.hidden) }), [programme])
  return <ProgrammeContext.Provider value={value}>{children}</ProgrammeContext.Provider>
}

export const useProgramme = () => useContext(ProgrammeContext)
