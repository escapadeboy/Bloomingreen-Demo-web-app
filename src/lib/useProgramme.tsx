import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { bundledProgramme, fetchLiveProgramme, loadLocalProgramme } from './programme'
import type { Programme } from './types'

const ProgrammeContext = createContext<Programme>(bundledProgramme)

export function ProgrammeProvider({ children }: { children: ReactNode }) {
  const [programme, setProgramme] = useState<Programme>(bundledProgramme)

  useEffect(() => {
    let cancelled = false
    loadLocalProgramme().then((p) => !cancelled && setProgramme((cur) => (cur.source === 'live' ? cur : p)))
    fetchLiveProgramme().then((p) => !cancelled && p && setProgramme(p))
    return () => {
      cancelled = true
    }
  }, [])

  return <ProgrammeContext.Provider value={programme}>{children}</ProgrammeContext.Provider>
}

export const useProgramme = () => useContext(ProgrammeContext)
