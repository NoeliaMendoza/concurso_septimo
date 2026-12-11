import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabase } from '../../lib/supabase'
import type { FieldReportInput, FieldReportRow } from './model'

export async function listFieldReports(signal: AbortSignal): Promise<FieldReportRow[]> {
  const client = await getSupabase()
  const pageSize = 1000
  const rows: FieldReportRow[] = []
  for (let offset = 0; offset < 20_000; offset += pageSize) {
    const { data, error } = await client
      .from('field_reports')
      .select('id,kind,name,category,weight,latitude,longitude,created_at')
      .eq('status', 'visible')
      .order('created_at', { ascending: false })
      .order('id')
      .range(offset, offset + pageSize - 1)
      .abortSignal(signal)
      .returns<FieldReportRow[]>()
    if (error) throw error
    rows.push(...data)
    if (data.length < pageSize) break
  }
  return rows
}

export async function submitFieldReport(client: SupabaseClient, input: FieldReportInput) {
  const [latitude, longitude] = input.point
  const { error } = await client.from('field_reports').insert({
    kind: input.kind,
    name: input.name.trim(),
    category: input.kind === 'business' ? input.category : null,
    weight: input.kind === 'attractor' ? input.weight : null,
    latitude,
    longitude,
    accuracy_m: Math.round(input.accuracy * 10) / 10,
  })
  if (error) throw error
}
