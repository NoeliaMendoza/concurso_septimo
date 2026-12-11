import { isInCanton } from '../radar/geography'
import { categories, type CategoryId, type Point } from '../radar/model'
import type { Business, Place } from '../radar/sources'

export const maxAccuracyMeters = 50

export const attractorKinds = [
  { label: 'Mercado o feria', weight: 5 },
  { label: 'Parada o terminal de buses', weight: 5 },
  { label: 'Hospital', weight: 5 },
  { label: 'Universidad', weight: 4 },
  { label: 'Escuela o colegio', weight: 3 },
  { label: 'Iglesia o parque concurrido', weight: 3 },
  { label: 'Centro de salud', weight: 3 },
  { label: 'Oficinas o fábrica', weight: 2 },
] as const

export type FieldReportInput =
  | { kind: 'business'; name: string; category: CategoryId; point: Point; accuracy: number }
  | { kind: 'attractor'; name: string; weight: number; point: Point; accuracy: number }

export interface FieldReportRow {
  id: string
  kind: 'business' | 'attractor'
  name: string
  category: string | null
  weight: number | null
  latitude: number
  longitude: number
  created_at: string
}

const categoryKeys = new Set<string>(categories.map(({ id }) => id))

export function validateReport(input: FieldReportInput): string | null {
  const name = input.name.trim()
  if (name.length < 2 || name.length > 80) return 'Escribe un nombre de 2 a 80 caracteres.'
  if (!isInCanton(input.point)) return 'La ubicación está fuera del cantón Santo Domingo.'
  if (!(input.accuracy > 0) || input.accuracy > maxAccuracyMeters) {
    return `La precisión del GPS debe ser de ${maxAccuracyMeters} m o menos. Sal a un lugar abierto y vuelve a intentarlo.`
  }
  if (input.kind === 'business' && !categoryKeys.has(input.category)) return 'Elige el rubro del negocio.'
  if (input.kind === 'attractor' && !(Number.isInteger(input.weight) && input.weight >= 1 && input.weight <= 5)) {
    return 'Elige el tipo de lugar.'
  }
  return null
}

/** Convierte las filas visibles en registros del catálogo; descarta las que no sean válidas. */
export function toCatalog(rows: FieldReportRow[]) {
  const businesses: Business[] = []
  const places: Place[] = []
  for (const row of rows) {
    const point: Point = [row.latitude, row.longitude]
    const name = row.name?.trim()
    if (!name || !Number.isFinite(point[0]) || !Number.isFinite(point[1]) || !isInCanton(point)) continue
    if (row.kind === 'business' && row.category && categoryKeys.has(row.category)) {
      businesses.push({ name, category: row.category as CategoryId, point, source: 'Aporte de campo' })
    } else if (row.kind === 'attractor' && row.weight && row.weight >= 1 && row.weight <= 5) {
      places.push({ name, point, weight: row.weight, source: 'Aporte de campo' })
    }
  }
  return { businesses, places }
}
