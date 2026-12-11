import { useEffect, useState, type FormEvent } from 'react'
import { Bookmark, Check, Circle, Coins, Eye, EyeOff, FileText, UserRound } from 'lucide-react'
import { categoryName } from '../reports/model'
import { listSavedItems, type SavedItem } from './library'
import { PlansPanel, type CreditPack } from './PlansPanel'
import type { AccountState } from './useAccount'

interface Props {
  account: AccountState
  credits?: number
  adFree?: boolean
  onBuyPack?: (pack: CreditPack) => void
  onResetFree?: () => void
  onOpen: (item: SavedItem) => void
}

export function AccountPanel({ account, credits, adFree = false, onBuyPack, onResetFree, onOpen }: Props) {
  const [tab, setTab] = useState<'plans' | 'account'>('plans')

  if (credits === undefined || !onBuyPack) {
    return <AccountAccess account={account} onOpen={onOpen} />
  }

  return (
    <div className="space-y-4">
      {/* Sectioned Switcher inside Account Modal: Consultas | Acceso */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div
          className="sub-segmented w-full sm:w-68"
          role="tablist"
          aria-label="Secciones de cuenta"
          data-count="2"
          data-active={tab === 'plans' ? '0' : '1'}
        >
          <span className="sub-segmented-thumb motion-segmented-thumb" aria-hidden="true" />
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'plans'}
            onClick={() => setTab('plans')}
          >
            <Coins size={13} aria-hidden="true" />
            <span>Consultas</span>
            <span className="sub-count-badge">{credits}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'account'}
            onClick={() => setTab('account')}
          >
            <UserRound size={13} aria-hidden="true" />
            <span>{account.session ? 'Guardados' : 'Acceso'}</span>
          </button>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[rgba(255,255,255,0.75)] px-3 py-1 text-xs font-semibold text-[var(--ink-secondary)]">
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: adFree ? 'var(--level-high-fill)' : 'var(--ink-tertiary)' }}
            aria-hidden="true"
          />
          {adFree ? 'Sin publicidad' : 'Modo con anuncios'}
        </span>
      </div>

      {tab === 'plans' ? (
        <div key="plans" className="motion-panel-swap">
          <PlansPanel
            credits={credits}
            adFree={adFree}
            onBuyPack={onBuyPack}
            onResetFree={onResetFree}
          />
        </div>
      ) : (
        <div key="account" className="motion-panel-swap">
          <AccountAccess account={account} onOpen={onOpen} />
        </div>
      )}
    </div>
  )
}

function AccountAccess({ account, onOpen }: { account: AccountState; onOpen: (item: SavedItem) => void }) {
  if (!account.configured) {
    return (
      <p className="muted rounded-2xl border border-dashed border-[var(--hairline-strong)] bg-[rgba(255,255,255,0.5)] p-4 text-sm">
        Conecta Supabase para habilitar las cuentas y guardar tus reportes.
      </p>
    )
  }
  if (account.failed) return <p className="tool-error" role="alert">El servicio de cuentas no está disponible.</p>
  if (!account.client || account.session === undefined) return <p role="status">Cargando cuenta…</p>
  if (!account.session) return <AccountForm account={account} />
  return <AccountLibrary key={account.session.user.id} account={account} onOpen={onOpen} />
}

type Mode = 'signin' | 'signup' | 'reset'

const minPassword = 8
const modeIndex: Record<Mode, number> = { signin: 0, signup: 1, reset: 0 }

/** Traduce los códigos de error de Supabase Auth a mensajes que la persona pueda resolver. */
function authMessage(error: unknown, mode: Mode) {
  const { code, status, message } = (error ?? {}) as { code?: string; status?: number; message?: string }
  switch (code) {
    case 'email_address_invalid':
      return 'Ese correo no es válido. Usa una dirección real (los dominios de prueba como example.com se rechazan).'
    case 'email_address_not_authorized':
      return 'El servidor de correo de prueba solo envía a miembros del equipo. Configura un SMTP propio en Supabase para registrar a cualquier persona.'
    case 'weak_password':
      return `La contraseña es muy débil. Usa al menos ${minPassword} caracteres y combina letras y números.`
    case 'user_already_exists':
    case 'email_exists':
      return 'Ya existe una cuenta con ese correo. Inicia sesión o recupera tu contraseña.'
    case 'invalid_credentials':
      return 'El correo o la contraseña no coinciden.'
    case 'email_not_confirmed':
      return 'Aún no confirmas tu correo. Revisa tu bandeja de entrada (y la carpeta de spam).'
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Demasiados intentos seguidos. Espera unos minutos y vuelve a intentarlo.'
    case 'signup_disabled':
      return 'El registro de cuentas está desactivado en este momento.'
  }
  if (status === 0 || message === 'Failed to fetch') return 'No hay conexión con el servidor. Revisa tu internet.'
  return mode === 'signup'
    ? 'No se pudo crear la cuenta. Inténtalo de nuevo en unos minutos.'
    : mode === 'reset'
      ? 'No se pudo enviar el correo de recuperación. Inténtalo de nuevo en unos minutos.'
      : 'No se pudo iniciar sesión. Inténtalo de nuevo en unos minutos.'
}

function AccountForm({ account }: { account: AccountState }) {
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const registering = mode === 'signup'
  const longEnough = password.length >= minPassword
  const mixed = /[a-zA-ZÀ-ÿ]/.test(password) && /\d/.test(password)

  function switchMode(next: Mode) {
    setMode(next)
    setError('')
    setMessage('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const client = account.client
    if (!client || busy) return
    const address = email.trim()
    if (registering && !longEnough) {
      setError(`La contraseña necesita al menos ${minPassword} caracteres.`)
      return
    }
    setBusy(true)
    setError('')
    setMessage('')
    const redirect = new URL(window.location.pathname, window.location.origin).href
    try {
      if (mode === 'signup') {
        const { data, error } = await client.auth.signUp({
          email: address, password, options: { emailRedirectTo: redirect },
        })
        if (error) throw error
        // Con la protección contra enumeración, un correo ya registrado devuelve un usuario sin identidades.
        if (data.user && data.user.identities?.length === 0) {
          setError(authMessage({ code: 'user_already_exists' }, mode))
        } else if (!data.session) {
          setMessage(`Te enviamos un enlace a ${address}. Ábrelo para confirmar la cuenta y luego inicia sesión aquí.`)
          setMode('signin')
          setPassword('')
        }
      } else if (mode === 'reset') {
        const { error } = await client.auth.resetPasswordForEmail(address, { redirectTo: redirect })
        if (error) throw error
        setMessage(`Si ${address} tiene una cuenta, recibirás un enlace para crear una contraseña nueva.`)
      } else {
        const { error } = await client.auth.signInWithPassword({ email: address, password })
        if (error) throw error
      }
    } catch (failure) {
      setError(authMessage(failure, mode))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="space-y-3.5" onSubmit={submit} noValidate={false}>
      {mode !== 'reset' && (
        <div className="sub-segmented" role="tablist" aria-label="Tipo de acceso" data-count="2" data-active={modeIndex[mode]}>
          <span className="sub-segmented-thumb motion-segmented-thumb" aria-hidden="true" />
          <button type="button" role="tab" aria-selected={mode === 'signin'} onClick={() => switchMode('signin')}>
            Iniciar sesión
          </button>
          <button type="button" role="tab" aria-selected={mode === 'signup'} onClick={() => switchMode('signup')}>
            Crear cuenta
          </button>
        </div>
      )}

      <p className="muted text-sm">
        {mode === 'signup'
          ? 'Crea tu cuenta gratis para guardar búsquedas e informes y aportar negocios desde el campo.'
          : mode === 'reset'
            ? 'Escribe tu correo y te enviaremos un enlace para crear una contraseña nueva.'
            : 'Accede a tus búsquedas, informes y aportes de campo.'}
      </p>

      <label className="block text-sm font-medium">Correo electrónico
        <input type="email" name="email" autoComplete="email" inputMode="email" className="control-input mt-1 w-full"
          placeholder="tucorreo@gmail.com" value={email} onChange={(event) => setEmail(event.target.value)} required />
      </label>

      {mode !== 'reset' && (
        <div>
          <label className="block text-sm font-medium" htmlFor="account-password">Contraseña</label>
          <div className="relative mt-1">
            <input id="account-password" type={showPassword ? 'text' : 'password'} name="password"
              autoComplete={registering ? 'new-password' : 'current-password'}
              className="control-input w-full pr-10" minLength={registering ? minPassword : undefined}
              aria-describedby={registering ? 'password-rules' : undefined}
              value={password} onChange={(event) => setPassword(event.target.value)} required />
            <button type="button" className="absolute inset-y-0 right-1 my-auto grid h-8 w-8 place-items-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--glass-recessed)]"
              aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={showPassword}
              onClick={() => setShowPassword((previous) => !previous)}>
              {showPassword ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
            </button>
          </div>
          {registering && (
            <ul id="password-rules" className="mt-1.5 space-y-0.5 text-xs" aria-live="polite">
              {[[longEnough, `Al menos ${minPassword} caracteres`], [mixed, 'Letras y números (recomendado)']].map(([ok, text]) => (
                <li key={String(text)} className={`flex items-center gap-1.5 ${ok ? 'text-[var(--accent)]' : 'muted'}`}>
                  {ok ? <Check size={12} aria-hidden="true" /> : <Circle size={10} aria-hidden="true" />}
                  {text}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <button className="tool-button primary w-full justify-center" type="submit" disabled={busy}>
        {busy ? 'Un momento…' : mode === 'signup' ? 'Crear cuenta' : mode === 'reset' ? 'Enviar enlace' : 'Iniciar sesión'}
      </button>

      {mode === 'signin' && (
        <button type="button" className="text-xs font-medium text-[var(--accent)] underline" onClick={() => switchMode('reset')}>
          ¿Olvidaste tu contraseña?
        </button>
      )}
      {mode === 'reset' && (
        <button type="button" className="text-xs font-medium text-[var(--accent)] underline" onClick={() => switchMode('signin')}>
          Volver a iniciar sesión
        </button>
      )}

      {message && <p role="status" className="rounded-xl bg-[var(--accent-soft)] p-2.5 text-sm">{message}</p>}
      {error && <p role="alert" className="tool-error">{error}</p>}
    </form>
  )
}

function AccountLibrary({ account, onOpen }: { account: AccountState; onOpen: (item: SavedItem) => void }) {
  const [items, setItems] = useState<SavedItem[]>()
  const [listError, setListError] = useState(false)
  const [signOutError, setSignOutError] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const client = account.client

  useEffect(() => {
    if (!client) return
    const controller = new AbortController()
    listSavedItems(client, controller.signal)
      .then((next) => {
        if (!controller.signal.aborted) setItems(next)
      })
      .catch(() => {
        if (!controller.signal.aborted) setListError(true)
      })
    return () => controller.abort()
  }, [client])

  async function signOut() {
    if (!client || signingOut) return
    setSigningOut(true)
    setSignOutError(false)
    try {
      const { error } = await client.auth.signOut({ scope: 'local' })
      if (error) throw error
    } catch {
      setSignOutError(true)
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="break-all text-sm">{account.session?.user.email}</p>
        <button className="tool-button" type="button" onClick={() => void signOut()} disabled={signingOut}>
          Cerrar sesión
        </button>
      </div>
      {signOutError && <p role="alert" className="tool-error">No se pudo cerrar la sesión. Inténtalo de nuevo.</p>}
      <h3 className="font-semibold">Tus búsquedas e informes</h3>
      {listError ? (
        <p role="alert" className="tool-error">No se pudieron cargar los elementos guardados.</p>
      ) : !items ? (
        <p role="status" className="muted">Cargando…</p>
      ) : !items.length ? (
        <p className="muted text-sm">Selecciona una zona en el mapa para guardar tu primera búsqueda o informe.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => {
            const search = item.kind === 'report' ? item.payload.search : item.payload
            return (
              <li key={item.id}>
                <button className="tool-button w-full justify-start text-left" type="button" onClick={() => onOpen(item)}>
                  {item.kind === 'report' ? <FileText size={16} aria-hidden="true" /> : <Bookmark size={16} aria-hidden="true" />}
                  <span className="min-w-0 break-words">
                    <strong className="block">{search.name}</strong>
                    <small className="muted">
                      {item.kind === 'report' ? 'Informe' : 'Búsqueda'} · {categoryName(search.category)}
                    </small>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
