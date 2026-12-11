import { categories, evaluate, zoneCenter, type CategoryId, type Point, type Zone } from '../radar/model'
import { estimatePopulation } from '../radar/population'
import { foursquareRelease, osmDate, overtureRelease } from '../radar/sources'
import { calculateViability, type ViabilityInput } from '../viability/model'

export interface SavedSearch {
  version: 1
  category: CategoryId
  zoneId: string
  name: string
  point: Point
}

export interface ZoneReport {
  version: 1
  createdAt: string
  search: SavedSearch
  index: number | null
  evidence: 'unknown' | 'limited' | 'catalog' | 'published'
  competitors: number | null
  demand: number | null
  radius: number | null
  population: { people: number; year: number } | null
  osmDate: string
  overtureRelease: string
  foursquareRelease?: string
  viability?: ViabilityInput
  explanation?: { summary: string; fieldCheck: string }
}

export function createSearch(zone: Zone, category: CategoryId): SavedSearch {
  return {
    version: 1,
    category,
    zoneId: zone.id,
    name: zone.name,
    point: zone.evidence?.center ?? zoneCenter(zone),
  }
}

export async function createReport(zone: Zone, category: CategoryId): Promise<ZoneReport> {
  const search = createSearch(zone, category)
  const score = evaluate(zone, category)
  const radius = zone.evidence?.radius ?? null
  const population = radius === null ? null : await estimatePopulation(search.point, radius).catch(() => null)

  return {
    version: 1,
    createdAt: new Date().toISOString(),
    search,
    index: score.score,
    evidence: score.score === null ? 'unknown' : score.limitedEvidence ? 'limited' : zone.evidence ? 'catalog' : 'published',
    competitors: score.competitors ?? null,
    demand: zone.attractors.length ? score.demand : null,
    radius,
    population,
    osmDate,
    overtureRelease,
    ...(foursquareRelease && { foursquareRelease }),
  }
}

export const categoryName = (id: CategoryId) => categories.find(({ id: key }) => key === id)?.label ?? id

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const nonnegative = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0

export function isSearch(value: unknown): value is SavedSearch {
  return isObject(value) && value.version === 1 &&
    categories.some(({ id }) => id === value.category) &&
    typeof value.zoneId === 'string' && typeof value.name === 'string' &&
    Array.isArray(value.point) && value.point.length === 2 &&
    value.point.every((number, index) => typeof number === 'number' && Math.abs(number) <= (index ? 180 : 90))
}

export function isReport(value: unknown): value is ZoneReport {
  if (!isObject(value) || value.version !== 1 || !isSearch(value.search) ||
    typeof value.createdAt !== 'string' || !Number.isFinite(Date.parse(value.createdAt)) ||
    typeof value.osmDate !== 'string' || typeof value.overtureRelease !== 'string' ||
    !['unknown', 'limited', 'catalog', 'published'].some((kind) => kind === value.evidence) ||
    ![value.index, value.competitors, value.demand, value.radius].every((number) => number === null || nonnegative(number))) return false

  return (value.population === null || (isObject(value.population) &&
    nonnegative(value.population.people) && nonnegative(value.population.year))) &&
    (value.explanation === undefined || (isObject(value.explanation) &&
      typeof value.explanation.summary === 'string' && typeof value.explanation.fieldCheck === 'string')) &&
    (value.viability === undefined || (isObject(value.viability) &&
      calculateViability(value.viability as unknown as ViabilityInput) !== null))
}
