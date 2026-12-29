import { useState } from 'react'
import type { RecoveryChecklistData } from '../content/minigameData'
import type { MiniGameProps, MiniGameResult } from '../types'

/**
 * Damage Control (Recovery Checklist) — Devon clicked a phishing link; put the
 * incident-response steps back in the right order before the damage spreads.
 *
 * Outcome rules:
 *  - success: the order matches the correct sequence exactly.
 *  - partial: at least half of the steps sit in the right position.
 *  - fail  : fewer than half are in place.
 */
export default function RecoveryChecklist(props: MiniGameProps<RecoveryChecklistData>) {
  const { data, paused, onComplete } = props
  const options = data?.options ?? []
  const correctOrder = data?.correctOrder ?? []

  const [order, setOrder] = useState<string[]>(options)
  const [grade, setGrade] = useState<MiniGameResult | null>(null)
  const confirmed = grade !== null

  const total = correctOrder.length
  const inPlace = order.filter((step, index) => correctOrder[index] === step).length

  function move(index: number, delta: 1 | -1) {
    if (paused || confirmed) return
    setOrder((prev) => {
      const target = index + delta
      if (target < 0 || target >= prev.length) return prev
      const next = [...prev]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      return next
    })
  }

  function handleConfirm() {
    const exact = inPlace === total && order.length === total
    setGrade({
      outcome: exact ? 'success' : inPlace * 2 >= total ? 'partial' : 'fail',
      score01: inPlace / total,
      details: { inPlace, total },
    })
  }

  function handleContinue() {
    if (grade) onComplete(grade)
  }

  if (options.length === 0 || correctOrder.length === 0) {
    return <p className="text-sm text-[var(--zd-muted)]">No recovery steps configured.</p>
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--zd-muted)]">
        Devon clicked a phishing link and his account is in play. Put the incident-response steps
        back in the right order. Contain first, then lock everything down.
      </p>

      <ol className="space-y-2">
        {order.map((step, index) => {
          const right = confirmed && correctOrder[index] === step
          const expected = correctOrder[index]
          return (
            <li
              key={step}
              className={`flex items-center gap-2 rounded-xl border bg-[var(--zd-wash-20)] p-3 ${
                confirmed
                  ? right
                    ? 'border-[var(--zd-privacy)]/60'
                    : 'border-[var(--zd-danger)]/60'
                  : 'border-[var(--zd-border)]'
              }`}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--zd-wash-10)] text-xs font-semibold text-[var(--zd-muted)]">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-[var(--zd-text)]">{step}</p>
                {confirmed && !right && expected && (
                  <p className="mt-0.5 text-[11px] text-[var(--zd-muted)]">
                    Correct step for slot {index + 1}: {expected}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 flex-col gap-1">
                <button
                  type="button"
                  disabled={paused || confirmed || index === 0}
                  onClick={() => move(index, -1)}
                  aria-label={`Move "${step}" up`}
                  className="rounded border border-[var(--zd-border)] px-2 py-0.5 text-xs text-[var(--zd-muted)] transition-colors hover:border-[var(--zd-text)] hover:text-[var(--zd-text)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ▲
                </button>
                <button
                  type="button"
                  disabled={paused || confirmed || index === order.length - 1}
                  onClick={() => move(index, 1)}
                  aria-label={`Move "${step}" down`}
                  className="rounded border border-[var(--zd-border)] px-2 py-0.5 text-xs text-[var(--zd-muted)] transition-colors hover:border-[var(--zd-text)] hover:text-[var(--zd-text)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ▼
                </button>
              </div>
            </li>
          )
        })}
      </ol>

      {grade === null ? (
        <button
          type="button"
          disabled={paused}
          onClick={handleConfirm}
          className="w-full rounded-lg bg-[var(--zd-security)] px-4 py-2 text-sm font-semibold text-[var(--zd-on-accent)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Confirm order
        </button>
      ) : (
        <>
          <p className="text-xs text-[var(--zd-muted)]">
            {inPlace} of {total} steps in the right place.{' '}
            {grade.outcome === 'success'
              ? 'Textbook incident response.'
              : grade.outcome === 'partial'
                ? 'Halfway there. Check the order again.'
                : 'That order cost time. The damage spread.'}
          </p>
          <button
            type="button"
            onClick={handleContinue}
            className="w-full rounded-lg bg-[var(--zd-security)] px-4 py-2 text-sm font-semibold text-[var(--zd-on-accent)] transition-opacity hover:opacity-90"
          >
            Continue
          </button>
        </>
      )}
    </div>
  )
}
