import { useMemo, useState } from 'react'
import type { PasswordForgeData } from '../content/minigameData'
import type { MiniGameProps, MiniGameResult } from '../types'
import type { PasswordAnalysis } from '../utils/password'
import { analyzePassword } from '../utils/password'

/**
 * Password Forge — build a unique, strong passphrase for each connected account
 * and watch the simulated crack-time meter react live.
 *
 * Outcome rules:
 *  - fail   : any password reuses the leaked "Oakridge2026!" pattern.
 *  - success: every account has a unique, 12+ char, high-entropy password.
 *  - partial: filled in, but not strong/unique enough.
 */
export default function PasswordForge(props: MiniGameProps<PasswordForgeData>) {
  const { data, paused, onComplete } = props
  const accounts = data?.accounts ?? []

  const [passwords, setPasswords] = useState<Record<string, string>>(() =>
    Object.fromEntries(accounts.map((a) => [a.id, ''])),
  )

  const analyses = useMemo(() => {
    const map: Record<string, PasswordAnalysis> = {}
    for (const account of accounts) {
      map[account.id] = analyzePassword(passwords[account.id] ?? '')
    }
    return map
  }, [accounts, passwords])

  const values = accounts.map((a) => passwords[a.id] ?? '')
  const allFilled = values.length > 0 && values.every((v) => v.length > 0)
  const allUnique = new Set(values).size === values.length
  const anyReused = accounts.some((a) => analyses[a.id]?.reusedPattern)
  const allStrong = accounts.every((a) => {
    const an = analyses[a.id]
    return an && an.length >= 12 && an.entropyBits >= (data?.passEntropy ?? 80) && !an.reusedPattern
  })

  const ready = allFilled && allUnique && allStrong

  function handleSecure() {
    let result: MiniGameResult
    if (anyReused) {
      result = { outcome: 'fail', score01: 0, details: { reason: 'reused-leaked-pattern' } }
    } else if (ready) {
      result = { outcome: 'success', score01: 1 }
    } else {
      result = { outcome: 'partial', score01: 0.5 }
    }
    onComplete(result)
  }

  if (accounts.length === 0) {
    return <p className="text-sm text-[var(--zd-muted)]">No accounts configured.</p>
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--zd-muted)]">
        Reset all three connected accounts. Avoid the leaked{' '}
        <code className="rounded bg-[var(--zd-wash-10)] px-1">{data?.bannedBase ?? 'Oakridge2026!'}</code>{' '}
        pattern, and make each password unique.
      </p>

      <div className="space-y-3">
        {accounts.map((account) => {
          const an = analyses[account.id]
          return (
            <div key={account.id} className="rounded-xl border border-[var(--zd-border)] bg-[var(--zd-wash-20)] p-3">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-sm font-semibold text-[var(--zd-text)]">{account.label}</span>
                <span className="text-[11px] text-[var(--zd-muted)]">{account.handle}</span>
              </div>
              <input
                type="text"
                value={passwords[account.id] ?? ''}
                disabled={paused}
                onChange={(e) =>
                  setPasswords((prev) => ({ ...prev, [account.id]: e.target.value }))
                }
                placeholder="Type a new passphrase…"
                className="w-full rounded-lg border border-[var(--zd-border)] bg-[var(--zd-wash-30)] px-3 py-2 font-mono text-sm text-[var(--zd-text)] outline-none focus:border-[var(--zd-security)]"
              />
              <div className="mt-2 flex items-center justify-between text-[11px]">
                <span className="text-[var(--zd-muted)]">
                  Crack time:{' '}
                  <span className="font-semibold text-[var(--zd-text)]">{an?.crackLabel ?? '—'}</span>
                </span>
                <span className={strengthClass(an?.strength)}>
                  {an?.strength.replace('-', ' ') ?? ''}
                </span>
              </div>
              {an && an.feedback.length > 0 && (
                <p className="mt-1 text-[11px] text-[var(--zd-warn)]">{an.feedback[0]}</p>
              )}
            </div>
          )
        })}
      </div>

      {!allUnique && allFilled && (
        <p className="text-xs text-[var(--zd-danger)]">
          Each account needs a DIFFERENT password. One reused password is how a single leak breaks everything.
        </p>
      )}

      <button
        type="button"
        disabled={!allFilled || paused}
        onClick={handleSecure}
        className="w-full rounded-lg bg-[var(--zd-security)] px-4 py-2 text-sm font-semibold text-[var(--zd-on-accent)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {ready ? 'Secure all accounts' : 'Secure accounts'}
      </button>
    </div>
  )
}

/** Color a strength label for quick scanning. */
function strengthClass(strength?: PasswordAnalysis['strength']): string {
  switch (strength) {
    case 'very-strong':
      return 'font-semibold text-[var(--zd-privacy)]'
    case 'strong':
      return 'text-[var(--zd-privacy)]'
    case 'fair':
      return 'text-[var(--zd-warn)]'
    case 'weak':
    case 'very-weak':
      return 'text-[var(--zd-danger)]'
    default:
      return 'text-[var(--zd-muted)]'
  }
}
