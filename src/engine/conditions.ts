import type { Condition, GameFlags, Scores } from '../types'

/**
 * Evaluate a declarative condition against the current scores + flags.
 * Used to gate choices ("only show if you already shared the password") and to
 * branch narrative based on prior mistakes.
 */
export function evaluateCondition(
  condition: Condition,
  scores: Scores,
  flags: GameFlags,
): boolean {
  switch (condition.type) {
    case 'flag': {
      const actual = (flags as Record<string, unknown>)[condition.key]
      if (condition.equals === undefined) {
        // Truthy check.
        return Boolean(actual)
      }
      return actual === condition.equals
    }
    case 'scoreAtLeast':
      return scores[condition.key] >= condition.value
    case 'scoreAtMost':
      return scores[condition.key] <= condition.value
    case 'and':
      return condition.all.every((c) => evaluateCondition(c, scores, flags))
    case 'or':
      return condition.any.some((c) => evaluateCondition(c, scores, flags))
    case 'not':
      return !evaluateCondition(condition.cond, scores, flags)
  }
}

/** Filter a list of choices down to those whose condition passes. */
export function filterChoices<T extends { condition?: Condition }>(
  choices: T[],
  scores: Scores,
  flags: GameFlags,
): T[] {
  return choices.filter((choice) => {
    if (!choice.condition) return true
    return evaluateCondition(choice.condition, scores, flags)
  })
}
