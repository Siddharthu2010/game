import { useGameStore } from '../../store/gameStore'
import { SCORE_KEYS, totalScore } from '../../utils/score'
import { ScoreBar } from './ScoreBar'

export interface ScoreBarsProps {
  /**
   * The in-game overlay version: no card, no total, tighter spacing. It sits inside the
   * game window at the bottom right, so it has to be small enough not to cover the road.
   */
  compact?: boolean
}

/**
 * The three live meters plus a running total. Reads scores straight from the
 * store so every applied effect animates the bars in real time.
 */
export function ScoreBars({ compact = false }: ScoreBarsProps) {
  const scores = useGameStore((s) => s.scores)

  if (compact) {
    return (
      <div className="space-y-1 rounded-lg border border-[var(--zd-border)] bg-[var(--zd-panel)]/90 p-2 shadow-sm backdrop-blur-sm">
        {SCORE_KEYS.map((key) => (
          <ScoreBar key={key} scoreKey={key} value={scores[key]} compact />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-2 rounded-xl border border-[var(--zd-border)] bg-[var(--zd-wash-20)] p-3">
      {SCORE_KEYS.map((key) => (
        <ScoreBar key={key} scoreKey={key} value={scores[key]} />
      ))}
      <div className="border-t border-[var(--zd-border)] pt-1 text-right text-[11px] text-[var(--zd-muted)]">
        Total {totalScore(scores)} / 300
      </div>
    </div>
  )
}
