const rubros = ['grocery', 'pharmacy', 'restaurant', 'bakery', 'cafe', 'hardware', 'beauty', 'clothing', 'autoparts']
const evidenceOptions = ['unknown', 'limited', 'catalog', 'published']
const whole = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 2 })

type Facts = {
  category: string
  evidence: string
  score: number | null
  competitors: number | null
  demand: number | null
}

function readFacts(input: unknown): Facts | null {
  if (typeof input !== 'object' || input === null) return null
  const { category, evidence, score, competitors, demand } = input as Partial<Facts>
  const inRange = (value: unknown): value is number | null =>
    value === null || (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1_000_000)
  if (typeof category !== 'string' || !rubros.includes(category) ||
    typeof evidence !== 'string' || !evidenceOptions.includes(evidence) ||
    !inRange(score) || !inRange(competitors) || !inRange(demand) ||
    (score === null) !== (evidence === 'unknown') ||
    (competitors !== null && !Number.isInteger(competitors))) return null
  return { category, evidence, score, competitors, demand }
}

function evidencePhrases(facts: Facts) {
  const phrases = new Map<string, string>()
  if (facts.score === null) {
    phrases.set('missing', 'Los registros disponibles no permiten estimar un índice de oportunidad para este rubro.')
  } else {
    const level = facts.score >= 4 ? 'alto' : facts.score >= 2 ? 'medio' : 'bajo'
    phrases.set('score', `El índice preliminar es ${level} (${whole.format(facts.score)}).`)
  }
  if (facts.evidence === 'limited') {
    phrases.set('coverage', 'La evidencia del entorno es limitada. Conviene verificar los comercios y la afluencia en campo.')
  }
  if (facts.competitors !== null) {
    phrases.set('competition', `El catálogo registra ${whole.format(facts.competitors)} comercios del rubro en el área analizada.`)
  }
  if (facts.demand !== null) {
    phrases.set('demand', `La suma de pesos de los puntos de afluencia es ${whole.format(facts.demand)}.`)
  }
  return phrases
}

const fieldChecks = new Map([
  ['competition', 'Recorre la zona y confirma qué competidores del mismo rubro están abiertos.'],
  ['footTraffic', 'Observa el flujo de personas frente al local en horas y días distintos.'],
  ['access', 'Visita el local para comprobar la visibilidad, el acceso y la facilidad de abastecimiento.'],
])

function outputText(response: unknown) {
  const output = (response as { output?: { content?: { type: string; text?: string }[] }[] })?.output
  return output?.flatMap((item) => item.content ?? [])
    .find((item) => item.type === 'output_text')?.text
}

export async function handleReportRequest(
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

  const auth = request.headers.get('Authorization')
  if (!auth?.startsWith('Bearer ')) return reply({ error: 'Inicia sesión para usar la explicación.' }, 401)

  const url = env('SUPABASE_URL')
  const anonKey = env('SUPABASE_ANON_KEY')
  const adminKey = env('SUPABASE_SERVICE_ROLE_KEY')
  const apiKey = env('OPENAI_API_KEY')
  if (!url || !anonKey || !adminKey || !apiKey) return reply({ error: 'La explicación aún no está configurada.' }, 503)

  try {
    const raw = await request.text()
    if (raw.length > 1024) return reply({ error: 'Solicitud demasiado grande.' }, 413)
    const input = readFacts(JSON.parse(raw))
    if (!input) return reply({ error: 'Cifras del reporte inválidas.' }, 400)

    // El gateway delega aquí la verificación del token de usuario.
    const account = await fetcher(`${url}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: auth },
      signal: AbortSignal.timeout(5000),
    })
    if (!account.ok) return reply({ error: 'La sesión no es válida.' }, 401)
    const { id } = await account.json()
    if (typeof id !== 'string') return reply({ error: 'La sesión no es válida.' }, 401)

    const quota = await fetcher(`${url}/rest/v1/rpc/claim_report_ai_request`, {
      method: 'POST',
      headers: { apikey: adminKey, Authorization: `Bearer ${adminKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ request_owner: id }),
      signal: AbortSignal.timeout(5000),
    })
    if (!quota.ok) return reply({ error: 'El servicio de explicaciones no está disponible.' }, 503)
    if (await quota.json() !== true) return reply({ error: 'Alcanzaste el límite diario de explicaciones.' }, 429)

    const evidence = evidencePhrases(input)
    const output = await fetcher('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(18000),
      body: JSON.stringify({
        model: env('OPENAI_REPORT_MODEL') || 'gpt-5.4-mini',
        store: false,
        max_output_tokens: 250,
        instructions: 'Organiza una explicación breve para la visita a un local. Elige dos claves de evidencia distintas si existen; prioriza los datos insuficientes o la evidencia limitada. Elige también la verificación de campo que más ayude. Usa solo las opciones ofrecidas.',
        input: JSON.stringify({
          category: input.category,
          evidence: Object.fromEntries(evidence),
          fieldChecks: Object.fromEntries(fieldChecks),
        }),
        text: {
          format: {
            type: 'json_schema', name: 'radar_report', strict: true,
            schema: {
              type: 'object', additionalProperties: false, required: ['focus', 'support', 'check'],
              properties: {
                focus: { type: 'string', enum: [...evidence.keys()] },
                support: { type: 'string', enum: [...evidence.keys(), 'none'] },
                check: { type: 'string', enum: [...fieldChecks.keys()] },
              },
            },
          },
        },
      }),
    })
    if (!output.ok) return reply({ error: 'No fue posible generar la explicación.' }, 502)
    const text = outputText(await output.json())
    if (!text) return reply({ error: 'No fue posible generar la explicación.' }, 502)
    const { focus, support, check } = JSON.parse(text)
    if (!evidence.has(focus) || (support !== 'none' && !evidence.has(support)) || !fieldChecks.has(check)) {
      return reply({ error: 'La explicación recibida no es válida.' }, 502)
    }
    const essential = input.evidence === 'unknown' ? 'missing' : input.evidence === 'limited' ? 'coverage' : 'score'
    const summary = [...new Set([essential, focus, support])].map((key) => evidence.get(key)).filter(Boolean).join(' ')
    return reply({ summary, fieldCheck: fieldChecks.get(check) })
  } catch (error) {
    if (error instanceof SyntaxError) return reply({ error: 'No se pudo interpretar la solicitud o la respuesta.' }, 400)
    return reply({ error: 'El servicio de explicaciones no está disponible.' }, 503)
  }
}
