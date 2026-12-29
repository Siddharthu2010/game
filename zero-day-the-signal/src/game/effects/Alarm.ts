/**
 * Alarm — the attack-state machine. Pure parameters, zero rendering.
 *
 * Tracks the current AlarmLevel and exposes what the renderer and camera
 * should do this frame: overlay intensity, shake amount, glitch frames. With
 * reduced motion it degrades to a steady, lower tint — no shake, no glitch.
 */

import type { AlarmLevel } from '../core/types'

/** What the story can ask for. 'none' clears the alarm. */
export type AlarmTrigger = 'none' | 'warn' | 'critical'

/** Duration used when trigger() is not given one, in seconds. */
const DEFAULT_SECONDS: Record<AlarmTrigger, number> = {
  none: 0,
  warn: 6,
  critical: 10,
}

/** Glitch bursts: GLITCH_BURST seconds on, then quiet until the next period. */
const GLITCH_PERIOD = 0.9
const GLITCH_BURST = 0.12

export class Alarm {
  level: AlarmLevel = 'none'
  /** >0 counts down to 'none'; 0 holds the level until clear(). */
  private timeLeft = 0
  /** Local clock driving pulses and glitch scheduling. */
  private t = 0
  private reduced = false

  trigger(level: AlarmTrigger, durationSeconds?: number): void {
    if (level === 'none') {
      this.clear()
      return
    }
    this.level = level
    const d = durationSeconds ?? DEFAULT_SECONDS[level]
    this.timeLeft = d > 0 ? d : 0
  }

  clear(): void {
    this.level = 'none'
    this.timeLeft = 0
  }

  update(dt: number): void {
    const d = Math.max(0, dt)
    this.t += d
    if (this.level !== 'none' && this.timeLeft > 0) {
      this.timeLeft -= d
      if (this.timeLeft <= 0) {
        this.timeLeft = 0
        this.level = 'none'
      }
    }
  }

  /** Intensity 0..1 for shaders/overlays. */
  getIntensity(): number {
    if (this.level === 'none') return 0
    if (this.reduced) return this.level === 'critical' ? 0.4 : 0.25
    const critical = this.level === 'critical'
    // critical throbs fast and bright; warn breathes slow and low.
    const pulse = 0.5 + 0.5 * Math.sin(this.t * (critical ? 6.5 : 2.4))
    const base = critical ? 0.7 : 0.3
    return Math.min(1, base + pulse * (critical ? 0.3 : 0.12))
  }

  /** How much camera shake to apply right now, in art pixels. false = none. */
  getShakeAmount(): boolean | number {
    if (this.level === 'none' || this.reduced) return false
    const critical = this.level === 'critical'
    const pulse = 0.5 + 0.5 * Math.sin(this.t * (critical ? 6.5 : 2.4))
    const amp = critical ? 2.4 : 0.8
    return amp * (0.5 + pulse * 0.5)
  }

  /** True on the frames where tiles should visibly glitch. */
  shouldGlitch(): boolean {
    if (this.level !== 'critical' || this.reduced) return false
    // Periodic bursts read as failing systems; a constant glitch reads as noise.
    return this.t % GLITCH_PERIOD < GLITCH_BURST
  }

  /** Set false from the host when the user prefers reduced motion. */
  setReducedMotion(reduced: boolean): void {
    this.reduced = reduced
  }
}
