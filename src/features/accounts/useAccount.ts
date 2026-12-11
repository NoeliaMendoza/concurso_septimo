import { useEffect, useState } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { getSupabase, hasSupabaseConfig } from '../../lib/supabase'

export function useAccount() {
  const [client, setClient] = useState<SupabaseClient>()
  const [session, setSession] = useState<Session | null>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!hasSupabaseConfig) return

    let active = true
    let unsubscribe: (() => void) | undefined
    getSupabase().then((supabase) => {
      if (!active) return
      setClient(supabase)
      const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
      unsubscribe = () => data.subscription.unsubscribe()
    }).catch(() => { if (active) setFailed(true) })

    return () => {
      active = false
      unsubscribe?.()
    }
  }, [])

  return { client, session, failed, configured: hasSupabaseConfig }
}

export type AccountState = ReturnType<typeof useAccount>
