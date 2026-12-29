import { SpriteBuffer, type Pixel } from './SpriteBuffer'
import type { ColorSlot, Ramp, RampName } from './palette'
import { RAMPS } from './palette'

/**
 * Drawing primitives for code-authored sprites.
 *
 * These encode the three rules that make hand-drawn-in-code art look deliberate
 * instead of accidental: consistent bevels, consistent dithering, consistent
 * outlines. If a prop is not built from these, it will look like it came from a
 * different game.
 */

/* -------------------------------------------------------------------------- */
/* deterministic noise                                                        */
/* -------------------------------------------------------------------------- */

/** mulberry32. Deterministic so a floor looks identical every run. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Stable hash of two integers -> 0..1. Used for per-tile grain. */
export function hash2(x: number, y: number, seed = 0): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0
  h = (h ^ (h >>> 13)) | 0
  h = Math.imul(h, 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/* -------------------------------------------------------------------------- */
/* rects                                                                      */
/* -------------------------------------------------------------------------- */

export function fillRect(
  b: SpriteBuffer,
  x: number,
  y: number,
  w: number,
  h: number,
  color: Pixel,
): SpriteBuffer {
  for (let py = y; py < y + h; py++) {
    for (let px = x; px < x + w; px++) b.set(px, py, color)
  }
  return b
}

/** 1px hollow rectangle. */
export function strokeRect(
  b: SpriteBuffer,
  x: number,
  y: number,
  w: number,
  h: number,
  color: ColorSlot,
): SpriteBuffer {
  for (let px = x; px < x + w; px++) {
    b.set(px, y, color)
    b.set(px, y + h - 1, color)
  }
  for (let py = y; py < y + h; py++) {
    b.set(x, py, color)
    b.set(x + w - 1, py, color)
  }
  return b
}

/**
 * The workhorse. Fills a rect with a ramp's base colour, puts `lit` along the
 * top and left edges and `shade`/`deep` along the bottom and right. Every piece
 * of furniture in the building is this, which is what makes them family.
 */
export function bevel(
  b: SpriteBuffer,
  x: number,
  y: number,
  w: number,
  h: number,
  ramp: Ramp,
  options: { outline?: boolean; deepCorners?: boolean } = {},
): SpriteBuffer {
  const { outline = true, deepCorners = true } = options
  fillRect(b, x, y, w, h, ramp.base)

  // top + left catch the light
  for (let px = x; px < x + w; px++) b.set(px, y, ramp.lit)
  for (let py = y; py < y + h; py++) b.set(x, py, ramp.lit)

  // bottom + right fall away
  for (let px = x; px < x + w; px++) b.set(px, y + h - 1, ramp.shade)
  for (let py = y; py < y + h; py++) b.set(x + w - 1, py, ramp.shade)

  if (deepCorners) {
    b.set(x + w - 1, y + h - 1, ramp.deep)
  }
  if (outline) outlineRect(b, x - 1, y - 1, w + 2, h + 2, 'ink')
  return b
}

/** Convenience: bevel by ramp name. */
export function bevelRamp(
  b: SpriteBuffer,
  x: number,
  y: number,
  w: number,
  h: number,
  name: RampName,
  options?: { outline?: boolean; deepCorners?: boolean },
): SpriteBuffer {
  return bevel(b, x, y, w, h, RAMPS[name], options)
}

/** Hollow 1px outline rectangle using a named slot. */
export function outlineRect(
  b: SpriteBuffer,
  x: number,
  y: number,
  w: number,
  h: number,
  color: ColorSlot,
): SpriteBuffer {
  return strokeRect(b, x, y, w, h, color)
}

/* -------------------------------------------------------------------------- */
/* texture                                                                    */
/* -------------------------------------------------------------------------- */

/** Checkerboard between two slots. Reads as woven/textured at small sizes. */
export function dither(
  b: SpriteBuffer,
  x: number,
  y: number,
  w: number,
  h: number,
  a: ColorSlot,
  c: ColorSlot,
  density = 0.5,
  seed = 0,
): SpriteBuffer {
  for (let py = y; py < y + h; py++) {
    for (let px = x; px < x + w; px++) {
      const roll = hash2(px, py, seed)
      if (roll < density) b.set(px, py, roll < density / 2 ? a : c)
    }
  }
  return b
}

/**
 * Grain a region with noise between two adjacent ramp slots. This is what stops
 * large flat floors and walls from looking like vector shapes.
 */
export function grain(
  b: SpriteBuffer,
  x: number,
  y: number,
  w: number,
  h: number,
  ramp: Ramp,
  options: { density?: number; seed?: number; onlyWithin?: ColorSlot } = {},
): SpriteBuffer {
  const { density = 0.18, seed = 0, onlyWithin } = options
  const rand = seeded(seed)
  for (let py = y; py < y + h; py++) {
    for (let px = x; px < x + w; px++) {
      if (onlyWithin && b.get(px, py) !== onlyWithin) continue
      const roll = rand()
      if (roll > density) continue
      const pick = rand()
      const slot = pick < 0.5 ? ramp.shade : ramp.lit
      b.set(px, py, slot)
    }
  }
  return b
}

/* -------------------------------------------------------------------------- */
/* shapes                                                                     */
/* -------------------------------------------------------------------------- */

export function ellipse(
  b: SpriteBuffer,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: Pixel,
): SpriteBuffer {
  for (let py = Math.floor(cy - ry); py <= Math.ceil(cy + ry); py++) {
    for (let px = Math.floor(cx - rx); px <= Math.ceil(cx + rx); px++) {
      const nx = (px - cx) / rx
      const ny = (py - cy) / ry
      if (nx * nx + ny * ny <= 1.0) b.set(px, py, color)
    }
  }
  return b
}

export function line(
  b: SpriteBuffer,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: Pixel,
): SpriteBuffer {
  let x = Math.round(x0)
  let y = Math.round(y0)
  const dx = Math.abs(x1 - x0)
  const dy = Math.abs(y1 - y0)
  const sx = x0 < x1 ? 1 : -1
  const sy = y0 < y1 ? 1 : -1
  let err = dx - dy
  for (let guard = 0; guard < 4096; guard++) {
    b.set(x, y, color)
    if (x === Math.round(x1) && y === Math.round(y1)) break
    const e2 = 2 * err
    if (e2 > -dy) {
      err -= dy
      x += sx
    }
    if (e2 < dx) {
      err += dx
      y += sy
    }
  }
  return b
}

/* -------------------------------------------------------------------------- */
/* finishing                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Add a 1px `ink` outline around the existing silhouette (4-way neighbourhood).
 * Run this LAST on a prop, after all detail work, or the detail gets outlined.
 */
export function autoOutline(b: SpriteBuffer, color: ColorSlot = 'ink'): SpriteBuffer {
  const source = b.clone()
  for (let y = 0; y < b.height; y++) {
    for (let x = 0; x < b.width; x++) {
      if (!source.isTransparent(x, y)) continue
      const touched =
        !source.isTransparent(x - 1, y) ||
        !source.isTransparent(x + 1, y) ||
        !source.isTransparent(x, y - 1) ||
        !source.isTransparent(x, y + 1)
      if (touched) b.set(x, y, color)
    }
  }
  return b
}

/**
 * Soft ground shadow. Draw this on the FLOOR layer beneath an object, never as
 * part of the object sprite, so overlapping shadows blend instead of stacking.
 */
export function groundShadow(
  b: SpriteBuffer,
  cx: number,
  cy: number,
  rx: number,
  ry: number = 2,
): SpriteBuffer {
  for (let py = Math.floor(cy - ry); py <= Math.ceil(cy + ry); py++) {
    for (let px = Math.floor(cx - rx); px <= Math.ceil(cx + rx); px++) {
      const nx = (px - cx) / rx
      const ny = (py - cy) / ry
      const d = nx * nx + ny * ny
      if (d > 1) continue
      // denser in the middle: only the inner half gets pixels
      if (d < 0.55) b.setIfEmpty(px, py, 'wallDeep')
      else if ((px + py) % 2 === 0) b.setIfEmpty(px, py, 'wallDeep')
    }
  }
  return b
}

/** A lit monitor screen: dark bezel, glowing glass, optional scanline. */
export function screen(
  b: SpriteBuffer,
  x: number,
  y: number,
  w: number,
  h: number,
  options: { glow?: ColorSlot; scanlines?: boolean; on?: boolean } = {},
): SpriteBuffer {
  const { glow = 'screenGlow', scanlines = true, on = true } = options
  fillRect(b, x, y, w, h, on ? 'screenShade' : 'metalDeep')
  if (!on) return b
  fillRect(b, x, y, w, 1, 'screenLit')
  fillRect(b, x, y, 1, h, 'screenLit')
  if (scanlines) {
    for (let py = y + 1; py < y + h - 1; py += 2) {
      for (let px = x + 1; px < x + w - 1; px++) b.set(px, py, 'screen')
    }
  }
  // a single bright pixel reads as a cursor and makes the screen feel live
  b.set(x + 2, y + h - 3, glow)
  return b
}

/* -------------------------------------------------------------------------- */
/* composition helpers                                                        */
/* -------------------------------------------------------------------------- */

/** Stack several buffers left-to-right into one. Used to build prop atlases. */
export function rowOf(buffers: SpriteBuffer[], gap = 0): SpriteBuffer {
  const width =
    buffers.reduce((sum, b) => sum + b.width, 0) + gap * Math.max(0, buffers.length - 1)
  const height = buffers.reduce((max, b) => Math.max(max, b.height), 0)
  const out = new SpriteBuffer(width, height)
  let x = 0
  for (const b of buffers) {
    out.blit(b, x, 0)
    x += b.width + gap
  }
  return out
}

/** Arrange buffers into a grid atlas by key. The renderer slices this by name. */
export function atlas(
  entries: Array<{ key: string; buffer: SpriteBuffer }>,
  columns: number,
): { canvas: SpriteBuffer; frames: Record<string, { x: number; y: number; w: number; h: number }> } {
  const cellWidth = entries.reduce((max, e) => Math.max(max, e.buffer.width), 0)
  const cellHeight = entries.reduce((max, e) => Math.max(max, e.buffer.height), 0)
  const rows = Math.ceil(entries.length / columns)
  const sheet = new SpriteBuffer(cellWidth * columns, cellHeight * rows)
  const frames: Record<string, { x: number; y: number; w: number; h: number }> = {}

  entries.forEach((entry, index) => {
    const col = index % columns
    const row = Math.floor(index / columns)
    const x = col * cellWidth
    const y = row * cellHeight
    // anchor each sprite bottom-centre in its cell so props of different heights
    // still line up on the same floor line
    const offsetX = x + Math.floor((cellWidth - entry.buffer.width) / 2)
    const offsetY = y + (cellHeight - entry.buffer.height)
    sheet.blit(entry.buffer, offsetX, offsetY)
    frames[entry.key] = {
      x: offsetX,
      y: offsetY,
      w: entry.buffer.width,
      h: entry.buffer.height,
    }
  })

  return { canvas: sheet, frames }
}
