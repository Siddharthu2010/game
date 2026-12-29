import { storyGraph } from '../../content'
import { useStory } from '../../hooks/useStory'

/**
 * A compact 6-dot campaign tracker. Dots at or before the current episode are
 * filled; the current one is ringed. Gives players a sense of progress.
 */
export function ProgressTrack() {
  const { node } = useStory()
  const current = node?.episode ?? 0

  return (
    <div className="flex items-center gap-1.5" aria-label={`Episode ${current} of 6`}>
      {storyGraph.episodes.map((ep) => {
        const done = ep.episode < current
        const active = ep.episode === current
        return (
          <span
            key={ep.episode}
            title={`Episode ${ep.episode}: ${ep.title}`}
            className={`h-2.5 w-2.5 rounded-full transition-colors ${
              active
                ? 'ring-2 ring-[var(--zd-security)]'
                : done
                  ? ''
                  : 'opacity-40'
            }`}
            style={{
              background: done || active ? 'var(--zd-security)' : 'var(--zd-border)',
            }}
          />
        )
      })}
    </div>
  )
}
