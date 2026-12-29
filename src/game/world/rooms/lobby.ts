import type { RoomDef } from '../../core/types'

/**
 * The Main Lobby & Command Desk.
 *
 * AUTHORED AS ASCII because two people need to read and edit a room without a tile
 * editor. Each row must be exactly `width` characters and there must be `height`
 * rows; `validate()` below shouts in the console if that ever stops being true.
 *
 *   #  wallTop      solid. The top face of the building shell.
 *   w  wallFace     solid. The south-facing front of a wall (below a wallTop band).
 *   X  windowWall   solid. Wall with a window.
 *   d  doorClosed   solid.
 *   D  doorOpen     WALKABLE. Every doorway in the game is a doorOpen tile, and exits
 *                   fire when the player stands on one.
 *   M  exitMat      walkable. Worn mat in front of the main entrance.
 *   .  floor        the warm oak walkway.
 *   ,  floorAlt     darker traffic path. Read it as "the way people actually walk".
 *
 * SIZE IS A DESIGN DECISION. This room used to be 26x18 with most of the middle
 * empty, and it played as a empty hall you crossed to reach one desk. It is now
 * 20x13 — 40% less floor — and every piece of furniture belongs to one of three
 * zones (command desk, sign-in row, meeting cluster), so there is always something
 * within a few tiles. Empty space is only interesting when the player has a reason
 * to cross it.
 *
 * Light comes from the TOP-LEFT everywhere, per the style contract.
 */

const WIDTH = 20
const HEIGHT = 13

/** Interior is x 1..18, y 2..11. Spine at x7-8, aisle on row 5, all kept clear. */
const ROWS: string[] = [
  /* 0  north shell              */ '####################',
  /* 1  windows both ends        */ '#' + 'XXXX' + 'wwwwwwwwww' + 'XXXX' + '#',
  /* 2  furniture row            */ '#' + '..................' + '#',
  /* 3                          */ '#' + '..................' + '#',
  /* 4                          */ '#' + '..................' + '#',
  /* 5  the aisle east-west      */ '#' + '...,,,,,,,,,......' + '#',
  /* 6  side doorways W / E      */ 'D' + '..................' + 'D',
  /* 7  the spine from the door  */ '#' + '......,,..........' + '#',
  /* 8                          */ '#' + '......,,..........' + '#',
  /* 9  event table row          */ '#' + '......,,..........' + '#',
  /* 10                         */ '#' + '......,,..........' + '#',
  /* 11 mats in front of the door*/ '#' + '......' + 'MM' + '..........' + '#',
  /* 12 main entrance            */ '#######' + 'DD' + '###########',
]

/**
 * FURNITURE. Footprints come from PROP_META, so `w`/`h` here are implied by the key.
 * `y` is the top row of the footprint; tall props (visualH 2) draw UPWARD from it, so
 * a noticeboard placed on row 2 hangs over the north wall.
 *
 * Nothing may sit on: the door tiles, the spine (x7-8, y7-11), the aisle (y5, x4-12),
 * or any interactable's trigger tile.
 */
const lobby = {
  meta: {
    id: 'lobby' as const,
    name: 'Main Lobby & Command Desk',
    light: 'evening' as const,
  },
  width: WIDTH,
  height: HEIGHT,
  legend: {
    '#': 'wallTop' as const,
    w: 'wallFace' as const,
    X: 'windowWall' as const,
    d: 'doorClosed' as const,
    D: 'doorOpen' as const,
    M: 'exitMat' as const,
    '.': 'floor' as const,
    ',': 'floorAlt' as const,
  },
  rows: ROWS,

  props: [
    /* ---- zone 1: the command desk, north-west corner ---- */
    { key: 'hubTerminal', x: 2, y: 2, interactableId: 'hub-terminal' },
    // The chair used to sit at (1,3), which was the only way into the (1,2) corner:
    // the corner became a pocket you could see but never enter. One tile east and
    // the west wall column is open floor again.
    { key: 'officeChair', x: 1, y: 4 },
    { key: 'printer', x: 6, y: 4 },

    /* ---- zone 2: the sign-in row along the north wall ---- */
    { key: 'signInTable', x: 5, y: 2, interactableId: 'sign-in' },
    { key: 'laptopTable', x: 9, y: 2, interactableId: 'laptop-table' },
    { key: 'noticeboard', x: 12, y: 2, interactableId: 'noticeboard' },
    { key: 'whiteboard', x: 15, y: 2, interactableId: 'whiteboard' },
    { key: 'poster', x: 18, y: 2, interactableId: 'poster' },

    /* ---- zone 3: the meeting cluster, in the MIDDLE of the floor ---- */
    // Centre the table and four chairs on the rug at (6, 7.5).
    { key: 'rugLobby', x: 4, y: 6 },
    { key: 'roundTable', x: 5.5, y: 7 },
    { key: 'foldingChair', x: 5.5, y: 6 },
    { key: 'foldingChair', x: 5.5, y: 8 },
    { key: 'foldingChair', x: 4.5, y: 7 },
    { key: 'foldingChair', x: 6.5, y: 7 },
    { key: 'vending', x: 18, y: 7, interactableId: 'vending' },

    /* ---- a volunteer desk fills the gap east of the walkway ---- */
    // The chair used to sit at (11,7), directly under the desk's east half, which left
    // a one-tile slot at (10,7). A 32px corridor with an 18px collision box means you
    // have to be within 7px of the tile centre to get through, and that feels like an
    // invisible wall. Opening it to two tiles makes the same gap easy.
    { key: 'desk', x: 10, y: 6 },
    { key: 'officeChair', x: 9, y: 7 },

    /* ---- south wall: the event table and the odds and ends ---- */
    { key: 'eventTable', x: 9, y: 9, interactableId: 'event-table' },
    { key: 'coffeeUrn', x: 12, y: 9, interactableId: 'coffee-urn' },
    { key: 'trashCan', x: 12, y: 10 },
    { key: 'shelf', x: 15, y: 10, interactableId: 'shelf' },
    { key: 'boxStack', x: 18, y: 10, interactableId: 'box-stack' },

    /* ---- greenery: door corner and the meeting edge ---- */
    { key: 'plant', x: 1, y: 9 },
    { key: 'plant', x: 6, y: 11 },
  ],

  /**
   * PEOPLE. Placed so the trigger tile below each one is plain walkable floor.
   * `interactableNear` accepts standing on OR facing the trigger, so these are
   * generous by construction — but the tile still has to exist.
   */
  entities: [
    { id: 'maya', character: 'maya' as const, x: 4, y: 3, facing: 'down' as const },
    { id: 'devon', character: 'devon' as const, x: 16, y: 5, facing: 'down' as const },
  ],

  /**
   * TRIGGER TILES. Each is the walkable floor tile a player stands on to use the
   * thing it belongs to, and must not be inside a solid footprint, a doorway, or
   * the traffic lanes.
   */
  interactables: [
    {
      id: 'maya',
      x: 4,
      y: 4,
      facing: 'up',
      label: 'Talk to Maya',
      action: {
        kind: 'inspect',
        text: 'Maya has the seating chart open and three tabs she did not open.',
      },
    },
    {
      id: 'devon',
      x: 16,
      y: 6,
      facing: 'up',
      label: 'Talk to Devon',
      action: { kind: 'inspect', text: 'Devon is mid-sentence to nobody. He has ideas and no fear.' },
    },
    {
      id: 'hub-terminal',
      x: 2,
      y: 3,
      facing: 'up',
      label: 'Use the hub terminal',
      // The default screen is a STATUS readout, not a puzzle. Six episodes reuse this
      // one machine, and every puzzle it can run is staged onto it by the beat that
      // owns that task (`overrides` in world/beats.ts). Left as a puzzle here, the
      // Episode 1 password job could be picked up cold — from the intro, three
      // episodes late, once it was already done — and finishing it would move the
      // story to wherever Episode 1's chain leads.
      action: {
        kind: 'inspect',
        text: 'Oakridge Hub. Accounts, calendar, the half-finished showcase sheet. Two locks on every account now, and one password you still cannot write down.',
      },
    },
    {
      id: 'sign-in',
      x: 5,
      y: 3,
      facing: 'up',
      label: 'Check the sign-in table',
      action: {
        kind: 'inspect',
        text: 'A clipboard, a pen on a string, and a stack of name badges with today spelled three ways.',
      },
    },
    {
      id: 'laptop-table',
      x: 9,
      y: 3,
      facing: 'up',
      label: 'Open the volunteer laptop',
      action: {
        kind: 'inspect',
        text: 'The volunteer laptop is logged in as "volunteer" — shared password, shared account, shared blame.',
      },
    },
    {
      id: 'noticeboard',
      x: 12,
      y: 3,
      facing: 'up',
      label: 'Read the noticeboard',
      action: {
        kind: 'inspect',
        text: 'Shift swaps, a lost-cat flyer, and a printed policy nobody has read since March.',
      },
    },
    {
      id: 'whiteboard',
      x: 15,
      y: 3,
      facing: 'up',
      label: 'Read the whiteboard',
      action: {
        kind: 'inspect',
        text: 'Countdown to the showcase in red marker. Under it: "DO NOT SHARE LOGINS" — underlined twice.',
      },
    },
    {
      id: 'poster',
      x: 18,
      y: 3,
      facing: 'up',
      label: 'Look at the poster',
      action: {
        kind: 'inspect',
        text: 'A last year\u2019s security poster. The QR code on it goes somewhere nobody can identify.',
      },
    },
    {
      id: 'vending',
      x: 18,
      y: 8,
      facing: 'up',
      label: 'Use the vending machine',
      action: {
        kind: 'inspect',
        text: 'It takes exact change and gives nothing back. You consider, anyway.',
      },
    },
    {
      id: 'event-table',
      x: 9,
      y: 10,
      facing: 'up',
      label: 'Check the event table',
      action: {
        kind: 'inspect',
        text: 'Tombola raffle boxes, a bowl of keys (everyone\u2019s keys, one bowl), and a box of spare phone chargers.',
      },
    },
    {
      id: 'coffee-urn',
      x: 12,
      y: 11,
      facing: 'up',
      label: 'Get coffee',
      action: {
        kind: 'inspect',
        text: 'The urn is empty and warm. This is the fourth time today someone has said "five more minutes".',
      },
    },
    {
      id: 'shelf',
      x: 15,
      y: 11,
      facing: 'up',
      label: 'Look at the shelf',
      action: {
        kind: 'inspect',
        text: 'Binders of sign-in sheets from every event since the hub opened. Paper copies of everyone\u2019s details.',
      },
    },
    {
      id: 'box-stack',
      x: 18,
      y: 11,
      facing: 'up',
      label: 'Look at the boxes',
      action: {
        kind: 'inspect',
        text: 'Marked "OLD LAPTOPS \u2014 AWAITING Wipe". Three of them are still blinking.',
      },
    },
  ],

  exits: [
    { x: 7, y: 12, toRoom: 'street', spawn: 'fromLobby', label: 'Front entrance' },
    { x: 19, y: 6, toRoom: 'techLab', spawn: 'fromLobby', label: 'Tech & Media Lab' },
    { x: 0, y: 6, toRoom: 'directorOffice', spawn: 'fromLobby', label: "Director's Office" },
  ],

  spawns: {
    entry: { x: 7, y: 11 },
    fromLobby: { x: 7, y: 11 },
    fromCourtyard: { x: 7, y: 11 },
    /** Back in from the pavement, on the mat inside the doors. */
    fromStreet: { x: 7, y: 11 },
    fromTechLab: { x: 18, y: 6 },
    fromDirectorOffice: { x: 1, y: 6 },
    hub: { x: 2, y: 4 },
  },
  entrySpawn: 'entry',
} as const

/* -------------------------------------------------------------------------- */
/* authoring checks                                                           */
/* -------------------------------------------------------------------------- */

/**
 * Runs in dev only. A room is hand-edited ASCII, so the cheapest possible mistake
 * is a row that is one character short — which would otherwise silently shift every
 * tile after it and produce a room that looks almost right.
 */
function validate(def: RoomDef): void {
  const problems: string[] = []
  const usedChars = new Set<string>()

  if (def.rows.length !== def.height) {
    problems.push(`has ${def.rows.length} rows but declares height ${def.height}`)
  }
  def.rows.forEach((row, index) => {
    if (row.length !== def.width) {
      problems.push(`row ${index} is ${row.length} chars, expected ${def.width}: "${row}"`)
    }
    for (const ch of row) usedChars.add(ch)
  })
  for (const ch of usedChars) {
    if (!(ch in def.legend)) {
      problems.push(`uses char "${ch}" which is not in the legend (renders as solid 'none')`)
    }
  }
  for (const spawn of Object.values(def.spawns)) {
    if (spawn.x < 0 || spawn.y < 0 || spawn.x >= def.width || spawn.y >= def.height) {
      problems.push(`spawn at (${spawn.x}, ${spawn.y}) is outside the room`)
    }
  }

  if (problems.length > 0) {
    console.warn(`[ZeroDay] room "${def.meta.id}" has problems:\n` + problems.join('\n'))
  }
}

validate(lobby as unknown as RoomDef)

export const lobbyRoom = lobby as unknown as RoomDef
