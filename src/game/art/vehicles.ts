import { SpriteBuffer } from './SpriteBuffer'
import type { ColorSlot } from './palette'
import { CAR_FRAME, CAR_HEADINGS, TILE } from '../core/types'
import type { CarLivery, Direction, SignalState } from '../core/types'
import { carFrame, signalFrame } from '../core/types'
import { autoOutline, fillRect, strokeRect } from './primitives'

/**
 * Cars and traffic signals.
 *
 * ONE drawing of a car serves every heading and every livery, which is the only way a
 * six-livery, twelve-heading fleet fits in one module without drifting. The car is
 * authored FLAT, pointing east, in CANONICAL coordinates — `a` along the direction of
 * travel (0 = rear, 63 = front), `c` across it — and then TURNED, once per heading, at
 * build time.
 *
 * Turning is done the way pixel art is turned, not the way a photo is: the flat car is
 * magnified, rotated by nearest sampling, then reduced by majority vote. The result
 * snaps between drawn angles instead of being resampled into a smear, which is what
 * every good top-down car game has always looked like and what `image-smoothing: off`
 * is asking for.
 *
 * The bevel, deliberately, is NOT part of the flat drawing: it is applied in screen
 * space to whatever silhouette the rotation produced, so the body is lit from the
 * top-left at every heading like every other thing in the game. A car lit from its own
 * rear-left would look like a different game.
 *
 * Everything is drawn from directly above, because that is what the camera is: the
 * roof is the brightest shape, the glass is the darkest, and no headlight or tail
 * light claims more than four pixels.
 */

const F = CAR_FRAME // 64: a car is 1.75 tiles long, so it fits a two-tile lane

/**
 * Supersampling factor for turning the sprite. Three is the smallest factor that puts
 * enough intermediate edge positions through the rotation to keep a 15° step from
 * looking like a staircase; four costs a third more build time to look a little nicer
 * in a sprite the size of a thumbnail.
 */
const TURN_SAMPLES = 3

interface Livery {
  body: ColorSlot
  lit: ColorSlot
  deep: ColorSlot
}

/** Paint jobs. The player's car uses the `you` accent: least saturated of the lot. */
const LIVERIES: Record<CarLivery, Livery> = {
  you: { body: 'you', lit: 'youLit', deep: 'youDeep' },
  traffic1: { body: 'devon', lit: 'devonLit', deep: 'devonDeep' },
  traffic2: { body: 'alvarez', lit: 'alvarezLit', deep: 'alvarezDeep' },
  traffic3: { body: 'maya', lit: 'mayaLit', deep: 'mayaDeep' },
  traffic4: { body: 'metal', lit: 'metalLit', deep: 'metalDeep' },
}

/**
 * A band in canonical coordinates -> a rect in the flat, east-facing sprite.
 *
 * `a` runs rear->front, `c` runs across, and `s` is the supersampling factor, so the
 * same handful of numbers draws the car crisp at 1x for play and fat at 3x for turning.
 * The car is authored pointing EAST because that is what "canonical" means here: the
 * windscreen is written once and always ends up at the front, whatever heading the
 * frame is finally turned to.
 */
function band(
  a0: number,
  a1: number,
  c0: number,
  c1: number,
  s: number,
): { x: number; y: number; w: number; h: number } {
  const along0 = Math.min(a0, a1)
  const along1 = Math.max(a0, a1)
  const across0 = Math.min(c0, c1)
  const across1 = Math.max(c0, c1)
  return {
    x: along0 * s,
    y: across0 * s,
    w: (along1 - along0) * s,
    h: (across1 - across0) * s,
  }
}

function fill(b: SpriteBuffer, slot: ColorSlot, ...coords: number[]): void {
  const r = band(coords[0]!, coords[1]!, coords[2]!, coords[3]!, b.width / F)
  fillRect(b, r.x, r.y, r.w, r.h, slot)
}

/**
 * Body extents in canonical space: 54 long, 26 wide, parked in the middle.
 *
 * Two pixels shorter and narrower than the parked-car PROP (56x28) on purpose: a
 * rectangle that size, turned 30°, needs more than 64 pixels of frame once its outline
 * is counted, and a car with its nose clipped off is worse than a car a hair smaller
 * than the one you got out of.
 */
const BODY = { a0: 5, a1: 59, c0: 19, c1: 45 } as const

/**
 * The car, flat: pointing east, no bevel, no outline.
 *
 * Everything that belongs to the CAR is here (paint, wheels, glass, mirrors, lamps),
 * because all of it has to turn with the car. Everything that belongs to the LIGHT IN
 * THE SCENE is deliberately not here — that is applied after turning, in screen space.
 */
function drawFlatCar(b: SpriteBuffer, paint: Livery): void {
  const s = b.width / F
  const box = band(BODY.a0, BODY.a1, BODY.c0, BODY.c1, s)
  fillRect(b, box.x, box.y, box.w, box.h, paint.body)

  // Corner cuts. A plain rectangle reads as a crate; four clipped pixels make it a
  // shape that could have been designed.
  for (const [cx, cy] of [
    [box.x, box.y],
    [box.x + box.w - s, box.y],
    [box.x, box.y + box.h - s],
    [box.x + box.w - s, box.y + box.h - s],
  ] as const) {
    fillRect(b, cx, cy, s, s, null)
  }

  // Wheels: outside the body line, ahead of and behind the axle.
  fill(b, 'rubberDeep', 13, 21, 17, 20)
  fill(b, 'rubberDeep', 13, 21, 44, 47)
  fill(b, 'rubberDeep', 43, 51, 17, 20)
  fill(b, 'rubberDeep', 43, 51, 44, 47)

  // Mirrors: nubs at the front corners of the greenhouse.
  fill(b, 'metalShade', 43, 45, 17, 18)
  fill(b, 'metalShade', 43, 45, 46, 47)

  // Roof: the biggest lit plane from above, so it is a step brighter than the body.
  fill(b, paint.lit, 24, 42, 23, 41)
  fill(b, paint.body, 26, 40, 25, 39)

  // Glass. Windscreen ahead of the roof, rear screen behind it, both near-black so
  // the interior never competes with a real screen in the scene.
  fill(b, 'glass', 42, 47, 23, 41)
  fill(b, 'glassLit', 42, 47, 23, 24)
  fill(b, 'glass', 18, 23, 23, 41)
  fill(b, 'glass', 18, 23, 40, 41)

  // Bonnet and boot creases: one line each, so the roof reads as a separate panel.
  fill(b, paint.deep, 48, 49, 25, 39)
  fill(b, paint.deep, 16, 17, 25, 39)

  // Headlights ahead, tail lights behind. Kept in the flat drawing because they are
  // fitted to the car: a headlight that stayed on the east side of a westbound car
  // would be the funniest bug in the game, and wrong.
  fill(b, 'warnLit', 57, 59, 22, 26)
  fill(b, 'warnLit', 57, 59, 38, 42)
  fill(b, 'warn', 55, 56, 23, 25)
  fill(b, 'warn', 55, 56, 39, 41)
  fill(b, 'danger', 5, 7, 21, 25)
  fill(b, 'danger', 5, 7, 39, 43)
}

/**
 * Light the turned silhouette from the top-left, in screen space.
 *
 * The rule of this whole game is that the sky is up and to the left, so the bevel has
 * to be applied AFTER the car has been turned: a car lit from its own rear-left would
 * look like a different game. A pixel whose neighbour is sky above or to the left is a
 * top edge; below or to the right, a bottom edge.
 */
function bevelSilhouette(b: SpriteBuffer, paint: Livery): void {
  for (let y = 0; y < b.height; y++) {
    for (let x = 0; x < b.width; x++) {
      const pixel = b.get(x, y)
      if (pixel === null) continue
      if (b.isTransparent(x, y - 1) || b.isTransparent(x - 1, y)) b.set(x, y, paint.lit)
      else if (b.isTransparent(x, y + 1) || b.isTransparent(x + 1, y)) b.set(x, y, paint.deep)
    }
  }
}

/**
 * The flat car, turned `steps` × 15° clockwise, at native size.
 *
 * Magnify, rotate by nearest neighbour, reduce by majority vote: that order is what
 * makes the result read as pixel art. Rotating the native sprite directly would leave
 * every diagonal a staircase, and rotating with blending would smear it.
 */
function turnCar(flat: SpriteBuffer, steps: number): SpriteBuffer {
  const s = TURN_SAMPLES
  const big = F * s
  const scaled = new SpriteBuffer(big, big)
  for (let y = 0; y < big; y++) {
    for (let x = 0; x < big; x++) {
      scaled.set(x, y, flat.get(Math.floor(x / s), Math.floor(y / s)))
    }
  }

  const centre = (big - 1) / 2
  const theta = (steps * Math.PI * 2) / CAR_HEADINGS
  const cos = Math.cos(theta)
  const sin = Math.sin(theta)
  const turned = new SpriteBuffer(big, big)
  for (let y = 0; y < big; y++) {
    for (let x = 0; x < big; x++) {
      const dx = x - centre
      const dy = y - centre
      turned.set(x, y, scaled.get(Math.round(centre + dx * cos + dy * sin), Math.round(centre - dx * sin + dy * cos)))
    }
  }

  const out = new SpriteBuffer(F, F)
  const votes = new Map<ColorSlot, number>()
  for (let y = 0; y < F; y++) {
    for (let x = 0; x < F; x++) {
      votes.clear()
      let best: ColorSlot | null = null
      let bestCount = 0
      for (let oy = 0; oy < s; oy++) {
        for (let ox = 0; ox < s; ox++) {
          const pixel = turned.get(x * s + ox, y * s + oy)
          if (pixel === null) continue
          const count = (votes.get(pixel) ?? 0) + 1
          votes.set(pixel, count)
          if (count > bestCount) {
            best = pixel
            bestCount = count
          }
        }
      }
      out.set(x, y, best)
    }
  }
  return out
}

/** One car, one heading (0 = east, clockwise), one livery. 64x64, centred, outlined. */
export function drawCar(heading: number, livery: CarLivery): SpriteBuffer {
  const paint = LIVERIES[livery]
  const flat = new SpriteBuffer(F, F)
  drawFlatCar(flat, paint)
  const turned = turnCar(flat, ((heading % CAR_HEADINGS) + CAR_HEADINGS) % CAR_HEADINGS)
  bevelSilhouette(turned, paint)
  autoOutline(turned)
  return turned
}

/**
 * The parked car, flat: pointing east, 64x32, no bevel and no outline.
 *
 * A prop, so its sprite is `meta.w * TILE` by `meta.visualH * TILE` and the renderer's
 * bottom-anchoring is exact. Same body dimensions as the driven car (56x28), which is
 * what lets you get out of one and into the other without the street noticing the
 * difference.
 *
 * Everything is drawn pointing EAST because that is what canonical means here, and it is
 * turned afterwards by `drawParkedCar` — the same order the driven car uses, for the
 * same reason: the light comes from the top-left of the SCREEN, and a car painted with
 * its own highlight then mirrored ends up lit from below-right, which is the fastest way
 * to make a parked car look like a different game.
 */
function parkedCarFlat(livery: CarLivery): SpriteBuffer {
  const paint = LIVERIES[livery]
  const b = new SpriteBuffer(64, 32)
  const box = { x: (b.width - 56) / 2, y: (b.height - 28) / 2 }
  fillRect(b, box.x, box.y, 56, 28, paint.body)
  // Corner cuts, so it is not a crate. The bevel supplies the light afterwards.
  for (const [cx, cy] of [
    [box.x, box.y],
    [box.x + 55, box.y],
    [box.x, box.y + 27],
    [box.x + 55, box.y + 27],
  ] as const) {
    b.set(cx, cy, null)
  }

  // Wheels: outside the body line, ahead of and behind the axles.
  fillRect(b, box.x + 13, box.y - 2, 8, 3, 'rubberDeep')
  fillRect(b, box.x + 43, box.y - 2, 8, 3, 'rubberDeep')
  fillRect(b, box.x + 13, box.y + 27, 8, 3, 'rubberDeep')
  fillRect(b, box.x + 43, box.y + 27, 8, 3, 'rubberDeep')

  fillRect(b, box.x + 24, box.y + 5, 18, 18, paint.lit) // roof
  fillRect(b, box.x + 26, box.y + 7, 14, 14, paint.body)
  fillRect(b, box.x + 42, box.y + 5, 5, 18, 'glass') // windscreen, front is east
  fillRect(b, box.x + 46, box.y + 6, 1, 16, 'glassLit')
  fillRect(b, box.x + 18, box.y + 5, 5, 18, 'glass') // rear screen
  fillRect(b, box.x + 52, box.y + 4, 2, 4, 'warnLit') // headlights
  fillRect(b, box.x + 52, box.y + 20, 2, 4, 'warnLit')
  fillRect(b, box.x + 2, box.y + 4, 2, 4, 'danger') // tail lights
  fillRect(b, box.x + 2, box.y + 20, 2, 4, 'danger')
  return b
}

/** Mirror horizontally: east becomes west. */
function flipX(b: SpriteBuffer): SpriteBuffer {
  const out = new SpriteBuffer(b.width, b.height)
  for (let y = 0; y < b.height; y++) {
    for (let x = 0; x < b.width; x++) out.set(x, y, b.get(b.width - 1 - x, y))
  }
  return out
}

/** Mirror vertically: south becomes north. */
function flipY(b: SpriteBuffer): SpriteBuffer {
  const out = new SpriteBuffer(b.width, b.height)
  for (let y = 0; y < b.height; y++) {
    for (let x = 0; x < b.width; x++) out.set(x, y, b.get(x, b.height - 1 - y))
  }
  return out
}

/** Swap the axes. An east-facing 64x32 car becomes a south-facing 32x64 one. */
function transpose(b: SpriteBuffer): SpriteBuffer {
  const out = new SpriteBuffer(b.height, b.width)
  for (let y = 0; y < b.height; y++) {
    for (let x = 0; x < b.width; x++) out.set(y, x, b.get(x, y))
  }
  return out
}

/**
 * The parked car, turned to face `facing` and lit from the top-left of the screen.
 *
 * A parked car points the way the kerb beside it runs, which means one prop key has to
 * draw it pointing east, one west, one north and one south — and a car drawn with its
 * tail lights at the front of a north-facing buffer is the kind of wrong that players
 * notice without being able to say why. The transform is exact (a reflection or a
 * transposition of one drawing), so all four orientations are the same car.
 */
export function drawParkedCar(b: SpriteBuffer, facing: Direction, livery: CarLivery): void {
  const flat = parkedCarFlat(livery)
  const turned =
    facing === 'right' ? flat : facing === 'left' ? flipX(flat) : facing === 'down' ? transpose(flat) : flipY(transpose(flat))
  // Sizes are asserted by PROP_META at build time; write into whatever the caller made.
  for (let y = 0; y < b.height; y++) {
    for (let x = 0; x < b.width; x++) b.set(x, y, turned.get(x, y) ?? null)
  }
  bevelSilhouette(b, LIVERIES[livery])
  autoOutline(b)
}

/** A street lamp. The warm rim is the only honest light source on the street. */
export function drawStreetlight(b: SpriteBuffer): void {
  const cx = Math.floor(b.width / 2)
  const floor = b.height // the footprint's bottom row: everything stands on this
  fillRect(b, cx - 2, 24, 5, floor - 10, 'metalShade') // pole
  fillRect(b, cx - 2, 24, 1, floor - 10, 'metalLit')
  fillRect(b, cx - 6, floor - 6, 13, 5, 'metalDeep') // base collar
  fillRect(b, cx - 6, floor - 6, 13, 1, 'metal')

  // The arm reaches out over the kerb, then the head hangs off the end of it.
  fillRect(b, cx - 2, 22, 12, 3, 'metalShade')
  fillRect(b, cx - 2, 22, 12, 1, 'metalLit')
  fillRect(b, cx + 7, 25, 4, 6, 'metalShade')
  fillRect(b, cx + 7, 25, 1, 6, 'metalLit')

  const head = { x: cx + 4, y: 30 }
  fillRect(b, head.x, head.y, 10, 5, 'metalDeep')
  fillRect(b, head.x + 1, head.y + 4, 8, 2, 'warnLit') // the lit underside
  fillRect(b, head.x + 2, head.y + 5, 6, 1, 'warn')
  // Spill on the pavement below: sparse, so it reads as glow and not as a decal.
  for (let py = floor - 12; py < floor - 6; py++) {
    for (let px = head.x - 4; px < head.x + 14; px++) {
      if ((px + py) % 3 === 0) b.setIfEmpty(px, py, 'warnDeep')
    }
  }
  autoOutline(b)
}

/** A fire hydrant. Two thirds red, so it is findable at night. */
export function drawHydrant(b: SpriteBuffer): void {
  const cx = Math.floor(b.width / 2)
  fillRect(b, cx - 5, 16, 11, 14, 'danger')
  fillRect(b, cx - 5, 16, 1, 14, 'dangerLit')
  fillRect(b, cx + 5, 16, 1, 14, 'dangerDeep')
  fillRect(b, cx - 3, 12, 7, 4, 'danger') // bonnet
  fillRect(b, cx - 3, 12, 7, 1, 'dangerLit')
  fillRect(b, cx - 8, 20, 16, 4, 'danger') // arms
  fillRect(b, cx - 8, 20, 16, 1, 'dangerLit')
  fillRect(b, cx - 7, 30, 14, 2, 'dangerDeep') // flange
  autoOutline(b)
}

/* -------------------------------------------------------------------------- */
/* traffic signals                                                            */
/* -------------------------------------------------------------------------- */

const LAMPS: Array<{ state: SignalState; top: number; on: ColorSlot; off: ColorSlot }> = [
  { state: 'red', top: 4, on: 'dangerLit', off: 'dangerDeep' },
  { state: 'amber', top: 13, on: 'warnLit', off: 'warnDeep' },
  { state: 'green', top: 22, on: 'safeLit', off: 'safeDeep' },
]

/**
 * One signal head on one post: 32 x 64, the head hugging the TOP of the sprite.
 *
 * The height is a constraint, not a taste. Entities are bottom-anchored and depth
 * sorted by that bottom edge, so anything taller than ~1.5 tiles puts the head over
 * a traffic lane and the head then draws IN FRONT of the car that drove under it. A
 * short post keeps the lamp over the kerb and the verge, where a real corner signal
 * stands, and the car is never hidden by the thing that tells you to stop.
 *
 * All three lamps are always drawn and only which one is `on` changes, so the
 * housing never looks like it was rebuilt every time the lights changed.
 */
export function drawSignal(active: SignalState): SpriteBuffer {
  const b = new SpriteBuffer(TILE, 64)

  const head = { x: 8, y: 2, w: 16, h: 30 }
  const post = { x: 13, y: head.y + head.h, w: 6, h: 64 - head.h - head.y - 3 }
  fillRect(b, post.x, post.y, post.w, post.h, 'metalShade')
  fillRect(b, post.x, post.y, 1, post.h, 'metalLit')
  fillRect(b, 10, 61, 12, 3, 'metalDeep') // base plate on the pavement
  fillRect(b, 10, 61, 12, 1, 'metal')

  fillRect(b, head.x, head.y, head.w, head.h, 'inkSoft')
  strokeRect(b, head.x, head.y, head.w, head.h, 'ink')
  fillRect(b, head.x, head.y, head.w, 1, 'metalLit') // hood catches the sky
  for (const lamp of LAMPS) {
    const lit = lamp.state === active
    const x = head.x + 4
    const y = head.y + lamp.top
    fillRect(b, x, y, 8, 7, lit ? lamp.on : lamp.off)
    if (lit) {
      // The lit lamp bleeds one pixel of its own colour onto the housing: the only
      // cheap way to say "this one is alive" at eight pixels wide.
      strokeRect(b, x - 1, y - 1, 10, 9, lamp.on)
      fillRect(b, x + 1, y + 1, 3, 2, 'paintLit')
    } else {
      fillRect(b, x, y + 5, 8, 2, 'ink')
    }
  }
  autoOutline(b)
  return b
}

/* -------------------------------------------------------------------------- */
/* registry contribution                                                       */
/* -------------------------------------------------------------------------- */

const ALL_HEADINGS = Array.from({ length: CAR_HEADINGS }, (_, i) => i)

/**
 * Every vehicle and signal key. Cars come from `carFrame()` and signals from
 * `signalFrame()` so the art can never drift from what the engine asks for — the same
 * contract the character rigs use, for the same reason.
 *
 * Every livery gets all twelve headings, including the traffic. It used to get four, on
 * the reasoning that a lane is a row of tiles and a car in a lane only points down it;
 * then the road learned to turn, and a fleet with four headings on a road with corners
 * spends the drive asking for sprites that were never drawn, which the renderer shows as
 * red blocks in the middle of the carriageway.
 */
export function buildVehicles(): Map<string, SpriteBuffer> {
  const out = new Map<string, SpriteBuffer>()
  for (const livery of Object.keys(LIVERIES) as CarLivery[]) {
    for (const heading of ALL_HEADINGS) out.set(carFrame(livery, heading), drawCar(heading, livery))
  }
  for (const state of ['red', 'amber', 'green'] as SignalState[]) {
    out.set(signalFrame(state), drawSignal(state))
  }
  return out
}

/** Exposed for the debug viewer, which lists keys without importing internals. */
export const CAR_LIVERIES = Object.keys(LIVERIES) as CarLivery[]
