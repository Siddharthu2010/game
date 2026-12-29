import type { ScoreKey, Scores } from '../types'

/** Clamp a number into [min, max]. */
export function clamp(n: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, n))
}

/** Apply a score delta, clamped to [0, 100]. Returns the new value. */
export function applyDelta(current: number, delta: number): number {
  return clamp(current + delta)
}

/** Sum of all three meters (0..300). Used for ending thresholds. */
export function totalScore(scores: Scores): number {
  return scores.security + scores.aiSmarts + scores.privacy
}

/** Convert a 0..100 meter to a 0..1 fraction for bar width. */
export function scoreToFraction(value: number): number {
  return clamp(value) / 100
}

/** CSS color token for a meter, so the three bars read distinctly. */
export function scoreColor(key: ScoreKey): string {
  switch (key) {
    case 'security':
      return 'var(--zd-security)'
    case 'aiSmarts':
      return 'var(--zd-ai)'
    case 'privacy':
      return 'var(--zd-privacy)'
  }
}

/** Human label for a meter value, e.g. "Critical" / "Strong". */
export function scoreLabel(value: number): string {
  if (value >= 80) return 'Strong'
  if (value >= 60) return 'Steady'
  if (value >= 40) return 'Shaky'
  if (value >= 20) return 'Weak'
  return 'Critical'
}

/** Ordered list of the three keys, handy for iterating UI. */
export const SCORE_KEYS: readonly ScoreKey[] = ['security', 'aiSmarts', 'privacy']

/** Pretty display names for the three meters. */
export const SCORE_LABELS: Record<ScoreKey, string> = {
  security: 'Security',
  aiSmarts: 'AI Smarts',
  privacy: 'Privacy',
}
