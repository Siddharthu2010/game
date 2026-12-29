import { useEffect, useState, type JSX } from 'react'
import { getRegistry } from '../../game/art/registry'
import { GameWorld } from '../../game/GameWorld'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { useGameStore } from '../../store/gameStore'
import { GameCanvas } from './GameCanvas'

/**
 * Owns the world's lifetime inside React's.
 *
 * This is the only place a `GameWorld` is constructed, and the ordering matters:
 *  - Built in an effect, not a `useMemo`. `GameWorld` attaches window input
 *    listeners at construction, so a memoised instance discarded by StrictMode's
 *    double-render would leave a second, invisible player-controller attached.
 *  - `dispose()` runs in cleanup and detaches them, so StrictMode's
 *    create/cleanup/create cycle ends with exactly one live world.
 *  - `syncFromSave()` runs before the first frame, so a reload resumes the player on
 *    the tile they left rather than at the lobby door.
 */
export function WorldScene({ className = '' }: { className?: string }): JSX.Element | null {
  const reducedMotion = usePrefersReducedMotion()
  const paused = useGameStore((s) => s.discussionPaused)
  const [world, setWorld] = useState<GameWorld | null>(null)

  useEffect(() => {
    const next = new GameWorld({ registry: getRegistry() })
    next.syncFromSave()
    setWorld(next)
    // Dev-only handle for inspecting the world from the console, and for driving it
    // in automated checks. Gated on DEV so it never exists in a production build:
    // a live handle into game state is exactly the kind of thing you do not want
    // reachable from a player's console.
    if (import.meta.env.DEV) {
      window.__zdWorld = next
      // The story side of the same coin: automated checks need to resolve a
      // mini-game the way the host does, and no DOM path can do that faithfully.
      window.__zdStory = useGameStore
    }
    return () => {
      if (import.meta.env.DEV && window.__zdWorld === next) delete window.__zdWorld
      if (import.meta.env.DEV) delete window.__zdStory
      next.dispose()
    }
  }, [])

  // A live world tracks the OS setting; a world built while it was already on needs
  // the value applied once, which is what this effect does on mount too.
  useEffect(() => {
    world?.setReducedMotion(reducedMotion)
  }, [world, reducedMotion])

  if (!world) return null
  return <GameCanvas bridge={world} paused={paused} className={className} />
}

declare global {
  interface Window {
    /** Dev-only inspection handle; see the effect above. */
    __zdWorld?: GameWorld
    /** Dev-only story/store handle for automated campaign checks. */
    __zdStory?: typeof useGameStore
  }
}
