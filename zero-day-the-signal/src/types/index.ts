/**
 * Zero Day: The Signal — Shared type contracts.
 *
 * THIS FILE IS THE SINGLE SOURCE OF TRUTH for every module in the app.
 * Work packages MUST code against these types and MUST NOT redefine them.
 * Changing a type here is a breaking change: search all imports before editing.
 *
 * Conventions:
 *  - `erasableSyntaxOnly` is on => no enums/namespaces. Use string-union types
 *    plus `as const` objects when you need runtime values.
 *  - `verbatimModuleSyntax` is on => import types with `import type { ... }`.
 */

/* ------------------------------------------------------------------ */
/* Audience / localization                                             */
/* ------------------------------------------------------------------ */

/** Wording tier so the same story reads for kids, teens, or adults. */
export type AudienceTier = 'kids' | 'teens' | 'adults'

/**
 * Text that may carry per-tier overrides. `default` is always present and is
 * used when a tier-specific string is missing.
 */
export interface LocalizedText {
  default: string
  kids?: string
  teens?: string
  adults?: string
}

/** Anything renderable as text: a plain string or a tier-aware localized value. */
export type Text = string | LocalizedText

/* ------------------------------------------------------------------ */
/* Cast                                                                 */
/* ------------------------------------------------------------------ */

export type SpeakerId =
  | 'you'
  | 'maya'
  | 'devon'
  | 'alvarez'
  | 'proxy'
  | 'system'
  | 'narrator'

/** Static metadata about a speaker, used to style dialogue. */
export interface Speaker {
  id: SpeakerId
  name: string
  role: string
  /** Tailwind-safe accent color token, e.g. 'var(--zd-security)'. */
  color: string
  /** 'you' and 'system' render without an avatar bubble. */
  isPlayer?: boolean
}

/* ------------------------------------------------------------------ */
/* Scores & flags                                                       */
/* ------------------------------------------------------------------ */

/** The three live meters shown to the player in real time. */
export type ScoreKey = 'security' | 'aiSmarts' | 'privacy'

export interface Scores {
  security: number
  aiSmarts: number
  privacy: number
}

/**
 * Persistent boolean/numeric/string facts about what the player has done.
 * Known keys are declared for discoverability; the index signature lets the
 * story add ad-hoc flags without a type change.
 */
export interface GameFlags {
  /* Episode 1 — The Vault */
  sharedMasterPassword: boolean
  usedAuthenticatorMFA: boolean
  usedSmsMFA: boolean
  skippedMFA: boolean
  reusedWeakPassword: boolean

  /* Episode 2 — The Bait */
  flaggedScamEmails: number
  clickedScamLink: boolean
  recoveredDevonCorrectly: boolean

  /* Episode 3 — Real or Synthetic? */
  debunkedFakeVideo: boolean
  redactedAttendeePii: boolean
  usedAiForForbiddenTask: boolean
  caughtFakeCaptcha: boolean

  /* Episode 4 — The Imposter */
  verifiedOutOfBand: boolean
  readVerificationCode: boolean

  /* Episode 5 — The Trail */
  cleanedPublicPosts: boolean
  revokedTrackingCookies: boolean

  /* Episode 6 — The Gauntlet */
  quarantinedMod: boolean
  survivedGauntlet: boolean

  /** Escape hatch for one-off flags defined directly in story data. */
  [key: string]: boolean | number | string
}

/* ------------------------------------------------------------------ */
/* Effects & conditions                                                 */
/* ------------------------------------------------------------------ */

/** A single mutation applied when a choice/minigame resolves. */
export type Effect =
  | { type: 'score'; key: ScoreKey; delta: number }
  | { type: 'flag'; key: string; value: boolean | number | string }
  | { type: 'heal'; key: ScoreKey; to: number }

/** Declarative predicate evaluated against flags + scores. */
export type Condition =
  | { type: 'flag'; key: string; equals?: boolean | number | string }
  | { type: 'scoreAtLeast'; key: ScoreKey; value: number }
  | { type: 'scoreAtMost'; key: ScoreKey; value: number }
  | { type: 'and'; all: Condition[] }
  | { type: 'or'; any: Condition[] }
  | { type: 'not'; cond: Condition }

/* ------------------------------------------------------------------ */
/* Story graph                                                          */
/* ------------------------------------------------------------------ */

/** The three campaign parts, each mapping to one lesson. */
export type PartNumber = 1 | 2 | 3
/** Episodes are numbered 1..6. */
export type EpisodeNumber = 1 | 2 | 3 | 4 | 5 | 6

export type NodeKind =
  | 'narration'
  | 'dialogue'
  | 'alert'
  | 'choice'
  | 'minigame'
  | 'cliffhanger'
  | 'resolution'

interface BaseNode {
  id: string
  episode: EpisodeNumber
  part: PartNumber
  kind: NodeKind
  /** Optional short heading shown above the beat. */
  title?: string
}

export interface NarrationNode extends BaseNode {
  kind: 'narration'
  text: Text
  /** Next node id, or null for terminal/resolution nodes. */
  next: string | null
  effects?: Effect[]
}

export interface DialogueLine {
  speaker: SpeakerId
  text: Text
}

export interface DialogueNode extends BaseNode {
  kind: 'dialogue'
  lines: DialogueLine[]
  next: string | null
  effects?: Effect[]
}

export type AlertSeverity = 'info' | 'warn' | 'danger'

export interface AlertNode extends BaseNode {
  kind: 'alert'
  banner: Text
  severity?: AlertSeverity
  next: string | null
  effects?: Effect[]
}

export interface Choice {
  id: string
  label: Text
  /** Secondary explanation shown under the label. */
  hint?: Text
  /** True if this is the safe option (used for subtle styling/telemetry). */
  safe?: boolean
  /** Only offer this choice when the condition is true. */
  condition?: Condition
  effects: Effect[]
  /** Node id to move to after choosing. */
  goto: string
}

export interface ChoiceNode extends BaseNode {
  kind: 'choice'
  prompt: Text
  choices: Choice[]
}

/** Identifier for every interactive mini-game component. */
export type MiniGameId =
  | 'password-forge'
  | 'url-xray'
  | 'recovery-checklist'
  | 'disinformation-desk'
  | 'ai-task-sort'
  | 'bot-wall'
  | 'scammer-chat'
  | 'photo-redaction'
  | 'cookie-triage'
  | 'osint-board'
  | 'gauntlet-finale'

export type MiniGameOutcome = 'success' | 'partial' | 'fail'

export interface MiniGameNode extends BaseNode {
  kind: 'minigame'
  miniGame: MiniGameId
  /** Key into the minigame data registry (see content/minigameData.ts). */
  dataId?: string
  /** Optional countdown; the node fails/partial-credits when it hits zero. */
  timerSeconds?: number
  effects: {
    success: Effect[]
    partial?: Effect[]
    fail?: Effect[]
  }
  /** Node id to move to after the mini-game completes (any outcome). */
  next: string | null
}

export interface CliffhangerNode extends BaseNode {
  kind: 'cliffhanger'
  text: Text
  next: string | null
  effects?: Effect[]
}

export interface ResolutionNode extends BaseNode {
  kind: 'resolution'
  /**
   * The closing lines, read in the world before the ending screen computes a rank.
   * Required: an ending with nothing to say lands the player in a finished game with
   * no verb, which reads as a crash.
   */
  text: Text
  /** No `next`; reaching this triggers ending computation. */
}

export type StoryNode =
  | NarrationNode
  | DialogueNode
  | AlertNode
  | ChoiceNode
  | MiniGameNode
  | CliffhangerNode
  | ResolutionNode

/** Metadata about one episode, used by the progress track. */
export interface EpisodeMeta {
  episode: EpisodeNumber
  part: PartNumber
  title: string
  subtitle: Text
  /** Time-of-day flavor label, e.g. "Friday, 6:00 PM". */
  clock: Text
  /** First node id when this episode begins. */
  entryNode: string
}

/** The whole campaign as a lookup table + episode metadata. */
export interface StoryGraph {
  nodes: Record<string, StoryNode>
  episodes: EpisodeMeta[]
  /** Node id the game starts at (Episode 1 cold open). */
  startNode: string
}

/* ------------------------------------------------------------------ */
/* Mini-game component contract                                         */
/* ------------------------------------------------------------------ */

/** Normalized result every mini-game reports back through the host. */
export interface MiniGameResult {
  outcome: MiniGameOutcome
  /** Performance on a 0..1 scale, used for partial credit + recap. */
  score01: number
  /** Free-form details the recap/telemetry can read. */
  details?: Record<string, unknown>
}

/**
 * Props every mini-game component receives. The host (MiniGameHost) builds
 * these from the MiniGameNode; components must not reach into the store.
 */
export interface MiniGameProps<TData = unknown> {
  data: TData
  timerSeconds?: number
  /** Facilitator "Discussion Pause" freezes the timer and input. */
  paused: boolean
  onComplete: (result: MiniGameResult) => void
}

/* ------------------------------------------------------------------ */
/* Endings & recap                                                      */
/* ------------------------------------------------------------------ */

export type EndingId = 'clean-sweep' | 'solid-defense' | 'scrappy-recovery' | 'hard-lesson'

export interface Ending {
  id: EndingId
  title: Text
  blurb: Text
  /** Inclusive lower bound on total score (0..300). Higher = better ending. */
  minTotal: number
}

/** One player decision, recorded for "Proxy's Playbook". */
export interface ChoiceRecord {
  nodeId: string
  episode: EpisodeNumber
  choiceId: string
  /** Resolved label for the tier at play time. */
  label: string
  /** Whether the choice was the safe option (for recap coloring). */
  safe: boolean
  effects: Effect[]
  at: number
}

/** A single line in the personalized recap timeline. */
export interface PlaybookEntry {
  episode: EpisodeNumber
  title: string
  tone: 'protected' | 'exposed' | 'neutral'
  detail: Text
}

/* ------------------------------------------------------------------ */
/* Persisted state                                                      */
/* ------------------------------------------------------------------ */

/**
 * Which way an entity is facing. Lives here rather than in `game/core` because
 * it is persisted and this file is the constitution. `game/core/types.ts`
 * re-exports it so the engine has exactly one definition to import.
 */
export type Direction = 'down' | 'up' | 'left' | 'right'

export const SAVE_VERSION = 2

/** The exact shape written to localStorage. Bump SAVE_VERSION on change. */
export interface GameSaveState {
  version: number
  currentNodeId: string
  scores: Scores
  flags: GameFlags
  history: ChoiceRecord[]
  audienceTier: AudienceTier
  started: boolean
  completed: boolean
  ending: EndingId | null
  updatedAt: number

  /* --- v2: the pixel world. v1 saves have no position and are discarded. --- */
  /** Which room the player is standing in. */
  roomId: string
  /** Player position in ART PIXELS, not tiles. */
  playerX: number
  playerY: number
  facing: Direction
  /** Rooms the player has set foot in. Drives the location banner. */
  visitedRooms: string[]
  /** One-shot interactables already used, keyed by interactable id. */
  usedInteractables: string[]
  /** Codex / field-guide cards unlocked so far. */
  codexUnlocked: string[]
}

/** Default, zeroed flags. */
export function emptyFlags(): GameFlags {
  return {
    sharedMasterPassword: false,
    usedAuthenticatorMFA: false,
    usedSmsMFA: false,
    skippedMFA: false,
    reusedWeakPassword: false,
    flaggedScamEmails: 0,
    clickedScamLink: false,
    recoveredDevonCorrectly: false,
    debunkedFakeVideo: false,
    redactedAttendeePii: false,
    usedAiForForbiddenTask: false,
    caughtFakeCaptcha: false,
    verifiedOutOfBand: false,
    readVerificationCode: false,
    cleanedPublicPosts: false,
    revokedTrackingCookies: false,
    quarantinedMod: false,
    survivedGauntlet: false,
  }
}

/** Default starting scores (mid-range so bars are visible). */
export function defaultScores(): Scores {
  return { security: 50, aiSmarts: 50, privacy: 50 }
}
