/**
 * Camera — a window onto the world.
 *
 * Smoothly follows a target (dt-correct exponential lerp), clamps to the
 * world bounds, centres the world in the view when the world is smaller than
 * the viewport, and adds a decaying shake. The view origin is always rounded
 * to whole art pixels — sub-pixel origins are the #1 cause of blurry pixel art.
 */

import type { Rect, Vec2 } from './types'

/** Per-frame follow stiffness at 60fps; re-derived for the real dt below. */
const FOLLOW_K = 0.12
/** Per-frame shake decay multiplier at 60fps. */
const SHAKE_DECAY = 0.88
/** Shake below this many art pixels snaps to zero. */
const SHAKE_EPSILON = 0.1

export class Camera {
  private vw: number
  private vh: number
  private zoom: number
  /** Unclamped camera CENTRE in world px (fractional). */
  private cx = 0
  private cy = 0
  /** Clamped, ROUNDED top-left of the view in world px. */
  private originX = 0
  private originY = 0
  /** Last known world size, so resize() can re-clamp without new arguments. */
  private worldW = 0
  private worldH = 0
  private shake = 0
  private shakeX = 0
  private shakeY = 0
  /** Reused Vec2s — read their fields immediately, do not retain them. */
  private readonly view: Vec2 = { x: 0, y: 0 }
  private readonly shakeVec: Vec2 = { x: 0, y: 0 }

  constructor(viewportWidth: number, viewportHeight: number, zoom: number) {
    this.vw = Math.max(1, viewportWidth)
    this.vh = Math.max(1, viewportHeight)
    this.zoom = Math.max(1, Math.floor(zoom))
  }

  /** Snap instantly (on room entry). */
  snapTo(target: Vec2, worldWidthPx: number, worldHeightPx: number): void {
    this.cx = target.x
    this.cy = target.y
    this.clampToBounds(worldWidthPx, worldHeightPx)
  }

  /** Smooth follow, called each update with seconds elapsed. */
  follow(target: Vec2, dt: number, worldWidthPx: number, worldHeightPx: number): void {
    const d = Math.max(0, dt)
    // Exponential smoothing that is framerate-independent: `a` is the fraction
    // of the remaining gap closed in dt seconds, derived from the 60fps rate:
    //   a = 1 - (1 - k)^(dt * 60)
    // A 120fps frame closes half as much per frame, but twice as often.
    const a = 1 - Math.pow(1 - FOLLOW_K, d * 60)
    this.cx += (target.x - this.cx) * a
    this.cy += (target.y - this.cy) * a
    this.clampToBounds(worldWidthPx, worldHeightPx)
  }

  /** World-space top-left corner of the view, rounded to whole art pixels. */
  getViewOrigin(): Vec2 {
    this.view.x = this.originX
    this.view.y = this.originY
    return this.view
  }

  /**
   * The integer zoom actually in use. Published in the snapshot so the DOM
   * overlays can place windows over in-world machines without re-deriving the
   * engine's zoom and clamp rules in React.
   */
  getZoom(): number {
    return this.zoom
  }

  resize(viewportWidth: number, viewportHeight: number, zoom: number): void {
    this.vw = Math.max(1, viewportWidth)
    this.vh = Math.max(1, viewportHeight)
    this.zoom = Math.max(1, Math.floor(zoom))
    if (this.worldW > 0 && this.worldH > 0) this.clampToBounds(this.worldW, this.worldH)
  }

  /** Is a world-space rect on screen at all? */
  isVisible(rect: Rect): boolean {
    // Small margin so culling never pops objects in at the edge while the
    // screen is shaking.
    const margin = 16 + this.shake
    const viewW = this.vw / this.zoom
    const viewH = this.vh / this.zoom
    return (
      rect.x + rect.w > this.originX - margin &&
      rect.x < this.originX + viewW + margin &&
      rect.y + rect.h > this.originY - margin &&
      rect.y < this.originY + viewH + margin
    )
  }

  worldToScreen(p: Vec2): Vec2 {
    return { x: Math.round(p.x - this.originX), y: Math.round(p.y - this.originY) }
  }

  setShake(amount: number): void {
    this.shake = Math.max(0, amount)
  }

  /** Decay shake and compute its integer offset. Call once per update tick. */
  update(dt: number): void {
    const d = Math.max(0, dt)
    if (this.shake > 0) {
      // Same dt-correction as the follow lerp, applied to a decay rate.
      this.shake *= Math.pow(SHAKE_DECAY, d * 60)
      if (this.shake < SHAKE_EPSILON) this.shake = 0
      // Integer offsets only: a half-pixel shake smears every sprite it moves.
      this.shakeX = Math.round((Math.random() * 2 - 1) * this.shake)
      this.shakeY = Math.round((Math.random() * 2 - 1) * this.shake)
    } else {
      this.shakeX = 0
      this.shakeY = 0
    }
  }

  /** Current render offset from shake, in art pixels. */
  getShakeOffset(): Vec2 {
    this.shakeVec.x = this.shakeX
    this.shakeVec.y = this.shakeY
    return this.shakeVec
  }

  private clampToBounds(worldWidthPx: number, worldHeightPx: number): void {
    this.worldW = worldWidthPx
    this.worldH = worldHeightPx
    const viewW = this.vw / this.zoom
    const viewH = this.vh / this.zoom
    let ox = this.cx - viewW / 2
    let oy = this.cy - viewH / 2
    if (worldWidthPx <= viewW) {
      // World narrower than the view: centre it (origin goes negative).
      ox = (worldWidthPx - viewW) / 2
    } else {
      ox = Math.min(Math.max(ox, 0), worldWidthPx - viewW)
    }
    if (worldHeightPx <= viewH) {
      oy = (worldHeightPx - viewH) / 2
    } else {
      oy = Math.min(Math.max(oy, 0), worldHeightPx - viewH)
    }
    this.originX = Math.round(ox)
    this.originY = Math.round(oy)
  }
}
