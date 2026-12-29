/**
 * Formatting helpers for timers, crack-times, and in-fiction clocks.
 * Pure + side-effect free so they are trivial to unit test.
 */

/** Format a countdown in seconds as M:SS (e.g. 90 => "1:30"). */
export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds))
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${m}:${String(rem).padStart(2, '0')}`
}

/**
 * Render an estimated crack time in a punchy, human label.
 * Examples: 45 => "3 minutes", 3.15e9 => "~99 years".
 */
export function formatCrackTime(seconds: number): string {
  if (seconds < 1) return 'instantly'
  if (seconds < 60) return `${Math.round(seconds)} seconds`
  if (seconds < 3600) return `${Math.round(seconds / 60)} minutes`
  if (seconds < 86_400) return `${Math.round(seconds / 3600)} hours`
  if (seconds < 31_557_600) return `${Math.round(seconds / 86_400)} days`
  if (seconds < 31_557_600 * 100) return `${Math.round(seconds / 31_557_600)} years`
  if (seconds < 31_557_600 * 1_000_000) return `${Math.round(seconds / 31_557_600 / 1000)}k years`
  if (seconds === Infinity) return 'forever'
  return `${(seconds / 31_557_600).toExponential(1)} years`
}

/** Format a millisecond timestamp as an in-fiction clock, e.g. "6:04 PM". */
export function formatClock(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })
}

/** Truncate a long string for compact UI, appending an ellipsis. */
export function truncate(text: string, max: number): string {
  return text.length <= max ? text : text.slice(0, max - 1).trimEnd() + '…'
}
