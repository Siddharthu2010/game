import { useGameStore } from '../../store/gameStore'
import { SCORE_KEYS, totalScore } from '../../utils/score'
import { ScoreBar } from './ScoreBar'

/**
 * The three live meters plus a running total. Reads scores straight from the
 * store so every applied effect animates the bars in real time.
 */
export function ScoreBars() {
  const scores = useGameStore((s) => s.scores)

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
