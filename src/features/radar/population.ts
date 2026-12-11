import { distanceMeters } from './geography'
import type { Point } from './model'

export const populationSource = 'https://doi.org/10.5258/SOTON/WP00839'

export async function estimatePopulation(point: Point, radius: number) {
  const { default: raster } = await import('./data/worldpop.json')
  const [lat, lon] = point
  const { north, west, longitudeStep, latitudeStep, rows, width } = raster
  // El margen angular conservador contiene el círculo a la latitud de Santo Domingo.
  const span = radius / 110_000
  const minRow = Math.floor((north - lat - span) / latitudeStep)
  const maxRow = Math.floor((north - lat + span) / latitudeStep)
  const minColumn = Math.floor((lon - span - west) / longitudeStep)
  const maxColumn = Math.floor((lon + span - west) / longitudeStep)
  if (minRow < 0 || maxRow >= rows.length || minColumn < 0 || maxColumn >= width) return null

  let people = 0
  for (let y = minRow; y <= maxRow; y++) {
    const row = rows[y]
    const latitude = north - (y + 0.5) * latitudeStep
    for (let index = 0; index < row.length; index += 2) {
      const x = row[index]
      if (x < minColumn) continue
      if (x > maxColumn) break
      const longitude = west + (x + 0.5) * longitudeStep
      if (distanceMeters(point, [latitude, longitude]) <= radius) people += row[index + 1] / 100
    }
  }
  return { people, year: raster.year }
}
