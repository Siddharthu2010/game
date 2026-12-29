/**
 * Password strength + crack-time estimation for the "Password Forge" mini-game.
 *
 * This is an intentionally simple, dependency-free estimator: it measures
 * charset entropy and applies dictionary/common-pattern penalties. It is NOT
 * cryptography — it exists to teach intuition ("longer + unique = centuries").
 */

import { formatCrackTime } from './format'

export type PasswordStrength = 'very-weak' | 'weak' | 'fair' | 'strong' | 'very-strong'

export interface PasswordAnalysis {
  password: string
  length: number
  /** Effective character-set size after charset detection. */
  charsetSize: number
  /** Shannon-ish entropy estimate in bits. */
  entropyBits: number
  /** Estimated seconds to crack offline. May be Infinity. */
  crackSeconds: number
  /** Human label, e.g. "under 3 minutes" or "centuries". */
  crackLabel: string
  strength: PasswordStrength
  /** Actionable coaching tips shown under the meter. */
  feedback: string[]
  /** True when it resembles the leaked "Oakridge2026!" pattern. */
  reusedPattern: boolean
}

/** Offline attack speed used for the crack-time model (guesses/second). */
const GUESSES_PER_SECOND = 1e10

/** Substrings that mark a password as "common"/dictionary-guarded. */
const COMMON_SUBSTRINGS = [
  'oakridge',
  'password',
  'passw0rd',
  'letmein',
  'admin',
  'qwerty',
  '1234',
  'iloveyou',
  'welcome',
  'showcase',
]

/** A tiny common-password blocklist (lowercased). */
const COMMON_PASSWORDS = new Set([
  'password',
  '123456',
  '123456789',
  'qwerty',
  'letmein',
  'welcome',
  'admin',
  'abc123',
  'password1',
])

/** Detect which character classes are present and sum their alphabet sizes. */
function detectCharset(password: string): { size: number; classes: string[] } {
  let size = 0
  const classes: string[] = []
  if (/[a-z]/.test(password)) {
    size += 26
    classes.push('lowercase')
  }
  if (/[A-Z]/.test(password)) {
    size += 26
    classes.push('uppercase')
  }
  if (/[0-9]/.test(password)) {
    size += 10
    classes.push('digits')
  }
  if (/[^A-Za-z0-9]/.test(password)) {
    size += 33
    classes.push('symbols')
  }
  if (size === 0) size = 1
  return { size, classes }
}

/** True if the password looks like a variation of the leaked hub password. */
export function looksLikeReusedVariant(password: string): boolean {
  const lower = password.toLowerCase()
  if (lower.includes('oakridge')) return true
  // e.g. Oakridge2026!, Oakridge2027, oakridge26
  return /oakridge\d*/.test(lower)
}

/**
 * Analyze a password and return strength, entropy, crack-time, and feedback.
 * @param password The raw candidate password (may be empty).
 */
export function analyzePassword(password: string): PasswordAnalysis {
  const length = password.length
  const { size: charsetSize, classes } = detectCharset(password)

  let entropyBits = length * Math.log2(charsetSize || 1)
  const lower = password.toLowerCase()

  const reusedPattern = looksLikeReusedVariant(password)
  const isCommon = COMMON_PASSWORDS.has(lower)
  const hasCommonWord = COMMON_SUBSTRINGS.some((w) => lower.includes(w))

  // Penalty: repeated/sequential characters collapse effective entropy.
  const uniqueChars = new Set(password).size
  if (length > 1 && uniqueChars / length < 0.5) {
    entropyBits *= 0.6
  }

  let crackSeconds: number
  if (length === 0) {
    crackSeconds = 0
  } else if (isCommon || reusedPattern || hasCommonWord) {
    // Dictionary / pattern attack: treat as found in seconds-to-minutes.
    crackSeconds = reusedPattern ? 45 : 90
  } else {
    crackSeconds = Math.pow(2, Math.min(entropyBits, 200)) / GUESSES_PER_SECOND
  }

  const strength = toStrength(entropyBits, length, isCommon, reusedPattern || hasCommonWord)
  const feedback = buildFeedback(classes, length, entropyBits, reusedPattern, hasCommonWord)

  return {
    password,
    length,
    charsetSize,
    entropyBits: Math.round(entropyBits),
    crackSeconds,
    crackLabel: length === 0 ? '—' : formatCrackTime(crackSeconds),
    strength,
    feedback,
    reusedPattern,
  }
}

/** Map entropy + length + penalties to a 5-step strength label. */
function toStrength(
  entropyBits: number,
  length: number,
  isCommon: boolean,
  weakPattern: boolean,
): PasswordStrength {
  if (length === 0) return 'very-weak'
  if (isCommon || weakPattern) return 'very-weak'
  if (entropyBits < 28) return 'very-weak'
  if (entropyBits < 45) return 'weak'
  if (entropyBits < 60) return 'fair'
  if (entropyBits < 80) return 'strong'
  return 'very-strong'
}

/** Produce up to ~4 coaching tips based on what's missing. */
function buildFeedback(
  classes: string[],
  length: number,
  entropyBits: number,
  reusedPattern: boolean,
  hasCommonWord: boolean,
): string[] {
  const tips: string[] = []
  if (reusedPattern) {
    tips.push("This looks like the leaked Oakridge2026! password. Proxy already has that pattern.")
  }
  if (hasCommonWord) {
    tips.push('Avoid real words, names, or team terms; they head down dictionary lists fast.')
  }
  if (length < 12 && !reusedPattern) {
    tips.push('Aim for 12+ characters. Length beats complexity.')
  }
  if (!classes.includes('uppercase')) tips.push('Add at least one uppercase letter.')
  if (!classes.includes('digits')) tips.push('Add at least one number.')
  if (!classes.includes('symbols')) tips.push('Add a symbol or two (! @ # $).')
  if (classes.length === 1 && classes[0] === 'lowercase' && length >= 8) {
    tips.push('Mix in UPPER, lower, and numbers so each account differs.')
  }
  if (entropyBits >= 80 && tips.length === 0) {
    tips.push('Strong! Use a unique passphrase per account and never reuse it.')
  }
  return tips.slice(0, 4)
}
