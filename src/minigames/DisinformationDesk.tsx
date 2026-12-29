import { useRef, useState } from 'react'
import type { DisinformationClue, DisinformationDeskData } from '../content/minigameData'
import type { MiniGameOutcome, MiniGameProps, MiniGameResult } from '../types'

/**
 * The Disinformation Desk — a viral clip supposedly shows the center director
 * cancelling the showcase. Compare the clip against the official statement feed,
 * tick every genuine sign of fabrication, verify the source, then submit.
 *
 * Outcome rules:
 *  - success: every true tell checked AND no non-tell checked AND source verified.
 *  - partial: at least one true tell found with no false positives.
 *  - fail   : otherwise.
 */
export default function DisinformationDesk(props: MiniGameProps<DisinformationDeskData>) {
  const { data, paused, onComplete } = props
  const clip = data?.clip
  const official = data?.official
  const clues: DisinformationClue[] = data?.clues ?? []

  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const [verified, setVerified] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [report, setReport] = useState<MiniGameResult | null>(null)
  const calledRef = useRef(false)

  const tellsTotal = clues.filter((c) => c.isTell).length
  const tellsFound = clues.filter((c) => c.isTell && checked[c.id]).length
  const falsePositives = clues.filter((c) => !c.isTell && checked[c.id]).length

  function toggle(id: string) {
    if (paused || submitted) return
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  function handleSubmit() {
    if (paused || submitted) return
    let outcome: MiniGameOutcome
    let score01: number
    if (tellsFound === tellsTotal && falsePositives === 0 && verified) {
      outcome = 'success'
      score01 = 1
    } else if (tellsFound >= 1 && falsePositives === 0) {
      outcome = 'partial'
      score01 = tellsTotal > 0 ? tellsFound / tellsTotal : 0
    } else {
      outcome = 'fail'
      score01 = 0
    }
    setReport({ outcome, score01, details: { tellsFound, tellsTotal, falsePositives } })
    setSubmitted(true)
  }

  function handleContinue() {
    if (calledRef.current || !report) return
    calledRef.current = true
    onComplete(report)
  }

  if (clues.length === 0) {
    return (
      <p className="text-sm text-[var(--zd-muted)]">No disinformation clues configured.</p>
    )
  }

  const copy = report ? outcomeCopy(report.outcome) : null

  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--zd-muted)]">
        A clip is spreading that claims the center director cancelled the showcase. Compare it
        against the official statement feed, tick every genuine sign of fabrication, and verify the
        source before you submit your analysis.
      </p>

      {/* The two sources, side by side */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-[var(--zd-border)] bg-[var(--zd-wash-20)] p-3">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--zd-danger)]">
            Viral clip
          </span>
          <h4 className="mt-1 text-sm font-semibold text-[var(--zd-text)]">
            {clip?.title ?? 'Untitled clip'}
          </h4>
          <p className="mt-1 text-xs text-[var(--zd-muted)]">{clip?.source ?? 'Unknown source'}</p>
        </div>

        <div className="rounded-xl border border-[var(--zd-security)]/50 bg-[var(--zd-wash-20)] p-3">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--zd-security)]">
            Official source
          </span>
          <h4 className="mt-1 text-sm font-semibold text-[var(--zd-text)]">
            {official?.title ?? 'Official statement'}
          </h4>
          <p className="mt-1 text-xs text-[var(--zd-muted)]">
            {official?.source ?? 'Unknown source'}
          </p>
          {verified ? (
            <p className="mt-2 text-xs font-semibold text-[var(--zd-security)]">
              ✓ Verified against official source
            </p>
          ) : (
            <button
              type="button"
              disabled={paused || submitted}
              onClick={() => setVerified(true)}
              className="mt-2 w-full rounded-lg border border-[var(--zd-security)]/60 bg-[var(--zd-security)]/10 px-3 py-1.5 text-xs font-semibold text-[var(--zd-security)] transition-colors hover:bg-[var(--zd-security)]/20 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Verify against official source
            </button>
          )}
        </div>
      </div>

      {/* Clue checklist */}
      <div className="space-y-2">
        {clues.map((clue) => {
          const isChecked = !!checked[clue.id]
          const status = submitted ? clueStatus(clue, isChecked) : null
          return (
            <button
              key={clue.id}
              type="button"
              disabled={paused || submitted}
              aria-pressed={isChecked}
              onClick={() => toggle(clue.id)}
              className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
                isChecked
                  ? 'border-[var(--zd-security)]/60 bg-[var(--zd-security)]/10'
                  : 'border-[var(--zd-border)] bg-[var(--zd-wash-20)]'
              } ${paused || submitted ? 'cursor-not-allowed' : 'hover:border-[var(--zd-security)]/60'}`}
            >
              <span
                aria-hidden="true"
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs font-bold ${
                  isChecked
                    ? 'border-[var(--zd-security)] bg-[var(--zd-security)] text-[var(--zd-on-accent)]'
                    : 'border-[var(--zd-border)] text-transparent'
                }`}
              >
                ✓
              </span>
              <span className="flex-1">
                <span className="block text-sm text-[var(--zd-text)]">{clue.label}</span>
                <span className="mt-0.5 block text-[11px] uppercase tracking-wide text-[var(--zd-muted)]">
                  {clue.category}
                </span>
                {status && (
                  <span className={`mt-1 block text-[11px] font-semibold ${status.className}`}>
                    {status.text}
                  </span>
                )}
              </span>
            </button>
          )
        })}
      </div>

      {!submitted && (
        <button
          type="button"
          disabled={paused}
          onClick={handleSubmit}
          className="w-full rounded-lg bg-[var(--zd-security)] px-4 py-2 text-sm font-semibold text-[var(--zd-on-accent)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Submit analysis
        </button>
      )}

      {submitted && copy && (
        <div className="space-y-3">
          <div className={`rounded-xl border bg-[var(--zd-wash-20)] p-3 ${copy.className}`}>
            <p className="text-sm font-semibold">{copy.title}</p>
            <p className="mt-1 text-xs text-[var(--zd-muted)]">{copy.text}</p>
            <p className="mt-1 text-xs text-[var(--zd-muted)]">
              True tells found:{' '}
              <span className="font-semibold text-[var(--zd-text)]">
                {tellsFound}
              </span>{' '}
              / {tellsTotal} · False positives:{' '}
              <span className="font-semibold text-[var(--zd-text)]">{falsePositives}</span>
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

/** Per-clue verdict shown once the analysis is submitted. */
function clueStatus(
  clue: DisinformationClue,
  isChecked: boolean,
): { text: string; className: string } {
  if (clue.isTell && isChecked) {
    return { text: 'True tell. Caught it.', className: 'text-[var(--zd-security)]' }
  }
  if (clue.isTell && !isChecked) {
    return { text: 'True tell. Missed it.', className: 'text-[var(--zd-warn)]' }
  }
  if (!clue.isTell && isChecked) {
    return { text: 'Not a real sign. You picked that one.', className: 'text-[var(--zd-danger)]' }
  }
  return { text: 'Not a tell. Right call leaving it alone.', className: 'text-[var(--zd-muted)]' }
}

/** Headline + explanation for each outcome tier. */
function outcomeCopy(outcome: MiniGameOutcome): { title: string; text: string; className: string } {
  switch (outcome) {
    case 'success':
      return {
        title: 'Case closed',
        text: 'You spotted every fabrication tell and verified the source. This clip is fake.',
        className: 'border-[var(--zd-security)]/60 text-[var(--zd-security)]',
      }
    case 'partial':
      return {
        title: 'Good instinct',
        text: 'You found some real tells, but the analysis is incomplete. Check the rest.',
        className: 'border-[var(--zd-warn)]/60 text-[var(--zd-warn)]',
      }
    default:
      return {
        title: 'Not verified',
        text: 'The analysis missed key tells or jumped to conclusions. Don’t share it.',
        className: 'border-[var(--zd-danger)]/60 text-[var(--zd-danger)]',
      }
  }
}