import { Store } from 'lucide-react'

export interface Sponsor {
  name: string
  description: string
  url?: string
}

export function SponsorCard({ sponsor }: { sponsor: Sponsor }) {
  return (
    <aside className="sponsor flex gap-3" aria-label="Publicidad">
      <Store size={19} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div>
        <p className="label">Patrocinado</p>
        <p className="mt-1 text-sm font-bold">{sponsor.name}</p>
        <p className="muted mt-1 text-sm">{sponsor.description}</p>
        {sponsor.url && (
          <a className="mt-2 inline-block text-sm font-semibold underline" href={sponsor.url} rel="sponsored">
            Visitar anunciante
          </a>
        )}
      </div>
    </aside>
  )
}
