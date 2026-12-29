import { useRef, useState } from 'react'
import type { PhotoRedactionData } from '../content/minigameData'
import type { MiniGameOutcome, MiniGameProps } from '../types'

/** Distinct dark placeholder gradients so each "photo" reads differently. */
const PHOTO_GRADIENTS = [
  'linear-gradient(135deg, #16202b 0%, #0b0f16 60%, #131c26 100%)',
  'linear-gradient(135deg, #1c1626 0%, #0d0b14 60%, #1a1426 100%)',
  'linear-gradient(135deg, #10201c 0%, #0a1210 60%, #122019 100%)',
  'linear-gradient(135deg, #241a12 0%, #140d0a 60%, #201611 100%)',
]

/** A flattened target with a unique key so identical ids across photos stay distinct. */
interface RedactionEntry {
  key: string
  label: string
}

/**
 * Redact Before You Post — blur the private details hiding in each teaser photo
 * before hitting "Post safely". Targets are placed as percentages over a CSS
 * gradient placeholder (no external images).
 *
 * Outcome rules:
 *  - success: every target across every photo is redacted.
 *  - partial: at least half are redacted.
 *  - fail:    fewer than half.
 *
 * `onComplete` fires once, from the Continue button, guarded against double-calls.
 */
export default function PhotoRedaction(props: MiniGameProps<PhotoRedactionData>) {
  const { data, paused, onComplete } = props

  const photos = data?.photos ?? []
  const entries: RedactionEntry[] = photos.flatMap((photo) =>
    (photo.targets ?? []).map((t) => ({ key: `${photo.id}:${t.id}`, label: t.label })),
  )
  const total = entries.length

  const [redactedKeys, setRedactedKeys] = useState<Set<string>>(() => new Set())
  const [posted, setPosted] = useState(false)
  const completedRef = useRef(false)

  const redactedCount = entries.filter((e) => redactedKeys.has(e.key)).length
  const missed = entries.filter((e) => !redactedKeys.has(e.key)).map((e) => e.label)

  function redact(key: string) {
    if (paused || posted) return
    setRedactedKeys((prev) => {
      if (prev.has(key)) return prev
      const next = new Set(prev)
      next.add(key)
      return next
    })
  }

  function grade(): MiniGameOutcome {
    if (total === 0) return 'success'
    if (redactedCount === total) return 'success'
    if (redactedCount * 2 >= total) return 'partial'
    return 'fail'
  }

  function handleContinue() {
    if (completedRef.current) return
    completedRef.current = true
    onComplete({
      outcome: grade(),
      score01: total > 0 ? redactedCount / total : 1,
      details: { redacted: redactedCount, total, missed },
    })
  }

  if (photos.length === 0) {
    return (
      <div className="space-y-4">
        <h3 className="text-base font-semibold text-[var(--zd-text)]">Redact Before You Post</h3>
        <div className="rounded-lg border border-dashed border-[var(--zd-border)] p-8 text-center text-xs text-[var(--zd-muted)]">
          No photos were configured for this task.
        </div>
        <button
          type="button"
          disabled={paused}
          onClick={handleContinue}
          className="w-full rounded-lg bg-[var(--zd-privacy)] px-4 py-2 text-sm font-semibold text-[var(--zd-on-accent)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Continue
        </button>
      </div>
    )
  }

  const outcome = posted ? grade() : null

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-[var(--zd-text)]">Redact Before You Post</h3>
        <span className="rounded-lg border border-[var(--zd-border)] bg-[var(--zd-wash-30)] px-2.5 py-1 text-xs font-semibold tabular-nums text-[var(--zd-text)]">
          {redactedCount} / {total} redacted
        </span>
      </div>

      <p className="text-sm text-[var(--zd-muted)]">
        Tap the highlighted details to frost them over before you post. Anything left visible could
        expose a name, address, or account.
      </p>

      {!posted && (
        <div className="grid gap-4 sm:grid-cols-2">
          {photos.map((photo, pi) => (
            <div key={photo.id} className="space-y-1">
              <div className="text-xs font-medium text-[var(--zd-muted)]">{photo.label}</div>
              <div
                className="relative h-40 w-full overflow-hidden rounded-xl border border-[var(--zd-border)] sm:h-44"
                style={{ backgroundImage: PHOTO_GRADIENTS[pi % PHOTO_GRADIENTS.length] }}
              >
                {(photo.targets ?? []).map((t) => {
                  const key = `${photo.id}:${t.id}`
                  const isRedacted = redactedKeys.has(key)
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={paused || isRedacted}
                      onClick={() => redact(key)}
                      aria-label={isRedacted ? `Redacted: ${t.label}` : 'Redact this detail'}
                      style={{
                        left: `${t.x}%`,
                        top: `${t.y}%`,
                        width: `${t.w}%`,
                        height: `${t.h}%`,
                      }}
                      className={
                        isRedacted
                          ? 'absolute flex items-center justify-center rounded-md border border-[var(--zd-privacy)]/60 bg-[var(--zd-wash-15)] p-1 text-center text-[10px] font-medium leading-tight text-[var(--zd-text)] backdrop-blur-md'
                          : 'absolute rounded-md border-2 border-dashed border-[var(--zd-warn)]/70 bg-[var(--zd-warn)]/10 transition-colors hover:bg-[var(--zd-warn)]/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--zd-warn)] disabled:cursor-not-allowed'
                      }
                    >
                      {isRedacted && <span>🔒 {t.label}</span>}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {!posted && (
        <button
          type="button"
          disabled={paused}
          onClick={() => setPosted(true)}
          className="w-full rounded-lg bg-[var(--zd-privacy)] px-4 py-2 text-sm font-semibold text-[var(--zd-on-accent)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Post safely
        </button>
      )}

      {posted && outcome && (
        <div className="space-y-3">
          <div
            role="status"
            className={`rounded-lg border p-3 text-sm font-semibold ${
              outcome === 'success'
                ? 'border-[var(--zd-privacy)]/50 bg-[var(--zd-privacy)]/10 text-[var(--zd-privacy)]'
                : outcome === 'partial'
                  ? 'border-[var(--zd-warn)]/50 bg-[var(--zd-warn)]/10 text-[var(--zd-warn)]'
                  : 'border-[var(--zd-danger)]/50 bg-[var(--zd-danger)]/10 text-[var(--zd-danger)]'
            }`}
          >
            {outcome === 'success'
              ? 'Every private detail is covered. Safe to post!'
              : outcome === 'partial'
                ? 'Some details are still in the open. Not safe to post yet.'
                : 'Too much is still visible. This post would leak private info.'}
          </div>

          {missed.length > 0 && (
            <div className="rounded-lg border border-[var(--zd-danger)]/40 bg-[var(--zd-danger)]/10 p-3">
              <p className="text-sm font-semibold text-[var(--zd-danger)]">
                You missed {missed.length} private detail{missed.length === 1 ? '' : 's'}:
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-[var(--zd-text)]">
                {missed.map((label, i) => (
                  <li key={i}>{label}</li>
                ))}
              </ul>
            </div>
          )}

          <button
            type="button"
            disabled={paused}
            onClick={handleContinue}
            className="w-full rounded-lg bg-[var(--zd-security)] px-4 py-2 text-sm font-semibold text-[var(--zd-on-accent)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Continue
          </button>
        </div>
      )}
    </div>
  )
}
