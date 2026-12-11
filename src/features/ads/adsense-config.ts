export function publisherId(value?: string) {
  const clean = value?.trim()
  return clean && /^ca-pub-\d{16}$/.test(clean) ? clean : undefined
}

export function displayAdConfig(publisher: string | undefined, slot: string | undefined, hostname: string | undefined) {
  const client = publisherId(publisher)
  const unit = slot?.trim()
  const host = hostname?.trim().toLowerCase()
  if (!client || !unit || !/^\d{6,16}$/.test(unit) || !host ||
    !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(host) ||
    host.endsWith('.localhost')) return undefined
  return { client, unit, host }
}

export function adsTxt(value?: string) {
  const client = publisherId(value)
  return client ? `google.com, ${client.slice(3)}, DIRECT, f08c47fec0942fa0\n` : undefined
}
