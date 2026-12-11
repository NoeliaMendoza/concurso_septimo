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
  attractors: Zone['attractors']
}

export async function getPublishedZones(signal: AbortSignal): Promise<Zone[]> {
  const { data, error } = await getSupabase()
    .from('zones')
    .select('id,name,south,west,north,east,grocery_count,pharmacy_count,restaurant_count,bakery_count,attractors(name,weight)')
    .order('name')
    .order('id')
    .abortSignal(signal)
    .returns<PublishedZone[]>()

  if (error) throw error

  return (data ?? []).map((zone) => ({
    id: zone.id,
    name: zone.name,
    bounds: [[zone.south, zone.west], [zone.north, zone.east]],
    competitors: {
      grocery: zone.grocery_count,
      pharmacy: zone.pharmacy_count,
      restaurant: zone.restaurant_count,
      bakery: zone.bakery_count,
    },
    attractors: zone.attractors,
  }))
}
