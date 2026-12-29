import type { RoomDef } from '../../core/types'
import { validateRoom } from './validateRoom'

/**
 * Home — the bedroom you arrive in after Episode 1.
 *
 * Twelve tiles by nine, which is one camera view at every zoom the game offers. That
 * is the whole reason it is this size: the wind-down works by showing you the entire
 * room the moment you walk in — the bed, the laptop you did not close, the fridge you
 * did not clean — with nothing to look for. A larger bedroom turns the last beat of
 * the episode into a scavenger hunt, and the last thing an exhausted player should be
 * doing at 11:50 PM is exploring.
 *
 * Same ASCII convention as `lobby.ts`. There are NO exits: the door is shut, the drive
 * is over, and the episode only ends by sleeping.
 *
 *   #  wallTop      solid shell
 *   w  wallFace     solid wall front
 *   X  windowWall   solid. Streetlight and dark, not daylight.
 *   d  doorClosed   solid. The front door, already shut.
 *   .  floor        wood
 *   ,  floorAlt     the scuffed path from the door to the bed
 */

const WIDTH = 12
const HEIGHT = 9

const ROWS: string[] = [
  /* 0  north shell              */ '#'.repeat(12),
  /* 1  windows onto the street  */ '#' + 'XXXX' + 'wwwwww' + '#',
  /* 2                          */ '#' + '.'.repeat(10) + '#',
  /* 3  bed / desk row          */ '#' + '.'.repeat(10) + '#',
  /* 4  bedside triggers        */ '#' + '.'.repeat(10) + '#',
  /* 5                          */ '#' + '.'.repeat(10) + '#',
  /* 6  the path begins         */ '#' + ',,' + '.'.repeat(8) + '#',
  /* 7  spawn line              */ '#' + ',,' + '.'.repeat(8) + '#',
  /* 8  front door, shut        */ '#####' + 'dd' + '#####',
]

export const homeRoom: RoomDef = {
  meta: {
    id: 'home',
    name: 'Home',
    light: 'night',
  },
  width: WIDTH,
  height: HEIGHT,
  legend: {
    '#': 'wallTop',
    w: 'wallFace',
    X: 'windowWall',
    d: 'doorClosed',
    '.': 'floor',
    ',': 'floorAlt',
  },
  rows: ROWS,

  /**
   * Everything is against a wall and nothing is in the middle, because the room is
   * only ten tiles across inside and the walk from the door to the bed has to stay
   * open. A 12x9 room shows its own traffic line, and the path tiles are it.
   */
  props: [
    /* bed, north-west corner, headboard under the windows */
    { key: 'bed', x: 1, y: 2, interactableId: 'bed' },
    { key: 'lamp', x: 3, y: 2 },
    /* the laptop they did not close */
    { key: 'laptopTable', x: 5, y: 2, interactableId: 'laptop' },
    /* wall-hung things sit on the first floor row and draw up over the shell */
    { key: 'poster', x: 8, y: 2 },
    { key: 'shelf', x: 9, y: 2 },
    /* kitchen corner */
    { key: 'fridge', x: 10, y: 5, interactableId: 'fridge' },
    { key: 'roundTable', x: 8, y: 5 },
    { key: 'trashCan', x: 10, y: 7 },
    { key: 'plant', x: 3, y: 7 },
  ],

  /**
   * Triggers sit on WALKABLE floor, on the side of the thing you would approach from,
   * facing it. `validateRoom` refuses a trigger on a solid tile, which is the one
   * authoring mistake that makes a room look complete and play as unusable.
   */
  interactables: [
    {
      id: 'bed',
      x: 2,
      y: 4,
      facing: 'up',
      label: 'Get some sleep',
      // One sleep per save. Re-lying down restarts `ep1-sleep`, which re-enters the
      // same node and reopens the same cutscene forever: the ending screen was
      // reachable only in the one second before the player thoughtfully sat back down.
      once: true,
      action: { kind: 'dialogue', nodeId: 'ep1-sleep' },
    },
    {
      id: 'window',
      x: 4,
      y: 2,
      facing: 'up',
      label: 'Look out at the street',
      action: {
        kind: 'inspect',
        text: 'The street is quiet. Two floors up, a window is still lit. Someone else is still awake, still thinking about today.',
      },
    },
    {
      id: 'laptop',
      x: 5,
      y: 3,
      facing: 'up',
      label: 'The laptop is still open',
      action: {
        kind: 'inspect',
        text: 'The recovery tab is still open, cursor blinking. You close the lid. Whatever Proxy is doing tonight, it can have the night shift.',
      },
    },
    {
      id: 'fridge',
      x: 10,
      y: 6,
      facing: 'up',
      label: 'Check the fridge',
      action: {
        kind: 'inspect',
        text: 'Half a pizza, two energy drinks, and a note from housekeeping: "eat something real". You take the pizza. You are not in trouble tonight.',
      },
    },
  ],

  /** No exits. The door is shut and the night is over. */
  exits: [],

  spawns: {
    entry: { x: 5, y: 7 },
    /** Through the front door, from the driveway, after the drive. */
    fromDrive: { x: 5, y: 7 },
  },
  entrySpawn: 'entry',

  entities: [],
}

/* -------------------------------------------------------------------------- */
/* authoring checks (see validateRoom.ts for why these exist)                 */
/* -------------------------------------------------------------------------- */

validateRoom(homeRoom)
