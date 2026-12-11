import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Bookmark, Printer, Sparkles } from 'lucide-react'
import { AccountPanel } from '../accounts/AccountPanel'
import { saveItem, type SavedItem } from '../accounts/library'
import type { AccountState } from '../accounts/useAccount'
import { scoreFormat, type CategoryId, type Zone } from '../radar/model'
import { ViabilityCalculator, ViabilitySummary } from '../viability/ViabilityCalculator'
import { calculateViability, dollars, type ViabilityScenario } from '../viability/model'
import { categoryName, createReport, type ZoneReport } from './model'

const dateFormat = new Intl.DateTimeFormat('es-EC', {
  dateStyle: 'long', timeZone: 'America/Guayaquil',
})

const evidenceLabels = {
  unknown: 'Datos insuficientes',
  limited: 'Evidencia limitada',
  catalog: 'Catálogo de comercios y afluencia',
  published: 'Zona publicada',
}

export function ReportLoader({ zone, category, account, onOpenSaved }: {
  zone: Zone
  category: CategoryId
  account: AccountState
  onOpenSaved: (item: SavedItem) => void
}) {
  const [report, setReport] = useState<ZoneReport>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    createReport(zone, category)
      .then((result) => { if (active) setReport(result) })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [zone, category])
  if (failed) return <p role="alert" className="tool-error">No se pudo preparar el informe.</p>
  if (!report) return <p role="status">Preparando el informe…</p>
  return <ReportPanel initial={report} account={account} onOpenSaved={onOpenSaved} />
}

export function ReportPanel({ initial, account, onOpenSaved }: {
  initial: ZoneReport
  account: AccountState
  onOpenSaved: (item: SavedItem) => void
}) {
  const [report, setReport] = useState(initial)
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const result = report.viability && calculateViability(report.viability)
  const scenario = report.viability && result ? { input: report.viability, result } : undefined

  async function save(kind: 'report' | 'search') {
    if (!account.client || !account.session || busy) return
    setBusy(kind)
    setNotice('')
    setError('')
    try {
      await saveItem(account.client, kind === 'report' ? { kind, payload: report } : { kind, payload: report.search })
      setNotice(kind === 'report' ? 'Informe guardado en tu cuenta.' : 'Búsqueda guardada en tu cuenta.')
    } catch {
      setError('No se pudo guardar. Comprueba la conexión y que Supabase tenga aplicada la migración de cuentas.')
    } finally {
      setBusy('')
    }
  }

  async function explain() {
    if (!account.client || !account.session || busy) return
    setBusy('ai')
    setNotice('')
    setError('')
    try {
      const { data, error: functionError } = await account.client.functions.invoke<ZoneReport['explanation']>('explain-report', {
        body: {
          category: report.search.category, evidence: report.evidence, score: report.index,
          competitors: report.competitors, demand: report.demand,
        },
      })
      if (functionError?.context instanceof Response && functionError.context.status === 429) {
        setError('Alcanzaste el límite diario de explicaciones.')
        return
      }
      if (functionError || !data || typeof data.summary !== 'string' || typeof data.fieldCheck !== 'string') throw new Error()
      setReport((previous) => ({ ...previous, explanation: data }))
    } catch {
      setError('No se pudo generar la explicación. La función y su clave deben estar configuradas en Supabase.')
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="space-y-4">
      <div className="tool-actions">
        <button type="button" className="tool-button primary" onClick={() => window.print()}>
          <Printer size={16} aria-hidden="true" /> Imprimir o guardar PDF
        </button>
        {account.session && (
          <>
            <button type="button" className="tool-button" disabled={Boolean(busy)} onClick={() => void save('search')}>
              <Bookmark size={16} aria-hidden="true" /> Guardar búsqueda
            </button>
            <button type="button" className="tool-button" disabled={Boolean(busy)} onClick={() => void save('report')}>Guardar informe</button>
            <button type="button" className="tool-button" disabled={Boolean(busy)} onClick={() => void explain()}>
              <Sparkles size={16} aria-hidden="true" /> {busy === 'ai' ? 'Generando…' : 'Explicar con IA'}
            </button>
          </>
        )}
      </div>
      {notice && <p role="status" className="text-sm">{notice}</p>}
      {error && <p role="alert" className="tool-error">{error}</p>}
      <ReportDocument report={report} scenario={scenario} />
      <details className="report-option">
        <summary>Agregar cálculo de viabilidad</summary>
        <div className="mt-3">
          <ViabilityCalculator initial={scenario} compact onResult={(next) =>
            setReport((previous) => ({ ...previous, viability: next.input }))} />
        </div>
      </details>
      {!account.session && account.configured && (
        <details className="report-option">
          <summary>Acceder para guardar o generar una explicación con IA</summary>
          <div className="mt-3"><AccountPanel account={account} onOpen={onOpenSaved} /></div>
        </details>
      )}
      {createPortal(
        <div className="report-print" aria-hidden="true"><ReportDocument report={report} scenario={scenario} /></div>,
        document.body,
      )}
    </div>
  )
}

function ReportDocument({ report, scenario }: { report: ZoneReport; scenario?: ViabilityScenario }) {
  const metric = (value: number | null) => value === null ? 'Sin datos' : scoreFormat.format(value)
  return (
    <article className="report-document">
      <header className="report-heading">
        <p className="label">Radar SD · Informe comercial</p>
        <h3>{report.search.name}</h3>
        <p>{categoryName(report.search.category)} · Santo Domingo, Ecuador</p>
        <p className="muted text-sm">{dateFormat.format(new Date(report.createdAt))}</p>
      </header>
      <section>
        <h4>Datos del entorno</h4>
        <p className="muted text-sm">
          {evidenceLabels[report.evidence]}{report.radius === null ? '' : ` · Radio de ${report.radius} m en línea recta`}
        </p>
        <dl className="report-metrics mt-2">
          <div><dt>Índice preliminar</dt><dd>{metric(report.index)}</dd></div>
          <div><dt>Competidores registrados</dt><dd>{metric(report.competitors)}</dd></div>
          <div><dt>Afluencia ponderada</dt><dd>{metric(report.demand)}</dd></div>
          {report.population && <div>
            <dt>Residentes estimados · WorldPop {report.population.year}</dt>
            <dd>{report.population.people > 0 && report.population.people < 10 ? 'Menos de 10' : metric(Math.round(report.population.people / 10) * 10)}</dd>
          </div>}
        </dl>
        {report.radius !== null && <p className="muted mt-2 text-xs">
          Comercios y afluencia a partir de OpenStreetMap ({report.osmDate}) y del inventario local. Comercios complementarios de Overture Maps ({report.overtureRelease}){report.foursquareRelease && ` y Foursquare (${report.foursquareRelease})`}.
        </p>}
        <p className="muted mt-2 text-xs">El índice orienta la visita. Los competidores y la afluencia requieren verificación en campo.</p>
      </section>
      {scenario && (
        <section>
          <h4>Escenario de viabilidad</h4>
          <p className="muted mb-2 text-xs">
            Inversión {dollars.format(scenario.input.investment)} · Arriendo {dollars.format(scenario.input.rent)}/mes ·
            Otros costos fijos {dollars.format(scenario.input.fixedCosts)}/mes · Venta promedio {dollars.format(scenario.input.averageSale)} ·
            Costo variable {dollars.format(scenario.input.variableCost)} · {scenario.input.dailyCustomers} clientes/día
          </p>
          <ViabilitySummary scenario={scenario} />
        </section>
      )}
      {report.explanation && (
        <section>
          <h4>Lectura asistida por IA</h4>
          <p>{report.explanation.summary}</p>
          <p className="mt-1 text-sm">{report.explanation.fieldCheck}</p>
        </section>
      )}
    </article>
  )
}
