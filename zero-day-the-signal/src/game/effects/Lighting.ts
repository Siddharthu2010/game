/**
 * Lighting — time-of-day mood as one composite overlay.
 *
 * A room declares a LightPreset; this turns it into a flat palette-slot tint
 * the host blits over the world with globalAlpha. The 'flicker' preset (Proxy
 * attacking) modulates with smooth cheap noise so it feels like failing
 * fluorescents, not a strobe; reduced motion makes it a steady dim.
 */

import type { ColorSlot } from '../art/palette'
import type { LightPreset } from '../core/types'

interface LightMood {
  color: ColorSlot
  alpha: number
}

const MOODS: Record<LightPreset, LightMood> = {
  /** Faint warm lift — the building just opened. */
  morning: { color: 'warnLit', alpha: 0.05 },
  /** Near clear — the baseline everything else is judged against. */
  afternoon: { color: 'floorLit', alpha: 0.02 },
  /**
   * Dusk. Deliberately COOL: the floor and furniture are already warm oak, so a
   * warm wash on top of them turned the whole screen orange. Evening reads as the
   * light going out of the day, which is a drop in brightness and a shift toward
   * the wall ramp, not a amber filter.
   */
  evening: { color: 'wallShade', alpha: 0.16 },
  /** Deep blue-grey — after hours. */
  night: { color: 'clothDeep', alpha: 0.34 },
  /** Cool, dim, unstable — used when Proxy is attacking. */
  flicker: { color: 'wallDeep', alpha: 0.3 },
}

/** Ceiling so even the darkest preset stays readable. */
const MAX_ALPHA = 0.6
/** Steady dim for flicker under reduced motion. */
const REDUCED_FLICKER_SCALE = 0.85

export class Lighting {
  private preset: LightPreset = 'afternoon'
  private t = 0
  private reduced = false
  /** Reused result object — read its fields immediately, do not retain it. */
  private readonly overlay: { color: ColorSlot; alpha: number } = {
    color: MOODS.afternoon.color,
    alpha: MOODS.afternoon.alpha,
  }

  setPreset(preset: LightPreset): void {
    this.preset = preset
  }

  update(dt: number): void {
    this.t += Math.max(0, dt)
  }

  /** Colour to composite over the world, with alpha. From palette slots ONLY. */
  getOverlay(): { color: ColorSlot; alpha: number } {
    const mood = MOODS[this.preset]
    let alpha = mood.alpha
    if (this.preset === 'flicker') {
      // Brighter when the lights surge back, dimmer as they sag.
      alpha *= 0.6 + 0.4 * this.getFlickerScale()
    }
    this.overlay.color = mood.color
    this.overlay.alpha = Math.min(MAX_ALPHA, alpha)
    return this.overlay
  }

  /** Optional per-tile brightness multiplier. 1 unless the flicker preset is active. */
  getFlickerScale(): number {
    if (this.preset !== 'flicker') return 1
    if (this.reduced) return REDUCED_FLICKER_SCALE
    // Sum of three incommensurate sines = cheap smooth value noise in [-1, 1].
    // It never visibly repeats and has no sharp edges, so the lights sag and
    // stutter instead of strobing.
    const t = this.t
    const n =
      Math.sin(t * 1.7) * 0.55 +
      Math.sin(t * 4.9 + 1.7) * 0.3 +
      Math.sin(t * 11.3 + 4.2) * 0.15
    // Map [-1, 1] -> [0.7, 1.05]: mostly a sag, occasionally a brief surge.
    return 0.7 + (n * 0.5 + 0.5) * 0.35
  }

  setReducedMotion(reduced: boolean): void {
    this.reduced = reduced
  }
}
