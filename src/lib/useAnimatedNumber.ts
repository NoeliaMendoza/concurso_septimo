import { useEffect, useRef, useState } from 'react'

/**
 * Smoothly interpolates numeric values with an iOS-style ease-out deceleration.
 * Falls back to instant updates when `prefers-reduced-motion` is enabled.
 */
export function useAnimatedNumber(target: number, durationMs = 360) {
  const [display, setDisplay] = useState(target)
  const currentRef = useRef(target)

  useEffect(() => {
    const start = currentRef.current
    if (start === target) return

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion || durationMs <= 0) {
      currentRef.current = target
      setDisplay(target)
      return
    }

    let frame = 0
    const startTime = performance.now()

    const tick = (now: number) => {
      const elapsed = now - startTime
      const progress = Math.min(elapsed / durationMs, 1)
      // Quintic ease-out mirrors Apple's smooth numeric deceleration
      const eased = 1 - Math.pow(1 - progress, 4)
      const next = start + (target - start) * eased
      currentRef.current = next
      setDisplay(next)

      if (progress < 1) {
        frame = requestAnimationFrame(tick)
      } else {
        currentRef.current = target
        setDisplay(target)
      }
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, durationMs])

  return display
}
