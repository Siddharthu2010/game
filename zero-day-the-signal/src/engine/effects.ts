import type { Effect, GameFlags, Scores } from '../types'
import { applyDelta } from '../utils/score'

/**
 * Pure effect application. Given current scores + flags and a list of effects,
 * returns NEW scores + flags. Never mutates inputs, so it is safe with React
 * state and trivial to unit test.
 */
export function applyEffects(
  scores: Scores,
  flags: GameFlags,
  effects: Effect[] | undefined,
): { scores: Scores; flags: GameFlags } {
  if (!effects || effects.length === 0) {
    return { scores: { ...scores }, flags: { ...flags } }
  }

  const nextScores: Scores = { ...scores }
  const nextFlags: GameFlags = { ...flags }

  for (const effect of effects) {
    switch (effect.type) {
      case 'score':
        nextScores[effect.key] = applyDelta(nextScores[effect.key], effect.delta)
        break
      case 'heal':
        nextScores[effect.key] = Math.max(0, Math.min(100, effect.to))
        break
      case 'flag':
        setFlagValue(nextFlags, effect.key, effect.value)
        break
    }
  }

  return { scores: nextScores, flags: nextFlags }
}

/**
 * Set a flag, with special handling for the numeric `flaggedScamEmails`
 * counter so `value: 1` increments instead of overwriting.
 */
function setFlagValue(
  flags: GameFlags,
  key: string,
  value: boolean | number | string,
): void {
  if (key === 'flaggedScamEmails' && typeof value === 'number') {
    flags.flaggedScamEmails = (flags.flaggedScamEmails ?? 0) + value
    return
  }
  // Generic assignment; the index signature on GameFlags allows arbitrary keys.
  ;(flags as Record<string, boolean | number | string>)[key] = value
}
