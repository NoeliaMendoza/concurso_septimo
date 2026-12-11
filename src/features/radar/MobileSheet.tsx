import { useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { ChevronUp } from 'lucide-react'

export type SheetDetent = 'peek' | 'half' | 'full'

interface Props {
  detent: SheetDetent
  onDetentChange: (detent: SheetDetent) => void
  peekTitle: string
  peekMeta?: string
  peekLevel?: 'high' | 'medium' | 'low' | 'unknown'
  children: ReactNode
}

export function MobileSheet({
  detent,
  onDetentChange,
  peekTitle,
  peekMeta,
  peekLevel,
  children,
}: Props) {
  const sheetRef = useRef<HTMLDivElement>(null)
  const dragStartY = useRef<number | null>(null)
  const dragStartHeight = useRef<number>(0)
  const movedRef = useRef(false)
  const [dragHeight, setDragHeight] = useState<number | null>(null)

  const cycleDetent = () => {
    if (detent === 'peek') onDetentChange('half')
    else if (detent === 'half') onDetentChange('full')
    else onDetentChange('peek')
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const el = sheetRef.current
    if (!el) return
    el.setPointerCapture(event.pointerId)
    dragStartY.current = event.clientY
    dragStartHeight.current = el.getBoundingClientRect().height
    movedRef.current = false
  }

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragStartY.current === null) return
    const delta = dragStartY.current - event.clientY
    if (Math.abs(delta) > 6) movedRef.current = true
    if (!movedRef.current) return

    const minH = 76
    const maxH = Math.max(260, window.innerHeight - 168)
    const next = Math.max(minH, Math.min(maxH, dragStartHeight.current + delta))
    setDragHeight(next)
  }

  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    if (dragStartY.current === null) return
    const el = sheetRef.current
    if (el && el.hasPointerCapture(event.pointerId)) {
      el.releasePointerCapture(event.pointerId)
    }

    const delta = dragStartY.current - event.clientY
    const finalHeight = dragHeight ?? dragStartHeight.current
    dragStartY.current = null
    setDragHeight(null)

    if (!movedRef.current) {
      cycleDetent()
      return
    }

    const vh = window.innerHeight
    // Snap smoothly to nearest detent with slight directional velocity bias
    if (delta > 36) {
      onDetentChange(detent === 'peek' ? 'half' : 'full')
      return
    }
    if (delta < -36) {
      onDetentChange(detent === 'full' ? 'half' : 'peek')
      return
    }

    if (finalHeight < vh * 0.24) onDetentChange('peek')
    else if (finalHeight < vh * 0.6) onDetentChange('half')
    else onDetentChange('full')
  }

  return (
    <div
      ref={sheetRef}
      className={`mobile-sheet motion-sheet${dragHeight !== null ? ' is-dragging' : ''}`}
      data-detent={detent}
      style={dragHeight !== null ? { height: `${dragHeight}px` } : undefined}
      role="region"
      aria-label="Panel de detalles"
    >
      {/* Draggable / Tap-to-expand iOS Handle Header */}
      <div
        className="sheet-handle-zone"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        <span className="sheet-grabber" aria-hidden="true" />
        <div className="mt-2 flex w-full items-center justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[0.9rem] font-semibold tracking-tight text-[var(--ink)]">
              {peekTitle}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {peekMeta && (
              <span
                className="score-badge"
                data-level={peekLevel ?? 'unknown'}
              >
                {peekMeta}
              </span>
            )}
            <button
              type="button"
              className="grid h-7 w-7 place-items-center rounded-full bg-[var(--glass-recessed)] text-[var(--ink-secondary)]"
              aria-label={detent === 'full' ? 'Contraer panel' : 'Expandir panel'}
              onClick={(event) => {
                event.stopPropagation()
                cycleDetent()
              }}
            >
              <ChevronUp
                size={15}
                className="transition-transform duration-300"
                style={{
                  transform: detent === 'full' ? 'rotate(180deg)' : 'rotate(0deg)',
                }}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable Sheet Content (visible in half / full detents) */}
      <div
        className="ios-scroll flex-1 px-4 pb-4 pt-1"
        aria-hidden={detent === 'peek'}
      >
        {children}
      </div>
    </div>
  )
}
