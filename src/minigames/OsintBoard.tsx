import { useMemo, useRef, useState } from 'react'
import type { OsintBoardData } from '../content/minigameData'
import type { MiniGameOutcome, MiniGameProps, MiniGameResult } from '../types'

/** Order-independent key for an unordered pair of clue ids (A→B === B→A). */
function pairKey(a: string, b: string): string {
  return a < b ? `${a}||${b}` : `${b}||${a}`
}

const OUTCOME_LABEL: Record<MiniGameOutcome, string> = {
  success: 'Profile assembled',
  partial: 'Partial profile',
  fail: 'Profile missed',
}

const OUTCOME_CLASS: Record<MiniGameOutcome, string> = {
  success: 'text-[var(--zd-privacy)]',
  partial: 'text-[var(--zd-warn)]',
  fail: 'text-[var(--zd-danger)]',
}

/**
 * Think Like Proxy — an OSINT corkboard. Every post here is public; the trick is
 * that an attacker strings them together. Click one clue, then click another to
 * draw the connection, and "Reveal the profile" to see how many of the real
 * links you found.
 *
 * Outcome rules:
 *  - success: every expected connection formed.
 *  - partial: at least half of the expected connections formed.
 *  - fail:    fewer than half.
 */
export default function OsintBoard(props: MiniGameProps<OsintBoardData>) {
  const { data, paused, onComplete } = props
  const clues = data?.clues ?? []

  // Expected connections: every clue's linksTo, deduped into unordered pairs.
  const expected = useMemo(() => {
    const set = new Set<string>()
    for (const clue of clues) {
      for (const target of clue.linksTo ?? []) {
        if (target === clue.id) continue // ignore self-links in the data
        set.add(pairKey(clue.id, target))
      }
    }
    return set
  }, [clues])

  const labelById = useMemo(() => {
    const map = new Map<string, string>()
    for (const clue of clues) map.set(clue.id, clue.label)
    return map
  }, [clues])

  const [selected, setSelected] = useState<string | null>(null)
  const [links, setLinks] = useState<Set<string>>(() => new Set())
  const [result, setResult] = useState<MiniGameResult | null>(null)
  const completedRef = useRef(false)

  const revealed = result !== null

  // Bucket each clue by whether the links it touches are real or dead ends.
  const { correctIds, incorrectIds, linkedIds } = useMemo(() => {
    const correct = new Set<string>()
    const incorrect = new Set<string>()
    const linked = new Set<string>()
    for (const key of links) {
      const [a, b] = key.split('||')
      linked.add(a)
      linked.add(b)
      if (expected.has(key)) {
        correct.add(a)
        correct.add(b)
      } else {
        incorrect.add(a)
        incorrect.add(b)
      }
    }
    return { correctIds: correct, incorrectIds: incorrect, linkedIds: linked }
  }, [links, expected])

  // How many of the expected pairs the player actually formed.
  const matched = useMemo(() => {
    let n = 0
    for (const key of expected) if (links.has(key)) n += 1
    return n
  }, [expected, links])

  function handleClueClick(id: string) {
    if (paused || revealed) return
    if (selected === null) {
      setSelected(id)
      return
    }
    if (selected === id) {
      setSelected(null) // click the selected clue again to deselect
      return
    }
    const key = pairKey(selected, id)
    setLinks((prev) => {
      if (prev.has(key)) return prev // duplicate pair — ignore
      const next = new Set(prev)
      next.add(key)
      return next
    })
    setSelected(null)
  }

  function handleReveal() {
    if (paused || revealed) return
    const expectedCount = expected.size
    let outcome: MiniGameOutcome
    if (expectedCount === 0) {
      outcome = 'success' // nothing to connect — degenerate board
    } else if (matched === expectedCount) {
      outcome = 'success'
    } else if (matched * 2 >= expectedCount) {
      outcome = 'partial'
    } else {
      outcome = 'fail'
    }
    const score01 = expectedCount > 0 ? matched / expectedCount : 1
    setResult({ outcome, score01, details: { formed: matched, expected: expectedCount } })
  }

  function handleContinue() {
    if (completedRef.current || !result) return
    completedRef.current = true
    onComplete(result)
  }

  function cardClass(id: string): string {
    const base =
      'relative rounded-xl border px-3 py-3 text-left text-sm leading-snug transition-colors'
    if (selected === id) {
      return `${base} border-[var(--zd-security)] bg-[var(--zd-security)]/10 ring-1 ring-[var(--zd-security)]`
    }
    if (revealed) {
      if (correctIds.has(id)) {
        return `${base} border-[var(--zd-privacy)]/60 bg-[var(--zd-privacy)]/10`
      }
      if (incorrectIds.has(id)) {
        return `${base} border-[var(--zd-danger)]/60 bg-[var(--zd-danger)]/10`
      }
      return `${base} border-[var(--zd-border)] bg-[var(--zd-wash-25)]`
    }
    if (linkedIds.has(id)) {
      return `${base} border-[var(--zd-security)]/40 bg-[var(--zd-wash-30)] hover:border-[var(--zd-security)]/70`
    }
    return `${base} border-[var(--zd-border)] bg-[var(--zd-wash-30)] hover:border-[var(--zd-security)]/50`
  }

  function statusFor(id: string): string {
    if (selected === id) return 'Selected. Now click its pair.'
    if (revealed) {
      if (correctIds.has(id)) return 'Connected ✓'
      if (incorrectIds.has(id)) return 'Dead end'
      return 'Unconnected'
    }
    if (linkedIds.has(id)) return 'Linked'
    return 'Public post'
  }

  if (clues.length === 0) {
    return <p className="text-sm text-[var(--zd-muted)]">No clues configured.</p>
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-semibold text-[var(--zd-text)]">Think Like Proxy</h3>
        <p className="text-sm text-[var(--zd-muted)]">
          Every post below is public. Click one clue, then click another to connect them the way an
          attacker would. String enough of them together and you have a profile.
        </p>
      </div>

      {/* Corkboard */}
      <div
        className="rounded-xl border border-[var(--zd-border)] bg-[var(--zd-panel)] p-4 pt-5"
        style={{
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.05) 1px, transparent 1px)',
          backgroundSize: '16px 16px',
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {clues.map((clue) => (
            <button
              key={clue.id}
              type="button"
              disabled={paused || revealed}
              aria-pressed={selected === clue.id}
              onClick={() => handleClueClick(clue.id)}
              className={`${cardClass(clue.id)} disabled:cursor-default`}
            >
              <span
                aria-hidden
                className="absolute left-1/2 top-0 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--zd-danger)] ring-1 ring-black/50"
              />
              <span className="block pr-2 text-[var(--zd-text)]">{clue.label}</span>
              <span className="mt-1 block text-[11px] text-[var(--zd-muted)]">
                {statusFor(clue.id)}
              </span>
            </button>
          ))}
        </div>
      </div>

      {result ? (
        <div className="space-y-3 rounded-xl border border-[var(--zd-border)] bg-[var(--zd-wash-20)] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[var(--zd-text)]">
              You connected {matched} of {expected.size} key links
            </span>
            <span className={`text-sm font-semibold ${OUTCOME_CLASS[result.outcome]}`}>
              {OUTCOME_LABEL[result.outcome]}
            </span>
          </div>

          <ul className="space-y-1 text-xs">
            {[...expected].map((key) => {
              const [a, b] = key.split('||')
              const formed = links.has(key)
              return (
                <li
                  key={key}
                  className={formed ? 'text-[var(--zd-privacy)]' : 'text-[var(--zd-muted)]'}
                >
                  <span className="mr-1">{formed ? '✓' : '✗'}</span>
                  {labelById.get(a) ?? a}
                  <span className="mx-1 text-[var(--zd-muted)]">↔</span>
                  {labelById.get(b) ?? b}
                </li>
              )
            })}
            {expected.size === 0 && (
              <li className="text-[var(--zd-muted)]">No key connections were configured.</li>
            )}
          </ul>

          <p className="text-xs text-[var(--zd-muted)]">
            That&apos;s how Proxy builds a profile: nothing secret, everything connected. One story,
            one breach list, one password hint. Strung together, it&apos;s a key to the vault.
          </p>

          <button
            type="button"
            onClick={handleContinue}
            className="w-full rounded-lg bg-[var(--zd-security)] px-4 py-2 text-sm font-semibold text-[var(--zd-on-accent)] transition-opacity hover:opacity-90"
          >
            Continue
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-[var(--zd-muted)]">
            <span>
              Connections made:{' '}
              <span className="font-semibold text-[var(--zd-text)]">{links.size}</span>
            </span>
            {selected !== null && <span>Now click the clue it connects to.</span>}
          </div>
          <button
            type="button"
            disabled={paused}
            onClick={handleReveal}
            className="w-full rounded-lg bg-[var(--zd-security)] px-4 py-2 text-sm font-semibold text-[var(--zd-on-accent)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Reveal the profile
          </button>
        </div>
      )}
    </div>
  )
}