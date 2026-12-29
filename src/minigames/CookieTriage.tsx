import { useRef, useState } from 'react'
import type { CookieTriageData, TriageItem } from '../content/minigameData'
import type { MiniGameOutcome, MiniGameProps } from '../types'

/**
 * Cookie & Permission Triage — configure privacy settings. Keep essentials ON and
 * switch off trackers and optional permissions.
 *
 * Outcome rules:
 *  - success: all non-necessary OFF and all necessary ON.
 *  - partial: at least two-thirds of the items configured correctly.
 *  - fail:    otherwise.
 *
 * `onComplete` fires once, from the Continue button, guarded against double-calls.
 */
export default function CookieTriage(props: MiniGameProps<CookieTriageData>) {
  const { data, paused, onComplete } = props

  const items = data?.items ?? []
  const total = items.length

  // Default every toggle ON; the player turns off what shouldn't be there.
  const [enabled, setEnabled] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(items.map((it) => [it.id, true])),
  )
  const [saved, setSaved] = useState(false)
  const completedRef = useRef(false)

  const isOn = (id: string) => enabled[id] ?? true

  const correct = items.filter((it) => isOn(it.id) === it.necessary).length
  const cookies = items.filter((it) => it.kind === 'cookie')
  const permissions = items.filter((it) => it.kind === 'permission')
  const trackersLeftOn = items.filter((it) => !it.necessary && isOn(it.id)).length
  const essentialsOff = items.filter((it) => it.necessary && !isOn(it.id)).length

  function toggle(id: string) {
    if (paused || saved) return
    setEnabled((prev) => ({ ...prev, [id]: !(prev[id] ?? true) }))
  }

  function grade(): MiniGameOutcome {
    if (total === 0) return 'success'
    if (correct === total) return 'success'
    if (correct * 3 >= total * 2) return 'partial'
    return 'fail'
  }

  function handleContinue() {
    if (completedRef.current) return
    completedRef.current = true
    onComplete({
      outcome: grade(),
      score01: total > 0 ? correct / total : 1,
      details: { correct, total },
    })
  }

  if (items.length === 0) {
    return (
      <div className="space-y-4">
        <h3 className="text-base font-semibold text-[var(--zd-text)]">Cookie & Permission Triage</h3>
        <div className="rounded-lg border border-dashed border-[var(--zd-border)] p-8 text-center text-xs text-[var(--zd-muted)]">
          No preferences were configured for this task.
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

  return (
    <div className="space-y-4">
      <h3 className="text-base font-semibold text-[var(--zd-text)]">Cookie & Permission Triage</h3>
      <p className="text-sm text-[var(--zd-muted)]">
        Review the site’s requests. Keep what’s essential switched on, and turn off trackers and
        permissions you don’t need.
      </p>

      {!saved && (
        <div className="space-y-4">
          <TriageGroup
            title="Cookies"
            items={cookies}
            isOn={isOn}
            onToggle={toggle}
            disabled={paused}
          />
          <TriageGroup
            title="Permissions"
            items={permissions}
            isOn={isOn}
            onToggle={toggle}
            disabled={paused}
          />
        </div>
      )}

      {!saved && (
        <button
          type="button"
          disabled={paused}
          onClick={() => setSaved(true)}
          className="w-full rounded-lg bg-[var(--zd-privacy)] px-4 py-2 text-sm font-semibold text-[var(--zd-on-accent)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Save preferences
        </button>
      )}

      {saved && (
        <div className="space-y-3">
          <ResultBanner outcome={grade()} />
          <RiskCallouts trackersLeftOn={trackersLeftOn} essentialsOff={essentialsOff} />
          <p className="text-xs tabular-nums text-[var(--zd-muted)]">
            {correct} of {total} settings configured correctly.
          </p>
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

/** A headed group of toggle rows (Cookies or Permissions). */
function TriageGroup({
  title,
  items,
  isOn,
  onToggle,
  disabled,
}: {
  title: string
  items: TriageItem[]
  isOn: (id: string) => boolean
  onToggle: (id: string) => void
  disabled: boolean
}) {
  if (items.length === 0) return null
  return (
    <div className="space-y-2">
      <h4 className="text-xs font-semibold uppercase tracking-widest text-[var(--zd-muted)]">
        {title}
      </h4>
      <div className="space-y-2">
        {items.map((it) => (
          <div
            key={it.id}
            className="flex items-center justify-between gap-3 rounded-lg border border-[var(--zd-border)] bg-[var(--zd-wash-20)] px-3 py-2"
          >
            <span className="text-sm text-[var(--zd-text)]">{it.label}</span>
            <Toggle on={isOn(it.id)} disabled={disabled} onToggle={() => onToggle(it.id)} />
          </div>
        ))}
      </div>
    </div>
  )
}

/** An accessible on/off switch built from a real button. */
function Toggle({
  on,
  disabled,
  onToggle,
}: {
  on: boolean
  disabled: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={on ? 'On' : 'Off'}
      disabled={disabled}
      onClick={onToggle}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--zd-security)] disabled:cursor-not-allowed disabled:opacity-40 ${
        on ? 'bg-[var(--zd-privacy)]' : 'bg-[var(--zd-border)]'
      }`}
    >
      <span
        className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
          on ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  )
}

/** Colored headline for the graded result. */
function ResultBanner({ outcome }: { outcome: MiniGameOutcome }) {
  const styles = {
    success: 'border-[var(--zd-privacy)]/50 bg-[var(--zd-privacy)]/10 text-[var(--zd-privacy)]',
    partial: 'border-[var(--zd-warn)]/50 bg-[var(--zd-warn)]/10 text-[var(--zd-warn)]',
    fail: 'border-[var(--zd-danger)]/50 bg-[var(--zd-danger)]/10 text-[var(--zd-danger)]',
  } as const
  const messages = {
    success: 'Locked down. Trackers off, essentials intact.',
    partial: 'Close. Some settings are still wrong.',
    fail: 'Not secure. Trackers are still on or essentials are off.',
  } as const
  return (
    <div
      role="status"
      className={`rounded-lg border p-3 text-sm font-semibold ${styles[outcome]}`}
    >
      {messages[outcome]}
    </div>
  )
}

/** Explains the concrete risk of whatever the player got wrong. */
function RiskCallouts({
  trackersLeftOn,
  essentialsOff,
}: {
  trackersLeftOn: number
  essentialsOff: number
}) {
  if (trackersLeftOn === 0 && essentialsOff === 0) return null
  return (
    <div className="space-y-2">
      {trackersLeftOn > 0 && (
        <p className="rounded-lg border border-[var(--zd-warn)]/40 bg-[var(--zd-warn)]/10 p-2 text-xs text-[var(--zd-warn)]">
          ⚠ {trackersLeftOn} tracker{trackersLeftOn === 1 ? '' : 's'} left on. They can follow your
          browsing across other sites.
        </p>
      )}
      {essentialsOff > 0 && (
        <p className="rounded-lg border border-[var(--zd-danger)]/40 bg-[var(--zd-danger)]/10 p-2 text-xs text-[var(--zd-danger)]">
          ⚠ {essentialsOff} essential setting{essentialsOff === 1 ? '' : 's'} disabled. The site
          may stop working correctly.
        </p>
      )}
    </div>
  )
}
