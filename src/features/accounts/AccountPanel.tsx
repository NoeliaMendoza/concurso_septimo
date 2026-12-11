import { useEffect, useState, type FormEvent } from 'react'
import { Bookmark, Coins, FileText, UserRound } from 'lucide-react'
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

function AccountForm({ account }: { account: AccountState }) {
  const [registering, setRegistering] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const client = account.client
    if (!client || busy) return
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email')).trim()
    const password = String(form.get('password'))
    setBusy(true)
    setError('')
    setMessage('')
    try {
      if (registering) {
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: new URL(window.location.pathname, window.location.origin).href },
        })
        if (error) throw error
        if (!data.session) setMessage('Revisa tu correo para confirmar la cuenta y luego inicia sesión.')
      } else {
        const { error } = await client.auth.signInWithPassword({ email, password })
        if (error) throw error
      }
    } catch {
      setError(
        registering
          ? 'No se pudo crear la cuenta. Revisa el correo y los requisitos de la contraseña.'
          : 'No se pudo iniciar sesión. Revisa el correo, la contraseña y la confirmación de la cuenta.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="space-y-3" onSubmit={submit}>
      <p className="muted text-sm">Accede a tus búsquedas e informes guardados.</p>
      <label className="block text-sm font-medium">
        Correo electrónico
        <input type="email" name="email" autoComplete="email" className="control-input mt-1 w-full" required />
      </label>
      <label className="block text-sm font-medium">
        Contraseña
        <input
          type="password"
          name="password"
          autoComplete={registering ? 'new-password' : 'current-password'}
          className="control-input mt-1 w-full"
          minLength={registering ? 8 : undefined}
          required
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button className="tool-button primary" type="submit" disabled={busy}>
          {registering ? 'Crear cuenta' : 'Iniciar sesión'}
        </button>
        <button
          className="tool-button"
          type="button"
          disabled={busy}
          onClick={() => {
            setRegistering((previous) => !previous)
            setError('')
            setMessage('')
          }}
        >
          {registering ? 'Ya tengo cuenta' : 'Registrarme'}
        </button>
      </div>
      {message && <p role="status" className="text-sm">{message}</p>}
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
