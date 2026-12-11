import { useState, type FormEvent } from 'react'
import { calculateViability, dollars, type ViabilityInput, type ViabilityScenario } from './model'

const fields: { name: keyof ViabilityInput; label: string; optional?: boolean }[] = [
  { name: 'investment', label: 'Inversión inicial (USD)' },
  { name: 'rent', label: 'Arriendo mensual (USD)' },
  { name: 'fixedCosts', label: 'Otros costos fijos mensuales (USD)', optional: true },
  { name: 'averageSale', label: 'Venta promedio por cliente (USD)' },
  { name: 'variableCost', label: 'Costo variable por venta (USD)' },
  { name: 'dailyCustomers', label: 'Clientes promedio por día' },
  { name: 'businessDays', label: 'Días de apertura al mes' },
]

export function ViabilityCalculator({ initial, onResult, compact = false }: {
  initial?: ViabilityScenario
  onResult?: (scenario: ViabilityScenario) => void
  compact?: boolean
}) {
  const [scenario, setScenario] = useState(initial)
  const [error, setError] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const input = Object.fromEntries(fields.map(({ name }) => [name, Number(form.get(name))])) as unknown as ViabilityInput
    const result = calculateViability(input)
    if (!result) {
      setError('Revisa los importes, la venta promedio y los días de apertura.')
      return
    }
    setError('')
    const next = { input, result }
    setScenario(next)
    onResult?.(next)
  }

  return (
    <div className="space-y-4">
      <p className="muted text-sm">Cada cliente representa una venta al precio promedio. Incluye en el costo variable lo que gastas para realizar esa venta.</p>
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={submit}>
        {fields.map(({ name, label, optional }) => (
          <label className="text-sm font-medium" key={name}>
            {label}
            <input className="control-input mt-1 w-full" name={name} type="number"
              min={name === 'businessDays' ? 1 : name === 'averageSale' ? 0.01 : 0}
              max={name === 'businessDays' ? 31 : 10_000_000}
              step={name === 'businessDays' ? 1 : 0.01}
              inputMode={name === 'businessDays' ? 'numeric' : 'decimal'} required={!optional}
              defaultValue={initial?.input[name] ?? (name === 'businessDays' ? 26 : undefined)}
              placeholder={optional ? '0 si no aplica' : undefined} />
          </label>
        ))}
        <div className="sm:col-span-2">
          <button type="submit" className="tool-button primary">{compact ? 'Agregar cálculo al reporte' : 'Calcular punto de equilibrio'}</button>
        </div>
      </form>
      {error && <p role="alert" className="tool-error">{error}</p>}
      {scenario && <ViabilitySummary scenario={scenario} />}
    </div>
  )
}

export function ViabilitySummary({ scenario }: { scenario: ViabilityScenario }) {
  const { input, result } = scenario
  const months = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 1 })

  return (
    <div className="space-y-2" aria-live="polite">
      <dl className="report-metrics">
        <div><dt>Ventas mensuales estimadas</dt><dd>{dollars.format(result.monthlySales)}</dd></div>
        <div><dt>Resultado operativo mensual</dt><dd>{dollars.format(result.monthlyResult)}</dd></div>
        <div><dt>Ventas para cubrir costos al mes</dt><dd>{result.breakEvenSales ?? 'No alcanzable'}</dd></div>
        <div><dt>Clientes por día para equilibrar</dt><dd>{result.breakEvenDaily ?? 'No alcanzable'}</dd></div>
      </dl>
      {result.breakEvenSales === null && <p className="tool-error">Para alcanzar el equilibrio, la venta promedio debe superar el costo por venta.</p>}
      {input.investment > 0 && <p className="text-sm">
        {result.paybackMonths === null
          ? 'La proyección ingresada no recupera la inversión inicial.'
          : `Recuperación estimada de la inversión en ${months.format(result.paybackMonths)} meses.`}
      </p>}
      <p className="muted text-xs">Escenario de {input.businessDays} días de apertura, antes de impuestos y financiamiento. La inversión inicial se usa para calcular su recuperación.</p>
    </div>
  )
}
