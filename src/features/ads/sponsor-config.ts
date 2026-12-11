export type SponsorMediaType = 'auto' | 'image' | 'video' | 'none'

export interface Sponsor {
  id: string
  name: string
  category: string
  tagline: string
  description: string
  cta: string
  url?: string
  phone?: string
  promo?: string
  mediaType: SponsorMediaType
  imageUrl?: string
  videoUrl?: string
  mediaAlt: string
  durationSec?: number
}

export interface SponsorNetworkConfig {
  enabled: boolean
  rotateMs: number
  feedUrl?: string
  campaigns: Sponsor[]
}

function cleanText(value: string | undefined) {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

function safeHref(value: string | undefined) {
  const trimmed = cleanText(value)
  if (!trimmed) return undefined
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : undefined
  } catch {
    return undefined
  }
}

const baseUrl = import.meta.env.BASE_URL ?? '/'

function localAsset(path: string) {
  return `${baseUrl}${path.replace(/^\/+/, '')}`
}

function safeMediaUrl(value: string | undefined) {
  const trimmed = cleanText(value)
  if (!trimmed) return undefined
  if (trimmed.startsWith('/')) return localAsset(trimmed)
  return safeHref(trimmed)
}

function parseMediaType(value: string | undefined): SponsorMediaType {
  const normalized = value?.trim().toLowerCase()
  if (normalized === 'image' || normalized === 'video' || normalized === 'none') {
    return normalized
  }
  return 'auto'
}

function parseEnabled(value: string | undefined) {
  const normalized = value?.trim().toLowerCase()
  if (normalized === 'false' || normalized === '0' || normalized === 'off') return false
  return true
}

function parseRotateMs(value: string | undefined) {
  const numeric = Number(value)
  if (!Number.isFinite(numeric) || numeric < 3000) return 9000
  return Math.min(numeric, 60_000)
}

export const defaultCampaigns: Sponsor[] = [
  {
    id: 'puntocaja-ec',
    name: 'PuntoCaja EC',
    category: 'Software POS · SRI',
    tagline: 'Facturación electrónica en 3 segundos',
    description: 'Cobra desde celular o tablet, controla inventario y emite comprobantes SRI desde $9,90/mes.',
    cta: 'Ver plan emprendedor',
    phone: '+593 99 412 8801',
    promo: '14 días sin costo y configuración inicial incluida en Santo Domingo.',
    mediaType: 'video',
    imageUrl: localAsset('ads/ad-pos.jpg'),
    mediaAlt: 'Punto de venta moderno en mostrador de cafetería',
    durationSec: 9,
  },
  {
    id: 'inmoplaza-sd',
    name: 'InmoPlaza Santo Domingo',
    category: 'Locales comerciales',
    tagline: 'Av. Quito y Tsáchila · Entrega inmediata',
    description: 'Locales esquineros desde 38 m² con vitrina amplia, parqueadero y alto tránsito peatonal.',
    cta: 'Ver disponibilidad',
    phone: '+593 98 730 4412',
    promo: 'Primer mes con 25% de descuento en contratos anuales para nuevos comercios.',
    mediaType: 'image',
    imageUrl: localAsset('ads/ad-local.jpg'),
    mediaAlt: 'Local comercial esquinero amplio y luminoso en avenida principal',
  },
  {
    id: 'distribuidora-tsachila',
    name: 'Distribuidora La Tsáchila',
    category: 'Abastecimiento mayorista',
    tagline: 'Entrega en 24 h en todo el cantón',
    description: 'Precios directos de fábrica en abarrotes, bebidas y limpieza para tiendas de barrio y minimarkets.',
    cta: 'Ver catálogo mayorista',
    phone: '+593 99 205 6190',
    promo: 'Envío sin recargo en tu primer pedido mayorista desde $150.',
    mediaType: 'image',
    imageUrl: localAsset('ads/ad-abastos.jpg'),
    mediaAlt: 'Perchas abastecidas con productos de consumo masivo y alimentos frescos',
  },
  {
    id: 'friocentro-industrial',
    name: 'FríoCentro Industrial',
    category: 'Equipamiento comercial',
    tagline: 'Vitrinas refrigeradas y acero inoxidable',
    description: 'Equipa tu panadería, restaurante o farmacia con garantía de 2 años y soporte técnico local.',
    cta: 'Ver equipos y cuotas',
    phone: '+593 98 511 3048',
    promo: 'Instalación técnica incluida dentro del perímetro urbano de Santo Domingo.',
    mediaType: 'video',
    imageUrl: localAsset('ads/ad-vitrinas.jpg'),
    mediaAlt: 'Vitrina refrigerada comercial de acero inoxidable y vidrio panorámico',
    durationSec: 9,
  },
  {
    id: 'coop-progreso-sd',
    name: 'Progreso Emprende SD',
    category: 'Crédito productivo',
    tagline: 'Aprobación comercial en 48 horas',
    description: 'Financia inventario inicial, maquinaria y adecuación de tu negocio con cuotas mensuales flexibles.',
    cta: 'Conocer requisitos',
    phone: '+593 99 884 1270',
    promo: 'Asesoría financiera gratuita para apertura de primer local comercial.',
    mediaType: 'image',
    imageUrl: localAsset('ads/ad-credito.jpg'),
    mediaAlt: 'Emprendedora local organizando vitrina de panadería artesanal',
  },
]

function envFeaturedCampaign(env: Record<string, string | undefined>): Sponsor | null {
  const name = cleanText(env.VITE_SPONSOR_NAME)
  const imageUrl = safeMediaUrl(env.VITE_SPONSOR_IMAGE_URL)
  const videoUrl = safeMediaUrl(env.VITE_SPONSOR_VIDEO_URL)
  const url = safeHref(env.VITE_SPONSOR_URL)

  // Only prepend a custom env campaign when the developer explicitly sets one
  if (!name && !imageUrl && !videoUrl && !url) return null

  const resolvedName = name ?? 'Comercio Destacado SD'
  return {
    id: 'env-featured',
    name: resolvedName,
    category: cleanText(env.VITE_SPONSOR_CATEGORY) ?? 'Anunciante destacado',
    tagline: cleanText(env.VITE_SPONSOR_TAGLINE) ?? 'Oferta activa en Santo Domingo',
    description:
      cleanText(env.VITE_SPONSOR_DESCRIPTION) ??
      'Promoción exclusiva para comercios y emprendedores del cantón.',
    cta: cleanText(env.VITE_SPONSOR_CTA) ?? 'Visitar anunciante',
    url,
    phone: cleanText(env.VITE_SPONSOR_PHONE),
    promo: cleanText(env.VITE_SPONSOR_PROMO),
    mediaType: parseMediaType(env.VITE_SPONSOR_MEDIA_TYPE),
    imageUrl: imageUrl ?? localAsset('ads/ad-pos.jpg'),
    videoUrl,
    mediaAlt: cleanText(env.VITE_SPONSOR_MEDIA_ALT) ?? `Anuncio de ${resolvedName}`,
    durationSec: 9,
  }
}

export function loadSponsorConfig(
  env: Record<string, string | undefined> = import.meta.env,
): SponsorNetworkConfig {
  const featured = envFeaturedCampaign(env)
  const campaigns = featured ? [featured, ...defaultCampaigns] : defaultCampaigns

  return {
    enabled: parseEnabled(env.VITE_SPONSOR_ENABLED),
    rotateMs: parseRotateMs(env.VITE_SPONSOR_ROTATE_MS),
    feedUrl: safeHref(env.VITE_SPONSOR_FEED_URL),
    campaigns,
  }
}

export function normalizeRemoteCampaigns(raw: unknown): Sponsor[] {
  if (!Array.isArray(raw)) return []
  const valid: Sponsor[] = []

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const record = item as Record<string, unknown>
    const name = typeof record.name === 'string' ? cleanText(record.name) : undefined
    const description =
      typeof record.description === 'string' ? cleanText(record.description) : undefined
    if (!name || !description) continue

    valid.push({
      id: typeof record.id === 'string' && record.id.trim() ? record.id.trim() : `ad-${valid.length + 1}`,
      name,
      category: typeof record.category === 'string' && record.category.trim() ? record.category.trim() : 'Anunciante local',
      tagline: typeof record.tagline === 'string' && record.tagline.trim() ? record.tagline.trim() : name,
      description,
      cta: typeof record.cta === 'string' && record.cta.trim() ? record.cta.trim() : 'Ver promoción',
      url: typeof record.url === 'string' ? safeHref(record.url) : undefined,
      phone: typeof record.phone === 'string' ? cleanText(record.phone) : undefined,
      promo: typeof record.promo === 'string' ? cleanText(record.promo) : undefined,
      mediaType: typeof record.mediaType === 'string' ? parseMediaType(record.mediaType) : 'auto',
      imageUrl: typeof record.imageUrl === 'string' ? safeMediaUrl(record.imageUrl) : undefined,
      videoUrl: typeof record.videoUrl === 'string' ? safeMediaUrl(record.videoUrl) : undefined,
      mediaAlt: typeof record.mediaAlt === 'string' && record.mediaAlt.trim() ? record.mediaAlt.trim() : `Anuncio de ${name}`,
      durationSec: typeof record.durationSec === 'number' && record.durationSec > 0 ? record.durationSec : 9,
    })
  }

  return valid
}

export const sponsorConfig = loadSponsorConfig()
