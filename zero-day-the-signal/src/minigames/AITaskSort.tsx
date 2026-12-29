import { useRef, useState } from 'react'
import type { AITaskBucket, AITaskSortData } from '../content/minigameData'
import type { MiniGameOutcome, MiniGameProps, MiniGameResult } from '../types'

/** The three triage buckets, in display order. */
const BUCKETS: ReadonlyArray<{ id: AITaskBucket; label: string }> = [
  { id: 'safe', label: 'Safe' },
  { id: 'redact', label: 'Redact first' },
  { id: 'never', label: 'Never use AI' },
]

/**
 * Responsible AI Triage — sort each team task into Safe, Redact-first, or Never
 * use AI. AI is a tool, not a trash compactor: some tasks are fine as-is, some
 * need private details stripped first, and some should never touch a model.
 *
 * Outcome rules:
 *  - success: every task in the correct bucket.
 *  - partial: at least two-thirds correct.
 *  - fail   : otherwise.
 */
export default function AITaskSort(props: MiniGameProps<AITaskSortData>) {
  const { data, paused, onComplete } = props
  const tasks = data?.tasks ?? []
  const total = tasks.length

  const [assignments, setAssignments] = useState<Record<string, AITaskBucket>>({})
  const [submitted, setSubmitted] = useState(false)
  const [report, setReport] = useState<MiniGameResult | null>(null)
  const calledRef = useRef(false)

  const assignedCount = tasks.filter((t) => assignments[t.id] !== undefined).length
  const allAssigned = total > 0 && assignedCount === total
  const correct = tasks.filter((t) => assignments[t.id] === t.correctBucket).length

  function assign(taskId: string, bucket: AITaskBucket) {
    if (paused || submitted) return
    setAssignments((prev) => ({ ...prev, [taskId]: bucket }))
  }

  function handleSubmit() {
    if (paused || submitted || !allAssigned) return
    let outcome: MiniGameOutcome
    if (correct === total) {
      outcome = 'success'
    } else if (correct * 3 >= total * 2) {
      outcome = 'partial'
    } else {
      outcome = 'fail'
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
    return <p className="text-sm text-[var(--zd-muted)]">No AI tasks configured.</p>
  }

  const copy = report ? outcomeCopy(report.outcome) : null

  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--zd-muted)]">
        Sort each team task into the right bucket. Some are fine for AI as-is, some need private
        details redacted first, and some should never touch an AI tool at all.
      </p>

      <div className="space-y-3">
        {tasks.map((task) => {
          const chosen = assignments[task.id]
          const isRight = chosen === task.correctBucket
          return (
            <div key={task.id} className="rounded-xl border border-[var(--zd-border)] bg-[var(--zd-wash-20)] p-3">
              <p className="text-sm text-[var(--zd-text)]">{task.label}</p>
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={task.label}>
                {BUCKETS.map((bucket) => {
                  const active = chosen === bucket.id
                  return (
                    <button
                      key={bucket.id}
                      type="button"
                      disabled={paused || submitted}
                      aria-pressed={active}
                      onClick={() => assign(task.id, bucket.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? bucketActiveClass(bucket.id)
                          : 'border-[var(--zd-border)] text-[var(--zd-muted)] hover:border-[var(--zd-security)]/60 hover:text-[var(--zd-text)]'
                      } ${paused || submitted ? 'cursor-not-allowed opacity-70' : ''}`}
                    >
                      {bucket.label}
                    </button>
                  )
                })}
              </div>
              {submitted && (
                <p
                  className={`mt-2 text-[11px] font-semibold ${
                    isRight ? 'text-[var(--zd-security)]' : 'text-[var(--zd-danger)]'
                  }`}
                >
                  {isRight
                    ? '✓ Correct'
                    : `✗ Should be “${bucketLabel(task.correctBucket)}”`}
                </p>
              )}
            </div>
          )
        })}
      </div>

      {!submitted && (
        <button
          type="button"
          disabled={paused || !allAssigned}
          onClick={handleSubmit}
          className="w-full rounded-lg bg-[var(--zd-security)] px-4 py-2 text-sm font-semibold text-[var(--zd-on-accent)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {allAssigned ? 'Submit' : `Assign every task (${assignedCount}/${total})`}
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

/** Human label for a bucket id. */
function bucketLabel(id: AITaskBucket): string {
  const found = BUCKETS.find((b) => b.id === id)
  return found?.label ?? id
}

/** Selected-state styling per bucket so the three read apart at a glance. */
function bucketActiveClass(id: AITaskBucket): string {
  switch (id) {
    case 'safe':
      return 'border-[var(--zd-security)]/60 bg-[var(--zd-security)]/15 text-[var(--zd-security)]'
    case 'redact':
      return 'border-[var(--zd-warn)]/60 bg-[var(--zd-warn)]/15 text-[var(--zd-warn)]'
    case 'never':
      return 'border-[var(--zd-danger)]/60 bg-[var(--zd-danger)]/15 text-[var(--zd-danger)]'
    default:
      return 'border-[var(--zd-border)] text-[var(--zd-muted)]'
  }
}

/** Headline + explanation for each outcome tier. */
function outcomeCopy(outcome: MiniGameOutcome): { title: string; text: string; className: string } {
  switch (outcome) {
    case 'success':
      return {
        title: 'All sorted',
        text: 'Every task landed in the right bucket. That’s how you use AI without leaking data.',
        className: 'border-[var(--zd-security)]/60 text-[var(--zd-security)]',
      }
    case 'partial':
      return {
        title: 'Mostly right',
        text: 'You got most tasks right, but a few need another look before you act on them.',
        className: 'border-[var(--zd-warn)]/60 text-[var(--zd-warn)]',
      }
    default:
      return {
        title: 'Risky sorting',
        text: 'Several tasks were mishandled. That could leak private data or misuse AI.',
        className: 'border-[var(--zd-danger)]/60 text-[var(--zd-danger)]',
      }
  }
}