/**
 * Renderer — owns the canvas and every pixel drawn to it.
 *
 * Integer zoom * devicePixelRatio transform, smoothing off, one baked
 * floor+wall blit per frame, then props and entities depth-sorted by the
 * bottom edge of their footprint, then the cheap alarm overlay. The render
 * loop performs ZERO allocations: scratch items are pooled instance fields.
 */

import { color } from '../art/palette'
import type { ColorSlot } from '../art/palette'
import { PROP_META, TILE } from './types'
import type { AlarmLevel, SpriteFrame, SpriteRegistry, Vec2 } from './types'
import type { Tilemap } from './Tilemap'

export interface DrawableEntity {
  /** Sprite registry key, e.g. characterFrame('maya','down',1). */
  sprite: string
  /** World-space pixel position of the entity's FEET. */
  x: number
  y: number
  /** Draw-order tiebreak; higher draws on top. */
  sort?: number
}

/**
 * How much world must stay on screen, in tiles. Tuned so doorways and the far
 * wall are usually visible at once — the "where am I" feeling that makes a small
 * room feel small.
 */
const MIN_VIEW_TILES_W = 10
const MIN_VIEW_TILES_H = 8

/** Pixel-art ceiling: past this, one pixel on screen is more than one pixel of art. */
const MAX_ZOOM = 4

/** What registry.get() hands back; named so pooled items can hold it. */
type Sprite = { canvas: HTMLCanvasElement; frame: SpriteFrame } | null

/** One pooled draw call. Fields are refilled every frame; never allocated per frame. */
interface RenderItem {
  canvas: HTMLCanvasElement | null
  /** Source rect inside the sprite sheet. */
  fx: number
  fy: number
  /** Sprite size in art pixels. */
  w: number
  h: number
  /** Destination top-left in WORLD pixels. */
  wx: number
  wy: number
  /** Depth key: world-pixel bottom edge of the footprint. */
  bottom: number
  /** Secondary key for ties; higher draws on top. */
  sort: number
}

export class Renderer {
  private readonly canvas: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D
  private readonly registry: SpriteRegistry
  private dpr = 1
  private zoom = 1
  /** Baked static floor+wall layer, world-pixel sized. */
  private floorCanvas: HTMLCanvasElement | null = null
  /** Pre-baked red vignette, screen-sized; rebaked lazily on resize/zoom. */
  private vignetteCanvas: HTMLCanvasElement | null = null
  private vignetteDirty = true
  /** 1x2 dark-over-transparent pattern for the alarm scanline pass. */
  private readonly scanPattern: CanvasPattern | null
  /** Pooled depth list, reused across frames. */
  private readonly items: RenderItem[] = []

  constructor(canvas: HTMLCanvasElement, registry: SpriteRegistry) {
    this.canvas = canvas
    this.registry = registry
    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) throw new Error('[ZeroDay] canvas 2D context unavailable')
    this.ctx = ctx
    ctx.imageSmoothingEnabled = false

    const pattern = document.createElement('canvas')
    pattern.width = 1
    pattern.height = 2
    const pctx = pattern.getContext('2d')
    if (pctx) {
      // Row 1 is an `ink` line, row 0 stays transparent: 50%-duty scanlines.
      pctx.fillStyle = color('ink')
      pctx.fillRect(0, 1, 1, 1)
    }
    this.scanPattern = ctx.createPattern(pattern, 'repeat')
  }

  resize(cssWidth: number, cssHeight: number): void {
    const dpr = window.devicePixelRatio ?? 1
    this.dpr = dpr
    this.canvas.style.width = `${Math.max(1, Math.floor(cssWidth))}px`
    this.canvas.style.height = `${Math.max(1, Math.floor(cssHeight))}px`
    // Backing store at native resolution; the zoom transform does the scaling.
    this.canvas.width = Math.max(1, Math.round(cssWidth * dpr))
    this.canvas.height = Math.max(1, Math.round(cssHeight * dpr))
    // Resizing the backing store wipes all context state.
    this.ctx.imageSmoothingEnabled = false
    this.vignetteDirty = true
  }

  /**
   * Pick the zoom the game should be played at.
   *
   * NOT "fit the whole room". Fitting a 26x18 room into a phone-shaped canvas
   * forces zoom 1, which shows only ~11 tiles of floor with no walls in sight —
   * the room reads as endless. Instead: zoom in as far as we can while still
   * keeping at least this much world on screen, so the walls and doorways stay in
   * frame and characters stay readable. Integer only, capped at 4.
   */
  computeZoom(): number {
    const cssW = this.canvas.width / this.dpr
    const cssH = this.canvas.height / this.dpr
    const byWidth = Math.floor(cssW / (MIN_VIEW_TILES_W * TILE))
    const byHeight = Math.floor(cssH / (MIN_VIEW_TILES_H * TILE))
    this.zoom = Math.max(1, Math.min(MAX_ZOOM, byWidth, byHeight))
    this.vignetteDirty = true
    return this.zoom
  }

  getZoom(): number {
    return this.zoom
  }

  /** Bake a room's static floor+wall layer once; reuse until the room changes. */
  bakeFloorLayer(map: Tilemap): void {
    const size = map.worldSize()
    if (size.w <= 0 || size.h <= 0) {
      this.floorCanvas = null
      return
    }
    let layer = this.floorCanvas
    if (!layer) {
      layer = document.createElement('canvas')
      this.floorCanvas = layer
    }
    layer.width = size.w
    layer.height = size.h
    const fctx = layer.getContext('2d')
    if (!fctx) return
    fctx.imageSmoothingEnabled = false
    for (let ty = 0; ty < map.room.height; ty++) {
      for (let tx = 0; tx < map.room.width; tx++) {
        const key = map.tileAt(tx, ty)
        if (key === 'none') continue
        const sprite = this.registry.get(key)
        if (!sprite) continue
        fctx.drawImage(
          sprite.canvas,
          sprite.frame.x,
          sprite.frame.y,
          sprite.frame.w,
          sprite.frame.h,
          tx * TILE,
          ty * TILE,
          sprite.frame.w,
          sprite.frame.h,
        )
      }
    }

    // Flat floor decor (rugs, mats) is baked WITH the ground, so you always walk
    // over it. Depth-sorting it puts it on top of you, because the bottom edge of
    // a rug's footprint is below your feet for the entire time you stand on it.
    for (const prop of map.room.props) {
      const meta = PROP_META[prop.key]
      if (!meta || meta.layer !== 'floor') continue
      const sprite = this.registry.get(prop.key)
      if (!sprite) continue
      this.anchorProp(prop.x, prop.y, meta, sprite.frame.w, sprite.frame.h)
      fctx.drawImage(
        sprite.canvas,
        sprite.frame.x,
        sprite.frame.y,
        sprite.frame.w,
        sprite.frame.h,
        this.anchor.x,
        this.anchor.y,
        sprite.frame.w,
        sprite.frame.h,
      )
    }
  }

  /** Scratch for `anchorProp`, so anchoring allocates nothing in the render loop. */
  private readonly anchor = { x: 0, y: 0 }

  /**
   * Where a prop's sprite sits inside its footprint's pixel box: centred
   * horizontally, bottom row on the footprint's bottom row. Shared by the baked
   * floor layer and the depth pass so one prop cannot land in two places.
   */
  private anchorProp(
    tx: number,
    ty: number,
    meta: { w: number; h: number },
    spriteW: number,
    spriteH: number,
  ): void {
    this.anchor.x = Math.round(tx * TILE + (meta.w * TILE - spriteW) / 2)
    this.anchor.y = Math.round((ty + meta.h) * TILE - spriteH)
  }

  /** Clears and paints one frame. origin/shake are ART-pixel offsets. */
  render(opts: {
    map: Tilemap
    cameraOrigin: Vec2
    shake: Vec2
    entities: DrawableEntity[]
    alarm: AlarmLevel
    /**
     * Optional time-of-day wash from `effects/Lighting`. Composited OVER the world
     * but UNDER the alarm, so an attack always reads on top of the mood.
     */
    lighting?: { color: ColorSlot; alpha: number }
  }): void {
    const ctx = this.ctx
    const scale = this.zoom * this.dpr
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    ctx.imageSmoothingEnabled = false // canvas state can be reset externally
    ctx.globalAlpha = 1

    // World position of screen (0,0). Integer or nothing blurs.
    const ox = Math.round(opts.cameraOrigin.x - opts.shake.x)
    const oy = Math.round(opts.cameraOrigin.y - opts.shake.y)
    // Art pixels spanned by the whole canvas.
    const viewW = this.canvas.width / scale
    const viewH = this.canvas.height / scale
    // SCREEN space, not world space. The transform above already scales art
    // pixels, and every world->screen draw subtracts (ox, oy), so a full-screen
    // pass must be painted from (0, 0). Painting it from (ox, oy) leaves an
    // origin-sized strip of the PREVIOUS frame on screen: crisp rectangles of
    // stale floor that do not move with the camera. That was the "orange shading
    // patches" bug — and because the canvas is never cleared, the strip is only
    // as large as the camera's offset from the world's origin.
    //
    // The canvas is cleared rather than painted: the space past the world edge is
    // the letterbox, and it is supposed to be the page showing through, not a dark
    // band around the room. A border around the game is exactly what the frame
    // removal was for.
    ctx.clearRect(0, 0, viewW + 1, viewH + 1)

    if (this.floorCanvas) ctx.drawImage(this.floorCanvas, -ox, -oy)

    // ---- depth list: props + entities, one pooled array, sorted by bottom edge
    let n = 0
    const props = opts.map.room.props
    for (let i = 0; i < props.length; i++) {
      const p = props[i]
      if (!p) continue
      const meta = PROP_META[p.key]
      if (!meta || meta.layer === 'floor') continue
      const sprite = this.registry.get(p.key)
      const sw = sprite ? sprite.frame.w : TILE
      const sh = sprite ? sprite.frame.h : TILE
      // Anchor: sprite bottom row on the footprint bottom row, centred
      // horizontally inside the footprint.
      this.anchorProp(p.x, p.y, meta, sw, sh)
      n = this.pushItem(n, sprite, this.anchor.x, this.anchor.y, (p.y + meta.h) * TILE, 0)
    }
    const entities = opts.entities
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i]
      if (!e) continue
      // An empty key is an unused pool slot, not missing art: the world sizes its
      // pooled list for the busiest case and blanks what a given frame does not use.
      if (!e.sprite) continue
      const sprite = this.registry.get(e.sprite)
      const sw = sprite ? sprite.frame.w : TILE
      const sh = sprite ? sprite.frame.h : TILE
      // x,y are the FEET: centre horizontally, bottom edge at y.
      n = this.pushItem(n, sprite, Math.round(e.x - sw / 2), Math.round(e.y - sh), e.y, e.sort ?? 0)
    }
    this.items.length = n
    // Painter's order by footprint bottom Y; `sort` only breaks ties so a low
    // desk drawn after the player still lets the player pass in front of it,
    // while a tall desk whose bottom is lower occludes them.
    this.items.sort(this.byDepth)

    for (let i = 0; i < n; i++) {
      const it = this.items[i]
      if (!it) continue
      const sx = it.wx - ox
      const sy = it.wy - oy
      // Cull anything fully outside the viewport.
      if (sx + it.w < 0 || sx > viewW || sy + it.h < 0 || sy > viewH) continue
      if (it.canvas) {
        ctx.drawImage(it.canvas, it.fx, it.fy, it.w, it.h, sx, sy, it.w, it.h)
      } else {
        // Missing art shows as an obvious `danger` block, not an invisible hole.
        ctx.fillStyle = color('danger')
        ctx.fillRect(sx, sy, it.w, it.h)
      }
    }

    if (opts.lighting && opts.lighting.alpha > 0.001) {
      // One flat rect over the world: the cheapest possible mood wash. It is clipped
      // to the world rather than the canvas because the letterbox is not part of the
      // scene — a night room tinting the empty space beside it is a border you did not
      // ask for. The world is drawn at (-ox, -oy), so that is where its rect starts.
      const world = opts.map.worldSize()
      ctx.globalAlpha = Math.min(1, opts.lighting.alpha)
      ctx.fillStyle = color(opts.lighting.color)
      ctx.fillRect(-ox, -oy, world.w, world.h)
      ctx.globalAlpha = 1
    }

    if (opts.alarm !== 'none') this.drawAlarm(opts.alarm, viewW, viewH)
    ctx.globalAlpha = 1
  }

  clear(): void {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0)
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
  }

  /** Release every offscreen surface this renderer baked. */
  destroy(): void {
    if (this.floorCanvas) {
      this.floorCanvas.width = 0
      this.floorCanvas.height = 0
      this.floorCanvas = null
    }
    if (this.vignetteCanvas) {
      this.vignetteCanvas.width = 0
      this.vignetteCanvas.height = 0
      this.vignetteCanvas = null
    }
    this.items.length = 0
  }

  private readonly byDepth = (a: RenderItem, b: RenderItem): number =>
    a.bottom - b.bottom || a.sort - b.sort

  /** Fill pool slot `n` and return the new item count. Never allocates after warmup. */
  private pushItem(
    n: number,
    sprite: Sprite,
    wx: number,
    wy: number,
    bottom: number,
    sort: number,
  ): number {
    let item = this.items[n]
    if (!item) {
      item = { canvas: null, fx: 0, fy: 0, w: TILE, h: TILE, wx: 0, wy: 0, bottom: 0, sort: 0 }
      this.items[n] = item
    }
    item.canvas = sprite ? sprite.canvas : null
    item.fx = sprite ? sprite.frame.x : 0
    item.fy = sprite ? sprite.frame.y : 0
    item.w = sprite ? sprite.frame.w : TILE
    item.h = sprite ? sprite.frame.h : TILE
    item.wx = wx
    item.wy = wy
    item.bottom = bottom
    item.sort = sort
    return n + 1
  }

  /** Red vignette + (critical only) scanlines. Cheap: two blits, pulse from the wall clock. */
  /** Screen space: the vignette and scanlines cover the viewport, not the world. */
  private drawAlarm(level: AlarmLevel, viewW: number, viewH: number): void {
    const ctx = this.ctx
    const now = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000
    const critical = level === 'critical'
    // Pulse 0..1: critical throbs fast, warn breathes slowly.
    const pulse = 0.5 + 0.5 * Math.sin(now * (critical ? 6.5 : 2.4))
    if (this.vignetteDirty) this.bakeVignette()
    if (this.vignetteCanvas) {
      ctx.globalAlpha = (critical ? 0.26 : 0.13) + pulse * (critical ? 0.16 : 0.07)
      ctx.drawImage(this.vignetteCanvas, 0, 0, viewW, viewH)
    }
    if (critical && this.scanPattern) {
      ctx.globalAlpha = 0.08 + pulse * 0.08
      ctx.fillStyle = this.scanPattern
      ctx.fillRect(0, 0, viewW, viewH)
    }
  }

  private bakeVignette(): void {
    this.vignetteDirty = false
    const scale = this.zoom * this.dpr
    const w = Math.max(1, Math.ceil(this.canvas.width / scale))
    const h = Math.max(1, Math.ceil(this.canvas.height / scale))
    let v = this.vignetteCanvas
    if (!v) {
      v = document.createElement('canvas')
      this.vignetteCanvas = v
    }
    v.width = w
    v.height = h
    const vctx = v.getContext('2d')
    if (!vctx) return
    const cx = w / 2
    const cy = h / 2
    // 'transparent' is the CSS keyword (erasing the centre), not a palette colour.
    const g = vctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.3, cx, cy, Math.max(w, h) * 0.72)
    g.addColorStop(0, 'transparent')
    g.addColorStop(1, color('danger'))
    vctx.fillStyle = g
    vctx.fillRect(0, 0, w, h)
  }
}
