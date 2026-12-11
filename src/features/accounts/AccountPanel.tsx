import { useEffect, useState, type FormEvent } from 'react'
import { Bookmark, FileText } from 'lucide-react'
import { categoryName } from '../reports/model'
import { listSavedItems, type SavedItem } from './library'
import type { AccountState } from './useAccount'

export function AccountPanel({ account, onOpen }: { account: AccountState; onOpen: (item: SavedItem) => void }) {
  if (!account.configured) return <p className="muted">Conecta Supabase para habilitar las cuentas y guardar tus reportes.</p>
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
          email, password,
          options: { emailRedirectTo: new URL(window.location.pathname, window.location.origin).href },
        })
        if (error) throw error
        if (!data.session) setMessage('Revisa tu correo para confirmar la cuenta y luego inicia sesión.')
      } else {
        const { error } = await client.auth.signInWithPassword({ email, password })
        if (error) throw error
      }
    } catch {
      setError(registering
        ? 'No se pudo crear la cuenta. Revisa el correo y los requisitos de la contraseña.'
        : 'No se pudo iniciar sesión. Revisa el correo, la contraseña y la confirmación de la cuenta.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="space-y-3" onSubmit={submit}>
      <p className="muted text-sm">Accede a tus búsquedas e informes guardados.</p>
      <label className="block text-sm font-medium">Correo electrónico
        <input type="email" name="email" autoComplete="email" className="control-input mt-1 w-full" required />
      </label>
      <label className="block text-sm font-medium">Contraseña
        <input type="password" name="password" autoComplete={registering ? 'new-password' : 'current-password'}
          className="control-input mt-1 w-full" minLength={registering ? 8 : undefined} required />
      </label>
      <div className="flex flex-wrap gap-2">
        <button className="tool-button primary" type="submit" disabled={busy}>{registering ? 'Crear cuenta' : 'Iniciar sesión'}</button>
        <button className="tool-button" type="button" disabled={busy} onClick={() => {
          setRegistering((previous) => !previous)
          setError('')
          setMessage('')
        }}>{registering ? 'Ya tengo cuenta' : 'Registrarme'}</button>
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
      .then((next) => { if (!controller.signal.aborted) setItems(next) })
      .catch(() => { if (!controller.signal.aborted) setListError(true) })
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
        <button className="tool-button" type="button" onClick={() => void signOut()} disabled={signingOut}>Cerrar sesión</button>
      </div>
      {signOutError && <p role="alert" className="tool-error">No se pudo cerrar la sesión. Inténtalo de nuevo.</p>}
      <h3 className="font-semibold">Tus búsquedas e informes</h3>
      {listError ? <p role="alert" className="tool-error">No se pudieron cargar los elementos guardados.</p>
        : !items ? <p role="status" className="muted">Cargando…</p>
        : !items.length ? <p className="muted text-sm">Selecciona una zona en el mapa para guardar tu primera búsqueda o informe.</p>
        : (
          <ul className="space-y-2">
            {items.map((item) => {
              const search = item.kind === 'report' ? item.payload.search : item.payload
              return (
                <li key={item.id}>
                  <button className="tool-button w-full text-left" type="button" onClick={() => onOpen(item)}>
                    {item.kind === 'report' ? <FileText size={16} aria-hidden="true" /> : <Bookmark size={16} aria-hidden="true" />}
                    <span className="min-w-0 break-words">
                      <strong className="block">{search.name}</strong>
                      <small className="muted">{item.kind === 'report' ? 'Informe' : 'Búsqueda'} · {categoryName(search.category)}</small>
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
