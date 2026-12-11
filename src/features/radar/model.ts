export const categories = [
  { id: 'grocery', label: 'Tiendas de barrio' },
  { id: 'pharmacy', label: 'Farmacias' },
  { id: 'restaurant', label: 'Restaurantes' },
  { id: 'bakery', label: 'Panaderías' },
  { id: 'cafe', label: 'Cafeterías' },
  { id: 'hardware', label: 'Ferreterías' },
  { id: 'beauty', label: 'Peluquerías y belleza' },
  { id: 'clothing', label: 'Ropa y calzado' },
  { id: 'autoparts', label: 'Repuestos automotrices' },
] as const

export type CategoryId = (typeof categories)[number]['id']
export type Point = [latitude: number, longitude: number]
export type BusinessSource = 'OpenStreetMap' | 'Overture Maps' | 'Foursquare' | 'Aporte de campo'

export interface Attractor {
  name: string
  weight: number
  source?: 'OpenStreetMap' | 'Levantamiento propio' | 'Aporte de campo'
  distance?: number
}

export interface Zone {
  id: string
  name: string
  bounds: [Point, Point]
  competitors: Partial<Record<CategoryId, number>>
  attractors: Attractor[]
  coverage?: boolean
  evidence?: {
    center: Point
    radius: number
    mappedBusinesses: number
    openStreetMap: number
    overture: number
    foursquare: number
    field: number
    businesses: {
      name: string | undefined
      category: CategoryId
      source: BusinessSource
      distance: number
    }[]
  }
}

export function zoneCenter({ bounds: [[south, west], [north, east]] }: Pick<Zone, 'bounds'>): Point {
  return [(south + north) / 2, (west + east) / 2]
}

export const levels = {
  high: { id: 'high', label: 'Alta', color: '#0e7a59', fill: '#24c08b' },
  medium: { id: 'medium', label: 'Media', color: '#a1660b', fill: '#eab343' },
  low: { id: 'low', label: 'Baja', color: '#b54d38', fill: '#ec8770' },
  unknown: { id: 'unknown', label: 'Datos insuficientes', color: '#6b7571', fill: '#bcc4c0' },
} as const

export function evaluate(zone: Zone, category: CategoryId) {
  const demand = zone.attractors.reduce((total, place) => total + place.weight, 0)
  const competitors = zone.competitors[category]
  const score = competitors === undefined || zone.attractors.length === 0 || zone.coverage === false
    ? null
    : demand / (competitors + 1)
  const level = score === null ? levels.unknown : score >= 4 ? levels.high : score >= 2 ? levels.medium : levels.low
  const limitedEvidence =
    zone.evidence !== undefined &&
    score !== null &&
    (zone.evidence.mappedBusinesses < 3 || zone.attractors.length < 2)
  return { demand, competitors, score, level, limitedEvidence }
}

export function rankCategories(zone: Zone) {
  return categories
    .map((category) => ({ ...category, ...evaluate(zone, category.id) }))
    .filter((item): item is typeof item & { score: number } => item.score !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
}

export const scoreFormat = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 2 })
