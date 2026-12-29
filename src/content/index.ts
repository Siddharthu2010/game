import { buildGraph, validateGraph } from '../engine/storyEngine'
import type { EpisodeMeta, StoryGraph, StoryNode } from '../types'
import { episode1Meta, episode1Nodes } from './episode1'
import { episode2Meta, episode2Nodes } from './episode2'
import { episode3Meta, episode3Nodes } from './episode3'
import { episode4Meta, episode4Nodes } from './episode4'
import { episode5Meta, episode5Nodes } from './episode5'
import { episode6Meta, episode6Nodes } from './episode6'

/** One episode's metadata + its nodes, in the shape buildGraph expects. */
interface EpisodeBundle {
  meta: EpisodeMeta
  nodes: StoryNode[]
}

/** All episodes in campaign order. Add new episodes here. */
export const EPISODES: EpisodeBundle[] = [
  { meta: episode1Meta, nodes: episode1Nodes },
  { meta: episode2Meta, nodes: episode2Nodes },
  { meta: episode3Meta, nodes: episode3Nodes },
  { meta: episode4Meta, nodes: episode4Nodes },
  { meta: episode5Meta, nodes: episode5Nodes },
  { meta: episode6Meta, nodes: episode6Nodes },
]

/** The assembled, immutable story graph used by the store and engine. */
export const storyGraph: StoryGraph = buildGraph(EPISODES)

// Dev-only graph integrity check. Logs broken references to the console so a
// bad `next`/`goto` is caught immediately instead of dead-ending in play.
if (import.meta.env.DEV) {
  const problems = validateGraph(storyGraph)
  if (problems.length > 0) {
    console.warn('[ZeroDay] story graph has problems:\n' + problems.join('\n'))
  }
}

export { episode1Meta, episode1Nodes }
export type { EpisodeBundle }
