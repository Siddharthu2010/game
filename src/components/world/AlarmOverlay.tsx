import { useEffect, useState, type JSX } from 'react'
import type { AlarmLevel } from '../../game/core/types'

export interface AlarmOverlayProps {
  alarm: AlarmLevel
  paused: boolean
}

/**
 * DOM-side alarm effect over the world: a coloured edge vignette, and for
 * `critical` a red pulse plus faint CRT scanlines. Nothing at alarm=none.
 *
 * Never interactive (`pointer-events-none`) and inert under
 * prefers-reduced-motion or Discussion Pause: the tint stays, the pulse stops.
 */
export function AlarmOverlay({ alarm, paused }: AlarmOverlayProps): JSX.Element | null {
  const reducedMotion = usePrefersReducedMotion()
  if (alarm === 'none') return null

  const pulse = alarm === 'critical' && !paused && !reducedMotion
  const color = alarm === 'critical' ? 'var(--zd-danger)' : 'var(--zd-warn)'
  const spread = alarm === 'critical' ? '14%' : '9%'

  return (
    // z-25: above the window scrim (the danger stays visible while a terminal
    // is open) but below the chrome, the banner, the dpad and the text box.
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[25]">
      {/* Edge vignette in the alarm colour. */}
      <div
        className={`absolute inset-0 ${pulse ? 'animate-pulse' : ''}`}
        style={{
          boxShadow: `inset 0 0 72px 24px color-mix(in srgb, ${color} ${spread}, transparent)`,
        }}
      />
      {/* Thin wash so the whole room reads red/amber. */}
      <div
        className={`absolute inset-0 ${pulse ? 'animate-pulse' : ''}`}
        style={{ backgroundColor: `color-mix(in srgb, ${color} 6%, transparent)` }}
      />
      {alarm === 'critical' && (
        <div
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'repeating-linear-gradient(0deg, var(--zd-wash-25) 0px, var(--zd-wash-25) 1px, transparent 1px, transparent 4px)',
          }}
        />
      )}
    </div>
  )
}

/** True when the user asked for reduced motion; the alarm stops pulsing. */
function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return reduced
}
