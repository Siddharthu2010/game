import type { ColorSlot } from './palette'
import { PALETTE } from './palette'

/**
 * A mutable pixel grid used to author sprites in code, then bake them once to an
 * offscreen canvas.
 *
 * Sprites are authored at native resolution (1 unit = 1 art pixel) and baked to a
 * same-size canvas. The renderer scales them with `imageSmoothingEnabled = false`
 * at integer zoom, which keeps them crisp.
 *
 * Rules that keep code-drawn art coherent:
 *  - colours come from `ColorSlot`, never a raw hex
 *  - light comes from the top-left
 *  - silhouettes get a 1px `ink` outline (see `autoOutline` in primitives)
 */

/** A pixel is either a palette slot or transparent. */
export type Pixel = ColorSlot | null

export class SpriteBuffer {
  readonly width: number
  readonly height: number
  private readonly data: Pixel[]

  constructor(width: number, height: number, fill: Pixel = null) {
    this.width = Math.max(1, Math.floor(width))
    this.height = Math.max(1, Math.floor(height))
    this.data = new Array<Pixel>(this.width * this.height).fill(fill)
  }

  /** Start from string art: one char per pixel, mapped through `map`. */
  static fromRows(rows: string[], map: Record<string, Pixel>): SpriteBuffer {
    const height = rows.length
    const width = rows.reduce((max, row) => Math.max(max, row.length), 0)
    const buffer = new SpriteBuffer(width, height)
    for (let y = 0; y < height; y++) {
      const row = rows[y] ?? ''
      for (let x = 0; x < row.length; x++) {
        const ch = row[x] as string
        if (ch in map) buffer.set(x, y, map[ch] ?? null)
      }
    }
    return buffer
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height
  }

  get(x: number, y: number): Pixel {
    if (!this.inBounds(x, y)) return null
    return this.data[y * this.width + x] ?? null
  }

  /** Bounds-safe set. Out-of-range writes are silently dropped. */
  set(x: number, y: number, color: Pixel): this {
    if (!this.inBounds(x, y)) return this
    this.data[y * this.width + x] = color
    return this
  }

  /** Paint only where the buffer is currently transparent. */
  setIfEmpty(x: number, y: number, color: Pixel): this {
    if (this.get(x, y) === null) this.set(x, y, color)
    return this
  }

  isTransparent(x: number, y: number): boolean {
    return this.get(x, y) === null
  }

  /** Replace every pixel of one slot with another (palette swaps). */
  swap(from: ColorSlot, to: ColorSlot): this {
    for (let i = 0; i < this.data.length; i++) {
      if (this.data[i] === from) this.data[i] = to
    }
    return this
  }

  /** Copy another buffer on top of this one; its transparent pixels let ours through. */
  blit(other: SpriteBuffer, x = 0, y = 0): this {
    for (let oy = 0; oy < other.height; oy++) {
      for (let ox = 0; ox < other.width; ox++) {
        const pixel = other.get(ox, oy)
        if (pixel !== null) this.set(x + ox, y + oy, pixel)
      }
    }
    return this
  }

  clone(): SpriteBuffer {
    const copy = new SpriteBuffer(this.width, this.height)
    for (let i = 0; i < this.data.length; i++) copy.data[i] = this.data[i] ?? null
    return copy
  }

  /** Mirror left/right — used to halve the walk-cycle authoring. */
  mirrored(): SpriteBuffer {
    const out = new SpriteBuffer(this.width, this.height)
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        out.set(this.width - 1 - x, y, this.get(x, y))
      }
    }
    return out
  }

  /** Bake to an offscreen canvas at native size (1 art pixel = 1 canvas pixel). */
  toCanvas(): HTMLCanvasElement {
    const canvas = document.createElement('canvas')
    canvas.width = this.width
    canvas.height = this.height
    const ctx = canvas.getContext('2d')
    if (!ctx) return canvas

    const image = ctx.createImageData(this.width, this.height)
    for (let i = 0; i < this.data.length; i++) {
      const slot = this.data[i]
      if (slot === null) continue
      const rgb = rgbCache(slot)
      image.data[i * 4] = rgb[0]
      image.data[i * 4 + 1] = rgb[1]
      image.data[i * 4 + 2] = rgb[2]
      image.data[i * 4 + 3] = 255
    }
    ctx.putImageData(image, 0, 0)
    return canvas
  }

  /** Debug helper: read the grid back as strings, for eyeballing sprites. */
  toRows(legend: Map<ColorSlot, string>): string[] {
    const rows: string[] = []
    for (let y = 0; y < this.height; y++) {
      let row = ''
      for (let x = 0; x < this.width; x++) {
        const slot = this.get(x, y)
        row += slot === null ? '.' : (legend.get(slot) ?? '?')
      }
      rows.push(row)
    }
    return rows
  }
}

/* -------------------------------------------------------------------------- */
/* hex -> rgb, memoised so baking many sprites doesn't re-parse strings       */
/* -------------------------------------------------------------------------- */

const rgbCacheStore = new Map<ColorSlot, [number, number, number]>()

function rgbCache(slot: ColorSlot): [number, number, number] {
  const cached = rgbCacheStore.get(slot)
  if (cached) return cached
  const hex = PALETTE[slot]
  const value: [number, number, number] = [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ]
  rgbCacheStore.set(slot, value)
  return value
}
