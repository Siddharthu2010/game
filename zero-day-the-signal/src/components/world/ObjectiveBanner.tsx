import type { JSX } from 'react'
import type { AlarmLevel } from '../../game/core/types'

export interface ObjectiveBannerProps {
  text: string
  alarm: AlarmLevel
}

/**
 * One-line quest tracker pinned top-centre. Slides/fades in whenever the
 * objective text changes (via `zd-fade-in`, which the global reduced-motion
 * block already neutralises), and escalates colour with the alarm level.
 */
export function ObjectiveBanner({ text, alarm }: ObjectiveBannerProps): JSX.Element | null {
  if (!text) return null

  const tone =
    alarm === 'critical'
      ? 'border-[var(--zd-danger)] bg-[var(--zd-danger)] text-[var(--zd-on-accent)]'
      : alarm === 'warn'
        ? 'border-[var(--zd-warn)] bg-[var(--zd-panel)] text-[var(--zd-warn)]'
        : 'border-[var(--zd-border)] bg-[var(--zd-panel)] text-[var(--zd-text)]'

  return (
    <div
      // BELOW the window chrome (z-30) and its scrim (z-20). At z-40 this sat on
      // top of every anchored window and ate its title bar — the Route 9 drive
      // window read "ROUTE 9 —" with the rest of the caption under the banner.
      className="pointer-events-none absolute inset-x-0 top-14 z-10 flex justify-center px-3"
      aria-live="polite"
    >
      <div
        key={text}
        className={`zd-fade-in flex max-w-[640px] items-center gap-2 rounded border-2 px-3 py-1.5 shadow-[3px_3px_0_var(--zd-wash-20)] ${tone}`}
      >
        {alarm !== 'none' && (
          <span aria-hidden="true" className="flex-none font-mono text-xs font-bold">
            ⚠
          </span>
        )}
        <span className="flex-none font-mono text-[9px] font-bold uppercase tracking-widest opacity-70">
          Objective
        </span>
        <span className="min-w-0 truncate text-sm font-medium leading-snug">{text}</span>
      </div>
    </div>
  )
}
