import ownCsv from './data/afluencia.csv?raw'
import osmJson from './data/openstreetmap.json'
import { distanceMeters, isInCanton } from './geography'
import type { Attractor, CategoryId, Point } from './model'

export interface Business {
  name: string | undefined
  category: CategoryId
  point: Point
}

export type Place = Attractor & { point: Point }

interface OsmElement {
  type: string
  id: number
  lat?: number
  lon?: number
  center?: { lat: number; lon: number }
  tags?: Record<string, string | undefined>
}

const shops: Record<string, CategoryId> = {
  convenience: 'grocery',
  general: 'grocery',
  supermarket: 'grocery',
  bakery: 'bakery',
}

const amenities: Record<string, CategoryId> = {
  pharmacy: 'pharmacy',
  restaurant: 'restaurant',
  cafe: 'cafe',
}

const attractions: Record<string, { label: string; weight: number }> = {
  marketplace: { label: 'Mercado', weight: 5 },
  hospital: { label: 'Hospital', weight: 5 },
  bus_station: { label: 'Estación de autobuses', weight: 5 },
  university: { label: 'Universidad', weight: 4 },
  school: { label: 'Escuela', weight: 3 },
  college: { label: 'Centro educativo', weight: 3 },
  clinic: { label: 'Clínica', weight: 3 },
}

function normalizeName(name: string) {
  return name.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}

function duplicates(
  point: Point,
  name: string | undefined,
  seen: Map<string, Point[]>,
) {
  if (!name) return false
  const key = normalizeName(name)
  const matches = seen.get(key) ?? []
  if (matches.some((match) => distanceMeters(point, match) < 35)) return true
  seen.set(key, [...matches, point])
  return false
}

export function parseOwnPlaces(csv: string): { places: Place[]; rejected: number; error?: string } {
  const [header, ...rows] = csv.trim().replace(/^\uFEFF/, '').split(/\r?\n/)
  if (header !== 'nombre,latitud,longitud,peso') {
    return { places: [], rejected: 0, error: 'El CSV debe comenzar con nombre,latitud,longitud,peso.' }
  }

  const places: Place[] = []
  const seen = new Map<string, Point[]>()
  let rejected = 0
  for (const row of rows) {
    if (!row.trim()) continue
    const fields = row.match(/^(?:"((?:[^"]|"")*)"|([^",]+)),\s*(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?),\s*([1-5])\s*$/)
    if (!fields) {
      rejected++
      continue
    }
    const name = (fields[1]?.replace(/""/g, '"') ?? fields[2]).trim()
    const point: Point = [Number(fields[3]), Number(fields[4])]
    if (!name || !isInCanton(point) || duplicates(point, name, seen)) {
      rejected++
      continue
    }
    places.push({ name, point, weight: Number(fields[5]), source: 'Levantamiento propio' })
  }
  return { places, rejected }
}

export function loadSources(osm: { elements: OsmElement[] }, csv: string) {
  const own = parseOwnPlaces(csv)
  const businesses: Business[] = []
  const places = [...own.places]
  const businessNames = new Map<string, Point[]>()
  const placeNames = new Map<string, Point[]>()
  const ids = new Set<string>()
  for (const place of own.places) duplicates(place.point, place.name, placeNames)

  for (const element of osm.elements) {
    const { tags } = element
    const lat = element.lat ?? element.center?.lat
    const lon = element.lon ?? element.center?.lon
    if (!tags || lat === undefined || lon === undefined || !Number.isFinite(lat) || !Number.isFinite(lon)) continue
    const point: Point = [lat, lon]
    const id = `${element.type}/${element.id}`
    if (ids.has(id) || !isInCanton(point)) continue
    ids.add(id)

    const name = tags.name?.trim() || undefined
    const category = shops[tags.shop ?? ''] ?? amenities[tags.amenity ?? '']
    if (category && !duplicates(point, name && `${category}/${name}`, businessNames)) {
      businesses.push({ name, category, point })
    }
    const attraction = attractions[tags.amenity ?? '']
    if (attraction && !duplicates(point, name, placeNames)) {
      places.push({ name: name ?? attraction.label, point, weight: attraction.weight, source: 'OpenStreetMap' })
    }
  }

  return { businesses, places, ownCount: own.places.length, rejectedRows: own.rejected, csvError: own.error }
}

export const catalog = loadSources(osmJson, ownCsv)
export const osmDate = osmJson.osm3s?.timestamp_osm_base?.slice(0, 10) ?? ''
