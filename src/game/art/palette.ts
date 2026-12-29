/**
 * THE STYLE CONTRACT.
 *
 * Every sprite, tile, prop, character and overlay in the game takes its colour
 * from a named slot in this file. No hex literals anywhere else in `src/game/`.
 *
 * This is what keeps code-drawn art from looking like patchwork: a small shared
 * palette, four-step ramps per material, and one light direction.
 *
 * Light always comes from the TOP-LEFT. `lit` is top/left, `shade` and `deep`
 * are bottom/right. Never flip it.
 */

export const PALETTE = {
  /* ----------------------------- ink / lines ---------------------------- */
  /** Universal 1px silhouette outline. Nothing else uses this. */
  ink: '#1b1a20',
  /** Softer line for interior detail (panel seams, screen text). */
  inkSoft: '#2f2d38',

  /* ------------------------------- floor -------------------------------- */
  /** Worn oak tile, main walkway. */
  floorDeep: '#6b6157',
  floorShade: '#7d7266',
  floor: '#8f8375',
  floorLit: '#a19485',

  /* ---------------------------- wall / shell ---------------------------- */
  /** Building shell — cooler than the floor so rooms read as enclosed. */
  wallDeep: '#474b58',
  wallShade: '#575c6b',
  wall: '#696f7f',
  wallLit: '#7d8392',

  /* ------------------------------ wood ---------------------------------- */
  /** Desks, doors, noticeboards. Warmer than the floor. */
  woodDeep: '#5b4030',
  woodShade: '#6f4f3b',
  wood: '#856046',
  woodLit: '#9a7454',

  /* ------------------------------ metal --------------------------------- */
  /** Chairs, frames, machines, the server rack. */
  metalDeep: '#3d4450',
  metalShade: '#4e5665',
  metal: '#606a7b',
  metalLit: '#748096',

  /* ------------------------------ screen -------------------------------- */
  /** Monitor glass. The only reliably bright thing in the building. */
  screenDeep: '#102630',
  screenShade: '#173a48',
  screen: '#1d4a5c',
  screenLit: '#37a3bf',
  /** Blinking cursors, alerts, the one glowing pixel. */
  screenGlow: '#7fe3f5',

  /* ------------------------------- plant -------------------------------- */
  plantDeep: '#2f4a30',
  plantShade: '#3a5a38',
  plant: '#436842',
  plantLit: '#5c8a54',

  /* -------------------------------- rug --------------------------------- */
  /** Soft furnishing / lobby rug. */
  rugDeep: '#6b3a3a',
  rugShade: '#7f4644',
  rug: '#94524f',
  rugLit: '#ab6763',

  /* ------------------------------ street -------------------------------- */
  /**
   * Tarmac. Deliberately near-neutral and DARKER than the wall ramp: at night a
   * cool blue road under the `night` wash went to mud, so the road keeps its
   * contrast by being dark in the palette rather than by being blue.
   */
  asphaltDeep: '#22232a',
  asphaltShade: '#2c2e35',
  asphalt: '#363840',
  asphaltLit: '#434650',
  /** Kerbs, pavements, driveways: lighter than tarmac, same cool family. */
  concreteDeep: '#4e5158',
  concreteShade: '#5f626a',
  concrete: '#71747d',
  concreteLit: '#878a94',
  /** Lane paint and crossings. Bright, but never the brightest thing on screen. */
  paintDeep: '#9598a4',
  paintShade: '#aeb1bb',
  paint: '#c9ccd6',
  paintLit: '#e2e4ea',
  /** Car glass seen from above. */
  glass: '#222e38',
  glassLit: '#384c5c',
  /** Tyres, bumpers, the dark bits of a chassis. */
  rubberDeep: '#191a1f',

  /* ------------------------------ signals ------------------------------- */
  /** Compromised / Proxy / danger. */
  danger: '#c0463f',
  dangerLit: '#e2665c',
  dangerDeep: '#7d2b28',
  /** Warning / urgency. */
  warn: '#c8892f',
  warnLit: '#e8ab4a',
  warnDeep: '#8a5b1c',
  /** Protected / safe / privacy. */
  safe: '#4e9e76',
  safeLit: '#79cd9d',
  safeDeep: '#2f6a4c',
  /** AI / synthetic / the chatbot. */
  tech: '#7f6fd0',
  techLit: '#a89af0',
  techDeep: '#4f4485',

  /* ------------------------------- people ------------------------------- */
  skinDeep: '#8a5c3e',
  skin: '#b07a52',
  skinLit: '#c99a70',
  skin2Deep: '#5f3d28',
  skin2: '#84563a',
  skin2Lit: '#a06f4c',
  hairDark: '#2b2620',
  hairMid: '#6b4a2c',
  hairGray: '#8f8a82',
  /** Neutral trousers/shoes for everyone. */
  clothDeep: '#2b3038',
  cloth: '#3a414c',

  /* --------------------------- character accents ------------------------ */
  /** Maya — Operations Co-Lead. */
  maya: '#c85f8f',
  mayaLit: '#e07fa8',
  mayaDeep: '#8f3f66',
  /** Devon — Tech & Media. */
  devon: '#d1913a',
  devonLit: '#eab45f',
  devonDeep: '#946520',
  /** Mrs. Alvarez — Center Director. */
  alvarez: '#5b7fc4',
  alvarezLit: '#7fa2e2',
  alvarezDeep: '#3c578c',
  /** You — Lead Coordinator. Deliberately the least saturated. */
  you: '#6f7d8c',
  youLit: '#8d9dae',
  youDeep: '#4b5662',
} as const

export type ColorSlot = keyof typeof PALETTE

/**
 * Four-step ramp, ordered dark -> light. Always index 0..3 in this order so
 * shading code can be written once for every material.
 */
export interface Ramp {
  deep: ColorSlot
  shade: ColorSlot
  base: ColorSlot
  lit: ColorSlot
}

export const RAMPS = {
  floor: { deep: 'floorDeep', shade: 'floorShade', base: 'floor', lit: 'floorLit' },
  wall: { deep: 'wallDeep', shade: 'wallShade', base: 'wall', lit: 'wallLit' },
  wood: { deep: 'woodDeep', shade: 'woodShade', base: 'wood', lit: 'woodLit' },
  metal: { deep: 'metalDeep', shade: 'metalShade', base: 'metal', lit: 'metalLit' },
  screen: {
    deep: 'screenDeep',
    shade: 'screenShade',
    base: 'screen',
    lit: 'screenLit',
  },
  plant: { deep: 'plantDeep', shade: 'plantShade', base: 'plant', lit: 'plantLit' },
  rug: { deep: 'rugDeep', shade: 'rugShade', base: 'rug', lit: 'rugLit' },
  asphalt: {
    deep: 'asphaltDeep',
    shade: 'asphaltShade',
    base: 'asphalt',
    lit: 'asphaltLit',
  },
  concrete: {
    deep: 'concreteDeep',
    shade: 'concreteShade',
    base: 'concrete',
    lit: 'concreteLit',
  },
  paint: { deep: 'paintDeep', shade: 'paintShade', base: 'paint', lit: 'paintLit' },
} as const satisfies Record<string, Ramp>

export type RampName = keyof typeof RAMPS

/** Per-character accent ramp. */
export const ACCENTS = {
  you: { base: 'you', lit: 'youLit', deep: 'youDeep' },
  maya: { base: 'maya', lit: 'mayaLit', deep: 'mayaDeep' },
  devon: { base: 'devon', lit: 'devonLit', deep: 'devonDeep' },
  alvarez: { base: 'alvarez', lit: 'alvarezLit', deep: 'alvarezDeep' },
} as const satisfies Record<string, { base: ColorSlot; lit: ColorSlot; deep: ColorSlot }>

export type AccentName = keyof typeof ACCENTS

/** Resolve a slot to its CSS hex. */
export function color(slot: ColorSlot): string {
  return PALETTE[slot]
}

/** Resolve a named ramp to its four hex values, dark -> light. */
export function rampColors(name: RampName): [string, string, string, string] {
  const r = RAMPS[name]
  return [PALETTE[r.deep], PALETTE[r.shade], PALETTE[r.base], PALETTE[r.lit]]
}
