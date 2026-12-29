import { SpriteBuffer } from './SpriteBuffer'
import type { ColorSlot } from './palette'
import { RAMPS } from './palette'
import type { TileKey } from '../core/types'
import { TILE } from '../core/types'
import { ellipse, fillRect, hash2, line, strokeRect } from './primitives'

/**
 * Ground and shell tiles. Every tile is 32x32 and must be pure.
 *
 * Seam policy (the important one): floors and walls are baked into one large
 * layer and the same buffer repeats hundreds of times, so anything drawn ON a
 * boundary row/column repeats into a visible grid. Rules that follow:
 *  - no ink borders, ever, on ground or shell tiles
 *  - grain is static low-amplitude hash2 noise: it has no edge to betray a seam
 *  - structural lines either span the full tile width at a fixed y (horizontal
 *    board seams continue across neighbours) or stay strictly interior (plank
 *    butt joints never touch x=0 or x=31)
 */

/* ---------------------------------- floor --------------------------------- */

/**
 * Swap a small, hash-stable fraction of pixels to a darker/lighter neighbour.
 * Used instead of `grain` because the seam policy requires hash2(x,y) noise:
 * it is spatially stable, so identical buffers repeated side-by-side still read
 * as continuous texture rather than a stamped pattern.
 */
function speckle(
  b: SpriteBuffer,
  seed: number,
  dark: ColorSlot,
  light: ColorSlot,
  threshold: number,
): void {
  for (let y = 0; y < b.height; y++) {
    for (let x = 0; x < b.width; x++) {
      const h = hash2(x, y, seed)
      if (h < threshold) b.set(x, y, dark)
      else if (h > 1 - threshold) b.set(x, y, light)
    }
  }
}

/**
 * Oak-plank floor. Horizontal seams sit at a fixed y and span the full width,
 * so they join into long continuous boards across tile edges. Butt joints are
 * 1px ticks strictly inside the tile. `offset` rotates the seam grid so
 * floorAlt's boards land in different places while keeping the 8px rhythm.
 */
function plankTile(b: SpriteBuffer, seed: number, offset: number): void {
  const seams = [7, 15, 23, 31].map((y) => (y + offset) % TILE)
  const joints = [10, 21, 5, 26]

  fillRect(b, 0, 0, TILE, TILE, RAMPS.floor.base)
  speckle(b, seed, RAMPS.floor.shade, RAMPS.floor.lit, 0.07)

  seams.forEach((seam, i) => {
    fillRect(b, 0, seam, TILE, 1, RAMPS.floor.shade)
    // the board's top edge catches the top-left light
    fillRect(b, 0, (seam + 1) % TILE, TILE, 1, RAMPS.floor.lit)
    const jointX = joints[i] ?? 10
    for (let k = 2; k <= 6; k++) b.set(jointX, (seam + k) % TILE, RAMPS.floor.shade)
  })
}

function makeFloor(): SpriteBuffer {
  const b = new SpriteBuffer(TILE, TILE)
  plankTile(b, 11, 0)
  return b
}

function makeFloorAlt(): SpriteBuffer {
  // same 8px rhythm, seams rotated 4px + a different noise field: a subtle
  // variation so large floors do not look copy-pasted, without reading
  // as a different material
  const b = new SpriteBuffer(TILE, TILE)
  plankTile(b, 23, 4)
  return b
}

/**
 * Command-desk accent: 4px checker. It tiles seamlessly because 4 divides 32
 * and each row has an even cell count, so cell parity matches across edges.
 */
function makeFloorTile(): SpriteBuffer {
  const b = new SpriteBuffer(TILE, TILE)
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const cell = (Math.floor(x / 4) + Math.floor(y / 4)) % 2
      b.set(x, y, cell === 0 ? RAMPS.floor.lit : RAMPS.floor.shade)
    }
  }
  // knock back the mechanical checker with sparse base-colour speckle
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      if (hash2(x, y, 37) < 0.08) b.set(x, y, RAMPS.floor.base)
    }
  }
  return b
}

/* ---------------------------------- shell --------------------------------- */

/**
 * Wall seen from above: solid slab, no edges, no ink. wallLit (two ramp steps
 * above wallFace's base) so the top-down shell reads as 3D against the face.
 */
function makeWallTop(): SpriteBuffer {
  const b = new SpriteBuffer(TILE, TILE)
  fillRect(b, 0, 0, TILE, TILE, RAMPS.wall.lit)
  speckle(b, 5, RAMPS.wall.base, RAMPS.wall.shade, 0.1)
  return b
}

/**
 * Vertical wall front: base `wall`, a lit lip at the very top row (catching
 * light where the slab turns over into wallTop) and a 1px contact shadow at
 * the very bottom where the wall meets the floor.
 */
function wallFaceTile(b: SpriteBuffer, seed: number): void {
  fillRect(b, 0, 0, TILE, TILE, RAMPS.wall.base)
  speckle(b, seed, RAMPS.wall.shade, RAMPS.wall.lit, 0.06)
  fillRect(b, 0, 0, TILE, 1, RAMPS.wall.lit)
  fillRect(b, 0, TILE - 1, TILE, 1, RAMPS.wall.deep)
}

function makeWallFace(): SpriteBuffer {
  const b = new SpriteBuffer(TILE, TILE)
  wallFaceTile(b, 9)
  return b
}

/** Wall face plus the trim strip: a dark gap line, the 1px board, its shadow. */
function makeBaseboard(): SpriteBuffer {
  const b = new SpriteBuffer(TILE, TILE)
  wallFaceTile(b, 9)
  line(b, 0, 29, TILE - 1, 29, RAMPS.wall.deep)
  fillRect(b, 0, 30, TILE, 1, RAMPS.wood.shade)
  fillRect(b, 0, TILE - 1, TILE, 1, RAMPS.wood.deep)
  return b
}

/* ---------------------------------- doors --------------------------------- */

/**
 * Threshold, walkable: the floor continues through (same plank field) with a
 * revealed jamb on each side. Jambs are lit on the outer edge and shaded on
 * the reveal so the frame reads as recessed. The sill is one floorDeep row,
 * not ink: this is floor furniture and must not read as a border.
 */
function makeDoorOpen(): SpriteBuffer {
  const b = new SpriteBuffer(TILE, TILE)
  plankTile(b, 41, 0)

  // left jamb: lit outer edge -> shaded reveal
  fillRect(b, 0, 0, 3, TILE, RAMPS.wood.base)
  fillRect(b, 0, 0, 1, TILE, RAMPS.wood.lit)
  fillRect(b, 2, 0, 1, TILE, RAMPS.wood.shade)
  // right jamb: dark outer edge (faces away from light) -> shaded reveal
  fillRect(b, TILE - 3, 0, 3, TILE, RAMPS.wood.base)
  fillRect(b, TILE - 3, 0, 1, TILE, RAMPS.wood.shade)
  fillRect(b, TILE - 1, 0, 1, TILE, RAMPS.wood.deep)

  line(b, 3, TILE - 1, TILE - 4, TILE - 1, RAMPS.floor.deep)
  return b
}

/**
 * Solid door leaf. The 1px ink around the leaf reads as the gap between door
 * and frame — the one place ink is honest on a wall tile. Panel interiors use
 * an inverted bevel (shadow top/left, lit bottom/right) because a recess
 * catches light on its far inside edges.
 */
function makeDoorClosed(): SpriteBuffer {
  const b = new SpriteBuffer(TILE, TILE)
  fillRect(b, 0, 0, TILE, TILE, RAMPS.wood.deep) // frame
  // leaf: standard furniture bevel, outlined at the frame gap
  fillRect(b, 2, 1, 28, 30, RAMPS.wood.base)
  fillRect(b, 2, 1, 28, 1, RAMPS.wood.lit)
  fillRect(b, 2, 1, 1, 30, RAMPS.wood.lit)
  fillRect(b, 2, 30, 28, 1, RAMPS.wood.shade)
  fillRect(b, 29, 1, 1, 30, RAMPS.wood.shade)
  strokeRect(b, 1, 0, 30, 32, 'ink')

  for (const [py, ph] of [
    [5, 10],
    [18, 8],
  ] as const) {
    strokeRect(b, 6, py, 20, ph, RAMPS.wood.deep)
    line(b, 6, py + ph - 1, 25, py + ph - 1, RAMPS.wood.lit)
    line(b, 25, py, 25, py + ph - 1, RAMPS.wood.lit)
  }

  fillRect(b, 26, 14, 2, 4, RAMPS.metal.deep) // handle plate
  fillRect(b, 27, 15, 1, 2, RAMPS.metal.lit) // lever
  return b
}

/* --------------------------------- window --------------------------------- */

/**
 * Glass stays deep/shade with the lit step only as sparse city lights at the
 * horizon row — evening, not daylight. The metal frame is lit on its top-left
 * only, and the sill casts a one-row wallDeep shadow for depth.
 */
function makeWindowWall(): SpriteBuffer {
  const b = new SpriteBuffer(TILE, TILE)
  wallFaceTile(b, 9)

  fillRect(b, 5, 5, 22, 18, RAMPS.metal.deep) // frame
  fillRect(b, 6, 6, 20, 15, RAMPS.screen.deep) // glass
  fillRect(b, 6, 16, 20, 5, RAMPS.screen.shade) // sky brightening near the horizon
  fillRect(b, 6, 20, 20, 1, RAMPS.screen.base)
  for (let x = 6; x < 26; x++) {
    // sparse bright pixels = distant lights, not a glare
    if (hash2(x, 20, 202) < 0.35) b.set(x, 20, RAMPS.screen.lit)
  }
  fillRect(b, 15, 6, 1, 15, RAMPS.metal.base) // mullion
  fillRect(b, 5, 5, 22, 1, RAMPS.metal.lit) // frame top-left light
  fillRect(b, 5, 5, 1, 18, RAMPS.metal.lit)

  fillRect(b, 4, 23, 24, 1, RAMPS.metal.lit) // sill catching the light
  fillRect(b, 5, 24, 22, 1, RAMPS.wall.deep) // sill's shadow on the wall
  return b
}

/* -------------------------------- exit mat -------------------------------- */

/**
 * "You may leave here" without text: concentric rings (a target to step into)
 * and a warm rug-ramp contrast against the plank floor. The 2px floor margin
 * around the mat means it never touches the tile edge, so neighbours seam
 * through the floor grain instead of through the mat border.
 */
function makeExitMat(): SpriteBuffer {
  const b = new SpriteBuffer(TILE, TILE)
  plankTile(b, 41, 0)

  strokeRect(b, 3, 5, 26, 22, RAMPS.rug.deep) // bound trim
  fillRect(b, 4, 6, 24, 20, RAMPS.rug.base)
  fillRect(b, 4, 6, 24, 1, RAMPS.rug.lit) // top-left light across the mat
  fillRect(b, 4, 6, 1, 20, RAMPS.rug.lit)
  for (let y = 10; y <= 22; y += 4) {
    for (let x = 6; x < 26; x++) {
      // broken weave rows read as mat fibre at a glance, not as bars
      if (hash2(x, y, 77) < 0.5) b.set(x, y, RAMPS.rug.shade)
    }
  }

  const diamond: Array<[number, number, number, number]> = [
    [16, 11, 20, 16],
    [20, 16, 16, 21],
    [16, 21, 12, 16],
    [12, 16, 16, 11],
  ]
  for (const [x0, y0, x1, y1] of diamond) line(b, x0, y0, x1, y1, RAMPS.rug.lit)
  b.set(16, 16, RAMPS.rug.lit)
  return b
}

/* --------------------------------- street --------------------------------- */

/**
 * Tarmac. Grain only, no lines: the road's structure comes from the tiles around
 * it (kerb above, paint inside), so anything edge-like here would tile into a
 * grid across a five-tile-wide carriageway.
 */
function makeAsphalt(): SpriteBuffer {
  const b = new SpriteBuffer(TILE, TILE)
  fillRect(b, 0, 0, TILE, TILE, RAMPS.asphalt.base)
  speckle(b, 61, RAMPS.asphalt.shade, RAMPS.asphalt.lit, 0.11)
  // a little tar patching: slightly darker blotches, hash-placed, never on an edge
  for (let i = 0; i < 3; i++) {
    const cx = 6 + Math.floor(hash2(i, 3, 91) * 20)
    const cy = 6 + Math.floor(hash2(i, 7, 92) * 20)
    ellipse(b, cx, cy, 3 + Math.floor(hash2(i, 11, 93) * 2), 2, RAMPS.asphalt.shade)
  }
  return b
}

/**
 * Centre line. The dash is 20px of paint with 12px of tarmac either side, so the
 * repeat reads as a broken white line along a row of tiles rather than a ladder.
 * The lit step is on the dash's TOP edge only: paint sits flush with the road, so
 * it catches the sky, not the side.
 */
function makeRoadLine(): SpriteBuffer {
  const b = makeAsphalt()
  fillRect(b, 6, 14, 20, 4, RAMPS.paint.base)
  fillRect(b, 6, 14, 20, 1, RAMPS.paint.lit)
  fillRect(b, 6, 17, 20, 1, RAMPS.paint.shade)
  return b
}

/**
 * Zebra crossing. Bars run in the direction a pedestrian walks (vertical here), so
 * a row of tiles across the road becomes one crossing. Bars are 16 on, 16 off: at
 * zoom 1 that still reads as stripes rather than a washed band.
 */
/**
 * The centre line on a road that runs north-south.
 *
 * The same dash, turned: it is not the same buffer rotated, because a rotated dash gets
 * resampled and a road painted in two directions should be painted by the same hand
 * either way. Same length, same wear, same nothing interesting about it, which is the
 * point of a centre line.
 */
function makeRoadLineV(): SpriteBuffer {
  const b = makeAsphalt()
  fillRect(b, 14, 6, 4, 20, RAMPS.paint.base)
  fillRect(b, 14, 6, 1, 20, RAMPS.paint.lit)
  fillRect(b, 17, 6, 1, 20, RAMPS.paint.shade)
  return b
}

function makeCrosswalk(): SpriteBuffer {
  const b = makeAsphalt()
  fillRect(b, 8, 0, 16, TILE, RAMPS.paint.base)
  fillRect(b, 8, 0, 1, TILE, RAMPS.paint.lit)
  fillRect(b, 23, 0, 1, TILE, RAMPS.paint.shade)
  // a worn centre: brand-new paint would out-shout everything on the road
  for (let y = 0; y < TILE; y++) {
    if (hash2(16, y, 131) < 0.18) b.set(16, y, RAMPS.paint.deep)
    if (hash2(17, y, 132) < 0.18) b.set(17, y, RAMPS.paint.deep)
  }
  return b
}

/**
 * The kerb: the one edge in the game you must not cross. Top row lit (the stone's
 * own top face catching the sky), a shaded face, and a hard contact shadow on the
 * tarmac below so the road reads as recessed against the pavement.
 */
function makeKerb(): SpriteBuffer {
  const b = new SpriteBuffer(TILE, TILE)
  fillRect(b, 0, 0, TILE, TILE, RAMPS.concrete.base)
  speckle(b, 71, RAMPS.concrete.shade, RAMPS.concrete.lit, 0.07)
  fillRect(b, 0, 0, TILE, 1, RAMPS.concrete.lit)
  fillRect(b, 0, 8, TILE, 1, RAMPS.concrete.deep) // joint between stones
  fillRect(b, 0, 16, TILE, 1, RAMPS.concrete.deep)
  fillRect(b, 0, 24, TILE, 1, RAMPS.concrete.deep)
  fillRect(b, 0, 29, TILE, 1, RAMPS.concrete.deep) // face to tarmac
  fillRect(b, 0, 30, TILE, 2, RAMPS.asphalt.deep) // its shadow on the road
  return b
}

/**
 * Pavement. Slab joints on the tile edges: the grid IS the design here, so a
 * repeat is exactly what paving does, unlike a floor where it is an artefact.
 */
function makePavement(): SpriteBuffer {
  const b = new SpriteBuffer(TILE, TILE)
  fillRect(b, 0, 0, TILE, TILE, RAMPS.concrete.base)
  speckle(b, 83, RAMPS.concrete.shade, RAMPS.concrete.lit, 0.09)
  fillRect(b, 0, 0, TILE, 1, RAMPS.concrete.deep)
  fillRect(b, 0, 1, TILE, 1, RAMPS.concrete.lit)
  fillRect(b, 0, 0, 1, TILE, RAMPS.concrete.deep)
  fillRect(b, 1, 0, 1, TILE, RAMPS.concrete.lit)
  return b
}

/** Driveway: the same concrete as the pavement, broom-finished along the slope. */
function makeDriveway(): SpriteBuffer {
  const b = makePavement()
  for (let y = 5; y < TILE; y += 6) {
    fillRect(b, 2, y, TILE - 4, 1, RAMPS.concrete.shade)
    fillRect(b, 2, y + 1, TILE - 4, 1, RAMPS.concrete.lit)
  }
  return b
}

/**
 * Roof seen from above. Courses every 8px with a lit top edge, and a ridge line
 * only in the middle of the tile so it never doubles up across a seam.
 */
function makeRoof(): SpriteBuffer {
  const b = new SpriteBuffer(TILE, TILE)
  fillRect(b, 0, 0, TILE, TILE, RAMPS.wall.base)
  speckle(b, 97, RAMPS.wall.shade, RAMPS.wall.lit, 0.1)
  for (let y = 7; y < TILE; y += 8) {
    fillRect(b, 0, y, TILE, 1, RAMPS.wall.deep)
    fillRect(b, 0, y + 1, TILE, 1, RAMPS.wall.lit)
  }
  fillRect(b, 15, 0, 2, TILE, RAMPS.wall.shade) // ridge, strictly interior
  fillRect(b, 15, 0, 1, TILE, RAMPS.wall.lit)
  return b
}

/**
 * Grass: the roadside, which is the countryside's version of a wall.
 *
 * It is solid, so it has to look like something in the way rather than something to cut
 * across: a dense, unbroken texture with blades but no edges, no lines and nothing that
 * could repeat into a grid. And it is deliberately the darkest surface out here — the
 * road is the brightest thing on the map, because the road is where you are meant to be,
 * and a driver who can see where the tarmac ends three seconds ahead stops needing the
 * kerb to tell them.
 */
function makeGrass(): SpriteBuffer {
  const b = new SpriteBuffer(TILE, TILE)
  fillRect(b, 0, 0, TILE, TILE, RAMPS.plant.shade)
  speckle(b, 113, RAMPS.plant.deep, RAMPS.plant.base, 0.24)
  // Blades in pairs, never on a tile edge, so a hundred of these read as one field.
  for (let i = 0; i < 26; i++) {
    const x = 2 + Math.floor(hash2(i, 7, 131) * (TILE - 4))
    const y = 2 + Math.floor(hash2(i, 13, 137) * (TILE - 5))
    const lit = hash2(i, 19, 139) > 0.55
    fillRect(b, x, y, 1, 2, lit ? RAMPS.plant.base : RAMPS.plant.deep)
    fillRect(b, x + 1, y + 1, 1, 1, lit ? RAMPS.plant.lit : RAMPS.plant.shade)
  }
  return b
}

/* ---------------------------------- export -------------------------------- */

/** Every TileKey -> its 32x32 buffer. Pure and deterministic; never calls toCanvas. */
export function buildTiles(): Map<TileKey, SpriteBuffer> {
  const tiles = new Map<TileKey, SpriteBuffer>()
  tiles.set('floor', makeFloor())
  tiles.set('floorAlt', makeFloorAlt())
  tiles.set('floorTile', makeFloorTile())
  tiles.set('wallTop', makeWallTop())
  tiles.set('wallFace', makeWallFace())
  tiles.set('baseboard', makeBaseboard())
  tiles.set('doorOpen', makeDoorOpen())
  tiles.set('doorClosed', makeDoorClosed())
  tiles.set('windowWall', makeWindowWall())
  tiles.set('exitMat', makeExitMat())
  tiles.set('asphalt', makeAsphalt())
  tiles.set('roadLine', makeRoadLine())
  tiles.set('roadLineV', makeRoadLineV())
  tiles.set('crosswalk', makeCrosswalk())
  tiles.set('kerb', makeKerb())
  tiles.set('pavement', makePavement())
  tiles.set('driveway', makeDriveway())
  tiles.set('roof', makeRoof())
  tiles.set('grass', makeGrass())
  // 'none' = no room here: a fully transparent buffer, so the letterbox shows
  // through; TILE_META makes it solid so the player cannot walk into nothing.
  tiles.set('none', new SpriteBuffer(TILE, TILE))
  return tiles
}
