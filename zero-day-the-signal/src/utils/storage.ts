import type { GameSaveState } from '../types'
import { SAVE_VERSION } from '../types'

/**
 * Safe localStorage wrapper.
 *
 * Every call is wrapped in try/catch so private-mode / quota / disabled-storage
 * never crashes the game. Keys are namespaced under `zd:`.
 */

const KEY = 'zd:save'

/** Read + parse the save, or null if missing/corrupt. Runs migrations. */
export function loadSave(): GameSaveState | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<GameSaveState>
    return migrate(parsed)
  } catch {
    return null
  }
}

/** Bring an old/partial save up to the current SAVE_VERSION, or null. */
function migrate(input: Partial<GameSaveState> | null): GameSaveState | null {
  if (!input || typeof input !== 'object') return null
  if (input.version !== SAVE_VERSION) {
    // v0 (pre-release) had no version field; treat anything unexpected as a
    // fresh start. Future: switch on input.version and transform step-by-step.
    return null
  }
  return input as GameSaveState
}

/** Persist the save. Returns true on success. */
export function writeSave(state: GameSaveState): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

/** Remove any saved game. */
export function clearSave(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}

/** True when a usable save exists. */
export function hasSave(): boolean {
  return loadSave() !== null
}
