import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  Calculator,
  Car,
  ChevronDown,
  Coffee,
  Coins,
  Compass,
  Croissant,
  Hammer,
  Info,
  MapPin,
  MapPinPlus,
  Pill,
  Radar,
  RefreshCw,
  ScanLine,
  Scissors,
  Shirt,
  ShoppingBag,
  UserRound,
  Utensils,
  WifiOff,
} from 'lucide-react'
import { AccountPanel } from '../features/accounts/AccountPanel'
import type { SavedItem } from '../features/accounts/library'
import { FREE_INITIAL_CREDITS, type CreditPack } from '../features/accounts/PlansPanel'
import { useAccount } from '../features/accounts/useAccount'
import { FieldSurvey } from '../features/field/FieldSurvey'
import { AdSenseCard, adSenseEnabled } from '../features/ads/AdSenseCard'
import { SponsorCard, SponsorOfferModalContent, type Sponsor } from '../features/ads/SponsorCard'
import { useSponsors } from '../features/ads/useSponsors'
import { InstallButton } from '../features/pwa/InstallButton'
import { analysisRadius, analyzePoint, unobservedCell } from '../features/radar/engine'
import { isInCanton, isInParish, parishes } from '../features/radar/geography'
import { InfoPanel } from '../features/radar/InfoPanel'
import { MobileSheet, type SheetDetent } from '../features/radar/MobileSheet'
import {
  categories,
  evaluate,
  scoreFormat,
  zoneCenter,
  type CategoryId,
  type Point,
  type Zone,
} from '../features/radar/model'
import { PinComparison, type PinIndex } from '../features/radar/PinComparison'
import { useZones } from '../features/radar/useZones'
import { ParishOptions, ZoneDetails } from '../features/radar/ZoneDetails'
import { ZoneMap } from '../features/radar/ZoneMap'
import { ReportLoader, ReportPanel } from '../features/reports/ReportPanel'
import type { ZoneReport } from '../features/reports/model'
import { ViabilityCalculator } from '../features/viability/ViabilityCalculator'
import { ToolDialog } from './ToolDialog'

type NavSection = 'business' | 'zone' | 'comparison' | 'info'
type ToolView =
  | { kind: 'account' }
  | { kind: 'calculator' }
  | { kind: 'field' }
  | { kind: 'new-report'; zone: Zone; category: CategoryId }
  | { kind: 'saved-report'; report: ZoneReport }
  | { kind: 'sponsor'; sponsor: Sponsor }

const categoryIcons: Record<CategoryId, ReactNode> = {
  grocery: <ShoppingBag size={14} aria-hidden="true" />,
  pharmacy: <Pill size={14} aria-hidden="true" />,
  restaurant: <Utensils size={14} aria-hidden="true" />,
  bakery: <Croissant size={14} aria-hidden="true" />,
  cafe: <Coffee size={14} aria-hidden="true" />,
  hardware: <Hammer size={14} aria-hidden="true" />,
  beauty: <Scissors size={14} aria-hidden="true" />,
  clothing: <Shirt size={14} aria-hidden="true" />,
  autoparts: <Car size={14} aria-hidden="true" />,
}

const navItems: { id: NavSection; label: string; icon: ReactNode }[] = [
  { id: 'business', label: 'Negocios', icon: <Compass size={16} aria-hidden="true" /> },
  { id: 'zone', label: 'Zonas', icon: <ScanLine size={16} aria-hidden="true" /> },
  { id: 'comparison', label: 'Comparar', icon: <MapPin size={16} aria-hidden="true" /> },
  { id: 'info', label: 'Índice', icon: <Info size={16} aria-hidden="true" /> },
]

function useIsDesktop() {
  const [desktop, setDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 64rem)').matches : true,
  )

  useEffect(() => {
    const media = window.matchMedia('(min-width: 64rem)')
    const update = () => setDesktop(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  return desktop
}

export function App() {
  const isDesktop = useIsDesktop()
  const [category, setCategory] = useState<CategoryId>('grocery')
  const [nav, setNav] = useState<NavSection>('business')
  const [selectedId, setSelectedId] = useState('')
  const [parishId, setParishId] = useState('')
  const [unobserved, setUnobserved] = useState<Zone>()
  const [online, setOnline] = useState(navigator.onLine)
  const [pins, setPins] = useState<[Point | null, Point | null]>([null, null])
  const [activePin, setActivePin] = useState<PinIndex>(0)
  const [pinError, setPinError] = useState('')
  const [sheetDetent, setSheetDetent] = useState<SheetDetent>('peek')
  const [tool, setTool] = useState<ToolView>()
  const [adDismissed, setAdDismissed] = useState(false)
  const [credits, setCredits] = useState<number>(() => {
    try {
      const raw = window.localStorage.getItem('radar-sd-credits')
      const parsed = raw === null ? NaN : Number(raw)
      return Number.isInteger(parsed) && parsed >= 0 ? parsed : FREE_INITIAL_CREDITS
    } catch {
      return FREE_INITIAL_CREDITS
    }
  })
  const [adFree, setAdFree] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('radar-sd-adfree') === '1'
    } catch {
      return false
    }
  })
  const [unlockedZones, setUnlockedZones] = useState<Set<string>>(() => {
    try {
      const raw = window.sessionStorage.getItem('radar-sd-unlocked')
      const list = raw ? (JSON.parse(raw) as unknown) : []
      return new Set(Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string') : [])
    } catch {
      return new Set()
    }
  })
  const account = useAccount()

  const persistCredits = useCallback((next: number) => {
    setCredits(next)
    try {
      window.localStorage.setItem('radar-sd-credits', String(next))
    } catch {
      /* ignore storage restrictions */
    }
  }, [])

  const unlockZoneId = useCallback(
    (id: string) => {
      setUnlockedZones((previous) => {
        if (previous.has(id)) return previous
        const next = new Set(previous)
        next.add(id)
        try {
          window.sessionStorage.setItem('radar-sd-unlocked', JSON.stringify(Array.from(next)))
        } catch {
          /* ignore storage restrictions */
        }
        return next
      })
    },
    [],
  )

  const consumeCreditForZone = useCallback(
    (id: string) => {
      if (!id) return true
      if (unlockedZones.has(id)) return true
      if (credits <= 0) return false
      persistCredits(credits - 1)
      unlockZoneId(id)
      return true
    },
    [credits, persistCredits, unlockedZones, unlockZoneId],
  )

  const buyPack = useCallback(
    (pack: CreditPack) => {
      const shouldUnlockSelected = Boolean(selectedId && !unlockedZones.has(selectedId))
      const nextCredits = credits + pack.credits - (shouldUnlockSelected ? 1 : 0)
      persistCredits(Math.max(0, nextCredits))
      if (shouldUnlockSelected && selectedId) {
        unlockZoneId(selectedId)
      }
      if (pack.adFree) {
        setAdFree(true)
        try {
          window.localStorage.setItem('radar-sd-adfree', '1')
        } catch {
          /* ignore storage restrictions */
        }
      }
    },
    [credits, persistCredits, selectedId, unlockedZones, unlockZoneId],
  )

  const resetFreeMode = useCallback(() => {
    setAdFree(false)
    setAdDismissed(false)
    if (credits < FREE_INITIAL_CREDITS) persistCredits(FREE_INITIAL_CREDITS)
    try {
      window.localStorage.setItem('radar-sd-adfree', '0')
    } catch {
      /* ignore storage restrictions */
    }
  }, [credits, persistCredits])

  const dismissSponsor = useCallback(() => {
    setAdDismissed(true)
  }, [])

  const { zones, source, status, retry, refresh, fieldReports } = useZones(online)
  const sponsorNetwork = useSponsors(online)
  const parishCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of parishes) {
      counts.set(item.properties.dpa_parroq, 0)
    }
    for (const zone of zones) {
      const center = zoneCenter(zone)
      const owner = parishes.find((item) => isInParish(center, item))
      if (owner) {
        const key = owner.properties.dpa_parroq
        counts.set(key, (counts.get(key) ?? 0) + 1)
      }
    }
    return counts
  }, [zones])

  const parish = parishes.find((item) => item.properties.dpa_parroq === parishId)
  const visibleZones = useMemo(
    () => (parish ? zones.filter((zone) => isInParish(zoneCenter(zone), parish)) : zones),
    [parish, zones],
  )
  const mapZones = useMemo(
    () => (unobserved ? [...visibleZones, unobserved] : visibleZones),
    [visibleZones, unobserved],
  )
  const selected = mapZones.find((zone) => zone.id === selectedId)
  const scoredZones = useMemo(
    () => visibleZones.filter((zone) => evaluate(zone, category).score !== null).length,
    [visibleZones, category],
  )
  const comparing = nav === 'comparison'
  const activeNavIndex = navItems.findIndex((item) => item.id === nav)

  const switchSection = useCallback(
    (next: NavSection) => {
      setNav(next)
      if (next === 'info') {
        setSheetDetent('half')
      } else if (next === 'comparison') {
        setSheetDetent(pins.some(Boolean) ? 'half' : 'peek')
      } else if (selected) {
        setSheetDetent('half')
      } else {
        setSheetDetent('peek')
      }
    },
    [pins, selected],
  )

  const selectZone = useCallback(
    (id: string) => {
      setSelectedId(id)
      if (!id.startsWith('unobserved-')) setUnobserved(undefined)
      if (id) {
        consumeCreditForZone(id)
        setSheetDetent((current) => (current === 'peek' ? 'half' : current))
      }
    },
    [consumeCreditForZone],
  )

  const changeParish = useCallback(
    (nextParishId: string) => {
      setParishId(nextParishId)
      selectZone('')
    },
    [selectZone],
  )

  const handleMapPoint = useCallback(
    (point: Point) => {
      if (!comparing) {
        if (isInCanton(point) && (!parish || isInParish(point, parish))) {
          const cell = unobservedCell(point)
          setUnobserved(cell)
          selectZone(cell.id)
        }
        return
      }
      if (!isInCanton(point)) {
        setPinError('Marca un punto dentro del límite del cantón Santo Domingo.')
        setSheetDetent('half')
        return
      }
      if (credits <= 0) {
        setPinError('Sin consultas disponibles. Recarga un paquete para analizar nuevos puntos.')
        setTool({ kind: 'account' })
        return
      }
      persistCredits(credits - 1)
      setPinError('')
      const nextPins: [Point | null, Point | null] =
        activePin === 0 ? [point, pins[1]] : [pins[0], point]
      setPins(nextPins)
      if (activePin === 0 && pins[1] === null) {
        setActivePin(1)
      } else if (nextPins[0] && nextPins[1]) {
        setSheetDetent('half')
      }
    },
    [comparing, activePin, pins, parish, credits, persistCredits, selectZone],
  )

  const useDevicePoint = useCallback(
    (point: Point) => {
      if (comparing) {
        handleMapPoint(point)
        return
      }
      if (parish && !isInParish(point, parish)) setParishId('')
      const cell = unobservedCell(point)
      setUnobserved({
        ...analyzePoint(point, 'Mi ubicación'),
        id: 'unobserved-location',
        bounds: cell.bounds,
      })
      selectZone('unobserved-location')
      if (nav === 'info') setNav('business')
    },
    [comparing, handleMapPoint, nav, parish, selectZone],
  )

  function openReport(zone: Zone) {
    setTool({ kind: 'new-report', zone, category })
  }

  function openSaved(item: SavedItem) {
    if (item.kind === 'report') {
      setTool({ kind: 'saved-report', report: item.payload })
      return
    }
    const search = item.payload
    const existing = zones.find((zone) => zone.id === search.zoneId)
    setCategory(search.category)
    setParishId('')
    setNav('business')
    if (existing) {
      selectZone(existing.id)
    } else {
      const cell = unobservedCell(search.point)
      setUnobserved({ ...analyzePoint(search.point, search.name), id: cell.id, bounds: cell.bounds })
      selectZone(cell.id)
    }
    setTool(undefined)
  }

  const isSelectedLocked = Boolean(selected && !unlockedZones.has(selected.id))

  const utilities = (
    <div className="nav-utility-capsule" role="group" aria-label="Herramientas, consultas y cuenta">
      <button
        type="button"
        className="nav-credits-btn motion-pressable"
        data-tone={credits === 0 ? 'empty' : credits <= 1 ? 'low' : 'ok'}
        aria-label={`${credits} consultas disponibles. Abrir paquetes de consultas`}
        title={`${credits} consultas disponibles · Recargar`}
        onClick={() => setTool({ kind: 'account' })}
      >
        <Coins size={14} aria-hidden="true" />
        <span className="tabular-nums">{credits}</span>
      </button>
      <span className="nav-utility-divider" aria-hidden="true" />
      <button
        type="button"
        className="tool-icon motion-pressable"
        aria-label="Aportar desde el campo"
        title="Aportar desde el campo"
        aria-pressed={tool?.kind === 'field'}
        onClick={() => setTool({ kind: 'field' })}
      >
        <MapPinPlus size={15} aria-hidden="true" />
      </button>
      <span className="nav-utility-divider" aria-hidden="true" />
      <button
        type="button"
        className="tool-icon motion-pressable"
        aria-label="Calculadora de viabilidad"
        title="Calculadora de viabilidad"
        aria-pressed={tool?.kind === 'calculator'}
        onClick={() => setTool({ kind: 'calculator' })}
      >
        <Calculator size={15} aria-hidden="true" />
      </button>
      <span className="nav-utility-divider" aria-hidden="true" />
      <button
        type="button"
        className="tool-icon relative motion-pressable"
        aria-label={`Mi cuenta y consultas (${credits} disponibles)`}
        title={`Mi cuenta · ${credits} consultas`}
        aria-pressed={tool?.kind === 'account'}
        onClick={() => setTool({ kind: 'account' })}
      >
        <UserRound size={15} aria-hidden="true" />
        {adFree && (
          <span
            className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--level-high-fill)]"
            aria-hidden="true"
          />
        )}
      </button>
    </div>
  )

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  // Compute compact summary for Mobile Bottom Sheet's peek bar
  const selectedEval = selected ? evaluate(selected, category) : null
  const liveAds = adSenseEnabled()
  const showSponsor =
    !adFree && sponsorNetwork.enabled && sponsorNetwork.campaigns.length > 0 && !adDismissed
  const openSponsorOffer = useCallback((sponsor: Sponsor) => {
    setTool({ kind: 'sponsor', sponsor })
  }, [])
  const adForZone =
    !adFree &&
    liveAds &&
    online &&
    (nav === 'business' || nav === 'zone') &&
    selectedEval !== null &&
    selectedEval.score !== null &&
    !isSelectedLocked

  const peekSummary = useMemo(() => {
    if (nav === 'info') {
      return { title: 'Índice y fuentes de datos', meta: source === 'supabase' ? 'Publicado' : 'Local' }
    }
    if (nav === 'comparison') {
      const count = pins.filter(Boolean).length
      return {
        title: count === 0 ? `Toca el mapa · Ubicación ${activePin === 0 ? 'A' : 'B'}` : 'Comparar ubicaciones',
        meta: `${count} / 2 puntos`,
      }
    }
    if (selected && selectedEval) {
      if (isSelectedLocked) {
        return {
          title: selected.name,
          meta: 'Recargar consultas',
          level: 'medium' as const,
        }
      }
      return {
        title: selected.name,
        meta:
          selectedEval.score === null
            ? 'Sin datos'
            : `${scoreFormat.format(selectedEval.score)} · ${selectedEval.level.label}`,
        level: selectedEval.level.id,
      }
    }
    return {
      title: 'Toca una celda en el mapa',
      meta: `${visibleZones.length} celdas`,
    }
  }, [nav, source, pins, activePin, selected, selectedEval, visibleZones.length])

  const mapCaption = comparing
    ? `Toca el mapa para fijar ubicación ${activePin === 0 ? 'A' : 'B'}`
    : `${scoredZones} de ${visibleZones.length} celdas con índice · Radio local de ${analysisRadius} m`

  // Shared Sectioned Panel Content (used inside Desktop Aside OR Mobile Bottom Sheet)
  const panelContent = (
    <div key={nav} className="motion-panel-swap">
      {(nav === 'business' || nav === 'zone') && (
        <ZoneDetails
          zones={mapZones}
          totalZones={zones.length}
          zone={selected}
          category={category}
          inverse={nav === 'zone'}
          parishId={parishId}
          parishCounts={parishCounts}
          onParishChange={changeParish}
          onSelect={selectZone}
          onSelectCategory={setCategory}
          onReport={openReport}
          locked={isSelectedLocked}
          onOpenPacks={() => setTool({ kind: 'account' })}
        />
      )}
      {nav === 'comparison' && (
        <PinComparison
          pins={pins}
          active={activePin}
          category={category}
          pinError={pinError}
          onActivate={(index) => {
            setActivePin(index)
            setPinError('')
          }}
          onClear={() => {
            setPins([null, null])
            setActivePin(0)
            setPinError('')
          }}
          onReport={openReport}
        />
      )}
      {nav === 'info' && (
        <InfoPanel
          source={source}
          status={status}
          online={online}
          retry={retry}
          sponsors={showSponsor ? sponsorNetwork.campaigns : undefined}
          rotateMs={sponsorNetwork.rotateMs}
          onDismissSponsor={dismissSponsor}
          onOpenSponsor={openSponsorOffer}
          fieldReports={fieldReports}
        />
      )}
    </div>
  )

  return (
    <div className="app-shell">
      {/* ====================================================================
          Desktop iOS 27 Floating Liquid Glass Top Navbar (>= 1024px)
          ==================================================================== */}
      <header className="desktop-nav motion-nav">
        {/* Left: Brand & Live Status Pill */}
        <div className="flex items-center gap-2.5 justify-self-start">
          <a href="./" className="glass-pill-bar brand px-3 py-1.5 pr-4">
            <span className="brand-icon">
              <Radar size={17} strokeWidth={2.2} aria-hidden="true" />
            </span>
            <span>Radar SD</span>
            <span
              className={`status-dot ml-1 ${online && source === 'supabase' ? 'motion-live-dot' : ''}`}
              data-tone={!online ? 'offline' : 'online'}
              title={!online ? 'Sin conexión' : source === 'supabase' ? 'Datos publicados' : 'Catálogo local'}
              aria-hidden="true"
            />
          </a>
        </div>

        {/* Center: Iconic iOS 27 Liquid Glass 4-Tab Pill Bar */}
        <nav
          className="ios-nav-tabs justify-self-center"
          role="tablist"
          aria-label="Secciones principales"
          data-active={activeNavIndex}
        >
          <span className="ios-nav-thumb motion-tab-pill" aria-hidden="true" />
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              className="ios-nav-btn"
              aria-selected={nav === item.id}
              onClick={() => switchSection(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        {/* Right: Parish Selector, Install & Tools (Calculator / Account) */}
        <div className="flex items-center gap-2 justify-self-end">
          {!online && (
            <span className="glass-pill-bar px-3 py-1.5 text-xs font-semibold text-[var(--level-low)]">
              <WifiOff size={13} className="mr-1.5" aria-hidden="true" />
              Sin conexión
            </span>
          )}
          <div className="w-44">
            <label className="sr-only" htmlFor="parish-desktop">
              Parroquia
            </label>
            <div className="select-wrap">
              <select
                id="parish-desktop"
                className="control-select control-select-pill"
                value={parishId}
                onChange={(event) => changeParish(event.target.value)}
              >
                <ParishOptions
                  parishCounts={parishCounts}
                  totalZones={zones.length}
                  allLabel="Cantón completo"
                />
              </select>
              <ChevronDown size={14} className="select-chevron" aria-hidden="true" />
            </div>
          </div>
          <InstallButton />
          {utilities}
        </div>
      </header>

      {/* ====================================================================
          Mobile Floating Top Header + Single-Row Category Strip (< 1024px)
          ==================================================================== */}
      <div className="mobile-top-chrome motion-nav">
        <div className="mobile-top-row">
          <a href="./" className="brand text-[0.92rem]">
            <span className="brand-icon h-7 w-7 rounded-[9px]">
              <Radar size={15} strokeWidth={2.2} aria-hidden="true" />
            </span>
            <span className="hidden xs:inline sm:inline">Radar SD</span>
            {!online && <WifiOff size={13} className="text-[var(--level-low)]" aria-label="Sin conexión" />}
          </a>

          <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
            <div className="min-w-0 flex-1 max-w-[11rem]">
              <label className="sr-only" htmlFor="parish-mobile">
                Parroquia
              </label>
              <div className="select-wrap">
                <select
                  id="parish-mobile"
                  className="control-select control-select-pill"
                  value={parishId}
                  onChange={(event) => changeParish(event.target.value)}
                >
                  <ParishOptions
                    parishCounts={parishCounts}
                    totalZones={zones.length}
                    allLabel="Todo el cantón"
                  />
                </select>
                <ChevronDown size={13} className="select-chevron" aria-hidden="true" />
              </div>
            </div>
            <InstallButton />
            {utilities}
          </div>
        </div>

        <div
          className="mobile-category-strip no-scrollbar"
          role="group"
          aria-label="Tipo de negocio en el mapa"
        >
          {categories.map((item) => (
            <button
              key={item.id}
              type="button"
              className="category-pill motion-pressable"
              aria-pressed={category === item.id}
              onClick={() => setCategory(item.id)}
            >
              {categoryIcons[item.id]}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ====================================================================
          Main Spatial Workspace: Left Full-Height Map | Right Sectioned Aside
          ==================================================================== */}
      <main className="workspace">
        <section
          className="map-stage motion-map-section"
          aria-label="Mapa de oportunidades comerciales"
        >
          {/* Desktop Floating Category Pills inside Map Top-Left */}
          <div
            className="floating-categories no-scrollbar motion-map-overlay"
            role="group"
            aria-label="Tipo de negocio en el mapa"
          >
            {categories.map((item) => (
              <button
                key={item.id}
                type="button"
                className="category-pill motion-pressable"
                aria-pressed={category === item.id}
                onClick={() => setCategory(item.id)}
              >
                {categoryIcons[item.id]}
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          <ZoneMap
            zones={mapZones}
            parish={parish}
            category={category}
            selectedId={selected?.id}
            onSelect={selectZone}
            online={online}
            pickingPoint={comparing}
            onMapPoint={handleMapPoint}
            onLocate={useDevicePoint}
            pins={pins}
            hideLegend={sheetDetent !== 'peek' || showSponsor}
            caption={mapCaption}
          />
        </section>

        {/* Desktop Right Sectioned Liquid Glass Aside */}
        {isDesktop && (
          <aside className="desktop-aside motion-aside-section" aria-label="Inspector de sección">
            <div className="aside-card">
              <div className="ios-scroll flex-1 p-4.5">
                {panelContent}
                {adForZone && <AdSenseCard />}
              </div>

              {/* Pinned Commercial Ad & Status Footer inside Desktop Aside */}
              {nav !== 'info' && (showSponsor || (online && status === 'unavailable')) && (
                <div className="shrink-0 border-t border-[var(--hairline)] bg-[rgba(255,255,255,0.52)] p-3">
                  {online && status === 'unavailable' && (
                    <div className="mb-2.5 flex items-center justify-between gap-2 text-xs" role="status">
                      <span className="muted">Sin conexión a Supabase</span>
                      <button type="button" className="retry-btn motion-pressable" onClick={retry}>
                        <RefreshCw size={12} aria-hidden="true" />
                        Reintentar
                      </button>
                    </div>
                  )}
                  {showSponsor && (
                    <SponsorCard
                      campaigns={sponsorNetwork.campaigns}
                      rotateMs={sponsorNetwork.rotateMs}
                      onDismiss={dismissSponsor}
                      onOpenOffer={openSponsorOffer}
                      compact
                    />
                  )}
                </div>
              )}
            </div>
          </aside>
        )}
      </main>

      {/* Mobile Floating Commercial Ad (immediately visible above collapsed sheet) */}
      {!isDesktop && showSponsor && sheetDetent === 'peek' && nav !== 'info' && (
        <div className="mobile-floating-ad motion-map-overlay">
          <SponsorCard
            campaigns={sponsorNetwork.campaigns}
            rotateMs={sponsorNetwork.rotateMs}
            onDismiss={dismissSponsor}
            onOpenOffer={openSponsorOffer}
            compact
          />
        </div>
      )}

      {/* ====================================================================
          Mobile Draggable iOS Bottom Sheet (< 1024px)
          ==================================================================== */}
      {!isDesktop && (
        <MobileSheet
          detent={sheetDetent}
          onDetentChange={setSheetDetent}
          peekTitle={peekSummary.title}
          peekMeta={peekSummary.meta}
          peekLevel={peekSummary.level}
        >
          {panelContent}
          {adForZone && sheetDetent !== 'peek' && <AdSenseCard />}
          {showSponsor && sheetDetent !== 'peek' && nav !== 'info' && (
            <div className="mt-4">
              <SponsorCard
                campaigns={sponsorNetwork.campaigns}
                rotateMs={sponsorNetwork.rotateMs}
                onDismiss={dismissSponsor}
                onOpenOffer={openSponsorOffer}
              />
            </div>
          )}
        </MobileSheet>
      )}

      {/* ====================================================================
          Mobile Floating iOS 27 Liquid Glass Bottom Tab Bar (< 1024px)
          ==================================================================== */}
      <nav className="mobile-tabbar motion-tabbar" aria-label="Navegación principal">
        <div
          className="mobile-tabbar-grid"
          role="tablist"
          data-active={activeNavIndex}
        >
          <span className="mobile-tabbar-thumb motion-tab-pill" aria-hidden="true" />
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              className="mobile-tab-btn"
              aria-selected={nav === item.id}
              onClick={() => switchSection(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* ====================================================================
          iOS 27 Liquid Glass Tool Dialog (Calculator, Account, Reports)
          ==================================================================== */}
      {tool && (
        <ToolDialog
          title={
            tool.kind === 'account'
              ? 'Mi cuenta y consultas'
              : tool.kind === 'calculator'
                ? 'Calculadora de viabilidad'
                : tool.kind === 'sponsor'
                  ? tool.sponsor.name
                  : tool.kind === 'field'
                    ? 'Aportar desde el campo'
                    : 'Informe de zona'
          }
          wide={tool.kind === 'account'}
          onClose={() => setTool(undefined)}
        >
          {tool.kind === 'account' && (
            <AccountPanel
              account={account}
              credits={credits}
              adFree={adFree}
              onBuyPack={buyPack}
              onResetFree={resetFreeMode}
              onOpen={openSaved}
            />
          )}
          {tool.kind === 'calculator' && <ViabilityCalculator />}
          {tool.kind === 'sponsor' && <SponsorOfferModalContent sponsor={tool.sponsor} />}
          {tool.kind === 'field' && (
            <FieldSurvey
              account={account}
              online={online}
              onSaved={refresh}
              onOpenAccount={() => setTool({ kind: 'account' })}
            />
          )}
          {tool.kind === 'new-report' && (
            <ReportLoader
              zone={tool.zone}
              category={tool.category}
              account={account}
              onOpenSaved={openSaved}
            />
          )}
          {tool.kind === 'saved-report' && (
            <ReportPanel
              key={tool.report.createdAt}
              initial={tool.report}
              account={account}
              onOpenSaved={openSaved}
            />
          )}
        </ToolDialog>
      )}
    </div>
  )
}
