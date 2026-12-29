import { CAR_HEADINGS, PROP_META, TILE, WALK_FRAMES, carFrame, characterFrame, signalFrame } from '../core/types'
import { DIRECTIONS } from '../core/types'
import type { PropKey, SignalState, SpriteFrame, SpriteRegistry, TileKey } from '../core/types'
import type { SpriteBuffer } from './SpriteBuffer'
import { buildCharacters } from './characters'
import { buildProps } from './props'
import { buildTiles } from './tiles'
import { CAR_LIVERIES, buildVehicles } from './vehicles'

/**
 * The sprite registry: every art key resolved to a baked canvas, once.
 *
 * This is the ONLY module that knows the art modules exist. The renderer takes a
 * `SpriteRegistry` interface and never imports this file, which is what lets the
 * engine be built and tested before a single pixel is drawn.
 *
 * Baking happens on first use and never again. `get()` is called once per drawable
 * per FRAME, so after startup it is a map lookup returning a frozen record: no
 * allocation, no drawing, no canvas creation in the render loop.
 */

type Entry = { canvas: HTMLCanvasElement; frame: SpriteFrame }

/**
 * Tiles the world never paints. `none` means "outside the room"; baking a blank
 * sprite for it would make a room-authoring bug look intentional instead of making
 * the letterbox show through.
 */
const OMITTED_TILES: readonly TileKey[] = ['none']

let baked: Map<string, Entry> | null = null

/**
 * Build (or return the already-built) registry.
 *
 * Lazy rather than module-scope because `SpriteBuffer.toCanvas()` needs a DOM:
 * baking at import time would break any non-browser consumer of the art data.
 */
export function getRegistry(): SpriteRegistry {
  if (!baked) baked = bake()
  return registryView
}

/**
 * Drop baked art so the next `getRegistry()` redraws. Intended for the debug sprite
 * viewer after a palette edit; production never calls it.
 */
export function invalidateRegistry(): void {
  baked = null
}

/* -------------------------------------------------------------------------- */
/* baking                                                                      */
/* -------------------------------------------------------------------------- */

const store = new Map<string, Entry>()

const registryView: SpriteRegistry = {
  get: (key: string) => store.get(key) ?? null,
  has: (key: string) => store.has(key),
  keys: () => [...store.keys()],
}

function bake(): Map<string, Entry> {
  store.clear()

  for (const [key, buffer] of buildTiles()) {
    if (OMITTED_TILES.includes(key)) continue
    add(key, buffer)
  }

  for (const [key, buffer] of buildProps()) {
    checkPropSize(key, buffer)
    add(key, buffer)
  }

  for (const [key, buffer] of buildCharacters()) {
    add(key, buffer)
  }

  // Cars and signals. Their keys come from `carFrame`/`signalFrame`, the same helpers
  // the engine calls, so a livery or an aspect can never be drawn under one name and
  // asked for under another.
  for (const [key, buffer] of buildVehicles()) {
    add(key, buffer)
  }

  assertCharacterFrames()
  assertVehicleFrames()
  return store
}

/**
 * A prop drawn at the wrong size for its footprint anchors wrong and sorts wrong —
 * the visible symptom is a character standing on top of a desk, or furniture that
 * silently disappears. Cheap to check here, expensive to notice in play.
 */
function checkPropSize(key: string, buffer: SpriteBuffer): void {
  const meta = PROP_META[key as PropKey]
  if (!meta) {
    console.warn(`[ZeroDay] prop "${key}" has no PROP_META entry; it cannot be placed.`)
    return
  }
  const wantW = meta.w * TILE
  const wantH = meta.visualH * TILE
  if (buffer.width !== wantW || buffer.height !== wantH) {
    console.warn(
      `[ZeroDay] prop "${key}" is ${buffer.width}x${buffer.height} but PROP_META wants ` +
        `${wantW}x${wantH}. It will not anchor correctly.`,
    )
  }
}

/**
 * Every character key the engine can ask for must exist. Enumerating the full
 * cross-product here turns "a sprite is missing" from a magenta block that appears
 * mid-scene into a startup warning with the key's name attached.
 */
function assertCharacterFrames(): void {
  const missing: string[] = []
  for (const character of CHARACTERS) {
    for (const dir of DIRECTIONS) {
      for (let frame = 0; frame < WALK_FRAMES; frame++) {
        const key = characterFrame(character, dir, frame)
        if (!store.has(key)) missing.push(key)
      }
    }
  }
  if (missing.length > 0) {
    console.warn(
      `[ZeroDay] ${missing.length} character frame(s) were never drawn, e.g. ${missing
        .slice(0, 4)
        .join(', ')}. They will render as error blocks.`,
    )
  }
}

/** Mirrors `CharacterKey`. If a fifth person is added, this list is the one edit. */
const CHARACTERS = ['you', 'maya', 'devon', 'alvarez'] as const

/**
 * Every car and signal key the engine can ask for. Same contract as the character
 * rigs: the art is generated FROM the same key helpers the runtime calls, so the only
 * way to get a missing sprite is to ask for a livery or an aspect that does not exist,
 * and this names it at startup instead of drawing a magenta block mid-drive.
 */
function assertVehicleFrames(): void {
  const missing: string[] = []
  for (const livery of CAR_LIVERIES) {
    for (let heading = 0; heading < CAR_HEADINGS; heading++) {
      const key = carFrame(livery, heading)
      if (!store.has(key)) missing.push(key)
    }
  }
  for (const state of SIGNAL_STATES) {
    const key = signalFrame(state)
    if (!store.has(key)) missing.push(key)
  }
  if (missing.length > 0) {
    console.warn(
      `[ZeroDay] ${missing.length} vehicle/signal key(s) were never drawn, e.g. ${missing
        .slice(0, 4)
        .join(', ')}. They will render as error blocks.`,
    )
  }
}

const SIGNAL_STATES: SignalState[] = ['red', 'amber', 'green']

function add(key: string, buffer: SpriteBuffer): void {
  if (buffer.width < 1 || buffer.height < 1) {
    console.warn(`[ZeroDay] sprite "${key}" is empty; skipping.`)
    return
  }
  store.set(key, {
    canvas: buffer.toCanvas(),
    // One canvas per sprite, so the frame is the whole canvas. The rect exists so an
    // atlased implementation can drop in later without changing any caller.
    frame: { x: 0, y: 0, w: buffer.width, h: buffer.height },
  })
}
