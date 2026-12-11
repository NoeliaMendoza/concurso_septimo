import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { Building2, LocateFixed, Minus, Plus } from 'lucide-react'
import { pinRadius } from './engine'
import { canton, cantonBounds, type Parish } from './geography'
import { evaluate, levels, type CategoryId, type Point, type Zone } from './model'

const cityCenter: L.LatLngTuple = [-0.253, -79.177]
const osmAttribution = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'

interface Props {
  zones: Zone[]
  parish: Parish | undefined
  category: CategoryId
  selectedId: string | undefined
  onSelect: (id: string) => void
  online: boolean
  pickingPoint: boolean
  onMapPoint: (point: Point) => void
  pins: [Point | null, Point | null]
}

const pinColors = ['#075e51', '#1748a2']

export function ZoneMap({ zones, parish, category, selectedId, onSelect, online, pickingPoint, onMapPoint, pins }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const cells = useRef(new Map<string, L.Rectangle>())
  const [tilesFailed, setTilesFailed] = useState(false)

  useEffect(() => {
    if (!container.current) return

    const map = L.map(container.current, {
      zoomControl: false,
      scrollWheelZoom: false,
      zoomAnimation: false,
      minZoom: 8,
      maxZoom: 18,
    }).fitBounds(cantonBounds, { padding: [24, 24] })
    map.attributionControl.setPrefix(false)
    map.attributionControl.addAttribution(osmAttribution)
    map.attributionControl.addAttribution('<a href="https://docs.overturemaps.org/attribution/">Overture Maps</a>')
    map.attributionControl.addAttribution('Límite: <a href="https://sgrportal.gestionderiesgos.gob.ec/server/rest/services/0_GDB_MIN_PUB/LIMITE_CANTONAL/FeatureServer/0">SNGR</a>')
    L.geoJSON(canton, {
      interactive: false,
      style: { color: '#426359', fillColor: '#9faea6', fillOpacity: 0.26, weight: 2 },
    }).addTo(map)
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
      attribution: osmAttribution,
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
    if (!map) return
    const options = { padding: [24, 24] as L.PointTuple, maxZoom: 14, animate: false }
    if (!parish) {
      map.fitBounds(cantonBounds, options)
      return
    }

    const outline = L.geoJSON(parish, {
      interactive: false,
      style: { color: '#27516b', fill: false, weight: 2, dashArray: '5 4' },
    }).addTo(map)
    map.fitBounds(outline.getBounds(), options)
    return () => { outline.remove() }
  }, [parish])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const overlays = L.layerGroup().addTo(map)
    const rectangles = new Map<string, L.Rectangle>()
    cells.current = rectangles

    for (const zone of zones) {
      const layer = L.rectangle(zone.bounds, {
        interactive: !pickingPoint,
        bubblingMouseEvents: false,
        className: 'zone-cell',
      }).addTo(overlays)

      const label = document.createElement('span')
      label.textContent = zone.name
      layer.bindTooltip(label, { sticky: true }).on('click', () => onSelect(zone.id))
      rectangles.set(zone.id, layer)
    }

    return () => { overlays.remove() }
  }, [zones, onSelect, pickingPoint])

  useEffect(() => {
    for (const zone of zones) {
      const selected = zone.id === selectedId
      const { level, limitedEvidence } = evaluate(zone, category)
      const rectangle = cells.current.get(zone.id)
      rectangle?.setStyle({
        color: selected ? '#103a32' : level.color,
        fillColor: level.fill,
        fillOpacity: selected ? 0.67 : limitedEvidence ? 0.34 : 0.52,
        weight: selected ? 3 : 1.25,
        dashArray: limitedEvidence ? '4 3' : undefined,
      })
      if (selected) rectangle?.bringToFront()
    }
  }, [zones, category, selectedId, pickingPoint])

  useEffect(() => {
    if (!selectedId) return
    const rectangle = cells.current.get(selectedId)
    const map = mapRef.current
    if (!rectangle || !map) return
    if (map.getZoom() < 13) map.setView(rectangle.getBounds().getCenter(), 14, { animate: false })
    else map.panInside(rectangle.getBounds().getCenter(), { padding: [30, 30], animate: false })
  }, [selectedId])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const marks = L.layerGroup().addTo(map)

    if (!pickingPoint) {
      const evidence = zones.find((zone) => zone.id === selectedId)?.evidence
      if (evidence) {
        L.circle(evidence.center, {
          radius: evidence.radius, color: pinColors[0], weight: 2,
          fill: false, interactive: false,
        }).addTo(marks)
      }
      return () => { marks.remove() }
    }

    pins.forEach((point, index) => {
      if (!point) return
      const color = pinColors[index]
      L.circle(point, {
        radius: pinRadius, color, weight: 2, dashArray: '4 6', fillOpacity: 0.1, interactive: false,
      }).addTo(marks)
      L.circleMarker(point, {
        radius: 7, color: '#fff', weight: 2, fillColor: color, fillOpacity: 1, interactive: false,
      }).addTo(marks)
    })
    return () => { marks.remove() }
  }, [pins, zones, selectedId, pickingPoint])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const pick = ({ latlng }: L.LeafletMouseEvent) => onMapPoint([latlng.lat, latlng.lng])
    map.on('click', pick)
    return () => { map.off('click', pick) }
  }, [onMapPoint])

  return (
    <div className={`map-shell relative isolate overflow-hidden${pickingPoint ? ' picking-point' : ''}`}>
      <div ref={container} className="absolute inset-0" role="region" aria-label="Mapa interactivo del cantón Santo Domingo" />
      <div className="map-tools absolute top-4 right-4 z-[500] flex flex-col gap-2">
        <button type="button" aria-label="Acercar mapa" title="Acercar" onClick={() => mapRef.current?.zoomIn()}><Plus size={18} /></button>
        <button type="button" aria-label="Alejar mapa" title="Alejar" onClick={() => mapRef.current?.zoomOut()}><Minus size={18} /></button>
        <button type="button" aria-label="Ver cantón completo" title="Ver cantón completo" onClick={() =>
          mapRef.current?.stop().fitBounds(cantonBounds, { padding: [24, 24], animate: false })}><LocateFixed size={17} /></button>
        <button type="button" aria-label="Acercar a la ciudad" title="Acercar a la ciudad" onClick={() =>
          mapRef.current?.stop().setView(cityCenter, 14, { animate: false })}><Building2 size={17} /></button>
        {pickingPoint && (
          <button type="button" className="map-center-action" onClick={() => {
            const center = mapRef.current?.getCenter()
            if (center) onMapPoint([center.lat, center.lng])
          }}>Marcar centro</button>
        )}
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
        <p className="muted mt-1.5 text-xs">Borde discontinuo: evidencia limitada</p>
      </div>
      {(!online || tilesFailed) && (
        <p className="map-notice absolute top-4 left-4 z-[500] text-xs">Mapa de calles no disponible</p>
      )}
    </div>
  )
}
