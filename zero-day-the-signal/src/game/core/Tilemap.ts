/**
 * Tilemap — a room's walkable data.
 *
 * Parses a RoomDef's ASCII rows through its legend into a flat tile array,
 * merges prop solidity (from PROP_META footprints, not sprite size) into a
 * single solidity map, and answers the world's collision and interaction
 * queries. Parsing is forgiving: a typo in a room file warns and degrades to
 * 'none' rather than black-screening the game.
 */

import { PROP_META, TILE, TILE_META } from './types'
import { propCollisionBounds, propSpriteBounds, rectanglesOverlap } from './propGeometry'
import type {
  Direction,
  InteractableDef,
  PropPlacement,
  Rect,
  RoomDef,
  TileKey,
  Vec2,
} from './types'

const DIRECTION_VECTORS: Record<Direction, Vec2> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
}

/** Inclusive point test. Reach answers are per-pixel, so edges count. */
function pointInRect(rect: Rect, point: Vec2): boolean {
  return (
    point.x >= rect.x && point.x <= rect.x + rect.w &&
    point.y >= rect.y && point.y <= rect.y + rect.h
  )
}

/**
 * The band of floor an approach to a trigger tile comes from: exactly one tile wide,
 * on the side the trigger is used FROM. A trigger authored `facing: 'up'` is used by
 * someone standing below it and looking up, so its band is the row of tiles directly
 * under it.
 *
 * This is deliberately NOT a padded copy of the tile. Padding every side is what made a
 * row of wall triggers overlap each other, and since they all share a facing, the row
 * tied and an arbitrary trigger answered.
 */
function approachBand(inner: Rect, facing: Direction): Rect {
  const v = DIRECTION_VECTORS[facing]
  return {
    x: inner.x - v.x * TILE,
    y: inner.y - v.y * TILE,
    w: v.x === 0 ? inner.w : TILE,
    h: v.y === 0 ? inner.h : TILE,
  }
}

/**
 * One way in to an interactable, and the rule used to judge it. `trigger` rects are the
 * authored tile(s) and are tested exactly; `prop` rects are footprints and are tested
 * from anywhere in their padded reach, facing inward.
 */
type ReachRect = { kind: 'trigger' | 'prop'; inner: Rect; outer: Rect }

/**
 * Collision is queried here, but the SHAPE of a moving actor belongs to the actor
 * (`world/entities.ts` exports `ENTITY_HITBOX`). This module takes a box and answers
 * yes/no; it never decides how big an entity is.
 */
export class Tilemap {
  readonly room: RoomDef
  /** Flat width*height grid of tile keys. */
  private readonly tiles: TileKey[]
  /** Flat solidity map: solid tile OR covered by a solid prop footprint. */
  private readonly solid: Uint8Array
  private readonly propColliders: Rect[]
  private readonly interactionTargets: InteractableDef[]
  private readonly linkedProps = new Map<string, PropPlacement>()
  /** Per-interactable reach rectangles, built on first use. Rooms never mutate. */
  private readonly interactionCache = new Map<string, ReachRect[]>()
  /** Flat grid: first prop whose footprint covers the tile, else null. */
  private readonly propGrid: (PropPlacement | null)[]

  constructor(room: RoomDef) {
    this.room = room
    const width = Math.max(0, room.width)
    const height = Math.max(0, room.height)
    const size = width * height
    const tiles = new Array<TileKey>(size).fill('none')
    const solid = new Uint8Array(size)
    const propGrid = new Array<(PropPlacement | null)>(size).fill(null)
    const legend = room.legend

    if (room.rows.length !== height) {
      console.warn(
        `[ZeroDay] room ${room.meta.id} has ${room.rows.length} rows, expected ${height}`,
      )
    }

    for (let ty = 0; ty < height; ty++) {
      const row = room.rows[ty] ?? ''
      if (row.length !== width) {
        console.warn(
          `[ZeroDay] room ${room.meta.id} row ${ty} has length ${row.length}, expected ${width}`,
        )
      }
      for (let tx = 0; tx < width; tx++) {
        const ch = row[tx]
        let key: TileKey = 'none'
        if (ch === undefined) {
          // Row shorter than declared width: the tail degrades to 'none' (solid).
        } else if (legend[ch] === undefined) {
          console.warn(
            `[ZeroDay] room ${room.meta.id} row ${ty} has unknown tile char "${ch}"`,
          )
        } else {
          key = legend[ch] ?? 'none'
        }
        const i = ty * width + tx
        tiles[i] = key
        if (TILE_META[key].solid) solid[i] = 1
      }
    }

    for (const p of room.props) {
      const meta = PROP_META[p.key]
      if (!meta) continue // an art-side typo must not crash collision setup
      // Furniture may sit between tile centres for symmetrical arrangements.
      for (let ty = Math.floor(p.y); ty < Math.ceil(p.y + meta.h); ty++) {
        for (let tx = Math.floor(p.x); tx < Math.ceil(p.x + meta.w); tx++) {
          if (tx < 0 || ty < 0 || tx >= width || ty >= height) continue
          const i = ty * width + tx
          if (propGrid[i] === null) propGrid[i] = p
        }
      }
    }

    this.propColliders = room.props.map(propCollisionBounds).filter((box): box is Rect => box !== null)
    this.interactionTargets = [...room.interactables]
    for (const prop of room.props) {
      if (prop.interactableId) this.linkedProps.set(prop.interactableId, prop)
    }
    this.tiles = tiles
    this.solid = solid
    this.propGrid = propGrid
  }

  /** Tile coord -> TileKey, 'none' outside bounds. */
  tileAt(tx: number, ty: number): TileKey {
    const x = Math.floor(tx)
    const y = Math.floor(ty)
    if (x < 0 || y < 0 || x >= this.room.width || y >= this.room.height) return 'none'
    return this.tiles[y * this.room.width + x] ?? 'none'
  }

  isSolidTile(tx: number, ty: number): boolean {
    return TILE_META[this.tileAt(tx, ty)].solid
  }

  /** Solidity from tiles AND props at a world-space point. */
  isSolidWorld(x: number, y: number): boolean {
    return this.isBlocked({ x, y, w: 1, h: 1 })
  }

  /**
   * Axis-aligned collision test for a moving box (the player's test).
   * Check the shell tiles first, then the individual furniture rectangles.
   */
  isBlocked(box: Rect): boolean {
    const w = this.room.width
    const h = this.room.height
    // `-1` on the max edge keeps a box whose right edge exactly touches a tile
    // boundary (x + w === tileStart) out of the neighbour tile.
    const tx0 = Math.floor(box.x / TILE)
    const tx1 = Math.ceil((box.x + box.w) / TILE) - 1
    const ty0 = Math.floor(box.y / TILE)
    const ty1 = Math.ceil((box.y + box.h) / TILE) - 1
    for (let ty = ty0; ty <= ty1; ty++) {
      if (ty < 0 || ty >= h) return true // outside the room is solid
      for (let tx = tx0; tx <= tx1; tx++) {
        if (tx < 0 || tx >= w) return true
        if (this.solid[ty * w + tx]) return true
      }
    }
    return this.propColliders.some((prop) => rectanglesOverlap(box, prop))
  }

  /**
   * Where an interactable can actually be used from.
   *
   * Two sources, unioned, measured DIFFERENTLY:
   *
   *  - a prop's FOOTPRINT (its tiles, not its artwork), padded by a tile. This is what
   *    makes wide or tall furniture usable from anywhere along its front edge: a
   *    2-tile-tall vending machine has solid pixels ending well above the floor tile in
   *    front of it, and measuring to the artwork means the authored tile puts you 42px
   *    away and out of range — which is how the hub terminal once became impossible to
   *    use, the only tile in range being behind the desk.
   *  - the authored trigger tile, EXACTLY. A trigger tile is not a shape with a front
   *    edge, it is a named square of floor: "stand here, press E". Padded, its one-tile
   *    halo reaches into the neighbouring trigger's tile, and since every trigger on a
   *    wall row has the same authored facing, the whole row ties at distance zero and
   *    whichever id came first in the room file answers. That is how "Use the hub
   *    terminal" started answering "Talk to Maya".
   *
   * `inner` is the thing itself, `outer` is the region a use is possible from, and
   * `kind` says which of the two rules above to apply.
   */
  private interactionRects(item: InteractableDef): ReachRect[] {
    const rects = this.interactionCache.get(item.id)
    if (rects) return rects

    const built: ReachRect[] = []
    const addProp = (inner: Rect) => {
      built.push({
        kind: 'prop',
        inner,
        outer: { x: inner.x - TILE, y: inner.y - TILE, w: inner.w + TILE * 2, h: inner.h + TILE * 2 },
      })
    }
    const addTrigger = (inner: Rect) => {
      built.push({ kind: 'trigger', inner, outer: inner })
    }

    const prop = this.linkedProps.get(item.id)
    if (prop) {
      const meta = PROP_META[prop.key]
      if (meta) addProp({ x: prop.x * TILE, y: prop.y * TILE, w: meta.w * TILE, h: meta.h * TILE })
    }
    addTrigger({
      x: item.x * TILE,
      y: item.y * TILE,
      w: (item.span?.w ?? 1) * TILE,
      h: (item.span?.h ?? 1) * TILE,
    })

    this.interactionCache.set(item.id, built)
    return built
  }

  /**
   * Find the usable object the actor is AT, from their feet.
   *
   * Ranked by KIND of contact, then by aim, and only last by distance:
   *
   *  3. standing INSIDE an authored trigger tile — the room named this square for this
   *     object, so position alone is unambiguous intent and nothing may outrank it;
   *  2. one tile off, facing into a trigger tile whose authored `facing` says it is
   *     used from that side (this is what a wall poster needs: you cannot stand inside
   *     the wall, so the tile in front of it is the approach);
   *  1. within reach of a prop's footprint, facing it — wide and tall furniture;
   *  0. not in range.
   *
   * Distance last, which is how this worked originally, picks the wrong object at a
   * busy desk, and a padded trigger tile makes a whole wall row tie at zero: the hub
   * terminal's trigger once answered with Maya, because her reach rect grazed it.
   */
  interactableNear(
    player: Vec2,
    facing: Direction,
    eligible: (item: InteractableDef) => boolean = () => true,
  ): InteractableDef | null {
    const direction = DIRECTION_VECTORS[facing]
    // The feet, pulled up slightly so the test sits on the floor you are standing
    // on rather than on the toe of the sprite.
    const point = { x: player.x, y: player.y - 6 }
    let best: InteractableDef | null = null
    let bestTier = 0
    let bestDistance = Infinity

    for (const item of this.interactionTargets) {
      if (!eligible(item)) continue

      let tier = 0
      let distance = Infinity

      for (const rect of this.interactionRects(item)) {
        if (rect.kind === 'trigger') {
          if (pointInRect(rect.inner, point)) {
            tier = Math.max(tier, 3)
            distance = 0
            continue
          }
          // The approach tile: the square directly behind the trigger, measured against
          // the direction it is authored to be used from. It is always exactly one tile
          // away, so two triggers a tile apart can never claim each other's tile.
          const approach = item.facing === facing && pointInRect(approachBand(rect.inner, facing), point)
          if (approach) {
            tier = Math.max(tier, 2)
            distance = TILE
          }
          continue
        }

        if (!pointInRect(rect.outer, point)) continue

        const nearX = Math.max(rect.inner.x, Math.min(point.x, rect.inner.x + rect.inner.w))
        const nearY = Math.max(rect.inner.y, Math.min(point.y, rect.inner.y + rect.inner.h))
        const dx = nearX - point.x
        const dy = nearY - point.y
        const dist = Math.hypot(dx, dy)
        // Inside the thing itself (a walkable mat, the front of a desk) always counts.
        // Otherwise you must be facing it: the nearest point has to lie in the direction
        // you are looking, so walking away from a desk does not grab it.
        if (dist >= 0.5 && dx * direction.x + dy * direction.y <= 0) continue

        if (dist < distance) distance = dist
        tier = Math.max(tier, 1)
      }

      if (tier === 0) continue
      if (tier > bestTier || (tier === bestTier && distance < bestDistance)) {
        best = item
        bestTier = tier
        bestDistance = distance
      }
    }
    return best
  }

  /** World-space top centre for overlays attached to a usable object. */
  interactionAnchor(item: InteractableDef): Vec2 {
    const prop = this.linkedProps.get(item.id)
    if (prop) {
      const bounds = propSpriteBounds(prop)
      return { x: bounds.x + bounds.w / 2, y: bounds.y }
    }
    return { x: item.x * TILE + TILE / 2, y: item.y * TILE }
  }

  /** Prop occupying this tile, or null. */
  propAtTile(tx: number, ty: number): PropPlacement | null {
    const x = Math.floor(tx)
    const y = Math.floor(ty)
    if (x < 0 || y < 0 || x >= this.room.width || y >= this.room.height) return null
    return this.propGrid[y * this.room.width + x] ?? null
  }

  /** Room size in art pixels. */
  worldSize(): { w: number; h: number } {
    return { w: this.room.width * TILE, h: this.room.height * TILE }
  }

  /** Top-left corner of a tile, in art pixels. */
  tileToWorld(tx: number, ty: number): Vec2 {
    return { x: tx * TILE, y: ty * TILE }
  }

  /** Tile containing a world-space point. */
  worldToTile(x: number, y: number): Vec2 {
    return { x: Math.floor(x / TILE), y: Math.floor(y / TILE) }
  }
}
