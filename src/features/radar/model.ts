export const categories = [
  { id: 'grocery', label: 'Tiendas de barrio' },
  { id: 'pharmacy', label: 'Farmacias' },
  { id: 'restaurant', label: 'Restaurantes' },
  { id: 'bakery', label: 'Panaderías' },
] as const

export type CategoryId = (typeof categories)[number]['id']

export interface Zone {
  id: string
  name: string
  bounds: [[south: number, west: number], [north: number, east: number]]
  competitors: Record<CategoryId, number>
  attractors: { name: string; weight: number }[]
}

export const levels = {
  high: { label: 'Alta', color: '#168466', fill: '#36c895' },
  medium: { label: 'Media', color: '#a97415', fill: '#f6c561' },
  low: { label: 'Baja', color: '#bb6350', fill: '#f6a891' },
}

export function evaluate(zone: Zone, category: CategoryId) {
  const demand = zone.attractors.reduce((total, place) => total + place.weight, 0)
  const competitors = zone.competitors[category]
  const score = demand / (competitors + 1)
  const level = score >= 4 ? levels.high : score >= 2 ? levels.medium : levels.low
  return { demand, competitors, score, level }
}

export function rankCategories(zone: Zone) {
  return categories
    .map((category) => ({ ...category, ...evaluate(zone, category.id) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
}

export const scoreFormat = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 2 })
