import { cantonBounds, distanceMeters } from './geography'
import { categories, type Point, type Zone } from './model'
import { catalog, type Business, type Place } from './sources'

const cellStep = 0.0045
const [[originLat, originLon]] = cantonBounds
export const pinRadius = 300

function cellIndex([lat, lon]: Point) {
  return {
    row: Math.floor((lat - originLat) / cellStep),
    column: Math.floor((lon - originLon) / cellStep),
  }
}

function cellBounds(row: number, column: number): [Point, Point] {
  const south = originLat + row * cellStep
  const west = originLon + column * cellStep
  return [[south, west], [south + cellStep, west + cellStep]]
}

export function gridCellId(point: Point) {
  const { row, column } = cellIndex(point)
  return `cell-${row}-${column}`
}

export function unobservedCell(point: Point): Zone {
  const { row, column } = cellIndex(point)
  return {
    id: `unobserved-${row}-${column}`,
    name: 'Celda sin registros',
    bounds: cellBounds(row, column),
    competitors: {},
    attractors: [],
    coverage: false,
  }
}

function zoneFromEvidence(zone: Pick<Zone, 'id' | 'name' | 'bounds'>, businesses: Business[], places: Place[]): Zone {
  const competitors = Object.fromEntries(categories.map(({ id }) => [id, 0]))
  for (const business of businesses) competitors[business.category]++

  return {
    ...zone,
    competitors,
    attractors: places
      .map(({ name, weight, source }) => ({ name, weight, source }))
      .sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name)),
    coverage: businesses.length > 0 && places.length > 0,
  }
}

export function buildZones(businesses: Business[], places: Place[]) {
  const grid = new Map<string, { row: number; column: number; businesses: Business[]; places: Place[] }>()

  function getCell(point: Point) {
    const { row, column } = cellIndex(point)
    const key = `${row}-${column}`
    const existing = grid.get(key)
    if (existing) return existing
    const cell = { row, column, businesses: [], places: [] }
    grid.set(key, cell)
    return cell
  }

  for (const business of businesses) getCell(business.point).businesses.push(business)
  for (const place of places) getCell(place.point).places.push(place)

  return Array.from(grid, ([key, { row, column, businesses, places }]) => {
    return zoneFromEvidence({
      id: `cell-${key}`,
      name: places[0]?.name ?? businesses.find((business) => business.name)?.name ?? `Celda ${key}`,
      bounds: cellBounds(row, column),
    }, businesses, places)
  }).sort((a, b) =>
    Number(b.coverage) - Number(a.coverage) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
  )
}

export const localZones = buildZones(catalog.businesses, catalog.places)

export function analyzePoint(point: Point, name: string): Zone {
  return zoneFromEvidence({
    id: name,
    name,
    bounds: [point, point],
  },
  catalog.businesses.filter((business) => distanceMeters(point, business.point) <= pinRadius),
  catalog.places.filter((place) => distanceMeters(point, place.point) <= pinRadius))
}
