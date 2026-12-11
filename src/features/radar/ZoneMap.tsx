import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { Building2, Crosshair, LocateFixed, Minus, Navigation, Plus, WifiOff } from 'lucide-react'
import { pinRadius } from './engine'
import { canton, cantonBounds, isInCanton, type Parish } from './geography'
import { evaluate, levels, scoreFormat, type CategoryId, type Point, type Zone } from './model'
import { foursquareRelease } from './sources'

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
  onLocate: (point: Point) => void
  pins: [Point | null, Point | null]
  hideLegend?: boolean
  caption?: string
}

const pinColors = ['#0e6b54', '#1e56a8']

function canAnimate() {
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

export function ZoneMap({
  zones,
  parish,
  category,
  selectedId,
  onSelect,
  online,
  pickingPoint,
  onMapPoint,
  onLocate,
  pins,
  hideLegend = false,
  caption,
}: Props) {
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const cells = useRef(new Map<string, L.Rectangle>())
  const [tilesFailed, setTilesFailed] = useState(false)
  const [locating, setLocating] = useState(false)
  const [locationNotice, setLocationNotice] = useState('')
  const [devicePoint, setDevicePoint] = useState<{ point: Point; accuracy: number }>()
  const locateCallback = useRef(onLocate)

  useEffect(() => { locateCallback.current = onLocate }, [onLocate])

  function locate() {
    if (!navigator.geolocation || !window.isSecureContext) {
      setLocationNotice('La ubicación está disponible en HTTPS o localhost.')
      return
    }
    setLocating(true)
    setLocationNotice('')
    setDevicePoint(undefined)
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const map = mapRef.current
      if (!map) return
      const point: Point = [coords.latitude, coords.longitude]
      setLocating(false)
      const accuracy = Math.ceil(coords.accuracy)
      if (!Number.isFinite(accuracy) || accuracy > pinRadius) {
        const detail = Number.isFinite(accuracy) ? ` (±${scoreFormat.format(accuracy)} m)` : ''
        setLocationNotice(`La ubicación que reportó tu dispositivo es demasiado imprecisa${detail}. Elige tu parroquia y toca el mapa.`)
        return
      }
      if (!isInCanton(point)) {
        setLocationNotice(`El punto que reportó tu dispositivo cae fuera del cantón (±${scoreFormat.format(accuracy)} m). Si estás en Santo Domingo, elige tu parroquia y toca el mapa.`)
        return
      }
      setDevicePoint({ point, accuracy })
      setLocationNotice(`Precisión aproximada: ${scoreFormat.format(accuracy)} m.`)
      locateCallback.current(point)
    }, (error) => {
      if (!mapRef.current) return
      setLocating(false)
      setLocationNotice(error.code === error.PERMISSION_DENIED
        ? 'Activa el permiso de ubicación en tu navegador.'
        : 'No se pudo obtener una ubicación. Intenta de nuevo o elige tu parroquia en el mapa.')
    }, { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 })
  }

  useEffect(() => {
    if (!container.current) return

    const map = L.map(container.current, {
      zoomControl: false,
      scrollWheelZoom: true,
      wheelDebounceTime: 40,
      wheelPxPerZoomLevel: 95,
      zoomAnimation: canAnimate(),
      fadeAnimation: true,
      markerZoomAnimation: true,
      minZoom: 8,
      maxZoom: 18,
    }).fitBounds(cantonBounds, { padding: [32, 32] })

    map.attributionControl.setPrefix(false)
    map.attributionControl.addAttribution(osmAttribution)
    map.attributionControl.addAttribution(
      '<a href="https://docs.overturemaps.org/attribution/">Overture Maps</a>',
    )
    if (foursquareRelease) {
      map.attributionControl.addAttribution(
        '<a href="https://docs.foursquare.com/data-products/docs/access-fsq-os-places">Foursquare OS Places</a>',
      )
    }
    map.attributionControl.addAttribution(
      'Límite: <a href="https://sgrportal.gestionderiesgos.gob.ec/server/rest/services/0_GDB_MIN_PUB/LIMITE_CANTONAL/FeatureServer/0">SNGR</a>',
    )

    L.geoJSON(canton, {
      interactive: false,
      style: { color: '#3b5c52', fillColor: '#98aaa1', fillOpacity: 0.18, weight: 1.75 },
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
    return () => {
      tiles.off().remove()
    }
  }, [online])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const animate = canAnimate()
    const options = { padding: [32, 32] as L.PointTuple, maxZoom: 14, animate, duration: 0.45 }
    if (!parish) {
      map.fitBounds(cantonBounds, options)
      return
    }

    const outline = L.geoJSON(parish, {
      interactive: false,
      style: { color: '#1e567a', fill: false, weight: 2, dashArray: '5 4' },
    }).addTo(map)
    map.fitBounds(outline.getBounds(), options)
    return () => {
      outline.remove()
    }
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

      layer
        .bindTooltip(zone.name, { sticky: true, direction: 'top', offset: [0, -10] })
        .on('click', () => onSelect(zone.id))
      rectangles.set(zone.id, layer)
    }

    return () => {
      overlays.remove()
    }
  }, [zones, onSelect, pickingPoint])

  useEffect(() => {
    for (const zone of zones) {
      const selected = zone.id === selectedId
      const { level, score, limitedEvidence } = evaluate(zone, category)
      const rectangle = cells.current.get(zone.id)
      if (!rectangle) continue

      rectangle.setStyle({
        color: selected ? '#0f5f49' : level.color,
        fillColor: level.fill,
        fillOpacity: selected ? 0.64 : limitedEvidence ? 0.3 : 0.48,
        weight: selected ? 2.8 : 1.25,
        dashArray: limitedEvidence ? '4 3' : undefined,
      })

      const tooltip = document.createElement('div')
      tooltip.style.display = 'inline-flex'
      tooltip.style.alignItems = 'center'
      tooltip.style.gap = '0.45rem'

      const nameNode = document.createElement('span')
      nameNode.textContent = zone.name
      tooltip.append(nameNode)

      if (score !== null) {
        const scoreNode = document.createElement('span')
        scoreNode.textContent = scoreFormat.format(score)
        scoreNode.style.color = level.color
        scoreNode.style.fontVariantNumeric = 'tabular-nums'
        scoreNode.style.fontWeight = '700'
        tooltip.append(scoreNode)
      }

      rectangle.setTooltipContent(tooltip)
      if (selected) rectangle.bringToFront()
    }
  }, [zones, category, selectedId, pickingPoint])

  useEffect(() => {
    if (!selectedId) return
    const rectangle = cells.current.get(selectedId)
    const map = mapRef.current
    if (!rectangle || !map) return
    const animate = canAnimate()
    if (map.getZoom() < 13) {
      map.setView(rectangle.getBounds().getCenter(), 14, { animate, duration: 0.45 })
    } else {
      map.panInside(rectangle.getBounds().getCenter(), { padding: [40, 40], animate, duration: 0.35 })
    }
  }, [selectedId])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !devicePoint) return
    const mark = L.circleMarker(devicePoint.point, {
      radius: 7, color: '#fff', weight: 2, fillColor: '#1662c7', fillOpacity: 1, interactive: false,
    }).addTo(map)
    map.stop().setView(devicePoint.point, Math.max(map.getZoom(), 15), { animate: false })
    return () => { mark.remove() }
  }, [devicePoint])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const marks = L.layerGroup().addTo(map)

    if (!pickingPoint) {
      const evidence = zones.find((zone) => zone.id === selectedId)?.evidence
      if (evidence) {
        L.circle(evidence.center, {
          radius: evidence.radius,
          color: pinColors[0],
          weight: 1.8,
          fill: false,
          interactive: false,
        }).addTo(marks)
      }
      return () => {
        marks.remove()
      }
    }

    pins.forEach((point, index) => {
      if (!point) return
      const color = pinColors[index]
      L.circle(point, {
        radius: pinRadius,
        color,
        weight: 2,
        dashArray: '4 6',
        fillOpacity: 0.1,
        interactive: false,
      }).addTo(marks)
      L.circleMarker(point, {
        radius: 7,
        color: '#fff',
        weight: 2.5,
        fillColor: color,
        fillOpacity: 1,
        interactive: false,
      }).addTo(marks)
    })
    return () => {
      marks.remove()
    }
  }, [pins, zones, selectedId, pickingPoint])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const pick = ({ latlng }: L.LeafletMouseEvent) => onMapPoint([latlng.lat, latlng.lng])
    map.on('click', pick)
    return () => {
      map.off('click', pick)
    }
  }, [onMapPoint])

  return (
    <div className={`map-shell relative isolate overflow-hidden${pickingPoint ? ' picking-point' : ''}`}>
      <div
        ref={container}
        className="absolute inset-0"
        role="region"
        aria-label="Mapa interactivo del cantón Santo Domingo"
      />

      {/* Floating Apple-Maps-style Liquid Glass Controls */}
      <div className="map-tools-anchor motion-map-overlay absolute top-3.5 right-3.5 z-[500] flex flex-col items-end gap-2">
        <div className="map-glass-group" role="group" aria-label="Control de acercamiento">
          <button
            type="button"
            className="map-tool-btn motion-pressable"
            aria-label="Acercar mapa"
            title="Acercar"
            onClick={() => mapRef.current?.zoomIn()}
          >
            <Plus size={17} strokeWidth={2.1} aria-hidden="true" />
          </button>
          <span className="map-glass-divider" aria-hidden="true" />
          <button
            type="button"
            className="map-tool-btn motion-pressable"
            aria-label="Alejar mapa"
            title="Alejar"
            onClick={() => mapRef.current?.zoomOut()}
          >
            <Minus size={17} strokeWidth={2.1} aria-hidden="true" />
          </button>
        </div>

        <div className="map-glass-group" role="group" aria-label="Atajos de vista">
          <button
            type="button"
            className="map-tool-btn motion-pressable"
            aria-label="Ver cantón completo"
            title="Ver cantón completo"
            onClick={() =>
              mapRef.current?.stop().fitBounds(cantonBounds, {
                padding: [32, 32],
                animate: canAnimate(),
                duration: 0.45,
              })
            }
          >
            <LocateFixed size={16} strokeWidth={2} aria-hidden="true" />
          </button>
          <span className="map-glass-divider" aria-hidden="true" />
          <button
            type="button"
            className="map-tool-btn motion-pressable"
            aria-label="Acercar a la ciudad"
            title="Acercar a la ciudad"
            onClick={() =>
              mapRef.current?.stop().setView(cityCenter, 14, {
                animate: canAnimate(),
                duration: 0.45,
              })
            }
          >
            <Building2 size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <button type="button" aria-label="Usar mi ubicación" title="Usar mi ubicación"
          className="map-location-button map-center-action motion-pressable" disabled={locating}
          onClick={locate}>
          <Navigation size={15} aria-hidden="true" />
          {locating ? 'Localizando…' : 'Usar mi ubicación'}
        </button>
        {locationNotice && <p className="map-location-status" role="status">{locationNotice}</p>}

        {pickingPoint && (
          <button
            type="button"
            className="map-center-action motion-pressable motion-notice"
            onClick={() => {
              const center = mapRef.current?.getCenter()
              if (center) onMapPoint([center.lat, center.lng])
            }}
          >
            <Crosshair size={14} aria-hidden="true" />
            Marcar centro
          </button>
        )}
      </div>

      {/* Floating Liquid Glass Legend Capsule */}
      <div
        className="map-legend map-legend-anchor motion-map-overlay absolute bottom-4 left-3.5 z-[500]"
        data-sheet-open={hideLegend}
      >
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[0.73rem] font-medium text-[var(--ink)]">
          {Object.values(levels).map((level) => (
            <span key={level.id} className="inline-flex items-center gap-1.5">
              <span
                className="legend-dot"
                style={{ backgroundColor: level.fill, borderColor: level.color }}
              />
              {level.label}
            </span>
          ))}
        </div>
        {caption && (
          <p className="mt-1 text-[0.7rem] text-[var(--ink-secondary)] tabular-nums">{caption}</p>
        )}
        <p className="mt-0.5 text-[0.68rem] text-[var(--ink-tertiary)]">
          Borde discontinuo: evidencia limitada
        </p>
      </div>

      {(!online || tilesFailed) && (
        <p className="map-notice map-notice-anchor motion-notice absolute top-14 left-3.5 z-[500] text-xs">
          <WifiOff size={13} aria-hidden="true" />
          Mapa de calles no disponible
        </p>
      )}
    </div>
  )
}
