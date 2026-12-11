import type { Feature, FeatureCollection, MultiPolygon, Polygon, Position } from 'geojson'
import cantonJson from './data/canton.geojson?raw'
import parishesJson from './data/parroquias.geojson?raw'
import type { Point } from './model'

// DPA 2301, versión 2023 del geoportal de la Secretaría Nacional de Gestión de Riesgos.
export const canton = JSON.parse(cantonJson) as FeatureCollection<Polygon | MultiPolygon>

type ParishProperties = { dpa_parroq: string; dpa_despar: string }
type AdministrativeGeometry = Polygon | MultiPolygon

export type Parish = Feature<AdministrativeGeometry, ParishProperties>
export const parishes = (JSON.parse(parishesJson) as FeatureCollection<AdministrativeGeometry, ParishProperties>)
  .features.sort((a, b) => a.properties.dpa_despar.localeCompare(b.properties.dpa_despar, 'es'))

function outlines(geometry: AdministrativeGeometry) {
  return geometry.type === 'MultiPolygon' ? geometry.coordinates : [geometry.coordinates]
}

const polygons = canton.features.flatMap(({ geometry }) => outlines(geometry))

const longitudes = polygons.flatMap((polygon) => polygon[0].map(([lon]) => lon))
const latitudes = polygons.flatMap((polygon) => polygon[0].map(([, lat]) => lat))
export const cantonBounds: [Point, Point] = [
  [Math.min(...latitudes), Math.min(...longitudes)],
  [Math.max(...latitudes), Math.max(...longitudes)],
]

function inRing([lat, lon]: Point, ring: Position[]) {
  let inside = false
  let previous = ring[ring.length - 1]
  for (const current of ring) {
    const [x, y] = current
    const [px, py] = previous
    if ((y > lat) !== (py > lat) && lon < ((px - x) * (lat - y)) / (py - y) + x) inside = !inside
    previous = current
  }
  return inside
}

function inPolygon(point: Point, rings: Position[][][]) {
  return rings.some(([outline, ...holes]) =>
    inRing(point, outline) && !holes.some((hole) => inRing(point, hole)),
  )
}

export function isInCanton(point: Point) {
  return inPolygon(point, polygons)
}

export function isInParish(point: Point, parish: Parish) {
  return inPolygon(point, outlines(parish.geometry))
}

export function distanceMeters([firstLat, firstLon]: Point, [secondLat, secondLon]: Point) {
  const radians = Math.PI / 180
  const latitude = (secondLat - firstLat) * radians
  const longitude = (secondLon - firstLon) * radians
  const square = Math.sin(latitude / 2) ** 2 +
    Math.cos(firstLat * radians) * Math.cos(secondLat * radians) * Math.sin(longitude / 2) ** 2
  return 6_371_000 * 2 * Math.asin(Math.min(1, Math.sqrt(square)))
}
