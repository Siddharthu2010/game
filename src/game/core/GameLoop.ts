/**
 * GameLoop — a fixed-timestep requestAnimationFrame loop, pause-aware.
 *
 * Updates run in exact 1/60s steps from an accumulator so physics does not
 * depend on framerate; accumulated time is capped so an alt-tab return never
 * fast-forwards the world. While paused (Discussion Pause) the frozen scene
 * keeps rendering but never updates.
 */

/** Fixed simulation step in seconds. */
const FIXED_DT = 1 / 60
/** Never simulate more than this much time in one frame (alt-tab guard). */
const MAX_FRAME = 0.25

export class GameLoop {
  private readonly onUpdate: (dt: number) => void
  private readonly onRender: () => void
  private rafId = 0
  private running = false
  private paused = false
  /** Timestamp of the previous tick in ms; 0 means "next tick is the first". */
  private last = 0
  /** Leftover simulation time carried between frames. */
  private acc = 0

  constructor(onUpdate: (dt: number) => void, onRender: () => void) {
    this.onUpdate = onUpdate
    this.onRender = onRender
  }

  start(): void {
    if (this.running) return
    this.running = true
    this.last = 0
    this.acc = 0
    this.rafId = requestAnimationFrame(this.tick)
  }

  stop(): void {
    if (!this.running) return
    this.running = false
    cancelAnimationFrame(this.rafId)
    this.rafId = 0
  }

  /** Discussion Pause: keeps rendering, stops updating. */
  setPaused(paused: boolean): void {
    if (this.paused === paused) return
    this.paused = paused
    // Drop any partial step held while paused so resuming does not jump.
    this.acc = 0
  }

  isRunning(): boolean {
    return this.running
  }

  destroy(): void {
    this.stop()
  }

  private readonly tick = (nowMs: number): void => {
    if (!this.running) return
    this.rafId = requestAnimationFrame(this.tick)

    // First tick after start/resume measures nothing; clock jumps clamp to 0.
    let dt = this.last ? (nowMs - this.last) / 1000 : 0
    this.last = nowMs
    if (dt < 0) dt = 0
    if (dt > MAX_FRAME) dt = MAX_FRAME

    if (this.paused) {
      // `last` still advances above, so pausing accumulates no catch-up time.
      this.onRender()
      return
    }

    this.acc += dt
    while (this.acc >= FIXED_DT) {
      this.onUpdate(FIXED_DT)
      this.acc -= FIXED_DT
      // A slow update could otherwise starve rendering entirely.
      if (this.acc > MAX_FRAME) {
        this.acc = 0
        break
      }
    }
    this.onRender()
  }
}
