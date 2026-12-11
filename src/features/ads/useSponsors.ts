import { useEffect, useState } from 'react'
import { normalizeRemoteCampaigns, sponsorConfig, type Sponsor } from './sponsor-config'

export function useSponsors(online: boolean) {
  const [campaigns, setCampaigns] = useState<Sponsor[]>(sponsorConfig.campaigns)

  useEffect(() => {
    const feedUrl = sponsorConfig.feedUrl
    if (!sponsorConfig.enabled || !feedUrl || !online) return

    const controller = new AbortController()
    fetch(feedUrl, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        if (controller.signal.aborted || !payload) return
        const remote = normalizeRemoteCampaigns(
          Array.isArray(payload) ? payload : (payload as { campaigns?: unknown }).campaigns,
        )
        if (remote.length > 0) {
          setCampaigns(remote)
        }
      })
      .catch(() => {
        /* Keep configured local campaigns if feed is temporarily unavailable */
      })

    return () => controller.abort()
  }, [online])

  return {
    enabled: sponsorConfig.enabled,
    rotateMs: sponsorConfig.rotateMs,
    campaigns,
  }
}
