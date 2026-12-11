import { useState } from 'react'
import { ExternalLink, Info, Star } from 'lucide-react'
import { getSupabase, hasSupabaseConfig } from '../../lib/supabase'
import { categories, type CategoryId, type Point } from './model'

interface RatedPlace {
  id: string
  name: string
  rating: number | null
  reviews: number
  mapsUri: string | null
  temporarilyClosed: boolean
}

type State =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'error'; message: string; setup: boolean }
  | { kind: 'ready'; places: RatedPlace[] }

const notActive = 'Las calificaciones de Google aún no están activadas en este servidor. Mientras tanto, usa el enlace de cada competidor para verlo en Google Maps.'

/** Distingue la función sin desplegar o sin configurar de un fallo pasajero. */
async function describeError(error: unknown): Promise<State> {
  const { name, context } = error as { name?: string; context?: unknown }
  if (name === 'FunctionsFetchError') {
    return navigator.onLine
      ? { kind: 'error', message: notActive, setup: true }
      : { kind: 'error', message: 'Sin conexión. Conéctate a internet para consultar Google.', setup: false }
  }
  const response = context instanceof Response ? context : undefined
  if (response?.status === 404 || response?.status === 503) return { kind: 'error', message: notActive, setup: true }
  const body = await response?.json().catch(() => null) as { error?: string } | null
  return { kind: 'error', message: body?.error ?? 'No se pudieron consultar las calificaciones. Inténtalo de nuevo.', setup: false }
}

const googleRatingsEnabled = import.meta.env.VITE_GOOGLE_RATINGS === 'true'

const decimal = new Intl.NumberFormat('es-EC', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const whole = new Intl.NumberFormat('es-EC')

/**
 * Consulta bajo demanda las calificaciones de Google de la competencia del rubro.
 * Los datos solo viven mientras el componente está abierto: no se guardan (condiciones de Google Places).
 */
export function GoogleRatings({ center, category }: { center: Point; category: CategoryId }) {
  const [state, setState] = useState<State>({ kind: 'idle' })
  const label = categories.find((item) => item.id === category)?.label.toLowerCase()

  // Apagado por defecto: Google Places exige una cuenta de facturación. Se activa con VITE_GOOGLE_RATINGS=true.
  if (!hasSupabaseConfig || !googleRatingsEnabled) return null

  async function load() {
    setState({ kind: 'loading' })
    try {
      const client = await getSupabase()
      const { data, error } = await client.functions.invoke<{ places: RatedPlace[] }>('place-ratings', {
        body: { latitude: center[0], longitude: center[1], category },
      })
      if (error) {
        setState(await describeError(error))
        return
      }
      setState({ kind: 'ready', places: data?.places ?? [] })
    } catch {
      setState({ kind: 'error', message: 'No se pudieron consultar las calificaciones. Inténtalo de nuevo.', setup: false })
    }
  }

  if (state.kind === 'idle' || state.kind === 'loading') {
    return (
      <button type="button" className="tool-button mt-3 w-full justify-center" onClick={() => void load()}
        disabled={state.kind === 'loading'}>
        <Star size={14} aria-hidden="true" />
        {state.kind === 'loading' ? 'Consultando Google…' : `Ver calificaciones de ${label ?? 'la competencia'} en Google`}
      </button>
    )
  }

  if (state.kind === 'error') {
    return state.setup ? (
      <p role="status" className="muted mt-3 flex items-start gap-1.5 rounded-2xl border border-dashed border-[var(--hairline-strong)] bg-[rgba(255,255,255,0.45)] p-3 text-xs">
        <Info size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
        {state.message}
      </p>
    ) : (
      <div className="mt-3 space-y-2">
        <p role="alert" className="tool-error text-xs">{state.message}</p>
        <button type="button" className="tool-button" onClick={() => void load()}>Reintentar</button>
      </div>
    )
  }

  const rated = state.places.filter((place) => place.rating !== null && place.reviews > 0)
  const totalReviews = rated.reduce((sum, place) => sum + place.reviews, 0)
  const average = totalReviews > 0
    ? rated.reduce((sum, place) => sum + (place.rating ?? 0) * place.reviews, 0) / totalReviews
    : null

  return (
    <section className="info-group mt-3 space-y-2 text-xs" aria-label="Calificaciones en Google">
      <div className="flex items-center justify-between gap-2">
        <span className="label">Competencia en Google · 500 m</span>
        <span translate="no" className="whitespace-nowrap text-[0.75rem]" style={{ color: '#5E5E5E' }}>Google Maps</span>
      </div>
      {state.places.length === 0 ? (
        <p className="muted">Google no registra locales de este rubro en el radio. Confírmalo en campo.</p>
      ) : (
        <>
          <p className="muted leading-relaxed">
            {state.places.length} locales encontrados
            {average !== null && <> · calificación promedio {decimal.format(average)} ★ con {whole.format(totalReviews)} reseñas</>}.
            {' '}Muchas reseñas indican competidores consolidados; pocas, un mercado más abierto.
          </p>
          <ul className="attraction-list">
            {state.places.map((place) => (
              <li key={place.id || place.name} className="flex items-center justify-between gap-3">
                <div className="min-w-0 break-words">
                  <span className="font-medium text-[var(--ink)]">{place.name}</span>
                  <small className="mt-0.5 block text-[0.71rem] font-normal text-[var(--ink-tertiary)]">
                    {place.rating !== null ? `${decimal.format(place.rating)} ★ · ${whole.format(place.reviews)} reseñas` : 'Sin calificaciones'}
                    {place.temporarilyClosed && ' · cerrado temporalmente'}
                  </small>
                </div>
                {place.mapsUri && (
                  <a
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--glass-recessed)] text-[var(--ink-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                    href={place.mapsUri}
                    aria-label={`Abrir ${place.name} en Google Maps`}
                    title="Abrir en Google Maps"
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLink size={13} aria-hidden="true" />
                  </a>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
