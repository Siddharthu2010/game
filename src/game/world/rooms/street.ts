import type { RoomDef } from '../../core/types'
import { validateRoom } from './validateRoom'

/**
 * Street — the pavement outside Oakridge, with your car parked at the kerb.
 *
 * This is the first half of the journey home: you leave the building, cross the
 * pavement, and get in. It is deliberately ONE screen wide, so the car you are
 * heading for is on screen the moment you come out of the lobby. A destination you
 * cannot see is a destination you have to be told about, and this room should never
 * need telling.
 *
 * The band structure is the same as `road.ts` (pavement, kerb, five rows of road,
 * kerb, pavement), so walking out of the lobby and getting in the car happens in one
 * continuous piece of street rather than across two different drawings.
 *
 *   #  wallTop      the office block above the pavement
 *   X  windowWall   the ground-floor frontage: lit, from the inside, still
 *   D  doorOpen     the front doors you came out of. Walkable.
 *   p  pavement     walkable
 *   K  kerb         SOLID. The wall that keeps a car in its lane.
 *   a  asphalt      the carriageway
 *   l  roadLine     the centre line
 *   c  crosswalk    the stripes, at the door
 *   r  roof         the buildings opposite
 */

const WIDTH = 30
const HEIGHT = 13

const ROWS: string[] = [
  /* 0  the block above          */ '#'.repeat(30),
  /* 1  frontage + your door    */ '#' + 'X'.repeat(6) + 'DD' + 'X'.repeat(20) + '#',
  /* 2  pavement under the door */ '#' + 'p'.repeat(28) + '#',
  /* 3  pavement, full width    */ 'p'.repeat(30),
  /* 4  kerb, dropped at x4-5   */ 'K'.repeat(4) + 'pp' + 'K'.repeat(24),
  /* 5  north lane, parked car  */ 'a'.repeat(7) + 'cc' + 'a'.repeat(21),
  /* 6  north lane              */ 'a'.repeat(7) + 'cc' + 'a'.repeat(21),
  /* 7  centre line             */ 'l'.repeat(7) + 'cc' + 'l'.repeat(21),
  /* 8  south lane              */ 'a'.repeat(7) + 'cc' + 'a'.repeat(21),
  /* 9  south lane              */ 'a'.repeat(7) + 'cc' + 'a'.repeat(21),
  /* 10 kerb, dropped at the x  */ 'K'.repeat(7) + 'pp' + 'K'.repeat(21),
  /* 11 pavement                */ 'p'.repeat(30),
  /* 12 buildings opposite      */ 'r'.repeat(30),
]

export const streetRoom: RoomDef = {
  meta: {
    id: 'street',
    name: 'Oakridge, Frontage',
    light: 'night',
  },
  width: WIDTH,
  height: HEIGHT,
  legend: {
    '#': 'wallTop',
    X: 'windowWall',
    D: 'doorOpen',
    p: 'pavement',
    K: 'kerb',
    a: 'asphalt',
    l: 'roadLine',
    c: 'crosswalk',
    r: 'roof',
  },
  rows: ROWS,

  props: [
    /* Your car, in its bay, directly below the dropped kerb so the route from the
       doors to the driver's door is two steps and needs no directions. */
    { key: 'car', x: 4, y: 5, interactableId: 'car' },
    /* Street furniture, on the pavements only: nothing on the carriageway, because
       an obstacle in a lane is a lie about where a car may go. */
    { key: 'streetlight', x: 10, y: 3 },
    { key: 'streetlight', x: 24, y: 3 },
    { key: 'streetlight', x: 16, y: 11 },
    { key: 'hydrant', x: 13, y: 3 },
    { key: 'plant', x: 10, y: 2 },
    { key: 'trashCan', x: 22, y: 11 },
  ],

  /**
   * The car's trigger sits on the dropped kerb ABOVE it, facing down. That tile is
   * the only walkable square touching the car that is not itself in a traffic lane,
   * and reach is measured against the footprint plus this tile, so standing anywhere
   * on the apron and looking at the car is enough.
   */
  interactables: [
    {
      id: 'car',
      x: 4,
      y: 4,
      facing: 'down',
      label: 'Your car',
      // The default is flavour. The beat that actually sends you home replaces this
      // with a `vehicle` action (see `world/beats.ts`), which is the same pattern the
      // hub terminal uses: one physical thing, and the story decides what it does.
      action: {
        kind: 'inspect',
        text: 'Two years of payments, one honest dent. The heater works, which tonight is the only feature that matters.',
      },
    },
    {
      id: 'hydrant',
      x: 12,
      y: 3,
      facing: 'right',
      label: 'The hydrant by the doors',
      action: {
        kind: 'inspect',
        text: 'Someone has taped a note to it: "Fire exit kept clear — Facilities". Facilities would like you to note that the exit is a lab full of lithium.',
      },
    },
  ],

  /** Straight back into the lobby, onto the mat inside the doors. */
  exits: [{ x: 7, y: 1, toRoom: 'lobby', spawn: 'fromStreet', label: 'Back inside' }],

  spawns: {
    fromLobby: { x: 7, y: 2 },
    entry: { x: 7, y: 2 },
  },
  entrySpawn: 'fromLobby',

  entities: [],
}

/* -------------------------------------------------------------------------- */
/* authoring checks (see validateRoom.ts for why these exist)                 */
/* -------------------------------------------------------------------------- */

validateRoom(streetRoom)
