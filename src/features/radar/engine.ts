import { cantonBounds, distanceMeters, isInCanton } from './geography'
import { categories, zoneCenter, type Point, type Zone } from './model'
import { catalog, type Business, type Place } from './sources'

const cellStep = 0.0045
const [[originLat, originLon]] = cantonBounds
export const analysisRadius = 500
export const pinRadius = analysisRadius

type Neighborhood = { businesses: Business[]; places: Place[] }
type GridCell = Neighborhood & { row: number; column: number }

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

function cellKey(row: number, column: number) {
  return `${row}-${column}`
}

export function gridCellId(point: Point) {
  const { row, column } = cellIndex(point)
  return `cell-${cellKey(row, column)}`
}

function zoneFromEvidence(zone: Pick<Zone, 'id' | 'name' | 'bounds'>, point: Point, nearby: Neighborhood, radius: number): Zone {
  const businesses = nearby.businesses
    .map(({ name, category, source, point: location }) => ({
      name, category, source, distance: distanceMeters(point, location),
    }))
    .filter(({ distance }) => distance <= radius)
    .sort((a, b) => a.distance - b.distance)

  const attractors = nearby.places
    .map(({ name, weight, source, point: location }) => ({
      name, weight, source, distance: distanceMeters(point, location),
    }))
    .filter(({ distance }) => distance <= radius)
    .sort((a, b) => a.distance - b.distance)

  const competitors = Object.fromEntries(categories.map(({ id }) => [id, 0]))
  for (const business of businesses) competitors[business.category]++
  const countSource = (name: Business['source']) => businesses.filter(({ source }) => source === name).length

  return {
    ...zone,
    competitors,
    attractors,
    coverage: businesses.length > 0 && attractors.length > 0,
    evidence: {
      center: point,
      radius,
      mappedBusinesses: businesses.length,
      openStreetMap: countSource('OpenStreetMap'),
      overture: countSource('Overture Maps'),
      foursquare: countSource('Foursquare'),
      field: countSource('Aporte de campo'),
      businesses,
    },
  }
}

function indexEvidence(businesses: Business[], places: Place[]) {
  const grid = new Map<string, GridCell>()

  function getCell(point: Point) {
    const { row, column } = cellIndex(point)
    const key = cellKey(row, column)
    const existing = grid.get(key)
    if (existing) return existing
    const cell: GridCell = { row, column, businesses: [], places: [] }
    grid.set(key, cell)
    return cell
  }

  for (const business of businesses) getCell(business.point).businesses.push(business)
  for (const place of places) getCell(place.point).places.push(place)
  return grid
}

function nearbyCells(grid: Map<string, GridCell>, { row, column }: { row: number; column: number }) {
  const cells: GridCell[] = []
  // A la latitud de Santo Domingo una celda mide ligeramente más de 500 m por lado.
  for (let y = row - 1; y <= row + 1; y++) {
    for (let x = column - 1; x <= column + 1; x++) {
      const cell = grid.get(cellKey(y, x))
      if (cell) cells.push(cell)
    }
  }
  return {
    businesses: cells.flatMap((cell) => cell.businesses),
    places: cells.flatMap((cell) => cell.places),
  }
}

function zonesFromGrid(grid: Map<string, GridCell>, radius: number) {
  return Array.from(grid, ([key, cell]) => {
    const { row, column } = cell
    const zone = {
      id: `cell-${key}`,
      name: cell.places[0]?.name ?? cell.businesses.find((business) => business.name)?.name ?? `Celda ${key}`,
      bounds: cellBounds(row, column),
    }
    return zoneFromEvidence(zone, zoneCenter(zone), nearbyCells(grid, cell), radius)
  }).sort((a, b) =>
    Number(b.coverage) - Number(a.coverage) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
  )
}

export function buildZones(businesses: Business[], places: Place[], radius: 300 | 500 = analysisRadius) {
  return zonesFromGrid(indexEvidence(businesses, places), radius)
}

const catalogGrid = indexEvidence(catalog.businesses, catalog.places)
export const localZones = zonesFromGrid(catalogGrid, analysisRadius)
// Cuadrícula activa: el catálogo local más los aportes de campo recibidos de Supabase.
let localGrid = catalogGrid

/** Recalcula las celdas sumando los aportes de campo al catálogo y las usa para pines y celdas vacías. */
export function applyFieldReports(businesses: Business[], places: Place[]) {
  if (!businesses.length && !places.length) {
    localGrid = catalogGrid
    return localZones
  }
  localGrid = indexEvidence([...catalog.businesses, ...businesses], [...catalog.places, ...places])
  return zonesFromGrid(localGrid, analysisRadius)
}

export function unobservedCell(point: Point): Zone {
  const index = cellIndex(point)
  const bounds = cellBounds(index.row, index.column)
  const center = zoneCenter({ bounds })
  const anchor = isInCanton(center) ? center : point
  return zoneFromEvidence({
    id: `unobserved-${cellKey(index.row, index.column)}`,
    name: 'Celda sin registros propios',
    bounds,
  }, anchor, nearbyCells(localGrid, cellIndex(anchor)), analysisRadius)
}

export function analyzePoint(point: Point, name: string): Zone {
  return zoneFromEvidence({
    id: name,
    name,
    bounds: [point, point],
  }, point, nearbyCells(localGrid, cellIndex(point)), pinRadius)
}
