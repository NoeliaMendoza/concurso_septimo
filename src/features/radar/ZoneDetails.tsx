import { ExternalLink, MapPin, TrendingUp } from 'lucide-react'
import { useEffect, useState } from 'react'
import { categories, evaluate, rankCategories, scoreFormat, type Attractor, type CategoryId, type Zone } from './model'
import { estimatePopulation, populationSource } from './population'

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
            <h3 className="font-semibold">Rubros por oportunidad preliminar</h3>
            {ranking.some((item) => item.limitedEvidence) && (
              <p className="mt-2 text-sm text-amber-900">Evidencia limitada. Verifica la competencia en campo.</p>
            )}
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
      {zone && inverse && <EvidenceSummary zone={zone} />}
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
          {result.limitedEvidence && <p className="mt-1 text-xs text-amber-100">Evidencia limitada</p>}
        </div>
        <TrendingUp size={21} aria-hidden="true" />
      </div>
      <dl className="metrics mt-3 grid grid-cols-2 gap-2">
        <div><dt>Puntos de afluencia ponderados</dt><dd>{zone.attractors.length ? result.demand : '—'}</dd></div>
        <div><dt>Registros del rubro</dt><dd>{result.competitors ?? '—'}</dd></div>
      </dl>
      <EvidenceSummary zone={zone} />
      <CompetitorList zone={zone} category={category} />
    </>
  )
}

function EvidenceSummary({ zone }: { zone: Zone }) {
  const evidence = zone.evidence
  if (!evidence) return null

  const missing = []
  if (evidence.mappedBusinesses === 0) missing.push('comercios')
  if (zone.attractors.length === 0) missing.push('puntos de afluencia')

  return (
    <div className="muted mt-3 space-y-1 text-xs">
      <p>Radio de {evidence.radius} m en línea recta.</p>
      <p>
        {evidence.mappedBusinesses} comercios de todos los rubros ({evidence.openStreetMap} OSM, {evidence.overture} Overture)
        {' · '}{zone.attractors.length} puntos de afluencia.
      </p>
      {missing.length > 0 && <p>Sin registros de {missing.join(' ni de ')} en el catálogo de este entorno.</p>}
      <PopulationEstimate key={`${evidence.center.join(',')}/${evidence.radius}`} center={evidence.center} radius={evidence.radius} />
    </div>
  )
}

function PopulationEstimate({ center: [lat, lon], radius }: { center: [number, number]; radius: number }) {
  const [estimate, setEstimate] = useState<Awaited<ReturnType<typeof estimatePopulation>>>()
  useEffect(() => {
    let active = true
    estimatePopulation([lat, lon], radius)
      .then((result) => { if (active) setEstimate(result) })
      .catch(() => { if (active) setEstimate(null) })
    return () => { active = false }
  }, [lat, lon, radius])

  if (estimate === undefined) return <p role="status">Cargando la estimación residencial…</p>
  if (!estimate) return <p>Estimación residencial no disponible.</p>

  const label = estimate.people > 0 && estimate.people < 10
    ? 'Menos de 10'
    : scoreFormat.format(Math.round(estimate.people / 10) * 10)
  return (
    <p>
      <strong className="text-sm">{label} residentes estimados</strong>
      {' · '}<a href={populationSource} className="underline">WorldPop {estimate.year}</a>
    </p>
  )
}

function CompetitorList({ zone, category }: { zone: Zone; category: CategoryId }) {
  if (!zone.evidence) return null
  const nearby = zone.evidence.businesses.filter((item) => item.category === category)
  if (!nearby.length) return <p className="muted mt-2 text-xs">Verifica en campo si hay competidores de este rubro.</p>

  return (
    <details className="method mt-4">
      <summary className="text-sm">Competidores registrados ({nearby.length})</summary>
      <ul className="attraction-list mt-2">
        {nearby.map((item, index) => (
          <li key={`${item.name}-${index}`} className="flex items-baseline justify-between gap-2">
            <div className="min-w-0 break-words">
              <span>{item.name ?? 'Comercio sin nombre'}</span>
              <small className="muted block">{item.source} · {Math.round(item.distance)} m</small>
            </div>
            {item.name && (
              <a className="shrink-0 underline" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.name} Santo Domingo Ecuador`)}`}
                aria-label={`Buscar ${item.name} en Google Maps`} target="_blank" rel="noreferrer">
                <ExternalLink size={14} aria-hidden="true" />
              </a>
            )}
          </li>
        ))}
      </ul>
    </details>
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
              <span className="min-w-0 break-words">
                {place.name}
                {place.source && <small className="muted block">
                  {place.source}{place.distance !== undefined && ` · ${Math.round(place.distance)} m`}
                </small>}
              </span>
              <strong className="muted shrink-0 text-xs">{place.weight}/5</strong>
            </li>
          ))}
        </ul>
      ) : <p className="muted mt-2 text-sm">Sin puntos de afluencia registrados aquí.</p>}
    </div>
  )
}
