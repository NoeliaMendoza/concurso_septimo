import { ArrowUpRight, Store } from 'lucide-react'

export interface Sponsor {
  name: string
  description: string
  url?: string
}

export function SponsorCard({ sponsor }: { sponsor: Sponsor }) {
  return (
    <aside className="sponsor-card motion-sponsor-section flex items-start gap-3" aria-label="Publicidad">
      <span className="sponsor-icon">
        <Store size={17} strokeWidth={2} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="label">Publicidad</p>
        <p className="mt-1 text-[0.9rem] font-semibold tracking-tight text-[#2b271c]">{sponsor.name}</p>
        <p className="mt-0.5 text-[0.83rem] leading-relaxed text-[#5c5542]">{sponsor.description}</p>
        {sponsor.url && (
          <a
            className="mt-2 inline-flex items-center gap-1 text-[0.82rem] font-semibold text-[#6a531e] hover:underline"
            href={sponsor.url}
            rel="sponsored"
          >
            Visitar anunciante
            <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        )}
      </div>
    </aside>
  )
}
