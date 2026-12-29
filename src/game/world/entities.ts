import type { Direction, EntitySpawn, Rect, Vec2 } from '../core/types'
import { characterFrame, TILE } from '../core/types'

/**
 * Player and NPC behaviour.
 *
 * Deliberately does NOT import Tilemap. Collision arrives as a callback, so the
 * actor does not care whether the world is tiles, polygons or a hand-drawn mask.
 * It also keeps this module free of the render layer, which makes the movement
 * feel testable in isolation.
 */

/**
 * Collision query, supplied by whoever owns the world. An actor is a box, not a
 * point: sampling one pixel means the player's corners clip through wall edges.
 */
export type Collider = (box: Rect) => boolean

/**
 * The player's collision box, in art pixels. Smaller than a tile (32) and pinned
 * to the feet, so the player can stand "behind" furniture visually while still
 * being blocked by its footprint. Widening this is the usual cause of feeling
 * snagged on doorways.
 */
export const ENTITY_HITBOX = { w: 18, h: 12 } as const

/** Walking speed in art pixels per second (~2.9 tiles/sec). Feels unhurried. */
export const PLAYER_SPEED = 92

/** Steps per second while walking. Drives the 3-frame cycle. */
const STEPS_PER_SECOND = 6.2

const MOVEMENT_VS_SQ = 0.0001

export class Player {
  /** World-space position of the player's FEET, in art pixels. */
  readonly pos: Vec2
  facing: Direction = 'down'
  moving = false

  /** Fractional walk-cycle phase, 0..WALK_FRAMES. */
  private phase = 0
  private frame = 0

  constructor(start: Vec2, facing: Direction = 'down') {
    this.pos = { x: start.x, y: start.y }
    this.facing = facing
  }

  /** The collision box centred horizontally on the feet. */
  get hitbox(): Rect {
    return {
      x: Math.round(this.pos.x - ENTITY_HITBOX.w / 2),
      y: Math.round(this.pos.y - ENTITY_HITBOX.h),
      w: ENTITY_HITBOX.w,
      h: ENTITY_HITBOX.h,
    }
  }

  get tile(): Vec2 {
    return {
      x: Math.floor(this.pos.x / TILE),
      y: Math.floor((this.pos.y - 2) / TILE),
    }
  }

  get spriteKey(): string {
    return characterFrame('you', this.facing, this.moving ? this.frame : 0)
  }

  /**
   * Move with the axes resolved SEPARATELY. Trying X first and then Y (each against
   * the collider) is what lets the player slide smoothly along a wall instead of
   * sticking to it. Resolving both at once makes every corner a snag.
   */
  update(dt: number, move: { x: number; y: number }, collide: Collider): void {
    const magnitude = move.x * move.x + move.y * move.y
    this.moving = magnitude > MOVEMENT_VS_SQ

    if (this.moving) {
      // normalise so diagonals are not faster than cardinals
      const scale = Math.sqrt(magnitude)
      const stepX = (move.x / scale) * PLAYER_SPEED * dt
      const stepY = (move.y / scale) * PLAYER_SPEED * dt

      this.pos.x += stepX
      if (collide(this.hitbox)) this.pos.x -= stepX

      this.pos.y += stepY
      if (collide(this.hitbox)) this.pos.y -= stepY

      this.faceFor(move.x, move.y)
      this.phase += dt * STEPS_PER_SECOND
      this.frame = 1 + (Math.floor(this.phase) % 2)
    } else {
      // settle on the idle frame so the character does not freeze mid-stride
      this.phase = 0
      this.frame = 0
    }
  }

  /**
   * Which way the player looks. Horizontal wins over vertical when both are
   * pressed, because at this tile size a "diagonal" sprite would be needed and
   * there isn't one — facing sideways reads better than a lopsided down.
   */
  private faceFor(dx: number, dy: number): void {
    if (Math.abs(dx) > Math.abs(dy)) {
      this.facing = dx > 0 ? 'right' : 'left'
    } else {
      this.facing = dy > 0 ? 'down' : 'up'
    }
  }

  /** Teleport, e.g. on room change or story reposition. */
  place(pos: Vec2, facing?: Direction): void {
    this.pos.x = pos.x
    this.pos.y = pos.y
    this.phase = 0
    this.frame = 0
    if (facing) this.facing = facing
  }
}

/**
 * A non-player character. Static for the vertical slice: an NPC you can talk to
 * has to stay where the interaction prompt claims they are, so `pacing` is
 * supported by the room data but not driven here yet.
 */
export class Npc {
  readonly id: string
  readonly character: EntitySpawn['character']
  readonly pos: Vec2
  facing: Direction
  /** Tile the player stands on to talk to this NPC, if it has one. */
  readonly tile: Vec2

  constructor(spawn: EntitySpawn) {
    this.id = spawn.id
    this.character = spawn.character
    this.facing = spawn.facing
    this.pos = { x: spawn.x * TILE + TILE / 2, y: spawn.y * TILE + TILE - 2 }
    this.tile = { x: spawn.x, y: spawn.y }
  }

  get spriteKey(): string {
    // frame 0 always: a still NPC reads as waiting, not as a broken sprite
    return characterFrame(this.character, this.facing, 0)
  }
}

/** Centre of a tile, in world pixels, pinned to the floor line. */
export function tileToWorldFeet(tx: number, ty: number): Vec2 {
  return { x: tx * TILE + TILE / 2, y: ty * TILE + TILE - 2 }
}

/**
 * Middle of a tile, in world pixels. A car is positioned by its CENTRE (it has no
 * feet and no front edge to plant), so a spawn point means something slightly
 * different to a vehicle than it does to a person — one helper each, so neither has
 * to explain the difference at every call site.
 */
export function tileToWorldCentre(tx: number, ty: number): Vec2 {
  return { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 }
}
