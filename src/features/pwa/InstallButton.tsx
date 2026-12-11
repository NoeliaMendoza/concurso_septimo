import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'

interface InstallPromptEvent extends Event {
  prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function InstallButton() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null)

  useEffect(() => {
    const capture = (event: Event) => {
      event.preventDefault()
      setPromptEvent(event as InstallPromptEvent)
    }
    const clear = () => setPromptEvent(null)
    window.addEventListener('beforeinstallprompt', capture)
    window.addEventListener('appinstalled', clear)
    return () => {
      window.removeEventListener('beforeinstallprompt', capture)
      window.removeEventListener('appinstalled', clear)
    }
  }, [])

  if (!promptEvent) return null

  return (
    <button
      type="button"
      className="install-button motion-pressable"
      onClick={() => {
        setPromptEvent(null)
        void promptEvent.prompt().catch(() => { /* The browser menu still supports installation. */ })
      }}
    >
      <Download size={14} aria-hidden="true" />
      Instalar app
    </button>
  )
}
