export interface DiscussionPauseOverlayProps {
  onResume: () => void
}

/**
 * Facilitator overlay: freezes the scene (and any mini-game timer) so the
 * group can talk through the moment before resuming play.
 */
export function DiscussionPauseOverlay({ onResume }: DiscussionPauseOverlayProps) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-[var(--zd-warn)]/50 bg-[var(--zd-panel)] p-6 text-center shadow-2xl">
        <p className="text-xs font-semibold tracking-widest text-[var(--zd-warn)] uppercase">
          ⏸ Paused
        </p>
        <h2 className="mt-2 text-2xl font-bold text-[var(--zd-text)]">Discussion Pause</h2>
        <p className="mt-3 text-sm text-[var(--zd-muted)]">
          Freeze the scene and talk it through with your group.
        </p>
        <button
          type="button"
          onClick={onResume}
          className="mt-5 w-full rounded-xl bg-[var(--zd-warn)] px-4 py-3 text-sm font-bold text-[var(--zd-on-accent)] transition-opacity hover:opacity-90"
        >
          Resume
        </button>
      </div>
    </div>
  )
}