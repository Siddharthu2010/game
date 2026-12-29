import type { JSX } from 'react'

export interface WorldSubtitlesProps {
  /** The line to float, or null for nothing. */
  text: string | null
}

/**
 * A thought, read while the world keeps moving.
 *
 * This exists so a scene can be IN the world instead of over it. The night drive is
 * the only thing that uses it: the beat's narration appears here, at the bottom of the
 * frame, while the player is still driving — so the road and the thought happen at the
 * same time, which is what a drive actually feels like, and there is no window to shut
 * before the next thing can happen.
 *
 * Deliberately NOT window chrome: no title bar, no button, nothing that can be
 * focused or answered. Nothing here can block a verb.
 */
export function WorldSubtitles({ text }: WorldSubtitlesProps): JSX.Element | null {
  if (!text) return null

  return (
    // ABOVE the lanes, below the objective banner. This had to move: a drive happens in
    // the middle band of the frame, where the road is, so a thought parked near the
    // bottom of the screen sat on top of the car — the one thing the player must be able
    // to see while steering. Up here it reads over pavement, which never moves.
    <div
      className="pointer-events-none absolute inset-x-0 top-16 z-10 flex justify-center px-4 sm:top-20"
      aria-live="polite"
    >
      <p
        key={text}
        className="zd-fade-in max-w-[30rem] rounded border border-[var(--zd-border)] bg-[color-mix(in_srgb,var(--zd-panel)_72%,transparent)] px-3 py-1.5 text-center font-mono text-[11px] leading-snug text-[var(--zd-muted)] shadow backdrop-blur-[2px] sm:text-[12px]"
      >
        {text}
      </p>
    </div>
  )
}
