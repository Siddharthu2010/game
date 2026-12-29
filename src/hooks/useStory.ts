import { useMemo } from 'react'
import { storyGraph } from '../content'
import { getEpisodeMeta, getNode } from '../engine/storyEngine'
import { useGameStore } from '../store/gameStore'
import type { EpisodeMeta, MiniGameResult, StoryNode } from '../types'

/**
 * The primary hook for rendering the current story beat.
 *
 * @returns The current `node` (or undefined before start), its `episode`
 *   metadata, and bound actions `advance`, `choose`, and `completeMiniGame`.
 */
export function useStory(): {
  node: StoryNode | undefined
  episode: EpisodeMeta | undefined
  advance: () => void
  choose: (choiceId: string) => void
  completeMiniGame: (result: MiniGameResult) => void
} {
  const currentNodeId = useGameStore((s) => s.currentNodeId)
  const advance = useGameStore((s) => s.advance)
  const choose = useGameStore((s) => s.choose)
  const completeMiniGame = useGameStore((s) => s.completeMiniGame)

  const node = useMemo(() => getNode(storyGraph, currentNodeId), [currentNodeId])
  const episode = node ? getEpisodeMeta(storyGraph, node.episode) : undefined

  return { node, episode, advance, choose, completeMiniGame }
}
