import type { Zone } from './model'

// Escenarios sintéticos situados sobre una cuadrícula ilustrativa de Santo Domingo.
const scenarios = [
  { name: 'Noroeste', counts: [2, 3, 3, 2], weights: [4, 3, 2] },
  { name: 'Norte', counts: [1, 2, 4, 3], weights: [5, 4, 3] },
  { name: 'Nororiente', counts: [4, 2, 5, 1], weights: [3, 2] },
  { name: 'Corredor occidental', counts: [3, 3, 5, 2], weights: [4, 3] },
  { name: 'Centro norte', counts: [5, 3, 7, 2], weights: [5, 4, 3] },
  { name: 'Corredor oriental', counts: [2, 4, 3, 2], weights: [5, 4, 3] },
  { name: 'Occidente', counts: [1, 0, 2, 3], weights: [4, 3, 3] },
  { name: 'Centro', counts: [9, 4, 8, 6], weights: [5, 5, 4, 2] },
  { name: 'Oriente', counts: [4, 2, 2, 1], weights: [4, 2] },
  { name: 'Suroeste', counts: [5, 1, 2, 2], weights: [3, 3] },
  { name: 'Centro sur', counts: [3, 2, 4, 1], weights: [5, 4, 3] },
  { name: 'Suroriente', counts: [1, 1, 1, 2], weights: [4, 4, 2] },
]

const demoPlaceNames = ['Punto de afluencia A', 'Punto de afluencia B', 'Punto de afluencia C', 'Punto de afluencia D']

export const demoZones: Zone[] = scenarios.map(({ name, counts, weights }, index) => {
  const [grocery, pharmacy, restaurant, bakery] = counts
  const north = -0.244 - Math.floor(index / 3) * 0.0045
  const west = -79.184 + (index % 3) * 0.0045

  return {
    id: `demo-${index + 1}`,
    name,
    bounds: [[north - 0.0045, west], [north, west + 0.0045]],
    competitors: { grocery, pharmacy, restaurant, bakery },
    attractors: weights.map((weight, placeIndex) => ({ name: demoPlaceNames[placeIndex], weight })),
  }
})
