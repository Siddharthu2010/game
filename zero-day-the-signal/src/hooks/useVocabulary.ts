import { useCallback } from 'react'
import { useGameStore } from '../store/gameStore'
import type { Text } from '../types'
import { resolveText } from '../utils/text'

/**
 * Bound text resolution for the current audience tier.
 *
 * @returns `tier` and a `t()` function that turns any `Text` (string or
 *   LocalizedText) into the string for the active tier.
 */
export function useVocabulary() {
  const tier = useGameStore((s) => s.audienceTier)
  const t = useCallback((text: Text): string => resolveText(text, tier), [tier])
  return { tier, t }
}
