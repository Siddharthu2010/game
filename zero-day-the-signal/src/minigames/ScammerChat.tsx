import { useEffect, useRef, useState } from 'react'
import type { ScammerChatData } from '../content/minigameData'
import { useCountdown } from '../hooks/useCountdown'
import type { MiniGameOutcome, MiniGameProps } from '../types'
import { formatCountdown } from '../utils/format'

/** The resolved state of a playthrough: what happened and what to tell the player. */
interface Resolution {
  outcome: MiniGameOutcome
  feedback: string
  chosenOptionId: string | null
  timedOut: boolean
}

const TIMEOUT_MESSAGE =
  "You ran out of time on the line. The pressure won. You never verified out-of-band, and the showcase account was wiped. Nobody who actually works for the school asks you to read a code over the phone."

/**
 * The Interrogation — a spoofed "IT Security" call pressures the player to read
 * out a 6-digit code before the clock runs out. Exactly one reply is the safe,
 * out-of-band move; the rest leak information or keep the scammer on the line.
 *
 * Outcome rules:
 *  - success: chose the safe option.
 *  - fail:    chose an unsafe option, or let the timer expire.
 *
 * `onComplete` fires once, from the Continue button, guarded against double-calls.
 */
export default function ScammerChat(props: MiniGameProps<ScammerChatData>) {
  const { data, paused, onComplete, timerSeconds } = props

  const options = data?.options ?? []
  const opener = data?.opener ?? []
  const timerTotal = timerSeconds ?? data?.countdownSeconds
  const hasTimer = timerTotal != null && timerTotal > 0

  const { remaining, expired } = useCountdown(timerTotal, !paused)

  const [chosenOptionId, setChosenOptionId] = useState<string | null>(null)
  const [timedOut, setTimedOut] = useState(false)
  const completedRef = useRef(false)

  const resolved = chosenOptionId !== null || timedOut

  // When the clock hits zero before a reply, the call is lost. A late expiry can
  // never override a reply the player already made.
  useEffect(() => {
    if (expired && chosenOptionId === null) {
      setTimedOut(true)
    }
  }, [expired, chosenOptionId])

  const chosen =
    chosenOptionId != null ? options.find((o) => o.id === chosenOptionId) : undefined

  let resolution: Resolution | null = null
  if (chosenOptionId != null) {
    resolution = {
      outcome: chosen?.safe ? 'success' : 'fail',
      feedback: chosen?.feedback ?? '',
      chosenOptionId,
      timedOut: false,
    }
  } else if (timedOut) {
    resolution = {
      outcome: 'fail',
      feedback: TIMEOUT_MESSAGE,
      chosenOptionId: null,
      timedOut: true,
    }
  }

  function finish(outcome: MiniGameOutcome, optionId: string | null, didTimeout: boolean) {
    if (completedRef.current) return
    completedRef.current = true
    onComplete({
      outcome,
      score01: outcome === 'success' ? 1 : 0,
      details: { chosenOptionId: optionId, timedOut: didTimeout },
    })
  }

  const urgent = hasTimer && remaining < 20

  return (
    <div className="space-y-4">
      {/* Header + countdown */}
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-[var(--zd-text)]">The Interrogation</h3>
        {hasTimer && (
          <span
            aria-live="polite"
            className={`rounded-lg border px-2.5 py-1 font-mono text-sm font-semibold tabular-nums ${
              urgent
                ? 'zd-alert-pulse border-[var(--zd-danger)]/60 bg-[var(--zd-danger)]/10 text-[var(--zd-danger)]'
                : 'border-[var(--zd-border)] bg-[var(--zd-wash-30)] text-[var(--zd-text)]'
            }`}
          >
            {formatCountdown(remaining)}
          </span>
        )}
      </div>

      <p className="text-sm text-[var(--zd-muted)]">
        A spoofed “IT Security” call is pressuring you to read out a 6-digit code. Pick your move
        before the clock runs out.
      </p>

      {/* Call transcript */}
      <div className="space-y-2 rounded-xl border border-[var(--zd-border)] bg-[var(--zd-wash-20)] p-3">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-[var(--zd-danger)]">
          <span className="zd-alert-pulse inline-block h-2 w-2 rounded-full bg-[var(--zd-danger)]" />
          Incoming call · “Oakridge IT Security” (spoofed)
        </div>
        {opener.map((line, i) => (
          <div
            key={i}
            className="max-w-[88%] rounded-2xl rounded-tl-sm border border-[var(--zd-border)] bg-[var(--zd-panel)] px-3 py-2 text-sm text-[var(--zd-text)]"
          >
            {line}
          </div>
        ))}
        {chosen && (
          <div className="ml-auto max-w-[88%] rounded-2xl rounded-tr-sm border border-[var(--zd-privacy)]/40 bg-[var(--zd-privacy)]/10 px-3 py-2 text-right text-sm text-[var(--zd-text)]">
            {chosen.text}
          </div>
        )}
      </div>

      {/* Reply options */}
      {!resolved && options.length > 0 && (
        <div className="space-y-2">
          {options.map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={paused}
              onClick={() => setChosenOptionId(opt.id)}
              className="w-full rounded-lg border border-[var(--zd-border)] bg-[var(--zd-wash-30)] px-3 py-2 text-left text-sm text-[var(--zd-text)] transition-colors hover:border-[var(--zd-security)]/60 hover:bg-[var(--zd-security)]/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--zd-security)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {opt.text}
            </button>
          ))}
        </div>
      )}

      {/* Graceful fallback: nothing configured to reply with */}
      {!resolved && options.length === 0 && (
        <div className="rounded-lg border border-dashed border-[var(--zd-border)] p-4 text-center text-xs text-[var(--zd-muted)]">
          No reply options were configured for this call.
        </div>
      )}

      {/* Feedback */}
      {resolution && (
        <div
          role="status"
          className={`rounded-lg border p-3 text-sm ${
            resolution.outcome === 'success'
              ? 'border-[var(--zd-privacy)]/50 bg-[var(--zd-privacy)]/10 text-[var(--zd-privacy)]'
              : 'border-[var(--zd-danger)]/50 bg-[var(--zd-danger)]/10 text-[var(--zd-danger)]'
          }`}
        >
          {resolution.feedback}
        </div>
      )}

      {/* Continue */}
      {(resolution || options.length === 0) && (
        <button
          type="button"
          disabled={paused}
          onClick={() =>
            resolution
              ? finish(resolution.outcome, resolution.chosenOptionId, resolution.timedOut)
              : finish('fail', null, false)
          }
          className="w-full rounded-lg bg-[var(--zd-security)] px-4 py-2 text-sm font-semibold text-[var(--zd-on-accent)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Continue
        </button>
      )}
    </div>
  )
}
