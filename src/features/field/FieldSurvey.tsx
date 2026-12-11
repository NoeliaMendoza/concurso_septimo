import { useState, type FormEvent } from 'react'
import { LocateFixed, MapPinPlus } from 'lucide-react'
import { categories, type CategoryId, type Point } from '../radar/model'
import type { AccountState } from '../accounts/useAccount'
import { attractorKinds, maxAccuracyMeters, validateReport, type FieldReportInput } from './model'
import { submitFieldReport } from './repository'

type Fix = { point: Point; accuracy: number }
const meters = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 0 })

export function FieldSurvey({ account, online, onSaved, onOpenAccount }: {
  account: AccountState
  online: boolean
  onSaved: () => void
  onOpenAccount: () => void
}) {
  const [kind, setKind] = useState<FieldReportInput['kind']>('business')
  const [fix, setFix] = useState<Fix>()
  const [locating, setLocating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(0)

  const intro = (
    <p className="muted text-sm">
      Párate frente al negocio o lugar concurrido y márcalo con el GPS. Tu aporte se suma al mapa para todas las
      personas y ayuda a llenar las zonas sin datos.
    </p>
  )

  if (!account.configured) return <div className="space-y-3">{intro}<p className="muted text-sm">Conecta Supabase para guardar aportes de campo.</p></div>
  if (account.failed) return <p className="tool-error" role="alert">El servicio de cuentas no está disponible.</p>
  if (!account.client || account.session === undefined) return <p role="status">Cargando cuenta…</p>
  if (!account.session) {
    return (
      <div className="space-y-3">
        {intro}
        <p className="text-sm">Inicia sesión para aportar. Así evitamos registros falsos.</p>
        <button type="button" className="tool-button primary" onClick={onOpenAccount}>Ir a mi cuenta</button>
      </div>
    )
  }

  function locate() {
    if (!('geolocation' in navigator)) {
      setError('Este dispositivo no permite obtener la ubicación.')
      return
    }
    setLocating(true)
    setError('')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setFix({ point: [coords.latitude, coords.longitude], accuracy: coords.accuracy })
        setLocating(false)
      },
      (failure) => {
        setLocating(false)
        setError(failure.code === failure.PERMISSION_DENIED
          ? 'Permite el acceso a la ubicación en el navegador para marcar el lugar.'
          : 'No se pudo obtener la ubicación. Inténtalo de nuevo en un lugar abierto.')
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    )
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const client = account.client
    if (!client || busy) return
    if (!fix) {
      setError('Primero obtén tu ubicación con el GPS.')
      return
    }
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const name = String(form.get('name') ?? '')
    const input: FieldReportInput = kind === 'business'
      ? { kind, name, category: String(form.get('category')) as CategoryId, point: fix.point, accuracy: fix.accuracy }
      : { kind, name, weight: attractorKinds[Number(form.get('place'))]?.weight ?? 0, point: fix.point, accuracy: fix.accuracy }
    const problem = validateReport(input)
    if (problem) {
      setError(problem)
      return
    }
    setBusy(true)
    setError('')
    try {
      await submitFieldReport(client, input)
      setSaved((previous) => previous + 1)
      setFix(undefined)
      formElement.reset()
      onSaved()
    } catch (failure) {
      const code = (failure as { code?: string })?.code
      setError(code === '42501'
        ? 'Llegaste al límite de 30 aportes por día o tu sesión expiró.'
        : 'No se pudo guardar el aporte. Revisa tu conexión e inténtalo de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  const accurate = fix !== undefined && fix.accuracy <= maxAccuracyMeters

  return (
    <form className="space-y-3" onSubmit={submit}>
      {intro}
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">Tipo de aporte</legend>
        {([['business', 'Negocio'], ['attractor', 'Lugar con afluencia']] as const).map(([value, label]) => (
          <button key={value} type="button" className={`tool-button${kind === value ? ' primary' : ''}`}
            aria-pressed={kind === value} onClick={() => setKind(value)}>{label}</button>
        ))}
      </fieldset>

      <label className="block text-sm font-medium">Nombre
        <input name="name" className="control-input mt-1 w-full" minLength={2} maxLength={80} required
          placeholder={kind === 'business' ? 'Ej.: Ferretería El Tornillo' : 'Ej.: Mercado Municipal'} />
      </label>

      {kind === 'business' ? (
        <label className="block text-sm font-medium">Rubro
          <select name="category" className="control-input mt-1 w-full" required defaultValue="">
            <option value="" disabled>Elige un rubro</option>
            {categories.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
      ) : (
        <label className="block text-sm font-medium">Tipo de lugar
          <select name="place" className="control-input mt-1 w-full" required defaultValue="">
            <option value="" disabled>Elige el tipo de lugar</option>
            {attractorKinds.map((item, index) => <option key={item.label} value={index}>{item.label}</option>)}
          </select>
        </label>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="tool-button" onClick={locate} disabled={locating || busy}>
          <LocateFixed size={15} aria-hidden="true" />
          {locating ? 'Obteniendo ubicación…' : fix ? 'Actualizar ubicación' : 'Usar mi ubicación'}
        </button>
        {fix && (
          <span role="status" className={`text-xs ${accurate ? 'muted' : 'tool-error'}`}>
            Precisión ±{meters.format(fix.accuracy)} m{accurate ? '' : ` (necesita ${maxAccuracyMeters} m o menos)`}
          </span>
        )}
      </div>

      <button type="submit" className="tool-button primary" disabled={busy || !online || !accurate}>
        <MapPinPlus size={15} aria-hidden="true" />
        {busy ? 'Guardando…' : 'Guardar aporte'}
      </button>
      {!online && <p className="muted text-xs">Necesitas conexión para guardar el aporte.</p>}
      {error && <p role="alert" className="tool-error">{error}</p>}
      {saved > 0 && <p role="status" className="text-sm">¡Gracias! Llevas {saved} aporte{saved === 1 ? '' : 's'} en esta sesión. Ya aparecen en el mapa.</p>}
    </form>
  )
}
