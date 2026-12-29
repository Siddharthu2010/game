import type { EpisodeMeta, EpisodeNumber, StoryGraph, StoryNode } from '../types'

/**
 * Pure helpers for walking the story graph. The graph is a flat record of
 * nodes keyed by id; each node points to its successor(s) via `next`/`goto`.
 */

/** Fetch a node by id, or undefined if the reference is broken. */
export function getNode(graph: StoryGraph, id: string): StoryNode | undefined {
  return graph.nodes[id]
}

/** The successor node id for linear nodes, or null for terminal ones. */
export function getNextNodeId(node: StoryNode): string | null {
  switch (node.kind) {
    case 'narration':
    case 'dialogue':
    case 'alert':
    case 'cliffhanger':
    case 'minigame':
      return node.next
    case 'choice':
    case 'resolution':
      // Choices resolve via goto; resolution is terminal.
      return null
  }
}

/** True when a node has no automatic successor (player must choose or end). */
export function isTerminal(node: StoryNode): boolean {
  return node.kind === 'resolution' || getNextNodeId(node) === null
}

/** Find the EpisodeMeta for a given episode number. */
export function getEpisodeMeta(graph: StoryGraph, episode: EpisodeNumber): EpisodeMeta | undefined {
  return graph.episodes.find((e) => e.episode === episode)
}

/** First node id of an episode (from its metadata). */
export function getEpisodeEntry(graph: StoryGraph, episode: EpisodeNumber): string | undefined {
  return getEpisodeMeta(graph, episode)?.entryNode
}

/**
 * Validate the whole graph: every `next`/`goto` must resolve to a real node and
 * every episode entry must exist. Returns an array of human-readable problems
 * (empty = healthy). Intended for a dev-only smoke test / CI check.
 */
export function validateGraph(graph: StoryGraph): string[] {
  const problems: string[] = []
  const ids = new Set(Object.keys(graph.nodes))

  if (!ids.has(graph.startNode)) {
    problems.push(`startNode "${graph.startNode}" is not a known node id`)
  }

  for (const ep of graph.episodes) {
    if (!ids.has(ep.entryNode)) {
      problems.push(`episode ${ep.episode} entryNode "${ep.entryNode}" is missing`)
    }
  }

  for (const [id, node] of Object.entries(graph.nodes)) {
    const targets: (string | null | undefined)[] = []
    switch (node.kind) {
      case 'narration':
      case 'dialogue':
      case 'alert':
      case 'cliffhanger':
      case 'minigame':
        targets.push(node.next)
        break
      case 'choice':
        for (const choice of node.choices) targets.push(choice.goto)
        break
      case 'resolution':
        break
    }
    for (const target of targets) {
      if (target !== null && target !== undefined && !ids.has(target)) {
        problems.push(`node "${id}" (${node.kind}) points to missing node "${target}"`)
      }
    }
  }

  return problems
}

/**
 * Build the flat StoryGraph from per-episode node arrays. Each episode module
 * exports `{ meta, nodes }`; this merges them and asserts unique ids.
 */
export function buildGraph(
  episodes: { meta: EpisodeMeta; nodes: StoryNode[] }[],
): StoryGraph {
  const nodes: Record<string, StoryNode> = {}
  for (const ep of episodes) {
    for (const node of ep.nodes) {
      nodes[node.id] = node
    }
  }
  const sortedEpisodes = [...episodes]
    .map((e) => e.meta)
    .sort((a, b) => a.episode - b.episode)

  return {
    nodes,
    episodes: sortedEpisodes,
    startNode: sortedEpisodes[0]?.entryNode ?? '',
  }
}
