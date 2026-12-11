import { MapPin, TrendingUp } from 'lucide-react'
import { categories, evaluate, rankCategories, scoreFormat, type CategoryId, type Zone } from './model'

interface Props {
  zones: Zone[]
  zone: Zone
  category: CategoryId
  inverse: boolean
  onSelect: (id: string) => void
}

export function ZoneDetails({ zones, zone, category, inverse, onSelect }: Props) {
  const result = evaluate(zone, category)

  return (
    <section className="card detail-card" aria-labelledby="zone-title">
      <div className="flex items-start gap-3">
        <span className="feature-icon"><MapPin size={20} /></span>
        <div className="min-w-0 flex-1">
          <p className="label">Zona seleccionada</p>
          <h2 id="zone-title" className="text-2xl font-bold tracking-tight">{zone.name}</h2>
        </div>
      </div>
      <label className="mt-5 block text-sm font-semibold" htmlFor="zone">Cambiar zona</label>
      <select id="zone" className="control mt-1.5 w-full" value={zone.id} onChange={(event) => onSelect(event.target.value)}>
        {zones.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>

      <div className="mt-6" aria-live="polite">
        {inverse ? (
          <>
            <h3 className="font-semibold">Negocios más subatendidos</h3>
            <ol className="ranking mt-3">
              {rankCategories(zone).map((item) => (
                <li key={item.id}>
                  <span>{item.label}</span>
                  <strong>{scoreFormat.format(item.score)}</strong>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <>
            <div className="score-card">
              <div>
                <p className="text-sm font-semibold">{categories.find((item) => item.id === category)?.label}</p>
                <p className="score-number">{scoreFormat.format(result.score)}</p>
                <p className="text-sm">Oportunidad {result.level.label.toLowerCase()}</p>
              </div>
              <TrendingUp size={21} aria-hidden="true" />
            </div>
            <dl className="metrics mt-3 grid grid-cols-2 gap-2">
              <div><dt>Demanda estimada</dt><dd>{result.demand}</dd></div>
              <div><dt>Competidores</dt><dd>{result.competitors}</dd></div>
            </dl>
          </>
        )}
      </div>
    </section>
  )
}
