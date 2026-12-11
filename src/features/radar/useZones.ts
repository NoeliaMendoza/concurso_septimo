import { useEffect, useState } from 'react'
import { hasSupabaseConfig } from '../../lib/supabase'
import { demoZones } from './demo'
import type { Zone } from './model'
import { getPublishedZones } from './repository'

interface ZoneData {
  zones: Zone[]
  source: 'demo' | 'supabase'
  status: 'ready' | 'loading' | 'empty' | 'unavailable'
}

const demo: ZoneData = { zones: demoZones, source: 'demo', status: 'ready' }

export function useZones(online: boolean) {
  const [data, setData] = useState<ZoneData>(() =>
    hasSupabaseConfig && online ? { ...demo, status: 'loading' } : demo,
  )
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!hasSupabaseConfig || !online) return

    const controller = new AbortController()
    getPublishedZones(controller.signal)
      .then((zones) => {
        if (controller.signal.aborted) return
        setData(zones.length
          ? { zones, source: 'supabase', status: 'ready' }
          : { ...demo, status: 'empty' })
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setData((previous) => ({ ...previous, status: 'unavailable' }))
        }
      })

    return () => controller.abort()
  }, [online, attempt])

  const retry = () => {
    setData((previous) => ({ ...previous, status: 'loading' }))
    setAttempt((previous) => previous + 1)
  }

  return { ...data, retry }
}
