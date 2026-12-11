import { getSupabase } from '../../lib/supabase'
import type { Zone } from './model'

interface PublishedZone {
  id: string
  name: string
  south: number
  west: number
  north: number
  east: number
  grocery_count: number
  pharmacy_count: number
  restaurant_count: number
  bakery_count: number
  cafe_count?: number | null
  hardware_count?: number | null
  beauty_count?: number | null
  clothing_count?: number | null
  autoparts_count?: number | null
  attractors: Zone['attractors']
}

export async function getPublishedZones(signal: AbortSignal): Promise<Zone[]> {
  const client = await getSupabase()
  const pageSize = 500
  const published: PublishedZone[] = []
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await client
      .from('zones')
      .select('*,attractors(name,weight)')
      .order('name')
      .order('id')
      .range(offset, offset + pageSize - 1)
      .abortSignal(signal)
      .returns<PublishedZone[]>()

    if (error) throw error
    published.push(...data)
    if (data.length < pageSize) break
  }

  return published.map((zone) => ({
    id: zone.id,
    name: zone.name,
    bounds: [[zone.south, zone.west], [zone.north, zone.east]],
    competitors: {
      grocery: zone.grocery_count,
      pharmacy: zone.pharmacy_count,
      restaurant: zone.restaurant_count,
      bakery: zone.bakery_count,
      cafe: zone.cafe_count ?? undefined,
      hardware: zone.hardware_count ?? undefined,
      beauty: zone.beauty_count ?? undefined,
      clothing: zone.clothing_count ?? undefined,
      autoparts: zone.autoparts_count ?? undefined,
    },
    attractors: zone.attractors,
  }))
}
