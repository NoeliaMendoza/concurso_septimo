import type { SupabaseClient } from '@supabase/supabase-js'

const url: string | undefined = import.meta.env.VITE_SUPABASE_URL
const key: string | undefined = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const hasSupabaseConfig = Boolean(url && key)
let client: Promise<SupabaseClient> | undefined

export async function getSupabase() {
  if (!url || !key) {
    throw new Error('Falta la URL o la clave publicable de Supabase.')
  }

  const projectUrl = url
  const publishableKey = key
  client ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(projectUrl, publishableKey, {
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  }))
  return client
}
