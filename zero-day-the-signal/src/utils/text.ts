import type { AudienceTier, Text } from '../types'

/**
 * Resolve a `Text` (plain string or tier-aware LocalizedText) to a single string
 * for the given audience tier. Falls back to `default`, then to any tier value.
 */
export function resolveText(text: Text, tier: AudienceTier): string {
  if (typeof text === 'string') return text
  return text[tier] ?? text.default ?? text.teens ?? text.kids ?? text.adults ?? ''
}

/** Display name + description for each audience tier (settings UI). */
export const TIER_INFO: Record<AudienceTier, { label: string; blurb: string }> = {
  kids: { label: 'Kids (8–12)', blurb: 'Short, playful sentences. Simple vocabulary.' },
  teens: { label: 'Teens (13–17)', blurb: 'Direct and casual. The default tone.' },
  adults: { label: 'Adults', blurb: 'Precise, real-world framing and terminology.' },
}
