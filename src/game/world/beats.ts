import { builtRooms, getRoom } from './rooms'
import type { AlarmLevel, InteractAction, LightPreset, RoomId } from '../core/types'

/**
 * How each story node is PERFORMED in the world.
 *
 * The story graph in `src/content/episode*.ts` is already the script — dialogue,
 * choices, consequences, all tier-aware. This file is not a second script. It only
 * answers three questions for a node: where you have to physically be, what the
 * objective banner says, and how the room looks while it plays.
 *
 * Adding an episode means adding entries here. No engine changes.
 */

/**
 * - `cutscene`  plays automatically on arrival, rendered in the RPG dialogue box
 *               over the world. The world keeps drawing behind it.
 * - `window`    the node opens as an in-world computer window.
 * - `ambient`   no content of its own; just sets mood/objective while you travel.
 * - `travel`    the beat IS a journey. Nothing to read or answer, and — unlike
 *               `requires` — every doorway stays live while it is current, because
 *               the thing that ends the beat is somewhere you have to walk or drive
 *               to. Setting `requires` on a travel beat would lock you in the room you
 *               are supposed to be leaving.
 */
export type StagingMode = 'cutscene' | 'window' | 'ambient' | 'travel'

export interface NodeStaging {
  objective: string
  roomId: RoomId
  mode: StagingMode
  /**
   * The beat does not fire until the player uses this interactable. Omit to play
   * the beat the moment the previous one resolves.
   */
  requires?: { interactableId: string }
  /** Atmosphere while this node is current. */
  alarm?: AlarmLevel
  light?: LightPreset
  /**
   * Overrides what an interactable does for the duration of this beat. Used when
   * the same physical machine serves several beats (the hub terminal is both the
   * password reset and the Security Settings screen).
   */
  overrides?: Record<string, InteractAction>
  /** Where the story engine goes when this beat is done, if not `node.next`. */
  then?: { enterRoom?: RoomId; spawn?: string; reposition?: boolean }
}

/**
 * Episode 1 — The Vault. Friday, 6:00 PM.
 *
 * Shape of the hour: you walk in, the account is already being hit, you fix the
 * passwords standing at the machine that matters, Maya asks you for something you
 * should not give her, you put a second lock on, and then Devon's email lands.
 */
export const EPISODE_1_STAGING: Record<string, NodeStaging> = {
  'ep1-cold-open': {
    objective: 'Find Maya at the command desk',
    roomId: 'lobby',
    mode: 'cutscene',
    requires: { interactableId: 'maya' },
    light: 'evening',
    // Walking up to Maya normally just inspects her. During this beat she is the
    // scene trigger, so the same tile opens the cold open instead.
    overrides: {
      maya: { kind: 'dialogue', nodeId: 'ep1-cold-open' },
    },
  },

  // The failed-login alert is not a banner. The room reacts: lights drop, monitors
  // glitch, the alarm layer goes red. Then the alert text lands in the dialogue box.
  'ep1-alert': {
    objective: 'Something is hitting the hub account',
    roomId: 'lobby',
    mode: 'cutscene',
    alarm: 'critical',
    light: 'flicker',
  },

  'ep1-password-forge': {
    objective: 'Get to the hub terminal and reset all three accounts',
    roomId: 'lobby',
    mode: 'window',
    requires: { interactableId: 'hub-terminal' },
    alarm: 'warn',
    light: 'flicker',
    // The one place in the campaign where the machine's DEFAULT screen and the beat's
    // task are the same job — stated as an override so the terminal stays a status
    // board everywhere else in the story.
    overrides: {
      'hub-terminal': {
        kind: 'window',
        windowId: 'account-recovery',
        title: 'Oakridge Hub — Account Recovery',
        content: { kind: 'minigame', miniGame: 'password-forge', dataId: 'ep1-password-forge' },
      },
    },
  },

  // Ideally this is a face-to-face conversation, not a window. The slice's
  // RpgDialogueBox has no choice affordance yet, so the decision renders in the
  // window chrome, which WORKS but reads one degree colder than it should.
  // POLISH: give the dialogue box choice buttons and move this back to cutscene.
  'ep1-sharing': {
    objective: 'Maya wants the master password',
    roomId: 'lobby',
    mode: 'window',
    light: 'evening',
    requires: { interactableId: 'hub-terminal' },
    overrides: {
      'hub-terminal': {
        kind: 'window',
        windowId: 'master-password',
        title: 'Oakridge Hub — Who Holds The Key',
        content: { kind: 'choice', nodeId: 'ep1-sharing' },
      },
    },
  },

  // Same machine, different screen. Security Settings.
  'ep1-mfa': {
    objective: 'Put a second lock on the account',
    roomId: 'lobby',
    mode: 'window',
    requires: { interactableId: 'hub-terminal' },
    alarm: 'warn',
    light: 'evening',
    overrides: {
      'hub-terminal': {
        kind: 'window',
        windowId: 'security-settings',
        title: 'Oakridge Hub — Security Settings',
        content: { kind: 'choice', nodeId: 'ep1-mfa' },
      },
    },
  },

  'ep1-cliffhanger': {
    objective: 'Head for the front doors',
    roomId: 'lobby',
    mode: 'cutscene',
    light: 'evening',
  },

  /* ---- the wind-down ---- */
  'ep1-wind-down': {
    objective: 'Close up the hub',
    roomId: 'lobby',
    mode: 'cutscene',
    light: 'evening',
  },
  // The drive home is no longer a scene played OVER the world: it is a road in it. The
  // beat starts where the player already is, still inside, and ends only when they walk
  // through their own front door — out of the lobby, across the pavement, into the car,
  // down Route 9 through two sets of lights, into the drive, in. Every step of that is
  // the player's own, which is why nothing here opens a window.
  'ep1-drive': {
    objective: 'Head out to your car',
    roomId: 'lobby',
    mode: 'travel',
    light: 'night',
    // Your car only means "drive home" while this beat is current; the rest of the week
    // it is a parked car with a note in it. Same pattern as the hub terminal: one object,
    // and the beat decides what it does.
    overrides: {
      car: { kind: 'vehicle', toRoom: 'road', spawn: 'fromStreet' },
    },
  },
  'ep1-home': {
    objective: 'Get some sleep',
    roomId: 'home',
    mode: 'ambient',
    light: 'night',
    requires: { interactableId: 'bed' },
  },
  'ep1-sleep': {
    objective: 'Sleep',
    roomId: 'home',
    mode: 'cutscene',
    light: 'night',
  },
  'ep1-resolution': {
    objective: 'Sleep it off',
    roomId: 'home',
    mode: 'cutscene',
    light: 'night',
  },
}

/* -------------------------------------------------------------------------- */
/* episodes 2-6                                                               */
/* -------------------------------------------------------------------------- */

/**
 * Each episode keeps the same one-room stage on purpose — the whole campaign is
 * the week before one showcase, and the hub is where it all lands — but each one
 * gets its OWN hour (light preset) and its own alarm posture, so six episodes in
 * the same room still feel like six different days.
 *
 * `requires` + `overrides` is the pattern for anything done on a machine: the beat
 * waits for the player to walk to a specific object, and while the beat is current
 * that object opens THIS episode's screen instead of its default one. Without the
 * override, walking to the hub terminal in Episode 5 would still open Episode 1's
 * password reset.
 */
export const EPISODE_2_STAGING: Record<string, NodeStaging> = {
  'ep2-cold-open': {
    objective: 'Saturday: the hub inbox is flooding',
    roomId: 'lobby',
    mode: 'cutscene',
    light: 'morning',
  },
  'ep2-alert': {
    objective: 'Look-alike senders are in the inbox',
    roomId: 'lobby',
    mode: 'cutscene',
    alarm: 'warn',
    light: 'morning',
  },
  'ep2-sweep': {
    objective: 'Check every link before anyone clicks one',
    roomId: 'lobby',
    mode: 'window',
    alarm: 'warn',
    light: 'morning',
    requires: { interactableId: 'laptop-table' },
    overrides: {
      'laptop-table': {
        kind: 'window',
        windowId: 'ep2-url-xray',
        title: 'Volunteer Laptop — Sender & Link Check',
        content: { kind: 'minigame', miniGame: 'url-xray', dataId: 'ep2-url-xray' },
      },
    },
  },
  'ep2-devon': {
    objective: 'Find out what Devon clicked',
    roomId: 'lobby',
    mode: 'cutscene',
    light: 'morning',
  },
  'ep2-devon-choice': {
    objective: 'Decide how to handle it in front of everyone',
    roomId: 'lobby',
    mode: 'window',
    light: 'morning',
  },
  'ep2-recovery': {
    objective: 'Work the damage-control checklist',
    roomId: 'lobby',
    mode: 'window',
    alarm: 'warn',
    light: 'afternoon',
    requires: { interactableId: 'hub-terminal' },
    overrides: {
      'hub-terminal': {
        kind: 'window',
        windowId: 'ep2-recovery',
        title: 'Oakridge Hub — Damage Control',
        content: {
          kind: 'minigame',
          miniGame: 'recovery-checklist',
          dataId: 'ep2-recovery-checklist',
        },
      },
    },
  },
  'ep2-aftermath': {
    objective: 'Take stock with Maya',
    roomId: 'lobby',
    mode: 'cutscene',
    light: 'afternoon',
  },
  'ep2-cliffhanger': {
    objective: 'Nobody sleeps yet',
    roomId: 'lobby',
    mode: 'cutscene',
    alarm: 'warn',
    light: 'evening',
  },
}

export const EPISODE_3_STAGING: Record<string, NodeStaging> = {
  'ep3-cold-open': {
    objective: 'The rumour is already out',
    roomId: 'lobby',
    mode: 'cutscene',
    light: 'morning',
  },
  'ep3-alert': {
    objective: 'Something about the hub is going viral',
    roomId: 'lobby',
    mode: 'cutscene',
    alarm: 'warn',
    light: 'morning',
  },
  'ep3-disinfo': {
    objective: 'Sort what is true from what is merely loud',
    roomId: 'lobby',
    mode: 'window',
    alarm: 'warn',
    light: 'morning',
    requires: { interactableId: 'laptop-table' },
    overrides: {
      'laptop-table': {
        kind: 'window',
        windowId: 'ep3-disinfo',
        title: 'Community Channels — What Is Actually True',
        content: {
          kind: 'minigame',
          miniGame: 'disinformation-desk',
          dataId: 'ep3-disinformation-desk',
        },
      },
    },
  },
  'ep3-share': {
    objective: 'Decide what the hub says publicly',
    roomId: 'lobby',
    mode: 'window',
    light: 'afternoon',
  },
  'ep3-ai-sort': {
    objective: 'Get help without letting it make things up',
    roomId: 'lobby',
    mode: 'window',
    light: 'afternoon',
    requires: { interactableId: 'hub-terminal' },
    overrides: {
      'hub-terminal': {
        kind: 'window',
        windowId: 'ep3-ai-sort',
        title: 'Oakridge Hub — Ask The Assistant',
        content: { kind: 'minigame', miniGame: 'ai-task-sort', dataId: 'ep3-ai-task-sort' },
      },
    },
  },
  'ep3-bot-wall': {
    objective: 'Hold the comment wall',
    roomId: 'lobby',
    mode: 'window',
    alarm: 'critical',
    light: 'afternoon',
    requires: { interactableId: 'hub-terminal' },
    overrides: {
      'hub-terminal': {
        kind: 'window',
        windowId: 'ep3-bot-wall',
        title: 'Showcase Page — Reply Queue',
        content: { kind: 'minigame', miniGame: 'bot-wall', dataId: 'ep3-bot-wall' },
      },
    },
  },
  'ep3-cliffhanger': {
    objective: 'It is not over',
    roomId: 'lobby',
    mode: 'cutscene',
    alarm: 'warn',
    light: 'evening',
  },
}

export const EPISODE_4_STAGING: Record<string, NodeStaging> = {
  'ep4-cold-open': {
    objective: 'A call about money nobody authorised',
    roomId: 'lobby',
    mode: 'cutscene',
    light: 'afternoon',
  },
  'ep4-alert': {
    objective: 'Someone is using a familiar voice',
    roomId: 'lobby',
    mode: 'cutscene',
    alarm: 'warn',
    light: 'afternoon',
  },
  'ep4-trust': {
    objective: 'Do you trust the voice on the line?',
    roomId: 'lobby',
    mode: 'window',
    alarm: 'warn',
    light: 'afternoon',
  },
  'ep4-scammer': {
    objective: 'Get the truth out of the chat',
    roomId: 'lobby',
    mode: 'window',
    alarm: 'warn',
    light: 'evening',
    requires: { interactableId: 'laptop-table' },
    overrides: {
      'laptop-table': {
        kind: 'window',
        windowId: 'ep4-scammer',
        title: 'The Chat — Ask The Questions',
        content: { kind: 'minigame', miniGame: 'scammer-chat', dataId: 'ep4-scammer-chat' },
      },
    },
  },
  'ep4-out-of-band': {
    objective: 'Close the loose ends properly',
    roomId: 'lobby',
    mode: 'window',
    light: 'evening',
  },
  'ep4-aftermath': {
    objective: 'Say what happened out loud',
    roomId: 'lobby',
    mode: 'cutscene',
    light: 'evening',
  },
  'ep4-proxy': {
    objective: 'A new handle just messaged you',
    roomId: 'lobby',
    mode: 'cutscene',
    alarm: 'warn',
    light: 'night',
  },
  'ep4-cliffhanger': {
    objective: 'Head home',
    roomId: 'lobby',
    mode: 'cutscene',
    light: 'night',
  },
}

export const EPISODE_5_STAGING: Record<string, NodeStaging> = {
  'ep5-cold-open': {
    objective: 'Your own footprint is exposed',
    roomId: 'lobby',
    mode: 'cutscene',
    light: 'morning',
  },
  'ep5-alert': {
    objective: 'Photos and details are out there',
    roomId: 'lobby',
    mode: 'cutscene',
    alarm: 'warn',
    light: 'morning',
  },
  'ep5-redaction': {
    objective: 'Redact before anyone posts',
    roomId: 'lobby',
    mode: 'window',
    light: 'morning',
    requires: { interactableId: 'laptop-table' },
    overrides: {
      'laptop-table': {
        kind: 'window',
        windowId: 'ep5-redaction',
        title: 'Photo Queue — Redact Before You Post',
        content: { kind: 'minigame', miniGame: 'photo-redaction', dataId: 'ep5-photo-redaction' },
      },
    },
  },
  'ep5-post-choice': {
    objective: 'Decide what goes public',
    roomId: 'lobby',
    mode: 'window',
    light: 'afternoon',
  },
  'ep5-cookies': {
    objective: 'Trim what these tools are allowed to know',
    roomId: 'lobby',
    mode: 'window',
    light: 'afternoon',
    requires: { interactableId: 'hub-terminal' },
    overrides: {
      'hub-terminal': {
        kind: 'window',
        windowId: 'ep5-cookies',
        title: 'Oakridge Hub — Cookies & Permissions',
        content: { kind: 'minigame', miniGame: 'cookie-triage', dataId: 'ep5-cookie-triage' },
      },
    },
  },
  'ep5-proxy-setup': {
    objective: 'Hear the other side',
    roomId: 'lobby',
    mode: 'cutscene',
    alarm: 'warn',
    light: 'evening',
  },
  'ep5-osint': {
    objective: 'Think like Proxy and lay out the trail',
    roomId: 'lobby',
    mode: 'window',
    alarm: 'warn',
    light: 'evening',
    requires: { interactableId: 'noticeboard' },
    overrides: {
      noticeboard: {
        kind: 'window',
        windowId: 'ep5-osint',
        title: 'Noticeboard — Everything They Could Find',
        content: { kind: 'minigame', miniGame: 'osint-board', dataId: 'ep5-osint-board' },
      },
    },
  },
  'ep5-trail-choice': {
    objective: 'Decide what to do with the whole trail',
    roomId: 'lobby',
    mode: 'window',
    light: 'night',
  },
  'ep5-cliffhanger': {
    objective: 'One day until the showcase',
    roomId: 'lobby',
    mode: 'cutscene',
    alarm: 'critical',
    light: 'night',
  },
}

export const EPISODE_6_STAGING: Record<string, NodeStaging> = {
  'ep6-cold-open': {
    objective: 'Showcase morning',
    roomId: 'lobby',
    mode: 'cutscene',
    light: 'morning',
  },
  'ep6-alert': {
    objective: 'Every channel is hitting at once',
    roomId: 'lobby',
    mode: 'cutscene',
    alarm: 'critical',
    light: 'flicker',
  },
  'ep6-mod': {
    objective: 'A volunteer offer you cannot verify',
    roomId: 'lobby',
    mode: 'window',
    alarm: 'critical',
    light: 'flicker',
  },
  'ep6-mod-aftermath': {
    objective: 'One channel closed, four still open',
    roomId: 'lobby',
    mode: 'cutscene',
    alarm: 'warn',
    light: 'afternoon',
  },
  'ep6-proxy': {
    objective: 'Proxy makes contact',
    roomId: 'lobby',
    mode: 'cutscene',
    alarm: 'warn',
    light: 'afternoon',
  },
  'ep6-gauntlet': {
    objective: 'Hold all five channels until the doors open',
    roomId: 'lobby',
    mode: 'window',
    alarm: 'critical',
    light: 'flicker',
    requires: { interactableId: 'hub-terminal' },
    overrides: {
      'hub-terminal': {
        kind: 'window',
        windowId: 'ep6-gauntlet',
        title: 'Oakridge Hub — Everything At Once',
        content: { kind: 'minigame', miniGame: 'gauntlet-finale', dataId: 'ep6-gauntlet-finale' },
      },
    },
  },
  // The campaign actually ends here: there is no Episode 7, so the store is
  // allowed to finish the game and the ending screen takes over.
  'ep6-resolution': {
    objective: 'Doors open',
    roomId: 'lobby',
    mode: 'cutscene',
    light: 'afternoon',
  },
}

/** Every staging table the world knows about, keyed by node id. */
export const NODE_STAGING: Record<string, NodeStaging> = {
  ...EPISODE_1_STAGING,
  ...EPISODE_2_STAGING,
  ...EPISODE_3_STAGING,
  ...EPISODE_4_STAGING,
  ...EPISODE_5_STAGING,
  ...EPISODE_6_STAGING,
}

/** Fallback so an un-staged node still plays instead of dead-ending. */
export const DEFAULT_STAGING: NodeStaging = {
  objective: 'Continue',
  roomId: 'lobby',
  mode: 'cutscene',
}

export function stagingFor(nodeId: string): NodeStaging {
  return NODE_STAGING[nodeId] ?? DEFAULT_STAGING
}

/**
 * Dev-only integrity pass over the staging tables.
 *
 * A `requires` pointing at a trigger that does not exist in the staged room is the
 * worst kind of typo: the beat waits forever for an object the player can never
 * use, which looks exactly like a frozen game. Same for an `overrides` key, and for
 * staging a room that is not authored. Checked here, once, in dev.
 */
if (import.meta.env.DEV) {
  const problems: string[] = []
  /**
   * Every trigger id in every authored room. A travel beat's verb belongs to somewhere
   * along the route rather than to the room the beat is staged in, so an override only
   * has to name a real thing that exists somewhere.
   */
  const allTriggers = new Set<string>()
  for (const roomId of builtRooms()) {
    const room = getRoom(roomId)
    if (!room) continue
    for (const item of room.interactables) allTriggers.add(item.id)
  }
  for (const [nodeId, staging] of Object.entries(NODE_STAGING)) {
    if (!staging.light) problems.push(`${nodeId}: staged with no light preset (the room's hour would win)`)
    const room = getRoom(staging.roomId)
    if (!room) {
      problems.push(`${nodeId}: room "${staging.roomId}" is referenced but not authored`)
      continue
    }
    const ids = room.interactables.map((i) => i.id)
    const gated = staging.requires?.interactableId
    if (gated && !ids.includes(gated)) {
      problems.push(`${nodeId}: requires unknown trigger "${gated}" in "${staging.roomId}"`)
    }
    for (const id of Object.keys(staging.overrides ?? {})) {
      // A travel beat's verb belongs to somewhere ALONG THE ROUTE — your car is out on
      // the pavement, not in the lobby the beat is staged in — so an override only has
      // to name a real trigger somewhere in the authored world.
      if (!ids.includes(id) && !allTriggers.has(id)) {
        problems.push(`${nodeId}: overrides unknown trigger "${id}" (not in any authored room)`)
      }
    }
  }
  if (problems.length > 0) {
    console.warn('[ZeroDay] beat staging problems:\n' + problems.map((p) => ' - ' + p).join('\n'))
  }
}
