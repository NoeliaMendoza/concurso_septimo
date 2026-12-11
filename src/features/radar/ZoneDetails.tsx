import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, ExternalLink, FileText, MapPin, Users } from 'lucide-react'
import { useAnimatedNumber } from '../../lib/useAnimatedNumber'
import { parishes } from './geography'
import {
  categories,
  evaluate,
  rankCategories,
  scoreFormat,
  type Attractor,
  type CategoryId,
  type Zone,
} from './model'
import { estimatePopulation, populationSource } from './population'

export type LevelFilter = 'all' | 'high' | 'medium' | 'low' | 'unknown'

interface Props {
  zones: Zone[]
  totalZones: number
  zone: Zone | undefined
  category: CategoryId
  inverse: boolean
  parishId: string
  parishCounts: Map<string, number>
  onParishChange: (parishId: string) => void
  onSelect: (id: string) => void
  onSelectCategory?: (id: CategoryId) => void
  onReport: (zone: Zone) => void
}

type DetailSection = 'main' | 'competitors' | 'attractors'
type SourceFilter = 'all' | 'OpenStreetMap' | 'Overture Maps'

const SCORE_SCALE_MAX = 6

const levelGroupTitles: Record<Exclude<LevelFilter, 'all'>, string> = {
  high: 'Oportunidad alta',
  medium: 'Oportunidad media',
  low: 'Oportunidad baja',
  unknown: 'Datos insuficientes',
}

export function ParishOptions({
  parishCounts,
  totalZones,
  allLabel,
}: {
  parishCounts: Map<string, number>
  totalZones: number
  allLabel: string
}) {
  const withRecords = parishes.filter(
    ({ properties }) => (parishCounts.get(properties.dpa_parroq) ?? 0) > 0,
  )
  const withoutRecords = parishes.filter(
    ({ properties }) => (parishCounts.get(properties.dpa_parroq) ?? 0) === 0,
  )

  return (
    <>
      <option value="">
        {allLabel} ({totalZones})
      </option>
      {withRecords.length > 0 && (
        <optgroup label={`Con registros (${withRecords.length})`}>
          {withRecords.map(({ properties }) => (
            <option key={properties.dpa_parroq} value={properties.dpa_parroq}>
              {properties.dpa_despar} ({parishCounts.get(properties.dpa_parroq) ?? 0})
            </option>
          ))}
        </optgroup>
      )}
      {withoutRecords.length > 0 && (
        <optgroup label={`Sin registros (${withoutRecords.length})`}>
          {withoutRecords.map(({ properties }) => (
            <option key={properties.dpa_parroq} value={properties.dpa_parroq}>
              {properties.dpa_despar}
            </option>
          ))}
        </optgroup>
      )}
    </>
  )
}

export function ZoneDetails({
  zones,
  totalZones,
  zone,
  category,
  inverse,
  parishId,
  parishCounts,
  onParishChange,
  onSelect,
  onSelectCategory,
  onReport,
}: Props) {
  const [section, setSection] = useState<DetailSection>('main')
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all')

  // Evaluate each visible zone once for nested filtering & sectioning
  const evaluatedZones = useMemo(
    () =>
      zones.map((item) => ({
        zone: item,
        eval: evaluate(item, category),
      })),
    [zones, category],
  )

  const levelCounts = useMemo(() => {
    const counts = { high: 0, medium: 0, low: 0, unknown: 0 }
    for (const entry of evaluatedZones) {
      counts[entry.eval.level.id]++
    }
    return counts
  }, [evaluatedZones])

  const filteredEntries = useMemo(() => {
    const list =
      levelFilter === 'all'
        ? evaluatedZones
        : evaluatedZones.filter((entry) => entry.eval.level.id === levelFilter)

    return [...list].sort((a, b) => {
      const scoreA = a.eval.score ?? -1
      const scoreB = b.eval.score ?? -1
      return scoreB - scoreA || a.zone.name.localeCompare(b.zone.name, 'es')
    })
  }, [evaluatedZones, levelFilter])

  // Build compact optgroups so the Zone select is never an ungrouped giant list
  const zoneGroups = useMemo(() => {
    if (levelFilter === 'all') {
      const order: Exclude<LevelFilter, 'all'>[] = ['high', 'medium', 'low', 'unknown']
      return order
        .map((levelId) => {
          const items = filteredEntries.filter((entry) => entry.eval.level.id === levelId)
          return {
            label: `${levelGroupTitles[levelId]} (${items.length})`,
            items,
          }
        })
        .filter((group) => group.items.length > 0)
    }

    if (levelFilter === 'unknown') {
      const named = filteredEntries.filter((entry) => !entry.zone.name.startsWith('Celda '))
      const coded = filteredEntries.filter((entry) => entry.zone.name.startsWith('Celda '))
      return [
        { label: `Sectores con nombre (${named.length})`, items: named },
        { label: `Celdas por código (${coded.length})`, items: coded },
      ].filter((group) => group.items.length > 0)
    }

    const solid = filteredEntries.filter((entry) => !entry.eval.limitedEvidence)
    const limited = filteredEntries.filter((entry) => entry.eval.limitedEvidence)
    return [
      { label: `Evidencia sólida (${solid.length})`, items: solid },
      { label: `Evidencia limitada (${limited.length})`, items: limited },
    ].filter((group) => group.items.length > 0)
  }, [filteredEntries, levelFilter])

  const selectedInFiltered = Boolean(zone && filteredEntries.some((entry) => entry.zone.id === zone.id))
  const currentIndex = zone ? filteredEntries.findIndex((entry) => entry.zone.id === zone.id) : -1

  const ranking = zone && inverse ? rankCategories(zone) : []
  const nearbyCompetitors = zone?.evidence?.businesses.filter((item) => item.category === category) ?? []
  const showCompetitorsTab = !inverse && Boolean(zone?.evidence)
  const activeSection: DetailSection =
    !showCompetitorsTab && section === 'competitors' ? 'main' : section

  const tabCount = showCompetitorsTab ? '3' : '2'
  const activeTabIndex = showCompetitorsTab
    ? activeSection === 'main'
      ? '0'
      : activeSection === 'competitors'
        ? '1'
        : '2'
    : activeSection === 'main'
      ? '0'
      : '1'

  const stepZone = (delta: number) => {
    if (!filteredEntries.length) return
    const nextIndex =
      currentIndex < 0 ? 0 : (currentIndex + delta + filteredEntries.length) % filteredEntries.length
    onSelect(filteredEntries[nextIndex].zone.id)
  }

  return (
    <section className="flex flex-col gap-4" aria-labelledby="zone-title">
      {/* Zone Identity Header */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="zone-pin-badge">
            <MapPin size={17} strokeWidth={2.1} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="label">{inverse ? 'Análisis por sector' : 'Análisis por celda'}</p>
            <h2 id="zone-title" className="zone-title mt-0.5 truncate">
              {zone?.name ?? 'Elige una zona'}
            </h2>
          </div>
        </div>
        {currentIndex >= 0 && (
          <span className="shrink-0 rounded-full bg-[var(--glass-recessed)] px-2.5 py-1 text-[0.71rem] font-semibold tabular-nums text-[var(--ink-secondary)]">
            {currentIndex + 1} / {filteredEntries.length}
          </span>
        )}
      </div>

      {zone && (
        <button
          type="button"
          className="tool-button motion-pressable self-start"
          onClick={() => onReport(zone)}
        >
          <FileText size={15} aria-hidden="true" />
          <span>Ver informe</span>
        </button>
      )}

      {/* Nested Cascading Data Picker: Parroquia -> Nivel -> Zona (Sectioned) */}
      <div className="nested-picker" role="group" aria-label="Selector anidado de ubicación">
        <div className="nested-picker-row">
          <div className="nested-cell">
            <label className="nested-cell-label" htmlFor="nested-parish">
              1 · Parroquia
            </label>
            <select
              id="nested-parish"
              className="nested-select"
              value={parishId}
              onChange={(event) => {
                setLevelFilter('all')
                onParishChange(event.target.value)
              }}
            >
              <ParishOptions
                parishCounts={parishCounts}
                totalZones={totalZones}
                allLabel="Cantón completo"
              />
            </select>
            <ChevronDown size={13} className="nested-chevron" aria-hidden="true" />
          </div>

          <div className="nested-cell">
            <label className="nested-cell-label" htmlFor="nested-level">
              2 · Oportunidad
            </label>
            <select
              id="nested-level"
              className="nested-select"
              value={levelFilter}
              onChange={(event) => setLevelFilter(event.target.value as LevelFilter)}
            >
              <option value="all">Todas ({evaluatedZones.length})</option>
              <option value="high" disabled={levelCounts.high === 0}>
                Alta ({levelCounts.high})
              </option>
              <option value="medium" disabled={levelCounts.medium === 0}>
                Media ({levelCounts.medium})
              </option>
              <option value="low" disabled={levelCounts.low === 0}>
                Baja ({levelCounts.low})
              </option>
              <option value="unknown" disabled={levelCounts.unknown === 0}>
                Sin datos ({levelCounts.unknown})
              </option>
            </select>
            <ChevronDown size={13} className="nested-chevron" aria-hidden="true" />
          </div>
        </div>

        <div className="nested-zone-bar">
          <div className="nested-cell">
            <label className="nested-cell-label" htmlFor="zone">
              3 · Zona ({filteredEntries.length})
            </label>
            <select
              id="zone"
              className="nested-select"
              value={zone?.id ?? ''}
              onChange={(event) => onSelect(event.target.value)}
              disabled={!filteredEntries.length && !zone}
            >
              <option value="">Selecciona una zona…</option>
              {zone && !selectedInFiltered && (
                <optgroup label="Selección actual">
                  <option value={zone.id}>{zone.name}</option>
                </optgroup>
              )}
              {zoneGroups.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.items.map(({ zone: item, eval: itemEval }) => (
                    <option key={item.id} value={item.id}>
                      {itemEval.score === null
                        ? item.name
                        : `${item.name} · ${scoreFormat.format(itemEval.score)}`}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <ChevronDown size={13} className="nested-chevron" aria-hidden="true" />
          </div>

          <button
            type="button"
            className="nested-stepper motion-pressable"
            aria-label="Zona anterior"
            title="Zona anterior"
            disabled={filteredEntries.length <= 1}
            onClick={() => stepZone(-1)}
          >
            <ChevronLeft size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="nested-stepper motion-pressable"
            aria-label="Siguiente zona"
            title="Siguiente zona"
            disabled={filteredEntries.length <= 1}
            onClick={() => stepZone(1)}
          >
            <ChevronRight size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {!zone ? (
        <p className="motion-panel-swap rounded-2xl border border-dashed border-[var(--hairline-strong)] bg-[rgba(255,255,255,0.45)] p-4 text-sm text-[var(--ink-secondary)]">
          Toca una celda en el mapa o filtra por parroquia y oportunidad arriba para ver su índice y evidencia comercial.
        </p>
      ) : (
        <>
          {/* Section Switcher inside the Aside (Press to View) */}
          <div
            className="sub-segmented"
            role="tablist"
            aria-label="Secciones de la zona"
            data-count={tabCount}
            data-active={activeTabIndex}
          >
            <span className="sub-segmented-thumb motion-segmented-thumb" aria-hidden="true" />
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'main'}
              onClick={() => setSection('main')}
            >
              {inverse ? 'Rubros' : 'Resumen'}
            </button>
            {showCompetitorsTab && (
              <button
                type="button"
                role="tab"
                aria-selected={activeSection === 'competitors'}
                onClick={() => setSection('competitors')}
              >
                <span>Locales</span>
                <span className="sub-count-badge">{nearbyCompetitors.length}</span>
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'attractors'}
              onClick={() => setSection('attractors')}
            >
              <span>Afluencia</span>
              <span className="sub-count-badge">{zone.attractors.length}</span>
            </button>
          </div>

          <div aria-live="polite">
            {activeSection === 'attractors' ? (
              <div key={`attractors-${zone.id}`} className="motion-panel-swap">
                <AttractionList places={zone.attractors} hideHeading />
              </div>
            ) : activeSection === 'competitors' ? (
              <div key={`competitors-${zone.id}-${category}`} className="motion-panel-swap">
                <CompetitorList zone={zone} category={category} expanded />
              </div>
            ) : inverse ? (
              <div key={`inverse-${zone.id}`} className="motion-panel-swap space-y-3">
                <h3 className="text-[0.86rem] font-semibold tracking-tight text-[var(--ink)]">
                  Rubros por oportunidad preliminar
                </h3>
                {ranking.some((item) => item.limitedEvidence) && (
                  <p className="rounded-xl border border-[var(--level-medium-border)] bg-[var(--level-medium-tint)] px-3 py-2 text-xs font-medium text-[var(--level-medium)]">
                    Evidencia limitada. Verifica la competencia en campo.
                  </p>
                )}
                {ranking.length ? (
                  <>
                    <ol className="ranking-list">
                      {ranking.map((item, index) => {
                        const ratio = Math.max(0.08, Math.min(item.score / SCORE_SCALE_MAX, 1))
                        const isMapCategory = item.id === category

                        return (
                          <li
                            key={`${zone.id}-${item.id}`}
                            className="motion-stagger-item"
                            style={{ '--stagger-index': index } as CSSProperties}
                          >
                            <button
                              type="button"
                              className="ranking-item-btn motion-pressable"
                              data-active={isMapCategory}
                              onClick={() => onSelectCategory?.(item.id)}
                            >
                              <div className="flex items-center justify-between gap-2.5">
                                <div className="flex min-w-0 items-center gap-2.5">
                                  <span className="rank-index">{index + 1}</span>
                                  <div className="min-w-0">
                                    <p className="truncate text-[0.86rem] font-semibold text-[var(--ink)]">
                                      {item.label}
                                    </p>
                                    <p className="text-[0.71rem] text-[var(--ink-tertiary)]">
                                      {item.competitors ?? 0}{' '}
                                      {item.competitors === 1 ? 'registro' : 'registros'} ·{' '}
                                      {item.level.label}
                                    </p>
                                  </div>
                                </div>
                                <span className="rank-score shrink-0">
                                  {scoreFormat.format(item.score)}
                                </span>
                              </div>

                              <div className="meter-track mt-2.5" aria-hidden="true">
                                <div
                                  className="meter-fill motion-meter-fill"
                                  data-level={item.level.id}
                                  style={{ transform: `scaleX(${ratio})` }}
                                />
                              </div>
                            </button>
                          </li>
                        )
                      })}
                    </ol>
                    {onSelectCategory && (
                      <p className="text-[0.73rem] text-[var(--ink-tertiary)]">
                        Toca un rubro para reflejarlo en el mapa.
                      </p>
                    )}
                  </>
                ) : (
                  <p className="muted text-sm">
                    Datos insuficientes para ordenar los negocios de esta zona.
                  </p>
                )}
                <EvidenceSummary zone={zone} />
              </div>
            ) : (
              <div key={`metrics-${zone.id}`} className="motion-panel-swap">
                <ZoneMetrics zone={zone} category={category} showCompetitors={false} />
              </div>
            )}
          </div>
        </>
      )}
    </section>
  )
}

export function ZoneMetrics({
  zone,
  category,
  showCompetitors = true,
}: {
  zone: Zone
  category: CategoryId
  showCompetitors?: boolean
}) {
  const result = evaluate(zone, category)
  const animatedScore = useAnimatedNumber(result.score ?? 0, 360)
  const animatedDemand = useAnimatedNumber(result.demand, 320)
  const animatedCompetitors = useAnimatedNumber(result.competitors ?? 0, 320)
  const categoryLabel = categories.find((item) => item.id === category)?.label
  const meterRatio =
    result.score === null ? 0.04 : Math.max(0.06, Math.min(result.score / SCORE_SCALE_MAX, 1))

  return (
    <>
      <div className="score-card motion-tint-shift" data-level={result.level.id}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[0.82rem] font-semibold text-[var(--ink-secondary)]">{categoryLabel}</p>
          <span className="score-badge motion-tint-shift" data-level={result.level.id}>
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: result.level.fill }}
              aria-hidden="true"
            />
            {result.score === null ? result.level.label : `Oportunidad ${result.level.label.toLowerCase()}`}
          </span>
        </div>

        <div className="mt-2 flex items-baseline justify-between gap-2">
          <p className="score-number">
            {result.score === null ? '—' : scoreFormat.format(animatedScore)}
          </p>
          {result.limitedEvidence && (
            <span className="rounded-full border border-[var(--level-medium-border)] bg-[rgba(255,255,255,0.82)] px-2.5 py-0.5 text-[0.7rem] font-semibold text-[var(--level-medium)]">
              Evidencia limitada
            </span>
          )}
        </div>

        <div className="mt-3">
          <div className="meter-track" aria-hidden="true">
            <div
              className="meter-fill motion-meter-fill"
              data-level={result.level.id}
              style={{ transform: `scaleX(${meterRatio})` }}
            />
          </div>
          <div className="meter-ticks" aria-hidden="true">
            <span>0</span>
            <span>2 Media</span>
            <span>4 Alta</span>
            <span>6+</span>
          </div>
        </div>
      </div>

      <dl className="mt-2.5 grid grid-cols-2 gap-2.5">
        <div className="metric-tile">
          <dt>Puntos de afluencia ponderados</dt>
          <dd>{zone.attractors.length ? Math.round(animatedDemand) : '—'}</dd>
          <p className="metric-sub">
            {zone.attractors.length} {zone.attractors.length === 1 ? 'punto' : 'puntos'}
          </p>
        </div>
        <div className="metric-tile">
          <dt>Registros del rubro</dt>
          <dd>{result.competitors === undefined ? '—' : Math.round(animatedCompetitors)}</dd>
          <p className="metric-sub">en el radio local</p>
        </div>
      </dl>

      <EvidenceSummary zone={zone} />
      {showCompetitors && <CompetitorList zone={zone} category={category} />}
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
    <div className="info-group mt-3 space-y-1.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="label">Evidencia del entorno</span>
        <span className="tabular-nums text-[0.7rem] font-semibold text-[var(--ink-secondary)]">
          Radio {evidence.radius} m
        </span>
      </div>
      <p className="muted leading-relaxed">
        {evidence.mappedBusinesses} comercios de todos los rubros ({evidence.openStreetMap} OSM,{' '}
        {evidence.overture} Overture) · {zone.attractors.length} puntos de afluencia.
      </p>
      {missing.length > 0 && (
        <p className="font-medium text-[var(--level-medium)]">
          Sin registros de {missing.join(' ni de ')} en el catálogo de este entorno.
        </p>
      )}
      <div className="border-t border-[var(--hairline)] pt-2">
        <PopulationEstimate
          key={`${evidence.center.join(',')}/${evidence.radius}`}
          center={evidence.center}
          radius={evidence.radius}
        />
      </div>
    </div>
  )
}

function PopulationEstimate({ center: [lat, lon], radius }: { center: [number, number]; radius: number }) {
  const [estimate, setEstimate] = useState<Awaited<ReturnType<typeof estimatePopulation>>>()

  useEffect(() => {
    let active = true
    estimatePopulation([lat, lon], radius)
      .then((result) => {
        if (active) setEstimate(result)
      })
      .catch(() => {
        if (active) setEstimate(null)
      })
    return () => {
      active = false
    }
  }, [lat, lon, radius])

  if (estimate === undefined) {
    return (
      <p className="muted flex items-center gap-1.5" role="status">
        <Users size={13} aria-hidden="true" />
        Cargando la estimación residencial…
      </p>
    )
  }

  if (!estimate) {
    return (
      <p className="muted flex items-center gap-1.5">
        <Users size={13} aria-hidden="true" />
        Estimación residencial no disponible.
      </p>
    )
  }

  const label =
    estimate.people > 0 && estimate.people < 10
      ? 'Menos de 10'
      : scoreFormat.format(Math.round(estimate.people / 10) * 10)

  return (
    <p className="flex flex-wrap items-center justify-between gap-1.5">
      <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink)] tabular-nums">
        <Users size={13} className="text-[var(--accent)]" aria-hidden="true" />
        {label} residentes estimados
      </span>
      <a
        href={populationSource}
        className="text-[0.71rem] font-medium text-[var(--ink-secondary)] underline hover:text-[var(--accent)]"
        target="_blank"
        rel="noreferrer"
      >
        WorldPop {estimate.year}
      </a>
    </p>
  )
}

function CompetitorList({
  zone,
  category,
  expanded = false,
}: {
  zone: Zone
  category: CategoryId
  expanded?: boolean
}) {
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all')

  if (!zone.evidence) return null
  const nearby = zone.evidence.businesses.filter((item) => item.category === category)

  if (!nearby.length) {
    return (
      <p className="muted mt-2.5 rounded-2xl border border-dashed border-[var(--hairline-strong)] bg-[rgba(255,255,255,0.45)] p-3.5 text-xs">
        Verifica en campo si hay competidores de este rubro.
      </p>
    )
  }

  const osmCount = nearby.filter((item) => item.source === 'OpenStreetMap').length
  const overtureCount = nearby.length - osmCount
  const hasBothSources = osmCount > 0 && overtureCount > 0
  const activeSource: SourceFilter = hasBothSources ? sourceFilter : 'all'
  const visible =
    activeSource === 'all' ? nearby : nearby.filter((item) => item.source === activeSource)

  const content = (
    <div>
      {hasBothSources && (
        <div className="source-filter-strip" role="group" aria-label="Filtrar locales por fuente">
          <button
            type="button"
            className="source-filter-pill motion-pressable"
            aria-pressed={activeSource === 'all'}
            onClick={() => setSourceFilter('all')}
          >
            Todos ({nearby.length})
          </button>
          <button
            type="button"
            className="source-filter-pill motion-pressable"
            aria-pressed={activeSource === 'OpenStreetMap'}
            onClick={() => setSourceFilter('OpenStreetMap')}
          >
            OSM ({osmCount})
          </button>
          <button
            type="button"
            className="source-filter-pill motion-pressable"
            aria-pressed={activeSource === 'Overture Maps'}
            onClick={() => setSourceFilter('Overture Maps')}
          >
            Overture ({overtureCount})
          </button>
        </div>
      )}

      <ul className="attraction-list">
        {visible.map((item, index) => (
          <li key={`${item.name ?? 'sin-nombre'}-${index}`} className="flex items-center justify-between gap-3">
            <div className="min-w-0 break-words">
              <span className="font-medium text-[var(--ink)]">{item.name ?? 'Comercio sin nombre'}</span>
              <small className="mt-0.5 block text-[0.71rem] font-normal text-[var(--ink-tertiary)]">
                {item.source} · {Math.round(item.distance)} m
              </small>
            </div>
            {item.name && (
              <a
                className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--glass-recessed)] text-[var(--ink-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.name} Santo Domingo Ecuador`)}`}
                aria-label={`Buscar ${item.name} en Google Maps`}
                title="Buscar en Google Maps"
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink size={13} aria-hidden="true" />
              </a>
            )}
          </li>
        ))}
      </ul>
    </div>
  )

  if (expanded) {
    return content
  }

  return (
    <details className="mt-3.5">
      <summary className="mb-2 text-[0.82rem] font-semibold text-[var(--ink)]">
        Competidores registrados ({nearby.length})
      </summary>
      {content}
    </details>
  )
}

export function AttractionList({ places, hideHeading = false }: { places: Attractor[]; hideHeading?: boolean }) {
  return (
    <div className={hideHeading ? '' : 'mt-4'}>
      {!hideHeading && (
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h3 className="text-[0.84rem] font-semibold tracking-tight text-[var(--ink)]">
            Puntos de afluencia
          </h3>
          {places.length > 0 && (
            <span className="text-[0.71rem] tabular-nums text-[var(--ink-tertiary)]">
              {places.length} {places.length === 1 ? 'registro' : 'registros'}
            </span>
          )}
        </div>
      )}

      {places.length ? (
        <ul className="attraction-list">
          {places.map((place, index) => (
            <li key={`${place.name}-${index}`} className="flex items-start justify-between gap-3">
              <span className="min-w-0 break-words font-medium text-[var(--ink)]">
                {place.name}
                {(place.source || place.distance !== undefined) && (
                  <small className="mt-0.5 block text-[0.71rem] font-normal text-[var(--ink-tertiary)]">
                    {[place.source, place.distance !== undefined ? `${Math.round(place.distance)} m` : undefined]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                )}
              </span>
              <span className="weight-pill shrink-0">{place.weight}/5</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted rounded-2xl border border-dashed border-[var(--hairline-strong)] bg-[rgba(255,255,255,0.45)] p-3.5 text-sm">
          Sin puntos de afluencia registrados aquí.
        </p>
      )}
    </div>
  )
}
