import { useRef, useState } from 'react'
import type { GauntletChannel, GauntletFinaleData } from '../content/minigameData'
import { useCountdown } from '../hooks/useCountdown'
import type { MiniGameOutcome, MiniGameProps, MiniGameResult } from '../types'
import { formatCountdown } from '../utils/format'

interface ChannelMeta {
  label: string
  color: string
}

/** Per-channel accent + display label for the threat badge and progress track. */
const CHANNEL_META: Record<GauntletChannel, ChannelMeta> = {
  email: { label: 'Email', color: 'var(--zd-warn)' },
  chat: { label: 'Chat', color: 'var(--zd-security)' },
  popup: { label: 'Pop-up', color: 'var(--zd-danger)' },
  feed: { label: 'Feed', color: 'var(--zd-ai)' },
  app: { label: 'App', color: 'var(--zd-privacy)' },
}

const OUTCOME_LABEL: Record<MiniGameOutcome, string> = {
  success: 'Gauntlet cleared',
  partial: 'Mostly held',
  fail: 'Overrun',
}

const OUTCOME_CLASS: Record<MiniGameOutcome, string> = {
  success: 'text-[var(--zd-privacy)]',
  partial: 'text-[var(--zd-warn)]',
  fail: 'text-[var(--zd-danger)]',
}

const OUTCOME_LINE: Record<MiniGameOutcome, string> = {
  success: 'Flawless. You read all five channels and shut Proxy’s playbook down.',
  partial: 'Solid instincts. A couple slipped, most didn&apos;t.',
  fail: 'Proxy got in. Review the tells and run the gauntlet again.',
}

function channelMeta(channel: GauntletChannel): ChannelMeta {
  return CHANNEL_META[channel] ?? { label: channel, color: 'var(--zd-muted)' }
}

function countdownClass(low: boolean): string {
  return [
    'rounded-lg border px-3 py-1 font-mono text-lg font-bold tabular-nums',
    low
      ? 'border-[var(--zd-danger)] text-[var(--zd-danger)] animate-pulse'
      : 'border-[var(--zd-border)] text-[var(--zd-text)]',
  ].join(' ')
}

/**
 * The 5-Channel Finale — a timed gauntlet. Five threats fire across email, chat,
 * pop-ups, feeds, and apps; respond correctly to each before the clock hits zero.
 *
 * Outcome rules:
 *  - success: every threat answered correctly.
 *  - partial: at least 60% correct.
 *  - fail:    below 60% (threats left unanswered when time expires count as wrong).
 */
export default function GauntletFinale(props: MiniGameProps<GauntletFinaleData>) {
  const { data, paused, timerSeconds, onComplete } = props
  const threats = data?.threats ?? []
  const total = threats.length

  const [index, setIndex] = useState(0)
  const [correct, setCorrect] = useState(0)
  const endedRef = useRef(false)

  const configuredSeconds = timerSeconds ?? data?.seconds
  const timed = configuredSeconds != null

  // Freeze the clock on Discussion Pause, and stop ticking once every threat is
  // answered. (useCountdown halts itself at zero, so expiry needs no extra wiring.)
  const { remaining, expired } = useCountdown(configuredSeconds, !paused && index < total)

  // The run ends when the last threat is answered OR the clock expires; the
  // "timedOut" flag is only true when time, not answers, ended it.
  const answeredAll = index >= total
  const over = answeredAll || expired
  const timedOut = expired && !answeredAll

  function handleAction(action: string) {
    if (over || paused) return
    const threat = threats[index]
    if (!threat) return
    setCorrect((c) => c + (action === threat.correctAction ? 1 : 0))
    setIndex(index + 1)
  }

  function buildResult(): MiniGameResult {
    const score01 = total > 0 ? correct / total : 0
    let outcome: MiniGameOutcome
    if (total > 0 && correct === total) {
      outcome = 'success'
    } else if (total > 0 && correct * 5 >= total * 3) {
      outcome = 'partial' // >= 60%
    } else {
      outcome = 'fail'
    }
    return { outcome, score01, details: { correct, total, timedOut } }
  }

  function handleContinue() {
    if (endedRef.current) return
    endedRef.current = true
    onComplete(buildResult())
  }

  if (total === 0) {
    return <p className="text-sm text-[var(--zd-muted)]">No threats configured.</p>
  }

  if (over) {
    const res = buildResult()
    return (
      <div className="space-y-4">
        <div>
          <h3 className="text-base font-semibold text-[var(--zd-text)]">The 5-Channel Finale</h3>
          <p className="text-sm text-[var(--zd-muted)]">Gauntlet over. Here&apos;s how you did.</p>
        </div>

        <div className="space-y-3 rounded-xl border border-[var(--zd-border)] bg-[var(--zd-wash-20)] p-4">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold text-[var(--zd-text)]">
              {correct}
              <span className="text-base font-normal text-[var(--zd-muted)]"> / {total}</span>
            </span>
            <span className={`text-sm font-semibold ${OUTCOME_CLASS[res.outcome]}`}>
              {OUTCOME_LABEL[res.outcome]}
            </span>
          </div>

          {timedOut && (
            <p className="text-xs text-[var(--zd-warn)]">
              Time ran out. Every alert you didn&apos;t answer counts as a miss.
            </p>
          )}

          <p className="text-xs text-[var(--zd-muted)]">{OUTCOME_LINE[res.outcome]}</p>

          <button
            type="button"
            onClick={handleContinue}
            className="w-full rounded-lg bg-[var(--zd-security)] px-4 py-2 text-sm font-semibold text-[var(--zd-on-accent)] transition-opacity hover:opacity-90"
          >
            Continue
          </button>
        </div>
      </div>
    )
  }

  const threat = threats[index]
  if (!threat) {
    return <p className="text-sm text-[var(--zd-muted)]">Finale complete.</p>
  }
  const meta = channelMeta(threat.channel)
  const low = remaining < 20

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[var(--zd-text)]">The 5-Channel Finale</h3>
          <p className="text-sm text-[var(--zd-muted)]">
            Threat {index + 1} of {total}. Pick fast, the clock is running.
          </p>
        </div>
        {timed && (
          <div
            role="timer"
            aria-label={`Time left: ${formatCountdown(remaining)}`}
            className={countdownClass(low)}
          >
            {formatCountdown(remaining)}
          </div>
        )}
      </div>

      {/* Progress track: done · current (channel-colored) · upcoming */}
      <div className="flex items-center gap-1.5" aria-hidden>
        {threats.map((t, i) => (
          <span
            key={t.id}
            className="h-1.5 flex-1 rounded-full"
            style={{
              backgroundColor:
                i < index
                  ? 'var(--zd-security)'
                  : i === index
                    ? channelMeta(t.channel).color
                    : 'var(--zd-border)',
            }}
          />
        ))}
      </div>

      <div className="rounded-xl border border-[var(--zd-border)] bg-[var(--zd-wash-20)] p-4">
        <div className="mb-2">
          <span
            className="inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide"
            style={{ color: meta.color, borderColor: meta.color }}
          >
            {meta.label}
          </span>
        </div>
        <p className="mb-3 text-sm text-[var(--zd-text)]">{threat.label}</p>
        <div className="space-y-2">
          {threat.actions.map((action) => (
            <button
              key={action}
              type="button"
              disabled={paused}
              onClick={() => handleAction(action)}
              className="w-full rounded-lg border border-[var(--zd-border)] bg-[var(--zd-wash-30)] px-4 py-2 text-left text-sm text-[var(--zd-text)] transition-colors hover:border-[var(--zd-security)] hover:bg-[var(--zd-security)]/10 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {action}
            </button>
          ))}
        </div>
      </div>

      {paused && (
        <p className="text-xs text-[var(--zd-warn)]">Discussion paused. Clock frozen.</p>
      )}
    </div>
  )
}