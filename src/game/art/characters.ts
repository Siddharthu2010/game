import { SpriteBuffer } from './SpriteBuffer'
import type { ColorSlot } from './palette'
import { ACCENTS } from './palette'
import { autoOutline, fillRect, groundShadow } from './primitives'
import { characterFrame, DIRECTIONS, WALK_FRAMES } from '../core/types'
import type { CharacterKey, Direction } from '../core/types'

/**
 * The cast. Four people, one rig, forty-eight frames.
 *
 * Everything here is drawn by ONE parametric function (`buildPose`). A
 * character is not a separate drawing — it is that pose recoloured through
 * `swap()` plus a handful of silhouette numbers. That is what keeps `you`
 * looking like he shares a building, a light source and a pencil with Maya.
 *
 * Geometry (16x22, art pixels):
 *  - Content lives in columns 2..13 so `autoOutline`'s 1px ink stays inside
 *    columns 1..14 and columns 0 and 15 remain fully transparent — the
 *    renderer centres horizontally, and a clipped outline would read as a
 *    shaved silhouette.
 *  - The head occupies rows 2..9 (8px — a 2-head-tall chibi), the shirt rows
 *    10..hem, trousers and shoes rows hem+1..20. The shoes sit on row 20 and
 *    their ink outline lands on row 21, so the sprite's bottom edge is the
 *    inked underside of the feet: when the renderer pins the bottom edge to
 *    the feet, the character stands ON the floor instead of floating over it.
 *  - Light from the TOP-LEFT everywhere: accent `lit` on top/left edges,
 *    accent `deep` (or `inkSoft` for hair) on bottom/right. Never inverted.
 *
 * Walk cycle: frame 0 is idle; frames 1 and 2 are the two contact poses.
 * For down/up the leg placements of frame 2 are the exact horizontal mirror
 * of frame 1's (x -> 15 - x), so alternating 1 and 2 is a real stride
 * cycle, not two arbitrary stances. Side view cannot mirror (it would flip
 * the facing), so it alternates spread/passing — the standard 2-frame walk.
 *
 * `swap()` does all the characterisation: `buildPose` draws every body with
 * placeholder slots (the `BASE` constants) and `applyIdentity` replaces them
 * with the character's accent ramp and skin/hair slots.
 */

const W = 16
const H = 22

/** Which way the rig faces. `side` is authored once, facing right. */
type Facing = 'down' | 'up' | 'side'

/** The silhouette numbers a character contributes to the shared rig. */
interface Shape {
  /** Hair's top row while idle. Walk frames drop the head 1px (a bob). */
  headTop: number
  /** Row the hanging hair reaches (over the shoulders for Maya). */
  hairBottom: number
  /** Last shirt row. Alvarez's longer hem is most of her height read. */
  hem: number
  /** Lanyard + badge (Devon only). */
  badge: boolean
}

interface Identity {
  key: CharacterKey
  hair: ColorSlot
  skin: { base: ColorSlot; lit: ColorSlot; deep: ColorSlot }
  shape: Shape
}

/**
 * Placeholder slots `buildPose` always draws with. Devon's identity happens
 * to equal these, so his frames are literally the base body unswapped.
 */
const BASE = {
  hair: 'hairDark',
  skin: 'skin',
  skinLit: 'skinLit',
  skinDeep: 'skinDeep',
  top: 'devon',
  topLit: 'devonLit',
  topDeep: 'devonDeep',
} as const satisfies Record<string, ColorSlot>

/**
 * Skins: only two ramps exist, so they pair diagonally — you/maya light vs
 * devon/alvarez deep. The pairs are broken apart by hair, accent and
 * silhouette, and the player gets `skin` as required.
 */
const CAST: Record<CharacterKey, Identity> = {
  you: {
    // The least saturated accent in the palette is already what `you`
    // swaps to — an ordinary person in an ordinary grey-blue fleece.
    key: 'you',
    hair: 'hairDark',
    skin: { base: 'skin', lit: 'skinLit', deep: 'skinDeep' },
    shape: { headTop: 2, hairBottom: 8, hem: 15, badge: false },
  },
  maya: {
    // Shoulder-length hair (row 12) drawn AFTER the sleeves, so it falls in
    // front of her arms — the single cue that reads "long hair" at 16px.
    key: 'maya',
    hair: 'hairMid',
    skin: { base: 'skin2', lit: 'skin2Lit', deep: 'skin2Deep' },
    shape: { headTop: 2, hairBottom: 12, hem: 15, badge: false },
  },
  devon: {
    // Short hair like yours; the lanyard and badge do the characterising.
    key: 'devon',
    hair: 'hairMid',
    skin: { base: 'skin', lit: 'skinLit', deep: 'skinDeep' },
    shape: { headTop: 2, hairBottom: 8, hem: 15, badge: true },
  },
  alvarez: {
    // Older read: gray hair, crown a row higher (she is the tallest
    // silhouette), and a coat hem one row lower — long, not lumpy.
    key: 'alvarez',
    hair: 'hairGray',
    skin: { base: 'skin2', lit: 'skin2Lit', deep: 'skin2Deep' },
    shape: { headTop: 1, hairBottom: 9, hem: 16, badge: false },
  },
}

/**
 * Rect shaded like every other bevel in the game — but with explicit accent
 * slots instead of a Ramp, because `swap()` recolours by slot identity.
 */
function bevelFill(
  b: SpriteBuffer,
  x: number,
  y: number,
  w: number,
  h: number,
  base: ColorSlot,
  lit: ColorSlot,
  deep: ColorSlot,
): void {
  fillRect(b, x, y, w, h, base)
  fillRect(b, x, y, w, 1, lit)
  fillRect(b, x, y, 1, h, lit)
  fillRect(b, x, y + h - 1, w, 1, deep)
  fillRect(b, x + w - 1, y, 1, h, deep)
}

/* -------------------------------------------------------------------------- */
/* the rig                                                                    */
/* -------------------------------------------------------------------------- */

function buildPose(facing: Facing, frame: number, shape: Shape): SpriteBuffer {
  const b = new SpriteBuffer(W, H)
  const walk = frame !== 0
  // The contact poses drop the head 1px — a bob that keeps the 2-frame
  // cycle from looking like stop-motion cutouts sliding on a rail.
  const T = shape.headTop + (walk ? 1 : 0)
  const hem = shape.hem
  const pantsTop = hem + 1

  // Draw order is load-bearing: neck -> shirt -> trousers/feet -> face ->
  // hair, so Maya's long hair lands OVER her sleeves and the face punches
  // through the shirt collar on the dropped frames.

  /* neck — visible only on Alvarez, whose head sits a row higher */
  fillRect(b, 6, T + 8, 4, 2, BASE.skinDeep)

  /* shirt */
  if (facing === 'side') {
    bevelFill(b, 5, 10, 5, hem - 9, BASE.top, BASE.topLit, BASE.topDeep)
  } else {
    bevelFill(b, 5, 10, 6, hem - 9, BASE.top, BASE.topLit, BASE.topDeep)
    // sleeves: the left catches the light, the right falls away
    fillRect(b, 4, 10, 1, 4, BASE.top)
    b.set(4, 10, BASE.topLit)
    fillRect(b, 11, 10, 1, 4, BASE.top)
    b.set(11, 12, BASE.topDeep)
    b.set(11, 13, BASE.topDeep)
    if (facing === 'down' && shape.badge) {
      // lanyard V + badge card — `wallLit` is the palest neutral in the
      // palette, so the badge reads without inventing a white slot
      b.set(6, 10, BASE.topDeep)
      b.set(7, 11, BASE.topDeep)
      b.set(8, 11, BASE.topDeep)
      b.set(9, 10, BASE.topDeep)
      fillRect(b, 7, 12, 2, 2, 'wallLit')
      b.set(8, 13, 'inkSoft')
    }
  }

  /* hands — they swing 1px opposite the feet while walking */
  if (facing === 'side') {
    fillRect(b, 9, 10, 2, 4, BASE.top)
    b.set(9, 10, BASE.topLit)
    b.set(10, 12, BASE.topDeep)
    b.set(10, 13, BASE.topDeep)
    fillRect(b, 9, 14, 2, 1, BASE.skin)
    b.set(10, 14, BASE.skinDeep)
    if (shape.badge) {
      // a 2px sliver of badge visible ahead of the near arm
      b.set(8, 11, BASE.topDeep)
      b.set(8, 12, 'wallLit')
      b.set(8, 13, 'wallLit')
    }
  } else {
    const lDy = frame === 1 ? -1 : frame === 2 ? 1 : 0
    b.set(4, 14 + lDy, BASE.skin)
    b.set(11, 14 - lDy, BASE.skin)
  }

  /* trousers */
  if (facing === 'side') {
    fillRect(b, 6, pantsTop, 3, 19 - pantsTop, 'cloth')
    fillRect(b, 8, pantsTop, 1, 19 - pantsTop, 'clothDeep')
  } else {
    fillRect(b, 6, pantsTop, 4, 19 - pantsTop, 'cloth')
    fillRect(b, 9, pantsTop, 1, 19 - pantsTop, 'clothDeep')
  }

  /* feet — the whole walk lives here */
  if (facing === 'side') {
    if (frame === 1) {
      // spread: stride foot planted ahead, back foot toe-off 1px up
      fillRect(b, 8, 19, 3, 2, 'clothDeep')
      fillRect(b, 5, 18, 2, 2, 'clothDeep')
    } else if (frame === 2) {
      // passing: weight on the foot under the body, free knee tucked up
      fillRect(b, 7, 19, 2, 2, 'clothDeep')
      fillRect(b, 5, 17, 2, 2, 'clothDeep')
    } else {
      // idle: legs together in profile read as one solid foot block
      fillRect(b, 6, 19, 4, 2, 'clothDeep')
    }
  } else if (frame === 1) {
    // left leg forward, right leg lifted under the body
    fillRect(b, 4, 19, 2, 2, 'clothDeep')
    fillRect(b, 8, 18, 2, 2, 'clothDeep')
  } else if (frame === 2) {
    // the exact x -> 15 - x mirror of frame 1's feet: mirror-compatible stride
    fillRect(b, 10, 19, 2, 2, 'clothDeep')
    fillRect(b, 6, 18, 2, 2, 'clothDeep')
  } else {
    // idle: two 2px shoes splayed out with a 2px gap the outline fills,
    // so feet stay two feet even at 1x
    fillRect(b, 5, 19, 2, 2, 'clothDeep')
    fillRect(b, 9, 19, 2, 2, 'clothDeep')
  }

  /* face — down and side only; `up` has none */
  if (facing === 'down') {
    fillRect(b, 5, T + 3, 6, 5, BASE.skin)
    fillRect(b, 5, T + 3, 6, 1, BASE.skinLit)
    for (let py = T + 4; py <= T + 6; py++) b.set(5, py, BASE.skinLit)
    fillRect(b, 10, T + 3, 1, 5, BASE.skinDeep)
    fillRect(b, 5, T + 7, 6, 1, BASE.skinDeep)
    // fringe corners frame the face
    b.set(5, T + 3, BASE.hair)
    b.set(10, T + 3, BASE.hair)
    b.set(6, T + 4, 'inkSoft')
    b.set(9, T + 4, 'inkSoft')
    b.set(8, T + 6, 'inkSoft')
  } else if (facing === 'side') {
    fillRect(b, 8, T + 3, 3, 5, BASE.skin)
    fillRect(b, 8, T + 3, 3, 1, BASE.skinLit)
    fillRect(b, 10, T + 3, 1, 5, BASE.skinDeep)
    // one eye, and a nose pixel that breaks the silhouette so a mirrored
    // profile is instantly a face, not a rectangle
    b.set(9, T + 4, 'inkSoft')
    b.set(11, T + 5, BASE.skin)
  }

  /* hair — last, so long hair falls in front of everything it should */
  if (facing === 'down') {
    fillRect(b, 4, T, 8, 3, BASE.hair)
    b.set(6, T + 1, 'inkSoft')
    b.set(9, T + 2, 'inkSoft')
    fillRect(b, 4, T + 1, 1, shape.hairBottom - T, BASE.hair)
    fillRect(b, 11, T + 1, 1, shape.hairBottom - T, 'inkSoft')
  } else if (facing === 'up') {
    // back of the head: hair must cover the whole skull (never the face
    // skin showing through) and end at the nape, row 9 minimum.
    const bottom = Math.max(shape.hairBottom, 9)
    fillRect(b, 4, T, 8, bottom - T + 1, BASE.hair)
    fillRect(b, 11, T + 1, 1, bottom - T - 1, 'inkSoft')
    // staggered vertical dashes = strands; without them this is a blob
    fillRect(b, 6, T + 2, 1, 2, 'inkSoft')
    fillRect(b, 8, T + 4, 1, 2, 'inkSoft')
    fillRect(b, 9, T + 6, 1, 2, 'inkSoft')
  } else {
    fillRect(b, 4, T, 7, 3, BASE.hair)
    const backBottom = Math.max(shape.hairBottom, 9)
    fillRect(b, 4, T + 3, 4, backBottom - T - 2, BASE.hair)
    // hair meets face at column 7 — shade that edge so the head reads as
    // hair BEHIND a face rather than one flat slab
    fillRect(b, 7, T + 5, 1, 3, 'inkSoft')
    fillRect(b, 4, backBottom, 4, 1, 'inkSoft')
  }

  return b
}

/* -------------------------------------------------------------------------- */
/* identity + assembly                                                        */
/* -------------------------------------------------------------------------- */

/** Recolour a base-pose body into one person. Slots are exclusive per
 *  material (hair / skin / top), so the swaps are order-independent. */
function applyIdentity(b: SpriteBuffer, id: Identity): void {
  const acc = ACCENTS[id.key]
  b.swap(BASE.hair, id.hair)
  b.swap(BASE.skin, id.skin.base)
  b.swap(BASE.skinLit, id.skin.lit)
  b.swap(BASE.skinDeep, id.skin.deep)
  b.swap(BASE.top, acc.base)
  b.swap(BASE.topLit, acc.lit)
  b.swap(BASE.topDeep, acc.deep)
}

function buildFrame(id: Identity, dir: Direction, frame: number): SpriteBuffer {
  const facing: Facing = dir === 'down' ? 'down' : dir === 'up' ? 'up' : 'side'
  let b = buildPose(facing, frame, id.shape)
  applyIdentity(b, id)
  // ONE side profile is authored (facing right); `left` is its mirror, which
  // is the only way to guarantee the two profiles are exact opposites.
  // Mirroring before outlining also keeps the light-source shading correct:
  // the flip carries the top-left lighting to the top-right of the face,
  // which is what a left-facing body under the same light shows.
  if (facing === 'side' && dir === 'left') b = b.mirrored()
  autoOutline(b)
  // Shadow verdict: idle-only wins. Walking frames alternate feet at 2px
  // precision and any baked shadow pixels flicker against floor colour as
  // they jitter under the shoes; the idle pose is the one the player reads
  // up close (during dialogue), so only it carries the ground contact.
  // cx=8 puts it right-of-centre, away from the top-left light.
  if (frame === 0) groundShadow(b, 8, 21, 5, 2)
  return b
}

/**
 * Every character sprite the registry should bake:
 * 4 characters x 4 directions x 3 frames = 48 `characterFrame()` keys,
 * each buffer 16x22, bottom row anchored at the feet.
 */
export function buildCharacters(): Map<string, SpriteBuffer> {
  const sprites = new Map<string, SpriteBuffer>()
  for (const id of Object.values(CAST)) {
    for (const dir of DIRECTIONS) {
      for (let frame = 0; frame < WALK_FRAMES; frame++) {
        sprites.set(characterFrame(id.key, dir, frame), buildFrame(id, dir, frame))
      }
    }
  }
  return sprites
}
