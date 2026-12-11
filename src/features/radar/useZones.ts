import { useEffect, useState } from 'react'
import { hasSupabaseConfig } from '../../lib/supabase'
import { gridCellId, localZones } from './engine'
import { isInCanton } from './geography'
import { zoneCenter, type Zone } from './model'
import { getPublishedZones } from './repository'

interface ZoneData {
  zones: Zone[]
  source: 'osm' | 'supabase'
  status: 'ready' | 'loading' | 'empty' | 'unavailable'
}

const local: ZoneData = { zones: localZones, source: 'osm', status: 'ready' }

export function useZones(online: boolean) {
  const [data, setData] = useState<ZoneData>(() =>
    hasSupabaseConfig && online ? { ...local, status: 'loading' } : local,
  )
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!hasSupabaseConfig || !online) return

    const controller = new AbortController()
    getPublishedZones(controller.signal)
      .then((zones) => {
        if (controller.signal.aborted) return
        const published = zones.filter((zone) => isInCanton(zoneCenter(zone)))
        if (!published.length) {
          setData({ ...local, status: 'empty' })
          return
        }
        const publishedCells = new Set(published.map((zone) => gridCellId(zoneCenter(zone))))
        const combined = [...published, ...localZones.filter((zone) => !publishedCells.has(zone.id))]
        setData({ zones: combined, source: 'supabase', status: 'ready' })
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
