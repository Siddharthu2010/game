import { getMiniGameData } from '../content/minigameData'
import { useGameStore } from '../store/gameStore'
import type { MiniGameNode } from '../types'
import { MINIGAME_REGISTRY } from './index'

export interface MiniGameHostProps {
  node: MiniGameNode
}

/**
 * Bridges a story mini-game node to its component: looks up the component in the
 * registry, resolves its data, wires the Discussion Pause flag, and forwards the
 * component's result to the store's `completeMiniGame` (which applies the
 * node's success/partial/fail effects and advances the graph).
 */
export function MiniGameHost({ node }: MiniGameHostProps) {
  const paused = useGameStore((s) => s.discussionPaused)
  const completeMiniGame = useGameStore((s) => s.completeMiniGame)

  const Component = MINIGAME_REGISTRY[node.miniGame]
  if (!Component) {
    return (
      <p className="text-sm text-[var(--zd-danger)]">
        Mini-game "{node.miniGame}" is not registered.
      </p>
    )
  }

  const data = getMiniGameData(node.dataId)

  return (
    <Component
      data={data}
      timerSeconds={node.timerSeconds}
      paused={paused}
      onComplete={completeMiniGame}
    />
  )
}
