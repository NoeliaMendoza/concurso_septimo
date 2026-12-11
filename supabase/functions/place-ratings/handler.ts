// Consulta bajo demanda las calificaciones de Google de la competencia cercana.
// No guarda ningún dato de Google: solo responde al navegador que lo pidió.

const placeTypes: Record<string, string[]> = {
  grocery: ['grocery_store', 'supermarket', 'convenience_store'],
  pharmacy: ['pharmacy', 'drugstore'],
  restaurant: ['restaurant'],
  bakery: ['bakery'],
  cafe: ['cafe', 'coffee_shop'],
  hardware: ['hardware_store'],
  beauty: ['beauty_salon', 'hair_salon', 'barber_shop', 'nail_salon'],
  clothing: ['clothing_store', 'shoe_store'],
  autoparts: ['auto_parts_store'],
}

// Extensión del cantón Santo Domingo (DPA 2301), igual que en los extractores.
const SOUTH = -0.701, WEST = -79.549, NORTH = 0.019, EAST = -78.745
const RADIUS = 500
const FIELD_MASK = 'places.id,places.displayName,places.rating,places.userRatingCount,places.googleMapsUri,places.businessStatus'

type Query = { latitude: number; longitude: number; category: string }

function readQuery(input: unknown): Query | null {
  if (typeof input !== 'object' || input === null) return null
  const { latitude, longitude, category } = input as Partial<Query>
  if (typeof latitude !== 'number' || typeof longitude !== 'number' || typeof category !== 'string') return null
  if (!(latitude >= SOUTH && latitude <= NORTH && longitude >= WEST && longitude <= EAST)) return null
  if (!Object.hasOwn(placeTypes, category)) return null
  return { latitude, longitude, category }
}

interface GooglePlace {
  id?: string
  displayName?: { text?: string }
  rating?: number
  userRatingCount?: number
  googleMapsUri?: string
  businessStatus?: string
}

export async function handlePlacesRequest(
  request: Request,
  env: (name: string) => string | undefined,
  fetcher: typeof fetch = fetch,
) {
  const origin = request.headers.get('Origin')
  const allowedOrigins = env('RADAR_ALLOWED_ORIGINS')?.split(',').map((item) => item.trim()).filter(Boolean)
  const headers = {
    'Access-Control-Allow-Origin': allowedOrigins?.length ? origin ?? '' : '*',
    'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Cache-Control': 'no-store',
    'Vary': 'Origin',
  }
  const reply = (body: unknown, status = 200) => Response.json(body, { status, headers })
  if (origin && allowedOrigins?.length && !allowedOrigins.includes(origin)) {
    return Response.json({ error: 'Origen no permitido.' }, { status: 403 })
  }
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (request.method !== 'POST') return reply({ error: 'Método no permitido.' }, 405)

  const url = env('SUPABASE_URL')
  const adminKey = env('SUPABASE_SERVICE_ROLE_KEY')
  const apiKey = env('GOOGLE_PLACES_API_KEY')
  const dailyLimit = Number(env('GOOGLE_PLACES_DAILY_LIMIT') || 30)
  if (!url || !adminKey || !apiKey) return reply({ error: 'Las calificaciones de Google aún no están configuradas.' }, 503)

  try {
    const raw = await request.text()
    if (raw.length > 512) return reply({ error: 'Solicitud demasiado grande.' }, 413)
    const query = readQuery(JSON.parse(raw))
    if (!query) return reply({ error: 'Ubicación o rubro inválidos.' }, 400)

    const quota = await fetcher(`${url}/rest/v1/rpc/claim_places_request`, {
      method: 'POST',
      headers: { apikey: adminKey, Authorization: `Bearer ${adminKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ daily_limit: Number.isInteger(dailyLimit) && dailyLimit > 0 ? dailyLimit : 30 }),
      signal: AbortSignal.timeout(5000),
    })
    if (!quota.ok) return reply({ error: 'El servicio de calificaciones no está disponible.' }, 503)
    if (await quota.json() !== true) {
      return reply({ error: 'Se alcanzó el límite diario de consultas a Google. Vuelve a intentarlo mañana.' }, 429)
    }

    const response = await fetcher('https://places.googleapis.com/v1/places:searchNearby', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey, 'X-Goog-FieldMask': FIELD_MASK },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        includedTypes: placeTypes[query.category],
        maxResultCount: 20,
        rankPreference: 'POPULARITY',
        languageCode: 'es',
        regionCode: 'EC',
        locationRestriction: {
          circle: { center: { latitude: query.latitude, longitude: query.longitude }, radius: RADIUS },
        },
      }),
    })
    if (!response.ok) return reply({ error: 'Google no respondió a la consulta.' }, 502)
    const { places = [] } = await response.json() as { places?: GooglePlace[] }

    const results = places
      .filter((place) => place.businessStatus !== 'CLOSED_PERMANENTLY' && place.displayName?.text)
      .map((place) => ({
        id: place.id ?? '',
        name: place.displayName?.text ?? '',
        rating: typeof place.rating === 'number' ? place.rating : null,
        reviews: typeof place.userRatingCount === 'number' ? place.userRatingCount : 0,
        mapsUri: place.googleMapsUri?.startsWith('https://') ? place.googleMapsUri : null,
        temporarilyClosed: place.businessStatus === 'CLOSED_TEMPORARILY',
      }))
    return reply({ radius: RADIUS, places: results })
  } catch (error) {
    if (error instanceof SyntaxError) return reply({ error: 'No se pudo interpretar la solicitud.' }, 400)
    return reply({ error: 'El servicio de calificaciones no está disponible.' }, 503)
  }
}
