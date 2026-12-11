import { useEffect, useState } from 'react'
import { Compass, Layers3, MapPin, Radar, ScanLine, WifiOff } from 'lucide-react'
import { SponsorCard } from '../features/ads/SponsorCard'
import { InstallButton } from '../features/pwa/InstallButton'
import { categories, type CategoryId } from '../features/radar/model'
import { useZones } from '../features/radar/useZones'
import { ZoneDetails } from '../features/radar/ZoneDetails'
import { ZoneMap } from '../features/radar/ZoneMap'

const sampleSponsor = {
  name: 'Espacio para comercios locales',
  description: 'Aquí aparecerá un anuncio de un negocio de Santo Domingo.',
}

export function App() {
  const [category, setCategory] = useState<CategoryId>('grocery')
  const [inverse, setInverse] = useState(false)
  const [selectedId, setSelectedId] = useState<string>()
  const [online, setOnline] = useState(navigator.onLine)
  const { zones, source, status, retry } = useZones(online)
  const selected = zones.find((zone) => zone.id === selectedId) ?? zones[0]

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  return (
    <>
      <header className="site-header">
        <div className="page-width flex items-center justify-between gap-4 py-3.5">
          <a href="./" className="brand">
            <span className="brand-icon"><Radar size={23} aria-hidden="true" /></span>
            Radar SD
          </a>
          <div className="flex items-center gap-3">
            <span className="header-location hidden sm:inline-flex"><MapPin size={15} aria-hidden="true" /> Santo Domingo, Ecuador</span>
            <InstallButton />
          </div>
        </div>
      </header>
      <main className="page-width pt-8 pb-8 md:pt-11">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            <h1>Mapa de oportunidades</h1>
            <p className="intro muted mt-2">Explora dónde abrir un negocio o descubre qué hace falta en una zona.</p>
          </div>
          <div className="flex flex-wrap gap-2" aria-live="polite">
            {!online && <span className="status-chip"><WifiOff size={14} /> Sin conexión</span>}
            <span className="status-chip"><Layers3 size={15} /> {source === 'demo' ? 'Datos de demostración' : 'Datos publicados'}</span>
          </div>
        </div>

        <div className="dashboard mt-6 grid items-start gap-5 xl:gap-6">
          <section className="card min-w-0 overflow-hidden" aria-label="Explorar zonas comerciales">
            <div className="map-toolbar flex flex-wrap items-end justify-between gap-3">
              <div className="segmented" role="group" aria-label="Modo de exploración">
                <button type="button" aria-pressed={!inverse} onClick={() => setInverse(false)}>
                  <Compass size={16} aria-hidden="true" /> Por negocio
                </button>
                <button type="button" aria-pressed={inverse} onClick={() => setInverse(true)}>
                  <ScanLine size={16} aria-hidden="true" /> Por zona
                </button>
              </div>
              <div className="category-control">
                <label className="label block mb-1" htmlFor="category">Tipo de negocio en el mapa</label>
                <select id="category" className="control w-full" value={category} onChange={(event) => setCategory(event.target.value as CategoryId)}>
                  {categories.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
              </div>
            </div>
            <ZoneMap zones={zones} category={category} selectedId={selected?.id} onSelect={setSelectedId} online={online} />
            <div className="map-caption muted text-sm">
              <p>{zones.length} zonas analizadas · Celdas de aproximadamente 500 m</p>
            </div>
          </section>

          <div className="grid gap-4">
            {selected && <ZoneDetails zones={zones} zone={selected} category={category} inverse={inverse} onSelect={setSelectedId} />}
            <SponsorCard sponsor={sampleSponsor} />
          </div>
        </div>

        {online && status !== 'ready' && (
          <div className="status-message mt-4 text-sm" role="status">
            {status === 'empty' && 'Todavía no hay zonas publicadas en Supabase. Se muestran datos de demostración.'}
            {status === 'loading' && 'Consultando las zonas publicadas…'}
            {status === 'unavailable' && (
              <>
                No se pudo actualizar desde Supabase.
                <button type="button" className="ml-2 font-semibold underline" onClick={retry}>Reintentar</button>
              </>
            )}
          </div>
        )}

        <details className="method mt-5">
          <summary>Cómo se calcula el índice</summary>
          <p className="muted mt-2 text-sm">
            Se suman los pesos de los puntos de afluencia de la zona y se divide el resultado entre los competidores del rubro más uno.
            La oportunidad es alta a partir de 4, media desde 2 y baja por debajo de 2. El índice es orientativo.
          </p>
        </details>
      </main>
    </>
  )
}
