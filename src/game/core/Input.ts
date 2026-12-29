/**
 * Input — the only place that listens for input events.
 *
 * Keyboard (WASD + arrows for movement, E/Space for interact, Escape for
 * cancel) plus a virtual channel the touch dpad can drive via setVirtual().
 * Movement is a normalised vector; interact/cancel are edge-triggered latches
 * the game world consumes once per press.
 */

import type { InputAction } from './types'

/** Lowercased `KeyboardEvent.key` -> engine action. Keys we do NOT list are ignored. */
const KEY_TO_ACTION: Record<string, InputAction> = {
  w: 'up',
  arrowup: 'up',
  s: 'down',
  arrowdown: 'down',
  a: 'left',
  arrowleft: 'left',
  d: 'right',
  arrowright: 'right',
  e: 'interact',
  ' ': 'interact',
  escape: 'cancel',
}

/** True when focus is in a text field, so keys must reach the field untouched. */
function isTyping(target: Window | undefined): boolean {
  const el = target?.document.activeElement
  if (!el) return false
  const tag = el.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  return (el as HTMLElement).isContentEditable === true
}

export class Input {
  private readonly target: Window | undefined
  /** Physical key state and virtual (touch dpad) state, kept separate so a
   * keyup never cancels a held dpad direction and vice versa. */
  private readonly physDown: Record<InputAction, boolean> = {
    up: false,
    down: false,
    left: false,
    right: false,
    interact: false,
    cancel: false,
  }
  private readonly virtDown: Record<InputAction, boolean> = {
    up: false,
    down: false,
    left: false,
    right: false,
    interact: false,
    cancel: false,
  }
  /** Edge-triggered latches: set on press, cleared only by consume*(). */
  private interactLatch = false
  private cancelLatch = false
  /** Per-action "pressed since asked" flags, for verbs that are not interact/cancel. */
  private readonly pressed: Record<InputAction, boolean> = {
    up: false,
    down: false,
    left: false,
    right: false,
    interact: false,
    cancel: false,
  }
  /**
   * One key press is ONE verb, but two listeners are allowed to see it: this class
   * (which offers the press to the world) and a component such as the dialogue box
   * (which answers it with a line of story). The engine's listener is attached
   * first, so when a press arrives nobody has claimed it yet and the latch can only
   * be offered — `claimVerb()` is what a component calls to say "mine".
   *
   * Without this, the box answers the press, the world's latch survives into the
   * next frame, and the player re-triggers exactly what they just finished: "go to
   * sleep" closed the bed scene, the stale latch re-opened it, forever.
   */
  private pendingVerb: 'interact' | 'cancel' | null = null
  private attached = false
  /** Reused result object — read its fields immediately, do not retain it. */
  private readonly move = { x: 0, y: 0 }

  constructor(target?: Window) {
    this.target =
      target ?? (typeof window !== 'undefined' ? window : undefined)
    this.attach()
  }

  /** Current movement vector, normalised, components in [-1, 1]. */
  getMove(): { x: number; y: number } {
    let x = 0
    let y = 0
    if (this.physDown.left || this.virtDown.left) x -= 1
    if (this.physDown.right || this.virtDown.right) x += 1
    if (this.physDown.up || this.virtDown.up) y -= 1
    if (this.physDown.down || this.virtDown.down) y += 1
    // Divide both components by sqrt(2) so a diagonal is not 1.41x faster
    // than an axis-aligned move (|v| stays 1).
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2
      y *= Math.SQRT1_2
    }
    this.move.x = x
    this.move.y = y
    return this.move
  }

  /** True while this action is held, from either the keyboard or the dpad. */
  held(action: InputAction): boolean {
    return this.physDown[action] || this.virtDown[action]
  }

  /**
   * Was this action pressed since the last time anyone asked? The driving model
   * needs this: a held steering key must rotate the car ONCE, not spin it, so a
   * wheel cannot be wound up by leaning on `A`.
   */
  consumePress(action: InputAction): boolean {
    if (!this.pressed[action]) return false
    this.pressed[action] = false
    return true
  }

  peekInteract(): boolean {
    return this.interactLatch
  }

  consumeInteract(): void {
    this.interactLatch = false
  }

  peekCancel(): boolean {
    return this.cancelLatch
  }

  consumeCancel(): void {
    this.cancelLatch = false
  }

  /** The verb offered by the press currently in flight, or null. */
  peekPendingVerb(): 'interact' | 'cancel' | null {
    return this.pendingVerb
  }

  /**
   * Take the in-flight verb and latch it for the world. Call this only after every
   * overlay has had its chance to claim the press (see `claimVerb`): it is the
   * engine's turn, so the walk/interact handler should see the key.
   */
  settlePendingVerb(): void {
    if (this.pendingVerb === 'interact') this.interactLatch = true
    else if (this.pendingVerb === 'cancel') this.cancelLatch = true
    this.pendingVerb = null
  }

  /**
   * An overlay answered this press (a dialogue line, a readout's Continue). The verb
   * is spent — the world must NOT act on the same key, or finishing a conversation
   * would instantly re-trigger the thing you were talking to.
   */
  claimVerb(): void {
    this.pendingVerb = null
  }

  /** Called when a React overlay takes focus so held keys do not stick. */
  releaseAll(): void {
    const actions: InputAction[] = ['up', 'down', 'left', 'right', 'interact', 'cancel']
    for (const a of actions) {
      this.physDown[a] = false
      this.virtDown[a] = false
    }
    this.interactLatch = false
    this.cancelLatch = false
    this.pendingVerb = null
    for (const a of actions) this.pressed[a] = false
  }

  /** For the touch dpad: set a virtual direction held. */
  setVirtual(action: InputAction, down: boolean): void {
    this.virtDown[action] = down
    // A dpad button press is an edge too — latch interact/cancel on the down
    // transition only, so holding the button does not re-trigger.
    if (down && !this.physDown[action]) {
      if (action === 'interact') this.interactLatch = true
      if (action === 'cancel') this.cancelLatch = true
      this.pressed[action] = true
    }
  }

  attach(): void {
    const w = this.target
    if (!w || this.attached) return
    w.addEventListener('keydown', this.onKeyDown)
    w.addEventListener('keyup', this.onKeyUp)
    // Losing window focus (alt-tab) strands every held key without this.
    w.addEventListener('blur', this.onBlur)
    this.attached = true
  }

  detach(): void {
    const w = this.target
    if (!w || !this.attached) return
    w.removeEventListener('keydown', this.onKeyDown)
    w.removeEventListener('keyup', this.onKeyUp)
    w.removeEventListener('blur', this.onBlur)
    this.attached = false
    this.releaseAll()
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (isTyping(this.target)) return // typing into a field: keys belong to the field
    const action = KEY_TO_ACTION[e.key.toLowerCase()]
    if (!action) return
    e.preventDefault()
    // Edge-trigger interact/cancel: ignore OS key-repeat so holding E
    // fires once, not once per repeat tick.
    if (!e.repeat && (action === 'interact' || action === 'cancel')) {
      this.armVerb(action)
    }
    if (!e.repeat) this.pressed[action] = true
    this.physDown[action] = true
  }

  /** Offer a verb to the world, to be settled once overlays have had their turn. */
  private armVerb(action: 'interact' | 'cancel'): void {
    this.pendingVerb = action
  }

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    // No typing check here: the key must be released even if focus moved into
    // a field mid-press, or the direction sticks forever.
    const action = KEY_TO_ACTION[e.key.toLowerCase()]
    if (!action) return
    this.physDown[action] = false
    // An in-flight verb offer is deliberately NOT withdrawn here. Clearing it on
    // keyup meant a tap shorter than one frame — a quick, decisive press, or any
    // synthetic press — was dropped entirely: the offer was made and withdrawn
    // before the world ever got its turn. `update()` settles or discards the offer
    // every frame anyway, and `claimVerb()` ends it the moment an overlay answers,
    // so nothing can linger from here.
  }

  private readonly onBlur = (): void => {
    this.releaseAll()
  }
}
