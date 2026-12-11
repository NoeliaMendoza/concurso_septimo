import { useEffect, useRef, useState } from 'react'
import { displayAdConfig } from './adsense-config'

const config = displayAdConfig(
  import.meta.env.VITE_ADSENSE_CLIENT,
  import.meta.env.VITE_ADSENSE_SLOT,
  import.meta.env.VITE_ADSENSE_HOST,
)

const requested = new Set<string>()

type AdsWindow = Window & { adsbygoogle?: object[] }

export function adSenseEnabled() {
  return Boolean(import.meta.env.PROD && config &&
    window.location.protocol === 'https:' && window.location.hostname.toLowerCase() === config.host
  )
}

export function AdSenseCard() {
  if (!config || !adSenseEnabled()) return null
  return <DisplayUnit client={config.client} unit={config.unit} />
}

function DisplayUnit({ client, unit }: { client: string; unit: string }) {
  const element = useRef<HTMLModElement>(null)
  const [failed, setFailed] = useState(false)
  const [alreadyUsed] = useState(() => requested.has(unit))

  useEffect(() => {
    const slot = element.current
    if (!slot) return

    let visible = false
    let script: HTMLScriptElement | null = null
    const fail = () => { setFailed(true) }

    function requestAd() {
      if (!slot || !visible || slot.clientWidth < 200 || requested.has(unit)) return
      requested.add(unit)

      script = document.querySelector<HTMLScriptElement>('script[data-radar-adsense]')
      if (!script) {
        script = document.createElement('script')
        script.dataset.radarAdsense = ''
        script.async = true
        script.crossOrigin = 'anonymous'
        script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`
        script.addEventListener('error', fail, { once: true })
        document.head.append(script)
      }

      try {
        const target = window as AdsWindow
        const queue = target.adsbygoogle ??= []
        queue.push({})
      } catch {
        fail()
      }
    }

    const resize = new ResizeObserver(requestAd)
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      requestAd()
    })
    resize.observe(slot)
    intersection.observe(slot)

    return () => {
      intersection.disconnect()
      resize.disconnect()
      script?.removeEventListener('error', fail)
    }
  }, [client, unit])

  if (failed || alreadyUsed) return null

  return (
    <aside className="adsense-card" aria-label="Publicidad">
      <p className="label">Publicidad</p>
      <ins ref={element} className="adsbygoogle" data-ad-client={client} data-ad-slot={unit}
        data-ad-format="horizontal" data-full-width-responsive="false" />
    </aside>
  )
}
