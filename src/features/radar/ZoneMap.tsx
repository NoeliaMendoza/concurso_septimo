import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { LocateFixed, Minus, Plus } from 'lucide-react'
import { evaluate, levels, type CategoryId, type Zone } from './model'

const cityCenter: L.LatLngTuple = [-0.253, -79.177]

interface Props {
  zones: Zone[]
  category: CategoryId
  selectedId: string | undefined
  onSelect: (id: string) => void
  online: boolean
}

export function ZoneMap({ zones, category, selectedId, onSelect, online }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const [tilesFailed, setTilesFailed] = useState(false)

  useEffect(() => {
    if (!container.current) return

    const map = L.map(container.current, {
      zoomControl: false,
      scrollWheelZoom: false,
      minZoom: 11,
      maxZoom: 18,
    }).setView(cityCenter, 14)
    map.attributionControl.setPrefix(false)
    mapRef.current = map

    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(container.current)

    return () => {
      observer.disconnect()
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !online) return

    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    })
    tiles.on('tileerror', () => setTilesFailed(true))
    tiles.on('load', () => {
      if (!tiles.getContainer()?.querySelector('.leaflet-tile:not(.leaflet-tile-loaded)')) {
        setTilesFailed(false)
      }
    })
    tiles.addTo(map)
    return () => { tiles.off().remove() }
  }, [online])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !zones.length) return

    map.fitBounds(L.latLngBounds(zones.flatMap((zone) => zone.bounds)), {
      padding: [40, 42],
      maxZoom: 15,
    })
  }, [zones])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const overlays = L.layerGroup().addTo(map)
    let selectedLayer: L.Rectangle | undefined

    for (const zone of zones) {
      const isSelected = zone.id === selectedId
      const { level } = evaluate(zone, category)
      const layer = L.rectangle(zone.bounds, {
        color: isSelected ? '#103a32' : level.color,
        fillColor: level.fill,
        fillOpacity: isSelected ? 0.58 : 0.36,
        weight: isSelected ? 3 : 1.5,
        className: 'zone-cell',
      }).addTo(overlays)

      const label = document.createElement('span')
      label.textContent = zone.name
      layer.bindTooltip(label, { sticky: true }).on('click', () => onSelect(zone.id))
      if (isSelected) selectedLayer = layer
    }

    if (selectedLayer) {
      selectedLayer.bringToFront()
      map.panInside(selectedLayer.getBounds().getCenter(), { padding: [25, 25] })
    }

    return () => { overlays.remove() }
  }, [zones, category, selectedId, onSelect])

  return (
    <div className="map-shell relative isolate overflow-hidden">
      <div ref={container} className="absolute inset-0" role="region" aria-label="Mapa interactivo de Santo Domingo" />
      <div className="map-tools absolute top-4 right-4 z-[500] flex flex-col gap-2">
        <button type="button" aria-label="Acercar mapa" title="Acercar" onClick={() => mapRef.current?.zoomIn()}><Plus size={18} /></button>
        <button type="button" aria-label="Alejar mapa" title="Alejar" onClick={() => mapRef.current?.zoomOut()}><Minus size={18} /></button>
        <button type="button" aria-label="Centrar en las zonas" title="Centrar" onClick={() => {
          if (zones.length) {
            mapRef.current?.fitBounds(L.latLngBounds(zones.flatMap((zone) => zone.bounds)), {
              padding: [40, 42], maxZoom: 15,
            })
          }
        }}><LocateFixed size={17} /></button>
      </div>
      <div className="map-legend absolute bottom-6 left-4 z-[500]">
        <p className="font-semibold text-sm">Índice de oportunidad</p>
        <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
          {Object.values(levels).map((level) => (
            <li key={level.label} className="flex items-center gap-1.5">
              <span className="legend-dot" style={{ backgroundColor: level.fill, borderColor: level.color }} />
              {level.label}
            </li>
          ))}
        </ul>
      </div>
      {(!online || tilesFailed) && (
        <p className="map-notice absolute top-4 left-4 z-[500] text-xs">Mapa de calles no disponible</p>
      )}
    </div>
  )
}
