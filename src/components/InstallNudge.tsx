import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { dismissInstall, promptInstall, useInstallMode } from '../lib/install'
import { usePlan } from '../lib/plan'

/** On Schedule, once the plan is worth keeping: put the app on the home screen. */
export function InstallNudge({ className = '' }: { className?: string }) {
  const plan = usePlan()
  const mode = useInstallMode(plan.length)
  const [steps, setSteps] = useState(false)

  return (
    <AnimatePresence initial={false}>
      {mode && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, height: 0, marginBottom: 0 }}
          className={`overflow-hidden rounded-2xl border border-gold/40 bg-surface ${className}`}
        >
          <div className="flex items-start gap-3 px-4 pt-3">
            <HomeIcon />
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-text">Keep your plan on your phone</p>
              <p className="text-[14px] leading-snug text-text-soft">
                Add BiG to your home screen. It opens in one tap, even with no signal at Terrea.
              </p>
            </div>
          </div>
          {steps && (
            <ol className="mx-4 mt-2 space-y-1 rounded-xl bg-bg/60 px-3 py-2 text-[14px] text-text">
              <li>
                1. Tap <ShareIcon /> <span className="font-semibold">Share</span> in Safari’s bar
              </li>
              <li>
                2. Choose <span className="font-semibold">Add to Home Screen</span>
              </li>
            </ol>
          )}
          <div className="flex gap-2 px-3 pb-2 pt-1">
            <button
              onClick={() => dismissInstall(plan.length)}
              className="min-h-11 flex-1 rounded-full text-[14px] font-medium text-text-soft"
            >
              Not now
            </button>
            {mode === 'prompt' ? (
              <button onClick={() => void promptInstall()} className="min-h-11 flex-[1.4] rounded-full bg-gold text-[15px] font-semibold text-ink">
                Add to home screen
              </button>
            ) : steps ? (
              <button onClick={() => dismissInstall(plan.length, true)} className="min-h-11 flex-[1.4] rounded-full bg-gold text-[15px] font-semibold text-ink">
                Done
              </button>
            ) : (
              <button onClick={() => setSteps(true)} className="min-h-11 flex-[1.4] rounded-full bg-gold text-[15px] font-semibold text-ink">
                Show me how
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

const HomeIcon = () => (
  <svg viewBox="0 0 24 24" className="mt-0.5 h-6 w-6 shrink-0 text-gold" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
    <path d="M12 7.5c-2 1.6-2.6 3.6-1.6 5.6M12 7.5c2 1.6 2.6 3.6 1.6 5.6M12 9v8.5" />
  </svg>
)
const ShareIcon = () => (
  <svg viewBox="0 0 24 24" className="inline h-4 w-4 -translate-y-0.5 text-gold" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="">
    <path d="M12 3v12M8 7l4-4 4 4M6 11v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-8" />
  </svg>
)
