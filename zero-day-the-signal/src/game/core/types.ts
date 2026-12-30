import type { Direction, MiniGameId } from '../../types'

/**
 * Shared world contracts.
 *
 * This file owns the VOCABULARY of the pixel world — tile names, prop names,
 * sprite keys, room shape, interaction intents — plus each element's BEHAVIOUR
 * (is it solid? how big is it?).
 *
 * The art modules (`game/art/*`) own what those keys LOOK like. The engine
 * (`game/core/*`) owns how they MOVE and COLLIDE. Nobody else may invent a key.
 *
 * `verbatimModuleSyntax` is on: import types with `import type`.
 */

/* -------------------------------------------------------------------------- */
/* geometry                                                                   */
/* -------------------------------------------------------------------------- */

/** Art pixels per tile edge. Everything is authored against this. */
export const TILE = 32

export interface Vec2 {
  x: number
  y: number
}

/** Rect in art pixels. */
export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

/** Rect in tiles. */
export interface TileRect {
  x: number
  y: number
  w: number
  h: number
}

/**
 * Re-exported so the engine has ONE definition to import. The real definition
 * lives in `src/types/index.ts` because facing is persisted.
 */
export type { Direction }

export const DIRECTIONS: readonly Direction[] = ['down', 'up', 'left', 'right']

/* -------------------------------------------------------------------------- */
/* sprite keys                                                                */
/* -------------------------------------------------------------------------- */

/**
 * Single-tile ground and shell pieces. Rooms paint these as their base layer.
 * Keys here are the contract: `art/tiles.ts` must draw every one of them.
 */
export type TileKey =
  | 'floor'
  | 'floorAlt'
  | 'floorTile'
  | 'wallTop'
  | 'wallFace'
  | 'baseboard'
  | 'doorOpen'
  | 'doorClosed'
  | 'windowWall'
  | 'exitMat'
  // street
  | 'asphalt'
  | 'roadLine'
  | 'roadLineV'
  | 'crosswalk'
  | 'kerb'
  | 'pavement'
  | 'driveway'
  | 'roof'
  // roadside
  | 'grass'
  | 'none'

/** Behaviour of each tile. Solid tiles block movement. */
export const TILE_META: Record<TileKey, { solid: boolean }> = {
  floor: { solid: false },
  floorAlt: { solid: false },
  floorTile: { solid: false },
  wallTop: { solid: true },
  wallFace: { solid: true },
  baseboard: { solid: true },
  doorOpen: { solid: false },
  doorClosed: { solid: true },
  windowWall: { solid: true },
  exitMat: { solid: false },
  asphalt: { solid: false },
  roadLine: { solid: false },
  /** The same paint on a road that runs north-south. Paint cannot turn, so it needs a
   *  second tile for a second direction, exactly like a road does. */
  roadLineV: { solid: false },
  crosswalk: { solid: false },
  /**
   * The one soft surface that blocks. A kerb is the only thing keeping a driver
   * inside their lane, and the car collides with exactly the same map the walker
   * does — one solidity, one truth. Grass or dirt would have tempted a shortcut.
   */
  kerb: { solid: true },
  /**
   * The roadside: ground you can see a long way into and cannot drive on. Solid for
   * the same reason the kerb is — a route that bends is only a route if the grass is a
   * wall, and a driver who could cut across the verge would discover the whole drive in
   * one straight line. It is drawn soft and green so it reads as landscape, not as
   * scenery furniture, but the answer it gives the wheel is the same one a kerb gives.
   */
  grass: { solid: true },
  pavement: { solid: false },
  driveway: { solid: false },
  roof: { solid: true },
  none: { solid: true },
}

/**
 * Multi-tile furniture and objects. `art/props.ts` must draw each one at exactly
 * `w * TILE` by `h * TILE` pixels, anchored so its bottom edge sits on the
 * bottom edge of its footprint.
 */
export type PropKey =
  // work surfaces
  | 'desk'
  | 'hubTerminal'
  | 'laptopTable'
  | 'signInTable'
  | 'printer'
  // seating
  | 'foldingChair'
  | 'officeChair'
  | 'roundTable'
  // building
  | 'noticeboard'
  | 'whiteboard'
  | 'poster'
  | 'banner'
  | 'plant'
  | 'trashCan'
  | 'vending'
  | 'coffeeUrn'
  | 'shelf'
  | 'boxStack'
  | 'rugLobby'
  | 'eventTable'
  // home (the wind-down scene)
  | 'bed'
  | 'lamp'
  | 'fridge'
  // street. A parked car points whichever way the kerb beside it runs, so it is four
  // props rather than one: see `PROP_META`.
  | 'car'
  | 'carEast'
  | 'carWest'
  | 'carNorth'
  | 'carSouth'
  | 'streetlight'
  | 'hydrant'
  // roadside
  | 'tree'
  | 'bush'
  | 'rock'
  | 'fence'
  | 'house'

export interface PropMeta {
  /** Footprint in tiles. */
  w: number
  h: number
  solid: boolean
  /**
   * How tall the sprite is, in tiles. A prop can have a 1x1 footprint but be
   * 2 tiles of pixels tall (a noticeboard, a vending machine). Rendering sorts
   * by the footprint's bottom edge, so tall things occlude correctly.
   */
  visualH: number
  /**
   * `'floor'` bakes the prop into the ground layer, so you walk OVER it. Depth
   * sorting uses the bottom edge of the footprint, which for a rug lying on the
   * floor is always below your feet — sorted normally, the rug wins and you
   * vanish underneath it. Rugs and mats are the only things that want this.
   * Defaults to `'standing'`, which sorts against entities normally.
   */
  layer?: 'floor' | 'standing'
}

export const PROP_META: Record<PropKey, PropMeta> = {
  desk: { w: 2, h: 1, solid: true, visualH: 1 },
  hubTerminal: { w: 2, h: 1, solid: true, visualH: 2 },
  laptopTable: { w: 2, h: 1, solid: true, visualH: 1 },
  signInTable: { w: 2, h: 1, solid: true, visualH: 1 },
  printer: { w: 1, h: 1, solid: true, visualH: 1 },
  foldingChair: { w: 1, h: 1, solid: true, visualH: 1 },
  officeChair: { w: 1, h: 1, solid: true, visualH: 1 },
  roundTable: { w: 1, h: 1, solid: true, visualH: 1 },
  noticeboard: { w: 2, h: 1, solid: true, visualH: 2 },
  whiteboard: { w: 2, h: 1, solid: true, visualH: 2 },
  poster: { w: 1, h: 1, solid: true, visualH: 2 },
  banner: { w: 3, h: 1, solid: false, visualH: 2 },
  plant: { w: 1, h: 1, solid: true, visualH: 2 },
  trashCan: { w: 1, h: 1, solid: true, visualH: 1 },
  vending: { w: 1, h: 1, solid: true, visualH: 2 },
  coffeeUrn: { w: 1, h: 1, solid: true, visualH: 1 },
  shelf: { w: 2, h: 1, solid: true, visualH: 2 },
  boxStack: { w: 1, h: 1, solid: true, visualH: 1 },
  rugLobby: { w: 4, h: 3, solid: false, visualH: 3, layer: 'floor' },
  eventTable: { w: 3, h: 1, solid: true, visualH: 1 },
  // Home. The bedroom only needs a handful of things to read as "someone lives
  // here", and a bed is the one that carries the scene.
  bed: { w: 2, h: 2, solid: true, visualH: 2 },
  lamp: { w: 1, h: 1, solid: true, visualH: 2 },
  fridge: { w: 1, h: 1, solid: true, visualH: 2 },
  // Street. The car is the only prop in the game that is also a vehicle: parked,
  // it is furniture with a footprint and it never moves; driven, it is an entity
  // sprite that does. Same body size in both, so the street does not notice the
  // difference when you get out.
  //
  // Four of them beside `car`, one per cardinal, because a car parked along a kerb lies
  // along it: one flat sprite would put every parked car in the game facing east,
  // including the ones on roads that run north. The footprint turns with the body, which
  // is what keeps the collision honest on a vertical street. `car` is YOURS and is used
  // by the street scene; the other four belong to whoever was parked there before you.
  car: { w: 2, h: 1, solid: true, visualH: 1 },
  carEast: { w: 2, h: 1, solid: true, visualH: 1 },
  carWest: { w: 2, h: 1, solid: true, visualH: 1 },
  carNorth: { w: 1, h: 2, solid: true, visualH: 2 },
  carSouth: { w: 1, h: 2, solid: true, visualH: 2 },
  streetlight: { w: 1, h: 1, solid: true, visualH: 3 },
  hydrant: { w: 1, h: 1, solid: true, visualH: 1 },
  /**
   * Roadside. All four are solid, because out here a prop is not decoration you walk
   * behind: it is part of the wall the route is drawn between. A tree you could drive
   * through would make the forest a suggestion.
   */
  tree: { w: 1, h: 1, solid: true, visualH: 3 },
  bush: { w: 1, h: 1, solid: true, visualH: 1 },
  rock: { w: 1, h: 1, solid: true, visualH: 1 },
  fence: { w: 1, h: 1, solid: true, visualH: 1 },
  house: { w: 8, h: 5, solid: true, visualH: 5 },
}

/** Characters. Four rigs from one template. Proxy is never a sprite. */
export type CharacterKey = 'you' | 'maya' | 'devon' | 'alvarez'

/** Walk-cycle frames per direction. Frame 0 is the idle/standing pose. */
export const WALK_FRAMES = 3

/**
 * Sprite key convention for characters:
 *   `you:down:0`, `maya:left:2`, ...
 * The art registry resolves these; the engine builds them from an enum + dir + frame.
 */
export function characterFrame(key: CharacterKey, dir: Direction, frame: number): string {
  return `${key}:${dir}:${frame % WALK_FRAMES}`
}

/* -------------------------------------------------------------------------- */
/* vehicles & street furniture                                                */
/* -------------------------------------------------------------------------- */

/**
 * A car's paint, as a palette accent. Traffic liveries are deliberately the
 * cast's own accent colours plus `metal`: one palette, and a hired silver saloon
 * never out-shouts Maya's coral hatchback.
 */
export type CarLivery = 'you' | 'traffic1' | 'traffic2' | 'traffic3' | 'traffic4'

/**
 * Sprite key convention for cars: `car:you:0` .. `car:you:23`, the index being the
 * heading (see `CAR_HEADINGS`).
 *
 * Cars are drawn CENTRED in a square frame (see `vehicles.ts`), which is why the
 * world adds `CAR_HALF` to the y it hands the renderer: the entity pass anchors a
 * sprite's BOTTOM edge on the position, and a car has no feet.
 */
export function carFrame(livery: CarLivery, heading: number): string {
  return `car:${livery}:${heading}`
}

/**
 * Headings a car can be drawn at: twenty-four, every 15 degrees, starting due east and
 * turning clockwise on screen.
 *
 * The car's PHYSICS heading is a continuous angle — a car that can only face four
 * ways cannot take a corner, it can only change lanes violently. The SPRITE is a
 * discrete ladder because that is what keeps it pixel art: the car snaps between drawn
 * angles the way every good top-down car game ever made does, instead of being rotated
 * smoothly into a smear of resampled pixels.
 *
 * The ladder has to be fine enough that you cannot SEE the rungs. Twelve steps meant
 * the car visibly jumped a third of a right angle every time the wheel moved, which is
 * the difference between "the car is turning" and "the sprite changed"; at fifteen
 * degrees a held key reads as rotation, because the eye only has to forgive half a
 * step, which is seven and a half degrees. Twenty-four also still divides by four, so
 * the four cardinals remain exact sprites rather than approximations — that matters
 * more than any diagonal, because a car parked at a kerb and a car driven past it are
 * the same drawing.
 */
export const CAR_HEADINGS = 24
/** Radians per sprite step: 15 degrees. */
export const CAR_HEADING_STEP = (Math.PI * 2) / CAR_HEADINGS
/** The four cardinals as heading indices, for anything that still thinks in directions. */
export const DIRECTION_HEADING: Record<Direction, number> = {
  right: 0,
  down: CAR_HEADINGS / 4,
  left: CAR_HEADINGS / 2,
  up: (CAR_HEADINGS * 3) / 4,
}

/** The drawn heading nearest an angle, as a sprite index in `0..CAR_HEADINGS - 1`. */
export function carHeadingIndex(angle: number): number {
  const raw = Math.round(angle / CAR_HEADING_STEP)
  return ((raw % CAR_HEADINGS) + CAR_HEADINGS) % CAR_HEADINGS
}

/** The nearest cardinal to an angle — how a car's `facing` is reported. */
const COMPASS: readonly Direction[] = ['right', 'down', 'left', 'up']
export function cardinalForHeading(angle: number): Direction {
  const quarter = Math.round(angle / (Math.PI / 2))
  return COMPASS[((quarter % 4) + 4) % 4]
}

/** Driving-car sprites are 64x64 with the car centred: 1.75 tiles long. */
export const CAR_FRAME = 64
export const CAR_HALF = CAR_FRAME / 2

/**
 * The traffic light. A signal is ONE prop with three drawn heads so the state can
 * change every frame without touching the tilemap or re-baking anything.
 * `off` is the dead-black housing, used for the unlit lamps' neighbours.
 */
export type SignalState = 'red' | 'amber' | 'green'

export function signalFrame(state: SignalState): string {
  return `signal:${state}`
}

/* -------------------------------------------------------------------------- */
/* rooms                                                                      */
/* -------------------------------------------------------------------------- */

export type RoomId =
  | 'lobby'
  | 'techLab'
  | 'directorOffice'
  | 'breakroom'
  | 'serverCloset'
  | 'courtyard'
  /** The pavement outside the lobby, with the car parked at the kerb. */
  | 'street'
  /** Route 9 at night. Driven, not walked; see `world/rooms/road.ts`. */
  | 'road'
  | 'home'

export interface RoomMeta {
  id: RoomId
  /** Shown in the location banner. */
  name: string
  light: LightPreset
}

/**
 * Rooms are authored as ASCII rows plus a legend, because two people need to be
 * able to read and edit a room without a tile editor:
 *
 *   legend: { '.': 'floor', '#': 'wallTop' }
 *   rows: ['######', '#....#']
 *
 * Every row must be exactly `width` characters and there must be `height` rows.
 */
export interface PropPlacement {
  key: PropKey
  /** Tile coords of the footprint's top-left corner. */
  x: number
  y: number
  /** Optional: props can be interactive too (a laptop you can open). */
  interactableId?: string
}

export interface EntitySpawn {
  id: string
  character: CharacterKey
  x: number
  y: number
  facing: Direction
  /** Idle patrol between two tile coords, for NPCs that pace. */
  pacing?: { toX: number; toY: number }
}

/** Named tile positions so exits and story beats can say "stand at the doors". */
export type SpawnPoint = Vec2

/**
 * One point on a drivable route, dense enough to paint tiles and drive traffic along.
 *
 * The route lives in `DriveDef` rather than being looked up from the room, because a
 * drive and the road it belongs to must be the same object: the tiles were painted by
 * running a brush along this line, and the traffic is driven along it. Two descriptions
 * of one road is how you end up with a car driving down someone's garden.
 */
export interface RouteSample {
  /** Tile coordinates along the centre line. */
  x: number
  y: number
  /**
   * How town-like the road is here: 1 is streets with pavements and streetlights, 0 is
   * woodland. Anything between is the suburbs falling away, which is what the edge of a
   * town actually looks like from a car.
   */
  town: number
  /** Cumulative distance from the start of the route, in tiles. */
  at: number
  /**
   * Which way the road points here, in radians, clockwise from east. Carried per sample
   * because almost everything done to a road is done sideways from it: lamps and trees are
   * planted along the normal, traffic is offset along it, and a painter that had to
   * recompute it would get a different answer at every corner.
   */
  dir: number
}

/* -------------------------------------------------------------------------- */
/* interaction                                                                */
/* -------------------------------------------------------------------------- */

/**
 * What appears inside an in-world window. Story-driven content references the
 * existing node graph by id, so the six episodes drive the windows with no new
 * copy written.
 */
export type WindowContent =
  | {
      kind: 'minigame'
      miniGame: MiniGameId
      dataId?: string
      timerSeconds?: number
    }
  | { kind: 'choice'; nodeId: string }
  /**
   * A screen whose whole job is to be read: a prop's flavour text, or a story beat's
   * lines projected onto a monitor. `nodeId` marks it as the readout of a STORY
   * beat, which changes what dismissing it MEANS — closing a flavour window is a
   * nothing, closing a story readout is how the beat ends. Without that, a beat
   * staged as `window` could be read and closed and then just reopened: no verb,
   * no way on, and the game looks frozen at that node forever.
   */
  | { kind: 'terminal'; lines: string[]; title?: string; nodeId?: string }

export type InteractAction =
  | { kind: 'window'; windowId: string; title: string; content: WindowContent }
  | { kind: 'dialogue'; nodeId: string }
  | { kind: 'exit'; toRoom: RoomId; spawn: string }
  | { kind: 'inspect'; text: string }
  /**
   * Stop the car, get out. The mirror of `vehicle`, and deliberately not an `exit`:
   * the driver stays in the same room, because the pavement outside your front door
   * is still the street you were driving on. `spawn` is a spawn point of THIS room,
   * chosen so you step out onto the pavement and not under a wheel.
   */
  | { kind: 'getOut'; spawn: string }
  /**
   * Take a vehicle. Like `exit` it changes room, but the destination is a place you
   * can only be IN a car — arriving puts you in the driver's seat and the engine
   * swaps the player's body for the car. The journey ends the same way in reverse:
   * the destination's door is an ordinary `exit`, which puts the person back.
   */
  | { kind: 'vehicle'; toRoom: RoomId; spawn: string }

/**
 * Gates so an interactable only lights up when the story allows it.
 * `nodeReached` compares against the current story node id's episode/order;
 * `flag` reads a game flag.
 */
export type InteractGate =
  | { type: 'flag'; key: string; equals?: boolean | number | string }
  | { type: 'notFlag'; key: string }
  | { type: 'always' }

export interface InteractableDef {
  id: string
  /**
   * Tile the player must be standing on (or facing into) to use this. Typically
   * the floor tile directly in front of the object.
   */
  x: number
  y: number
  /**
   * Size of that trigger area in tiles, 1x1 by default. A trigger is a rectangle and
   * not a square when the thing using it is moving: a car pulling in beside its own
   * driveway needs a lay-by the length of a car park, not a single tile it will be past
   * in a quarter of a second.
   */
  span?: { w: number; h: number }
  /** Which direction the player should be facing to use it. Omit for any. */
  facing?: Direction
  /** Button label shown on the floating prompt, e.g. "Use the hub terminal". */
  label: string
  /**
   * The label while the player is in a car. The same doorway asks a different
   * question depending on whether you are holding a steering wheel: "Pull in and
   * get out" then "Go inside", at one prop, and the prompt says which of the two
   * this press will do.
   */
  labelDriving?: string
  action: InteractAction
  gate?: InteractGate
  /** Hide the prompt entirely once used (one-shot terminals). */
  once?: boolean
}

export interface ExitDef {
  /** Tile coords of the walkable doorway. */
  x: number
  y: number
  toRoom: RoomId
  /** Name of a spawn point in the destination room. */
  spawn: string
  label: string
}

/**
 * A signal-controlled crossing on a drivable road. ONE phase per crossing, two
 * heads: the two directions of the same road really do share an aspect, so the
 * eastbound driver and the oncoming driver see the same colour, which is what
 * makes the light readable as a rule rather than as decoration.
 */
export interface CrossingSpawn {
  /** Tile column of the stripes. The stop line is the stripe edge you approach. */
  x: number
  /**
   * Tile row of the carriageway the stripes cross.
   *
   * A crossing governs the piece of road it is built on, and a route that winds through
   * a town has several carriageways on the map at once. Without a row to compare
   * against, a car on the forest run would brake for a traffic light two streets away,
   * and the player would spend the drive watching numbers wear a road.
   */
  row: number
  /**
   * Pole positions, one per kerb. A pole is an entity, not a tile, because the
   * renderer bakes the floor once per room and a lamp that changes colour is not
   * part of the floor.
   */
  poles: Array<{ x: number; y: number }>
  /** Seconds of offset from the shared cycle, so two crossings are not in lockstep. */
  phaseOffset?: number
}

/**
 * A lane of AI traffic, authored as a piece of the route rather than as a row of tiles.
 *
 * `from` and `to` are tile coordinates ON the route, in the order the cars drive them,
 * and the director turns them into distances along it. The reason they are coordinates
 * and not distances is that distances along a curved polyline are impossible to author
 * and impossible to review, while "start here, end there" is both. `offset` is how far
 * to the driver's right the lane sits, in pixels, which is what puts oncoming traffic on
 * the correct side of the centre line for whichever way it is going.
 */
export interface LaneSpawn {
  from: Vec2
  to: Vec2
  /** Pixels to the right of the centre line, from the driver's point of view. */
  offset: number
  /** How many cars to keep in this lane. They loop, so this is a fixed fleet. */
  cars: number
}

/**
 * What makes a room drivable. Its presence is the whole contract: `GameWorld`
 * reads `def.drive` to decide whether the player is in a car here, and the
 * director builds signals and traffic from it, so a room can never be "half a
 * road" — either it has a drive or it is a room you walk.
 */
export interface DriveDef {
  /**
   * The route, dense enough to drive. Generated by the room from a handful of waypoints
   * (see `rooms/routeKit.ts`) and the single source of truth for where this road is:
   * the tiles were painted along it, and the traffic is driven along it, so the two
   * cannot disagree about where the road bends.
   */
  route: readonly RouteSample[]
  crossings: CrossingSpawn[]
  lanes: LaneSpawn[]
  /** Liveries for the AI cars, repeated if the fleet is larger than the list. */
  liveries: CarLivery[]
  /**
   * Where the drive is going, and which end of the road it started from to get there —
   * because the same stretch of road is driven in both directions and "nearly there"
   * means the opposite end on the way back. `from` is the spawn the drive began at.
   */
  destinations: Array<{ from: string; dir: Direction; x: number; y: number }>
}

/**
 * A room. Layers:
 *  - `rows`/`legend`  floor + shell tiles (the walkable surface)
 *  - `props`          furniture, depth-sorted by footprint bottom edge
 *  - `entities`       NPCs
 *  - `interactables`  what E does
 */
export interface RoomDef {
  meta: RoomMeta
  width: number
  height: number
  legend: Record<string, TileKey>
  rows: string[]
  props: PropPlacement[]
  entities: EntitySpawn[]
  interactables: InteractableDef[]
  exits: ExitDef[]
  spawns: Record<string, SpawnPoint>
  /** Where the player appears when the story drops them in here. */
  entrySpawn: string
  /** Present only on roads. See `DriveDef`. */
  drive?: DriveDef
}

/* -------------------------------------------------------------------------- */
/* atmosphere                                                                 */
/* -------------------------------------------------------------------------- */

export type LightPreset = 'morning' | 'afternoon' | 'evening' | 'night' | 'flicker'

export type AlarmLevel = 'none' | 'warn' | 'critical'

/* -------------------------------------------------------------------------- */
/* world -> React bridge                                                      */
/* -------------------------------------------------------------------------- */

/** The floating "press E" prompt. */
export interface Prompt {
  interactableId: string
  label: string
}

export interface ActiveWindow {
  id: string
  title: string
  /** World-pixel anchor. The window chrome is positioned above this. */
  anchor: Vec2
  content: WindowContent
  /** False while a story-critical window must be resolved before moving on. */
  closable: boolean
}

export interface ActiveDialogue {
  nodeId: string
}

/**
 * Immutable snapshot the React layer renders from. The canvas never touches the
 * DOM; React never touches the canvas. This object is the only thing between them.
 */
export interface WorldSnapshot {
  ready: boolean
  roomId: RoomId
  playerWorld: Vec2
  playerTile: Vec2
  facing: Direction
  moving: boolean
  alarm: AlarmLevel
  light: LightPreset
  objective: string
  /** True while the player is in a car rather than on their own two feet. */
  driving: boolean
  /**
   * A line to float at the bottom of the world, with no chrome and nothing to
   * answer. The drive home is the only thing that uses it: the beat's own narration,
   * read while the car is still moving, so the scene is in the world and not in a
   * window over it.
   */
  subtitle: string | null
  prompt: Prompt | null
  window: ActiveWindow | null
  dialogue: ActiveDialogue | null
  /** True while a window/dialogue is open, so movement is locked. */
  uiOpen: boolean
  /**
   * Camera state, published so the anchored overlays can place DOM windows over
   * in-world machines. React does NOT re-derive this: duplicating the engine's
   * zoom/clamp math here would put two answers in the app and they would drift
   * the moment the camera changes.
   */
  zoom: number
  /** World-space art-pixel position of the top-left visible pixel. */
  viewOrigin: Vec2
}

/** The API `GameWorld` exposes to React. */
export interface WorldBridge {
  getSnapshot(): WorldSnapshot
  subscribe(listener: () => void): () => void

  /**
   * Bind the renderer to React's canvas. Called from the mount effect, and again
   * if React hands over a different element (StrictMode remount), so the engine
   * can never be left drawing to a discarded canvas.
   */
  mount(canvas: HTMLCanvasElement, cssWidth: number, cssHeight: number): void
  resize(cssWidth: number, cssHeight: number): void

  closeWindow(): void
  /** React calls this when a window's story step has resolved. */
  resolveWindow(): void
  /** Player shut a story readout: that is how a window-staged beat resolves. */
  continueStory(): void
  /** Player finished reading dialogue: move the story to its next node. */
  advanceDialogue(): void
  /** A dialogue/overlay took the verb press in flight; the world must ignore it. */
  claimVerb(): void

  /**
   * Touch dpad input. Goes through the engine's own virtual key state rather than
   * synthesised `KeyboardEvent`s, so touch and keyboard share one truth and an
   * overlay with text focus can never strand a held direction.
   */
  sendVirtualInput(action: InputAction, down: boolean): void

  setPaused(paused: boolean): void
  dispose(): void
}

/** Keys the engine listens for. Touch input synthesises the same set. */
export type InputAction = 'up' | 'down' | 'left' | 'right' | 'interact' | 'cancel'

/* -------------------------------------------------------------------------- */
/* sprite registry contract                                                   */
/* -------------------------------------------------------------------------- */

/** Where a named sprite lives inside its baked sheet, in art pixels. */
export interface SpriteFrame {
  x: number
  y: number
  w: number
  h: number
}

/**
 * The public API of `game/art/registry.ts`. The engine and the sprite viewer
 * code against this; the art module implements it. Keys are `TileKey`, `PropKey`
 * or `characterFrame()` strings.
 *
 * Baking is one-time at startup — `get` must never allocate per frame.
 */
export interface SpriteRegistry {
  /** Resolve a key, or null if the art module has not drawn it. */
  get(key: string): { canvas: HTMLCanvasElement; frame: SpriteFrame } | null
  has(key: string): boolean
  /** Every registered key, for the dev sprite viewer. */
  keys(): string[]
}

