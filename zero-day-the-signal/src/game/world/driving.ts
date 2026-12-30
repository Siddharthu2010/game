import { pointAt, projectRoute, routeLength } from './routeKit'
import type { RouteSample } from '../core/types'
import {
  CAR_HALF,
  CAR_HEADING_STEP,
  DIRECTION_HEADING,
  TILE,
  cardinalForHeading,
  carFrame,
  carHeadingIndex,
  signalFrame,
} from '../core/types'
import type { CarLivery, Direction, DriveDef, Rect, SignalState, Vec2 } from '../core/types'
import type { Collider } from './entities'

/**
 * Driving: one car you control, the traffic you share the road with, and the signals
 * that decide when either of you may move.
 *
 * The model is deliberately NOT a car simulation. There is no grip, no drift and no
 * slip angle: the car has a heading, a signed speed along it, and a steering wheel.
 * That is because the one verb that matters here is "did you stop when the light said
 * stop", and because a road authored as tiles can only offer the car corners it was
 * built with — a full simulation would spend the player's attention on staying in a
 * lane instead of on the road.
 *
 * What IS simulated is momentum and turning, and together they are the whole feel: the
 * car takes a second to get up to speed, coasts when you lift off, needs distance to
 * stop, and — the part that makes it a car instead of a sprite on a rail — turns at a
 * RATE. A heading that jumped between four directions could only ever drive a grid. A
 * route that bends through a city and out into the woods needs a car that can be
 * steered, and a car that has to be steered is a car you are driving.
 *
 * Nothing in here allocates per frame, and nothing in here knows about React.
 */

/* -------------------------------------------------------------------------- */
/* constants                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Top speed in art pixels per second (~5.3 tiles/s). Half again the walking speed:
 * enough to feel like a journey and still let a 32px lamp post be read as a signal
 * rather than as a smear.
 */
export const CAR_MAX_SPEED = 170
export const CAR_MAX_REVERSE = 60

/** Reaching speed and being stopped by the brakes are both deliberate slow. */
const ACCEL = 150
const BRAKE = 340
/** Lift-off deceleration: the car rolls to a stop, it does not hit a wall. */
const COAST = 70

/**
 * How fast the wheel turns, in radians per second, and how little of it a slow car gets.
 *
 * 150°/s is the interesting number: at the speed limit that is a turning circle of about
 * two and a half tiles, which is wide enough that a straight road cannot be ruined by a
 * twitch and tight enough that a junction can be taken without reversing.
 *
 * Steering is a RATE and nothing else. There is no snap-to-lane, no angle quantisation in
 * the physics and no turn-per-press: hold a key and the car keeps turning for as long as
 * you hold it, exactly like the throttle and the brake do, because that is what makes a
 * bend something you drive through instead of a corner you teleport around. The sprite is
 * a 15° ladder (see `CAR_HEADINGS`) so the rotation reads as rotation rather than as a
 * series of jumps.
 */
export const CAR_TURN_RATE = (150 * Math.PI) / 180
/**
 * Below this speed the wheel is effectively slack: a car that is not moving is pointed,
 * not pirouetted. Six pixels a second is the faintest crawl, so this is as near "you can
 * always turn" as a car with a steering wheel gets without becoming a tank.
 */
const CAR_TURN_MIN_SPEED = 6
/** Full grip is reached at this speed; below it the wheel is fractionally lighter. */
const CAR_GRIP_SPEED = 70

/**
 * The heading the car was pointed at, in radians: 0 is east and it increases clockwise,
 * because the y axis points down. Kept wrapped to (-PI, PI] so `Math.atan2` results can
 * be compared against it without unwrapping anything.
 */
export function wrapAngle(angle: number): number {
  let a = angle
  while (a > Math.PI) a -= Math.PI * 2
  while (a <= -Math.PI) a += Math.PI * 2
  return a
}

/**
 * The car's collision box, smaller than its sprite on purpose.
 *
 * The body is 54 long; the box is 44. That difference is what lets a car scrape a kerb
 * without being grabbed by it: the corners of a turned car sweep wider than the car
 * itself, and a box that followed the sweep exactly would catch the kerb on every
 * steering correction. Across the car matches the art closely, because kerbs are the
 * thing that keeps you in your lane and that must not lie.
 */
export const CAR_BOX = { along: 44, across: 26 } as const

/** Signal cycle. Long enough that a red costs you a breath, not a minute. */
const GREEN = 5.4
const AMBER = 1.6
const RED = 4.4
const CYCLE = GREEN + AMBER + RED

/**
 * How far ahead traffic brakes for a red, and for the car in front of it.
 *
 * Given in pixels because that is how big a car is, and divided by TILE at the use sites
 * because traffic measures distance ALONG THE ROUTE, which is how far you would have to
 * drive to reach the thing rather than how far apart two points are on the map. On a road
 * that bends, only one of those two is the distance a driver cares about.
 */
const AI_BRAKE_PX = 78
const AI_CRUISE = 105

/** How long running a red holds you where you are. Long enough to notice. */
const VIOLATION_HOLD = 2.6

const STEP: Record<Direction, Vec2> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
}

/**
 * Screen-space step for a cardinal. Exported because the camera still needs a step for
 * the person walking, and traffic lanes are cardinals by construction.
 */
export const DIRECTION_STEP: Record<Direction, Vec2> = STEP

/** What the player asked for this frame. Flat by design: it comes from Input. */
export interface DriveCommand {
  throttle: boolean
  brake: boolean
  /**
   * The wheel, held: -1 left, 0 straight, 1 right. It rotates the car for as long as it
   * is held, which is the whole of the steering — there is no snap, no per-press nudge and
   * no auto-straightening, because a car that turns by itself when you let go is a car you
   * are not driving.
   */
  steer: number
}

/** A sprite for the renderer's depth pass. Structurally `DrawableEntity`. */
export interface DriveSprite {
  sprite: string
  x: number
  y: number
  sort?: number
}

/**
 * What a drive needs to exist: the road, where the car starts, and which end of the
 * route it started from. The spawn name is not decoration — it is what tells the drive
 * which end it is going TO, and so when to start saying "your turn is coming".
 */
export interface DriveDirectorOptions {
  def: DriveDef
  events: DriveEvents
  /** World px, centre of the car. */
  start: Vec2
  startDir: Direction
  spawn: string
}

export interface DriveEvents {
  /** The player drove past a stop line on red or amber. */
  onViolation(state: SignalState): void
}

/* -------------------------------------------------------------------------- */
/* the car                                                                    */
/* -------------------------------------------------------------------------- */

export class Car {
  /** World position of the car's CENTRE (a car has no feet). */
  readonly pos: Vec2
  /** Continuous heading in radians; see `wrapAngle`. Twelve sprites cover it. */
  heading: number
  /** Signed speed along `heading`. Negative is reverse. */
  speed = 0
  livery: CarLivery = 'you'

  constructor(start: Vec2, dir: Direction) {
    this.pos = { x: start.x, y: start.y }
    this.heading = (DIRECTION_HEADING[dir] * CAR_HEADING_STEP) % (Math.PI * 2)
  }

  /** The nearest cardinal, for everything in the game that still thinks in four. */
  get dir(): Direction {
    return cardinalForHeading(this.heading)
  }

  /** Unit vector along the heading. Screen space: positive y is down. */
  get forwardX(): number {
    return Math.cos(this.heading)
  }

  get forwardY(): number {
    return Math.sin(this.heading)
  }

  /**
   * The car's bounding box, which is the AABB of a rotated rectangle and therefore a
   * little generous on the diagonals. Fine for "is anything near the car"; the collision
   * test below does not use it.
   */
  get box(): Rect {
    const hx = (Math.abs(this.forwardX) * CAR_BOX.along + Math.abs(this.forwardY) * CAR_BOX.across) / 2
    const hy = (Math.abs(this.forwardY) * CAR_BOX.along + Math.abs(this.forwardX) * CAR_BOX.across) / 2
    return { x: this.pos.x - hx, y: this.pos.y - hy, w: hx * 2, h: hy * 2 }
  }

  /**
   * The car's leading edge on the x axis, in the direction of travel. Crossing a stop
   * line is tested against THIS, not the centre: a car whose centre has passed the line
   * has already committed, and saying so after the fact is not a rule.
   */
  frontX(): number {
    return this.pos.x + this.forwardX * (CAR_BOX.along / 2)
  }

  get spriteKey(): string {
    return carFrame(this.livery, carHeadingIndex(this.heading))
  }

  get moving(): boolean {
    return Math.abs(this.speed) > 1
  }

  /**
   * One step of driving.
   *
   * The wheel is a RATE, not a snap: hold a steering key and the car keeps turning
   * until you let go, which is what makes a bend something you drive through rather
   * than a corner you teleport around. A single tap is worth one drawn step (30°), so
   * the small correction a junction asks for costs one tap and does not need to be held.
   *
   * Turning needs the car to be rolling. A car that steers while stationary is a
   * hovering rectangle, and the fixed point that costs is the moment a driver has
   * stalled against a kerb and needs to reverse — which is why the brake goes through
   * zero into reverse and steering comes back the instant it does.
   */
  update(dt: number, cmd: DriveCommand, collide: Collider, speedScale: number): void {
    const max = CAR_MAX_SPEED * speedScale
    if (cmd.throttle) {
      this.speed += ACCEL * dt
    } else if (cmd.brake) {
      // The brake takes you through zero into reverse: three points, not two, so
      // reversing out of a kerb does not need a separate key.
      this.speed -= BRAKE * dt
    } else if (this.speed > 0) {
      this.speed = Math.max(0, this.speed - COAST * dt)
    } else if (this.speed < 0) {
      this.speed = Math.min(0, this.speed + COAST * dt)
    }
    if (this.speed > max) this.speed = max
    if (this.speed < -CAR_MAX_REVERSE * speedScale) this.speed = -CAR_MAX_REVERSE * speedScale

    // Integrate in short steps so a slow frame cannot jump a kerb. Test the
    // rotated body too: turning while touching a wall must not embed the car.
    const steps = Math.max(1, Math.ceil(Math.abs(this.speed * dt) / 3),
      Math.ceil(CAR_TURN_RATE * dt / 0.08))
    const step = dt / steps
    let moved = false
    for (let i = 0; i < steps; i++) {
      if (Math.abs(this.speed) > CAR_TURN_MIN_SPEED && cmd.steer !== 0) {
        const previous = this.heading
        const grip = 0.35 + 0.65 * Math.min(1, Math.abs(this.speed) / CAR_GRIP_SPEED)
        this.heading = wrapAngle(previous + cmd.steer * CAR_TURN_RATE * grip *
          (this.speed < 0 ? -1 : 1) * step)
        if (this.touches(collide)) this.heading = previous
      }
      const dx = this.forwardX * this.speed * step
      const dy = this.forwardY * this.speed * step
      this.pos.x += dx
      if (this.touches(collide)) this.pos.x -= dx
      else if (Math.abs(dx) > 0.0001) moved = true
      this.pos.y += dy
      if (this.touches(collide)) this.pos.y -= dy
      else if (Math.abs(dy) > 0.0001) moved = true
    }
    if (!moved && Math.abs(this.speed) > 0) this.speed = 0
  }

  /**
   * Is the car's outline in a wall?
   *
   * The four corners of the TURNED rectangle are sampled, not the car's bounding box:
   * a 44px car on a 45° heading has a 62px-wide box, and calling that box solid would
   * mean a car that cannot get within a tile of a kerb on a bend without scraping a
   * wall it is visibly nowhere near. Inset by two pixels so a near-miss slides past.
   */
  private touches(collide: Collider): boolean {
    const halfAlong = CAR_BOX.along / 2 - 2
    const halfAcross = CAR_BOX.across / 2 - 2
    const ux = this.forwardX * halfAlong
    const uy = this.forwardY * halfAlong
    const vx = -this.forwardY * halfAcross
    const vy = this.forwardX * halfAcross
    SCRATCH.w = 2
    SCRATCH.h = 2
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sy = -1; sy <= 1; sy += 2) {
        SCRATCH.x = this.pos.x + ux * sx + vx * sy - 1
        SCRATCH.y = this.pos.y + uy * sx + vy * sy - 1
        if (collide(SCRATCH)) return true
      }
    }
    // The centre too: on a narrow lane the nose can be inside a wall while every corner
    // finds its way between two solid tiles.
    SCRATCH.x = this.pos.x - 1
    SCRATCH.y = this.pos.y - 1
    if (collide(SCRATCH)) return true
    return false
  }

  /** Teleport: putting the car where a room's spawn says it starts. */
  place(pos: Vec2, dir?: Direction): void {
    this.pos.x = pos.x
    this.pos.y = pos.y
    this.speed = 0
    if (dir) this.heading = (DIRECTION_HEADING[dir] * CAR_HEADING_STEP) % (Math.PI * 2)
  }

  /** Point the car at a world point: the road itself, when a driver is not steering. */
  aimAt(x: number, y: number): void {
    this.heading = Math.atan2(y - this.pos.y, x - this.pos.x)
  }
}

/** Reused collision probe. Nothing in here allocates per frame. */
const SCRATCH: Rect = { x: 0, y: 0, w: 2, h: 2 }

/* -------------------------------------------------------------------------- */
/* one signal-controlled crossing                                             */
/* -------------------------------------------------------------------------- */

class Crossing {
  /** Sprite key changes with the aspect; the poles are entities for that reason. */
  frame: string
  state: SignalState
  /** West edge of the stripes, world px. Eastbound traffic stops here. */
  readonly eastStop: number
  /** East edge of the stripes. Westbound traffic stops here. */
  readonly westStop: number
  /**
   * Tile row of the carriageway. A signal only governs the road it stands on, and a
   * winding route passes the same column of tiles more than once.
   */
  readonly row: number
  /**
   * The stop lines as distances along the route, in tiles, low and high.
   *
   * Traffic thinks in distances along the route because the route turns; the player is
   * policed in world x because the stripes are on a stretch of road that runs east-west
   * and a stop line is a straight line in the world. Both are derived from the same two
   * tile columns, so they cannot drift.
   */
  readonly alongLow: number
  readonly alongHigh: number

  private t: number
  private forced = 0

  constructor(
    tileX: number,
    tileWidth: number,
    row: number,
    alongLow: number,
    alongHigh: number,
    phaseOffset: number,
  ) {
    this.eastStop = tileX * TILE
    this.westStop = (tileX + tileWidth) * TILE
    this.row = row
    this.alongLow = alongLow
    this.alongHigh = alongHigh
    this.t = phaseOffset
    this.state = 'green'
    this.frame = signalFrame('green')
  }

  /** The stop line for traffic travelling `sign`, as a distance along the route. */
  stopAt(sign: number): number {
    return sign > 0 ? this.alongLow : this.alongHigh
  }

  update(dt: number): void {
    if (this.forced > 0) {
      // Held green while a driver is being held for running it. Making them wait at a
      // red they are already past would be a punishment with no lesson in it.
      this.forced -= dt
      this.state = 'green'
    } else {
      this.t += dt
      const c = this.t % CYCLE
      this.state = c < GREEN ? 'green' : c < GREEN + AMBER ? 'amber' : 'red'
    }
    this.frame = signalFrame(this.state)
  }

  get mayProceed(): boolean {
    return this.state === 'green'
  }

  forceGreenFor(seconds: number): void {
    this.forced = seconds
  }
}

/* -------------------------------------------------------------------------- */
/* traffic                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * How far ahead of a car's centre its nose is, in tiles, plus a little stand-off.
 *
 * Traffic measures the world in distances ALONG THE ROUTE, because the route turns and a
 * car on it has no other kind of "in front". Every stopping rule in here is therefore
 * written as a position a car's CENTRE may not pass, and this is the number that turns a
 * stop line into one.
 */
const NOSE_TILES = (CAR_BOX.along / 2 + 3) / TILE
/** The gap a driver leaves behind whatever it has stopped behind: a car and a door's width. */
const LEAD_GAP_TILES = (CAR_BOX.along + 12) / TILE
/**
 * How far sideways two cars can be and still count as the same lane.
 *
 * A lane is 34px from the centre line and a car is 26 across, so two cars in adjacent
 * lanes are 68px apart and a car in its own lane is 0px away. Anything under a tile and a
 * half is "in my way", which catches the driver who has drifted across the middle without
 * making a car in the opposite lane stop for one that is merely passing.
 */
const LANE_TOLERANCE_PX = TILE * 1.6
/** A player doing less than this is an obstacle; a player doing more is traffic. */
const PLAYER_OBSTACLE_SPEED = 24
/**
 * Where an AI car's centre may not pass when the player's car is stopped in front of it:
 * the player's own nose, a door's width, and this car's nose.
 */
const PLAYER_LEAD_TILES = (CAR_BOX.along / 2 + 12) / TILE + NOSE_TILES

/** Half the width and height of a car's turned box, written into `out` rather than returned. */
function carHalfExtents(heading: number, out: { x: number; y: number }): void {
  const ux = Math.abs(Math.cos(heading)) * (CAR_BOX.along / 2)
  const uy = Math.abs(Math.sin(heading)) * (CAR_BOX.along / 2)
  const vx = Math.abs(Math.sin(heading)) * (CAR_BOX.across / 2)
  const vy = Math.abs(Math.cos(heading)) * (CAR_BOX.across / 2)
  out.x = ux + vx
  out.y = uy + vy
}

/** Reused for every overlap test in here. Nothing in the drive loop allocates. */
const EXTENTS = { x: 0, y: 0 }
const DIR_EXTENTS = { x: 0, y: 0 }

/** Do two axis-aligned boxes overlap? */
function boxesOverlap(
  ax: number, ay: number, ahx: number, ahy: number,
  bx: number, by: number, bhx: number, bhy: number,
): boolean {
  return ax - ahx < bx + bhx && ax + ahx > bx - bhx && ay - ahy < by + bhy && ay + ahy > by - bhy
}

/**
 * Is this car, at this position and heading, on top of the player's car?
 *
 * The generous AABB of a turned rectangle rather than a true oriented test, because the
 * question is "may this car be here at all" and the answer to a generous test is only ever
 * "not quite", which is the safe direction to be wrong in.
 */
function overlapsPlayer(x: number, y: number, heading: number, plan: TrafficPlan): boolean {
  carHalfExtents(heading, EXTENTS)
  return boxesOverlap(x, y, EXTENTS.x, EXTENTS.y, plan.playerX, plan.playerY, plan.playerHalfX, plan.playerHalfY)
}

/**
 * An AI car: a place along the route, and which way along it it is going.
 *
 * Traffic is driven along the SAME polyline the map was painted from, which is the one
 * design decision that makes a winding road possible: an AI car with a lane row and a
 * direction can only ever drive in a straight line, so the moment the road turned a
 * corner the fleet would drive off it. Here a car cannot leave the road without leaving
 * the model.
 *
 * A car on a rail still has to obey two rules that are not about the rail at all, and both
 * of them are about the player: it must stop at a red light, and it must never be anywhere
 * the player's car already is. Neither survives being approximated by "slow down", because
 * slowing down is a velocity and these are positions — a car at 105px/s covers under two
 * pixels a frame and can be told to stop forty frames before it arrives, and then arrive
 * anyway. So every rule here ends in a CLAMP on the car's distance along the route: a
 * position it may not pass, applied after it has moved. Frame rate cannot defeat a clamp,
 * and a fleet that phases through the driver at a yellow light is the one bug in this game
 * that no amount of forgiveness hides.
 */
class AiCar {
  readonly pos: Vec2
  /** Distance along the route, in tiles. */
  private at: number
  /** +1 forwards along the route, -1 against it. */
  private readonly sign: number
  /** How far to this driver's right the lane sits, in px. */
  private readonly offset: number
  readonly livery: CarLivery
  /** Radians, updated with the road: the fleet's collision box follows it. */
  heading = 0
  speed = 0
  frame: string
  /** Set false to park a car out of the fleet without resizing the arrays. */
  active = true
  /**
   * The lane this car drives in, as a SIGNED distance to the right of the route's own
   * direction.
   *
   * The authored `offset` is the driver's right, which is the opposite side of the road for
   * a car going the other way, so the two conventions have to be reconciled somewhere. This
   * is somewhere, and every "is that car in my lane" question is asked in these units.
   * Getting the sign wrong here is what let a westbound saloon decide the player was in a
   * different lane — and drive straight through them at a yellow light.
   */
  readonly laneRight: number

  constructor(at: number, sign: number, offset: number, livery: CarLivery) {
    this.at = at
    this.sign = sign
    this.offset = offset
    this.laneRight = offset * sign
    this.livery = livery
    this.pos = { x: 0, y: 0 }
    this.heading = sign > 0 ? 0 : Math.PI
    this.frame = carFrame(livery, carHeadingIndex(this.heading))
  }

  get along(): number {
    return this.at
  }

  /** Which way this car travels along the route. */
  get direction(): number {
    return this.sign
  }

  /** Is `limit` further along this car's line of travel than `from`? */
  private ahead(limit: number, from: number): boolean {
    return this.sign > 0 ? limit > from : limit < from
  }

  /** How far this car needs to come to a halt, in tiles of route. */
  private stoppingDistance(): number {
    return (this.speed * this.speed) / (2 * BRAKE) / TILE + 0.2
  }

  update(dt: number, plan: TrafficPlan): void {
    if (!this.active) return
    const from = this.at
    let target = AI_CRUISE
    // The tightest position this car may not pass this step. Null means the road is clear.
    let limit: number | null = null
    const consider = (candidate: number): void => {
      if (!this.ahead(candidate, from)) return
      if (limit === null) limit = candidate
      else if (this.sign > 0) limit = Math.min(limit, candidate)
      else limit = Math.max(limit, candidate)
      if ((candidate - from) * this.sign - AI_BRAKE_PX / TILE < this.stoppingDistance()) target = 0
    }

    // 1. Signals. A crossing governs the stretch of road it stands on, so it is only worth
    //    a brake if its stop line is AHEAD along this car's own line of travel: on a route
    //    that folds back on itself, measuring "ahead" along the road is what makes a
    //    crossing on the far side of a corner correctly invisible.
    for (const crossing of plan.crossings) {
      if (crossing.mayProceed) continue
      consider(crossing.stopAt(this.sign) - NOSE_TILES * this.sign)
    }

    // 2. The car in front of this one, in this lane. There is no overtaking here — lanes
    //    are rails — so anything in the lane ahead is a car to queue behind.
    for (const other of plan.others) {
      if (other === this || !other.active || other.laneRight !== this.laneRight) continue
      if ((other.at - from) * this.sign <= 0) continue
      consider(other.at - LEAD_GAP_TILES * this.sign)
    }

    // 3. The player's car. It is in the way if it is ahead of this car and near enough its
    //    lane that the two boxes would touch, which is a question about the WORLD rather
    //    than about lanes: a driver who has drifted across the centre line is in everyone's
    //    lane, and a driver in the opposite lane is not in anyone's.
    const forwardX = Math.cos(this.heading)
    const forwardY = Math.sin(this.heading)
    const along = (plan.playerX - this.pos.x) * forwardX + (plan.playerY - this.pos.y) * forwardY
    const across = -(plan.playerX - this.pos.x) * forwardY + (plan.playerY - this.pos.y) * forwardX
    if (along > 0 && Math.abs(across) < LANE_TOLERANCE_PX) {
      if (Math.abs(plan.playerSpeed) < PLAYER_OBSTACLE_SPEED) {
        // Stopped or crawling: an obstacle, and one to queue behind rather than around.
        consider(plan.playerAlong - PLAYER_LEAD_TILES * this.sign)
      } else if (along < AI_BRAKE_PX + CAR_BOX.along) {
        // Moving away: traffic. Lift off, and let it go.
        target = 0
      }
    }

    // Momentum, then movement, then the rules that are about positions rather than speed.
    if (this.speed < target) this.speed = Math.min(target, this.speed + ACCEL * dt)
    else if (this.speed > target) this.speed = Math.max(target, this.speed - BRAKE * dt)

    const travelled = (this.sign * this.speed * dt) / TILE
    let at = from + travelled
    if (limit !== null) at = this.sign > 0 ? Math.min(at, limit) : Math.max(at, limit)

    // The last line, and the one that matters: everything above is about what a driver can
    // see, and this is about what is TRUE. A car caught out by a frame spike, by a room
    // that was entered mid-journey, or by a player who reversed into it goes back to where
    // it was rather than through the driver's car.
    if (at !== from) {
      const probe = pointAt(plan.route, at)
      const nx = -Math.sin(probe.dir) * this.offset * this.sign
      const ny = Math.cos(probe.dir) * this.offset * this.sign
      if (
        overlapsPlayer(
          probe.x * TILE + TILE / 2 + nx,
          probe.y * TILE + TILE / 2 + ny,
          probe.dir + (this.sign < 0 ? Math.PI : 0),
          plan,
        )
      ) {
        at = from
        this.speed = 0
      }
    }

    this.at = at
    // The route is a journey with two ends, not a loop: a car that reaches one goes back
    // to the other, which reads as traffic arriving from out of town rather than as a
    // car that has learned to drive through a hedge.
    if (this.at < 0) this.at = plan.length
    else if (this.at > plan.length) this.at = 0

    const here = pointAt(plan.route, this.at)
    // Sideways from the centre line, on the driver's right — which is the opposite side
    // of the road for traffic going the other way, so the two directions get two lanes
    // rather than one collision.
    const nx = -Math.sin(here.dir) * this.offset * this.sign
    const ny = Math.cos(here.dir) * this.offset * this.sign
    this.pos.x = here.x * TILE + TILE / 2 + nx
    this.pos.y = here.y * TILE + TILE / 2 + ny
    this.heading = here.dir + (this.sign < 0 ? Math.PI : 0)
    this.frame = carFrame(this.livery, carHeadingIndex(this.heading))
  }
}

/** What a traffic car needs about the world this frame. Built once per frame by the director. */
interface TrafficPlan {
  route: readonly RouteSample[]
  /** Route length in tiles. */
  length: number
  crossings: readonly Crossing[]
  others: readonly AiCar[]
  /** The player's car, projected onto the route: how far along, and how far to its right. */
  playerAlong: number
  playerOffset: number
  /** The player's car in the world, because "in my way" is a question about boxes. */
  playerX: number
  playerY: number
  playerHalfX: number
  playerHalfY: number
  /** Signed speed along the player's own heading: is it an obstacle or is it traffic? */
  playerSpeed: number
}

/* -------------------------------------------------------------------------- */
/* the drive                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Owns everything about a drivable room. `GameWorld` asks it to step the world and
 * to hand back sprites; it does not know the story exists.
 */
export class DriveDirector {
  readonly car: Car
  /**
   * Poles, then traffic — the ROAD's sprites. The car you are in is NOT in here:
   * `GameWorld` owns every body it draws, which is what lets the same parked car be
   * drawn beside you on foot and be the thing you are sitting in a frame later.
   */
  readonly sprites: DriveSprite[] = []

  private readonly crossings: Crossing[] = []
  private readonly traffic: AiCar[] = []
  /** Poles are entities: a lamp that changes colour cannot be a baked tile. */
  private readonly poles: Array<{ x: number; y: number; crossing: number }> = []
  /** Per-crossing front-x of the player's car, for the crossing test. */
  private readonly lastFront: number[] = []
  private hold = 0

  private readonly def: DriveDef
  private readonly events: DriveEvents

  constructor(options: DriveDirectorOptions) {
    const { def, events, start, startDir, spawn } = options
    this.def = def
    this.events = events
    this.car = new Car(start, startDir)

    // Where this drive is going. A route is driven in both directions, so the finish is
    // whichever end the player did NOT just come from; a drive from a spawn nobody named
    // simply has no finish, and the objective falls back to pointing at the road.
    const destination = def.destinations.find((end) => end.from === spawn)
    if (destination) {
      this.finish = { x: destination.x * TILE, y: destination.y * TILE }
    }

    def.crossings.forEach((spawn, index) => {
      // The stripes are two columns wide. Both stop lines are projected onto the route so
      // traffic can be asked which one belongs to it, and the row is carried along for the
      // player's own test.
      const low = projectRoute(def.route, spawn.x, spawn.row).at
      const high = projectRoute(def.route, spawn.x + 2, spawn.row).at
      this.crossings.push(
        new Crossing(
          spawn.x,
          2,
          spawn.row,
          Math.min(low, high),
          Math.max(low, high),
          spawn.phaseOffset ?? 0,
        ),
      )
      this.lastFront.push(0)
      for (const pole of spawn.poles) {
        this.poles.push({
          x: pole.x * TILE + TILE / 2,
          y: pole.y * TILE + TILE - 2,
          crossing: index,
        })
      }
    })

    for (const lane of def.lanes) {
      const from = projectRoute(def.route, lane.from.x, lane.from.y).at
      const to = projectRoute(def.route, lane.to.x, lane.to.y).at
      const sign = to >= from ? 1 : -1
      const span = Math.abs(to - from)
      for (let i = 0; i < lane.cars; i++) {
        const livery = def.liveries[i % def.liveries.length] ?? 'traffic4'
        // Spread the fleet along its stretch rather than bunching it at the start, so a
        // lane reads as traffic and not as a queue that happens to be moving.
        const at = sign > 0 ? from + (span * (i + 0.3)) / lane.cars : from - (span * (i + 0.3)) / lane.cars
        this.traffic.push(new AiCar(at, sign, lane.offset, livery))
      }
    }

    this.rebuildSprites()
  }

  /**
   * The point this drive is going to, in world px, or null if the spawn didn't say.
   * Kept as a single point rather than recomputed from the destination list every frame.
   */
  private readonly finish: Vec2 | null = null

  /**
   * Close enough to the end of the drive that the player should be looking for the turn.
   *
   * Measured as the distance to the destination rather than along the route, because what
   * the player is being told is "somewhere near here, on your side, is the place": a route
   * that bends twice before the end would otherwise say "nearly there" a whole street too
   * early or too late depending on which way the geometry happened to run.
   */
  get nearlyHome(): boolean {
    if (!this.finish) return false
    const dx = this.car.pos.x - this.finish.x
    const dy = this.car.pos.y - this.finish.y
    return Math.hypot(dx, dy) < TILE * 9
  }

  /** Seconds the car is still being held for running a light, 0 if free. */
  get heldFor(): number {
    return this.hold
  }

  /**
   * Distance in px to a red that governs the player, or -1. The objective line uses
   * this to say "red ahead, brake" instead of letting the light be a surprise.
   */
  redAhead(): number {
    if (this.hold > 0) return -1
    const forward = this.car.forwardX
    if (Math.abs(forward) < 0.4) return -1
    const front = this.car.frontX()
    let best = -1
    for (const crossing of this.crossings) {
      if (!this.carSharesRoadWith(crossing)) continue
      const line = forward > 0 ? crossing.eastStop : crossing.westStop
      const gap = (line - front) * forward
      if (gap <= 0 || gap > TILE * 7) continue
      if (crossing.mayProceed) continue
      if (best < 0 || gap < best) best = gap
    }
    return best
  }

  /**
   * Is the car on the piece of road this crossing governs?
   *
   * A route that folds back under itself puts two carriageways on the same columns of
   * tiles, so distance along the road is the only honest test of whether a signal is
   * yours. Two tiles of slack either way, because a car changing lanes is still on the
   * same road, and a signal that blinks off as you drift across the centre line would be
   * a worse lie than one that keeps governing you while you do it.
   */
  private carSharesRoadWith(crossing: Crossing): boolean {
    const project = projectRoute(this.def.route, this.car.pos.x / TILE, this.car.pos.y / TILE)
    const line = projectRoute(this.def.route, crossing.eastStop / TILE, crossing.row).at
    return Math.abs(project.at - line) < 3
  }

  /**
   * Step the drive.
   *
   * `speedScale` is how reduced motion gets honoured without removing the scene: the
   * road, the signals and the traffic all stay, the car is simply slower, so nobody
   * is denied the drive and nobody has to watch a fast-scrolling road.
   */
  update(dt: number, cmd: DriveCommand, collide: Collider, speedScale: number): void {
    for (const crossing of this.crossings) crossing.update(dt)

    if (this.hold > 0) {
      this.hold -= dt
      // Being held means being stopped, whatever the throttle key is doing.
      this.car.speed = 0
    } else {
      this.car.update(dt, cmd, collide, speedScale)
    }

    this.checkStopLines()

    // One projection of the player onto the route per frame, shared by every traffic car.
    const player = projectRoute(this.def.route, this.car.pos.x / TILE, this.car.pos.y / TILE)
    carHalfExtents(this.car.heading, DIR_EXTENTS)
    const plan = this.plan
    plan.route = this.def.route
    plan.length = routeLength(this.def.route)
    plan.crossings = this.crossings
    plan.others = this.traffic
    plan.playerAlong = player.at
    plan.playerOffset = player.offset
    plan.playerX = this.car.pos.x
    plan.playerY = this.car.pos.y
    plan.playerHalfX = DIR_EXTENTS.x
    plan.playerHalfY = DIR_EXTENTS.y
    plan.playerSpeed = this.car.speed
    for (const car of this.traffic) car.update(dt, plan)

    this.syncSprites()
  }

  /** Reused every frame: traffic reads it, nothing keeps it. */
  private readonly plan: TrafficPlan = {
    route: [],
    length: 0,
    crossings: [],
    others: [],
    playerAlong: 0,
    playerOffset: 0,
    playerX: 0,
    playerY: 0,
    playerHalfX: 0,
    playerHalfY: 0,
    playerSpeed: 0,
  }

  /**
   * Did the player just cross a stop line they should have stopped at?
   *
   * Tested on the leading edge between frames, so the answer is the same whether the
   * car moved 2px or 20 this tick. Only the player is policed: the AI stops on its
   * own, and an oncoming car running a red would be a collision, not a lesson.
   */
  private checkStopLines(): void {
    this.crossings.forEach((crossing, index) => {
      const forward = this.car.forwardX
      const line = forward > 0 ? crossing.eastStop : crossing.westStop
      const front = this.car.frontX()
      const last = this.lastFront[index] ?? front

      const crossed =
        forward > 0 ? last <= line && front > line : forward < 0 ? last >= line && front < line : false

      if (crossed && !crossing.mayProceed && this.hold <= 0 && this.carSharesRoadWith(crossing)) {
        this.hold = VIOLATION_HOLD
        crossing.forceGreenFor(VIOLATION_HOLD + 1.4)
        this.events.onViolation(crossing.state)
      }
      this.lastFront[index] = front
    })
  }

  /**
   * Would the fleet stop this box?
   *
   * Only the cars you are driving INTO: the ones ahead of you and going where you are
   * going. Two omissions, and both are deliberate:
   *
   *  - ONCOMING traffic does not block you. A two-way street with no central reservation
   *    means your box and an oncoming car's box overlap whenever you drift across the
   *    middle, and a solid overlap there is a car at rest inside your bonnet — bricked in,
   *    with no way out, in the middle of the road. An oncoming car you clip is a scrape you
   *    drive away from; that is a smaller lie than being stranded.
   *  - A car you are ALREADY inside does not block you either, for the same reason.
   *
   * Everything else is solid, because driving through a hired saloon because it happens to
   * be drawn by the road rather than baked into it is the kind of hole a player finds in
   * ten seconds and never trusts again.
   */
  blocksPlayer(box: Rect): boolean {
    const forwardX = this.car.forwardX
    const forwardY = this.car.forwardY
    for (const car of this.traffic) {
      if (!car.active) continue
      const dx = car.pos.x - this.car.pos.x
      const dy = car.pos.y - this.car.pos.y
      if (dx * forwardX + dy * forwardY <= 0) continue // behind you: not yours to hit
      if (Math.cos(car.heading - this.car.heading) < 0.3) continue // oncoming: a scrape, not a wall
      if (dx * dx + dy * dy < 900) continue // already inside it: get out, don't be bricked in
      carHalfExtents(car.heading, EXTENTS)
      if (boxesOverlap(box.x + box.w / 2, box.y + box.h / 2, box.w / 2, box.h / 2, car.pos.x, car.pos.y, EXTENTS.x, EXTENTS.y)) {
        return true
      }
    }
    return false
  }

  /** Called on entry and on getting out, so the car is never left in a wall. */
  placeCar(pos: Vec2, dir: Direction): void {
    this.car.place(pos, dir)
    this.hold = 0
    this.crossings.forEach((_, index) => {
      this.lastFront[index] = this.car.frontX()
    })
  }

  /** Sized once: every slot exists for the life of the room and is never reallocated. */
  private rebuildSprites(): void {
    this.sprites.length = 0
    for (const pole of this.poles) {
      this.sprites.push({ sprite: signalFrame('green'), x: pole.x, y: pole.y, sort: 2 })
    }
    for (const car of this.traffic) {
      this.sprites.push({ sprite: car.frame, x: car.pos.x, y: car.pos.y + CAR_HALF, sort: 3 })
    }
  }

  /** Refresh keys and positions in the pooled list. Allocates nothing. */
  private syncSprites(): void {
    for (let i = 0; i < this.poles.length; i++) {
      const sprite = this.sprites[i]
      const pole = this.poles[i]
      if (!sprite || !pole) continue
      const crossing = this.crossings[pole.crossing]
      if (crossing) sprite.sprite = crossing.frame
    }
    const offset = this.poles.length
    for (let i = 0; i < this.traffic.length; i++) {
      const sprite = this.sprites[offset + i]
      const car = this.traffic[i]
      if (!sprite || !car) continue
      sprite.sprite = car.frame
      sprite.x = car.pos.x
      sprite.y = car.pos.y + CAR_HALF
    }
  }
}
