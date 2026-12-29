import { useEffect, useState, type PointerEvent, type JSX } from 'react'
import type { InputAction } from '../../game/core/types'

export interface TouchPadProps {
  /** Fires on pointerdown (true) and pointerup/cancel/leave (false). */
  onPress: (action: InputAction, down: boolean) => void
  visible: boolean
}

/**
 * On-screen dpad (bottom-left) + interact button (bottom-right) for phones
 * and tablets. Uses pointer events so held directions behave like held keys.
 *
 * Visibility is decided by `(pointer: coarse)` — a capability check, not a
 * UA sniff — in addition to the `visible` prop.
 */
export function TouchPad({ onPress, visible }: TouchPadProps): JSX.Element | null {
  const coarsePointer = useCoarsePointer()
  if (!visible || !coarsePointer) return null

  const bind = (action: InputAction): PressBindings => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.preventDefault()
      onPress(action, true)
    },
    onPointerUp: () => onPress(action, false),
    onPointerCancel: () => onPress(action, false),
    onPointerLeave: () => onPress(action, false),
  })

  return (
    <div className="pointer-events-none absolute inset-0 z-40 select-none">
      {/* Dpad */}
      <div className="pointer-events-auto absolute bottom-4 left-4 touch-none">
        <div className="grid grid-cols-3 gap-1">
          <span />
          <DPadButton label="Move up" glyph="▲" bind={bind('up')} />
          <span />
          <DPadButton label="Move left" glyph="◀" bind={bind('left')} />
          <span className="h-12 w-12 rounded bg-[var(--zd-wash-10)]" />
          <DPadButton label="Move right" glyph="▶" bind={bind('right')} />
          <span />
          <DPadButton label="Move down" glyph="▼" bind={bind('down')} />
          <span />
        </div>
      </div>

      {/* Interact */}
      <div className="pointer-events-auto absolute bottom-6 right-5 touch-none">
        <button
          type="button"
          {...bind('interact')}
          aria-label="Interact"
          className="grid h-16 w-16 place-items-center rounded-full border-2 border-[var(--zd-security)] bg-[var(--zd-chip)] font-mono text-base font-bold text-[var(--zd-security)] shadow-[0_3px_0_var(--zd-security)] active:translate-y-[2px] active:shadow-none"
        >
          E
        </button>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */

/** Pointer handlers that translate a touch into press(true)/press(false). */
interface PressBindings {
  onPointerDown: (e: PointerEvent<HTMLButtonElement>) => void
  onPointerUp: () => void
  onPointerCancel: () => void
  onPointerLeave: () => void
}

interface DPadButtonProps {
  label: string
  glyph: string
  bind: PressBindings
}

function DPadButton({ label, glyph, bind }: DPadButtonProps): JSX.Element {
  return (
    <button
      type="button"
      {...bind}
      aria-label={label}
      className="grid h-12 w-12 place-items-center rounded border border-[var(--zd-security)] bg-[var(--zd-panel)]/85 text-base text-[var(--zd-text)] shadow-[0_2px_0_var(--zd-security)] active:translate-y-[1px] active:shadow-none"
    >
      <span aria-hidden="true">{glyph}</span>
    </button>
  )
}

/* -------------------------------------------------------------------------- */

/** True on touch-first devices; listens for changes (e.g. docking a tablet). */
function useCoarsePointer(): boolean {
  const [coarse, setCoarse] = useState(
    () => window.matchMedia('(pointer: coarse)').matches,
  )
  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)')
    const onChange = () => setCoarse(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return coarse
}
