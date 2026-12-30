import { useStory } from '../../hooks/useStory'
import { useVocabulary } from '../../hooks/useVocabulary'

export interface TopBarProps {
  onOpenSettings: () => void
  onTogglePause: () => void
  paused: boolean
}

/**
 * Sticky status bar shown during play: current episode + in-fiction clock on the
 * left, facilitator controls (Discussion Pause, Settings) on the right.
 */
export function TopBar({ onOpenSettings, onTogglePause, paused }: TopBarProps) {
  const { episode } = useStory()
  const { t } = useVocabulary()

  // pr-16 keeps the buttons clear of the theme toggle floated in the window corner.
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--zd-border)] bg-[var(--zd-wash-20)] py-2 pl-4 pr-16">
      <div className="flex min-w-0 items-center gap-3">
        <span className="rounded bg-[var(--zd-security)]/15 px-2 py-0.5 text-xs font-semibold text-[var(--zd-security)]">
          EP{episode?.episode ?? '–'}
        </span>
        <span className="truncate text-sm font-medium text-[var(--zd-text)]">
          {episode?.title ?? ''}
        </span>
        <span className="hidden text-xs text-[var(--zd-muted)] sm:inline">
          {episode ? t(episode.clock) : ''}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onTogglePause}
          className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
            paused
              ? 'bg-[var(--zd-warn)] text-[var(--zd-on-accent)]'
              : 'bg-[var(--zd-wash-5)] text-[var(--zd-text)] hover:bg-[var(--zd-wash-10)]'
          }`}
          title="Pause the story for a discussion"
        >
          {paused ? 'Resume' : 'Discussion Pause'}
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="rounded-lg bg-[var(--zd-wash-5)] px-3 py-2 text-xs font-semibold text-[var(--zd-text)] hover:bg-[var(--zd-wash-10)]"
          title="Audience & save settings"
        >
          Settings
        </button>
      </div>
    </div>
  )
}
