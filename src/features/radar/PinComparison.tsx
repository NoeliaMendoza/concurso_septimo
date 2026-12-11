import { LocateFixed } from 'lucide-react'
import { analyzePoint, pinRadius } from './engine'
import type { CategoryId, Point } from './model'
import { osmDate, overtureRelease } from './sources'
import { AttractionList, ZoneMetrics } from './ZoneDetails'

export type PinIndex = 0 | 1

interface Props {
  pins: [Point | null, Point | null]
  active: PinIndex
  category: CategoryId
  onActivate: (index: PinIndex) => void
  onClear: () => void
}

const names = ['Ubicación A', 'Ubicación B']

export function PinComparison({ pins, active, category, onActivate, onClear }: Props) {
  return (
    <section className="card detail-card" aria-labelledby="compare-title">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 id="compare-title" className="text-xl font-bold tracking-tight">Comparar ubicaciones</h2>
          <p className="muted mt-1 text-sm">Elige A o B y toca el mapa. Cada ficha analiza un radio de {pinRadius} m con el catálogo local.</p>
        </div>
        {pins.some(Boolean) && <button type="button" className="text-sm font-semibold underline" onClick={onClear}>Limpiar puntos</button>}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {pins.map((pin, index) => {
          const name = names[index]
          const result = pin && analyzePoint(pin, name)
          return (
            <article key={name} className="pin-card">
              <button className="pin-select" type="button" aria-pressed={index === active} onClick={() => onActivate(index === 0 ? 0 : 1)}>
                <LocateFixed size={16} aria-hidden="true" /> {name}
              </button>
              {result ? (
                <div className="mt-3">
                  <p className="muted mb-2 text-xs">{pin.map((coordinate) => coordinate.toFixed(5)).join(', ')}</p>
                  <ZoneMetrics zone={result} category={category} />
                  <label htmlFor={`rent-${index}`} className="mt-4 block text-sm font-semibold">Arriendo mensual (USD)</label>
                  <input id={`rent-${index}`} className="control mt-1 w-full" type="number" min="0" step="any" inputMode="decimal" placeholder="Opcional" />
                  <AttractionList places={result.attractors} />
                </div>
              ) : <p className="muted mt-3 text-sm">Punto por marcar.</p>}
            </article>
          )
        })}
      </div>
      <p className="muted mt-3 text-xs">Catálogo comercial de OpenStreetMap ({osmDate}) y Overture Maps ({overtureRelease}).</p>
    </section>
  )
}
