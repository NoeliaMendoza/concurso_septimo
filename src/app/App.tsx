import { useCallback, useEffect, useMemo, useState } from 'react'
import { Compass, Layers3, MapPin, Radar, ScanLine, WifiOff } from 'lucide-react'
import { SponsorCard } from '../features/ads/SponsorCard'
import { InstallButton } from '../features/pwa/InstallButton'
import { unobservedCell } from '../features/radar/engine'
import { isInCanton, isInParish, parishes } from '../features/radar/geography'
import { categories, zoneCenter, type CategoryId, type Point, type Zone } from '../features/radar/model'
import { PinComparison, type PinIndex } from '../features/radar/PinComparison'
import { catalog, osmDate } from '../features/radar/sources'
import { useZones } from '../features/radar/useZones'
import { ZoneDetails } from '../features/radar/ZoneDetails'
import { ZoneMap } from '../features/radar/ZoneMap'

const sampleSponsor = {
  name: 'Espacio para comercios locales',
  description: 'Aquí aparecerá un anuncio de un negocio de Santo Domingo.',
}

export function App() {
  const [category, setCategory] = useState<CategoryId>('grocery')
  const [mode, setMode] = useState<'business' | 'zone' | 'comparison'>('business')
  const [selectedId, setSelectedId] = useState('')
  const [parishId, setParishId] = useState('')
  const [unobserved, setUnobserved] = useState<Zone>()
  const [online, setOnline] = useState(navigator.onLine)
  const [pins, setPins] = useState<[Point | null, Point | null]>([null, null])
  const [activePin, setActivePin] = useState<PinIndex>(0)
  const [pinError, setPinError] = useState('')
  const { zones, source, status, retry } = useZones(online)
  const parish = parishes.find((item) => item.properties.dpa_parroq === parishId)
  const visibleZones = useMemo(() =>
    parish ? zones.filter((zone) => isInParish(zoneCenter(zone), parish)) : zones,
  [parish, zones])
  const mapZones = useMemo(() => unobserved ? [...visibleZones, unobserved] : visibleZones, [visibleZones, unobserved])
  const selected = mapZones.find((zone) => zone.id === selectedId)
  const comparing = mode === 'comparison'

  const selectZone = useCallback((id: string) => {
    setSelectedId(id)
    if (!id.startsWith('unobserved-')) setUnobserved(undefined)
  }, [])

  const handleMapPoint = useCallback((point: Point) => {
    if (!comparing) {
      if (isInCanton(point) && (!parish || isInParish(point, parish))) {
        const cell = unobservedCell(point)
        setUnobserved(cell)
        setSelectedId(cell.id)
      }
      return
    }
    if (!isInCanton(point)) {
      setPinError('Marca un punto dentro del límite del cantón Santo Domingo.')
      return
    }
    setPinError('')
    setPins((previous) => activePin === 0 ? [point, previous[1]] : [previous[0], point])
    if (activePin === 0 && pins[1] === null) setActivePin(1)
  }, [comparing, activePin, pins, parish])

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
            <p className="intro muted mt-2">Encuentra zonas y compara dónde abrir un negocio en el cantón Santo Domingo.</p>
          </div>
          <div className="flex flex-wrap gap-2" aria-live="polite">
            {!online && <span className="status-chip"><WifiOff size={14} /> Sin conexión</span>}
            <span className="status-chip"><Layers3 size={15} /> {source === 'supabase' ? 'Catálogo y zonas publicadas' : 'Catálogo local'}</span>
          </div>
        </div>

        <div className="dashboard mt-6 grid items-start gap-5 xl:gap-6">
          <section className="card min-w-0 overflow-hidden" aria-label="Explorar zonas comerciales">
            <div className="map-toolbar flex flex-wrap items-end justify-between gap-3">
              <div className="segmented" role="group" aria-label="Modo de exploración">
                <button type="button" aria-pressed={mode === 'business'} onClick={() => setMode('business')}>
                  <Compass size={16} aria-hidden="true" /> Por negocio
                </button>
                <button type="button" aria-pressed={mode === 'zone'} onClick={() => setMode('zone')}>
                  <ScanLine size={16} aria-hidden="true" /> Por zona
                </button>
                <button type="button" aria-pressed={comparing} onClick={() => setMode('comparison')}>
                  <MapPin size={16} aria-hidden="true" /> Comparar
                </button>
              </div>
              <div className="map-filters flex min-w-0 flex-1 flex-wrap items-end gap-2">
                <div className="category-control">
                  <label className="label block mb-1" htmlFor="category">Tipo de negocio</label>
                  <select id="category" className="control w-full" value={category} onChange={(event) => setCategory(event.target.value as CategoryId)}>
                    {categories.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                  </select>
                </div>
                <div className="category-control">
                  <label className="label block mb-1" htmlFor="parish">Parroquia</label>
                  <select id="parish" className="control w-full" value={parishId} onChange={(event) => {
                    setParishId(event.target.value)
                    selectZone('')
                  }}>
                    <option value="">Cantón completo</option>
                    {parishes.map(({ properties }) => (
                      <option key={properties.dpa_parroq} value={properties.dpa_parroq}>{properties.dpa_despar}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            <ZoneMap zones={mapZones} parish={parish} category={category} selectedId={selected?.id}
              onSelect={selectZone} online={online} pickingPoint={comparing}
              onMapPoint={handleMapPoint} pins={pins} />
            <div className="map-caption muted text-sm">
              {comparing ? (
                <>
                  <p role="status">Toca el mapa para marcar la <strong>ubicación {activePin === 0 ? 'A' : 'B'}</strong>.</p>
                  {pinError && <p className="mt-1 font-semibold" role="alert">{pinError}</p>}
                </>
              ) : <p>{visibleZones.length} celdas con registros · Aproximadamente 500 m por lado</p>}
            </div>
          </section>

          <div className="grid gap-4">
            {!comparing && <ZoneDetails zones={mapZones} zone={selected} category={category} inverse={mode === 'zone'} onSelect={selectZone} />}
            <SponsorCard sponsor={sampleSponsor} />
          </div>
        </div>

        {comparing && (
          <div className="mt-5">
            <PinComparison pins={pins} active={activePin} category={category}
              onActivate={(index) => { setActivePin(index); setPinError('') }}
              onClear={() => { setPins([null, null]); setActivePin(0); setPinError('') }} />
          </div>
        )}

        {online && status !== 'ready' && (
          <div className="status-message mt-4 text-sm" role="status">
            {status === 'empty' && 'Todavía no hay zonas publicadas en Supabase para el cantón. Se muestra el catálogo local.'}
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
            La oportunidad es alta a partir de 4, media desde 2 y baja por debajo de 2. Las áreas grises tienen datos insuficientes.
            Los conteos se refieren a comercios mapeados. La demanda es una aproximación basada en los lugares registrados.
          </p>
          <p className="muted mt-2 text-sm">
            Catálogo local: {catalog.businesses.length} comercios y {catalog.places.length} puntos de afluencia,
            con {catalog.ownCount} aportes del CSV propio. OpenStreetMap {osmDate || 'sin fecha disponible'}.
          </p>
          {catalog.csvError && <p className="mt-2 text-sm">{catalog.csvError}</p>}
          {catalog.rejectedRows > 0 && <p className="mt-2 text-sm">Filas inválidas o duplicadas del CSV: {catalog.rejectedRows}.</p>}
        </details>
      </main>
    </>
  )
}
