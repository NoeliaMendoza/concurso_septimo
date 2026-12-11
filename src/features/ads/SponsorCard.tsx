import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Film,
  Image as ImageIcon,
  Pause,
  Play,
  Phone,
  Sparkles,
  Store,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import type { Sponsor } from './sponsor-config'

export type { Sponsor }

interface Props {
  campaigns: Sponsor[]
  rotateMs?: number
  onDismiss?: () => void
  onOpenOffer?: (sponsor: Sponsor) => void
  compact?: boolean
}

function formatSec(seconds: number) {
  const clamped = Math.max(0, Math.floor(seconds))
  return `0:${String(clamped).padStart(2, '0')}`
}

export function SponsorCard({
  campaigns,
  rotateMs = 9000,
  onDismiss,
  onOpenOffer,
  compact = false,
}: Props) {
  const [index, setIndex] = useState(0)
  const [hovered, setHovered] = useState(false)
  const [paused, setPaused] = useState(false)
  const [muted, setMuted] = useState(true)
  const [elapsedMs, setElapsedMs] = useState(0)
  const [failedVideoIds, setFailedVideoIds] = useState<Set<string>>(() => new Set())
  const [failedImageIds, setFailedImageIds] = useState<Set<string>>(() => new Set())
  const videoRef = useRef<HTMLVideoElement>(null)

  const safeIndex = campaigns.length > 0 ? index % campaigns.length : 0
  const sponsor = campaigns[safeIndex]
  const total = campaigns.length

  const hasNativeVideo = Boolean(
    sponsor?.videoUrl &&
      !failedVideoIds.has(sponsor.id) &&
      sponsor.mediaType !== 'image' &&
      sponsor.mediaType !== 'none',
  )
  const isMotionSpot = Boolean(
    sponsor && !hasNativeVideo && sponsor.mediaType === 'video' && sponsor.imageUrl && !failedImageIds.has(sponsor.id),
  )
  const isPhoto = Boolean(
    sponsor && !hasNativeVideo && !isMotionSpot && sponsor.imageUrl && !failedImageIds.has(sponsor.id) && sponsor.mediaType !== 'none',
  )

  const slotDurationMs = Math.max(
    4000,
    isMotionSpot && sponsor?.durationSec ? sponsor.durationSec * 1000 : rotateMs,
  )

  // Reset playback state when campaign changes
  useEffect(() => {
    setElapsedMs(0)
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    setPaused(Boolean(reducedMotion))
  }, [sponsor?.id])

  // Auto-play native <video> if present
  useEffect(() => {
    const video = videoRef.current
    if (!video || !hasNativeVideo) return
    if (paused) {
      video.pause()
    } else {
      void video.play().catch(() => setPaused(true))
    }
  }, [hasNativeVideo, paused, sponsor?.id])

  // Smooth timer driving both video spot progress bar and multi-ad rotation
  useEffect(() => {
    if (!sponsor || hovered || paused || total <= 1) return

    const stepMs = 100
    const timer = window.setInterval(() => {
      setElapsedMs((prev) => {
        const next = prev + stepMs
        if (next >= slotDurationMs) {
          setIndex((current) => (current + 1) % total)
          return 0
        }
        return next
      })
    }, stepMs)

    return () => window.clearInterval(timer)
  }, [sponsor, hovered, paused, total, slotDurationMs])

  if (!sponsor) return null

  const go = (delta: number) => {
    setElapsedMs(0)
    setIndex((current) => (current + delta + total) % total)
  }

  const togglePlay = () => {
    const video = videoRef.current
    if (video && hasNativeVideo) {
      if (video.paused) {
        void video.play().then(() => setPaused(false)).catch(() => setPaused(true))
      } else {
        video.pause()
        setPaused(true)
      }
      return
    }
    setPaused((current) => !current)
  }

  const toggleMute = () => {
    const video = videoRef.current
    const next = !muted
    if (video) video.muted = next
    setMuted(next)
  }

  const progress = Math.min(1, elapsedMs / slotDurationMs)
  const durationSec = Math.round(slotDurationMs / 1000)
  const elapsedSec = Math.min(durationSec, Math.floor(elapsedMs / 1000))

  const mediaBlock = hasNativeVideo ? (
    <div className={`sponsor-media${compact ? ' sponsor-media-compact' : ''}`}>
      <video
        ref={videoRef}
        key={sponsor.videoUrl}
        src={sponsor.videoUrl}
        poster={sponsor.imageUrl}
        muted={muted}
        loop
        playsInline
        preload="metadata"
        aria-label={sponsor.mediaAlt}
        onPlay={() => setPaused(false)}
        onPause={() => setPaused(true)}
        onError={() =>
          setFailedVideoIds((prev) => {
            const next = new Set(prev)
            next.add(sponsor.id)
            return next
          })
        }
      />
      <span className="sponsor-media-tag">
        <Film size={11} aria-hidden="true" />
        Video · Anuncio
      </span>
      {onDismiss && (
        <button
          type="button"
          className="sponsor-close-btn sponsor-close-overlay motion-pressable"
          aria-label="Cerrar publicidad"
          title="Cerrar publicidad"
          onClick={onDismiss}
        >
          <X size={15} strokeWidth={2.4} aria-hidden="true" />
          <span>Cerrar</span>
        </button>
      )}
      <div className="sponsor-media-controls">
        <button
          type="button"
          className="sponsor-media-ctrl motion-pressable"
          aria-label={paused ? 'Reproducir video' : 'Pausar video'}
          title={paused ? 'Reproducir' : 'Pausar'}
          onClick={togglePlay}
        >
          {paused ? <Play size={13} aria-hidden="true" /> : <Pause size={13} aria-hidden="true" />}
        </button>
        <button
          type="button"
          className="sponsor-media-ctrl motion-pressable"
          aria-label={muted ? 'Activar sonido' : 'Silenciar video'}
          title={muted ? 'Activar sonido' : 'Silenciar'}
          onClick={toggleMute}
        >
          {muted ? <VolumeX size={13} aria-hidden="true" /> : <Volume2 size={13} aria-hidden="true" />}
        </button>
      </div>
      <div className="sponsor-progress-track" aria-hidden="true">
        <span className="sponsor-progress-bar" style={{ transform: `scaleX(${progress})` }} />
      </div>
    </div>
  ) : isMotionSpot ? (
    <div className={`sponsor-media sponsor-reel${compact ? ' sponsor-media-compact' : ''}`} data-paused={paused}>
      <img
        key={sponsor.id}
        src={sponsor.imageUrl}
        alt={sponsor.mediaAlt}
        className="sponsor-reel-frame"
        onError={() =>
          setFailedImageIds((prev) => {
            const next = new Set(prev)
            next.add(sponsor.id)
            return next
          })
        }
      />
      <div className="sponsor-reel-scrim" aria-hidden="true" />
      <span className="sponsor-media-tag">
        <Film size={11} aria-hidden="true" />
        Video · {formatSec(elapsedSec)} / {formatSec(durationSec)}
      </span>
      {onDismiss && (
        <button
          type="button"
          className="sponsor-close-btn sponsor-close-overlay motion-pressable"
          aria-label="Cerrar publicidad"
          title="Cerrar publicidad"
          onClick={onDismiss}
        >
          <X size={15} strokeWidth={2.4} aria-hidden="true" />
          <span>Cerrar</span>
        </button>
      )}
      <p className="sponsor-reel-caption">{sponsor.tagline}</p>
      <div className="sponsor-media-controls">
        <button
          type="button"
          className="sponsor-media-ctrl motion-pressable"
          aria-label={paused ? 'Reproducir anuncio' : 'Pausar anuncio'}
          title={paused ? 'Reproducir' : 'Pausar'}
          onClick={togglePlay}
        >
          {paused ? <Play size={13} aria-hidden="true" /> : <Pause size={13} aria-hidden="true" />}
        </button>
      </div>
      <div className="sponsor-progress-track" aria-hidden="true">
        <span className="sponsor-progress-bar" style={{ transform: `scaleX(${progress})` }} />
      </div>
    </div>
  ) : isPhoto ? (
    <div className={`sponsor-media${compact ? ' sponsor-media-compact' : ''}`}>
      <img
        key={sponsor.id}
        src={sponsor.imageUrl}
        alt={sponsor.mediaAlt}
        loading="lazy"
        onError={() =>
          setFailedImageIds((prev) => {
            const next = new Set(prev)
            next.add(sponsor.id)
            return next
          })
        }
      />
      <span className="sponsor-media-tag">
        <ImageIcon size={11} aria-hidden="true" />
        Patrocinado
      </span>
      {onDismiss && (
        <button
          type="button"
          className="sponsor-close-btn sponsor-close-overlay motion-pressable"
          aria-label="Cerrar publicidad"
          title="Cerrar publicidad"
          onClick={onDismiss}
        >
          <X size={15} strokeWidth={2.4} aria-hidden="true" />
          <span>Cerrar</span>
        </button>
      )}
      {total > 1 && (
        <div className="sponsor-progress-track" aria-hidden="true">
          <span className="sponsor-progress-bar" style={{ transform: `scaleX(${progress})` }} />
        </div>
      )}
    </div>
  ) : null

  return (
    <aside
      className="sponsor-card"
      aria-label="Publicidad"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div key={sponsor.id} className="motion-panel-swap">
        {mediaBlock}

        <div className="sponsor-body">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-start gap-2.5">
              {!mediaBlock && (
                <span className="sponsor-icon">
                  <Store size={16} strokeWidth={2} aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0">
                <p className="text-[0.65rem] font-semibold uppercase tracking-wider text-[#7d6833]">
                  {sponsor.category}
                </p>
                <p className="mt-0.5 text-[0.88rem] font-semibold leading-snug tracking-tight text-[#242016]">
                  {sponsor.name}
                </p>
                <p className="mt-0.5 text-[0.76rem] leading-relaxed text-[#58513e]">
                  {sponsor.description}
                </p>
              </div>
            </div>

            {!mediaBlock && onDismiss && (
              <button
                type="button"
                className="sponsor-close-btn motion-pressable shrink-0"
                aria-label="Cerrar publicidad"
                title="Cerrar publicidad"
                onClick={onDismiss}
              >
                <X size={15} strokeWidth={2.4} aria-hidden="true" />
                <span>Cerrar</span>
              </button>
            )}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            {sponsor.url ? (
              <a
                className="sponsor-cta motion-pressable"
                href={sponsor.url}
                rel="sponsored noopener noreferrer"
                target="_blank"
              >
                <span>{sponsor.cta}</span>
                <ArrowUpRight size={13} aria-hidden="true" />
              </a>
            ) : (
              <button
                type="button"
                className="sponsor-cta motion-pressable"
                onClick={() => onOpenOffer?.(sponsor)}
              >
                <span>{sponsor.cta}</span>
                <ArrowUpRight size={13} aria-hidden="true" />
              </button>
            )}

            {total > 1 && (
              <div className="sponsor-pager" aria-label={`Anuncio ${safeIndex + 1} de ${total}`}>
                <button
                  type="button"
                  className="sponsor-pager-btn motion-pressable"
                  aria-label="Anuncio anterior"
                  onClick={() => go(-1)}
                >
                  <ChevronLeft size={13} aria-hidden="true" />
                </button>
                <div className="sponsor-dots" role="tablist" aria-label="Cambiar anuncio">
                  {campaigns.map((item, dotIndex) => (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={dotIndex === safeIndex}
                      aria-label={`Ver anuncio de ${item.name}`}
                      className="sponsor-dot"
                      onClick={() => {
                        setElapsedMs(0)
                        setIndex(dotIndex)
                      }}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  className="sponsor-pager-btn motion-pressable"
                  aria-label="Siguiente anuncio"
                  onClick={() => go(1)}
                >
                  <ChevronRight size={13} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </aside>
  )
}

export function SponsorOfferModalContent({ sponsor }: { sponsor: Sponsor }) {
  return (
    <div className="space-y-4">
      {sponsor.imageUrl && (
        <div className="overflow-hidden rounded-2xl border border-[var(--hairline)]">
          {sponsor.videoUrl ? (
            <video
              src={sponsor.videoUrl}
              poster={sponsor.imageUrl}
              controls
              playsInline
              className="aspect-video w-full object-cover"
            />
          ) : (
            <img
              src={sponsor.imageUrl}
              alt={sponsor.mediaAlt}
              className="aspect-video w-full object-cover"
            />
          )}
        </div>
      )}

      <div>
        <p className="label">{sponsor.category} · Anuncio patrocinado</p>
        <h3 className="mt-1 text-xl font-bold tracking-tight text-[var(--ink)]">{sponsor.name}</h3>
        <p className="mt-1 text-sm font-medium text-[var(--accent)]">{sponsor.tagline}</p>
        <p className="muted mt-2 text-sm leading-relaxed">{sponsor.description}</p>
      </div>

      {sponsor.promo && (
        <div className="info-group flex items-start gap-2.5 text-sm">
          <Sparkles size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
          <p className="font-medium text-[var(--ink)]">{sponsor.promo}</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        {sponsor.url && (
          <a
            href={sponsor.url}
            target="_blank"
            rel="sponsored noopener noreferrer"
            className="tool-button primary"
          >
            <span>{sponsor.cta}</span>
            <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        )}
        {sponsor.phone && (
          <a
            href={`tel:${sponsor.phone.replace(/[^\d+]/g, '')}`}
            className="tool-button primary"
          >
            <Phone size={14} aria-hidden="true" />
            <span>Llamar {sponsor.phone}</span>
          </a>
        )}
      </div>
    </div>
  )
}
