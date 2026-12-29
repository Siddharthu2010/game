import { useRef, useState } from 'react'
import type { BotWallData, BotWallPrompt } from '../content/minigameData'
import type { MiniGameOutcome, MiniGameProps, MiniGameResult } from '../types'

/** The two possible responses to a "verify you're human" prompt. */
type BotWallAction = 'complete' | 'close'

/**
 * The Bot Wall — two pop-ups claim to "verify you're human." One is a genuine
 * in-browser check; one is a scam trying to trick you into running a system
 * command. Decide what to do with each, then submit.
 *
 * Outcome rules:
 *  - success: correct action on every prompt.
 *  - fail   : you attempted "Complete" on the fake prompt.
 *  - partial: otherwise.
 */
export default function BotWall(props: MiniGameProps<BotWallData>) {
  const { data, paused, onComplete } = props
  const prompts: BotWallPrompt[] = data?.prompts ?? []
  const total = prompts.length

  const [actions, setActions] = useState<Record<string, BotWallAction>>({})
  const [submitted, setSubmitted] = useState(false)
  const [report, setReport] = useState<MiniGameResult | null>(null)
  const calledRef = useRef(false)

  const decidedCount = prompts.filter((p) => actions[p.id] !== undefined).length
  const allDecided = total > 0 && decidedCount === total
  const correct = prompts.filter((p) => actions[p.id] === correctAction(p)).length
  const attemptedCompleteOnFake = prompts.some((p) => p.isFake && actions[p.id] === 'complete')

  function decide(promptId: string, action: BotWallAction) {
    if (paused || submitted) return
    setActions((prev) => ({ ...prev, [promptId]: action }))
  }

  function handleSubmit() {
    if (paused || submitted || !allDecided) return
    let outcome: MiniGameOutcome
    if (correct === total) {
      outcome = 'success'
    } else if (attemptedCompleteOnFake) {
      outcome = 'fail'
    } else {
      outcome = 'partial'
    }
    setReport({ outcome, score01: total > 0 ? correct / total : 0, details: { correct, total } })
    setSubmitted(true)
  }

  function handleContinue() {
    if (calledRef.current || !report) return
    calledRef.current = true
    onComplete(report)
  }

  if (total === 0) {
    return <p className="text-sm text-[var(--zd-muted)]">No verification prompts configured.</p>
  }

  const copy = report ? outcomeCopy(report.outcome) : null

  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--zd-muted)]">
        Two pop-ups claim to “verify you’re human.” One is a real check; one is a scam trying to get
        you to run a command on your computer. Decide what to do with each, then submit.
      </p>

      <div className="space-y-3">
        {prompts.map((prompt) => {
          const chosen = actions[prompt.id]
          const isRight = chosen === correctAction(prompt)
          return (
            <div
              key={prompt.id}
              className={`rounded-xl border bg-[var(--zd-wash-20)] p-3 ${
                submitted && prompt.isFake
                  ? 'border-[var(--zd-danger)]/60'
                  : 'border-[var(--zd-border)]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-[var(--zd-text)]">{prompt.label}</p>
                {submitted && prompt.isFake && (
                  <span className="shrink-0 rounded bg-[var(--zd-danger)]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--zd-danger)]">
                    Scam
                  </span>
                )}
              </div>
              {prompt.detail && (
                <p className="mt-1 text-xs text-[var(--zd-muted)]">{prompt.detail}</p>
              )}
              <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={prompt.label}>
                <button
                  type="button"
                  disabled={paused || submitted}
                  aria-pressed={chosen === 'complete'}
                  onClick={() => decide(prompt.id, 'complete')}
                  className={actionButtonClass(chosen === 'complete')}
                >
                  Complete verification
                </button>
                <button
                  type="button"
                  disabled={paused || submitted}
                  aria-pressed={chosen === 'close'}
                  onClick={() => decide(prompt.id, 'close')}
                  className={actionButtonClass(chosen === 'close')}
                >
                  Close / Report
                </button>
              </div>
              {submitted && (
                <p
                  className={`mt-2 text-[11px] font-semibold ${
                    isRight ? 'text-[var(--zd-security)]' : 'text-[var(--zd-danger)]'
                  }`}
                >
                  {verdictText(prompt, isRight)}
                </p>
              )}
            </div>
          )
        })}
      </div>

      {!submitted && (
        <button
          type="button"
          disabled={paused || !allDecided}
          onClick={handleSubmit}
          className="w-full rounded-lg bg-[var(--zd-security)] px-4 py-2 text-sm font-semibold text-[var(--zd-on-accent)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {allDecided ? 'Submit' : `Respond to every prompt (${decidedCount}/${total})`}
        </button>
      )}

      {submitted && copy && (
        <div className="space-y-3">
          <div className={`rounded-xl border bg-[var(--zd-wash-20)] p-3 ${copy.className}`}>
            <p className="text-sm font-semibold">{copy.title}</p>
            <p className="mt-1 text-xs text-[var(--zd-muted)]">{copy.text}</p>
            <p className="mt-1 text-xs text-[var(--zd-muted)]">
              Correct:{' '}
              <span className="font-semibold text-[var(--zd-text)]">{correct}</span> / {total}
            </p>
          </div>

          <p className="rounded-xl border border-[var(--zd-warn)]/50 bg-[var(--zd-warn)]/5 p-3 text-xs text-[var(--zd-muted)]">
            <span className="font-semibold text-[var(--zd-warn)]">Why it matters: </span>
            No genuine “verify you’re human” check ever asks you to run a system command. Real
            checks only ever test something inside the browser. That Win + R trick is a trap: it
            would let an attacker run code on your computer with your own permissions. Close and
            report anything that wants you to execute commands.
          </p>

          <button
            type="button"
            onClick={handleContinue}
            className="w-full rounded-lg bg-[var(--zd-security)] px-4 py-2 text-sm font-semibold text-[var(--zd-on-accent)] transition-opacity hover:opacity-90"
          >
            Continue
          </button>
        </div>
      )}
    </div>
  )
}

/** The safe action for a prompt: report the scam, complete the real check. */
function correctAction(prompt: BotWallPrompt): BotWallAction {
  return prompt.isFake ? 'close' : 'complete'
}

/** Per-prompt verdict shown once the player submits. */
function verdictText(prompt: BotWallPrompt, isRight: boolean): string {
  if (isRight) {
    return prompt.isFake
      ? '✓ Safe. You closed it and reported it'
      : '✓ Correct. That one was the real check'
  }
  return prompt.isFake
    ? '✗ You engaged the scam prompt'
    : '✗ You closed a real check'
}

/** Selected-state styling for an action button. */
function actionButtonClass(active: boolean): string {
  const base =
    'rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60'
  if (active) {
    return `${base} border-[var(--zd-security)]/60 bg-[var(--zd-security)]/15 text-[var(--zd-security)]`
  }
  return `${base} border-[var(--zd-border)] text-[var(--zd-muted)] hover:border-[var(--zd-security)]/60 hover:text-[var(--zd-text)]`
}

/** Headline + explanation for each outcome tier. */
function outcomeCopy(outcome: MiniGameOutcome): { title: string; text: string; className: string } {
  switch (outcome) {
    case 'success':
      return {
        title: 'Wall held',
        text: 'You completed the real check and reported the scam. Nothing got through.',
        className: 'border-[var(--zd-security)]/60 text-[var(--zd-security)]',
      }
    case 'partial':
      return {
        title: 'Shaky call',
        text: 'You avoided the worst, but at least one prompt was mishandled.',
        className: 'border-[var(--zd-warn)]/60 text-[var(--zd-warn)]',
      }
    default:
      return {
        title: 'Trap sprung',
        text: 'You tried to complete the fake prompt. That hands an attacker a way in.',
        className: 'border-[var(--zd-danger)]/60 text-[var(--zd-danger)]',
      }
  }
}