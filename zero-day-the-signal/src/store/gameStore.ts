import { create } from 'zustand'
import { storyGraph } from '../content'
import { applyEffects } from '../engine/effects'
import { resolveEnding } from '../engine/endings'
import { getNextNodeId, getNode } from '../engine/storyEngine'
import type {
  AudienceTier,
  ChoiceRecord,
  Effect,
  GameSaveState,
  MiniGameResult,
  ScoreKey,
  Scores,
  StoryNode,
} from '../types'
import { SAVE_VERSION, defaultScores, emptyFlags } from '../types'
import { clearSave, loadSave, writeSave } from '../utils/storage'
import { resolveText } from '../utils/text'

/**
 * The one global store. Holds the persisted save shape plus a couple of
 * runtime-only flags (discussionPaused). All mutations go through actions here
 * so persistence and effect-application stay consistent.
 */
export interface GameStore extends GameSaveState {
  /** Facilitator "Discussion Pause" — runtime only, never persisted. */
  discussionPaused: boolean

  // --- lifecycle ---
  newGame: (tier: AudienceTier) => void
  load: () => boolean
  resetGame: () => void

  // --- navigation ---
  enterNode: (nodeId: string) => void
  advance: () => void
  /**
   * @param nodeId the choice node the player was actually shown. A window keeps the
   *   node it was opened for; see the note in the implementation.
   */
  choose: (choiceId: string, nodeId?: string) => void
  completeMiniGame: (result: MiniGameResult, nodeId?: string) => void

  // --- effects & state ---
  applyEffectsTo: (effects: Effect[] | undefined) => void
  adjustScore: (key: ScoreKey, delta: number) => void
  setFlag: (key: string, value: boolean | number | string) => void

  // --- world (v2) ---
  /**
   * Move the player. Deliberately does NOT save: this would fire 60x/second.
   * The world calls `save()` on room changes and story beats instead.
   */
  setWorldState: (
    patch: Partial<Pick<GameSaveState, 'roomId' | 'playerX' | 'playerY' | 'facing'>>,
  ) => void
  markRoomVisited: (roomId: string) => void
  markInteractableUsed: (id: string) => void
  unlockCodex: (id: string) => void

  // --- settings ---
  setAudienceTier: (tier: AudienceTier) => void
  setDiscussionPaused: (paused: boolean) => void

  // --- endings ---
  finishGame: () => void

  // --- persistence ---
  save: () => void
  exportSave: () => string
  importSave: (json: string) => boolean
}

/** Return the inline effects a node carries when it is entered (if any). */
function nodeEffects(node: StoryNode): Effect[] | undefined {
  switch (node.kind) {
    case 'narration':
    case 'dialogue':
    case 'alert':
    case 'cliffhanger':
      return node.effects
    default:
      return undefined
  }
}

/** Project the store down to the persistable slice. */
function toSaveState(state: GameStore): GameSaveState {
  return {
    version: SAVE_VERSION,
    currentNodeId: state.currentNodeId,
    scores: state.scores,
    flags: state.flags,
    history: state.history,
    audienceTier: state.audienceTier,
    started: state.started,
    completed: state.completed,
    ending: state.ending,
    updatedAt: Date.now(),
    roomId: state.roomId,
    playerX: state.playerX,
    playerY: state.playerY,
    facing: state.facing,
    visitedRooms: state.visitedRooms,
    usedInteractables: state.usedInteractables,
    codexUnlocked: state.codexUnlocked,
  }
}

/** A never-started store (used for initial state and reset). */
function freshState(): GameSaveState {
  return {
    version: SAVE_VERSION,
    currentNodeId: '',
    scores: defaultScores(),
    flags: emptyFlags(),
    history: [],
    audienceTier: 'teens',
    started: false,
    completed: false,
    ending: null,
    updatedAt: Date.now(),
    // world defaults: the player starts outside the lobby and is placed on newGame
    roomId: 'lobby',
    playerX: 0,
    playerY: 0,
    facing: 'down',
    visitedRooms: [],
    usedInteractables: [],
    codexUnlocked: [],
  }
}

export const useGameStore = create<GameStore>((set, get) => ({
  ...freshState(),
  discussionPaused: false,

  /* ----------------------------- lifecycle ----------------------------- */

  newGame: (tier) => {
    clearSave()
    set({
      ...freshState(),
      audienceTier: tier,
      started: true,
      discussionPaused: false,
    })
    get().enterNode(storyGraph.startNode)
  },

  load: () => {
    const saved = loadSave()
    if (!saved) return false
    set({ ...saved, discussionPaused: false })
    return true
  },

  resetGame: () => {
    clearSave()
    set({ ...freshState(), discussionPaused: false })
  },

  /* ----------------------------- navigation ---------------------------- */

  enterNode: (nodeId) => {
    const node = getNode(storyGraph, nodeId)
    if (!node) return
    const state = get()
    const { scores, flags } = applyEffects(state.scores, state.flags, nodeEffects(node))
    set({ currentNodeId: nodeId, scores, flags })
    get().save()
  },

  advance: () => {
    const state = get()
    const node = getNode(storyGraph, state.currentNodeId)
    if (!node) return
    if (node.kind === 'resolution') {
      // A resolution closes an EPISODE, not necessarily the campaign. Episode 1
      // ends with "Night Over" — the end of a shift, not the end of the story,
      // and episodes 2-5 already chain into the next cold open from their
      // cliffhangers. So: if the graph holds another episode, that is where the
      // player goes. Only the final resolution is allowed to finish the game.
      const nextEpisode = storyGraph.episodes.find((ep) => ep.episode > node.episode)
      if (nextEpisode) {
        get().enterNode(nextEpisode.entryNode)
        return
      }
      get().finishGame()
      return
    }
    // Choice and mini-game nodes require an explicit player resolution.
    if (node.kind === 'choice' || node.kind === 'minigame') return
    const next = getNextNodeId(node)
    if (next) get().enterNode(next)
  },

  choose: (choiceId, nodeId) => {
    const state = get()
    // Pin to the node the window was opened for. Windows stay up until the player
    // answers them, and anything that moves the story meanwhile (a resumed save, a
    // second press of a verb) would otherwise leave this choice resolving against a
    // node it was never written for — which is indistinguishable from a dead button.
    const node = getNode(storyGraph, nodeId ?? state.currentNodeId)
    if (!node || node.kind !== 'choice') return
    const choice = node.choices.find((c) => c.id === choiceId)
    if (!choice) return

    const { scores, flags } = applyEffects(state.scores, state.flags, choice.effects)
    const record: ChoiceRecord = {
      nodeId: node.id,
      episode: node.episode,
      choiceId: choice.id,
      label: resolveText(choice.label, state.audienceTier),
      safe: Boolean(choice.safe),
      effects: choice.effects,
      at: Date.now(),
    }
    set({ scores, flags, history: [...state.history, record] })
    get().enterNode(choice.goto)
  },

  completeMiniGame: (result, nodeId) => {
    const state = get()
    const node = getNode(storyGraph, nodeId ?? state.currentNodeId)
    if (!node || node.kind !== 'minigame') return

    const effects =
      result.outcome === 'success'
        ? node.effects.success
        : result.outcome === 'partial'
          ? (node.effects.partial ?? node.effects.fail ?? [])
          : (node.effects.fail ?? [])

    const { scores, flags } = applyEffects(state.scores, state.flags, effects)
    const record: ChoiceRecord = {
      nodeId: node.id,
      episode: node.episode,
      choiceId: node.miniGame,
      label: `${node.title ?? node.miniGame} — ${result.outcome}`,
      safe: result.outcome === 'success',
      effects,
      at: Date.now(),
    }
    set({ scores, flags, history: [...state.history, record] })
    if (node.next) get().enterNode(node.next)
  },

  /* --------------------------- effects & state ------------------------- */

  applyEffectsTo: (effects) => {
    const state = get()
    const { scores, flags } = applyEffects(state.scores, state.flags, effects)
    set({ scores, flags })
    get().save()
  },

  adjustScore: (key, delta) => {
    const state = get()
    set({ scores: { ...state.scores, [key]: applyDeltaClamp(state.scores[key] + delta) } })
    get().save()
  },

  setFlag: (key, value) => {
    const state = get()
    const flags = { ...state.flags }
    if (key === 'flaggedScamEmails' && typeof value === 'number') {
      flags.flaggedScamEmails = (flags.flaggedScamEmails ?? 0) + value
    } else {
      flags[key] = value
    }
    set({ flags })
    get().save()
  },

  /* -------------------------------- world -------------------------------- */

  setWorldState: (patch) => {
    set({ ...patch })
  },

  markRoomVisited: (roomId) => {
    const state = get()
    if (state.visitedRooms.includes(roomId)) return
    set({ visitedRooms: [...state.visitedRooms, roomId] })
    get().save()
  },

  markInteractableUsed: (id) => {
    const state = get()
    if (state.usedInteractables.includes(id)) return
    set({ usedInteractables: [...state.usedInteractables, id] })
  },

  unlockCodex: (id) => {
    const state = get()
    if (state.codexUnlocked.includes(id)) return
    set({ codexUnlocked: [...state.codexUnlocked, id] })
    get().save()
  },

  /* ------------------------------ settings ----------------------------- */

  setAudienceTier: (tier) => {
    set({ audienceTier: tier })
    get().save()
  },

  setDiscussionPaused: (paused) => set({ discussionPaused: paused }),

  /* ------------------------------- endings ----------------------------- */

  finishGame: () => {
    const state = get()
    const ending = resolveEnding(state.scores, state.flags)
    set({ completed: true, ending })
    get().save()
  },

  /* ----------------------------- persistence --------------------------- */

  save: () => {
    writeSave(toSaveState(get()))
  },

  exportSave: () => JSON.stringify(toSaveState(get())),

  importSave: (json) => {
    try {
      const parsed = JSON.parse(json) as GameSaveState
      if (!parsed || parsed.version !== SAVE_VERSION) return false
      set({ ...parsed, discussionPaused: false })
      get().save()
      return true
    } catch {
      return false
    }
  },
}))

/** Local clamp to keep inline score edits within bounds. */
function applyDeltaClamp(n: number): number {
  return Math.min(100, Math.max(0, n))
}

/* ------------------------------- selectors ------------------------------ */

/** Convenience hook-free accessor for the current node (for non-React use). */
export function getCurrentNode(): StoryNode | undefined {
  return getNode(storyGraph, useGameStore.getState().currentNodeId)
}

/** Total of the three meters, read straight from the store. */
export function selectTotal(scores: Scores): number {
  return scores.security + scores.aiSmarts + scores.privacy
}
