import { useState } from 'react'
import { Database, RefreshCw, SlidersHorizontal } from 'lucide-react'
import { SponsorCard, type Sponsor } from '../ads/SponsorCard'
import { analysisRadius } from './engine'
import { populationSource } from './population'
import { catalog, foursquareRelease, osmDate, overtureRelease } from './sources'

interface Props {
  source: 'osm' | 'supabase'
  status: 'ready' | 'loading' | 'empty' | 'unavailable'
  online: boolean
  retry: () => void
  sponsors?: Sponsor[]
  rotateMs?: number
  onDismissSponsor?: () => void
  onOpenSponsor?: (sponsor: Sponsor) => void
  fieldReports?: number
}

export function InfoPanel({
  source,
  status,
  online,
  retry,
  sponsors,
  rotateMs,
  onDismissSponsor,
  onOpenSponsor,
  fieldReports = 0,
}: Props) {
  const [section, setSection] = useState<'formula' | 'sources'>('formula')

  return (
    <section className="flex flex-col gap-4" aria-labelledby="info-title">
      <div className="flex items-start gap-2.5">
        <span className="zone-pin-badge">
          {section === 'formula' ? (
            <SlidersHorizontal size={17} strokeWidth={2.1} aria-hidden="true" />
          ) : (
            <Database size={17} strokeWidth={2.1} aria-hidden="true" />
          )}
        </span>
        <div>
          <p className="label">Guía metodológica</p>
          <h2 id="info-title" className="zone-title mt-0.5">
            Cómo funciona el índice
          </h2>
        </div>
      </div>

      {/* Sectioned Switcher inside Info Aside */}
      <div
        className="sub-segmented"
        role="tablist"
        aria-label="Secciones de información"
        data-count="2"
        data-active={section === 'formula' ? '0' : '1'}
      >
        <span className="sub-segmented-thumb motion-segmented-thumb" aria-hidden="true" />
        <button
          type="button"
          role="tab"
          aria-selected={section === 'formula'}
          onClick={() => setSection('formula')}
        >
          Fórmula y umbrales
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === 'sources'}
          onClick={() => setSection('sources')}
        >
          Catálogo y fuentes
        </button>
      </div>

      {section === 'formula' ? (
        <div key="formula" className="motion-panel-swap grid gap-3">
          <div className="info-group">
            <p className="label">Cálculo en radio de {analysisRadius} m</p>
            <p className="mt-2">
              <span className="formula-pill">Índice = Afluencia ÷ (Registros del rubro + 1)</span>
            </p>
            <p className="muted mt-2.5 text-[0.82rem] leading-relaxed">
              Para el catálogo local, el índice usa los comercios y puntos de afluencia a {analysisRadius} m
              del centro de la celda o del pin. El mapa indica evidencia limitada cuando el entorno tiene
              menos de tres comercios o dos puntos de afluencia. La población residencial se muestra como contexto.
            </p>
          </div>

          <div className="info-group">
            <p className="label">Escala de interpretación</p>
            <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-[var(--level-high-tint)] px-3 py-2">
                <p className="font-semibold text-[var(--level-high)]">Alta · ≥ 4</p>
                <p className="muted mt-0.5 text-[0.72rem]">Alta afluencia relativa</p>
              </div>
              <div className="rounded-xl bg-[var(--level-medium-tint)] px-3 py-2">
                <p className="font-semibold text-[var(--level-medium)]">Media · 2 a 3,9</p>
                <p className="muted mt-0.5 text-[0.72rem]">Balance moderado</p>
              </div>
              <div className="rounded-xl bg-[var(--level-low-tint)] px-3 py-2">
                <p className="font-semibold text-[var(--level-low)]">Baja · &lt; 2</p>
                <p className="muted mt-0.5 text-[0.72rem]">Mayor saturación</p>
              </div>
              <div className="rounded-xl bg-[var(--level-unknown-tint)] px-3 py-2">
                <p className="font-semibold text-[var(--level-unknown)]">Borde discontinuo</p>
                <p className="muted mt-0.5 text-[0.72rem]">Evidencia limitada</p>
              </div>
            </div>
          </div>

          {sponsors && sponsors.length > 0 && (
            <SponsorCard
              campaigns={sponsors}
              rotateMs={rotateMs}
              onDismiss={onDismissSponsor}
              onOpenOffer={onOpenSponsor}
            />
          )}
        </div>
      ) : (
        <div key="sources" className="motion-panel-swap grid gap-3">
          <div className="info-group">
            <p className="label">Origen activo</p>
            <p className="mt-1 text-sm font-semibold text-[var(--ink)]">
              {source === 'supabase' ? 'Catálogo y zonas publicadas (Supabase)' : 'Catálogo local'}
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-[var(--hairline)] bg-[rgba(255,255,255,0.72)] p-2.5">
                <dt className="text-[0.68rem] text-[var(--ink-tertiary)]">OpenStreetMap</dt>
                <dd className="mt-0.5 text-base font-bold tabular-nums text-[var(--ink)]">
                  {catalog.osmCount}
                </dd>
                <p className="text-[0.68rem] text-[var(--ink-tertiary)]">
                  {osmDate || 'sin fecha'}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--hairline)] bg-[rgba(255,255,255,0.72)] p-2.5">
                <dt className="text-[0.68rem] text-[var(--ink-tertiary)]">Overture Maps</dt>
                <dd className="mt-0.5 text-base font-bold tabular-nums text-[var(--ink)]">
                  {catalog.overtureCount}
                </dd>
                <p className="text-[0.68rem] text-[var(--ink-tertiary)]">{overtureRelease}</p>
              </div>
              {fieldReports > 0 && (
                <div className="rounded-xl border border-[var(--hairline)] bg-[rgba(255,255,255,0.72)] p-2.5">
                  <dt className="text-[0.68rem] text-[var(--ink-tertiary)]">Aportes de campo</dt>
                  <dd className="mt-0.5 text-base font-bold tabular-nums text-[var(--ink)]">
                    {fieldReports}
                  </dd>
                  <p className="text-[0.68rem] text-[var(--ink-tertiary)]">Usuarios con GPS</p>
                </div>
              )}
              {foursquareRelease && (
                <div className="rounded-xl border border-[var(--hairline)] bg-[rgba(255,255,255,0.72)] p-2.5">
                  <dt className="text-[0.68rem] text-[var(--ink-tertiary)]">Foursquare</dt>
                  <dd className="mt-0.5 text-base font-bold tabular-nums text-[var(--ink)]">
                    {catalog.foursquareCount}
                  </dd>
                  <p className="text-[0.68rem] text-[var(--ink-tertiary)]">{foursquareRelease}</p>
                </div>
              )}
              <div className="rounded-xl border border-[var(--hairline)] bg-[rgba(255,255,255,0.72)] p-2.5">
                <dt className="text-[0.68rem] text-[var(--ink-tertiary)]">Puntos de afluencia</dt>
                <dd className="mt-0.5 text-base font-bold tabular-nums text-[var(--ink)]">
                  {catalog.places.length}
                </dd>
                <p className="text-[0.68rem] text-[var(--ink-tertiary)]">
                  {catalog.ownCount} del CSV propio
                </p>
              </div>
              <div className="rounded-xl border border-[var(--hairline)] bg-[rgba(255,255,255,0.72)] p-2.5">
                <dt className="text-[0.68rem] text-[var(--ink-tertiary)]">Población</dt>
                <dd className="mt-0.5 text-sm font-bold text-[var(--ink)]">WorldPop 2025</dd>
                <a
                  href={populationSource}
                  className="text-[0.68rem] font-medium text-[var(--accent)] underline"
                  target="_blank"
                  rel="noreferrer"
                >
                  Fuente CC BY 4.0
                </a>
              </div>
            </dl>
            <p className="muted mt-3 text-xs leading-relaxed">
              Catálogo local: {catalog.osmCount} comercios de OpenStreetMap ({osmDate || 'sin fecha disponible'}) y{' '}
              {catalog.overtureCount} de Overture Maps ({overtureRelease})
              {foursquareRelease && `, ${catalog.foursquareCount} de Foursquare (${foursquareRelease})`}. Afluencia: {catalog.places.length} puntos,
              con {catalog.ownCount} aportes del CSV propio.
            </p>
            {catalog.csvError && (
              <p className="mt-2 text-xs font-medium text-[var(--level-low)]">{catalog.csvError}</p>
            )}
            {catalog.rejectedRows > 0 && (
              <p className="muted mt-1.5 text-xs">
                Filas inválidas o duplicadas del CSV: {catalog.rejectedRows}.
              </p>
            )}
          </div>

          {online && status !== 'ready' && (
            <div className="info-group flex flex-wrap items-center justify-between gap-2 text-xs" role="status">
              <span className="muted">
                {status === 'empty' && 'Sin zonas publicadas en Supabase. Usando catálogo local.'}
                {status === 'loading' && 'Consultando zonas publicadas…'}
                {status === 'unavailable' && 'No se pudo actualizar desde Supabase.'}
              </span>
              {status === 'unavailable' && (
                <button type="button" className="retry-btn motion-pressable" onClick={retry}>
                  <RefreshCw size={12} aria-hidden="true" />
                  Reintentar
                </button>
              )}
            </div>
          )}

          {sponsors && sponsors.length > 0 && (
            <SponsorCard
              campaigns={sponsors}
              rotateMs={rotateMs}
              onDismiss={onDismissSponsor}
              onOpenOffer={onOpenSponsor}
            />
          )}
        </div>
      )}
      <a className="muted self-start text-xs underline" href={`${import.meta.env.BASE_URL}privacidad.html`}>Privacidad</a>
    </section>
  )
}
