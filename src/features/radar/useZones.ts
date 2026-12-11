import { useEffect, useState } from 'react'
import { hasSupabaseConfig } from '../../lib/supabase'
import { toCatalog } from '../field/model'
import { listFieldReports } from '../field/repository'
import { applyFieldReports, gridCellId, localZones } from './engine'
import { isInCanton } from './geography'
import { zoneCenter, type Zone } from './model'
import { getPublishedZones } from './repository'

interface ZoneData {
  zones: Zone[]
  source: 'osm' | 'supabase'
  status: 'ready' | 'loading' | 'empty' | 'unavailable'
  fieldReports: number
}

const local: ZoneData = { zones: localZones, source: 'osm', status: 'ready', fieldReports: 0 }

export function useZones(online: boolean) {
  const [data, setData] = useState<ZoneData>(() =>
    hasSupabaseConfig && online ? { ...local, status: 'loading' } : local,
  )
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!hasSupabaseConfig || !online) return

    const controller = new AbortController()
    Promise.all([
      getPublishedZones(controller.signal),
      // Los aportes de campo son opcionales: si fallan, el mapa sigue con el catálogo.
      listFieldReports(controller.signal).catch(() => []),
    ])
      .then(([zones, reports]) => {
        if (controller.signal.aborted) return
        const field = toCatalog(reports)
        const catalogZones = applyFieldReports(field.businesses, field.places)
        const fieldReports = field.businesses.length + field.places.length
        const published = zones.filter((zone) => isInCanton(zoneCenter(zone)))
        if (!published.length) {
          setData({ zones: catalogZones, source: 'osm', status: 'empty', fieldReports })
          return
        }
        const publishedCells = new Set(published.map((zone) => gridCellId(zoneCenter(zone))))
        const combined = [...published, ...catalogZones.filter((zone) => !publishedCells.has(zone.id))]
        setData({ zones: combined, source: 'supabase', status: 'ready', fieldReports })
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

  // Vuelve a consultar sin mostrar el estado de carga, por ejemplo tras guardar un aporte.
  const refresh = () => setAttempt((previous) => previous + 1)

  return { ...data, retry, refresh }
}
