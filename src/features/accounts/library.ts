import type { SupabaseClient } from '@supabase/supabase-js'
import { isReport, isSearch, type SavedSearch, type ZoneReport } from '../reports/model'

type Item =
  | { kind: 'search'; payload: SavedSearch }
  | { kind: 'report'; payload: ZoneReport }

export type SavedItem = Item & { id: string; created_at: string }

export async function listSavedItems(client: SupabaseClient, signal: AbortSignal) {
  const { data, error } = await client.from('saved_items')
    .select('id,kind,payload,created_at')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(50)
    .abortSignal(signal)

  if (error) throw error
  return data.filter((item): item is SavedItem =>
    (item.kind === 'search' && isSearch(item.payload)) ||
    (item.kind === 'report' && isReport(item.payload)),
  )
}

export async function saveItem(client: SupabaseClient, item: Item) {
  const { error } = await client.from('saved_items').insert({ kind: item.kind, payload: item.payload })
  if (error) throw error
}
