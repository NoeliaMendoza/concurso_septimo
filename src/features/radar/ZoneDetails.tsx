import { MapPin, TrendingUp } from 'lucide-react'
import { categories, evaluate, rankCategories, scoreFormat, type Attractor, type CategoryId, type Zone } from './model'

interface Props {
  zones: Zone[]
  zone: Zone | undefined
  category: CategoryId
  inverse: boolean
  onSelect: (id: string) => void
}

export function ZoneDetails({ zones, zone, category, inverse, onSelect }: Props) {
  const ranking = zone && inverse ? rankCategories(zone) : []

  return (
    <section className="card detail-card" aria-labelledby="zone-title">
      <div className="flex items-start gap-3">
        <span className="feature-icon"><MapPin size={20} /></span>
        <div className="min-w-0 flex-1">
          <p className="label">Análisis por celda</p>
          <h2 id="zone-title" className="text-2xl font-bold tracking-tight">{zone?.name ?? 'Elige una zona'}</h2>
        </div>
      </div>
      <label className="mt-5 block text-sm font-semibold" htmlFor="zone">Zona del mapa</label>
      <select id="zone" className="control mt-1.5 w-full" value={zone?.id ?? ''} onChange={(event) => onSelect(event.target.value)} disabled={!zones.length}>
        <option value="">Selecciona una zona</option>
        {zones.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>

      <div className="mt-6" aria-live="polite">
        {!zone && <p className="muted text-sm">Toca una celda del mapa o elige una zona de la lista.</p>}
        {zone && inverse && (
          <>
            <h3 className="font-semibold">Negocios más subatendidos</h3>
            {ranking.length ? (
              <ol className="ranking mt-3">
                {ranking.map((item) => (
                  <li key={item.id}>
                    <span>{item.label}</span>
                    <strong>{scoreFormat.format(item.score)}</strong>
                  </li>
                ))}
              </ol>
            ) : <p className="muted mt-2 text-sm">Datos insuficientes para ordenar los negocios de esta zona.</p>}
          </>
        )}
        {zone && !inverse && <ZoneMetrics zone={zone} category={category} />}
      </div>
      {zone && <AttractionList places={zone.attractors} />}
    </section>
  )
}

export function ZoneMetrics({ zone, category }: { zone: Zone; category: CategoryId }) {
  const result = evaluate(zone, category)

  return (
    <>
      <div className="score-card">
        <div>
          <p className="text-sm font-semibold">{categories.find((item) => item.id === category)?.label}</p>
          <p className="score-number">{result.score === null ? '—' : scoreFormat.format(result.score)}</p>
          <p className="text-sm">{result.score === null ? result.level.label : `Oportunidad ${result.level.label.toLowerCase()}`}</p>
        </div>
        <TrendingUp size={21} aria-hidden="true" />
      </div>
      <dl className="metrics mt-3 grid grid-cols-2 gap-2">
        <div><dt>Demanda estimada</dt><dd>{zone.attractors.length ? result.demand : '—'}</dd></div>
        <div><dt>Competidores mapeados</dt><dd>{result.competitors ?? '—'}</dd></div>
      </dl>
    </>
  )
}

export function AttractionList({ places }: { places: Attractor[] }) {
  return (
    <div className="mt-5">
      <h3 className="text-sm font-semibold">Puntos de afluencia</h3>
      {places.length ? (
        <ul className="attraction-list mt-2">
          {places.map((place, index) => (
            <li key={`${place.name}-${index}`} className="flex items-baseline justify-between gap-2">
              <span className="min-w-0 break-words">{place.name}{place.source && <small className="muted block">{place.source}</small>}</span>
              <strong className="muted shrink-0 text-xs">{place.weight}/5</strong>
            </li>
          ))}
        </ul>
      ) : <p className="muted mt-2 text-sm">Sin puntos de afluencia registrados aquí.</p>}
    </div>
  )
}
