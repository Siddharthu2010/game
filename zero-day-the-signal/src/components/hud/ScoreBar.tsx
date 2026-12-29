import type { ScoreKey } from '../../types'
import { SCORE_LABELS, scoreColor, scoreLabel } from '../../utils/score'

export interface ScoreBarProps {
  scoreKey: ScoreKey
  /** Current value, 0..100. */
  value: number
}

/**
 * A single live meter (Security / AI Smarts / Privacy). The fill width tracks
 * `value` so the bars visibly move as effects are applied.
 */
export function ScoreBar({ scoreKey, value }: ScoreBarProps) {
  const pct = Math.max(0, Math.min(100, value))
  return (
    <div className="w-full">
      <div className="mb-0.5 flex items-center justify-between text-[11px]">
        <span className="font-medium text-[var(--zd-text)]">{SCORE_LABELS[scoreKey]}</span>
        <span className="text-[var(--zd-muted)]">{scoreLabel(value)}</span>
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-[var(--zd-wash-10)]"
        role="meter"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={SCORE_LABELS[scoreKey]}
      >
        <div
          className="h-full rounded-full transition-all duration-500 ease-out"
          style={{ width: `${pct}%`, background: scoreColor(scoreKey) }}
        />
      </div>
    </div>
  )
}
