import { PROP_META, TILE } from './types'
import type { PropKey, PropPlacement, Rect } from './types'

// Bounds in sprite pixels, excluding transparent margins and ground shadows.
// The sprite is bottom-aligned with the placement's footprint by the renderer.
const SOLID_BOUNDS: Partial<Record<PropKey, Rect | null>> = {
  desk: { x: 1, y: 19, w: 62, h: 13 },
  printer: { x: 3, y: 9, w: 26, h: 19 },
  coffeeUrn: { x: 6, y: 3, w: 21, h: 28 },
  trashCan: { x: 7, y: 5, w: 18, h: 26 },
  laptopTable: { x: 1, y: 7, w: 62, h: 25 },
  signInTable: { x: 1, y: 8, w: 62, h: 24 },
  hubTerminal: { x: 3, y: 30, w: 58, h: 34 },
  shelf: { x: 2, y: 4, w: 60, h: 60 },
  vending: { x: 2, y: 2, w: 28, h: 60 },
  fridge: { x: 3, y: 2, w: 26, h: 60 },
  plant: { x: 7, y: 9, w: 18, h: 55 },
  lamp: { x: 7, y: 0, w: 18, h: 61 },
  foldingChair: { x: 6, y: 5, w: 20, h: 26 },
  officeChair: { x: 7, y: 5, w: 19, h: 27 },
  roundTable: { x: 4, y: 6, w: 24, h: 25 },
  eventTable: { x: 1, y: 7, w: 94, h: 25 },
  noticeboard: null,
  whiteboard: null,
  poster: null,
  banner: null,
  /**
   * The body, not the sprite: a bumper you can brush past is a lane you can use.
   * A car parked along a north-south kerb is the same body turned, so its bounds are
   * turned with it — a 56x28 box on a 32x64 sprite would be a wall nobody can see.
   */
  car: { x: 4, y: 2, w: 56, h: 28 },
  carEast: { x: 4, y: 2, w: 56, h: 28 },
  carWest: { x: 4, y: 2, w: 56, h: 28 },
  carNorth: { x: 2, y: 4, w: 28, h: 56 },
  carSouth: { x: 2, y: 4, w: 28, h: 56 },
  /** Only the post's foot. A lamp head is 96px of sky, not a wall. */
  streetlight: { x: 11, y: 84, w: 12, h: 12 },
  hydrant: { x: 8, y: 10, w: 16, h: 22 },
  /**
   * Roadside. A tree is solid at the TRUNK only: the canopy is 64px of leaves above
   * your head, and driving under one is what trees are for. A bush, a rock and a fence
   * are solid almost as drawn, because they are the things a driver must not drive
   * through — out here they are the wall.
   */
  tree: { x: 12, y: 72, w: 8, h: 24 },
  bush: { x: 4, y: 13, w: 24, h: 18 },
  rock: { x: 4, y: 13, w: 24, h: 18 },
  fence: { x: 0, y: 8, w: 32, h: 23 },
}

export function propSpriteBounds(prop: PropPlacement): Rect {
  const meta = PROP_META[prop.key]
  return {
    x: prop.x * TILE,
    y: (prop.y + meta.h - meta.visualH) * TILE,
    w: meta.w * TILE,
    h: meta.visualH * TILE,
  }
}

export function propCollisionBounds(prop: PropPlacement): Rect | null {
  if (!PROP_META[prop.key].solid) return null
  const sprite = propSpriteBounds(prop)
  const local = SOLID_BOUNDS[prop.key]
  if (local === null) return null
  if (!local) return sprite
  return { x: sprite.x + local.x, y: sprite.y + local.y, w: local.w, h: local.h }
}

export function rectanglesOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x &&
    a.y < b.y + b.h && a.y + a.h > b.y
}

export const PROP_NAMES: Record<PropKey, string> = {
  house: 'house',
  desk: 'desk', hubTerminal: 'hub terminal', laptopTable: 'laptop table',
  signInTable: 'sign-in table', printer: 'printer', foldingChair: 'folding chair',
  officeChair: 'office chair', roundTable: 'round table', noticeboard: 'noticeboard',
  whiteboard: 'whiteboard', poster: 'poster', banner: 'banner', plant: 'plant',
  trashCan: 'trash can', vending: 'vending machine', coffeeUrn: 'coffee urn',
  shelf: 'shelf', boxStack: 'boxes', rugLobby: 'rug', eventTable: 'event table',
  bed: 'bed', lamp: 'lamp', fridge: 'fridge',
  car: 'your car', carEast: 'parked car', carWest: 'parked car', carNorth: 'parked car', carSouth: 'parked car',
  streetlight: 'street lamp', hydrant: 'hydrant',
  tree: 'tree', bush: 'bush', rock: 'rock', fence: 'fence',
}
