import { SpriteBuffer } from './SpriteBuffer'
import type { ColorSlot } from './palette'
import { RAMPS } from './palette'
import { PROP_META, TILE } from '../core/types'
import type { PropKey } from '../core/types'
import { drawHydrant, drawParkedCar, drawStreetlight } from './vehicles'
import {
  autoOutline,
  bevelRamp,
  dither,
  ellipse,
  fillRect,
  groundShadow,
  hash2,
  line,
  screen,
  strokeRect,
} from './primitives'

/**
 * Furniture and objects. Each sprite is `meta.w * 32` wide by
 * `meta.visualH * 32` tall, bottom-anchored to its footprint's bottom edge and
 * centred in its footprint — the renderer sorts by footprint bottom, so tall
 * things must touch the floor in the buffer's last rows.
 *
 * Shared recipe per prop: body from `bevelRamp` (light top-left), then
 * `autoOutline` (1px ink), then `groundShadow`. The shadow runs LAST and uses
 * `setIfEmpty`, so it lands on bare floor around the base instead of picking
 * up an ink outline of its own. Wall-mounted and floor-flat props skip the
 * shadow — they touch no floor to cast one onto.
 *
 * Nothing carries readable text: noticeboards, whiteboards, posters and banners
 * speak in pinned notes, marker strokes and abstract shapes, so the same art
 * works for every audience tier.
 */

/* ------------------------------- shared bits ------------------------------- */

/** A wooden desk: bevelled top with two legs; everything event-y sits on it. */
function deskTop(b: SpriteBuffer): void {
  bevelRamp(b, 1, 20, b.width - 2, 9, 'wood')
  for (const lx of [8, b.width - 12]) fillRect(b, lx, 29, 4, 2, 'woodShade')
}

/** A wooden crate: the standard bevel plus one diagonal brace line. */
function crate(b: SpriteBuffer, x: number, y: number, w: number, h: number): void {
  bevelRamp(b, x, y, w, h, 'wood')
  line(b, x + 1, y + h - 2, x + w - 2, y + 1, 'woodShade')
}

/** Book spines standing on their bottom row; varied heights read as browsed shelves. */
const BOOK_SLOTS: readonly ColorSlot[] = [
  'alvarez',
  'devon',
  'maya',
  'safe',
  'tech',
  'warn',
  'danger',
  'you',
]

function bookRow(b: SpriteBuffer, x: number, bottom: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const h = 5 + (i % 3) * 2
    fillRect(b, x + i * 4, bottom - h + 1, 3, h, BOOK_SLOTS[i % BOOK_SLOTS.length] ?? 'cloth')
  }
}

/** Offsetting sheets + two pen strokes: a stack of paper, never a document. */
function paperStack(b: SpriteBuffer, x: number, y: number, sheets: number): void {
  for (let i = sheets - 1; i >= 0; i--) fillRect(b, x + i, y + i, 9, 5, 'hairGray')
  line(b, x + 2, y + 2, x + 7, y + 2, 'inkSoft')
  line(b, x + 2, y + 3, x + 6, y + 3, 'inkSoft')
}

/** A pinned sticky note: colour + two scribble lines + one red pin pixel. */
function pinNote(
  b: SpriteBuffer,
  x: number,
  y: number,
  w: number,
  h: number,
  slot: ColorSlot,
): void {
  fillRect(b, x, y, w, h, slot)
  line(b, x + 2, y + 3, x + w - 3, y + 3, 'inkSoft')
  line(b, x + 2, y + 5, x + w - 4, y + 5, 'inkSoft')
  b.set(x + Math.floor(w / 2), y - 1, 'danger')
}

/* -------------------------------- work layer ------------------------------- */

function drawDesk(b: SpriteBuffer): void {
  deskTop(b)
  // drawer block centre-front, clear of both legs
  bevelRamp(b, 24, 29, 14, 2, 'wood', { outline: false })
  line(b, 28, 30, 33, 30, 'metalLit')
}

function drawLaptopTable(b: SpriteBuffer): void {
  deskTop(b)
  bevelRamp(b, 20, 8, 20, 12, 'metal', { outline: false }) // lid
  screen(b, 22, 10, 16, 7, { scanlines: false }) // glass toward the player
  bevelRamp(b, 19, 20, 22, 2, 'metal', { outline: false }) // keyboard base
  line(b, 21, 21, 39, 21, 'inkSoft')
}

function drawSignInTable(b: SpriteBuffer): void {
  deskTop(b)
  bevelRamp(b, 8, 9, 16, 11, 'wood') // table sign: paper, no words
  fillRect(b, 10, 11, 12, 7, 'hairGray')
  line(b, 11, 13, 19, 13, 'inkSoft')
  line(b, 11, 15, 17, 15, 'inkSoft')
  fillRect(b, 42, 22, 11, 6, 'woodShade') // clipboard
  fillRect(b, 43, 23, 9, 4, 'hairGray')
  fillRect(b, 46, 21, 3, 2, 'metalLit') // clip
  paperStack(b, 26, 23, 2)
  line(b, 44, 28, 49, 27, 'inkSoft') // pen
}

function drawPrinter(b: SpriteBuffer): void {
  bevelRamp(b, 3, 13, 26, 15, 'metal')
  fillRect(b, 8, 16, 14, 2, 'inkSoft') // output slot
  fillRect(b, 9, 13, 12, 3, 'hairGray') // sheet mid-print
  bevelRamp(b, 5, 9, 22, 4, 'metal', { outline: false }) // scanner lid
  b.set(24, 10, 'warnLit') // status light
  paperStack(b, 7, 24, 3) // output tray, in front of the body
}

/* --------------------------------- seating --------------------------------- */

function drawFoldingChair(b: SpriteBuffer): void {
  line(b, 8, 5, 8, 15, 'metal') // frame uprights
  line(b, 24, 5, 24, 15, 'metal')
  fillRect(b, 8, 5, 17, 1, 'metalLit')
  fillRect(b, 9, 6, 15, 9, 'cloth') // padded back
  fillRect(b, 7, 15, 18, 4, 'clothDeep') // seat
  fillRect(b, 7, 15, 18, 1, 'cloth')
  line(b, 8, 19, 6, 30, 'metal') // splayed legs to the bottom row
  line(b, 23, 19, 25, 30, 'metal')
  line(b, 7, 24, 24, 24, 'metalShade') // folding brace
}

function drawOfficeChair(b: SpriteBuffer): void {
  fillRect(b, 9, 5, 14, 12, 'clothDeep') // back
  fillRect(b, 9, 5, 14, 1, 'cloth')
  fillRect(b, 8, 18, 16, 4, 'clothDeep') // seat
  fillRect(b, 8, 18, 16, 1, 'cloth')
  fillRect(b, 15, 22, 2, 3, 'metalDeep') // post
  line(b, 16, 25, 7, 29, 'metalDeep') // star base
  line(b, 16, 25, 25, 29, 'metalDeep')
  line(b, 16, 25, 16, 30, 'metalDeep')
  b.set(7, 30, 'metalDeep') // casters
  b.set(25, 30, 'metalDeep')
  b.set(16, 31, 'metalDeep')
}

function drawRoundTable(b: SpriteBuffer): void {
  ellipse(b, 16, 13, 12, 6, 'woodShade') // rim: one row lower, so shade sits bottom
  ellipse(b, 16, 12, 12, 6, 'woodLit')
  ellipse(b, 16, 12, 11, 5, 'wood') // top face
  ellipse(b, 14, 10, 5, 2, 'woodLit') // sheen, top-left
  fillRect(b, 14, 19, 4, 10, 'woodShade') // pedestal
  fillRect(b, 14, 19, 1, 10, 'wood')
  ellipse(b, 16, 29, 7, 2, 'woodDeep') // base disc on the floor row
  ellipse(b, 16, 28, 6, 2, 'woodShade')
}

/* ------------------------------ wall furniture ------------------------------ */
/* No drop shadow on any of these: they hang on the shell, not on the floor.  */
/* The transparent band under each board is deliberate hanging height — their  */
/* footprint bottom is the wall tile's bottom, so empty rows lift them off    */
/* the baseboard.                                                              */

function drawNoticeboard(b: SpriteBuffer): void {
  bevelRamp(b, 4, 8, 56, 42, 'wood')
  fillRect(b, 8, 12, 48, 34, 'woodShade') // cork face
  pinNote(b, 12, 16, 10, 8, 'warnLit')
  pinNote(b, 26, 13, 10, 8, 'safe')
  pinNote(b, 40, 17, 10, 10, 'alvarez')
  pinNote(b, 14, 29, 9, 9, 'devonLit')
  pinNote(b, 29, 27, 10, 9, 'techLit')
  pinNote(b, 43, 31, 9, 8, 'mayaLit')
}

/** hairGray is the nearest paper-white in the palette; never invent one. */
function drawWhiteboard(b: SpriteBuffer): void {
  bevelRamp(b, 4, 8, 56, 40, 'metal')
  fillRect(b, 8, 12, 48, 32, 'hairGray')
  strokeRect(b, 12, 16, 12, 8, 'alvarez') // flowchart: boxes + arrows, no words
  strokeRect(b, 30, 14, 12, 8, 'inkSoft')
  strokeRect(b, 42, 20, 8, 5, 'tech')
  line(b, 24, 20, 30, 18, 'inkSoft')
  line(b, 30, 18, 28, 17, 'inkSoft')
  line(b, 30, 18, 28, 19, 'inkSoft')
  line(b, 42, 22, 42, 20, 'inkSoft')
  strokeRect(b, 11, 30, 3, 3, 'safe') // checklist ticks
  line(b, 16, 31, 24, 31, 'inkSoft')
  strokeRect(b, 11, 35, 3, 3, 'safe')
  line(b, 16, 36, 22, 36, 'inkSoft')
  line(b, 32, 30, 40, 34, 'inkSoft') // free marker scribble
  line(b, 40, 34, 38, 30, 'inkSoft')
  fillRect(b, 10, 48, 44, 3, 'metal') // marker tray
  fillRect(b, 10, 48, 44, 1, 'metalLit')
  fillRect(b, 14, 46, 4, 2, 'alvarez')
  fillRect(b, 20, 46, 4, 2, 'warn')
  fillRect(b, 26, 46, 4, 2, 'danger')
  fillRect(b, 40, 45, 6, 3, 'clothDeep') // eraser
  fillRect(b, 40, 45, 6, 1, 'cloth')
}

/** A security poster as pure icon: a shield circle with a keyhole punched in it. */
function drawPoster(b: SpriteBuffer): void {
  fillRect(b, 5, 9, 22, 34, 'hairGray')
  strokeRect(b, 5, 9, 22, 34, 'woodDeep')
  fillRect(b, 4, 8, 4, 2, 'warnDeep') // tape corners
  fillRect(b, 24, 8, 4, 2, 'warnDeep')
  ellipse(b, 16, 19, 6, 6, 'safe')
  ellipse(b, 16, 18, 2, 2, 'inkSoft') // keyhole
  fillRect(b, 15, 19, 2, 5, 'inkSoft')
  fillRect(b, 8, 30, 16, 2, 'inkSoft') // abstract caption blocks
  fillRect(b, 8, 34, 10, 2, 'inkSoft')
  for (const x of [9, 13, 17, 21]) b.set(x, 38, 'inkSoft')
  fillRect(b, 7, 40, 18, 2, 'warn') // bottom band, a colour accent not a word
}

/** Event banner: hung cloth with confetti and a diamond motif. No words. */
function drawBanner(b: SpriteBuffer): void {
  bevelRamp(b, 8, 1, 80, 3, 'metal', { outline: false }) // hanging rod
  fillRect(b, 14, 4, 68, 56, 'rug') // cloth
  fillRect(b, 14, 4, 68, 1, 'rugLit')
  fillRect(b, 14, 4, 1, 56, 'rugLit')
  for (const x of [27, 40, 53, 66]) line(b, x, 6, x, 57, 'rugShade') // folds
  fillRect(b, 14, 57, 68, 1, 'rugShade') // hem
  for (let x = 15; x < 81; x += 3) b.set(x, 58, 'rugDeep') // fringe
  fillRect(b, 13, 59, 2, 3, 'rugDeep') // corner tassels reach the bottom row
  fillRect(b, 81, 59, 2, 3, 'rugDeep')

  const confetti: Array<[number, number, ColorSlot]> = [
    [20, 12, 'warnLit'],
    [52, 20, 'warnLit'],
    [70, 10, 'warnLit'],
    [34, 44, 'warnLit'],
    [26, 30, 'safeLit'],
    [60, 46, 'safeLit'],
    [46, 9, 'safeLit'],
    [38, 32, 'techLit'],
    [66, 38, 'techLit'],
    [30, 14, 'techLit'],
  ]
  for (const [x, y, slot] of confetti) b.set(x, y, slot)

  line(b, 48, 17, 56, 26, 'rugLit') // centre diamond motif
  line(b, 56, 26, 48, 35, 'rugLit')
  line(b, 48, 35, 40, 26, 'rugLit')
  line(b, 40, 26, 48, 17, 'rugLit')
  fillRect(b, 47, 25, 3, 3, 'rugLit')
}

/* -------------------------------- appliances ------------------------------- */

function drawPlant(b: SpriteBuffer): void {
  // leaves behind first, lit clusters front: top-left light wins
  ellipse(b, 10, 16, 6, 6, 'plantDeep')
  ellipse(b, 23, 15, 6, 6, 'plantDeep')
  ellipse(b, 8, 28, 6, 6, 'plantShade')
  ellipse(b, 24, 28, 6, 6, 'plantShade')
  ellipse(b, 16, 36, 9, 7, 'plant')
  ellipse(b, 16, 22, 9, 9, 'plant')
  ellipse(b, 12, 12, 5, 5, 'plantLit')
  ellipse(b, 16, 17, 6, 5, 'plantLit')
  ellipse(b, 21, 24, 4, 4, 'plantLit')
  line(b, 16, 45, 16, 28, 'plantDeep') // stem into the pot

  fillRect(b, 9, 45, 14, 1, 'woodDeep') // soil
  fillRect(b, 7, 46, 18, 3, 'woodShade') // pot rim
  fillRect(b, 7, 46, 18, 1, 'woodLit')
  for (let y = 49; y < 64; y++) {
    // tapered pot rows reach the buffer's last row: the floor line
    const hw = 8 - Math.floor((y - 49) / 4)
    fillRect(b, 16 - hw, y, hw * 2 + 1, 1, 'wood')
    b.set(16 - hw, y, 'woodLit')
    b.set(16 + hw, y, 'woodShade')
  }
}

function drawTrashCan(b: SpriteBuffer): void {
  fillRect(b, 8, 9, 16, 22, 'metalShade') // body to the bottom row
  fillRect(b, 8, 9, 1, 22, 'metalLit')
  fillRect(b, 23, 9, 1, 22, 'metal')
  for (const y of [15, 19, 23]) line(b, 9, y, 22, y, 'metalDeep') // ribs
  fillRect(b, 7, 6, 18, 3, 'metal') // rim
  fillRect(b, 7, 6, 18, 1, 'metalLit')
  ellipse(b, 16, 7, 5, 1, 'inkSoft') // opening
  fillRect(b, 12, 3, 4, 3, 'hairGray') // paper poking out
  fillRect(b, 17, 2, 3, 3, 'hairGray')
}

function drawVending(b: SpriteBuffer): void {
  bevelRamp(b, 2, 2, 28, 61, 'metal')
  fillRect(b, 4, 4, 24, 5, 'screenShade') // light box, screen ramp
  fillRect(b, 5, 6, 4, 1, 'screenLit')
  fillRect(b, 10, 6, 2, 1, 'screenLit')
  fillRect(b, 4, 11, 22, 30, 'screenDeep') // glass cavity
  for (const y of [20, 29]) fillRect(b, 4, y, 22, 1, 'metal') // shelves
  const snacks: Array<[number, number, ColorSlot]> = [
    [6, 15, 'warn'],
    [12, 15, 'safe'],
    [19, 15, 'tech'],
    [6, 24, 'danger'],
    [12, 24, 'alvarez'],
    [19, 24, 'devon'],
    [6, 33, 'maya'],
    [12, 33, 'warnDeep'],
    [19, 33, 'safeDeep'],
  ]
  for (const [x, y, slot] of snacks) fillRect(b, x, y, x === 19 ? 5 : 4, 4, slot)
  fillRect(b, 4, 41, 22, 1, 'inkSoft') // price rail
  fillRect(b, 5, 45, 14, 5, 'metalDeep') // pickup slot
  fillRect(b, 6, 46, 12, 3, 'ink')
  fillRect(b, 7, 50, 4, 1, 'metalLit') // flap
  fillRect(b, 22, 45, 4, 5, 'metalShade') // coin box
  fillRect(b, 23, 46, 1, 3, 'ink') // coin slit
  b.set(24, 49, 'safeLit') // ready light
  fillRect(b, 4, 58, 24, 4, 'metalDeep') // kick plate
  fillRect(b, 4, 58, 24, 1, 'metalShade')
}

function drawCoffeeUrn(b: SpriteBuffer): void {
  ellipse(b, 16, 15, 9, 9, 'metal') // barrel
  fillRect(b, 7, 15, 18, 10, 'metal')
  ellipse(b, 11, 11, 2, 3, 'metalLit') // sheen, top-left
  line(b, 7, 15, 7, 23, 'metalLit')
  line(b, 24, 15, 24, 23, 'metalDeep')
  ellipse(b, 16, 6, 6, 2, 'metalLit') // lid
  fillRect(b, 15, 3, 2, 2, 'metalDeep') // knob
  fillRect(b, 14, 19, 4, 3, 'metalDeep') // spout
  fillRect(b, 18, 19, 2, 1, 'warn') // tap handle
  fillRect(b, 25, 21, 4, 3, 'hairGray') // cup beside it
  for (let y = 24; y <= 25; y++) {
    for (let x = 24; x <= 28; x++) {
      if (hash2(x, y, 5) < 0.4) b.set(x, y, 'metalDeep') // spill under the cup
    }
  }
  fillRect(b, 9, 25, 14, 6, 'metalDeep') // base to the bottom row
  fillRect(b, 9, 25, 14, 1, 'metalShade')
}

/* ------------------------------- floor clutter ------------------------------ */

function drawShelf(b: SpriteBuffer): void {
  bevelRamp(b, 2, 4, 60, 59, 'wood')
  fillRect(b, 6, 8, 52, 51, 'woodDeep') // interior shadow box
  for (const y of [22, 36, 50]) {
    fillRect(b, 6, y, 52, 3, 'woodShade') // boards, lit top edge
    fillRect(b, 6, y, 52, 1, 'woodLit')
  }
  bookRow(b, 8, 21, 9)
  bookRow(b, 8, 35, 10)
  bookRow(b, 8, 49, 11)
  crate(b, 9, 53, 15, 5) // bottom compartment stores boxes, not books
  crate(b, 27, 53, 11, 5)
  crate(b, 41, 54, 14, 4)
}

function drawBoxStack(b: SpriteBuffer): void {
  crate(b, 4, 14, 24, 16)
  crate(b, 8, 3, 16, 10)
  fillRect(b, 10, 18, 9, 6, 'hairGray') // shipping label, scribbled blank
  line(b, 12, 20, 17, 20, 'inkSoft')
  line(b, 12, 22, 16, 22, 'inkSoft')
}

/**
 * Lobby rug: flat weave, no outline-only silhouette — a 2px transparent margin
 * lets autoOutline ink the edge like a bound rug. Contrast stays inside the
 * rug ramp so characters walking over it remain readable.
 */
function drawRugLobby(b: SpriteBuffer): void {
  fillRect(b, 1, 1, 126, 94, 'rug')
  strokeRect(b, 1, 1, 126, 94, 'rugDeep') // bound border rings
  strokeRect(b, 3, 3, 122, 90, 'rugShade')
  strokeRect(b, 5, 5, 118, 86, 'rugLit')
  for (let y = 8; y <= 87; y += 2) {
    dither(b, 7, y, 114, 1, 'rugShade', 'rug', 0.45, y) // broken weave rows
  }
  line(b, 64, 32, 80, 48, 'rugLit') // centre diamond motif
  line(b, 80, 48, 64, 64, 'rugLit')
  line(b, 64, 64, 48, 48, 'rugLit')
  line(b, 48, 48, 64, 32, 'rugLit')
  line(b, 64, 40, 72, 48, 'rugShade')
  line(b, 72, 48, 64, 56, 'rugShade')
  line(b, 64, 56, 56, 48, 'rugShade')
  line(b, 56, 48, 64, 40, 'rugShade')
  ellipse(b, 64, 48, 3, 2, 'rugLit')
  b.set(64, 48, 'rugShade')
  for (const [cx, cy] of [
    [16, 16],
    [111, 16],
    [16, 79],
    [111, 79],
  ] as const) {
    line(b, cx - 4, cy, cx, cy - 4, 'rugShade') // corner diamonds
    line(b, cx, cy - 4, cx + 4, cy, 'rugShade')
    line(b, cx + 4, cy, cx, cy + 4, 'rugShade')
    line(b, cx, cy + 4, cx - 4, cy, 'rugShade')
    b.set(cx, cy, 'rugLit')
  }
}

function drawEventTable(b: SpriteBuffer): void {
  bevelRamp(b, 2, 10, 92, 7, 'wood')
  fillRect(b, 6, 17, 84, 13, 'clothDeep') // skirt to the bottom rows
  fillRect(b, 6, 17, 84, 1, 'cloth')
  for (const x of [16, 28, 40, 52, 64, 76]) line(b, x, 19, x, 28, 'cloth') // folds
  fillRect(b, 10, 7, 12, 4, 'metalLit') // food tray, bottom on the desk line
  fillRect(b, 10, 10, 12, 1, 'metal')
  for (const [cx, dot] of [
    [32, 'warnLit'],
    [46, 'safeLit'],
    [58, 'devonLit'],
  ] as const) {
    ellipse(b, cx, 9, 4, 2, 'hairGray') // plates with a single food dot
    b.set(cx, 8, dot)
  }
  fillRect(b, 70, 4, 14, 7, 'metalShade') // punch bowl
  fillRect(b, 70, 4, 14, 1, 'metalLit')
  fillRect(b, 76, 3, 2, 1, 'warn') // lid knob
  b.set(76, 11, 'warn') // spigot
}

/* ------------------------------- hero machine ------------------------------ */

/**
 * The hub terminal: the most important machine in the building gets the most
 * screen area of any prop — three lit monitors, a beacon, a keyboard — and the
 * widest ground shadow. Everything else in the art is quieter than this.
 */
function drawHubTerminal(b: SpriteBuffer): void {
  // vertical layout for a 2-tile-tall sprite: monitors high (hero height),
  // desk surface near the bottom, apron running to the floor row
  const tower = { x: 3, y: 40 } // side tower + beacon flank the bank
  bevelRamp(b, tower.x, tower.y, 5, 10, 'metal', { outline: false })
  b.set(4, 42, 'safeLit')
  b.set(5, 44, 'safeLit')
  fillRect(b, 57, 36, 2, 14, 'metalDeep')
  fillRect(b, 57, 36, 2, 2, 'warnLit')

  fillRect(b, 10, 31, 44, 17, 'metalDeep') // monitor bank bezel
  fillRect(b, 10, 31, 44, 1, 'metalLit')
  fillRect(b, 53, 31, 1, 17, 'metalShade')
  screen(b, 12, 33, 12, 11)
  screen(b, 26, 33, 12, 11)
  screen(b, 40, 33, 10, 11)
  // a small bar chart on the centre screen: data, never words
  fillRect(b, 29, 40, 1, 3, 'screenLit')
  fillRect(b, 31, 38, 1, 5, 'screenLit')
  fillRect(b, 33, 41, 1, 2, 'screenLit')
  b.set(44, 35, 'screenLit')

  fillRect(b, 29, 48, 6, 2, 'metalDeep') // monitor stand, sunk into the desk top
  bevelRamp(b, 4, 50, 56, 3, 'wood') // desk the bank rides on
  fillRect(b, 6, 53, 52, 11, 'woodShade') // apron down to the floor
  fillRect(b, 6, 63, 52, 1, 'woodDeep') // contact shade on the last row
  fillRect(b, 6, 53, 1, 11, 'wood') // lit left edge of the apron
  bevelRamp(b, 22, 52, 20, 2, 'metal', { outline: false }) // keyboard
  for (let x = 24; x <= 38; x += 3) b.set(x, 53, 'metalLit')
}

/* ---------------------------------- export --------------------------------- */

function drawBed(b: SpriteBuffer): void {
  // 64x64, bottom-anchored. Headboard across the top, linen down the body, quilt
  // folded back so the pillows show. The bed is the one prop that must be legible
  // instantly, or the wind-down scene reads as "standing next to a table".
  bevelRamp(b, 2, 3, 60, 14, 'wood') // headboard
  fillRect(b, 4, 15, 56, 44, 'hairGray') // mattress + sheets
  fillRect(b, 4, 15, 1, 44, 'wallLit')
  fillRect(b, 59, 15, 1, 44, 'hairMid')

  // Two pillows tucked under the headboard.
  for (const px of [11, 36]) {
    fillRect(b, px, 19, 17, 9, 'wallLit')
    fillRect(b, px + 1, 20, 15, 6, 'clothDeep') // crease
    fillRect(b, px + 1, 19, 15, 1, 'hairGray')
  }

  // Quilt in the rug ramp: warm, and already reads as soft furnishing.
  bevelRamp(b, 4, 33, 56, 22, 'rug')
  for (const fy of [39, 45, 51]) line(b, 5, fy, 58, fy, 'rugDeep') // stitching
  fillRect(b, 4, 31, 56, 3, 'rugLit') // turned-down fold

  fillRect(b, 4, 55, 56, 3, 'cloth') // skirt to the bottom rows
  fillRect(b, 4, 55, 56, 1, 'clothDeep')
  for (const lx of [6, 56]) fillRect(b, lx, 58, 3, 4, 'woodDeep') // feet
}

function drawLamp(b: SpriteBuffer): void {
  // 32x64 floor lamp. The warm rim is the only warm light in the room, so it
  // pulls the eye toward the bed without pretending to be a real light source.
  fillRect(b, 12, 22, 8, 36, 'metalShade') // pole
  fillRect(b, 12, 22, 1, 36, 'metalLit')
  fillRect(b, 9, 57, 14, 4, 'metalDeep') // base
  fillRect(b, 9, 57, 14, 1, 'metal')

  for (let y = 0; y < 18; y++) {
    // Trapezoid shade, narrow at the top.
    const half = 6 + Math.round(y * 0.55)
    fillRect(b, 16 - half, y, half * 2, 1, y === 0 ? 'cloth' : 'clothDeep')
    fillRect(b, 16 - half, y, 1, 1, 'cloth')
  }
  fillRect(b, 4, 16, 24, 2, 'warnDeep') // bulb spill along the rim
  fillRect(b, 8, 17, 16, 1, 'warnLit')
}

function drawFridge(b: SpriteBuffer): void {
  // 32x64. Tall cold box with a freezer split and two magnets, so it reads as a
  // kitchen corner rather than one more office cabinet.
  bevelRamp(b, 3, 2, 26, 60, 'metal')
  fillRect(b, 5, 20, 22, 1, 'metalDeep') // freezer / fridge split
  fillRect(b, 22, 6, 2, 11, 'metalLit') // freezer handle
  fillRect(b, 22, 25, 2, 16, 'metalLit') // fridge handle
  fillRect(b, 6, 27, 4, 4, 'safeDeep') // magnet
  fillRect(b, 12, 31, 5, 3, 'warnDeep') // magnet
  fillRect(b, 5, 60, 22, 2, 'metalDeep') // plinth
}

/* -------------------------------- roadside -------------------------------- */

/**
 * A tree: 32x96, and mostly canopy.
 *
 * The camera is high enough that a tree is a trunk you glimpse and a mass you do not
 * miss, so the silhouette does all the work: one big soft-edged blob, lifted at the
 * top-left and weighted at the bottom-right, standing on a trunk narrow enough to look
 * tall. Three ellipse passes rather than a shaded sphere because the light in this game
 * comes from one direction and never from the tree's own centre.
 */
function drawTree(b: SpriteBuffer): void {
  // The trunk starts well inside the canopy, not under it: a trunk that begins where the
  // leaves end is a mushroom, and a tree from above is a mass with a hint of wood showing
  // underneath. The part the canopy covers never shows, so it costs nothing to hide it.
  bevelRamp(b, 14, 56, 5, 40, 'wood')
  fillRect(b, 13, 92, 7, 2, 'woodDeep') // root flare, so it is planted and not planted-down

  ellipse(b, 16, 44, 15, 24, RAMPS.plant.shade)
  ellipse(b, 11, 33, 10, 13, RAMPS.plant.base) // the side the sky is on
  ellipse(b, 22, 55, 9, 11, RAMPS.plant.deep) // the side in its own shadow
  ellipse(b, 10, 26, 4, 4, RAMPS.plant.lit) // the one leaf mass that catches it outright

  // Leaf ticks: hash-stable, so every tree of this sprite is the same tree, which is
  // what a repeated prop is, and what makes a wood read as one place.
  for (let i = 0; i < 44; i++) {
    const x = 3 + Math.floor(hash2(i, 5, 167) * 26)
    const y = 24 + Math.floor(hash2(i, 11, 173) * 42)
    const nx = (x - 16) / 15
    const ny = (y - 44) / 24
    if (nx * nx + ny * ny > 0.92) continue
    b.set(x, y, hash2(i, 17, 179) > 0.5 ? RAMPS.plant.base : RAMPS.plant.deep)
  }
}

/** A bush: 32x32, a mound with a lit shoulder. Short enough to see over, wide enough to stop a car. */
function drawBush(b: SpriteBuffer): void {
  ellipse(b, 16, 22, 13, 9, RAMPS.plant.shade)
  ellipse(b, 12, 18, 8, 5, RAMPS.plant.base)
  ellipse(b, 21, 26, 6, 4, RAMPS.plant.deep)
  fillRect(b, 9, 15, 4, 1, RAMPS.plant.lit)
  for (let i = 0; i < 14; i++) {
    const x = 5 + Math.floor(hash2(i, 3, 191) * 22)
    const y = 15 + Math.floor(hash2(i, 9, 193) * 12)
    b.set(x, y, hash2(i, 15, 197) > 0.5 ? RAMPS.plant.base : RAMPS.plant.deep)
  }
}

/** A rock: 32x32. The only thing in the game with no straight edge, so the bevel is done by hand. */
function drawRock(b: SpriteBuffer): void {
  ellipse(b, 16, 21, 12, 9, RAMPS.concrete.shade)
  ellipse(b, 13, 18, 8, 5, RAMPS.concrete.base)
  ellipse(b, 11, 16, 4, 2, RAMPS.concrete.lit)
  ellipse(b, 20, 25, 6, 4, RAMPS.concrete.deep)
  line(b, 9, 22, 22, 17, RAMPS.concrete.deep) // one fracture, so it is a stone and not an egg
  for (let i = 0; i < 16; i++) {
    const x = 6 + Math.floor(hash2(i, 2, 211) * 21)
    const y = 14 + Math.floor(hash2(i, 8, 223) * 13)
    b.set(x, y, RAMPS.concrete.deep)
  }
}

/**
 * A fence: 32x32, and authored to RUN.
 *
 * The rails span the full width so a row of them is one fence and not a row of gates,
 * which is the fence's entire job out here — the line between the road and whatever the
 * road is beside. Posts sit inside the tile so they repeat at a 32px rhythm and never
 * double up on a seam.
 */
function drawFence(b: SpriteBuffer): void {
  for (const y of [13, 21]) {
    fillRect(b, 0, y, TILE, 3, RAMPS.wood.base)
    fillRect(b, 0, y, TILE, 1, RAMPS.wood.lit)
    fillRect(b, 0, y + 2, TILE, 1, RAMPS.wood.deep)
  }
  for (const x of [5, 24]) {
    fillRect(b, x, 9, 3, 23, RAMPS.wood.shade)
    fillRect(b, x, 9, 1, 23, RAMPS.wood.lit)
    fillRect(b, x + 2, 9, 1, 23, RAMPS.wood.deep)
    fillRect(b, x, 7, 3, 2, RAMPS.wood.lit) // post cap, lit from above
  }
}

/** A front-facing cottage, with a lit porch opening onto the drive. */
function drawHouse(b: SpriteBuffer): void {
  // Chimney and plaster facade.
  bevelRamp(b, 191, 5, 17, 37, 'wood')
  fillRect(b, 15, 66, 226, 90, 'wall')
  fillRect(b, 15, 70, 226, 5, 'wallShade')
  fillRect(b, 15, 145, 226, 11, 'wallDeep')
  for (let y = 83; y < 144; y += 9) line(b, 17, y, 239, y, 'wallLit')
  // Broad pitched roof with a short overhang and staggered shingles.
  for (let y = 12; y <= 75; y++) {
    const half = Math.round(12 + (y - 12) * 1.85)
    fillRect(b, 128 - half, y, half * 2, 1, y % 9 === 0 ? 'woodDeep' : 'rugShade')
    if (y % 9 > 1) {
      for (let x = 128 - half + 8 + (Math.floor(y / 9) % 2) * 9; x < 128 + half - 2; x += 19) {
        b.set(x, y, 'rugDeep')
      }
    }
  }
  fillRect(b, 0, 75, 256, 4, 'woodDeep')
  // Door and porch step sit on the front edge of the footprint.
  bevelRamp(b, 116, 94, 25, 53, 'wood')
  fillRect(b, 120, 99, 17, 44, 'woodShade')
  fillRect(b, 124, 103, 9, 13, 'warnLit')
  b.set(134, 127, 'warnLit')
  fillRect(b, 107, 147, 43, 5, 'wallLit')
  fillRect(b, 102, 152, 53, 4, 'wallShade')
  for (const x of [36, 173]) {
    bevelRamp(b, x, 94, 43, 36, 'wood')
    fillRect(b, x + 4, 98, 35, 27, 'warnLit')
    fillRect(b, x + 20, 98, 3, 27, 'woodShade')
    fillRect(b, x + 4, 111, 35, 2, 'woodShade')
    fillRect(b, x - 2, 130, 47, 3, 'woodDeep')
  }
  fillRect(b, 145, 92, 4, 7, 'warnLit')
}

const BUILDERS = {
  house: drawHouse,
  desk: drawDesk,
  hubTerminal: drawHubTerminal,
  laptopTable: drawLaptopTable,
  signInTable: drawSignInTable,
  printer: drawPrinter,
  foldingChair: drawFoldingChair,
  officeChair: drawOfficeChair,
  roundTable: drawRoundTable,
  noticeboard: drawNoticeboard,
  whiteboard: drawWhiteboard,
  poster: drawPoster,
  banner: drawBanner,
  plant: drawPlant,
  trashCan: drawTrashCan,
  vending: drawVending,
  coffeeUrn: drawCoffeeUrn,
  shelf: drawShelf,
  boxStack: drawBoxStack,
  rugLobby: drawRugLobby,
  eventTable: drawEventTable,
  bed: drawBed,
  lamp: drawLamp,
  fridge: drawFridge,
  // Street. The drawings live in `vehicles.ts` next to the cars they belong to;
  // the registry keys stay here so every prop is still declared in one table.
  // A parked car is four props, one per direction, because a car parked along a kerb
  // lies along it. `car` is the one the street scene uses for your own car and it wears
  // your livery; the three roadside orientations carry three of the fleet's, because one
  // buffer per key means one car per key, and a row of identical parked cars is worse
  // than a row of four different ones. Which livery a direction happens to wear is
  // arbitrary, and the only thing it must not be is yours: a stranger's car parked by
  // the kerb in your own paint is a car you own, and you did not own it an hour ago.
  car: (b) => drawParkedCar(b, 'right', 'you'),
  carEast: (b) => drawParkedCar(b, 'right', 'traffic4'),
  carWest: (b) => drawParkedCar(b, 'left', 'traffic2'),
  carNorth: (b) => drawParkedCar(b, 'up', 'traffic1'),
  carSouth: (b) => drawParkedCar(b, 'down', 'traffic3'),
  streetlight: drawStreetlight,
  hydrant: drawHydrant,
  // Roadside. Solid, tall where a tree is, and the only thing between a driver and
  // the far side of the map, so they are drawn to be seen from a long way off.
  tree: drawTree,
  bush: drawBush,
  rock: drawRock,
  fence: drawFence,
} satisfies Record<PropKey, (b: SpriteBuffer) => void>

/**
 * Wall-mounted props hang on the shell and the lobby rug lies flat on the
 * floor: neither casts a ground shadow onto anything.
 */
const NO_SHADOW: readonly PropKey[] = ['noticeboard', 'whiteboard', 'poster', 'banner', 'rugLobby', 'house']

/**
 * Every PropKey -> its buffer at `meta.w * TILE` x `meta.visualH * TILE`,
 * sizes read straight from PROP_META. Pure and deterministic; never calls
 * toCanvas — the registry bakes.
 */
export function buildProps(): Map<PropKey, SpriteBuffer> {
  const props = new Map<PropKey, SpriteBuffer>()
  for (const key of Object.keys(PROP_META) as PropKey[]) {
    const meta = PROP_META[key]
    const b = new SpriteBuffer(meta.w * TILE, meta.visualH * TILE)
    BUILDERS[key](b)
    autoOutline(b)
    if (!NO_SHADOW.includes(key)) {
      // last, so the halo sits outside the ink outline instead of outlining itself
      groundShadow(b, Math.floor(b.width / 2), b.height - 2, Math.floor(b.width / 2) - 4, 2)
    }
    props.set(key, b)
  }
  return props
}
