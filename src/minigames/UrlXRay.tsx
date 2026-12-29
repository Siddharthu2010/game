import { useState } from 'react'
import type { UrlXRayData, UrlXRayItem } from '../content/minigameData'
import type { MiniGameProps, MiniGameResult } from '../types'

/** The player's call on a single message. */
type SweepCall = 'safe' | 'scam'

/**
 * Inbox & Ad Sweep (URL X-Ray) — hover over (or keyboard-focus) each message to
 * X-Ray where its links really go, then classify every item as Safe or Scam.
 *
 * Outcome rules:
 *  - fail   : at least one scam was marked Safe.
 *  - success: every call is correct.
 *  - partial: everything classified, but at least one call is wrong.
 */
export default function UrlXRay(props: MiniGameProps<UrlXRayData>) {
  const { data, paused, onComplete } = props
  const items = data?.items ?? []

  const [calls, setCalls] = useState<Partial<Record<string, SweepCall>>>({})
  const [grade, setGrade] = useState<MiniGameResult | null>(null)

  const classified = items.filter((item) => calls[item.id] !== undefined).length
  const allClassified = items.length > 0 && classified === items.length
  const correct = items.filter((item) => (calls[item.id] === 'scam') === item.isScam).length

  function makeCall(id: string, call: SweepCall) {
    if (paused || grade !== null) return
    setCalls((prev) => ({ ...prev, [id]: call }))
  }

  function handleSubmit() {
    const total = items.length
    const missedScam = items.some((item) => item.isScam && calls[item.id] === 'safe')
    setGrade({
      outcome: missedScam ? 'fail' : correct === total ? 'success' : 'partial',
      score01: correct / total,
      details: { correct, total },
    })
  }

  function handleContinue() {
    if (grade) onComplete(grade)
  }

  if (items.length === 0) {
    return <p className="text-sm text-[var(--zd-muted)]">No messages configured.</p>
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--zd-muted)]">
        Hover over each message (or tab to it) so to X-Ray where its links really go, then call every
        item: <span className="font-semibold text-[var(--zd-privacy)]">Safe</span> or{' '}
        <span className="font-semibold text-[var(--zd-danger)]">Scam</span>.
      </p>

      <ul className="space-y-3">
        {items.map((item) => {
          const call = calls[item.id]
          const wasRight = call !== undefined && (call === 'scam') === item.isScam
          return (
            <li
              key={item.id}
              className="group rounded-xl border border-[var(--zd-border)] bg-[var(--zd-wash-20)] p-3 transition-colors focus-within:border-[var(--zd-security)]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="inline-block rounded bg-[var(--zd-wash-10)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--zd-muted)]">
                    {kindLabel(item.kind)}
                  </span>
                  <p className="mt-1 text-sm font-semibold text-[var(--zd-text)]">{item.display}</p>
                  {item.source && (
                    <p className="mt-0.5 truncate text-[11px] text-[var(--zd-muted)]">{item.source}</p>
                  )}
                </div>
                {grade !== null && (
                  <span
                    className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                      wasRight
                        ? 'bg-[var(--zd-privacy)]/15 text-[var(--zd-privacy)]'
                        : 'bg-[var(--zd-danger)]/15 text-[var(--zd-danger)]'
                    }`}
                  >
                    {wasRight ? 'Right call' : 'Wrong call'}
                  </span>
                )}
              </div>

              {/* The X-Ray: hidden until hover / keyboard focus (always shown after grading). */}
              <p
                className={`mt-2 break-all text-[11px] text-[var(--zd-warn)] ${
                  grade === null ? 'hidden group-hover:block group-focus-within:block' : ''
                }`}
              >
                <span className="font-sans font-semibold text-[var(--zd-muted)]">
                  Real destination:{' '}
                </span>
                <span className="font-mono">{item.realUrl}</span>
              </p>

              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  disabled={paused || grade !== null}
                  aria-pressed={call === 'safe'}
                  onClick={() => makeCall(item.id, 'safe')}
                  className={callClass(call === 'safe', 'safe')}
                >
                  Safe
                </button>
                <button
                  type="button"
                  disabled={paused || grade !== null}
                  aria-pressed={call === 'scam'}
                  onClick={() => makeCall(item.id, 'scam')}
                  className={callClass(call === 'scam', 'scam')}
                >
                  Scam
                </button>
              </div>

              {grade !== null && (
                <div className="mt-2 rounded-lg border border-[var(--zd-border)] bg-[var(--zd-wash-30)] p-2">
                  <p
                    className={`text-xs font-semibold ${
                      wasRight ? 'text-[var(--zd-privacy)]' : 'text-[var(--zd-danger)]'
                    }`}
                  >
                    {wasRight ? 'Correct' : 'Wrong'}. It was{' '}
                    {item.isScam ? 'a scam.' : 'safe.'}
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--zd-muted)]">{item.tell}</p>
                </div>
              )}
            </li>
          )
        })}
      </ul>

      {grade === null ? (
        <>
          <p className="text-xs text-[var(--zd-muted)]">
            Classified {classified} of {items.length}.
          </p>
          <button
            type="button"
            disabled={!allClassified || paused}
            onClick={handleSubmit}
            className="w-full rounded-lg bg-[var(--zd-security)] px-4 py-2 text-sm font-semibold text-[var(--zd-on-accent)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Submit sweep
          </button>
        </>
      ) : (
        <>
          <p className="text-xs text-[var(--zd-muted)]">
            {correct} of {items.length} correct.{' '}
            {grade.outcome === 'fail'
              ? 'A scam slipped through. Review the tells above.'
              : grade.outcome === 'partial'
                ? 'Close. A few tells got past you.'
                : 'Clean sweep. The inbox is yours.'}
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

/** Small neutral label for each message kind (never hints at the answer). */
function kindLabel(kind: UrlXRayItem['kind']): string {
  switch (kind) {
    case 'email':
      return 'Email'
    case 'ad':
      return 'Ad'
    case 'text':
      return 'Text'
    case 'real':
      return 'Link'
    default:
      return 'Message'
  }
}

/** Style a Safe/Scam button; `active` marks the player's current call. */
function callClass(active: boolean, tone: 'safe' | 'scam'): string {
  const base =
    'flex-1 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50'
  if (!active) {
    return `${base} border-[var(--zd-border)] text-[var(--zd-muted)] hover:border-[var(--zd-text)] hover:text-[var(--zd-text)]`
  }
  return tone === 'safe'
    ? `${base} border-[var(--zd-privacy)]/60 bg-[var(--zd-privacy)]/10 text-[var(--zd-privacy)]`
    : `${base} border-[var(--zd-danger)]/60 bg-[var(--zd-danger)]/10 text-[var(--zd-danger)]`
}
