import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** null when env vars are missing: the app then runs on the bundled snapshot only. */
export const supabase = url && key ? createClient(url, key, { auth: { persistSession: true } }) : null

let signInPromise: Promise<string | null> | null = null

/**
 * Anonymous sign-in on first open, so the dashboard gets real numbers with no sign-up.
 * Resolves to the user id, or null if Supabase is unreachable or anonymous sign-in is off.
 */
export function ensureAnonymousUser(): Promise<string | null> {
  if (!supabase) return Promise.resolve(null)
  signInPromise ??= (async () => {
    try {
      const { data } = await supabase.auth.getSession()
      if (data.session) return data.session.user.id
      const { data: signed, error } = await supabase.auth.signInAnonymously()
      if (error) {
        console.warn('[bloom] anonymous sign-in failed:', error.message)
        return null
      }
      return signed.user?.id ?? null
    } catch (e) {
      console.warn('[bloom] anonymous sign-in error:', e)
      return null
    }
  })()
  // Offline or refused: let the next call try again.
  void signInPromise.then((id) => {
    if (!id) signInPromise = null
  })
  return signInPromise
}
