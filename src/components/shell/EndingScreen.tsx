import { getEnding } from '../../engine/endings'
import { useVocabulary } from '../../hooks/useVocabulary'
import { useGameStore } from '../../store/gameStore'
import { totalScore } from '../../utils/score'
import { ScoreBars } from '../hud/ScoreBars'
import { ProxyPlaybook } from './ProxyPlaybook'

/**
 * Post-game screen: the resolved ending title + blurb (tier-aware), the final
 * meters, the decision recap, and a way back to the start.
 */
export function EndingScreen() {
  const ending = useGameStore((s) => s.ending)
  const scores = useGameStore((s) => s.scores)
  const resetGame = useGameStore((s) => s.resetGame)
  const { t } = useVocabulary()

  if (!ending) return null

  const def = getEnding(ending)

  return (
    <div className="zd-scanlines flex min-h-full items-start justify-center p-4">
      <div className="w-full max-w-xl space-y-5 rounded-2xl border border-[var(--zd-border)] bg-[var(--zd-panel)] p-6 shadow-2xl sm:p-8">
        <div className="text-center">
          <p className="text-xs font-semibold tracking-widest text-[var(--zd-security)] uppercase">
            Game Over
          </p>
          <h1 className="mt-2 text-3xl font-bold text-[var(--zd-text)] sm:text-4xl">
            {t(def.title)}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[var(--zd-muted)]">
            {t(def.blurb)}
          </p>
          <p className="mt-2 text-xs text-[var(--zd-muted)]">
            Final total:{' '}
            <span className="font-semibold text-[var(--zd-security)]">
              {totalScore(scores)} / 300
            </span>
          </p>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold tracking-wider text-[var(--zd-muted)] uppercase">
            Final meters
          </p>
          <ScoreBars />
        </div>

        <ProxyPlaybook />

        <button
          type="button"
          onClick={() => resetGame()}
          className="w-full rounded-xl bg-[var(--zd-security)] px-4 py-3 text-sm font-bold text-[var(--zd-on-accent)] transition-opacity hover:opacity-90"
        >
          Play again
        </button>
      </div>
    </div>
  )
}