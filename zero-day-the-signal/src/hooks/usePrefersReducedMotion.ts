import { useEffect, useState } from 'react'

const QUERY = '(prefers-reduced-motion: reduce)'

/**
 * The user's reduced-motion preference, live.
 *
 * One hook for the whole game: the world (alarm shake, glitch bursts, light
 * flicker) and the DOM overlays (typewriter, pulse) must agree, or a player who
 * asked for calm gets a shaking canvas behind a static dialogue box.
 *
 * Subscribes rather than reading once, because the OS setting can change mid-run.
 */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia(QUERY).matches)

  useEffect(() => {
    const mq = window.matchMedia(QUERY)
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  return reduced
}
