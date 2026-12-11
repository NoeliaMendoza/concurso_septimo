import { useState } from 'react'
import { Check, Coins, Crown, ShieldCheck, Sparkles, Zap } from 'lucide-react'

export type PackId = 'starter' | 'entrepreneur' | 'expansion'

export interface CreditPack {
  id: PackId
  name: string
  badge?: string
  credits: number
  price: number
  unitPriceLabel: string
  subtitle: string
  adFree: boolean
  accent: 'neutral' | 'emerald' | 'dark'
  cta: string
  features: string[]
}

export const FREE_INITIAL_CREDITS = 5

export const creditPacks: CreditPack[] = [
  {
    id: 'starter',
    name: 'Inicio',
    badge: 'Gratis',
    credits: FREE_INITIAL_CREDITS,
    price: 0,
    unitPriceLabel: 'Incluido al ingresar',
    subtitle: 'Prueba el análisis comercial en tus primeras ubicaciones.',
    adFree: false,
    accent: 'neutral',
    cta: 'Plan gratuito activo',
    features: [
      '5 consultas iniciales por zona o punto',
      'Mapa de oportunidades por rubro y parroquia',
      'Evidencia OSM, Overture, Foursquare y WorldPop',
      'Incluye publicidad de comercios locales',
    ],
  },
  {
    id: 'entrepreneur',
    name: 'Pack Emprendedor',
    badge: 'Más popular',
    credits: 15,
    price: 4.99,
    unitPriceLabel: '$0,33 por consulta · Pago único',
    subtitle: 'Ideal para comparar opciones y abrir tu primer local.',
    adFree: true,
    accent: 'emerald',
    cta: 'Recargar +15 consultas',
    features: [
      '+15 consultas de zonas, pines A/B e informes PDF',
      'Sin suscripción mensual · créditos sin caducidad',
      'Experiencia 100% sin publicidad',
      'Calculadora de viabilidad y población WorldPop',
      'Explicación ejecutiva asistida por IA',
    ],
  },
  {
    id: 'expansion',
    name: 'Pack Expansión',
    badge: 'Mejor valor',
    credits: 50,
    price: 12.99,
    unitPriceLabel: '$0,26 por consulta · Pago único',
    subtitle: 'Pensado para franquicias, inmobiliarias y consultores.',
    adFree: true,
    accent: 'dark',
    cta: 'Recargar +50 consultas',
    features: [
      '+50 consultas para evaluar todo el cantón',
      'Sin mensualidades · usa tus créditos cuando los necesites',
      'Experiencia 100% sin publicidad y prioridad IA',
      'Informes imprimibles ilimitados de zonas desbloqueadas',
      'Soporte para levantamientos propios (CSV)',
    ],
  },
]

const priceFormat = new Intl.NumberFormat('es-EC', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
})

interface Props {
  credits: number
  adFree: boolean
  onBuyPack: (pack: CreditPack) => void
  onResetFree?: () => void
}

export function PlansPanel({ credits, adFree, onBuyPack, onResetFree }: Props) {
  const [lastPurchased, setLastPurchased] = useState<CreditPack | null>(null)

  const handleBuy = (pack: CreditPack) => {
    if (pack.price === 0) return
    onBuyPack(pack)
    setLastPurchased(pack)
  }

  return (
    <div className="space-y-4">
      {/* Header + Live Consultation Balance */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="label">Pago por consulta · Sin mensualidades</p>
          <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
            Paga solo por las ubicaciones que analizas. Las zonas desbloqueadas no vuelven a descontar.
          </p>
        </div>

        <div className="credits-balance-pill" aria-live="polite">
          <Coins size={15} className="text-[var(--accent)]" aria-hidden="true" />
          <span className="tabular-nums font-bold text-[var(--ink)]">{credits}</span>
          <span className="text-xs text-[var(--ink-secondary)]">
            {credits === 1 ? 'consulta disponible' : 'consultas disponibles'}
          </span>
        </div>
      </div>

      {lastPurchased && (
        <div
          className="motion-notice flex items-center gap-2 rounded-2xl border border-[var(--level-high-border)] bg-[var(--level-high-tint)] px-3.5 py-2.5 text-xs font-medium text-[var(--level-high)]"
          role="status"
        >
          <ShieldCheck size={15} aria-hidden="true" />
          <span>
            Se acreditaron <strong>+{lastPurchased.credits} consultas</strong> ({lastPurchased.name}).
            {adFree && ' Navegación sin publicidad activada.'}
          </span>
        </div>
      )}

      {/* 3 Netflix-Style Credit Pack Cards */}
      <div className="plans-grid">
        {creditPacks.map((pack) => {
          const isFree = pack.price === 0

          return (
            <article
              key={pack.id}
              className="plan-card"
              data-accent={pack.accent}
              data-active={lastPurchased?.id === pack.id}
            >
              <div className="plan-card-header">
                <div className="flex items-center justify-between gap-2">
                  <span className="plan-tier-icon" aria-hidden="true">
                    {pack.id === 'starter' && <Zap size={15} />}
                    {pack.id === 'entrepreneur' && <Sparkles size={15} />}
                    {pack.id === 'expansion' && <Crown size={15} />}
                  </span>
                  {pack.badge && <span className="plan-badge">{pack.badge}</span>}
                </div>

                <h3 className="plan-name mt-2.5">{pack.name}</h3>
                <p className="plan-subtitle">{pack.subtitle}</p>

                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="plan-price">
                    {pack.price === 0 ? '$0' : priceFormat.format(pack.price)}
                  </span>
                  <span className="plan-period">
                    · {pack.credits} consultas
                  </span>
                </div>
                <p className="plan-billing-note">{pack.unitPriceLabel}</p>
              </div>

              <ul className="plan-features">
                {pack.features.map((feature) => (
                  <li key={feature}>
                    <span className="plan-check" aria-hidden="true">
                      <Check size={12} strokeWidth={2.8} />
                    </span>
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-auto pt-3">
                {isFree ? (
                  <button
                    type="button"
                    className="plan-cta is-current motion-pressable"
                    disabled={!onResetFree}
                    onClick={() => {
                      setLastPurchased(null)
                      onResetFree?.()
                    }}
                  >
                    <Check size={14} strokeWidth={2.6} aria-hidden="true" />
                    <span>{adFree ? 'Volver a modo gratuito' : pack.cta}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="plan-cta motion-pressable"
                    onClick={() => handleBuy(pack)}
                  >
                    <span>{pack.cta}</span>
                  </button>
                )}
              </div>
            </article>
          )
        })}
      </div>

      <p className="muted text-center text-[0.72rem]">
        Pago único por paquete de consultas. No se realizan cobros recurrentes ni cargos automáticos.
      </p>
    </div>
  )
}
