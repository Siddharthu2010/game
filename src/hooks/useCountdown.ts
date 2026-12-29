import { useCallback, useEffect, useRef, useState } from 'react'

export interface Countdown {
  /** Whole seconds left (never negative). */
  remaining: number
  /** True once the countdown has reached zero. */
  expired: boolean
  /** Restart from the original total. */
  reset: () => void
}

/**
 * A pausable countdown timer for time-boxed mini-games (e.g. the scammer call,
 * the 90-second gauntlet). When `running` is false (Discussion Pause, or no
 * timer), the clock holds its value.
 *
 * @param totalSeconds Initial duration; omit/undefined for "no timer".
 * @param running Whether the clock is ticking.
 */
export function useCountdown(totalSeconds?: number, running: boolean = true): Countdown {
  const [remaining, setRemaining] = useState(totalSeconds ?? 0)
  const remainingRef = useRef(remaining)

  // Keep the ref in sync so the interval never closes over a stale value.
  useEffect(() => {
    remainingRef.current = remaining
  }, [remaining])

  // Reset whenever the configured total changes.
  useEffect(() => {
    const next = totalSeconds ?? 0
    remainingRef.current = next
    setRemaining(next)
  }, [totalSeconds])

  useEffect(() => {
    if (!running || totalSeconds == null) return
    const id = setInterval(() => {
      if (remainingRef.current <= 0) {
        clearInterval(id)
        return
      }
      remainingRef.current -= 1
      setRemaining(remainingRef.current)
    }, 1000)
    return () => clearInterval(id)
  }, [running, totalSeconds])

  const reset = useCallback(() => {
    const next = totalSeconds ?? 0
    remainingRef.current = next
    setRemaining(next)
  }, [totalSeconds])

  const expired = totalSeconds != null && totalSeconds > 0 && remaining <= 0

  return { remaining, expired, reset }
}
