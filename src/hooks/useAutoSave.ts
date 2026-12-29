import { useEffect } from 'react'
import { useGameStore } from '../store/gameStore'

/**
 * Persistence safety net. The store already saves after every action; this hook
 * adds belt-and-braces saves on `beforeunload` and when the tab is hidden, so a
 * player who closes the laptop mid-scene never loses progress.
 *
 * Mount once, near the app root.
 */
export function useAutoSave(): void {
  useEffect(() => {
    const persist = () => {
      const state = useGameStore.getState()
      if (state.started && !state.completed) state.save()
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') persist()
    }
    window.addEventListener('beforeunload', persist)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('beforeunload', persist)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])
}
