import { useStory } from '../../hooks/useStory'
import { useVocabulary } from '../../hooks/useVocabulary'

/**
 * A one-line "Episode X of 6 — Title" label with the tier-aware subtitle.
 * Used at the top of a scene for context.
 */
export function EpisodeIndicator() {
  const { episode } = useStory()
  const { t } = useVocabulary()
  if (!episode) return null

  return (
    <div className="mb-3">
      <div className="text-[11px] uppercase tracking-widest text-[var(--zd-muted)]">
        Episode {episode.episode} of 6 · Part {episode.part}
      </div>
      <h2 className="text-lg font-semibold text-[var(--zd-text)]">{episode.title}</h2>
      <p className="text-sm text-[var(--zd-muted)]">{t(episode.subtitle)}</p>
    </div>
  )
}
