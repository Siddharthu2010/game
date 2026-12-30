import { CAR_HALF } from '../../core/types'
import type { PropKey, PropPlacement, RoomDef, TileKey } from '../../core/types'
import { buildRoute } from '../routeKit'
import { validateRoom } from './validateRoom'

/**
 * Route 9, and the lane out to the woods — the drive home, and the drive back.
 *
 * It used to be a straight road. It is now a route: it leaves the office through a few
 * streets with pavements and parked cars, bends twice to lose the town, takes the long
 * curve out past the last houses, and then runs a while between trees before your drive
 * appears on the right. The way back is the same road the other way up, which is why
 * both ends have a door and a place to pull over.
 *
 * THE ROAD IS ONE POLYLINE. `ROUTE` is authored as eleven waypoints, and everything else
 * is derived from it: the tiles are painted by measuring every tile's distance to the
 * line, the traffic is driven along it, and the "nearly there" hint measures the same
 * line. Nothing here is typed as ASCII art, because a serpentine road typed by hand is a
 * room where the kerb and the traffic disagree about where the road is, and that bug is
 * invisible until someone drives it.
 *
 *   a  asphalt    the carriageway: five tiles of it, two lanes each way
 *   l  roadLine   the centre line, dashed, and the thing that tells you which half is yours
 *   L  roadLineV  the same line on a stretch that runs north-south
 *   K  kerb       SOLID. The only wall a driver has besides the map's own edges
 *   p  pavement   walkable, in town. Signal posts and lamps stand here
 *   g  grass      SOLID. The country version of a kerb: you can see a long way into it and
 *                you cannot drive on it, which is what keeps a bend being a bend
 *   r  roof       the houses and shops behind the pavements. Solid
 *   c  crosswalk  the stripes. Their near edge IS the stop line
 *   v  driveway   private tarmac: the ends of the road, where you leave the car
 *   D  doorOpen   a front door, at the end of a drive
 *
 * Crossing phases live in the drive def, not the tiles: a signal is an entity because the
 * renderer bakes the floor once per room, and a lamp that changes colour is not part of
 * the floor.
 */

const WIDTH = 118
const HEIGHT = 92

/** Half the carriageway, in tiles. Five tiles of tarmac, two lanes each way. */
const LANE_HALF = 2.5
/** The kerb ring, and then the verge: walkable in town, woods in the country. */
const KERB_HALF = LANE_HALF + 1
/**
 * Where a parked car stands: the middle of the verge band, one tile clear of the kerb.
 *
 * NOT in the outer lane, which is where they used to be. A car parked in a traffic lane
 * is an obstacle the road did not ask for: the player has to swerve into the opposite
 * lane to pass one, and the fleet — which drives on a rail and cannot swerve at all —
 * drives straight through them. On the verge a parked car is what a town looks like, and
 * it is an obstacle nobody has to negotiate.
 */
const PARK_HALF = KERB_HALF + 1
const VERGE_HALF = KERB_HALF + 2

/**
 * The route, west to east: eleven waypoints, three corners, one long diagonal, and the
 * woods at the far end.
 *
 * The corner radii are the driving model's most important numbers. At 150°/s and 170px/s
 * the car turns in a circle of about two and a half tiles, so a five-tile radius corner is
 * one you can hold without touching the brakes, and a two-tile one is one you take slowly
 * or not at all. The town corners are deliberately the tight ones — that is what streets
 * are — and the road widens into its long curves as it leaves them.
 */
const ROUTE = buildRoute([
  // out of the city: streets, lights, parked cars, two right angles
  { x: 5, y: 84, town: 1 },
  { x: 34, y: 84, r: 4, town: 1 },
  { x: 34, y: 70, r: 4, town: 1 },
  { x: 58, y: 70, r: 4, town: 1 },
  { x: 58, y: 56, r: 5, town: 1 },
  // the ring road: one long diagonal that puts the town behind you
  { x: 82, y: 56, r: 9, town: 0.4 },
  { x: 98, y: 40, r: 8, town: 0 },
  // the woods: a sweep north, then east again, with nothing beside it but trees
  { x: 98, y: 22, r: 7, town: 0 },
  { x: 74, y: 22, r: 6, town: 0 },
  { x: 74, y: 12, r: 5, town: 0 },
  { x: 112, y: 12, town: 0 },
])

/** Where the two ends of the journey are: the office end, and home. */
const WORK_END = { x: 5, y: 84 }
const HOME_END = { x: 110, y: 12 }

/**
 * The signal-controlled crossings. All three are on stretches that run east-west, because
 * a stop line is a straight line in the world and the crossing art is stripes laid across
 * a horizontal road; the diagonal and the north-south stretches have no lights, which is
 * also true of every real road of this kind.
 */
const CROSSINGS = [
  { x: 20, row: 84, phase: 2 },
  { x: 48, row: 70, phase: 7.5 },
  { x: 70, row: 56, phase: 13 },
] as const

/**
 * How far from the centre line a signal post stands, in tiles.
 *
 * Four: the carriageway is five wide, so four is the first tile that is not road, and the
 * post has to be readable as belonging to the crossing rather than being one more thing in
 * a lane. Deriving it beats typing it, because the moment the carriageway changes width a
 * typed row number would put a lamp post in the middle of the road — which is a bug you
 * only find by crashing into it.
 */
const POLE_OFFSET = 4

/* -------------------------------------------------------------------------- */
/* painting                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Every tile's distance to the route, and how town-like the route is there.
 *
 * Two arrays and one pass over the polyline, rather than a nearest-sample search per tile:
 * the polyline is dense, the map is large, and this runs at import. Each sample stamps the
 * square of tiles around itself, which is the same information for about a tenth of the
 * work.
 */
function measureRoute(): { dist: Float32Array; town: Float32Array } {
  const dist = new Float32Array(WIDTH * HEIGHT).fill(Infinity)
  const town = new Float32Array(WIDTH * HEIGHT)
  const reach = Math.ceil(VERGE_HALF) + 1

  for (const sample of ROUTE) {
    const cx = Math.round(sample.x)
    const cy = Math.round(sample.y)
    for (let y = Math.max(0, cy - reach); y <= Math.min(HEIGHT - 1, cy + reach); y++) {
      for (let x = Math.max(0, cx - reach); x <= Math.min(WIDTH - 1, cx + reach); x++) {
        const dx = x - sample.x
        const dy = y - sample.y
        const d = Math.hypot(dx, dy)
        const i = y * WIDTH + x
        if (d < dist[i]!) {
          dist[i] = d
          town[i] = sample.town
        }
      }
    }
  }
  // Beyond the reach of the stamp, town-ness carries on from the nearest waypoint. It has
  // to: a city that stops five tiles from its own road is a lawn with streetlights, and the
  // roofs are what tell you, from the middle distance, that you are still in town.
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const i = y * WIDTH + x
      if (Number.isFinite(dist[i]!)) continue
      let best = Infinity
      let nearest = ROUTE[0]!
      for (const sample of ROUTE) {
        const dx = sample.x - x
        const dy = sample.y - y
        const d = dx * dx + dy * dy
        if (d < best) {
          best = d
          nearest = sample
        }
      }
      town[i] = nearest.town
    }
  }
  return { dist, town }
}

/**
 * The map, from the route.
 *
 * Distances, not drawings: a tile is tarmac if it is close enough to the line, a kerb if
 * it is the ring just outside that, and then pavement or grass depending on whether the
 * route is in town there. That single rule is what makes the road bend correctly at every
 * angle without a single corner being hand-drawn, and it is why the verge and the kerb can
 * never end up in the wrong place relative to the tarmac.
 */
function paint(): { rows: string[]; grid: string[][] } {
  const { dist, town } = measureRoute()
  const grid: string[][] = []

  for (let y = 0; y < HEIGHT; y++) {
    const row: string[] = []
    for (let x = 0; x < WIDTH; x++) {
      const i = y * WIDTH + x
      const d = dist[i]!
      // How town-like this tile is. Near the road the route's own answer is used as-is, so
      // a pavement ends where the country begins and the two agree about where that is.
      // Beyond the verge, town-ness decays with distance from the road and is frayed by
      // noise: development follows its streets and then thins out, and the border between
      // the last garden and the first wood is not a straight line.
      const townness =
        d <= VERGE_HALF
          ? (town[i] ?? 0)
          : (town[i] ?? 0) - (d - VERGE_HALF) * 0.06 + (noise(x, y, 5) - 0.5) * 0.7
      const city = townness > 0.5
      if (d <= LANE_HALF) row.push('a')
      else if (d <= KERB_HALF) row.push('K')
      else if (d <= VERGE_HALF) row.push(city ? 'p' : 'g')
      else row.push(city ? 'r' : 'g')
    }
    grid.push(row)
  }

  // Centre lines, painted along the route rather than along a row, so they follow the
  // bends. Dashed in the country and solid in town would be the real thing; dashed
  // everywhere is what one tile of paint can do, and a dashed line reads as a road to
  // cross at speed.
  let lastLine = -99
  for (const sample of ROUTE) {
    const x = Math.round(sample.x)
    const y = Math.round(sample.y)
    if (grid[y]?.[x] !== 'a') continue
    if (sample.at - lastLine < 1.6) continue
    const across = Math.abs(Math.sin(sample.dir))
    const along = Math.abs(Math.cos(sample.dir))
    // A dash of paint is a straight line, so it can serve a road running east or north and
    // nothing else. The diagonal keeps its tarmac clean, which is also what a bend has.
    if (across < 0.3) {
      lastLine = sample.at
      grid[y]![x] = 'l'
    } else if (along < 0.3) {
      lastLine = sample.at
      grid[y]![x] = 'L'
    }
  }

  // The crossings: stripes right across the carriageway, at the three lit stretches.
  for (const crossing of CROSSINGS) {
    for (let x = crossing.x; x <= crossing.x + 1; x++) {
      for (let y = crossing.row - 2; y <= crossing.row + 2; y++) {
        if (grid[y]?.[x] === 'a' || grid[y]?.[x] === 'l') grid[y]![x] = 'c'
      }
    }
  }

  // Both ends of the route finish in private tarmac and a front door: the drive home at
  // one, and the bay by the office at the other, where the morning drive hands you back
  // to your own feet.
  const stamp = (x0: number, y0: number, x1: number, y1: number, ch: string): void => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (grid[y]?.[x] !== undefined) grid[y]![x] = ch
      }
    }
  }
  stamp(WORK_END.x - 3, WORK_END.y - 2, WORK_END.x + 3, WORK_END.y + 2, 'v')
  stamp(0, WORK_END.y - 5, WORK_END.x - 4, WORK_END.y + 5, 'r')
  stamp(WORK_END.x - 3, WORK_END.y, WORK_END.x - 3, WORK_END.y, 'D')
  // The cottage faces south. Its drive joins the road from the north, with
  // enough room to turn fully off the carriageway before getting out.
  stamp(108, 1, 115, 5, 'g')
  stamp(110, 6, 115, 10, 'v')

  return { rows: grid.map((row) => row.join('')), grid }
}

const MAP = paint()

/* -------------------------------------------------------------------------- */
/* dressing: lamps, parked cars, and the woods                                */
/* -------------------------------------------------------------------------- */

/**
 * A stable, tiny hash. Scenery must be identical every time the room is built — a wood
 * that re-ran its layout on reload would be the least convincing forest in the game — and
 * it must not need a seed kept in sync with anything.
 */
function noise(a: number, b: number, seed: number): number {
  const n = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453
  return n - Math.floor(n)
}

/**
 * Which parked-car prop a car facing `radians` should be, or null if it is not facing one
 * of the four.
 *
 * Four keys, four cardinal directions, and nothing in between: a car drawn at 30° to its
 * kerb is a car that has been photographed, not one that has been parked. So a bend gets
 * no parked cars at all, which is also where you would least expect to find them.
 */
const PARK_KEYS = ['carEast', 'carSouth', 'carWest', 'carNorth'] as const
function parkKey(radians: number): PropKey | null {
  const quarter = Math.PI / 2
  const nearest = Math.round(radians / quarter)
  if (Math.abs(radians - nearest * quarter) > (22 * Math.PI) / 180) return null
  return PARK_KEYS[((nearest % 4) + 4) % 4]!
}

/**
 * Everything that is not tarmac: lamps and parked cars in town, trees in the woods.
 *
 * Both halves of the route are the same problem — a long line with something standing
 * beside it — and both are solved by walking the route and asking each sample what it is
 * standing in. Trees come thick where the route is far from the road, thin near the kerb,
 * and never on a corner: a tree at the apex of a bend is an obstacle that only exists
 * because of how the scenery was placed, and the road is the thing that should be
 * interesting to drive.
 */
function dress(): PropPlacement[] {
  const props: PropPlacement[] = []
  const taken = new Set<number>()
  const busy = (x: number, y: number): boolean => taken.has(y * WIDTH + x)
  const claim = (x: number, y: number): void => {
    taken.add(y * WIDTH + x)
  }
  const free = (x: number, y: number, w = 1, h = 1): boolean => {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) if (busy(x + dx, y + dy)) return false
    }
    return true
  }
  const reserved = (x: number, y: number): boolean => x >= 108 && x <= 115 && y >= 1 && y <= 5
  const tileAt = (x: number, y: number): TileKey | string | undefined => reserved(x, y) ? undefined : MAP.grid[y]?.[x]

  let sinceLamp = 0
  let sinceCar = 0
  for (const sample of ROUTE) {
    const city = sample.town > 0.5
    const x = Math.round(sample.x)
    const y = Math.round(sample.y)
    if (x < 2 || y < 2 || x > WIDTH - 3 || y > HEIGHT - 3) continue

    // Lamps, on both sides, on a rhythm rather than a grid, and never where a signal
    // post already stands: two lights on one tile is one of them doing nothing.
    sinceLamp += 0.25
    sinceCar += 0.25
    if (sinceLamp > 7) {
      sinceLamp = 0
      for (const side of [-1, 1]) {
        const px = x + Math.round(Math.cos(sample.dir + Math.PI / 2) * (KERB_HALF + 0.5) * side)
        const py = y + Math.round(Math.sin(sample.dir + Math.PI / 2) * (KERB_HALF + 0.5) * side)
        if (tileAt(px, py) !== 'p' || !free(px, py)) continue
        props.push({ key: 'streetlight', x: px, y: py })
        claim(px, py)
      }
    }

    // Parked cars, on the verge and pointing along the kerb. Three things are true of a
    // parked car that were not true of the last version of them: it faces the way the road
    // runs (a car parked parallel to a north-south street has never once been drawn
    // horizontally in the middle of it), the two sides of the street face OPPOSITE ways
    // because that is how parallel parking works, and it stands on the verge rather than
    // in a lane, so the fleet — which drives on a rail and cannot swerve — never has to
    // drive through one.
    if (city && sinceCar > 3.5) {
      sinceCar = 0
      const near = CROSSINGS.some((c) => Math.abs(c.x - x) < 8 && Math.abs(c.row - y) < 8)
      if (!near && Math.min(Math.abs(Math.cos(sample.dir)), Math.abs(Math.sin(sample.dir))) < 0.35) {
        // A car is drawn along an axis, so it can only be parked on a stretch that runs
        // along an axis. On a bend it would be parked at 45° to its own kerb.
        for (const side of [-1, 1]) {
          const px = x + Math.round(Math.cos(sample.dir + Math.PI / 2) * PARK_HALF * side)
          const py = y + Math.round(Math.sin(sample.dir + Math.PI / 2) * PARK_HALF * side)
          // Right-hand traffic: a car on the driver's right faces the way the road runs,
          // and one on the left faces the other way. `side` is measured from the route's
          // own right-hand normal, so this falls out rather than being a rule per street.
          const facing = sample.dir + (side > 0 ? 0 : Math.PI)
          const key = parkKey(facing)
          if (key === null) continue
          const acrossX = key === 'carEast' || key === 'carWest'
          const w = acrossX ? 2 : 1
          const h = acrossX ? 1 : 2
          if (!free(px, py, w, h)) continue
          // Every tile of the footprint has to be verge, or the car is half on the road.
          let clear = true
          for (let dy = 0; dy < h && clear; dy++) {
            for (let dx = 0; dx < w && clear; dx++) if (tileAt(px + dx, py + dy) !== 'p') clear = false
          }
          if (!clear) continue
          props.push({ key, x: px, y: py })
          for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) claim(px + dx, py + dy)
        }
      }
    }

    // The woods, from the road outwards: undergrowth on the verge, then trees, thicker as
    // they get further away, which is what the edge of a wood looks like.
    if (!city) {
      for (const side of [-1, 1]) {
        for (const depth of [KERB_HALF + 1.5, KERB_HALF + 3.5, KERB_HALF + 6, KERB_HALF + 9]) {
          const px = x + Math.round(Math.cos(sample.dir + Math.PI / 2) * depth * side)
          const py = y + Math.round(Math.sin(sample.dir + Math.PI / 2) * depth * side)
          if (tileAt(px, py) !== 'g' || !free(px, py)) continue
          const density = 0.1 + depth * 0.035
          const roll = noise(px, py, depth)
          if (roll > density) continue
          const kind = noise(px, py, 9)
          const key = kind > 0.86 ? 'rock' : kind > 0.62 ? 'bush' : 'tree'
          if (key === 'tree' && depth < KERB_HALF + 3) continue
          props.push({ key, x: px, y: py })
          claim(px, py)
        }
      }
    }
  }

  // The woods themselves: the map is mostly forest, and a forest that only exists within
  // eleven tiles of a road is a hedge. Sparse, deterministic, and never on anything that
  // already has something standing on it.
  for (let y = 2; y < HEIGHT - 3; y += 1) {
    for (let x = 2; x < WIDTH - 3; x += 1) {
      if (tileAt(x, y) !== 'g') continue
      if (!free(x, y)) continue
      const roll = noise(x, y, 11)
      if (roll > 0.16) continue
      props.push({ key: roll > 0.12 ? 'bush' : 'tree', x, y })
      claim(x, y)
    }
  }

  // A few things that only belong in town, once, so the pavements are not just lamps.
  for (const [x, y, key] of [
    [15, 87, 'hydrant'],
    [44, 67, 'trashCan'],
    [63, 53, 'hydrant'],
  ] as const) {
    if (tileAt(x, y) === 'p' && free(x, y)) props.push({ key, x, y })
  }
  props.push({ key: 'house', x: 108, y: 1 })
  return props
}

const PROPS = dress()

/* -------------------------------------------------------------------------- */
/* the room                                                                    */
/* -------------------------------------------------------------------------- */

export const roadRoom: RoomDef = {
  meta: {
    id: 'road',
    name: 'Route 9',
    light: 'night',
  },
  width: WIDTH,
  height: HEIGHT,
  legend: {
    a: 'asphalt',
    l: 'roadLine',
    L: 'roadLineV',
    K: 'kerb',
    p: 'pavement',
    g: 'grass',
    r: 'roof',
    c: 'crosswalk',
    v: 'driveway',
    D: 'doorOpen',
  },
  rows: MAP.rows,

  props: PROPS,

  /**
   * Two doors and two places to leave the car, one pair at each end, because the drive
   * goes both ways now.
   *
   * Every one of these is deliberately press-gated rather than an `exit`: a doorway that
   * fires from the tile would let a car at 170px/s trip its own front door on the way
   * past, and the drive would end somewhere the player did not choose. There is no `exits`
   * array on this road for exactly that reason.
   *
   * The pull-over zones are wide on purpose. At speed a single tile is a window of a
   * quarter of a second, and a driver who misses it has to reverse — which is a chore the
   * first time and a reason to stop enjoying the drive by the third.
   */
  interactables: [
    {
      id: 'drive',
      x: 110,
      y: 6,
      span: { w: 6, h: 4 },
      label: 'Your drive',
      labelDriving: 'Pull in and get out',
      action: { kind: 'getOut', spawn: 'homeKerb' },
    },
    {
      id: 'home-door',
      x: 112,
      y: 6,
      facing: 'up',
      label: 'Go inside',
      action: { kind: 'exit', toRoom: 'home', spawn: 'fromDrive' },
    },
    {
      id: 'work-pull-in',
      x: WORK_END.x,
      y: WORK_END.y - 2,
      span: { w: 4, h: 5 },
      label: 'The office end of the road',
      labelDriving: 'Pull up and get out',
      action: { kind: 'getOut', spawn: 'workKerb' },
    },
    {
      // The walk back to the street you left the car on. Only ever used on a morning,
      // and only ever on foot.
      id: 'work-door',
      x: WORK_END.x - 3,
      y: WORK_END.y,
      facing: 'left',
      label: 'Back to the street',
      action: { kind: 'exit', toRoom: 'street', spawn: 'fromRoad' },
    },
  ],

  exits: [],

  spawns: {
    /**
     * The inner south lane at the office end, where the evening drive begins.
     *
     * Five tiles east of the apron, not one: the pull-over zone at this end covers
     * x 5..8, and a car that starts inside its own pull-over is offered "pull up and get
     * out" the moment you get in — a prompt that means nothing yet.
     */
    fromStreet: { x: WORK_END.x + 5, y: WORK_END.y },
    /** The same lane at the far end, where the morning one does. */
    fromHome: { x: 113, y: 8 },
    entry: { x: WORK_END.x + 5, y: WORK_END.y },
    /** Your own pavement, beside your own front door. */
    homeKerb: { x: 112, y: 6 },
    /** The pavement by the office, after the morning drive. */
    workKerb: { x: WORK_END.x, y: WORK_END.y + 2 },
  },
  entrySpawn: 'fromStreet',

  entities: [],

  drive: {
    route: ROUTE,
    // Both directions of a crossing share one aspect, as they do on any real road.
    // The first is red when you reach it, so the first thing the road teaches is the
    // brake; the second is green, so the second thing it teaches is that you were right
    // to stop. In the morning the same three lights are encountered in the opposite
    // order, which is why their phases are not symmetric.
    crossings: CROSSINGS.map((crossing) => ({
      x: crossing.x,
      row: crossing.row,
      phaseOffset: crossing.phase,
      poles: [
        { x: crossing.x - 1, y: crossing.row - POLE_OFFSET },
        { x: crossing.x - 1, y: crossing.row + POLE_OFFSET },
      ],
    })),
    // Traffic in both directions on every straight, on the correct side of the centre
    // line for whichever way it is going. A road you drive in only one direction has one
    // job; this one is driven both ways, and half of it being empty would show.
    lanes: [
      // the town: a steady two-way street
      { from: { x: 8, y: 84 }, to: { x: 30, y: 84 }, offset: 34, cars: 2 },
      { from: { x: 30, y: 84 }, to: { x: 8, y: 84 }, offset: 34, cars: 2 },
      { from: { x: 38, y: 70 }, to: { x: 54, y: 70 }, offset: 34, cars: 2 },
      { from: { x: 54, y: 70 }, to: { x: 38, y: 70 }, offset: 34, cars: 2 },
      // leaving town: fewer cars, further apart
      { from: { x: 62, y: 56 }, to: { x: 76, y: 56 }, offset: 34, cars: 2 },
      { from: { x: 76, y: 56 }, to: { x: 62, y: 56 }, offset: 34, cars: 1 },
      // the woods: the odd car, going somewhere
      { from: { x: 98, y: 34 }, to: { x: 98, y: 26 }, offset: 34, cars: 1 },
      { from: { x: 88, y: 22 }, to: { x: 78, y: 22 }, offset: 34, cars: 1 },
      { from: { x: 80, y: 12 }, to: { x: 106, y: 12 }, offset: 34, cars: 2 },
    ],
    liveries: ['traffic1', 'traffic2', 'traffic3', 'traffic4'],
    // Which end a drive from each spawn is going to. The evening drive starts at the
    // office end and ends at home; the morning drive is the same road in reverse.
    destinations: [
      { from: 'fromStreet', dir: 'right', x: 112, y: 7 },
      { from: 'fromHome', dir: 'down', x: WORK_END.x, y: WORK_END.y },
    ],
  },
}

/* -------------------------------------------------------------------------- */
/* authoring checks (see validateRoom.ts for why these exist)                 */
/* -------------------------------------------------------------------------- */

validateRoom(roadRoom)

/** Exposed for the automated checks: the geometry the drive promises to be. */
export const ROAD_GEOMETRY = {
  width: WIDTH,
  height: HEIGHT,
  crossings: CROSSINGS.map((c) => ({ x: c.x, row: c.row })),
  workEnd: WORK_END,
  homeEnd: HOME_END,
  carHalf: CAR_HALF,
}
